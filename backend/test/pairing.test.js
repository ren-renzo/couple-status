const assert = require('node:assert/strict');
const { once } = require('node:events');
const { test } = require('node:test');
const crypto = require('node:crypto');
const express = require('express');
const mysql = require('mysql2/promise');

test('pairing lifecycle and concurrency against an isolated database', { skip: process.env.PAIRING_DB_TEST !== '1' }, async t => {
  require('dotenv').config({ quiet: true });
  const source = process.env.DB_NAME;
  assert.ok(source, 'Configure the source database through backend/.env');
  const schema = `pairing_test_${process.pid}_${crypto.randomUUID().replace(/-/g, '')}`;
  const options = { host: process.env.DB_HOST, port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER, password: process.env.DB_PASSWORD };
  const admin = await mysql.createConnection(options);
  let pool, server, created = false;
  t.after(async () => {
    if (server) await new Promise(resolve => server.close(resolve));
    if (pool) await pool.end();
    try { if (created) await admin.query('DROP DATABASE ??', [schema]); } finally { await admin.end(); }
  });
  await admin.query('CREATE DATABASE ??', [schema]);
  created = true;
  pool = mysql.createPool({ ...options, database: schema });
  for (const table of ['userauth', 'usercharacters', 'pairing_codes', 'partner_pairs', 'partner_pair_members']) {
    const [[row]] = await admin.query('SHOW CREATE TABLE ??.??', [source, table]);
    await pool.query(row['Create Table']);
  }
  for (const id of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    await pool.execute('INSERT INTO userauth (id, display_name, email, hashed_password) VALUES (?, ?, ?, ?)',
      [id, `Test ${id}`, `${id}@example.test`, 'isolated test fixture']);
    if (id !== 8) await pool.execute(`INSERT INTO usercharacters
      (user_id, body_type, hairstyle_id, top_id, bottom_id, footwear_id, hair_color)
      VALUES (?, 'female', 'f3-high-ponytail', 'pajama-top', 'pajama-bottom', 'sandals', '#493025')`, [id]);
  }
  const dbPath = require.resolve('../config/db');
  require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: pool };
  process.env.JWT_SECRET = 'isolated-pairing-test-session-secret';
  const { signToken } = require('../src/modules/authentication/auth.token');
  const { errorHandler, notFound } = require('../src/modules/authentication/middleware/errorHandler');
  const randomInt = crypto.randomInt;
  const fixtures = [7, 7, 18, 29, 39, 49, 50, 51, 52, 53, 54, 55];
  crypto.randomInt = (maximum) => fixtures.shift() ?? randomInt(maximum);
  try {
    const app = express();
    app.use(express.json());
    app.use('/api', require('../routes'));
    app.use(notFound);
    app.use(errorHandler);
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
  } finally { crypto.randomInt = randomInt; }

  async function request(id, method, path, input) {
    const result = await fetch(`http://127.0.0.1:${server.address().port}/api/pairing/${path}`, {
      method, headers: { ...(id && { Authorization: `Bearer ${signToken(id)}` }), 'Content-Type': 'application/json' },
      ...(input && { body: JSON.stringify(input) }),
    });
    return { status: result.status, body: await result.json(), cache: result.headers.get('cache-control') };
  }
  const create = id => request(id, 'POST', 'code');
  const connect = (id, code) => request(id, 'POST', 'connect', { code });
  const status = id => request(id, 'GET', 'me');
  const currentCode = id => request(id, 'GET', 'code');
  assert.equal((await status(null)).status, 401);
  assert.equal((await create(null)).status, 401);
  assert.equal((await status(8)).body.status, 'needs-character');
  assert.equal((await create(8)).status, 409);

  const first = await create(1);
  assert.equal(first.status, 200);
  assert.equal(first.cache, 'no-store');
  assert.equal(first.body.pairingCode.code, '000007');
  assert.equal(Date.parse(first.body.pairingCode.expiresAt) - Date.parse(first.body.pairingCode.serverTime), 600_000);
  const collision = await create(2);
  assert.equal(collision.body.pairingCode.code, '000018');
  const replacement = (await create(1)).body.pairingCode.code;
  assert.notEqual(replacement, first.body.pairingCode.code);
  assert.equal((await currentCode(1)).body.pairingCode.code, replacement);
  assert.equal((await connect(3, '000007')).status, 404);
  assert.equal((await connect(1, replacement)).status, 400);
  assert.equal((await connect(3, 29)).status, 400);
  assert.equal((await connect(8, replacement)).status, 409);
  const expired = (await create(4)).body.pairingCode.code;
  await pool.execute('UPDATE pairing_codes SET expires_at = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 SECOND) WHERE user_id = ?', [4]);
  assert.equal((await currentCode(4)).body.pairingCode, null);
  assert.equal((await connect(3, expired)).status, 404);

  const competing = await Promise.all([connect(2, replacement), connect(3, replacement)]);
  assert.deepEqual(competing.map(x => x.status).sort(), [200, 404]);
  const winner = competing[0].status === 200 ? 2 : 3;
  const own = (await status(1)).body;
  assert.equal(own.status, 'paired');
  assert.equal(own.partner.displayName, `Test ${winner}`);
  assert.equal(own.partner.character.colors.hair, '#493025');
  assert.deepEqual(Object.keys(own.partner).sort(), ['character', 'displayName']);
  assert.equal((await status(winner)).body.partner.displayName, 'Test 1');
  assert.equal((await currentCode(1)).body.pairingCode, null);
  assert.equal((await currentCode(winner)).body.pairingCode, null);
  assert.equal((await connect(winner, replacement)).status, 404);
  assert.equal((await create(1)).status, 409);
  const available = (await create(5)).body.pairingCode.code;
  assert.equal((await connect(winner, available)).status, 409);

  await pool.query(`CREATE TRIGGER fail_test_member BEFORE INSERT ON partner_pair_members FOR EACH ROW
    BEGIN IF NEW.user_id = 6 THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Test rollback'; END IF; END`);
  assert.equal((await connect(6, available)).status, 500);
  assert.equal((await status(5)).body.status, 'unpaired');
  assert.equal((await status(6)).body.status, 'unpaired');
  assert.equal((await currentCode(5)).body.pairingCode.code, available);
  const [[counts]] = await pool.execute('SELECT (SELECT COUNT(*) FROM partner_pairs) AS pairs, (SELECT COUNT(*) FROM partner_pair_members) AS members');
  assert.equal(counts.pairs, 1);
  assert.equal(counts.members, 2);

  const old = (await create(9)).body.pairingCode.code;
  const [regenerated, connected] = await Promise.all([create(9), connect(10, old)]);
  if (connected.status === 200) {
    assert.equal(regenerated.status, 409);
    assert.equal((await currentCode(9)).body.pairingCode, null);
    assert.equal((await status(9)).body.partner.displayName, 'Test 10');
  } else {
    assert.equal(connected.status, 404);
    assert.equal(regenerated.status, 200);
    assert.notEqual(regenerated.body.pairingCode.code, old);
    assert.equal((await status(9)).body.status, 'unpaired');
  }

  for (let i = 0; i < 5; i++) assert.equal((await create(7)).status, 200);
  assert.equal((await create(7)).status, 429);
  for (let i = 0; i < 8; i++) assert.ok([400, 404].includes((await connect(7, 'bad')).status));
  assert.equal((await connect(7, 'bad')).status, 429);
});
