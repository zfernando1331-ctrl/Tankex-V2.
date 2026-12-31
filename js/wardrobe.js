// Personajes y bazucas: catálogo y normas. Solo datos: aquí nada dibuja ni toca las reglas de la partida.
// Añadir un personaje = una línea en PJS y sus archivos en js/pj y art/pj. Los anteriores están guardados en respaldo/ y no se cargan.
/** Tienda preparada: con `on: false` todo está abierto. Al encenderla, cada artículo pide sus Tankos (`p`) una sola vez. */
export const SHOP = { on: false };
/** Rarezas: solo dicen cómo se ordena y se pinta la tarjeta. Ninguna regla de la partida las lee. */
export const RAR = ['Normal', 'Bueno', 'Épico', 'Legendario'];
/** Personajes. id = nombre de sus archivos; r = color de la tarjeta; p = precio (0 = libre). */
export const PJS = [
  { id: 'trooper', n: 'Soldado', r: 1, p: 0 },
  { id: 'chef', n: 'Chef', r: 3, p: 0 },
  { id: 'mecanico', n: 'Mecánico', r: 1, p: 0 },
  { id: 'jardinero', n: 'Jardinero', r: 2, p: 0 },
  { id: 'paraca', n: 'Paracaidista', r: 2, p: 0 },
  { id: 'vaquero', n: 'Vaquero', r: 1, p: 0 },
  { id: 'minero', n: 'Minero', r: 1, p: 0 },
  { id: 'vikingo', n: 'Vikingo', r: 2, p: 0 },
  { id: 'legionario', n: 'Legionario', r: 3, p: 0 },
  { id: 'explorador', n: 'Explorador', r: 2, p: 0 },
  { id: 'aviador', n: 'Comando', r: 2, p: 0 },
  { id: 'cartero', n: 'Cartero', r: 1, p: 0 },
  { id: 'constructor', n: 'Constructor', r: 1, p: 0 },
  { id: 'artico', n: 'Ártico', r: 2, p: 0 },
  { id: 'heroe', n: 'Electricista', r: 3, p: 0 },
];
/** Bazucas: c = color propio (null = el del tanque). */
export const GUNS = [['Bazuca clásica', 0, 0, null], ['Bazuca de expedición', 0, 80, '#7d8040'], ['Bazuca polar', 1, 130, '#8db4e0'], ['Bazuca del desierto', 0, 100, '#d3a96c'], ['Bazuca nocturna', 2, 150, '#3f3d46'], ['Bazuca de taller', 1, 130, '#f78c1c'], ['Bazuca de vuelo', 2, 150, '#8a5636'], ['Bazuca de rescate', 2, 180, '#d6292d'], ['Bazuca de a bordo', 1, 150, '#2a3c66'], ['Bazuca de camuflaje', 1, 130, '#667c3d'], ['Bazuca coral', 1, 150, '#f07572'], ['Bazuca de oro', 3, 250, '#294476']].map(([n, r, p, c]) => ({ n, r, p, c }));
/** Color que manda cada bazuca. */
export const own = { gun: i => GUNS[i].c };
const LISTS = { pj: PJS, gun: GUNS };
/** Aspecto de fábrica: el soldado con su bazuca clásica. */
export const NEW = { pj: 0, gun: 0, v: 3 };
/** Conjunto de la versión anterior → el personaje nuevo que más se le parece. */
const VIEJO = { 2: 3, 6: 4 };
/** Limpia lo guardado: un dato raro o de otra versión vuelve al de fábrica sin perder los demás. */
export function sane(o) { const r = { ...NEW }; if (o && typeof o === 'object') { if (o.v !== 3) o = { pj: o.v === 2 ? VIEJO[o.suit] ?? 0 : 0, gun: o.gun }; for (const k in LISTS) if (Number.isInteger(o[k]) && LISTS[k][o[k]]) r[k] = o[k]; } return r; }
const MORE = {};
/** Otros catálogos (el taller del tanque) ponen aquí sus precios. Las claves no se repiten. */
export const shelf = L => Object.assign(MORE, L);
export const price = (k, i) => (LISTS[k] || MORE[k])?.[i]?.p || 0;
/** Suma lo que falta comprar; `set` = [piezas, precio] si el conjunto completo sale más barato. */
export function tally(lists, l, owns, set) { const list = Object.keys(lists).filter(k => l[k] >= 0 && !owns(k, l[k])).map(k => [k, l[k]]), cost = L => L.reduce((s, [k, i]) => s + price(k, i), 0), sum = cost(list); return { list, total: set?.[1] ? Math.min(sum, set[1] + cost(list.filter(([k]) => !(k in set[0])))) : sum }; }
/** Cuenta de lo que falta comprar para llevar ese aspecto. */
export const bill = (l, owns) => tally(LISTS, l, owns);
export const keyOf = l => l.pj + '.' + l.gun;
export const plain = l => keyOf(l) === keyOf(NEW);
