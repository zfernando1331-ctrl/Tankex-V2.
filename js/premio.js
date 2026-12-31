// Dibujo de un cosmético para la tarjeta de premio de la ruleta: las mismas miniaturas del vestidor.
import { COLORS } from './career.js';
import { PJS } from './wardrobe.js';
import { SECS } from './garage.js';
const hex = c => typeof c === 'number' ? '#' + (c >>> 0).toString(16).padStart(6, '0') : c;
/** Miniatura `i` de un atlas de `c` columnas y `f` filas (clases a-* de index.html). */
const atlas = (cls, i, c, f, t) => { const e = document.createElement('i'); e.className = cls; e.style.cssText = `display:block;width:${t}px;height:${t}px;background-repeat:no-repeat;background-position:${i % c / (c - 1) * 100}% ${(i / c | 0) / (f - 1) * 100}%`; return e; };
const svg = (d, t) => { const e = document.createElement('i'); e.style.cssText = `display:block;width:${t}px;height:${t}px`; e.innerHTML = `<svg viewBox="0 0 64 64" width="100%" height="100%">${d}</svg>`; return e; };
/** Bote de pintura con el color que se gana. */
const bote = c => `<ellipse cx="32" cy="58" rx="19" ry="4" fill="#0003"/><path d="M13 20v32c0 4 8 7 19 7s19-3 19-7V20z" fill="#dfe6ee"/><path d="M13 29v17c0 4 8 7 19 7s19-3 19-7V29c0 4-8 7-19 7s-19-3-19-7z" fill="${c}"/><path d="M44 34v17c4-1.300 7-3 7-5V29c0 2-3 3.800-7 5z" fill="#0002"/><ellipse cx="32" cy="20" rx="19" ry="7" fill="#f4f7fb"/><ellipse cx="32" cy="20.500" rx="16" ry="5.300" fill="${c}"/><path d="M20 24c-1 5 1 12 3 12s3-3 3-10z" fill="${c}"/><path d="M13 20C13 4 51 4 51 20" fill="none" stroke="#aeb9c7" stroke-width="2.600"/><path d="M22 18.500c3-1.600 8-2 12-1.700" stroke="#fff" stroke-width="1.800" stroke-linecap="round" fill="none" opacity=".7"/>`;
const mochila = (a, b) => `<ellipse cx="32" cy="58" rx="19" ry="4" fill="#0003"/><path d="M24 14c0-9 16-9 16 0" fill="none" stroke="${b}" stroke-width="4"/><rect x="13" y="13" width="38" height="44" rx="12" fill="${a}"/><path d="M13 25c0-8 5-12 12-12h14c7 0 12 4 12 12v5c-10 6-28 6-38 0z" fill="#ffffff26"/><rect x="19" y="37" width="26" height="15" rx="5" fill="${b}"/><rect x="29" y="27" width="6" height="13" rx="2.500" fill="#f4d58a"/><path d="M16 27c10 6 22 6 32 0" fill="none" stroke="#0003" stroke-width="2.500"/>`;
const petate = '<ellipse cx="32" cy="50" rx="26" ry="4" fill="#0003"/><rect x="6" y="22" width="52" height="25" rx="12.500" fill="#7f8f56"/><ellipse cx="51" cy="34.500" rx="7" ry="12" fill="#a7b57a"/><path d="M51 28a5 7 0 1 1-4 9" fill="none" stroke="#66743f" stroke-width="2.500"/><path d="M18 22v25M34 22v25" stroke="#5a3b22" stroke-width="5"/><path d="M9 28c3-3 6-3.500 10-3.500h20" stroke="#fff" stroke-opacity=".3" stroke-width="3" fill="none" stroke-linecap="round"/>';
const giro = '<path d="M50 20A23 23 0 1 0 55 36" fill="none" stroke="#0004" stroke-width="8" stroke-linecap="round" transform="translate(0 2.500)"/><path d="M50 20A23 23 0 1 0 55 36" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/><path d="M55 7v18H37z" fill="#fff"/><path d="M32 24v17M23.500 32.500h17" stroke="#ffd34a" stroke-width="6" stroke-linecap="round"/>';
/** `it` = artículo del catálogo ({ k, i }) o nada para «otro giro». `t` = lado en píxeles. */
export function cara(it, t) {
  if (!it) return svg(giro, t * .86); const { k, i } = it;
  if (k === 'pj') { const e = new Image(); e.src = `art/pj/${PJS[i].id}-t.webp`; e.alt = ''; e.width = e.height = t; return e; }
  if (k === 'gun') return atlas('a-acc', 16 + i, 7, 4, t); if (k === 'decal') return atlas('a-tpart', i, 8, 3, t); if (k === 'cap') return atlas('a-tpart', 8 + i, 8, 3, t); if (k === 'noz') return atlas('a-tpart', 16 + i, 8, 3, t);
  if (k === 'rear') return svg(i === 4 ? petate : mochila(...[['#9a5c35', '#6f3f22'], ['#2f4468', '#1d2c48'], ['#6f7d45', '#4d5830']][i - 1] || ['#9a5c35', '#6f3f22']), t); return svg(bote(hex(k === 'sec' ? SECS[i].c : COLORS[i].c)), t * .92);
}
