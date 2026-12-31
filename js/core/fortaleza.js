// Fortaleza de Cristal: el mapa de asedio de Zona de Combate. SOLO datos: lo que choca (`solids`) y lo que se dibuja (`decor`).
// Dos fortalezas frente a frente y, en medio, un cañón que se cruza por cinco puentes o por el fondo. Cada pieza se coloca dos veces: tal cual para el azul (x < 0) y girada media vuelta para el rojo.
import { box, ring, poly } from './physics.js';
import { kit, organic } from './maps.js';
import { probe } from './physics.js';
import { vn } from './estadios.js';
const PI = Math.PI, hipo = Math.hypot;
export const LIM = { x: 118, z: 74 }, FONDO = -3.6, PATIO = 2.4, CX = 96; // medio largo y medio ancho; fondo del cañón; suelo de la fortaleza; distancia de cada cristal al centro
export const CARRIL = 38;
/** Orilla azul del cañón, de norte a sur. Las muescas son las rampas que bajan al fondo. La orilla roja es la misma, girada. */
const ORILLA = [[-3, -67], [-8, -64], [-11, -57], [-10, -47], [-11.6, -39.2], [-21, -39.2], [-21, -33.8], [-11.6, -33.8], [-10.4, -26], [-12, -17], [-11, -8], [-10.6, 0], [-11.6, 9.8], [-21, 9.8], [-21, 15.2], [-11.6, 15.2], [-10.6, 24], [-12.4, 34], [-11, 44], [-12, 54], [-9, 62], [-4, 66]];
/** Coberturas del campo, lado azul: tipo, x, z. */
const CAMPO = [['agujas', -58, -14], ['ruina', -60, 15], ['muros', -29, -14], ['cubos', -26, 7], ['agujas', -33, 13], ['rocas', -20, -21], ['arco', -46, -21], ['arco', -47, 25], ['cubos', -57, -31], ['muros', -61, 35], ['bosque', -66, -56], ['bosque', -66, 56], ['ruina', -18, 33], ['rocas', -17, -61], ['agujas', -15.5, 66], ['bosque', -92, -52], ['bosque', -93, 53], ['rocas', -79, -40], ['cubos', -77, 43], ['muros', -104, -38], ['agujas', -106, 41], ['ruina', -56, -64], ['cubos', -54, 67], ['bosque', -31, 33], ['rocas', -64, -2.5]];
let G = null;
export const fortaleza = () => G ||= traza();
function traza() {
  const K = kit(), { add, deco } = K, L = ORILLA, hueco = [...L, ...L.map(([x, z]) => [-x, -z])];
  const suelo = add(poly({ loops: [organic(0, 0, LIM.x * 1.47, LIM.z * 1.69, .012, 5), hueco], y: 0, thick: -FONDO, style: 'deck', llano: true, }));
  add(poly({ loops: [organic(0, 0, 27, 72, .01, 7)], y: FONDO, thick: 3, style: 'lecho', baja: true })); deco('lecho', { loops: [hueco], y: FONDO });
  const caja = (k, x, z, w, l, y0, y1, o = {}) => { const s = add(box({ x, z, w, l, yaw: o.yaw || 0, y: y1, bottom: y0, base: y0, style: 'zona', ...(o.baja ? { baja: true } : {}) })); if (k) deco(k, { x, z, w, l, y0, y1, yaw: 0, ...o }); return s; };
  const rampa = (x, z, w, l, yaw, y0, y1, o = {}) => { add(box({ x, z, w, l, yaw, y0, y1, bottom: Math.min(y0, y1) - .2, base: 0, style: 'zona', baja: true })); deco('rampa', { x, z, w, l, yaw, y0, y1, ...o }); };
  /** Puente por una lista de puntos [x, y, z], con barandas a tramos: se puede saltar al cañón. */
  const puente = (P, w, o = {}) => { for (let i = 0; i + 1 < P.length; i++) { const [ax, ay, az] = P[i], [bx, by, bz] = P[i + 1], l = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az), k = (by - ay) / l, e = .12, x = (ax + bx) / 2, z = (az + bz) / 2, c = Math.cos(yaw), n = Math.sin(yaw); add(box({ x, z, w, l: l + e * 2, yaw, y0: ay - k * e, y1: by + k * e, thick: .8, style: 'zona', baja: true })); if (!(i & 1) || o.cerrado) for (const q of [-1, 1]) add(box({ x: x + c * q * (w / 2 - .2), z: z - n * q * (w / 2 - .2), w: .4, l, yaw, y0: ay + .85, y1: by + .85, thick: .9, style: 'zona' })); } deco('puente', { P, w, ...o }); };
  for (const s of [1, -1]) {
    const eq = s > 0 ? 0 : 1, g = s > 0 ? 0 : PI, B = (k, x, z, w, l, y0, y1, o) => caja(k, s * x, s * z, w, l, y0, y1, { eq, s, ...o }), R = (x, z, w, l, yaw, y0, y1, o) => rampa(s * x, s * z, w, l, yaw + g, y0, y1, { eq, ...o }), D = (k, x, y, z, o = {}) => deco(k, { x: s * x, y, z: s * z, eq, s, ...o, yaw: (o.yaw || 0) + g }), aro = (x, z, r, y0, y1, o = {}) => add(ring({ x: s * x, z: s * z, rOut: r, y: y1, bottom: y0, base: y0, style: 'zona', ...o }));
    const gema = (x, y, z, r, h, sd, c = eq ? 3 : 0) => { aro(x, z, r * .82, y - .3, y + h * .6); D('gema', x, y, z, { r, h, sd, c }); }, arbol = (x, z, k) => { aro(x, z, .4 * k + .12, 0, 5, { style: 'trunk' }); D('cerezo', x, 0, z, { s: k }); }, columna = (x, y, z, r, h) => { aro(x, z, r, y, y + h); D('columna', x, y, z, { r, h }); };
    // ---------- Fortaleza: patio elevado, muralla con almenas, tres puertas y cuatro torres ----------
    B('bastion', -95.5, 0, 47, 52, 0, PATIO, { baja: true }); R(-67.6, 0, 9, 9.4, -PI / 2, 0, PATIO, { ancha: 1 }); R(-91.5, -30.5, 6.4, 9.4, 0, 0, PATIO); R(-91.5, 30.5, 6.4, 9.4, PI, 0, PATIO);
    for (const e of [-1, 1]) {
      B('lienzo', -72.7, e * 13.4, 1.2, 17.8, PATIO, 5.9, { alm: 1 }); for (const q of [6.2, 9.2, 12.2, 15.2, 18.2, 21.2]) B('almena', -72.7, e * q, 1.2, 1.2, 5.9, 6.9); // muralla del frente: se dispara entre almenas
      B('lienzo', -81.6, e * 25.3, 12.4, 1.2, PATIO, 6.3, { alm: 1 }); B('lienzo', -103.6, e * 25.3, 16.8, 1.2, PATIO, 6.3, { alm: 1 });
      B('adarve', -74.9, e * 14, 3.2, 16, PATIO, 4.9, { baja: true }); R(-77.7, e * 13.6, 2.4, 8.8, e > 0 ? 0 : PI, PATIO, 4.9, { alta: 1 }); B('adarve', -77.7, e * 19.9, 2.4, 3.9, PATIO, 4.9, { baja: true });
      aro(-73, e * 25, 3.2, 0, 9.6); D('torre', -73, 0, e * 25, { r: 3.2, h: 9.6 }); aro(-115, e * 25, 3.6, 0, 11.4); D('torre', -115, 0, e * 25, { r: 3.6, h: 11.4 });
      aro(-73, e * 4.9, .95, 0, 7.6); D('pilono', -73, 0, e * 4.9, { r: .95, h: 7.6 }); for (const x of [-87.6, -95.4]) { aro(x, e * 25.3, .85, 0, 7.4); D('pilono', x, 0, e * 25.3, { r: .85, h: 7.4 }); }
      // Coberturas del patio alrededor del cristal
      B('murete', -84.6, e * 7.4, .7, 5, PATIO, 3.5); B('murete', -91.6, e * 14.4, 5, .7, PATIO, 3.5); B('murete', -103.6, e * 13.2, 4.4, .7, PATIO, 3.5); B('murete', -105.6, e * 5.6, .7, 4.6, PATIO, 4.2); gema(-83.4, PATIO, e * 19.8, 1.5, 4.6, 30 + e); gema(-101, PATIO, e * 20, 1.7, 5.4, 34 + e); B('cubo', -79.2, e * 5.6, 1.4, 1.4, PATIO, 3.8);
      D('estandarte', -71.7, 5.2, e * 13.4, { yaw: PI / 2 }); D('estandarte', -71.7, 5.2, e * 7.4, { yaw: PI / 2 });
      // Lanzadera: sale volando por encima de la muralla y acorta el regreso al frente
      K.jump(s * -81.6, PATIO, s * e * 12.6, { x: s * -35, y: 0, z: s * e * 24 }, 26, 1.9);
    }
    B('cubo', -80.6, 0, 1.6, 1.6, PATIO, 3.9); D('arcogrande', -73, 0, 0, { yaw: PI / 2 });
    aro(-CX, 0, 6.2, PATIO, 2.95, { baja: true }); aro(-CX, 0, 4.4, PATIO, 3.5, { baja: true }); D('podio', -CX, PATIO, 0); aro(-CX, 0, 2.6, 3.5, 14.5, { style: 'cristal', cr: eq });
    // ---------- Mesetas de los flancos ----------
    for (const [x, z, rx, rz, y, sd] of [[-34, -52, 15, 11, 4.2, 11], [-34, 54, 14.4, 10.4, 3.2, 12]]) add(poly({ loops: [organic(s * x, s * z, rx, rz, .02, sd, 2.4)], y, thick: y, style: 'deck', mesa: true }));
    R(-53, -52, 5, 11, PI / 2, 0, 4.2); R(-31, -37, 5, 11, PI, 0, 4.2); R(-52, 54, 5, 9, PI / 2, 0, 3.2); R(-38, 39.8, 5, 9, 0, 0, 3.2);
    gema(-38, 4.2, -57, 2, 6.4, 41); B('murete', -26, -47.6, 4.4, .7, 4.2, 5.3); B('murete', -23.4, -54.8, .7, 4, 4.2, 5.3); gema(-31, 3.2, 59, 1.9, 5.8, 42); B('murete', -25.4, 50, .7, 4.4, 3.2, 4.3); B('cubo', -41, 57, 1.5, 1.5, 3.2, 4.7);
    // ---------- Puesto avanzado: el alto del camino central ----------
    B('puesto', -44, 0, 12, 11, 0, 1.6, { baja: true }); R(-35.6, 0, 5, 5, -PI / 2, 0, 1.6); R(-52.4, 0, 5, 5, PI / 2, 0, 1.6); gema(-44, 1.6, 0, 1.9, 7.2, 43); for (const [x, z, w, l] of [[-38.6, -4, .7, 3], [-38.6, 4, .7, 3], [-49.4, -4, .7, 3], [-49.4, 4, .7, 3]]) B('murete', x, z, w, l, 1.6, 2.7);
    // ---------- Rampas al fondo del cañón y coberturas de abajo ----------
    R(-16.2, -36.5, 5, 9.7, -PI / 2, FONDO, 0, { fondo: 1 }); R(-16.2, 12.5, 5, 9.7, -PI / 2, FONDO, 0, { fondo: 1 }); gema(-5, FONDO, -47, 1.6, 4, 51, 1); gema(-6.4, FONDO, -7, 1.3, 2.9, 52, 1); gema(-5.4, FONDO, 29, 1.7, 3.6, 53, 1); B('cubo', -3, -20, 1.4, 1.4, FONDO, FONDO + 1.4); B('cubo', 3.6, -31, 1.4, 1.4, FONDO, FONDO + 1.4); K.rock(s * -4, FONDO, s * 46, 1.7, 1.9, 61);
    // ---------- Campo ----------
    { let n = 60; for (const [k, X, Z] of CAMPO) { n += 3; switch (k) {
      case 'agujas': gema(X, 0, Z, 1.9, 6.4, n, 1); gema(X + 3, 0, Z + 1.8, 1.2, 3.4, n + 1, 2); B('murete', X - 2.4, Z + 2.6, 3, .7, 0, 1.1); break;
      case 'ruina': B('murete', X, Z, 5.4, .8, 0, 1.15); B('murete', X - 2.4, Z + 2.5, .8, 4, 0, 2.6, { rota: 1 }); columna(X + 3.6, 0, Z + 2.4, .62, 4.4); break;
      case 'muros': B('murete', X, Z, .8, 4.6, 0, 1.1); B('murete', X + 2.6, Z + 4, 4, .8, 0, 1.1); break;
      case 'cubos': B('cubo', X, Z, 1.5, 1.5, 0, 1.5); B('cubo', X - 1.7, Z + .2, 1.6, 1.6, 0, 2.7); B('cubo', X + .3, Z + 1.8, 1.4, 1.4, 0, 1.3); break;
      case 'rocas': K.rock(s * X, 0, s * Z, 2, 2.4, n); K.rock(s * (X + 3), 0, s * (Z + 1.4), 1.2, 1.2, n + 1); break;
      case 'arco': for (const q of [-2.6, 2.6]) aro(X, Z + q, .85, 0, 5); D('arco', X, 0, Z); B('murete', X + 2.6, Z + 3.4, .7, 3, 0, 1.1); break;
      case 'bosque': arbol(X, Z, 1); arbol(X + 5, Z + 2.6, .85); arbol(X - 3.6, Z + 4, .92); K.rock(s * (X + 1), 0, s * (Z + 4.6), 1.2, 1.1, n); break;
    } } }
    // ---------- Fuera del límite: agujas enormes que cierran el valle ----------
    for (const [x, z, r, h, c] of [[-128, -44, 6, 24, 1], [-131, 40, 7, 28, 2], [-96, -86, 6, 22, 1], [-58, -88, 7, 26, 2], [-18, -86, 5, 20, 1], [-104, 87, 6, 24, 2], [-70, 86, 5, 18, 1], [-34, 89, 7, 27, 1]]) D('gema', x, 1, z, { r, h, sd: 90 + (x + z | 0), c, lejos: 1 });
    for (const [x, z, k] of [[-112, -84, 1.3], [-78, -83, 1.15], [-38, -83, 1.2], [-86, 84, 1.25], [-52, 84, 1.1], [-14, 85, 1.3]]) D('cerezo', x, 0, z, { s: k });
    add(box({ x: s * -(LIM.x + .5), z: 0, w: 1, l: LIM.z * 2 + 4, y: 22, bottom: -1, base: 0, style: 'limite', baja: true })); add(box({ x: 0, z: s * -(LIM.z + .5), w: LIM.x * 2 + 4, l: 1, y: 22, bottom: -5, base: 0, style: 'limite', baja: true }));
    for (let x = -112; x < 118; x += 9.5) if (Math.abs(x) > 6) D('pena', x, 0, -(LIM.z + 1.4), { r: 2.6 + Math.abs(Math.sin(x * 3.1)) * 1.3, h: 2.6 + Math.abs(Math.sin(x * 1.7)) * 2.2, sd: Math.abs(x | 0) + 7 });
  }
  // ---------- Puentes ----------
  puente([[-14, 0, 0], [-8, .7, 0], [0, 1.1, 0], [8, .7, 0], [14, 0, 0]], 9, { mayor: 1 }); for (const s of [1, -1]) { caja('murete', s * -3.6, s * -1.6, .7, 3.4, .85, 2.05, { eq: 2, s }); caja('cubo', s * -7.4, s * 2.4, 1.4, 1.4, .5, 2.1, { eq: 2, s });
    puente([[-13.4, 0, s * 24], [-6, .35, s * 24], [6, .35, s * 24], [13.4, 0, s * 24]], 3.4);
    puente([[s * -21, 4.2, s * -52], [s * -10, 5, s * -52.4], [0, 5.1, s * -53], [s * 10, 4.4, s * -53.6], [s * 21.6, 3.2, s * -54]], 5, { mayor: 1, cerrado: 1 }); }
  const c = (P, w) => { deco('senda', { P, w }); deco('senda', { P: P.map(([x, z]) => [-x, -z]), w }); }; c([[-63, 0], [-55, 0]], 6); c([[-33, 0], [-13, 0]], 6); c([[-91, -35], [-84, -42], [-70, -46], [-58, -52]], 4.6); c([[-91, 35], [-84, 41], [-70, 47], [-57, 54]], 4.6); c([[-62, -3], [-54, -11], [-40, -14], [-26, -24], [-13, -24]], 4); c([[-62, 3], [-54, 11], [-40, 18], [-26, 24], [-13, 24]], 4);
  deco('sierra', {});
  const cara = s => s > 0 ? PI / 2 : -PI / 2, P = (s, L) => L.map(([x, z, y = 0]) => ({ x: s * x, y, z: s * z, yaw: cara(s) })), sp = s => P(s, [[-110, -2.4, PATIO], [-110, 2.4, PATIO], [-111.6, -6.4, PATIO], [-111.6, 6.4, PATIO], [-109.6, -10, PATIO], [-109.6, 10, PATIO]]), alt = s => P(s, [[-111, -20, PATIO], [-111, 20, PATIO], [-106, -31], [-106, 31]]);
  const Q = [[-58, -10.5], [-60, 13], [-31, -13], [-27, 10], [-35, 16], [-48, -19], [-49, 28], [-59, -29], [-62, 38], [-20, 31], [-18.6, -25], [-24, -4], [-24, 3], [-44, -3.6, 1.6], [-41, 3.4, 1.6], [-26, -46, 4.2], [-26, -56, 4.2], [-39, -48, 4.2], [-27, 53, 3.2], [-39, 60, 3.2], [-6, -1, .6], [-4, 24, .35], [-5, -40, FONDO], [-4, -12, FONDO], [-6, 6, FONDO], [-4, 34, FONDO], [-64, -52], [-64, 59], [-80, -36], [-80, 38]];
  /** Desde dónde se ataca el cristal de cada equipo y desde dónde lo cuidan los suyos. */
  const ATQ = [[-83, -8, PATIO], [-83, 8, PATIO], [-88, 11.6, PATIO], [-88, -11.6, PATIO], [-91, -20, PATIO], [-91, 20, PATIO], [-80, -3, PATIO], [-80, 3, PATIO], [-99, -17, PATIO], [-99, 17, PATIO]], DEF = [[-75, -9, 4.9], [-75, 9, 4.9], [-75, -18, 4.9], [-75, 18, 4.9], [-86.4, -6, PATIO], [-86.4, 6, PATIO], [-91, -12.6, PATIO], [-91, 12.6, PATIO], [-78, 0, PATIO], [-91.5, -22, PATIO], [-91.5, 22, PATIO]];
  const REU = [[-24, -46, 4.2], [-24, 2.6], [-24, 47, 3.2]]; // donde se juntan los atacantes de cada frente antes de cruzar (izquierda, centro, derecha)
  /** Cuarzo en las sendas, junto al cañón, alrededor de los cristales y en las laderas; el resto es pradera. */
  const S = K.decor.filter(d => d.kind === 'senda'), gem = K.decor.filter(d => d.kind === 'gema' && d.y === 0), ss = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); }, o = {};
  const cover = (x, z) => { const n = vn(x * .09, z * .09, 31) - .5, f = vn(x * .3, z * .3, 32) - .5, w = n * 4 + f * 2; let k = 1 - ss(-1, 3.4, -probe(suelo, x, z, o).d + w); for (const d of S) for (let i = 0; i + 1 < d.P.length; i++) { const [ax, az] = d.P[i], ex = d.P[i + 1][0] - ax, ez = d.P[i + 1][1] - az, u = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))), e = hipo(x - ax - ex * u, z - az - ez * u); if (e < d.w + 2) k = Math.max(k, 1 - ss(d.w * .42, d.w * .42 + 1.6, e + w * .3)); } for (const g of gem) { const e = hipo(x - g.x, z - g.z); if (e < g.r + 5) k = Math.max(k, 1 - ss(g.r + .3, g.r + 2.8, e + w * .5)); } k = Math.max(k, ss(LIM.x + 2, LIM.x + 14, Math.abs(x) + w), ss(LIM.z + 2, LIM.z + 14, Math.abs(z) + w)); return k; };
  return { id: 'fortaleza', cover, name: 'Fortaleza de Cristal', theme: 'fortaleza', free: true, solids: K.S, decor: K.decor, pickups: [], spawns: [sp(1), sp(-1)], alternas: [alt(1), alt(-1)], puntos: [...P(1, Q), ...P(-1, Q)], asalto: [P(1, ATQ), P(-1, ATQ)], guardia: [P(1, DEF), P(-1, DEF)], reunion: [P(1, REU), P(-1, REU)], cristales: [{ x: -CX, y: 3.5, z: 0 }, { x: CX, y: 3.5, z: 0 }], lim: LIM, carril: CARRIL, fondo: FONDO - .1, main: suelo, ext: LIM.x + 28, far: LIM.x + 16, radar: LIM.x + 6, rim: LIM.x + 16, R: { in: 0, out: LIM.x + 16 } };
}
