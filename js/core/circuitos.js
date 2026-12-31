// Los circuitos de Tank Racing. SOLO datos: por dónde va la pista, qué islas la sostienen y qué hay en el camino.
// Cada uno juega distinto: La Cosecha es rápida y con pacas que embestir; Garganta de Fuego se cruza sobre sí misma y esquiva géiseres; Paso Glaciar resbala y salta un cañón.
import { box, ring, probe } from './physics.js';
import { circuito, cierra, vallas, turbo, turboEn, rampa, rompible, vn } from './pista.js';
import { get, organic } from './maps.js';
const PI = Math.PI, hip = Math.hypot, ss = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); }, seed = n => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
/** Reparte piezas por una isla donde quepan, siempre igual. `f(x, y, z, r)` coloca una. */
function siembra(M, k, n, r, sd, f, sep = 1.5) { const s = M.islas[k], R = seed(sd), L = s.loops[0]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of L) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } for (let i = 0, g = 0; i < n && g < n * 90; g++) { const x = x0 + (x1 - x0) * R(), z = z0 + (z1 - z0) * R(); if (hip(x - s.x, z - s.z) > s.br || !M.cabe(x, z, k, r, sep)) continue; f(x, s.y, z, R); i++; } }
/** Tribuna mirando a la pista, a `q` metros del eje. */
const grada = (M, s, q, w = 17) => { const c = M.punto(s, q), yaw = c.yaw + (q > 0 ? PI / 2 : -PI / 2); M.K.add(box({ x: c.x, z: c.z, w, l: 6.4, yaw, y: c.y + 4.4, bottom: c.y, base: c.y, style: 'post' })); M.K.deco('grada', { x: c.x, y: c.y, z: c.z, yaw, w }); };
/** Punto de un atajo más cercano a (x, z), con su rumbo: para poner sus rampas. */
const enAtajo = (T, x, z) => { let b = T[0]; for (const p of T) if (hip(p.x - x, p.z - z) < hip(b.x - x, b.z - z)) b = p; return { x: b.x, y: b.y, z: b.z, yaw: Math.atan2(b.tx, b.tz), s: b.s }; };
/** Flechas de curva: carteles por fuera de los giros cerrados. */
function flechas(M, min = .036) { const { S, n, islas } = M; for (let i = 0; i < n; i++) { const p = S[i], k = Math.abs(p.k); if (k < min || p.pu || Math.abs(S[(i + n - 1) % n].k) >= min && i) continue; let j = i; while (Math.abs(S[(j + 1) % n].k) >= min) j = (j + 1) % n; const m = S[(i + Math.round(((j - i + n) % n) * .5)) % n], q = -Math.sign(m.k) * (m.h + 2.7); for (const d of [-3, 0, 3]) { const c = S[(m.i + d + n) % n], x = c.x + c.nx * q, z = c.z + c.nz * q; if (c.d === null || probe(islas[c.d], x, z).d > -1.2) continue; M.K.deco('flecha', { x, y: c.y, z, yaw: Math.atan2((c.x - x) / Math.abs(q) - c.tx * .9, (c.z - z) / Math.abs(q) - c.tz * .9), lado: Math.sign(m.k) }); } } }

/** La Cosecha: caminos de tierra entre granero, silo y maizales. */
function cosecha() {
  const M = circuito({ id: 'cosecha', name: 'La Cosecha', theme: 'farm', estilo: 'tierra', w: 15,
    islas: { a: { y: 0, m: 5.5, extra: [[-16, 68, 20], [18, 66, 18], [52, 66, 15], [-108, 28, 18], [-96, 44, 12], [68, 38, 13], [-26, 117, 15], [4, 117, 15], [84, 60, 12]] }, b: { y: 6, m: 5.5, extra: [[82, -70, 14], [-84, -68, 12]] }, i: { y: 6, sd: 40, extra: [[8, -101, 13], [-5, -99, 12]] } },
    P: [[0, 100, 'a'], [52, 98, 'a'], [94, 84, 'a'], [112, 48, 'a'], [97, 14, 'a'], [98, -16, 'a'], [112, -56, 'b'], [98, -92, 'b'], [58, -103, 'b'], [30, -80, 'b'], [0, -58, 'b'], [-34, -74, 'b'], [-68, -99, 'b'], [-104, -82, 'b'], [-120, -36, 'a'], [-104, 0, 'a'], [-66, 8, 'a'], [-44, 30, 'a'], [-58, 53, 'a'], [-96, 60, 'a'], [-112, 82, 'a'], [-90, 101, 'a'], [-46, 101, 'a']],
    atajos: [
      { P: [[-90, 1, 'a', 9], [-80, 14, 'a', 8], [-76, 30, 'a', 8], [-80, 46, 'a', 8], [-92, 58, 'a', 9]], w: 8, ia: .5 }, // por detrás del maizal
      { P: [[70, -102.5, 'b', 10], [50, -103, 'b', 9], [36, -102.5, null, 9, 6], [12, -101.5, 'i', 10], [-12, -99.3, 'i', 10], [-28, -98, null, 9, 6], [-39, -94, 'b', 10], [-60, -97, 'b', 10]], w: 9, salto: 1, ia: .45 }, // dos saltos por el islote
    ] });
  const { K } = M, { add, deco } = K, T = M.A[1];
  rampa(M, enAtajo(T, 42.5, -103), 8, 8, 2.4, 13); rampa(M, enAtajo(T, -9, -99.4), 8, 8, 2.4, 14.5); turboEn(M, enAtajo(T, 53, -103), 6.4, 7);
  turbo(M, 26, 3.4); turbo(M, 178, 0, 7); turbo(M, 392, -3, 6.4); turbo(M, 566, 0, 7);
  rampa(M, M.punto(150, -3.4), 7, 8, 1.8, 8.6); rampa(M, M.punto(664, 3.2), 7.4, 8, 1.9, 9.2);
  for (const [s, q] of [[92, 4.6], [94.5, 2], [92.5, -.4], [296, -4], [298, -1.4], [350, 3], [446, 4.4], [448, 1.8], [512, -4.6], [514, -2], [724, -3], [726, -.4], [728, 2.2], [784, 3.6]]) rompible(M, s, q);
  const caja = (x, z, w, l, yaw, h, ex) => add(box({ x, z, w, l, yaw, y: h, bottom: 0, base: 0, style: 'post', ...ex })), paca = (x, y, z, yaw) => { add(box({ x, z, w: 3, l: 2.98, yaw, y: y + 3.3, bottom: y, base: y, style: 'block' })); deco('paca', { x, y, z, yaw, r: 1.75, l: 3 }); };
  caja(-18, 66, 17, 23, PI / 2 + .1, 9); deco('granero', { x: -18, y: 0, z: 66, yaw: PI / 2 + .1, W: 17, L: 23, H: 8.6 }); add(ring({ x: 4, z: 58, rOut: 3.7, y: 16, bottom: 0, base: 0, style: 'post' })); deco('silo', { x: 4, y: 0, z: 58, r: 3.5, h: 14 });
  add(ring({ x: 54, z: 65, rOut: 5, y: 15, bottom: 0, base: 0, style: 'post' })); deco('molino', { x: 54, y: 0, z: 65, r: 5, h: 14.5, yaw: .35 });
  const cerca = (ax, az, bx, bz, y = 0) => { add(box({ x: (ax + bx) / 2, z: (az + bz) / 2, w: .5, l: hip(bx - ax, bz - az), yaw: Math.atan2(bx - ax, bz - az), y: y + 1.35, bottom: y, base: y, style: 'cerca' })); deco('cerca', { ax, az, bx, bz, y }); };
  for (const [x, z, w, l, yaw] of [[-108, 30, 22, 22, .1], [26, 68, 20, 13, .06]]) { deco('campo', { x, y: 0, z, w, l, yaw }); const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, v) => [x + c * u + s * v, z - s * u + c * v], a = w / 2 + 1.1, b = l / 2 + 1.1; if (x < 0) { cerca(...P(a, -b), ...P(a, b)); cerca(...P(-a * .2, -b), ...P(a, -b)); } else { cerca(...P(-a, b), ...P(a, b)); cerca(...P(a, -b * .4), ...P(a, b)); } deco('espanta', { x: P(2, -1)[0], y: 0, z: P(2, -1)[1], yaw: x < 0 ? 1.4 : 0 }); }
  for (const [x, z, a] of [[84, 57, .4], [80, 62, 1.3], [66, 36, 2.1]]) if (M.cabe(x, z, 'a', 2)) paca(x, 0, z, a); add(box({ x: 72, z: 41, w: 3.4, l: 6.4, yaw: .7, y: 3, bottom: 0, base: 0, style: 'block' })); deco('carreta', { x: 72, y: 0, z: 41, yaw: .7 }); for (const [x, z] of [[-33, 57], [42, 58], [-94, 42]]) deco('calabazas', { x, y: 0, z });
  add(box({ x: 80, z: -69, w: 5.2, l: 3.4, yaw: .5, y: 9.1, bottom: 6, base: 6, style: 'block' })); deco('pila', { x: 80, y: 6, z: -69, yaw: .5 }); paca(86, 6, -65, 1.1); paca(-84, 6, -66, .3);
  K.tree(13, 6, -109, 1); K.tree(7, 6, -92.5, .85); grada(M, -28, 15.6, 20); grada(M, 4, 15.6, 18); vallas(M); flechas(M);
  siembra(M, 'a', 15, 1.6, 71, (x, y, z, r) => K.tree(x, y, z, .85 + r() * .35), 2.4); siembra(M, 'b', 9, 1.6, 72, (x, y, z, r) => K.tree(x, y, z, .8 + r() * .35), 2.2); siembra(M, 'a', 8, 1.7, 73, (x, y, z, r) => K.rock(x, y, z, 1.5 + r() * .8, 1.4 + r() * .9, 211 + (r() * 9 | 0)), 1.8); siembra(M, 'b', 5, 1.7, 74, (x, y, z, r) => K.rock(x, y, z, 1.5 + r() * .7, 1.4 + r() * .8, 221 + (r() * 9 | 0)), 1.8);
  return cierra(M);
}

/** Distancia aproximada al filo de la pista, en una rejilla de 4 m: sirve para pintar el suelo sin recorrer cada curva. */
function lejania(M) { const G = 4, N = 100, f = new Float32Array(N * N).fill(30); for (const T of [M.S, ...M.A]) for (const p of T) { const i0 = Math.round(p.x / G) + 50, j0 = Math.round(p.z / G) + 50; for (let j = j0 - 6; j <= j0 + 6; j++) for (let i = i0 - 6; i <= i0 + 6; i++) if (i >= 0 && j >= 0 && i < N && j < N) f[j * N + i] = Math.min(f[j * N + i], hip((i - 50) * G - p.x, (j - 50) * G - p.z) - p.h); } return (x, z) => { const u = Math.max(0, Math.min(N - 1.01, x / G + 50)), v = Math.max(0, Math.min(N - 1.01, z / G + 50)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + N] * (1 - a) + f[k + N + 1] * a) * b; }; }

/** Garganta de Fuego: un ocho volcánico. El tramo alto cruza por encima del bajo y los manantiales revientan a su ritmo. */
function garganta() {
  const M = circuito({ id: 'garganta', name: 'Garganta de Fuego', theme: 'ardiente', estilo: 'basalto', w: 14.5, puente: 'cobble', via: { arch: 0, deep: 2.4 },
    islas: { a: { y: 11, m: 5.5, sd: 11, extra: [[-109, 58, 15], [-60, 112, 14], [-91, 112, 16]] }, d: { y: 11, m: 5.5, sd: 12, extra: [[92, -56, 16]] }, c: { y: 1, m: 5.5, sd: 13, extra: [[-62, -20, 13], [122, 74, 11], [6, 50, 10], [-8, -26, 10]] } },
    P: [[-64, 94, 'a'], [-30, 76, 'a'], [-10, 44, 'a'], [26, -10, 'd'], [50, -56, 'd'], [88, -84, 'd'], [124, -66, 'd'], [134, -26, 'd'], [130, 26, 'c'], [122, 62, 'c'], [84, 82, 'c'], [52, 62, 'c'], [34, 30, 'c'], [-4, 8, 'c'], [-34, -24, 'c'], [-60, -60, 'c'], [-98, -68, 'c'], [-124, -40, 'c'], [-134, 14, 'a'], [-138, 58, 'a'], [-116, 90, 'a']],
    atajos: [{ P: [[129, 26, 'c', 10], [125, 36, 'c', 10], [115, 41, 'c', 9], [104, 42, 'c', 9], [95, 43.5, null, 9, 1], [82, 45, null, 9, 1], [75, 46, 'c', 10], [60, 47, 'c', 9], [43, 46, 'c', 10]], w: 9, salto: 1, ia: .35 }] });
  const { K } = M, { add, deco } = K, V = []; rampa(M, enAtajo(M.A[0], 99.5, 42.5), 8, 8, 2.4, 13); turboEn(M, enAtajo(M.A[0], 111, 41), 6.4, 7);
  turbo(M, 24, -3.2); turbo(M, 206, 0, 7); turbo(M, 352, 3, 6.4); turbo(M, 520, 0, 7); turbo(M, 770, 0, 7); rampa(M, M.punto(262, -3.4), 7, 8, 1.8, 8.8); rampa(M, M.punto(604, 3), 7, 8, 1.8, 8.8);
  const pozo = (s, q, r, cada, n) => { const c = M.punto(s, q); V.push({ x: c.x, y: c.y, z: c.z, r, s, q, cada, n }); }; pozo(180, 3.4, 2.2, 3.6, 1); pozo(300, -3.2, 2.3, 3.8, 2.4); pozo(424, 2.6, 2.3, 3.4, 1.4); pozo(462, -3, 2.3, 3.4, 3); pozo(566, -3.2, 2.2, 3.8, 2); pozo(664, 3, 2.3, 3.6, 1.2); pozo(706, -2.8, 2.3, 3.6, 2.8); pozo(852, 3, 2.2, 3.8, 2);
  for (const [x, z, k] of [[-107, 58, 'a'], [94, -54, 'd'], [-64, -18, 'c'], [6, 51, 'c']]) if (M.cabe(x, z, k, 3)) V.push({ x, y: M.islas[k].y, z, r: 2.8, s: -999, q: 99, cada: 5.2, n: 3 });
  for (const [s, q] of [[60, 3.4], [62, .8], [238, 3.6], [240, 1], [388, -4], [490, 3.8], [492, 1.2], [632, -3.6], [634, -1], [742, 4], [876, -3.4], [878, -.8]]) rompible(M, s, q);
  const O = (x, y, z, r, h, sd) => { add(ring({ x, z, rOut: r, y: y + h, bottom: y, base: y, style: 'post' })); deco('organo', { x, y, z, r, h, sd }); }; grada(M, -30, 14.8, 17); grada(M, -6, 14.6, 15); vallas(M); flechas(M);
  let q = 0; const palma = (x, y, z, r) => K.tree(x, y, z, .85 + r() * .3, 'palma'), org = (x, y, z, r) => O(x, y, z, 1.9 + r() * 1.2, 4 + r() * 4.5, 60 + q++), roca = (x, y, z, r) => K.rock(x, y, z, 1.6 + r() * .9, 1.6 + r() * 1.2, 71 + (r() * 20 | 0)); const libre = (k, n, r, sd, f, sep) => siembra(M, k, n, r, sd, (x, y, z, R) => { if (V.every(v => hip(v.x - x, v.z - z) > v.r + 4.5)) f(x, y, z, R); }, sep);
  libre('a', 3, 2.8, 81, org, 1.6); libre('d', 2, 2.8, 82, org, 1.6); libre('c', 5, 2.8, 83, org, 1.6); libre('a', 7, 1.5, 84, palma, 2); libre('d', 6, 1.5, 85, palma, 2); libre('c', 12, 1.5, 86, palma, 2); libre('a', 5, 1.8, 87, roca); libre('d', 4, 1.8, 88, roca); libre('c', 8, 1.8, 89, roca);
  // Coladas de lava que caen del borde: solo se ven
  for (const k in M.islas) { const s = M.islas[k], L = s.loops[0], m = k === 'c' ? 6 : 4; for (let i = 0; i < m; i++) { const j = Math.round((i + .35) / m * L.length) % L.length, p = L[j], g = L[(j + 1) % L.length], l = hip(g[0] - p[0], g[1] - p[1]), nx = (g[1] - p[1]) / l, nz = -(g[0] - p[0]) / l, e = probe(s, p[0] + nx * 2, p[1] + nz * 2).d > 0 ? 1 : -1; if (M.S.some(t => t.pu && hip(t.x - p[0], t.z - p[1]) < 13)) continue; deco('colada', { x: p[0], y: s.y, z: p[1], w: 4.5 + i % 3, yaw: Math.atan2(nx * e, nz * e) }); } }
  const D = lejania(M), verde = K.decor.filter(d => d.kind === 'palma').map(d => [d.x, d.z, 6 * d.s]);
  const cover = (x, z) => { const n = vn(x * .052, z * .052, 21), f = vn(x * .17, z * .17, 22) - .5; let k = ss(.36, .56, n + f * .3); for (const p of verde) { const e = hip(x - p[0], z - p[1]); if (e < p[2] + 2) k *= ss(p[2] * .55, p[2], e + f * 3); } for (const v of V) { const e = hip(x - v.x, z - v.z); if (e < v.r + 6) k = Math.max(k, 1 - ss(v.r + 1.6, v.r + 5.5, e + f * 3)); } return Math.max(k, 1 - ss(.4, 3.4, D(x, z) + f * 2.4)); };
  return cierra(M, { vents: V, cover });
}

/** Paso Glaciar: nieve apisonada, un lago helado que resbala y un cañón que se salta. */
function glaciar() {
  const M = circuito({ id: 'glaciar', name: 'Paso Glaciar', theme: 'peaks', estilo: 'nieve', ritmo: .955, w: 15, puente: 'cobble', saltos: [['e', 'w']],
    islas: { n: { y: 9, m: 5.5, sd: 21, extra: [[0, -74, 16], [-40, -72, 15], [-76, -110, 16], [-56, -115, 14], [-40, -118, 13], [-22, -118, 13]] }, e: { y: 4, m: 5.5, sd: 22, extra: [[92, 56, 16], [40, 40, 11]] }, w: { y: 2, m: 5.5, sd: 23, ma: 5, extra: [[-88, 52, 22], [-76, 66, 19], [-66, 78, 13], [-80, 34, 14]] } },
    P: [[-46, -100, 'n'], [-4, -102, 'n'], [34, -88, 'n'], [66, -94, 'n'], [102, -92, 'n'], [122, -62, 'n'], [116, -16, 'e'], [90, 10, 'e'], [62, 26, 'e'], [62, 58, 'e'], [84, 82, 'e'], [66, 106, 'e'], [30, 104, 'e'], [8, 102, 'e'], [-26, 98, 'w'], [-76, 102, 'w'], [-116, 88, 'w'], [-128, 48, 'w'], [-108, 14, 'w'], [-66, 8, 'w'], [-46, -22, 'w'], [-78, -58, 'n'], [-92, -86, 'n']],
    atajos: [{ P: [[-70, 101.5, 'w', 12], [-84, 88, 'w', 12], [-95, 62, 'w', 13], [-101, 38, 'w', 12], [-94, 13, 'w', 12]], w: 12, hielo: 1, ia: .5 }] });
  const { K } = M, { deco } = K; M.hielo(196, 262); M.hielo(654, 700);
  { const s = M.S.findIndex(p => p.aire) * 2; rampa(M, M.punto(s - 5.5, 0), 13, 9, 2.7, 13.5, 21.5); turbo(M, s - 27, 0, 11, 9); M.canon = s; }
  turbo(M, 30, -3.4); turbo(M, 168, 0, 7); turbo(M, 592, 3, 6.4); turbo(M, 790, 0, 7); rampa(M, M.punto(96, 3.4), 7, 8, 1.8, 8.8); rampa(M, M.punto(318, -3.2), 7, 8, 1.7, 8.4);
  for (const [s, q] of [[62, 3.8], [64, 1.2], [140, -4], [142, -1.4], [286, 3.6], [368, -4], [370, -1.4], [372, 1.2], [548, 3.8], [550, 1.2], [734, -3.6], [736, -1], [838, 3.6]]) rompible(M, s, q);
  K.rock(...Object.values(M.punto(118, -4.6)).slice(0, 3), 2, 2, 301); K.rock(...Object.values(M.punto(342, 4.8)).slice(0, 3), 2, 2.2, 302); K.rock(...Object.values(M.punto(620, -4.8)).slice(0, 3), 2, 2, 303);
  for (const s of [112, 640]) { const c = M.punto(s, 0); K.arcade(c.x, c.y, c.z, c.yaw, 1, 17.4, 3.2, 3.2, 13.4, 3.4, { gate: true }); }
  grada(M, -28, -15.6, 20); grada(M, 2, -15.6, 17); vallas(M); flechas(M); void deco; void organic;
  const pino = (x, y, z, r) => K.tree(x, y, z, .8 + r() * .45, 'pine'), roca = (x, y, z, r) => K.rock(x, y, z, 1.7 + r() * 1.3, 1.8 + r() * 2, 301 + (r() * 30 | 0));
  siembra(M, 'n', 9, 1.8, 91, pino, 1.8); siembra(M, 'e', 7, 1.8, 92, pino, 1.8); siembra(M, 'w', 9, 1.8, 93, pino, 1.8); siembra(M, 'n', 7, 2.2, 94, roca, 1.2); siembra(M, 'e', 6, 2.2, 95, roca, 1.2); siembra(M, 'w', 7, 2.2, 96, roca, 1.2);
  return cierra(M);
}
export const PISTAS = { cosecha: () => get('cosecha', cosecha), garganta: () => get('garganta', garganta), glaciar: () => get('glaciar', glaciar) };
