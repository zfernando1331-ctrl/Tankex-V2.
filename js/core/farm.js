// La Granja: una sola isla grande. SOLO datos, como el resto de arenas; el tornado vive en storm.js y el dibujo en view/farm.js.
import { box, ring, probe } from './physics.js';
import { kit, organic, trace } from './maps.js';
const TAU = Math.PI * 2;
export function buildFarm() {
  const K = kit(), { add, deco, site } = K, out = organic(0, 0, 88, 76, .035, 17), main = K.deck([out], 0, { deep: 1.3 });
  // ---------- Caminos de tierra: una vuelta irregular, dos cruces y la plaza ----------
  const loop = Array.from({ length: 28 }, (_, i) => { const a = i / 28 * TAU, r = 37 + Math.sin(a * 3 + .6) * 2.6 + Math.sin(a * 5) * 1.2; return [Math.cos(a) * r * 1.08, Math.sin(a) * r]; });
  const wavy = (a, b, n, w) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), q = Math.sin(u * 7 + w) * 1.8 * Math.sin(u * Math.PI); return [a[0] + dx * u - dz / l * q, a[1] + dz * u + dx / l * q]; });
  deco('camino', { P: loop, w: 8.5, closed: true }); deco('camino', { P: wavy([-76, 2], [77, -3], 22, 1), w: 7.5 }); deco('camino', { P: wavy([3, -66], [-2, 66], 20, 2), w: 7.5 });
  deco('camino', { P: wavy([-29, -21], [-45, -36], 5, 0), w: 9 }); deco('camino', { P: wavy([31, -19], [49, -37], 5, 0), w: 6 });
  // ---------- Granero, silo y molino ----------
  { const x = -52, z = -42, yaw = Math.atan2(-x, -z), W = 17, L = 23, H = 8.6, c = Math.cos(yaw), s = Math.sin(yaw); add(box({ x, z, w: W, l: L, yaw, y: H, bottom: 0, base: 0, style: 'post' }));
    // tejado a cuatro aguas con pendiente: se puede aterrizar encima
    for (const k of [-1, 1]) for (const [a, b, ya, yb] of [[9.3, 5.7, 8.2, 12.6], [5.8, 0, 12.5, 14.8]]) { const o = k * (a + b) / 2; add(box({ x: x + c * o, z: z - s * o, w: L + 1.6, l: a - b, yaw: yaw - k * Math.PI / 2, y0: ya, y1: yb, thick: .9, base: 0, style: 'roof' })); }
    add(box({ x, z, w: 11, l: L, yaw, y: 12.2, bottom: 8, base: 0, style: 'roof' })); deco('granero', { x, y: 0, z, yaw, W, L, H }); }
  add(ring({ x: -69, z: -22, rOut: 3.7, y: 16, bottom: 0, base: 0, style: 'post' })); deco('silo', { x: -69, y: 0, z: -22, r: 3.5, h: 14 });
  add(ring({ x: 55, z: -42, rOut: 5, y: 15, bottom: 0, base: 0, style: 'post' })); deco('molino', { x: 55, y: 0, z: -42, r: 5, h: 14.5, yaw: Math.atan2(-55, 42) });
  // ---------- Maizales con su cerca ----------
  const fence = (ax, az, bx, bz) => { const l = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az); add(box({ x: (ax + bx) / 2, z: (az + bz) / 2, w: .5, l, yaw, y: 1.35, bottom: 0, base: 0, style: 'cerca' })); deco('cerca', { ax, az, bx, bz, y: 0 }); };
  for (const [x, z, w, l, yaw, gap] of [[53, 40, 26, 24, .72, 1], [-54, 38, 24, 26, -.78, -1], [20, -57, 24, 13, .06, 1]]) {
    deco('campo', { x, y: 0, z, w, l, yaw }); const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, v) => [x + c * u + s * v, z - s * u + c * v], a = w / 2 + 1.2, b = l / 2 + 1.2;
    fence(...P(-a, -b), ...P(-a, b * .25)); fence(...P(a, -b * .25), ...P(a, b)); fence(...P(gap * a, gap * b), ...P(-gap * a * .15, gap * b)); deco('espanta', { x: P(2, -1)[0], y: 0, z: P(2, -1)[1], yaw: Math.atan2(-x, -z) });
  }
  // Cercas del borde: a tramos, para que un buen impulso siga contando
  main.loops[0].forEach((p, i, L) => { if (i % 5 > 1) return; const q = L[(i + 1) % L.length], k = 1 - 2.2 / Math.hypot(p[0], p[1]), a = [p[0] * k, p[1] * k], b = [q[0] * k, q[1] * k]; if (Math.abs(p[0]) < 9 || Math.abs(p[1]) < 9 || K.S.some(o => ['post', 'cerca'].includes(o.style) && probe(o, a[0], a[1]).d < 3)) return; fence(...a, ...b); });
  // ---------- Heno, carretas, calabazas y árboles ----------
  const roll = (x, z, yaw, r = 1.75, l = 3) => { add(box({ x, z, w: l, l: r * 1.7, yaw, y: r * 1.9, bottom: 0, base: 0, style: 'block' })); deco('paca', { x, y: 0, z, yaw, r, l }); };
  for (const [x, z, a] of [[-14, 12, .5], [16, -13, 1.9], [-17, -15, 2.4], [15, 17, -.4], [31, 9, 1.2], [-30, 11, .2], [7, 48, 1.7], [-12, -48, .9], [69, 4, 2.2], [-66, 12, 1], [33, -52, .3], [-24, 56, 2.8]]) roll(x, z, a);
  for (const [x, z, a] of [[24, 50, .3], [-32, -56, 1.1], [71, -18, .2], [-13, 27, 1.4]]) { add(box({ x, z, w: 5.2, l: 3.4, yaw: a, y: 3.1, bottom: 0, base: 0, style: 'block' })); deco('pila', { x, y: 0, z, yaw: a }); }
  for (const [x, z, a] of [[-29, -13, .9], [27, 28, -.7]]) { add(box({ x, z, w: 3.4, l: 6.4, yaw: a, y: 3, bottom: 0, base: 0, style: 'block' })); deco('carreta', { x, y: 0, z, yaw: a }); }
  for (const [x, z] of [[-37, -46], [-40, -53], [42, -47], [62, -29], [-60, -14]]) deco('calabazas', { x, y: 0, z });
  for (const [x, z, s] of [[-78, 20, 1.1], [-71, -52, 1], [-20, 68, 1.15], [22, 66, 1], [80, 14, 1.1], [75, -34, 1], [-10, -69, .95], [40, -62, 1.05], [-76, -6, .9], [68, 57, 1], [-69, 54, .95]]) K.tree(x, 0, z, s);
  for (const [x, z, r, h, d] of [[-36, 62, 2.4, 2.2, 211], [72, 33, 2.2, 2, 212], [-22, -65, 2.2, 2.2, 213], [66, -53, 2.6, 2.4, 214]]) K.rock(x, 0, z, r, h, d);
  // ---------- Poderes, salidas y cojines ----------
  for (const [x, z] of [[0, 0], [20, 0], [-20, 0], [0, 22], [0, -24], [40, -8], [-41, 9], [12, 37], [-11, -37], [53, 40], [-54, 38], [20, -57], [62, -8], [-62, 2], [2, 60], [-34, -26], [36, -24], [30, 40], [-32, 34], [68, 22]]) site(x, 0, z);
  for (let i = 0; i < 8; i++) { const p = loop[Math.round((i + .4) * 3.5) % 28]; K.spawn(p[0], 0, p[1]); }
  K.tramp(-24, 0, 24, 3.2, 21); K.tramp(24, 0, -29, 3.2, 21); K.tramp(58, 0, 14, 3, 21); K.tramp(-6, 0, 57, 3, 21);
  const rail = trace([main], [0, 100], 9.5, 15), n = 13; for (let i = 0; i < n; i++) add(ring({ x: 0, z: 0, rOut: 5.5, y: -15, thick: 1, bounce: 34, home: 11, style: 'orbit', orbit: { rail, a: i / n * rail.length, w: .22 } }));
  return { id: 'farm', name: 'La Granja', theme: 'farm', free: true, solids: K.S, decor: K.decor, pickups: K.pickups, spawns: K.spawns, main, ext: 100, far: 132, radar: 100, rim: Math.max(...out.map(p => Math.hypot(...p))), R: { in: 0, out: 76 } };
}
