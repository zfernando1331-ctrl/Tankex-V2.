// Templos del Cielo y Cumbres Heladas. SOLO datos: `solids` es lo que se toca, `decor` lo que solo se ve.
import { box, ring, poly, probe } from './physics.js';
import { CFG } from '../config.js';
const D = Math.PI / 180, G = CFG.gravity, TAU = Math.PI * 2;
const seed = n => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
/** Contorno de bloques escalonados. */
export function blocky(cx, cz, rx, rz, step, amp, sd) {
  const r = seed(sd), n = Math.max(7, Math.round(TAU * (rx + rz) / 2 / step)), L = []; let k = 0;
  for (let i = 0; i < n; i++) { let q; do q = Math.round((r() * 2 - 1) * 2) / 2; while (q === k && r() < .8); k = q; for (const u of [.05, .95]) { const a = (i + u) / n * TAU; L.push([cx + Math.cos(a) * (rx + q * amp), cz + Math.sin(a) * (rz + q * amp)]); } }
  return L;
}
/** Contorno ondulado y suave. */
export function organic(cx, cz, rx, rz, amp, sd, step = 4.2) {
  const r = seed(sd), h = [2, 3, 5, 8].map(f => [f, r() * TAU, (.6 + r() * .6) / f ** .55]), n = Math.max(12, Math.round(TAU * (rx + rz) / 2 / step));
  return Array.from({ length: n }, (_, i) => { const a = i / n * TAU, k = 1 + amp * h.reduce((s, [f, p, w]) => s + Math.sin(a * f + p) * w, 0); return [cx + Math.cos(a) * rx * k, cz + Math.sin(a) * rz * k]; });
}
export const scale = (L, cx, cz, k) => L.map(([x, z]) => [cx + (x - cx) * k, cz + (z - cz) * k]);
function launch(from, y, to, vy) { const t = (vy + Math.sqrt(vy * vy - 2 * G * (to.y - y))) / G; return { x: (to.x - from.x) / t, y: vy, z: (to.z - from.z) / t, to }; }

export function kit(name) {
  const S = [], decor = [], pickups = [], spawns = [], add = s => (S.push(s), s); let ways = 0;
  const K = {
    S, decor, pickups, spawns, add, deco: (kind, o) => decor.push({ kind, ...o }),
    /** Isla flotante con su cuerpo de roca. */
    deck(loops, y, o = {}) { const s = add(poly({ loops, y, thick: 4, style: 'deck', ...o })); if (!o.hollow) for (const [k, d, t] of [[.82, 3.9, 6], [.5, 9.8, 7]]) add(poly({ loops: [scale(s.loops[0], s.x, s.z, k)], y: y - d, thick: t * (o.deep || 1), style: 'rock' })); return s; },
    /** Camino (puente, rampa o tobogán) por una lista de puntos [x, y, z]. */
    way(P, w, o) {
      const id = ++ways; for (let i = 0; i + 1 < P.length; i++) { const [ax, ay, az] = P[i], [bx, by, bz] = P[i + 1], l = Math.hypot(bx - ax, bz - az), e = .5, k = (by - ay) / l, b = { x: (ax + bx) / 2, z: (az + bz) / 2, l: l + e * 2, yaw: Math.atan2(bx - ax, bz - az), y0: ay - k * e, y1: by + k * e, way: id };
        add(box({ ...b, w, thick: 1, style: o.style || 'bridge', ice: o.ice })); const c = Math.cos(b.yaw), s = Math.sin(b.yaw); if (!o.open) for (const q of [-1, 1]) add(box({ ...b, x: b.x + c * q * (w / 2 + .1), z: b.z - s * q * (w / 2 + .1), y0: b.y0 + .8, y1: b.y1 + .8, w: .9, thick: 1.6, style: 'edge' })); }
      decor.push({ kind: 'way', P, w, ...o });
    },
    pad(style, x, y, z, r, o = {}) { return add(ring({ x, z, rOut: r, y: y + .35, bottom: y, base: y, style, ...o })); },
    jump(x, y, z, to, vy = 28, r = 2.9, style = 'launch') { return K.pad(style, x, y, z, r, { launch: launch({ x, z }, y + .35, to, vy) }); },
    tramp(x, y, z, r = 3.4, b = 21) { return K.pad('tramp', x, y, z, r, { bounce: b }); },
    rock(x, y, z, r, h, sd = 1) { add(ring({ x, z, rOut: r * .92, y: y + h, bottom: y, base: y, style: 'boulder' })); decor.push({ kind: 'boulder', x, y, z, r, h, sd }); },
    tree(x, y, z, s = 1, kind = 'oak') { add(ring({ x, z, rOut: .8 * s, y: y + 5, bottom: y, base: y, style: 'trunk' })); decor.push({ kind, x, y, z, s }); },
    /** Arcada: pilares que chocan y dintel alto; por debajo se pasa. */
    arcade(x, y, z, yaw, n, o, p, hs, H, d = 2.4, ex = {}) {
      const c = Math.cos(yaw), s = Math.sin(yaw), L = n * o + (n + 1) * p, q = u => ({ x: x + c * u, z: z - s * u }); for (let i = 0; i <= n; i++) add(box({ ...q(-L / 2 + p / 2 + i * (o + p)), w: p + .3, l: d + .3, yaw, y: y + H, bottom: y, base: y, style: 'post' }));
      add(box({ x, z, w: L, l: d, yaw, y: y + H, bottom: y + hs + o * .3, base: y, style: 'lintel' })); decor.push({ kind: 'arcade', x, y, z, yaw, n, o, p, hs, H, d, L, ...ex });
    },
    column(x, y, z, r, h) { add(ring({ x, z, rOut: r, y: y + h, bottom: y, base: y, style: 'post' })); decor.push({ kind: 'column', x, y, z, r, h }); },
    wall(x, y, z, w, l, h, yaw) { add(box({ x, z, w, l, yaw, y: y + h, bottom: y, base: y, style: 'block' })); decor.push({ kind: 'block', x, y, z, w, l, h, yaw }); },
    site: (x, y, z) => pickups.push({ x, y, z }), spawn: (x, y, z) => spawns.push({ x, y, z }),
  }; void name; return K;
}
/** Punto del borde de una plataforma saliendo desde su centro en un ángulo. */
export function rim(s, deg, inset = 0) { const c = Math.cos(deg * D), n = Math.sin(deg * D); let r = 0; while (probe(s, s.x + c * r, s.z + n * r).d < 0) r += .5; r -= inset; return { x: s.x + c * r, y: s.y, z: s.z + n * r }; }
const ease = u => u * u * (3 - 2 * u);
/** Curva suave entre dos puntos, con panza lateral `bow` y perfil: 'ease' (tobogán) o altura de arco. */
export function curve(a, b, n, bow = 0, hump = null) { const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz); return Array.from({ length: n + 1 }, (_, i) => { const u = i / n, q = Math.sin(u * Math.PI) * bow; return [a.x + dx * u - dz / l * q, a.y + (b.y - a.y) * (hump === null ? ease(u) : u) + (hump || 0) * Math.sin(u * Math.PI), a.z + dz * u + dx / l * q]; }); }
/** Carril que rodea varias plataformas a una distancia, para los cojines del vacío. Cada punto guarda hacia dónde queda la tierra. */
export function trace(L, start, off, drop) {
  const near = (x, z) => { let m = 1e9, b; for (const s of L) { const p = probe(s, x, z), d = p.d; if (d < m) { m = d; b = s; } } return [m, b]; }, d = (x, z) => near(x, z)[0]; let [x, z] = start; const R = []; let sx, sz, far = false;
  for (let i = 0; i < 4000; i++) {
    for (let k = 0; k < 6; k++) { const gx = d(x + 1.5, z) - d(x - 1.5, z), gz = d(x, z + 1.5) - d(x, z - 1.5), g = Math.hypot(gx, gz) || 1, e = d(x, z) - off; x -= gx / g * e * .5; z -= gz / g * e * .5; }
    const gx = d(x + 2, z) - d(x - 2, z), gz = d(x, z + 2) - d(x, z - 2), g = Math.hypot(gx, gz) || 1; if (!i) { sx = x; sz = z; } const q = Math.hypot(x - sx, z - sz); if (q > 30) far = true; if (far && q < 3) break; R.push([x, near(x, z)[1].y - drop, z, -gx / g, -gz / g]); x -= gz / g * 4; z += gx / g * 4;
  }
  for (let k = 0; k < 8; k++) { const y = R.map(p => p[1]); R.forEach((p, i) => p[1] = (y[(i + R.length - 1) % R.length] + y[i] * 2 + y[(i + 1) % R.length]) / 4); } return R;
}

function buildTemple() {
  const K = kit(), { add, deco, site } = K, C = 5;
  // Arena principal: gran disco escalonado con un anillo de vacío alrededor del altar central
  const out = blocky(0, 0, 111, 111, 9.5, 5, 21), hole = Array.from({ length: 40 }, (_, i) => { const a = i / 40 * TAU, r = 47 + (i & 1 ? 1.2 : -1.2); return [Math.cos(a) * r, Math.sin(a) * r]; });
  const main = K.deck([out, hole], 0, { thick: 5, hollow: true }); for (const [a, b, y, t] of [[54, 100, -4.9, 9], [62, 88, -13.8, 10]]) add(ring({ x: 0, z: 0, rIn: a, rOut: b, y, thick: t, style: 'rock' }));
  const mid = K.deck([blocky(0, 0, 27, 27, 6.5, 1.4, 5)], C);
  // Altar: norte y sur por senderos de césped, este y oeste por puentes de piedra
  for (const s of [-1, 1]) {
    K.way(curve({ x: 0, y: C, z: s * 25 }, { x: 0, y: 0, z: s * 50 }, 6, 0, 0), 13, { top: 'grass', deep: 4 });
    K.way(curve({ x: s * 25, y: C, z: 0 }, { x: s * 50, y: 0, z: 0 }, 6, 0, .7), 9, { top: 'pave', arch: 5 });
  }
  for (let k = 0; k < 4; k++) for (const q of [-1, 1]) { const a = (45 + k * 90 + q * 17) * D; K.wall(Math.cos(a) * 25, C, Math.sin(a) * 25, 2, 5, 1.7, -a); }
  K.tramp(0, C, 0, 3.6, 24); K.rock(-12, C, 8, 2.6, 2.6, 3); K.rock(13, C, -9, 2, 1.8, 4); site(12, C, 10); site(-11, C, -11);
  // Cuatro patios
  for (let k = 0; k < 4; k++) {
    const m = 45 + k * 90, a = m * D, ux = Math.cos(a), uz = Math.sin(a), vx = -uz, vz = ux, at = (u, v) => [ux * (75 + u) + vx * v, uz * (75 + u) + vz * v], yr = -a, H = 17; // u = hacia afuera, v = lateral
    { const [x, z] = at(0, 0); deco('pave', { x, y: 0, z, w: H * 2 + 4, l: H * 2 + 4, yaw: yr }); K.rock(x, 0, z, 3.6, 3, 10 + k); if (k & 1) K.rock(...ins(at(3.6, 2.6)), 2, 1.8, 20 + k); }
    // arcada: patios de atrás hacia afuera, los de delante de lado, como en el dibujo
    if (k >= 2) { const [x, z] = at(H, 0); K.arcade(x, 0, z, Math.PI / 2 - a, 3, 7.6, 2.4, 4.6, 10, 2.6, { vine: k }); } else { const s = k ? 1 : -1, [x, z] = at(0, s * H); K.arcade(x, 0, z, -a, 3, 7.6, 2.4, 4.6, 10, 2.6, { vine: k }); }
    // muretes bajos con pasos amplios
    for (const v of [-11.5, 11.5]) { const [x, z] = at(-H, v); K.wall(x, 0, z, 1.7, 11, 2.3, yr); }
    for (const s of [-1, 1]) if (!(k < 2 && s === (k ? 1 : -1))) for (const u of [-11, 9]) { const [x, z] = at(u, s * H); K.wall(x, 0, z, 9, 1.7, 2.3, yr); }
    site(...ins(at(-9, 6))); site(...ins(at(9, -7))); K.spawn(...ins(at(-6, -8))); K.spawn(...ins(at(25, 14 * (k & 1 ? 1 : -1))));
  }
  // Puerta norte y ruinas de los costados
  K.arcade(0, 0, -95, 0, 1, 11, 4, 7.4, 15.5, 4.2, { gate: true }); for (const s of [-1, 1]) { K.column(s * 15.5, 0, -95, 1.7, 9); K.arcade(s * 97, 0, -15, Math.PI / 2, 1, 7.6, 2.6, 5.6, 10.5, 2.6, { vine: 9 }); K.column(s * 93, 0, -28, 1.5, 7); }
  for (const [x, z, s] of [[-24, 82, 1], [24, 82, 1.05], [-54, -86, 1.1], [54, -86, 1.1]]) K.tree(x, 0, z, s);
  for (const [x, z, r, h, d] of [[-35, 90, 2.8, 2.6, 31], [36, 89, 2.4, 2.2, 32], [-90, 24, 2.4, 2.4, 33], [92, 28, 2.2, 2, 34], [-22, -64, 2, 2, 35], [23, -66, 2.4, 2.4, 36]]) K.rock(x, 0, z, r, h, d);
  for (const [x, z] of [[-40, 97], [16, 97], [-30, -76], [32, -78], [-101, -4], [100, 4], [-66, 86], [68, 84], [-9, 60], [10, -60]]) deco('bush', { x, y: 0, z, s: 1 });
  // Bordillos de piedra en parte del borde: el resto queda abierto
  main.loops[0].forEach((p, i, L) => { const q = L[(i + 1) % L.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = i >> 1; if (l < 6 || n % 5 > 1 || Math.abs(p[0]) < 12) return; const cx = (p[0] + q[0]) / 2, cz = (p[1] + q[1]) / 2, r = Math.hypot(cx, cz); K.wall(cx * (1 - .8 / r), 0, cz * (1 - .8 / r), 1.3, l, 1.1, Math.atan2(q[0] - p[0], q[1] - p[1])); });
  // Islas exteriores a distintas alturas
  const I = (x, z, rx, rz, y, sd) => K.deck([blocky(x, z, rx, rz, 7, 1.8, sd)], y);
  const nw = I(-111, -100, 24, 19, 7, 41), ne = I(111, -100, 24, 19, 9, 42), w = I(-147, 2, 16, 15, -2, 43), e = I(147, 2, 16, 15, -1, 44), sw = I(-111, 104, 25, 19, 3, 45), se = I(111, 106, 25, 19, 1, 46), so = I(0, 148, 24, 19, -3, 47), no = I(-6, -146, 19, 15, 9, 48);
  K.way(curve({ x: 0, y: 0, z: 103 }, { x: 0, y: -3, z: 133 }, 6, 0, 0), 12, { top: 'grass', deep: 3 });
  const on = (s, dx, dz) => ({ x: s.x + dx, y: s.y, z: s.z + dz }), P = (x, z, y = 0) => ({ x, y, z }), J = (p, to, vy, r, st) => K.jump(p.x, p.y, p.z, to, vy, r, st);
  // turquesa = lanzadera · naranja = trampolín (en las islas de un solo cojín también te devuelve a casa)
  J(on(nw, 4, 11), P(-66, -72), 24); K.tramp(...arr(on(nw, 15, -4)), 3, 26); J(on(ne, -4, 11), P(66, -72), 24); K.tramp(...arr(on(ne, -15, -4)), 3, 26);
  J(on(w, 6, 3), P(-90, 8), 25); J(on(e, -4, -5), P(90, 10), 25, 2.9, 'tramp'); J(on(sw, 14, -6), P(-62, 86), 25); K.tramp(...arr(on(sw, 9, 8)), 3, 26); J(on(se, -14, -7), P(60, 88), 25); K.tramp(...arr(on(se, -7, 8)), 3, 26); J(on(so, 0, -3), P(0, 70), 30, 3, 'tramp'); J(on(no, 9, 8), P(16, -76), 23, 2.7);
  for (const s of [-1, 1]) { J(P(s * 62, -13), P(s * 9, -5, C), 25); J(P(s * 68, 77), s < 0 ? on(sw, -4, -4) : on(se, 4, -4), 29); J(P(s * 98, 8), s < 0 ? on(w, -4, -4) : on(e, 4, 6), 27, 2.9, 'tramp'); J(P(s * 75, -71), s < 0 ? on(nw, -6, 2) : on(ne, 6, 2), 31, 2.9, 'tramp'); K.tramp(s * 38, 0, -92, 3.4, 23); K.tramp(s * 85, 0, -46, 3.2, 21); }
  for (const s of [nw, ne]) { const k = Math.sign(s.x); K.tree(s.x + k * 11, s.y, s.z - 7, 1); K.arcade(s.x - k * 2, s.y, s.z - 11, 0, 2, 5, 1.8, 4.4, 8, 2, {}); K.rock(s.x + k * 12, s.y, s.z + 6, 3, 2.8, 51 + k); site(s.x - k * 6, s.y, s.z + 2); }
  for (const s of [sw, se]) { const k = Math.sign(s.x); K.tree(s.x + k * 15, s.y, s.z - 5, 1.05); K.rock(s.x + k * 10, s.y, s.z + 7, 3, 2.6, 55 + k); site(s.x - k * 2, s.y, s.z + 1); } K.arcade(sw.x + 1, 3, sw.z - 12, 0, 1, 5.4, 2, 5, 9, 2, {}); K.column(se.x + 1, 1, se.z - 11, 1.3, 8); K.column(se.x - 6, 1, se.z - 12, 1.1, 5);
  K.rock(w.x - 6, w.y, w.z - 5, 2.8, 2.6, 61); K.rock(e.x + 6, e.y, e.z + 5, 3, 2.8, 62); site(w.x - 2, w.y, w.z + 7); site(e.x + 2, e.y, e.z - 8); K.rock(so.x - 13, so.y, so.z - 2, 2.8, 2.8, 63); K.rock(so.x - 9, so.y, so.z + 5, 1.8, 1.5, 64); site(12, -3, 151); deco('bush', { x: 15, y: -3, z: 142, s: 1.1 }); K.tree(no.x - 5, no.y, no.z - 2, 1); K.rock(no.x + 9, no.y, no.z - 6, 3, 2.8, 65);
  for (const [x, z] of [[0, -78], [0, 86], [-84, -28], [86, -30], [-74, 14], [74, 12], [-14, 98], [28, -56], [-60, 20], [58, 22], [-30, 66], [32, 64]]) site(x, 0, z);
  for (let i = 0; i < 17; i++) add(ring({ x: 0, z: 0, rOut: 5.5, y: -15, thick: 1, bounce: 34, home: -11, style: 'orbit', orbit: { r: 123, a: i / 17 * TAU, w: .034 } }));
  for (let i = 0; i < 7; i++) add(ring({ x: 0, z: 0, rOut: 5, y: -15, thick: 1, bounce: 33, home: 7, style: 'orbit', orbit: { r: 37, a: i / 7 * TAU, w: -.07 } }));
  void mid; return { id: 'temple', name: 'Templos del Cielo', theme: 'temple', free: true, solids: K.S, decor: K.decor, pickups: K.pickups, spawns: K.spawns, main, ext: 120, far: 172, radar: 172, R: { in: 47, out: 111 } };
}
const ins = ([x, z]) => [x, 0, z], arr = p => [p.x, p.y, p.z];

function buildPeaks() {
  const K = kit(), { add, deco, site } = K, H = [0, 8, 16];
  const low = K.deck([organic(-88, 82, 80, 54, .062, 12)], H[0], { deep: 1.3 }), mid = K.deck([organic(0, -20, 66, 49, .06, 7)], H[1], { deep: 1.3 }), top = K.deck([organic(108, -98, 60, 42, .055, 31)], H[2], { deep: 1.3 });
  const ice = (cx, cz, rx, rz, sd, y, o = {}) => { const s = add(poly({ loops: [organic(cx, cz, rx, rz, .05, sd, 3.4)], y: y + .04, thick: .3, style: 'skin', skin: true, ice: true, base: y })); deco('ice', { loops: s.loops, y: y + .04, ...o }); };
  ice(-112, 68, 34, 21, 3, 0, { lake: 1 }); ice(-64, 102, 38, 20, 4, 0); ice(0, -20, 50, 34, 5, 8); ice(104, -90, 43, 25, 6, 16);
  // Toboganes de hielo y puente de piedra
  const E = (a, da, b, db, n, w, bow, o) => K.way(curve(rim(a, da, 3), rim(b, db, 3), n, bow, o.hump ?? null), w, o);
  E(mid, 152, low, -72, 9, 9, 5, { style: 'chute', ice: true, top: 'ice', deep: 2 });
  E(top, 118, mid, 12, 9, 9, -6, { style: 'chute', ice: true, top: 'ice', deep: 2 });
  E(mid, -42, top, 183, 8, 9.5, 0, { top: 'cobble', arch: 5, hump: 3 });
  const isle = (x, z, rx, rz, y, sd) => K.deck([organic(x, z, rx, rz, .07, sd, 3)], y), h = isle(106, 34, 21, 15, 0, 60); E(mid, 40, h, 190, 9, 8, 5, { style: 'chute', ice: true, top: 'ice', deep: 2 });
  // Pequeñas islas salvavidas
  const a = isle(-100, -66, 23, 16, 6, 61), b = isle(-150, -18, 13, 11, 1, 62), c = isle(-34, -108, 14, 11, 10, 63), d = isle(160, -14, 16, 12, 5, 64), e = isle(66, 92, 12, 10, -3, 65), f = isle(26, 132, 17, 12, -2, 66), g = isle(-158, 156, 14, 11, -3, 67);
  const P = (s, dx, dz) => ({ x: s.x + dx, y: s.y, z: s.z + dz }), J = (p, to, vy, st, r = 2.9) => K.jump(p.x, p.y, p.z, to, vy, r, st);
  J(P(a, 12, 4), P(mid, -46, -8), 26, 'tramp'); J(P(b, 4, 2), P(low, -20, -26), 25); J(P(c, 3, 3), P(mid, -10, -36), 23); J(P(d, -5, 3), P(top, 28, 16), 32); J(P(e, 2, 2), P(mid, 30, 34), 34); J(P(f, 3, 1), P(low, 60, 10), 25, 'tramp'); J(P(g, 1, 0), P(low, -36, 22), 25); J(P(h, 4, 2), P(mid, 46, 18), 30, 'tramp');
  // Cojines de las plataformas: turquesa lanza, naranja rebota (o lanza a la isla vecina)
  J(P(low, -60, 0), P(b, -3, -2), 28); J(P(low, 58, 22), P(f, 5, -6), 26); K.tramp(low.x - 20, 0, low.z - 43, 3.3, 22); K.tramp(low.x - 14, 0, low.z + 42, 3.3, 22); J(P(low, 34, -36), P(mid, -14, 32), 33);
  J(P(mid, -50, -20), P(a, 0, 3), 27, 'tramp'); K.tramp(mid.x + 52, 8, mid.z + 2, 3.3, 22); J(P(mid, 34, 33), P(e, -2, 6), 26); J(P(mid, 14, -39), P(top, -40, 12), 34);
  J(P(top, -42, -18), P(c, -2, -1), 25); K.tramp(top.x - 44, 16, top.z + 4, 3, 21); J(P(top, 47, 2), P(d, 4, 5), 26, 'tramp');
  // Rocas, montaña y pinos
  const R = (s, dx, dz, r, hh, sd) => K.rock(s.x + dx, s.y, s.z + dz, r, hh, sd), T = (s, dx, dz, k = 1) => K.tree(s.x + dx, s.y, s.z + dz, k, 'pine');
  R(mid, 3, 0, 5.5, 5.5, 71); R(mid, -5.5, 3, 4.2, 3.4, 72); R(mid, 9.5, 4, 3.2, 2.6, 73); R(mid, -42, -30, 4, 4.4, 74); R(mid, 24, -40, 2.4, 2.4, 75); R(mid, 56, 16, 3.6, 4, 76); R(mid, -57, 9, 3, 3.6, 77); R(mid, 15, 40, 3, 3.6, 78);
  T(mid, -28, -40, 1.1); T(mid, -18, -43, 1.2); T(mid, -6, 41, 1.1);
  for (const [x, z, r, hh, s] of [[8, -28, 12, 25, 81], [-6, -30, 8.5, 15, 82], [21, -26, 9, 16, 83], [31, -22, 6, 9, 84], [-16, -29, 5, 8, 85]]) R(top, x, z, r, hh, s); deco('fall', { x: top.x + 17, y: 16, z: top.z - 16.4, w: 8, h: 11, yaw: .35 });
  R(top, -8, 4, 5.4, 3.2, 86); R(top, -50, -12, 3, 4, 87); R(top, 48, -14, 3, 3.6, 88); T(top, -30, -28, 1); T(top, -24, -30, 1.1); T(top, 40, 22, 1.2); T(top, 33, 28, .7);
  R(low, -58, -26, 5, 7, 91); R(low, -65, -16, 3.6, 4, 92); R(low, -49, -34, 3.4, 3.4, 93); R(low, 26, -32, 4, 5.4, 94); R(low, 20, -22, 2.8, 2.8, 95); R(low, 62, -6, 3.2, 4, 96); R(low, -34, 34, 4, 5, 97); R(low, -28, 40, 2.4, 2.4, 98); R(low, 40, 32, 1.8, 1.8, 99); T(low, -40, -41, 1.3); T(low, -33, -44, .9); T(low, -44, 28, 1.2); T(low, 6, 47, 1);
  R(a, -9, -5, 4, 6, 101); R(a, -13, 2, 2, 2, 102); T(a, 2, -9, 1); R(b, -4, -4, 2.6, 2.8, 103); R(c, -6, -3, 2.4, 3, 104); R(d, 4, -6, 2.6, 3.4, 105); T(d, 9, 0, .95); R(e, -4, -3, 2.2, 2, 106); R(f, -8, -3, 2.4, 2.6, 107); R(g, -6, -3, 2.6, 2.8, 108); R(h, 13, -3, 2.4, 2.4, 109); T(h, 3, -9, .9); T(h, -7, -7, .6);
  for (const [s, dx, dz] of [[low, -30, -8], [low, 10, -4], [low, 44, 6], [low, -10, 22], [low, 30, 30], [low, -50, 14], [low, 60, 4], [low, -2, -34], [mid, -34, 4], [mid, 30, -14], [mid, 22, 22], [mid, -20, 28], [mid, -4, -32], [mid, 46, -8], [mid, -22, -16], [top, -30, 14], [top, 20, 8], [top, 34, -4], [top, -26, -10], [top, 4, 24], [a, 0, 8], [a, 14, -5], [b, -3, 5], [c, 1, -6.3], [d, 0, 7], [f, -5, 6], [h, -5, 7], [e, -1.6, 6.3]]) site(s.x + dx, s.y, s.z + dz);
  for (const [s, dx, dz] of [[low, -34, 10], [low, 48, 14], [mid, -40, -6], [top, 28, 14], [low, 4, 30], [mid, 36, 14], [top, -34, 4], [mid, -8, 34]]) K.spawn(s.x + dx, s.y, s.z + dz);
  // Muretes de nieve en parte del borde
  for (const s of [low, mid, top]) { const L = s.loops[0]; for (let i = 0; i < L.length; i++) { if (i % 9 > 2) continue; const p = L[i], q = L[(i + 1) % L.length], cx = (p[0] + q[0]) / 2, cz = (p[1] + q[1]) / 2, near = K.S.some(o => (o.way || o.style === 'boulder') && probe(o, cx, cz).d < 5); if (near) continue; const l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / l, nz = -(q[0] - p[0]) / l; K.wall(cx - nx * 1, s.y, cz - nz * 1, 1.5, l + .7, 1.1, Math.atan2(q[0] - p[0], q[1] - p[1])); } }
  const cush = (rail, n, w = .22) => { for (let i = 0; i < n; i++) add(ring({ x: 0, z: 0, rOut: 5.5, y: -15, thick: 1, bounce: 34, home: 11, style: 'orbit', orbit: { rail, a: i / n * rail.length, w } })); };
  // un carril alrededor de cada plataforma, a su altura
  cush(trace([low], [-88, 150], 9.5, 15), 10); cush(trace([mid], [0, -88], 9.5, 15), 9, -.22); cush(trace([top], [108, -158], 9.5, 15), 8);
  return { id: 'peaks', name: 'Cumbres Heladas', theme: 'peaks', free: true, solids: K.S, decor: K.decor, pickups: K.pickups, spawns: K.spawns, main: mid, ext: 184, far: 205, radar: 192, R: { in: 0, out: 110 } };
}
/** Medidas de la cancha: media longitud, media anchura, esquinas, portería (media boca, alto, fondo) y techo. */
export const FIELD = { L: 66, W: 43, R: 16, gw: 12, gh: 10.5, gd: 10, top: 34 };
/** Base común de los estadios: contorno, porterías, muretes, saques, poderes, islas de rescate y cojines del vacío miden lo mismo en todos. Cada lugar solo decide con qué se viste.
 *  o = { id, name, theme, arbol, poste, isla, matas, extra, ext, ... } */
export function estadio(o) {
  const K = kit(), { add, deco, site } = K, F = FIELD, r = seed(9), out = []; // rectángulo de esquinas redondas con borde de bloques
  { const X = 87, Z = 55, R = 24, P = []; for (const [cx, cz, a0] of [[X - R, Z - R, 0], [R - X, Z - R, 1], [R - X, R - Z, 2], [X - R, R - Z, 3]]) for (let i = 0; i <= 4; i++) { const a = (a0 + i / 4) * PI2; P.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R]); }
    P.forEach((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(l / 9)); for (let k = 0; k < n; k++) { const o = Math.round(r() * 2) * .9 - .9, nx = (q[1] - p[1]) / l, nz = -(q[0] - p[0]) / l; for (const u of [.06, .94]) { const t = (k + u) / n; out.push([p[0] + (q[0] - p[0]) * t + nx * o, p[1] + (q[1] - p[1]) * t + nz * o]); } } }); }
  const main = K.deck([out], 0); deco('field', { F });
  for (const s of [-1, 1]) { // porterías: postes, travesaño y red
    const x = s * F.L, bx = s * (F.L + F.gd); for (const k of [-1, 1]) { add(ring({ x, z: k * (F.gw + .5), rOut: .7, y: F.gh + 1, bottom: 0, base: 0, style: 'post' })); add(box({ x: (x + bx) / 2, z: k * (F.gw + .5), w: .5, l: F.gd, yaw: Math.PI / 2, y: F.gh, bottom: 0, base: 0, style: 'net' })); }
    add(box({ x, z: 0, w: 1.1, l: F.gw * 2 + 1.6, yaw: 0, y: F.gh + 1.1, bottom: F.gh, base: 0, style: 'net' })); add(box({ x: bx, z: 0, w: .5, l: F.gw * 2 + 1.5, yaw: 0, y: F.gh, bottom: 0, base: 0, style: 'net' }));
    deco('goal', { x, s, F }); for (const k of [-1, 1]) { o.arbol(K, s * 73, 0, k * 40, .95); deco('flag', { x: s * (F.L + 1.5), y: 0, z: k * 29, s }); o.poste(K, s * 80, 0, k * 21, 1.4, 9, s); deco('flag', { x: s * 80, y: 9, z: k * 21, s }); }
  }
  // Muretes bajos: el borde queda abierto a ratos, para que un buen impulso cuente
  main.loops[0].forEach((p, i, L) => { const q = L[(i + 1) % L.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = i >> 1; if (l < 6 || n % 4 === 3) return; const cx = (p[0] + q[0]) / 2, cz = (p[1] + q[1]) / 2, nx = (q[1] - p[1]) / l, nz = -(q[0] - p[0]) / l; K.wall(cx - nx * 1.1, 0, cz - nz * 1.1, 1.3, l, 1.2, Math.atan2(q[0] - p[0], q[1] - p[1])); });
  for (const [x, z] of o.matas) deco('bush', { x, y: 0, z, s: 1 });
  // Islas de las esquinas: decorado que también te devuelve a la cancha
  for (const [i, x, z, y] of [[0, -112, -84, 6], [1, 112, -84, 8], [2, -114, 84, 2], [3, 113, 85, 0]]) { const s = K.deck([blocky(x, z, 19, 15, 7, 1.6, 71 + i)], y), k = Math.sign(x); o.arbol(K, x + k * 9, y, z - 4, 1); o.isla(K, i, x, z, y, k); K.rock(x + k * 8, y, z + 6, 2.8, 2.6, 81 + i); K.jump(x - k * 5, y, z + 3, { x: k * 50, y: 0, z: Math.sign(z) * 30 }, 29); }
  for (const x of [-30, 30]) for (const z of [-32, 32]) site(x, 0, z); for (const z of [-24, 24]) site(0, 0, z);
  for (const s of [-1, 1]) for (const z of [0, -20, 20]) K.spawn(s * (z ? 40 : 52), 0, z);
  o.extra?.(K, main);
  const rail = trace([main], [0, 80], 9.5, 15), n = 9; for (let i = 0; i < n; i++) add(ring({ x: 0, z: 0, rOut: 5.5, y: -15, thick: 1, bounce: 34, home: 11, style: 'orbit', orbit: { rail, a: i / n * rail.length, w: .22 } }));
  return { id: o.id, name: o.name, theme: o.theme, soccer: true, free: true, solids: K.S, decor: K.decor, pickups: K.pickups, spawns: K.spawns, main, ext: o.ext || 100, far: 138, radar: 100, R: { in: 0, out: 80 }, ...o.mas };
}
const buildPitch = () => estadio({ id: 'pitch', name: 'Estadio Tank Soccer', theme: 'pitch', arbol: (K, x, y, z, s) => K.tree(x, y, z, s), poste: (K, ...a) => K.column(...a.slice(0, 5)), matas: [[-40, 49], [38, 49], [-38, -49], [41, -49]],
  isla: (K, i, x, z, y, k) => K.arcade(x - k * 2, y, z - 8, 0, 2, 5, 1.8, 4.4, 8, 2, { vine: i }) });
const PI2 = Math.PI / 2;
import { buildFarm } from './farm.js';
// El trazado se calcula una vez; en cada partida solo se renuevan los cojines, que se mueven
const memo = {}; export const get = (k, f) => { const m = memo[k] ||= f(); return { ...m, solids: m.solids.map(s => s.orbit ? { ...s } : s) }; };
export const temple = () => get('temple', buildTemple), peaks = () => get('peaks', buildPeaks), pitch = () => get('pitch', buildPitch), farm = () => get('farm', buildFarm);
