// Tanques temáticos: los diseños GLB de Fer (js/tq), remodelados con el estándar del Clásico (tools/tqrm.py).
// La carrocería, la torreta y el cañón salen en UNA orden de dibujo con la misma pintura, los mismos acabados y el mismo desgaste que el resto de la flota;
// cada vértice dice a qué pieza pertenece y el sombreador la mueve con su matriz. Las ruedas, los rines y las orugas no están aquí: son las del Clásico y las dibuja la flota (tank.js), escaladas a cada casco.
// Solo cambia lo que se ve. Los carga view/figure.js con el mismo gestor que los personajes.
import * as THREE from 'three';
import { shadowOnly } from './geo.js';
import { ficha, cargar, asoma, VIVOS, TQ } from './figure.js';
import { TUR_Y } from './armor.js';
const m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4();
/** kb = pieza: 0 casco · 1 torreta · 2 cañón · 3 adorno del rodaje. */
const PIEZAS = 'attribute float kb; uniform mat4 pz[4];\n';
/** Pide un tanque; i = su lugar en MODS (garage.js). */
export const traeT = (i, pleno, suave) => cargar(TQ + i, pleno, suave);
export const listoT = (i, prov) => !!ficha(TQ + i, prov);
/** Para las vistas de cerca: basta la malla ligera; la completa la sustituye al llegar. */
export const asomaT = i => asoma(TQ + i);

/** El tanque temático que lleva el jugador en una flota. */
export class Modelo {
  /** `q` = calidad de la flota; `pinta(parche, clave)` = su material de pintura con un añadido. */
  constructor(scene, q, pinta, still) {
    this.q = q; this.scene = scene; this.G = new Map(); this.i = 0; this.info = null; const U = this.U = { pz: { value: Array.from({ length: 4 }, () => new THREE.Matrix4()) }, uC: { value: 1 } };
    this.mat = pinta(s => { Object.assign(s.uniforms, U); s.vertexShader = PIEZAS + 'attribute float fo; uniform float uC;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'mat4 PM=pz[int(kb+.5)]; vec3 objectNormal=normalize(mat3(PM)*normal);').replace('#include <begin_vertex>', 'vec3 transformed=(PM*vec4(position,1.)).xyz; vE+=vColor.rgb*fo*uC;'); }, 'tema');
    const d = this.dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = PIEZAS + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=(pz[int(kb+.5)]*vec4(position,1.)).xyz;'); }; d.customProgramCacheKey = () => 'tema-s';
    this.A = { iB: new THREE.InstancedBufferAttribute(new Float32Array(3).fill(1), 3), iC: new THREE.InstancedBufferAttribute(new Float32Array(3).fill(1), 3), iF: new THREE.InstancedBufferAttribute(new Float32Array(4), 4) }; this.A.iF.setUsage(THREE.DynamicDrawUsage);
    const vacia = () => { const g = new THREE.InstancedBufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['m', 4], ['s', 2], ['kb', 1], ['fo', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), n)); this.inst(g); g.setIndex([0, 1, 2]); g.instanceCount = 0; return g; }, pon = o => { o.customDepthMaterial = d; o.frustumCulled = false; o.receiveShadow = true; o.visible = false; o.userData.dyn = !still; scene.add(o); return o; };
    this.v0 = vacia(); this.o = pon(new THREE.Mesh(this.v0, this.mat)); /* con sombras vivas, la sombra la da el modelo ligero: misma silueta con la décima parte de triángulos */ this.zo = q.dyn > 0 ? shadowOnly(pon(new THREE.Mesh(this.v0.clone(), this.mat))) : null; if (this.zo) this.zo.userData.dyn = !still; VIVOS.add(this);
  }
  inst(g) { for (const k in this.A) g.setAttribute(k, this.A[k]); return g; }
  /** Para el gestor de memoria (figure.js): lo que se lleva puesto no se suelta. */
  lleva(i) { return i === TQ + this.i || i === TQ + (this.pide || -1); }
  usa() { return false; }
  olvida() {}
  /** Mallas de un tanque: la de verlo y la de su sombra. Se envuelven una vez; los números son los del archivo. */
  mallas(i) {
    let g = this.G.get(i); if (g) return g; const f = ficha(TQ + i, true), q = this.q, ge = lv => { const M = f.mallas[lv], o = new THREE.InstancedBufferGeometry(), n = M.p.length / 3, s = new Float32Array(n * 2), fo = new Float32Array(n); for (let v = 0; v < n; v++) { s[v * 2] = M.s[v * 3]; s[v * 2 + 1] = M.s[v * 3 + 1]; fo[v] = M.s[v * 3 + 2]; } for (const [k, a, d] of [['position', M.p, 3], ['normal', M.n, 3], ['uv', M.u, 2], ['color', M.c, 3], ['m', new Float32Array(n * 4), 4], ['s', s, 2], ['kb', M.k, 1], ['fo', fo, 1]]) o.setAttribute(k, new THREE.BufferAttribute(a, d)); this.inst(o); o.setIndex(new THREE.BufferAttribute(n > 65535 ? M.i : new Uint16Array(M.i), 1)); o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.8, 0), 4); o.instanceCount = 1; return o; };
    g = { v: ge(q.id > 1 || q.fine && q.id ? 0 : 1), z: this.zo ? ge(2) : null, prov: !!f.prov }; this.G.set(i, g); return g;
  }
  /** Geometrías de un tanque ya cargado, para subirlas con calma antes de ponérselo. */
  prepara(i) { if (this.G.has(i)) return []; const g = this.mallas(i); return [g.v, g.z].filter(Boolean); }
  tiene(i) { return listoT(i, !!this.q.fine) && this.G.has(i); }
  /** Llegó la malla de verdad de un tanque que se armó con la ligera: se rehace y, si lo lleva puesto, se lo cambia. */
  renueva(pj) { const i = pj - TQ, g = this.G.get(i); if (!g?.prov) return; this.G.delete(i); if (this.i === i) this.viste(i); g.v.dispose(); g.z?.dispose(); }
  /** Se pone el tanque i (0 = ninguno). Tiene que estar cargado. */
  viste(i) {
    this.i = i; if (!i) { this.info = null; this.oculta(); return; } const g = this.mallas(i); this.info = ficha(TQ + i, true); this.o.geometry = g.v; if (this.zo) this.zo.geometry = g.z;
    for (const [k, x] of this.G) { if (this.G.size <= (this.q.guarda || 1)) break; if (k !== i) { x.v.dispose(); x.z?.dispose(); this.G.delete(k); } }
  }
  /** Enseña un punto invisible con el material puesto: así sus programas quedan enlazados antes de estrenarlo. */
  calienta() { if (this.i) return; this.v0.instanceCount = 1; this.o.visible = true; this.zo?.setCount(1); }
  oculta() { this.o.visible = false; this.zo?.setCount(0); }
  /** Coloca las piezas según la vista del tanque. */
  pon(t) {
    const I = this.info, P = this.U.pz.value, C = I.canon.c; P[0].copy(t.hull.matrixWorld); P[3].copy((t.rod || t.hull).matrixWorld); P[1].multiplyMatrices(t.tur.matrixWorld, m0.makeTranslation(0, -TUR_Y, -I.eje)); P[2].multiplyMatrices(t.barA.matrixWorld, m0.makeRotationX(I.canon.t).multiply(m1.makeTranslation(-C[0], -C[1], -C[2])));
    const F = this.A.iF, a = F.array, d = (t.t.skin ?? t.t.id) % 4; if (a[0] !== t.flash || a[1] !== t.ik || a[2] !== d || a[3] !== t.st) { F.setXYZW(0, t.flash, t.ik, d, t.st); F.needsUpdate = true; } { const k = t.t.cdB > 0 ? .06 : t.t.over > 0 ? 1.7 : .85; this.U.uC.value += (k - this.U.uC.value) * .18; } /* faros: con su color de fábrica, encendidos cuando el impulso está listo */ this.o.visible = true; this.zo?.setCount(1);
  }
  dispose() { VIVOS.delete(this); for (const o of [this.o, this.zo]) o?.removeFromParent(); for (const g of this.G.values()) { g.v.dispose(); g.z?.dispose(); } this.G.clear(); this.v0.dispose(); this.zo?.geometry.dispose(); this.mat.dispose(); this.dep.dispose(); }
}
