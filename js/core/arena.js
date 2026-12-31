// Diseño del mapa. Es SOLO datos: para crear otro mapa, exporta otra función igual
// y agrégala a MAPS. Física, IA y gráficos lo leen todo de aquí.
import { box, ring } from './physics.js';
import { CFG } from '../config.js';
import { temple, peaks, pitch, farm } from './maps.js';
import { costa, cumbre } from './estadios.js';
import { ardiente } from './ardiente.js';
import { cristal } from './cristal.js';
const D = Math.PI / 180, G = CFG.gravity;
/** Tamaño del mapa: 1 = original, 1.25 = 25 % más ancho. Los radios se escriben en medida original. */
export const K = 1.25;
const at = (r, deg) => ({ x: Math.cos(deg * D) * r, z: Math.sin(deg * D) * r }), pol = (r, deg) => at(r * K, deg);
const tan = deg => -deg * D;            // yaw que apunta en tangente
const rad = deg => Math.PI / 2 - deg * D; // yaw que apunta hacia afuera

function launchTo(from, y, to, ty, vy) {
  const t = (vy + Math.sqrt(vy * vy - 2 * G * (ty - y))) / G;
  return { x: (to.x - from.x) / t, y: vy, z: (to.z - from.z) / t, to: { x: to.x, y: ty, z: to.z } };
}

export function donut() {
  const S = [], pickups = [], spawns = [];
  const add = s => (S.push(s), s);
  const R = { in: 30 * K, out: 74 * K };
  add(ring({ x: 0, z: 0, rIn: R.in, rOut: R.out, y: 0, thick: 5, style: 'ring' }));
  // Cuerpo de roca: colisión bajo la isla para que nadie la atraviese por debajo
  add(ring({ x: 0, z: 0, rIn: 36 * K, rOut: 68 * K, y: -4.9, thick: 9, style: 'rock' }));
  add(ring({ x: 0, z: 0, rIn: 44 * K, rOut: 60 * K, y: -13.8, thick: 12, style: 'rock' }));

  const island = (p, r, y, o = {}) => {
    add(ring({ ...p, rOut: r, y, thick: 2.5, style: 'island', ...o }));
    add(ring({ ...p, rOut: r * 0.72, y: y - 2.4, thick: r * 0.6, style: 'rock' }));
  };
  // Isla central elevada con cuatro puentes estrechos
  island({ x: 0, z: 0 }, 13, 7);
  add(ring({ x: 0, z: 0, rOut: 1.7, y: 10.4, bottom: 7, kick: 17, style: 'bumper' }));

  for (let k = 0; k < 4; k++) {
    const a = k * 90, m = a + 45;
    // Puente radial al centro
    { const r0 = 12.4, r1 = R.in + 0.6, p = at((r0 + r1) / 2, m);
      add(box({ ...p, w: 4.6, l: r1 - r0, yaw: rad(m), y0: 7, y1: 0, thick: 0.9, style: 'bridge' })); }
    // Meseta sobre pilares: refugio abajo, mirador arriba
    { const p = pol(52, m), H = 5.4, tx = -Math.sin(m * D), tz = Math.cos(m * D);
      add(box({ ...p, w: 16, l: 16, yaw: tan(m), y: H, thick: 1.1, style: 'slab' }));
      for (const s of [-1, 1]) {
        add(box({ x: p.x + tx * s * 16, z: p.z + tz * s * 16, w: 7.4, l: 16, yaw: tan(m),
          y0: s < 0 ? 0 : H, y1: s < 0 ? H : 0, bottom: -0.2, style: 'ramp' }));
        for (const q of [-1, 1]) {
          const c = at(52 * K + q * 7, m);
          add(ring({ x: c.x + tx * s * 7, z: c.z + tz * s * 7, rOut: 0.7, y: H - 1, bottom: 0, style: 'pillar' }));
        }
      }
      // Parapetos en la meseta
      const c = at(52 * K + 7.4, m);
      add(box({ ...c, w: 0.9, l: 9, yaw: tan(m), y: H + 1.3, bottom: H, style: 'wall' })); }
    // Isla exterior unida por puente estrecho
    { const p = pol(98, a); island(p, 11.5, 3);
      const b0 = R.out - 0.5, b1 = 98 * K - 11, b = at((b0 + b1) / 2, a);
      add(box({ ...b, w: 4.4, l: b1 - b0, yaw: rad(a), y0: 0, y1: 3, thick: 0.9, style: 'bridge' }));
      const t = pol(103, a);
      add(ring({ ...t, rOut: 2.6, y: 3.35, bottom: 3, style: 'launch', launch: launchTo(t, 3.35, pol(62, a + 14), 0, 27) }));
      pickups.push({ ...pol(96, a), y: 3 }); }
    // Isla alta: se llega volando
    { const p = pol(105, m); island(p, 10.5, 9);
      const from = pol(69.5, m);
      add(ring({ ...from, rOut: 2.8, y: 0.35, bottom: 0, style: 'launch', launch: launchTo(from, 0.35, p, 9, 29) }));
      const back = pol(110.5, m);
      add(ring({ ...back, rOut: 2.4, y: 9.35, bottom: 9, style: 'launch', launch: launchTo(back, 9.35, pol(52, m), 5.4, 27) })); }
    // Disco elástico en las alturas
    { const p = pol(52, a), f = pol(39, a + 21);
      add(ring({ ...p, rOut: 8, y: 14, thick: 1, bounce: 7, style: 'elastic' }));
      add(ring({ ...f, rOut: 2.6, y: 0.35, bottom: 0, style: 'launch', launch: launchTo(f, 0.35, p, 14, 32) }));
      pickups.push({ ...p, y: 14 }); }
    // Trampolines verticales
    { const p = pol(65, a + 68); add(ring({ ...p, rOut: 3.6, y: 0.4, bottom: 0, bounce: 21, style: 'tramp' })); }
    // Obstáculos y coberturas
    { const w = (r, d, wd, l, h, yaw) => add(box({ ...pol(r, d), w: wd, l, yaw, y: h, bottom: 0, style: 'wall' }));
      w(48, a, 1.4, 9, 2.6, tan(a)); w(57, a, 1.4, 9, 2.6, tan(a));
      w(66, a + 22, 1.4, 7, 2.4, rad(a + 22) + 0.4); w(42, a - 18, 1.4, 6, 2.4, rad(a - 18) - 0.5);
      add(ring({ ...pol(36.5, a + 6), rOut: 1.7, y: 3, bottom: 0, kick: 17, style: 'bumper' }));
      add(ring({ ...pol(60, a - 20), rOut: 1.7, y: 3, bottom: 0, kick: 17, style: 'bumper' }));
      // Coberturas extra: el espacio ganado no queda vacío
      w(43, a + 31, 1.4, 7, 2.4, tan(a + 31) + 0.35); w(61, a + 81, 1.4, 7, 2.4, tan(a + 81) - 0.4);
      // Rampas de salto
      add(box({ ...pol(63, a + 13), w: 5, l: 7, yaw: tan(a + 13) + (k % 2 ? Math.PI : 0), y0: 0, y1: 2.3, bottom: -0.2, style: 'ramp' })); }
    // Árboles
    for (const [r, d] of [[71, 30], [32.8, 70]])
      add(ring({ ...pol(r, a + d), rOut: 0.6, y: 3.6, bottom: 0, style: 'tree' }));
    // Barandas en parte del borde: el resto está peligrosamente abierto
    for (const d of [24, 29, 34, 74, 79]) add(box({ ...pol(73.4, a + d), w: 0.6, l: 7, yaw: tan(a + d), y: 1.1, bottom: 0, style: 'rail' }));
    for (const d of [2, 12, 78]) add(box({ ...pol(30.7, a + d), w: 0.6, l: 5.2, yaw: tan(a + d), y: 1.1, bottom: 0, style: 'rail' }));
    spawns.push({ ...pol(52, a + 16), y: 0 }, { ...pol(44, a + 74), y: 0 });
    pickups.push({ ...pol(52, m), y: 0 });
  }
  pickups.push({ ...pol(6, 0), y: 7 }, { ...pol(6, 180), y: 7 });
  for (let k = 0; k < 4; k++) for (const [r, d, y] of [[52, 45, 5.4], [102, 45, 9], [69, 57, 0], [37, 56, 0], [55, 82, 0]]) pickups.push({ ...pol(r, k * 90 + d), y });
  // Segunda oportunidad: rebotadores que patrullan el vacío
  for (let i = 0; i < 15; i++) add(ring({ ...pol(84, i * 24), rOut: 5.5, y: -15, thick: 1, bounce: 34, home: -11, style: 'orbit', orbit: { r: 84 * K, a: i * 24 * D, w: 0.04 } }));
  for (let i = 0; i < 5; i++) add(ring({ ...pol(20.5, i * 72), rOut: 5, y: -15, thick: 1, bounce: 33, home: 7, style: 'orbit', orbit: { r: 20.5 * K, a: i * 72 * D, w: -0.1 } }));
  return { id: 'donut', name: 'La Rosquilla', solids: S, pickups, spawns, R };
}
/** Orden de la selección. `free` = contorno libre (los rivales usan la malla de navegación para saber dónde hay suelo). */
export const MAPS = { donut, temple, peaks, farm, ardiente, cristal, pitch, costa, cumbre }; // los tres últimos son los estadios de Tank Soccer
/** Arenas de Sky Wars en su orden de rotación. Una nueva se añade aquí y en MAPS. */
export const ARENAS = ['ardiente', 'cristal', 'donut', 'temple', 'peaks', 'farm'];
/** Estadios en su orden de rotación. Uno nuevo se añade aquí y en MAPS. */
export const SEDES = ['costa', 'cumbre', 'pitch'];
