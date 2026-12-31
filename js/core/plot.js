// Construcción de la isla personal: qué piezas hay, dónde caben y qué sostiene a qué. No dibuja nada.
// Las celdas miden 2 m. Los cimientos y techos ocupan una celda; paredes, puertas y ventanas van en el borde entre dos.
export const CELL = 2, WALL = 2.35, SLAB = .16, THICK = .18, EDGE = { muro: 1, puerta: 1, ventana: 1 }, LIMIT = 320;
export const KINDS = ['base', 'muro', 'puerta', 'ventana', 'techo'];
const key = (i, j) => i + ',' + j, int = v => Number.isInteger(v) && Math.abs(v) < 40;
/** Borde de la celda (i, j) visto desde dentro: r = 0 norte, 1 este, 2 sur, 3 oeste. Devuelve su clave única y hacia dónde queda afuera. */
export const side = (i, j, r) => r === 0 ? { o: 'h', i, j, f: -1 } : r === 2 ? { o: 'h', i, j: j + 1, f: 1 } : r === 1 ? { o: 'v', i: i + 1, j, f: 1 } : { o: 'v', i, j, f: -1 };
export class Plot {
  /** `land`: h(x, z) = altura del terreno, free(x, z) = se puede construir ahí. */
  constructor(land, saved) { this.L = land; this.B = new Map(); this.W = new Map(); this.R = new Map(); this.rev = 0; if (Array.isArray(saved)) for (const k of ['base', 'edge', 'techo']) for (const a of saved) { if (!Array.isArray(a)) continue; const [t, i, j, o, f] = a, p = { k: t, i, j, o, f }; if (!int(i) || !int(j) || !KINDS.includes(t) || (EDGE[t] ? 'edge' : t) !== k || EDGE[t] && !['h', 'v'].includes(o)) continue; if (EDGE[t]) p.f = f === -1 ? -1 : 1; else { p.o = o ? 1 : 0; delete p.f; } if (!this.why(p)) this.add(p); } }
  get size() { return this.B.size + this.W.size + this.R.size; }
  id(p) { return EDGE[p.k] ? p.o + ',' + p.i + ',' + p.j : key(p.i, p.j); }
  map(p) { return EDGE[p.k] ? this.W : p.k === 'base' ? this.B : this.R; }
  at(p) { return this.map(p).get(this.id(p)); }
  /** Altura del piso de una celda: la de sus vecinas o la del terreno. */
  level(i, j) { const b = this.B.get(key(i, j)); if (b) return b.y; for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = this.B.get(key(i + a, j + c)); if (n) return n.y; } let m = -9; for (let a = 0; a <= 2; a++) for (let c = 0; c <= 2; c++) m = Math.max(m, this.L.h((i + a / 2) * CELL, (j + c / 2) * CELL)); return Math.round((m + SLAB) * 100) / 100; }
  cells(w) { return w.o === 'h' ? [key(w.i, w.j), key(w.i, w.j - 1)] : [key(w.i, w.j), key(w.i - 1, w.j)]; }
  edges(i, j) { return [0, 1, 2, 3].map(r => { const s = side(i, j, r); return this.W.get(s.o + ',' + s.i + ',' + s.j); }).filter(Boolean); }
  /** Altura a la que apoya una pared; null si no hay cimiento al lado. */
  foot(w) { for (const c of this.cells(w)) { const b = this.B.get(c); if (b) return b.y; } return null; }
  /** Motivo por el que una pieza no cabe, o '' si cabe. */
  why(p) {
    if (this.size >= LIMIT) return 'Llegaste al máximo de piezas'; if (this.at(p)) return 'Ya hay una pieza aquí';
    if (p.k === 'base') { const y = this.level(p.i, p.j); let lo = 9, hi = -9; for (let a = 0; a <= 2; a++) for (let c = 0; c <= 2; c++) { const x = (p.i + a / 2) * CELL, z = (p.j + c / 2) * CELL, h = this.L.h(x, z); if (!this.L.free(x, z)) return 'Aquí no hay espacio libre'; lo = Math.min(lo, h); hi = Math.max(hi, h); } if (hi > y - .02) return 'El terreno sube demasiado'; if (y - lo > 1.1) return 'El terreno está muy inclinado'; for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = this.B.get(key(p.i + a, p.j + c)); if (n && Math.abs(n.y - y) > .02) return 'Quedaría a otra altura que el cimiento vecino'; } return ''; }
    if (EDGE[p.k]) return this.foot(p) === null ? 'Necesita un cimiento al lado' : '';
    return this.edges(p.i, p.j).length || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => this.R.has(key(p.i + a, p.j + c))) ? '' : 'Necesita una pared que lo sostenga';
  }
  add(p) { const q = { k: p.k, i: p.i, j: p.j, o: p.o ?? 0 }; if (EDGE[p.k]) { q.f = p.f || 1; q.y = this.foot(p); } else if (p.k === 'base') q.y = this.level(p.i, p.j); else { const w = this.edges(p.i, p.j)[0]; q.y = (w ? w.y : this.near(p)) + WALL; } this.map(p).set(this.id(p), q); this.rev++; return q; }
  near(p) { for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = this.R.get(key(p.i + a, p.j + c)); if (n) return n.y - WALL; } return 0; }
  /** Motivo por el que una pieza no se puede quitar, o ''. */
  hold(p) {
    if (p.k === 'base') { for (const w of this.edges(p.i, p.j)) if (!this.cells(w).some(c => c !== key(p.i, p.j) && this.B.has(c))) return 'Primero retira las paredes de este cimiento'; return ''; }
    const id = this.id(p), M = this.map(p); M.delete(id); const ok = this.roofs(); M.set(id, p); return ok ? '' : p.k === 'techo' ? 'Este techo sostiene a otro' : 'Primero retira el techo que sostiene';
  }
  /** Todo tramo de techo unido debe tocar al menos una pared. */
  roofs() { const seen = new Set(); for (const k of this.R.keys()) { if (seen.has(k)) continue; const Q = [k]; seen.add(k); let up = false; while (Q.length) { const r = this.R.get(Q.pop()); if (this.edges(r.i, r.j).length) up = true; for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = key(r.i + a, r.j + c); if (this.R.has(n) && !seen.has(n)) { seen.add(n); Q.push(n); } } } if (!up) return false; } return true; }
  remove(p) { this.map(p).delete(this.id(p)); this.rev++; }
  save() { return [...this.B.values(), ...this.W.values(), ...this.R.values()].map(p => EDGE[p.k] ? [p.k, p.i, p.j, p.o, p.f] : [p.k, p.i, p.j, p.o]); }
  /** Caja de una pared en el suelo: centro, media longitud y medio grueso. */
  static box(w) { return w.o === 'h' ? { x: (w.i + .5) * CELL, z: w.j * CELL, hx: CELL / 2, hz: THICK / 2 } : { x: w.i * CELL, z: (w.j + .5) * CELL, hx: THICK / 2, hz: CELL / 2 }; }
  /** Piso firme bajo un punto, o null. */
  floor(x, z) { const b = this.B.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); return b ? b.y : null; }
  /** Saca a un cuerpo redondo de las paredes. Las puertas dejan libre el centro. */
  push(p, r, y) {
    const ci = Math.floor(p.x / CELL), cj = Math.floor(p.z / CELL); let hit = false; for (let i = ci - 1; i <= ci + 2; i++) for (let j = cj - 1; j <= cj + 2; j++) for (const o of ['h', 'v']) { const w = this.W.get(o + ',' + i + ',' + j); if (!w || y > w.y + WALL - .1 || y < w.y - 1.2) continue; const b = Plot.box(w), L = w.k === 'puerta' ? [[-.77, .23], [.77, .23]] : [[0, 1]]; for (const [c, h] of L) { const x = b.x + (o === 'h' ? c : 0), z = b.z + (o === 'v' ? c : 0), hx = o === 'h' ? h : b.hx, hz = o === 'v' ? h : b.hz, qx = Math.max(x - hx, Math.min(x + hx, p.x)), qz = Math.max(z - hz, Math.min(z + hz, p.z)), dx = p.x - qx, dz = p.z - qz, d = Math.hypot(dx, dz); if (d >= r) continue; hit = true; if (d > 1e-5) { p.x = qx + dx / d * r; p.z = qz + dz / d * r; } else if (o === 'h') p.z = z + (p.z < z ? -1 : 1) * (hz + r); else p.x = x + (p.x < x ? -1 : 1) * (hx + r); } } return hit;
  }
  /** Distancia a la primera pieza en la línea de un rayo. `roof` incluye los techos. Devuelve { t, p }. */
  ray(x, y, z, dx, dy, dz, max, roof = true) {
    let t = max, hit = null; const box = (a, b, c, d, e, f, p) => { let lo = 0, hi = t; for (const [o, v, m, n] of [[x, dx, a, b], [y, dy, c, d], [z, dz, e, f]]) { if (Math.abs(v) < 1e-9) { if (o < m || o > n) return; continue; } let q = (m - o) / v, w = (n - o) / v; if (q > w) [q, w] = [w, q]; lo = Math.max(lo, q); hi = Math.min(hi, w); if (lo > hi) return; } if (lo < t) { t = lo; hit = p; } };
    for (const w of this.W.values()) { const b = Plot.box(w); box(b.x - b.hx, b.x + b.hx, w.y, w.y + WALL, b.z - b.hz, b.z + b.hz, w); } for (const b of this.B.values()) box(b.i * CELL, (b.i + 1) * CELL, b.y - 1, b.y, b.j * CELL, (b.j + 1) * CELL, b); if (roof) for (const r of this.R.values()) box(r.i * CELL, (r.i + 1) * CELL, r.y, r.y + .5, r.j * CELL, (r.j + 1) * CELL, r); return { t, p: hit };
  }
  /** Altura del tejado en una esquina de la malla de 1 m: sube hacia el centro y forma limatesas sin que haya que orientar nada. */
  ridge(x, z) { let d = 5; const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL); for (let i = ci - 6; i <= ci + 6; i++) for (let j = cj - 6; j <= cj + 6; j++) { if (this.R.has(key(i, j))) continue; const qx = Math.max(i * CELL - x, x - (i + 1) * CELL, 0), qz = Math.max(j * CELL - z, z - (j + 1) * CELL, 0); d = Math.min(d, Math.max(qx, qz)); } return d * .60; }
}
