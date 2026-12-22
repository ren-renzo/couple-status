// Regenerate the development preview's cropped lossless raster/material packs.
// Run from frontend with node scripts/generate-raster-color-packs.cjs.
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { PNG } = require('pngjs');

const root = path.resolve(__dirname, '..');
const feature = path.join(root, 'src/features/character/artwork');
const assetRoot = 'assets/characters/artwork/';
const originalRequire = Module.prototype.require;
Module.prototype.require = function (id) {
  return id.startsWith('@/assets/') ? id.slice(2) : originalRequire.call(this, id);
};
require.extensions['.ts'] = (module, file) => module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, file);

const { maleAssembly, getCompatibleHairstyles } = require(path.join(feature, 'catalog.ts'));
const { femaleAssembly } = require(path.join(feature, 'female-assembly.ts'));
const { expressionCatalog, resolveExpression } = require(path.join(feature, 'expression-catalog.ts'));
const { wardrobeCatalog } = require(path.join(feature, 'wardrobe-catalog.ts'));
const { resolveWardrobeArtwork } = require(path.join(feature, 'wardrobe-resolver.ts'));

const use = new Map();
const bySlot = (slot) => Object.values(wardrobeCatalog).filter((item) => item.slot === slot).map(({ id }) => id);
const garmentAnchors = {
  sweater: 185, cardigan: 112, hoodie: 200, 'casual-shirt': 201, blouse: 200,
  pants: 87, 'cream-pants': 198, shorts: 139, skirt: 132, sneakers: 166, boots: 107,
  'pajama-top': 148, 'pajama-bottom': 148, 'plain-tshirt': 219, sandals: 105,
};

function register({ asset, slot, id }) {
  if (use.has(asset) || id.endsWith('-contact-shadow')) return;
  if (slot === 'hair-back' || slot === 'hair-front') use.set(asset, { kind: 'hair' });
  else if (['top', 'bottom', 'footwear'].includes(slot)) {
    use.set(asset, { kind: 'garment', item: id.replace(/-rear-rims$/, '') });
  } else if (slot === 'body' || slot === 'hand' || slot === 'expression' || asset.endsWith('-collar-overlap.png')) {
    use.set(asset, { kind: slot, id });
  }
}

for (const body of [maleAssembly, femaleAssembly]) {
  for (const { id: hair } of getCompatibleHairstyles(body)) {
    for (const top of bySlot('top')) for (const bottom of bySlot('bottom')) {
      for (const outerwear of [null, ...bySlot('outerwear')]) for (const footwear of bySlot('footwear')) {
        const outfit = { top, bottom, outerwear, footwear };
        for (const hidden of [[], ['body'], [top, outerwear], [bottom], [footwear], [outerwear]]) {
          for (const full of [false, true]) {
            const { layers } = resolveWardrobeArtwork(body, outfit, new Set(hidden), full, hair);
            layers.forEach(register);
          }
        }
      }
    }
  }
  for (const { id } of expressionCatalog) {
    const { layer } = resolveExpression(id, body.id);
    if (layer) register(layer);
  }
}

const clamp = (value) => Math.max(0, Math.min(1, value));
const ramp = (value) => { const t = clamp(value); return t * t * (3 - 2 * t); };
const lightness = (r, g, b) => .2126 * r + .7152 * g + .0722 * b;

function irisWeight(x, y, r, g, b, expression) {
  if (['happy', 'laughing', 'sleepy'].includes(expression)) return 0;
  const eye = (x < 256 ? 224 : 288) + (expression === 'sad' ? (x < 256 ? -3 : 3) : 0);
  const [centerY, radiusY, radiusX] = expression === 'surprised' ? [147, 19, 13.4]
    : expression === 'tired' ? [150, 13, 13.2]
      : expression === 'focused' ? [148, 15, 12.8]
        : expression === 'sad' ? [152, 18, 14.1] : [151, 19, 14.8];
  const ellipse = ((x - eye) / radiusX) ** 2 + ((y - centerY) / radiusY) ** 2;
  const luma = lightness(r, g, b);
  // The brown pupil and upper lash line live below this lightness ramp.
  // Sclera, catchlights and tear highlights are excluded by the chroma gate.
  return ramp((1.00 - ellipse) * 7) * ramp((luma - 75) / 20) *
    ramp((r - g - 24) / 13) * ramp((g - b - 12) / 14) *
    ramp((194 - luma) / 18);
}

function skinColorWeight(r, g, b) {
  return ramp((r - 179) / 45) * ramp((g - 121) / 35) *
    ramp((r - g - 14) / 14) * ramp((g - b - 10) / 13);
}

function skinRegion(x, y, kind, asset, id) {
  if (kind === 'hand' || id === 'body-lower') return 1;
  if (kind === 'outerwear') {
    return x >= 237 && x <= 273 && y >= 213 && y <= 233 ? 1 : 0;
  }
  if (kind === 'expression') return 1;
  const side = Math.abs(x - 256);
  const female = asset.includes('female');
  if (id === 'body-underwear') {
    return y >= 285 && y <= 326 ? ramp((side - 45) / 6) : 0;
  }
  const neck = (female ? 229 : 227) - .018 * (x - 256) ** 2;
  if (y <= 207) return 1;
  if (y < neck + 1) return ramp((neck + 1 - y) / 2);
  // The registered inspection bodies include a cream tank and shorts.
  // The hand and bare-leg derivatives are handled by their explicit layer IDs.
  const armEdge = (female ? 37 : 39) + (y - 219) * .12;
  if (y <= 324) return ramp((side - armEdge + 1) / 4);
  return ramp((y - (female ? 334 : 335)) / 5);
}

function material(x, y, rgba, ix, asset, { kind, id }) {
  const [r, g, b, a] = rgba.subarray(ix, ix + 4);
  if (!a) return 0;
  if (kind === 'hair' || kind === 'garment') {
    // Keep the near-black ink and preserve a smooth handoff into the material.
    return Math.round(63 * ramp((lightness(r, g, b) - 41) / 33));
  }
  const expression = kind === 'expression' ? id.slice('expression-'.length) : '';
  if ((kind === 'expression' || (kind === 'body' && id === 'body')) && y >= 119 && y <= 173) {
    const iris = irisWeight(x, y, r, g, b, expression);
    if (iris > .01) return 128 + Math.round(iris * 63);
  }
  // The mouth and its painted interior retain their original pigment.
  const inMouth = Math.abs(x - 256) < 22 && y >= 169 && y <= 193 && g < 177 && (r - g > 71 || r < 220);
  if (inMouth) return 0;
  if (kind === 'outerwear' && (r < 220 || r - g < 28 || g - b < 21)) return 0;
  const weight = skinRegion(x, y, kind, asset, id) * skinColorWeight(r, g, b);
  return weight > .01 ? 64 + Math.round(weight * 63) : 0;
}

// Literal runs followed by LZ matches, using a little-endian 16-bit distance.
function pack(input) {
  const bytes = [];
  const positions = new Int32Array(65536).fill(-1);
  const keyAt = (i) => ((input[i] * 251 + input[i + 1]) * 251 + input[i + 2]) & 65535;
  let literalStart = 0;
  function literals(end) {
    while (literalStart < end) {
      const count = Math.min(end - literalStart, 128);
      bytes.push(count - 1, ...input.subarray(literalStart, literalStart + count));
      literalStart += count;
    }
  }
  for (let i = 0; i <= input.length - 4;) {
    const key = keyAt(i);
    const found = positions[key];
    positions[key] = i;
    const distance = i - found;
    let length = 0;
    if (found >= 0 && distance <= 65535) {
      const maximum = Math.min(input.length - i, 131);
      while (length < maximum && input[i + length] === input[found + length]) length++;
    }
    if (length < 4) { i++; continue; }
    literals(i);
    bytes.push(128 | (length - 4), distance & 255, distance >> 8);
    i += length;
    literalStart = i;
  }
  literals(input.length);
  return Buffer.from(bytes).toString('base64');
}

// The seated fit was art-directed with registered masks. Keep the standing mask
// discovery above unchanged and pack only the seated passes used by the preview.
for (const body of ['male', 'female']) {
  const directory = path.join(root, `../docs/design/phase-00-3-1b-step-6-1/seated-studying/${body}`);
  const manifest = JSON.parse(fs.readFileSync(path.join(directory, 'registration.json'), 'utf8'));
  const roles = [...manifest.orders.starter, ...Object.values(manifest.seatedHairPasses)];
  for (const role of roles) {
    const entries = manifest.materialMasks[role];
    if (!entries) continue;
    const asset = `${assetRoot}seated-studying/${body}/${role}.png`;
    const masks = entries.map(({ material, filename }) => {
      const png = PNG.sync.read(fs.readFileSync(path.join(directory, filename)));
      if (png.width !== 512 || png.height !== 512) throw new Error(`Invalid seated mask dimensions: ${filename}`);
      return { band: material === 'eyes' ? 128 : material === 'skin' ? 64 : 0, data: png.data };
    });
    const garment = entries.find(({ material }) => ['top', 'bottom', 'footwear'].includes(material));
    use.set(asset, { kind: 'seated', masks, item: garment ? role.slice(garment.material.length + 1) : undefined });
  }
}

function registeredMaterial(masks, index) {
  for (const { band, data, channelOffset = 0 } of masks) {
    const weight = Math.round(data[index + channelOffset] * 63 / 255);
    if (weight) return band + weight;
  }
  return 0;
}

const data = {};
const rows = [];
for (const [asset, group] of [...use].sort(([left], [right]) => left.localeCompare(right))) {
  if (group.kind === 'outerwear' && !asset.endsWith('-collar-overlap.png')) continue;
  const { data: rgba } = PNG.sync.read(fs.readFileSync(path.join(root, asset)));
  let masks = group.masks;
  if (asset.startsWith(`${assetRoot}wardrobe/expansion/`)) {
    const filename = asset.replace(/\.png$/, '.mask.png');
    const png = PNG.sync.read(fs.readFileSync(path.join(root, filename)));
    if (png.width !== 512 || png.height !== 512) throw new Error(`Invalid standing mask dimensions: ${filename}`);
    for (let i = 3; i < png.data.length; i += 4) {
      if (png.data[i] && !rgba[i]) throw new Error(`Mask extends beyond its artwork: ${filename}`);
    }
    masks = [{ band: group.kind === 'garment' ? 0 : 64, data: png.data, channelOffset: 3 }];
  }
  let x0 = 512, y0 = 512, x1 = 0, y1 = 0;
  for (let pixel = 0; pixel < 512 * 512; pixel++) {
    if (!rgba[pixel * 4 + 3]) continue;
    const x = pixel % 512, y = pixel >> 9;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const width = x1 - x0 + 1, height = y1 - y0 + 1;
  const input = new Uint8Array(width * height * 5);
  let usage = 0;
  for (let y = y0, i = 0; y <= y1; y++) for (let x = x0; x <= x1; x++, i += 5) {
    const ix = (y * 512 + x) * 4;
    if (!rgba[ix + 3]) continue;
    input.set(rgba.subarray(ix, ix + 4), i);
    const mask = masks ? registeredMaterial(masks, ix) : material(x, y, rgba, ix, asset, group);
    input[i + 4] = mask;
    if (mask) usage |= mask >= 128 ? 4 : mask >= 64 ? 2 : 1;
  }
  if (!usage) continue;
  const id = asset.slice(assetRoot.length);
  data[id] = [x0, y0, width, height, pack(input)];
  const anchor = (group.item === 'pajama-top' || group.item === 'pajama-bottom') && id.includes('/female/')
    ? 159 : garmentAnchors[group.item];
  rows.push(`  [require('@/${asset}'), { id: '${id}', usage: ${usage}${group.item ? `, item: '${group.item}', anchor: ${anchor}` : ''} }],`);
}

fs.writeFileSync(path.join(feature, 'raster-color-packs.generated.json'), JSON.stringify(data, null, 0) + '\n');
fs.writeFileSync(path.join(feature, 'raster-color-assets.generated.ts'), [
  '// Generated with scripts/generate-raster-color-packs.cjs.',
  "import type { GarmentId } from './wardrobe-catalog';",
  '',
  'type ColorAsset = Readonly<{ id: string; usage: number; item?: GarmentId; anchor?: number }>;',
  'export const colorAssets = new Map<number, ColorAsset>([',
  ...rows, ']);', '',
].join('\n'));
console.log(`Packed ${rows.length} registered material rasters.`);
