const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { PNG } = require('pngjs');

const root = path.resolve(__dirname, '..');
const art = 'assets/characters/artwork/';
const feature = path.join(root, 'src/features/character/artwork');
const requireAsset = Module.prototype.require;
Module.prototype.require = function (id) {
  return id.startsWith('@/assets/') ? id.slice(2) : requireAsset.call(this, id);
};
require.extensions['.ts'] = (module, file) => module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, file);

const { maleAssembly, getCompatibleHairstyles } = require(path.join(feature, 'catalog.ts'));
const { femaleAssembly } = require(path.join(feature, 'female-assembly.ts'));
const { wardrobeCatalog, outfitPresets, approvedOutfits } = require(path.join(feature, 'wardrobe-catalog.ts'));
const { expansionArtwork } = require(path.join(feature, 'wardrobe-expansion-artwork.ts'));
const { resolveWardrobeArtwork } = require(path.join(feature, 'wardrobe-resolver.ts'));
const { resolveBodyPose } = require(path.join(feature, 'body-pose-catalog.ts'));
const { getColorLayerRequest, renderColorLayer } = require(path.join(feature, 'raster-color-engine.ts'));
const { colorAssets } = require(path.join(feature, 'raster-color-assets.generated.ts'));

const slot = (name) => Object.values(wardrobeCatalog).filter(item => item.slot === name).map(item => item.id);
const preset = outfitPresets.find(item => item.id === 'matching-pajamas');
const newItems = new Set(['pajama-top', 'pajama-bottom', 'plain-tshirt', 'sandals']);
const standalone = new Map();
let resolved = 0, seating = 0;

for (const body of [maleAssembly, femaleAssembly]) {
  assert.deepEqual(preset.outfits[body.id], {
    top: 'pajama-top', bottom: 'pajama-bottom', outerwear: null, footwear: 'sandals',
  });
  assert.equal(resolveBodyPose(body, 'seated-studying', approvedOutfits[body.id]).effectivePoseId, 'seated-studying');
  const variants = expansionArtwork[body.id];
  for (const { id: hair } of getCompatibleHairstyles(body)) {
    for (const top of slot('top')) for (const bottom of slot('bottom')) {
      for (const outerwear of [null, ...slot('outerwear')]) for (const footwear of slot('footwear')) {
        const outfit = { top, bottom, outerwear, footwear };
        const result = resolveWardrobeArtwork(body, outfit, new Set(), false, hair);
        assert.deepEqual(result.diagnostics, []);
        assert.deepEqual(result.missingHair, []);
        assert.equal(Boolean(result.coveredTop), Boolean(outerwear));
        const layers = new Map(result.layers.map(layer => [layer.id, layer]));
        assert.equal(layers.size, result.layers.length);
        for (const layer of result.layers) {
          assert.ok(fs.existsSync(path.join(root, layer.asset)), layer.asset);
          if (layer.asset.includes('/wardrobe/expansion/')) standalone.set(layer.asset, layer);
        }
        assert.ok(result.layers.some(layer => layer.slot === 'hair-front'));
        assert.ok(result.layers.some(layer => layer.slot === 'hair-back'));
        for (const id of ['body', bottom, footwear, 'right-hand', 'left-hand']) assert.ok(layers.has(id), id);
        assert.equal(layers.has(top), !outerwear || top === outerwear);
        const neckInsert = layers.get('pajama-neck-insert');
        if (top === 'pajama-top' && !outerwear) {
          assert.equal(neckInsert?.asset, variants.pajamaNeckInsert);
          assert.ok(layers.get('body').order < neckInsert.order && neckInsert.order < layers.get(top).order);
        } else assert.equal(neckInsert, undefined);
        if (top === 'plain-tshirt' && !outerwear) {
          assert.equal(layers.get('right-hand').asset, variants.tshirt[1]);
          assert.equal(layers.get('left-hand').asset, variants.tshirt[2]);
        }
        if (footwear === 'sandals') {
          const fit = variants.sandals.trousers[bottom];
          assert.equal(layers.get(footwear).asset, fit?.front ?? variants.sandals.front);
          assert.equal(layers.get('sandals-rear-rims').asset, fit?.rear ?? variants.sandals.rear);
          assert.equal(layers.get('sandals-contact-shadow').asset, fit?.shadow ?? variants.sandals.exposedShadow);
          assert.equal(layers.get('body-lower').asset,
            fit?.anatomy ?? art + 'wardrobe/' + body.id + '-bare-legs.png');
          const order = ['sandals-rear-rims', 'body-lower', 'sandals-contact-shadow', footwear, bottom];
          assert.ok(order.slice(1).every((id, i) => layers.get(id).order > layers.get(order[i]).order));
          const hidden = resolveWardrobeArtwork(body, outfit, new Set([footwear]), false, hair);
          assert.ok(hidden.layers.every(layer => !layer.id.startsWith('sandals')));
        }
        if (Object.values(outfit).some(id => newItems.has(id))) {
          const pose = resolveBodyPose(body, 'seated-studying', outfit);
          assert.equal(pose.status, 'unsupported-outfit');
          assert.equal(pose.effectivePoseId, 'standing');
          seating++;
        }
        resolved++;
      }
    }
  }
}
assert.equal(resolved, 1890);
assert.equal(seating, 1170);

function png(asset) {
  const bytes = fs.readFileSync(path.join(root, asset));
  assert.equal(bytes[24], 8);
  assert.equal(bytes[25], 6);
  const image = PNG.sync.read(bytes);
  assert.deepEqual([image.width, image.height], [512, 512], asset);
  assert.ok(image.data.some((value, index) => index % 4 === 3 && value > 0), asset);
  for (let i = 0; i < 512; i++) for (const p of [i, 511 * 512 + i, i * 512, i * 512 + 511]) {
    assert.equal(image.data[p * 4 + 3], 0, asset);
  }
  return image;
}

let recolored = 0;
for (const [asset, layer] of standalone) {
  const { data: artwork } = png(asset);
  if (layer.id.endsWith('-contact-shadow')) {
    assert.ok(!colorAssets.has(asset));
    continue;
  }
  const mask = png(asset.replace(/\.png$/, '.mask.png')).data;
  const entry = colorAssets.get(asset);
  assert.ok(entry, asset);
  const skin = ['hand', 'body'].includes(layer.slot);
  assert.equal(entry.usage, skin ? 2 : 1, asset);
  const item = layer.id.replace(/-rear-rims$/, '');
  assert.equal(entry.item, skin ? undefined : item);
  const request = getColorLayerRequest(layer, { skin: '#A67552', garments: { [item]: '#C5CDDD' } });
  assert.ok(request, asset);
  assert.equal(request.main, skin ? undefined : '#C5CDDD');
  assert.equal(request.skin, skin ? '#A67552' : undefined);
  const rendered = [request, { ...request, skin: undefined, main: undefined }].map(job =>
    PNG.sync.read(Buffer.from(renderColorLayer(job).split(',').at(-1), 'base64')).data);
  let changed = false;
  for (let i = 0; i < artwork.length; i += 4) {
    assert.equal(rendered[0][i + 3], artwork[i + 3], asset);
    if (mask[i + 3]) assert.ok(artwork[i + 3] > 0, asset);
    if (!artwork[i + 3]) continue;
    assert.ok(rendered[1].subarray(i, i + 4).equals(artwork.subarray(i, i + 4)), asset);
    const equal = rendered[0].subarray(i, i + 4).equals(artwork.subarray(i, i + 4));
    if (!mask[i + 3]) assert.ok(equal, asset);
    changed ||= !equal;
  }
  assert.ok(changed, asset);
  recolored++;
}
assert.equal(standalone.size, 46);
assert.equal(recolored, 38);
console.log(`${resolved} standing combinations, ${seating} seated fallbacks, ${standalone.size} fitted passes, and ${recolored} material masks passed.`);
