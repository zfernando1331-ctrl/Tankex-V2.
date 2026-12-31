// Lector de personajes: baja el modelo y las texturas y los deja listos para la tarjeta gráfica FUERA del hilo principal.
// Es a la vez un trabajador (new Worker(..., { type: 'module' })) y un módulo normal: si el navegador no deja abrir trabajadores, view/figure.js usa `decodifica` directamente.
import { VER } from './pj-ver.js';
/** Desempaqueta niveles de detalle: posición, normal, uv, huesos e índices. */
export function decodifica(f, B, niveles) {
  if (f.v === 2) return tanque(f, B, niveles);
  const D = new DataView(B.buffer, B.byteOffset), b = f.b, R = {};
  for (const lv of niveles) {
    const [nv, nt, ov, oi] = f.l[lv], P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), K = new Float32Array(nv * 4), I = new Uint32Array(nt * 3), e = [0, 1, 2].map(c => (b[c + 3] - b[c]) / 65535);
    for (let v = 0; v < nv; v++) { const q = ov + v * 17, w = v * 3, h = v * 4; for (let c = 0; c < 3; c++) P[w + c] = b[c] + e[c] * D.getUint16(q + c * 2, true); let x = D.getInt16(q + 6, true) / 32767, y = D.getInt16(q + 8, true) / 32767; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const a = x; x = (1 - Math.abs(y)) * (a < 0 ? -1 : 1); y = (1 - Math.abs(a)) * (y < 0 ? -1 : 1); } const m = Math.sqrt(x * x + y * y + z * z) || 1; N[w] = x / m; N[w + 1] = y / m; N[w + 2] = z / m; U[v * 2] = D.getUint16(q + 10, true) / 65535; U[v * 2 + 1] = D.getUint16(q + 12, true) / 65535; K[h] = B[q + 14]; K[h + 1] = B[q + 15]; K[h + 2] = B[q + 16] / 255; }
    for (let t = 0, q = oi, hw = 0; t < nt * 3; t++) { let z = 0, sh = 0, y; do { y = B[q++]; z |= (y & 127) << sh; sh += 7; } while (y & 128); I[t] = hw - z; if (!z) hw++; } R[lv] = { p: P, n: N, u: U, k: K, i: I };
  }
  return R;
}
/** Tanques (v2): posición, normal, color ya sombreado, pieza y acabado por vértice. Sin texturas: el grano de la pintura es el de la flota (u = su coordenada, por el eje que más mira cada cara). */
function tanque(f, B, niveles) {
  const D = new DataView(B.buffer, B.byteOffset), b = f.b, R = {}, L = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; L[i] = c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }
  for (const lv of niveles) {
    const [nv, nt, ov, oi] = f.l[lv], P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), U = new Float32Array(nv * 2), K = new Float32Array(nv), S = new Float32Array(nv * 3), I = new Uint32Array(nt * 3), e = [0, 1, 2].map(c => (b[c + 3] - b[c]) / 65535);
    for (let v = 0; v < nv; v++) { const q = ov + v * 15, w = v * 3; for (let c = 0; c < 3; c++) { P[w + c] = b[c] + e[c] * D.getUint16(q + c * 2, true); C[w + c] = L[B[q + 10 + c]]; } let x = D.getInt16(q + 6, true) / 32767, y = D.getInt16(q + 8, true) / 32767; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const a = x; x = (1 - Math.abs(y)) * (a < 0 ? -1 : 1); y = (1 - Math.abs(a)) * (y < 0 ? -1 : 1); } const m = Math.sqrt(x * x + y * y + z * z) || 1; N[w] = x / m; N[w + 1] = y / m; N[w + 2] = z / m; K[v] = B[q + 13] >> 4; S.set(f.fin[B[q + 13] & 15], w); const a = B[q + 14]; U[v * 2] = P[w + (a === 1 ? 2 : 0)] / 1.7; U[v * 2 + 1] = P[w + (a ? 1 : 2)] / 1.7; }
    indices(B, oi, I); R[lv] = { p: P, n: N, c: C, u: U, k: K, s: S, i: I };
  }
  return R;
}
const indices = (B, q, I) => { for (let t = 0, hw = 0; t < I.length; t++) { let z = 0, sh = 0, y; do { y = B[q++]; z |= (y & 127) << sh; sh += 7; } while (y & 128); I[t] = hw - z; if (!z) hw++; } };
export function bytes(s) { const n = s.length, B = new Uint8Array(atob(s.slice(-4)).length + (n / 4 - 1) * 3), T = new Uint8Array(128); for (let i = 0; i < 64; i++) T['ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.charCodeAt(i)] = i; for (let i = 0, o = 0; i < n; i += 4) { const v = T[s.charCodeAt(i)] << 18 | T[s.charCodeAt(i + 1)] << 12 | T[s.charCodeAt(i + 2)] << 6 | T[s.charCodeAt(i + 3)]; B[o++] = v >> 16; if (o < B.length) B[o++] = v >> 8; if (o < B.length) B[o++] = v; } return B; }
/** Archivos ligeros ya descargados, comprimidos tal como llegan (~1,2 MB por personaje): prepararlos otra vez no vuelve a usar la red. */
const CRUDOS = new Map(), VIVAS = new Map(); let COLA = [], van = 0, URG = null;
// ---------- Caché propia: lo descargado se guarda en el navegador con su huella. La próxima visita, o una versión nueva del juego que no toque ese modelo, lo lee del disco. ----------
let CA = null, hayCA = typeof caches !== 'undefined';
const abre = () => CA ||= caches.open('taw-modelos').catch(() => { hayCA = false; return null; });
const clave = u => { if (!hayCA) return null; const m = /(?:js\/(?:pj|tq)|art\/pj)\/[\w-]+\.(?:js|webp)$/.exec(u), h = m && VER[m[0]]; return h ? u.split('?')[0] + '?h=' + h : null; };
const guardado = async u => { const k = clave(u); if (!k) return null; try { const c = await abre(), r = c && await c.match(k); return r ? await r.blob() : null; } catch { return null; } };
const guarda = (u, b) => { const k = clave(u); if (k) abre().then(c => c && c.put(k, new Response(b, { headers: { 'Content-Type': b.type || 'application/octet-stream' } }))).catch(() => {}); };
/** Lo guardado de versiones anteriores de un archivo se borra: no se acumula. */
const limpia = async () => { try { const c = hayCA && await abre(); if (!c) return; for (const r of await c.keys()) { const [u, h] = r.url.split('?h='), m = /(?:js\/(?:pj|tq)|art\/pj)\/[\w-]+\.(?:js|webp)$/.exec(u); if (!m || VER[m[0]] !== h) await c.delete(r); } } catch {} };
/** ¿Hay un modelo recién tocado al que se le cede toda la red? Caduca solo: nada de fondo se queda esperando para siempre. */
const urgente = () => URG && performance.now() < URG.t ? URG : (URG = null);
/** Una descarga. Con un modelo urgente en curso: su archivo completo espera a lo ligero, y lo que no es suyo se corta y, si alguien lo esperaba (`v.pide`), se retoma solo al acabar la urgencia. */
async function descarga(u, v) {
  const g = await guardado(u); if (g) return g;
  for (;;) {
    const U = urgente(); if (U) { if (U.lento === u) { if (!U.abierto) { await U.fin; continue; } } else if (!U.u.includes(u)) { if (!v.pide) { COLA.unshift(u); throw new Error('cede'); } await U.todo; continue; } }
    v.ac = new AbortController(); try { const r = await fetch(u, { priority: v.pide ? 'high' : 'low', signal: v.ac.signal }); if (!r.ok) throw new Error(r.status + ' ' + u); const b = await r.blob(); guarda(u, b); return b; } catch (x) { if (x?.name !== 'AbortError' || !v.pide) throw x; } finally { v.ac = null; }
  }
}
const baja = (u, prio) => {
  let p = CRUDOS.get(u); if (p) { const v = VIVAS.get(u); if (v && prio === 'high') v.pide = true; return p; } const v = { ac: null, pide: prio === 'high' };
  p = descarga(u, v); VIVAS.set(u, v); const f = () => { if (VIVAS.get(u) === v) VIVAS.delete(u); }; p.then(f, f); CRUDOS.set(u, p); p.catch(() => { if (CRUDOS.get(u) === p) CRUDOS.delete(u); }); return p;
};
/** Descarga por adelantado, de tres en tres y con prioridad baja. Mientras hay un modelo urgente, espera. */
const sigue = () => { if (urgente()) return; while (van < 3 && COLA.length) { const u = COLA.shift(); if (CRUDOS.has(u)) continue; van++; baja(u, 'low').catch(() => {}).then(() => { van--; sigue(); }); } };
/** El jugador acaba de tocar un modelo: toda la red es para él. Primero sus archivos ligeros (con ellos ya se ve) y después el completo; lo demás se corta y se retoma al acabar. */
function urge(L) {
  const previo = URG; if (!L.length) { URG = null; previo?.suelta(); return sigue(); } const rap = L.filter(u => /-r\.js$|-l[cnm]\.webp$/.test(u)), lento = L.find(u => !rap.includes(u)); let ok, libre; const fin = new Promise(r => { ok = r; }), todo = new Promise(r => { libre = r; }), U = URG = { u: L, lento, fin, todo, abierto: false, t: performance.now() + 20000, suelta() { U.abierto = true; ok(); libre(); } }; previo?.suelta();
  for (const [u, v] of [...VIVAS]) if (!L.includes(u) && v.ac) { if (!v.pide) { VIVAS.delete(u); COLA.unshift(u); } v.ac.abort(); }
  const abre = () => { U.abierto = true; ok(); }, acaba = () => { U.suelta(); if (URG === U) { URG = null; sigue(); } }; Promise.allSettled(rap.map(u => baja(u, 'high'))).then(abre); setTimeout(abre, 8000); fin.then(() => (lento && URG === U ? baja(lento, 'high') : Promise.resolve()).then(acaba, acaba)); setTimeout(acaba, 20000);
}
const trae = async (u, k) => { let b; if (CRUDOS.has(u) || /\.js$|-l[cnm]\.webp$/.test(u)) b = await baja(u, 'high'); else { const v = { ac: null, pide: true }; VIVAS.set(u, v); try { b = await descarga(u, v); } finally { if (VIVAS.get(u) === v) VIVAS.delete(u); } } return k === 'blob' ? b : b.text(); };
const CRUDO = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
/** Una textura en franjas: así se puede subir a la tarjeta gráfica repartida en varios cuadros. */
async function imagen(u, mb = 1) { const bm = await createImageBitmap(await trae(u, 'blob'), CRUDO), w = bm.width, h = bm.height, alto = Math.max(32, Math.floor(262144 * mb / w)); /* franjas de 1 MB como mucho */ if (h <= alto) return { w, h, t: [bm] }; const t = []; for (let y = 0; y < h; y += alto) t.push(await createImageBitmap(bm, 0, y, w, Math.min(alto, h - y), CRUDO)); bm.close(); return { w, h, t }; }
async function lee(m) {
  if (m.op === 'malla') { const s = await trae(m.u, 'text'), a = s.indexOf('{'), z = s.indexOf(';\nexport const datos'), k = s.indexOf("'", z) + 1, f = JSON.parse(s.slice(a, z)); return { f, m: decodifica(f, bytes(s.slice(k, s.indexOf("'", k))), m.niveles) }; }
  return Promise.all(m.u.map(u => imagen(u, m.mb)));
}
if (typeof window === 'undefined' && typeof self !== 'undefined') self.onmessage = async e => { const { id, ...m } = e.data; if (m.op === 'adelanta') { COLA = m.u; if (!m.u.length) URG = null; return sigue(); } if (m.op === 'urge') return urge(m.u); try { const r = await lee(m), T = []; if (m.op === 'malla') for (const l of Object.values(r.m)) for (const a of Object.values(l)) T.push(a.buffer); else for (const i of r) T.push(...i.t); self.postMessage({ id, r }, T); } catch (x) { self.postMessage({ id, err: String(x && x.message || x) }); } };
if (typeof window === 'undefined' && typeof self !== 'undefined') setTimeout(limpia, 9000);
