// Villa Cañón: la arena terrestre de Zona de Combate. SOLO datos, como los demás mapas: lo que choca (`solids`) y lo que se dibuja (`decor`).
// Está pensada para soldados de metro y medio. Todo va por parejas giradas media vuelta: los dos equipos tienen exactamente las mismas rutas.
import { box, ring, poly } from './physics.js';
import { kit, organic } from './maps.js';
const PI = Math.PI;
// La villa se trazó compacta y después se ABRIÓ: los edificios conservan su tamaño y se separan (cada uno se traslada entero con lo que lleva dentro),
// y lo suelto de las calles (coberturas, árboles, faroles, caminos, puntos tácticos) se reparte en el espacio nuevo. Las coordenadas de abajo son las del trazado original.
export const KX = 1.95, KZ = 1.95; const X0 = 45, Z0 = 32, XB = 41;
export const LIM = { x: X0 + XB * (KX - 1), z: Z0 * KZ }; // medio largo y medio ancho de la zona jugable
/** Huella de cada edificio en el trazado original (x0, x1, z0, z1) y su centro: base, taller, mirador y casa abierta. */
const GRUPOS = [[-50, -33, -12.2, 12.2, -XB, 0], [-13, 13, -26.2, -12.3, 0, -19], [-34.5, -22.5, -26, -15, -26.5, -22.5], [-27, -17, 5.5, 14.5, -22, 10]];
/** Grupos de coberturas y árboles entre los edificios, en coordenadas finales del lado azul (el rojo es el mismo, girado). */
const GRUPOS_CALLE = [['sacos',-64,-15],['bosque',-20,-50],['carro',-53,-25],['bosque',-71,-51],['puesto',-19,-6],['muro',-39,-51],['jardin',-8,16],['cajas',-24,-30],['heno',-58,24],['bosque',-58,52],['muro',-22,33],['cajas',-18,50],['heno',-75,-23],['cajas',-75,20],['jardin',-43,-32],['sacos',-47,5],['camion',-44,36],['sacos',-73,53]];
/** Del trazado original a la villa abierta. */
export function abre(x, z) {
  if (Math.abs(x) <= 9.6 && Math.abs(z) <= 9.6) return [x, z]; // la plaza no se mueve
  for (const [x0, x1, z0, z1, cx, cz] of GRUPOS) for (const s of [1, -1]) { const u = x * s, v = z * s; if (u >= x0 && u <= x1 && v >= z0 && v <= z1) return [x + s * cx * (KX - 1), z + s * cz * (KZ - 1)]; }
  return [Math.abs(x) <= XB ? x * KX : x + Math.sign(x) * XB * (KX - 1), Math.abs(z) <= Z0 ? z * KZ : z + Math.sign(z) * Z0 * (KZ - 1)];
}
/** Carril lateral de la arena (el del taller y el del mercado), para que los compañeros se repartan. */
export const CARRIL = 19 * KZ;
export function villa() {
  const K = kit(), { add, deco } = K, muros = []; const suelo = add(poly({ loops: [organic(0, 0, LIM.x * 1.47, LIM.z * 1.69, .012, 5)], y: 0, thick: 5, style: 'deck', llano: true }));
  /** Pieza sólida de cajas. `k` = tipo de dibujo, o null si solo choca. */
  const caja = (k, x, z, w, l, y0, y1, o = {}) => { const s = add(box({ x, z, w, l, yaw: o.yaw || 0, y: o.tope || y1, bottom: y0, base: y0, style: o.style || 'zona', ...(o.baja ? { baja: true } : {}) })); if (k) deco(k, { x, z, w, l, y0, y1, yaw: 0, ...o }); return s; };
  /** Escalera o rampa: sube de y0 a y1 a lo largo de `yaw`. */
  const rampa = (x, z, w, l, yaw, y0, y1, o = {}) => { add(box({ x, z, w, l, yaw, y0, y1, bottom: Math.min(y0, y1) - .2, base: 0, style: 'zona', baja: true })); deco('escalera', { x, z, w, l, yaw, y0, y1, ...o }); };
  /** Pared recta con huecos. `eje` 'x' = corre a lo largo de x. Huecos: { u: centro, w: ancho, a: altura inicial, b: altura final, t: tipo }. */
  const T = .42, pared = (eje, x, z, L, y0, H, huecos, col) => {
    const P = (u0, u1, a, b) => { if (u1 - u0 < .02 || b - a < .02) return; const u = (u0 + u1) / 2, w = u1 - u0; caja('muro', eje === 'x' ? x + u : x, eje === 'x' ? z : z + u, eje === 'x' ? w : T, eje === 'x' ? T : w, y0 + a, y0 + b, { col, eje, H, pie: a === 0 && b > 1.6 }); };
    let c = -L / 2; for (const h of [...huecos].sort((a, b) => a.u - b.u)) { const a = h.u - h.w / 2, b = h.u + h.w / 2; P(c, a, 0, H); P(a, b, 0, h.a); P(a, b, h.b, H); deco('hueco', { x: eje === 'x' ? x + h.u : x, z: eje === 'x' ? z : z + h.u, eje, w: h.w, y0: y0 + h.a, y1: y0 + h.b, t: h.t || (h.a > .3 ? 'ventana' : 'puerta'), col }); c = b; } P(c, L / 2, 0, H);
  };
  // Cada elemento se coloca dos veces: tal cual para el azul y girado 180° para el rojo
  for (const s of [1, -1]) {
    const eq = s > 0 ? 0 : 1, g = s > 0 ? 0 : PI, A = (x, z, o) => o?.fijo ? [x, z] : abre(x, z) /* `fijo`: ya viene en coordenadas de la villa abierta */, B = (k, x, z, w, l, y0, y1, o) => { [x, z] = A(x, z, o); return caja(k, s * x, s * z, w, l, y0, y1, { eq, s, ...o }); }, R = (x, z, w, l, yaw, y0, y1, o) => { [x, z] = A(x, z, o); rampa(s * x, s * z, w, l, yaw + g, y0, y1, { eq, ...o }); }, W = (eje, x, z, L, y0, H, hu, col) => { [x, z] = abre(x, z); pared(eje, s * x, s * z, L, y0, H, hu.map(h => ({ ...h, u: h.u * s })), col); }, D = (k, x, z, o = {}) => { [x, z] = A(x, z, o); deco(k, { x: s * x, z: s * z, y: 0, eq, s, ...o, yaw: (o.yaw || 0) + g }); }, aro = (x, z, o) => { [x, z] = A(x, z, o); add(ring({ x: s * x, z: s * z, bottom: 0, base: 0, style: 'zona', ...o })); return [x, z]; };
    // ---------- Base: patio elevado con tres salidas ----------
    B('patio', -41, 0, 8, 18, 0, 1.2, { baja: true }); R(-35.5, 0, 4.4, 3, -PI / 2, 0, 1.2); R(-41.4, -10.5, 3.6, 3, 0, 0, 1.2); R(-41.4, 10.5, 3.6, 3, PI, 0, 1.2);
    for (const [z, l] of [[-5.6, 6.4], [5.6, 6.4]]) B('murete', -37.2, z, .5, l, 1.2, 2.15); for (const z of [-8.8, 8.8]) B('murete', -38.2, z, 2.2, .5, 1.2, 2.15);
    D('cuartel', -48.6, 0); D('asta', -38, 3.2, { y: 1.2 }); D('asta', -38, -3.2, { y: 1.2 });
    // ---------- Taller: planta baja abierta y azotea con dos escaleras ----------
    W('x', 0, -13, 20, 0, 3.6, [{ u: -4.4, w: 4.6, a: 0, b: 2.9, t: 'porton' }, { u: 1.8, w: 2.1, a: 1, b: 2.35 }, { u: 6.4, w: 2.1, a: 1, b: 2.35 }], eq); W('x', 0, -25, 20, 0, 3.6, [{ u: -5.4, w: 2.1, a: 1, b: 2.35 }, { u: 0, w: 2.3, a: 0, b: 2.5 }, { u: 5.4, w: 2.1, a: 1, b: 2.35 }], eq);
    W('z', -9.8, -19, 11.6, 0, 3.6, [{ u: -3.6, w: 2.3, a: 0, b: 2.5 }], eq); W('z', 9.8, -19, 11.6, 0, 3.6, [{ u: 3.6, w: 2.3, a: 0, b: 2.5 }], eq);
    W('z', 0, -21.4, 6.8, 0, 3.6, [{ u: 1.4, w: 2.2, a: 0, b: 2.5 }], eq); // tabique que parte la planta en dos
    B('azotea', 0, -19, 20.2, 12.2, 3.6, 4);
    R(-11.3, -17, 2.4, 8, PI, 0, 4, { alta: 1 }); B('losa', -11.3, -22.4, 2.6, 2.8, 3.6, 4); B('pilar', -12.35, -23.5, .4, .4, 0, 3.6); R(11.3, -21, 2.4, 8, 0, 0, 4, { alta: 1 }); B('losa', 11.3, -15.6, 2.6, 2.8, 3.6, 4); B('pilar', 12.35, -14.5, .4, .4, 0, 3.6);
    for (const [x, z, w, l] of [[-7.4, -13, 5.2, .34], [3.1, -13, 9.4, .34], [-3.1, -25, 9.4, .34], [7.4, -25, 5.2, .34], [-9.9, -17, .34, 7.6], [9.9, -21, .34, 7.6]]) B('peto', x, z, w, l, 4, 4.95); // el pretil deja un hueco para saltar a la calle
    B('claraboya', 0, -19, 3.4, 2.6, 4, 5.1); B('cajon', -6.2, -21.6, 1.2, 1.2, 4, 5.2, { t: 1 }); B('cajon', 6.2, -16.4, 1.2, 1.2, 4, 5.2, { t: 1 }); B('chimenea', 7.4, -23.4, 1, 1, 4, 6);
    B('banco', -6.6, -23.9, 3.4, .9, 0, 1); B('banco', 7.4, -13.9, 2.6, .9, 0, 1); B('cajon', -2.2, -18.4, 1.2, 1.2, 0, 1.2, { t: 2 }); B('cajon', 4.2, -21.2, 1.2, 1.2, 0, 1.2, { t: 1 }); B('cajon', 4.2, -22.5, 1.2, 1.2, 0, 2.4, { t: 1 }); B('barril', 8.8, -23.8, .9, .9, 0, 1.1, { t: 1 });
    D('letrero', -4.4, -12.72, { y: 3.32 });
    // ---------- Casas ----------
    /* los tejados chocan con su forma de verdad, a dos aguas: quien cae en uno resbala hasta la calle */ const aguas = (x, z, w, l, y0, y1) => { [x, z] = abre(x, z); for (const e of [1, -1]) add(box({ x: s * x, z: s * z - e * l / 4, w, l: l / 2, yaw: e > 0 ? 0 : PI, y0, y1, bottom: y0 - .15, base: y0 - .15, style: 'zona', baja: true })); };
    B('casa', -23, -5, 8, 7, 0, 7.2, { alto: 4.2, eje: 'x', tope: 4.1 }); aguas(-23, -5, 8.9, 8.2, 4.1, 7.2);
    { const x = -22, z = 10; W('x', x, z - 4, 9, 0, 3.2, [{ u: -2, w: 1.8, a: 1, b: 2.3 }, { u: 2, w: 1.8, a: 1, b: 2.3 }], 2 + eq); W('x', x, z + 4, 9, 0, 3.2, [{ u: 2.2, w: 2.2, a: 0, b: 2.45 }, { u: -2, w: 1.8, a: 1, b: 2.3 }], 2 + eq); W('z', x - 4.3, z, 7.6, 0, 3.2, [{ u: -.6, w: 2.2, a: 0, b: 2.45 }], 2 + eq); W('z', x + 4.3, z, 7.6, 0, 3.2, [{ u: .8, w: 2.2, a: 0, b: 2.45 }], 2 + eq);
      B('tejado', x, z, 9.8, 8.8, 3.2, 6, { alero: 1, tope: 3.3 }); aguas(x, z, 9.9, 9.1, 3.1, 5.95); B('mesa', x + .4, z - 1.6, 2.2, 1.1, 0, .95); B('cajon', x - 3.2, z + 2.9, 1.2, 1.2, 0, 1.2, { t: 2 }); }
    // ---------- Mirador ----------
    B('terraza', -26.5, -22.5, 7, 6.4, 0, 2.2, { baja: true }); R(-32.5, -22.5, 3, 5, PI / 2, 0, 2.2); R(-26.5, -17.1, 3, 4.4, PI, 0, 2.2); B('murete', -23.2, -24, .5, 3.4, 2.2, 3.15); B('murete', -26.5, -25.5, 6.8, .5, 2.2, 3.15); B('sacos', -24.6, -20, 2.4, .9, 2.2, 3.1);
    // ---------- Huerta ----------
    B('carro', -27.5, 22, 2, 3.8, 0, 1.9); B('heno', -19, 21.5, 2.4, 1.6, 0, 1.35); B('heno', -19.1, 21.5, 1.2, 1.5, 1.35, 2.5, { uno: 1 }); B('heno', -32.6, 16.8, 1.6, 2.4, 0, 1.35); B('valla', -23.5, 27.4, 6.4, .24, 0, 1.05); B('valla', -15.6, 28.2, .24, 5, 0, 1.05); B('sacos', -16.2, 17.6, .9, 3, 0, 1); D('pozo', -34.4, 24.6); aro(-34.4, 24.6, { rOut: 1.15, y: 1.05 }); D('huerto', -21.6, 25.2, { w: 7, l: 2.6 }); D('huerto', -30.4, 28.2, { w: 4.6, l: 3 });
    // ---------- Calles: coberturas ----------
    B('sacos', -30.4, -1.6, .9, 3.2, 0, 1); B('cajon', -30.8, 5.6, 1.2, 1.2, 0, 1.2, { t: 1 }); B('cajon', -30.9, 6.9, 1.2, 1.2, 0, 2.4, { t: 1 }); B('jardinera', -15.4, .4, 1, 3.4, 0, 1); B('camion', -14.4, -7.2, 4.6, 2.2, 0, 2.3); B('cajon', -17.2, -18.6, 1.2, 1.2, 0, 1.2, { t: 2 }); B('cajon', -17.2, -17.3, 1.2, 1.2, 0, 1.2, { t: 2 }); B('barril', -16, -18.9, .9, .9, 0, 1.1, { t: 0 });
    B('murete', -18.6, -12.4, 4.4, .5, 0, 1); B('sacos', -10.8, -9.9, 3, .9, 0, 1); B('jardinera', -4.6, -9.9, 3.2, 1, 0, 1); B('puesto', 9.6, -9.8, 3.4, 1.6, 0, 1.05); B('cajon', -5, -28.2, 1.2, 1.2, 0, 1.2, { t: 1 }); B('cajon', -3.7, -28.2, 1.2, 1.2, 0, 2.4, { t: 1 }); B('barril', 6, -28.8, .9, .9, 0, 1.1, { t: 1 }); B('sacos', 15.4, -27.6, .9, 3, 0, 1); B('murete', -34, -14.6, .5, 4, 0, 1); B('barril', -33.2, 11.4, .9, .9, 0, 1.1, { t: 0 }); B('cajon', -12.4, 6.4, 1.2, 1.2, 0, 1.2, { t: 2 }); B('valla', -38, 20.6, 5, .24, 0, 1.05); B('cajon', -39.4, -21, 1.2, 1.2, 0, 1.2, { t: 1 });
    // ---------- Villa abierta: coberturas y arboledas del espacio entre edificios. Cada grupo se coloca entero en su sitio (coordenadas finales) ----------
    { const o2 = { fijo: 2 }, arbol = (x, z, k) => { aro(x, z, { rOut: .42 * k + .12, y: 5, style: 'trunk', fijo: 2 }); deco('oak', { x: s * x, y: 0, z: s * z, s: k }); };
      const en = (X, Z) => ({ b: (k, x, z, w, l, h, o) => B(k, X + x, Z + z, w, l, 0, h, { ...o2, ...o }), c: (k, x, z, w, l, y0, y1, o) => B(k, X + x, Z + z, w, l, y0, y1, { ...o2, ...o }), t: (x, z, k) => arbol(X + x, Z + z, k) }), CJ = [1.2, 1.2, 1.2];
      for (const [k, X, Z] of GRUPOS_CALLE) { const { b, c, t } = en(X, Z); switch (k) {
        case 'cajas': b('cajon', 0, 0, ...CJ, { t: 2 }); b('cajon', -1.3, 0, 1.2, 1.2, 2.4, { t: 2 }); b('cajon', -.4, 1.3, ...CJ, { t: 1 }); b('barril', 1.5, .4, .9, .9, 1.1, { t: 0 }); break;
        case 'sacos': b('sacos', 0, 0, 3, .9, 1); b('sacos', 2.2, 1.6, .9, 2.6, 1); b('barril', -2.2, .6, .9, .9, 1.1, { t: 1 }); break;
        case 'heno': b('heno', 0, 0, 2.4, 1.6, 1.35); c('heno', .1, 0, 1.2, 1.5, 1.35, 2.5, { uno: 1 }); b('heno', 2.8, 1.8, 1.6, 2.4, 1.35); t(-3.4, 2.2, .85); break;
        case 'carro': b('carro', 0, 0, 2, 3.8, 1.9); b('heno', -3, 1.4, 2.4, 1.6, 1.35); b('cajon', 2.6, -1.6, ...CJ, { t: 1 }); break;
        case 'puesto': b('puesto', 0, 0, 3.4, 1.6, 1.05); b('cajon', 3.4, 1.2, ...CJ, { t: 1 }); b('barril', -2.8, .8, .9, .9, 1.1, { t: 1 }); break;
        case 'muro': b('murete', 0, 0, 5, .5, 1); b('murete', 2.25, 1.9, .5, 3.3, 1); t(-3.6, -1.8, .8); break;
        case 'jardin': b('jardinera', 0, 0, 3.4, 1, 1); b('jardinera', 0, 3.6, 3.4, 1, 1); t(3.2, 1.8, .75); break;
        case 'bosque': t(0, 0, 1); t(4.2, 2.4, .85); t(-3.4, 3.4, .9); b('valla', .6, 5.6, 6, .24, 1.05); break;
        case 'camion': b('camion', 0, 0, 4.6, 2.2, 2.3); b('cajon', 3.8, .6, ...CJ, { t: 2 }); break;
      } } }
    // ---------- Plaza: escaleras, jardineras y un cuarto del pedestal ----------
    R(0, -7.5, 4.4, 3, 0, 0, 1.2); R(-7.5, 0, 4.4, 3, PI / 2, 0, 1.2); for (const z of [-4.7, 4.7]) { B('murete', -5.7, z, .5, 2.4, 1.2, 2.15); } B('murete', -4.3, -5.7, 2.4, .5, 1.2, 2.15); B('murete', 4.3, -5.7, 2.4, .5, 1.2, 2.15);
    // Árboles y faroles
    for (const [x, z, k] of [[-31, -28.4, 1], [-15.6, -23.6, .8], [-36.6, 14.6, .85], [-26.6, 17.6, .8], [-13.4, 24.2, .85], [-41.5, 28, 1], [-41.6, -28.6, .95], [-17.4, 2.7, .62]]) { const [X, Z] = aro(x, z, { rOut: .42 * k + .12, y: 5, style: 'trunk' }); deco('oak', { x: s * X, y: 0, z: s * Z, s: k }); }
    for (const [x, z] of [[-9.6, -11.6], [-28.4, 5.4], [-12.6, 12.2], [-34.6, -8.6], [-8.8, 3.6]]) { aro(x, z, { rOut: .16, y: 3.6, baja: true }); D('farol', x, z); }
    // ---------- Límite: muralla baja que se ve y pared invisible que choca ----------
    add(box({ x: s * -(LIM.x + .5), z: 0, w: 1, l: LIM.z * 2 + 4, y: 16, bottom: -1, base: 0, style: 'limite', baja: true })); add(box({ x: 0, z: s * -(LIM.z + .5), w: LIM.x * 2 + 4, l: 1, y: 16, bottom: -1, base: 0, style: 'limite', baja: true })); D('muralla', 0, -(LIM.z + .45), { L: LIM.x * 2 + 2, fijo: 2 }); D('muralla', -(LIM.x + .45), 0, { L: LIM.z * 2 + 2, yaw: PI / 2, puerta: 1, fijo: 2 });
    for (const [x, z, w, l, h, c] of [[-34, -38.6, 8, 7, 4.4, 0], [-21, -39.4, 9, 7, 5.2, 1], [-6.5, -38.8, 8, 7, 4.6, 2], [8.5, -39.6, 9, 7, 5.4, 0], [24, -38.8, 8.6, 7, 4.6, 1], [37, -39, 8, 7, 5, 2]]) { const [X, Z] = abre(x, z); deco('casa', { x: s * X, z: s * Z, w, l, y0: 0, y1: h + 3, alto: h, yaw: 0, eje: 'x', fondo: 1, tono: c, eq, s }); }
    for (const [x, z, k] of [[-28, -46, 1.3], [-13.5, -36, 1], [1, -45, 1.4], [16, -36.4, 1.05], [31, -46, 1.3], [-51.5, -22, 1.2], [-52, 21, 1.25], [-45, -40, 1.35], [44, -41, 1.3]]) { const [X, Z] = abre(x, z); deco('oak', { x: s * X, y: 0, z: s * Z, s: k }); }
  }
  // ---------- Centro: el monumento al tanque ----------
  caja('plaza', 0, 0, 12, 12, 0, 1.2, { baja: true }); caja('monumento', 0, 0, 3.2, 3.2, 1.2, 4.6);
  // Caminos de tierra y el empedrado de la plaza
  const c = (P, w) => deco('camino', { P: P.map(p => abre(...p)), w }); c([[-36, 0], [-29, 1.6], [-20, 2.2], [-9, .6]], 5.4); c([[36, 0], [29, -1.6], [20, -2.2], [9, -.6]], 5.4); c([[-32, -13], [-32.6, -4], [-32.4, 6], [-31.6, 15]], 5); c([[32, 13], [32.6, 4], [32.4, -6], [31.6, -15]], 5);
  c([[-40, -12.5], [-33, -13.4], [-22, -14.2], [-13, -10.6], [0, -10.4], [13, -10.8], [18, -17], [24, -21], [36, -22]], 4.4); c([[40, 12.5], [33, 13.4], [22, 14.2], [13, 10.6], [0, 10.4], [-13, 10.8], [-18, 17], [-24, 21], [-36, 22]], 4.4); c([[-30, -29], [-12, -28.6], [6, -28.4], [28, -28.8]], 3.6); c([[30, 29], [12, 28.6], [-6, 28.4], [-28, 28.8]], 3.6);
  deco('colinas', {}); { const [x, z] = abre(57, -27); deco('molino', { x, y: 0, z, r: 4, h: 12, yaw: -1.9 }); deco('molino', { x: -x, y: 0, z: -z, r: 4, h: 12, yaw: 1.24 }); }
  void muros;
  const sp = s => [-1.4, 1.4, -4, 4, -6.6, 6.6].map((z, i) => ({ x: s * abre(-40.9 + (i % 2) * 1.4, z)[0], y: 1.2, z: s * z, yaw: s > 0 ? PI / 2 : -PI / 2 })), alt = s => [[-41, -18], [-41, 18], [-37, -25], [-37, 26.5]].map(p => abre(...p)).map(([x, z]) => ({ x: s * x, y: 0, z: s * z, yaw: s > 0 ? PI / 2 : -PI / 2 }));
  /** Lugares con sentido táctico para los compañeros y rivales: esquinas, ventanas, azoteas y coberturas. */
  const Q = [[-27, 1.5, 0], [-14, 2.6, 0], [-8.8, -3.4, 0], [-4, -4, 1.2], [-4, 4, 1.2], [-17, -10.8, 0], [-12, -11.3, 0], [-6, -16, 0], [-6, -22, 0], [4, -15, 0], [6.4, -22.6, 0], [-8, -14.2, 4], [4, -14.2, 4], [8, -23, 4], [-3, -21.5, 4], [-26, -20.5, 2.2], [-24.6, -23, 2.2], [-17.6, -20.2, 0], [-8, -28.4, 0], [3, -28.4, 0], [-23.6, 8.2, 0], [-20.2, 7.6, 0], [-20, 12.2, 0], [-15, 15.6, 0], [-20.6, 23, 0], [-29.5, 23.5, 0], [-12.6, 27, 0], [-32, -2, 0], [-32.5, 9, 0], [-13.6, -4.4, 0], [-10, 8, 0], [-22, -10.2, 0]];
  /** Y los de las coberturas nuevas (coordenadas finales). */
  const Q3 = GRUPOS_CALLE.flatMap(([, x, z]) => [[x - 1.2, z - 2.4], [x + .4, z + 5]]);
  return { id: 'villa', name: 'Villa Cañón', theme: 'villa', free: true, lim: LIM, solids: K.S, decor: K.decor, pickups: [], spawns: [sp(1), sp(-1)], alternas: [alt(1), alt(-1)], puntos: [1, -1].flatMap(s => Q.map(([x, z, y]) => { [x, z] = abre(x, z); return { x: s * x, y, z: s * z }; }).concat(Q3.map(([x, z]) => ({ x: s * x, y: 0, z: s * z })))), main: suelo, ext: Math.ceil(LIM.x + 28), far: Math.ceil(LIM.x + 16), radar: Math.ceil(LIM.x + 6), rim: Math.ceil(LIM.x + 16), R: { in: 0, out: Math.ceil(LIM.x + 16) } };
}
