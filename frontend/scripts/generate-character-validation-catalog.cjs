const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const ts = require('typescript');

const artwork = '../src/features/character/artwork/';
const load = Module.prototype.require;
Module.prototype.require = function (id) {
  return id.startsWith('@/assets/') ? id : load.call(this, id);
};
require.extensions['.ts'] = (module, file) => module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, file);

const { maleAssembly, getCompatibleHairstyles, resolveHairstyle } = require(artwork + 'catalog.ts');
const { femaleAssembly } = require(artwork + 'female-assembly.ts');
const { wardrobeCatalog, wardrobeSlots } = require(artwork + 'wardrobe-catalog.ts');
const { inspectWardrobeItem } = require(artwork + 'wardrobe-resolver.ts');
const { accessoryCatalog, accessorySlots, resolveAccessory } = require(artwork + 'accessory-catalog.ts');

const catalog = Object.fromEntries([maleAssembly, femaleAssembly].map(body => {
  const hairstyles = getCompatibleHairstyles(body).map(style => style.id).filter(id => !resolveHairstyle(body, id).missingHair.length);
  const wardrobe = Object.fromEntries(wardrobeSlots.map(slot => [slot, Object.fromEntries(
    Object.values(wardrobeCatalog).filter(item => item.slot === slot && !inspectWardrobeItem(body, item.id, slot).issue)
      .map(item => [item.id, item.variants[body.id].incompatibleWith ?? []]),
  )]));
  const accessories = Object.fromEntries(accessorySlots.map(slot => [slot, Object.fromEntries(
    Object.values(accessoryCatalog).filter(item => item.slot === slot).flatMap(item => {
      const fits = hairstyles.filter(hairstyle => !resolveAccessory(item, {
        body: body.id, hairstyle, pose: 'standing', outfit: {},
      }).issue);
      return fits.length ? [[item.id, { hairstyles: fits, excludedGarments: item.excludedGarments ?? [] }]] : [];
    }),
  )]));
  return [body.id, { hairstyles, wardrobe, accessories }];
}));

const output = path.resolve(__dirname, '../../backend/src/modules/character/character.catalog.generated.json');
const json = JSON.stringify(catalog, null, 2) + '\n';
if (process.argv.includes('--check')) assert.deepEqual(JSON.parse(fs.readFileSync(output, 'utf8')), catalog);
else fs.writeFileSync(output, json);
