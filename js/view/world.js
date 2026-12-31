// Convierte los datos del mapa en geometría. Todo se fusiona por material para gastar pocos draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { arenaFloor, grassTile, stone, rockTile, contact, srnd } from './tex.js';
import { weld, sectors, tiles, sortHerds, Herd, thin, Far } from './geo.js';
import { bakeGround, natural, worldMat, setLite, NUBES } from './light.js';
import { plant, meadow } from './grass.js';
import { Lawn, Nets } from './turf.js';
import { Prado } from './prado.js';
import { dress, PAL, lip } from './theme.js';
import { cliff, circle, Flora, EARTH, chisel } from './terrain.js';
import { FarmLife } from './farm.js';
import { Costa } from './costa.js';
import { Cumbre } from './cumbre.js';
import { Ardiente } from './ardiente.js';
import { Cristal } from './cristal.js';
import { Fortaleza } from './fortaleza.js';
import { Pista3D } from './pista.js';
/** Lo que da vida a cada lugar: agua, lava, teleféricos, géiseres, placas… */
const LUGARES = { costa: Costa, cumbre: Cumbre, ardiente: Ardiente, cristal: Cristal, fortaleza: Fortaleza };
/** En la costa los cojines del vacío son flotadores a franjas con su aro de espuma. */
function flotador(R, L, prep, lo) { const g = new THREE.TorusGeometry(R - .15, .78, lo ? 7 : 12, lo ? 24 : 48).rotateX(Math.PI / 2).translate(0, -.72, 0), p = prep(g, null, '#ffffff'), c = p.attributes.color, q = p.attributes.position, K = new THREE.Color('#ff5f45'); for (let i = 0; i < c.count; i++) { const t = i - i % 3, a = Math.atan2(q.getZ(t) + q.getZ(t + 1) + q.getZ(t + 2), q.getX(t) + q.getX(t + 1) + q.getX(t + 2)); if (((a / 6.2832 * 12 + 24) | 0) & 1) { const k = c.getX(i); c.setXYZ(i, K.r * k, K.g * k, K.b * k); } } return [...L, p, prep(new THREE.RingGeometry(R + .35, R + 1.25, lo ? 24 : 40).rotateX(-Math.PI / 2).translate(0, -1.27, 0), null, '#f4fbfb')]; }
const V = THREE.Vector3, M4 = THREE.Matrix4, up = new V(0, 1, 0);
const pM = new M4(), pV = new V(), pS = new V(), pQ = new THREE.Quaternion();
export const at = (x, y, z, yaw = 0, s = 1) => new M4().compose(new V(x, y, z), new THREE.Quaternion().setFromAxisAngle(up, yaw), s.isVector3 ? s : new V(s, s, s));
/** Normaliza geometría: sin índice, con color y UV en metros. */
export function prep(g, m, color = '#fff', k = 1, uv = 0) {
  g = g.index ? g.toNonIndexed() : g.clone(); if (m) g.applyMatrix4(m);
  const n = g.attributes.position.count, c = new THREE.Color(color).multiplyScalar(k), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const d = 1 - .42 * Math.max(0, -g.attributes.normal.getY(i)); a[i * 3] = c.r * d; a[i * 3 + 1] = c.g * d; a[i * 3 + 2] = c.b * d; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (uv) { const p = g.attributes.position, q = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < n; i++) { const t = i - i % 3, X = Math.abs(q.getX(t) + q.getX(t + 1) + q.getX(t + 2)) / 3, Y = Math.abs(q.getY(t) + q.getY(t + 1) + q.getY(t + 2)) / 3, Z = Math.abs(q.getZ(t) + q.getZ(t + 1) + q.getZ(t + 2)) / 3; /* una sola proyección por triángulo */ if (Y > .6) u.setXY(i, p.getX(i) / uv, p.getZ(i) / uv); else if (X > Z) u.setXY(i, p.getZ(i) / uv, p.getY(i) / uv); else u.setXY(i, p.getX(i) / uv, p.getY(i) / uv); } }
  for (const key of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(key)) g.deleteAttribute(key); return g;
}
/** Losa redondeada que sigue la pendiente del sólido. */
function slabGeo(s, h, r, seg, grow = 0) {
  const g = new RoundedBoxGeometry(s.hw * 2 + grow, h, s.hl * 2 / Math.cos(Math.atan(s.k)) * 1 + grow, seg, r), p = g.attributes.position, c = Math.cos(Math.atan(s.k));
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i) * c; p.setZ(i, z); p.setY(i, p.getY(i) - h / 2 + s.y0 + s.k * (z + s.hl)); } g.computeVertexNormals(); return g;
}
function wedge(s, inset) { const g = new THREE.BoxGeometry(s.hw * 2 - inset, 1, s.hl * 2 - inset), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, Math.max(s.bottom, s.y0 + s.k * (p.getZ(i) + s.hl) - .25)); else p.setY(i, s.bottom); const q = g.toNonIndexed(); q.computeVertexNormals(); return q; }
/** Oscurece hacia la base: oclusión de contacto en las piezas apoyadas. */
const grad = (L, y0, h, k) => { const g = L[L.length - 1], p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) { const u = Math.max(0, Math.min(1, (p.getY(i) - y0) / h)), v = k + (1 - k) * u; c.setXYZ(i, c.getX(i) * v, c.getY(i) * v, c.getZ(i) * v); } };
const C0 = { stone: '#e5cfa2', stone2: '#d5ba8a', white: '#f8eeda', coral: '#ff7f66', sky: '#4fb0e8', sun: '#ffc94d', leaf: [['#6fa83c', '#86bd49', '#5b9235'], ['#5d9a40', '#74ad4e', '#4d8538'], ['#8bb243', '#a2c552', '#769c39']], wood: '#b98a5e' };
export function buildWorld(scene, map, q, r = null) {
  const C = map.theme ? { ...C0, ...PAL[map.theme].pads } : C0; setLite(q.lite, q.id); const G = new THREE.Group(); scene.add(G); const hi = q.tier > 0, sg = q.tier > 1 ? 4 : q.lo ? 2 : 3, LO = q.lo;
  const B = { stone: [], paint: [], rock: [], grass: [], leaf: [], ao: [] }, tufts = plant(map, q), bk = bakeGround(map, q.tier > 1 ? (map.free ? 1024 : 768) : map.free && !LO ? 768 : 512, tufts), flora = new Flora(q, bk), rk = (x, z, r, y, T, sd, st = 1.15, m) => B.rock.push(cliff(circle(x, z, r, LO ? st * 1.5 : st), { y, depth: T, cx: x, cz: z, pal: EARTH.donut, lo: LO, sd, m })), put = (k, ...a) => B[k].push(prep(...a)), RB = (w, h, l, r = .15) => new RoundedBoxGeometry(w, h, l, sg, Math.min(r, w / 2.1, h / 2.1, l / 2.1));
  const cyl = (a, b, h, n = 40) => new THREE.CylinderGeometry(a, b, h, LO ? Math.min(n, 28) : n), torus = (r, t, n = 56) => new THREE.TorusGeometry(r, t, t < .1 ? 5 : LO ? 7 : 10, LO ? n * .6 | 0 : n * .85 | 0).rotateX(Math.PI / 2);
  const shade = (w, l, x, y, z, yaw = 0) => y > .5 && put('ao', new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), at(x, y + .03, z, yaw));
  const lathe = (pts, n = 48) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), LO ? Math.min(n, map.free ? 20 : 32) : n);
  /** Cojín redondo: borde blanco grueso y centro de color mate. */
  const cushion = (r, c) => [prep(torus(r - .2, .24), null, C.white), prep(cyl(r - .22, r - .22, .16), at(0, .04, 0), c), prep(torus(r * .55, .05), at(0, .12, 0), C.white), prep(cyl(r * .2, r * .2, .05, 28), at(0, .13, 0), C.white)];
  const orbits = [], paint = natural(worldMat({ vertexColors: true, roughness: .88, metalness: 0 }), bk, { amt: 0 });
  const kinds = {}, mover = (k, r0, geos, s, y, yaw = 0) => { const T = kinds[k] ||= { r0, geos: geos(r0), L: [] }; T.L.push({ s, y, yaw, z: s.rOut / r0, k: 0, i: T.L.length }); };

  for (const s of map.solids) switch (s.style) {
    case 'ring': {
      const g = new THREE.RingGeometry(s.rIn, s.rOut, 240, LO ? 4 : 7).rotateX(-Math.PI / 2), p = g.attributes.position, u = g.attributes.uv, seg = 241, J = s.rOut / 74;
      for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); u.setXY(i, (i % seg) / 240 * 20, (r - s.rIn) / (s.rOut - s.rIn)); }
      const mesh = new THREE.Mesh(g, natural(worldMat({ ...arenaFloor(hi, q.id === 1), roughness: 1, metalness: 0, normalScale: new THREE.Vector2(.9, .9) }), bk, { ao: true, grass: 2, gloss: .65 })); for (const q of sectors(g.toNonIndexed(), 8)) { const o = new THREE.Mesh(weld(q), mesh.material); o.receiveShadow = true; o.position.y = s.y; o.userData.k = 'ring'; G.add(o); }
      // Labio de césped redondeado y panza de piedra lisa
      for (const [r, inner] of [[s.rOut, false], [s.rIn, true]]) { lip((g, m, c, uv) => put('grass', g, m, c, 1, uv), circle(0, 0, r, LO ? 1.9 : 1.2, inner), s.y, 1.25, inner ? 5 : 2); B.rock.push(cliff(circle(0, 0, r, LO ? 1.9 : 1.25, inner), { y: s.y, depth: inner ? 21 : 25, belly: (s.rOut - s.rIn) / 2 + .5, pal: EARTH.donut, lo: LO, sd: inner ? 11 : 4 })); }
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + srnd() * .4, r = 58 + srnd() * 16; rk(Math.cos(a) * r, Math.sin(a) * r, 7 + srnd() * 4, s.y - 15, 15 + srnd() * 7, 20 + i, 2.2); } break; } // rocas que cuelgan de la panza
    case 'island': {
      put('grass', new THREE.CircleGeometry(s.rOut, LO ? 40 : 64).rotateX(-Math.PI / 2), at(s.x, s.y, s.z), '#fff', 1, 9); lip((g, m, c, uv) => put('grass', g, m, c, 1, uv), circle(s.x, s.z, s.rOut, LO ? 1.5 : 1), s.y, 1.15, s.x * 3 + s.z);
      put('stone', cyl(s.rOut * .52, s.rOut * .52, .08, 48), at(s.x, s.y + .0, s.z), C.stone, 1, 7); rk(s.x, s.z, s.rOut, s.y, s.rOut * 1.5, 31 + (s.x * 7 + s.z * 3 | 0)); { const a = s.x + s.z; rk(s.x + Math.cos(a) * s.rOut * .42, s.z + Math.sin(a) * s.rOut * .42, s.rOut * .48, s.y - s.rOut * .5, s.rOut * .95, 77 + (s.x | 0), 1.6); } break; }
    case 'elastic': { mover('elastic', s.rOut, r => [...cushion(r, C.sun), prep(cyl(r - .35, r * .72, .8), at(0, -.55, 0), C.stone2)], s, s.y - .1); rk(s.x, s.z, s.rOut * .8, s.y - .5, 5.6, 9 + (s.x | 0), 1.2, 6); break; }
    case 'tramp': case 'launch': {
      const L = s.launch; put('stone', RB(1, 1, 1, .1), at(s.x, -50, s.z)); B.stone.pop(); put('stone', lathe([[0, 0], [s.rOut + .55, 0], [s.rOut + .5, .16], [s.rOut + .3, .28], [0, .3]]), at(s.x, s.bottom, s.z), C.stone2, 1, 5); shade(s.rOut * 3.1, s.rOut * 3.1, s.x, s.bottom, s.z);
      const k = s.style; mover(L && k === 'tramp' ? 'vuelta' : k, s.rOut, r => { const g = cushion(r, L ? (map.theme && k !== 'launch' ? C.coral : C.sky) : C.coral).slice(0, L ? 2 : 4); if (map.theme) g.push(prep(torus(r * .72, .07), at(0, .12, 0), C.white)); if (L) { const sh = new THREE.Shape([[-.34, -.75], [.34, -.75], [.34, .55], [1.05, .55], [0, 1.85], [-1.05, .55], [-.34, .55]].map(p => new THREE.Vector2(...p))); g.push(prep(new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, .17, -.5), null, C.white)); } return g; }, s, s.y - .06, L ? Math.atan2(L.x, L.z) : 0); break; }
    case 'orbit': orbits.push({ s, k: 0 }); break; // se dibujan todos juntos, más abajo
    case 'bridge': {
      const m = at(s.x, 0, s.z, s.yaw); put('stone', slabGeo(s, .9, .3, sg), m, C.stone, 1, 7);
      for (const e of [-1, 1]) put('stone', slabGeo({ ...s, hw: .2, y0: s.y0 + .16 }, .5, .18, sg).translate(e * (s.hw - .12), 0, 0), m, C.white, 1, 7); break; }
    case 'ramp': { const m = at(s.x, 0, s.z, s.yaw); put('stone', wedge(s, .12), m, C.stone2, 1, 7); grad(B.stone, 0, 2.4, .62); put('stone', slabGeo(s, .55, .22, sg), m, C.stone, 1, 7); shade(s.hw * 2 + 3, s.hl * 2 + 2.4, s.x, 0, s.z, s.yaw); break; }
    case 'slab': { const m = at(s.x, 0, s.z, s.yaw); put('stone', slabGeo({ ...s, y0: s.y - .3 }, .8, .3, sg), m, C.stone2, 1, 7); put('grass', slabGeo(s, .5, .24, sg, .12), m, '#fff', 1, 9); shade(s.hw * 2.6, s.hl * 2.6, s.x, 0, s.z, s.yaw); break; }
    case 'wall': {
      const h = s.y - s.bottom, W = s.hw * 2, L = s.hl * 2, tall = h > 2; put('stone', RB(W, h, L, .34), at(s.x, s.bottom + h / 2, s.z, s.yaw), tall ? C.stone : C.white, 1, 7); grad(B.stone, s.bottom, h, .6); if (tall) put('grass', RB(W + .16, .5, L + .16, .24), at(s.x, s.y - .22, s.z, s.yaw), '#fff', 1, 9); shade(W + 2.2, L + 2.2, s.x, s.bottom, s.z, s.yaw); break; }
    case 'pillar': put('stone', lathe([[s.rOut * 1.35, 0], [s.rOut * 1.3, .3], [s.rOut, .7], [s.rOut * .92, s.y * .5], [s.rOut, s.y - .5], [s.rOut * 1.3, s.y]], 28), at(s.x, 0, s.z), C.stone, 1, 7); grad(B.stone, 0, 2, .62); shade(s.rOut * 5, s.rOut * 5, s.x, 0, s.z); break;
    case 'rail': put('stone', RB(.62, 1.1, s.hl * 2 - .15, .28), at(s.x, .5, s.z, s.yaw), C.white, 1, 7); grad(B.stone, 0, .9, .66); shade(2.2, s.hl * 2 + 1.4, s.x, 0, s.z, s.yaw); break;
    case 'bumper': { const h = s.y - s.bottom; put('stone', lathe([[s.rOut * 1.12, 0], [s.rOut * 1.05, h * .2], [s.rOut * .72, h * .3], [s.rOut * .72, h * .7]], 40), at(s.x, s.bottom, s.z), C.stone2, 1, 7); grad(B.stone, s.bottom, h * .3, .66); shade(s.rOut * 3.6, s.rOut * 3.6, s.x, s.bottom, s.z);
      mover('bumper', s.rOut, r => [prep(new THREE.SphereGeometry(r, LO ? 24 : 40, LO ? 14 : 24).scale(1, .5, 1), null, C.coral), prep(torus(r * .97, .13), null, C.white), prep(new THREE.SphereGeometry(r * .74, LO ? 22 : 32, LO ? 9 : 14, 0, 6.2832, 0, Math.PI / 2).scale(1, .55, 1), at(0, r * .3, 0), C.white)], s, s.bottom + h * .55); break; }
    case 'tree': { flora.tree(Math.abs(s.x * 7 + s.z * 13 | 0), s.x, s.bottom, s.z, .6); break; }
  }
  let tops = null; if (map.decor) tops = dress(map, q, { B, prep, at, grad, G, bk, C, flora });
  // Pocas islas lejanas, sencillas: dan escala sin competir con la arena
  for (let i = 0; i < (map.free ? 0 : 8); i++) { const a = i / 8 * 6.283 + srnd() * .4, R = 275 + srnd() * 260, y = -34 + srnd() * 78, r = 13 + srnd() * 17, x = Math.cos(a) * R, z = Math.sin(a) * R; rk(x, z, r, y, r * 1.7, 50 + i, 4, 6); put('grass', new THREE.CircleGeometry(r, 36).rotateX(-Math.PI / 2), at(x, y, z), '#fff', 1, 24); lip((g, m, c, uv) => put('grass', g, m, c, 1, uv), circle(x, z, r, 3), y, 2.2, i); if (i % 2) for (const [k, d] of [[1.5, .2], [1.1, -.4]]) flora.tree(i + (d > 0), x + r * d, y, z, k, true); }

  const st = stone(), snowy = map.theme === 'peaks' || map.theme === 'cumbre', gt = snowy ? { normalMap: st.normalMap } : grassTile(), nv = k => new THREE.Vector2(k, k), mats = {
    stone: natural(worldMat({ ...st, vertexColors: true, roughness: 1, metalness: 0, normalScale: nv(.95) }), bk, { gloss: .7 }), paint,
    rock: natural(worldMat({ ...rockTile(), vertexColors: true, roughness: 1, metalness: 0, normalScale: nv(1.5) }), bk, { amt: 1.5 }),
    grass: natural(worldMat({ ...(snowy ? gt : {}), vertexColors: true, roughness: 1, metalness: 0, normalScale: nv(.8) }), bk, snowy ? { snow: true } : { grass: 1 }),
    gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: 0, envMapIntensity: 1 }),
    leaf: natural(worldMat({ normalMap: gt.normalMap, vertexColors: true, roughness: 1, metalness: 0, normalScale: nv(1.1) }), bk, { amt: .6 }),
    ao: new THREE.MeshBasicMaterial({ map: contact(snowy ? [74, 104, 150] : map.theme === 'costa' ? [112, 74, 38] : map.theme === 'ardiente' ? [46, 22, 30] : map.theme === 'cristal' || map.theme === 'fortaleza' ? [58, 74, 150] : undefined), transparent: true, opacity: .55, depthWrite: false }),
  };
  if (tops) Object.assign(mats, tops);
  if (!q.id && map.lim) for (const k in mats) if (mats[k]?.normalMap) mats[k].normalMap = null; /* Zona de Combate en Bajo: sin el relieve fino de yeso, teja y madera, el pueblo pesa como una carrera */
  /* de lejos el relieve fino no se distingue: roca y piedra se pintan sin mapa de normales */ const lejos = q.fine ? {} : { rock: natural(worldMat({ map: mats.rock.map, vertexColors: true, roughness: 1, metalness: 0 }), bk, { amt: 1.5 }), stone: natural(worldMat({ map: mats.stone.map, vertexColors: true, roughness: 1, metalness: 0 }), bk, { gloss: .7 }) };
  const far = new Far([30, 42, 58, 105][q.id]), CELDA = { rock: 1.9, stone: .6, grass: .9, leaf: .9, cap: 1.1, top: 1.1, paint: .8 };
  for (const k in B) if (B[k]?.length) for (const g of (map.free ? tiles(mergeGeometries(B[k]), k === 'ao' ? 1 : map.far) : sectors(mergeGeometries(B[k]), k === 'ao' ? 1 : 8))) { const m = new THREE.Mesh(weld(g), mats[k]); m.userData.k = k; m.receiveShadow = m.castShadow = k !== 'ao'; if (k === 'ice' || k === 'top' || k === 'tierra') m.castShadow = k === 'top'; if (k === 'pista' || k === 'turbo') { m.castShadow = false; if (k === 'pista') m.userData.k = 'tierra'; /* el prado la trata como un camino */ } if (k === 'ao') m.renderOrder = 1; else if (map.free) m.renderOrder = { tierra: 0, pista: -3, turbo: -2, ice: -6, pave: -6, top: -5, stone: -4, cap: -3, leaf: -3, paint: -3 }[k] || -1; if (map.theme === 'fortaleza' && k !== 'ao') m.renderOrder = { stone: -9, gema: -8, rock: -7, paint: -6, pave: -5, top: -4, leaf: -3 }[k] ?? -3; if (map.theme === 'villa' && k !== 'ao') m.renderOrder = { yeso: -9, teja: -8, stone: -7, madera: -6, gloss: -6, paint: -5, heno: -5, top: -4, pave: -4, leaf: -3, tierra: 0 }[k] ?? -3; /* en un pueblo tapan las paredes: van antes que el suelo */ G.add(m); if (CELDA[k]) far.add(m, CELDA[k], k === 'rock', lejos[k]); } // primero lo que tapa: la roca oculta ya no se pinta

  // Cojines, lanzaderas y topes: un dibujo por tipo. Solo se actualizan mientras rebotan
  const RH = [30, 42, 60, 95][q.id]; const groups = Object.entries(kinds).map(([k, T]) => { const m = new THREE.InstancedMesh(weld(mergeGeometries(T.geos)), paint, T.L.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; G.add(m); let hd = null; const set = p => { const e = p.k; pM.compose(pV.set(p.s.x, p.y + (k === 'bumper' ? 0 : e * .35), p.s.z), pQ.setFromAxisAngle(up, p.yaw), k === 'bumper' ? pS.set(p.z * (1 + e * .45), p.z * (1 - e * .15), p.z * (1 + e * .45)) : pS.setScalar(p.z)); if (hd) hd.move(p.i, pM); else m.setMatrixAt(p.i, pM); }; T.L.forEach(set); hd = new Herd(m, thin(m.geometry, 22), RH); flora.herds.push(hd); return { L: T.L, m, set, on: false }; });
  // Cojines del vacío: una sola malla instanciada
  const OR = 5.5, og = weld(mergeGeometries(map.theme === 'costa' ? flotador(OR, cushion(OR, C.coral), prep, LO) : [...cushion(OR, C.coral), prep(cyl(OR - .3, OR * .55, .9), at(0, -.55, 0), C.stone2), cliff(circle(0, 0, OR * .66, 1.5, false, 12), { y: -.3, depth: 5, cx: 0, cz: 0, pal: snowy ? EARTH.peaks : map.vents || map.placas ? EARTH[map.theme] : EARTH.donut, lo: true, sd: 6, m: 5 })])), om = new THREE.InstancedMesh(og, paint, Math.max(1, orbits.length)), oM = new THREE.Matrix4(); om.count = orbits.length; om.receiveShadow = true; om.frustumCulled = false; om.instanceMatrix.setUsage(THREE.DynamicDrawUsage); G.add(om); const oh = orbits.length ? new Herd(om, thin(og, 22), RH) : null; if (oh) flora.herds.push(oh);

  const soc = !!map.soccer, nets = soc ? new Nets(G, LO) : null; const wind = { value: 0 }; if (tufts.length) meadow(G, tufts, wind, map); flora.build(G, tufts, map, wind); const farm = map.theme === 'farm' ? new FarmLife(G, map, q, mats) : null, lugar = LUGARES[map.theme] ? new LUGARES[map.theme](G, map, q, bk, wind) : null, pista = map.race ? new Pista3D(G, map, q, mats, prep, flora.herds, C) : null; let gust = 0;
  /* briznas junto a la cámara: en la cancha, las de corte a franjas; en las demás arenas con hierba, el prado que sigue el terreno */ const lawn = !q.blades ? null : soc ? new Lawn(scene, q, bk, null, map.ext, { costa: 'arena', cumbre: 'nieve' }[map.theme]) : r && !snowy ? new Prado(scene, q, bk, r, G, map, wind) : null;
  return { G, nets, lawn, farm, lugar, pista, mar: lugar?.mar ? lugar.y : undefined, update(t, match, dt = 0, cam) {
    lugar?.update(t, dt, match, cam); pista?.update(t, dt, match);
    if (farm) { const k = match.storm?.k || 0; gust += dt * (1 + k * 2.4); farm.update(dt, k, match, cam); } wind.value = farm ? gust : t; NUBES.value = t * .0016; nets?.update(t, dt, match.ball); if (lawn && cam) lawn.update(t, cam, match);
    orbits.forEach((o, i) => { const m = match.world.movers[i], z = m.rOut / OR; o.k *= .9; oh.move(i, oM.makeScale(z, z, z).setPosition(m.x, m.y - .06 + Math.sin(o.k * 9) * o.k, m.z)); });
    for (const g of groups) if (g.on) { g.on = false; for (const p of g.L) if (p.k) { p.k = p.k < .004 ? 0 : p.k * .91; g.set(p); g.on ||= p.k > 0; } }
    if (cam) { sortHerds(flora.herds, cam); far.sort(cam); }
  }, kick(s) { const f = (a) => a.find(p => p.s.style === s.style && (s.orbit ? p.s.orbit.a === s.orbit.a && p.s.orbit.r === s.orbit.r : p.s.x === s.x && p.s.z === s.z)); if (s.orbit) { const o = f(orbits); if (o) o.k = 1; } else for (const g of groups) { const p = f(g.L); if (p) { p.k = 1; g.on = true; } } } };
}
