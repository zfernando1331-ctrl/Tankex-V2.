// Cielo azul luminoso, sol y nubes suaves.
import * as THREE from 'three';
import { cloudSprite, srnd } from './tex.js';
import { GRADE } from './grade.js';
export const SUN = new THREE.Vector3(-0.62, 0.60, 0.55).normalize();
export const HORIZON = new THREE.Color('#b6dcfb');
const OUT = `\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n`;
const SKY0 = `
vec3 skyCol(vec3 d){ float h=d.y; float s=max(dot(d,SUN),0.);
  vec3 c=mix(vec3(.47,.76,.98),vec3(.085,.43,.93),smoothstep(-.02,.28,h)); c=mix(c,vec3(.014,.17,.68),smoothstep(.18,.92,h));
  c+=vec3(1.,.84,.58)*(pow(s,6.)*.13+pow(s,90.)*.45); return c; }`;
/** Tarde soleada (isla personal y arenas): azul luminoso y limpio, horizonte claro y un halo dorado solo alrededor del sol. */
export const TARDE = new THREE.Color('#e9dcc0');
const SKYT = `
vec3 skyCol(vec3 d){ float h=d.y; float s=max(dot(d,SUN),0.), az=max(dot(normalize(d.xz+1e-4),normalize(SUN.xz)),0.);
  vec3 c=mix(mix(vec3(.46,.73,.98),vec3(.92,.86,.72),az*az*az*.8),vec3(.095,.42,.94),smoothstep(-.03,.24,h)); c=mix(c,vec3(.014,.165,.66),smoothstep(.14,.90,h));
  c+=vec3(1.,.78,.46)*(pow(s,5.)*.18+pow(s,70.)*.50); return c; }`;
/** Cumbres Heladas: aire limpio y frío, horizonte casi blanco y azul intenso arriba. */
const SKYF = `
vec3 skyCol(vec3 d){ float h=d.y; float s=max(dot(d,SUN),0.);
  vec3 c=mix(vec3(.72,.86,.99),vec3(.12,.44,.93),smoothstep(-.03,.27,h)); c=mix(c,vec3(.02,.18,.66),smoothstep(.16,.92,h));
  c+=vec3(1.,.93,.82)*(pow(s,6.)*.12+pow(s,90.)*.45); return c; }`;
/** Costa Dorada: azul tropical, horizonte claro casi turquesa y, por debajo, el color del mar abierto. */
const SKYM = `
vec3 skyCol(vec3 d){ float h=d.y; float s=max(dot(d,SUN),0.), az=max(dot(normalize(d.xz+1e-4),normalize(SUN.xz)),0.);
  vec3 c=mix(mix(vec3(.52,.82,.97),vec3(.96,.88,.70),az*az*az*.7),vec3(.075,.46,.93),smoothstep(-.02,.22,h)); c=mix(c,vec3(.010,.165,.66),smoothstep(.13,.88,h));
  c+=vec3(1.,.80,.48)*(pow(s,5.)*.18+pow(s,70.)*.50); return mix(vec3(.10,.42,.68),c,smoothstep(-.010,-.001,h)); }`;
/** Cumbre Helada: aire limpio de montaña, azul hondo arriba y horizonte claro. */
const SKYA = `
vec3 skyCol(vec3 d){ float h=d.y; float s=max(dot(d,SUN),0.);
  vec3 c=mix(vec3(.62,.82,.99),vec3(.095,.41,.93),smoothstep(-.03,.25,h)); c=mix(c,vec3(.012,.145,.62),smoothstep(.14,.88,h));
  c+=vec3(1.,.90,.72)*(pow(s,6.)*.15+pow(s,90.)*.48); return c; }`;
/** Cumbres Ardientes: atardecer volcánico, del naranja del horizonte al violeta hondo de arriba. */
const SKYO = `
vec3 skyCol(vec3 d){ float h=d.y; float s=max(dot(d,SUN),0.), az=max(dot(normalize(d.xz+1e-4),normalize(SUN.xz)),0.);
  vec3 c=mix(mix(vec3(.98,.42,.24),vec3(1.15,.66,.26),az*az),vec3(.80,.24,.40),smoothstep(-.01,.20,h)); c=mix(c,vec3(.27,.15,.58),smoothstep(.12,.46,h)); c=mix(c,vec3(.045,.075,.40),smoothstep(.40,.95,h));
  c+=vec3(1.,.62,.28)*(pow(s,4.)*.26+pow(s,60.)*.55); return mix(vec3(.90,.30,.12),c,smoothstep(-.03,.004,h)); }`;
/** Archipiélago de Cristal: azul añil arriba, turquesa al medio y horizonte rosado, con velos de aurora. */
const SKYZ = `
vec3 skyCol(vec3 d){ float h=d.y; float s=max(dot(d,SUN),0.);
  vec3 c=mix(vec3(.96,.74,.92),vec3(.30,.62,.98),smoothstep(-.02,.20,h)); c=mix(c,vec3(.055,.24,.84),smoothstep(.14,.52,h)); c=mix(c,vec3(.040,.050,.46),smoothstep(.45,.98,h));
  float a=atan(d.z,d.x), v=sin(a*3.+sin(a*5.+h*4.)*.8+h*6.), w=sin(a*4.-1.3+sin(a*3.-h*5.)*.9); c+=(vec3(.05,.62,.52)*smoothstep(.35,1.,v)+vec3(.55,.16,.62)*smoothstep(.45,1.,w)*.8)*smoothstep(.18,.40,h)*(1.-smoothstep(.55,.92,h))*.42;
  c+=vec3(1.,.90,.80)*(pow(s,6.)*.15+pow(s,90.)*.48); return c; }`;
/** Cielo de tormenta de La Granja. `st` vale 0 en las demás arenas y entonces no se calcula nada. */
const STORM = `uniform float st,fl; vec3 tormenta(vec3 c,vec3 v,sampler2D n,float t){ vec2 u=v.xz/(abs(v.y)*1.1+.24); float a=t*.035+.5/(length(u)+.4), s=sin(a), k=cos(a); u=mat2(k,-s,s,k)*u; float b=texture2D(n,u*.13+t*.002).r*.62+texture2D(n,u*.34-t*.003).g*.38; vec3 g=mix(vec3(.125,.128,.140),vec3(.560,.530,.480),smoothstep(.34,.74,b)); g=mix(vec3(.440,.398,.338),g,smoothstep(.0,.24,v.y)); return mix(c,g+vec3(.5,.55,.65)*fl*smoothstep(.4,.7,b),st); }`;
export function buildSky(scene, noise, q, r = null, shared = null) {
  const g = new THREE.Group(); scene.add(g); const A = q.look === 'alpino', M = q.look === 'tropico', O = q.look === 'ocaso', Z = q.look === 'aurora', F = q.look === 'frio' || A, T = q.look === 'tarde' || F || M || O || Z, SKYC = O ? SKYO : Z ? SKYZ : A ? SKYA : M ? SKYM : F ? SKYF : T ? SKYT : SKY0, NB = 'uniform float nb; uniform vec3 nc;', NIEBLA = ' gl_FragColor.rgb=mix(gl_FragColor.rgb,nc,nb);'; /* nb = niebla del evento de invierno: el cielo se funde con ella */
  const sv = (q.sun || SUN).toArray().map(v => v.toFixed(4)).join(','), U = { t: { value: 0 }, n: { value: noise }, st: { value: 0 }, fl: { value: 0 }, nb: { value: 0 }, nc: { value: new THREE.Color('#e9eff6') } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U, defines: { SUN: `vec3(${sv})` },
    vertexShader: `varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }`,
    fragmentShader: `varying vec3 d; uniform float t; uniform sampler2D n; ${NB} ${SKYC} ${STORM}
    void main(){ vec3 v=normalize(d); vec3 c=skyCol(v);
      // nubes altas
      if(v.y>.02){ vec2 u=v.xz/(v.y+.16); float a=texture2D(n,u*.11+t*.0012).r, b=texture2D(n,u*.31-t*.002).g; float k=smoothstep(${F ? '.57,.95' : T ? '.58,.96' : '.60,.96'},a*.72+b*.36)*smoothstep(.03,.26,v.y);
        float a2=texture2D(n,u*.11+t*.0012+SUN.xz*.018).r; float lit=clamp(.62+(a-a2)*2.6,0.,1.); c=mix(c,mix(${O ? 'vec3(.62,.28,.52),vec3(1.38,.78,.46)' : Z ? 'vec3(.66,.64,.98),vec3(1.14,1.02,1.12)' : F ? 'vec3(.70,.80,.98),vec3(1.07,1.07,1.08)' : T ? 'vec3(.62,.74,.97),vec3(1.13,1.07,.97)' : 'vec3(.78,.88,.99),vec3(1.06,1.05,1.03)'},lit),k*${T ? '.70' : '.7'}); }
      float s=dot(v,SUN); c+=vec3(1.,.95,.82)*(smoothstep(.9982,.9992,s)*9.)*(1.-nb); if(st>.001) c=tormenta(c,v,n,t); gl_FragColor=vec4(c,1.); ${OUT}${NIEBLA} }` }));
  dome.renderOrder = 3; dome.frustumCulled = false; g.add(dome);
  // Mar de nubes (dos capas para dar profundidad)
  const seaU = { t: U.t, n: U.n, st: U.st, ve: { value: 1 }, nb: U.nb, nc: U.nc }; let velo = null;
  for (const [y, al, sc] of M || O ? [] /* en la costa hay agua de verdad (view/mar.js) y en el volcán, lava (view/ardiente.js) */ : q.seas > 1 ? [[-88, 0, 1], [-72, 1, 1.35]] : [[-84, 0, 1]]) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1450, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: !!al, depthWrite: !al, uniforms: seaU, defines: { SUN: `vec3(${sv})`, LAYER: al, SC: sc.toFixed(2), BASE: Z ? 'vec3(.96,.74,.92)' : F ? 'vec3(.72,.86,.99)' : T ? 'vec3(.46,.73,.98)' : 'vec3(.47,.76,.98)' },
      vertexShader: `varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
      fragmentShader: `varying vec3 w; uniform float t,ve,st; uniform sampler2D n; ${NB} ${SKYC}
      float H(vec2 p){ return texture2D(n,p*.0021*SC+t*.0009).r*.62+texture2D(n,p*.0068*SC-t*.0013).g*.28; }
      vec3 borde(vec2 d){ ${T ? 'return skyCol(normalize(vec3(d.x,-.02,d.y)));' : 'float s=max(dot(d,SUN.xz),0.); s*=s; return BASE+vec3(1.,.84,.58)*(s*s*s*.13);'} }
      void main(){ float fino=texture2D(n,w.xz*.014*SC).r*.1, h=H(w.xz)+fino, hs=H(w.xz+SUN.xz*16.)+${q.id > 1 ? 'texture2D(n,(w.xz+SUN.xz*16.)*.014*SC).r*.1' : 'fino'}; float l=clamp(.56+(h-hs)*2.6,0.,1.); 
        vec3 c=mix(${Z ? 'vec3(.44,.42,.92),vec3(1.12,1.00,1.08)' : F ? 'vec3(.40,.57,.90),vec3(1.03,1.03,1.05)' : T ? 'vec3(.36,.55,.92),vec3(1.09,1.03,.93)' : 'vec3(.28,.55,.88),vec3(1.02,.99,.94)'},clamp(l*.95+h*.4-.2,0.,1.));
        vec2 k=w.xz-cameraPosition.xz; float D=length(k); c=mix(c,borde(k/D),smoothstep(250.,1350.,D)); /* al ras del horizonte el cielo solo depende del rumbo */
        float a=1.; if(LAYER==1) a=smoothstep(.50,.74,h)*smoothstep(1300.,500.,D)*.92*ve; c=mix(c,mix(dot(c,vec3(.3,.4,.3))*vec3(.50,.465,.42)+vec3(.030,.027,.022),vec3(.440,.398,.338),smoothstep(120.,900.,D)),st); gl_FragColor=vec4(c,a); ${OUT}${NIEBLA} }` }));
    m.position.y = y; m.renderOrder = al ? -8 : 2; g.add(m); if (al) velo = m;
  }
  // Cúmulos volumétricos alrededor
  const spr = cloudSprite(), N = q.puffs, geo = new THREE.InstancedBufferGeometry(); geo.copy(new THREE.PlaneGeometry(1, .62)); geo.instanceCount = N;
  const L = Array.from({ length: N }, (_, i) => { const near = i % 4 === 0, a = srnd() * 6.283, r = near ? 172 + srnd() * 50 : 245 + srnd() * 460; return [Math.cos(a) * r, near ? -58 + srnd() * 22 : -62 + srnd() * srnd() * 170, Math.sin(a) * r, (near ? 55 : 90) + srnd() * (near ? 45 : 150)]; }).map((p, i) => T && i % 4 ? [p[0], p[1] * .8 + 62, p[2], p[3] * [1, 1.15, 1.3, 1.3][q.id]] : p) /* en Bajo las nubes no crecen: cada una son píxeles que se pintan dos veces */.map((p, i) => { if (!M && !A && !O) return p; const a = Math.atan2(p[2], p[0]), R = O ? 700 + (i * 37 % 100) * 3 : M ? 620 + (i * 37 % 100) * 3.2 : i % 4 ? 760 + (i * 37 % 100) * 2.6 : Math.hypot(p[0], p[2]); return M || O ? [Math.cos(a) * R, (O ? 95 : 46) + (i * 53 % 100) * 1.5 * (1 + (i % 3) * .5), Math.sin(a) * R, 120 + (i * 29 % 100) * 2.1] : i % 4 ? [Math.cos(a) * R, 170 + (i * 53 % 100) * 2.3, Math.sin(a) * R, 190 + (i * 29 % 100) * 2.4] : [p[0] * .82, -66 + (i * 53 % 100) * .10, p[2] * .82, p[3] * .8]; }) /* mar: cúmulos lejos, sobre el horizonte · montaña: detrás de las cumbres y, abajo, bancos entre los valles */.sort((a, b) => Math.hypot(b[0], b[2]) - Math.hypot(a[0], a[2]));
  geo.setAttribute('i', new THREE.InstancedBufferAttribute(new Float32Array(L.flat()), 4));
  const puffs = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, m: { value: spr } }, defines: { SUN: `vec3(${sv})` },
    vertexShader: `attribute vec4 i; uniform float t; varying vec2 u; varying float D; varying vec3 dir; void main(){ float a=t*.0035; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a)); vec3 p=i.xyz; p.xz=R*p.xz; u=uv; if(fract(i.x)>.5)u.x=1.-u.x; vec4 v=viewMatrix*vec4(p,1.); D=-v.z; dir=normalize(p-cameraPosition); v.xy+=position.xy*i.w; gl_Position=projectionMatrix*v; }`,
    fragmentShader: `uniform sampler2D m; uniform float st; varying vec2 u; varying float D; varying vec3 dir; ${NB} ${SKYC} void main(){ vec4 c=texture2D(m,u); float s=max(dot(dir,SUN),0.); c.rgb=c.rgb*.95+vec3(1.,.9,.7)*pow(s,6.)*.12; ${O ? 'c.rgb*=mix(vec3(.64,.32,.56),vec3(1.34,.80,.52),smoothstep(.18,.78,u.y));' : Z ? 'c.rgb*=mix(vec3(.72,.68,1.),vec3(1.10,1.01,1.08),smoothstep(.22,.74,u.y));' : F ? 'c.rgb*=mix(vec3(.76,.82,.98),vec3(1.03,1.03,1.04),smoothstep(.22,.74,u.y));' : T ? 'c.rgb*=mix(vec3(.70,.78,.98),vec3(1.08,1.03,.95),smoothstep(.22,.74,u.y));' : ''} c.rgb=mix(c.rgb,skyCol(dir),smoothstep(150.,900.,D)*.72); c.a*=smoothstep(18.,70.,D)*.94; c.rgb=mix(c.rgb,dot(c.rgb,vec3(.3,.4,.3))*vec3(.52,.49,.445),st); gl_FragColor=c; ${OUT}${NIEBLA} }` }));
  puffs.frustumCulled = false; puffs.renderOrder = 5; g.add(puffs);
  // Salvo en Ultra, el cielo se pinta una sola vez en un cubo: después cuesta una lectura por píxel en vez de cinco y dos potencias.
  // En Ultra (q.post) la corrección de color la hace el posproceso: el cubo, que ya viene corregido, se lavaría al pasar dos veces por ella
  const raw = new THREE.Mesh(dome.geometry, dome.material); let cube = shared, rt = null; if (!q.fine && !q.post && r) {
    const lado = q.id === 2 ? 1024 : 512; if (cube && cube.userData.lado !== lado) cube = null;
    if (!cube) { const P = raw.material, B = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: U, defines: P.defines, vertexShader: P.vertexShader, fragmentShader: GRADE + P.fragmentShader.replace(OUT, 'vec3 e=clamp(grade(c),0.,1.); gl_FragColor=vec4(mix(12.92*e,1.055*pow(e,vec3(1./2.4))-.055,step(.0031308,e)),1.);') }), sc = new THREE.Scene(), m = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), B), cc = new THREE.CubeCamera(.1, 20, rt = new THREE.WebGLCubeRenderTarget(lado, { depthBuffer: false })); void 0; sc.add(m); cc.update(r, sc); m.geometry.dispose(); B.dispose(); cube = rt.texture; cube.userData.lado = lado; }
    dome.material = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { m: { value: cube }, t: U.t, n: U.n, st: U.st, fl: U.fl, nb: U.nb, nc: U.nc }, vertexShader: 'varying vec3 d; void main(){ d=vec3(-position.x,position.yz); vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }', fragmentShader: `varying vec3 d; uniform samplerCube m; uniform float t; uniform sampler2D n; ${NB} ${STORM} ${GRADE} void main(){ vec3 c=textureCube(m,d).rgb; if(st>.001){ vec3 v=normalize(vec3(-d.x,d.yz)); vec3 e=clamp(grade(tormenta(vec3(0.),v,n,t)/max(st,.001)),0.,1.); e=mix(12.92*e,1.055*pow(e,vec3(1./2.4))-.055,step(.0031308,e)); c=mix(c,e,st); } gl_FragColor=vec4(mix(c,nc,nb),1.); }` });
  }
  return { U, g, spr, dome, raw, cube, rt, look: q.look || '', eco: 0, dispose() { g.removeFromParent(); g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); raw.material.dispose(); spr.dispose(); rt?.dispose(); }, update(t, cam) { if (velo) { const e = seaU.ve; e.value += ((this.eco > 1 ? 0 : 1) - e.value) * .03; velo.visible = e.value > .02; } U.t.value = t; dome.position.copy(cam.position); } };
}
/** Mapa de entorno para reflejos PBR, generado del propio cielo. */
export function envFrom(renderer, sky) {
  const s = new THREE.Scene(), d = sky.raw; d.position.set(0, 0, 0); d.scale.setScalar(.05); s.add(d);
  const fl = new THREE.Mesh(new THREE.CircleGeometry(60, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#cfe0c4' })); fl.position.y = -9; s.add(fl);
  const p = new THREE.PMREMGenerator(renderer), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; const e = p.fromScene(s, 0.02, .1, 200), r = e.texture; r.addEventListener('dispose', () => e.dispose()); /* soltar la textura suelta también su búfer */ renderer.toneMapping = tm; p.dispose(); fl.geometry.dispose(); fl.material.dispose(); return r;
}
