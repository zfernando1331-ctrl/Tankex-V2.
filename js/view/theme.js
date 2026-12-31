// Vestuario de los mapas de contorno libre: césped o nieve, acantilados de bloques, arcos, árboles, hielo y caminos.
import * as THREE from 'three';
import { stone, paving, snowTile, iceTile } from './tex.js';
import { natural, worldMat } from './light.js';
import { cliff, chisel, EARTH } from './terrain.js';
import { farmMake, farmMats, FARM_KEYS } from './farm.js';
import { costaMake, costaMats, costaPrepara, COSTA_KEYS } from './costa.js';
import { cumbreMake, cumbreMats, cumbrePrepara, CUMBRE_KEYS } from './cumbre.js';
import { ardienteMake, ardienteMats, ardientePrepara, ARDIENTE_KEYS } from './ardiente.js';
import { cristalMake, cristalMats, cristalPrepara, CRISTAL_KEYS } from './cristal.js';
import { villaMake, villaMats, villaPrepara, VILLA_KEYS } from './villa.js';
import { valle, fortalezaMake, fortalezaMats, fortalezaPrepara, FORTALEZA_KEYS } from './fortaleza.js';
import { PISTA_KEYS, pistaMake, pistaMats, panza, TIERRA } from './pista.js';
import { MAR } from '../core/estadios.js';
import { probe } from '../core/physics.js';
/** Escenarios con archivo propio: piezas, materiales y preparativos. */
const PROPIOS = { ardiente: [ARDIENTE_KEYS, ardientePrepara, ardienteMake, ardienteMats], cristal: [CRISTAL_KEYS, cristalPrepara, cristalMake, cristalMats], villa: [VILLA_KEYS, villaPrepara, villaMake, villaMats], fortaleza: [FORTALEZA_KEYS, fortalezaPrepara, fortalezaMake, fortalezaMats] }, SUELOS = { costa: 'arena', cumbre: 'nieve', ardiente: 'ceniza', cristal: 'cuarzo', fortaleza: 'cuarzo' };
const V2 = THREE.Vector2, PI = Math.PI, seed = n => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; }, mix = (a, b, u) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), u).getHexString();
export const PAL = {
  temple: { pads: { coral: '#ee7a3a', sky: '#19b5a4', white: '#fbf0dc', stone: '#ecd6b0', stone2: '#ddc194' }, wall: '#e9d7bc', trim: '#f2e4ce', cliff: ['#e6d0b0', '#cfb596', '#ab9790', '#8c8a9e'], rock: '#d2c3b6', bush: ['#5fae3a', '#7cc447'], dust: '#fff7e4', lip: 1.15 },
  peaks: { pads: { coral: '#f0803a', sky: '#1fb39c', white: '#ffffff', stone: '#cdd3e0', stone2: '#b3bacb' }, wall: '#a9abba', trim: '#bfc1ce', cliff: ['#acadbb', '#9698aa', '#80859b', '#6d7390'], rock: '#a2a5b5', bush: ['#3f8a4a', '#58a35a'], dust: '#ffffff', lip: 1.7 },
};
PAL.pitch = PAL.temple; PAL.farm = { ...PAL.temple, dust: '#e9cfa0' }; PAL.villa = { ...PAL.temple, dust: '#ecd9b4' };
PAL.costa = { pads: { coral: '#ff6f4a', sky: '#12b3c4', white: '#fff8e8', stone: '#f2d9a4', stone2: '#dfbb7b' }, wall: '#f3dcae', trim: '#fff0cf', cliff: ['#f0cf94', '#dcb277', '#c3966a', '#a37f66'], rock: '#dcb983', bush: ['#5fa53a', '#86c04a'], dust: '#f3d9a2', lip: .42 };
PAL.cumbre = { ...PAL.peaks, pads: { ...PAL.peaks.pads, coral: '#ff7a3c' }, lip: 1.5 };
PAL.ardiente = { pads: { coral: '#ff7a2a', sky: '#14b3a2', white: '#fff1de', stone: '#8d747a', stone2: '#6d5660' }, wall: '#8a7078', trim: '#a88d92', cliff: ['#94706c', '#775a60', '#5a4452', '#3f3348'], rock: '#7d6670', bush: ['#4fa83a', '#a2cc42'], dust: '#e2b096', lip: .95 };
PAL.cristal = { pads: { coral: '#ff6cab', sky: '#12b4da', white: '#ffffff', stone: '#d5dcf6', stone2: '#b0bae4' }, wall: '#ccd5f6', trim: '#ebefff', cliff: ['#c2caf0', '#9fa9dc', '#828bc8', '#6870b0'], rock: '#b6c0ea', bush: ['#2cb39e', '#74dcbc'], dust: '#eef4ff', lip: 1.05 };
PAL.fortaleza = { ...PAL.cristal, cliff: ['#b9bdf0', '#9a98dc', '#7f78c8', '#625ab0'], rock: '#b2b4e8' };
const TEAM = ['#2f8cf0', '#ff8427'];
/** Bloque de roca: prisma achaflanado de 8 lados que se afina hacia abajo. */
const r0 = seed(4099); let EASY = false; // niveles Bajo y Medio: 6 lados y sin caras ocultas
function chunk(w, d, h, tip, r, ch = .22) {
  const X = EASY ? [[-1, -.5], [-.5, -1], [.5, -1], [1, -.5], [.8, 1], [-.8, 1]] : [[-1, -1 + ch * 2], [-1 + ch * 2, -1], [1 - ch * 2, -1], [1, -1 + ch * 2], [1, 1 - ch * 2], [1 - ch * 2, 1], [-1 + ch * 2, 1], [-1, 1 - ch * 2]], j = r() * .5 - .25;
  return rings((EASY ? [[1, 0], [1, -h * (.5 + r() * .15)], [tip, -h]] : [[.94, 0], [1, -.35], [1, -h * (.45 + r() * .2)], [tip, -h]]).map(([k, y], i, A) => X.map(([a, b]) => { const e = i === A.length - 1; return [a * w / 2 * k + (e ? j * w * .4 : 0), y + (e ? (a * j) * h * .12 : 0), b * d / 2 * k]; })), !EASY);
}
/** Une anillos de puntos en una superficie facetada. */
function rings(R, caps) {
  const p = [], n = R[0].length, t = (a, b, c) => p.push(...a, ...b, ...c), mid = L => L.reduce((s, q) => [s[0] + q[0] / n, s[1] + q[1] / n, s[2] + q[2] / n], [0, 0, 0]);
  for (let k = 0; k + 1 < R.length; k++) for (let i = 0; i < n; i++) { const a = R[k][i], b = R[k][(i + 1) % n], c = R[k + 1][i], d = R[k + 1][(i + 1) % n]; t(a, b, c); t(b, d, c); }
  if (caps) { const A = mid(R[0]), B = mid(R[R.length - 1]); for (let i = 0; i < n; i++) { t(A, R[0][(i + 1) % n], R[0][i]); if (caps !== 1) t(B, R[R.length - 1][i], R[R.length - 1][(i + 1) % n]); } } return flat(p);
}
function flat(p) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.computeVertexNormals(); return g; }
/** Banda lisa: filas de puntos cosidas con normales suaves. closed = la fila se cierra sobre sí misma. */
function band(rows, closed) {
  const m = rows.length, n = rows[0].length, p = [], id = [], N = closed ? n : n - 1; for (const R of rows) for (const q of R) p.push(...q);
  for (let j = 0; j + 1 < m; j++) for (let i = 0; i < N; i++) { const a = j * n + i, b = j * n + (i + 1) % n, c = a + n, d = b + n; id.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(id); g.computeVertexNormals(); return g;
}
/** Remuestrea un contorno cerrado y calcula hacia dónde queda el exterior. */
function outline(L, step, smooth = 0) {
  const P = []; L.forEach((p, i) => { const q = L[(i + 1) % L.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(l / step)); for (let k = 0; k < n; k++) P.push([p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]); });
  const n = P.length; for (let s = 0; s < smooth; s++) { const Q = P.map(p => [...p]); P.forEach((p, i) => { const a = Q[(i + n - 1) % n], b = Q[(i + 1) % n]; p[0] = (a[0] + Q[i][0] * 2 + b[0]) / 4; p[1] = (a[1] + Q[i][1] * 2 + b[1]) / 4; }); }
  return P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return { x: p[0], z: p[1], nx: dz / l, nz: -dx / l }; });
}
/** Labio de césped que cuelga del borde en ondas irregulares. */
export function lip(put, O, y, w, sd, tono = '#fff') {
  const n = O.length, drip = i => { const a = i / n * PI * 2; return .5 + .28 * Math.sin(a * Math.round(n / 6) + sd) + .22 * Math.sin(a * Math.round(n / 15) + sd * 2) * Math.cos(a * Math.round(n / 9)); }, row = f => O.map((o, i) => { const [k, h] = f(drip(i)); return [o.x + o.nx * k, y + h, o.z + o.nz * k]; });
  put(band([row(() => [-.5, 0]), row(() => [.1, -.04]), row(() => [.48, -.3]), row(d => [.62, -.5 - w * .35 * d]), row(d => [.52, -.5 - w * (.4 + .95 * d)]), row(d => [.0, -.55 - w * (.45 + 1 * d)])], true), null, tono, 9);
}
export function dress(map, q, { B, prep, at, grad, G, bk, flora }) {
  const P = PAL[map.theme], costa = map.theme === 'costa', cumbre = map.theme === 'cumbre', snow = map.theme === 'peaks' || cumbre, LO = EASY = q.lo; for (const k of ['top', 'cap', 'ice', 'pave', 'gloss']) B[k] = []; const farm = map.theme === 'farm'; if (farm) for (const k of FARM_KEYS) B[k] = []; const propio = PROPIOS[map.theme]; for (const k of propio ? propio[0] : costa ? COSTA_KEYS : cumbre ? CUMBRE_KEYS : []) B[k] = []; if (map.race) for (const k of PISTA_KEYS) B[k] = [];
  const put = (k, g, m, c = '#fff', uv = 7, s = 1) => { B[k].push(prep(g, m, c, s, uv)); return B[k][B[k].length - 1]; }, ground = snow ? '#ffffff' : map.theme === 'fortaleza' ? '#cfe4ff' : '#fff', cap = 'top';
  const shade = (w, l, x, y, z, yaw = 0) => put('ao', new THREE.PlaneGeometry(w, l).rotateX(-PI / 2), at(x, y + .05, z, yaw), '#fff', 0), shape = L => { const s = new THREE.Shape(L[0].map(p => new V2(p[0], -p[1]))); s.holes = L.slice(1).map(h => new THREE.Path(h.map(p => new V2(p[0], -p[1])))); return s; };
  const lift = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, f(p.getX(i), p.getZ(i), p.getY(i))); return g; };

  // ---------- Plataformas: tapa, labio colgante y acantilado de bloques ----------
  for (const s of map.solids) if (s.style === 'deck') {
    const big = s.br > 40; put(cap, new THREE.ShapeGeometry(shape(s.loops)).rotateX(-PI / 2), at(0, s.y, 0), ground, 9); if (s.llano) continue; /* arena terrestre: el suelo sigue hasta las colinas, sin borde ni acantilado */
    if (big && !costa && !s.tapas) put('rock', new THREE.ShapeGeometry(shape(s.loops.map(L => outline(L, 3, 3).map(o => [o.x - o.nx * 11, o.z - o.nz * 11])))).rotateX(-PI / 2), at(0, s.y - 13, 0), P.cliff[3], 9); // tapa interior: solo se ve desde muy abajo
    s.loops.forEach((L, li) => {
      const r = seed(li * 7 + (s.x * 13 + s.z * 7 | 0) + 99), pal = EARTH[propio ? map.theme : costa ? 'costa' : snow ? 'peaks' : 'temple'], sd = 3 + li * 5 + Math.abs(s.x + s.z * 2 | 0) % 40; lip((g, m, c, uv) => put(cap, g, m, c, uv), outline(L, LO ? 1.9 : 1.15, 1), s.y, P.lip, sd, ground);
      if (s.tapas) { if (!li) panza(B, put, outline, shape, s, { P, pal: TIERRA(map.theme), LO }); } else { if (costa) { /* en la costa las mesetas nacen del fondo del mar: se ensanchan un poco al pie */ B.rock.push(cliff(outline(L, LO ? big ? 2.1 : 1.6 : big ? 1.4 : 1.1, 2), { y: s.y, depth: s.y - MAR + 4.5, belly: big ? -1.8 : -1.2, cx: s.x, cz: s.z, pal, lo: LO, sd, m: big ? LO ? 7 : 11 : LO ? 7 : 11 })); return; }
      B.rock.push(cliff(outline(L, LO ? big ? 2.1 : 1.6 : big ? 1.4 : 1.1, 2), { y: s.y, depth: s.mesa ? s.y + .8 : big ? 19 : s.br * 1.35, belly: big ? 15 : null, cx: s.x, cz: s.z, pal, lo: LO, sd }));
      // rocas colgantes: rompen la silueta por debajo
      if (!li && !s.mesa) for (let i = 0, k = big ? 7 : 1; i < k; i++) { const a = i / k * 6.283 + r() * .6, d = s.br * (big ? .5 + r() * .12 : .36), x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, R = propio ? Math.min(big ? 9 + r() * 6 : s.br * .46, -probe(s, x, z).d * .86 - 2.6) : big ? 9 + r() * 6 : s.br * .46; if (R < 3) continue; /* en islas alargadas la roca nunca asoma por fuera */ const C = Array.from({ length: LO ? 14 : 20 }, (_, j, A) => { const q = j / (LO ? 14 : 20) * 6.283; return { x: x + Math.cos(q) * R, z: z + Math.sin(q) * R, nx: Math.cos(q), nz: Math.sin(q) }; }); B.rock.push(cliff(C, { y: s.y - (big ? 9 : s.br * .5), depth: big ? 14 + r() * 7 : s.br * .85, cx: x, cz: z, pal, lo: true, sd: sd + i })); } }
      if (cumbre) { /* carámbanos finos de largos distintos, en racimos, colgando del borde nevado */ const Q = outline(L, .9, 2); let q = r(); for (let i = 0; i < Q.length; i++) { q = Math.max(0, Math.min(1, q + (r() - .5) * .55)); if (q < .34 || r() < .18) continue; const o = Q[i], hh = (.7 + q * q * 3.2) * (.7 + r() * .6), w = .13 + hh * .075; tint(put('ice', new THREE.ConeGeometry(w, hh, LO ? 4 : 6, 1, true).rotateX(PI), at(o.x + o.nx * (.18 + r() * .2), s.y - 1.35 - hh / 2, o.z + o.nz * (.18 + r() * .2), r() * 6), '#e6fbff', 6), s.y - 1.35 - hh, hh, '#7fd8ea'); } } else if (snow) { const Q = outline(L, 1, 2); for (let i = 0; i < Q.length; i += 6 + r() * 16 | 0) { const o = Q[i], k = .8 + r() * .8, hh = (6 + r() * 7) * (big ? 1 : .55); tint(put('ice', chunk(3 * k, 2.4 * k, hh, .08, r), at(o.x + o.nx * .1, s.y - 1.9, o.z + o.nz * .1, Math.atan2(o.nx, o.nz)), '#8eeaf0', 6), s.y - 1.9 - hh, hh, '#35b8cf'); } }
    });
  }
  function tint(g, y0, h, c) { const p = g.attributes.position, a = g.attributes.color, t = new THREE.Color(c); for (let i = 0; i < p.count; i++) { const u = 1 - Math.max(0, Math.min(1, (p.getY(i) - y0) / h)); a.setXYZ(i, a.getX(i) * (1 - u) + t.r * u * .92, a.getY(i) * (1 - u) + t.g * u * .92, a.getZ(i) * (1 - u) + t.b * u * .92); } }

  // ---------- Piezas ----------
  const box = (w, h, l, r = .22) => { // caja con cantos biselados, barata
    const a = w / 2, b = l / 2, c = Math.min(r, a * .8, b * .8, h * .45), R = (k, y) => [[-a + k, y, -b + k + c], [-a + k + c, y, -b + k], [a - k - c, y, -b + k], [a - k, y, -b + k + c], [a - k, y, b - k - c], [a - k - c, y, b - k], [-a + k + c, y, b - k], [-a + k, y, b - k - c]]; return rings([R(c, h / 2), R(0, h / 2 - c), R(0, -h / 2)], 1); }; // sin la cara de abajo: siempre va apoyada
  const mound = (w, h, l) => { const g = new THREE.SphereGeometry(1, LO ? 10 : 14, LO ? 5 : 7, 0, 6.2832, 0, PI / 2); return lift(g.scale(w / 2, h, l / 2), (x, z, y) => y - .12); };
  const leaf = (r, sd) => { const g = new THREE.SphereGeometry(r, LO ? 10 : 14, LO ? 7 : 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .09 * Math.sin(x * 5 / r + sd) * Math.cos(z * 4.6 / r - sd) + .07 * Math.sin(y * 6.2 / r + sd * 2); p.setXYZ(i, x * k, y * k * .86, z * k); } g.computeVertexNormals(); return g; };
  /** Losa o cinta que sigue un camino: `f(i)` da los bordes [desplazamiento lateral, altura]. */
  const strip = (S, f) => band(S.map((s, i) => f(i / (S.length - 1)).map(([o, y]) => [s.x + s.rx * o, s.y + y, s.z + s.rz * o])), false);
  const make = {
    way({ P: L, w, top, deep = 2, arch = 0 }) {
      const cv = new THREE.CatmullRomCurve3(L.map(p => new THREE.Vector3(...p))), n = Math.max(10, L.length * (LO ? 2 : 3)), S = Array.from({ length: n + 1 }, (_, i) => { const p = cv.getPoint(i / n), t = cv.getTangent(i / n), l = Math.hypot(t.x, t.z); return { x: p.x, y: p.y, z: p.z, rx: t.z / l, rz: -t.x / l, yaw: Math.atan2(t.x, t.z) }; }), h = w / 2, un = u => arch ? -1.2 - arch * Math.pow(Math.abs(u * 2 - 1), 2.4) : -deep, side = top === 'ice' ? 'rock' : 'stone', wc = top === 'ice' ? P.cliff[1] : P.wall;
      put(top === 'grass' ? 'top' : top === 'ice' ? 'ice' : top === 'cobble' ? 'stone' : 'pave', strip(S, () => [[h, .05], [h * .5, .05 - (top === 'ice' ? .12 : 0)], [-h * .5, .05 - (top === 'ice' ? .12 : 0)], [-h, .05]]), null, top === 'ice' ? '#7fdfe8' : top === 'cobble' ? '#cfc8c4' : '#fff', top === 'pave' ? 11 : 9);
      for (const k of [-1, 1]) put(side, strip(S, u => k > 0 ? [[h + .5, un(u)], [h + .5, .3]] : [[-h - .5, .3], [-h - .5, un(u)]]), null, wc, 6, .92);
      put(side, strip(S, u => [[-h - .5, un(u)], [h + .5, un(u)]]), null, wc, 6, .62);
      if (top === 'ice') for (const k of [-1, 1]) put('top', strip(S, () => [[k * h + .75, -.2], [k * h + .7, .55], [k * h + .3, .92], [k * h - .3, .92], [k * h - .72, .5], [k * h - .8, -.05]]), null, '#fff', 9); // bordes redondos de nieve
      else { let len = 0; for (let i = 1; i <= n; i++) len += Math.hypot(S[i].x - S[i - 1].x, S[i].z - S[i - 1].z); const m = Math.max(3, Math.round(len / 2.7)); for (const k of [-1, 1]) for (let i = 0; i < m; i++) { const p = cv.getPoint((i + .5) / m), t = cv.getTangent((i + .5) / m), l = Math.hypot(t.x, t.z), M = at(p.x + t.z / l * k * (h + .1), p.y + .42, p.z - t.x / l * k * (h + .1), Math.atan2(t.x, t.z)); put('stone', box(1.15, 1.25, len / m - .08), M, i & 1 ? P.trim : P.wall, 5); if (snow) put('cap', mound(1.4, .34, len / m), M.clone().setPosition(M.elements[12], p.y + 1.1, M.elements[14]), '#fff', 9); }
        for (const e of [0, n]) for (const k of [-1, 1]) { const s = S[e], x = s.x + s.rx * k * (h + .5), z = s.z + s.rz * k * (h + .5), y = s.y; put('stone', box(2.3, 3.1, 2.3, .3), at(x, y + .9, z, s.yaw), P.wall, 5); grad(B.stone, y - .4, 1.6, .7); put('stone', box(2.7, .6, 2.7, .2), at(x, y + 2.6, z, s.yaw), P.trim, 5); if (snow) put('cap', mound(2.8, .7, 2.8), at(x, y + 2.95, z), '#fff', 9); } }
    },
    pave({ x, y, z, w, l, yaw }) { put('pave', new THREE.PlaneGeometry(w, l).rotateX(-PI / 2), at(x, y + .035, z, yaw), '#fff', 0); const u = B.pave[B.pave.length - 1].attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / 19, u.getY(i) * l / 19); for (const [a, b, c, d] of [[w, .7, 0, l / 2], [w, .7, 0, -l / 2], [.7, l, w / 2, 0], [.7, l, -w / 2, 0]]) put('stone', box(a, .22, b, .08), at(x + c * Math.cos(yaw) + d * Math.sin(yaw), y + .05, z - c * Math.sin(yaw) + d * Math.cos(yaw), yaw), P.trim, 6); },
    ice({ loops, y, lake }) { put('ice', new THREE.ShapeGeometry(shape(loops)).rotateX(-PI / 2), at(0, y, 0), lake ? '#62c3d6' : '#e6f4fb', 24); const O = outline(loops[0], LO ? 2.2 : 1.4, 1), r = (k, h) => O.map((o, i) => { const v = Math.sin(i * .9) * .35 + Math.sin(i * .37) * .4; return [o.x + o.nx * (k + (k < .5 ? v : 0)), y + h, o.z + o.nz * (k + (k < .5 ? v : 0))]; }); put('top', band([r(2.6, -.03), r(1.3, .12), r(.2, .15), r(-.55, .01)], true), null, '#fff', 9); },
    boulder({ x, y, z, r, h, sd }) {
      const R = seed(sd * 131), hill = r > 5.8 && h > 7; if (hill) { const n = 7, g = [[.34, h], [.6, h * .84], [.8, h * .5], [1, h * .2], [1.08, -.3]].map(([k, yy]) => Array.from({ length: n }, (_, i) => { const a = (i + R() * .25) / n * -2 * PI, q = r * k * (.82 + R() * .34); return [Math.cos(a) * q, yy + (yy > 0 ? (R() - .5) * h * .13 : 0), Math.sin(a) * q]; })); put('stone', rings(g.map(L => L.reverse()), true), at(x, y, z, sd), mix(P.rock, P.cliff[1], R() * .4), 6); }
      else put('stone', chisel(sd, LO ? 3 : 5).scale(r * 1.06, h, r * 1.06), at(x, y, z, sd), mix(P.rock, P.cliff[1], R() * .4), 6); grad(B.stone, y, h * .7, .66); shade(r * 3.1, r * 3.1, x, y, z);
      if (snow) { if (hill) { const S = [[.05, h * 1.03], [.38, h * .97], [.66, h * .82]].map(([k, yy], j) => Array.from({ length: 14 }, (_, i) => { const a = -i / 14 * 2 * PI; return [Math.cos(a) * r * k * (1 + (j ? .06 : 0)), yy - (j > 1 ? (i & 1 ? .1 : -.02) * h * (.6 + R()) : 0), Math.sin(a) * r * k * (1 + (j ? .06 : 0))]; })); put('cap', band(S.reverse(), true), at(x, y, z, sd), '#fff', 9); } else put('cap', mound(r * 1.72, h * .34 + .2, r * 1.72), at(x, y + h * .74, z, sd), '#fff', 9); put('cap', mound(r * 2.7, .5, r * 2.6), at(x, y - .05, z, sd), '#fff', 9); }
      if (r > 2.5 && r < 6) { const a = sd * 2.1, k = .42; const f = [r * k, h * .42]; put('stone', chisel(sd + 40, 2).scale(f[0] * 1.1, f[1], f[0] * 1.1), at(x + Math.cos(a) * r * 1.02, y, z + Math.sin(a) * r * 1.02, a), P.rock, 6); if (snow) put('cap', mound(f[0] * 1.75, f[1] * .4 + .1, f[0] * 1.75), at(x + Math.cos(a) * r * 1.02, y + f[1] * .72, z + Math.sin(a) * r * 1.02), '#fff', 9); }
    },
    block({ x, y, z, w, l, h, yaw }) {
      const n = Math.max(1, Math.round(l / 3.6)), c = Math.cos(yaw), s = Math.sin(yaw); for (let i = 0; i < n; i++) { const o = (-n / 2 + i + .5) * l / n, px = x + s * o, pz = z + c * o; put('stone', box(w, h + .2, l / n - .07), at(px, y + h / 2 - .1, pz, yaw), i & 1 ? P.trim : P.wall, 5); grad(B.stone, y, h, .72); if (snow) put('cap', mound(w * 1.25, .42, l / n * 1.12), at(px, y + h - .08, pz, yaw), '#fff', 9); } if (h > 1.4) shade(w + 2.2, l + 2.2, x, y, z, yaw);
    },
    column({ x, y, z, r, h }) { const f = (k, a, b) => put('stone', new THREE.CylinderGeometry(r * k, r * k, b - a, LO ? 14 : 20), at(x, y + (a + b) / 2, z), k > 1 ? P.trim : P.wall, 5); f(1.45, -.1, .6); f(1.2, .6, 1); f(.98, 1, h - 1.1); f(1.2, h - 1.1, h - .7); put('stone', box(r * 3, .8, r * 3, .16), at(x, y + h - .3, z), P.trim, 5); shade(r * 5, r * 5, x, y, z); },
    arcade({ x, y, z, yaw, n, o, p, hs, H, d, L, vine, gate }) {
      const M = at(x, y, z, yaw), T = (a, b, c, k = 0) => M.clone().multiply(at(a, b, c, k)), s = new THREE.Shape(), r = o / 2; s.moveTo(-L / 2, 0); s.lineTo(-L / 2, H); s.lineTo(L / 2, H); s.lineTo(L / 2, 0);
      for (let i = n - 1; i >= 0; i--) { const x0 = -L / 2 + p + i * (o + p); s.lineTo(x0 + o, 0); s.lineTo(x0 + o, hs); s.absarc(x0 + r, hs, r, 0, PI, false); s.lineTo(x0, 0); } s.closePath();
      put('stone', new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: LO ? 8 : 14 }).translate(0, 0, -d / 2), M, P.wall, 5); grad(B.stone, y, 3, .74);
      for (let i = 0; i <= n; i++) { const u = -L / 2 + p / 2 + i * (o + p); put('stone', box(p + .7, 1, d + .7, .18), T(u, .4, 0), P.trim, 5); put('stone', box(p + .55, .6, d + .55, .15), T(u, hs - .1, 0), P.trim, 5); shade(p + 3.4, d + 3.4, ...T(u, 0, 0).elements.slice(12, 15), yaw); }
      for (let i = 0; i < n; i++) { const c = -L / 2 + p + r + i * (o + p), a = new THREE.Shape(); a.absarc(0, 0, r + .85, 0, PI, false); a.absarc(0, 0, r, PI, 0, true); put('stone', new THREE.ExtrudeGeometry(a, { depth: d + .45, bevelEnabled: false, curveSegments: LO ? 9 : 14 }).translate(0, 0, -d / 2 - .22), T(c, hs, 0), P.trim, 5); }
      put('stone', box(L + 1, .9, d + .9, .2), T(0, H + .3, 0), P.trim, 5);
      if (gate) { const a = new THREE.Shape(); a.absarc(0, 0, L * .4, 0, PI, false); a.closePath(); put('stone', new THREE.ExtrudeGeometry(a, { depth: d * .8, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -d * .4), T(0, H + .7, 0), P.wall, 5); for (const [k, e] of [[1, .5], [.62, .35]]) { const b = new THREE.Shape(); b.absarc(0, 0, L * .4 * k, 0, PI, false); b.absarc(0, 0, L * .4 * k - 1, PI, 0, true); put('stone', new THREE.ExtrudeGeometry(b, { depth: d * .8 + e, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -(d * .8 + e) / 2), T(0, H + .7, 0), P.trim, 5); } }
      else { const w = L * (n > 1 ? .16 : .55); for (const u of n > 1 ? [-L / 2 + w / 2 + .2, L / 2 - w / 2 - .2] : [0]) put('stone', box(w, 1.3, d + .3, .24), T(u, H + 1.35, 0), P.wall, 5); }
      if (vine !== undefined) { const R = seed(vine * 977 + (x * 3 | 0) + 5), V = u => { const m = LO ? 15 : 24; for (let i = 0; i < m; i++) { const f = i / m, sd = R() < .62 ? 1 : -1, b = (.62 - f * .22) * (.75 + R() * .5); put('leaf', new THREE.SphereGeometry(b, 6, 4).scale(1, 1.15, .45).rotateX(-.35 * sd).rotateZ((R() - .5) * 1.4), T(u + (R() - .5) * (2.7 - f * 1.5), H + .9 - f * 4.6, sd * (d / 2 + .32)), P.bush[R() < .5 ? 0 : 1], 3, .82 + R() * .25); } }; V(-L / 2 + p * .5); if (n > 1) V(L / 2 - p * .5 - (R() < .5 ? o + p : 0)); }
    },
    oak({ x, y, z, s }) {
      flora.tree(Math.abs(x * 3 + z | 0), x, y, z, s); shade(5 * s, 5 * s, x, y, z);
    },
    pine({ x, y, z, s }) {
      put('paint', new THREE.CylinderGeometry(.4 * s, .55 * s, 2.4 * s, 8), at(x, y + 1.1 * s, z), '#8a5a3c', 0); const n = LO ? 9 : 12, star = (r, h, k) => { const g = new THREE.ConeGeometry(r, h, n * 2, 1, false), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { const a = Math.atan2(p.getZ(i), p.getX(i)), q = 1 + Math.cos(a * n) * .11 * k; p.setXYZ(i, p.getX(i) * q, p.getY(i) - Math.cos(a * n) * .16 * s, p.getZ(i) * q); } g.computeVertexNormals(); return g; };
      [[2.9, 3.4, 3], [2.35, 3.1, 4.9], [1.75, 2.8, 6.7], [1.1, 2.3, 8.4]].forEach(([r, h, b], i) => { put('leaf', star(r * s, h * s, 1), at(x, y + b * s, z, i), ['#3d8f4d', '#469a55', '#3d8f4d', '#4ba45b'][i], 3); grad(B.leaf, y + (b - h / 2) * s, h * s, .6); put('cap', star(r * .74 * s, h * .66 * s, 1.6), at(x, y + (b + h * .2) * s, z, i), '#fff', 9); }); shade(6.4 * s, 6.4 * s, x, y, z); put('cap', mound(3.4 * s, .4, 3.4 * s), at(x, y, z), '#fff', 9);
    },
    bush({ x, y, z, s }) { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, k = i & 1; put('leaf', new THREE.ConeGeometry(.42 * s, 2.1 * s, 4).scale(1, 1, .45).translate(0, 1.0 * s, 0).rotateX(k ? .95 : .45), at(x, y - .1, z, a), P.bush[k], 3); } grad(B.leaf, y, 1.2, .7); shade(3.4 * s, 3.4 * s, x, y, z); },
    /** Cancha: franjas de césped cortado, líneas y áreas con el color de cada equipo. */
    field() { /* la cancha se pinta sobre la propia hierba: ver turf.js */ },
    goal({ x, s, F }) {
      const c = TEAM[s > 0 ? 1 : 0], bx = x + s * F.gd, w = F.gw + .5, H = F.gh + .5, tube = (a, b, r, k) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); put('gloss', new THREE.CylinderGeometry(r, r, l, LO ? 10 : 16), new THREE.Matrix4().compose(A.addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)), k, 0); };
      for (const k of [-1, 1]) { tube([x, 0, k * w], [x, H + .55, k * w], .6, '#ffffff'); tube([x, 1.2, k * w], [x, 3, k * w], .66, c); tube([x, 6.6, k * w], [x, 8.4, k * w], .66, c); tube([bx, 0, k * w], [bx, H, k * w], .28, c); tube([x, H, k * w], [bx, H, k * w], .28, c); tube([x, .2, k * w], [bx, .2, k * w], .28, c); } tube([x, H, -w - .5], [x, H, w + .5], .6, '#ffffff'); tube([bx, H, -w], [bx, H, w], .28, c); for (const z of [-7, 0, 7]) tube([x, H, z - 1.4], [x, H, z + 1.4], .66, c);
for (const k of [-1, 1]) { put('gloss', new THREE.SphereGeometry(.6, LO ? 10 : 16, LO ? 8 : 12), at(x, H, k * w), '#ffffff', 0); put('gloss', new THREE.SphereGeometry(.28, 8, 6), at(bx, H, k * w), c, 0); put('gloss', new THREE.CylinderGeometry(.82, .95, .22, LO ? 12 : 20), at(x, .11, k * w), '#c9ced2', 0); }
    },
    flag({ x, y, z, s }) { const c = TEAM[s > 0 ? 1 : 0]; put('paint', new THREE.CylinderGeometry(.14, .18, 5.6, 8), at(x, y + 2.8, z), '#fff6e2', 0); put('paint', new THREE.BoxGeometry(3, 1.7, .1), at(x - s * 1.6, y + 4.6, z), c, 0); put('paint', new THREE.BoxGeometry(3.02, .5, .13), at(x - s * 1.6, y + 4.6, z), '#ffffff', 0); },
    fall({ x, y, z, w, h, yaw }) { const r = seed(5); for (let i = 0; i < 4; i++) { const hh = h * (.8 + r() * .3); put('ice', box(w / 4 + .3, hh, 2.6, .5), at(x + Math.cos(yaw) * (i - 1.5) * w / 4, y + hh / 2 - .2, z - Math.sin(yaw) * (i - 1.5) * w / 4 + r() * .6, yaw), i & 1 ? '#7fe3ea' : '#5bd0dd', 6); } put('cap', mound(w * 1.25, 1.2, 4.6), at(x, y + h - .4, z, yaw), '#fff', 9); },
  };
  if (farm) Object.assign(make, farmMake({ B, prep, put, box, at, shade, grad, mound, LO }));
  { const H = { B, P, prep, put, box, at, shade, grad, mound, LO, flora, q, map }; if (costa) { costaPrepara(H); Object.assign(make, costaMake(H)); } if (cumbre) { cumbrePrepara(H); Object.assign(make, cumbreMake(H, { ...make, caja: box })); } if (propio) { propio[1](H); Object.assign(make, propio[2](H, { ...make, caja: box, chunk: (...a) => chunk(...a, r0) })); } }
  if (map.race) Object.assign(make, pistaMake({ B, P, put, box, at, shade, grad, mound, LO, map }));
  for (const d of map.decor) make[d.kind](d);
  B.grass = []; // el césped de estas arenas va en `top`
  // ---------- Matas o copos: un solo dibujo ----------
  const st = stone(), nv = k => new V2(k, k), T = snow ? snowTile() : {};
  const out = { top: natural(worldMat({ ...(cumbre ? {} : T), vertexColors: true, roughness: 1, metalness: 0, normalScale: nv(snow ? .55 : .8) }), bk, snow && !cumbre ? { ao: true, snow: true, amt: 1 } : { ao: true, grass: 1, pitch: SUELOS[map.theme] || map.theme === 'pitch' }) };
  if (snow) out.cap = natural(worldMat({ map: T.map, normalMap: T.normalMap, vertexColors: true, roughness: 1, metalness: 0, normalScale: nv(.4) }), bk, { snow: true, amt: .6 });
  if (B.pave.length) out.pave = natural(worldMat({ ...paving(), vertexColors: true, roughness: 1, metalness: 0, normalScale: nv(.7) }), bk, { ao: true, amt: .7 });
  if (snow) out.ice = natural(worldMat({ ...iceTile(), vertexColors: true, roughness: .35, metalness: 0 }), bk, { ao: true, snow: true, amt: .5, ice: true });
  if (farm) Object.assign(out, farmMats(bk)); if (costa) Object.assign(out, costaMats(bk)); if (cumbre) Object.assign(out, cumbreMats(bk)); if (propio) Object.assign(out, propio[3](bk)); if (map.theme === 'fortaleza') valle(out.top); if (map.race) Object.assign(out, pistaMats(bk, map, q));
  void st; return out;
}
/** Nevada ligera: todo el movimiento ocurre en la GPU. Un dibujo, sin trabajo de CPU por copo. */
export class Snow {
  constructor(scene, q) {
    const n = [110, 200, 340, 600][q.id], g = new THREE.InstancedBufferGeometry(), r = seed(77); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('s', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, r), 4)); g.instanceCount = n;
    this.u = { t: { value: 0 }, c: { value: new THREE.Vector3() } }; this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: `attribute vec4 s; uniform float t; uniform vec3 c; varying vec2 u; varying float a; const float B=64.;
      void main(){ vec3 p=s.xyz*B; p.y-=t*(2.2+s.w*2.4); p.x+=t*1.1+sin(t*.7+s.w*40.)*1.3; p.z+=cos(t*.6+s.w*30.)*1.1; p=mod(p-c+B*.5,B)-B*.5+c; vec4 v=viewMatrix*vec4(p,1.); float d=-v.z; u=position.xy; a=smoothstep(3.,9.,d)*(1.-smoothstep(B*.32,B*.5,d)); v.xy+=position.xy*(.055+s.w*.075); gl_Position=projectionMatrix*v; }`, fragmentShader: 'varying vec2 u; varying float a; void main(){ float k=1.-smoothstep(.35,1.,length(u)); gl_FragColor=vec4(vec3(1.),k*a*.85); }' })); this.m.frustumCulled = false; this.m.renderOrder = 9; scene.add(this.m);
  }
  update(t, cam) { this.u.t.value = t; this.u.c.value.copy(cam.position); }
}
