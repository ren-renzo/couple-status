const assert = require('node:assert/strict');
const { test } = require('node:test');
const { once } = require('node:events');
const bcrypt = require('bcrypt');
const express = require('express');

test('character API saves and restores the authenticated account through the production routes', async t => {
  process.env.JWT_SECRET = 'local-character-test-session-secret';
  const hash = await bcrypt.hash('local-test-password', 4);
  const users = [
    { id: 41, email: 'one@example.test', display_name: 'One', hashed_password: hash },
    { id: 42, email: 'two@example.test', display_name: 'Two', hashed_password: hash },
  ];
  const rows = new Map();
  let fail = false, failReadBack = false, writes = 0, rollbacks = 0, releases = 0;
  const primaryLookup = /^SELECT .* FROM usercharacters WHERE user_id = \?$/;
  const pool = {
    async execute(sql, params) {
      if (sql.includes('FROM userauth')) {
        return [users.filter(user => user.email === params[0] || user.id === params[0])];
      }
      assert.match(sql, primaryLookup);
      if (fail) throw Object.assign(new Error('test database unavailable'), { code: 'TEST_DB' });
      return [rows.has(params[0]) ? [rows.get(params[0])] : []];
    },
    async getConnection() {
      let pending;
      let transaction = false;
      return {
        async beginTransaction() { transaction = true; },
        async execute(sql, params) {
          assert.ok(transaction);
          if (primaryLookup.test(sql)) {
            assert.deepEqual(params, [pending.id]);
            if (failReadBack) throw Object.assign(new Error('test read-back failed'), { code: 'TEST_READ_BACK' });
            return [[pending.row]];
          }
          assert.match(sql, /^INSERT INTO usercharacters \(user_id, ([\w, ]+)\)\s+VALUES \(([?, ]+)\)\s+ON DUPLICATE KEY UPDATE /);
          if (fail) throw Object.assign(new Error('test database unavailable'), { code: 'TEST_DB' });
          const [, names, placeholders] = /^INSERT INTO usercharacters \(user_id, ([\w, ]+)\)\s+VALUES \(([?, ]+)\)/.exec(sql);
          const fields = names.split(', ');
          assert.ok(fields.includes('outwear_id'));
          assert.equal(placeholders.split(', ').length, fields.length + 1);
          assert.equal(params.length, 1 + fields.length * 2);
          assert.deepEqual(params.slice(1, 1 + fields.length), params.slice(1 + fields.length));
          assert.ok(params.every(value => value !== undefined));
          pending = { id: params[0], row: Object.fromEntries(fields.map((field, i) => [field, params[i + 1]])) };
          writes++;
          return [{}];
        },
        async commit() { rows.set(pending.id, pending.row); transaction = false; },
        async rollback() { pending = undefined; transaction = false; rollbacks++; },
        release() { assert.equal(transaction, false); releases++; },
      };
    },
  };
  const poolPath = require.resolve('../config/db');
  require.cache[poolPath] = { id: poolPath, filename: poolPath, loaded: true, exports: pool };
  const { notFound, errorHandler } = require('../src/modules/authentication/middleware/errorHandler');
  const app = express();
  app.use(express.json());
  app.use('/api', require('../routes'));
  app.use(notFound);
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.address().port}`;
  const endpoint = '/api/characters/me';

  async function request(path, { token, method = 'GET', body } = {}) {
    const response = await fetch(origin + path, { method,
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body !== undefined && { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, data: await response.json(), cache: response.headers.get('cache-control') };
  }

  async function login(email) {
    const response = await request('/api/auth/login', { method: 'POST', body: { email, password: 'local-test-password' } });
    assert.equal(response.status, 200);
    assert.equal(response.data.user.email, email);
    assert.equal((await request('/api/auth/me', { token: response.data.token })).status, 200);
    return response.data.token;
  }

  const token = await login(users[0].email);
  const second = await login(users[1].email);
  const configuration = {
    schemaVersion: 1, body: 'female', hairstyle: 'f3-high-ponytail',
    outfit: { top: 'pajama-top', bottom: 'pajama-bottom', outerwear: 'trench-coat', footwear: 'sandals' },
    accessories: { eyewear: 'glasses', 'hair-accessory': 'ribbon' },
    colors: { skin: '#f8d6bd', hair: '#211D1B', eyes: '#657741', garments: {
      'pajama-top': '#AABBCC', 'pajama-bottom': '#123456', sandals: '#35384e',
    } },
  };
  const save = (body, bearer = token) => request(endpoint, { token: bearer, method: 'PUT', body });
  const get = (bearer = token) => request(endpoint, { token: bearer });
  assert.equal((await request(endpoint)).status, 401);
  assert.equal((await save(configuration, 'invalid-test-token')).status, 401);
  assert.equal((await request('/api/characters', { token })).status, 404);
  assert.equal((await get()).data.code, 'CHARACTER_NOT_FOUND');

  for (const change of [
    { body: 'unknown' }, { hairstyle: 'm1-soft-messy' }, { user_id: 42 },
    { outfit: { ...configuration.outfit, top: 'sandals' } },
    { outfit: { ...configuration.outfit, footwear: 'missing' } },
    { accessories: { eyewear: 'ribbon', 'hair-accessory': null } },
    { body: 'male', hairstyle: 'm1-soft-messy' },
    ...['skin', 'hair', 'eyes'].map(channel => ({ colors: { ...configuration.colors, [channel]: 'abcdef' } })),
    ...Object.keys(configuration.colors.garments).map(id => ({
      colors: { ...configuration.colors, garments: { ...configuration.colors.garments, [id]: '#ABC' } },
    })),
    { colors: { garments: { sweater: '#ABCDEF' } } },
  ]) assert.equal((await save({ ...configuration, ...change })).status, 400);
  assert.equal(writes, 0);

  const first = await save(configuration);
  assert.equal(first.status, 200);
  assert.equal(first.cache, 'no-store');
  assert.equal(first.data.configuration.colors.skin, '#F8D6BD');
  assert.equal(first.data.configuration.colors.garments.sandals, '#35384E');
  assert.deepEqual((await get()).data, first.data);
  assert.equal((await get(second)).status, 404);

  const update = { ...configuration, body: 'male', hairstyle: 'm2-side-part',
    outfit: { top: 'plain-tshirt', bottom: 'shorts', footwear: 'sandals' }, accessories: {}, colors: { garments: {} },
  };
  for (const response of await Promise.all([save(update), save(update), save(update)])) {
    assert.equal(response.status, 200);
    assert.deepEqual(response.data.configuration.accessories, { eyewear: null, 'hair-accessory': null });
    assert.equal(response.data.configuration.outfit.outerwear, null);
    assert.deepEqual(response.data.configuration.colors, { garments: {} });
  }
  assert.equal(rows.size, 1);
  assert.equal(rows.get(41).skin_color, null);
  assert.equal(rows.get(41).outwear_id, null);
  const signedInAgain = await login(users[0].email);
  assert.equal((await get(signedInAgain)).data.configuration.body, 'male');
  assert.equal((await save(configuration, second)).status, 200);
  assert.equal(rows.size, 2);
  assert.equal((await get()).data.configuration.body, 'male');
  assert.equal((await get(second)).data.configuration.body, 'female');

  failReadBack = true;
  assert.equal((await save(configuration)).status, 500);
  failReadBack = false;
  assert.equal((await get()).data.configuration.body, 'male');
  fail = true;
  assert.equal((await get()).status, 500);
  assert.equal((await save(configuration)).status, 500);
  assert.equal(rollbacks, 2);
  assert.equal(releases, 7);
});
