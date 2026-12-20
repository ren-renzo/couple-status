const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const base64Values = new Uint8Array(128);
for (let i = 0; i < alphabet.length; i++) base64Values[alphabet.charCodeAt(i)] = i;

export function unpackRaster(encoded: string, size: number) {
  const input = new Uint8Array(encoded.length / 4 * 3);
  for (let i = 0, pos = 0; i < encoded.length; i += 4) {
    const bits = (base64Values[encoded.charCodeAt(i)] << 18) |
      (base64Values[encoded.charCodeAt(i + 1)] << 12) |
      (base64Values[encoded.charCodeAt(i + 2)] << 6) | base64Values[encoded.charCodeAt(i + 3)];
    input[pos++] = bits >> 16;
    input[pos++] = bits >> 8;
    input[pos++] = bits;
  }
  const output = new Uint8Array(size);
  let i = 0;
  let pos = 0;
  while (pos < output.length && i < input.length) {
    const token = input[i++];
    if (token < 128) {
      const length = token + 1;
      output.set(input.subarray(i, i + length), pos);
      i += length;
      pos += length;
    } else {
      const length = (token & 127) + 4;
      const offset = input[i++] | (input[i++] << 8);
      if (offset === 0 || offset > pos || pos + length > output.length) throw new Error('Invalid raster material data.');
      for (let count = 0; count < length; count++) {
        output[pos] = output[pos - offset];
        pos++;
      }
    }
  }
  if (pos !== output.length) throw new Error('Incomplete raster material data.');
  return output;
}

const lengthBase = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const distanceBase = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];

function reverseBits(value: number, count: number) {
  let result = 0;
  for (let i = 0; i < count; i++) result = (result << 1) | ((value >> i) & 1);
  return result;
}

const literals = Array.from({ length: 288 }, (_, i) => {
  if (i < 144) return [reverseBits(i + 48, 8), 8];
  if (i < 256) return [reverseBits(i + 256, 9), 9];
  if (i < 280) return [reverseBits(i - 256, 7), 7];
  return [reverseBits(i - 88, 8), 8];
});

// PNG IDAT uses the standard zlib wrapper and a single fixed-Huffman block.
function deflate(input: Uint8Array) {
  const bytes = new Uint8Array(input.length * 2 + 10);
  let end = 2;
  bytes.set([0x78, 0x01]);
  let buffer = 0;
  let used = 0;
  function write(value: number, count: number) {
    buffer |= value << used;
    used += count;
    while (used >= 8) {
      bytes[end++] = buffer & 255;
      buffer >>>= 8;
      used -= 8;
    }
  }
  function literal(value: number) {
    const [code, bits] = literals[value];
    write(code, bits);
  }
  const locations = new Int32Array(65536).fill(-1);
  const hash = (i: number) => ((input[i] * 251 + input[i + 1]) * 251 + input[i + 2]) & 65535;
  write(3, 3);
  for (let i = 0; i < input.length;) {
    const remaining = input.length - i;
    const key = remaining >= 3 ? hash(i) : 0;
    const found = locations[key];
    locations[key] = i;
    const distance = i - found;
    let length = 0;
    if (found >= 0 && distance <= 32768 && remaining >= 4) {
      const maximum = Math.min(remaining, 258);
      while (length < maximum && input[i + length] === input[found + length]) length++;
    }
    if (length < 4) {
      literal(input[i++]);
      continue;
    }
    let lengthCode = lengthBase.length - 1;
    while (length < lengthBase[lengthCode]) lengthCode--;
    const lengthBits = lengthCode >= 8 && lengthCode < 28 ? (lengthCode >> 2) - 1 : 0;
    literal(257 + lengthCode);
    write(length - lengthBase[lengthCode], lengthBits);
    let distanceCode = distanceBase.length - 1;
    while (distance < distanceBase[distanceCode]) distanceCode--;
    write(reverseBits(distanceCode, 5), 5);
    write(distance - distanceBase[distanceCode], Math.max(0, (distanceCode >> 1) - 1));
    i += length;
  }
  literal(256);
  if (used > 0) bytes[end++] = buffer & 255;
  let a = 1;
  let b = 0;
  for (let i = 0; i < input.length; i++) {
    a += input[i];
    b += a;
    if (i % 5552 === 5551) { a %= 65521; b %= 65521; }
  }
  new DataView(bytes.buffer).setUint32(end, ((b % 65521) << 16) | (a % 65521));
  return bytes.subarray(0, end + 4);
}

const crc = Uint32Array.from({ length: 256 }, (_, i) => {
  for (let bit = 0; bit < 8; bit++) i = (i >>> 1) ^ ((i & 1) ? 0xedb88320 : 0);
  return i >>> 0;
});

function chunk(target: Uint8Array, start: number, name: string, data: Uint8Array) {
  const view = new DataView(target.buffer);
  view.setUint32(start, data.length);
  for (let i = 0; i < 4; i++) target[start + i + 4] = name.charCodeAt(i);
  target.set(data, start + 8);
  let checksum = 0xffffffff;
  for (let i = start + 4; i < start + 8 + data.length; i++) {
    checksum = (checksum >>> 8) ^ crc[(checksum ^ target[i]) & 255];
  }
  view.setUint32(start + 8 + data.length, checksum ^ 0xffffffff);
  return start + 12 + data.length;
}

export function encodeColorPng(scanlines: Uint8Array, width: number, height: number) {
  const compressed = deflate(scanlines);
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header.set([8, 6], 8);
  const bytes = new Uint8Array(57 + compressed.length);
  bytes.set([137, 80, 78, 71, 13, 10, 26, 10]);
  let offset = chunk(bytes, 8, 'IHDR', header);
  offset = chunk(bytes, offset, 'IDAT', compressed);
  chunk(bytes, offset, 'IEND', new Uint8Array());
  const parts: string[] = [];
  let part = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const first = bytes[i];
    const second = bytes[i + 1] ?? 0;
    const third = bytes[i + 2] ?? 0;
    part += alphabet[first >> 2] + alphabet[((first & 3) << 4) | (second >> 4)] +
      (i + 1 < bytes.length ? alphabet[((second & 15) << 2) | (third >> 6)] : '=') +
      (i + 2 < bytes.length ? alphabet[third & 63] : '=');
    if (part.length >= 4096) { parts.push(part); part = ''; }
  }
  return 'data:image/png;base64,' + parts.join('') + part;
}
