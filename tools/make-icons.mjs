import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SIZES = [16, 32, 48, 128];
const SAMPLES = 8;
const TILE = [0x10, 0x10, 0x10];
const WHITE = [0xfa, 0xfa, 0xfa];
const GRAY = [0xa4, 0xa4, 0xa4];

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

export function encodePng(width, height, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  const rows = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    rgba.copy(rows, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

function insideRoundedRect(px, py, { x, y, w, h, r }) {
  if (px < x || py < y || px > x + w || py > y + h) return false;
  const dx = Math.max(x + r - px, 0, px - (x + w - r));
  const dy = Math.max(y + r - py, 0, py - (y + h - r));
  return dx * dx + dy * dy <= r * r;
}

function logoShapes(size) {
  const pad = size * (size <= 16 ? 0.15 : 0.2);
  const unit = (size - 2 * pad) / 22;
  const stroke = size <= 16 ? 2.6 : size <= 32 ? 2.3 : 2;
  const at = (ux, uy, uw, uh, ur) => ({
    x: pad + (ux - 1) * unit,
    y: pad + (uy - 1) * unit,
    w: uw * unit,
    h: uh * unit,
    r: ur * unit
  });
  return {
    tile: { x: 0, y: 0, w: size, h: size, r: size * 0.22 },
    filled: [at(1, 1, 10, 10, 2.5), at(13, 1, 10, 10, 2.5), at(1, 13, 10, 10, 2.5)],
    ringOuter: at(13, 13, 10, 10, 2.5),
    ringInner: at(
      13 + stroke,
      13 + stroke,
      10 - 2 * stroke,
      10 - 2 * stroke,
      Math.max(2.5 - stroke, 0.5)
    )
  };
}

function colorAt(px, py, shapes) {
  if (!insideRoundedRect(px, py, shapes.tile)) return null;
  if (shapes.filled.some((s) => insideRoundedRect(px, py, s))) return WHITE;
  if (insideRoundedRect(px, py, shapes.ringOuter) && !insideRoundedRect(px, py, shapes.ringInner))
    return GRAY;
  return TILE;
}

export function renderIcon(size) {
  const shapes = logoShapes(size);
  const rgba = Buffer.alloc(size * size * 4);
  const total = SAMPLES * SAMPLES;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let covered = 0;
      for (let sy = 0; sy < SAMPLES; sy += 1) {
        for (let sx = 0; sx < SAMPLES; sx += 1) {
          const color = colorAt(x + (sx + 0.5) / SAMPLES, y + (sy + 0.5) / SAMPLES, shapes);
          if (!color) continue;
          r += color[0];
          g += color[1];
          b += color[2];
          covered += 1;
        }
      }
      const i = (y * size + x) * 4;
      if (covered > 0) {
        rgba[i] = Math.round(r / covered);
        rgba[i + 1] = Math.round(g / covered);
        rgba[i + 2] = Math.round(b / covered);
        rgba[i + 3] = Math.round((covered / total) * 255);
      }
    }
  }
  return encodePng(size, size, rgba);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const outDir = fileURLToPath(new URL('../icons/', import.meta.url));
  mkdirSync(outDir, { recursive: true });
  for (const size of SIZES) {
    const file = `${outDir}icon${size}.png`;
    writeFileSync(file, renderIcon(size));
    console.log(`wrote ${file}`);
  }
}
