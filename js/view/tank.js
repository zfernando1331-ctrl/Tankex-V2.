// Tanques en pantalla: junta el modelo (armor.js) con sus piezas (rig.js), los dibuja por tandas y los anima.
// Un solo cañón para los dos disparos; los faros coral avisan si el impulso está listo.
import * as THREE from 'three';
import { thin, shadowOnly } from './geo.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tankTex, damageTex } from './tex.js';
import { CFG } from '../config.js';
import { build } from './rig.js';
import { TREAD, AXLES, TUR_Y, PIT_Y } from './armor.js';
import { rigKey, stock, STOCK } from '../garage.js';
import { Modelo, traeT, listoT, asomaT } from './modelo.js';
const PI = Math.PI, V2 = THREE.Vector2, UP = new THREE.Vector3(0, 1, 0), TX = .97, TEX = {};
const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(); // temporales: nada de crear objetos en cada cuadro

/** Bloque de hielo del congelamiento: caras irregulares y cristales. */
let ICE; const ice = () => ICE ||= (() => { const h = (x, y, z) => { const v = Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5; return v - Math.floor(v) - .5; }, L = [new THREE.BoxGeometry(3.7, 3.0, 4.5, 3, 2, 3).translate(0, 1.5, 0)], p = L[0].attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), c = Math.max(0, Math.abs(x) / 1.85 + Math.abs(z) / 2.25 + y / 3.0 - 1.9); p.setXYZ(i, x * (1 - c * .22) + h(x, y, z) * .38, Math.max(.02, y - c * .5 + h(z, x, y) * .34), z * (1 - c * .22) + h(y, z, x) * .42); }
  for (let i = 0; i < 9; i++) { const a = i * .698 + h(i, 1, 2) * .4, k = .8 + (h(i, 5, 7) + .5) * 1.1, rx = 1.9 + h(i, 3, 1) * .3, rz = 2.2 + h(i, 3, 1) * .3; L.push(new THREE.ConeGeometry(.34 * k, 1.5 * k, 5).translate(0, .62 * k, 0).rotateZ(-.42).rotateY(-a).translate(Math.cos(a) * rx, 0, Math.sin(a) * rz)); } const g = mergeGeometries(L.map(g => { g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; })); g.computeVertexNormals(); return g; })();
const BODY = ['hull', 'rub', 'tur', 'barA', 'barB'], READY = '#ff6a45', MAX = 8, fuse = L => L.length > 1 ? mergeGeometries(L) : L[0].clone(), moved = (g, m) => { g = g.clone(); g.applyMatrix4(m); return g; };
/** Mallas de un aspecto. Lejos, eslabones y ruedas van fundidos y quietos. */
function parts(l, lv, far, extra) {
  const P = build(l, lv, extra), o = {}; for (const k in P) o[k] = P[k]; if (far) { const M = new THREE.Matrix4(), R = [...o.rub]; for (const [x, y, z] of AXLES) { M.makeRotationY(x < 0 ? PI : 0).setPosition(x, y, z); R.push(moved(o.whe[0], M)); } for (let i = 0; i < TREAD.links; i++) { const p = TREAD.path[Math.floor(i / TREAD.links * TREAD.path.length)]; for (const x of [TX, -TX]) R.push(moved(o.lug[0], M.makeRotationX(p[2]).setPosition(x, p[1], p[0]))); } o.rub = R; delete o.lug; delete o.whe; } for (const k in o) o[k] = fuse(o[k]); return o;
}
const COUNT = { lug: TREAD.links * 2, whe: 6 };
/** Dibuja los 8 tanques con un puñado de órdenes en vez de más de cien. Dos niveles de detalle según la distancia. */
/** Modelo de lejos: a esa distancia un tanque ocupa unos pocos milímetros de pantalla. */
const ligero = (P, id) => { for (const k in P) if (!COUNT[k]) { const g = thin(P[k], [20, 24, 30, 40][id]); P[k].dispose(); P[k] = g; } return P; };
/** Modelos de serie ya armados: cada flota hace su copia ligera, que comparte los números y no vuelve a modelar nada. */
const SERIE = new Map(), serie = (k, f) => { let P = SERIE.get(k); if (!P) SERIE.set(k, P = f()); const o = {}; for (const n in P) { const g = o[n] = new THREE.BufferGeometry(), s = P[n]; for (const a in s.attributes) { const x = s.attributes[a]; g.setAttribute(a, new THREE.BufferAttribute(x.array, x.itemSize, x.normalized)); } if (s.index) g.setIndex(new THREE.BufferAttribute(s.index.array, 1)); } return o; };
export class Fleet {
  constructor(scene, q) {
    const { paint, rubber } = TEX[q.tier] ||= tankTex(q.tier), A = this.A = {}; this.K = { ...TREAD, ice: ice() }; for (const [k, n] of [['iB', 3], ['iC', 3], ['iF', 4]]) A[k] = [0, 1].map(() => new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n).setUsage(THREE.DynamicDrawUsage));
    const PV = 'attribute vec4 m; attribute vec2 s; attribute vec3 iB,iC; attribute vec4 iF; varying vec3 vE,vD; varying vec2 vS;\n', hide = '#include <begin_vertex>\nif(m.z>19.5?abs(iF.w-m.z+20.)>.4:m.z>9.5?iF.w<m.z-10.1:m.z<-.5?iF.w>-m.z-.1:m.z>.5&&abs(m.z-1.-iF.z)>.4)transformed=vec3(0.);', dg = this.dg = damageTex(q.lo ? 256 : 512);
    // Desgaste: una sola lectura de textura; el nivel (vD.x) decide cuánto se nota
    const WEAR = `if(vD.x>.5){ vec4 dT=texture2D(dg,vMapUv*.58+vD.z*vec2(.37,.61)); float L=vD.x, th=L>2.5?.56:L>1.5?.66:.76, g=dT.g-th; diffuseColor.rgb*=1.+(dT.b-.5)*(L>1.5?1.25:.95);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.15,.125,.115),vec3(.74,.63,.47),vD.y),dT.r*(L>1.5?.9:.72)); float ch=smoothstep(0.,.03,g); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.66,.56,.42),vec3(.115,.105,.11),smoothstep(.035,.075,g)),ch*mix(.45,1.,vD.y));
      if(L>1.5){ float cr=smoothstep(.62,.85,dT.a); diffuseColor.rgb*=1.-min(dT.a,.6)*(L>2.5?.95:.42); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.026,.028),cr); } }`;
    // Acabado por vértice: satinado, goma, cuero, tela o metal en el mismo material. El reflejo del cielo se refuerza solo en lo pulido
    const mat = (T, ns, extra, clave = '') => { const o = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, envMap: scene.environment, envMapIntensity: .60, ...T, normalScale: new V2(ns, ns) }); o.onBeforeCompile = s => { s.vertexShader = PV + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb*=mix(vec3(1.),iB,m.x)*mix(vec3(1.),iC,m.y); vD=vec3(iF.w,m.x,iF.z); vS=s; vE=vec3(.16,.13,.11)*iF.x*m.x+vec3(.02,.13,.24)*iF.y+mix(vColor.rgb,iC,m.y)*m.w;').replace('#include <begin_vertex>', hide); s.uniforms.dg = { value: dg }; s.fragmentShader = 'uniform sampler2D dg; varying vec3 vE,vD; varying vec2 vS;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n{ float l=dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb=max(vec3(0.),mix(vec3(l),diffuseColor.rgb,1.10)); }\n' + WEAR).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*vS.x+(vD.x>1.5?.25:0.),.05,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vS.y;').replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#ifdef USE_ENVMAP\nradiance*=1.5+vS.y*2.4;\n#endif').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vE;').replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float r=1.-max(dot(normal,normalize(vViewPosition)),0.); r*=r*r; reflectedLight.indirectDiffuse+=vec3(.52,.68,.90)*r*.24*(.30+diffuseColor.rgb); }'); extra?.(s); }; o.customProgramCacheKey = () => 'flota2' + clave; return o; }; this.pinta = (extra, clave) => mat(paint, .10, extra, clave); /* la misma pintura, para los tanques temáticos */
    const mp = mat(paint, .10), mr = mat(rubber, .24), dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dep.onBeforeCompile = s => { s.vertexShader = 'attribute vec4 m; attribute vec4 iF;\n' + s.vertexShader.replace('#include <begin_vertex>', hide); }; this.mats = [mp, mr, dep]; this.scene = scene; this.q = q; this.dep = dep; this.mt = { hull: mp, rub: mr, lug: mr, tur: mp, barA: mp, barB: mp, whe: mp }; this.Y = null;
    this.L = [serie('c' + (q.lo ? 1 : 0), () => parts(STOCK, q.lo ? 1 : 0, false, true)), serie('l' + q.id, () => ligero(parts(STOCK, 3, true, true), q.id))].map((P, l) => { const o = {}; for (const k in P) o[k] = this.mesh(k, P[k], MAX, l); return o; });
    /* De cerca, la sombra se hace con el modelo ligero: misma silueta con la décima parte de triángulos */ this.sm = q.dyn > 0 && !q.fine; this.Z = this.sm ? this.casters(this.L[0], this.L[1], k => this.A[k][0]) : null;
    /* en Personalización, el modelo de una pieza nace ya, vacío, para compilarse con el resto */ if (q.guarda) this.pieza();
    this.la = [0, 1].map(l => [{ iB: A.iB[l], iC: A.iC[l], iF: A.iF[l] }]); this.O = new THREE.Matrix4(); this.f = new THREE.Frustum(); this.s = new THREE.Sphere();
    this.im = new THREE.MeshStandardMaterial({ color: '#a9e4ff', transparent: true, opacity: 0, roughness: .16, metalness: 0, flatShading: true, depthWrite: false, emissive: '#3aa5e0', emissiveIntensity: .22 });
  }
  /** Tanque de una pieza del jugador (view/modelo.js). Se crea la primera vez que hace falta. */
  pieza() { return this.X ||= new Modelo(this.scene, this.q, this.pinta, this.still); }
  /** Medidas del modelo de una pieza que se lleva puesto, o null si va el de siempre. */
  get info() { return this.X?.info || null; }
  /** Malla por tandas para n tanques. l = nivel cuyos atributos comparte; sin l, lleva los suyos. */
  mesh(k, g, n, l) {
    const D = THREE.DynamicDrawUsage, c = COUNT[k], N = n * (c || 1); for (const [a, s, v] of [['iB', 3, 1], ['iC', 3, 1], ['iF', 4, 0]]) g.setAttribute(a, l !== undefined && !c ? this.A[a][l] : new THREE.InstancedBufferAttribute(new Float32Array(N * s).fill(v), s).setUsage(D)); const o = new THREE.InstancedMesh(g, this.mt[k], N); o.instanceMatrix.setUsage(D); o.frustumCulled = false; o.castShadow = k !== 'lug' && k !== 'whe' && this.q.dyn > 0; o.customDepthMaterial = this.dep; o.receiveShadow = true; o.count = 0; o.visible = false; if (this.q.guarda) o.boundingSphere = g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .8, 0), 4); /* en el estudio nada se descarta por encuadre: no hace falta recorrer los vértices */ o.userData.dyn = !this.still; this.scene.add(o); return o;
  }
  /** Mallas de sombra: comparten las matrices del modelo de cerca y toman la forma del de lejos. */
  casters(near, far, attr) { const Z = {}; for (const k in far) { const g = new THREE.BufferGeometry(), s = far[k].geometry || far[k]; for (const a in s.attributes) if (!this.A[a]) g.setAttribute(a, s.attributes[a]); g.setIndex(s.index); for (const a in this.A) g.setAttribute(a, attr(a, k)); const o = new THREE.InstancedMesh(g, this.mt[k], 1); o.instanceMatrix = near[k].instanceMatrix; o.customDepthMaterial = this.dep; o.frustumCulled = false; o.userData.dyn = true; o.visible = false; near[k].castShadow = false; this.scene.add(shadowOnly(o)); Z[k] = o; } return Z; }
  /** Viste el tanque del jugador. De fábrica se dibuja con los demás; con piezas propias, en su juego de mallas (mismos materiales: no compila nada nuevo). */
  /** Nivel de detalle de las piezas propias. */
  get lv() { return this.q.fine ? this.q.id ? 2 : 0 : this.q.id ? 0 : 1; }
  /** ¿Habría que armar piezas nuevas para este aspecto? */
  needs(l) { if (l?.mod) return false; const k = l && !stock(l) ? rigKey({ ...l, paint: 0 }) : ''; return !!k && k !== this.key; }
  /** Personalización guarda los últimos aspectos vestidos o preparados (q.guarda), ya en la tarjeta gráfica: volver a uno es solo encenderlo. */
  /** Mallas de serie de cerca, las únicas que enseña Personalización. */
  stk() { return Object.values(this.L[0]); }
  tiene(l) { if (l.mod) return !!this.X?.tiene(l.mod); const k = rigKey({ ...l, paint: 0 }); return stock(l) || this.key === k || !!this.G?.has(k); }
  /** Convierte piezas del taller en mallas apagadas, listas para ponerse. Devuelve sus geometrías para subirlas con calma. */
  guarda(l, P) { const k = rigKey({ ...l, paint: 0 }), G = this.G ||= new Map(); if (G.has(k)) { for (const n in P) P[n].dispose(); return []; } const Y = {}; for (const n in P) Y[n] = this.mesh(n, P[n], 1); G.set(k, Y); this.poda(); return Object.values(P); }
  poda() { for (const [k, Y] of this.G) { if (this.G.size <= this.q.guarda) break; if (k === this.key) continue; this.G.delete(k); this.tira(Y); } }
  tira(Y) { for (const k in Y) { const o = Y[k]; o.removeFromParent(); o.dispose(); o.geometry.dispose(); } }
  /** `pre`: piezas ya armadas en el taller (forja.js); sin ellas se arman aquí. */
  wear(l, pre) {
    if (l?.mod) { const i = l.mod, k = 'm' + i; if (pre) for (const n in pre) pre[n].dispose(); this.pide = i; if (this.key === k) return false; const X = this.pieza(); if (!listoT(i, !!this.q.fine)) { /* mientras llega, sigue a la vista el que llevaba */ X.pide = i; (this.q.fine ? asomaT(i) : traeT(i, false)).then(() => { if (this.pide === i && !this.fuera) { this.wear(l); this.alLlegar?.(); } }, e => console.warn('tanque', e)); return false; } this.key = k; this.bare(); X.pide = 0; X.viste(i); return true; }
    this.pide = 0; const k = l && !stock(l) ? rigKey({ ...l, paint: 0 }) : ''; if (this.key === k || !k) { if (pre) for (const n in pre) pre[n].dispose(); } if (this.key === k) return false; this.key = k; this.X?.viste(0); this.bare(); if (!k) return true; if (this.q.guarda) { if (!this.G?.has(k)) this.guarda(l, pre || parts(l, this.lv)); else if (pre) for (const n in pre) pre[n].dispose(); const Y = this.Y = this.G.get(k); this.G.delete(k); this.G.set(k, Y); this.poda(); return true; } const P = pre || parts(l, this.lv), Y = this.Y = {}; for (const n in P) Y[n] = this.mesh(n, P[n], 1); if (this.sm) this.YZ = this.casters(Y, ligero(parts(l, 3, true), this.q.id), (a, k) => Y[k].geometry.attributes[a]); return true;
  }
  bare() { if (this.X && !/^m/.test(this.key || '')) this.X.oculta(); if (this.YZ) for (const k in this.YZ) { const o = this.YZ[k]; o.removeFromParent(); o.geometry.dispose(); } this.YZ = null; if (this.Y) { if (this.G) for (const k in this.Y) this.Y[k].visible = false; else this.tira(this.Y); } this.Y = this.ya = null; }
  /** Ruedas y eslabones de un tanque a partir de la posición n (en tanques). */
  /** E = rodaje con otro recorrido (el barco): su vía y sus ruedas; los eslabones que sobran se encogen a nada. */
  roll(L, n, t, M = (t.rod || t.hull).matrixWorld, E) {
    const V = E?.via, P = V ? V.q ||= Array.from({ length: V.p.length / 3 }, (_, i) => V.p.slice(i * 3, i * 3 + 3)) : TREAD.path, N = P.length, T = V ? V.len : TREAD.len, C = V ? V.n : TREAD.links, X = TREAD.links * 2, F = L.lug.geometry.attributes.iF, H = L.whe.geometry.attributes, r = (t.roll2 || 0) / .55; let g = n * X; for (let k = 0; k < C; k++) { const f = ((t.run + k * T / C) % T) / T * N, j = f | 0, a = P[j % N], e = P[(j + 1) % N], u = f - j; let da = e[2] - a[2]; if (da > PI) da -= 2 * PI; else if (da < -PI) da += 2 * PI; for (const x of [TX, -TX]) { m0.makeRotationX(a[2] + da * u).setPosition(x, a[1] + (e[1] - a[1]) * u, a[0] + (e[0] - a[0]) * u); L.lug.setMatrixAt(g, m1.multiplyMatrices(M, m0)); F.setXYZW(g++, 0, t.ik, 0, t.st); } } while (g < n * X + X) L.lug.setMatrixAt(g++, NADA);
    for (let i = 0; i < 6; i++) { const a = V ? E.ejes[i] : AXLES[i], w = n * 6 + i; if (!a) { L.whe.setMatrixAt(w, NADA); continue; } const [x, y, z] = a; m0.makeRotationX(r); if (x < 0) m0.multiply(m2.makeRotationY(PI)); m0.setPosition(x, y, z); L.whe.setMatrixAt(w, m1.multiplyMatrices(M, m0)); H.iB.setXYZ(w, t.body.r, t.body.g, t.body.b); H.iF.setXYZW(w, 0, t.ik, 0, t.st); }
  }
  body(L, i, t, A) { L.hull.setMatrixAt(i, t.hull.matrixWorld); L.rub.setMatrixAt(i, (t.rod || t.hull).matrixWorld); L.tur.setMatrixAt(i, t.tur.matrixWorld); L.barA.setMatrixAt(i, t.barA.matrixWorld); L.barB.setMatrixAt(i, t.barB.matrixWorld); const b = t.body, c = t.cc; for (const a of A) { a.iB.setXYZ(i, b.r, b.g, b.b); a.iC.setXYZ(i, c.r, c.g, c.b); a.iF.setXYZW(i, t.flash, t.ik, (t.t.skin ?? t.t.id) % 4, t.st); } }
  /** Escribe las matrices de los tanques visibles en la lista de cerca, de lejos o en la del jugador. */
  write(tanks, cam) {
    let tren = null; const n = [0, 0], A = this.A, C = cam.position, Z = (cam.zoom2 || 1) ** 2; this.f.setFromProjectionMatrix(this.O.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); if (this.Y) for (const k in this.Y) this.Y[k].visible = false; if (this.YZ) for (const k in this.YZ) this.YZ[k].setCount(0); this.X?.oculta();
    for (const t of tanks) { if (!t.t.alive || !t.g.visible) continue; const p = t.g.position, dx = p.x - C.x, dy = p.y - C.y, dz = p.z - C.z, d2 = (dx * dx + dy * dy + dz * dz) / Z; if (d2 > 900 && !this.f.intersectsSphere(this.s.set(p, 12))) continue; // fuera de cámara y sin sombra visible
      if (t.main && this.info) { t.lod = 0; t.g.updateMatrixWorld(true); this.X.pon(t); tren = t; continue; }
      if (t.main && this.Y) { const Y = this.Y; t.lod = 0; t.g.updateMatrixWorld(true); this.body(Y, 0, t, this.ya ||= BODY.map(k => Y[k].geometry.attributes)); this.roll(Y, 0, t); for (const k in Y) { const o = Y[k]; o.count = COUNT[k] || 1; o.visible = true; o.instanceMatrix.needsUpdate = true; for (const a in A) o.geometry.attributes[a].needsUpdate = true; } if (this.YZ) for (const k in this.YZ) this.YZ[k].setCount(1); continue; }
      if (t.main) t.lod = 0; else if (d2 > 841) t.lod = 1; else if (d2 < 576) t.lod = 0; const l = t.lod, i = n[l]++, L = this.L[l]; t.g.updateMatrixWorld(true); this.body(L, i, t, this.la[l]); if (!l) this.roll(L, i, t); }
    /* tanque temático: su rodaje es el del Clásico, a su medida, en la misma tanda que el de los demás (ni una orden de dibujo más) */ const x = tren ? 1 : 0; if (x) { const i = n[0], L = this.L[0], T = this.info.tren, M = mt.multiplyMatrices((tren.rod || tren.hull).matrixWorld, m0.makeScale(T.sx, T.s, T.s).setPosition(0, 0, T.z)); L.rub.setMatrixAt(i, T.via ? NADA : M); A.iF[0].setXYZW(i, tren.flash, tren.ik, 0, tren.st); this.roll(L, i, tren, M, T); }
    if (this.Z) for (const k in this.Z) this.Z[k].setCount(n[0] + (k === 'rub' ? x : 0));
    for (let l = 0; l < 2; l++) { for (const k in this.L[l]) { const o = this.L[l][k], c = COUNT[k], e = l || !c && k !== 'rub' ? 0 : x; o.count = (n[l] + e) * (c || 1); o.visible = o.count > 0; if (o.visible) { up(o.instanceMatrix, o.count * 16); if (c) { up(o.geometry.attributes.iF, o.count * 4); if (k === 'whe') up(o.geometry.attributes.iB, o.count * 3); } } } const e = l ? 0 : x; for (const a in A) if (n[l] + e) up(A[a][l], (n[l] + e) * A[a][l].itemSize); }
  }
  dispose() { this.fuera = true; this.bare(); this.X?.dispose(); if (this.G) { for (const Y of this.G.values()) this.tira(Y); this.G = null; } if (this.Z) for (const k in this.Z) { this.Z[k].removeFromParent(); this.Z[k].geometry.dispose(); } for (const L of this.L) for (const k in L) { L[k].removeFromParent(); L[k].dispose(); L[k].geometry.dispose(); } this.mats.forEach(m => m.dispose()); this.im.dispose(); this.dg.dispose(); }
}
const NADA = new THREE.Matrix4().makeScale(0, 0, 0), m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), mt = new THREE.Matrix4(), up = (a, n) => { a.clearUpdateRanges(); a.addUpdateRange(0, n); a.needsUpdate = true; };
/** Nivel de daño visible según la vida: 0 intacto (100–71 %), 1 rayado (70–51), 2 roto y con humo (50–31), 3 en llamas (30 o menos). */
export const wear = t => { const p = Math.ceil(100 * t.hp / t.max - 1e-6); return p > 70 ? 0 : p > 50 ? 1 : p > 30 ? 2 : 3; };
/** Carácter de la suspensión en cada modo. Radianes por m/s² al acelerar (sube), frenar (baja) y girar (lado) · topes atrás, adelante y a los lados · dureza y amortiguación · golpe al caer · respuesta al terreno.
 *  race: blanda y con mucho recorrido, es la original · battle: aceleran el doble de fuerte, así que cede menos y vuelve antes, para que apuntar siga siendo limpio · soccer: la más firme, el balón pide tanques que se lean bien. */
export const SUSP = {
  race: { sube: .0076, baja: .0058, lado: .0050, maxA: .150, maxF: .135, maxL: .135, duro: 1, freno: 1, cae: 1, maxC: 1.1, aire: 1, suelo: 0, bache: .28 },
  battle: { sube: .0040, baja: .0044, lado: .0026, maxA: .115, maxF: .105, maxL: .095, duro: 1.25, freno: 1.16, cae: .8, maxC: .95, aire: .8, suelo: .075, bache: .34 },
  soccer: { sube: .0031, baja: .0035, lado: .0021, maxA: .088, maxF: .082, maxL: .075, duro: 1.55, freno: 1.34, cae: .65, maxC: .75, aire: .6, suelo: .05, bache: .18 },
};
/** Movimiento de un tanque: solo transforma nodos vacíos; el dibujo lo hace la flota. */
export class TankView {
  constructor(t, fleet) {
    this.t = t; this.fl = fleet; this.I = null; this.K = fleet.K; this.lod = 0; this.main = false; const g = this.g = new THREE.Group(), hull = this.hull = new THREE.Group(), tur = this.tur = new THREE.Group(), pit = this.pit = new THREE.Group(); g.add(hull); hull.add(tur); tur.add(pit); g.matrixAutoUpdate = true;
    tur.position.y = TUR_Y; pit.position.set(0, PIT_Y, .06); this.barA = new THREE.Group(); this.barB = new THREE.Group(); pit.add(this.barA, this.barB); this.body = new THREE.Color(t.color); this.cc = new THREE.Color(READY); this.run = 0;
    this.zA = 0; this.spinA = 0; this.recA = this.recB = 0; this.sq = 0; this.sv = 0; this.flash = 0; this.ax = new THREE.Vector3(1, 0, 0); this.ready = new THREE.Color(READY); this.off = new THREE.Color('#7a3b31'); this.over = new THREE.Color('#ffc42e'); this.rc = { x: 0, z: 1, p: 0, vp: 0, t: 0, vt: 0, r: 0, vr: 0 }; this.ra = new THREE.Vector3(); this.rq = new THREE.Quaternion(); this.sq4 = new THREE.Quaternion(); this.sus = null;
    this.ice = new THREE.Mesh(this.K.ice, fleet.im.clone()); this.st = 0; this.lost = 0; this.em = [0, 0, 0]; this.ice.visible = false; this.ice.renderOrder = 7; hull.add(this.ice); this.ik = 0; this.le = { vx: 0, vz: 0, ax: 0, az: 0, p: 0, r: 0, vp: 0, vr: 0 };
  }
  /** Reutiliza el modelo en la partida siguiente. */
  reset(t) { this.t = t; if (this.sus) { Object.assign(this.le, { vx: t.vx, vz: t.vz, wy: t.vy, ax: 0, az: 0, p: 0, r: 0, vp: 0, vr: 0, y: 0, vy: 0, oy: 0 }); this.pv = this.pa = this.bp = this.br = 0; } this.body.set(t.color); this.main = false; this.st = this.lost = 0; this.spinA = this.recA = this.recB = this.sq = this.sv = this.flash = this.ik = 0; Object.assign(this.rc, { p: 0, vp: 0, t: 0, vt: 0, r: 0, vr: 0 }); this.ice.visible = false; this.g.visible = true; }
  roll(d) { if (this.I) d /= this.I.tren.s; this.roll2 = ((this.roll2 || 0) + d) % 2953.1; const T = this.I?.tren.via?.len || this.K.len; this.run = ((this.run + d) % T + T) % T; }
  /** Suspensión. El casco cabecea y se ladea sobre las orugas, que casi no se mueven: arriba el morro al acelerar, abajo al frenar y peso hacia fuera en las curvas.
   *  Solo lee el movimiento y nunca le devuelve nada: la esfera que choca, los disparos y el balón no se enteran. En carrera la física ya trae las aceleraciones (t.ac, t.lat); en los demás modos se miden aquí. */
  suspension(dt, time, U) {
    const t = this.t, S = this.le, R = this.rod ||= (() => { const o = new THREE.Group(); this.g.add(o); return o; })(), k = this.calmo ? .35 : 1; if (dt > 0) {
      const h = Math.min(dt, .05) / 3, on = t.air < .12, hielo = t.frozen > 0 ? 0 : 1, sp = Math.min(1.4, Math.hypot(t.vx, t.vz) / 20); let ac = t.ac, lat = t.lat; S.y ??= 0; S.vy ??= 0;
      if (ac === undefined) { const e = 1 - Math.exp(-14 * Math.min(dt, .05)), sn = Math.sin(t.yaw), cs = Math.cos(t.yaw); S.ax += ((on ? Math.max(-60, Math.min(60, (t.vx - S.vx) / dt)) : 0) - S.ax) * e; S.az += ((on ? Math.max(-60, Math.min(60, (t.vz - S.vz) / dt)) : 0) - S.az) * e; if (on && U.suelo) S.vy -= Math.max(-7, Math.min(7, t.vy - (S.wy || 0))) * U.suelo * k; /* cada cambio de pendiente comprime o descarga los muelles */ S.vx = t.vx; S.vz = t.vz; S.wy = t.vy; ac = S.ax * sn + S.az * cs; lat = S.ax * cs - S.az * sn; }
      let tp = on ? -ac * (ac > 0 ? U.sube : U.baja) : Math.max(-.10, Math.min(.07, -t.vy * .008)) * U.aire, tr = on ? lat * U.lado : 0; tp = Math.max(-U.maxA, Math.min(U.maxF, tp)) * k * hielo; tr = Math.max(-U.maxL, Math.min(U.maxL, tr)) * k * hielo;
      if (this.pa > .25 && on) S.vp += Math.min(U.maxC, this.pv * .055 * U.cae) * k; /* al caer, el morro se hunde y vuelve */ if (on) this.pv = 0; else this.pv = Math.max(this.pv || 0, -t.vy); this.pa = t.air;
      for (let i = 0; i < 3; i++) { S.vp += ((tp - S.p) * 74 * U.duro - S.vp * 9.2 * U.freno) * h; S.p += S.vp * h; S.vr += ((tr - S.r) * 66 * U.duro - S.vr * 8.8 * U.freno) * h; S.r += S.vr * h; S.vy += (-S.y * 150 - S.vy * 12) * h; S.y += S.vy * h; }
      const bache = on ? sp * (t.sup < .8 ? 1 : t.piano > 0 ? 1.1 : U.bache) * hielo : 0; this.bp = (Math.sin(time * 31 + t.id * 2) * .0075 + Math.sin(time * 53 + t.id) * .0045) * bache * k + Math.sin(time * 47 + t.id) * (.0016 + Math.max(0, t.gas ?? Math.abs(t.throttle || 0) * .6) * .0022) * k * hielo; this.br = Math.sin(time * 37 + t.id * 3) * .0085 * bache * k; if (bache > .5 && Math.random() < dt * 9) S.vy += (Math.random() - .4) * .34 * bache * k;
    }
    const p = S.p + (this.bp || 0), q = S.r + (this.br || 0); R.quaternion.copy(this.hull.quaternion).multiply(this.rq.set(p * .10, 0, q * .10, 1).normalize()); R.position.copy(v0.set(0, .62, 0)).sub(v1.copy(v0).applyQuaternion(this.hull.quaternion)); this.hull.quaternion.multiply(this.sq4.set(p / 2, 0, q / 2, 1).normalize()); S.oy = Math.max(-.07, Math.min(.12, (S.y || 0)));
  }
  /** Ajusta los ejes de la torreta y del cañón al modelo que se lleva (null = el de siempre). */
  monta(I) { this.I = I; this.lib = 0; this.tur.position.set(0, TUR_Y, I ? I.eje : 0); I ? this.pit.position.set(I.canon.c[0], I.canon.c[1] - TUR_Y, I.canon.c[2] - I.eje) : this.pit.position.set(0, PIT_Y, .06); }
  /** Lo mínimo que el cañón tiene que levantarse para pasar por encima de su propia carrocería, según hacia dónde mira la torreta. Solo se ve: el disparo sale de donde siempre. */
  libra(y, dt) { const L = this.I.libra; if (!L) return -.3; const n = L.length, f = ((y / 6.2831853 % 1) + 1) % 1 * n, i = f | 0, m = L[i % n] + (L[(i + 1) % n] - L[i % n]) * (f - i); this.lib = m > this.lib ? m : this.lib + (m - this.lib) * Math.min(1, dt * 8); const S = this.I.sube; if (S) this.tur.position.y = TUR_Y + S[i % n] + (S[(i + 1) % n] - S[i % n]) * (f - i); /* torreta hidráulica: sube unos centímetros para no rozar la cubierta */ return this.lib; }
  /** Boca real del cañón, en el mundo; false si va el tanque de siempre. */
  boca(o) { const I = this.I; if (!I) return false; this.barA.updateWorldMatrix(true, false); return o.set(0, 0, I.canon.l || 1).applyMatrix4(this.barA.matrixWorld); }
  /** Retroceso al disparar: empuje atrás, cabeceo y sacudida con muelle. Es solo visual: no altera física ni puntería. */
  kick(d, k) { const h = Math.hypot(d.x, d.z) || 1, c = this.rc; c.x = d.x / h; c.z = d.z / h; c.vp = Math.min(c.vp, 0) - 13.5 * k; c.vt += 3.1 * k; c.vr += (Math.random() < .5 ? -1 : 1) * .9 * k; }
  update(dt, a, time) {
    const t = this.t, g = this.g; { const I = this.main ? this.fl.info : null; if (I !== this.I) this.monta(I); } g.visible = t.alive; if (!t.alive) return; { const s = wear(t); if (s > this.st && s > 1) this.lost = s; this.st = s; } // solo aspecto: nada de esto vuelve a la física
    g.position.set(t.px + (t.x - t.px) * a, t.py + (t.y - t.py) * a - t.r, t.pz + (t.z - t.pz) * a);
    const q = q0.setFromUnitVectors(UP, v0.set(t.up.x, t.up.y, t.up.z)).multiply(q1.setFromAxisAngle(UP, t.yaw)); g.quaternion.copy(q);
    // Volteretas al salir volando; el muelle lo endereza al caer
    if (t.spin && t.air > .05) { if (!this.spinA) { const h = Math.hypot(t.vx, t.vz) || 1; this.ax.set(t.vz / h, 0, -t.vx / h).applyQuaternion(q1.copy(q).invert()); } this.spinA += Math.abs(t.spin) * dt; } else if (this.spinA) { const n = Math.round(this.spinA / 6.2832) * 6.2832; this.spinA += (n - this.spinA) * Math.min(1, dt * 14); if (Math.abs(n - this.spinA) < .02) this.spinA = 0; }
    this.hull.quaternion.setFromAxisAngle(this.ax, this.spinA);
    // Suspensión: el casco cabecea al acelerar y frenar, se inclina en las curvas y vibra con el motor. Solo aspecto
    const U = this.sus; if (U) this.suspension(dt, time, U); else if (dt > 0) { const S = this.le, h = Math.min(dt, .05), e = 1 - Math.exp(-14 * h), on = t.air < .1; S.ax += ((on ? Math.max(-60, Math.min(60, (t.vx - S.vx) / dt)) : 0) - S.ax) * e; S.az += ((on ? Math.max(-60, Math.min(60, (t.vz - S.vz) / dt)) : 0) - S.az) * e; S.vx = t.vx; S.vz = t.vz; const sn = Math.sin(t.yaw), cs = Math.cos(t.yaw), tp = Math.max(-.042, Math.min(.042, -(S.ax * sn + S.az * cs) * .0016)), tr = Math.max(-.036, Math.min(.036, (S.ax * cs - S.az * sn) * .0013)); for (let i = 0; i < 2; i++) { S.vp += ((tp - S.p) * 130 - S.vp * 13) * h / 2; S.p += S.vp * h / 2; S.vr += ((tr - S.r) * 130 - S.vr * 13) * h / 2; S.r += S.vr * h / 2; } const sp = Math.min(1, Math.hypot(t.vx, t.vz) / 16), z = on ? .0014 + sp * .0042 : 0; this.hull.quaternion.multiply(this.rq.set((S.p + Math.sin(time * 47 + t.id) * z) / 2, 0, (S.r + Math.sin(time * 39 + t.id * 2) * z) / 2, 1).normalize()); } const c = v0.set(0, 1.4, 0); if (U) c.y = .62; /* gira sobre el eje de las ruedas, no sobre la torreta */ this.hull.position.copy(c).sub(v1.copy(c).applyQuaternion(this.hull.quaternion)); if (U) this.hull.position.y += this.le.oy + .035;
    // Retroceso: el empuje vuelve sin rebotar; el cabeceo oscila una vez y se asienta
    const R = this.rc, sub = Math.min(dt, .05) / 2; if (R.vp || R.p || R.vt || R.t) { for (let i = 0; i < 2; i++) { R.vp += (-R.p * 150 - R.vp * 22) * sub; R.p += R.vp * sub; R.vt += (-R.t * 210 - R.vt * 15) * sub; R.t += R.vt * sub; R.vr += (-R.r * 260 - R.vr * 14) * sub; R.r += R.vr * sub; } if (Math.abs(R.p) + Math.abs(R.t) + Math.abs(R.r) < 4e-4 && Math.abs(R.vp) + Math.abs(R.vt) + Math.abs(R.vr) < 4e-3) R.p = R.vp = R.t = R.vt = R.r = R.vr = 0;
      R.p = Math.max(-.45, R.p); g.position.x += R.x * R.p; g.position.z += R.z * R.p; g.quaternion.premultiply(this.rq.setFromAxisAngle(this.ra.set(-R.z, 0, R.x), R.t)).premultiply(this.rq.setFromAxisAngle(this.ra.set(R.x, 0, R.z), R.r)); }
    this.sv += (-this.sq * 190 - this.sv * 13) * dt; this.sq += this.sv * dt; this.sq = Math.max(-.35, Math.min(.3, this.sq)); const z = 1 + (t.r - CFG.tank.r) / (CFG.power.giant.r - CFG.tank.r) * (CFG.power.giant.scale - 1); g.scale.set((1 - this.sq * .5) * z, (1 + this.sq) * z, (1 - this.sq * .5) * z);
    const d = v2.set(Math.sin(t.aimYaw) * Math.cos(t.aimPitch), Math.sin(t.aimPitch), Math.cos(t.aimYaw) * Math.cos(t.aimPitch)).applyQuaternion(q.invert()); if (U) d.applyQuaternion(q1.copy(this.sq4).invert()); /* cañón estabilizado: el casco se mece y la boca sigue en el blanco */ this.tur.rotation.y = Math.atan2(d.x, d.z); this.pit.rotation.x = -Math.max(this.I ? this.libra(this.tur.rotation.y, dt) : -.3, Math.min(1, Math.asin(Math.max(-1, Math.min(1, d.y)))));
    this.recA *= Math.exp(-9 * dt); this.recB *= Math.exp(-6 * dt); this.barA.position.z = this.zA - (this.recA * .26 + this.recB * .42) * (this.I ? .62 : 1); const pf = 1 + this.recB * .10; this.barB.scale.set(pf, pf, 1); this.barA.scale.set(pf, pf, 1);
    this.roll((t.vx * Math.sin(t.yaw) + t.vz * Math.cos(t.yaw)) * dt);
    this.cc.lerp(t.cdB > 0 ? this.off : t.over > 0 ? this.over : this.ready, Math.min(1, dt * 10));
    this.flash = Math.max(0, this.flash - dt * 5); const fz = t.frozen > 0; this.ik += ((fz ? 1 : 0) - this.ik) * Math.min(1, dt * (fz ? 9 : 14)); const k = this.ik; this.ice.visible = k > .03; if (this.ice.visible) { this.ice.material.opacity = .56 * k; const w = fz && t.frozen < 1.4 ? Math.sin(time * 46) * .022 * (1.4 - t.frozen) : 0; this.ice.scale.set((.82 + .18 * k) * (1 + w), .55 + .45 * k, (.82 + .18 * k) * (1 - w)); }
  }
  dispose() { this.g.removeFromParent(); this.ice.material.dispose(); }
}
