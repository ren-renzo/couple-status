const pool = require('../../../config/db');

const columns = [
  'body_type', 'hairstyle_id', 'top_id', 'bottom_id', 'outwear_id', 'footwear_id', 'eyewear_id', 'hair_accessory_id',
  'skin_color', 'hair_color', 'eye_color', 'top_color', 'bottom_color', 'footwear_color',
];
const select = `SELECT ${columns.join(', ')} FROM usercharacters WHERE user_id = ?`;
const upsert = `INSERT INTO usercharacters (user_id, ${columns.join(', ')})
  VALUES (${['?', ...columns.map(() => '?')].join(', ')})
  ON DUPLICATE KEY UPDATE ${columns.map(column => `${column} = ?`).join(', ')}, updated_at = CURRENT_TIMESTAMP`;

function fromRow(row) {
  const outfit = { top: row.top_id, bottom: row.bottom_id, outerwear: row.outwear_id, footwear: row.footwear_id };
  const colors = { skin: row.skin_color?.toUpperCase(), hair: row.hair_color?.toUpperCase(),
    eyes: row.eye_color?.toUpperCase(), garments: {} };
  for (const slot of ['top', 'bottom', 'footwear']) {
    const color = row[`${slot}_color`]?.toUpperCase();
    if (color !== undefined) colors.garments[outfit[slot]] = color;
  }
  return { schemaVersion: 1, body: row.body_type, hairstyle: row.hairstyle_id, outfit,
    accessories: { eyewear: row.eyewear_id, 'hair-accessory': row.hair_accessory_id }, colors };
}

async function findByUser(userId, connection = pool) {
  const [[row]] = await connection.execute(select, [userId]);
  return row ? fromRow(row) : null;
}

async function saveForUser(userId, configuration) {
  const { body, hairstyle, outfit, accessories, colors } = configuration;
  const values = [body, hairstyle, outfit.top, outfit.bottom, outfit.outerwear, outfit.footwear,
    accessories.eyewear, accessories['hair-accessory'], colors.skin, colors.hair, colors.eyes,
    colors.garments[outfit.top], colors.garments[outfit.bottom], colors.garments[outfit.footwear]]
    .map(value => value ?? null);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute(upsert, [userId, ...values, ...values]);
    const saved = await findByUser(userId, connection);
    if (!saved) throw new Error('Character upsert returned no row.');
    await connection.commit();
    return saved;
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = { findByUser, saveForUser };
