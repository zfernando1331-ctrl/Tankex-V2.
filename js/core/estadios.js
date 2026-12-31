// Estadios de Tank Soccer: Costa Dorada y Cumbre Helada. SOLO datos, como el resto de arenas.
// La cancha, las porterías, los muretes, los saques, los poderes y los cojines salen de `estadio()` (maps.js) y miden lo mismo que en el estadio de siempre:
// aquí solo se decide qué hay alrededor. Todo lo que se añade queda fuera de las líneas, junto al borde, y lo que se ve sólido choca.
import { box, ring, probe } from './physics.js';
import { estadio, FIELD as F, get } from './maps.js';
const PI = Math.PI, ss = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
const hs = (i, j, s) => { const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
/** Ruido suave de valor, 0–1. */
export function vn(x, z, s = 0) { const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hs(i, j, s) * (1 - u) + hs(i + 1, j, s) * u) * (1 - v) + (hs(i, j + 1, s) * (1 - u) + hs(i + 1, j + 1, s) * u) * v; }
const caja = (x, z, a, b) => { const X = Math.abs(x) - a, Z = Math.abs(z) - b; return Math.hypot(Math.max(X, 0), Math.max(Z, 0)) + Math.min(Math.max(X, Z), 0); };
/** Metros hasta la hierba de juego (cancha más el hueco de las porterías). Negativo dentro. */
const fuera = (x, z) => Math.min(caja(x, z, F.L - F.R, F.W - F.R) - F.R, caja(Math.abs(x) - F.L - F.gd / 2, z, F.gd / 2 + 3.4, F.gw + 2.4));
/** Cuánta arena o nieve hay en cada punto (0 = hierba, 1 = nada de hierba). `isla` decide las islas de las esquinas; `P` = plantas con su corro de hierba. */
function manto(solids, [a, b, amp], isla, P = []) {
  const D = solids.filter(s => s.style === 'deck'), M = D[0], I = D.slice(1), o = {};
  return (x, z) => {
    const n = vn(x * .13, z * .13, 1) - .5, m = vn(x * .34, z * .34, 2) - .5; if (Math.abs(x) < 92 && Math.abs(z) < 62) { let k = ss(a, b, fuera(x, z) + n * amp + m * amp * .45); for (const p of P) { const d = Math.hypot(x - p[0], z - p[1]); if (d < 4) k *= ss(p[2] * .45, p[2], d + m * 1.6); } return k; }
    for (const s of I) { if (Math.hypot(x - s.x, z - s.z) > s.br + 4) continue; return isla(-probe(s, x, z, o).d, n, m, x - s.x, z - s.z); } void M; return 1;
  };
}
/** Caja que choca, apoyada en y. */
const bulto = (K, x, y, z, w, l, h, yaw = 0) => K.add(box({ x, z, w, l, yaw, y: y + h, bottom: y, base: y, style: 'block' }));
const palo = (K, x, y, z, r, h) => K.add(ring({ x, z, rOut: r, y: y + h, bottom: y, base: y, style: 'post' }));

export const MAR = -16.4; // nivel del agua en Costa Dorada: los cojines (a −15) flotan justo encima
function buildCosta() {
  const palmas = [], palma = (K, x, y, z, s) => { K.tree(x, y, z, s, 'palma'); palmas.push([x, z, 2.6 * s]); };
  const m = estadio({ id: 'costa', name: 'Costa Dorada', theme: 'costa', ext: 140, arbol: palma, matas: [],
    poste(K, x, y, z, r, h, s) { palo(K, x, y, z, r, h); K.deco('mastil', { x, y, z, r, h, s }); },
    isla(K, i, x, z, y, k) { // cabaña de palma o torre de salvavidas, mirando a la cancha
      const X = x - k * 2, Z = z - 7.4, yaw = z < 0 ? 0 : PI; if (i & 1) { bulto(K, X, y, Z, 4.6, 4.6, 7.6, yaw); K.deco('torre', { x: X, y, z: Z, yaw }); } else { bulto(K, X, y, Z, 9, 5.4, 5.4, yaw); K.deco('palapa', { x: X, y, z: Z, yaw, w: 9, l: 5.4 }); }
      palma(K, x - k * 13.5, y, z - 3.5, .85); palma(K, x + k * 1.5, y, z + 10.5, .78); K.deco('sombrilla', { x: x + k * 13, y, z: z + 1.5, s: .9, c: i }); palo(K, x + k * 13, y, z + 1.5, .3, 4);
    },
    extra(K) {
      for (const s of [-1, 1]) { palma(K, s * 1.6, 0, s * 51.6, .98);
        for (const k of [-1, 1]) { palma(K, s * 20.5, 0, k * 51.2, .92); palma(K, s * 51, 0, k * 50.9, 1.06); palma(K, s * 82.4, 0, k * 9.5, 1.08);
          { const x = s * 77.6, z = k * 31.6; palo(K, x, 0, z, .3, 4.4); K.deco('sombrilla', { x, y: 0, z, s: 1, c: s > 0 ? 1 : 0 }); for (const q of [-1, 1]) { const u = x + s * 1.9, v = z + q * 1.25; bulto(K, u, 0, v, 3.1, 1.15, .75); K.deco('tumbona', { x: u, y: 0, z: v, yaw: s > 0 ? -PI / 2 : PI / 2, c: q + 1 }); } } }
        { const x = s * 35.5, z = -s * 51.4; bulto(K, x, 0, z, 3.6, .9, 3.4); K.deco('tablas', { x, y: 0, z, yaw: s > 0 ? 0 : PI, c: s }); }
        { const x = s * 36, z = s * 51.2; palo(K, x, 0, z, 1.25, 1.5); K.deco('castillo', { x, y: 0, z }); }
        { const x = s * 81.8; bulto(K, x, 0, 0, 2.5, 5.6, 1.3, .22 * s); K.deco('barca', { x, y: 0, z: 0, yaw: .22 * s, s }); }
      }
    } });
  m.cover = manto(m.solids, [2.2, 4.8, 4.6], (d, n, k, x, z) => Math.max(1 - ss(2.4, 5.4, d + n * 3 + k * 1.4), ss(4.4, 2.2, Math.hypot(x * .8, z + 5.5) + k * 2), ss(1.6, .5, Math.abs(z + 2 - Math.abs(x) * .3) + k * 1.4) * ss(9, 7, Math.abs(x))), palmas);
  return m;
}
function buildCumbre() {
  const pinos = [], pino = (K, x, y, z, s) => { K.tree(x, y, z, s, 'abeto'); pinos.push([x, z, 1.9 * s]); };
  const m = estadio({ id: 'cumbre', name: 'Cumbre Helada', theme: 'cumbre', ext: 140, arbol: pino, matas: [],
    poste(K, x, y, z, r, h, s) { palo(K, x, y, z, r, h); K.deco('farol', { x, y, z, r, h, s }); },
    isla(K, i, x, z, y, k) { // refugio de troncos con chimenea
      const X = x - k * 2, Z = z - 7, yaw = z < 0 ? 0 : PI; bulto(K, X, y, Z, 8.6, 6.4, 7.2, yaw); K.deco('refugio', { x: X, y, z: Z, yaw, w: 8.6, l: 6.4, i }); pino(K, x - k * 13.2, y, z - 4, .9); pino(K, x + k * 13, y, z - 1.5, .72); pino(K, x + k * 1.5, y, z + 10.5, .66);
    },
    extra(K) {
      for (const s of [-1, 1]) { pino(K, s * 1.6, 0, s * 51.6, .9);
        for (const k of [-1, 1]) { pino(K, s * 20.5, 0, k * 51.2, .84); pino(K, s * 51, 0, k * 50.9, 1); pino(K, s * 82.4, 0, k * 9.5, 1.04); pino(K, s * 78.6, 0, k * 31.8, .74); }
        { const x = s * 35.5, z = -s * 51.2; palo(K, x, 0, z, 1.35, 3.6); K.deco('muneco', { x, y: 0, z, yaw: z < 0 ? 0 : PI, s }); }
        { const x = s * 36, z = s * 51.3; bulto(K, x, 0, z, 4.4, 1.7, 1.7); K.deco('lena', { x, y: 0, z, yaw: 0 }); }
        { const x = s * 82, z = 0; palo(K, x, 0, z, 1.9, 3.4); K.deco('cristal', { x, y: 0, z, s: 1, sd: s + 2 }); }
        K.rock(s * 61, 0, s * 50.2, 1.7, 1.7, 90 + s);
      }
    } });
  m.cover = manto(m.solids, [1.4, 3.8, 4.8], (d, n, k) => 1 - .9 * ss(.10, .24, n) * ss(4, 7, d + k * 2), []); void pinos;
  return m;
}
export const costa = () => get('costa', buildCosta), cumbre = () => get('cumbre', buildCumbre);
