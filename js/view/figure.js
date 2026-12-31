// Personajes: cada uno es un modelo GLB de Fer con sus texturas, optimizado en tres niveles de detalle (js/pj/*.js y art/pj/*.webp).
// Aquí se cargan bajo demanda, se conservan los últimos usados y se funden con la bazuca y el paracaídas en una única malla.
import * as THREE from 'three';
import { FIN, OWN, part, hayParte, ponParte } from './arma.js';
import { PJS, NEW, keyOf, own } from '../wardrobe.js';
import { MODS } from '../garage.js';
import { decodifica, bytes } from './pj-lee.js';
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Huesos. PL·PR y QL·QR: muslo y espinilla en el sistema del cuerpo; CL·CR: caña de la bota. */
export const HIP = 0, TOR = 1, HEAD = 2, EYE = 3, UL = 4, FL = 5, UR = 6, FR = 7, GUN = 8, LL = 9, BL = 10, LR = 11, BR = 12, CHU = 13, KL = 14, KR = 15, SL = 16, SR = 17, CL = 18, CR = 19, PL = 20, PR = 21, QL = 22, QR = 23;
/** Largos de brazo y pierna; LIFT = altura de la cadera sobre el hueso; HIPX = separación de las caderas. */
export const A1 = .74, A2 = .92, L1 = .60, L2 = .62, LIFT = .70, HIPX = .70;

// ---------- Carga ----------
// Cada personaje tiene dos juegos de texturas: el LIGERO (1024·512·512, 8 MB) para verse al instante en el vestidor y el PLENO (2048·1024·1024, 32 MB) para
// el elegido y para la partida. Leer y decodificar ocurre en un trabajador (pj-lee.js); aquí solo se sube a la tarjeta gráfica, por franjas y una por cuadro.
const FI = new Map(), PIDE = new Map(), USO = []; let R = null, GEN = 0, avisa, conR = new Promise(ok => { avisa = ok; }), TOPE = 8, TOPT = 4, W = null, roto = typeof Worker === 'undefined' || typeof createImageBitmap === 'undefined', nid = 0; const ESP = new Map();
const base = () => new URL('../../', import.meta.url).href;
/** Los tanques completos comparten cargador y memoria con los personajes: TQ + i es el modelo i de MODS. */
export const TQ = 100; const lugar = i => i >= TQ ? 'tq/' + MODS[i - TQ].id : 'pj/' + PJS[i].id;
/** Vestidores vivos (Squad): lo que llevan puesto nunca se suelta. */
export const VIVOS = new Set();
/** Aviso al soltar un personaje: soldier.js tira sus mallas. */
export const alSoltar = [];
/** Renderizador en uso. Si cambia (otro nivel de gráficos), lo subido al anterior ya no vale y se vuelve a pedir. */
export function fijar(r, q) { TOPE = [4, 7, 15, 15][q.id]; TOPT = 7; /* sin texturas, los siete caben en cualquier equipo */ if (R === r) return; GEN++; if (R) { FI.clear(); PIDE.clear(); USO.length = 0; /* las mallas siguen en memoria, pero se vuelven a pedir con lo demás */ LISTA.clear(); alSoltar.forEach(f => f(null)); } R = r; avisa(r); }
/** Ficha de un personaje listo para dibujarse (medidas, mallas y texturas), o null. */
export const ficha = (i, prov) => { const f = FI.get(i); return f?.tex && (prov || !f.prov) ? f : null; };
/** Aviso cuando un modelo que asomó con su malla ligera recibe la de verdad: quien lo lleva puesto se cambia a la buena. */
export const alMejorar = [];
/** Un hueco entre cuadros: las tareas de fondo van de una en una y nunca dos en el mismo cuadro. */
export const hueco = () => new Promise(ok => { let h = 0; const f = () => { if (h++) return; clearTimeout(t); ok(); }, t = setTimeout(f, 50); requestAnimationFrame(() => setTimeout(f, 0)); });
function worker() { if (W || roto) return W; try { W = new Worker(new URL('./pj-lee.js', import.meta.url), { type: 'module' }); W.onmessage = e => { const q = ESP.get(e.data.id); if (!q) return; ESP.delete(e.data.id); clearTimeout(q[2]); e.data.err ? q[1](new Error(e.data.err)) : q[0](e.data.r); }; W.onerror = () => { roto = true; W = null; for (const q of ESP.values()) { clearTimeout(q[2]); q[1](new Error('lector')); } ESP.clear(); }; } catch { roto = true; W = null; } return W; }
const pide = m => new Promise((ok, no) => { const w = worker(); if (!w) return no(new Error('sin lector')); const id = ++nid; ESP.set(id, [ok, no, setTimeout(() => { if (ESP.delete(id)) no(new Error('lector lento')); }, 20000)]); w.postMessage({ id, ...m }); });
/** Camino de reserva, en el hilo principal: el mismo resultado sin trabajador. */
const aMano = { malla: async (id, niveles) => { const m = await import(`../${id}.js`); return { f: m.default, m: decodifica(m.default, bytes(m.datos), niveles) }; }, tex: L => Promise.all(L.map(async u => { const im = new Image(); im.decoding = 'async'; im.src = u; await im.decode(); return { w: im.naturalWidth, h: im.naturalHeight, t: [im] }; })) };
/** Baja antes de tiempo los archivos ligeros de estos personajes. Solo red y en el trabajador: no ocupa el hilo principal ni la tarjeta gráfica. Con [] se detiene. */
export function adelanta(L) { const w = L.length || W ? worker() : null; if (w) w.postMessage({ op: 'adelanta', u: L.slice(0, TOPE > 4 ? 99 : TOPE).filter(i => !FI.has(i)).flatMap(i => [`${base()}js/${lugar(i)}.js`, ...(i >= TQ ? [] : SUF.l).map(s => `${base()}art/${lugar(i)}-${s}.webp`)]) }); }
/** Personaje que el jugador acaba de tocar: se prepara sin pausas y lo de fondo le cede el paso. */
/** Las manos del jugador mandan: mientras toca, desplaza o gira (y un instante después), nada de fondo sube datos a la tarjeta gráfica. Solo cuenta con el lobby abierto. */
const MANO = { on: false, t: 0, m: 0, n: 0 }; let QP = -1; // t = último gesto de cualquier tipo, m = último movimiento (desplazar, arrastrar, girar), n = dedo apoyado desde
export const calma = on => { MANO.on = on; MANO.n = 0; }, toque = k => { const n = performance.now(); if (k === 1) MANO.n = n; else if (k === 0) MANO.n = 0; else MANO.m = n; MANO.t = n; };
const libre = (ms, todo) => { const n = performance.now(); return !MANO.on || !(MANO.n && n - MANO.n < 8000) && n - (todo ? MANO.t : MANO.m) >= ms; };
/** Espera a que el jugador lleve `ms` sin mover nada y con el dedo levantado (`todo`: sin tocar siquiera; para lo más pesado). `salta` = deja de esperar ya (lo que acaba de pedir no espera). */
export const quieto = async (ms = 260, salta, todo) => { while (!libre(ms, todo) && !salta?.()) await new Promise(r => setTimeout(r, 80)); };
/** Personaje cuyas texturas plenas se quieren en el vestidor; pedir otro deja a medias las del anterior. */
export const quiere = i => { QP = i; }; const FIRME = new Set(), CORTE = new Error('otro personaje');
/** Toda la red para el modelo recién tocado: primero lo que hace falta para verlo y luego su archivo completo; lo de fondo espera (view/pj-lee.js). */
const urge = i => { const w = worker(), b = base(), id = lugar(i); if (w) w.postMessage({ op: 'urge', u: [`${b}js/${id}-r.js`, ...(i >= TQ ? [] : SUF.l).map(s => `${b}art/${id}-${s}.webp`), `${b}js/${id}.js`] }); };
let PRISA = -1; export const prisa = i => { PRISA = i; if (i >= 0 && !FI.get(i)?.tex) urge(i); }, turno = async i => { while (PRISA >= 0 && PRISA !== i) await hueco(); };
const NIV = [0, 1, 2], SUF = { l: ['lc', 'ln', 'lm'], p: ['c', 'n', 'm'] };
/** Crea la textura vacía y la llena por franjas, una por cuadro; los niveles lejanos se calculan solo con la última. */
async function subir(x, srgb, suave, i, corta) {
  const r = R, t = new THREE.Texture({ width: x.w, height: x.h }); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.anisotropy = 4; t.userData.pj = true; t.source.dataReady = false; t.needsUpdate = true; r.initTexture(t); const g = r.getContext(), id = r.properties.get(t).__webglTexture; let y = 0;
  for (const [k, im] of x.t.entries()) { if (k && suave && (i !== PRISA || k % 2 === 0)) { await hueco(); await turno(i); } if (i !== PRISA) await quieto(i < 0 ? 420 : 260, () => i >= 0 && i === PRISA || corta?.(), i < 0); if (corta?.()) { t.dispose(); throw CORTE; } if (r !== R) break; /* directo a la GPU: copyTextureToTexture pregunta el estado al controlador en cada franja y eso frena el cuadro */ const h = im.naturalHeight || im.height; r.state.activeTexture(g.TEXTURE0); r.state.bindTexture(g.TEXTURE_2D, id); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.pixelStorei(g.UNPACK_ALIGNMENT, 4); g.texSubImage2D(g.TEXTURE_2D, 0, 0, y, x.w, h, g.RGBA, g.UNSIGNED_BYTE, im); if (k === x.t.length - 1) g.generateMipmap(g.TEXTURE_2D); r.state.unbindTexture(); y += h; im.close?.(); } return t;
}
const suelta = T => { if (T) { for (const t of Object.values(T)) t.dispose?.(); T.muerta = true; /* quien la esperase a medias ya no la usa */ } }, una = (k, f) => { let p = PIDE.get(k); if (!p) { p = f().catch(e => { PIDE.delete(k); throw e; }); PIDE.set(k, p); } return p; };
const LISTA = new Set(), malla1 = i => una(i + 'g', async () => { const id = lugar(i), G = await pide({ op: 'malla', u: `${base()}js/${id}.js`, niveles: NIV }).catch(() => aMano.malla(id, NIV)); LISTA.add(i); return G; });
/** Malla de asomo: un solo nivel, el ligero (archivo -r, 5 veces menor). Vale para todos los niveles hasta que llega el archivo completo. */
const mallaR = i => LISTA.has(i) ? malla1(i) : una(i + 'r', async () => { const id = lugar(i) + '-r', lv = i >= TQ ? 1 : 2, G = await pide({ op: 'malla', u: `${base()}js/${id}.js`, niveles: [lv] }).catch(() => aMano.malla(id, [lv])), d = G.m[lv]; return { f: G.f, m: { 0: d, 1: d, 2: d }, prov: 1 }; });
/** Texturas ligeras de un personaje, ya en la tarjeta gráfica. Las comparten el asomo y la carga completa. */
const texL = i => una(i + 't', async () => { const id = lugar(i), L = SUF.l.map(s => `${base()}art/${id}-${s}.webp`), X = await pide({ op: 'tex', u: L, mb: 1 }).catch(() => aMano.tex(L)); await conR; const g = GEN, T = {}; try { for (const [k, x] of X.entries()) { T['cnm'[k]] = await subir(x, !k, true, i, null); if (g !== GEN) { suelta(T); return texL(i); } if (i !== PRISA) await hueco(); } } catch (e) { suelta(T); for (const x of X) for (const im of x.t) im.close?.(); throw e; } return T; });
/** Ficha con sus mallas de verdad. Si había una de asomo, la sustituye y avisa. */
function completa(i, G) { PIDE.delete(i + 'r'); let f = FI.get(i); if (!f) FI.set(i, f = { ...G.f, mallas: G.m, ver: 0 }); else if (f.prov) { f.mallas = G.m; f.prov = 0; f.ver++; Promise.resolve().then(() => { for (const g of alMejorar) try { g(i); } catch (e) { console.warn('mejora', e); } }); } return f; }
function juego(i, n) {
  if (i >= TQ) return una(i + n, async () => { /* los tanques no llevan texturas: bastan sus mallas */ const G = await malla1(i); await conR; const f = completa(i, G); if (!f.tex) Object.assign(f, { ver: 1, tex: {}, tl: {}, tp: {} }); toca(i); return f; });
  if (n === 'l') return una(i + n, async () => { const [G, T] = await Promise.all([malla1(i), texL(i)]); if (T.muerta) throw new Error('soltado'); const f = completa(i, G); if (f.tl !== T) { f.tl = T; f.tex = f.tp || f.tl; f.ver++; } toca(i); return f; });
  return una(i + n, async () => { const id = lugar(i), L = SUF[n].map(s => `${base()}art/${id}-${s}.webp`), [G, X] = await Promise.all([malla1(i), pide({ op: 'tex', u: L, mb: n === 'p' ? .5 : 1 }).catch(() => aMano.tex(L))]); await conR; const g = GEN, T = {}, corta = n === 'p' ? () => MANO.on && QP !== i && !FIRME.has(i) : null; try { for (const [k, x] of X.entries()) { T['cnm'[k]] = await subir(x, !k, true, n === 'l' ? i : -2, corta); if (g !== GEN) { suelta(T); return juego(i, n); } if (n !== 'l' || i !== PRISA) await hueco(); } } catch (e) { suelta(T); for (const x of X) for (const im of x.t) im.close?.(); throw e; } finally { if (n === 'p') FIRME.delete(i); }
    const f = completa(i, G); f['t' + n] = T; f.tex = f.tp || f.tl; f.ver++; toca(i); return f; });
}
/** Asoma un modelo (solo vistas de cerca: vestidor, portada e isla): se da por bueno en cuanto están su malla ligera y sus texturas ligeras, mientras la carga completa sigue su curso. */
export function asoma(i) {
  const f = FI.get(i); if (f?.tex) { toca(i); return Promise.resolve(f); }
  return una(i + 'a', async () => { const lleno = cargar(i, false), rap = (async () => { const [G, T] = await Promise.all([mallaR(i), i >= TQ ? null : texL(i)]); await conR; if (T?.muerta) throw new Error('soltado'); let f = FI.get(i); if (!f) { FI.set(i, f = { ...G.f, mallas: G.m, ver: 1, prov: G.prov ? 1 : 0, ...(T ? { tl: T, tex: T } : { tex: {}, tl: {}, tp: {} }) }); toca(i); } return f; })(); lleno.catch(() => {}); rap.catch(() => {}); return Promise.any([rap, lleno]); });
}
/** Trae un personaje. pleno = texturas completas (partida, isla y personaje elegido); si no, bastan las ligeras. Se puede llamar las veces que haga falta: solo se baja una vez. */
export function cargar(i = 0, pleno = TOPE > 4, suave = false) { const f = FI.get(i); if (f && !f.prov && (f.tp || !pleno && f.tl)) { toca(i); return Promise.resolve(f); } if (pleno && !suave) FIRME.add(i); /* quien lo pide para llevarlo puesto no admite cortes */ return juego(i, pleno ? 'p' : 'l'); }
/** Memoria: se conservan los personajes y los tanques usados hace poco (TOPE y TOPT según el equipo) y solo uno de cada con texturas plenas; lo que alguien lleva puesto no se toca. */
function toca(i) {
  const k = USO.indexOf(i); if (k >= 0) USO.splice(k, 1); USO.push(i); const vivo = v => v === i || [...VIVOS].some(s => s.lleva(v)), igual = v => v >= TQ === i >= TQ; let p = 0;
  for (const v of USO.filter(igual).reverse()) { const f = FI.get(v); if (!f?.tp) continue; if (++p > 1 && !vivo(v)) { if (f.tl) { suelta(f.tp); f.tp = null; f.tex = f.tl; f.ver++; PIDE.delete(v + 'p'); } else tira(v); } } const L = USO.filter(igual); let n = L.length; for (const v of L) { if (n <= (i >= TQ ? TOPT : TOPE)) break; if (!vivo(v)) { tira(v); n--; } }
}
function tira(v) { const f = FI.get(v), k = USO.indexOf(v); if (k >= 0) USO.splice(k, 1); for (const n of 'glprta') PIDE.delete(v + n); LISTA.delete(v); FI.delete(v); if (f) { suelta(f.tp); suelta(f.tl); } alSoltar.forEach(g => g(v)); }
/** Cuántos personajes caben preparados a la vez en este equipo. */
export const cabida = () => TOPE, cabidaT = () => TOPT;
const malla = (i, lv) => FI.get(i).mallas[lv];

/** Personaje con su bazuca: una sola malla. lv 0 = de cerca, 1 = en partida, 2 = de lejos y teléfonos modestos. El personaje tiene que estar cargado. */
export function figure(l, lv, only) {
  const H = malla(l.pj, lv), X = only ? [] : [[part(lv, 'gun', l.gun), own.gun(l.gun)], [part(lv, 'chute', 0)]], n0 = H.p.length / 3, n = n0 + X.reduce((s, [g]) => s + g.p.length / 3, 0), m = H.i.length + X.reduce((s, [g]) => s + g.i.length, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3).fill(1), K = new Float32Array(n * 4), Z = new Float32Array(n * 2).fill(1), U = new Float32Array(n * 2).fill(-1), I = new Uint32Array(m);
  P.set(H.p); N.set(H.n); K.set(H.k); U.set(H.u); I.set(H.i); let o = n0, t = H.i.length;
  for (const [g, c] of X) { P.set(g.p, o * 3); N.set(g.n, o * 3); C.set(g.c, o * 3); K.set(g.k, o * 4); const w = c ? new THREE.Color(c) : null, v = g.p.length / 3; for (let i = 0; i < v; i++) { const j = o + i, a = K[j * 4 + 3], mk = a % 10, fz = FIN[Math.floor(a / 10 + .01)] || FIN[0]; Z[j * 2] = fz[0]; Z[j * 2 + 1] = fz[1]; if (w && mk === OWN) { C[j * 3] *= w.r; C[j * 3 + 1] *= w.g; C[j * 3 + 2] *= w.b; K[j * 4 + 3] = a - mk; } } for (let i = 0; i < g.i.length; i++) I[t + i] = g.i[i] + o; o += v; t += g.i.length; }
  const g = new THREE.BufferGeometry(), A = (k, a, s) => g.setAttribute(k, new THREE.BufferAttribute(a, s)); A('position', P, 3); A('normal', N, 3); A('uv', U, 2); A('color', C, 3); A('kb', K, 4); A('fz', Z, 2); g.setIndex(new THREE.BufferAttribute(n > 65535 ? I : new Uint16Array(I), 1)); return g;
}
export { NEW, keyOf, hayParte, ponParte };
