import type { ColorConfiguration } from './color-config';
import type { StageLayer } from './raster-stage';
import { colorAssets } from './raster-color-assets.generated';
import { encodeColorPng, unpackRaster } from './raster-color-codec';

export type ColorLayerRequest = Readonly<{
  key: string;
  id: string;
  anchor: number;
  main?: string;
  skin?: string;
  eyes?: string;
}>;

type PackedRaster = readonly [x: number, y: number, width: number, height: number, packed: string];
type Rgb = readonly [number, number, number];
const skinChroma = [46, -8, -40] as const;
const facialBody = /(?:-standing\/body-[^/]+|\/(?:female|male)-(?:neck-body|uncovered-upper)|^seated-studying\/(?:male|female)\/head-neutral)\.png$/;
const sourceSkinLightness = 203;

function lightness(r: number, g: number, b: number) {
  return .2126 * r + .7152 * g + .0722 * b;
}

function ramp(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function mouthInterior(pixels: Uint8Array, offset: number, x: number, width: number) {
  // Locate the two lip strokes on this registered row before protecting the tongue.
  const isLip = (column: number) => {
    const i = offset + (column - x) * 5;
    return column >= x && column < x + width && pixels[i + 3] >= 128 && pixels[i + 1] < 132 &&
      (pixels[i] < 190 || pixels[i] - pixels[i + 1] > 77);
  };
  let left = 238;
  let right = 275;
  while (left < 251 && !isLip(left)) left++;
  while (right > 260 && !isLip(right)) right--;
  return left < 251 && right > 260 ? [left + 2, right - 2] : undefined;
}

function faceEdgeStrength(x: number, y: number, expression: string | undefined, closedEyes: boolean) {
  const side = Math.abs(x - 256);
  if (!expression && y >= 130 && y <= 213) {
    const ears = ramp((side - 61) / 8) * ramp((185 - y) / 6);
    const jaw = ramp((y - 183) / 11) * ramp((214 - y) / 5);
    if (ears || jaw) return Math.max(ears, jaw);
  }
  // The open eye band includes painted sclera and catchlights. Leave it intact.
  const brow = ramp((121 - y) / 4) * ramp((y - 95) / 4);
  const eyelid = closedEyes ? ramp((y - 119) / 6) * ramp((161 - y) / 6) : 0;
  const mouth = ramp((24 - side) / 5) * ramp((y - 163) / 7) * ramp((194 - y) / 5);
  return Math.max(brow, eyelid, mouth);
}

export function getColorLayerRequest(layer: StageLayer, colors: ColorConfiguration): ColorLayerRequest | undefined {
  if (!(colors.skin || colors.hair || colors.eyes || Object.keys(colors.garments).length)) return;
  const entry = colorAssets.get(layer.asset);
  if (!entry) return;
  const main = (entry.usage & 1) ? entry.item ? colors.garments[entry.item] : colors.hair : undefined;
  const skin = (entry.usage & 2) ? colors.skin : undefined;
  const eyes = (entry.usage & 4) ? colors.eyes : undefined;
  if (!(main || skin || eyes)) return;
  return {
    id: entry.id, anchor: entry.anchor ?? 108, main, skin, eyes,
    key: `${entry.id}|${main ?? ''}|${skin ?? ''}|${eyes ?? ''}`,
  };
}

function rgb(hex: string | undefined): Rgb | undefined {
  if (!hex) return;
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function shade(source: number, luma: number, anchor: number, target: number, chroma: number) {
  // Map both sides of the original material's lightness independently to keep
  // shadows and highlights ordered, even at the extremes of a new palette.
  const value = luma < anchor ? target * luma / anchor
    : target + (255 - target) * (luma - anchor) / (255 - anchor);
  return Math.max(0, Math.min(255, value + (source - luma) * chroma));
}

export function renderColorLayer(request: ColorLayerRequest) {
  // Keep the material data module off the original-color render path.
  const packs: Readonly<Record<string, PackedRaster | undefined>> = require('./raster-color-packs.generated.json');
  const pack = packs[request.id];
  if (!pack) throw new Error('Color material artwork is unavailable.');
  const [x, y, width, height, encoded] = pack;
  const pixels = unpackRaster(encoded, width * height * 5);
  const main = rgb(request.main);
  const skin = rgb(request.skin);
  const eyes = rgb(request.eyes);
  const skinLightness = skin ? lightness(...skin) : 0;
  // A pale matte is visible only when the selected skin is substantially darker.
  const depth = skin ? ramp((101 - skinLightness) / 26) : 0;
  const expression = request.id.startsWith('expressions/') ? request.id.slice(request.id.lastIndexOf('-') + 1, -4) : undefined;
  const refineFace = depth > 0 && (expression !== undefined || facialBody.test(request.id));
  const closedEyes = expression === 'happy' || expression === 'laughing' || expression === 'sleepy';
  const openSmile = expression === 'happy' || expression === 'laughing';
  const stride = 512 * 4 + 1;
  const scanlines = new Uint8Array(stride * 512);
  const previous = [0, 0, 0, 0];

  for (let row = 0, input = 0; row < height; row++) {
    const start = (y + row) * stride;
    scanlines[start] = 1; // PNG Sub filter
    let out = start + 1 + x * 4;
    previous.fill(0);
    const stageY = y + row;
    const interior = refineFace && openSmile && stageY >= 168 && stageY <= 187
      ? mouthInterior(pixels, input, x, width) : undefined;
    for (let col = 0; col < width; col++, input += 5, out += 4) {
      const alpha = pixels[input + 3];
      const material = pixels[input + 4];
      const target = material >= 128 ? eyes : material >= 64 ? skin : main;
      const weight = target ? (material & 63) / 63 : 0;
      const r = pixels[input];
      const g = pixels[input + 1];
      const b = pixels[input + 2];
      const luma = lightness(r, g, b);
      const anchor = material >= 128 ? 101 : material >= 64 ? sourceSkinLightness : request.anchor;
      const chroma = material >= 128 ? .14 : material >= 64 ? .30 : .22;
      const stageX = x + col;
      const lipProtection = interior ? ramp((stageX - interior[0] + 1) / 2) * ramp((interior[1] + 1 - stageX) / 2) : 0;
      const edge = refineFace && alpha && material < 128 && stageY >= 95 && stageY <= 213
        ? faceEdgeStrength(stageX, stageY, expression, closedEyes) * depth * (1 - lipProtection) *
          ramp((luma - 74) / 28) * ramp((r - g - 18) / 19) * ramp((g - b - 6) / 11) * (1 - ramp(weight))
        : 0;
      // Rebase the pale contribution of a mixed skin/ink pixel onto the selected skin.
      // The ink core and fully classified skin retain the original transfer.
      const coverage = edge ? Math.max(0, Math.min(1, (luma - 53) / (sourceSkinLightness - 53))) : 0;
      for (let channel = 0; channel < 3; channel++) {
        const original = pixels[input + channel];
        const tone = target && (material >= 64 && material < 128
          ? Math.max(0, Math.min(255, target[channel] + (luma - anchor) * .72 +
            (original - luma - skinChroma[channel]) * chroma))
          : shade(original, luma, anchor, target[channel], chroma));
        const amount = weight * (1 - lipProtection * depth);
        const base = target && amount ? original * (1 - amount) + (tone ?? original) * amount : original;
        const rebased = skin && edge ? luma + (skin[channel] - sourceSkinLightness) * coverage +
          (original - luma - skinChroma[channel] * coverage) * .20 : base;
        const value = Math.round(base + edge * (Math.max(0, Math.min(base, rebased)) - base));
        scanlines[out + channel] = value - previous[channel];
        previous[channel] = value;
      }
      scanlines[out + 3] = alpha - previous[3];
      previous[3] = alpha;
    }
    if (x + width < 512) {
      for (let channel = 0; channel < 4; channel++) scanlines[out + channel] = -previous[channel];
    }
  }
  return encodeColorPng(scanlines, 512, 512);
}
