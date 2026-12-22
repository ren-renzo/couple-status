const { randomInt } = require('node:crypto');
const { findByUser } = require('../character/character.model');
const model = require('./pairing.model');

function reject(status, message) {
  throw Object.assign(new Error(message), { status });
}

async function requireEligible(db, userId, partner = false) {
  if (!await model.hasCharacter(db, userId)) {
    reject(409, partner ? 'Your partner must save their character first.' : 'Save your character before pairing.');
  }
  if (await model.hasPartner(db, userId)) reject(409, partner ? 'That account is already paired.' : 'Your account is already paired.');
}

async function generateCode(userId) {
  return model.transaction(async db => {
    if (!await model.lockAccounts(db, userId)) reject(401, 'Sign in again to continue.');
    await requireEligible(db, userId);
    const existing = await model.previousCode(db, userId);
    for (let i = 0; i < 12; i++) {
      const code = String(randomInt(1_000_000)).padStart(6, '0');
      if (code === existing) continue;
      try {
        await model.replaceCode(db, userId, code, existing !== undefined);
        return await model.getCode(userId, db);
      } catch (error) {
        if (error.code !== 'ER_DUP_ENTRY') throw error;
      }
    }
    reject(503, 'Could not generate a code. Try again.');
  });
}

async function getStatus(userId) {
  const character = await findByUser(userId);
  if (!character) return { status: 'needs-character' };
  const partner = await model.findPartner(userId);
  if (!partner) return { status: 'unpaired', character };
  const partnerCharacter = await findByUser(partner.id);
  if (!partnerCharacter) reject(503, 'Your partner’s character is temporarily unavailable.');
  return { status: 'paired', character, partner: { displayName: partner.displayName, character: partnerCharacter } };
}

async function connect(userId, code) {
  if (typeof code !== 'string' || code.length !== 6 || !/^[0-9]{6}$/.test(code)) reject(400, 'Enter all six digits.');
  const invalidCode = () => reject(404, 'This code is invalid or expired. Ask for a new code.');
  const otherId = await model.findCodeOwner(code);
  if (!otherId) invalidCode();
  if (userId === otherId) reject(400, 'Enter your partner’s code instead of your own.');
  try {
    await model.transaction(async db => {
      if (!await model.lockAccounts(db, userId, otherId)) invalidCode();
      if (await model.findCodeOwner(code, db, true) !== otherId) invalidCode();
      await requireEligible(db, userId);
      await requireEligible(db, otherId, true);
      await model.createPair(db, Math.min(userId, otherId), Math.max(userId, otherId));
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') reject(409, 'An account was just paired. Refresh and try again.');
    if (['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'].includes(error.code)) reject(503, 'Pairing is busy. Try again.');
    throw error;
  }
  return getStatus(userId);
}

module.exports = { generateCode, getStatus, connect };
