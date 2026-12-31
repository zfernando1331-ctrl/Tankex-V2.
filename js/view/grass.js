// Matas de césped: macollos agrupados junto a rocas, muros, árboles y bordes. Solo decoran: no chocan ni tapan la vista.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { probe } from '../core/physics.js';
import { FIELD } from '../core/maps.js';
import { srnd } from './tex.js';
import { worldMat } from './light.js';
const NEAR = ['boulder', 'trunk', 'post', 'block', 'rail', 'tree', 'pillar'], GROUND = ['deck', 'rock', 'island', 'ring', 'orbit', 'elastic', 'skin', 'edge', 'net'], P = {};
/** Decide dónde va cada mata. Devuelve [{x, y, z, s, a, c}]. */
export function plant(map, q) {
  if (map.theme === 'peaks') return []; const N = [170, 340, 560, 850][q.id], T = [], ob = map.solids.filter(s => !GROUND.includes(s.style)), near = map.solids.filter(s => NEAR.includes(s.style) && s.t !== 'poly'), decks = map.free ? map.solids.filter(s => s.style === 'deck') : [], pave = (map.decor || []).filter(d => d.kind === 'pave' || d.kind === 'campo'), roads = (map.decor || []).filter(d => ['camino', 'pista', 'senda'].includes(d.kind)), soccer = map.soccer, isles = map.free ? [] : map.solids.filter(s => s.style === 'island');
  const area = decks.map(s => s.br * s.br), sum = area.reduce((a, b) => a + b, 0), pick = () => { let r = srnd() * sum, i = 0; while ((r -= area[i]) > 0 && i < area.length - 1) i++; return decks[i]; };
  /** Altura del césped en un punto, o null si ahí no puede crecer. */
  const soil = (x, z, y) => {
    let g = null; if (map.free) { for (const s of decks) if ((y === undefined || Math.abs(s.y - y) < 1) && probe(s, x, z, P).d < -.7) g = s.y; } else { const r = Math.hypot(x, z); if (r < map.R.out - .8 && r > map.R.out - 14 || r > map.R.in + 1 && r < map.R.in + 14) g = 0; for (const s of isles) { const d = Math.hypot(s.x - x, s.z - z); if (d < s.rOut - .8 && d > s.rOut * .56 && (y === undefined || Math.abs(s.y - y) < 1)) g = s.y; } } if (g === null) return null;
    for (const d of pave) { const c = Math.cos(d.yaw), s = Math.sin(d.yaw), dx = x - d.x, dz = z - d.z; if (Math.abs(dx * c - dz * s) < d.w / 2 + .6 && Math.abs(dx * s + dz * c) < d.l / 2 + .6) return null; }
    for (const d of roads) for (let i = 0; i < d.P.length; i++) { const a = d.P[i], b = d.P[i + 1] || (d.closed ? d.P[0] : a), ex = b[0] - a[0], ez = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1))); if (Math.hypot(x - a[0] - ex * u, z - a[1] - ez * u) < d.w * .47) return null; }
    if (map.vents) for (const v of map.vents) if (Math.hypot(x - v.x, z - v.z) < v.r + 2.4) return null;
    if (map.cover) { const k = map.cover(x, z); if (k > (map.theme === 'cumbre' ? .62 : .92) && srnd() < (map.theme === 'cumbre' ? 1 : .86)) return null; } // en la arena o la nieve, solo alguna mata suelta junto a la hierba
    if (soccer && Math.abs(z) < FIELD.W + 1.2 && Math.abs(x) < FIELD.L + (Math.abs(z) < FIELD.gw + 2 ? FIELD.gd + 1 : 1.2)) return null;
    for (const s of ob) { if (Math.hypot(s.x - x, s.z - z) > s.br + 1.5) continue; const p = probe(s, x, z, P); if (p.d < (['launch', 'tramp', 'bumper', 'bridge', 'ramp', 'slab'].includes(s.style) ? 1.1 : .3) && p.bot < g + 2 && p.top > g - .5) return null; } return g;
  };
  for (let k = 0; T.length < N && k < N * 6; k++) {
    let x, z, y; const u = srnd(); if (u < .5 && near.length) { const s = near[srnd() * near.length | 0], a = srnd() * 6.283; let r = 0; x = s.x; z = s.z; while (probe(s, x, z, P).d < .45 + srnd() * .5 && r < 30) { r += .4; x = s.x + Math.cos(a) * r; z = s.z + Math.sin(a) * r; } y = map.free ? s.base : 0; }
    else if (map.free) { const s = pick(), L = s.loops[0]; if (u < .78) { const i = srnd() * L.length | 0, p = L[i], o = L[(i + 1) % L.length], t = srnd(), m = 1 - (1.4 + srnd() * 3) / s.br; x = s.x + (p[0] + (o[0] - p[0]) * t - s.x) * m; z = s.z + (p[1] + (o[1] - p[1]) * t - s.z) * m; } else { const a = srnd() * 6.283, r = Math.sqrt(srnd()) * s.br; x = s.x + Math.cos(a) * r; z = s.z + Math.sin(a) * r; } y = s.y; }
    else if (u > .86) { const s = isles[srnd() * isles.length | 0], a = srnd() * 6.283, r = s.rOut * (.62 + srnd() * .3); x = s.x + Math.cos(a) * r; z = s.z + Math.sin(a) * r; y = s.y; }
    else { const a = srnd() * 6.283, r = srnd() < .6 ? map.R.out - 1.5 - srnd() * 11 : map.R.in + 1.8 + srnd() * 11; x = Math.cos(a) * r; z = Math.sin(a) * r; y = 0; }
    const m = 2 + srnd() * 3 | 0; for (let i = 0; i < m && T.length < N; i++) { const X = x + (i ? (srnd() - .5) * 2.2 : 0), Z = z + (i ? (srnd() - .5) * 2.2 : 0), g = soil(X, Z, y); if (g !== null) T.push({ x: X, y: g, z: Z, s: (i ? .66 : 1) * (1.05 + srnd() * .7), a: srnd() * 6.283, c: srnd() * 5 | 0 }); }
  }
  return T;
}
/** Macollo de 7 hojas anchas que se curvan hacia fuera, oscuras en la base y claras en la punta. */
function tuft() {
  const L = [], lo = [.52, .66, .45], hi = [1.12, 1.1, .85]; for (let k = 0; k < 7; k++) {
    const a = k * 2.4, h = .62 + (k * 37 % 10) * .045, o = k ? .12 : 0, b = k ? .34 + (k % 3) * .1 : .08, w = .165, p = [], c = [], n = [], id = [0, 1, 2, 2, 1, 3, 2, 3, 4], u = []; const sa = Math.sin(a), ca = Math.cos(a);
    for (const [t, ww] of [[0, w * .75], [.5, w], [1, 0]]) for (const s of ww ? [-1, 1] : [0]) { const r = o + b * t * t; p.push(ca * r - sa * s * ww, h * (t - .12 * t * t), sa * r + ca * s * ww); n.push(ca * .3, .95, sa * .3); u.push(0, t * h); for (let i = 0; i < 3; i++) c.push(lo[i] + (hi[i] - lo[i]) * t); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(id); L.push(g);
  } return mergeGeometries(L);
}
export function meadow(G, T, wind, map) {
  const g = tuft(), mat = worldMat({ roughness: 1, metalness: 0, vertexColors: true, side: THREE.DoubleSide }), far = (map.far || 131) * .34, S = {}, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), K = new THREE.Vector3(), c = new THREE.Color(), tone = ['#6f9a45', '#84ae50', '#608a3c', '#96ba5a', '#557f37'];
  mat.onBeforeCompile = s => { s.uniforms.wt = wind; s.vertexShader = 'uniform float wt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 wp=instanceMatrix*vec4(0.,0.,0.,1.); transformed.x+=uv.y*uv.y*sin(wt*1.5+wp.x*.3+wp.z*.2)*.13;'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }; // las dos caras reciben la misma luz que el suelo
  for (const t of T) (S[[t.x, t.z].map(v => v < -far ? 0 : v > far ? 2 : 1).join('')] ||= []).push(t); // por zonas: lo que queda fuera de cámara no se dibuja
  for (const L of Object.values(S)) { const m = new THREE.InstancedMesh(g, mat, L.length); L.forEach((t, i) => { m.setMatrixAt(i, M.compose(V.set(t.x, t.y - .03, t.z), Q.setFromAxisAngle(U, t.a), K.set(t.s * 1.15, t.s, t.s * 1.15))); m.setColorAt(i, c.set(tone[t.c])); }); m.computeBoundingSphere(); m.receiveShadow = true; m.userData.flora = 1; G.add(m); }
}
