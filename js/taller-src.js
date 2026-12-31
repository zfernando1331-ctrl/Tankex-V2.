// Taller (fuente): arma los tanques y las bazucas de Personalización FUERA del hilo principal, para que probar un cosmético no congele la pantalla.
// Este archivo no se carga tal cual: los trabajadores no entienden el mapa de importaciones de la página. Se empaqueta en js/taller.js con
//   npx esbuild js/taller-src.js --bundle --format=iife --minify --alias:three/addons=<ruta>/three/examples/jsm --alias:three=<ruta>/three/build/three.core.js --outfile=js/taller.js      (con three 0.180 instalado)
// HAY QUE VOLVER A EMPAQUETARLO cada vez que cambien mold.js, armor.js, rig.js, arma.js, geo.js, wardrobe.js o garage.js;
// si no, la vista previa enseñaría el modelo viejo. Si el taller falla o no carga, el juego arma el modelo en el hilo principal, como antes.
import { build } from './view/rig.js';
import { part } from './view/arma.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const pack = (g, T) => { const a = {}; for (const k in g.attributes) { const x = g.attributes[k]; a[k] = { v: x.array, n: x.itemSize }; T.push(x.array.buffer); } const i = g.index ? g.index.array : null; if (i) T.push(i.buffer); return { a, i }; };
self.onmessage = e => {
  const { id, l, lv, warm, kind, i } = e.data;
  try {
    if (kind === 'arma') { const g = part(lv, 'gun', i), o = {}, T = []; for (const k of ['p', 'n', 'c', 'k', 'i']) { o[k] = g[k].slice(); T.push(o[k].buffer); } return self.postMessage({ id, out: o }, T); }
    if (kind === 'hola') return self.postMessage({ id, out: 1 });
    const out = {}, T = [];
    const P = build(l, lv); if (!warm) for (const k in P) out[k] = pack(P[k].length > 1 ? mergeGeometries(P[k]) : P[k][0].clone(), T);
    self.postMessage({ id, out: warm ? null : out }, [...new Set(T)]);
  } catch (err) { self.postMessage({ id, err: String(err && err.stack || err) }); }
};
