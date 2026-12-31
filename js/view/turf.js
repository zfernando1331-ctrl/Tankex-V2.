// Césped: fibras finas con relieve, variación natural y, en la cancha, corte a franjas, líneas pintadas sobre la hierba,
// sombra de las redes y briznas de verdad cerca de la cámara. Todo sale de una sola textura y de fórmulas: nada se repite a la vista.
import * as THREE from 'three';
import { FIELD } from '../core/maps.js';
import { canvas, noiseField, normalFrom } from './tex.js';
import { SUN } from './sky.js';
import { sueloGLSL, mezcla } from './suelo.js';
const f = v => (+v).toFixed(4), lin = c => { const k = new THREE.Color(c); return `vec3(${f(k.r)},${f(k.g)},${f(k.b)})`; };
/** Tonos: raíz, cuerpo y punta de la hierba. */
export const LAWN = { root: '#35552a', body: '#689742', tip: '#b4cc68', wild: '#4c7a35' }; // verdes de pradera sana: fondo profundo, cuerpo vivo y punta amarillenta al sol
let T = null, TN = 0;
/** R = altura de la fibra, G = tono de cada brizna, BA = relieve. */
export function turfTex(n) {
  if (T && TN === n) return T; const S = n / 512, c = canvas(n, n), h = canvas(n, n), x = c.getContext('2d'), y = h.getContext('2d'); let k = 4711; const r = () => (k = (k * 16807) % 2147483647) / 2147483647; x.fillStyle = '#707070'; x.fillRect(0, 0, n, n); y.fillStyle = '#1c1c1c'; y.fillRect(0, 0, n, n);
  const N = 5200; for (let i = 0; i < N; i++) { const u = i / N, X = r() * n, Y = r() * n, a = r() * 6.283, l = (15 + r() * 24) * S, w = (2.3 + r() * 1.9) * S, b = (r() - .5) * .9, v = 60 + u * 150 + r() * 40 | 0, t = 40 + r() * 175 | 0, C = Math.cos(a), D = Math.sin(a); for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { const px = X + ox, py = Y + oy; if (px < -l || px > n + l || py < -l || py > n + l) continue; for (const [g, col] of [[x, t], [y, v]]) { g.fillStyle = `rgb(${col},${col},${col})`; g.beginPath(); const mx = px + C * l * .5 - D * b * l * .3, my = py + D * l * .5 + C * b * l * .3, ex = px + C * l, ey = py + D * l; g.moveTo(px - D * w * .5, py + C * w * .5); g.quadraticCurveTo(mx - D * w * .6, my + C * w * .6, ex, ey); g.quadraticCurveTo(mx + D * w * .6, my - C * w * .6, px + D * w * .5, py - C * w * .5); g.fill(); } } }
  const A = x.getImageData(0, 0, n, n).data, B = y.getImageData(0, 0, n, n).data, M = normalFrom(h, 1.15).image.getContext('2d').getImageData(0, 0, n, n).data, F = noiseField(n, 6, 4), o = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const q = i * 4; o[q] = B[q]; o[q + 1] = Math.max(0, Math.min(255, A[q] + (F[i] - .5) * 90)); o[q + 2] = M[q]; o[q + 3] = M[q + 1]; }
  T?.dispose(); T = new THREE.DataTexture(o, n, n); T.wrapS = T.wrapT = THREE.RepeatWrapping; T.magFilter = THREE.LinearFilter; T.minFilter = THREE.LinearMipmapLinearFilter; T.generateMipmaps = true; T.anisotropy = 6; T.needsUpdate = true; TN = n; return T;
}
const { L, W, R, gw, gh, gd } = FIELD, sv = SUN.toArray().map(f).join(','), TEAM = ['#2f7fd8', '#ef7a2a'];
/** Dibujo de la cancha: distancia a la línea más cercana, borde y franjas. La comparten el suelo y las briznas. */
export const FIELD_GLSL = `
float bx2(vec2 p,vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
float fEdge(vec2 q){ return bx2(q,vec2(${f(L - R)},${f(W - R)}))-${f(R)}; }
float fLine(vec2 q,float e){ vec2 p=abs(q), g=p-vec2(${f(L)},0.), s=p-vec2(${f(L - 10.5)},0.); float d=min(abs(e),max(p.x,e)), c=length(p), a=length(s); d=min(d,min(abs(c-11.27),c-.75));
  d=min(d,max(min(abs(bx2(g,vec2(15.,21.))),abs(bx2(g,vec2(6.,15.6)))),g.x)); return min(d,min(a-.2,max(abs(a-7.6),g.x+15.))); }
float fMow(float x){ float u=x/${f(L / 6)}; return clamp(sin(u*3.14159)*9.,-1.,1.); }`;
/** Color y relieve de la hierba en el punto wP. nB = variación horneada. pitch: false = arena común · true = estadio · 'arena' o 'nieve' = estadio con ese suelo alrededor. */
/** ¿Lleva el dibujo de la cancha? Los suelos de Sky Wars con nombre propio ('ceniza', 'cuarzo') no. */
const CAMPO = p => p === true || p === 'arena' || p === 'nieve';
export const turfGLSL = (pitch, lo) => `uniform sampler2D tf;\n${typeof pitch === 'string' ? 'uniform sampler2D sf;' + sueloGLSL(pitch, lo) : ''}${CAMPO(pitch) ? FIELD_GLSL + `
float rope(vec2 u){ vec2 g=abs(fract(u/.92)-.5)*.92, w=fwidth(u)+.05; vec2 k=clamp((.075-(.46-g))/w+.5,0.,1.)*min(vec2(1.),.15/w); return max(k.x,k.y); }
float netSh(vec2 q){ float s=sign(q.x), b=s*${f(L + gd)}, k=0.; vec3 S=vec3(${sv}); vec2 u=q+S.xz*${f((gh + .5) / SUN.y)}; if(u.x*s>${f(L)}&&u.x*s<${f(L + gd)}&&abs(u.y)<${f(gw + .5)}) k=max(k,.16+rope(u));
  float t=(b-q.x)/S.x; u=vec2(q.y+S.z*t,t*S.y); if(t>0.&&u.y<${f(gh + .5)}&&abs(u.x)<${f(gw + .5)}) k=max(k,.16+rope(u));
  for(int i=0;i<2;i++){ t=((i==0?-1.:1.)*${f(gw + .5)}-q.y)/S.z; u=vec2(q.x+S.x*t,t*S.y); if(t>0.&&u.y<${f(gh + .5)}&&u.x*s>${f(L)}&&u.x*s<${f(L + gd)}) k=max(k,.16+rope(u)); } return min(k,1.); }` : ''}\n`;
export const turfMap = (pitch, lo) => `${CAMPO(pitch) ? 'vec2 tQ=wP.xz;' : 'vec3 tA=abs(inverseTransformDirection(normalize(vNormal),viewMatrix)); vec2 tQ=tA.y>.52?wP.xz:tA.x>tA.z?wP.zy:wP.xy; /* en los muros la hierba cuelga; ya no se estira */'} vec4 t1=texture2D(tf,tQ/3.1); ${lo ? 'vec4 t2=t1;' : 'vec4 t2=texture2D(tf,vec2(tQ.x*.8-tQ.y*.6,tQ.x*.6+tQ.y*.8)/11.3+.31);'} float fb=t1.r*.62+t2.r*.38; vec2 tN=(t1.ba-.5)*1.5+(t2.ba-.5)*.7; float tS=0.;
  float tO=smoothstep(.05,.50,fb); /* hueco entre fibras: ahí llega menos sol y la hierba gana fondo */
  vec3 tC=mix(mix(${lin(LAWN.root)},${lin(LAWN.body)},smoothstep(.10,.48,fb)),${lin(LAWN.tip)},smoothstep(.46,.98,fb)*.72)*(.86+.28*mix(t1.g,t2.g,.5));
  tC*=mix(vec3(.85,.95,.88),vec3(1.14,1.06,.82),smoothstep(.1,.9,nV.x+.5))*(1.+nV.y*.26);
  ${CAMPO(pitch) ? `float fE=fEdge(wP.xz), fIn=1.-smoothstep(.9,2.6,fE+nV.x*1.4); vec3 eV=normalize(cameraPosition-wP); float mw=fMow(wP.x);
  tC*=mix(vec3(.80,.86,.78),vec3(1.05,1.07,1.02)*(1.+mw*(.135+.16*eV.x*(1.-eV.y))+.03*fMow(wP.z*1.27+${f(L / 12)})),fIn);
  { vec2 a=abs(wP.xz); float wr=smoothstep(.50,.80,nW.x+.16)*(exp(-length((a-vec2(${f(L - 3)},0.))*vec2(.22,.10)))*.8+exp(-length(a)*.16)*.45); tC=mix(tC,tC*vec3(1.28,1.05,.92),clamp(wr,0.,.6));
    float s=step(0.,wP.x), tm=max((1.-smoothstep(-.4,.2,bx2(a-vec2(${f(L)},0.),vec2(6.,15.6))))*step(a.x,${f(L)})*.20,smoothstep(${f(L)},${f(L + .3)},a.x)*step(a.x,${f(L + gd)})*step(a.y,${f(gw + .5)})*.42); tC=mix(tC,mix(${lin(TEAM[0])},${lin(TEAM[1])},s)*(.45+.75*fb),tm);
    float d=fLine(wP.xz,fE), w=max(fwidth(d),.02), k=clamp((.24+(fb-.5)*.10-d)/w+.5,0.,1.)*min(1.,.5/w); tC=mix(tC,vec3(.80,.82,.77)*(.80+.34*fb),k*(.80+.18*fb)); if(a.x>${f(L - 12)}) tS=netSh(wP.xz); }` : ''}${typeof pitch === 'string' ? mezcla(pitch, lo) : ''}`;

/** Briznas cortas que acompañan a la cámara: se doblan bajo los tanques y el balón, y llevan el mismo dibujo que el suelo. */
export class Lawn {
  /** ext = media anchura del mapa del suelo · suelo = 'arena' o 'nieve' si la hierba termina en él. */
  constructor(scene, q, bk, mk, ext = 100, suelo = '') {
    const S = this.S = 2.4, K = q.blades, C = this.C = q.lawnR, g = this.geo = new THREE.InstancedBufferGeometry(), p = [], a = []; let k = 77; const r = () => (k = (k * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < K; i++) { const x = r() * S, z = r() * S, d = r() * 6.283, v = r(); for (const s of [-1, 1, 0]) { p.push(x, z, d); a.push(s, s ? 0 : 1, v); } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('b', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    const M = this.M = Math.ceil((2 * C / S + 2) ** 2 * .62); this.o = new THREE.InstancedBufferAttribute(new Float32Array(M * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('o', this.o); g.instanceCount = 0;
    this.tk = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)); this.u = { tk: { value: this.tk }, wt: { value: 0 }, cc: { value: new THREE.Vector2() }, cr: { value: C } }; this.eco = 0;
    const m = this.mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = s => { Object.assign(s.uniforms, this.u, { bk: { value: bk } }); s.vertexShader = `attribute vec3 b; attribute vec2 o; uniform vec4 tk[8]; uniform float wt,cr; uniform vec2 cc; uniform sampler2D bk; varying vec3 gC;\n${FIELD_GLSL}\n` + s.vertexShader.replace('#include <begin_vertex>', `
      vec2 q=o+position.xy; float e=fEdge(q), D=length(q-cc)/cr, near=1.-smoothstep(.62,1.,D+(b.z-.5)*.3), wild=smoothstep(.9,2.6,e); float hh=(.14+.09*b.z+wild*.16)*near*(1.-.35*(1.-smoothstep(.2,.34,abs(fLine(q,e)))))*step(e,7.5); vec2 dir=vec2(cos(position.z),sin(position.z)); float mw=fMow(q.x)*(1.-wild);
      vec2 ln=vec2(mw*.55,0.)+dir*.42+vec2(sin(wt*1.7+q.x*.35+q.y*.22),cos(wt*1.3+q.y*.3))*.10; for(int i=0;i<8;i++){ vec2 v=q-tk[i].xy; float l=length(v), z=1.-smoothstep(tk[i].z*.72,tk[i].z*1.12,l); hh*=1.-z*.80*tk[i].w; ln+=v/max(l,.1)*z*1.5*tk[i].w; }
      vec2 xz=q+vec2(-dir.y,dir.x)*b.x*(.026+.012*b.z)*(1.+D*1.1)+ln*hh*b.y; vec3 transformed=vec3(xz.x,b.y*hh+.012,xz.y); vec${suelo ? 4 : 2} n1=texture2D(bk,q/${ext * 2}.+.5)${suelo ? '-vec4(0.,.5,.5,0.); n1.xy=n1.yz; float mB=smoothstep(.20,.46,n1.a+(b.z-.5)*.22); hh*=(1.-mB)*(1.+smoothstep(.02,.24,n1.a)*.55); transformed.y=b.y*hh+.012-mB*.2; transformed.xz=q+(transformed.xz-q)*(1.-mB)' : '.gb-.5'};
      float d=fLine(q,e), li=1.-smoothstep(.20,.28,d); vec2 aq=abs(q); gC=mix(mix(${lin(LAWN.root)},${lin(LAWN.body)},.72),mix(${lin(LAWN.body)},${lin(LAWN.tip)},.30+.45*b.z),b.y)*mix(vec3(.85,.95,.88),vec3(1.14,1.06,.82),smoothstep(.1,.9,n1.x+.5))*(1.+n1.y*.26)*mix(vec3(1.05,1.07,1.02)*(1.+mw*.155),vec3(.80,.86,.78),wild);
      float tm=max(step(aq.x,${f(L)})*step(${f(L - 6)},aq.x)*step(aq.y,15.6)*.20,step(${f(L)},aq.x)*step(aq.y,${f(gw + .5)})*.42); gC=mix(gC,mix(${lin(TEAM[0])},${lin(TEAM[1])},step(0.,q.x))*(.6+.5*b.y),tm); gC=mix(gC,vec3(.80,.82,.77)*(.85+.2*b.y),li);${suelo === 'nieve' ? 'gC=mix(gC,vec3(.70,.80,.93),smoothstep(.04,.34,n1.a)*b.y*.75); /* punta escarchada */' : suelo ? 'gC*=mix(vec3(1.),vec3(1.24,1.08,.80),smoothstep(.06,.36,n1.a)*(.4+.6*b.y));' : ''}`);
      s.fragmentShader = 'varying vec3 gC;\n' + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb*=gC;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); mk?.(s); }; m.customProgramCacheKey = () => 'brizna' + suelo;
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.m.receiveShadow = true; this.m.renderOrder = -4; scene.add(this.m);
  }
  update(t, cam, match) {
    const S = this.S, U = this.u.cr, C = U.value += (this.C * [1, .72, .5][this.eco] - U.value) * .02, /* encoge o crece sin saltos */ e = cam.matrixWorld.elements, fx = -e[8], fz = -e[10], l = Math.hypot(fx, fz) || 1, dx = fx / l, dz = fz / l, k = Math.min(1, (cam.zoom2 || 1) - 1), cx = cam.position.x + dx * C * (.72 + k * .5), cz = cam.position.z + dz * C * (.72 + k * .5), A = this.o.array; let n = 0; this.u.cc.value.set(cx, cz); this.u.wt.value = t; if (cam.position.y < 26) {
      const h = Math.tan(cam.fov * .00872665) * cam.aspect * 1.08, i0 = Math.floor((cx - C) / S), i1 = Math.floor((cx + C) / S), j0 = Math.floor((cz - C) / S), j1 = Math.floor((cz + C) / S); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = (i + .5) * S, z = (j + .5) * S; if (Math.hypot(x - cx, z - cz) > C + 1.7 || Math.abs(x) > 80 || Math.abs(z) > 53) continue; const X = x - cam.position.x, Z = z - cam.position.z, a = X * dx + Z * dz, b = Math.abs(X * dz - Z * dx); if (a < -1.7 || b > a * h + 3.4 || n >= this.M) continue; A[n * 2] = i * S; A[n * 2 + 1] = j * S; n++; } }
    this.geo.instanceCount = n; this.m.visible = n > 0; if (n) { this.o.clearUpdateRanges(); this.o.addUpdateRange(0, n * 2); this.o.needsUpdate = true; }
    let i = 0; for (const o of match.tanks) if (o.alive && i < 7) this.tk[i++].set(o.x, o.z, 2.35 * o.r / 1.4, Math.max(0, 1 - Math.max(0, o.y - o.r) * 1.4)); const b = match.ball; if (b) this.tk[i++].set(b.x, b.z, b.r * .55, Math.max(0, 1 - Math.max(0, b.y - b.r) * 1.6)); while (i < 8) this.tk[i++].w = 0;
  }
}

/** Redes de las porterías: malla de cuerda con caída propia que se infla cuando entra el balón. */
export class Nets {
  constructor(G, lo) {
    const c = canvas(128, 128), x = c.getContext('2d'); x.clearRect(0, 0, 128, 128); x.lineCap = 'round'; for (const [w, col] of [[15, '#8f9aa6'], [10, '#f4f6f4'], [3, '#ffffff']]) { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(-9, 64); x.quadraticCurveTo(32, 69, 64, 64); x.quadraticCurveTo(96, 59, 137, 64); x.moveTo(64, -9); x.quadraticCurveTo(59, 32, 64, 64); x.quadraticCurveTo(69, 96, 64, 137); x.stroke(); } for (const [r, col] of [[14, '#8f9aa6'], [10, '#ffffff']]) { x.fillStyle = col; x.beginPath(); x.arc(64, 64, r, 0, 7); x.fill(); }
    const t = this.t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; const P = [], U = [], N = [], I = [], w = gw + .5, H = gh + .5, st = lo ? 2.4 : 1.2, quad = (o, a, b, n) => { const la = Math.hypot(...a), lb = Math.hypot(...b), na = Math.max(2, Math.round(la / st)), nb = Math.max(2, Math.round(lb / st)), k = P.length / 3; for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) { const u = i / na, v = j / nb; P.push(...[0, 1, 2].map(q => o[q] + a[q] * u + b[q] * v)); U.push(u * Math.round(la / .92), v * Math.round(lb / .92)); const f = 16 * u * (1 - u) * v * (1 - v); N.push(n[0] * f, n[1] * f, n[2] * f); } for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const q = k + j * (na + 1) + i; I.push(q, q + 1, q + na + 1, q + 1, q + na + 2, q + na + 1); } };
    for (const s of [-1, 1]) { const X = s * L, B = s * gd; quad([X + B, 0, -w], [0, 0, 2 * w], [0, H, 0], [s, 0, 0]); quad([X, H, -w], [B, 0, 0], [0, 0, 2 * w], [0, -.55, 0]); for (const k of [-1, 1]) quad([X, 0, k * w], [B, 0, 0], [0, H, 0], [0, 0, k * .8]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('bulge', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); this.u = { hit: { value: new THREE.Vector4(0, 0, 0, 0) }, wt: { value: 0 } }; this.a = this.v = 0;
    const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: '#e9edf0' }); m.onBeforeCompile = s => { Object.assign(s.uniforms, this.u); s.vertexShader = 'attribute vec3 bulge; uniform vec4 hit; uniform float wt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec3 d=transformed-hit.xyz; float k=exp(-dot(d,d)*.022); transformed+=bulge*(.32+.07*sin(wt*1.4+position.z*.4+position.y*.3)+hit.w*k*1.9); }'); }; const o = this.m = new THREE.Mesh(g, m); o.renderOrder = 6; o.frustumCulled = false; G.add(o);
  }
  hit(x, y, z, k) { this.u.hit.value.set(x, y, z, 0); this.v += 11 * k; }
  update(t, dt, b) { this.u.wt.value = t; const h = Math.min(dt, .05) / 2; for (let i = 0; i < 2; i++) { this.v += (-this.a * 70 - this.v * 4.2) * h; this.a += this.v * h; } this.u.hit.value.w = this.a; if (!b) return; const s = Math.sign(b.x), ax = Math.abs(b.x); if (ax > L && ax < L + gd + 3 && Math.abs(b.z) < gw + 2 && b.y < gh + 1) { const v = Math.hypot(b.vx, b.vy, b.vz), to = ax > L + gd - b.r - .8 || Math.abs(b.z) > gw - b.r - .5; if (to && v > 2 && this.last !== 1) { this.hit(b.x + s * b.r, b.y, b.z, Math.min(1.5, .35 + v / 26)); } this.last = to ? 1 : 0; } else this.last = 0; }
}
