// From frontend: node scripts/register-study-props.cjs
const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');

const source = path.resolve(__dirname, '../../docs/design/character-assets/isolated/props');
const destination = path.resolve(__dirname, '../assets/characters/artwork/study-props');
const size = 512;
const clamp = (n) => Math.max(0, Math.min(1, n));
const read = (name) => PNG.sync.read(fs.readFileSync(path.join(source, `${name}.png`)));
const canvas = () => new PNG({ width: size, height: size });

function fit(image, { origin, pivot = [0, 0], scale, degrees = 0 }) {
  const result = canvas();
  const angle = degrees * Math.PI / 180;
  const cosine = Math.cos(angle), sine = Math.sin(angle);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (x + .5 - origin[0]) / scale, dy = (y + .5 - origin[1]) / scale;
    const sx = pivot[0] + cosine * dx + sine * dy - .5;
    const sy = pivot[1] - sine * dx + cosine * dy - .5;
    const ix = Math.floor(sx), iy = Math.floor(sy);
    if (ix < -1 || iy < -1 || ix >= image.width || iy >= image.height) continue;
    const rgb = [0, 0, 0];
    let coverage = 0;
    for (let ny = iy; ny <= iy + 1; ny++) for (let nx = ix; nx <= ix + 1; nx++) {
      if (nx < 0 || ny < 0 || nx >= image.width || ny >= image.height) continue;
      const start = (ny * image.width + nx) * 4;
      // Suppress the source's faint bleed and interpolate premultiplied edges.
      const weight = clamp((image.data[start + 3] - 10) / 240) * (1 - Math.abs(nx - sx)) * (1 - Math.abs(ny - sy));
      coverage += weight;
      for (let c = 0; c < 3; c++) rgb[c] += weight * image.data[start + c];
    }
    if (coverage < 2 / 255) continue;
    const i = (y * size + x) * 4;
    for (let c = 0; c < 3; c++) result.data[i + c] = Math.round(rgb[c] / coverage);
    result.data[i + 3] = Math.round(255 * coverage);
  }
  return result;
}

function write(file, png) {
  fs.writeFileSync(path.join(destination, `${file}.png`), PNG.sync.write(png));
}

fs.mkdirSync(destination, { recursive: true });
const desk = read('desk');
const desks = {
  male: { origin: [61, 190], scale: 1.19 },
  female: { origin: [81, 220], scale: 1.07 },
};
for (const [body, placement] of Object.entries(desks)) {
  const assembled = fit(desk, placement);
  const passes = { surface: canvas(), edge: canvas(), support: canvas() };
  // Match the horizontal lines at the front lip and the lower apron. Split
  // the fitted image after resampling so recomposition has no alpha seams.
  for (let y = 0; y < size; y++) {
    const sourceRow = (y + .5 - placement.origin[1]) / placement.scale;
    const pass = sourceRow < 114 ? passes.surface : sourceRow < 134 ? passes.edge : passes.support;
    assembled.data.copy(pass.data, y * size * 4, y * size * 4, (y + 1) * size * 4);
  }
  for (const [part, image] of Object.entries(passes)) write(`${body}-desk-${part}`, image);
}

write('notebook', fit(read('notebook'), { origin: [254, 305], pivot: [110, 112], scale: .175, degrees: -7 }));
write('textbook', fit(read('book-stack'), { origin: [149, 302], pivot: [139, 106], scale: .182 }));
write('pencil', fit(read('pencil'), { origin: [261, 316], pivot: [68, 115], scale: .124, degrees: 49 }));
console.log('Registered six desk passes and three loose props. Existing seated chair passes are reused.');
