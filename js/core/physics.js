// Física propia: prismas (cajas con pendiente y anillos) contra esferas.
// No depende de Three.js, por eso se puede probar sin gráficos.
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };

/** Caja orientada. y0/y1 = altura de la cara superior en los extremos -z / +z locales. */
export function box(o) {
  const { x, z, w, l, yaw = 0, y0 = o.y, y1 = o.y } = o;
  const k = (y1 - y0) / l, m = Math.hypot(1, k), s = Math.sin(yaw), c = Math.cos(yaw);
  return { ...o, t: 'box', hw: w / 2, hl: l / 2, yaw, y0, y1, s, c, k,
    n: { x: -k * s / m, y: 1 / m, z: -k * c / m }, br: Math.hypot(w, l) / 2 };
}
/** Anillo o disco (rIn = 0). */
export function ring(o) {
  return { rIn: 0, ...o, t: 'ring', y0: o.y, y1: o.y, n: { x: 0, y: 1, z: 0 }, br: o.rOut };
}

/**
 * Plataforma de contorno libre. loops = [borde, hueco, hueco...], cada uno [[x, z], ...].
 * Lleva una tabla de distancias de 1 m: lejos del borde responde al instante y solo cerca hace el cálculo exacto.
 */
export function poly(o) {
  const e = [], area = L => L.reduce((s, p, i) => { const q = L[(i + 1) % L.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  const loops = o.loops.map((L, i) => (area(L) > 0) === (i === 0) ? L : [...L].reverse()); // el sólido queda siempre del mismo lado
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const L of loops) L.forEach((p, i) => { const q = L[(i + 1) % L.length], dx = q[0] - p[0], dz = q[1] - p[1]; e.push(p[0], p[1], dx, dz, 1 / (dx * dx + dz * dz || 1)); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); });
  const x = (x0 + x1) / 2, z = (z0 + z1) / 2, s = { ...o, t: 'poly', loops, x, z, e: Float64Array.from(e), y0: o.y, y1: o.y, n: { x: 0, y: 1, z: 0 }, br: Math.max(...loops[0].map(p => Math.hypot(p[0] - x, p[1] - z))) };
  s.gx = Math.floor(x0) - 4; s.gz = Math.floor(z0) - 4; s.gw = Math.ceil(x1) + 4 - s.gx; s.gh = Math.ceil(z1) + 4 - s.gz; s.g = new Float32Array(s.gw * s.gh); const q = {};
  for (let j = 0; j < s.gh; j++) for (let i = 0; i < s.gw; i++) s.g[j * s.gw + i] = edge(s, s.gx + i + .5, s.gz + j + .5, q).d;
  return s;
}
function edge(s, x, z, o) {
  const e = s.e; let m = 1e18, px = 0, pz = 0, ins = false;
  for (let i = 0; i < e.length; i += 5) { const ax = e[i], az = e[i + 1], dx = e[i + 2], dz = e[i + 3], bz = az + dz; let t = ((x - ax) * dx + (z - az) * dz) * e[i + 4]; t = t < 0 ? 0 : t > 1 ? 1 : t; const qx = ax + dx * t, qz = az + dz * t, d = (x - qx) * (x - qx) + (z - qz) * (z - qz); if (d < m) { m = d; px = qx; pz = qz; } if ((az > z) !== (bz > z) && x < dx * (z - az) / dz + ax) ins = !ins; }
  const d = Math.sqrt(m) || 1e-9, k = ins ? -1 : 1; o.d = k * d; o.nx = k * (x - px) / d; o.nz = k * (z - pz) / d; o.px = ins ? x : px; o.pz = ins ? z : pz; return o;
}
/** Posición de un cojín del vacío en un instante: gira en círculo o recorre un carril alrededor de la arena. */
export function moverAt(s, time, o) {
  const b = s.orbit, R = b.rail; if (!R) { const a = b.a + time * b.w; o.x = Math.cos(a) * b.r; o.z = Math.sin(a) * b.r; return o; }
  const n = R.length, f = (((b.a + time * b.w) % n) + n) % n, i = f | 0, u = f - i, p = R[i], q = R[(i + 1) % n]; o.x = p[0] + (q[0] - p[0]) * u; o.y = p[1] + (q[1] - p[1]) * u; o.z = p[2] + (q[2] - p[2]) * u; o.hx = p[3]; o.hz = p[4]; return o;
}

const P = { d: 0, px: 0, pz: 0, nx: 0, nz: 0, top: 0, bot: 0 };
/** Distancia horizontal a la huella del sólido + punto más cercano + alturas ahí. */
export function probe(s, x, z, o = P) {
  const dx = x - s.x, dz = z - s.z;
  if (s.t === 'box') {
    const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c;
    const cx = clamp(lx, -s.hw, s.hw), cz = clamp(lz, -s.hl, s.hl);
    let nx, nz;
    if (cx === lx && cz === lz) {
      const ex = Math.abs(lx) - s.hw, ez = Math.abs(lz) - s.hl;
      if (ex > ez) { o.d = ex; nx = Math.sign(lx) || 1; nz = 0; } else { o.d = ez; nx = 0; nz = Math.sign(lz) || 1; }
    } else { nx = lx - cx; nz = lz - cz; o.d = Math.hypot(nx, nz); nx /= o.d; nz /= o.d; }
    o.nx = nx * s.c + nz * s.s; o.nz = -nx * s.s + nz * s.c;
    o.px = s.x + cx * s.c + cz * s.s; o.pz = s.z - cx * s.s + cz * s.c;
    o.top = s.y0 + s.k * (cz + s.hl);
  } else if (s.t === 'poly') {
    const i = Math.floor(x) - s.gx, j = Math.floor(z) - s.gz; let g; if (i >= 0 && j >= 0 && i < s.gw && j < s.gh && ((g = s.g[j * s.gw + i]) > 3.5 || g < -3.5)) { const r = Math.hypot(dx, dz) || 1; o.d = g > 0 ? g - .75 : g + .75; o.nx = dx / r; o.nz = dz / r; o.px = x - o.nx * o.d; o.pz = z - o.nz * o.d; } else edge(s, x, z, o); o.top = s.y0;
  } else {
    const r = Math.hypot(dx, dz) || 1e-6, ux = dx / r, uz = dz / r;
    const a = s.rIn - r, b = r - s.rOut, cr = clamp(r, s.rIn, s.rOut);
    if (s.rIn > 0 && a > b) { o.d = a; o.nx = -ux; o.nz = -uz; } else { o.d = b; o.nx = ux; o.nz = uz; }
    o.px = s.x + ux * cr; o.pz = s.z + uz * cr; o.top = s.y0;
  }
  o.bot = s.bottom !== undefined ? s.bottom : o.top - s.thick;
  return o;
}

/** Esfera contra sólido. Devuelve profundidad (>0 si toca) y normal en `out`. */
export function sphereHit(s, x, y, z, r, out) {
  const bx = x - s.x, bz = z - s.z, R = s.br + r;
  if (bx * bx + bz * bz > R * R) return 0;
  const p = probe(s, x, z);
  if (p.d >= r || y - r > Math.max(s.y0, s.y1) || y + r < p.bot) return 0;
  if (p.d <= 0) {
    if (y >= p.top) { out.x = s.n.x; out.y = s.n.y; out.z = s.n.z; return r - (y - p.top) * s.n.y; }
    if (y <= p.bot) { out.x = 0; out.y = -1; out.z = 0; return r - (p.bot - y); }
    const up = p.top - y, side = -p.d, dn = y - p.bot;
    if (up * 0.8 <= side && up * 0.8 <= dn) { out.x = s.n.x; out.y = s.n.y; out.z = s.n.z; return up * s.n.y + r; }
    if (side <= dn) { out.x = p.nx; out.y = 0; out.z = p.nz; return side + r; }
    out.x = 0; out.y = -1; out.z = 0; return dn + r;
  }
  const qy = clamp(y, p.bot, p.top), ex = x - p.px, ey = y - qy, ez = z - p.pz;
  const d = Math.hypot(ex, ey, ez);
  if (d >= r || d < 1e-6) return 0;
  out.x = ex / d; out.y = ey / d; out.z = ez / d;
  return r - d;
}

const CELL = 8, NONE = [];
export class World {
  constructor(solids) {
    this.solids = solids; this.movers = solids.filter(s => s.orbit); this.time = 0; this.cand = [];
    // Cuadrícula: cada celda conoce solo los sólidos que la tocan (en su orden original, para que nada cambie)
    this.fixed = solids.filter(s => !s.orbit); const HALF = this.H = Math.max(176, ...this.fixed.map(s => Math.ceil((Math.max(Math.abs(s.x), Math.abs(s.z)) + s.br + 8) / CELL) * CELL)), GN = this.N = HALF * 2 / CELL; this.cells = new Array(GN * GN).fill(NONE); this.low = Math.max(-1e9, ...this.movers.map(s => (s.orbit.rail ? Math.max(...s.orbit.rail.map(p => p[1])) : s.y) + 8));
    for (const s of this.fixed) { const R = s.br + 3, i0 = Math.max(0, Math.floor((s.x - R + HALF) / CELL)), i1 = Math.min(GN - 1, Math.floor((s.x + R + HALF) / CELL)), j0 = Math.max(0, Math.floor((s.z - R + HALF) / CELL)), j1 = Math.min(GN - 1, Math.floor((s.z + R + HALF) / CELL)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const cx = (i + .5) * CELL - HALF, cz = (j + .5) * CELL - HALF; if (probe(s, cx, cz).d > CELL * .7072 + 3) continue; const k = j * GN + i; if (this.cells[k] === NONE) this.cells[k] = []; this.cells[k].push(s); } }
    for (const s of solids) { s.hi = Math.max(s.y0, s.y1); s.lo = s.bottom !== undefined ? s.bottom : Math.min(s.y0, s.y1) - s.thick; }
  }
  /** Sólidos fijos que pueden tocar algo situado en (x, z). */
  near(x, z) { const HALF = this.H, GN = this.N, i = Math.floor((x + HALF) / CELL), j = Math.floor((z + HALF) / CELL); return i < 0 || j < 0 || i >= GN || j >= GN ? NONE : this.cells[j * GN + i]; }
  move(dt) {
    this.time += dt;
    for (const s of this.movers) { moverAt(s, this.time, s); if (s.orbit.rail) { s.y0 = s.y1 = s.hi = s.y; s.lo = s.y - s.thick; } }
  }
  /** Superficie más alta por debajo de yMax en (x,z), o null si hay vacío. */
  ground(x, z, yMax = 1e9, pads = true) {
    let best = null, by = -1e9;
    for (let l = 0; l < 2; l++) { if (l && (!pads || best)) break; const L = l ? this.movers : this.near(x, z); // los cojines están más abajo que todo lo demás
      for (const s of L) { const bx = x - s.x, bz = z - s.z; if (bx * bx + bz * bz > s.br * s.br) continue; const p = probe(s, x, z); if (p.d <= 0 && p.top <= yMax && p.top > by) { by = p.top; best = s; } } }
    return best ? { y: by, s: best } : null;
  }
  inside(x, y, z, r = 0) {
    for (let l = 0; l < 2; l++) { if (l && y > this.low) break; for (const s of l ? this.movers : this.near(x, z)) {
      if (y > s.hi + r || y < s.lo - r) continue; const bx = x - s.x, bz = z - s.z, R = s.br + r; if (bx * bx + bz * bz > R * R) continue;
      const p = probe(s, x, z); if (p.d < r && y < p.top + r && y > p.bot - r) return s;
    } }
    return null;
  }
  dist(x, y, z, L = this.solids) {
    let m = 1e9;
    for (const s of L) {
      const bx = x - s.x, bz = z - s.z, q = m + s.br; if (bx * bx + bz * bz > q * q) continue;
      const p = probe(s, x, z), h = Math.max(p.d, 0), v = Math.max((y - p.top) * s.n.y, p.bot - y, 0), d = h || v ? Math.hypot(h, v) : 0; if (d < m) m = d;
    }
    return m;
  }
  /** Rayo por marcha de esferas. Primero descarta todo lo que el rayo no puede tocar. */
  ray(ox, oy, oz, dx, dy, dz, max, pad = 0.05) {
    const C = this.cand; C.length = 0; const h2 = dx * dx + dz * dz, y0 = Math.min(oy, oy + dy * max) - pad, y1 = Math.max(oy, oy + dy * max) + pad;
    for (const s of this.solids) { if (s.lo > y1 || s.hi < y0) continue; const ex = s.x - ox, ez = s.z - oz; let t = h2 > 1e-9 ? (ex * dx + ez * dz) / h2 : 0; t = t < 0 ? 0 : t > max ? max : t; const qx = ex - dx * t, qz = ez - dz * t, R = s.br + pad + .01; if (qx * qx + qz * qz <= R * R) C.push(s); }
    if (!C.length) return max;
    let t = 0;
    for (let i = 0; i < 90 && t < max; i++) { const d = this.dist(ox + dx * t, oy + dy * t, oz + dz * t, C); if (d < pad) return t; t += Math.max(d * 0.9, 0.04); }
    return Math.min(t, max);
  }
  sees(a, b, slack = 1.5) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz) || 1;
    return this.ray(a.x, a.y, a.z, dx / L, dy / L, dz / L, L, 0.1) >= L - slack;
  }
}
/** Ángulo de tiro (arco bajo) para llegar a (h, dy) con velocidad v y gravedad g. */
export function lob(h, dy, v, g) {
  const q = v ** 4 - g * (g * h * h + 2 * dy * v * v);
  return q < 0 ? Math.PI / 4 : Math.atan((v * v - Math.sqrt(q)) / (g * Math.max(h, 0.01)));
}
