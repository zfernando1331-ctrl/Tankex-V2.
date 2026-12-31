// Arena dorada y nieve en polvo para los estadios nuevos: una textura con relieve por superficie y la fórmula que la une con el césped.
// El borde no es una línea: la hierba se deshace fibra a fibra sobre la arena, y en la nieve asoman las puntas escarchadas.
import * as THREE from 'three';
import { noiseField } from './tex.js';
const f = v => (+v).toFixed(4), lin = c => { const k = new THREE.Color(c); return `vec3(${f(k.r)},${f(k.g)},${f(k.b)})`; };
/** lo = hueco, md = cuerpo, hi = cresta · esc = metros por repetición */
export const SUELO = {
  arena: { lo: '#d3a35c', md: '#f1cd86', hi: '#fff0c2', esc: 5.4 },
  nieve: { lo: '#b0c6ee', md: '#dbe7fa', hi: '#fafcff', esc: 6.2 },
  ceniza: { lo: '#2b1a22', md: '#6d4340', hi: '#b0705a', esc: 8.6 }, // Cumbres Ardientes: costra volcánica rojiza, con grietas por donde asoma la lava
  cuarzo: { lo: '#8d9fe2', md: '#cdd8fb', hi: '#ffffff', esc: 5.2 }, // Archipiélago de Cristal: arena de cuarzo, clara y con destellos
};
const TEX = {};
/** Mosaico de celdas irregulares sin costura: distancia a la grieta más cercana (0–1) y un valor por celda. */
function celdas(n, m, w, warp) {
  const hh = (i, j, s) => { const v = Math.sin(((i % m + m) % m) * 127.1 + ((j % m + m) % m) * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); }, d = new Float32Array(n * n), id = new Float32Array(n * n), H = [0, 1, 2].map(s => Float32Array.from({ length: m * m }, (_, q) => hh(q % m, q / m | 0, s)));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * n + i, u = i / n * m + (w[q] - .5) * warp * 2, v = j / n * m + (w[((j + (n >> 1)) % n) * n + i] - .5) * warp * 2, iu = Math.floor(u), iv = Math.floor(v); let a = 9, b = 9, k = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const c = ((iv + y) % m + m) % m * m + ((iu + x) % m + m) % m, dx = iu + x + .1 + H[0][c] * .8 - u, dy = iv + y + .1 + H[1][c] * .8 - v, e = dx * dx + dy * dy; if (e < a) { b = a; a = e; k = H[2][c]; } else if (e < b) b = e; } d[q] = Math.sqrt(b) - Math.sqrt(a); id[q] = k; } return { d, id };
}
/** R = altura, G = grano, BA = relieve. Se repite sin costura. */
export function sueloTex(k, n) {
  if (TEX[k]?.n === n) return TEX[k].t; const h = new Float32Array(n * n), g = new Float32Array(n * n), a = noiseField(n, 4, 4), b = noiseField(n, 3, 2), c = noiseField(n, 40, 3), e = noiseField(n, Math.min(128, n / 2), 1), T = Math.PI * 2, s = (p, q, v) => { v = Math.max(0, Math.min(1, (v - p) / (q - p))); return v * v * (3 - 2 * v); };
  const V = k === 'ceniza' ? celdas(n, 7, a, .55) : k === 'cuarzo' ? celdas(n, 22, a, .25) : null;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * n + i; if (k === 'ceniza') { /* placas de costra separadas por grietas */ const e = s(0, .16, V.d[q]); h[q] = e * (.42 + V.id[q] * .20 + (a[q] - .5) * .42 + (c[q] - .5) * .34) ; g[q] = .5 + (c[q] - .5) * .9 + (V.id[q] - .5) * .35; }
      else if (k === 'cuarzo') { /* mosaico de granos tallados, cada uno a su altura */ h[q] = .34 + V.id[q] * .38 + (a[q] - .5) * .5 + (b[q] - .5) * .25 - (1 - s(0, .10, V.d[q])) * .10; g[q] = V.id[q] * .75 + c[q] * .25; }
      else if (k === 'arena') { // rizos que deja el viento, más marcados a ratos, y grano fino
        const w = Math.sin(T * (j / n * 9 + i / n * 2 + (a[q] - .5) * 3.4)) * .5 + .5, m = s(.36, .62, b[q]); h[q] = .30 + Math.pow(w, 1.35) * .42 * (.25 + .75 * m) + (a[q] - .5) * .55 + (c[q] - .5) * .20; g[q] = .5 + (e[q] - .5) * .8 + (c[q] - .5) * .5; }
      else { h[q] = .48 + (a[q] - .5) * 1.25 + (b[q] - .5) * .5 + (c[q] - .5) * .16; g[q] = Math.pow(e[q], 1.6) * .8 + c[q] * .3; } }
  const o = new Uint8Array(n * n * 4), K = (k === 'arena' ? 5.5 : k === 'cuarzo' ? 3.4 : 5) * n / 512, B = v => Math.max(0, Math.min(255, v * 255));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * n + i, dx = (h[j * n + (i + n - 1) % n] - h[j * n + (i + 1) % n]) * K, dy = (h[((j + n - 1) % n) * n + i] - h[((j + 1) % n) * n + i]) * K, m = 1 / Math.sqrt(dx * dx + dy * dy + 1); o[q * 4] = B(h[q]); o[q * 4 + 1] = B(g[q]); o[q * 4 + 2] = B(dx * m * .5 + .5); o[q * 4 + 3] = B(dy * m * .5 + .5); }
  TEX[k]?.t.dispose(); const t = new THREE.DataTexture(o, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 6; t.needsUpdate = true; TEX[k] = { t, n }; return t;
}
/** Color y relieve del suelo suelto en `uv` metros. Deja en `sC` el color y en `sN` el relieve. gx, gy = derivadas de uv, calculadas fuera de cualquier condición. */
/** Los suelos que brillan (lava entre la ceniza, destellos del cuarzo) dejan su luz en `tE`; la suma el material (light.js). */
export const BRILLA = k => k === 'ceniza' || k === 'cuarzo';
export const sueloGLSL = (k, lo) => { const S = SUELO[k], e = f(1 / S.esc); return `${BRILLA(k) ? '\nvec3 tE=vec3(0.); vec2 sR=vec2(0.);' : ''}
void suelo(vec2 uv,vec2 gx,vec2 gy,vec2 nv,out vec3 sC,out vec2 sN){ vec4 a=textureGrad(sf,uv*${e},gx*${e},gy*${e}); ${lo ? 'vec4 b=a;' : `mat2 R=mat2(.8,.6,-.6,.8); vec4 b=textureGrad(sf,R*uv*${f(.29 / S.esc)}+.37,R*gx*${f(.29 / S.esc)},R*gy*${f(.29 / S.esc)}); b.ba=(b.ba-.5)*R+.5;`}
  float h=a.r*.62+b.r*.38; sN=(a.ba-.5)*1.25+(b.ba-.5)*.8; sC=mix(${lin(S.lo)},${lin(S.md)},smoothstep(.12,.50,h)); sC=mix(sC,${lin(S.hi)},smoothstep(.46,.86,h)*.80);
  sC*=(.86+.28*a.g)*(1.+nv.x*${k === 'arena' ? '.26' : '.10'}+nv.y*${k === 'arena' ? '.18' : '.06'});${BRILLA(k) ? ' sR=a.rg;' : ''} }`; };
/** Añadido a turfMap: `nB.a` dice cuánto suelo suelto hay en cada punto. */
export const mezcla = (k, lo) => `
  float kB=smoothstep(.36,.60,nB.a+(t1.r-.5)*.36+(t2.g-.5)*.18); vec2 tM=vec2(0.);
  { vec3 fA=abs(inverseTransformDirection(normalize(vNormal),viewMatrix)); vec2 fU=fA.y>.52?wP.xz:fA.x>fA.z?wP.zy:wP.xy, gX=dFdx(fU), gY=dFdy(fU); vec3 sC; vec2 sN;
  ${k === 'nieve' ? `float fR=smoothstep(.06,.40,nB.a)*(1.-kB); tC=mix(tC,vec3(.62,.74,.90)*(.55+.6*fb),fR*smoothstep(.34,.80,fb)*.62); /* escarcha en las puntas */` : k === 'ceniza' ? `tC*=vec3(1.12,1.02,.66); tC=mix(tC,tC*vec3(1.45,.92,.42),smoothstep(.10,.44,nB.a)*.85); /* musgo dorado, tostado junto a la ceniza */` : k === 'cuarzo' ? `tC*=vec3(.74,1.05,.98); tC=mix(tC,tC*vec3(.58,1.10,1.55),smoothstep(.08,.44,nB.a)*.85); /* pradera fresca, turquesa junto al cuarzo */` : `tC=mix(tC,tC*vec3(1.16,1.04,.80),smoothstep(.08,.42,nB.a)*.7); /* hierba de playa: más seca junto a la arena */`}
  if(kB>.004){ suelo(fU,gX,gY,nV,sC,sN); tC=mix(tC,sC,kB); tM=sN*kB; tO=mix(tO,1.,kB);${k === 'ceniza' ? ` { float gl=smoothstep(.50,.64,nW.x+nV.y*.35)*kB*(.80+.28*sin(cT*1050.+nV.x*18.)); tE=(vec3(2.6,.62,.07)*smoothstep(.17,.02,sR.x)+vec3(.62,.10,.012)*smoothstep(.62,.05,sR.x)*.55)*gl; }` : k === 'cuarzo' ? ` { vec3 eD=normalize(cameraPosition-wP); tE=vec3(.75,.92,1.)*smoothstep(.93,1.,fract(sR.y*5.3+dot(eD,vec3(2.1,1.3,1.7))))*kB*.55; }` : ''} }
  tC*=1.-.20*smoothstep(0.,.5,kB)*(1.-smoothstep(.5,1.,kB)); } /* sombra finísima donde la hierba monta sobre el suelo */
  gr=1.-kB;`;
/** Terreno decorativo (islas lejanas y montañas): mezcla suelo suelto, hierba o bosque y roca según el atributo `spl` = [suelo, roca, oclusión, sol].
 *  La roca se dibuja desde el lado que mira cada cara, así no se estira en las paredes. `spl.w` es la sombra que unas laderas echan sobre otras, calculada una sola vez. */
export function terreno(k, mat, u, { lo, nubes = 0 } = {}) {
  const nieve = k === 'nieve', ROCA = nieve ? ['#4c5470', '#7f86a0', '#b5bacb'] : ['#a07c56', '#d9b27a', '#f3dba6']; mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = 'attribute vec4 spl; varying vec4 vS; varying vec3 wP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvS=spl; wP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = `uniform sampler2D bk,sf,tf,rk,rn; varying vec4 vS; varying vec3 wP; vec3 tR=vec3(0.);${sueloGLSL(k, !!lo || nieve)}\n` + s.fragmentShader.replace('#include <map_fragment>', `
      vec3 wN=inverseTransformDirection(normalize(vNormal),viewMatrix), fA=abs(wN); int ej=fA.y>.66?0:fA.x>fA.z?1:2; vec2 fU=ej==0?wP.xz:ej==1?wP.zy:wP.xy; vec2 gX=dFdx(fU), gY=dFdy(fU); if(dot(gX,gX)+dot(gY,gY)>400.){ gX=vec2(0.); gY=vec2(0.); }
      vec2 nV=texture2D(bk,wP.xz/${nieve ? '236.' : '97.'}).gb-.5; float eR=${nieve ? '1./42.' : '1./15.'}; float r1=textureGrad(rk,fU*eR,gX*eR,gY*eR).r, rh=clamp((r1-.52)*3.1,0.,1.);
      ${nieve ? 'float kR=1.-smoothstep(.56,.79,wN.y+(rh-.5)*.27+nV.x*.34+vS.x);' : 'float kR=smoothstep(.40,.62,vS.y+(rh-.5)*.30);'} vec3 cR=vec3(0.), sC=vec3(0.); vec2 sN=vec2(0.), wX=dFdx(wP.xz), wY=dFdy(wP.xz); /* cada pieza solo se calcula donde se ve: las derivadas ya van hechas */
      if(kR>.004){ ${lo ? '' : 'rh=clamp((r1*.55+textureGrad(rk,fU.yx*eR*.27+.3,gX.yx*eR*.27,gY.yx*eR*.27).r*.45-.52)*3.1,0.,1.);'} cR=mix(${lin(ROCA[0])},${lin(ROCA[1])},smoothstep(${nieve ? '-.45,.62' : '.05,.60'},rh)); cR=mix(cR,${lin(ROCA[2])},smoothstep(.60,1.,rh)*.7)*(1.+nV.y*.30); ${lo ? '' : 'vec2 q2=textureGrad(rn,fU*eR,gX*eR,gY*eR).rg-.5; tR=ej==0?vec3(q2.x,0.,-q2.y):ej==1?vec3(0.,q2.y,q2.x):vec3(q2.x,q2.y,0.);'} }
      ${nieve ? `if(kR<.996) suelo(wP.xz*.30,wX*.30,wY*.30,nV,sC,sN); vec3 cB=mix(vec3(.055,.12,.11),vec3(.14,.24,.19),smoothstep(.2,.8,rh)); float kB=smoothstep(.40,.75,vS.y+(rh-.5)*.7)*(1.-kR*.6)*.72;
      sC*=mix(vec3(1.),vec3(.88,.94,1.03),.5-wN.y*.5); diffuseColor.rgb=mix(mix(sC,cR,kR),cB,kB); tR*=kR*1.6; tR+=vec3(sN.x,0.,-sN.y)*(1.-kR)*.55; float niebla=smoothstep(-34.,-70.,wP.y+nV.x*16.);`
      : `float fb=textureGrad(tf,wP.xz/5.2,wX/5.2,wY/5.2).r, kA=smoothstep(.36,.62,vS.x+nV.x*.5+(fb-.5)*.4); vec2 nX=texture2D(bk,wP.zx/31.+.2).gb; vec3 cB=mix(vec3(.030,.115,.026),vec3(.20,.42,.070),smoothstep(.10,.74,fb*.6+nX.x*.45))*(1.+nV.y*.6)*mix(vec3(.80,.96,.88),vec3(1.22,1.06,.76),nV.x+.5);
      if(kA>.004){ suelo(wP.xz*.55,wX*.55,wY*.55,nV,sC,sN); sC=mix(sC*vec3(.70,.66,.62),sC*1.06,smoothstep(.05,.75,wP.y+16.4+nV.x*.5)); } /* arena mojada al borde del agua */ diffuseColor.rgb=mix(mix(cB,sC,kA),cR*mix(vec3(.55,.52,.50),vec3(1.),smoothstep(.5,4.,wP.y+16.4)),kR); tR*=kR*1.4;`}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(wN+tR,0.)).xyz);')
      .replace('#include <aomap_fragment>', `{ float cl=${nubes ? 'mix(.74,1.,smoothstep(.30,.50,texture2D(bk,wP.xz*.0023+vec2(cT,cT*.55)).g))' : '1.'}; reflectedLight.directDiffuse*=vS.w*cl; reflectedLight.indirectDiffuse+=diffuseColor.rgb*mix(vec3(.050,.058,.066),vec3(.062,.104,.158),.5+.5*wN.y); reflectedLight.indirectDiffuse*=vS.z; }\n#include <aomap_fragment>`);
    if (nubes) s.fragmentShader = 'uniform float cT;\n' + s.fragmentShader; if (nieve) s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', '#include <fog_fragment>').replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,vec3(.86,.93,1.04),niebla*.94); /* el pie de la montaña se pierde en el mar de nubes */\n#include <opaque_fragment>');
  }; mat.customProgramCacheKey = () => 'terreno' + k + !!lo + nubes + mat.type; return mat;
}
