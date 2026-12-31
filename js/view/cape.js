// Capas de tela: la capa del modelo cuelga de una red de 9 × 9 puntos con inercia, viento y roce del aire, como las banderas.
// La malla no se toca en la CPU: cada punto manda a la GPU su giro y posición, y el sombreador reparte los cuatro más cercanos.
// Solo decora: lee la postura del personaje y no devuelve nada a la física. Una partida mueve una sola capa (la del jugador).
import * as THREE from 'three';
export const NX = 9, NY = 9, N = NX * NY;
const cl = (v, a, b) => v < a ? a : v > b ? b : v, sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
/** Lectura en el sombreador: kb = (24, columna 0–255, fila 0–1). */
export const CAPE_GLSL = `uniform highp sampler2D ct; mat4 nudo(int i,int j){ vec4 x=texelFetch(ct,ivec2(i*3,j),0),y=texelFetch(ct,ivec2(i*3+1,j),0),z=texelFetch(ct,ivec2(i*3+2,j),0); return mat4(x.x,y.x,z.x,0.,x.y,y.y,z.y,0.,x.z,y.z,z.z,0.,x.w,y.w,z.w,1.); }
mat4 tela(vec2 g){ g*=vec2(${NX - 1}.,${NY - 1}.); vec2 c=min(floor(g),vec2(${NX - 2}.,${NY - 2}.)),f=g-c; int i=int(c.x),j=int(c.y); return (nudo(i,j)*(1.-f.x)+nudo(i+1,j)*f.x)*(1.-f.y)+(nudo(i,j+1)*(1.-f.x)+nudo(i+1,j+1)*f.x)*f.y; }\n`;
export const capeTex = () => { const t = new THREE.DataTexture(new Float32Array(NX * 3 * NY * 4), NX * 3, NY, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
/** Uniones: trama, diagonales y rigidez a dos puntos. */
const LINK = (() => { const L = [], id = (i, j) => j * NX + i, ad = (i, j, p, q, k) => { if (p >= 0 && p < NX && q < NY) L.push([id(i, j), id(p, q), k]); }; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { ad(i, j, i + 1, j, 1); ad(i, j, i, j + 1, 1); ad(i, j, i + 1, j + 1, .4); ad(i, j, i - 1, j + 1, .4); ad(i, j, i + 2, j, .15); ad(i, j, i, j + 2, .15); } return L; })();
const A = Uint8Array.from(LINK, l => l[0]), B = Uint8Array.from(LINK, l => l[1]), KS = Float32Array.from(LINK, l => l[2]);
/** Hueco entre la espalda y la mochila, en unidades del modelo: ancho, base y tope. */
const BAG = { x: .74, y0: 1.36, y1: 2.8 };

export class Cape {
  /** `d.p` = puntos de reposo en el sistema del cuerpo; `tex` = textura donde se escriben los nudos. */
  constructor(d, tex) {
    const P = this.p = Float32Array.from(d.p); this.tex = tex; this.x = new Float32Array(N * 3); this.o = new Float32Array(N * 3); this.v = new Float32Array(N * 3); this.r = new Float32Array(N * 3); this.t = 0; this.new = true; this.M = new THREE.Matrix4(); this.L = new THREE.Matrix4(); this.I = new THREE.Matrix4(); this.D = new THREE.Matrix4();
    this.len = Float32Array.from(LINK, ([a, b]) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]));
    this.K = new Float32Array(N); this.fix = new Uint8Array(N); this.F = new Float32Array(N * 9); const f = new Float32Array(9);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, mid = 1 - sm(.22, .36, Math.abs(i / (NX - 1) - .5)), v = j / (NY - 1); this.fix[k] = j < 2 ? 1 : 0; this.K[k] = THREE.MathUtils.lerp(230, 26, sm(.12, .72, v)) + mid * 420 * (1 - sm(.42, .66, v)); /* bajo la mochila la tela va sujeta */ this.frame(P, k, i, j, f); this.F.set(f, k * 9); }
  }
  /** Ejes de la tela en un punto: a lo ancho, hacia abajo y hacia fuera. */
  frame(X, k, i, j, f) {
    const l = (i ? k - 1 : k) * 3, r = (i + 1 < NX ? k + 1 : k) * 3, t = (j ? k - NX : k) * 3, b = (j + 1 < NY ? k + NX : k) * 3; let ax = X[r] - X[l], ay = X[r + 1] - X[l + 1], az = X[r + 2] - X[l + 2], bx = X[b] - X[t], by = X[b + 1] - X[t + 1], bz = X[b + 2] - X[t + 2]; let m = Math.hypot(ax, ay, az) || 1; ax /= m; ay /= m; az /= m;
    const d = ax * bx + ay * by + az * bz; bx -= ax * d; by -= ay * d; bz -= az * d; m = Math.hypot(bx, by, bz) || 1; bx /= m; by /= m; bz /= m; f[0] = ax; f[1] = ay; f[2] = az; f[3] = bx; f[4] = by; f[5] = bz; f[6] = ay * bz - az * by; f[7] = az * bx - ax * bz; f[8] = ax * by - ay * bx;
  }
  put(M, out) { const e = M.elements, P = this.p; for (let o = 0; o < N * 3; o += 3) { const x = P[o], y = P[o + 1], z = P[o + 2]; out[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; out[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; out[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; } }
  /** `T` = torso; `boots` = las dos botas; `air` = viento [x, z] en m/s; `g` = altura del suelo o -Infinity. */
  update(dt, T, boots, air, g) {
    const e = T.elements, s = Math.hypot(e[4], e[5], e[6]) || 1e-6, X = this.x, U = this.v, R = this.r, O = this.o; this.put(T, R); const c = NX * 4 * 3, far = Math.hypot(X[c] - R[c], X[c + 1] - R[c + 1], X[c + 2] - R[c + 2]);
    if (this.new || far > 2.2 || s < .02) { X.set(R); U.fill(0); this.new = false; this.L.copy(T); }
    if (dt > 0) {
      const n = Math.min(3, Math.ceil(dt / .0168)), h = Math.min(dt, .05) / n, L = this.L, f = this.f9 ||= new Float32Array(9), w = air || [2.4, 1.2];
      for (let st = 1; st <= n; st++) {
        const k = st / n; for (let q = 0; q < 16; q++) this.M.elements[q] = L.elements[q] + (e[q] - L.elements[q]) * k; this.put(this.M, R); this.t += h; const t = this.t, gu = .72 + .28 * Math.sin(t * 1.1) + .2 * Math.sin(t * 2.7), wx = w[0] * gu, wz = w[1] * gu, dmp = Math.exp(-3.2 * h);
        for (let a = 0; a < N; a++) {
          const o = a * 3; O[o] = X[o]; O[o + 1] = X[o + 1]; O[o + 2] = X[o + 2]; if (this.fix[a]) { X[o] = R[o]; X[o + 1] = R[o + 1]; X[o + 2] = R[o + 2]; continue; }
          const i = a % NX, j = a / NX | 0, v = j / (NY - 1); this.frame(X, a, i, j, f); const rx = wx - U[o], ry = -U[o + 1], rz = wz - U[o + 2], sp = Math.min(16, Math.hypot(rx, ry, rz)), dn = cl(f[6] * rx + f[7] * ry + f[8] * rz, -14, 14) * 1.15, fl = (Math.sin(t * (4.2 + sp * .55) - v * 5.2 + i * .75) + .5 * Math.sin(t * (6.8 + sp * .7) - v * 8 - i * 1.3)) * (.9 + sp * .42) * v, K = this.K[a];
          U[o] = (U[o] + ((R[o] - X[o]) * K + f[6] * (dn + fl) + rx * .55) * h) * dmp; U[o + 1] = (U[o + 1] + ((R[o + 1] - X[o + 1]) * K + f[7] * (dn + fl) + ry * .55) * h) * dmp; U[o + 2] = (U[o + 2] + ((R[o + 2] - X[o + 2]) * K + f[8] * (dn + fl) + rz * .55) * h) * dmp; X[o] += U[o] * h; X[o + 1] += U[o + 1] * h; X[o + 2] += U[o + 2] * h;
        }
        for (let it = 0; it < 3; it++) { for (let q = 0; q < A.length; q++) { const a = A[q], b = B[q], wa = 1 - this.fix[a], wb = 1 - this.fix[b], S = wa + wb; if (!S) continue; const p = a * 3, r = b * 3, x = X[r] - X[p], y = X[r + 1] - X[p + 1], z = X[r + 2] - X[p + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6, m = (l - this.len[q] * s) / l * KS[q] / S; if (wa) { X[p] += x * m; X[p + 1] += y * m; X[p + 2] += z * m; } if (wb) { X[r] -= x * m; X[r + 1] -= y * m; X[r + 2] -= z * m; } } this.hit(boots, g); }
        for (let o = 0; o < N * 3; o++) U[o] = cl((X[o] - O[o]) / h, -30, 30);
      } this.L.copy(T); this.write(X, s);
    } else { /* en pausa o en una foto la tela acompaña al cuerpo sin guardar nada */ const D = this.D.copy(this.L).invert().premultiply(T).elements, Y = this.y ||= new Float32Array(N * 3); for (let o = 0; o < N * 3; o += 3) { const x = X[o], y = X[o + 1], z = X[o + 2]; Y[o] = D[0] * x + D[4] * y + D[8] * z + D[12]; Y[o + 1] = D[1] * x + D[5] * y + D[9] * z + D[13]; Y[o + 2] = D[2] * x + D[6] * y + D[10] * z + D[14]; } this.write(Y, s); }
  }
  /** Capa recogida (sentado en el tanque): toda la tela en un punto, así no asoma por la carrocería. */
  recoge(p) { const d = this.tex.image.data; d.fill(0); for (let o = 0; o < d.length; o += 12) { d[o + 3] = p.x; d[o + 7] = p.y; d[o + 11] = p.z; } this.tex.needsUpdate = true; this.new = true; }
  /** La tela no entra en el cuerpo, la mochila, las botas ni el suelo. */
  hit(boots, g) {
    const e = this.M.elements, q = this.I.copy(this.M).invert().elements, X = this.x, P = this.p, L = this.bo ||= [[0, 0, 0], [0, 0, 0]]; /* botas en el sistema del cuerpo: empujan la tela hacia atrás */ boots.forEach((b, i) => { const c = b.elements, l = L[i], u = c[12], v = c[13], w = c[14]; l[0] = q[0] * u + q[4] * v + q[8] * w + q[12]; l[1] = q[1] * u + q[5] * v + q[9] * w + q[13]; l[2] = q[2] * u + q[6] * v + q[10] * w + q[14]; });
    for (let a = NX * 2; a < N; a++) {
      const o = a * 3, wx = X[o], wy = X[o + 1], wz = X[o + 2]; let x = q[0] * wx + q[4] * wy + q[8] * wz + q[12], y = q[1] * wx + q[5] * wy + q[9] * wz + q[13], z = q[2] * wx + q[6] * wy + q[10] * wz + q[14], mv = false;
      if (Math.abs(x) < BAG.x && y > BAG.y0 && y < BAG.y1) { if (P[o + 1] > BAG.y0 - .05) { const m = P[o + 2] - .02; if (z < m) { z = m; mv = true; } } else if (z < P[o + 2] + .1) { y = BAG.y0; mv = true; } }
      const l = x / 1.26; if (Math.abs(l) < 1 && y > .1 && y < 3) { const m = -.06 - (y < 1.5 ? .94 : .82) * Math.sqrt(1 - l * l); if (z > m) { z = m; mv = true; } } else if (z > .05 && Math.abs(x) < 1.9) { z = .05; mv = true; }
      if (a >= NX * 4) for (const b of L) { const dx = x - b[0], dy = y - b[1], q2 = .94 - dx * dx - dy * dy; if (q2 > 0) { const m = b[2] - Math.sqrt(q2); if (z > m) { z += (m - z) * .6; mv = true; } } }
      if (mv) { X[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; X[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; X[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
      if (X[o + 1] < g) X[o + 1] = g;
    }
  }
  /** Giro y posición de cada nudo: lleva la malla de reposo a su sitio en el mundo. */
  write(X, s) {
    const T = this.tex.image.data, P = this.p, F = this.F, f = this.g9 ||= new Float32Array(9); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i, o = k * 3, q = k * 9; this.frame(X, k, i, j, f); const d = (j * NX * 3 + i * 3) * 4; for (let r = 0; r < 3; r++) { const a = (f[r] * F[q] + f[3 + r] * F[q + 3] + f[6 + r] * F[q + 6]) * s, b = (f[r] * F[q + 1] + f[3 + r] * F[q + 4] + f[6 + r] * F[q + 7]) * s, c = (f[r] * F[q + 2] + f[3 + r] * F[q + 5] + f[6 + r] * F[q + 8]) * s, m = d + r * 4; T[m] = a; T[m + 1] = b; T[m + 2] = c; T[m + 3] = X[o + r] - a * P[o] - b * P[o + 1] - c * P[o + 2]; }
    } this.tex.needsUpdate = true;
  }
}
