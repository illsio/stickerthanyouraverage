// Generates simple, self-contained PNG "sticker" images into ../seed-images.
// No external assets -> fully copyright-safe and reproducible.
// Run once: `node prisma/generate-seed-images.js`
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, '..', 'seed-images');

const palettes = [
  [42, 24, 16], [80, 30, 20], [120, 50, 25], [60, 40, 30],
  [150, 60, 40], [90, 35, 28], [110, 45, 22], [70, 25, 18],
];
const accents = [
  [201, 122, 74], [196, 78, 58], [230, 220, 200], [180, 90, 50],
  [210, 140, 90], [160, 64, 48], [240, 235, 220], [200, 100, 70],
];

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function makePng(width, height, drawPixel) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 3 + 1);
    raw[rowStart] = 0; // filter type 0
    for (let x = 0; x < width; x++) {
      const [r, g, b] = drawPixel(x, y);
      const p = rowStart + 1 + x * 3;
      raw[p] = r; raw[p + 1] = g; raw[p + 2] = b;
    }
  }
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8-bit, truecolor
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function drawSticker(seed) {
  const bg = palettes[seed % palettes.length];
  const ac = accents[(seed * 3 + 1) % accents.length];
  const w = 360 + (seed % 3) * 40;
  const h = 360 + ((seed * 7) % 3) * 40;
  const cx = w / 2, cy = h / 2;
  const rad = Math.min(w, h) * (0.28 + ((seed % 5) * 0.03));
  const stripe = 26 + (seed % 4) * 8;
  return makePng(w, h, (x, y) => {
    const dx = x - cx, dy = y - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < rad) {
      // accent disc with diagonal stripes
      if (Math.floor((x + y) / stripe) % 2 === 0) return ac;
      return [Math.min(255, ac[0] + 25), Math.min(255, ac[1] + 25), Math.min(255, ac[2] + 25)];
    }
    if (dist < rad + 8) return [20, 14, 10]; // outline
    return bg;
  });
}

fs.mkdirSync(outDir, { recursive: true });
const names = [
  'kiez-tag', 'street-paste', 'rust-circle', 'copper-blast', 'urban-mark',
  'wall-icon', 'archive-dot', 'collage-piece', 'paste-up', 'spray-stamp',
  'block-print', 'alley-art',
];
names.forEach((name, i) => {
  const png = drawSticker(i + 1);
  fs.writeFileSync(path.join(outDir, `${name}.png`), png);
  console.log('wrote', name + '.png', png.length, 'bytes');
});
console.log('Done. Generated', names.length, 'seed images into', outDir);
