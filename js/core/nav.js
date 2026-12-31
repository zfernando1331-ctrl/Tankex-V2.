// Malla de navegación automática: se genera a partir de los sólidos del mapa.
import { probe } from './physics.js';
export class Nav {
  constructor(world) {
    this.w = world; this.nodes = [];
    const PI2 = Math.PI * 2;
    for (const s of world.solids) {
      if (s.style === 'ring') for (let k = 0, nr = Math.round((s.rOut - s.rIn - 6.4) / 5.4); k <= nr; k++) {
        const r = s.rIn + 3.2 + (s.rOut - s.rIn - 6.4) * k / nr;
        const n = Math.round(PI2 * r / 5.4); for (let i = 0; i < n; i++) this.add(s.x + Math.cos(i / n * PI2) * r, s.y, s.z + Math.sin(i / n * PI2) * r, s);
      } else if (s.style === 'island' || s.style === 'elastic') {
        this.add(s.x, s.y, s.z, s);
        for (const r of s.rOut > 10 ? [s.rOut - 3, (s.rOut - 3) / 2] : [s.rOut - 3]) { const n = Math.round(PI2 * r / 5); for (let i = 0; i < n; i++) this.add(s.x + Math.cos((i + .5) / n * PI2) * r, s.y, s.z + Math.sin((i + .5) / n * PI2) * r, s); }
      } else if (s.style === 'placa') { // placa del panal: centro y un punto frente a cada vecina
        this.add(s.x, s.y, s.z, s); const r = s.br * .866 - 2.6; for (let i = 0; i < 6; i++) this.add(s.x + Math.cos(i / 6 * PI2) * r, s.y, s.z + Math.sin(i / 6 * PI2) * r, s);
      } else if (s.style === 'deck') { // plataforma libre: malla al tresbolillo
        const h = 5.4; let row = 0; for (let z = s.z - s.br; z < s.z + s.br; z += h * .87, row++) for (let x = s.x - s.br + (row & 1 ? h / 2 : 0); x < s.x + s.br; x += h) if (probe(s, x, z).d < -2.9) this.add(x, s.y, z, s);
      } else if (['bridge', 'ramp', 'slab', 'chute'].includes(s.style)) {
        const across = s.hw > 5 ? [-s.hw + 2.5, 0, s.hw - 2.5] : [0], n = Math.max(2, Math.round(s.hl * 2 / 4));
        for (const lx of across) for (let i = 0; i <= n; i++) {
          const lz = -s.hl + 0.7 + (s.hl * 2 - 1.4) * i / n;
          this.add(s.x + lx * s.c + lz * s.s, s.y0 + s.k * (lz + s.hl), s.z - lx * s.s + lz * s.c, s);
        }
      } else if (s.launch) this.add(s.x, s.y, s.z, s);
    }
    const N = this.nodes;
    for (const a of N) for (const b of N) {
      if (a.i >= b.i) continue;
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d > 8.2 || Math.abs(a.y - b.y) > 4) continue;
      if (this.walk(a, b)) a.e.push({ n: b, c: d });
      if (this.walk(b, a)) b.e.push({ n: a, c: d });
    }
    // Bajar de los discos elevados dejándose caer
    for (const a of N) if (a.s.style === 'elastic') for (const b of N) if (b.s.style === 'ring') {
      const d = Math.hypot(a.x - b.x, a.z - b.z), r = Math.hypot(b.x - a.s.x, b.z - a.s.z); if (d < 8 && r > a.s.rOut + 2) a.e.push({ n: b, c: 9 });
    }
    for (const a of N) if (a.pad) {
      const t = a.pad.launch.to, n = this.near(t.x, t.y, t.z, a.pad.base !== undefined);
      a.e = n ? [{ n, c: 14, fly: true }] : [];
    }
  }
  add(x, y, z, s) {
    const g = this.w.ground(x, z, y + 0.6, false);
    if (!g || (g.s !== s && !s.launch && !g.s.skin && !(s.way && g.s.way === s.way)) || this.blocked(x, y, z, s)) return;
    this.nodes.push({ i: this.nodes.length, x, y, z, e: [], pad: s.launch ? s : null, s });
  }
  blocked(x, y, z, self) {
    for (const s of this.w.near(x, z)) {
      if (s === self) continue;
      if (Math.hypot(x - s.x, z - s.z) > s.br + 2) continue;
      const p = probe(s, x, z);
      if (p.d < 1.8 && p.bot < y + 2.7 && p.top > y + 0.95) return true;
      if (p.d < 1.4 && (s.bounce || s.launch) && Math.abs(p.top - y) < 1.2 && s.style !== 'elastic') return true;
    }
    return false;
  }
  walk(a, b) {
    if (a.pad) return false;
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.8), sx = (b.z - a.z) / d * 1.3, sz = -(b.x - a.x) / d * 1.3;
    let y = a.y;
    for (let i = 1; i <= n; i++) {
      const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n, g = this.w.ground(x, z, y + 0.7, false);
      if (!g || g.y < y - 0.75) return false;
      if (!this.w.ground(x + sx, z + sz, y + 1.2, false) || !this.w.ground(x - sx, z - sz, y + 1.2, false)) return false;
      y = g.y;
      if (this.blocked(x, y, z, b.pad)) return false;
    }
    return Math.abs(y - b.y) < 0.8;
  }
  near(x, y, z, land = false) {
    let b = null, m = 1e9;
    for (const n of this.nodes) { if (land && n.pad) continue; if (n.s.riesgo > 900) continue; const d = (n.x - x) ** 2 + (n.z - z) ** 2 + (n.y - y) ** 2 * 6; if (d < m) { m = d; b = n; } }
    return b;
  }
  /** Tierra firme más cercana para un tanque que cae (en horizontal; lo que queda muy por encima no cuenta). */
  shore(x, y, z) { let b = null, m = 1e9; for (const n of this.nodes) { if (n.pad || n.s.riesgo > 40) continue; const up = Math.max(0, n.y - y - 6), d = (n.x - x) ** 2 + (n.z - z) ** 2 + up * up * 9; if (d < m) { m = d; b = n; } } return b; }
  path(a, b) {
    if (!a || !b) return null;
    const N = this.nodes.length, B = this.buf ||= { G: new Float32Array(N), from: new Int32Array(N), done: new Uint8Array(N) }, G = B.G.fill(1e9), from = B.from.fill(-1), done = B.done.fill(0);
    const h = n => Math.hypot(n.x - b.x, n.z - b.z) * 0.5, heap = [[h(a), a]]; G[a.i] = 0;
    while (heap.length) {
      const [, n] = pop(heap); if (done[n.i]) continue; done[n.i] = 1;
      if (n === b) { const p = [n]; let i = n.i; while (from[i] >= 0) { i = from[i]; p.unshift(this.nodes[i]); } return p; }
      for (const e of n.e) { if (e.n.s.riesgo > 900) continue; const g = G[n.i] + e.c + (e.n.s.riesgo || 0); if (g < G[e.n.i]) { G[e.n.i] = g; from[e.n.i] = n.i; push(heap, [g + h(e.n), e.n]); } }
    }
    return null;
  }
}
function push(h, v) { let i = h.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (h[p][0] <= v[0]) break; h[i] = h[p]; i = p; } h[i] = v; }
function pop(h) {
  const r = h[0], v = h.pop(); if (!h.length) return r;
  let i = 0; for (;;) { let c = 2 * i + 1; if (c >= h.length) break; if (c + 1 < h.length && h[c + 1][0] < h[c][0]) c++; if (h[c][0] >= v[0]) break; h[i] = h[c]; i = c; }
  h[i] = v; return r;
}
