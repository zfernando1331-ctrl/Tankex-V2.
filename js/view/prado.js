// Prado de las arenas: briznas de verdad alrededor de la cámara, sobre cualquier terreno con hierba.
// Al levantar el escenario se «fotografía» una sola vez desde arriba: de ahí salen la altura del suelo y dónde hay césped (R = césped, GB = altura).
// Después cada brizna se coloca sola en la tarjeta gráfica: sigue rampas e islas, no pisa caminos ni piedra, se mece con el viento y se dobla bajo los tanques.
// La CPU solo decide qué parcelas quedan delante de la cámara; nada de físicas ni de hojas animadas una a una.
import * as THREE from 'three';
import { LAWN } from './turf.js';
import { NUBES } from './light.js';
const f = v => (+v).toFixed(4), lin = c => { const k = new THREE.Color(c); return `vec3(${f(k.r)},${f(k.g)},${f(k.b)})`; };
const Y0 = 64, YR = 128; // alturas que caben: de −64 a +64 m, en pasos de 2 mm

/** Foto cenital del escenario → { tex, n, E, d }. No toca los materiales de verdad: los cambia un instante y los devuelve. Árboles, matas y flores no salen: bajo ellos también crece la hierba. */
function foto(r, G, map, n) {
  const E = map.ext || 100, cam = new THREE.OrthographicCamera(-E, E, E, -E, 1, 300); cam.position.set(0, 150, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const VS = `varying float vY; varying vec3 vN; varying vec2 vU; void main(){ vU=uv; vec4 p=vec4(position,1.); vec3 nn=normal;
#ifdef USE_INSTANCING
p=instanceMatrix*p; nn=mat3(instanceMatrix)*nn;
#endif
vec4 w=modelMatrix*p; vY=w.y; vN=normalize(mat3(modelMatrix)*nn); gl_Position=projectionMatrix*viewMatrix*w; }`,
    OUT = `float h=clamp((vY+${Y0}.)/${YR}.,0.,1.)*65535., hb=floor(h/256.); gl_FragColor=vec4(k,hb/255.,(h-hb*256.)/255.,1.);`,
    mk = (body, u = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: `varying float vY; varying vec3 vN; varying vec2 vU; uniform sampler2D map; void main(){ float k=0.; ${body} ${OUT} }`, side: THREE.DoubleSide }),
    no = mk(''), si = mk('k=smoothstep(.80,.93,vN.y);'), ring = new Map(), camino = new Map(), keep = [], hide = [];
  const de = (M, t, body, extra) => { let m = M.get(t); if (!m) { m = mk(body, { map: { value: t } }); Object.assign(m, extra); M.set(t, m); } return m; };
  // 1.ª pasada: todo lo que pisa el suelo. 2.ª: solo los caminos de tierra, que van pintados encima con borde deshilachado
  const tierra = [], rt = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }), px = [new Uint8Array(n * n * 4), new Uint8Array(n * n * 4)];
  G.traverse(o => {
    if (!o.isMesh || !o.visible) return; const k = o.userData.k; if (o.userData.flora || k === 'ao' || o.material.transparent && k !== 'tierra') { hide.push(o); o.visible = false; return; }
    keep.push([o, o.material]); if (k === 'tierra') { tierra.push(o); o.material = o.material.map ? de(camino, o.material.map, 'k=texture2D(map,vU).a;') : no; o.visible = false; return; }
    o.material = k === 'ring' && o.material.map ? de(ring, o.material.map, 'vec3 c=texture2D(map,vU).rgb; k=smoothstep(.01,.10,c.g-c.r)*smoothstep(.80,.93,vN.y);') : k === 'grass' || k === 'top' ? si : no;
  });
  const old = { rt: r.getRenderTarget(), col: r.getClearColor(new THREE.Color()), a: r.getClearAlpha(), auto: r.shadowMap.autoUpdate, vp: r.getViewport(new THREE.Vector4()) }; r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.setClearColor(0, 0);
  r.clear(); r.render(G, cam); r.readRenderTargetPixels(rt, 0, 0, n, n, px[0]);
  for (const [o] of keep) o.visible = false; for (const o of tierra) o.visible = true; r.clear(); if (tierra.length) { r.render(G, cam); r.readRenderTargetPixels(rt, 0, 0, n, n, px[1]); }
  for (const [o, m] of keep) { o.material = m; o.visible = true; } for (const o of hide) o.visible = true; r.setRenderTarget(old.rt); r.setClearColor(old.col, old.a); r.shadowMap.autoUpdate = old.auto; r.setViewport(old.vp); rt.dispose(); for (const m of [no, si, ...ring.values(), ...camino.values()]) m.dispose();
  // Junta las dos fotos y gira las filas: en la textura, v crece con z igual que en el mapa del suelo
  const d = new Uint8Array(n * n * 4), A = px[0], B = px[1]; for (let j = 0; j < n; j++) { const s = (n - 1 - j) * n * 4, t = j * n * 4; for (let i = 0; i < n * 4; i += 4) { d[t + i] = A[s + i] * (255 - (tierra.length ? Math.min(255, B[s + i] * 1.6) : 0)) / 255; d[t + i + 1] = A[s + i + 1]; d[t + i + 2] = A[s + i + 2]; d[t + i + 3] = 255; } }
  const tex = new THREE.DataTexture(d, n, n); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  return { tex, n, E, d };
}

export class Prado {
  /** bk = mapa del suelo (misma variación de color que el césped pintado) · wind = reloj del viento que ya usan los árboles. */
  constructor(scene, q, bk, r, G, map, wind) {
    const F = this.F = foto(r, G, map, q.id > 1 ? 1024 : 768), S = this.S = 2.4, K = q.blades, C = this.C = q.lawnR, E = this.E = F.E, g = this.geo = new THREE.InstancedBufferGeometry(), p = [], a = []; let k = 91; const rn = () => (k = (k * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < K; i++) { const x = rn() * S, z = rn() * S, d = rn() * 6.283, v = rn(); for (const s of [-1, 1, 0]) { p.push(x, z, d); a.push(s, s ? 0 : 1, v); } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('b', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    const M = this.M = Math.ceil((2 * C / S + 2) ** 2 * .62); this.o = new THREE.InstancedBufferAttribute(new Float32Array(M * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('o', this.o); g.instanceCount = 0;
    // Parcelas con algo de hierba: las que caen en el vacío, en la piedra o en un camino ni se mandan a dibujar
    { const N = this.N = Math.ceil(2 * E / S), H = this.H = new Uint8Array(N * N), n = F.n, d = F.d, st = Math.max(1, Math.round(n / (2 * E) * .6)); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x0 = Math.floor(i * S / (2 * E) * n), x1 = Math.min(n - 1, Math.ceil((i + 1) * S / (2 * E) * n)), z0 = Math.floor(j * S / (2 * E) * n), z1 = Math.min(n - 1, Math.ceil((j + 1) * S / (2 * E) * n)); let c = 0; for (let z = z0; z <= z1 && !c; z += st) for (let x = x0; x <= x1; x += st) if (d[(z * n + x) * 4] > 150) { c = 1; break; } if (c && map.cover && map.cover((i + .5) * S - E, (j + .5) * S - E) > .97 && map.cover(i * S - E, j * S - E) > .9 && map.cover((i + 1) * S - E, (j + 1) * S - E) > .9) c = 0; /* todo ceniza o cuarzo */ H[j * N + i] = c; } F.d = null; }
    this.tk = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)); this.u = { tk: { value: this.tk }, wt: wind, cc: { value: new THREE.Vector2() }, cr: { value: C }, hm: { value: F.tex }, hE: { value: new THREE.Vector2(2 * E, F.n) }, bk: { value: bk }, cT: NUBES }; this.eco = 0;
    const hi = q.id > 1, manto = !!map.cover, tono = { ardiente: ['1.12,1.02,.66', '1.45,.92,.42'], cristal: ['.74,1.05,.98', '.58,1.10,1.55'], fortaleza: ['.52,.86,3.4', '.52,.95,4.6'] }[map.theme], m = this.mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u); s.vertexShader = `attribute vec3 b; attribute vec2 o; uniform vec4 tk[8]; uniform float wt,cr,cT; uniform vec2 cc,hE; uniform sampler2D bk; uniform highp sampler2D hm; varying vec3 gC,gW;
vec2 hTap(ivec2 t){ vec4 s=texelFetch(hm,clamp(t,ivec2(0),ivec2(int(hE.y)-1)),0); return vec2((s.g*65280.+s.b*255.)/65535.*${YR}.-${Y0}.,s.r); }\n` + s.vertexShader.replace('#include <begin_vertex>', `
      vec2 q=o+position.xy; float D=length(q-cc)/cr, near=1.-smoothstep(.62,1.,D+(b.z-.5)*.3); vec3 transformed=vec3(0.,-90.,0.); gW=transformed; gC=vec3(0.);
      if(near>.02){ vec2 hT=hTap(ivec2(floor((q/hE.x+.5)*hE.y))); float H=hT.x, Mk=hT.y; /* un solo punto, el más cercano: en suelo llano es exacto y en un escalón nunca queda a media altura */
      vec4 nB=texture2D(bk,q/hE.x+.5); vec2 n1=nB.gb-.5, nW=texture2D(bk,q.yx/53.+.37).gb; float mata=smoothstep(.40,.74,nW.x+(b.z-.5)*.25);
      float hh=(.17+.13*b.z+.19*mata)*near*smoothstep(.55,.95,Mk)${manto ? '*(1.-smoothstep(.30,.50,nB.a+(b.z-.5)*.16))' : ''}; vec2 dir=vec2(cos(position.z),sin(position.z)); float rf=sin(dot(q,vec2(.115,.07))-wt*1.15)*.5+.5; /* ráfaga que cruza el prado */
      vec2 ln=dir*(.30+.22*b.z)+vec2(sin(wt*1.7+q.x*.35+q.y*.22),cos(wt*1.3+q.y*.3))*.11+vec2(.86,.5)*rf*rf*.24; for(int i=0;i<8;i++) if(tk[i].w>0.){ vec2 v=q-tk[i].xy; float l=length(v), z=1.-smoothstep(tk[i].z*.72,tk[i].z*1.12,l); hh*=1.-z*.82*tk[i].w; ln+=v/max(l,.1)*z*1.5*tk[i].w; }
      if(hh>.012){ vec2 xz=q+vec2(-dir.y,dir.x)*b.x*(.042+.022*b.z)*(1.+D*1.1)+ln*hh*b.y; transformed=vec3(xz.x,H+b.y*hh+.012,xz.y); gW=transformed;
      float zG=smoothstep(.50,.66,nW.x+n1.y*.16); gC=mix(mix(${lin(LAWN.root)},${lin(LAWN.body)},.42),mix(${lin(LAWN.body)},${lin(LAWN.tip)},.42+.50*b.z),b.y)*mix(vec3(.85,.95,.88),vec3(1.14,1.06,.82),smoothstep(.1,.9,n1.x+.5))*(1.+n1.y*.26)*(1.-zG*.22)*(1.+(nW.y-.5)*.24)*mix(vec3(1.),vec3(1.08,1.03,.84),smoothstep(.60,.80,nW.y)*.45)*mix(1.,nB.r,.7*(1.-b.y*.6));
      ${tono ? `gC*=vec3(${tono[0]})*mix(vec3(1.),vec3(${tono[1]}),smoothstep(.10,.44,nB.a)*.85);` : ''} ${hi ? 'gC*=mix(.76,1.,smoothstep(.30,.50,texture2D(bk,q*.0023+vec2(cT,cT*.55)).g)); /* la misma sombra de nubes que cruza el suelo */' : ''} } }`);
      s.fragmentShader = 'varying vec3 gC,gW;\n' + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb*=gC;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
        .replace('#include <aomap_fragment>', `{ vec3 lE=normalize(cameraPosition-gW); float lB=max(dot(-lE,vec3(${new THREE.Vector3(-0.62, 0, 0.55).normalize().toArray().map(f).join(',')})),0.); reflectedLight.directDiffuse*=1.+vec3(.16,.15,.03)+lB*lB*vec3(.34,.34,.14); /* el sol atraviesa la hoja: mirando hacia él, la hierba se enciende */
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.062,.104,.158); }\n#include <aomap_fragment>`);
    }; m.customProgramCacheKey = () => 'prado' + (hi ? 'N' : '') + (tono ? map.theme : '');
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.m.receiveShadow = true; this.m.renderOrder = -4; scene.add(this.m);
  }
  update(t, cam, match) {
    const S = this.S, U = this.u.cr, C = U.value += (this.C * [1, .72, .5][this.eco] - U.value) * .02, /* encoge o crece sin saltos */ e = cam.matrixWorld.elements, fx = -e[8], fz = -e[10], l = Math.hypot(fx, fz) || 1, dx = fx / l, dz = fz / l, k = Math.min(1, (cam.zoom2 || 1) - 1), cx = cam.position.x + dx * C * (.72 + k * .5), cz = cam.position.z + dz * C * (.72 + k * .5), A = this.o.array, E = this.E, N = this.N, H = this.H; let n = 0; this.u.cc.value.set(cx, cz);
    const h = Math.tan(cam.fov * .00872665) * cam.aspect * 1.08, i0 = Math.floor((cx - C) / S), i1 = Math.floor((cx + C) / S), j0 = Math.floor((cz - C) / S), j1 = Math.floor((cz + C) / S); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const gi = Math.floor((i * S + E) / S), gj = Math.floor((j * S + E) / S); if (gi < 0 || gj < 0 || gi >= N || gj >= N || !(H[gj * N + gi] | H[gj * N + Math.min(N - 1, gi + 1)] | H[Math.min(N - 1, gj + 1) * N + gi] | H[Math.min(N - 1, gj + 1) * N + Math.min(N - 1, gi + 1)])) continue; const x = (i + .5) * S, z = (j + .5) * S; if (Math.hypot(x - cx, z - cz) > C + 1.7) continue; const X = x - cam.position.x, Z = z - cam.position.z, a = X * dx + Z * dz, b = Math.abs(X * dz - Z * dx); if (a < -1.7 || b > a * h + 3.4 || n >= this.M) continue; A[n * 2] = i * S; A[n * 2 + 1] = j * S; n++; }
    this.geo.instanceCount = n; this.m.visible = n > 0; if (n) { this.o.clearUpdateRanges(); this.o.addUpdateRange(0, n * 2); this.o.needsUpdate = true; }
    let i = 0; for (const o of match.foot ? match.sols : match.tanks) if (o.alive && i < 8 && !(match.foot && Math.hypot(o.x - cam.position.x, o.z - cam.position.z) > 16)) this.tk[i++].set(o.x, o.z, 2.35 * o.r / 1.4, Math.max(0, 1 - Math.max(0, (o.air || 0) - .06) * 5)); /* en el aire deja de aplastar la hierba */ while (i < 8) this.tk[i++].w = 0; void t;
  }
}
