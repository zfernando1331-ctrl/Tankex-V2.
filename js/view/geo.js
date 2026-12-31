// Utilidades de geometría para gastar menos GPU sin cambiar cómo se ve nada.
import * as THREE from 'three';
/** Une vértices idénticos (posición, normal, uv, color): la GPU procesa cada uno una sola vez. */
export function weld(g) {
  if (g.index) return g; const A = Object.entries(g.attributes), n = g.attributes.position.count, Q = { position: 2e3, normal: 500, uv: 2e3, color: 500 }, W = A.reduce((s, [, a]) => s + a.itemSize, 0), q = new Int32Array(n * W); let o = 0;
  for (const [k, a] of A) { const s = a.itemSize, m = Q[k] || 1e3, v = a.array; for (let i = 0; i < n; i++) for (let j = 0; j < s; j++) q[i * W + o + j] = Math.round(v[i * s + j] * m); o += s; }
  let cap = 1; while (cap < n * 2) cap <<= 1; const T = new Int32Array(cap).fill(-1), idx = new Uint32Array(n), src = new Uint32Array(n); let c = 0;
  for (let i = 0; i < n; i++) { let h = 2166136261; for (let j = 0; j < W; j++) { h = Math.imul(h ^ q[i * W + j], 16777619); h ^= h >>> 13; } h = (h >>> 0) & (cap - 1); for (;;) { const e = T[h]; if (e < 0) { T[h] = c; src[c] = i; idx[i] = c++; break; } const b = src[e] * W, a = i * W; let j = 0; while (j < W && q[a + j] === q[b + j]) j++; if (j === W) { idx[i] = e; break; } h = (h + 1) & (cap - 1); } }
  const r = new THREE.BufferGeometry(); for (const [k, a] of A) { const s = a.itemSize, v = new Float32Array(c * s); for (let i = 0; i < c; i++) for (let j = 0; j < s; j++) v[i * s + j] = a.array[src[i] * s + j]; r.setAttribute(k, new THREE.BufferAttribute(v, s)); }
  r.setIndex(new THREE.BufferAttribute(c < 65536 ? new Uint16Array(idx) : idx, 1)); return r;
}
/** Parte una malla en porciones de pastel alrededor del centro, para no dibujar lo que queda a tu espalda. */
export function sectors(g, n) {
  const p = g.attributes.position.array, t = p.length / 9, S = Array.from({ length: n + 1 }, () => []); for (let i = 0; i < t; i++) { const k = i * 9, x = (p[k] + p[k + 3] + p[k + 6]) / 3, z = (p[k + 2] + p[k + 5] + p[k + 8]) / 3; S[Math.hypot(x, z) < 26 ? n : Math.min(n - 1, (Math.atan2(z, x) / 6.283186 + .5) * n | 0)].push(i); }
  return S.filter(L => L.length).map(L => { const r = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) { const s = a.itemSize * 3, v = new Float32Array(L.length * s); L.forEach((i, j) => v.set(a.array.subarray(i * s, i * s + s), j * s)); r.setAttribute(k, new THREE.BufferAttribute(v, a.itemSize)); } return r; });
}
/** Para arenas anchas: reparte la malla en una cuadrícula de 3 x 3 y descarta lo que no se ve. */
export function tiles(g, far) {
  if (far === 1) return [g]; const p = g.attributes.position.array, t = p.length / 9, S = {}, c = v => v < -far * .3 ? 0 : v > far * .3 ? 2 : 1;
  for (let i = 0; i < t; i++) { const k = i * 9, q = c((p[k] + p[k + 3] + p[k + 6]) / 3) * 3 + c((p[k + 2] + p[k + 5] + p[k + 8]) / 3); (S[q] ||= []).push(i); }
  return Object.values(S).map(L => { const r = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) { const s = a.itemSize * 3, v = new Float32Array(L.length * s); L.forEach((i, j) => v.set(a.array.subarray(i * s, i * s + s), j * s)); r.setAttribute(k, new THREE.BufferAttribute(v, a.itemSize)); } return r; });
}

/** Versión ligera para verse de lejos: junta los vértices que caen en la misma celda y tira los triángulos que se aplastan.
 *  No mezcla piezas distintas (máscaras, huesos) ni colores alejados. n = celdas a lo ancho. */
export function thin(g, n) {
  g = g.index ? g : weld(g); g.computeBoundingBox(); const A = Object.entries(g.attributes).filter(([, a]) => !a.isInstancedBufferAttribute), P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, m = g.attributes.m, b = g.boundingBox, d = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) / n || 1, K = new Map(), to = new Uint32Array(P.count), first = [], sum = [];
  for (let i = 0; i < P.count; i++) {
    let k = `${Math.floor((P.getX(i) - b.min.x) / d)},${Math.floor((P.getY(i) - b.min.y) / d)},${Math.floor((P.getZ(i) - b.min.z) / d)}`; if (C) k += `|${Math.round(C.getX(i) * 2.5)}${Math.round(C.getY(i) * 2.5)}${Math.round(C.getZ(i) * 2.5)}`; if (m) k += `|${m.getX(i).toFixed(1)},${m.getY(i).toFixed(1)},${m.getZ(i).toFixed(1)},${m.getW(i).toFixed(1)}`;
    let j = K.get(k); if (j === undefined) { K.set(k, j = first.length); first.push(i); sum.push([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); } to[i] = j; const s = sum[j]; s[0]++; s[1] += P.getX(i); s[2] += P.getY(i); s[3] += P.getZ(i); s[4] += N.getX(i); s[5] += N.getY(i); s[6] += N.getZ(i); if (C) { s[7] += C.getX(i); s[8] += C.getY(i); s[9] += C.getZ(i); }
  }
  const I = g.index.array, idx = [], seen = new Set(); for (let i = 0; i < I.length; i += 3) { const x = to[I[i]], y = to[I[i + 1]], z = to[I[i + 2]]; if (x === y || y === z || x === z) continue; const q = [x, y, z].sort((p, o) => p - o).join(); if (seen.has(q)) continue; seen.add(q); idx.push(x, y, z); }
  const o = new THREE.BufferGeometry(); for (const [k, a] of A) { const z = a.itemSize, v = new Float32Array(first.length * z); first.forEach((i, j) => { for (let e = 0; e < z; e++) v[j * z + e] = a.array[i * z + e]; }); o.setAttribute(k, new THREE.BufferAttribute(v, z)); }
  sum.forEach((s, j) => { const l = Math.hypot(s[4], s[5], s[6]); o.attributes.position.setXYZ(j, s[1] / s[0], s[2] / s[0], s[3] / s[0]); if (l > .05) o.attributes.normal.setXYZ(j, s[4] / l, s[5] / l, s[6] / l); if (C) o.attributes.color.setXYZ(j, s[7] / s[0], s[8] / s[0], s[9] / s[0]); }); o.setIndex(idx); return o;
}
const F = new THREE.Frustum(), O = new THREE.Matrix4(), SP = new THREE.Sphere();
/** Manada: reparte las copias de un modelo entre su versión completa (cerca), la ligera (lejos) y nada (fuera de cámara).
 *  Solo toca la memoria de la GPU cuando alguien cambia de grupo; un margen evita que parpadee en la frontera. */
export class Herd {
  constructor(mesh, far, R) {
    this.a = mesh; this.R = R; const n = mesh.count; this.n = n; mesh.frustumCulled = false; const b = this.b = new THREE.InstancedMesh(far, mesh.material, n); b.receiveShadow = mesh.receiveShadow; b.frustumCulled = false; b.count = 0; b.visible = false; mesh.geometry.computeBoundingSphere(); const s = mesh.geometry.boundingSphere;
    this.M = mesh.instanceMatrix.array.slice(); this.C = mesh.instanceColor?.array.slice(); if (this.C) b.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); this.S = Array.from({ length: n }, (_, i) => new THREE.Sphere().copy(s).applyMatrix4(O.fromArray(this.M, i * 16))); this.g = new Uint8Array(n).fill(9); (mesh.parent || {}).add?.(b);
  }
  /** Cambia el sitio de una copia (objetos que se mueven o rebotan). */
  move(i, m) { m.toArray(this.M, i * 16); this.S[i].copy(this.a.geometry.boundingSphere).applyMatrix4(m); this.ch = true; }
  /** Llamar con F ya puesto en la cámara. */
  sort(c, z) {
    let ch = this.ch; this.ch = false; for (let i = 0; i < this.n; i++) { const s = this.S[i], d = (Math.hypot(s.center.x - c.x, s.center.y - c.y, s.center.z - c.z) - s.radius) / z, o = this.g[i]; SP.copy(s).radius += 1.5; const g = !F.intersectsSphere(SP) ? 2 : d < this.R + (o === 0 ? 3 : 0) ? 0 : 1; if (g !== o) { this.g[i] = g; ch = true; } } if (!ch) return;
    const N = [0, 0], T = [this.a, this.b]; for (let i = 0; i < this.n; i++) { const g = this.g[i]; if (g > 1) continue; const j = N[g]++, t = T[g]; for (let k = 0; k < 16; k++) t.instanceMatrix.array[j * 16 + k] = this.M[i * 16 + k]; if (this.C) for (let k = 0; k < 3; k++) t.instanceColor.array[j * 3 + k] = this.C[i * 3 + k]; }
    T.forEach((t, g) => { t.count = N[g]; t.visible = N[g] > 0; t.instanceMatrix.needsUpdate = true; if (t.instanceColor) t.instanceColor.needsUpdate = true; });
  }
}
export function sortHerds(L, cam) { if (!L.length) return; F.setFromProjectionMatrix(O.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const h of L) h.sort(cam.position, cam.zoom2 || 1); }

/** Malla que solo existe para la sombra: en la pasada normal dibuja cero copias. Permite dar sombra con el modelo ligero y enseñar el fino. */
export function shadowOnly(o) {
  const c = o.isInstancedMesh ? o : null; o.castShadow = true; o.receiveShadow = true; /* igual que el modelo visible: si difieren, three reevalúa el programa en cada fotograma */ let n = 0;
  o.setCount = k => { n = k; o.visible = k > 0; }; const put = k => { if (c) c.count = k; else o.geometry.instanceCount = k; };
  o.onBeforeShadow = () => put(o.warm ? 1 : n); o.onBeforeRender = () => put(0); return o;
}
/** Versión lejana de una pieza del escenario: junta los vértices de cada celda de `d` metros. La posición sale solo de la celda (sin grietas);
 *  normal, color y dibujo se separan por cara, para que la textura no se deforme. */
export function lite(g, d, round) {
  g = g.index ? g : weld(g); const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color, n = P.count, K = new Map(), A = new Map(), cell = new Int32Array(n), to = new Int32Array(n), S = [], Q = [], h = (a, b, c) => (a + 2048) + (b + 2048) * 4096 + (c + 2048) * 16777216;
  /* Los bordes abiertos no se tocan: así la porción vecina, cerca o lejos, sigue encajando sin rendijas */
  const I = g.index.array, W = new Map(), pt = new Int32Array(n), pq = v => Math.round(v * 256) + 131072; for (let i = 0; i < n; i++) { const k = `${pq(P.getX(i))},${pq(P.getY(i))},${pq(P.getZ(i))}`; let c = W.get(k); if (c === undefined) W.set(k, c = W.size); pt[i] = c; }
  const nw = W.size, E = new Map(), open = new Uint8Array(nw), ek = (a, b) => a < b ? a * nw + b : b * nw + a; for (let i = 0; i < I.length; i += 3) for (let e = 0; e < 3; e++) { const k = ek(pt[I[i + e]], pt[I[i + (e + 1) % 3]]); E.set(k, (E.get(k) || 0) + 1); } for (const [k, c] of E) if (c === 1) { open[Math.floor(k / nw)] = 1; open[k % nw] = 1; }
  for (let i = 0; i < n; i++) { const k = open[pt[i]] || N.getY(i) > .86 /* los suelos tampoco: llevan pintura encima */ ? -1 - pt[i] : h(Math.floor(P.getX(i) / d), Math.floor(P.getY(i) / d), Math.floor(P.getZ(i) / d)); let c = K.get(k); if (c === undefined) { K.set(k, c = S.length / 4); S.push(0, 0, 0, 0); } cell[i] = c; S[c * 4] += P.getX(i); S[c * 4 + 1] += P.getY(i); S[c * 4 + 2] += P.getZ(i); S[c * 4 + 3]++;
    const x = N.getX(i), y = N.getY(i), z = N.getZ(i), ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), f = round ? (y > .55 ? 0 : 1) : ay > .6 ? (y > 0 ? 0 : 1) : ax > az ? (x > 0 ? 2 : 3) : z > 0 ? 4 : 5, u = U ? Math.round(U.getX(i) / 3) & 31 : 0, q = C ? Math.round(C.getX(i) * 2) & 3 : 0, a = c * 1024 + f * 128 + u * 4 + q; let j = A.get(a); if (j === undefined) { A.set(a, j = Q.length); Q.push([0, 0, 0, 0, 0, 0, 0, 0, 0, c]); } to[i] = j; const t = Q[j]; t[0]++; t[1] += x; t[2] += y; t[3] += z; if (U) { t[4] += U.getX(i); t[5] += U.getY(i); } if (C) { t[6] += C.getX(i); t[7] += C.getY(i); t[8] += C.getZ(i); } }
  const nc = S.length / 4, idx = [], seen = new Set(); for (let i = 0; i < I.length; i += 3) { const a = cell[I[i]], b = cell[I[i + 1]], c = cell[I[i + 2]]; if (a === b || b === c || a === c) continue; const m = Math.min(a, b, c), M = Math.max(a, b, c), mid = a + b + c - m - M, turn = (a === m ? b === mid : b === m ? c === mid : a === mid) ? 1 : 0, k = ((m * nc + mid) * nc + M) * 2 + turn; if (seen.has(k)) continue; seen.add(k); idx.push(to[I[i]], to[I[i + 1]], to[I[i + 2]]); }
  const o = new THREE.BufferGeometry(), m = Q.length, p = new Float32Array(m * 3), nn = new Float32Array(m * 3), uv = new Float32Array(m * 2), cc = new Float32Array(m * 3); Q.forEach((t, j) => { const c = t[9] * 4, k = S[c + 3], l = Math.hypot(t[1], t[2], t[3]) || 1; for (let e = 0; e < 3; e++) { p[j * 3 + e] = S[c + e] / k; nn[j * 3 + e] = t[1 + e] / l; cc[j * 3 + e] = t[6 + e] / t[0]; } uv[j * 2] = t[4] / t[0]; uv[j * 2 + 1] = t[5] / t[0]; });
  o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); if (U) o.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (C) o.setAttribute('color', new THREE.BufferAttribute(cc, 3)); o.setIndex(new THREE.BufferAttribute(m < 65536 ? new Uint16Array(idx) : new Uint32Array(idx), 1)); return o;
}
/** Escenario por distancia: cada porción enseña su versión completa cerca y la ligera a partir de R metros. */
export class Far {
  constructor(R) { this.R = R; this.L = []; }
  add(m, d, round, mat) { const t = m.geometry.index.count / 3; if (t < 500) return; const g = lite(m.geometry, d, round); if (g.index.count / 3 > t * .7) { g.dispose(); return; } const f = new THREE.Mesh(g, mat || m.material); f.renderOrder = m.renderOrder; f.receiveShadow = true; f.visible = false; f.position.copy(m.position); m.parent.add(f); m.geometry.computeBoundingBox(); this.L.push({ m, f, b: m.geometry.boundingBox.clone().translate(m.position), g: 0 }); }
  sort(cam) { const z = cam.zoom2 || 1; for (const o of this.L) { const d = o.b.distanceToPoint(cam.position) / z, g = d > this.R + (o.g ? -4 : 4) ? 1 : 0; if (g !== o.g) { o.g = g; o.m.visible = !g; o.f.visible = !!g; } } }
}
