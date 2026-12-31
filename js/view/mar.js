// Mar de Costa Dorada: laguna turquesa sobre bancos de arena, espuma que lame las orillas, cáusticas y destellos de sol. Un solo dibujo, sin volver a pintar la escena.
// La distancia a cada orilla y la sombra de las islas se calculan una vez, al levantar el escenario, y van en una textura pequeña.
import * as THREE from 'three';
import { SUN } from './sky.js';
import { probe } from '../core/physics.js';
import { MAR, vn } from '../core/estadios.js';
import { noiseField } from './tex.js';
const v3 = v => `vec3(${v.map(x => (+x).toFixed(4)).join(',')})`, cl = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { v = cl((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
let AGUA = null; const ORILLAS = {}; // se calculan una vez por sesión
/** Superficie del agua, sin costuras: RG = pendiente de las olas, B = red de luz (cáusticas), A = espuma. */
export function aguaTex(n = 256) {
  if (AGUA) return AGUA; let k = 991; const r = () => (k = (k * 16807) % 2147483647) / 2147483647, T = Math.PI * 2, W = [], o = new Uint8Array(n * n * 4), h = new Float32Array(n * n), ce = [], G = 9, fz = noiseField(n, 16, 3); for (let i = 0; i < 26; i++) { const a = -.6 + (r() - .5) * 2.5, f = 2 + (i / 26) ** 1.4 * 15, x = Math.round(Math.cos(a) * f), y = Math.round(Math.sin(a) * f); if (x || y) W.push([x, y, r() * T, 1 / Math.hypot(x, y) ** 1.05]); }
  for (let i = 0; i < G * G; i++) ce.push([r(), r()]); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let s = 0; for (const [x, y, p, a] of W) { const c = Math.sin((x * i + y * j) / n * T + p); s += a * (1 - Math.abs(c)) * 1.3 + a * c * .5; } h[j * n + i] = s; }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = (j * n + i) * 4, dx = h[j * n + (i + 1) % n] - h[j * n + (i + n - 1) % n], dy = h[((j + 1) % n) * n + i] - h[((j + n - 1) % n) * n + i]; o[q] = cl(128 - dx * 250, 0, 255); o[q + 1] = cl(128 - dy * 250, 0, 255);
    const u = i / n * G, v = j / n * G, iu = u | 0, iv = v | 0; let a = 9, b = 9; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const c = ce[((iv + y + G) % G) * G + (iu + x + G) % G], d = Math.hypot(iu + x + c[0] - u, iv + y + c[1] - v); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    o[q + 2] = 255 * Math.pow(1 - ss(0, .34, b - a), 1.5); o[q + 3] = 255 * cl(ss(.08, .60, a) * .62 + (fz[j * n + i] - .5) * 1.5 + .12, 0, 1); }
  AGUA = new THREE.DataTexture(o, n, n); AGUA.wrapS = AGUA.wrapT = THREE.RepeatWrapping; AGUA.magFilter = THREE.LinearFilter; AGUA.minFilter = THREE.LinearMipmapLinearFilter; AGUA.generateMipmaps = true; AGUA.anisotropy = 8; AGUA.needsUpdate = true; return AGUA;
}
const E = 780, HONDO = 46; // media anchura del mapa de orillas y metros que distingue
/** islas = [{ x, z, r(ángulo) → radio de la orilla, h }]. R = metros a tierra, G = luz, B = bancos de arena. */
function orillas(map, islas, n) {
  const D = map.solids.filter(s => s.style === 'deck'), d = new Uint8Array(n * n * 4), P = {}, sx = SUN.x / SUN.y, sz = SUN.z / SUN.y;
  const N = 96, B = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = ((i + .5) / N * 2 - 1) * E, z = ((j + .5) / N * 2 - 1) * E; B[j * N + i] = vn(x * .0085 + 3, z * .0105, 7) * .62 + vn(x * .021, z * .024, 8) * .38; } // bancos de arena: son manchas grandes, basta con calcularlas en una rejilla gruesa
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = ((i + .5) / n * 2 - 1) * E, z = ((j + .5) / n * 2 - 1) * E, q = (j * n + i) * 4; let m = HONDO, l = 1;
    for (const s of D) { const R = Math.hypot(x - s.x, z - s.z) - s.br; if (R > HONDO + 4) continue; if (R < HONDO) m = Math.min(m, probe(s, x, z, P).d + (s.br > 40 ? -.4 : 1.6)); const H = s.y - MAR; if (R < H * 1.7) for (let e = 1; e < 6; e++) { const t = H * e / 5; l = Math.min(l, ss(-2.2, 1.6, probe(s, x + sx * t, z + sz * t, P).d)); } }
    for (const s of islas) { const dx = x - s.x, dz = z - s.z, R = Math.hypot(dx, dz), a = Math.atan2(dz, dx); if (R < s.R + HONDO) m = Math.min(m, (R - s.r(a)) * (s.playa || 1)); if (s.h && R < s.R + s.h * 1.7) for (let e = 1; e < 6; e++) { const t = s.h * e / 5, X = dx + sx * t, Z = dz + sz * t, k = 1 - (s.pico ?? 1) * e / 5; l = Math.min(l, ss(-4, 4, Math.hypot(X, Z) - s.r(Math.atan2(Z, X)) * .9 * k)); } }
    const u = cl((i + .5) / n * N - .5, 0, N - 1.001), v = cl((j + .5) / n * N - .5, 0, N - 1.001), iu = u | 0, iv = v | 0, fu = u - iu, fv = v - iv, o = iv * N + iu, b = (B[o] * (1 - fu) + B[o + 1] * fu) * (1 - fv) + (B[o + N] * (1 - fu) + B[o + N + 1] * fu) * fv; d[q] = cl(m / HONDO, 0, 1) * 255; d[q + 1] = l * 255; d[q + 2] = b * 255; d[q + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
export class Mar {
  constructor(G, q, map, islas) {
    this.u = { t: { value: 0 }, o: { value: ORILLAS[q.id > 1 ? 512 : 320] ||= orillas(map, islas, q.id > 1 ? 512 : 320) }, m: { value: aguaTex() } }; const hi = q.id > 1, lo = q.id === 0, S = SUN.toArray();
    const M = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: `
      varying vec3 w; uniform float t; uniform sampler2D o,m;
      void main(){ vec2 p=w.xz; vec3 V=cameraPosition-w; float D=length(V); V/=D; vec2 q=p*${(.5 / E).toFixed(7)}+.5; vec4 O=texture2D(o,q); float r=length(p*vec2(1.,1.12)), af=smoothstep(${E - 90}.,${E}.,r); float s=mix(O.r*${HONDO}.,${HONDO}.,af), sol=mix(O.g,1.,af), bk=O.b;
        ${lo ? 'vec2 pw=p;' : 'vec4 c0=texture2D(m,p*vec2(.0062,.0074)+t*.0021); vec2 pw=p+(c0.rg-.5)*17.; /* tuerce un poco el dibujo: así no se ve que se repite */'} vec4 a=texture2D(m,pw*.034+t*vec2(.011,.007)), b=texture2D(m,vec2(pw.y*.9-pw.x*.43,-pw.x*.9-pw.y*.43)*.061-t*vec2(.013,-.009)); ${lo ? 'vec4 c0=a;' : ''}
        vec2 n=(a.rg+b.rg-1.)*1.5*(.35+.65*exp(-D*.0045))+(c0.rg-.5)*${lo ? '.0' : '.9'};
        // fondo: arena clara en la orilla y en los bancos, turquesa en la laguna y azul profundo pasado el arrecife
        float h=s*.42+(bk-.42)*40.*smoothstep(2.,26.,s)+n.x*2.2; h=max(h,0.); float mar=smoothstep(380.,800.,r+(bk-.5)*260.);
        vec3 c=mix(vec3(.60,.80,.56),vec3(.10,.70,.64),smoothstep(0.,5.,h)); c=mix(c,vec3(.018,.47,.53),smoothstep(3.5,15.,h)); c=mix(c,vec3(.008,.29,.46),smoothstep(12.,30.,h)); c=mix(c,vec3(.005,.150,.36),mar*.92);
        float ca=min(a.b+.25,1.)*b.b*(1.-smoothstep(4.,20.,h))*exp(-D*.006); c+=ca*vec3(.55,.62,.42)*sol*.55*smoothstep(.2,2.5,s);
        vec3 N=normalize(vec3(n.x,1.55,n.y)); float luz=.82+.55*dot(N.xz,vec2(${S[0].toFixed(3)},${S[2].toFixed(3)})); c*=mix(vec3(.46,.60,.74),vec3(1.),sol)*luz;
        // cielo reflejado, más cuanto más de canto se mira
        float F=.03+.50*pow(max(1.-max(dot(N,V),0.),0.),4.); vec3 R=reflect(-V,N); c=mix(c,mix(vec3(.50,.78,.96),vec3(.05,.36,.86),smoothstep(0.,.55,abs(R.y))),F*(.55+.45*sol));
        float g=max(dot(R,vec3(${S.map(x => x.toFixed(4)).join(',')})),0.); c+=vec3(1.,.90,.68)*(pow(g,60.)*.55+pow(g,420.)*4.5*step(.5,sol))*sol;
        ${lo ? '' : 'c+=vec3(1.,.97,.88)*smoothstep(.80,.97,a.a*b.a*1.9)*smoothstep(1.04,1.32,n.y+a.r+.35)*sol*exp(-D*.0035)*.7; /* chispas sueltas */'}
        // espuma: la que besa la orilla, las olas que llegan en fila y la rompiente del arrecife
        float e=a.a*.55+b.a*.55, la=.9+.7*sin(t*.85+bk*14.), f=1.-smoothstep(la,la+1.1,s+(e-.55)*1.6); { float ph=s*.62+t*.55+bk*9.; float o1=smoothstep(.80,.99,sin(ph))*(1.-smoothstep(5.,13.,s)); f=max(f,o1*smoothstep(.38,.72,e)*.75); }
        { float z=abs(r+(bk-.5)*260.-455.-3.*sin(t*.4+bk*20.)); f=max(f,(1.-smoothstep(1.5,9.,z))*smoothstep(.52,.86,e+c0.a*.25)*.85*(1.-exp(-D*.004)*.3)); }
        f*=smoothstep(0.,.35,O.r*${HONDO}.); c=mix(c,vec3(.93,.97,.98)*mix(vec3(.62,.74,.88),vec3(1.),sol),clamp(f,0.,1.)*.92);
        c=mix(c,vec3(.10,.42,.68),(1.-exp(-pow(D*.00062,1.7)))*.92); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }); void hi;
    const g = new THREE.PlaneGeometry(5600, 5600, 8, 8).rotateX(-Math.PI / 2); this.m = new THREE.Mesh(g, M); this.m.position.y = MAR; this.m.renderOrder = 2; this.m.frustumCulled = false; G.add(this.m);
  }
  update(t) { this.u.t.value = t; }
}
void v3;
