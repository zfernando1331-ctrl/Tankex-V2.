// Constructor de circuitos para Tank Racing. SOLO datos, como los demás mapas: de unos puntos de control salen la pista, las islas que la sostienen,
// los puentes, las vallas y los atajos. Física, rivales y gráficos leen lo mismo.
import { box, ring, probe, clamp } from './physics.js';
import { kit } from './maps.js';
import { vn } from './estadios.js';
const TAU = Math.PI * 2, PASO = 2; // metros entre muestras de la pista
const ease = u => u * u * (3 - 2 * u), hip = Math.hypot;

/** Curva suave por los puntos de control [{x, z, y, w, d}] y remuestreo a paso constante. `d` = isla sobre la que va cada punto. */
export function trazo(C, cerrada = true) {
  const n = C.length, F = [], at = i => C[cerrada ? (i + n) % n : clamp(i, 0, n - 1)], m = cerrada ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), t0 = 0, t1 = Math.sqrt(hip(b.x - a.x, b.z - a.z)) || 1, t2 = t1 + (Math.sqrt(hip(c.x - b.x, c.z - b.z)) || 1), t3 = t2 + (Math.sqrt(hip(d.x - c.x, d.z - c.z)) || 1);
    for (let k = 0; k < 24; k++) { const u = k / 24, t = t1 + (t2 - t1) * u, L = (p, q, ta, tb) => [p[0] + (q[0] - p[0]) * (t - ta) / (tb - ta), p[1] + (q[1] - p[1]) * (t - ta) / (tb - ta)], A = [a.x, a.z], B = [b.x, b.z], K = [c.x, c.z], D = [d.x, d.z];
      const A1 = L(A, B, t0, t1), A2 = L(B, K, t1, t2), A3 = L(K, D, t2, t3), B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3), P = L(B1, B2, t1, t2), e = ease(u); F.push([P[0], P[1], b.y + (c.y - b.y) * e, b.w + (c.w - b.w) * e, b.d === c.d ? b.d : null]); }
  }
  F.push(cerrada ? F[0] : [at(n - 1).x, at(n - 1).z, at(n - 1).y, at(n - 1).w, at(n - 1).d]);
  const A = [0]; for (let i = 1; i < F.length; i++) A.push(A[i - 1] + hip(F[i][0] - F[i - 1][0], F[i][1] - F[i - 1][1])); const len = A[A.length - 1], N = Math.round(len / PASO), S = []; let j = 0;
  for (let i = 0; i < (cerrada ? N : N + 1); i++) { const s = i * len / N; while (j < F.length - 2 && A[j + 1] < s) j++; const u = (s - A[j]) / (A[j + 1] - A[j] || 1), p = F[j], q = F[j + 1]; S.push({ s, x: p[0] + (q[0] - p[0]) * u, z: p[1] + (q[1] - p[1]) * u, y: p[2] + (q[2] - p[2]) * u, h: (p[3] + (q[3] - p[3]) * u) / 2, d: p[4] }); }
  const M = S.length, g = i => S[cerrada ? (i + M) % M : clamp(i, 0, M - 1)];
  S.forEach((p, i) => { const a = g(i - 1), b = g(i + 1), l = hip(b.x - a.x, b.z - a.z) || 1; p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; p.i = i; p.nx = -p.tz; p.nz = p.tx; }); // n apunta a la DERECHA del sentido de marcha
  S.forEach((p, i) => { const a = g(i - 2), b = g(i + 2), v = Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz); p.k0 = v / (4 * PASO); }); // curvatura con signo: + gira a la derecha
  S.forEach((p, i) => { let v = 0; for (let j = -3; j <= 3; j++) v += g(i + j).k0; p.k = v / 7; }); S.len = len; S.cerrada = cerrada; return S;
}
/** Contorno (con huecos) de la unión de discos [x, z, r]: así nace una isla alrededor de su pista. */
function campo(D, sd, am, bocas = []) {
  const E = 3, G = 2.5; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z, r] of D) { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); z0 = Math.min(z0, z - r); z1 = Math.max(z1, z + r); }
  x0 = Math.floor(x0) - 14; z0 = Math.floor(z0) - 14; const W = Math.ceil((x1 + 14 - x0) / G) + 1, H = Math.ceil((z1 + 14 - z0) / G) + 1; let f = new Float32Array(W * H).fill(12);
  for (const [x, z, r] of D) { const R = r + 12, i0 = Math.max(0, Math.floor((x - R - x0) / G)), i1 = Math.min(W - 1, Math.ceil((x + R - x0) / G)), j0 = Math.max(0, Math.floor((z - R - z0) / G)), j1 = Math.min(H - 1, Math.ceil((z + R - z0) / G)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const v = hip(x0 + i * G - x, z0 + j * G - z) - r, k = j * W + i; if (v < f[k]) f[k] = v; } }
  for (const b of bocas) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const dx = x0 + i * G - b.x, dz = z0 + j * G - b.z, u = dx * b.tx + dz * b.tz, q = Math.abs(dx * b.tz - dz * b.tx); if (u > -4 && u < b.h + 9 && q < b.h + 9) { const k = j * W + i; f[k] = Math.max(f[k], u - 2); } } // la isla termina recta donde arranca un puente
  for (let p = 0; p < E; p++) { const g = f.slice(); for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const k = j * W + i; f[k] = (g[k] * 4 + (g[k - 1] + g[k + 1] + g[k - W] + g[k + W]) * 2 + g[k - W - 1] + g[k - W + 1] + g[k + W - 1] + g[k + W + 1]) / 16; } } // redondea las esquinas donde se juntan dos tramos
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = x0 + i * G, z = z0 + j * G; f[j * W + i] += ((vn(x * .045, z * .045, sd) - .5) * 2 + (vn(x * .13, z * .13, sd + 1) - .5) * .8) * am; }
  return { f, W, H, x0, z0, G };
}
/** Líneas de nivel de un campo (marching squares), encadenadas en contornos cerrados y remuestreadas. */
function nivel({ f, W, H, x0, z0, G }, v, paso) {
  const N = new Map(), key = (a, b) => a * 2 + b, put = (p, q) => { N.set(p, q); }, P = new Map();
  const cruz = (i, j, h) => { const a = f[j * W + i] - v, b = f[h ? j * W + i + 1 : (j + 1) * W + i] - v, u = a / (a - b), k = key(j * W + i, h ? 0 : 1); if (!P.has(k)) P.set(k, h ? [x0 + (i + u) * G, z0 + j * G] : [x0 + i * G, z0 + (j + u) * G]); return k; };
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
    const a = f[j * W + i] < v, b = f[j * W + i + 1] < v, c = f[(j + 1) * W + i + 1] < v, d = f[(j + 1) * W + i] < v, m = a | b << 1 | c << 2 | d << 3; if (!m || m === 15) continue; const t = () => cruz(i, j, true), r = () => cruz(i + 1, j, false), s = () => cruz(i, j + 1, true), l = () => cruz(i, j, false);
    switch (m) { case 1: put(l(), t()); break; case 2: put(t(), r()); break; case 3: put(l(), r()); break; case 4: put(r(), s()); break; case 5: put(l(), t()); put(r(), s()); break; case 6: put(t(), s()); break; case 7: put(l(), s()); break; case 8: put(s(), l()); break; case 9: put(s(), t()); break; case 10: put(t(), r()); put(s(), l()); break; case 11: put(s(), r()); break; case 12: put(r(), l()); break; case 13: put(r(), t()); break; case 14: put(t(), l()); break; }
  }
  const L = []; while (N.size) { const k0 = N.keys().next().value; let k = k0; const Q = []; while (N.has(k)) { Q.push(P.get(k)); const q = N.get(k); N.delete(k); k = q; } if (Q.length > 8) L.push(Q); }
  const area = Q => Math.abs(Q.reduce((s, p, i) => { const q = Q[(i + 1) % Q.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  return L.map(Q => { const A = [0], n = Q.length; for (let i = 1; i <= n; i++) A.push(A[i - 1] + hip(Q[i % n][0] - Q[i - 1][0], Q[i % n][1] - Q[i - 1][1])); const m = Math.max(10, Math.round(A[n] / paso)), R = []; let j = 0; for (let i = 0; i < m; i++) { const s = i / m * A[n]; while (A[j + 1] < s) j++; const u = (s - A[j]) / (A[j + 1] - A[j] || 1), p = Q[j], q = Q[(j + 1) % n]; R.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]); } R.area = area(Q); return R; }).filter(R => R.area > 90).sort((a, b) => b.area - a.area);
}

/**
 * Levanta un circuito completo.
 * o = { id, name, theme, P: puntos de control, islas: { clave: { y, m: margen, extra: [[x, z, r]] } }, atajos: [{ de, a, P, w }], ... }
 * Devuelve la caja de herramientas del mapa con `S` (pista), `A` (atajos) y ayudas para colocar cosas a lo largo de la pista.
 */
export function circuito(o) {
  const K = kit(), { add, deco } = K, W0 = o.w || 15, norm = p => ({ x: p[0], z: p[1], y: o.islas[p[2]].y, d: p[2], w: p[3] || W0 }), S = trazo(o.P.map(norm)), n = S.length, L = S.len;
  /** Muestra de la pista más cercana a un punto del plano. */
  const cerca = (x, z, y) => { let b = S[0], m = 1e9; for (const p of S) { const d = hip(p.x - x, p.z - z) + (y === undefined ? 0 : Math.abs(p.y - y) * 2); if (d < m) { m = d; b = p; } } return b; };
  // ---------- Atajos: su propia cinta, que sale de la pista y vuelve a ella más adelante ----------
  const A = (o.atajos || []).map((a, i) => { const T = trazo(a.P.map(p => ({ x: p[0], z: p[1], y: o.islas[p[2]] ? o.islas[p[2]].y : p[4], d: p[2], w: p[3] || a.w || 9 })), false), e = cerca(T[0].x, T[0].z, T[0].y), f = cerca(T[T.length - 1].x, T[T.length - 1].z, T[T.length - 1].y); T.i = i; T.s0 = e.s; T.s1 = f.s; T.salto = !!a.salto; T.hielo = !!a.hielo; T.ia = a.ia ?? .5; T.gana = f.s - e.s - T.len; T.hueco = a.hueco; return T; });
  // ---------- Islas ----------
  const discos = [], islas = {}; for (const k in o.islas) {
    const I = o.islas[k], m = I.m ?? 5.5, D = [...(I.extra || [])]; for (const p of S) if (p.d === k) D.push([p.x, p.z, p.h + m]); for (const T of A) for (const p of T) if (p.d === k) D.push([p.x, p.z, p.h + (I.ma ?? 3.2)]);
    for (const d of D) discos.push([d[0], d[1], d[2], I.y]); const bocas = []; S.forEach((p, i) => { if (p.d !== k) return; const a = S[(i + n - 1) % n], b = S[(i + 1) % n]; if (b.d !== k) bocas.push({ x: p.x, z: p.z, tx: p.tx, tz: p.tz, h: p.h }); if (a.d !== k) bocas.push({ x: p.x, z: p.z, tx: -p.tx, tz: -p.tz, h: p.h }); });
    const F = campo(D, I.sd || 7 + I.y, I.am ?? 1.3, bocas), loops = nivel(F, 0, 4.3), ext = loops[0], huecos = loops.slice(1).filter(q => dentro(ext, q[0]) && q.area > (I.hueco || 480)); const s = K.deck([ext, ...huecos], I.y, { hollow: true, thick: 5 }); s.isla = k; s.panza = I.panza ?? 5; s.hondo = I.hondo || 15;
    const T = nivel(F, -s.panza - .6, 6), t0 = T.filter(q => dentro(ext, q[0]) && !huecos.some(h => dentro(h, q[0]))); s.tapas = agrupa(t0); /* tapa de abajo: el mismo contorno, encogido */ islas[k] = s;
  }
  // ---------- Puentes: cada tramo que va de una isla a otra ----------
  const puentes = []; { let i = 0; while (S[i].d === null) i++; for (let c = 0; c < n; c++) { const p = S[(i + c) % n]; if (p.d !== null) continue; const T = []; let j = (i + c) % n; while (S[j].d === null) { T.push(S[j]); j = (j + 1) % n; c++; } puentes.push(T); } }
  const vuelo = (o.saltos || []).map(q => q.join());
  for (const T of puentes) { // la altura cambia solo en el aire: sobre cada isla el camino va llano
    const pisa = (p, y) => Object.values(islas).some(s => Math.abs(s.y - y) < .1 && [-1, 0, 1].some(q => probe(s, p.x + p.nx * p.h * q, p.z + p.nz * p.h * q).d < .6)), m = T.length, y0 = S[(T[0].i + n - 1) % n].y, y1 = S[(T[m - 1].i + 1) % n].y; let a = 0, b = m - 1; while (a < b && pisa(T[a], y0)) a++; while (b > a && pisa(T[b], y1)) b--;
    T.forEach((p, i) => p.y = y0 + (y1 - y0) * ease(clamp((i - a + 1) / (b - a + 2), 0, 1))); if (vuelo.includes(S[(T[0].i + n - 1) % n].d + ',' + S[(T[m - 1].i + 1) % n].d)) { T.slice(a, b + 1).forEach(p => p.pu = p.aire = 1); continue; } /* cañón: aquí no hay puente, se salta */ a = Math.max(0, a - 2); b = Math.min(m - 1, b + 2); const Q = []; for (let i = a; i < b; i += 2) Q.push(T[i]); Q.push(T[b]); T.slice(a, b + 1).forEach(p => p.pu = 1);
    for (const p of T.slice(a, b + 1)) discos.push([p.x, p.z, p.h + .8, p.y, 1]); K.way(Q.map(p => [p.x, p.y, p.z]), T[a].h * 2 + 1.6, { top: o.puente || 'pave', arch: 0, deep: 2.2, ...(o.via || {}) });
  }
  const M = { K, S, A, L, islas, cerca, n, o, discos,
    /** Muestra a `s` metros de la salida. */
    en: s => S[((Math.round(s / L * n) % n) + n) % n],
    /** Punto del mundo a `s` metros y `q` metros a la derecha del eje. */
    punto(s, q = 0) { const p = M.en(s); return { x: p.x + p.nx * q, y: p.y, z: p.z + p.nz * q, yaw: Math.atan2(p.tx, p.tz), p }; },
    /** ¿A cuántos metros queda el borde de la pista (o de un atajo) más cercano? Negativo = encima de ella. */
    borde(x, z, y) { let m = 1e9; for (const T of [S, ...A]) for (const p of T) { if (y !== undefined && Math.abs(p.y - y) > 3) continue; const d = hip(p.x - x, p.z - z) - p.h; if (d < m) m = d; } return m; },
    /** ¿Cabe algo de radio r aquí? Dentro de su isla, fuera de la pista y sin pisar otra cosa. */
    cabe(x, z, k, r, sep = 1.5) { const s = islas[k]; return probe(s, x, z).d < -r - .8 && M.borde(x, z, s.y) > r + sep && !K.decor.some(d => d.kind === 'campo' && Math.abs((x - d.x) * Math.cos(d.yaw) - (z - d.z) * Math.sin(d.yaw)) < d.w / 2 + r + .6 && Math.abs((x - d.x) * Math.sin(d.yaw) + (z - d.z) * Math.cos(d.yaw)) < d.l / 2 + r + .6) && !K.S.some(q => !['deck', 'bridge', 'edge'].includes(q.style) && Math.abs((q.base ?? q.y0) - s.y) < 2 && hip(q.x - x, q.z - z) < q.br + r + .6 && probe(q, x, z).d < r + .6); },
  };
  /** Tramo de hielo sobre la pista, entre dos metros de la salida. */
  M.hielo = (s0, s1) => { const T = []; for (let s = s0; s <= s1; s += 2) { const p = M.en(s); p.hielo = 1; T.push(p); } deco('hielo', { T }); };
  deco('pista', { P: S.filter((p, i) => i % 2 === 0).map(p => [p.x, p.z]), w: W0 + 1.6, closed: true, A }); for (const T of A) deco('senda', { P: T.filter((p, i) => i % 2 === 0).map(p => [p.x, p.z]), w: T[0].h * 2 + 1 });
  return M;
}
function dentro(L, [x, z]) { let c = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) if (L[i][1] > z !== L[j][1] > z && x < (L[j][0] - L[i][0]) * (z - L[i][1]) / (L[j][1] - L[i][1]) + L[i][0]) c = !c; return c; }
/** Separa contornos exteriores y mete en cada uno sus huecos. */
function agrupa(T) { const F = []; for (const q of T) { const n = T.filter(r => r !== q && dentro(r, q[0])).length; if (n % 2 === 0) F.push([q]); } for (const q of T) { const n = T.filter(r => r !== q && dentro(r, q[0])).length; if (n % 2) { const f = F.filter(r => dentro(r[0], q[0])).sort((a, b) => a[0].area - b[0].area)[0]; f?.push(q); } } return F; }

/** Vallas a los lados: por fuera de las curvas y donde el borde de la isla queda cerca. `abre(s, lado)` deja huecos (atajos, saltos). */
export function vallas(M, { abre = () => false, cerca = 7.2, min = .021 } = {}) {
  const { S, K, islas, n, A } = M, sep = 1.25; // metros entre el filo de la pista y la valla
  for (const q of [-1, 1]) {
    const on = S.map(p => { if (p.pu || p.d === null) return false; const x = p.x + p.nx * q * (p.h + sep), z = p.z + p.nz * q * (p.h + sep); if (abre(p.s, q, p)) return false; for (const T of A) for (const a of T) if (hip(a.x - x, a.z - z) < a.h + 2.2 && Math.abs(a.y - p.y) < 3) return false; for (const b of S) if (Math.abs(b.y - p.y) < 3 && hip(b.x - x, b.z - z) < b.h + .4) return false; const e = -probe(islas[p.d], x, z).d; return e > .9 && (e < cerca || p.k * q < -min); });
    for (let i = 0; i < n; i++) if (on[i] && !on[(i + n - 1) % n] ) { let j = i, c = 0; while (on[(j + 1) % n] && c < n) { j = (j + 1) % n; c++; } if (c < 3) continue; /* un tramo corrido */ const T = []; for (let k = 0; k <= c; k += 2) T.push(S[(i + k) % n]); if (c % 2) T.push(S[(i + c) % n]); const P = T.map(p => [p.x + p.nx * q * (p.h + sep), p.y, p.z + p.nz * q * (p.h + sep)]);
      for (let k = 0; k + 1 < P.length; k++) { const a = P[k], b = P[k + 1], l = hip(b[0] - a[0], b[2] - a[2]); K.add(box({ x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, w: .9, l: l + .5, yaw: Math.atan2(b[0] - a[0], b[2] - a[2]), y: a[1] + 1.15, bottom: a[1], base: a[1], style: 'valla' })); } K.deco('valla', { P, q }); }
  }
}
/** Banda de turbo: `s` metros de la salida, `q` metros a la derecha. */
export const turbo = (M, s, q = 0, w = 6.4, l = 9) => turboEn(M, { ...M.punto(s, q), s, q }, w, l);
export function turboEn(M, c, w, l) { const o = { x: c.x, y: c.y, z: c.z, yaw: c.yaw, w, l }; (M.turbos ||= []).push(o); M.K.deco('turbo', { ...o }); }
/** Rampa: cuña que cruza parte de la pista. Quien la suba lanzado sale volando con `vy`. */
export function rampa(M, p, w, l, h, vy, min = 0) { // min = velocidad con la que sale como poco: para los saltos obligatorios
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw), b = box({ x: p.x, z: p.z, w, l, yaw: p.yaw, y0: p.y - .02, y1: p.y + h, bottom: p.y, base: p.y, style: 'cuna' }); M.K.add(b); const r = { x: p.x + s * l / 2, z: p.z + c * l / 2, y: p.y + h, yaw: p.yaw, w, l, h, vy, min, s: p.s, q: p.q || 0 }; b.rampa = r; (M.rampas ||= []).push(r); M.K.deco('cuna', { x: p.x, y: p.y, z: p.z, yaw: p.yaw, w, l, h });
}
/** Obstáculo que se rompe al embestirlo: pacas, cajas de hielo, barriles… vuelve a aparecer al rato. */
export function rompible(M, s, q, r = 1.25) { const c = M.punto(s, q); (M.cajas ||= []).push({ x: c.x, y: c.y, z: c.z, yaw: c.yaw + (s * 7 % 1.2 - .6), r, s, q, t: 0 }); }
/** Parrilla de salida: dos columnas detrás de la línea de meta. */
export function parrilla(M, n = 8) { const G = []; for (let i = 0; i < n; i++) { const s = -9 - (i >> 1) * 7.4 - (i & 1) * 3.2, q = i & 1 ? 3.5 : -3.5, c = M.punto(s, q); G.push({ x: c.x, y: c.y, z: c.z, yaw: c.yaw, s, q }); } return G; }
/** Red de trampolines: un cordón por debajo del borde de islas y puentes, más los huecos que se saltan. */
function red(M, prof = 9.6, r = 4.8, sep = 12.6) {
  const { K, S, A } = M, D = M.discos.filter(d => d[4] || Object.values(M.islas).some(s => probe(s, d[0], d[1]).d < 0)), F = campo(D, 0, 0), L = [], lejos = (x, z) => { let m = 1e9; for (const p of L) { const d = hip(p.x - x, p.z - z); if (d < m) m = d; } return m; };
  const pon = (x, z, salto, R = r) => { let m = 1e9, y = 0; for (const d of D) { const e = hip(d[0] - x, d[1] - z) - d[2]; if (e < m) { m = e; y = d[3]; } } if (salto ? Object.values(M.islas).some(s => probe(s, x, z).d < R + .2) : m < r + .3) return false; const s = K.add(ring({ x, z, rOut: R, y: y - prof, thick: 1, style: 'cojin' })); s.baja = 1; L.push(s); return true; };
  for (const T of [S, ...A]) { let a = -1; for (let i = 0; i <= T.length; i++) { const v = i < T.length && (T[i].aire || T !== S && T[i].d === null); if (v && a < 0) a = i; if (!v && a >= 0) { const p = T[(a + i - 1) >> 1]; for (const q of [0, -9.8, 9.8]) if (lejos(p.x + p.nx * q, p.z + p.nz * q) > 8.8) pon(p.x + p.nx * q, p.z + p.nz * q, true); a = -1; } } } // debajo de cada salto
  for (const C of nivel(F, 9.2, 1.2)) for (const [x, z] of C) if (lejos(x, z) > sep - .7) pon(x, z); // el cordón
  const Q = []; for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) { const v = F.f[j * F.W + i]; if (v > r + .5 && v < 11) Q.push([Math.abs(v - 9), F.x0 + i * F.G, F.z0 + j * F.G]); } Q.sort((a, b) => a[0] - b[0]); for (const [, x, z] of Q) if (lejos(x, z) > 12.4) pon(x, z); // y lo que quede sin cubrir
  // Bolsillos estrechos entre dos orillas: un trampolín más pequeño, el que quepa
  { const E = [], I = Object.values(M.islas), via = [...S, ...A.flat()].filter(p => p.pu && !p.aire); for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) { const v = F.f[j * F.W + i], x = F.x0 + i * F.G, z = F.z0 + j * F.G; if (v > 9 || lejos(x, z) < 10.8) continue; let d = 9; for (const s of I) d = Math.min(d, probe(s, x, z).d); if (d > 2.8) for (const p of via) d = Math.min(d, hip(p.x - x, p.z - z) - p.h - 1); if (d > 2.8) E.push([d, x, z]); } E.sort((a, b) => b[0] - a[0]); for (const [d, x, z] of E) if (lejos(x, z) > 10.8) pon(x, z, true, Math.min(r, d - .3)); }
  return L;
}
/** Une todo en el objeto que esperan la partida y los gráficos. */
export function cierra(M, ex = {}) {
  const { o, K, S, A, L } = M; M.G = parrilla(M); const cojines = red(M); K.deco('meta', { ...M.punto(0, 0), h: S[0].h, G: M.G }); let e = 0; for (const s of K.S) if (s.style === 'deck') for (const p of s.loops[0]) e = Math.max(e, Math.abs(p[0]), Math.abs(p[1]));
  // Cosas fijas sobre la pista: los rivales las esquivan
  const fijos = []; for (const s of K.S) { if (!['boulder', 'block', 'post', 'trunk', 'cuna'].includes(s.style) || s.t === 'poly') continue; const p = M.cerca(s.x, s.z, s.base), q = (s.x - p.x) * p.nx + (s.z - p.z) * p.nz; if (Math.abs(q) < p.h + s.br + .5 && Math.abs(p.y - s.base) < 3) fijos.push({ s: p.s, q, r: s.style === 'cuna' ? s.hw : Math.min(s.br, s.rOut || s.br), cuna: s.style === 'cuna' }); }
  for (const s of K.S) if (s.base !== undefined && S.some(p => p.pu && p.y > s.base + 5 && hip(p.x - s.x, p.z - s.z) < p.h + 4)) s.baja = 1; // debajo de un puente: su sombra de contacto no debe pintarse arriba
  linea(M, fijos); const E = Math.ceil(e + 10);
  return { id: o.id, name: o.name, theme: o.theme, race: true, free: true, solids: K.S, decor: K.decor, pickups: [], spawns: M.G, red: cojines, main: M.islas[Object.keys(M.islas)[0]], ext: E, far: Math.ceil(E * 1.05), radar: E, R: { in: 0, out: 80 },
    via: { S, A, L, G: M.G, estilo: o.estilo, ritmo: o.ritmo || 1, turbos: M.turbos || [], rampas: M.rampas || [], cajas: M.cajas || [], fijos }, ...ex };
}
/** Trazada ideal: una goma elástica dentro de la pista. Corta por dentro en las curvas y rodea los obstáculos fijos. */
function linea({ S, n, A }, fijos) {
  const q = new Float32Array(n), lim = S.map(p => p.h - 2.4), F = fijos.filter(f => !f.cuna).map(f => ({ ...f, i: Math.round(f.s / 2) }));
  for (let it = 0; it < 500; it++) for (let i = 0; i < n; i++) { const a = S[(i + n - 3) % n], b = S[(i + 3) % n], qa = q[(i + n - 3) % n], qb = q[(i + 3) % n], p = S[i], mx = (a.x + a.nx * qa + b.x + b.nx * qb) / 2, mz = (a.z + a.nz * qa + b.z + b.nz * qb) / 2; let v = (mx - p.x) * p.nx + (mz - p.z) * p.nz; v = q[i] + (v - q[i]) * .6; q[i] = clamp(v * .996, -lim[i], lim[i]); }
  for (const f of F) for (let d = -9; d <= 9; d++) { const i = ((f.i + d) % n + n) % n, need = f.r + 2.5, dq = q[i] - f.q, w = Math.max(0, 1 - Math.max(0, Math.abs(d) - 2) / 7); if (Math.abs(dq) < need) { const lado = Math.abs(f.q) > 1 ? -Math.sign(f.q) : Math.sign(dq || 1); q[i] = clamp(q[i] + (f.q + lado * need - q[i]) * ease(w), -lim[i], lim[i]); } }
  for (let it = 0; it < 6; it++) { const g = q.slice(); for (let i = 0; i < n; i++) q[i] = (g[(i + n - 1) % n] + g[i] * 2 + g[(i + 1) % n]) / 4; } S.forEach((p, i) => p.q = q[i]);
  // Curvatura de la trazada: de ella sale la velocidad de paso por curva
  const X = S.map(p => [p.x + p.nx * p.q, p.z + p.nz * p.q]), g = i => X[(i + n) % n]; S.forEach((p, i) => { const a = g(i - 4), b = g(i), c = g(i + 4), h = Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])); p.kl = Math.abs(h) / Math.max(4, hip(c[0] - a[0], c[1] - a[1]) / 2); });
  for (const T of A) for (const p of T) { p.q = 0; p.kl = Math.abs(p.k); }
}
export { TAU, ring, probe, vn };
