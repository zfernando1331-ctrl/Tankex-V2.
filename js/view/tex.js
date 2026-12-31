// Texturas PBR generadas por código (sin descargas).
import * as THREE from 'three';
let sd = 7; export const srnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
export function noiseField(n, base = 4, oct = 5) {
  const out = new Float32Array(n * n); let amp = 1, sum = 0;
  for (let o = 0; o < oct; o++, base *= 2, amp *= 0.5) {
    const g = Float32Array.from({ length: base * base }, srnd); sum += amp;
    // Pesos por columna una sola vez: mismo resultado, bastante menos trabajo por píxel
    const I0 = new Uint16Array(n), I1 = new Uint16Array(n), A = new Float64Array(n); for (let x = 0; x < n; x++) { const u = x / n * base, i = u | 0, a = u - i; I0[x] = i; I1[x] = (i + 1) % base; A[x] = a * a * (3 - 2 * a); }
    for (let y = 0; y < n; y++) { const j = I0[y] * base, j1 = I1[y] * base, b = A[y], b0 = 1 - b, o = y * n; for (let x = 0; x < n; x++) { const a = A[x], a0 = 1 - a, i = I0[x], i1 = I1[x]; out[o + x] += amp * ((g[j + i] * a0 + g[j + i1] * a) * b0 + (g[j1 + i] * a0 + g[j1 + i1] * a) * b); } }
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum; return out;
}
const wrapT = (t, rep = true) => { if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; };
export function noiseTexture(n = 256) {
  const a = noiseField(n, 4, 6), b = noiseField(n, 8, 5), d = new Uint8Array(n * n * 4);
  const st = (v) => Math.max(0, Math.min(255, (v - 0.5) * 2.1 * 128 + 128));
  for (let i = 0; i < n * n; i++) { d[i * 4] = st(a[i]); d[i * 4 + 1] = st(b[i]); d[i * 4 + 2] = srnd() * 255; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; return wrapT(t);
}
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const ctex = (c, srgb, rep = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return wrapT(t, rep); };
/** Texturas de un solo escenario: en cuanto están en la GPU se suelta el dibujo original (hasta 25 MB que quedaban repetidos en la memoria). */
const once = o => { for (const k in o) { const t = o[k]; t.onUpdate = () => { const c = t.image; t.onUpdate = null; if (c?.getContext) c.width = c.height = 1; }; } return o; };
export function normalFrom(src, k = 2) {
  const w = src.width, h = src.height, s = src.getContext('2d').getImageData(0, 0, w, h).data, c = canvas(w, h), x = c.getContext('2d'), im = x.createImageData(w, h), o = im.data;
  for (let j = 0; j < h; j++) { const U = ((j - 1 + h) % h) * w, D = ((j + 1) % h) * w, R = j * w; for (let i = 0; i < w; i++) {
    const dx = (s[(R + (i ? i - 1 : w - 1)) * 4] / 255 - s[(R + (i + 1 < w ? i + 1 : 0)) * 4] / 255) * k, dy = (s[(D + i) * 4] / 255 - s[(U + i) * 4] / 255) * k * -1, m = 1 / Math.sqrt(dx * dx + dy * dy + 1), q = (R + i) * 4;
    o[q] = (dx * m * .5 + .5) * 255; o[q + 1] = (-dy * m * .5 + .5) * 255; o[q + 2] = (m * .5 + .5) * 255; o[q + 3] = 255; }
  }
  x.putImageData(im, 0, 0); return ctex(c);
}
function speckle(x, w, h, f, k) { const im = x.getImageData(0, 0, w, h), d = im.data, n = 256; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = 1 + (f[(j % n) * n + i % n] - .5) * k, q = (j * w + i) * 4; d[q] *= v; d[q + 1] *= v; d[q + 2] *= v; } x.putImageData(im, 0, 0); }
export const GRASS = '#97c455', SAND = '#ecdcb6';
/** Césped ilustrado: base con varios verdes, macollos redondeados y briznas curvas con punta clara. S = escala del dibujo. */
function paintGrass(c, h, W, H, S) {
  c.fillStyle = GRASS; c.fillRect(0, 0, W, H); h.fillStyle = '#707070'; h.fillRect(0, 0, W, H); const wrap = (x, y, r, f) => { for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) if (x + ox > -r && x + ox < W + r && y + oy > -r && y + oy < H + r) f(x + ox, y + oy); };
  const soft = (g, x, y, r, col, a) => wrap(x, y, r, (X, Y) => { const q = g.createRadialGradient(X, Y, 0, X, Y, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(X - r, Y - r, r * 2, r * 2); });
  const k = W * H / (S * S) / 1.05e6; // cantidad según el área, no según la resolución
  for (let i = 0; i < 60 * k; i++) soft(c, srnd() * W, srnd() * H, (80 + srnd() * 170) * S, ['176,214,92', '112,172,70', '142,196,80', '194,216,102', '116,182,92'][i % 5], .4);
  for (let i = 0; i < 420 * k; i++) { const x = srnd() * W, y = srnd() * H, r = (17 + srnd() * 25) * S; soft(c, x, y + r * .4, r * 1.15, '86,142,56', .26); soft(h, x, y + r * .4, r * 1.15, '40,40,40', .4); soft(c, x, y - r * .15, r * .85, i % 3 ? '168,214,96' : '190,222,110', .4); soft(h, x, y - r * .15, r * .9, '215,215,215', .5); }
  c.lineCap = h.lineCap = 'round'; const tone = ['#b2da6c', '#c4e480', '#83b852', '#74ad4c', '#a4d062'];
  for (let i = 0; i < 5600 * k; i++) { const x = srnd() * W, y = srnd() * H, l = (8 + srnd() * 13) * S, d = (srnd() - .5) * 11 * S, t = i % 5, up = t < 2 || t === 4; wrap(x, y, 24 * S, (X, Y) => { for (const g of [c, h]) { g.globalAlpha = g === c ? .36 : .26; g.strokeStyle = g === c ? tone[t] : up ? '#e8e8e8' : '#303030'; g.lineWidth = (up ? 2.6 : 3.2) * S; g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + d * .2, Y - l * .6, X + d, Y - l); g.stroke(); } }); } c.globalAlpha = h.globalAlpha = 1;
}
/** Sector (1/16) del suelo: césped y un camino de piedra beige con bordes ondulados. */
export function arenaFloor(big, half = false) {
  const W = big ? 1024 : 512, H = W * 2, S = W / 1024, f = noiseField(256, 8, 5), col = canvas(W, H), z = half ? .5 : 1, hg = canvas(W * z, H * z), c = col.getContext('2d'), h = hg.getContext('2d'); h.scale(z, z); /* relieve a media resolución: no se distingue y ocupa la cuarta parte */
  paintGrass(c, h, W, H, S); c.scale(S, S); h.scale(S, S);
  const T = Math.PI * 2 / 1024, top = x => 672 + Math.sin(x * T) * 16 + Math.sin(x * T * 2 + 1) * 9, bot = x => 1376 + Math.sin(x * T + 2) * 16 + Math.sin(x * T * 3) * 7;
  const path = (g, o) => { g.beginPath(); for (let x = -20; x <= 1044; x += 8) g.lineTo(x, top(x) - o); for (let x = 1044; x >= -20; x -= 8) g.lineTo(x, bot(x) + o); g.closePath(); };
  for (let k = 5; k > 0; k--) { c.globalAlpha = .1; c.fillStyle = '#3a5a1e'; path(c, k * 7); c.fill(); } c.globalAlpha = 1;
  c.fillStyle = '#a99270'; path(c, 0); c.fill(); h.fillStyle = '#6a6a6a'; path(h, 0); h.fill();
  for (const g of [c, h]) { g.save(); path(g, -3); g.clip(); }
  const tone = ['#e3cfa5', '#ead9b3', '#d8c397', '#e4d1a9'];
  for (let j = 0; j < 5; j++) for (let i = -1; i < 4; i++) { const w = 1024 / 3, x = i * w + (j & 1 ? w / 2 : 0) + 5, y = 640 + j * 154 + 5; c.fillStyle = tone[((i + 3) % 3 + j * 2) % 4]; c.beginPath(); c.roundRect(x, y, w - 10, 144, 30); c.fill(); c.lineWidth = 7; c.strokeStyle = 'rgba(132,96,48,.16)'; c.stroke(); c.lineWidth = 3; c.strokeStyle = 'rgba(255,248,224,.35)'; c.beginPath(); c.roundRect(x + 8, y + 8, w - 26, 128, 24); c.stroke(); h.fillStyle = '#9c9c9c'; h.beginPath(); h.roundRect(x, y, w - 10, 144, 30); h.fill(); h.fillStyle = '#a8a8a8'; h.beginPath(); h.roundRect(x + 5, y + 5, w - 20, 134, 26); h.fill(); }
  c.restore(); h.restore(); speckle(c, W, H, f, .1); { const F = noiseField(256, 48, 3); speckle(c, W, H, F, .16); }
  return once({ map: ctex(col, true), normalMap: normalFrom(hg, big && !half ? 1.3 : .9) });
}
export function grassTile() { const c = canvas(512, 512), h = canvas(512, 512), x = c.getContext('2d'); paintGrass(x, h.getContext('2d'), 512, 512, .6); return once({ map: ctex(c, true), normalMap: normalFrom(h, 1) }); }
/** Piedra mate, casi lisa: el color lo pone cada pieza. */
export function stone() {
  const n = 512, f = noiseField(n, 4, 7), g = noiseField(n, 28, 3), p = noiseField(n, 60, 2), c = canvas(n, n), h = canvas(n, n), r = canvas(n, n), C = c.getContext('2d'), Hh = h.getContext('2d'), Rr = r.getContext('2d'), a = C.createImageData(n, n), b = Hh.createImageData(n, n), d = Rr.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const q = i * 4, pit = Math.max(0, p[i] - .66) * 3, v = 232 + (f[i] - .5) * 62 + (g[i] - .5) * 24 - pit * 30; a.data[q] = v; a.data[q + 1] = v * .985; a.data[q + 2] = v * .95; b.data[q] = b.data[q + 1] = b.data[q + 2] = Math.max(0, Math.min(255, (f[i] * .7 + g[i] * .3 - pit * .08) * 255)); d.data[q] = 255; d.data[q + 1] = Math.max(170, Math.min(255, 226 + (f[i] - .5) * 90)); a.data[q + 3] = b.data[q + 3] = d.data[q + 3] = 255; }
  C.putImageData(a, 0, 0); Hh.putImageData(b, 0, 0); Rr.putImageData(d, 0, 0); return once({ map: ctex(c, true), normalMap: normalFrom(h, 2.2), roughnessMap: ctex(r) });
}
/** Sombra de contacto suave para apoyar los objetos en el suelo. */
export function contact([cr, cg, cb] = [34, 62, 40]) { const n = 128, c = canvas(n, n), x = c.getContext('2d'), im = x.createImageData(n, n), e = u => { u = Math.min(1, (1 - Math.abs(u)) / .42); return u * u * (3 - 2 * u); }; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = (j * n + i) * 4; im.data[q] = cr; im.data[q + 1] = cg; im.data[q + 2] = cb; im.data[q + 3] = 255 * e((i + .5) / n * 2 - 1) * e((j + .5) / n * 2 - 1); } x.putImageData(im, 0, 0); return ctex(c, true, false); }
export function cloudSprite() {
  const c = canvas(512, 320), x = c.getContext('2d');
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 46; i++) {
    const u = srnd() * 2 - 1, r = (62 - Math.abs(u) * 34) * (.6 + srnd() * .5), px = 256 + u * 178, top = (1 - u * u) * 118, py = 236 - srnd() * top - pass * 8;
    const g = x.createRadialGradient(px - r * .2, py - r * .3 - pass * 5, r * .08, px, py, r), k = pass / 2, m = (236 - py) / 125, l = Math.min(1, .25 + m * .7 + k * .2);
    const cc = `${196 + 59 * l | 0},${218 + 37 * l | 0},${242 + 13 * l | 0}`; g.addColorStop(0, `rgba(${cc},.85)`); g.addColorStop(.55, `rgba(${cc},.45)`); g.addColorStop(1, `rgba(${cc},0)`);
    x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  x.globalCompositeOperation = 'destination-out'; const g = x.createLinearGradient(0, 225, 0, 318); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); x.fillStyle = g; x.fillRect(0, 225, 512, 95);
  return ctex(c, true, false);
}
export function tread() {
  const c = canvas(128, 128), h = canvas(128, 128), x = c.getContext('2d'), y = h.getContext('2d'); x.fillStyle = '#3a3f42'; x.fillRect(0, 0, 128, 128); y.fillStyle = '#222'; y.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2; i++) { x.fillStyle = '#5c6366'; x.fillRect(4, i * 64 + 8, 120, 38); y.fillStyle = '#ddd'; y.fillRect(4, i * 64 + 8, 120, 38); x.fillStyle = '#464c4f'; x.fillRect(56, i * 64 + 8, 16, 38); y.fillStyle = '#777'; y.fillRect(56, i * 64 + 8, 16, 38); }
  return { map: ctex(c, true), normalMap: normalFrom(h, 3) };
}
/** Materiales de juguete para los tanques: pintura mate y goma, con color, rugosidad y relieve propios. */
export function tankTex(tier) {
  const n = tier ? 512 : 256, S = n / 512, f = noiseField(n, 4, 6), g = noiseField(n, 24, 4), fine = noiseField(n, 64, 2);
  const make = (alb, rough, hgt, extra) => {
    const c = canvas(n, n), r = canvas(n, n), h = canvas(n, n), C = c.getContext('2d'), R = r.getContext('2d'), H = h.getContext('2d'), a = C.createImageData(n, n), b = R.createImageData(n, n), d = H.createImageData(n, n);
    for (let i = 0; i < n * n; i++) { const q = i * 4, v = alb(i), u = rough(i) * 255, w = hgt(i) * 255; a.data[q] = a.data[q + 1] = a.data[q + 2] = v; b.data[q] = 255; b.data[q + 1] = u; b.data[q + 2] = 0; d.data[q] = d.data[q + 1] = d.data[q + 2] = w; a.data[q + 3] = b.data[q + 3] = d.data[q + 3] = 255; }
    C.putImageData(a, 0, 0); R.putImageData(b, 0, 0); H.putImageData(d, 0, 0); C.scale(S, S); R.scale(S, S); H.scale(S, S); extra?.(C, R, H);
    return { map: ctex(c, true), roughnessMap: ctex(r), normalMap: normalFrom(h, 1.5) };
  };
  // Pintura satinada: color limpio, brillo apenas irregular y una piel finísima
  const paint = make(i => 249 + (g[i] - .5) * 5 + (fine[i] - .5) * 4, i => Math.max(.80, Math.min(1, .93 + (g[i] - .5) * .16 + (fine[i] - .5) * .08)), i => .5 + (g[i] - .5) * .05 + (fine[i] - .5) * .22);
  // Goma: más áspera y con grano
  const rubber = make(i => 236 + (f[i] - .5) * 26 + (fine[i] - .5) * 18, i => Math.max(.7, Math.min(1, .88 + (f[i] - .5) * .3)), i => .5 + (fine[i] - .5) * .75 + (g[i] - .5) * .25);
  return { paint, rubber };
}
/** Losas grandes de piedra crema con junta fina (4 x 4). */
export function paving() {
  const n = 512, c = canvas(n, n), h = canvas(n, n), x = c.getContext('2d'), y = h.getContext('2d'), f = noiseField(256, 6, 5), T = ['#e8dac2', '#e0d0b6', '#eee1cb', '#dccbae']; x.fillStyle = '#cdb18b'; x.fillRect(0, 0, n, n); y.fillStyle = '#666'; y.fillRect(0, 0, n, n);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.fillStyle = T[(i * 3 + j * 5 + (i & j)) % 4]; x.beginPath(); x.roundRect(i * 128 + 2, j * 128 + 2, 124, 124, 9); x.fill(); x.lineWidth = 3; x.strokeStyle = 'rgba(255,250,235,.55)'; x.beginPath(); x.roundRect(i * 128 + 5, j * 128 + 5, 118, 118, 8); x.stroke(); y.fillStyle = '#a0a0a0'; y.beginPath(); y.roundRect(i * 128 + 2, j * 128 + 2, 124, 124, 9); y.fill(); }
  speckle(x, n, n, f, .16); speckle(x, n, n, noiseField(256, 48, 3), .16); return once({ map: ctex(c, true), normalMap: normalFrom(h, 1.1) });
}
/** Nieve: casi blanca, con ondas azuladas muy suaves. */
export function snowTile() {
  const n = 512, a = noiseField(n, 4, 5), b = noiseField(n, 40, 3), c = canvas(n, n), h = canvas(n, n), C = c.getContext('2d'), H = h.getContext('2d'), p = C.createImageData(n, n), q = H.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const k = i * 4, v = (a[i] - .5) * 1.7, g = (b[i] - .5) * 9; p.data[k] = 214 + v * 24 + g; p.data[k + 1] = 230 + v * 14 + g; p.data[k + 2] = 251 + v * 4 + g * .5; q.data[k] = q.data[k + 1] = q.data[k + 2] = 128 + v * 90 + g * 2.2; p.data[k + 3] = q.data[k + 3] = 255; }
  C.putImageData(p, 0, 0); H.putImageData(q, 0, 0); return once({ map: ctex(c, true), normalMap: normalFrom(h, 1.3) });
}
/** Hielo: turquesa claro con placas y grietas blancas finas. */
export function iceTile() {
  const n = 1024, c = canvas(n, n), x = c.getContext('2d'), a = noiseField(256, 4, 4), im = x.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = Math.max(0, Math.min(1, (a[i] - .5) * 2.4 + .5)); im.data[i * 4] = 176 + v * 46; im.data[i * 4 + 1] = 222 + v * 18; im.data[i * 4 + 2] = 246 + v * 6; im.data[i * 4 + 3] = 255; }
  const s = canvas(256, 256); s.getContext('2d').putImageData(im, 0, 0); x.imageSmoothingEnabled = true; x.drawImage(s, 0, 0, n, n);
  const P = [], m = 5, w = n / m; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) P.push([(i + .15 + srnd() * .7) * w, (j + .15 + srnd() * .7) * w]); const at = (i, j) => { const p = P[((j + m) % m) * m + (i + m) % m]; return [p[0] + Math.floor(i / m) * n, p[1] + Math.floor(j / m) * n]; };
  x.lineCap = 'round'; for (const [lw, al] of [[7, .12], [2.2, .75]]) { let k = 3; const r = () => (k = (k * 16807) % 2147483647) / 2147483647; for (let j = -1; j <= m; j++) for (let i = -1; i <= m; i++) for (const [di, dj] of [[1, 0], [0, 1]]) { const p = at(i, j), q = at(i + di, j + dj), z = ((i + m) % m) * 7 + ((j + m) % m) * 13 + di * 3; k = z * 7919 + 11; if (r() < .22) continue; const bx = (r() - .5) * 60, by = (r() - .5) * 60; x.globalAlpha = al * (.55 + r() * .45); x.strokeStyle = '#fff'; x.lineWidth = lw; x.beginPath(); x.moveTo(...p); x.lineTo((p[0] + q[0]) / 2 + bx, (p[1] + q[1]) / 2 + by); x.lineTo(...q); x.stroke(); } } x.globalAlpha = 1;
  return { map: ctex(c, true) };
}
/** Hojas: pinceladas ovaladas claras y oscuras sobre fondo casi blanco. El tono lo pone cada árbol. */
export function leafTile() {
  const n = 256, c = canvas(n, n), x = c.getContext('2d'); let k = 77; const r = () => (k = (k * 16807) % 2147483647) / 2147483647; x.fillStyle = '#e4e8de'; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 620; i++) { const X = r() * n, Y = r() * n, a = r() * 6.28, s = 7 + r() * 9, up = i % 3; x.globalAlpha = .5; x.fillStyle = up === 0 ? '#b9c4ac' : up === 1 ? '#ffffff' : '#d3dbc6'; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { if (X + ox < -20 || X + ox > n + 20 || Y + oy < -20 || Y + oy > n + 20) continue; x.beginPath(); x.ellipse(X + ox, Y + oy, s, s * .42, a, 0, 6.3); x.fill(); } } x.globalAlpha = 1; x.fillStyle = '#fff'; x.fillRect(0, n - 12, 12, 12); return ctex(c, true);
}
/** Piedra estratificada mate: vetas onduladas, desconchones y grietas finas. */
export function rockTile() {
  const n = 512, f = noiseField(n, 4, 6), g = noiseField(n, 22, 3), p = noiseField(n, 9, 4), c = canvas(n, n), h = canvas(n, n), C = c.getContext('2d'), H = h.getContext('2d'), a = C.createImageData(n, n), b = H.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * n + i, k = q * 4, w = j / n * 7 + (f[q] - .5) * 1.7, s = w - Math.floor(w), ledge = Math.min(1, s * 3.2) * (1 - Math.max(0, s - .82) * 3.4), chip = Math.max(0, p[q] - .58) * 3, v = 214 + ledge * 20 + (f[q] - .5) * 46 + (g[q] - .5) * 20 - chip * 12, e = ledge * .45 + f[q] * .4 + g[q] * .16 - chip * .22; a.data[k] = v; a.data[k + 1] = v * .985; a.data[k + 2] = v * .965; b.data[k] = b.data[k + 1] = b.data[k + 2] = Math.max(0, Math.min(255, e * 235)); a.data[k + 3] = b.data[k + 3] = 255; }
  C.putImageData(a, 0, 0); H.putImageData(b, 0, 0); C.lineCap = H.lineCap = 'round'; let z = 5; const r = () => (z = (z * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { let X = r() * n, Y = r() * n, d = r() * 6.28; const P = [[X, Y]]; for (let s = 0; s < 5; s++) { d += (r() - .5) * 1.3; X += Math.cos(d) * 17; Y += Math.sin(d) * 17; P.push([X, Y]); } for (const [q, col, w, al] of [[C, '#8d7a68', 2, .3], [H, '#000', 3, .5]]) { q.globalAlpha = al; q.strokeStyle = col; q.lineWidth = w; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { q.beginPath(); P.forEach((e, s) => s ? q.lineTo(e[0] + ox, e[1] + oy) : q.moveTo(e[0] + ox, e[1] + oy)); q.stroke(); } } } C.globalAlpha = H.globalAlpha = 1;
  return once({ map: ctex(c, true), normalMap: normalFrom(h, 2.4) });
}
/** Desgaste del tanque en cuatro canales: R rayones, G desconchones (campo suave), B abolladuras (0,5 = plano), A hollín y grietas. */
const DESG = new Map();
export function damageTex(n) { let o = DESG.get(n); if (!o) DESG.set(n, o = desgaste(n)); /* se calcula una vez: cada flota crea su textura a partir de los mismos datos */ const t = new THREE.DataTexture(o, n, n); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; return wrapT(t); }
function desgaste(n) {
  const S = n / 512, mk = bg => { const c = canvas(n, n), x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, n, n); x.scale(S, S); x.lineCap = 'round'; return x; }, A = mk('#000'), D = mk('#808080'), K = mk('#000'); let k = 911; const r = () => (k = (k * 16807) % 2147483647) / 2147483647, W = (f) => { for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) f(ox, oy); };
  for (let i = 0; i < 34; i++) { const x = r() * 512, y = r() * 512, a = -.9 + r() * .7, m = 2 + r() * 4 | 0; for (let j = 0; j < m; j++) { const o = (j - m / 2) * (5 + r() * 4), l = 16 + r() * 44, x0 = x - Math.sin(a) * o + r() * 9, y0 = y + Math.cos(a) * o, w = 1 + r() * 2.6; W((X, Y) => { A.fillStyle = `rgba(255,255,255,${.55 + r() * .45})`; A.beginPath(); A.moveTo(x0 + X, y0 + Y); A.lineTo(x0 + X + Math.cos(a) * l * .5 - Math.sin(a) * w, y0 + Y + Math.sin(a) * l * .5 + Math.cos(a) * w); A.lineTo(x0 + X + Math.cos(a) * l, y0 + Y + Math.sin(a) * l); A.lineTo(x0 + X + Math.cos(a) * l * .5 + Math.sin(a) * w * .5, y0 + Y + Math.sin(a) * l * .5 - Math.cos(a) * w * .5); A.fill(); }); } }
  for (let i = 0; i < 15; i++) { const x = r() * 512, y = r() * 512, R = 18 + r() * 26; W((X, Y) => { for (const [d, c] of [[-.28, '0,0,0'], [.3, '255,255,255']]) { const g = D.createRadialGradient(x + X, y + Y + d * R, 0, x + X, y + Y + d * R, R); g.addColorStop(0, `rgba(${c},.42)`); g.addColorStop(1, `rgba(${c},0)`); D.fillStyle = g; D.fillRect(x + X - R * 1.4, y + Y - R * 1.4, R * 2.8, R * 2.8); } }); }
  K.strokeStyle = '#fff'; for (let i = 0; i < 13; i++) { let x = r() * 512, y = r() * 512, a = r() * 6.28; const P = [[x, y]]; for (let j = 0; j < 6; j++) { a += (r() - .5) * 1.9; x += Math.cos(a) * (9 + r() * 14); y += Math.sin(a) * (9 + r() * 14); P.push([x, y]); } W((X, Y) => { for (let j = 0; j < 6; j++) { K.lineWidth = 4.4 * (1 - j / 7); K.beginPath(); K.moveTo(P[j][0] + X, P[j][1] + Y); K.lineTo(P[j + 1][0] + X, P[j + 1][1] + Y); K.stroke(); } }); }
  const f = noiseField(n, 7, 4), g = noiseField(n, 3, 5), px = x => x.getImageData(0, 0, n, n).data, a = px(A), d = px(D), c = px(K), o = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const q = i * 4; o[q] = a[q]; o[q + 1] = Math.max(0, Math.min(255, (f[i] - .5) * 2.4 * 128 + 128)); o[q + 2] = d[q]; o[q + 3] = Math.max(c[q], Math.max(0, Math.min(150, (g[i] - .36) * 520))); }
  return o;
}
