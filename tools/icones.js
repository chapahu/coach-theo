/* Dessine les icônes de Coach Théo (web/icon-180.png, icon-192.png, icon-512.png) : le ciel de nuit et les
   montagnes du design 2027 « Montagne » (skySVG de la page), sans dépendance. Usage : node tools/icones.js */
const fs = require("fs"), path = require("path"), zlib = require("zlib");

const sy = 186, hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
// Une courbe de Bézier cubique en points
const bez = (p0, p1, p2, p3, n = 16) => Array.from({ length: n }, (_, i) => {
  const t = (i + 1) / n, u = 1 - t;
  return [0, 1].map(k => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]);
});
const LAYERS = [
  ["#1B2747", 1, [[-200, sy + 20], [0, sy - 10], [60, sy - 70], [110, sy - 40], [180, sy - 92], [238, sy - 52], [292, sy - 86], [340, sy - 50], [390, sy - 72], [600, sy - 30], [600, 300], [-200, 300]]],
  ["#BFD3F5", .85, [[292, sy - 86], [306, sy - 68], [296, sy - 66], [290, sy - 74], [282, sy - 70]]],
  ["#0E1630", 1, [[-200, sy + 40], [0, sy + 24], [70, sy - 12], [140, sy + 20], [220, sy + 30], [390, sy + 18], [600, sy + 24], [600, 300], [-200, 300]]],
  ["#0A1020", 1, [[-200, sy + 90], [0, sy + 80], ...bez([0, sy + 80], [30, sy + 50], [60, sy + 58], [80, sy + 42]), ...bez([80, sy + 42], [100, sy + 28], [115, sy + 50], [130, sy + 44]), [130, 300], [-200, 300]]],
].map(([c, a, pts]) => ({ c: hex(c), a, pts }));
const STARS = [[90, 120, 1.2], [160, 30, 1], [210, 90, .8], [330, 60, 1.2], [250, 20, 1], [120, 60, 1]];

function inside(pts, x, y) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function colorAt(X, Y) {
  // ciel en dégradé
  const t = Y / 300, s0 = hex("#050914"), s1 = hex("#14224A"), s2 = hex("#3D4F86");
  let c = t < .6 ? mix(s0, s1, t / .6) : mix(s1, s2, (t - .6) / .4);
  // lueur bleue et lune derrière le pic de droite
  const g = Math.hypot(X - 292, Y - (sy - 60)) / 130;
  if (g < 1) c = mix(c, hex("#9CC4FF"), .5 * (1 - g) * (1 - g));
  if (Math.hypot(X - 292, Y - (sy - 38)) < 30) c = mix(c, hex("#9CC4FF"), .9);
  for (const [x, y, r] of STARS) if (Math.hypot(X - x, Y - y) < r * 1.6) c = mix(c, [255, 255, 255], .75);
  for (const L of LAYERS) if (inside(L.pts, X, Y)) c = mix(c, L.c, L.a);
  return c;
}

function png(size) {
  const ss = 3, x0 = 52, span = 300, raw = Buffer.alloc(size * (size * 3 + 1));
  for (let py = 0; py < size; py++) {
    raw[py * (size * 3 + 1)] = 0;
    for (let px = 0; px < size; px++) {
      let acc = [0, 0, 0];
      for (let i = 0; i < ss; i++) for (let j = 0; j < ss; j++) {
        const c = colorAt(x0 + (px + (i + .5) / ss) / size * span, 10 + (py + (j + .5) / ss) / size * (span - 30));
        acc = acc.map((v, k) => v + c[k]);
      }
      const o = py * (size * 3 + 1) + 1 + px * 3;
      for (let k = 0; k < 3; k++) raw[o + k] = Math.round(acc[k] / (ss * ss));
    }
  }
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let c = 0xFFFFFFFF; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const chunk = (type, data) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
for (const s of [180, 192, 512]) {
  const f = path.join(__dirname, "..", "web", `icon-${s}.png`);
  fs.writeFileSync(f, png(s));
  console.log(f);
}
