// Progreso del jugador en este dispositivo: perfil, estadísticas, misiones, ranking y apariencia. No toca las reglas de la partida.
import { ROSTER } from './config.js';
import { sane, price, SHOP, shelf, PJS, GUNS, RAR } from './wardrobe.js';
import { ECON } from './economy.js';
import { EXTRA_PAINT, saneRig } from './garage.js';
const KEY = 'taw-prof', NIL = { games: 0, wins: 0, kills: 0, voids: 0, sols: 0, goals: 0, supers: 0, powers: 0, time: 0, socGames: 0, socWins: 0 };
/** Colores: los del juego están libres; los especiales se ganan subiendo de nivel. */
export const COLORS = [...ROSTER.map((r, i) => ({ c: r.color, n: ['Turquesa', 'Rojo', 'Azul', 'Amarillo', 'Naranja', 'Rosa', 'Morado', 'Crema'][i], l: 1 })), { c: 0x7c9a55, n: 'Verde campaña', l: 2 }, { c: 0x565c68, n: 'Carbón', l: 3 }, { c: 0x86dcc0, n: 'Menta', l: 4 }, { c: 0xdfa22c, n: 'Dorado', l: 6 }, ...EXTRA_PAINT];
/** Uniformes del soldado: el del tanque o uno propio. */
export const SUITS = [{ c: null, n: 'Como el tanque', l: 1 }, ...COLORS];
export const EXTRAS = ['Antena', 'Rueda', 'Cajas', 'Barril'];
export const CHUTES = [{ c: null, n: 'Como el tanque' }, { c: 0xe8574a, n: 'Rojo' }, { c: 0x4a90e2, n: 'Azul' }, { c: 0xf7c543, n: 'Amarillo' }, { c: 0x9a7fdb, n: 'Morado' }, { c: 0x5fb85a, n: 'Verde' }];
/** Banderas oficiales, en el orden de art/flags.webp. r = largo entre alto. El 0 es jugar sin bandera. */
export const FLAGS = [{ n: 'Sin bandera', r: 1.5 }, { n: 'Colombia', r: 3 / 2 }, { n: 'Brasil', r: 10 / 7 }, { n: 'Argentina', r: 8 / 5 }, { n: 'Estados Unidos', r: 19 / 10 }, { n: 'Francia', r: 3 / 2 }, { n: 'Alemania', r: 5 / 3 }];
const DAILY = [['kills', 5, 'Destruye 5 tanques', 60], ['games', 3, 'Juega 3 partidas', 50], ['wins', 1, 'Gana una partida', 80], ['sols', 3, 'Elimina 3 soldados', 60], ['supers', 5, 'Haz 5 supersaltos', 40], ['powers', 8, 'Recoge 8 poderes', 40], ['goals', 2, 'Marca 2 goles', 60], ['voids', 2, 'Manda 2 tanques al vacío', 70]];
const LONG = [['kills', [10, 50, 150, 400], n => `Destruye ${n} tanques`], ['wins', [1, 5, 20, 60], n => n === 1 ? 'Consigue tu primera victoria' : `Gana ${n} partidas`], ['sols', [5, 25, 80, 200], n => `Elimina ${n} soldados`], ['goals', [3, 15, 50, 120], n => `Marca ${n} goles`]], PRIZE = [100, 200, 400, 700];
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, need = l => 100 + (l - 1) * 50, clean = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14);

// ---- Economía: la tienda y los precios salen de economy.js ----
SHOP.on = ECON.shop;
/** Todas las listas de cosméticos: personaje y tanque. */
const BOOK = () => ({ pj: PJS, gun: GUNS, ...shelf({}) });
{ const { scale, set } = ECON.price, B = BOOK(); for (const k in B) B[k].forEach((o, i) => { if (!o || typeof o !== 'object') return; if (set[k + i] !== undefined) o.p = Math.max(0, +set[k + i] || 0); else if (o.p && scale !== 1) o.p = Math.max(5, Math.round(o.p * scale / 5) * 5); }); }
const rarOf = o => Number.isInteger(o.r) ? Math.min(3, Math.max(0, o.r)) : ECON.rarity.reduce((a, p, i) => o.p >= p ? i : a, 0), r5 = v => Math.max(5, Math.round(v / 5) * 5);
/** Cosméticos que se pueden ganar o comprar: los que tienen precio. Solo cambian el aspecto. */
export function catalog() { const B = BOOK(), L = []; for (const k in B) B[k].forEach((o, i) => { if (o && o.p > 0 && !(o.l > 1)) L.push({ k, i, n: o.n || o.m || 'Cosmético', r: rarOf(o), p: o.p, tank: !(k in { pj: 1, gun: 1 }) }); }); return L; }
/** Número al azar en [0, 1) con el generador seguro del navegador. */
const rnd = () => { try { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; } catch { return Math.random(); } };
export { RAR };

export class Career {
  constructor() {
    let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {} const N = v => Number.isFinite(+v) ? Math.max(0, +v) : 0, st = {}; for (const k in NIL) st[k] = N(d.st?.[k]);
    this.d = { name: clean(d.name) || 'Jugador', xp: N(d.xp), color: COLORS[d.color] ? d.color : 0, extra: EXTRAS[d.extra] ? d.extra : 0, chute: CHUTES[d.chute] ? d.chute : 0, flag: FLAGS[d.flag] ? d.flag : 0, suit: SUITS[d.suit] ? d.suit : 0, tankos: d.tankos === undefined ? ECON.start : Math.floor(N(d.tankos)), eco: d.eco | 0, wheel: { day: String(d.wheel?.day || ''), ads: N(d.wheel?.ads) | 0, spins: Math.min(9, N(d.wheel?.spins) | 0), seen: Array.isArray(d.wheel?.seen) ? d.wheel.seen.filter(x => typeof x === 'string').slice(-12) : [] }, isle: d.isle && typeof d.isle === 'object' ? d.isle : null, look: sane(d.look), rig: saneRig(d.rig, { paint: COLORS[d.color] ? d.color : 0 }), alt: d.alt && typeof d.alt === 'object' ? d.alt : {}, pic: d.look?.v === 3 && /^data:image\/(webp|png);base64,[\w+/=]{40,40000}$/.test(d.pic) ? d.pic : '', has: Array.isArray(d.has) ? [...new Set(d.has.filter(x => typeof x === 'string'))].slice(0, 600) : [], casa: Array.isArray(d.casa) ? d.casa.slice(0, 400) : [], st, day: d.day, base: d.base || {}, got: d.got || [], tier: d.tier || {}, top: Array.isArray(d.top) ? d.top.slice(0, 8) : [], topS: Array.isArray(d.topS) ? d.topS.slice(0, 8) : [] };
    this.dirty = false; if (!this.d.eco) { /* al encenderse la tienda nadie pierde lo que ya llevaba puesto */ for (const o of [this.d.look, this.d.rig]) for (const k in o) if (Number.isInteger(o[k]) && o[k] >= 0 && price(k, o[k])) this.grant(k, o[k], true); this.d.eco = 1; this.save(); } this.today();
  }
  /** `hold` = tintes que se están probando en Personalización sin confirmar: en disco sigue lo que había. */
  save() { this.dirty = false; try { localStorage.setItem(KEY, JSON.stringify(this.hold ? { ...this.d, ...this.hold } : this.d)); } catch {} }
  /** Durante la partida solo suma en memoria; se guarda al terminar, al salir o al minimizar. */
  add(k, n = 1) { this.d.st[k] += n; this.dirty = true; }
  flush() { if (this.dirty) this.save(); }
  rename(s) { this.d.name = clean(s) || 'Jugador'; this.save(); }
  get level() { let l = 1, x = this.d.xp; while (x >= need(l)) x -= need(l++); return { l, x, n: need(l) }; }
  open(k, i) { const L = k === 'color' ? COLORS : k === 'suit' ? SUITS : null; return !L || this.level.l >= L[i].l; }
  /** Descripción de la isla del jugador; null = la de siempre (HOME en view/isle.js). */
  get isle() { return this.d.isle || undefined; }
  pick(k, i) { if (!this.open(k, i)) return false; this.d[k] = i; this.save(); return true; }
  // ---- Guardarropa ----
  /** ¿Es suyo? Con la tienda apagada, todo lo es. */
  owns(k, i) { return !SHOP.on || !price(k, i) || this.d.has.includes(k + i); }
  /** Cambia una o varias piezas del personaje y lo guarda. Solo aspecto: ninguna regla lo lee. */
  wear(o) { this.d.look = sane({ ...this.d.look, ...o }); this.save(); }
  /** Viste el tanque. Color y accesorio de fábrica siguen en sus campos de siempre para el resto del juego. */
  equip(o) { const r = this.d.rig = saneRig({ ...this.d.rig, ...o }); this.d.color = r.paint; this.save(); }
  /** Lo añade a la colección; false si ya estaba. Nunca queda duplicado. */
  grant(k, i, quiet) { const id = k + i; if (this.d.has.includes(id)) return false; this.d.has.push(id); if (!quiet) this.save(); return true; }
  /** Suma Tankos (nunca negativos ni fracciones). */
  earn(n) { n = Math.max(0, Math.floor(+n || 0)); this.d.tankos += n; return n; }
  // ---- Ruleta ----
  /** Estado de hoy: giros pendientes y videos que quedan. */
  get spinsLeft() { this.today(); return this.d.wheel.spins; }
  get adsLeft() { this.today(); return Math.max(0, ECON.wheel.ads - this.d.wheel.ads); }
  /** Un anuncio terminado y confirmado vale un giro. El mismo anuncio no cuenta dos veces. */
  adDone(id) { this.today(); const w = this.d.wheel; if (!id || w.seen.includes(id) || w.ads >= ECON.wheel.ads) return false; w.seen.push(id); w.seen = w.seen.slice(-12); w.ads++; w.spins++; this.save(); return true; }
  /** Gasta un giro y decide el premio. Queda guardado antes de animar nada: cerrar el juego a mitad no lo pierde ni lo repite. */
  spin() {
    this.today(); const w = this.d.wheel; if (w.spins <= 0) return null; w.spins--; const O = ECON.wheel.odds; let x = rnd() * 100, slot = O.length - 1; for (let j = 0; j < O.length; j++) { if (x < O[j].p) { slot = j; break; } x -= O[j].p; } const o = O[slot], out = { slot, id: o.id };
    if (o.id === 'again') w.spins++; else if (o.id === 'skin') { const L = catalog().filter(c => c.r === o.r), it = L[Math.floor(rnd() * L.length)], tk = ECON.wheel.dupe[o.r] || 0; out.r = o.r; if (it && this.grant(it.k, it.i, true)) out.item = it; else { out.dupe = it || null; out.tk = this.earn(tk); } }
    this.save(); return out;
  }
  /** Paga una cuenta de bill() con Tankos: cada artículo, una sola vez. */
  pay({ list, total }) { if (this.d.tankos < total) return false; this.d.tankos -= total; for (const [k, i] of list) if (!this.d.has.includes(k + i)) this.d.has.push(k + i); this.save(); return true; }
  // ---- Misiones ----
  /** Cada día salen tres, las mismas para todo ese día. */
  today() { const t = day(); if (this.d.day === t) return; this.d.day = t; this.d.base = { ...this.d.st }; this.d.got = []; this.d.wheel.day = t; this.d.wheel.ads = 0; this.save(); }
  daily() { this.today(); let h = 7; for (const c of this.d.day) h = (h * 31 + c.charCodeAt(0)) >>> 0; const P = DAILY.map((m, i) => i), out = []; while (out.length < 3) { h = (h * 1664525 + 1013904223) >>> 0; out.push(P.splice((h >>> 8) % P.length, 1)[0]); } return out.map(i => { const [k, n, text, xp] = DAILY[i], v = Math.min(n, this.d.st[k] - (this.d.base[k] || 0)); return { id: 'd' + i, k, text, n, v, xp, tk: r5(xp * ECON.missions.daily), got: this.d.got.includes('d' + i), done: v >= n }; }); }
  long() { return LONG.map(([k, T, f]) => { const i = Math.min(this.d.tier[k] || 0, T.length), end = i >= T.length, n = T[end ? T.length - 1 : i]; return { id: 'l' + k, k, text: f(n), n, v: Math.min(n, this.d.st[k]), xp: PRIZE[end ? T.length - 1 : i], tk: r5(PRIZE[end ? T.length - 1 : i] * ECON.missions.long), got: end, done: this.d.st[k] >= n, tier: i, of: T.length }; }); }
  ready() { return [...this.daily(), ...this.long()].filter(m => m.done && !m.got).length; }
  claim(id) { const m = [...this.daily(), ...this.long()].find(m => m.id === id); if (!m || !m.done || m.got) return null; if (id[0] === 'd') this.d.got.push(id); else this.d.tier[m.k] = (this.d.tier[m.k] || 0) + 1; const a = this.level.l; this.d.xp += m.xp; const tk = this.earn(m.tk); this.save(); return { xp: m.xp, tk, up: this.level.l > a ? this.level.l : 0 }; }
  /** Cierre de partida: estadísticas, experiencia y ranking local. */
  finish({ soccer, win, score, kills, goals, marks, map, time, foot, race, lugar, zona }) {
    if (zona) { /* Zona de Combate: partida, tiempo, victoria y premio por eliminaciones; el ranking de batalla no se toca */ const S = this.d.st, E = ECON.earn, a = this.level.l; S.games++; S.time += time; if (win) S.wins++; const xp = Math.round(20 + Math.min(20, kills) * 3 + (win ? 40 : 0)), tk = this.earn(Math.min(E.max, E.match + Math.min(20, kills) * Math.max(1, Math.round(E.kill / 2)) + (win ? E.win : 0))); this.d.xp += xp; this.save(); return { xp, tk, up: this.level.l > a ? this.level.l : 0, place: 0 }; }
    if (race) { /* las carreras cuentan como partida y dan premio según el puesto; el ranking de batalla no se toca */ const S = this.d.st, E = ECON.earn, a = this.level.l, P = [1, .7, .5, .3, .2, .12, .06, 0][Math.min(7, lugar - 1)]; S.games++; S.time += time; if (win) S.wins++; const xp = Math.round(25 + 55 * P), tk = this.earn(Math.min(E.max, E.match + Math.round(E.win * P))); this.d.xp += xp; this.save(); return { xp, tk, up: this.level.l > a ? this.level.l : 0, place: 0 }; }
    const S = this.d.st; S.games++; S.time += time; if (win) S.wins++; if (soccer) { S.socGames++; if (win) S.socWins++; }
    const xp = Math.round(20 + kills * 5 + (soccer ? goals * 15 : 0) + (win ? 40 : 0)), a = this.level.l, E = ECON.earn, tk = this.earn(Math.min(E.max, E.match + kills * E.kill + (soccer ? goals * E.goal : 0) + (win ? E.win : 0))); this.d.xp += xp; const row = { name: this.d.name, c: COLORS[this.d.color].c, at: Date.now(), win: !!win, map, k: kills, s: soccer ? goals : score, m: marks, f: !!foot }, L = soccer ? this.d.topS : this.d.top; if (row.s > 0) { L.push(row); L.sort((p, q) => q.s - p.s || q.win - p.win || p.at - q.at); L.length = Math.min(L.length, 8); }
    this.save(); return { xp, tk, up: this.level.l > a ? this.level.l : 0, place: L.indexOf(row) + 1 };
  }
  /** Viste al jugador. Si el color ya lo llevaba un rival, ese rival usa el turquesa. */
  dress(m) { const p = m.player; if (!p) return; const c = COLORS[this.d.color].c; if (!m.soccer) { const o = m.tanks.find(t => t !== p && t.color === c); if (o) o.color = p.color; p.color = c; } p.skin = this.d.extra; p.chute = CHUTES[this.d.chute].c; p.flag = this.d.flag; p.cloth = undefined; if (m.soccer && p.flag) { const L = FLAGS.map((_, i) => i).filter(i => i && i !== p.flag), o = L[Math.random() * L.length | 0]; for (const t of m.tanks) t.flag = t.team === p.team ? p.flag : o; } }
}
