const catalog = require('./character.catalog.generated.json');

const isRecord = value => !!value && typeof value === 'object' && !Array.isArray(value);
const has = (record, key) => typeof key === 'string' && Object.hasOwn(record, key);
const allowsOnly = (record, keys) => isRecord(record) && Object.keys(record).every(key => keys.includes(key));

function invalid(message) {
  throw Object.assign(new Error(message), { status: 400 });
}

function color(value) {
  if (value == null) return undefined;
  if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) {
    invalid('Colors must use #RRGGBB or the original color.');
  }
  return value.toUpperCase();
}

function validateCharacter(input) {
  if (!allowsOnly(input, ['schemaVersion', 'body', 'hairstyle', 'outfit', 'accessories', 'colors']) || input.schemaVersion !== 1) {
    invalid('Expected a version 1 character configuration.');
  }
  const { body, hairstyle, outfit, accessories, colors } = input;
  if (!has(catalog, body)) invalid('Choose a valid body type.');
  const options = catalog[body];
  if (!options.hairstyles.includes(hairstyle)) invalid('Choose a hairstyle that fits this body.');

  const slots = Object.keys(options.wardrobe);
  if (!allowsOnly(outfit, slots)) invalid('Choose a valid outfit.');
  const selection = { top: outfit.top, bottom: outfit.bottom, outerwear: outfit.outerwear ?? null, footwear: outfit.footwear };
  const garments = Object.values(selection);
  for (const slot of slots) {
    const id = selection[slot];
    if (slot === 'outerwear' && id === null) continue;
    const variants = options.wardrobe[slot];
    if (!has(variants, id) || variants[id].some(conflict => garments.includes(conflict))) {
      invalid('Choose garments that fit this body and outfit.');
    }
  }

  const accessorySlots = Object.keys(options.accessories);
  if (!allowsOnly(accessories, accessorySlots)) invalid('Choose valid accessories.');
  const equippedAccessories = { eyewear: accessories.eyewear ?? null, 'hair-accessory': accessories['hair-accessory'] ?? null };
  for (const slot of accessorySlots) {
    const id = equippedAccessories[slot];
    if (id === null) continue;
    const fits = options.accessories[slot];
    if (!has(fits, id) || !fits[id].hairstyles.includes(hairstyle) || fits[id].excludedGarments.some(conflict => garments.includes(conflict))) {
      invalid('Choose accessories that fit this body and hairstyle.');
    }
  }

  const colorable = [selection.top, selection.bottom, selection.footwear];
  if (!allowsOnly(colors, ['skin', 'hair', 'eyes', 'garments']) || !allowsOnly(colors.garments, colorable)) {
    invalid('Choose colors for the equipped garments.');
  }
  const normalizedColors = { skin: color(colors.skin), hair: color(colors.hair), eyes: color(colors.eyes), garments: {} };
  for (const id of colorable) {
    const value = color(colors.garments[id]);
    if (value) normalizedColors.garments[id] = value;
  }
  return { schemaVersion: 1, body, hairstyle, outfit: selection, accessories: equippedAccessories, colors: normalizedColors };
}

module.exports = { validateCharacter };
