// Banderas de tela: una malla pequeña por bandera con gravedad, viento e inercia, sujeta a un mástil flexible.
// Solo decoran: leen la posición de tanques y soldados y no devuelven nada a la física. Todas salen en una orden de dibujo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FLAGS } from '../career.js';
const NX = 10, NY = 6, N = NX * NY, MAX = 8, V = () => new THREE.Vector3(), cl = (v, a, b) => v < a ? a : v > b ? b : v, UP = new THREE.Vector3(0, 1, 0);
// Medidas en metros a escala 1. Tanque: esquina trasera de la cubierta. Soldado: mochila (ver Squad.pose).
const SIZE = { tank: { pole: 2.2, h: .98, r: .036 }, sol: { pole: 1.04, h: .4, r: .015 } }, AREA = 1.5, BASE = new THREE.Vector3(-.98, 1.54, -1.52), PIE = BASE.clone(); /* pie del mástil: cada modelo completo trae el suyo */
/** Uniones de la tela: trama, diagonales y un poco de rigidez a lo largo. */
const LINK = (() => { const L = [], id = (i, j) => j * NX + i; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { if (i + 1 < NX) L.push([id(i, j), id(i + 1, j), 1, 0, 1]); if (j + 1 < NY) L.push([id(i, j), id(i, j + 1), 0, 1, 1]); if (i + 1 < NX && j + 1 < NY) { L.push([id(i, j), id(i + 1, j + 1), 1, 1, .5]); L.push([id(i + 1, j), id(i, j + 1), 1, 1, .5]); } if (i + 2 < NX) L.push([id(i, j), id(i + 2, j), 2, 0, .18]); } return L; })();
const A = Int32Array.from(LINK, l => l[0]), B = Int32Array.from(LINK, l => l[1]), DX = Float32Array.from(LINK, l => l[2]), DY = Float32Array.from(LINK, l => l[3]), KS = Float32Array.from(LINK, l => l[4]);

export class Flags {
  constructor(scene, q, img) {
    const tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = q.lo ? 2 : 4; tex.needsUpdate = true; const pole = this.pole = mergeGeometries([new THREE.CylinderGeometry(1, 1.25, 1, 7, 1).translate(0, .5, 0), new THREE.SphereGeometry(1, 8, 6), new THREE.CylinderGeometry(2.1, 2.9, 1, 8, 1).translate(0, .5, 0)].map(g => g.toNonIndexed())), P = this.pn = pole.attributes.position.count, nb = [new THREE.CylinderGeometry(1, 1.25, 1, 7, 1), new THREE.SphereGeometry(1, 8, 6)].map(g => g.index.count); this.part = Uint8Array.from({ length: P }, (_, i) => i < nb[0] ? 0 : i < nb[0] + nb[1] ? 1 : 2);
    this.S = N + P; const g = this.geo = new THREE.BufferGeometry(), idx = []; this.pos = new THREE.BufferAttribute(new Float32Array(MAX * this.S * 3), 3).setUsage(THREE.DynamicDrawUsage); this.nor = new THREE.BufferAttribute(new Float32Array(MAX * this.S * 3), 3).setUsage(THREE.DynamicDrawUsage); this.uv = new THREE.BufferAttribute(new Float32Array(MAX * this.S * 2), 2).setUsage(THREE.DynamicDrawUsage);
    for (let f = 0; f < MAX; f++) { const o = f * this.S; for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = o + j * NX + i; idx.push(a, a + NX, a + 1, a + 1, a + NX, a + NX + 1); } for (let i = 0; i < P; i++) idx.push(o + N + i); }
    this.per = idx.length / MAX; g.setIndex(idx); g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('uv', this.uv); g.setDrawRange(0, 0); this.mat = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: .85, metalness: 0, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .1 }); this.tex = tex;
    const m = this.m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; m.castShadow = q.dyn > 0; m.receiveShadow = true; m.visible = false; m.userData.dyn = true; m.customDepthMaterial = this.dep = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); scene.add(m); this.it = q.lo ? 3 : 4; this.F = new Map(); this.t = 0; this.v = V(); this.w = V(); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion();
  }
  clear() { this.F.clear(); this.m.visible = false; }
  /** Bandera nueva o que cambió de portador: nace extendida hacia atrás, sin tirones. */
  spawn(id, own, kind, ix) { const f = { own, kind, ix, x: new Float32Array(N * 3), p: new Float32Array(N * 3), v: new Float32Array(N * 3), b: V(), u: V(), b0: V(), u0: V(), lx: 0, lz: 0, vx: 0, vz: 0, ov: V(), ob: V(), s: 1, fresh: true, seed: id * 1.7 }; this.F.set(id, f); return f; }
  /** `tanks` son las vistas de tanque y `squad` la de soldados. */
  update(dt, tanks, squad, cam) {
    this.t += dt; let n = 0; for (const tv of tanks) {
      const t = tv.t; if (!t.flag || n >= MAX) continue; let kind = null, own = null, a = null; if (t.alive && tv.g.visible) { kind = 'tank'; own = t; } else if (t.sol && (a = squad.A.get(t.sol)) && a.fb && (t.sol.alive || a.d && a.d.t > 0)) { kind = 'sol'; own = t.sol; } if (!kind) { this.F.delete(t.id); continue; }
      let f = this.F.get(t.id); if (!f || f.own !== own || f.ix !== t.flag) f = this.spawn(t.id, own, kind, t.flag); if (kind === 'tank') { tv.hull.updateWorldMatrix(true, false); const M = tv.hull.matrixWorld, e = M.elements, mt = tv.I?.mastil; mt ? PIE.set(mt[0], mt[1], mt[2]) : PIE.copy(BASE); f.b.copy(PIE).applyMatrix4(M); f.s = Math.hypot(e[4], e[5], e[6]); f.u.set(e[4], e[5], e[6]).normalize(); this.lean(f, M, tv.tur.rotation.y, dt, tv.I?.aparta); this.w.set(-e[8], -e[9], -e[10]).normalize(); } else { f.b.copy(a.fb); f.u.copy(a.fu); f.s = a.fs; this.w.copy(a.fz); }
      if (own.main && cam.near2) { f.fresh = true; continue; } this.sim(f, dt); this.write(f, n++);
    }
    this.m.visible = n > 0; this.geo.setDrawRange(0, n * this.per); if (n) for (const a of [this.pos, this.nor, this.uv]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * this.S * a.itemSize); a.needsUpdate = true; }
  }
  /** Mástil con muelle: cede con los frenazos y se aparta si el cañón le pasa por encima. */
  lean(f, M, tur, dt, A) {
    if (dt <= 0) return this.tilt(f, M); const v = this.v.copy(f.b).sub(f.ob).divideScalar(dt), ax = cl((v.x - f.ov.x) / dt, -90, 90), az = cl((v.z - f.ov.z) / dt, -90, 90), e = M.elements, k = f.fresh ? 0 : .0042; f.ov.copy(v); f.ob.copy(f.b);
    let tx = -(ax * e[0] + az * e[2]) * k, tz = -(ax * e[8] + az * e[10]) * k; const at = Math.atan2(PIE.x, PIE.z), rel = Math.atan2(Math.sin(at - tur), Math.cos(at - tur)), lat = Math.sin(rel) * 1.93; if (Math.cos(rel) > 0 && Math.abs(lat) < .62) { const s = (lat < 0 ? -1 : 1) * cl((.62 - Math.abs(lat)) / .42, 0, 1) * 1.05; tx += Math.cos(at) * s; tz -= Math.sin(at) * s; } if (A) { /* tanques temáticos: el mástil se aparta cuando pasa la cola */ const n = A.length, g = ((tur / 6.2831853 % 1) + 1) % 1 * n, i = g | 0, s = A[i % n] + (A[(i + 1) % n] - A[i % n]) * (g - i); tx += Math.sin(at) * s; tz += Math.cos(at) * s; }
    const h = Math.min(dt, .05) / 2; for (let i = 0; i < 2; i++) { f.vx += ((tx - f.lx) * 190 - f.vx * 13) * h; f.vz += ((tz - f.lz) * 190 - f.vz * 13) * h; f.lx = cl(f.lx + f.vx * h, -1.2, 1.2); f.lz = cl(f.lz + f.vz * h, -1.2, 1.2); } this.tilt(f, M);
  }
  tilt(f, M) { const e = M.elements, q = 1 / f.s; f.u.x += (e[0] * f.lx + e[8] * f.lz) * q; f.u.y += (e[1] * f.lx + e[9] * f.lz) * q; f.u.z += (e[2] * f.lx + e[10] * f.lz) * q; f.u.normalize(); }
  sim(f, dt) {
    const Z = SIZE[f.kind], C = FLAGS[f.ix], H = Math.sqrt(Z.h * Z.h * AREA / C.r) * f.s, W = H * C.r, L = Z.pole * f.s, dx = W / (NX - 1), dy = H / (NY - 1), X = f.x, P = f.p, U = f.v, D = Math.hypot(dx, dy); f.H = H; f.L = L; const pin = (b, u, j, k) => { const h = L - .03 * f.s - j * dy; return k === 0 ? b.x + u.x * h : k === 1 ? b.y + u.y * h : b.z + u.z * h; };
    if (f.fresh || f.b0.distanceToSquared(f.b) > (f.kind === 'tank' ? 16 : 9)) { f.fresh = false; f.b0.copy(f.b); f.u0.copy(f.u); f.lx = f.lz = f.vx = f.vz = 0; const w = this.w; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const o = (j * NX + i) * 3, s = Math.sin(i * .8 + j * .2) * dx * .35; X[o] = pin(f.b, f.u, j, 0) + (w.x * i * .93) * dx + w.z * s; X[o + 1] = pin(f.b, f.u, j, 1) + w.y * i * dx - i * dx * .12; X[o + 2] = pin(f.b, f.u, j, 2) + (w.z * i * .93) * dx - w.x * s; U[o] = U[o + 1] = U[o + 2] = 0; } }
    if (dt > 0) {
      const n = Math.min(3, Math.ceil(dt / .0168)), h = Math.min(dt, .05) / n, light = f.kind === 'sol' ? 1.35 : 1, b = this.v, u = this.w; for (let st = 1; st <= n; st++) {
        const k = st / n, T = this.t + st * h, gu = .72 + .28 * Math.sin(T * 1.1 + f.seed) + .2 * Math.sin(T * 2.7 + f.seed * 2), A0 = this.air, wx = A0 ? A0[0] * gu : 3.4 * gu, wz = A0 ? A0[1] * gu : 2.0 * gu + 1.1 * Math.sin(T * .8 + f.seed), dmp = Math.exp(-1.5 * h); b.lerpVectors(f.b0, f.b, k); u.lerpVectors(f.u0, f.u, k).normalize();
        for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
          const o = (j * NX + i) * 3; P[o] = X[o]; P[o + 1] = X[o + 1]; P[o + 2] = X[o + 2]; if (!i) { X[o] = pin(b, u, j, 0); X[o + 1] = pin(b, u, j, 1); X[o + 2] = pin(b, u, j, 2); continue; }
          // Empuje del aire sobre la cara de la tela: viento menos la velocidad de cada punto
          const l = o - 3, r = i + 1 < NX ? o + 3 : o, t = j ? o - NX * 3 : o, d = j + 1 < NY ? o + NX * 3 : o, ax = X[r] - X[l], ay = X[r + 1] - X[l + 1], az = X[r + 2] - X[l + 2], bx = X[d] - X[t], by = X[d + 1] - X[t + 1], bz = X[d + 2] - X[t + 2]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const m = Math.hypot(nx, ny, nz) || 1; nx /= m; ny /= m; nz /= m;
          const ph = T * 7.5 - i * .95 + j * .35 + f.seed, rx = wx + Math.sin(ph) * .9 - U[o], ry = .25 * Math.sin(ph * .7) - U[o + 1], rz = wz + Math.cos(ph * 1.1) * .9 - U[o + 2], sp = Math.hypot(rx, ry, rz), dn = (nx * rx + ny * ry + nz * rz) * 5.2 * light, dt1 = .85 * light, fl = Math.sin(T * (9 + Math.min(sp, 16) * .9) - i * 1.05 + f.seed) * Math.min(sp, 20) * 1.15;
          let gx = nx * (dn + fl) + rx * dt1, gy = ny * (dn + fl) + ry * dt1 - 9.8, gz = nz * (dn + fl) + rz * dt1; const q = Math.hypot(gx, gy, gz), lim = 170; if (q > lim) { gx *= lim / q; gy *= lim / q; gz *= lim / q; } U[o] = (U[o] + gx * h) * dmp; U[o + 1] = (U[o + 1] + gy * h) * dmp; U[o + 2] = (U[o + 2] + gz * h) * dmp; X[o] += U[o] * h; X[o + 1] += U[o + 1] * h; X[o + 2] += U[o + 2] * h;
        }
        for (let it = 0; it < this.it; it++) for (let c = 0; c < A.length; c++) { const a = A[c] * 3, e = B[c] * 3, R = DX[c] && DY[c] ? D : DX[c] * dx + DY[c] * dy, x = X[e] - X[a], y = X[e + 1] - X[a + 1], z = X[e + 2] - X[a + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6, wa = A[c] % NX ? 1 : 0, wb = B[c] % NX ? 1 : 0, s = wa + wb; if (!s || DX[c] === 2 && l > R) continue; const k = (l - R) / l * KS[c] / s; if (wa) { X[a] += x * k; X[a + 1] += y * k; X[a + 2] += z * k; } if (wb) { X[e] -= x * k; X[e + 1] -= y * k; X[e + 2] -= z * k; } }
        // Tope de estiramiento: por rápido que vaya el portador, la tela no se alarga
        for (let j = 0; j < NY; j++) { const p = j * NX * 3; for (let i = 1; i < NX; i++) { const o = p + i * 3, x = X[o] - X[p], y = X[o + 1] - X[p + 1], z = X[o + 2] - X[p + 2], l = Math.hypot(x, y, z), R = i * dx * 1.015; if (l > R) { const k = R / l; X[o] = X[p] + x * k; X[o + 1] = X[p + 1] + y * k; X[o + 2] = X[p + 2] + z * k; } } }
        for (let o = 0; o < N * 3; o++) U[o] = cl((X[o] - P[o]) / h, -75, 75);
      }
    } f.b0.copy(f.b); f.u0.copy(f.u);
  }
  /** Copia tela y mástil a los búferes. */
  write(f, n) {
    const o = n * this.S, X = f.x, p = this.pos.array, q = this.nor.array, t = this.uv.array, c = f.ix - 1, u0 = (c % 2) * .5, v0 = 1 - (c >> 1) * .32, e = .003; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i, a = k * 3, d = (o + k) * 3, l = i ? a - 3 : a, r = i + 1 < NX ? a + 3 : a, m = j ? a - NX * 3 : a, b = j + 1 < NY ? a + NX * 3 : a, ax = X[r] - X[l], ay = X[r + 1] - X[l + 1], az = X[r + 2] - X[l + 2], bx = X[b] - X[m], by = X[b + 1] - X[m + 1], bz = X[b + 2] - X[m + 2], x = by * az - bz * ay, y = bz * ax - bx * az, z = bx * ay - by * ax, L = Math.hypot(x, y, z) || 1; p[d] = X[a]; p[d + 1] = X[a + 1]; p[d + 2] = X[a + 2]; q[d] = x / L; q[d + 1] = y / L; q[d + 2] = z / L; const w = (o + k) * 2; t[w] = u0 + e + (.5 - 2 * e) * i / (NX - 1); t[w + 1] = v0 - e - (.32 - 2 * e) * j / (NY - 1);
    }
    const Z = SIZE[f.kind], R = Z.r * f.s, v = this.v, G = this.pole.attributes.position, H = this.pole.attributes.normal; this.Q.setFromUnitVectors(UP, f.u); for (let i = 0; i < this.pn; i++) { const k = this.part[i], d = (o + N + i) * 3; v.fromBufferAttribute(G, i); if (k === 0) v.set(v.x * R, v.y * f.L, v.z * R); else if (k === 1) v.set(v.x * R * 1.9, v.y * R * 1.9 + f.L, v.z * R * 1.9); else v.set(v.x * R, v.y * R * 4, v.z * R); v.applyQuaternion(this.Q).add(f.b); p[d] = v.x; p[d + 1] = v.y; p[d + 2] = v.z; v.fromBufferAttribute(H, i).applyQuaternion(this.Q); q[d] = v.x; q[d + 1] = v.y; q[d + 2] = v.z; const w = (o + N + i) * 2; t[w] = .5; t[w + 1] = .018; }
  }
  dispose() { this.m.removeFromParent(); this.geo.dispose(); this.pole.dispose(); this.mat.dispose(); this.dep.dispose(); this.tex.dispose(); }
}
