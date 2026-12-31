// Terreno esculpido: islas con capas de tierra y piedra, rocas cinceladas, árboles, arbustos, flores y piedras sueltas.
// Todo es malla opaca y mate. Lo repetido (árboles, arbustos, flores, piedras) se dibuja con instancias.
import * as THREE from 'three';
import { SUN } from './sky.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { natural, worldMat } from './light.js';
import { leafTile } from './tex.js';
import { TREE_WIND, windLevel } from './wind.js';
import { thin, Herd } from './geo.js';
const V3 = THREE.Vector3, PI = Math.PI, TAU = PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const hash = (i, j, s) => { const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
export const rng = n => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
const rgb = c => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };
export const EARTH = {
  temple: { dirt: ['#86654a', '#ae8a64'], a: ['#f3e2c2', '#dcc39c'], b: ['#c9b3a2', '#9d92a6'] },
  peaks: { dirt: ['#8f96b0', '#aeb5cc'], a: ['#ccd2e6', '#a9b0cb'], b: ['#9fa7c6', '#7f89b2'] },
  donut: { dirt: ['#846244', '#ae8860'], a: ['#f4e0b8', '#e0c392'], b: ['#d0b392', '#a3909a'] },
  costa: { dirt: ['#c79658', '#e6c07c'], a: ['#fbe2ab', '#e9bf7c'], b: ['#d8a868', '#a98362'] }, // arenisca dorada, más oscura donde la moja el mar
};
EARTH.cumbre = EARTH.peaks;
EARTH.ardiente = { dirt: ['#4c2c30', '#7e4a3e'], a: ['#94686a', '#6c4d58'], b: ['#5a4356', '#3a2e48'] }; // basalto cálido arriba, violeta oscuro abajo
EARTH.fortaleza = { dirt: ['#6a68b8', '#9a96de'], a: ['#dcd8fb', '#b4aeec'], b: ['#9a92dc', '#6a62b4'] }; // cuarzo violeta
EARTH.cristal = { dirt: ['#6d7abc', '#9aa8e2'], a: ['#e2e8fd', '#b2beee'], b: ['#94a0e0', '#6670b8'] }; // piedra lunar
/** Contorno circular con normales, para las plataformas redondas. inner = la roca queda por fuera del círculo. */
export const circle = (x, z, r, step, inner = false, min = 18) => { const n = Math.max(min, Math.round(TAU * r / step)); return Array.from({ length: n }, (_, i) => { const a = (inner ? -i : i) / n * TAU, c = Math.cos(a), s = Math.sin(a), k = inner ? -1 : 1; return { x: x + c * r, z: z + s * r, nx: c * k, nz: s * k }; }); };
/** Bloques redondeados: celdas irregulares que envuelven el contorno. Devuelve relieve (0 en la grieta, 1 en el centro) y un valor por bloque. */
function cell(u, v, n, sd, o) {
  const iu = Math.floor(u), iv = Math.floor(v); let a = 9, b = 9, id = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const ci = ((iu + i) % n + n) % n, cj = iv + j, dx = iu + i + .5 + (hash(ci, cj, sd) - .5) * .75 - u, dy = cj + .5 + (hash(ci, cj, sd + 3) - .5) * .6 - v, d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; id = hash(ci, cj, sd + 7); } else if (d < b) b = d; }
  o.k = ss(0, .42, b - a); o.id = id; return o;
}
/**
 * Acantilado: cose filas que bajan desde el borde. Tierra bajo el césped, piedra clara en saliente y piedra oscura que cuelga.
 * o = { y, depth, belly: metros que entra por debajo | null si se cierra en punta, cx, cz, pal, lo, sd }
 */
export function cliff(O, o) {
  const { y, depth: T, pal, lo, sd } = o, n = O.length, small = o.belly == null, C = {}, A = [0]; for (let i = 1; i <= n; i++) { const p = O[i - 1], q = O[i % n]; A.push(A[i - 1] + Math.hypot(q.x - p.x, q.z - p.z)); }
  const len = A[n], cw = clamp(len / 14, 2.6, 5.4) * (lo ? 1.15 : 1), nu = Math.max(6, Math.round(len / cw)), ch = cw * 1.35, rad = small ? Math.hypot(O[0].x - o.cx, O[0].z - o.cz) : 0, D = pal.dirt.map(rgb), S = pal.a.map(rgb), B = pal.b.map(rgb), nw = Math.max(3, Math.round(len / 26)), m = o.m || (lo ? 8 : 13);
  // filas: [profundidad, entrada, capa, amplitud, sombra]
  const R = [[-.35, .75, 0, 0, .5], [-1, .5, 0, .16, .82], [-1.9, .62, 0, .2, 1], [-2.6, 1.15, 0, .08, .62], [-2.7, 1.05, 1, .5, 1.06]]; const cut = small ? .42 : .46;
  for (let j = 1; j <= m; j++) { const t = j / m, up = t <= cut, e = small ? .75 + rad * .56 * t ** 2.1 : .8 + o.belly * t ** 1.7; R.push([-2.7 - (T - 2.7) * t, e + (up ? 0 : .8), up ? 1 : 2, (small ? clamp(rad * .13, .55, 1.6) : 2.1) * (1 - .3 * t), up ? 1 : .94]); if (up && (j + 1) / m > cut) R.push([-2.9 - (T - 2.6) * t, e + (small ? rad * .1 : 1.7), 2, .3, .6]); }
  if (small) R.push([-T * 1.03, rad * .82, 2, .3, .9]);
  const pos = [], uv = [], col = [], id = [], M = R.length;
  for (let j = 0; j < M; j++) { const [d, ins, L, amp, sh] = R[j], t = clamp(-d / T, 0, 1);
    for (let i = 0; i <= n; i++) {
      const p = O[i % n], a = A[i] / len, w = Math.sin(a * TAU * nw + sd) * .5 + Math.sin(a * TAU * (nw * 2 + 1) + sd * 2) * .5, dm = 1 + w * (small ? .34 : .3) * t, yy = d * dm + (L ? w * .42 : w * .12); cell(a * nu, yy / ch, nu, sd, C); const out = amp * (C.k * .95 + (C.id - .42) * 1.5 * C.k - .35) + (Math.sin(a * TAU * nw - sd * 1.7) * .6 + w * .4) * t * (small ? rad * .2 : 3.2); let x, z;
      if (small) { const r = Math.hypot(p.x - o.cx, p.z - o.cz), k = clamp(1 - (ins - out) / r, .05, 1.1), s = t * t * r * .16; x = o.cx + (p.x - o.cx) * k + Math.sin(sd) * s; z = o.cz + (p.z - o.cz) * k + Math.cos(sd) * s; } else { x = p.x - p.nx * (ins - out); z = p.z - p.nz * (ins - out); }
      pos.push(x, y + yy, z); uv.push(a * Math.max(1, Math.round(len / 7)), yy / 7); const Q = L === 0 ? D : L === 1 ? S : B, v = L === 0 ? .5 + w * .3 : L === 1 ? clamp((t / cut) * .8 + (C.id - .5) * .7, 0, 1) : clamp((t - cut) / (1 - cut) + (C.id - .5) * .6, 0, 1), f = sh * (L ? .6 + .4 * C.k : 1) * (.9 + C.id * .2); for (let c = 0; c < 3; c++) col.push((Q[0][c] + (Q[1][c] - Q[0][c]) * v) * f);
    } }
  const W = n + 1; for (let j = 0; j + 1 < M; j++) for (let i = 0; i < n; i++) { const a = j * W + i, c = a + W; id.push(a, a + 1, c, a + 1, c + 1, c); }
  if (small) { const c = pos.length / 3; let sx = 0, sy = 0, sz = 0; for (let i = 0; i < n; i++) { const k = ((M - 1) * W + i) * 3; sx += pos[k]; sy += pos[k + 1]; sz += pos[k + 2]; } pos.push(sx / n, sy / n - T * .05, sz / n); uv.push(0, -T / 7); col.push(...B[1].map(v => v * .8)); for (let i = 0; i < n; i++) id.push((M - 1) * W + i, (M - 1) * W + i + 1, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(id); g.computeVertexNormals();
  const N = g.attributes.normal, K = g.attributes.color; for (let j = 0; j < M; j++) { const a = j * W, b = a + n, x = N.getX(a) + N.getX(b), yv = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, yv, z) || 1; N.setXYZ(a, x / l, yv / l, z / l); N.setXYZ(b, x / l, yv / l, z / l); } // costura invisible
  for (let i = 0; i < N.count; i++) { const f = 1 - .22 * Math.max(0, -N.getY(i)) + .1 * Math.max(0, N.getY(i)); K.setXYZ(i, K.getX(i) * f, K.getY(i) * f, K.getZ(i) * f); } return g.toNonIndexed();
}
/** Roca cincelada: planos al azar con aristas redondeadas. Radio 1, altura 1, apoyada en y = 0. */
export function chisel(sd, detail, soft = 34) {
  const r = rng(sd * 977 + 13), P = Array.from({ length: 11 }, (_, i) => { const a = i / 11 * TAU + r() * .5, e = i % 3 === 0 ? .25 + r() * .7 : r() * .5 - .08; return [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e), .66 + r() * .34]; }); P.push([(r() - .5) * .5, .93, (r() - .5) * .5, .7]);
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-3); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let s = 0; for (const q of P) { const d = x * q[0] + y * q[1] + z * q[2]; if (d > .02) s += Math.exp(-soft * Math.min(3, q[3] / d)); } const k = Math.min(1.12, -Math.log(s) / soft); p.setXYZ(i, x * k, Math.max(-.12, y * k * 1.32), z * k); } g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.count * 2), 2)); return g;
}
/** Copa con volumen: masas de hojas cubiertas de mechones solapados. M = [[x, y, z, radio], ...] */
export function canopy(M, tone, lobes, sd, det = 0) {
  const L = [], r = rng(sd * 131 + 7), T = tone.map(rgb), top = Math.max(...M.map(m => m[1] + m[3])), bot = Math.min(...M.map(m => m[1] - m[3])), cx = M.reduce((s, m) => s + m[0], 0) / M.length, cz = M.reduce((s, m) => s + m[2], 0) / M.length, cy = (top + bot) / 2;
  const blob = (x, y, z, R, sq, c, k, dir, d) => { let g = new THREE.IcosahedronGeometry(1, d); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-3); const p = g.attributes.position, n = p.count, N = [], K = [], U = [], q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), dir), v = new V3(), w = new V3(); for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i); const e = v.y; w.copy(v); v.multiplyScalar(R); v.y *= sq; v.applyQuaternion(q); w.applyQuaternion(q); v.x += x; v.y += y; v.z += z; p.setXYZ(i, v.x, v.y, v.z); const ox = v.x - cx, oy = (v.y - cy) * 1.1, oz = v.z - cz, l = Math.hypot(ox, oy, oz) || 1; w.set(w.x * .55 + ox / l * .75, w.y * .55 + oy / l * .75 + .12, w.z * .55 + oz / l * .75).normalize(); N.push(w.x, w.y, w.z); const h = clamp((v.y - bot) / (top - bot), 0, 1), f = k * (.7 + .4 * h) * (.86 + .2 * clamp(e, -.6, 1)); K.push(c[0] * f, c[1] * f, c[2] * f); U.push((v.x + v.z * .35) / 2.6, (v.y + v.z * .5) / 2.6); } g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); L.push(g.toNonIndexed()); };
  const Y = new V3(0, 1, 0), d = new V3(); for (const [mi, [x, y, z, R]] of M.entries()) { blob(x, y, z, R * .84, .86, T[0], .62, Y, 1); const n = Math.round(lobes * (.55 + .45 * (R / M[0][3]) ** 1.3)); for (let i = 0; i < n; i++) { const e = 1 - 1.72 * (i + .5) / n, a = i * 2.39996 + mi + r() * .35, s = Math.sqrt(1 - e * e); d.set(Math.cos(a) * s, e * .9, Math.sin(a) * s).normalize(); const px = x + d.x * R * .78, py = y + d.y * R * .72, pz = z + d.z * R * .78; if (M.some((o, j) => j !== mi && Math.hypot(px - o[0], py - o[1], pz - o[2]) < o[3] * .74)) continue; blob(px, py, pz, R * (.27 + r() * .11) * (lobes < 30 ? 1.12 : 1), .62, T[r() * 3 | 0], .94 + r() * .14, d, det); } } return mergeGeometries(L);
}
/** Rama o tronco curvo que se afina, con base ensanchada. */
export function limb(P, r0, r1, seg, flare = 0, c = '#94623c') {
  const cv = new THREE.CatmullRomCurve3(P.map(p => new V3(...p))), n = P.length * 2, F = cv.computeFrenetFrames(n), pos = [], col = [], uv = [], id = [], K = rgb(c), v = new V3(); for (let j = 0; j <= n; j++) { const t = j / n, q = cv.getPoint(t), f = flare * Math.exp(-t * 9); for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, R = (r0 + (r1 - r0) * t ** .8) * (1 + f * (1 + .45 * Math.cos(a * 4)) + .06 * Math.sin(a * 3 + j)); v.copy(q).addScaledVector(F.normals[j], Math.cos(a) * R).addScaledVector(F.binormals[j], Math.sin(a) * R); pos.push(v.x, v.y, v.z); const k = (flare ? .62 + .38 * Math.min(1, t * 2.4) : .9) * (.9 + .16 * Math.cos(a * 5 + j * .7)); col.push(K[0] * k, K[1] * k, K[2] * k); uv.push(.02, .02); } }
  for (let j = 0; j < n; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; id.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals(); return g.toNonIndexed();
}
/** Los cuatro modelos, en metros a escala 1 (unos 10 de alto). */
const MODELS = [
  { trunk: [[0, -.2, 0], [.15, 2, .1], [-.1, 4, 0], [.1, 6.2, .1]], r: [.72, .42], br: [[[0, 3.6, 0], [1.3, 4.9, .4], [2.5, 6.3, .7]], [[0, 4, 0], [-1.3, 5.2, -.3], [-2.6, 6.5, -.6]], [[0, 4.4, 0], [.2, 5.6, 1.3], [.3, 6.7, 2.4]]], M: [[0, 8.7, 0, 2.9], [2.9, 7.2, .7, 2.2], [-2.9, 7.3, -.6, 2.3], [.4, 7, 2.8, 2.1], [-.4, 7.2, -2.7, 2.1]], tone: ['#3a9148', '#5cb450', '#7cc958'] }, // roble ancho
  { trunk: [[0, -.2, 0], [-.3, 2.2, .1], [.35, 4.4, -.1], [.1, 7, 0]], r: [.6, .32], br: [[[.1, 4, 0], [1.2, 5.2, .6], [1.9, 6.2, .9]], [[0, 5, 0], [-1, 6, -.6], [-1.6, 7, -.9]]], M: [[.1, 9.9, 0, 2.2], [0, 7.9, 0, 2.75], [1.7, 6.6, 1, 1.75], [-1.7, 7, -1, 1.8]], tone: ['#2f8a5a', '#46a968', '#6cc47a'] }, // copa alta, verde azulado
  { trunk: [[0, -.2, 0], [.5, 2, 0], [.3, 4.2, .3], [-.5, 6.6, .2]], r: [.62, .34], br: [[[.4, 3.4, .2], [2, 5, .5], [3.3, 6.2, .8]], [[.2, 4.4, .2], [-1.6, 5.8, -1], [-2.8, 6.9, -1.6]]], M: [[-.5, 8.1, .2, 2.4], [2.8, 7, .8, 2], [-2.9, 7.5, -1.5, 1.9], [.6, 7.3, -2.4, 1.7]], flat: .62, tone: ['#5f9a34', '#86bd3f', '#a9d455'] }, // sombrilla, verde lima
  { trunk: [[0, -.2, 0], [0, 1.6, 0], [.05, 3.4, 0], [0, 5.4, 0]], r: [.5, .3], br: [], M: [[0, 4.4, 0, 1.75], [.1, 6.3, .1, 1.95], [-.05, 8.3, 0, 1.6], [.05, 10, 0, 1.05]], tone: ['#2f7f45', '#48a052', '#62b75c'] }, // álamo esbelto
];
/** Sombra de las copas con claros, como en la isla: la luz se cuela entre las hojas y motea el suelo. Los claros siguen la dirección del sol y atraviesan toda la copa.
 *  Solo interviene al calcular el mapa de sombra fijo de la arena, así que no cuesta nada por cuadro. El tronco (uv fijo) da sombra entera. */
let MOTAS = null;
function motas(bk) {
  const R = new V3(0, 1, 0).cross(SUN).normalize(), U = new V3().crossVectors(SUN, R), f = v => v.toArray().map(x => x.toFixed(4)).join(','), m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), u = { value: bk };
  m.onBeforeCompile = s => { s.uniforms.bk = u; s.vertexShader = 'varying vec3 dW; varying float dK;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ndK=step(.012,abs(uv.x-.02)+abs(uv.y-.02)); dW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = 'uniform sampler2D bk; varying vec3 dW; varying float dK;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif(dK>.5){ vec2 q=vec2(dot(dW,vec3(${f(R)})),dot(dW,vec3(${f(U)}))); if(texture2D(bk,q*.043).g*.60+texture2D(bk,q*.131+.37).b*.40>.575) discard; }`); };
  m.customProgramCacheKey = () => 'motas-arena'; void MOTAS; return m;
}
/** Reúne todo lo repetido y lo dibuja con pocas órdenes. */
export class Flora {
  constructor(q, bk) { this.q = q; this.herds = []; this.bk = bk; this.T = MODELS.map(() => []); this.F = MODELS.map(() => []); }
  /** far = árbol de una isla lejana: mismo modelo con muchas menos hojas. */
  tree(k, x, y, z, s, far) { const h = hash(x | 0, z | 0, 3); (far ? this.F : this.T)[k % 4].push({ x, y, z, s: s * (.92 + h * .18), a: h * 40, c: hash(z | 0, x | 0, 5) * 4 | 0 }); }
  /** Especie propia de un escenario (palmera, abeto nevado): modelo de cerca, modelo de lejos y tonos. */
  especie(k, cerca, lejos, tonos, R) { (this.X ||= {})[k] = { cerca, lejos, tonos, R, L: [] }; }
  planta(k, x, y, z, s, a) { const h = hash(x | 0, z | 0, 3); this.X[k].L.push({ x, y, z, s: s * (.94 + h * .14), a: a ?? h * 40, c: hash(z | 0, x | 0, 5) * 4 | 0 }); }
  build(G, tufts, map, wind = { value: 0 }) {
    const lo = this.q.lo, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new V3(0, 1, 0), P = new V3(), S = new V3(), c = new THREE.Color(), hojas = leafTile(), hoja = side => natural(worldMat({ map: hojas, vertexColors: true, roughness: 1, metalness: 0, side }), this.bk, { amt: 0, leaf: true }), leaf = hoja(THREE.FrontSide), plain = natural(worldMat({ vertexColors: true, roughness: 1, metalness: 0 }), this.bk, { amt: 0 });
    const mece = (leaf, dos) => { /* viento: tronco, copa y hojas se mecen en el shader; la madera se distingue de la hoja por su color */ const f0 = leaf.onBeforeCompile, k0 = leaf.customProgramCacheKey, wq = { value: new V3(...windLevel(this.q.id)) }; leaf.onBeforeCompile = s => { f0(s); s.uniforms.wt = wind; s.uniforms.wq = wq; s.vertexShader = 'uniform float wt;\n' + TREE_WIND + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n{ vec3 wb=instanceMatrix[3].xyz; transformed+=wSway(position,normalize(vec3(.86,0.,.5)*mat3(instanceMatrix)),wb.xz,9.,1.,smoothstep(0.,.10,color.g-color.r),fract(wb.x*.137+wb.z*.731),distance(cameraPosition,wb)); }\n#endif'); }; if (dos) { const f1 = leaf.onBeforeCompile; leaf.onBeforeCompile = s => { f1(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('float lF=pow(max(1.-max(dot(lE,lN),0.),0.),4.);', 'float lF=pow(max(1.-abs(dot(lE,lN)),0.),4.); { float rv=step(dot(lE,lN),0.)*smoothstep(0.,.10,vColor.g-vColor.r); reflectedLight.directDiffuse*=mix(vec3(1.),vec3(.72,.92,.42),rv); reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(.80,.92,.66),rv); }'); }; } /* hoja fina: las dos caras reciben la misma luz y, por debajo, se ve el sol que la atraviesa */ leaf.customProgramCacheKey = () => k0() + 'viento' + (dos ? 2 : ''); return leaf; }; mece(leaf);
    const inst = (g, mat, L, tones, cast, sx = 1, lejos = null, R = null) => { const m = new THREE.InstancedMesh(g, mat, L.length); L.forEach((t, i) => { m.setMatrixAt(i, M.compose(P.set(t.x, t.y, t.z), Q.setFromAxisAngle(U, t.a), S.set(t.s * (t.w || sx), t.s * (t.h || 1), t.s * (t.w || sx)))); m.setColorAt(i, c.set(tones[t.c % tones.length])); }); m.computeBoundingSphere(); m.castShadow = cast; m.receiveShadow = true; m.userData.flora = 1; if (cast && mat === leaf) m.customDepthMaterial = motas(this.bk); G.add(m); const t = (g.index ? g.index.count : g.attributes.position.count) / 3; if (lejos || t > 300 && L.length > 1) this.herds.push(new Herd(m, lejos || thin(g, t > 1100 ? 13 : 9), (R || [26, 38, 56, 90])[this.q.id])); return m; };
    for (const [S0, lobes, near] of [[this.T, lo ? 20 : 38, true], [this.F, 7, false]]) S0.forEach((L, k) => { if (!L.length) return; const m = MODELS[k], C = canopy(m.M, m.tone, lobes, k + 1, 0); if (m.flat) { const p = C.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 7.2 + (p.getY(i) - 7.2) * m.flat); } const g = mergeVertices(mergeGeometries([C, limb(m.trunk, m.r[0], m.r[1], near ? lo ? 7 : 10 : 4, .75), ...(near ? m.br : []).map(b => limb(b, m.r[1] * .72, .12, lo ? 4 : 7))]), 1e-3); inst(g, leaf, L, ['#ffffff', '#e9f7d8', '#fff6d6', '#dcf2dc'], near); });
    if (this.X) { const doble = mece(hoja(THREE.DoubleSide), true); for (const e of Object.values(this.X)) if (e.L.length) inst(e.cerca, doble, e.L, e.tonos, !e.R, 1, e.lejos, e.R); }
    if (!tufts.length) return; const r = rng(4242), n = this.q.id, take = (N, f) => { const L = []; for (let i = 0; i < N; i++) { const t = tufts[r() * tufts.length | 0]; L.push(f(t)); } return L; }, off = d => (r() - .5) * d;
    // arbustos: masas bajas de hojas, siempre junto a una mata ya validada
    const bush = mergeVertices(canopy([[0, .62, 0, .95], [.85, .45, .2, .68], [-.7, .42, .45, .66]], ['#3f9546', '#62b54e', '#84cb58'], lo ? 13 : 32, 9), 1e-3); if (map.theme !== 'cumbre') inst(bush, leaf, take([10, 18, 28, 40][n], t => ({ x: t.x, y: t.y - .05, z: t.z, s: .8 + r() * .55, a: r() * 6, c: r() * 3 | 0 })), ['#ffffff', '#eaffd8', '#f6ffd0'], n > 1);
    // flores: tallo y cinco pétalos, en grupitos de un color
    { const p = [], k = [], N = [], tri = (a, b, d, q) => { p.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) { k.push(...q); N.push(0, 1, 0); } }; const y = .42; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, e = .36, at = (u, R, h) => [Math.cos(u) * R, y + h, Math.sin(u) * R]; tri([0, y, 0], at(a + e, .15, .02), at(a - e, .15, .02), [1, 1, 1]); tri(at(a - e, .15, .02), at(a + e, .15, .02), at(a, .27, .05), [1, 1, 1]); } for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, b = a + TAU / 5; tri([0, y + .07, 0], [Math.cos(b) * .075, y + .04, Math.sin(b) * .075], [Math.cos(a) * .075, y + .04, Math.sin(a) * .075], [1, .72, .16]); } for (const a of [0, 2.1, 4.2]) tri([Math.cos(a) * .03, 0, Math.sin(a) * .03], [Math.cos(a + 1) * .03, 0, Math.sin(a + 1) * .03], [0, y, 0], [.25, .5, .15]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(k, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); const L = []; for (const t of take([22, 60, 92, 128][n], t => t)) { const q = r() * 5 | 0; for (let i = 0; i < 5; i++) L.push({ x: t.x + off(1.7), y: t.y - .02, z: t.z + off(1.5), s: 1.35 + r() * .6, a: r() * 6, c: q }); } const m = plain.clone(); m.side = THREE.DoubleSide; natural(m, this.bk, { amt: 0 }); inst(g, m, L, ['#ffffff', '#ffd84f', '#ff9fb8', '#c9b3ff', '#ffb36b'], false); }
    const peb = chisel(5, 1); peb.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(peb.attributes.position.count * 3).fill(1), 3)); inst(peb, plain, take([22, 44, 70, 110][n], t => ({ x: t.x + off(1.6), y: t.y - .04, z: t.z + off(1.6), s: .2 + r() * .3, h: .8, a: r() * 6, c: r() * 3 | 0 })).filter(Boolean), map.theme ? ['#dccdbb', '#c8b8a8', '#e8dcc8'] : ['#ecd9b4', '#dcc69c', '#d2bfa6'], false);
  }
}
