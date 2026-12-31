// Red de caminos para gente a pie: una malla de un metro con varios pisos, sacada sola de los sólidos del mapa. La usan los soldados de Zona de Combate.
import { probe } from './physics.js';
const S2 = Math.SQRT2;
export class Red {
  constructor(world, lim, alto = 7, fondo = -.1, saltos = []) {
    const W = this.W = world, NX = this.NX = Math.floor(lim.x * 2), NZ = this.NZ = Math.floor(lim.z * 2); this.x0 = -lim.x + .5; this.z0 = -lim.z + .5; this.C = new Array(NX * NZ); const X = [], Y = [], Z = [];
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = this.x0 + i, z = this.z0 + j, H = []; for (const s of W.near(x, z)) { if (s.style === 'limite' || s.style === 'trunk' || Math.hypot(x - s.x, z - s.z) > s.br) continue; const p = probe(s, x, z); if (p.d <= 0 && p.top > fondo && p.top < alto) H.push(p.top); } H.sort((a, b) => b - a); const L = this.C[j * NX + i] = []; let ult = 99; for (const h of H) { if (ult - h < .5) continue; ult = h; if (this.cabe(x, h, z)) { L.push(X.length); X.push(x); Y.push(h); Z.push(z); } } }
    const n = this.n = X.length; this.X = Float32Array.from(X); this.Y = Float32Array.from(Y); this.Z = Float32Array.from(Z); const E = this.E = Array.from({ length: n }, () => []);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) for (const a of this.C[j * NX + i]) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const I = i + di, J = j + dj; if (I < 0 || J < 0 || I >= NX || J >= NZ) continue; for (const b of this.C[J * NX + I]) { const c = this.paso(a, b, di && dj ? S2 : 1); if (c) E[a].push(b, c); } }
    /* lanzaderas: pisar el centro lleva al otro lado */ for (const s of saltos) { const a = this.cerca(s.x, s.hi, s.z, true), b = this.cerca(s.launch.to.x, s.launch.to.y, s.launch.to.z, true); if (a >= 0 && b >= 0) E[a].push(b, 14); }
    /* zonas a las que no se llega caminando desde la calle (tejados sueltos, huecos cerrados) quedan fuera */ this.ok = new Uint8Array(n); const q = [this.cerca(0, 0, -10, true)]; this.ok[q[0]] = 1; while (q.length) { const a = q.pop(), L = E[a]; for (let k = 0; k < L.length; k += 2) if (!this.ok[L[k]]) { this.ok[L[k]] = 1; q.push(L[k]); } }
    this.G = new Float32Array(n); this.F = new Int32Array(n); this.D = new Uint8Array(n); this.hk = new Float32Array(n * 4); this.hv = new Int32Array(n * 4);
  }
  /** ¿Cabe un soldado de pie con los pies en y = h? */
  cabe(x, h, z, r = .36) { for (const s of this.W.near(x, z)) { if (s.hi < h + .5 || s.lo > h + 1.45 || Math.hypot(x - s.x, z - s.z) > s.br + r) continue; const p = probe(s, x, z); if (p.d < r && p.bot < h + 1.45 && p.top > h + .5) return false; } return true; }
  /** Coste de ir de una casilla a otra vecina; 0 = no se puede. Subir más de medio metro pide un salto; bajar, dejarse caer. */
  paso(a, b, d) {
    const X = this.X, Y = this.Y, Z = this.Z, dy = Y[b] - Y[a]; if (dy > 1.4 || dy < -4.6) return 0; const mx = (X[a] + X[b]) / 2, mz = (Z[a] + Z[b]) / 2, g = this.W.ground(mx, mz, Math.max(Y[a], Y[b]) + .5, false); if (!g) return 0;
    if (Math.abs(dy) < .62 * d) { if (Math.abs(g.y - (Y[a] + Y[b]) / 2) > .45 || !this.cabe(mx, g.y, mz, .34)) return 0; return d + Math.abs(dy) * .8; }
    if (d > 1.1 || !this.cabe(mx, Math.max(Y[a], Y[b]), mz, .3)) return 0; return dy > 0 ? d + 3.5 : d + 1.2 - dy * .3;
  }
  /** Casilla más cercana a un punto (busca en anillos). */
  cerca(x, y, z, libre) { const i0 = Math.round(x - this.x0), j0 = Math.round(z - this.z0); let b = -1, m = 1e9; for (let r = 0; r < 6; r++) { for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) { if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r || i < 0 || j < 0 || i >= this.NX || j >= this.NZ) continue; for (const a of this.C[j * this.NX + i]) { if (!libre && !this.ok[a]) continue; const d = (this.X[a] - x) ** 2 + (this.Z[a] - z) ** 2 + (this.Y[a] - y) ** 2 * 5; if (d < m) { m = d; b = a; } } } if (b >= 0 && m < (r + .5) ** 2 + 1) return b; } return b; }
  /** ¿Hay suelo que pisar en (x, z) a la altura y, sin escalón grande? Devuelve la casilla o −1. */
  pisa(x, y, z) { const i = Math.round(x - this.x0), j = Math.round(z - this.z0); if (i < 0 || j < 0 || i >= this.NX || j >= this.NZ) return -1; for (const a of this.C[j * this.NX + i]) if (Math.abs(this.Y[a] - y) < .66 && this.ok[a]) return a; return -1; }
  /** ¿Se puede ir en línea recta sin rodear nada? */
  recto(x, y, z, b) { const dx = this.X[b] - x, dz = this.Z[b] - z, d = Math.hypot(dx, dz), n = Math.ceil(d / .45); if (d > 14) return false; for (let i = 1; i <= n; i++) { const a = this.pisa(x + dx * i / n, y, z + dz * i / n); if (a < 0) return false; y = this.Y[a]; } return Math.abs(y - this.Y[b]) < .3; }
  /** Camino de a hasta b como lista de casillas. `extra(i)` encarece casillas (peligro o gustos). */
  ruta(a, b, extra) {
    if (a < 0 || b < 0) return null; const { G, F, D, X, Z, Y, E, hk, hv } = this; G.fill(1e9); D.fill(0); let n = 0; const h = i => Math.hypot(X[i] - X[b], Z[i] - Z[b]) + Math.abs(Y[i] - Y[b]) * .5, mete = (k, v) => { let i = n++; while (i) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; }, saca = () => { const r = hv[0], k = hk[--n], v = hv[n]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = k; hv[i] = v; return r; };
    G[a] = 0; F[a] = -1; mete(h(a), a); while (n) { const i = saca(); if (D[i]) continue; D[i] = 1; if (i === b) { const P = []; for (let k = b; k >= 0; k = F[k]) P.push(k); return P.reverse(); } const L = E[i]; for (let k = 0; k < L.length; k += 2) { const j = L[k]; if (D[j]) continue; const g = G[i] + L[k + 1] + (extra ? extra(j) : 0); if (g < G[j]) { G[j] = g; F[j] = i; if (n < hk.length - 1) mete(g + h(j), j); } } }
    return null;
  }
}
