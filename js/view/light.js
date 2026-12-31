// Iluminación: un solo sol con DOS mapas de sombra.
//  - Escenario: cubre todo el mapa y se calcula una sola vez. Al no redibujarse, no puede parpadear ni cuesta FPS.
//  - Tanques y objetos móviles: mapa pequeño que sigue la acción, anclado a su rejilla.
// Más oclusión ambiental horneada para el suelo y sombras de contacto bajo los tanques.
import * as THREE from 'three';
import { SUN } from './sky.js';
import { probe } from '../core/physics.js';
import { noiseField } from './tex.js';
import { turfTex, turfGLSL, turfMap } from './turf.js';
import { sueloTex, BRILLA } from './suelo.js';
const V3 = THREE.Vector3, LR = new V3(0, 1, 0).cross(SUN).normalize(), LU = new V3().crossVectors(SUN, LR);

// La luz 0 multiplica ambas sombras; la luz 1 solo aporta su mapa.
{ const C = THREE.ShaderChunk, k = 'lights_fragment_begin', a = 'getShadow( directionalShadowMap[ i ]'; if (!C[k].includes('SOL_FIJO')) {
  const i = C[k].indexOf('( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )'), head = C[k].slice(0, i), tail = C[k].slice(i), e = tail.indexOf('#endif') + 6, r = tail.indexOf('RE_Direct(', e), r2 = tail.indexOf(';', r) + 1;
  if (i > 0 && tail.includes(a)) C[k] = head + '( UNROLLED_LOOP_INDEX < 1 )' + tail.slice('( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )'.length, e).replace('directLight.visible && receiveShadow', 'receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0') + `
		#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1 && UNROLLED_LOOP_INDEX == 0 // SOL_FIJO
		directLight.color *= receiveShadow && directLight.color.r > 0.0 && dot( geometryNormal, directLight.direction ) > 0.0 ? getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowIntensity, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ) : 1.0;
		#endif
		#if UNROLLED_LOOP_INDEX == 0
		` + tail.slice(r, r2) + '\n		#endif' + tail.slice(r2); } }

// Filtros de sombra propios: 9 lecturas (borde suave) o 4 (más barato). El de fábrica hace más del doble.
const PF = THREE.ShaderChunk.shadowmap_pars_fragment;
export function setTaps(n) {
  const i = PF.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), j = PF.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', i); if (i < 0 || j < i) return;
  THREE.ShaderChunk.shadowmap_pars_fragment = PF.slice(0, i) + `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 tS = 1.0 / shadowMapSize; float tZ = shadowCoord.z;
			#define TS( x, y ) texture2DCompare( shadowMap, tB + vec2( x, y ) * tS, tZ )
			` + (n > 4 ? `vec2 tU = shadowCoord.xy * shadowMapSize, tB = floor( tU ), tF = tU - tB - 0.5; tB = ( tB + 0.5 ) * tS;
			vec2 w0 = 0.5 * ( 0.5 - tF ) * ( 0.5 - tF ), w1 = 0.75 - tF * tF, w2 = 0.5 * ( 0.5 + tF ) * ( 0.5 + tF );
			shadow = w0.y * ( w0.x * TS( -1., -1. ) + w1.x * TS( 0., -1. ) + w2.x * TS( 1., -1. ) ) + w1.y * ( w0.x * TS( -1., 0. ) + w1.x * TS( 0., 0. ) + w2.x * TS( 1., 0. ) ) + w2.y * ( w0.x * TS( -1., 1. ) + w1.x * TS( 0., 1. ) + w2.x * TS( 1., 1. ) );
		` : `vec2 tU = shadowCoord.xy * shadowMapSize - 0.5, tB = floor( tU ), tF = tU - tB; tF = tF * tF * ( 3. - 2. * tF ); tB = ( tB + 0.5 ) * tS;
			shadow = mix( mix( TS( 0., 0. ), TS( 1., 0. ), tF.x ), mix( TS( 0., 1. ), TS( 1., 1. ), tF.x ), tF.y );
		`) + PF.slice(j);
}

export class Lights {
  constructor(scene, q, far = 0) {
    setTaps(q.taps); const D = this.dS = q.sun || SUN; this.dR = q.sun ? new V3(0, 1, 0).cross(D).normalize() : LR; this.dU = q.sun ? new V3().crossVectors(D, this.dR) : LU; /* la isla personal trae su propio sol de tarde */ const S = this.S = q.S, n = q.dyn || 1024, N = q.fix; this.n = n; this.direct = q.direct; this.dyn = q.dyn > 0;
    const mk = (size, l, b, near, far) => { const L = new THREE.DirectionalLight('#ffeac2', 4.65); L.castShadow = true; L.shadow.mapSize.set(size, size); Object.assign(L.shadow.camera, { left: -l, right: l, top: b, bottom: -b, near, far }); L.shadow.intensity = .86; L.shadow.radius = 2; scene.add(L, L.target); return L; };
    this.sun = this.dyn ? mk(n, S, S, 1, 200) : { shadow: {}, target: new THREE.Object3D(), position: new V3() }; this.sun.shadow.bias = -.0005; /* en Baja el sol usa solo el mapa fijo */ this.sun.shadow.normalBias = q.tier > 1 ? .06 : .1;
    this.fix = far ? mk(N, far, far * .68 + 22, 1, far * 2 + 320) : mk(N, 146, 114, 1, 460); if (this.dyn) this.fix.color.set(0); this.fix.shadow.bias = -.0004; this.fix.shadow.normalBias = N > 3000 ? .14 : .36; this.fix.shadow.autoUpdate = false; this.fix.position.copy(D).multiplyScalar(far ? far + 130 : 240);
    scene.add(this.hemi = new THREE.HemisphereLight('#c0d6fc', '#d8c892', 1.40)); scene.environmentIntensity = .3;
    // Sombras de contacto: un solo dibujo para todos
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), M = this.max = 48; this.al = new THREE.InstancedBufferAttribute(new Float32Array(M), 1); g.setAttribute('k', this.al);
    this.blob = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { nk: { value: 0 } }, vertexShader: 'attribute float k; varying float K,D; varying vec2 u; void main(){ K=k; u=uv*2.-1.; vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.); D=-v.z; gl_Position=projectionMatrix*v; }', fragmentShader: `uniform float nk; varying float K,D; varying vec2 u; void main(){ vec2 q=max(abs(u)-.30,0.)/.70, c=max(abs(u)-.50,0.)/.22; float a=1.-smoothstep(0.,1.,length(q)), b=1.-smoothstep(0.,1.,length(c)); gl_FragColor=vec4(mix(vec3(1.),vec3(.20,.23,.28),(a*a*.45+b*.40)*K),1.); /* halo ancho + núcleo oscuro donde de verdad toca */ ${q.direct ? 'gl_FragColor.rgb=pow(gl_FragColor.rgb,vec3(.62));' : ''} if(nk>0.){ float x=D*nk; gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.),1.-exp(-x*sqrt(x))); } /* en la niebla de Cumbres, la sombra de contacto se pierde con la distancia igual que el tanque */ }` }), M); this.blob.frustumCulled = false; this.blob.renderOrder = 2; scene.add(this.blob);
    this.m = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.Y = new THREE.Quaternion(); this.p = new V3(); this.s = new V3(); this.u = new V3(); this.up = new V3(0, 1, 0);
  }
  /** Calcula una vez la sombra del escenario y retira esa geometría de la pasada por cuadro. */
  bake(root, draw, r) { this.shade(root, draw); /* el mapa fijo ya no se vuelve a pintar: su búfer de profundidad (16 MB) sobra */ const rt = this.fix.shadow.map, p = rt && r?.properties.get(rt); if (p?.__webglDepthbuffer && p.__webglFramebuffer && !rt.depthTexture) { const gl = r.getContext(); r.state.bindFramebuffer(gl.FRAMEBUFFER, p.__webglFramebuffer); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null); gl.deleteRenderbuffer(p.__webglDepthbuffer); p.__webglDepthbuffer = undefined; r.state.bindFramebuffer(gl.FRAMEBUFFER, null); } }
  shade(root, draw) { const st = []; root.traverse(o => { if (o.castShadow) { if (o.userData.dyn) st.push([o, 1]); else st.push([o, 0]); } }); for (const [o, d] of st) if (d) o.castShadow = false; this.fix.shadow.needsUpdate = true; draw(); for (const [o, d] of st) o.castShadow = !!d; }
  /** El mapa móvil avanza de téxel en téxel en el espacio de la luz: los bordes no tiemblan. */
  follow(x, z, yaw, ahead) {
    if (!this.dyn) return;
    const g = this.S * 2 / this.n, L = this.sun, w = this.p.set(x + Math.sin(yaw) * ahead, 0, z + Math.cos(yaw) * ahead), LR = this.dR, LU = this.dU, SUN = this.dS, r = Math.round(w.dot(LR) / g) * g, u = Math.round(w.dot(LU) / g) * g, f = Math.round(w.dot(SUN) / 8) * 8;
    L.target.position.set(0, 0, 0).addScaledVector(LR, r).addScaledVector(LU, u).addScaledVector(SUN, f); L.position.copy(L.target.position).addScaledVector(SUN, 100); L.target.updateMatrixWorld();
  }
  contact(match) {
    let i = 0; const W = match.world, G = this.gc ||= [];
    const put = (g, x, y, z, yaw, w, k, nx, ny, nz) => { if (!g || i >= this.max) return; const h = Math.max(0, y - g.y), f = k * Math.max(0, 1 - h / 7); if (f < .02) return; const gr = 1 + h * .1; this.Q.setFromUnitVectors(this.up, this.u.set(nx, ny, nz)).multiply(this.Y.setFromAxisAngle(this.up, yaw)); this.m.compose(this.p.set(x, g.y + .045, z), this.Q, this.s.set(w * gr, 1, w * gr)); this.blob.setMatrixAt(i, this.m); this.al.array[i++] = f; };
    for (const t of match.tanks) if (t.alive) { const y = t.y - t.r + .05, g = W.ground(t.x, t.z, y + .4), n = t.air < .1 ? t.gn : g ? g.s.n : this.up; put(g, t.x, y, t.z, t.yaw, 6 * t.r / 1.4, .95, n.x, n.y, n.z); if (!this.dyn) { const o = 1.15 * t.r + (g ? Math.max(0, y - g.y) : 0) * .8, q = o / SUN.y, sx = t.x - SUN.x * q, sz = t.z - SUN.z * q; put(W.ground(sx, sz, y + .4), sx, y, sz, t.yaw, 5.4 * t.r / 1.4, .9, n.x, n.y, n.z); } }
    for (const s of match.sols) if (s.alive && !s.ghost) { const y = s.y - s.r + .05, g = W.ground(s.x, s.z, y + .4), n = s.air < .1 ? s.gn : g ? g.s.n : this.up; if (n) put(g, s.x, y, s.z, s.yaw, 1.9, .95, n.x, n.y, n.z); }
    if (match.ball) { const b = match.ball, g = W.ground(b.x, b.z, b.y); /* la sombra se ensancha y aclara con la altura */ if (g && i < this.max) { const h = Math.max(0, b.y - b.r - g.y), w = b.r * (1.75 + h * .085); this.Q.identity(); this.m.compose(this.p.set(b.x, g.y + .045, b.z), this.Q, this.s.set(w, 1, w)); this.blob.setMatrixAt(i, this.m); this.al.array[i++] = Math.max(.22, 1.05 / (1 + h * .13)); if (!this.dyn) { const q = b.y - g.y, sx = b.x - SUN.x / SUN.y * q, sz = b.z - SUN.z / SUN.y * q; this.m.compose(this.p.set(sx, g.y + .045, sz), this.Q, this.s.set(b.r * 2.7, 1, b.r * 2.7)); this.blob.setMatrixAt(i, this.m); this.al.array[i++] = .9; } } }
    match.pickups.forEach((p, j) => { if (p.wait > 0) return; const c = G[j] ||= {}; if (c.m !== match || c.n !== p.n) { c.m = match; c.n = p.n; c.g = W.ground(p.x, p.z, p.y + .9); } put(c.g, p.x, p.y + .5, p.z, 0, 2.7, .6, 0, 1, 0); });
    this.blob.count = i; this.blob.instanceMatrix.needsUpdate = this.al.needsUpdate = true;
  }
}

let EXT = 100; // media anchura que cubre el mapa del suelo
/** Mapa del suelo: R = oclusión ambiental junto a muros, bajo mesetas y puentes; G y B = variación natural de color. */
export function bakeGround(map, n, tufts = []) {
  const E = EXT = map.ext || 100, k = n / (E * 2), ao = new Float32Array(n * n).fill(1), a = noiseField(n, 5, 4), b = noiseField(n, 13, 3), d = new Uint8Array(n * n * 4), P = {}, st = v => Math.max(0, Math.min(255, 128 + (v - .5) * 420));
  for (const s of map.solids) {
    if (['ring', 'rock', 'island', 'elastic', 'orbit', 'deck', 'skin', 'edge', 'chute', 'placa'].includes(s.style) || map.free && s.style === 'bridge' || s.baja) continue; const b0 = s.base || 0; const R = s.br + 6, i0 = Math.max(0, (s.x - R + E) * k | 0), i1 = Math.min(n - 1, (s.x + R + E) * k | 0), j0 = Math.max(0, (s.z - R + E) * k | 0), j1 = Math.min(n - 1, (s.z + R + E) * k | 0);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const p = probe(s, (i + .5) / k - E, (j + .5) / k - E, P), dd = Math.max(0, p.d); let o; p.bot -= b0; p.top -= b0; if (p.bot < .4) { const h = Math.min(4, p.top); if (h < .15) continue; o = .68 * Math.min(1, h / .8) * Math.exp(-dd / (.3 + h * .3)); } else o = .6 / (1 + p.bot * .09) * (p.d < 0 ? .45 + .55 * Math.min(1, -p.d / 3.2) : .45 * Math.exp(-dd / 1.6)); ao[j * n + i] *= 1 - o; }
  }
  for (const t of tufts) { const R = t.s * 1.25, i0 = Math.max(0, (t.x - R + E) * k | 0), i1 = Math.min(n - 1, (t.x + R + E) * k | 0), j0 = Math.max(0, (t.z - R + E) * k | 0), j1 = Math.min(n - 1, (t.z + R + E) * k | 0); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = Math.hypot((i + .5) / k - E - t.x, (j + .5) / k - E - t.z) / R; if (q < 1) ao[j * n + i] *= 1 - .34 * (1 - q * q); } } // sombra de contacto de cada mata, gratis al dibujar
  /* alfa = manto de arena o nieve de los estadios nuevos; se calcula a un cuarto de tamaño y se interpola: el detalle fino lo pone el shader */ let mt = null; if (map.cover) { const m = n >> 2, c = new Float32Array((m + 1) * (m + 1)); for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) c[j * (m + 1) + i] = map.cover((i / m * 2 - 1) * E, (j / m * 2 - 1) * E); mt = (i, j) => { const u = (i + .5) / 4, v = (j + .5) / 4, x = Math.min(m - 1, u | 0), y = Math.min(m - 1, v | 0), a = u - x, b = v - y, q = y * (m + 1) + x; return (c[q] * (1 - a) + c[q + 1] * a) * (1 - b) + (c[q + m + 1] * (1 - a) + c[q + m + 2] * a) * b; }; }
  for (let i = 0; i < n * n; i++) { d[i * 4] = Math.max(0, ao[i]) * 255; d[i * 4 + 1] = st(a[i]); d[i * 4 + 2] = st(b[i]); d[i * 4 + 3] = mt ? mt(i % n, i / n | 0) * 255 : 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** Material del escenario. En modo barato usa Lambert (sin reflejos especulares, que en piedra y césped mate no se ven). */
/** Reloj de las sombras de nube: lo mueve el escenario y lo comparten todos sus materiales. */
export const NUBES = { value: 0 };
let LITE = false, HI = false, LOW = false, MID = false; export const setLite = (v, id) => { LITE = v; LOW = id === 0; MID = id === 1; HI = id > 1; };
export function worldMat(o) { if (!LITE) return new THREE.MeshStandardMaterial(o); const { roughness, metalness, roughnessMap, ...r } = o; return new THREE.MeshLambertMaterial(r); }
// Luz de cielo y suelo que antes llegaba del mapa de entorno
const ENV = `\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*mix(vec3(.050,.058,.066),vec3(.062,.104,.158),.5+.5*inverseTransformDirection(normal,viewMatrix).y);`;
// Hielo: refleja el cielo, sus nubes y un brillo de sol calculados con una fórmula. No vuelve a dibujar la escena.
const ICE = `{ vec3 eV=normalize(cameraPosition-wP), eN=inverseTransformDirection(normal,viewMatrix), eR=reflect(-eV,eN); float eF=.10+.62*pow(max(1.-max(dot(eV,eN),0.),0.),3.2), eY=max(eR.y,0.);
  vec3 eS=mix(vec3(.60,.83,.96),vec3(.10,.46,.88),smoothstep(0.,.55,eY)); float eC=smoothstep(.45,.85,texture2D(bk,eR.xz/(eY+.35)*.16+wP.xz*.0016).g); eS=mix(eS,vec3(1.02,1.02,1.),eC*.65);
  outgoingLight=mix(outgoingLight,eS,eF)+vec3(1.,.93,.80)*pow(max(dot(eR,vec3(${SUN.toArray().map(v => v.toFixed(3)).join(',')})),0.),42.)*.38; }`;
/** Respuesta a la luz: brillo ancho del sol según lo pulido de la piedra, cielo reflejado de canto y hierba que se enciende a contraluz. */
const LUZ = (grass, gloss, leaf) => `{ vec3 lE=normalize(cameraPosition-wP), lN=inverseTransformDirection(normal,viewMatrix), lS=vec3(${SUN.toArray().map(v => v.toFixed(4)).join(',')}), lI=reflectedLight.directDiffuse/max(diffuseColor.rgb,vec3(.03)); float lF=pow(max(1.-max(dot(lE,lN),0.),0.),4.);
  ${grass ? 'float lB=max(dot(-lE,normalize(lS*vec3(1.,.35,1.))),0.); reflectedLight.directDiffuse+=gr*lI*diffuseColor.rgb*(lB*lB*.42*vec3(1.10,1.,.50)+lF*.16);' : ''}
  ${leaf ? 'float lB=max(dot(-lE,lS),0.); reflectedLight.directDiffuse+=lI*diffuseColor.rgb*(lB*lB*.55+.10)*vec3(1.10,1.,.42); reflectedLight.indirectDiffuse+=vec3(.42,.60,.82)*lF*.10;' : ''}${HI ? 'reflectedLight.directDiffuse*=mix(.70,1.,smoothstep(.30,.50,texture2D(bk,wP.xz*.0023+vec2(cT,cT*.55)).g)); /* sombra de nubes que cruza despacio la arena */' : ''}
  ${grass ? 'reflectedLight.directDiffuse+=gr*lI*diffuseColor.rgb*vec3(.20,.165,.02); /* sol a través de la hoja */' : ''}
  float lH=max(dot(normalize(lE+lS),lN),0.), lG=dot(diffuseColor.rgb,vec3(.33)); lH*=lH; lH*=lH; lH*=lH; reflectedLight.directDiffuse+=lI*lH*lH*${(gloss * .22).toFixed(3)}*(.35+lG)${grass ? '*(1.-gr*.75)' : ''}; reflectedLight.indirectDiffuse+=vec3(.42,.60,.82)*lF*${(gloss * .22).toFixed(3)}${grass ? '*(1.-gr*.6)' : ''}; }\n`;
/** Añade a un material la variación natural de color y, en el suelo principal, la oclusión horneada. */
export function natural(mat, tex, { ao = false, grass = 0, amt = 1, snow = false, ice = false, pitch = false, gloss = .5, leaf = false } = {}) {
  const E2 = EXT * 2; mat.onBeforeCompile = s => {
    s.uniforms.bk = { value: tex }; s.uniforms.bE = { value: E2 }; s.uniforms.cT = NUBES; if (grass) s.uniforms.tf = { value: turfTex(LITE && LOW ? 256 : 512) }; if (grass && typeof pitch === 'string') s.uniforms.sf = { value: sueloTex(pitch, LITE && LOW ? 256 : 512) }; s.vertexShader = 'varying vec3 wP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_INSTANCING\nwP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nwP=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif');
    s.fragmentShader = 'uniform sampler2D bk; uniform float bE,cT; varying vec3 wP;\n' + (grass ? turfGLSL(pitch, LOW || MID && grass === 2) : '') + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec4 nB=texture2D(bk,wP.xz/bE+.5); vec2 nV=${grass ? 'nB.gb' : 'mix(texture2D(bk,vec2(wP.x+wP.z*.7,wP.y*1.3)/61.).gb,nB.gb,.4)'}-.5; float gr=${grass === 1 ? '1.' : 'smoothstep(.01,.10,diffuseColor.g-diffuseColor.r)'};
      ${grass ? `vec2 nW=texture2D(bk,wP.zx/53.+.37).gb; float zG=smoothstep(.50,.66,nW.x+nV.y*.16);
      ${turfMap(pitch, LOW || MID && grass === 2)} vec3 tG=tC*${pitch ? '1.' : '(1.-zG*.22)*(1.+(nW.y-.5)*.24)*mix(vec3(1.),vec3(1.08,1.03,.84),smoothstep(.60,.80,nW.y)*.45)'}` : 'vec3 tG=vec3(1.)'}, tS2=vec3(1.)+${snow ? 'vec3(.05,.03,.0)*nV.x+vec3(.035)*nV.y' : 'vec3(.20,.17,.12)*nV.x+vec3(.10)*nV.y'}; ${grass ? typeof pitch === 'string' ? 'diffuseColor.rgb=tG;' : 'diffuseColor.rgb=mix(diffuseColor.rgb*tS2,tG,gr);' : `diffuseColor.rgb*=mix(vec3(1.),tS2,${amt.toFixed(2)});`}${leaf && !LOW ? `
      #ifdef USE_COLOR
      { float hj=smoothstep(0.,.10,vColor.g-vColor.r); vec2 ct=texture2D(bk,vec2((wP.x+wP.z)*.83,wP.y*.065)).gb; diffuseColor.rgb*=mix((.76+.46*ct.x)*(1.-.22*smoothstep(.58,.76,ct.y))*vec3(1.05,1.,.93),vec3(1.),hj); /* corteza: vetas a lo largo del tronco y algún nudo oscuro */ }
      #endif` : ''}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + (grass ? `\n{ vec3 gN=inverseTransformDirection(normal,viewMatrix); normal=normalize((viewMatrix*vec4(gN+vec3(tN.x,0.,-tN.y)*gr*.75${typeof pitch === 'string' ? '+vec3(tM.x,0.,-tM.y)' : ''},0.)).xyz); }` : ''))
      .replace('#include <aomap_fragment>', (LOW ? '' : LUZ(grass, gloss, leaf)) + (grass ? 'reflectedLight.directDiffuse*=mix(1.,mix(.58,1.05,tO),gr); reflectedLight.indirectDiffuse*=mix(1.,mix(.80,1.03,tO),gr);\n' : '') + (pitch ? 'reflectedLight.directDiffuse*=1.-tS*.42;\n' : '') + (ao ? '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=nB.r; reflectedLight.indirectSpecular*=nB.r; reflectedLight.directDiffuse*=mix(1.,nB.r,.5);' : '#include <aomap_fragment>'));
    if (BRILLA(pitch)) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=tE;');
    if (ice) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', ICE + '\n#include <opaque_fragment>');
    if (mat.isMeshLambertMaterial) s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', ENV + '\n#include <aomap_fragment>');
  }; mat.customProgramCacheKey = () => `nat${ao}${grass}${pitch}${gloss}${leaf}${HI}${LOW}${MID}${amt}${snow}${ice}${mat.type}`; return mat;
}
