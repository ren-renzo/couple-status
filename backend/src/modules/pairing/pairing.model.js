const pool = require('../../../config/db');

async function transaction(work) {
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const result = await work(db);
    await db.commit();
    return result;
  } catch (error) {
    await db.rollback().catch(() => {});
    throw error;
  } finally {
    db.release();
  }
}

async function lockAccounts(db, ...ids) {
  for (const id of ids.sort((a, b) => a - b)) {
    const [[account]] = await db.execute('SELECT id FROM userauth WHERE id = ? FOR UPDATE', [id]);
    if (!account) return false;
  }
  return true;
}

async function hasCharacter(db, id) {
  const [[character]] = await db.execute('SELECT user_id FROM usercharacters WHERE user_id = ?', [id]);
  return !!character;
}

async function hasPartner(db, id) {
  const [[member]] = await db.execute('SELECT pair_id FROM partner_pair_members WHERE user_id = ?', [id]);
  return !!member;
}

async function findPartner(id) {
  const [[partner]] = await pool.execute(`SELECT partner.user_id AS id, account.display_name AS displayName
    FROM partner_pair_members own
    JOIN partner_pair_members partner ON partner.pair_id = own.pair_id AND partner.user_id <> own.user_id
    JOIN userauth account ON account.id = partner.user_id WHERE own.user_id = ?`, [id]);
  return partner ?? null;
}

async function getCode(id, db = pool) {
  const [[code]] = await db.execute(`SELECT code,
    DATE_FORMAT(expires_at, '%Y-%m-%dT%H:%i:%sZ') AS expiresAt,
    DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-%dT%H:%i:%sZ') AS serverTime
    FROM pairing_codes WHERE user_id = ? AND expires_at > UTC_TIMESTAMP()`, [id]);
  return code ?? null;
}

async function previousCode(db, id) {
  const [[row]] = await db.execute('SELECT code FROM pairing_codes WHERE user_id = ? FOR UPDATE', [id]);
  return row?.code;
}

async function replaceCode(db, id, code, exists) {
  if (exists) await db.execute(`UPDATE pairing_codes SET code = ?,
    expires_at = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 10 MINUTE), created_at = CURRENT_TIMESTAMP WHERE user_id = ?`, [code, id]);
  else await db.execute(`INSERT INTO pairing_codes (user_id, code, expires_at)
    VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 10 MINUTE))`, [id, code]);
}

async function findCodeOwner(code, db = pool, lock = false) {
  const [[row]] = await db.execute(`SELECT user_id FROM pairing_codes WHERE code = ? AND expires_at > UTC_TIMESTAMP()${lock ? ' FOR UPDATE' : ''}`, [code]);
  return row?.user_id;
}

async function createPair(db, first, second) {
  const [pair] = await db.execute('INSERT INTO partner_pairs () VALUES ()');
  await db.execute('INSERT INTO partner_pair_members (user_id, pair_id, member_slot) VALUES (?, ?, 1), (?, ?, 2)',
    [first, pair.insertId, second, pair.insertId]);
  await db.execute('DELETE FROM pairing_codes WHERE user_id IN (?, ?)', [first, second]);
}

module.exports = { transaction, lockAccounts, hasCharacter, hasPartner, findPartner, getCode, previousCode, replaceCode, findCodeOwner, createPair };
