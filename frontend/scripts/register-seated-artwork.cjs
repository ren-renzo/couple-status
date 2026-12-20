// Run from frontend: node scripts/register-seated-artwork.cjs male|female
const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');
const { unpackRaster } = require('../src/features/character/artwork/raster-color-codec.ts');
const colorPacks = require('../src/features/character/artwork/raster-color-packs.generated.json');

const body = process.argv[2];
if (body !== 'male' && body !== 'female') throw new Error('Select male or female.');
const root = path.resolve(__dirname, '../..');
const source = path.join(root, 'docs/design/seated-source-artwork/source-sheets');
const approved = path.join(root, 'frontend/assets/characters/artwork');
const output = path.join(root, 'docs/design/phase-00-3-1b-step-6-1/seated-studying', body);
const size = 512;
const read = (file) => PNG.sync.read(fs.readFileSync(file));
const canvas = () => new PNG({ width: size, height: size });
const clamp = (n) => Math.min(1, Math.max(0, n));
const write = (file, png) => fs.writeFileSync(path.join(output, file), PNG.sync.write(png));
const bodySheet = read(path.join(source, `${body}-body-parts.png`));
const clothes = read(path.join(source, 'starter-wardrobe.png'));
const chair = read(path.join(source, 'chair.png'));
const head = read(path.join(approved, `${body}-standing/body-registered.png`));

// Crop bounds come from the source alpha islands. Stage placements are measured
// against the standing neck seam and the approved seated reference proportions.
// Each placement uses one uniform scale for that piece.
const male = body === 'male';
const fit = male ? {
  neck: [[109,114,327,372], [211,198,.412]], torso: [[507,89,748,377], [206,224,.417]],
  legs: [[892,38,1181,409], [200,317,.395]],
  farArm: [[113,499,283,784], [184,242,.303]], nearArm: [[545,499,708,784], [277,242,.303]],
  farHand: [[856,589,1026,700], [199,298,.249]], nearHand: [[1048,589,1217,700], [273,298,.249]],
  top: ['sweater',[18,158,455,576],[187,210,.316]],
  bottom: ['pants',[471,144,827,568],[201,325,.310]],
  shoes: ['sneakers',[[882,313,1058,529],[1061,312,1233,529]],[[209,444,.235],[262,444,.235]]],
  chair: [159,215,.300],
} : {
  neck: [[114,76,378,433], [206,199,.381]], torso: [[114,76,378,433], [206,203,.381]],
  legs: [[492,55,791,471], [203,329,.360]],
  farArm: [[129,548,295,836], [187,241,.310]], nearArm: [[539,548,705,836], [273,241,.310]],
  farHand: [[876,630,1021,769], [210,310,.243]], nearHand: [[1040,630,1185,769], [268,310,.243]],
  top: ['cardigan',[22,682,451,1071],[182,207,.340]],
  bottom: ['skirt',[438,755,875,1079],[190,323,.302]],
  shoes: ['boots',[[890,762,1062,1043],[1064,761,1235,1043]],[[207,430,.230],[266,430,.230]]],
  chair: [161,212,.294],
};

function mainIsland(image, [left, top, right, bottom]) {
  const width = right - left, height = bottom - top;
  const unseen = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    unseen[y * width + x] = image.data[((y + top) * image.width + x + left) * 4 + 3] > 96;
  }
  let largest = [];
  for (let start = 0; start < unseen.length; start++) {
    if (!unseen[start]) continue;
    const component = [start];
    unseen[start] = 0;
    for (let i = 0; i < component.length; i++) {
      const position = component[i], column = position % width;
      for (const neighbor of [column ? position - 1 : -1, column + 1 < width ? position + 1 : -1,
        position - width, position + width]) {
        if (!unseen[neighbor]) continue;
        unseen[neighbor] = 0;
        component.push(neighbor);
      }
    }
    if (component.length > largest.length) largest = component;
  }
  const kept = new Uint8Array(width * height);
  for (const position of largest) {
    const column = position % width;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (column + dx >= 0 && column + dx < width) kept[position + dy * width + dx] = 1;
    }
  }
  return kept;
}

function sample(image, bounds, placement, output = canvas()) {
  const [left, top, right, bottom] = bounds;
  const [ox, oy, scale] = placement;
  const island = mainIsland(image, bounds);
  for (let y = oy; y < oy + (bottom - top) * scale && y < size; y++) {
    for (let x = ox; x < ox + (right - left) * scale && x < size; x++) {
      const sx = left + (x - ox + .5) / scale - .5;
      const sy = top + (y - oy + .5) / scale - .5;
      const ix = Math.floor(sx), iy = Math.floor(sy);
      let alpha = 0;
      const sum = [0, 0, 0];
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
        const px = ix + dx, py = iy + dy;
        if (px < left || px >= right || py < top || py >= bottom || !island[(py - top) * (right - left) + px - left]) continue;
        const index = (py * image.width + px) * 4;
        const opacity = clamp((image.data[index + 3] - 12) / 236);
        const weight = opacity * (1 - Math.abs(px - sx)) * (1 - Math.abs(py - sy));
        alpha += weight;
        for (let c = 0; c < 3; c++) sum[c] += image.data[index + c] * weight;
      }
      if (alpha < 2 / 255) continue;
      const to = (y * size + x) * 4;
      for (let c = 0; c < 3; c++) output.data[to + c] = Math.round(sum[c] / alpha);
      output.data[to + 3] = Math.round(alpha * 255);
    }
  }
  return output;
}

function clip(image, contains) {
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (!contains(x, y)) image.data.fill(0, (y * size + x) * 4, (y * size + x + 1) * 4);
  }
  return image;
}

function feather(image, coverage) {
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    const alpha = Math.round(image.data[i + 3] * clamp(coverage(x, y)));
    if (!alpha) image.data.fill(0, i, i + 4);
    else image.data[i + 3] = alpha;
  }
  return image;
}

function shadeSeat(image, clothing, top, bottom) {
  // Limit contact shading to the seat surface beside the hip and thigh silhouette.
  // The chair texture and alpha remain the source of the complete furniture shape.
  for (let y = top; y < bottom; y++) for (let x = 182; x < 329; x++) {
    const i = (y * size + x) * 4;
    if (!image.data[i + 3] || clothing.data[i + 3] >= 224) continue;
    let nearest = 0;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -8; dx <= 8; dx++) {
      const falloff = clamp(1 - Math.hypot(dx / 8, dy / 4));
      const opacity = clothing.data[((y + dy) * size + x + dx) * 4 + 3] / 255;
      nearest = Math.max(nearest, falloff * opacity);
    }
    const seatFade = clamp((y - top) / 5) * clamp((bottom - y) / 7);
    const amount = .15 * nearest * seatFade;
    for (let c = 0; c < 3; c++) image.data[i + c] = Math.round(image.data[i + c] * (1 - amount));
  }
  return image;
}

function over(destination, layer) {
  for (let i = 0; i < layer.data.length; i += 4) {
    const a = layer.data[i + 3] / 255;
    if (!a) continue;
    const old = destination.data[i + 3] / 255 * (1 - a);
    for (let c = 0; c < 3; c++) destination.data[i + c] = Math.round((layer.data[i + c] * a + destination.data[i + c] * old) / (a + old));
    destination.data[i + 3] = Math.round((a + old) * 255);
  }
}

function mask(layer, kind, id) {
  const result = canvas();
  for (let i = 0; i < layer.data.length; i += 4) {
    const [r, g, b, a] = layer.data.subarray(i, i + 4);
    const light = .2126 * r + .7152 * g + .0722 * b;
    const strength = kind === 'skin' ? clamp((r - 171) / 66) * clamp((g - 105) / 55) * clamp((r - g - 16) / 23) : clamp((light - 40) / 36);
    const x = i / 4 % size, y = Math.floor(i / 4 / size);
    const skinRegion = id === 'torso' ? (male ? 0 : clamp((Math.abs(x - 256) - 36) / 7) * clamp((248 - y) / 8))
      : id === 'hips-and-legs' ? clamp((y - (male ? 365 : 377)) / 4) : 1;
    result.data.fill(a ? Math.round(255 * strength * skinRegion) : 0, i, i + 3);
    result.data[i + 3] = 255;
  }
  return result;
}

fs.mkdirSync(output, { recursive: true });
const layer = {};
const materials = {};
function save(id, image, material) {
  layer[id] = image;
  write(`${id}.png`, image);
  if (material) {
    const filename = `${id}-${material}-mask.png`;
    write(filename, mask(image, material, id));
    materials[id] = [{ material, filename }];
  }
}

save('head-neutral', clip(head, (_, y) => y < 207));
function approvedMask(id, original, material, band) {
  const [left, top, width, height, packed] = colorPacks[original];
  const packedPixels = unpackRaster(packed, width * height * 5);
  const image = canvas();
  for (let i = 3; i < image.data.length; i += 4) image.data[i] = 255;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const packedMaterial = packedPixels[(y * width + x) * 5 + 4];
    const to = ((top + y) * size + left + x) * 4;
    if (!layer[id].data[to + 3] || packedMaterial < band || packedMaterial >= band + 64) continue;
    image.data.fill(Math.round((packedMaterial & 63) * 255 / 63), to, to + 3);
  }
  const filename = `${id}-${material}-mask.png`;
  write(filename, image);
  return { material, filename };
}
const approvedHead = `${body}-standing/body-registered.png`;
materials['head-neutral'] = [approvedMask('head-neutral', approvedHead, 'skin', 64), approvedMask('head-neutral', approvedHead, 'eyes', 128)];
save('neck-join', feather(sample(bodySheet, ...fit.neck), (x, y) => {
  const side = Math.abs(x - 256);
  const collar = male ? 222.8 - .025 * side ** 2 : 227 - .47 * side;
  return Math.min((collar - y) / 1.35, (16.5 - side) / 1.4);
}), 'skin');
save('torso', clip(sample(bodySheet, ...fit.torso), (_, y) => y >= (male ? 224 : 218)), male ? undefined : 'skin');
save('hips-and-legs', sample(bodySheet, ...fit.legs), 'skin');
if (!male) {
  save('exposed-legs', clip(sample(bodySheet, ...fit.legs), (x, y) => {
    const cuffCenter = x < 256 ? 226 : 285;
    return y >= 400 && y < 437 - .016 * (x - cuffCenter) ** 2;
  }), 'skin');
}
for (const [id, key] of [['far-arm','farArm'],['near-arm','nearArm'],['far-hand','farHand'],['near-hand','nearHand']]) {
  save(id, sample(bodySheet, ...fit[key]), 'skin');
}
const bottom = `bottom-${fit.bottom[0]}`;
const top = `top-${fit.top[0]}`;
const footwear = `footwear-${fit.shoes[0]}`;
save(bottom, sample(clothes, fit.bottom[1], fit.bottom[2]), 'bottom');
const topPass = sample(clothes, fit.top[1], fit.top[2]);
if (male) {
  // The draft sweater paints both sides of the open hem. Keep the front roll.
  feather(topPass, (x, y) => (329.7 + .0029 * (x - 256) ** 2 - y) / 1.15);
}
save(top, topPass, 'top');
save('chair', shadeSeat(sample(chair, [185,307,836,1277], fit.chair), layer[bottom], male ? 344 : 340, male ? 378 : 372));
const shoes = canvas();
fit.shoes[1].forEach((bounds, i) => sample(clothes, bounds, fit.shoes[2][i], shoes));
save(footwear, shoes, 'footwear');

const hairs = male ? ['m1-soft-messy','m2-side-part','m3-textured-short'] : ['f1-long-wavy','f2-short-bob','f3-high-ponytail'];
const expressions = ['neutral','happy','laughing','focused','surprised','sad','sleepy','tired'];
const standing = `${body}-standing`;
const refs = { hairs: Object.fromEntries(hairs.map((hair) => [hair, {
  back: `${standing}/${hair}-rear.png`, front: `${standing}/${hair}-front.png`,
}])), expressions: Object.fromEntries(expressions.slice(1).map((face) => [face, `expressions/${body}-${face}.png`])),
glasses: `${standing}/round-glasses.png`, ribbons: male ? {} : {
  [hairs[0]]: `${standing}/ribbon.png`, [hairs[1]]: `${standing}/ribbon.png`, [hairs[2]]: 'accessories/f3-ribbon.png',
} };
const seatedHairPasses = {};
if (!male) {
  for (const [original, points] of [
    [refs.hairs[hairs[1]].front, [[199,24],[333,33],[300,106],[380,114],[382,120],[128,146]]],
    [refs.hairs[hairs[2]].back, [[409,188]]],
  ]) {
    const id = path.basename(original, '.png');
    const image = read(path.join(approved, original));
    for (const [x, y] of points) {
      const i = (y * size + x) * 4;
      image.data.fill(0, i, i + 4);
    }
    save(id, image);
    materials[id] = [approvedMask(id, original, 'hair', 0)];
    seatedHairPasses[original] = id;
  }
}
const starter = ['chair','rear-hair',...(!male ? ['exposed-legs'] : []),bottom,footwear,top,'neck-join','head-neutral','expression','eyewear','front-hair','ribbon','far-hand','near-hand'];
const base = ['chair','rear-hair','hips-and-legs','neck-join','torso','far-arm','near-arm','head-neutral','expression','eyewear','front-hair','ribbon','far-hand','near-hand'];

function compose(hair, expression, glasses, ribbon, order) {
  const art = canvas();
  const shared = { 'rear-hair': refs.hairs[hair].back, 'front-hair': refs.hairs[hair].front,
    expression: refs.expressions[expression], eyewear: glasses && refs.glasses, ribbon: ribbon && refs.ribbons[hair] };
  for (const id of order) {
    const original = shared[id];
    const pass = layer[id] ?? (original ? layer[seatedHairPasses[original]] ?? read(path.join(approved, original)) : undefined);
    if (pass) over(art, pass);
  }
  return art;
}

write('starter-review.png', compose(hairs[0], 'neutral', male, false, starter));
write('body-review.png', compose(hairs[0], 'neutral', false, false, base));
const comparison = new PNG({ width: 4 * 256, height: 2 * 256 });
expressions.forEach((face, i) => {
  const hair = hairs[i % hairs.length];
  const image = compose(hair, face, i % 2 === 1, !male && i > 0, starter);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const from = (2 * y * size + 2 * x) * 4;
    const to = ((Math.floor(i / 4) * 256 + y) * comparison.width + i % 4 * 256 + x) * 4;
    const alpha = image.data[from + 3] / 255;
    for (let c = 0; c < 3; c++) comparison.data[to + c] = Math.round(image.data[from + c] * alpha + [248,241,230][c] * (1 - alpha));
    comparison.data[to + 3] = 255;
  }
});
write('expression-and-hair-review.png', comparison);

const landmarks = male ? {
  neckJoin:[256,207], rightShoulder:[216,227], leftShoulder:[295,227], rightElbow:[198,280], leftElbow:[312,279],
  rightWrist:[213,310], leftWrist:[294,309], rightHand:[221,315], leftHand:[289,315], waist:[255,330],
  rightHip:[224,344], leftHip:[286,344], rightKnee:[227,378], leftKnee:[284,378],
  rightAnkle:[228,451], leftAnkle:[281,451], rightSole:[229,493], leftSole:[281,493], seatContact:[256,375],
} : {
  neckJoin:[256,207], rightShoulder:[214,227], leftShoulder:[294,227], rightElbow:[200,283], leftElbow:[308,283],
  rightWrist:[219,322], leftWrist:[293,322], rightHand:[228,329], leftHand:[284,329], waist:[256,331],
  rightHip:[226,347], leftHip:[286,347], rightKnee:[228,403], leftKnee:[281,403],
  rightAnkle:[226,437], leftAnkle:[285,437], rightSole:[228,493], leftSole:[285,493], seatContact:[256,370],
};
const manifest = { body, pose: 'seated-studying', status: 'registration-review', canvas: [512,512], origin: [0,0],
  starterOutfit: [fit.top[0],fit.bottom[0],fit.shoes[0]], headTranslation: [0,0],
  placements: fit, materialMasks: materials, referencesFromApprovedArtwork: refs, seatedHairPasses, orders: { starter, body: base },
  landmarks: { crown: [256,28], chin: [256,204], headPin: male ? [256,76] : [256,75],
    rightTemple: male ? [179,111] : [178,119], leftTemple: male ? [333,111] : [334,119],
    rightPupil: male ? [224,149] : [224,150], leftPupil: [289,150], rightEar: [180,165], leftEar: [333,165],
    neck: landmarks.neckJoin, ...landmarks },
  attachments: { rightCuff: landmarks.rightWrist, leftCuff: landmarks.leftWrist,
    rightShoeOpening: male ? [230,450] : [227,434], leftShoeOpening: male ? [282,450] : [285,434],
    rightHandContact: landmarks.rightHand, leftHandContact: landmarks.leftHand },
  pendingAttachments: ['deskNearEdge','deskFarEdge','studySurface'],
};
fs.writeFileSync(path.join(output, 'registration.json'), JSON.stringify(manifest, null, 2) + '\n');

function masterImage(id, file, hidden = false) {
  return `  <g id="${id}" inkscape:groupmode="layer" inkscape:label="${id}"${hidden ? ' style="display:none"' : ''}><image href="${file}" width="512" height="512"/></g>`;
}
const relativeApproved = path.relative(output, approved).replaceAll('\\', '/');
const sharedLayers = { 'rear-hair': refs.hairs[hairs[0]].back, 'front-hair': refs.hairs[hairs[0]].front, eyewear: male && refs.glasses };
const svgLayers = starter.flatMap((id) => layer[id] ? [masterImage(id, `${id}.png`)]
  : sharedLayers[id] ? [masterImage(id, `${relativeApproved}/${sharedLayers[id]}`)] : []);
const inspectionLayers = base.filter((id) => layer[id] && !starter.includes(id)).map((id) => masterImage(id, `${id}.png`, true));
const svg = ['<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="0 0 512 512" width="512" height="512">',
  ...svgLayers, ...inspectionLayers, '</svg>', ''].join('\n');
fs.writeFileSync(path.join(output, 'assembly.svg'), svg);

const markerGroups = [
  { label: 'Head registration', color: '#9c4f9a', points: ['headPin','rightTemple','leftTemple','rightPupil','leftPupil','chin'] },
  { label: 'Body joints', color: '#19786b', points: ['neckJoin','rightShoulder','leftShoulder','rightElbow','leftElbow',
    'waist','rightHip','leftHip','rightKnee','leftKnee','rightAnkle','leftAnkle','rightSole','leftSole'] },
  { label: 'Hand, cuff, shoe, and seat contacts', color: '#a05018', points: ['rightCuff','leftCuff','rightShoeOpening',
    'leftShoeOpening','rightHandContact','leftHandContact','seatContact'] },
];
const measured = { ...manifest.landmarks, ...manifest.attachments };
const diagram = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 592" width="512" height="592">',
  '<rect width="512" height="592" fill="#faf3e8"/>', '<image href="starter-review.png" width="512" height="512"/>',
  ...markerGroups.flatMap(({ color, label, points }, i) => [
    ...points.map((point) => `<circle cx="${measured[point][0]}" cy="${measured[point][1]}" r="3.5" fill="${color}" stroke="white"><title>${point}</title></circle>`),
    `<text x="20" y="${530 + 22 * i}" fill="${color}" font-family="sans-serif" font-size="15">${label}</text>`,
  ]), '</svg>', ''].join('\n');
fs.writeFileSync(path.join(output, 'landmark-review.svg'), diagram);
console.log(`Registered ${body}: ${Object.keys(layer).length} passes and ${Object.values(materials).flat().length} masks.`);
