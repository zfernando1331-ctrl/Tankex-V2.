// Taller del tanque: catálogo de piezas cosméticas y normas de combinación. Solo datos: ni dibuja ni toca las reglas de la partida.
// Añadir una pieza = una línea aquí, su modelo en view/rig.js y su miniatura en art/th-tset.webp o art/th-tpart.webp.
import { shelf, tally } from './wardrobe.js';
/** Pinturas de carrocería. Las 12 primeras son las de siempre (algunas se ganan por nivel); las demás salen de la colección. */
export const EXTRA_PAINT = [{ c: 0x6f7d45, n: 'Oliva' }, { c: 0x6c9bd2, n: 'Hielo' }, { c: 0xd6ac78, n: 'Arena' }, { c: 0x4d4c5a, n: 'Medianoche' }, { c: 0x2f4468, n: 'Azul noche' }, { c: 0x2b5cab, n: 'Azul taller' }, { c: 0x70452c, n: 'Cuero' }, { c: 0xcf2a28, n: 'Rojo bombero' }, { c: 0x2b3f75, n: 'Marino' }, { c: 0x5f7a40, n: 'Bosque' }, { c: 0xee746c, n: 'Coral' }, { c: 0xa583c6, n: 'Lila' }, { c: 0x274a9e, n: 'Azul real' }].map(o => ({ ...o, l: 1, p: 40 }));
const T = (n, c, p = 30, m = 0) => ({ n, c, p, m }), P = (n, p) => ({ n, p }), OR = '#f3d9ac';
/** Pinturas que se ofrecen, en orden: posiciones de COLORS. Las demás siguen sirviendo a quien ya las tenía. */
export const SHOWN = [0, 22, 1, 4, 3, 21, 8, 2, 20, 6, 5, 10, 9, 11];
export const SECS = [T('Crema', OR, 0), T('Blanco', '#fff8ec'), T('Coral', '#f2603f'), T('Turquesa', '#12a898'), T('Cian', '#1fd0cf'), T('Amarillo', '#fdb827'), T('Marino', '#24386f'), T('Grafito', '#4a4850')];
/** m = acabado metálico. */
export const NOZZLES = [T('Crema', OR, 0), T('Blanco', '#fff8ec'), T('Coral', '#f2603f'), T('Turquesa', '#12a898'), T('Marino', '#24386f'), T('Lila', '#a07fd8'), T('Oro', '#eab040', 90, 1), T('Acero', '#b9bcc4', 70, 1)];
/** Orugas y llantas son iguales en todos los tanques. */
export const TRACK = '#5c5759';
export const DECALS = [P('Estrella', 0), P('Corazón', 40), P('Luna', 50), P('Brote', 40), P('Copo de nieve', 50), P('Ancla', 50), P('Llama', 60), P('Rayo', 50)];
export const CAPS = [P('Sin gorro', 0), P('Gorra de capitán', 120), P('Boina con moño', 90), P('Casco de piloto', 120), P('Gorra de campo', 80), P('Casco de bombero', 120), P('Gorro de nieve', 90), P('Casco de obra', 100)];
/** Modelos completos: cada uno trae su propia carrocería, sus colores y sus adornos (js/tq y art/tq). El 0 es el tanque de siempre, el que se viste por piezas.
 *  Solo cambian el aspecto: la partida mide, choca y dispara igual con todos. r = rareza de la tarjeta. */
export const MODS = [{ id: '', n: 'Clásico', r: 0, p: 0 }, { id: 'dorado', n: 'Rayo Dorado', r: 3, p: 0 }, { id: 'submarino', n: 'Submarino', r: 2, p: 0 }, { id: 'burger', n: 'Burger Móvil', r: 3, p: 0 }, { id: 'rex', n: 'T-Rex', r: 3, p: 0 }, { id: 'spino', n: 'Spino', r: 3, p: 0 }, { id: 'stego', n: 'Stego', r: 2, p: 0 }, { id: 'trice', n: 'Tricera', r: 2, p: 0 }];
/** La carga trasera ya no se elige suelta: viene con cada conjunto. */
export const REARS = [P('Nada', 0), P('Mochila de cuero', 60), P('Mochila de noche', 70), P('Mochila de campo', 70), P('Petate', 50)];
/** Conjuntos: un atajo; cada pieza se cambia después por separado. */
const S = (n, p, o) => ({ n, p, o: { mod: 0, sec: 0, noz: 0, ...o } });
export const SETS = [S('Capitán', 0, { paint: 0, decal: 0, cap: 1, rear: 1 }), S('Coral', 200, { paint: 22, decal: 1, cap: 2, rear: 1 }), S('Nocturno', 260, { paint: 20, sec: 4, decal: 2, cap: 3, rear: 2 }), S('Bosque', 220, { paint: 21, decal: 3, cap: 4, rear: 3 }), S('Ártico', 240, { paint: 13, sec: 1, decal: 4, cap: 6, rear: 4 }), S('Rescate', 280, { paint: 1, sec: 5, decal: 6, cap: 5, rear: 0 }), S('Taller', 240, { paint: 3, sec: 7, decal: 7, cap: 7, rear: 4 }), S('Básico', 0, { paint: 0, decal: 0, cap: 0, rear: 0 })];
const PAINT = Array.from({ length: 25 }, (_, i) => i < 12 ? P('', 0) : EXTRA_PAINT[i - 12]), LISTS = { mod: MODS, paint: PAINT, sec: SECS, decal: DECALS, noz: NOZZLES, cap: CAPS, rear: REARS };
shelf(LISTS);
/** Tanque sin nada puesto: el que llevan los rivales. */
export const STOCK = SETS[7].o;
/** Limpia lo guardado. Lo de versiones anteriores conserva su pintura y estrena el conjunto de Capitán. */
export function saneRig(o, was = {}) { const r = { ...SETS[0].o, v: 2 }, old = !o || o.v !== 2; for (const k in LISTS) { const i = old ? (k === 'paint' ? o?.paint ?? was.paint : undefined) : o[k]; if (Number.isInteger(i) && LISTS[k][i]) r[k] = i; } return r; }
/** Con un modelo completo, las piezas sueltas quedan guardadas pero no se ven: no cambian la clave. */
export const rigKey = r => r.mod ? 'm' + r.mod + '.' + r.paint : Object.keys(LISTS).map(k => r[k]).join('.');
/** ¿Va como los rivales, salvo el color? Entonces se dibuja con la flota común, sin gasto extra. */
export const stock = r => Object.keys(LISTS).every(k => k === 'paint' || r[k] === STOCK[k]);
export const billRig = (r, owns) => { const set = SETS.find(s => Object.entries(s.o).every(([k, v]) => r[k] === v)); return tally(LISTS, r, owns, set && [set.o, set.p]); };
