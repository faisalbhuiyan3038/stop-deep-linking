// Generates the extension icons (blue rounded square, white phone outline, red "no" slash).
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};

function icon(size) {
  const S = 4; // supersampling
  const px = Buffer.alloc(size * size * 4);
  const blend = (i, [r, g, b], a) => {
    const A = a + px[i + 3] / 255 * (1 - a);
    if (!A) return;
    for (const [k, v] of [[0, r], [1, g], [2, b]]) px[i + k] = Math.round((v * a + px[i + k] * (px[i + 3] / 255) * (1 - a)) / A);
    px[i + 3] = Math.round(A * 255);
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const cov = { bg: 0, phone: 0, slash: 0 };
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const u = (x + (sx + .5) / S) / size, v = (y + (sy + .5) / S) / size;
      // rounded square
      const r = .22, dx = Math.max(Math.abs(u - .5) - (.5 - r), 0), dy = Math.max(Math.abs(v - .5) - (.5 - r), 0);
      if (dx * dx + dy * dy <= r * r) cov.bg++;
      // phone outline
      const pw = .19, ph = .3, t = .055;
      const inOuter = Math.abs(u - .5) <= pw && Math.abs(v - .5) <= ph;
      const inInner = Math.abs(u - .5) <= pw - t && Math.abs(v - .5) <= ph - t;
      if (inOuter && !inInner) cov.phone++;
      // slash (top-left to bottom-right)
      const d = Math.abs((u - .5) - (v - .5)) / Math.SQRT2;
      if (d <= .055 && Math.abs(u - .5) <= .36 && Math.abs(v - .5) <= .36) cov.slash++;
    }
    const i = (y * size + x) * 4, n = S * S;
    blend(i, [39, 84, 197], cov.bg / n);
    blend(i, [255, 255, 255], cov.phone / n);
    blend(i, [255, 77, 94], cov.slash / n);
  }
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const out = new URL('../extension/icons/', import.meta.url);
mkdirSync(out, { recursive: true });
for (const s of [16, 32, 48, 128]) writeFileSync(new URL(`${s}.png`, out), icon(s));
console.log('icons written');
