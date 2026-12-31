// Forja: pide al taller (js/taller.js, un trabajador aparte) los modelos de Personalización y los entrega ya como geometrías.
// Así probar un cosmético no detiene la pantalla: el modelo sigue animado y cambia en cuanto llega la pieza. Si el taller no está, quien llama lo arma como antes.
import * as THREE from 'three';
let W = null, dead = false, n = 0, busy = 0; const Q = new Map(), COLA = [];
const geo = o => { const g = new THREE.BufferGeometry(); for (const k in o.a) g.setAttribute(k, new THREE.BufferAttribute(o.a[k].v, o.a[k].n)); if (o.i) g.setIndex(new THREE.BufferAttribute(o.i, 1)); return g; };
const fail = e => { for (const q of Q.values()) { clearTimeout(q[2]); q[1](e); } Q.clear(); busy = 0; COLA.length = 0; };
function worker() {
  if (W || dead) return W; try { W = new Worker(new URL('./taller.js', import.meta.url)); W.onmessage = e => { const q = Q.get(e.data.id); if (!q) return; Q.delete(e.data.id); clearTimeout(q[2]); busy--; e.data.err ? q[1](new Error(e.data.err)) : q[0](e.data.out); pump(); }; W.onerror = () => { dead = true; W = null; fail(new Error('taller')); }; } catch { dead = true; W = null; } return W;
}
const ask = m => new Promise((ok, no) => { const w = worker(); if (!w) return no(new Error('sin taller')); const id = ++n; busy++; Q.set(id, [ok, no, setTimeout(() => { if (Q.delete(id)) { busy--; no(new Error('taller lento')); } }, 6000)]); w.postMessage({ id, ...m }); });
/** Los encargos por adelantado van de uno en uno: un toque del jugador nunca espera más que al que esté en marcha. */
function pump() { if (busy || !COLA.length || dead) return; ask({ ...COLA.shift(), warm: 1 }).catch(() => {}); }
export const forja = {
  get ok() { return !dead && typeof Worker !== 'undefined'; },
  /** Tanque: { parte: geometría }. */
  tank: (l, lv) => ask({ kind: 'tank', l, lv }).then(o => { const r = {}; for (const k in o) r[k] = geo(o[k]); return r; }),
  /** Bazuca i con el detalle lv: las listas de números, listas para fundir con el personaje. */
  arma: (i, lv) => ask({ kind: 'arma', i, lv }),
  /** Arranca el taller con calma, antes de que haga falta. */
  despierta: () => ask({ kind: 'hola' }),
  /** Deja preparadas en el taller las piezas de estos aspectos, sin traerlas. Sustituye lo que quedara pendiente. */
  warm(kind, L, lv) { if (dead) return; COLA.length = 0; for (const l of L) COLA.push({ kind, l, lv }); pump(); },
  /** Olvida los encargos por adelantado que aún no han empezado. */
  idle() { COLA.length = 0; },
  stop() { COLA.length = 0; if (W) { W.terminate(); W = null; } fail(new Error('cerrado')); },
};
