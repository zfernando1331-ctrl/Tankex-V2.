// Cumbres Ardientes: islas volcánicas sobre un mar de lava. SOLO datos, como el resto de arenas.
// Los pozos (`vents`) son manantiales a ras de suelo: no chocan ni estorban. Cuándo revientan lo decide core/geiser.js.
import { ring, probe } from './physics.js';
import { kit, organic, curve, trace, get } from './maps.js';
import { vn } from './estadios.js';
const ss = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
export const LAVA = -57; // nivel del mar de lava: justo donde un tanque que cae queda eliminado
function build() {
  const K = kit(), { add, deco, site } = K;
  // Caldera central en anillo y cuatro islas grandes alrededor, cada una a su altura
  const mid = K.deck([organic(0, 0, 51, 47, .055, 23), organic(0, 0, 17.5, 16, .07, 24, 3)], 9, { hollow: true, thick: 5 });
  for (const [a, b, y, t] of [[21, 45, 4, 9], [24, 37, -5, 9]]) add(ring({ x: 0, z: 0, rIn: a, rOut: b, y, thick: t, style: 'rock' }));
  const isla = (x, z, rx, rz, y, sd, am = .06, o = {}) => K.deck([organic(x, z, rx, rz, am, sd)], y, o);
  const oe = isla(-108, 16, 40, 48, 2, 31, .062, { deep: 1.2 }), es = isla(108, -12, 40, 46, 4, 32, .06, { deep: 1.2 }), su = isla(6, 104, 52, 33, 0, 33, .058, { deep: 1.2 }), no = isla(-8, -106, 50, 33, 6, 34, .06, { deep: 1.2 });
  const chica = (x, z, rx, rz, y, sd) => K.deck([organic(x, z, rx, rz, .07, sd, 3)], y);
  const a = chica(-92, -84, 18, 15, 13, 41), b = chica(94, 82, 19, 15, 1, 42), c = chica(-82, 98, 15, 13, 5, 43), d = chica(88, -92, 17, 14, 16, 44);
  /** Punto del borde de una isla en un ángulo; en la caldera se busca desde el anillo, no desde el cráter. */
  const rim = (s, g, i) => { const t = g * Math.PI / 180, c = Math.cos(t), n = Math.sin(t); let r = s === mid ? 34 : 0; while (probe(s, s.x + c * r, s.z + n * r).d < 0) r += .5; r -= i; return { x: s.x + c * r, y: s.y, z: s.z + n * r }; };
  // Puentes de basalto: de la caldera a cada isla, y un anillo exterior incompleto
  const E = (p, dp, q, dq, n, w, bow, hump, o = {}) => K.way(curve(rim(p, dp, p.y > q.y ? .8 : 3), rim(q, dq, q.y > p.y ? .8 : 3), n, bow, hump), w, { top: 'cobble', arch: 5, ...o });
  E(mid, 176, oe, -8, 7, 10, 0, 1.4); E(mid, -4, es, 176, 7, 10, 0, 1.2); E(mid, 86, su, -88, 8, 10, 0, 1.6); E(mid, -94, no, 87, 8, 10, 0, 1.2);
  E(oe, 72, c, 196, 5, 7, 2, .8, { arch: 3 }); E(c, 8, su, 186, 6, 7, -2, .8, { arch: 3 }); E(es, -98, d, 78, 6, 7, 0, 1, { arch: 3 }); E(b, 176, su, 4, 6, 7, 2, .8, { arch: 3 });
  const P = (s, dx, dz) => ({ x: s.x + dx, y: s.y, z: s.z + dz }), J = (p, to, vy, st, r = 2.9) => K.jump(p.x, p.y, p.z, to, vy, r, st), C = g => { const t = g * Math.PI / 180; return { x: Math.cos(t) * 34, y: 9, z: Math.sin(t) * 32 }; };
  // turquesa = lanzadera · naranja = trampolín o vuelta a casa
  J(P(a, 5, 5), C(-140), 24, 'tramp'); J(P(b, -4, -5), C(42), 28, 'tramp'); J(P(d, -6, 5), C(-20), 23); J(P(c, 4, -5), C(136), 27);
  J(P(oe, 4, -40), P(a, -5, 1), 31); J(P(no, -40, -3), P(a, 6, -3), 28); J(P(no, 40, -4), P(d, -7, -3), 31); J(P(es, 2, 38), P(b, 5, -3), 26); K.tramp(oe.x - 22, oe.y, oe.z + 6, 3.3, 22); K.tramp(es.x + 24, es.y, es.z - 6, 3.3, 22); K.tramp(su.x + 4, su.y, su.z + 20, 3.3, 22);
  // Manantiales: ocho en la caldera, seis por isla grande y uno en cada islote
  const V = [], pozo = (s, dx, dz, r = 3.2) => V.push({ x: s.x + dx, y: s.y, z: s.z + dz, r }); for (let i = 0; i < 8; i++) { const t = (i + .5) / 8 * 6.283 + (i & 1 ? .10 : -.06), q = i & 1 ? .88 : 1.14; V.push({ x: Math.cos(t) * 32 * q, y: 9, z: Math.sin(t) * 30 * q, r: i % 3 ? 3.3 : 3.8 }); }
  for (const [x, z, r] of [[-10, -18, 3.6], [15, 4, 3.3], [-9, 21, 3.4], [-25, -5, 3.1], [6, -33, 3.2], [12, 21, 3.5]]) pozo(oe, x, z, r); for (const [x, z, r] of [[-14, 15, 3.4], [9, -20, 3.6], [15, 14, 3.3], [-11, -9, 3.1], [25, 2, 3.2], [-2, 32, 3.4]]) pozo(es, x, z, r);
  for (const [x, z, r] of [[-28, 3, 3.4], [-5, -9, 3.3], [22, -3, 3.6], [35, 7, 3.2], [16, 13, 3.1], [-20, -9, 3.2]]) pozo(su, x, z, r); for (const [x, z, r] of [[-22, -5, 3.5], [5, 9, 3.3], [25, -8, 3.4], [2, -18, 3.1], [-20, 12, 3.2], [25, 9, 3.3]]) pozo(no, x, z, r); pozo(a, -5, -3, 2.8); pozo(b, 6, 4, 2.8); pozo(c, -4, 3, 2.7); pozo(d, 5, -3, 2.7);
  // Rocas de basalto, columnas y palmeras
  const R = (s, dx, dz, r, h, sd) => K.rock(s.x + dx, s.y, s.z + dz, r, h, sd), T = (s, dx, dz, k = 1) => K.tree(s.x + dx, s.y, s.z + dz, k, 'palma'), O = (s, dx, dz, r, h, sd) => { add(ring({ x: s.x + dx, z: s.z + dz, rOut: r, y: s.y + h, bottom: s.y, base: s.y, style: 'post' })); deco('organo', { x: s.x + dx, y: s.y, z: s.z + dz, r, h, sd }); };
  O(mid, -24, 34, 3.2, 5, 1); O(mid, 34, -22, 3.4, 6, 2); R(mid, 22, 35, 2.8, 2.8, 71); R(mid, -21, -36, 3, 3, 72); R(mid, 43, 11, 2.4, 2.4, 73); R(mid, -44, -9, 2.6, 2.6, 74);
  O(oe, -26, -24, 4.4, 9, 3); R(oe, -30, -16, 3, 3.4, 75); O(oe, 10, 32, 3.6, 5.4, 4); R(oe, 22, -22, 3.2, 3.2, 76); R(oe, -4, 4, 3.6, 3, 77); R(oe, -28, 24, 2.8, 2.8, 78); T(oe, -16, -34, 1.05); T(oe, -10, 38, 1.1); T(oe, -34, 8, 1); T(oe, 26, 16, .95);
  O(es, 24, 27, 4.4, 8.4, 5); R(es, 16, 31, 2.8, 3, 79); O(es, -10, -34, 3.6, 5.6, 6); R(es, -24, -20, 3, 3, 80); R(es, 2, 2, 3.6, 3.2, 81); R(es, 24, -28, 3, 3.4, 82); T(es, 33, 12, 1.1); T(es, -18, 30, 1); T(es, 33, -14, 1.05); T(es, 3, -40, .95);
  O(su, -42, -8, 3.4, 5, 7); O(su, 9, 6, 3.6, 4.6, 8); R(su, 14, -18, 2.8, 2.8, 83); R(su, -18, 16, 3.2, 3, 84); R(su, 44, -10, 2.6, 2.8, 85); R(su, -14, -20, 2.4, 2.2, 86); T(su, -34, 16, 1.1); T(su, 26, 20, 1.05); T(su, -8, 26, .95); T(su, 40, 16, 1);
  O(no, -37, 13, 3.4, 6, 9); O(no, 14, -4, 3.6, 5, 10); R(no, -12, -20, 3, 3.2, 87); R(no, 34, 12, 2.8, 2.8, 88); R(no, -8, 2, 2.8, 2.4, 89); R(no, 40, -14, 2.4, 2.6, 90); T(no, -30, -18, 1.05); T(no, 20, -22, 1.1); T(no, -24, 20, .95); T(no, 14, 22, 1);
  R(a, -10, 5, 2.4, 2.8, 91); T(a, 9, -7, .95); R(b, 9, -7, 2.4, 2.4, 92); T(b, -9, 6, 1); R(c, -8, -5, 2.2, 2.4, 93); T(c, -5, 9, .9); R(d, 8, 6, 2.4, 2.8, 94); T(d, -4, -9, .9);
  for (const [s, dx, dz] of [[mid, 34, 10], [mid, -35, 8], [mid, 6, 38], [mid, 12, -34], [oe, 2, -10], [oe, -18, 14], [oe, 16, 22], [oe, 4, -30], [es, -2, 12], [es, 18, -4], [es, -20, 2], [es, 2, 26], [su, -20, -6], [su, 12, 18], [su, 30, 4], [su, -36, 8], [no, -14, 6], [no, 32, 0], [no, 8, -24], [no, -34, -2], [a, -9, -6], [b, 0, 7], [c, 6, 5], [d, 0, 3]]) site(s.x + dx, s.y, s.z + dz);
  for (const [s, dx, dz] of [[oe, 8, -8], [oe, -6, 28], [es, -6, 24], [es, 6, -30], [su, -26, -12], [su, 30, -8], [no, -30, 4], [no, 32, -2]]) K.spawn(s.x + dx, s.y, s.z + dz);
  // Coladas de lava que caen del borde: solo se ven
  for (const [s, g, w] of [[mid, 62, 5], [mid, 238, 6], [oe, 205, 7], [oe, 128, 4.5], [es, 18, 6.5], [es, 310, 5], [su, 58, 6], [su, 122, 4.5], [no, 232, 6], [no, 312, 5]]) { const p = rim(s, g, 0), t = g * Math.PI / 180; deco('colada', { x: p.x, y: s.y, z: p.z, w, yaw: Math.atan2(Math.cos(t), Math.sin(t)) }); }
  // Muretes de basalto en parte del borde
  for (const s of [mid, oe, es, su, no]) { const L = s.loops[0]; for (let i = 0; i < L.length; i++) { if (i % 10 > 2) continue; const p = L[i], q = L[(i + 1) % L.length], cx = (p[0] + q[0]) / 2, cz = (p[1] + q[1]) / 2; if (K.S.some(o => (o.way || ['boulder', 'post', 'launch', 'tramp'].includes(o.style)) && probe(o, cx, cz).d < 5)) continue; const l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / l, nz = -(q[0] - p[0]) / l; K.wall(cx - nx, s.y, cz - nz, 1.5, l + .6, 1.2, Math.atan2(q[0] - p[0], q[1] - p[1])); } }
  // Cojines del vacío: un carril alrededor de cada grupo y otro dentro del cráter
  const cush = (rail, n, w = .22) => { for (let i = 0; i < n; i++) add(ring({ x: 0, z: 0, rOut: 5.5, y: -15, thick: 1, bounce: 34, home: 11, style: 'orbit', orbit: { rail, a: i / n * rail.length, w } })); };
  cush(trace([oe], [-105, 90], 9.5, 15), 6); cush(trace([es], [106, 60], 9.5, 15), 6, -.22); cush(trace([su], [6, 160], 9.5, 15), 6); cush(trace([no], [-8, -160], 9.5, 15), 6, -.22);
  for (let i = 0; i < 3; i++) add(ring({ x: 0, z: 0, rOut: 4.6, y: -8, thick: 1, bounce: 36, home: 9, style: 'orbit', orbit: { r: 8, a: i / 3 * 6.283, w: .16 } }));
  const D = K.S.filter(s => s.style === 'deck'), o = {}, verde = [...K.decor.filter(q => q.kind === 'palma').map(q => [q.x, q.z, 6.5 * q.s])];
  /** Cuánta ceniza hay en cada punto (0 = hierba): manchas de verde vivo lejos de los manantiales y alrededor de las palmeras. */
  const cover = (x, z) => {
    let s = null, m = 9; for (const q of D) { if (Math.hypot(x - q.x, z - q.z) > q.br + 3) continue; const e = probe(q, x, z, o).d; if (e < m) { m = e; s = q; } } if (!s) return 1; const n = vn(x * .052, z * .052, 21), f = vn(x * .17, z * .17, 22) - .5;
    let k = ss(.40, .60, n + f * .30 + ss(-7, -1, m) * .16); for (const p of verde) { const e = Math.hypot(x - p[0], z - p[1]); if (e < p[2] + 2) k *= ss(p[2] * .55, p[2], e + f * 3); } for (const v of V) { const e = Math.hypot(x - v.x, z - v.z); if (e < v.r + 6) k = Math.max(k, 1 - ss(v.r + 1.6, v.r + 5.5, e + f * 3)); } return k;
  };
  return { id: 'ardiente', name: 'Cumbres Ardientes', theme: 'ardiente', free: true, solids: K.S, decor: K.decor, pickups: K.pickups, spawns: K.spawns, main: mid, vents: V, cover, ext: 164, far: 178, radar: 170, R: { in: 0, out: 110 } };
}
export const ardiente = () => get('ardiente', build);
