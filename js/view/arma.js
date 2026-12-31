// Bazucas y paracaídas del soldado, modelados por código. Aparte de figure.js para que el taller (js/taller.js) pueda armarlos fuera del hilo principal.
import * as THREE from 'three';
import { mold, sm, mix, CLOTH, FUR, KNIT, METAL, LEATHER, GLASS } from './mold.js';
import { round, puffy, GLOSS, MATTE } from './armor.js';
const GUN = 8, CHU = 13; // huesos: los mismos números que en figure.js
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
// ---------- Bazuca y paracaídas (modelados por código, sin textura) ----------
export const FIN = { 0: [.46, 0], [CLOTH]: [.88, 0], [FUR]: [.97, 0], [KNIT]: [.94, 0], [METAL]: [.40, .72], [LEATHER]: [.52, 0], [GLASS]: [.08, .12], [GLOSS]: [.24, 0], [MATTE]: [.90, 0] }, OWN = 1;
const CREAM = '#f6cf9c', IVORY = '#fbdcae', ORANGE = '#ff8a12', FURC = '#f6e8d3', GOLD = '#f4b62e', BROWN = '#6d432a';
const flip = g => { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.computeVertexNormals(); return g; };
const G = [
  { band: CREAM, mouth: IVORY, tip: ORANGE }, { band: '#8a5a36', mouth: '#cfa26c', tip: '#e08a34', rope: '#d9b27a', roll: '#cfa26c' }, { band: '#f7f1e6', mouth: '#f7f1e6', tip: '#6fc3ea', fur: 1, m: 0 }, { band: '#a85a38', mouth: '#efcf9c', tip: '#d9702c', wrap: '#e7c999' },
  { band: '#2fb5a4', mouth: '#2f2d35', tip: '#35c0ae', neon: '#3fd6c2' }, { band: '#3d3b43', mouth: '#c9ccd2', tip: '#3f7fd0', hazard: 1, bolts: 1, mm: METAL }, { band: '#e9c78a', mouth: '#c39a5e', tip: '#d8453a', fins: '#e9c78a', bolts: 1, mm: METAL, gm: LEATHER }, { band: '#f7d23c', mouth: '#d9dce1', tip: '#f7c22c', hose: 1, mm: METAL },
  { band: '#fbf6ee', mouth: '#fbf6ee', tip: '#d6383a', rope: '#e8d3ae', stripes: '#fbf6ee' }, { band: '#7b5533', mouth: '#4f6330', tip: '#e2b64a', camo: ['#4c5e2c', '#8f8a4c', '#7b5f3a'] }, { band: '#fbeee2', mouth: '#8d64c4', tip: '#8d64c4', stripes: '#fbeee2', tri: 1 }, { band: GOLD, mouth: GOLD, tip: '#fbf6ee', mm: METAL, bm: METAL, laurel: 1, stripes: GOLD },
];
/** Lanzacohetes de tambor: tubo esbelto con tobera trasera, bocacha con el cohete asomando, abrazaderas, mira óptica, armazón con empuñadura y gatillo, tambor de ocho cohetes y correa.
 *  El eje del tubo va a y = .82 y la mano lo sujeta en el origen, como siempre: las animaciones no cambian de sitio. El tubo toma el color del equipo. */
const R = .40, ESC = 1.16 /* tamaño del arma entera, desde la empuñadura */, ACERO = '#4b4e58', GOMA = '#2b2930', CUERO = '#7c4b2c', LONA = '#d9b27a', LENTE = '#9fdcff';
function gun(M, i) {
  const put0 = M.put; M.put = (g, ...a) => put0(g.scale(ESC, ESC, ESC), ...a);
  const u = G[i], { put, lathe, rb, ball, S, lo, fine } = M, y = .82, Zy = (g, yy, z = 0) => g.rotateX(PI / 2).translate(0, yy, z), Z = (g, z = 0) => Zy(g, y, z), O = { mask: OWN, m: u.gm || 0 }, n = S(24, 10), caja = (w, h, d, x, yy, z, rz = 0, rx = 0) => M.at(new THREE.BoxGeometry(w, h, d), x, yy, z, rx, 0, rz);
  const aro = (z, w, c, r = R + .075, m = 0) => put(Z(lathe([[R - .01, z - w], [r, z - w + .03], [r, z + w - .03], [R - .01, z + w]], n)), c, GUN, { m });
  // Tubo y tobera: por detrás se ve el interior oscuro
  put(Z(lathe([[R, -1.86], [R, 1.0]], n)), .84, GUN, O); put(Z(lathe(lo ? [[.56, -2.32], [.43, -1.94], [R, -1.84]] : [[.555, -2.33], [.578, -2.27], [.52, -2.10], [.44, -1.93], [R + .035, -1.86], [R, -1.80]], n)), u.band, GUN, { m: u.bm || 0 });
  put(Z(lathe(lo ? [[.001, -1.92], [.36, -1.94], [.555, -2.33]] : [[.001, -1.88], [.29, -1.90], [.33, -1.99], [.50, -2.30], [.555, -2.33]], n)), GOMA, GUN, { ao: (x, Y, z) => mix(.55, 1.1, sm(-1.95 * ESC, -2.33 * ESC, z)) });
  // Bocacha y cohete
  put(Z(lathe(lo ? [[R, .90], [R + .09, .93], [.58, 1.34], [.58, 1.50], [.44, 1.40]] : [[R, .90], [R + .09, .92], [R + .09, 1.08], [.56, 1.30], [.605, 1.44], [.585, 1.50], [.50, 1.50], [.44, 1.38], [.40, 1.22]], S(28, 10))), u.mouth, GUN, { m: u.mm || 0 });
  put(Z(lathe(lo ? [[.37, 1.36], [.33, 1.82], [.001, 2.14]] : [[.365, 1.30], [.372, 1.58], [.33, 1.82], [.225, 2.02], [.09, 2.125], [.001, 2.15]], S(22, 10))), u.tip, GUN, { m: GLOSS, ao: (x, Y, z) => mix(.84, 1.06, sm(1.4 * ESC, 2.1 * ESC, z)) }); if (!lo) put(Z(lathe([[.372, 1.50], [.398, 1.52], [.398, 1.61], [.372, 1.63]], S(22, 10))), IVORY, GUN);
  // Abrazaderas y nervios del escudo térmico
  aro(-1.46, .085, u.band, R + .075, u.bm); aro(.52, .085, u.band, R + .075, u.bm); if (!lo) { aro(-.36, .105, u.band, R + .085, u.bm); for (const a of [-1.15, -.58, 0, .58, 1.15]) put(caja(.075, .05, .70, Math.sin(a) * (R + .018), y + Math.cos(a) * (R + .018), -.91, -a), ACERO, GUN, { m: METAL }); }
  if (fine) for (let k = 0; k < 6; k++) { const a = k / 6 * 2 * PI + .5; put(ball(.04, .04, .04, Math.cos(a) * (R + .085), y + Math.sin(a) * (R + .085), -.36, 6), '#dfe2e8', GUN, { m: METAL }); }
  // Mira óptica sobre su carril
  if (lo) put(caja(.20, .20, .86, 0, y + R + .16, .08), ACERO, GUN, { m: METAL }); else { const ys = y + R + .215, m = S(16, 8); put(caja(.15, .07, 1.0, 0, y + R + .035, .06), ACERO, GUN, { m: METAL }); for (const z of [-.14, .32]) put(caja(.10, .13, .10, 0, y + R + .10, z), ACERO, GUN, { m: METAL });
    put(Zy(lathe([[.105, -.40], [.135, -.38], [.135, -.20], [.105, -.16], [.105, .24], [.152, .30], [.152, .54]], m), ys, .04), ACERO, GUN, { m: METAL }); put(Zy(lathe([[.152, .54], [.13, .545], [.13, .52], [.001, .50]], m), ys, .04), LENTE, GUN, { m: GLASS }); put(Zy(lathe([[.001, -.39], [.105, -.40]], m), ys, .04), GOMA, GUN); put(caja(.045, .15, .045, 0, y + R + .15, 1.0), ACERO, GUN, { m: METAL }); }
  // Armazón, empuñadura, gatillo y empuñadura delantera
  put(lo ? caja(.24, .14, 1.42, 0, y - R - .045, .33) : rb(.25, .15, 1.44, .05, 0, y - R - .04, .33), ACERO, GUN, { m: METAL }); put(rb(.31, .90, .43, .12, 0, -.09, -.09, .20), CUERO, GUN, { m: LEATHER });
  if (!lo) { put(M.at(new THREE.TorusGeometry(.17, .033, 6, S(12, 8), PI), 0, .345, .36, 0, PI / 2, PI), ACERO, GUN, { m: METAL }); put(caja(.05, .17, .055, 0, .25, .31, 0, .32), '#dfe2e8', GUN, { m: METAL }); }
  if (lo) put(caja(.24, .44, .24, 0, y - R - .32, .86), CUERO, GUN, { m: LEATHER }); else put(M.at(lathe([[.001, -.03], [.115, -.03], [.15, .03], [.155, .30], [.12, .42]], S(14, 8)), 0, y - R - .52, .86), CUERO, GUN, { m: LEATHER });
  // Tambor de ocho cohetes, tras la empuñadura
  { const yd = y - R - .27, z0 = -1.12, z1 = -.60; put(Zy(lathe(lo ? [[.001, z0], [.31, z0], [.31, z1], [.001, z1]] : [[.001, z0], [.27, z0], [.315, z0 + .045], [.315, z1 - .045], [.27, z1], [.001, z1]], S(22, 10)), yd), u.mouth, GUN, { m: u.mm || 0 });
    if (!lo) put(Zy(lathe([[.318, -.92], [.335, -.905], [.335, -.815], [.318, -.80]], S(22, 10)), yd), u.band, GUN, { m: u.bm || 0 }); if (fine) for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * PI; put(M.at(new THREE.CircleGeometry(.062, 8), Math.cos(a) * .185, yd + Math.sin(a) * .185, z0 - .004, 0, PI, 0), GOMA, GUN); } put(caja(.16, .20, .30, 0, y - R - .02, -.86), ACERO, GUN, { m: METAL }); }
  // Correa de lona, por el costado de fuera
  if (!lo) { const x = -R - .055; put(M.tube(M.path([[x, y - .06, -1.46], [x - .10, y - .50, -1.05], [x - .13, y - .80, -.42], [x - .10, y - .62, .12], [x, y - .08, .52]], S(14, 8)), () => [.075, .022], { s: S(8, 5), out: () => V(-1, 0, 0) }), LONA, GUN, { m: CLOTH }); }
  // Lo que sigue (adornos de otras bazucas) se modeló para un tubo más ancho: se ciñe al nuevo
  const cine = g => M.each(g, v => { v.x *= R / .5; v.y = y + (v.y - y) * R / .5; }); M.put = (g, ...a) => put0(cine(g).scale(ESC, ESC, ESC), ...a); try { adornos(M, i, u, y); } finally { M.put = put0; }
}
function adornos(M, i, u, y) {
  const { put, lathe, rb, ball, S, lo } = M, Z = (g, z = 0) => g.rotateX(PI / 2).translate(0, y, z), aro = (z, w, c, r = .56, m = 0) => put(Z(lathe([[.5, z - w], [r, z - w + .02], [r, z + w - .02], [.5, z + w]], S(24, 10))), c, GUN, { m });
  if (u.rope) for (const z of lo ? [-1.40] : [-1.52, -1.43, -1.34, -1.25]) put(new THREE.TorusGeometry(.515, .05, S(8, 5), S(26, 12)).translate(0, y, z), u.rope, GUN, { m: CLOTH });
  if (u.roll) { put(M.at(lathe([[.001, -.42], [.16, -.42], [.18, -.38], [.18, .38], [.16, .42], [.001, .42]], S(20, 9)), 0, y + .70, .02, PI / 2), u.roll, GUN, { m: CLOTH }); if (!lo) for (const z of [-.2, .24]) put(new THREE.TorusGeometry(.19, .03, 6, 18).translate(0, y + .70, z), BROWN, GUN); }
  if (u.fur) { const g = M.tube(Array.from({ length: S(30, 14) }, (_, j) => { const t = j / S(30, 14) * 2 * PI; return V(Math.cos(t) * .60, y + Math.sin(t) * .60, .66); }), () => [.20, .16], { closed: true, s: S(14, 7) }); put(lo ? g : M.fluff(g, .04, 1.5), FURC, GUN, { m: FUR }); if (!lo) for (let k = 0; k < 3; k++) put(M.at(rb(.05, .46, .03, .012), -.505, y, .02, 0, PI / 2, k * PI / 3), '#ffffff', GUN); }
  if (u.wrap) for (let k = 0; k < (lo ? 2 : 4); k++) { const n = S(30, 14), P = Array.from({ length: n }, (_, j) => { const t = j / n * 2 * PI; return V(Math.cos(t) * .505, y + Math.sin(t) * .505, .52 - k * .17 + Math.cos(t + k) * .06); }); put(M.tube(P, () => [.10, .035], { closed: true, s: S(10, 6), out: p => V(p.x, p.y - y, 0) }), k % 2 ? '#d9b781' : u.wrap, GUN, { m: CLOTH }); }
  if (u.neon) { for (const k of [-1, 1]) put(rb(.05, .09, 1.55, .02, k * .495, y + .10, -.62), u.neon, GUN); aro(.50, .05, u.neon, .53); put(Z(lathe([[.66, .96], [.71, .98], [.71, 1.08], [.66, 1.10]], S(30, 12))), u.neon, GUN); }
  if (u.hazard) for (let k = 0; k < (lo ? 4 : 8); k++) { const n = lo ? 4 : 8, a = k / n * 2 * PI, P = Array.from({ length: 5 }, (_, j) => { const t = a + j / 4 * .55; return V(Math.cos(t) * .505, y + Math.sin(t) * .505, .14 + j / 4 * .42); }); put(M.tube(P, () => [.09, .022], { s: 8, out: p => V(p.x, p.y - y, 0) }), '#33313a', GUN); }
  if (u.bolts && !lo) for (const z of [-1.60, -.30]) for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * PI + .2; put(ball(.045, .045, .045, Math.cos(a) * .50, y + Math.sin(a) * .50, z, 8), '#d9dce1', GUN, { m: METAL }); }
  if (u.fins) for (const a of [PI / 2 + .9, PI / 2 - .9, -PI / 2]) put(M.at(M.plate([[.42, -1.05], [.95, -1.95], [1.02, -1.62], [.48, -.45]].map(p => [p[0], p[1]]), .07, .02).rotateX(PI / 2), 0, y, -.0, 0, 0, a), u.fins, GUN, { m: METAL });
  if (u.hose) { for (const z of [.16, .42]) aro(z, .07, '#f3f1ea', .525, METAL); put(M.tube(M.path([[-.40, y + .36, .36], [-.74, y + .10, .10], [-.72, y - .30, -.30], [-.44, y - .34, -.80]], S(20, 8)), () => [.09, .09], { s: S(12, 6) }), '#3a363c', GUN); if (!lo) { put(M.at(lathe([[.001, .06], [.17, .06], [.20, .02], [.20, -.08], [.001, -.08]].reverse(), 22), -.50, y + .30, -.18, 0, 0, PI / 2 - .5), '#fffaf0', GUN); } }
  if (u.stripes) for (const z of [.18, .44]) aro(z, i === 10 ? .06 : .05, u.stripes, .52, u.bm);
  if (u.camo) for (const [k, [a, z, s]] of [[.3, .30, .30], [1.5, -.05, .26], [2.7, .36, .28], [3.9, -.10, .30], [5.1, .32, .30], [.9, -1.32, .28], [2.3, -1.55, .24], [4.0, -1.35, .30], [5.4, -1.50, .26]].entries()) { const pos = [], idx = [], n = S(18, 9), Q = 3; pos.push(Math.cos(a) * .518, y + Math.sin(a) * .518, z); for (let r = 1; r <= Q; r++) for (let j = 0; j < n; j++) { const t = j / n * 2 * PI, q = s * r / Q * (1 + .28 * Math.sin(t * 3 + k) + .12 * Math.sin(t * 5)), A = a + Math.cos(t) * q * 1.5, R = r === Q ? .498 : .514; pos.push(Math.cos(A) * R, y + Math.sin(A) * R, z + Math.sin(t) * q); } for (let j = 0; j < n; j++) { idx.push(0, 1 + j, 1 + (j + 1) % n); for (let r = 1; r < Q; r++) { const p = 1 + (r - 1) * n + j, q = 1 + (r - 1) * n + (j + 1) % n; idx.push(p, p + n, q, q, p + n, q + n); } } const g = M.geo(pos, idx), e = [idx[0], idx[1], idx[2]].map(t => V(pos[t * 3], pos[t * 3 + 1] - y, 0)), nz = V(pos[idx[1] * 3] - pos[0], pos[idx[1] * 3 + 1] - pos[1], pos[idx[1] * 3 + 2] - pos[2]).cross(V(pos[idx[2] * 3] - pos[0], pos[idx[2] * 3 + 1] - pos[1], pos[idx[2] * 3 + 2] - pos[2])); g.computeVertexNormals(); if (nz.dot(e[0]) < 0) flip(g); put(g, u.camo[k % 3], GUN); }
  if (u.tri && !lo) for (const k of [-1, 1]) { const t = [0, 1, 2].map(j => V(k * .52, y + Math.cos(j * 2 * PI / 3) * .24, -.14 + Math.sin(j * 2 * PI / 3) * .24)), L = []; for (let j = 0; j < 3; j++) for (let l = 0; l < 5; l++) L.push(t[j].clone().lerp(t[(j + 1) % 3], mix(.1, .9, l / 4))); put(M.tube(L, () => [.04, .03], { closed: true, s: 8, out: () => V(k, 0, 0) }), '#fbeee2', GUN); }
  if (u.laurel && !lo) for (const k of [-1, 1]) for (const q of [-1, 1]) for (let j = 0; j < 4; j++) { const t = .35 + j * .55; put(M.at(ball(.025, .10, .045, 0, 0, 0, 10), k * .505, y - .05 - Math.cos(t) * .22, -.14 + q * Math.sin(t) * .22, q * (t - .6), 0, 0), GOLD, GUN, { m: METAL }); }
}
// ---------- Paracaídas: gajos crema y del color del tanque. Origen = los hombros ----------
function chute(M) {
  const { put, ball, S } = M, N = 10, u = S(4, 2), h = S(6, 4), R0 = 7.4, top = 8.9, q = (g, i, j) => { const t = (g + i / u) / N * 2 * PI, e = j / h * 1.28, bul = 1 + .07 * Math.sin(i / u * PI) * (j / h), rr = R0 * Math.sin(e) * bul; return V(Math.cos(t) * rr, top - 5.4 + 5.4 * Math.cos(e) + .35 * Math.sin(i / u * PI) * (j / h) ** 3, Math.sin(t) * rr); };
  for (let g = 0; g < N; g++) { const pos = [], idx = []; for (let j = 0; j <= h; j++) for (let i = 0; i <= u; i++) { const v = q(g, i, j); pos.push(v.x, v.y, v.z); } for (let j = 0; j < h; j++) for (let i = 0; i < u; i++) { const p = j * (u + 1) + i, r = p + u + 1; idx.push(p, p + 1, r, p + 1, r + 1, r); } const cr = g % 2, o = M.orient(M.geo(pos, [...idx]), V(0, 3, 0)), inn = flip(M.geo(pos.map((v, i) => i % 3 === 1 ? v * .99 : v * .985), [...o.index.array])); put(o, cr ? '#fde3bd' : 1.15, CHU, { mask: cr ? 0 : 2 }); put(inn, cr ? '#c9a47c' : .62, CHU, { mask: cr ? 0 : 2 });
    const e = q(g, 0, h), s = Math.sign(e.x) || 1, z = V(s * .85, .1, -.15), d = V().subVectors(z, e), l = d.length(); put(new THREE.CylinderGeometry(.045, .045, l, 3, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate((e.x + z.x) / 2, (e.y + z.y) / 2, (e.z + z.z) / 2), '#f3dcb8', CHU); }
  put(ball(.62, .22, .62, 0, top + .02, 0, 10), CREAM, CHU);
}
const PARTS = { gun, chute }, CACHE = new Map();
export function part(lv, name, i) { const k = lv + name + i; let g = CACHE.get(k); if (!g) { const M = mold([2, 0, 1][lv]); if (lv === 1) M.S = (h, l) => Math.max(l, Math.round(mix(l, h, .42))); PARTS[name](M, i); g = M.done(); CACHE.set(k, g); } return g; }
/** ¿Ya está armada esta pieza? / Guarda una que llega armada del taller. */
export const hayParte = (lv, name, i) => CACHE.has(lv + name + i), ponParte = (lv, name, i, g) => { if (!CACHE.has(lv + name + i)) CACHE.set(lv + name + i, g); };
