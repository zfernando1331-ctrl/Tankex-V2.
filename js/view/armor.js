// Modelo del tanque: compacto, robusto y de cantos redondos. Todo se esculpe aquí con código y se funde en pocas mallas.
// Medidas en metros. Casco: +z al frente y suelo en y = 0. Torreta: origen en su anillo (1,50 del suelo). Cañón: eje +z.
import * as THREE from 'three';
import { mold, sm, mix, CLOTH, FUR, KNIT, METAL, LEATHER, GLASS } from './mold.js';
import { weld } from './geo.js';
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4(), SIDES = [1, -1];
export { CLOTH, FUR, KNIT, METAL, LEATHER, GLASS }; export const RUB = 10, MATTE = 11, STEEL = 12, GLOSS = 13;
/** Acabados: [aspereza, metal]. */
const FIN = { 0: [.42, 0], [CLOTH]: [.90, 0], [FUR]: [.97, 0], [KNIT]: [.95, 0], [METAL]: [.36, .82], [LEATHER]: [.56, 0], [GLASS]: [.10, .15], [RUB]: [.80, 0], [MATTE]: [.92, 0], [STEEL]: [.46, .72], [GLOSS]: [.26, 0] };
export const CREAM = '#f3d9ac', CORAL = '#f2603f', BRONZE = '#c98a45', IRON = '#8d7768', TYRE = '#4a464c', DARK = '#37343a', PIT = '#1d1b1f';
export const AXLES = SIDES.flatMap(k => [1.04, 0, -1.04].map(z => [k * 1.22, .665, z])), TUR_Y = 1.5, PIT_Y = .40;
/** Partes: 0 casco, 1 torreta, 2 cañón, 3 collar, 4 goma, 5 rueda, 6 eslabón. */
export const HULL = 0, TUR = 1, BAR = 2, COL = 3, RUBB = 4, WHE = 5, LUG = 6;

// ---------- Herramientas ----------
/** Molde del nivel pedido. En partida (0) las curvas llevan menos divisiones; el modelo fino (2) es para la vista previa. */
export const tool = lv => { const M = mold(lv === 3 ? 1 : lv); if (lv === 3) M.S = (h, l) => Math.max(1, Math.round(l * .66)); /* 3 = lejos */ if (lv === 0) M.S = (h, l) => Math.max(l, Math.round(l + (h - l) * .34)); if (lv === 2) M.S = h => h; return M; };
/** Redondea las esquinas de un polígono; r puede ser distinto por esquina. */
export function round(P, r, k = 4) { const n = P.length, out = []; P.forEach((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), d = Math.min(Array.isArray(r) ? r[i] : r, lu * .48, lv * .48); for (let j = 0; j <= k; j++) { const t = k ? j / k : .5, q = 1 - t, s = [p[0] + u[0] / lu * d, p[1] + u[1] / lu * d], e = [p[0] + v[0] / lv * d, p[1] + v[1] / lv * d]; out.push([s[0] * q * q + 2 * p[0] * q * t + e[0] * t * t, s[1] * q * q + 2 * p[1] * q * t + e[1] * t * t]); } }); return out; }
export const rect = (w, h) => [[w, h], [-w, h], [-w, -h], [w, -h]];
/** Malla por anillos: cada anillo es una lista de Vector3 del mismo largo; se tapa en los extremos. */
export function skin(M, R, caps = [1, 1]) { const n = R[0].length, pos = [], idx = []; for (const r of R) for (const p of r) pos.push(p.x, p.y, p.z); for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n, c = a + n, d = b + n; idx.push(a, c, b, b, c, d); } for (const [e, r, on] of [[0, R[0], caps[0]], [1, R.at(-1), caps[1]]]) { if (!on) continue; const c = V(); r.forEach(p => c.add(p)); c.divideScalar(n); const o = pos.length / 3, s = e ? (R.length - 1) * n : 0; pos.push(c.x, c.y, c.z); for (let i = 0; i < n; i++) e ? idx.push(o, s + (i + 1) % n, s + i) : idx.push(o, s + i, s + (i + 1) % n); } return M.orient(M.geo(pos, idx)); }
/** Cuerpo macizo: contorno en un plano, grosor d y canto redondo de radio r. Mira a +z. */
export function puffy(M, P, d, r, seg = M.S(3, 1), back = false) { const n = P.length, N = P.map((_, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return [x / l, y / l]; }), area = P.reduce((s, p, i) => { const q = P[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), o = area > 0 ? 1 : -1, ring = (z, ins) => P.map((p, i) => V(p[0] - N[i][0] * ins * o, p[1] - N[i][1] * ins * o, z)), R = [ring(0, 0)]; for (let j = 0; j <= seg; j++) { const a = j / seg * PI / 2; R.push(ring(d - r + Math.sin(a) * r, r * (1 - Math.cos(a)))); } const pos = [], idx = []; for (const q of R) for (const p of q) pos.push(p.x, p.y, p.z); for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); } const top = (R.length - 1) * n, T = R.at(-1).map(p => new THREE.Vector2(p.x, p.y)); if (area < 0) T.reverse(); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(T, [])) { const f = i => top + (area < 0 ? n - 1 - i : i); idx.push(f(a), f(b), f(c)); if (back) { const h = i => area < 0 ? n - 1 - i : i; idx.push(h(a), h(c), h(b)); } } if (area < 0) for (let i = 0; i < (R.length - 1) * n * 6; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } const g = M.geo(pos, idx); g.computeVertexNormals(); return g; }
/** Bloque: contorno (z, y) a lo ancho en x, con canto redondo a los dos lados. */
export function slab(M, P, w, r, seg = M.S(4, 1)) { const n = P.length, area = P.reduce((s, p, i) => { const q = P[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), o = area > 0 ? 1 : -1, N = P.map((_, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return [x / l * o, y / l * o]; }), R = []; for (const s of [-1, 1]) for (let j = 0; j <= seg; j++) { const a = (s < 0 ? 1 - j / seg : j / seg) * PI / 2, x = s * (w / 2 - r + r * Math.sin(a)), q = r * (1 - Math.cos(a)); R.push(P.map((p, i) => V(x, p[1] - N[i][1] * q, p[0] - N[i][0] * q))); } return skin(M, R); }
/** Barrido a lo largo de un camino (z, y): el perfil es un rectángulo redondo de ancho 2·hw y grosor t(u), con la espalda abombada. */
function sweep(M, path, n, cx, hw, t, rr, crown) {
  const C = new THREE.CatmullRomCurve3(path.map(([z, y]) => V(0, y, z)), false, 'centripetal'), P = C.getSpacedPoints(n), R = [], prof = (u, ins) => { const h = t(u) / 2, H = Math.max(.01, h - ins), W = hw(u) - ins, r = Math.min(rr, H * .95); return round(rect(W, H), [r, r, r * .6, r * .6], M.S(5, 2)).map(([a, b]) => [a, b + h + (b > 0 ? crown * (1 - (a / W) ** 2) : 0)]); }, ring = (i, ins, off) => { const p = P[i], T = V().subVectors(P[Math.min(n, i + 1)], P[Math.max(0, i - 1)]).normalize(), Nn = V(0, T.z, -T.y); return prof(i / n, ins).map(([a, b]) => V(cx + a, p.y + Nn.y * b + T.y * off, p.z + Nn.z * b + T.z * off)); }, k = M.S(4, 1), c = rr * .95;
  for (let j = 0; j < k; j++) { const a = j / k * PI / 2; R.push(ring(0, c * (1 - Math.sin(a)), -c * Math.cos(a) + c)); } for (let i = 0; i <= n; i++) { const d = i / n; if (d * C.getLength() < c || (1 - d) * C.getLength() < c) continue; R.push(ring(i, 0, 0)); } for (let j = 0; j < k; j++) { const a = j / k * PI / 2; R.push(ring(n, c * (1 - Math.cos(a)), c * Math.sin(a) - c)); } R.push(ring(n, c, 0)); return skin(M, R);
}
/** Remache: media esfera de bronce. */
const rivet = (M, r) => M.ball(r, r, r * .62, 0, 0, 0, M.S(12, 5));
/** Abolla una pieza: hunde lo que cae dentro de cada mordida [x, y, z, radio, fondo]. */
const hash = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5; return v - Math.floor(v); };
function dent(g, B) { g = g.clone(); const p = g.attributes.position, q = g.attributes.normal; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = 0; for (const [a, b, c, r, f] of B) { const l = Math.hypot(x - a, y - b, z - c) / r; if (l < 1) d = Math.max(d, f * (1 - l * l) ** .7 * (.75 + .5 * hash(x, y, z))); } if (d) p.setXYZ(i, x - q.getX(i) * d, y - q.getY(i) * d, z - q.getZ(i) * d); } g.computeVertexNormals(); return g; }
const scorch = (B, f) => (x, y, z, n) => { let k = 1; for (const [a, b, c, r] of B) k = Math.min(k, mix(.16, 1, sm(.35, 1.12, Math.hypot(x - a, y - b, z - c) / r))); return k * (f ? f(x, y, z, n) : 1); };

// ---------- Sombra propia: distancia a unos volúmenes sencillos que imitan el tanque ----------
export const box = (cx, cy, cz, a, b, c, r) => (x, y, z) => { const u = Math.abs(x - cx) - a + r, v = Math.abs(y - cy) - b + r, w = Math.abs(z - cz) - c + r; return Math.hypot(Math.max(u, 0), Math.max(v, 0), Math.max(w, 0)) + Math.min(Math.max(u, v, w), 0) - r; };
const TRK = SIDES.map(k => box(k * .97, .665, 0, .37, .665, 1.80, .6)), FEN = SIDES.flatMap(k => [box(k * .91, 1.45, -.15, .51, .09, 1.55, .08), box(k * .91, 1.05, 1.62, .51, .42, .18, .1)]), MID = box(0, 1.0, .1, .42, .5, 1.72, .1), TBOX = box(0, 2.02, -.05, .82, .46, .86, .16), GND = (x, y) => y + .02;
const SCENE = { [HULL]: [[...TRK, ...FEN, MID, TBOX, GND], 0], [TUR]: [[box(0, .5, -.05, .82, .46, .86, .16), box(0, -.12, 0, 1.3, .1, 1.8, .05)], 0], [RUBB]: [[...TRK, ...FEN, MID, GND], 0] };
/** Oclusión: compara lo que se aleja la superficie con lo que se abre el espacio. */
export function occ(F, x, y, z, a, b, c) { const D = (h) => { let m = 9; for (const f of F) { const d = f(x + a * h, y + b * h, z + c * h); if (d < m) m = d; } return m; }, d0 = Math.min(0, D(.02)); let o = 0, w = .5; for (const h of [.09, .22, .48]) { o += w * Math.max(0, Math.min(1, 1 - (D(h) - d0) / h)); w *= .72; } return Math.max(.30, 1 - o * .80); }

// ---------- Orugas ----------
const RO = .665, RI = .50, CZ = 1.135; // radio exterior, interior y centros de los extremos
const loop = (r, k, zc = CZ) => { const P = []; for (const s of [1, -1]) for (let i = 0; i <= k; i++) { const a = (s > 0 ? -PI / 2 : PI / 2) + i / k * PI; P.push([s * zc + Math.cos(a) * r, RO + Math.sin(a) * r]); } return P; };
/** Recorrido de los eslabones: [z, y, giro] en 160 puntos. */
export const TREAD = (() => { const O = loop(RO - .055, 24).reverse(), n = O.length; let len = 0; const acc = O.map((p, i) => { const l = len, q = O[(i + 1) % n]; len += Math.hypot(p[0] - q[0], p[1] - q[1]); return l; }), N = 160; return { len, links: 22, path: Array.from({ length: N }, (_, j) => { const d = j / N * len; let i = n - 1; while (i && acc[i] > d) i--; const a = O[i], b = O[(i + 1) % n], t = (d - acc[i]) / (Math.hypot(a[0] - b[0], a[1] - b[1]) || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, -Math.atan2(b[1] - a[1], b[0] - a[0])]; }) }; })();
function lug(M, col) { const L = TREAD.len / TREAD.links, h = L * .455, g = skin(M, [[-.375, .012], [-.36, 0], [-.05, 0], [-.03, .022], [.03, .022], [.05, 0], [.36, 0], [.375, .012]].filter((_, i) => M.fine || (M.lo ? [0, 7] : [0, 1, 6, 7]).includes(i)).map(([x, q]) => round([[h * .80, .075], [-h * .80, .075], [-h, .02], [-h, -.075], [h, -.075], [h, .02]], .012, M.fine ? 1 : 0).map(([z, y]) => V(x, y - (y > 0 ? q : 0), z)))); M.put(g, col, LUG, { m: RUB, ao: (x, y, z, n) => mix(.62, 1.22, sm(-.03, .075, y)) * (Math.abs(z) > h * .9 ? .8 : 1) }); }
function treads(M, col) {
  const { put, S } = M; for (const k of SIDES) {
    const O = loop(RO - .10, S(12, 5)), I = loop(RI - .015, S(12, 5)), x0 = k * .635, x1 = k * 1.305, R = [[O, x0], [O, x1], [I, x1], [I, k * 1.13]].map(([P, x]) => P.map(([z, y]) => V(x, y, z))); { const pos = [], idx = [], n = O.length; for (const r of R) for (const p of r) pos.push(p.x, p.y, p.z); for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; k > 0 ? idx.push(a, b, a + n, b, b + n, a + n) : idx.push(a, a + n, b, b, a + n, b + n); } const g = M.geo(pos, idx).toNonIndexed(); g.computeVertexNormals(); put(g, col, RUBB, { m: RUB, flat: 1, ao: () => .55 }); }
    put(puffy(M, loop(RI, S(12, 5)), .06, .02, 1).rotateY(k * PI / 2).translate(k * 1.09, 0, 0), '#2a272c', RUBB, { m: MATTE }); put(puffy(M, loop(RO - .10, S(12, 5)), .04, .02, 1).rotateY(-k * PI / 2).translate(k * .635, 0, 0), '#2a272c', RUBB, { m: MATTE });
    if (!M.lo) for (const z of [-.52, .52]) for (const y of [.30, 1.03]) put(M.at(M.lathe([[.001, .10], [.055, .10], [.07, .08], [.075, 0]].reverse(), S(16, 7)), k * 1.14, y, z, 0, 0, -k * PI / 2), IRON, RUBB, { m: STEEL, ao: () => .75 }); // rodillos tensores
  }
}
/** Rueda: llanta de goma gruesa, rin metálico con escalones, fondo hundido y maza de bronce. Mira a +x. f = [rin, maza, acabado]. */
function wheel(M, f) {
  const { put, S } = M, n = S(44, 17), L = P => M.lathe(P, n).rotateZ(-PI / 2), ring = (P, c, x) => put(L(P.slice().reverse()), c, WHE, x), depth = (a, b) => (x) => mix(.55, 1.12, sm(a, b, x));
  ring([[.36, .03], [.372, .115], [.392, .142], [.425, .146], [.455, .125], [.470, .08], [.472, -.02], [.455, -.09]], '#443f42', { m: RUB, ao: (x, y, z) => { const r = Math.hypot(y, z); return mix(.6, 1.12, sm(.36, .43, r)); } });
  ring([[.262, .035], [.272, .100], [.290, .130], [.318, .140], [.348, .134], [.366, .110], [.372, .045]], f[0], { m: GLOSS }); ring([[.200, .012], [.208, .050], [.226, .070], [.246, .072], [.262, .060], [.268, .030]], f[1], { m: METAL, ao: (x, y, z) => mix(.74, 1.08, sm(.268, .225, Math.hypot(y, z))) }); ring([[.10, .004], [.14, .012], [.19, .012], [.215, .004]], '#3c3236', { m: STEEL, ao: (x, y, z) => mix(.65, 1.05, sm(.21, .13, Math.hypot(y, z))) });
  ring([[.001, .150], [.072, .148], [.090, .136], [.098, .112], [.100, .070], [.128, .058], [.142, .040], [.146, .006]], f[2], { m: METAL, ao: depth(.02, .12) }); if (!M.lo) for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI + .3; put(M.ball(.016, .017, .017, .030, Math.cos(a) * .172, Math.sin(a) * .172, 8), f[2], WHE, { m: METAL }); }
}
// ---------- Casco ----------
const FPATH = [[-1.80, .90], [-1.70, 1.14], [-1.42, 1.31], [-1.0, 1.365], [0, 1.375], [.70, 1.36], [1.12, 1.27], [1.42, 1.06], [1.565, .80], [1.60, .56]], STRIPE = [[-1.76, .72], [-1.76, 1.28], [-1.56, 1.50], [.98, 1.525], [1.66, 1.30], [1.955, 1.06], [1.93, .74], [1.62, .44], [-1.5, .44]];
const B2 = SIDES.map((k, i) => i ? [-1.32, 1.42, -.95, .42, .12] : [1.20, 1.30, 1.25, .46, .13]), B3 = [...B2, [1.36, 1.45, -.45, .50, .15], [-1.25, 1.2, 1.35, .52, .15], [.62, 1.55, -1.25, .40, .10], [-.9, 1.55, .35, .42, .10]];
function hull(M, sec, damage) {
  const { put, S, lo } = M, own = { mask: 1 }, ao = (x, y, z, n) => mix(.80, 1.05, sm(.5, 1.45, y));
  for (const k of SIDES) {
    const g = sweep(M, FPATH, S(34, 12), k * .915, () => .505, u => mix(mix(.17, .165, sm(0, .3, u)), .30, sm(.60, .96, u)), .072, .030);
    if (!damage) put(g, 1, HULL, { ...own, ao }); else { put(g, 1, HULL, { ...own, ao, b2: -2 }); put(dent(g, B2), 1, HULL, { ...own, b2: 22, ao: scorch(B2, ao) }); put(dent(g, B3), 1, HULL, { ...own, b2: 13, ao: scorch(B3, ao) }); }
    // Tapas de la cubierta: crema detrás, color delante
    const pad = (z, l, c, x = {}) => put(puffy(M, round(rect(.205, l), .07, S(5, 2)), .085, .035).rotateX(-PI / 2).applyMatrix4(M4().makeTranslation(k * 1.02, 1.555, z)), c, HULL, x); pad(-1.20, .26, sec, { b2: damage && k > 0 ? -3 : 0 }); pad(-.62, .28, 1.12, { ...own, b2: damage && k < 0 ? -3 : 0 });
    // Faro de cubierta: marco oscuro y cristal coral satinado
    const T = M4().makeRotationX(.30).setPosition(k * .93, 1.545, 1.0), F = [[-.27, -.17], [.27, -.17], [.215, .17], [-.215, .17]].map(([a, b]) => [a, b]), ink = { m: MATTE, b2: damage && k > 0 ? -3 : 0 }, lit = { mask: 2, m: GLOSS, w: () => .35, b2: damage && k > 0 ? -3 : 0 }; put(puffy(M, round(F.map(([a, b]) => [a * 1.20, b * 1.28]), .075, S(5, 2)), .055, .022).rotateX(-PI / 2).applyMatrix4(T), DARK, HULL, ink); put(puffy(M, round(F, .06, S(5, 2)), .095, .036).rotateX(-PI / 2).applyMatrix4(T), 1, HULL, lit);
    // Faro frontal
    const H = M4().makeRotationX(-.10).setPosition(k * .945, .985, 1.795); put(puffy(M, round(rect(.315, .148), .075, S(5, 2)), .05, .02).applyMatrix4(H), '#8f3f2c', HULL, { m: MATTE }); put(puffy(M, round(rect(.275, .108), .055, S(5, 2)), .092, .038).applyMatrix4(H), 1, HULL, { mask: 2, m: GLOSS, w: () => .35 });
    // Piloto trasero
    put(puffy(M, round(rect(.15, .06), .03, S(4, 2)), .05, .02).rotateY(PI).applyMatrix4(M4().makeRotationX(-.25).setPosition(k * 1.0, 1.02, -1.885)), '#e2432f', HULL, { m: GLOSS, w: () => .4 });
  }
  put(slab(M, round(STRIPE, [.05, .06, .06, .055, .05, .05, .05, .06, .05], S(3, 1)), .80, .042), sec, HULL, { ao: (x, y) => mix(.80, 1.04, sm(.45, 1.3, y)) });
  put(slab(M, [[-1.55, .34], [-1.70, 1.30], [1.45, 1.30], [1.50, .60], [1.25, .34]], .98, .03, 1), '#2c292e', HULL, { m: MATTE });
  // Motor: rejilla y dos escapes de bronce
  put(M.rb(.64, .40, .10, .05, 0, .98, -1.76), DARK, HULL, { m: MATTE }); if (!lo) for (let i = 0; i < 4; i++) put(M.rb(.52, .042, .07, .018, 0, .85 + i * .088, -1.825, .35), IRON, HULL, { m: STEEL }); for (const k of SIDES) put(M.at(M.lathe([[.045, .06], [.045, .20], [.062, .215], [.085, .20], [.088, 0], [.070, -.08]].reverse(), S(24, 12)), k * .52, 1.30, -1.72, -1.15), BRONZE, HULL, { m: METAL }); for (const k of SIDES) put(M.at(M.ball(.060, .02, .060, 0, .10, 0, S(16, 8)), k * .52, 1.30, -1.72, -1.15), PIT, HULL, { m: MATTE });
}
// ---------- Torreta ----------
/** Planta de la torreta a cada altura: [y, medio largo atrás, medio largo delante, medio ancho atrás, medio ancho delante]. */
const LV = [[0, .60, .56, .56, .40], [.045, .72, .66, .66, .46], [.16, .865, .80, .81, .54], [.30, .895, .84, .845, .56], [.70, .775, .735, .715, .49], [.86, .715, .69, .655, .455], [.925, .665, .645, .605, .425], [.955, .585, .57, .53, .37]];
const T2 = [[.80, .72, .30, .34, .09]], T3 = [[.80, .72, .30, .40, .13], [-.74, .60, -.55, .42, .13], [.2, .95, -.6, .36, .08]];
const plan = ([y, b, f, wb, wf], k) => round([[wb, -b + .20], [wb * .98, .30], [wf, f], [-wf, f], [-wb * .98, .30], [-wb, -b + .20], [-wb + .20, -b], [wb - .20, -b]], [.07, .10, .075, .075, .10, .07, .07, .07], k).map(([x, z]) => V(x, y, z));
function turret(M, damage) {
  const { put, S, lo } = M, own = { mask: 1 }, k = S(4, 2), R = [], toward = (a, b, d) => a.map((v, q) => mix(v, b[q], Math.min(.42, d / Math.hypot(b[0] - a[0], b[3] - a[3])))); LV.forEach((l, i) => { if (lo) { if (i !== 1 && i !== 6) R.push(l); return; } if (i < 2 || i > 5) return R.push(l); const a = toward(l, LV[i - 1], .028), b = toward(l, LV[i + 1], .028); R.push(a, a.map((v, q) => (v + b[q]) / 2 * .55 + l[q] * .45), b); if (i === 3) for (const j of [.35, .65]) R.push(l.map((v, q) => mix(v, LV[4][q], j))); });
  const g = skin(M, R.map(l => plan(l, k))), ao = (x, y) => mix(.72, 1.05, sm(0, .40, y)); if (!damage) put(g, 1, TUR, { ...own, ao }); else { put(g, 1, TUR, { ...own, ao, b2: -2 }); put(dent(g, T2), 1, TUR, { ...own, ao: scorch(T2, ao), b2: 22 }); put(dent(g, T3), 1, TUR, { ...own, ao: scorch(T3, ao), b2: 13 }); }
  put(M.lathe([[.70, -.06], [.70, .03], [.60, .05]].reverse(), S(40, 16)), DARK, TUR, { m: MATTE }); // anillo de giro
  put(M.at(M.lathe([[.36, 0], [.385, .035], [.37, .075], [.33, .095], [.001, .105]], S(40, 16)), 0, .945, -.14), 1.08, TUR, own); if (!lo) { put(M.at(M.lathe([[.375, .012], [.405, .012], [.41, 0], [.40, -.01]], S(40, 16)), 0, .952, -.14), '#2f5f5a', TUR, { m: MATTE }); put(M.tube(M.path([[-.11, 1.04, -.14], [-.09, 1.085, -.14], [.09, 1.085, -.14], [.11, 1.04, -.14]], 12), () => [.020, .020], { s: 8 }), BRONZE, TUR, { m: METAL }); }
}
/** Marco sobre la cara lateral de la torreta. */
export const sideFace = k => M4().makeBasis(V(0, 0, -k), V(-k * .310, .951, 0), V(k * .951, .310, 0)).setPosition(k * .790, .485, -.205);
// ---------- Cañón ----------
function cannon(M, noz, band) {
  const { put, S } = M, n = S(44, 16), Z = P => M.lathe(P.slice().reverse(), n).rotateX(PI / 2).scale(1, 1, 1), z = (P, c, b, x) => put(M.orient(Z(P)), c, b, x);
  z([[.30, .40], [.47, .42], [.495, .46], [.495, .70], [.47, .745], [.415, .76], [.41, .80], [.395, .86], [.365, .885], [.27, .89]], 1, COL, { mask: 1, ao: (x, y, q) => mix(.72, 1.05, sm(.40, .62, q)) });
  const fin = { m: noz[1] || 0 }; z([[.20, .60], [.262, .62], [.262, 1.02], [.284, 1.40], [.27, 1.44]], noz[0], BAR, { ...fin, ao: (x, y, q) => mix(.62, 1, sm(.86, 1.10, q)) }); z([[.25, 1.355], [.325, 1.365], [.345, 1.39], [.345, 1.485], [.325, 1.51], [.25, 1.52]], band.c, BAR, band.x);
  { const P = [[.27, 1.51], [.335, 1.522], [.375, 1.55], [.432, 1.625], [.447, 1.66], [.452, 1.70], [.452, 1.955], [.446, 1.985], [.425, 2.010], [.392, 2.022], [.345, 2.022], [.312, 2.008], [.300, 1.975], [.294, 1.82]], g = M.lathe(P, n).rotateX(PI / 2); { const q = g.attributes.normal, p = g.attributes.position; let s = 0; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 1.68 && p.getZ(i) < 1.98 && Math.hypot(p.getX(i), p.getY(i)) > .40) s += q.getX(i) * p.getX(i) + q.getY(i) * p.getY(i); if (s < 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.computeVertexNormals(); } } put(g, noz[0], BAR, { ...fin, ao: (x, y, q) => Math.hypot(x, y) < .305 ? mix(.25, .9, sm(1.80, 1.99, q)) : mix(.80, 1.05, sm(1.52, 1.68, q)) }); }
  put(M.at(new THREE.CircleGeometry(.30, n), 0, 0, 1.82), PIT, BAR, { m: MATTE });
}
// ---------- Paso a la flota ----------
const col = new THREE.Color();
/** Molde → atributos de la flota: posición, normal, uv, color con sombra propia, máscara m = [carrocería, faro, daño, luz] y acabado s. */
export function convert(d, bone, tint) {
  const I = d.i.filter((v, j) => d.k[d.i[j - j % 3] * 4] === bone), n = I.length; if (!n) return null; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), U = new Float32Array(n * 2), A = new Float32Array(n * 4), F = new Float32Array(n * 2), a = V(), b = V(), c = V(), sc = SCENE[bone]?.[0], memo = new Map(); if (tint) col.set(tint);
  for (let i = 0; i < n; i++) { const v = I[i], K = d.k[v * 4 + 3], mk = K % 10, f = FIN[Math.floor(K / 10 + .01)] || FIN[0]; let o = 1; if (sc) { o = memo.get(v); if (o === undefined) memo.set(v, o = occ(sc, d.p[v * 3], d.p[v * 3 + 1], d.p[v * 3 + 2], d.n[v * 3], d.n[v * 3 + 1], d.n[v * 3 + 2])); } for (let j = 0; j < 3; j++) { P[i * 3 + j] = d.p[v * 3 + j]; N[i * 3 + j] = d.n[v * 3 + j]; C[i * 3 + j] = d.c[v * 3 + j] * o * (mk === 1 && tint ? [col.r, col.g, col.b][j] : 1); } A[i * 4] = mk === 1 && !tint ? 1 : 0; A[i * 4 + 1] = mk === 2 ? 1 : 0; A[i * 4 + 2] = d.k[v * 4 + 1]; A[i * 4 + 3] = d.k[v * 4 + 2]; F[i * 2] = f[0]; F[i * 2 + 1] = f[1]; }
  for (let i = 0; i < n; i += 3) { a.fromArray(P, i * 3); b.fromArray(P, i * 3 + 3).sub(a); c.fromArray(P, i * 3 + 6).sub(a); b.cross(c); const x = Math.abs(b.x), y = Math.abs(b.y), z = Math.abs(b.z), m = y >= x && y >= z ? 0 : x >= z ? 1 : 2; for (let j = i; j < i + 3; j++) { U[j * 2] = (m === 1 ? P[j * 3 + 2] : P[j * 3]) / 1.7; U[j * 2 + 1] = (m === 0 ? P[j * 3 + 2] : P[j * 3 + 1]) / 1.7; } }
  const g = new THREE.BufferGeometry(); for (const [k, v, s] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3], ['m', A, 4], ['s', F, 2]]) g.setAttribute(k, new THREE.BufferAttribute(v, s)); const w = weld(g); if (w.index.array instanceof Uint16Array) w.setIndex(new THREE.BufferAttribute(new Uint32Array(w.index.array), 1)); return w;
}
/** Tanque base. o = { sec, noz: [color, acabado], band, rim: [aro, plato, cubo], track }. */
export function base(lv, o, only) { const M = tool(lv), on = k => !only || only.includes(k); if (on('hull')) hull(M, o.sec, true); if (on('tur')) turret(M, true); if (on('bar')) cannon(M, o.noz, o.band); if (on('rub')) treads(M, o.track); if (on('lug')) lug(M, o.track); if (on('whe')) wheel(M, o.rim); return M.done(); }
