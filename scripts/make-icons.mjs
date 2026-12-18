// Gera os icones PNG do app (logo vermelho com triangulo branco sobre fundo preto), sem dependencias.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'site', 'icons');
const BG = [15, 15, 15], RED = [255, 0, 0], WHITE = [255, 255, 255];
const SS = 4; // subamostras por eixo (suaviza as bordas)

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePng(w, h, rgb) {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2; // 8 bits, RGB
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// Logo no sistema de coordenadas 28x20: retangulo arredondado (raio 5) + triangulo de play.
function colorAt(u, v) {
  if (u < 0 || u > 28 || v < 0 || v > 20) return BG;
  const cx = u < 5 ? 5 : u > 23 ? 23 : u, cy = v < 5 ? 5 : v > 15 ? 15 : v;
  if ((u - cx) ** 2 + (v - cy) ** 2 > 25) return BG;
  const [ax, ay, bx, by, px, py] = [11, 5.5, 11, 14.5, 19, 10];
  const s = (x1, y1, x2, y2) => (u - x2) * (y1 - y2) - (x1 - x2) * (v - y2);
  const d1 = s(ax, ay, bx, by), d2 = s(bx, by, px, py), d3 = s(px, py, ax, ay);
  const neg = d1 < 0 || d2 < 0 || d3 < 0, pos = d1 > 0 || d2 > 0 || d3 > 0;
  return neg && pos ? RED : WHITE;
}

function render(size, frac) {
  const logoW = size * frac, scale = logoW / 28;
  const ox = (size - logoW) / 2, oy = (size - 20 * scale) / 2;
  const rgb = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, g = 0, b = 0;
    for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) {
      const c = colorAt((x + (i + 0.5) / SS - ox) / scale, (y + (j + 0.5) / SS - oy) / scale);
      r += c[0]; g += c[1]; b += c[2];
    }
    const o = (y * size + x) * 3, n = SS * SS;
    rgb[o] = Math.round(r / n); rgb[o + 1] = Math.round(g / n); rgb[o + 2] = Math.round(b / n);
  }
  return encodePng(size, size, rgb);
}

mkdirSync(OUT, { recursive: true });
const files = [['icon-192.png', 192, 0.72], ['icon-512.png', 512, 0.72], ['icon-maskable-512.png', 512, 0.5], ['apple-touch-icon.png', 180, 0.7]];
for (const [name, size, frac] of files) { writeFileSync(join(OUT, name), render(size, frac)); console.log('gerado', name, `${size}x${size}`); }
