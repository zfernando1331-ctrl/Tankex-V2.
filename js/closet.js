// Personalización del soldado y del tanque: un panel inferior con tarjetas. Lo que se toca se ve al instante en el modelo; solo USAR lo confirma.
import { COLORS, CHUTES, FLAGS } from './career.js';
import { RAR, PJS, GUNS, SHOP, keyOf, sane, bill, price } from './wardrobe.js';
import { SETS, MODS, SHOWN, DECALS, CAPS, NOZZLES, rigKey, saneRig, billRig } from './garage.js';
const $ = id => document.getElementById(id), hex = c => '#' + (c >>> 0).toString(16).padStart(6, '0'), el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k !== null && k !== undefined)); return e; };
/** Apartados: clave, nombre, dibujo y giro con que se enseña el modelo. Las miniaturas salen de art/th-*.webp, un atlas por apartado (solo se descarga el que se abre); los genera el propio juego a partir de los modelos. */
const PILA = 'M32 7L7 20l25 13 25-13zM7 32l25 13 25-13M7 44l25 13 25-13', ESTR = 'M32 7l7.5 16.500 18 2-13.500 12 4 18L32 46.500 16 55.500l4-18-13.500-12 18-2z', CASCO = 'M9 41C9 24 19 14 32 14s23 10 23 27M4 42c14-5 42-5 56 0v7H4zM26 15v22M38 15v22';
export const CATS = [
  { k: 'pj', n: 'Personajes', d: 'M32 6a13 13 0 1 0 0 26 13 13 0 0 0 0-26zM10 58c0-14 9-21 22-21s22 7 22 21z', yaw: .30 }, { k: 'acc', n: 'Accesorios', d: 'M14 27a18 17 0 0 1 36 0v27a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3zM14 37h36M25 33v9M39 33v9M25 10V6h14v4', yaw: .12 },
];
export const TCATS = [
  { k: 'mod', n: 'Tanques', d: 'M8 38h48l-5 14H13zM16 38v-9h26v9M42 32h17M22 29v-8h12v8M18 45h.01M28 45h.01M38 45h.01M47 45h.01', yaw: -.10 },
  { k: 'set', n: 'Conjuntos', d: PILA, yaw: .40 }, { k: 'paint', n: 'Pintura', d: 'M9 9h38v14H9zM47 16h8v13H31v8M27 37h8v19h-8z', yaw: .40 }, { k: 'decal', n: 'Emblema', d: ESTR, yaw: .40 }, { k: 'noz', n: 'Boquilla', d: 'M24 8h16v26H24zM20 34h24v22H20z', yaw: -.05 }, { k: 'cap', n: 'Gorro', d: CASCO, yaw: .42 },
];
/** Emblemas dibujados para la tarjeta: [color de la placa, trazado]. */
const EMB = [
  ['', '<path d="M32 6l8 17 19 2.500-14 13 4 19L32 48l-17 9.500 4-19-14-13L24 23z" fill="#f2432f" stroke="#c22a1c" stroke-width="2"/>'], ['', '<path d="M32 57C6 38 5 22 13 14c7-6 15-3 19 5 4-8 12-11 19-5 8 8 7 24-19 43z" fill="#f2432f" stroke="#c22a1c" stroke-width="2"/>'],
  ['#223d6e', '<path d="M38 8A25 25 0 1 0 56 44 22 22 0 0 1 38 8z" fill="#fff3da"/><path d="M50 15l2.500 6 6.500.500-5 4.300 1.600 6.400L50 28.700l-5.600 3.500 1.600-6.400-5-4.300 6.500-.500z" fill="#fff3da"/>'], ['', '<path d="M32 58V37" stroke="#2f8a35" stroke-width="5" stroke-linecap="round"/><path d="M32 40C12 42 5 28 5 15c18-1 28 8 27 25z" fill="#4db04a"/><path d="M32 40c-1-17 9-26 27-25 0 13-7 27-27 25z" fill="#3a9a40"/>'],
  ['#6cb0ea', '<path d="M32 4v56M8 18l48 28M56 18L8 46M24 9l8 8 8-8M24 55l8-8 8 8M8 28l11-3-3-11M56 36l-11 3 3 11M56 28l-11-3 3-11M8 36l11 3-3 11" fill="none" stroke="#fff" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"/>'], ['', '<circle cx="32" cy="11" r="6" fill="none" stroke="#1d3767" stroke-width="5"/><path d="M32 17v40M21 26h22M8 38c2 13 12 19 24 19s22-6 24-19M8 38l-3 9M8 38l9 5M56 38l3 9M56 38l-9 5" fill="none" stroke="#1d3767" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"/>'],
  ['', '<path d="M34 4c3 13 17 18 17 35a19 19 0 0 1-38 0c0-9 5-12 7-20 4 3 6 6 6 10 6-6 9-14 8-25z" fill="#f4482c"/><path d="M33 29c1 8 9 10 9 18a10 10 0 0 1-20 0c0-7 8-9 11-18z" fill="#ffc93a"/>'], ['#223457', '<path d="M39 4L15 36h14l-6 24 26-34H34z" fill="#ffd23a"/>'],
];
/** Retrato de cada personaje (art/pj/<id>-t.webp), hecho con el propio modelo del juego. */
const retrato = i => () => { const e = el('img', 'pic'); e.fetchPriority = 'low'; e.decoding = 'async'; e.alt = ''; e.draggable = false; e.width = e.height = 400; e.src = `art/pj/${PJS[i].id}-t.webp`; return e; };
/** Retrato de cada tanque completo (art/tq/<id>-t.webp), también hecho con el juego. */
const retratoT = i => () => { const e = el('img', 'pic'); e.fetchPriority = 'low'; e.decoding = 'async'; e.alt = ''; e.draggable = false; e.width = e.height = 400; e.src = `art/tq/${MODS[i].id || 'clasico'}-t.webp`; return e; }, TONOT = [['#5fb7ac', '#1f6a72'], ['#5f86c4', '#2b4a86'], ['#e08a63', '#95452f'], ['#4fb0a6', '#1d6a6d'], ['#d9a35c', '#8c5526'], ['#b06cc9', '#5f2c86'], ['#8fc46a', '#457f3c'], ['#d8b45e', '#8a6726']];
/** Fondo de la tarjeta de cada personaje en el catálogo: [centro, borde]. */
const TONO = { trooper: ['#49b6b0', '#1c6c77'], mecanico: ['#6c91bf', '#3a5988'], vaquero: ['#ab8774', '#6a4d45'], minero: ['#8c8994', '#54515e'], cartero: ['#5f9dd2', '#2e68a1'], constructor: ['#8c926e', '#555b43'], jardinero: ['#76c46c', '#3d8d44'], paraca: ['#6ca55e', '#3a6c39'], vikingo: ['#41a0b3', '#1e687e'], explorador: ['#cfb285', '#987a4f'], aviador: ['#6c9e64', '#3c6a3f'], artico: ['#6c9ec6', '#396894'], chef: ['#c27c64', '#88483b'], legionario: ['#aa4a5c', '#6d2332'], heroe: ['#5c81b7', '#2e4b80'] };
/** Grupos del catálogo de personajes, por rareza: [rareza, título, clase]. */
const GRUPOS = [[1, 'Buenos'], [2, 'Épicos'], [3, 'Legendarios'], [0, 'Normales']], CLASE = Object.fromEntries(GRUPOS.map(([r, t]) => [t, 'r' + r]));
const glifo = d => { const e = el('i', 'gl'); e.innerHTML = `<svg viewBox="0 0 64 64">${d}</svg>`; return e; };
/** Lo que cambia entre vestir al soldado y vestir al tanque. */
const BOOKS = {
  sol: { cats: CATS, get: d => d.look, key: keyOf, sane, bill, save: (c, l) => c.wear(l) },
  tank: { cats: TCATS, get: d => d.rig, key: rigKey, sane: saneRig, bill: billRig, save: (c, l) => c.equip(l) },
};
/** Tintes que se guardan aparte del aspecto. */
const TINTES = ['chute', 'flag'];
export class Closet {
  /** `h`: career, tap, play, on(aspecto) prueba en el modelo, dye() cambia un tinte, chute(), saved(). */
  constructor(h) {
    this.h = h; this.c = h.career; this.l = null; this.at = { sol: CATS[0], tank: TCATS[0] }; this.all = false; this.kind = 'sol';
    $('wUse').addEventListener('click', () => { h.tap(); this.use(); });
    $('wAll').addEventListener('click', () => { h.tap(); this.show(true); }); $('wX').addEventListener('click', () => { h.tap(); this.show(false); }); $('wUse2').addEventListener('click', () => { h.tap(); this.use(); }); addEventListener('keydown', e => { if (this.all && e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.show(false); } }, true);
    const page = (g, d) => { const end = g.scrollLeft + g.clientWidth > g.scrollWidth - 8; g.scrollTo({ left: d > 0 && end && g === $('wGrid') ? 0 : g.scrollLeft + d * g.clientWidth * .78, behavior: h.calm() ? 'auto' : 'smooth' }); }; $('wNx').addEventListener('click', () => { h.tap(); page($('wGrid'), 1); }); 
    /* rueda del ratón: desplaza la tira */ for (const g of [$('wGrid'), $('wTabs')]) g.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { g.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
    /* al recorrer la tira se preparan los que quedan a la vista */ $('wGrid').addEventListener('scroll', () => { clearTimeout(this.ts); this.ts = setTimeout(() => { if (this.l && !this.all) this.ahead(this.D.strip.L, true); }, 160); }, { passive: true });
    this.D = { strip: { key: '', L: [] }, all: { key: '', L: [] } }; this.im = new Map();
  }
  /** Trae y decodifica por adelantado los atlas de un tipo, de uno en uno: al cambiar de apartado las miniaturas ya están listas y no hay parón al pintarlas. */
  preload(kind) { const L = kind === 'tank' ? ['tset', 'tpart', 'marco-1', 'marco-2', 'marco-3'] : ['acc', 'marco-1', 'marco-2', 'marco-3'], next = () => { const n = L.shift(); if (!n || this.kind !== kind) return; if (this.im.has(n)) return next(); const i = new Image(); this.im.set(n, i); i.src = n[0] === 'm' ? `art/${n}.webp` /* marcos del catálogo de personajes */ : `art/th-${n}.webp`; (i.decode ? i.decode() : Promise.resolve()).catch(() => {}).then(() => setTimeout(next, 60)); }; next(); }
  /** Lo que lleva puesto en la vista previa. */
  get look() { return this.l || this.saved; }
  get B() { return BOOKS[this.kind]; }
  get saved() { return this.B.get(this.c.d); }
  get cat() { return this.at[this.kind]; }
  get dirty() { return !!this.l && (this.B.key(this.l) !== this.B.key(this.saved) || TINTES.some(k => this.o[k] !== this.c.d[k])); }
  snap() { this.o = Object.fromEntries(TINTES.map(k => [k, this.c.d[k]])); }
  /** kind: 'sol' o 'tank'. */
  open(kind) {
    this.show(false); $('dock').className = kind; this.kind = kind; this.l = { ...this.saved }; this.snap(); this.last = ''; this.pend = false; $('wTabs').replaceChildren(...this.B.cats.map(t => { const b = el('button', '', el('i'), el('span', '', t.n)); b.firstChild.innerHTML = `<svg viewBox="0 0 64 64"><path d="${t.d}"/></svg>`; b.dataset.k = t.k; b.addEventListener('click', () => { this.h.tap(); this.tab(t.k); }); return b; })); $('wGrid').scrollLeft = 0; this.draw(true); this.preload(kind);
  }
  /** Al salir sin pulsar USAR, el modelo vuelve a lo que llevaba. */
  close() { if (!this.l) return; this.show(false); const D = this.dirty; for (const k of TINTES) this.c.d[k] = this.o[k]; this.c.hold = null; this.l = null; if (D) this.h.saved(); }
  bill() { return this.B.bill(this.look, (k, i) => this.c.owns(k, i)); }
  /** Pinturas que se ganan por nivel: se pueden mirar, no llevar. */
  locked() { const l = this.look; return this.kind === 'tank' && !this.c.open('color', l.paint) ? COLORS[l.paint] : null; }
  tab(k) { if (this.cat.k === k) return; this.at[this.kind] = this.B.cats.find(t => t.k === k); this.last = ''; $('wGrid').scrollLeft = 0; this.draw(true); this.h.view(this.cat); }
  /** Prueba una o varias piezas sin guardarlas. */
  try(o) { this.l = this.B.sane({ ...this.look, ...o }); if (this.all) this.pend = true; /* con el catálogo abierto el modelo no se ve: se viste al volver */ else this.h.on(this.l); this.draw(); if (!this.all) { clearTimeout(this.ts); this.ts = setTimeout(() => { if (this.l) this.ahead(this.D.strip.L, true); }, 320); } }
  use() { if (!this.dirty) return; const b = this.bill(), lk = this.locked(); if (lk) { this.say(`Se gana en el nivel ${lk.l}`); this.h.play('empty'); return; } if (b.total > this.c.d.tankos) { this.say(`Te faltan ${b.total - this.c.d.tankos} Tankos`); this.h.play('empty'); return; } this.c.hold = null; if (b.total) this.c.pay(b); this.B.save(this.c, this.l); this.snap(); this.pend = false; this.h.play(b.total ? 'win' : 'pickup'); this.h.saved(); this.draw(); this.say(b.total ? '¡Es tuyo!' : '¡Listo!'); }
  say(t) { $('wTxt').textContent = t; }
  /** Tarjetas del apartado, por grupos: { n: nombre, r: rareza, on: puesta, go: qué hace, face: dibujo, o: piezas para el precio }. */
  groups(todo) {
    const l = this.look, d = this.c.d, tz = t => () => { this.try(t); }, nada = () => el('u');
    /* miniatura i de un atlas de `c` columnas y `w` filas */ const th = (cls, i, c, w) => () => { const e = el('s', cls); e.style.backgroundPosition = `${i % c / (c - 1) * 100}% ${(i / c | 0) / (w - 1) * 100}%`; return e; };
    const pieza = (k, A, face, L) => (L || A.map((_, i) => i)).concat(L && !L.includes(l[k]) ? [l[k]] : []).map(i => ({ n: A[i].n, r: A[i].r || 0, on: l[k] === i, go: tz({ [k]: i }), o: { [k]: i }, face: face(i) })), base = hex(COLORS[d.color].c);
    if (this.kind === 'tank') switch (this.cat.k) {
      /* un modelo completo trae sus colores y adornos; tocar una pieza suelta devuelve al tanque clásico, que conserva todo lo que llevaba */
      case 'mod': { const P = MODS.map((o, i) => ({ n: o.n, r: o.r, on: l.mod === i, go: tz({ mod: i, paint: this.saved.paint }), o: { mod: i }, tone: TONOT[i], face: retratoT(i) })); return todo ? GRUPOS.map(([r, t]) => [t, P.filter(o => o.r === r)]).filter(g => g[1].length) : [['', P]]; }
      case 'set': return [['', SETS.map((o, i) => ({ n: o.n, on: Object.entries(o.o).every(([k, v]) => l[k] === v), go: tz(o.o), o: o.o, face: th('a-tset fig', i, 4, 2) }))]];
      case 'paint': return [['', (SHOWN.includes(l.paint) ? SHOWN : [...SHOWN, l.paint]).map(i => ({ n: COLORS[i].n, on: !l.mod && l.paint === i, go: tz({ paint: i, mod: 0 }), o: { paint: i, mod: 0 }, bg: hex(COLORS[i].c), lk: this.c.open('color', i) ? 0 : COLORS[i].l, face: () => el('i', 'pt') }))]];
      case 'decal': return [['', DECALS.map((o, i) => ({ n: o.n, on: !l.mod && l.decal === i, go: tz({ decal: i, mod: 0 }), o: { decal: i, mod: 0 }, face: th('a-tpart', i, 8, 3) }))]];
      case 'noz': return [['', NOZZLES.map((o, i) => ({ n: o.n, on: !l.mod && l.noz === i, go: tz({ noz: i, mod: 0 }), o: { noz: i, mod: 0 }, face: th('a-tpart', 16 + i, 8, 3) }))]];
      default: return [['', CAPS.map((o, i) => ({ n: o.n, on: !l.mod && l.cap === i, go: tz({ cap: i, mod: 0 }), o: { cap: i, mod: 0 }, face: i ? th('a-tpart', 8 + i, 8, 3) : nada }))]];
    }
    /* se prueba en el modelo sin guardarlo: solo USAR lo confirma */ const tinte = (k, i) => () => { if (this.c.d[k] === i || !this.c.open(k, i)) return; this.c.hold = { ...this.o }; this.c.d[k] = i; this.h.dye(k); this.draw(); };
    switch (this.cat.k) {
      case 'pj': { const P = pieza('pj', PJS, retrato).map(o => ({ ...o, tone: TONO[PJS[o.o.pj].id] })); /* en el catálogo, por rarezas: buenos, épicos y legendarios */ return todo ? GRUPOS.map(([r, t]) => [t, P.filter(o => o.r === r)]).filter(g => g[1].length) : [['', P]]; }
      default: return [['Bazuca', pieza('gun', GUNS, i => th('a-acc', 16 + i, 7, 4)).map(o => ({ ...o, gun: 1, yaw: -.35 }))],
        ['Bandera', FLAGS.map((o, i) => ({ n: o.n, r: 0, on: d.flag === i, yaw: 2.5, go: tinte('flag', i), face: () => { if (!i) return nada(); const e = el('i', 'fl'); e.style.backgroundPosition = `${(i - 1) % 2 * 100}% ${[0, 47.06, 94.12][(i - 1) >> 1]}%`; e.style.aspectRatio = o.r; return e; } }))],
        ['Paracaídas', CHUTES.map((o, i) => ({ n: 'Paracaídas ' + o.n.toLowerCase(), r: i > 2 ? 1 : 0, on: d.chute === i, yaw: .12, go: () => { tinte('chute', i)(); this.h.chute(); }, face: () => glifo(`<path d="M5 33a27 26 0 0 1 54 0z" fill="${o.c === null ? base : typeof o.c === 'number' ? hex(o.c) : o.c}"/><path d="M23 33c0-16 4-24 9-26 5 2 9 10 9 26z" fill="#fff6e6"/><path d="M6 33l26 26 26-26M23 33l9 26 9-26" fill="none" stroke="#8a6f4d" stroke-width="2.500"/>`) }))]];
    }
  }
  /** Precio de una tarjeta respecto a lo guardado. */
  cost(o) { return SHOP.on && o.o ? this.B.bill({ ...this.saved, ...o.o }, (k, j) => this.c.owns(k, j)).total : 0; }
  /** Tarjeta: fondo del color de su rareza (acero en el tanque), miniatura y nombre. Se crea una vez; después solo cambian sus marcas. */
  card(o, t, i) {
    const sol = this.kind === 'sol' || !!o.tone, b = el('button', 'ct r' + (sol ? o.r || 0 : 't')), k = glifo('<path d="M13 33l13 13 25-28"/>'), e = el('em'), f = o.face?.(); k.className = 'ok'; if (f) { if (o.bg) f.style.setProperty('--pl', o.bg); b.append(f); } if (o.tone) { b.style.setProperty('--t1', o.tone[0]); b.style.setProperty('--t2', o.tone[1]); } b.append(el('b', o.n.length > 14 ? 'l' : '', o.n), e, k); if (sol && o.r !== undefined) b.append(el('span', 'rty', RAR[o.r || 0])); if (o.lk) { b.classList.add('lk'); b.append(this.h.lock()); } b.dataset.w = t + i;
    const it = { b, e, o, t, sol }; this.mark(it); /* al apoyar el dedo ya se empieza a preparar: cuando lo levanta suele estar hecho */ b.addEventListener('pointerdown', () => { const o = it.o; if (o.o && !o.on && this.l && !this.all) this.h.apunta?.(this.B.sane({ ...this.look, ...o.o })); }, { passive: true }); b.addEventListener('click', () => { const o = it.o; this.h.tap(); this.last = t; if (o.yaw !== undefined) this.h.view({ yaw: o.yaw, gun: o.gun }); o.go(); }); return it;
  }
  /** Pone al día una tarjeta ya creada: si está puesta y cuánto cuesta. */
  mark(it) { const o = it.o, q = this.cost(o), on = !!o.on; if (it.on !== on) { it.on = on; it.b.setAttribute('aria-pressed', on); } if (it.q !== q) { it.q = q; it.e.textContent = q ? String(q) : ''; } if (it.on !== it.lab || it.q !== it.lq) { it.lab = it.on; it.lq = it.q; it.b.setAttribute('aria-label', o.n + (it.sol ? `, ${RAR[o.r || 0].toLowerCase()}` : '') + (o.lk ? `, se gana en el nivel ${o.lk}` : q ? `, ${q} Tankos` : '')); } }
  /** Llena una tira con las tarjetas del apartado. Si ya son las mismas, solo actualiza sus marcas: no se rehace ni se repinta nada. */
  deck(D, box, todo) {
    const G = this.groups(todo), flat = []; for (const [t, L] of G) L.forEach((o, i) => flat.push([t, o, i])); const key = this.kind + this.cat.k + (this.c.d.color) + flat.map(([t, o]) => t + o.n + (o.lk || '')).join('|');
    if (D.key === key && D.L.length === flat.length) { flat.forEach(([, o], j) => { D.L[j].o = o; this.mark(D.L[j]); }); return false; }
    /* las tiras ya vistas se guardan montadas: volver a un apartado no crea ni una tarjeta */ const M = D.M ||= new Map(), old = M.get(key); D.key = key; if (old && old.L.length === flat.length) { D.L = old.L; flat.forEach(([, o], j) => { D.L[j].o = o; this.mark(D.L[j]); }); box.replaceChildren(...old.kids); return true; }
    const kids = []; let prev = null; D.L = flat.map(([t, o, i]) => { if (t !== prev) { prev = t; if (t) kids.push(el('h3', CLASE[t] || '', t)); } const it = this.card(o, t, i); kids.push(it.b); return it; }); box.replaceChildren(...kids); if (D === this.D.strip) { M.set(key, { L: D.L, kids }); if (M.size > 14) M.delete(M.keys().next().value); } return true;
  }
  /** «Ver todos»: el apartado entero en una cuadrícula que se recorre de arriba abajo. Lo que se toca queda elegido; USAR lo confirma y la flecha vuelve al panel. */
  show(on) {
    if (this.all === on) return; this.all = on; const W = $('wCat'); W.hidden = !on; if (on) W.dataset.k = this.cat.k === 'mod' ? 'pj' : this.cat.k; /* los tanques completos usan el mismo catálogo que los personajes */ $('modes').dataset.all = on ? 1 : '';
    if (!on) { this.D.all.key = ''; $('wCols').replaceChildren(); $('wPic').replaceChildren(); if (this.pend) { this.pend = false; this.h.on(this.l); } this.draw(); const sel = this.D.strip.L.find(c => c.on); if (sel) this.mid($('wGrid'), sel.b, true); this.h.wake?.(); if (document.body.classList.contains('kbd')) $('wAll').focus(); return; }
    $('wCatT').textContent = `${this.cat.n} · Ver todos`; this.draw(true); this.fit(); $('wX').focus({ preventScroll: true });
  }
  /** Columnas del catálogo: tres si caben tarjetas cómodas de tocar, dos si la pantalla es estrecha. */
  fit() { if (!this.all) return; const Y = $('wCols'), w = Y.clientWidth; const C = $('wCat').style, n = w >= 430 ? 3 : 2; C.setProperty('--cols', n); C.removeProperty('--chh'); const cw = Y.querySelector('.ct')?.offsetWidth; if (cw) C.setProperty('--chh', Math.round(cw * (this.cat.k === 'pj' || this.cat.k === 'mod' ? .97 : 1.27)) + 'px'); /* alto fijo: la cuadrícula no tiene que medir cada tarjeta al desplazarse */ const sel = this.D.all.L.find(c => c.on); if (sel) this.mid(Y, sel.b, true); }
  /** Centra una tarjeta en su tira. */
  mid(p, b, now) { if (p.id === 'wCols') { const y = b.offsetTop - p.offsetTop - (p.clientHeight - b.offsetHeight) / 2; if (Math.abs(p.scrollTop - y) > 4) p.scrollTo({ top: Math.max(0, y), behavior: now || this.h.calm() ? 'auto' : 'smooth' }); return; } const x = b.offsetLeft - p.offsetLeft - (p.clientWidth - b.offsetWidth) / 2; if (Math.abs(p.scrollLeft - x) > 4) p.scrollTo({ left: x, behavior: now || this.h.calm() ? 'auto' : 'smooth' }); }
  draw(fresh) {
    const C = this.cat, G = $('wGrid'), S = this.D.strip, A = this.D.all, foc = document.activeElement?.dataset?.w; let name = '', sel = null;
    for (const b of $('wTabs').children) { const on = b.dataset.k === C.k; if (b.getAttribute('aria-pressed') !== String(on)) b.setAttribute('aria-pressed', on); if (on && fresh) this.mid($('wTabs'), b); }
    const neu = this.deck(S, G, false); for (const c of S.L) if (c.on) { if (!c.t || c.t === this.last) name = c.o.n; if (!sel || c.t === this.last) sel = c; } if (neu) { G.scrollLeft = 0; if (sel && (C.k !== 'acc' || this.last)) this.mid(G, sel.b, true); this.ahead(S.L); }
    if (neu || fresh || this.nx !== innerWidth) { this.nx = innerWidth; $('wNx').style.visibility = G.scrollWidth > G.clientWidth + 4 ? '' : 'hidden'; } /* medir la tira obliga a recolocar la página: solo cuando cambia */
    if (this.all) { const nu = this.deck(A, $('wCols'), true); let s2 = null; for (const c of A.L) if (c.on && (!s2 || c.t === this.last)) s2 = c; if (s2) name = s2.o.n; if (nu) { $('wCols').scrollTop = 0; this.ahead(A.L); } const f = (s2 || sel)?.b.firstElementChild, P = $('wPic'), id = (s2 || sel)?.b.dataset.w + A.key; if (P.dataset.id !== id) { P.dataset.id = id; P.replaceChildren(...(f && !f.matches('b') ? [f.cloneNode(true)] : [])); } }
    if ((neu || fresh) && foc && document.body.classList.contains('kbd')) (this.all ? $('wCols') : G).querySelector(`[data-w="${CSS.escape(foc)}"]`)?.focus({ preventScroll: true });
    const b = this.bill(), D = this.dirty, lk = this.locked(), txt = !D ? 'EN USO' : lk ? `NIVEL ${lk.l}` : b.total ? `COMPRAR · ${b.total}` : 'USAR'; name ||= C.k === 'set' ? 'A tu gusto' : C.n; this.say(name); $('wCatN').textContent = name; for (const U of [$('wUse'), $('wUse2')]) { U.disabled = !D; U.textContent = txt; }
  }
  /** Encarga por adelantado solo lo que el jugador tiene delante: las tarjetas a la vista y una más a cada lado, de dentro afuera. */
  ahead(L, vista) {
    if (this.all || !L.length) return; const l = this.look, G = $('wGrid'), w = L[1] ? Math.max(1, L[1].b.offsetLeft - L[0].b.offsetLeft) : 1, W = G.clientWidth, n = w > 1 ? Math.ceil(W / w) + 2 : 6; let m = L.findIndex(c => c.on); if (vista || m < 0) m = w > 1 ? (G.scrollLeft + W / 2 - (L[0].b.offsetLeft - G.offsetLeft)) / w - .5 : 0;
    const at = new Map(L.map((c, i) => [c, Math.abs(i - m)])); this.h.ahead?.(L.filter(c => c.o.o && !c.o.on).sort((a, b) => at.get(a) - at.get(b)).slice(0, Math.min(9, n)).map(c => this.B.sane({ ...l, ...c.o.o })));
  }
  /** Monta con antelación las tarjetas del primer apartado de cada tipo, sin enseñarlas: al entrar solo hay que colocarlas. Devuelve los aspectos más próximos al que se lleva. */
  monta(kind) { if (this.l) return []; const k0 = this.kind, D = this.D.strip, key = D.key, L = D.L, box = document.createDocumentFragment(); this.kind = kind; try { this.deck(D, box, false); for (const c of D.L) c.b.querySelector('img')?.decode?.().catch(() => {}); /* retratos ya decodificados al llegar */ const m = Math.max(0, D.L.findIndex(c => c.on)), l = this.look; return D.L.map((c, i) => [Math.abs(i - m), c]).filter(([, c]) => c.o.o && !c.o.on).sort((a, b) => a[0] - b[0]).slice(0, 6).map(([, c]) => this.B.sane({ ...l, ...c.o.o })); } finally { this.kind = k0; D.key = key; D.L = L; } }
}
