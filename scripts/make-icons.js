'use strict';
/** Générateur d'icônes PNG sans dépendance (encodeur PNG minimal, zlib natif). */
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function roundRectSDF(px, py, x, y, w, h, r) {
  const cx = x + w / 2, cy = y + h / 2;
  const dx = Math.abs(px - cx) - (w / 2 - r);
  const dy = Math.abs(py - cy) - (h / 2 - r);
  const ax = Math.max(dx, 0), ay = Math.max(dy, 0);
  return Math.sqrt(ax * ax + ay * ay) + Math.min(Math.max(dx, dy), 0) - r;
}

/** Dessine l'icône : carré arrondi vert + étagères blanches (symbole de stock). */
function drawIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const S = size;
  const unit = S / 32;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const px = x + 0.5, py = y + 0.5;
      // fond arrondi
      const d = roundRectSDF(px, py, unit * 1, unit * 1, S - unit * 2, S - unit * 2, unit * 7);
      if (d > 0) { buf[(y * S + x) * 4 + 3] = 0; continue; }
      const t = (py / S);
      const r = Math.round(18 + t * 4);
      const g = Math.round(140 - t * 40);
      const b = Math.round(96 - t * 26);
      let R = r, G = g, B = b;
      // étagères : 3 barres horizontales + montants
      const bars = [
        [7, 10.5, 18, 2.4],
        [7, 16.0, 18, 2.4],
        [7, 21.5, 18, 2.4],
        [10.0, 8.4, 2.2, 15.5],
      ];
      let white = 0;
      for (const [bx, by, bw, bh] of bars) {
        const dd = roundRectSDF(px, py, bx * unit, by * unit, bw * unit, bh * unit, unit * 1.0);
        white = Math.max(white, Math.min(1, -dd / (unit * 0.6)));
      }
      if (white > 0) {
        R = Math.round(R + (255 - R) * white);
        G = Math.round(G + (255 - G) * white);
        B = Math.round(B + (255 - B) * white);
      }
      const i = (y * S + x) * 4;
      buf[i] = R; buf[i + 1] = G; buf[i + 2] = B; buf[i + 3] = 255;
    }
  }
  return buf;
}

module.exports = function makeIcons(outDir) {
  for (const size of [180, 192, 512]) {
    const png = encodePNG(size, size, drawIcon(size));
    fs.writeFileSync(path.join(outDir, 'icon-' + size + '.png'), png);
  }
  // favicon inline (svg)
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="1" y="1" width="30" height="30" rx="7" fill="#12905f"/><g fill="#fff"><rect x="7" y="10.5" width="18" height="2.4" rx="1.2"/><rect x="7" y="16" width="18" height="2.4" rx="1.2"/><rect x="7" y="21.5" width="18" height="2.4" rx="1.2"/><rect x="10" y="8.4" width="2.2" height="15.5" rx="1.1"/></g></svg>';
  fs.writeFileSync(path.join(outDir, 'icon.svg'), svg, 'utf8');
};
