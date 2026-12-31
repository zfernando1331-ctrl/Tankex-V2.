// Archipiélago de Cristal: islas firmes unidas por un panal de placas de cristal. SOLO datos.
// Las placas (`placas`) chocan como cualquier suelo mientras aguantan. Cuándo se agrietan, caen y vuelven a crecer lo decide core/fractura.js.
import { ring, poly, probe } from './physics.js';
import { kit, organic, trace, get } from './maps.js';
import { vn } from './estadios.js';
const PI = Math.PI, ss = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
export const Y = 4, HEX = 9.8; // altura de juego y radio de una placa (de centro a esquina)
const AP = HEX * Math.cos(PI / 6);
function build() {
  const K = kit(), { add, deco, site } = K, isla = (x, z, rx, rz, sd, y = Y, am = .055, o = {}) => K.deck([organic(x, z, rx, rz, am, sd, 3.4)], y, { deep: 1.25, ...o });
  // Islas firmes: el corazón, cuatro grandes en las esquinas y dos islotes a los lados
  const co = isla(0, 0, 11.6, 11.2, 51, Y, .04), no = isla(-100, -66, 35, 29, 52), ne = isla(100, -68, 34, 29, 53), se = isla(101, 67, 35, 30, 54), so = isla(-101, 66, 34, 30, 55), N = isla(0, -108, 25, 17, 56), S = isla(0, 108, 25, 17, 57);
  // Mesetas altas: se llega volando
  const alta = (x, z, rx, rz, y, sd) => isla(x, z, rx, rz, sd, y, .06), mo = alta(-141, 0, 17, 15, 11, 58), me = alta(141, 0, 17, 15, 11, 59), firmes = [co, no, ne, se, so, N, S];
  // Panal: cada celda que no pisa una isla firme es una placa. Tres anillos y brazos hacia cada isla
  const placas = [], O = {}, hex = (q, r) => [AP * 2 * (q + r / 2), HEX * 1.5 * r], pon = (q, r) => { const [x, z] = hex(q, r); if (placas.some(p => p.q === q && p.r === r)) return; const d = Math.min(...firmes.map(s => probe(s, x, z, O).d)); if (d < -4) return; const s = add(poly({ loops: [Array.from({ length: 6 }, (_, i) => { const a = (i + .5) / 6 * PI * 2; return [x + Math.cos(a) * (HEX + .02), z + Math.sin(a) * (HEX + .02)]; })], y: Y - .03, thick: 2.2, style: 'placa' })); s.placa = placas.length; placas.push({ q, r, x, z, s }); };
  for (let q = -9; q <= 9; q++) for (let r = -9; r <= 9; r++) { const [x, z] = hex(q, r), D = Math.hypot(x, z); let ok = D < 56; for (const s of [no, ne, se, so]) { const L = Math.hypot(s.x, s.z), u = (x * s.x + z * s.z) / L, v = Math.abs(x * s.z - z * s.x) / L; if (u > 40 && u < L && v < 14.5) ok = true; } for (const s of [N, S]) if (Math.abs(x) < 13 && z * Math.sign(s.z) > 40 && z * Math.sign(s.z) < 100) ok = true; for (const a of [[no, N], [N, ne], [se, S], [S, so], [no, so], [ne, se]]) { const [A, B] = a, ex = B.x - A.x, ez = B.z - A.z, l = Math.hypot(ex, ez), u = ((x - A.x) * ex + (z - A.z) * ez) / l, v = Math.abs((x - A.x) * ez - (z - A.z) * ex) / l; if (u > 0 && u < l && v < AP * 1.02) ok = true; } if (ok) pon(q, r); }
  const P = (s, dx, dz) => ({ x: s.x + dx, y: s.y, z: s.z + dz }), J = (p, to, vy, st, r = 2.9) => K.jump(p.x, p.y, p.z, to, vy, r, st);
  // turquesa = lanzadera a la meseta o a la isla de enfrente · naranja = trampolín o vuelta a casa. Así siempre hay una salida que no depende de las placas
  J(P(no, -16, 12), P(mo, 2, -6), 29); J(P(so, -16, -12), P(mo, 2, 5), 29); J(P(ne, 16, 12), P(me, -2, -6), 29); J(P(se, 16, -12), P(me, -2, 6), 29);
  J(P(mo, 9, 0), P(co, -7.4, 0), 34, 'tramp'); J(P(me, -9, 0), P(co, 7.4, 0), 34, 'tramp'); J(P(N, 14, 2), P(ne, -8, 9), 30); J(P(N, -14, 2), P(no, 8, 9), 30); J(P(S, 14, -2), P(se, -8, -9), 30); J(P(S, -14, -2), P(so, 8, -9), 30);
  J(P(no, 20, -12), P(N, -8, -5), 30); J(P(ne, -20, -12), P(N, 8, -5), 30); J(P(se, -20, 12), P(S, 8, 5), 30); J(P(so, 20, 12), P(S, -8, 5), 30); for (const s of [no, ne, se, so]) K.tramp(s.x + Math.sign(s.x) * 4, Y, s.z + Math.sign(s.z) * 14, 3.2, 23);
  // Cristales gigantes (chocan) y agujas pequeñas
  const G = (s, dx, dz, r, h, sd, c = 0) => { add(ring({ x: s.x + dx, z: s.z + dz, rOut: r * .86, y: s.y + h * .55, bottom: s.y, base: s.y, style: 'boulder' })); deco('gema', { x: s.x + dx, y: s.y, z: s.z + dz, r, h, sd, c }); }, R = (s, dx, dz, r, h, sd) => K.rock(s.x + dx, s.y, s.z + dz, r, h, sd), T = (s, dx, dz, k = 1) => K.tree(s.x + dx, s.y, s.z + dz, k, 'cerezo');
  G(co, 0, 0, 3.7, 14, 1, 1);
  G(no, -14, -8, 5, 13, 2); G(no, 6, 14, 3.2, 7, 3, 2); R(no, 16, 2, 2.8, 2.6, 71); T(no, -24, 6, 1.05); T(no, 2, -20, 1); T(no, -4, 4, .95); G(ne, 15, -9, 5, 14, 4, 1); G(ne, -7, 14, 3.2, 7, 5); R(ne, -14, -2, 2.8, 2.6, 72); T(ne, 24, 7, 1.05); T(ne, 0, -20, 1); T(ne, 5, 4, .95);
  G(se, 15, 10, 5, 13, 6, 2); G(se, -5, -15, 3.2, 7, 7); R(se, -16, 2, 2.8, 2.6, 73); T(se, 26, -5, 1.05); T(se, 0, 21, 1); T(se, 4, -3, .95); G(so, -14, 9, 5, 14, 8); G(so, 6, -15, 3.2, 7, 9, 1); R(so, 15, -1, 2.8, 2.6, 74); T(so, -25, -6, 1.05); T(so, -1, 21, 1); T(so, -4, -4, .95);
  G(N, 0, -9, 3.6, 9, 10); G(S, 0, 9, 3.6, 9, 11, 2); G(mo, -8, 3, 4, 11, 12, 1); G(me, 8, -3, 4, 11, 13); T(mo, 1, -10, .9); T(me, -1, 10, .9);
  for (const s of [no, ne, se, so]) { const a = Math.sign(s.x), b = Math.sign(s.z); site(s.x - a * 6, Y, s.z - b * 6); site(s.x + a * 19, Y, s.z - b * 12); K.spawn(s.x - a * 22, Y, s.z + b * 5); K.spawn(s.x + a * 3, Y, s.z - b * 12); } site(N.x - 5, Y, N.z + 3); site(S.x + 5, Y, S.z - 3); site(mo.x, mo.y, mo.z + 6); site(me.x, me.y, me.z - 6);
  for (const p of placas) if ((p.q * 5 + p.r * 3 + 90) % 4 === 1 && firmes.every(s => probe(s, p.x, p.z).d > 3)) { site(p.x, Y, p.z); K.pickups[K.pickups.length - 1].placa = p.s.placa; } // muchos poderes están sobre las placas: hay que arriesgarse
  // Cojines del vacío, en dos coronas bajo el panal y un carril por fuera de las islas
  const orb = (n, r, w, home, y = -13) => { for (let i = 0; i < n; i++) add(ring({ x: 0, z: 0, rOut: 5.5, y, thick: 1, bounce: 35, home, style: 'orbit', orbit: { r, a: i / n * PI * 2, w } })); }; orb(6, 30, .09, 6); orb(10, 58, -.06, 7);
  const cush = (rail, n, w) => { for (let i = 0; i < n; i++) add(ring({ x: 0, z: 0, rOut: 5.5, y: -13, thick: 1, bounce: 35, home: 11, style: 'orbit', orbit: { rail, a: i / n * rail.length, w } })); }; cush(trace([no], [-100, -110], 9.5, 16), 5, .22); cush(trace([ne], [100, -112], 9.5, 16), 5, -.22); cush(trace([se], [101, 112], 9.5, 16), 5, .22); cush(trace([so], [-101, 112], 9.5, 16), 5, -.22);
  const D = K.S.filter(s => s.style === 'deck'), o = {}, gem = K.decor.filter(d => d.kind === 'gema');
  /** Arena de cuarzo en los bordes y alrededor de los cristales; el resto es pradera. */
  const cover = (x, z) => { let s = null, m = 9; for (const q of D) { if (Math.hypot(x - q.x, z - q.z) > q.br + 3) continue; const e = probe(q, x, z, o).d; if (e < m) { m = e; s = q; } } if (!s) return 1; const n = vn(x * .09, z * .09, 31) - .5, f = vn(x * .3, z * .3, 32) - .5; let k = ss(-5.2, -2.2, m + n * 5 + f * 2); for (const g of gem) { const e = Math.hypot(x - g.x, z - g.z); if (e < g.r + 7) k = Math.max(k, 1 - ss(g.r + .8, g.r + 4.6, e + n * 4 + f * 2)); } return k; };
  return { id: 'cristal', name: 'Archipiélago de Cristal', theme: 'cristal', free: true, solids: K.S, decor: K.decor, pickups: K.pickups, spawns: K.spawns, main: co, placas, cover, ext: 164, far: 172, radar: 170, R: { in: 0, out: 110 } };
}
export const cristal = () => get('cristal', build);
