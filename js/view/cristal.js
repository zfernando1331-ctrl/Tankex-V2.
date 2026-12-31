// Archipiélago de Cristal: islas de cuarzo, agujas azules y un panal de placas que se agrietan, se parten en pedazos y vuelven a crecer.
// Cada placa está hecha de trozos de verdad: las grietas que se ven son las mismas líneas por donde se rompe. Un solo dibujo para todas, animado en la tarjeta gráfica.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { canopy, limb, cliff, circle, EARTH } from './terrain.js';
import { worldMat, natural } from './light.js';
import { sueloTex } from './suelo.js';
import { SUN } from './sky.js';
import { probe } from '../core/physics.js';
import { HEX } from '../core/cristal.js';
const V3 = THREE.Vector3, M4 = THREE.Matrix4, PI = Math.PI, TAU = PI * 2, up = new V3(0, 1, 0), cl = (v, a, b) => v < a ? a : v > b ? b : v, rng = n => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
const FIN = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n', sv = SUN.toArray().map(v => v.toFixed(4)).join(',');
export const CRISTAL_KEYS = ['gema'];
/** Tonos de cristal: base, cuerpo y punta. */
const TONO = [['#1440c8', '#2f86f2', '#9fe4ff'], ['#0a5fc4', '#1fb4ec', '#c4fbff'], ['#3a35c9', '#6f78f6', '#d6d2ff'], ['#a30d34', '#f03a52', '#ffc4c4']]; // el rojo es del equipo rojo de la Fortaleza
/** Luz del cristal: vetas interiores que se desplazan al mirar, filo claro, cielo reflejado y destello del sol. `cB` = color base, deja en `cE` lo que brilla por dentro. */
const CRISTAL_GLSL = lo => `
vec3 cE=vec3(0.);
vec3 cristal(vec3 cB,vec3 P,vec3 N,vec3 V,float hondo){ vec3 R=refract(-V,N,.70); float a=texture2D(cz,(P.xz+P.y*vec2(.62,-.41)+R.xz*1.7)/23.).g; ${lo ? 'float b=a;' : 'float b=texture2D(cz,(P.zx*vec2(1.,-1.)+P.y*vec2(-.35,.74)+R.xz*4.2)/34.+.31).g;'} float n=texture2D(bk,(P.xz+P.y+R.xz*3.)/46.).g, v=clamp(a*.62+b*.58+(n-.5)*.42-.10,0.,1.); vec3 c=cB*mix(.46,1.50,v)+vec3(.06,.26,.34)*smoothstep(.70,.95,v); cE=(cB*(.08+.40*v*v)+vec3(.10,.34,.42)*smoothstep(.86,1.,v))*hondo; return c; }
vec3 reflejo(vec3 N,vec3 V){ vec3 R=reflect(-V,N); float F=.07+.70*pow(max(1.-max(dot(N,V),0.),0.),3.4); vec3 s=mix(vec3(.84,.74,.96),vec3(.10,.36,.92),smoothstep(-.05,.60,R.y)); float g=max(dot(R,vec3(${sv})),0.); return s*F+vec3(1.,.95,.86)*(pow(g,38.)*.42+pow(g,260.)*2.4); }`;
/** Material de las agujas y rocas de cristal. */
function gemaMat(bk, id) {
  const m = worldMat({ vertexColors: true, roughness: .5, metalness: 0, flatShading: true }); m.onBeforeCompile = s => { s.uniforms.bk = { value: bk }; s.uniforms.cz = { value: sueloTex('cuarzo', id ? 512 : 256) }; s.vertexShader = 'varying vec3 wP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_INSTANCING\nwP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nwP=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif');
    s.fragmentShader = `uniform sampler2D bk,cz; varying vec3 wP;${CRISTAL_GLSL(id === 0)}\n` + s.fragmentShader.replace('#include <color_fragment>', '').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nvec3 gN=inverseTransformDirection(normal,viewMatrix), gV=normalize(cameraPosition-wP); diffuseColor.rgb=cristal(vColor.rgb,wP,gN,gV,1.);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=cE;')
      .replace('#include <opaque_fragment>', 'outgoingLight+=reflejo(gN,gV)+diffuseColor.rgb*vec3(.10,.13,.20);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'gema' + (id === 0) + m.type; return m;
}
let MAT = null; export const cristalMats = bk => ({ gema: MAT = gemaMat(bk, IDQ) }); let IDQ = 2;
/** Aguja de cristal: prisma de seis u ocho caras, algo torcido, con punta tallada. Base en y = 0, altura 1, radio 1. */
export function aguja(sd, n = 6, pie = .80) {
  const r = rng(sd * 811 + 3), p = [], A = [[pie, 0], [1, .16], [.92, .62], [.0, 1]], tx = (r() - .5) * .25, tz = (r() - .5) * .25, C = Array.from({ length: n }, () => .86 + r() * .28), ang = r() * TAU, pt = (j, i) => { const [k, y] = A[j], q = (i % n) / n * TAU + ang, e = k * C[i % n], h = j === 2 ? y + (C[(i + 2) % n] - 1) * .55 : y; return [Math.cos(q) * e + tx * h, h, Math.sin(q) * e + tz * h]; }; for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const a = pt(j, i), b = pt(j, i + 1), c = pt(j + 1, i), d = pt(j + 1, i + 1); p.push(...a, ...c, ...b); if (j < 2) p.push(...b, ...c, ...d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
}
/** Degradado de base a punta. */
export function tinte(g, y0, h, t) { const p = g.attributes.position, c = g.attributes.color, K = t.map(x => new THREE.Color(x)), o = new THREE.Color(); for (let i = 0; i < p.count; i++) { const u = cl((p.getY(i) - y0) / h, 0, 1); if (u < .55) o.copy(K[0]).lerp(K[1], u / .55); else o.copy(K[1]).lerp(K[2], (u - .55) / .45); c.setXYZ(i, o.r, o.g, o.b); } }
/** Racimo: una aguja mayor y varias que nacen de su base inclinadas hacia fuera. */
export function racimo(put, x, y, z, r, h, sd, c, LO, n = 6) {
  const R = rng(sd * 409 + 11), T = TONO[c % 4], pon = (px, pz, rr, hh, inc, a, s) => { const m = new M4().makeTranslation(x + px, y - .25, z + pz).multiply(new M4().makeRotationAxis(new V3(-Math.sin(a), 0, Math.cos(a)), -inc)), g = put('gema', aguja(s, LO ? 5 : 6 + (s & 1) * 2).scale(rr, hh, rr), m, '#fff', 0); tinte(g, y, hh * Math.cos(inc), T); };
  pon(0, 0, r * .56, h, .05, R() * 6, sd * 7); for (let i = 0; i < (LO ? n - 1 : n + 1); i++) { const a = i / (n + 1) * TAU + R() * .5, k = .30 + R() * .42, d = r * (.42 + R() * .30); pon(Math.cos(a) * d, Math.sin(a) * d, r * (.20 + R() * .17), h * k, .20 + R() * .34, a, sd * 7 + i + 1); }
}
export function cristalPrepara({ flora, LO, q }) {
  IDQ = q.id; const M = [[0, 6.2, 0, 2.05], [1.55, 5.4, .5, 1.45], [-1.45, 5.5, .7, 1.5], [.3, 5.2, -1.6, 1.4], [-.2, 7.7, -.1, 1.35]], tono = ['#1a9a9e', '#3fd0b8', '#b8ffe4'], tr = (b, seg, hojas) => mergeVertices(mergeGeometries([canopy(M, tono, hojas, 6, 0), limb([[0, -.2, 0], [.18, 1.6, .06], [-.10, 3.3, -.04], [.05, 5.2, 0]], .46, .20, seg, .75, '#8d7fae'), ...(b ? [[[-.05, 3.0, 0], [-.8, 4.1, .4], [-1.3, 5.1, .6]], [[.05, 3.3, 0], [.8, 4.2, .2], [1.35, 5.0, .4]]].map(P => limb(P, .17, .10, 5, 0, '#8d7fae')) : [])]), 1e-3);
  flora.especie('menta', tr(true, LO ? 7 : 10, LO ? 18 : 34), tr(false, 4, 7), ['#ffffff', '#e4fff6', '#d8f4ff', '#f4ffe4']);
}
export function cristalMake({ put, at, shade, LO, flora }) {
  return {
    cerezo({ x, y, z, s }) { flora.planta('menta', x, y, z, s * 1.02); shade(4.6 * s, 4.6 * s, x, y, z); },
    gema({ x, y, z, r, h, sd, c }) { racimo(put, x, y, z, r, h, sd, c, LO); shade(r * 3, r * 3, x, y, z); },
  };
}
// ---------- Placas ----------
/** Recorta un polígono convexo por la mediatriz entre a y b: se queda el lado de a. */
export function corta(P, a, b) { const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, nx = b[0] - a[0], nz = b[1] - a[1], d = p => (p[0] - mx) * nx + (p[1] - mz) * nz, O = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], u = d(p), v = d(q); if (u <= 0) O.push([p[0], p[1], u <= 0 && v > 0 ? 1 : p[2]]); if (u < 0 && v > 0 || u > 0 && v < 0) { const t = u / (u - v); O.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, u < 0 ? 1 : p[2]]); } } return O; }
/** Hexágono partido en trozos. `tz` = [centro x, centro z, azar, metros hasta la grieta] y `ar` = azar de esa grieta. Cada arista guarda si es grieta (1) o borde de la placa (0). */
function placaGeo(lo) {
  const R = HEX - .17, H = Array.from({ length: 6 }, (_, i) => { const a = (i + .5) / 6 * TAU; return [Math.cos(a) * R, Math.sin(a) * R, 0]; }), r = rng(77123), S = [[.4, -.3]]; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .5 + r() * .5, d = 4.1 + r() * 1.3; S.push([Math.cos(a) * d, Math.sin(a) * d]); } if (!lo) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .2 + r() * .5, d = 7.2 + r() * 1.1; S.push([Math.cos(a) * d, Math.sin(a) * d]); }
  const p = [], n = [], tz = [], ar = [], tri = (A, N, Z, q) => { for (let i = 0; i < 3; i++) { p.push(...A[i]); n.push(...N); tz.push(...Z[i]); ar.push(q); } }, nor = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...w) || 1; return w.map(x => x / l); };
  S.forEach((s, k) => { let P = H; S.forEach((o, j) => { if (j !== k) P = corta(P, s, o); }); if (P.length < 3) return; const cx = P.reduce((a, q) => a + q[0], 0) / P.length, cz = P.reduce((a, q) => a + q[1], 0) / P.length, z = r(), fondo = 2.3 + r() * 2.6 + (k ? 0 : 1.8), ap = [cx * .82, -fondo, cz * .82];
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], g = a[2], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .02) continue; const h = Math.abs((b[0] - a[0]) * (cz - a[1]) - (b[1] - a[1]) * (cx - a[0])) / L, key = Math.abs(Math.sin((a[0] + b[0]) * 12.7 + (a[1] + b[1]) * 31.1) * 437.5) % 1, D = g ? 0 : 9, Z = d => [cx, cz, z, d], c0 = [cx, 0, cz], A = [a[0], 0, a[1]], Bb = [b[0], 0, b[1]], e = .93, A1 = [cx + (a[0] - cx) * e, -1.15, cz + (a[1] - cz) * e], B1 = [cx + (b[0] - cx) * e, -1.15, cz + (b[1] - cz) * e];
      tri([c0, Bb, A], [0, 1, 0], [Z(g ? h : 9), Z(D), Z(D)], key); for (const [q0, q1, q2] of [[A, Bb, A1], [Bb, B1, A1]]) tri([q0, q1, q2], nor(q0, q1, q2), [Z(9), Z(9), Z(9)], key); tri([A1, B1, ap], nor(A1, B1, ap), [Z(9), Z(9), Z(9)], key); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('tz', new THREE.Float32BufferAttribute(tz, 4)); g.setAttribute('ar', new THREE.Float32BufferAttribute(ar, 1)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); return g;
}
function placaMat(bk, id, t) {
  const m = worldMat({ roughness: .5, metalness: 0 }), lo = id === 0; m.onBeforeCompile = s => { s.uniforms.bk = { value: bk }; s.uniforms.sf = { value: sueloTex('ceniza', 256) }; s.uniforms.cz = { value: sueloTex('cuarzo', id ? 512 : 256) }; s.uniforms.t = t;
    s.vertexShader = `attribute vec4 tz,est; attribute float ar; uniform float t; varying vec3 wP,lP; varying vec4 vE; varying vec3 vD;
mat3 gira(vec3 a,float g){ float c=cos(g),s=sin(g),q=1.-c; return mat3(c+a.x*a.x*q,a.x*a.y*q+a.z*s,a.x*a.z*q-a.y*s,a.x*a.y*q-a.z*s,c+a.y*a.y*q,a.y*a.z*q+a.x*s,a.x*a.z*q+a.y*s,a.y*a.z*q-a.x*s,c+a.z*a.z*q); }
vec3 mueve(inout vec3 n,vec3 p){ float k=est.x, st=est.y, e=est.z, r=tz.z; vec3 c=vec3(tz.x,-1.,tz.y), d=normalize(vec3(tz.x,.001,tz.y)+vec3(sin(r*40.),0.,cos(r*40.))*.6), ax=normalize(vec3(cos(r*60.),.25,sin(r*60.)));
  if(st<.5){ float q=smoothstep(.45,1.,k); mat3 G=gira(ax,(r-.5)*.045*q); p=c+G*(p-c); n=G*n; p.y-=.10*q*fract(r*7.); float te=smoothstep(.76,.84,k); p.xz+=vec2(sin(t*61.+est.w*9.+r*3.),cos(t*53.+est.w*7.))*.045*te; p.y+=sin(t*47.+r*6.)*.035*te; }
  else if(st<1.5){ float f=max(0.,e-r*.22), g=f*(1.1+r*2.6); mat3 G=gira(ax,g*(r>.5?1.:-1.)); p=c+G*(p-c)*(1.-smoothstep(1.7,2.5,e)); n=G*n; p+=d*f*(1.2+2.6*r); p.y-=13.*f*f; }
  else if(st<2.5){ p=vec3(0.,-900.,0.); }
  else { float f=clamp(e*1.45-r*.45,0.,1.); f=1.-pow(1.-f,3.); p=c+(p-c)*f; p.y-=(1.-f)*7.; }
  return p; }
` + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 pM=mueve(objectNormal,position);').replace('#include <begin_vertex>', 'vec3 transformed=pM; lP=position; vE=est; vD=vec3(tz.w,ar,tz.z);').replace('#include <project_vertex>', '#include <project_vertex>\nwP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = `uniform sampler2D bk,sf,cz; uniform float t; varying vec3 wP,lP; varying vec4 vE; varying vec3 vD;${CRISTAL_GLSL(lo)}\n` + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 gN=inverseTransformDirection(normal,viewMatrix), gV=normalize(cameraPosition-wP); float arr=step(.6,gN.y)*step(-.05,lP.y), k=vE.y<.5?vE.x:vE.y<1.5?1.:0.; vec2 q=lP.xz+vE.w*37.; vec4 tx=texture2D(sf,q*.165); vec2 nz=texture2D(bk,q*.043).gb;
      vec2 h=abs(lP.xz); float bo=${(HEX * .866 - .15).toFixed(3)}-max(h.x,max(dot(lP.xz,vec2(.5,.866)),max(dot(lP.xz,vec2(-.5,.866)),max(dot(lP.xz,vec2(.5,-.866)),dot(lP.xz,vec2(-.5,-.866))))));
      vec3 cB=mix(vec3(.012,.13,.72),vec3(.035,.46,.95),smoothstep(.25,.85,nz.x*.6+nz.y*.4)); cB=mix(cB,vec3(.30,.20,.95),smoothstep(.55,.95,fract(vE.w*5.17))*.42); cB=mix(cB*.55,cB,smoothstep(-4.5,-.4,lP.y));
      gN=normalize(gN+vec3(tx.b-.5,0.,tx.a-.5)*.30*arr*smoothstep(.12,.6,k)); diffuseColor.rgb=cristal(cB,vec3(q.x,lP.y,q.y),gN,gV,1.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.90,1.),arr*(smoothstep(.42,.10,bo)*.75+smoothstep(.10,.0,abs(bo-.80))*.30)); /* canto pulido y filete */
      // escarcha: textura mate que da agarre a la vista
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.84,1.),arr*.16*smoothstep(.45,.80,nz.y*.7+nz.x*.3));
      // grietas: primero hilos finos, luego las líneas por donde se va a partir
      { float w=(nz.x-.5)*.34+(tx.g-.5)*.16, d=max(vD.x+w*smoothstep(0.,.5,vD.x)*.8+w*.22,0.), re=smoothstep(vD.y*.62,vD.y*.62+.16,k-.05-.10*nz.y), an=mix(.035,.15,smoothstep(.25,1.,k))*re, li=(1.-smoothstep(an*.55,an+.02+fwidth(d),d))*step(.001,re), ha=(1.-smoothstep(.0,.55,d))*re;
        float fi=(1.-smoothstep(.02,.15,tx.r))*smoothstep(.12,.62,k)*smoothstep(.70-.55*k,.90-.45*k,nz.y+tx.g*.25), al=smoothstep(.55,.95,k), pu=.72+.28*sin(t*(6.+10.*al)+vE.w*20.);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.95,1.),arr*(ha*.34+fi*.65)*(1.-li)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006,.016,.07),arr*li*.96); cE*=1.-arr*li; cE+=arr*(ha*(1.-li)*mix(vec3(.05,.30,.42),vec3(1.05,.22,.62),al)*(.30+.85*al)*pu+li*al*vec3(1.5,.20,.62)*smoothstep(an*.5,0.,d)*pu*.9); }
      if(vE.y>2.5) cE+=vec3(.35,.85,1.)*(1.-smoothstep(.2,1.4,vE.z))*1.3; /* al crecer nace encendida */`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=cE;').replace('#include <opaque_fragment>', 'outgoingLight+=reflejo(gN,gV)*mix(1.,.62,arr)+diffuseColor.rgb*vec3(.10,.13,.20);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'placa' + lo + m.type; return m;
}
export class Cristal {
  constructor(G, map, q, bk) {
    const id = q.id, lo = q.lo, t = this.t = { value: 0 }, P = this.P = map.placas, n = P.length; const g = new THREE.InstancedBufferGeometry(); g.copy(placaGeo(id === 0)); this.e = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); P.forEach((p, i) => this.e.setXYZW(i, 0, 0, 0, (i * .6180339) % 1)); g.setAttribute('est', this.e);
    const m = this.m = new THREE.InstancedMesh(g, placaMat(bk, id, t), n), M = new M4(); P.forEach((p, i) => m.setMatrixAt(i, M.makeRotationY((i * 7 % 6) * PI / 3).setPosition(p.x, p.s.y, p.z))); m.frustumCulled = false; m.receiveShadow = true; m.userData.flora = 1; m.userData.k = 'placa'; m.renderOrder = -4; G.add(m);
    // ---------- Esquirlas sueltas entre el cuarzo ----------
    { const r = rng(6161), D = map.solids.filter(s => s.style === 'deck'), L = [], N = [26, 54, 96, 150][id], o = {}; for (let i = 0; L.length < N && i < N * 30; i++) { const s = D[r() * D.length | 0], a = r() * TAU, d = Math.sqrt(r()) * s.br, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, e = probe(s, x, z, o).d; if (e > -.9 || e < -6 && map.cover(x, z) < .6) continue; if (map.solids.some(w => ['launch', 'tramp', 'trunk', 'boulder'].includes(w.style) && Math.hypot(w.x - x, w.z - z) < w.br + 1.4) || map.spawns.some(w => Math.hypot(w.x - x, w.z - z) < 4)) continue; L.push([x, s.y, z, .16 + r() * .22, .5 + r() * .9, r() * TAU, r() * .5, r() * 3 | 0]); }
      const f = mergeGeometries([[0, 0, 1, 1, 0], [.9, .35, .62, .62, .42], [-.7, .6, .55, .5, -.46]].map(([x, z, w, h, k], i) => aguja(40 + i, 5).scale(w, h, w).rotateZ(-k).translate(x, 0, z))), c = new Float32Array(f.attributes.position.count * 3); f.setAttribute('color', new THREE.BufferAttribute(c, 3)); tinte(f, 0, 1, TONO[1]); const e = new THREE.InstancedMesh(f, MAT, L.length), Q = new THREE.Quaternion(), S = new V3(), p = new V3(), E = new THREE.Euler(); L.forEach(([x, y, z, w, h, a, k], i) => e.setMatrixAt(i, M.compose(p.set(x, y - .04, z), Q.setFromEuler(E.set(k * .5, a, 0)), S.set(w, h, w)))); e.computeBoundingSphere(); e.receiveShadow = true; e.castShadow = id > 1; e.userData.flora = 1; G.add(e); }
    // ---------- Islas de cristal lejanas y esquirlas que flotan ----------
    { const r = rng(909), roca = [], gem = [], put = (k, g2, mm, col) => { const e = g2.index ? g2.toNonIndexed() : g2; e.applyMatrix4(mm); e.setAttribute('color', new THREE.BufferAttribute(new Float32Array(e.attributes.position.count * 3).fill(1), 3)); gem.push(e); void col; return e; }, K = [7, 9, 12, 14][id]; for (let i = 0; i < K; i++) { const a = (i + r() * .6) / K * TAU, d = 250 + r() * 230, x = Math.cos(a) * d, z = Math.sin(a) * d, y = -40 + r() * 95, R = 14 + r() * 20; roca.push(cliff(circle(x, z, R, 4), { y, depth: R * 1.9, cx: x, cz: z, pal: EARTH.cristal, lo: true, sd: 60 + i, m: 6 })); { const c = new THREE.CircleGeometry(R + .4, 24).rotateX(-PI / 2).translate(x, y, z).toNonIndexed(), k = new THREE.Color(i % 3 ? '#cdd9fb' : '#8ad9c4'); c.setAttribute('color', new THREE.BufferAttribute(new Float32Array(c.attributes.position.count * 3).map((_, j) => [k.r, k.g, k.b][j % 3]), 3)); roca.push(c); } racimo(put, x, y, z, R * .62, R * (1.5 + r() * 1.3), 200 + i, i % 3, true, 5); if (i & 1) racimo(put, x + R * .5, y, z - R * .3, R * .3, R * .8, 230 + i, (i + 1) % 3, true, 4); }
      const a = new THREE.Mesh(mergeGeometries(roca), natural(worldMat({ vertexColors: true, roughness: 1, metalness: 0 }), bk, { amt: .8 })), b = new THREE.Mesh(mergeGeometries(gem), MAT); for (const o of [a, b]) { o.userData.flora = 1; o.renderOrder = 1; o.frustumCulled = false; G.add(o); }
      const nf = [14, 26, 44, 64][id], f = aguja(91, 6, .98), h = f.clone().scale(1, -.5, 1), w = (() => { const q = h.attributes.position.array; for (let i = 0; i < q.length; i += 9) for (let k = 0; k < 3; k++) { const z = q[i + k]; q[i + k] = q[i + 3 + k]; q[i + 3 + k] = z; } h.computeVertexNormals(); return mergeGeometries([f, h]); })(); w.setAttribute('color', new THREE.BufferAttribute(new Float32Array(w.attributes.position.count * 3), 3)); tinte(w, -.5, 1.5, TONO[1]); const fm = gemaMat(bk, id), f0 = fm.onBeforeCompile, k0 = fm.customProgramCacheKey; fm.onBeforeCompile = s => { f0(s); s.uniforms.t = t; s.vertexShader = 'uniform float t;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float e=fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.31)*6.283, g=t*(.15+.25*fract(e))+e, c=cos(g), q=sin(g); transformed.xz=mat2(c,q,-q,c)*transformed.xz; transformed.y+=sin(t*.6+e)*.9; }'); }; fm.customProgramCacheKey = () => k0() + 'flota';
      const e = new THREE.InstancedMesh(w, fm, nf), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new V3(), p = new V3(); for (let i = 0; i < nf; i++) { const a2 = r() * TAU, d = 78 + r() * 130, s = .7 + r() * 2.1; let x = Math.cos(a2) * d, z = Math.sin(a2) * d; e.setMatrixAt(i, M.compose(p.set(x, r() < .5 ? 22 + r() * 34 : -9 - r() * 26, z), Q.setFromEuler(E.set((r() - .5) * .7, 0, (r() - .5) * .7)), S.set(s, s * (2.2 + r() * 1.4), s))); } e.frustumCulled = false; e.userData.flora = 1; G.add(e); }
  }
  update(t, dt, match) { this.t.value = t; const L = match.placas, A = this.e.array; let ch = false; if (L) for (const p of L) { const o = p.i * 4, k = p.k, st = p.st, e = p.t; if (A[o] !== k || A[o + 1] !== st || A[o + 2] !== e) { A[o] = k; A[o + 1] = st; A[o + 2] = e; ch = true; } } if (ch) this.e.needsUpdate = true; }
}
void up;
