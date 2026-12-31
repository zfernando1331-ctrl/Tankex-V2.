// Tormenta de niebla de Cumbres Heladas. Todo es barato a propósito: niebla de distancia (la misma fórmula de siempre, más cerrada), el cielo que se funde con ella,
// el sol que se apaga y los faros de los tanques como brillos pintados (un solo dibujo para todos, sin luces reales ni sombras nuevas).
// La distancia a la que se ve es idéntica en todos los niveles gráficos: con la calidad solo cambian los jirones decorativos.
import * as THREE from 'three';
const V3 = THREE.Vector3, COL = new THREE.Color('#d2dae6'), SOL = new THREE.Color('#e9eef6'), CIELO = new THREE.Color('#dfe7f2'), SUELO = new THREE.Color('#c9d2e0'), MAX = 8, PER = 5;
/** Cuánto cierra la niebla: a 14 m se pierde la mitad y a unos 30 m ya no se distingue un tanque. */
export const DENSA = .066;
export class MistView {
  constructor(scene, q, noise, light, sky) {
    this.scene = scene; this.sky = sky; this.direct = !!q.direct; this.light = light; this.fog = scene.fog; this.key = light.dyn ? light.sun : light.fix; this.k = -1;
    this.b = { near: this.fog.near, far: this.fog.far, col: this.fog.color.clone(), ki: this.key.intensity, kc: this.key.color.clone(), hi: light.hemi.intensity, hc: light.hemi.color.clone(), hg: light.hemi.groundColor.clone(), env: scene.environmentIntensity };
    // Faros: por tanque, dos destellos, un charco de luz en el suelo y dos haces cortos. a = origen y tipo; b = rumbo e intensidad; c = «arriba» del tanque
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const N = MAX * PER;
    this.A = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); this.B = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); this.C = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('a', this.A); g.setAttribute('b', this.B); g.setAttribute('c', this.C); g.instanceCount = 0;
    this.u = { k: { value: 0 } }; this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: this.u, /* color ya multiplicado por su opacidad: sobre la niebla clara el faro tiñe de cálido en vez de quemarse en blanco */ polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: `attribute vec4 a,b; attribute vec3 c; uniform float k; varying vec2 u; varying float al,ty;
        void main(){ u=position.xy; ty=a.w; vec3 f=b.xyz, p=a.xyz; float D=distance(cameraPosition,a.xyz);
          if(a.w<.5){ vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*(.62+D*.022); gl_Position=projectionMatrix*v; }
          else if(a.w<1.5){ vec3 r=normalize(cross(c,f)); p+=f*(position.y*5.2+4.6)+r*position.x*3.9+c*.10; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }
          else { vec3 e=normalize(cameraPosition-p), s=normalize(cross(f,e)); float t=position.y*.5+.5; p+=f*t*7.5+s*position.x*mix(.30,1.9,t); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }
          al=b.w*k*(1.-smoothstep(34.,58.,D)); /* un faro se adivina algo antes que el tanque que lo lleva; igual en todos los dispositivos */ }`,
      fragmentShader: `varying vec2 u; varying float al,ty; void main(){ float r=dot(u,u), v;
          if(ty<.5) v=exp(-r*7.)*1.25+exp(-r*2.2)*.42*(1.-r);
          else if(ty<1.5){ float t=u.y*.5+.5; v=(1.-smoothstep(.20,1.,r))*mix(.85,.34,t)*smoothstep(0.,.16,t); }
          else { float t=u.y*.5+.5, x=1.-abs(u.x); v=x*x*(1.-t)*(1.-t)*.42*smoothstep(0.,.08,t); }
          v=clamp(v*al,0.,1.); gl_FragColor=vec4(mix(vec3(1.,.80,.42),vec3(1.,.97,.86),v*v)*v,v*.82); }` })); this.m.frustumCulled = false; this.m.renderOrder = 8; this.m.visible = false; scene.add(this.m);
    // Jirones: unos pocos velos grandes que derivan despacio alrededor de la cámara. Solo adornan (no en Bajo) y son tan tenues que no cambian lo que se alcanza a ver
    const n = [0, 4, 7, 9][q.id]; this.w = null; if (n) { const w = new THREE.InstancedBufferGeometry(); w.setAttribute('position', g.attributes.position); w.setIndex(g.index); w.setAttribute('s', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1), 4)); w.instanceCount = n;
      this.uw = { k: this.u.k, t: { value: 0 }, n: { value: noise }, cc: { value: new V3() } }; this.w = new THREE.Mesh(w, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.uw,
        vertexShader: `attribute vec4 s; uniform float t; uniform vec3 cc; varying vec2 u; varying float a; varying vec2 q; const float B=70.;
          void main(){ vec3 p=vec3(s.x*B+t*(1.3+s.w),2.+s.y*7.,s.z*B+t*.5); p.xz=mod(p.xz-cc.xz+B*.5,B)-B*.5+cc.xz; vec4 v=viewMatrix*vec4(p,1.); float d=-v.z; u=position.xy; q=position.xy*.5+s.xy*3.+t*.012; a=smoothstep(9.,20.,d)*(1.-smoothstep(B*.30,B*.48,d)); v.xy+=position.xy*vec2(15.,6.5)*(.8+s.w*.5); gl_Position=projectionMatrix*v; }`,
        fragmentShader: `uniform float k; uniform sampler2D n; varying vec2 u; varying float a; varying vec2 q; void main(){ float m=(1.-smoothstep(.2,1.,dot(u,u)))*smoothstep(.30,.72,texture2D(n,q*.35).r); gl_FragColor=vec4(.93,.95,.98,m*a*k*.20); }` })); this.w.frustumCulled = false; this.w.renderOrder = 7; this.w.visible = false; scene.add(this.w); }
    this.p = new V3(); this.f = new V3(); this.up = new V3(); this.o = new V3();
  }
  /** k: 0 = despejado, 1 = niebla cerrada. `tanks` = vistas de los tanques (para sus faros). */
  update(T, k, tanks, cam) {
    const b = this.b, F = this.fog, L = this.light, on = k > .002; if (k !== this.k) { this.k = k; const e = k * k * (3 - 2 * k);
      F.near = b.near + (DENSA * (this.direct ? 1 : .86) - b.near) * e; /* en Ultra la mezcla se hace antes de la corrección de color y cierra algo más: se compensa para que todos vean lo mismo */ F.far = b.far + (1 - b.far) * e; F.color.copy(b.col).lerp(COL, Math.min(1, k * 1.5)); this.sky.U.nb.value = Math.min(1, k * 1.7); this.sky.U.nc.value.copy(F.color); if (this.direct) this.sky.U.nc.value.convertLinearToSRGB(); /* el cielo ya sale en color de pantalla: la niebla se le mezcla en el mismo espacio que al terreno */
      this.key.intensity = b.ki * (1 - .60 * e); this.key.color.copy(b.kc).lerp(SOL, e); L.hemi.intensity = b.hi * (1 - .26 * e); L.hemi.color.copy(b.hc).lerp(CIELO, e); L.hemi.groundColor.copy(b.hg).lerp(SUELO, e); this.scene.environmentIntensity = b.env * (1 - .4 * e); this.u.k.value = e; L.blob.material.uniforms.nk.value = k > .002 ? F.near : 0; }
    this.m.visible = on; if (this.w) { this.w.visible = on; if (on) { this.uw.t.value = T; this.uw.cc.value.copy(cam.position); } } if (!on) return 0;
    const A = this.A.array, B = this.B.array, C = this.C.array; let n = 0; const put = (ty, p, f, u, s) => { A[n * 4] = p.x; A[n * 4 + 1] = p.y; A[n * 4 + 2] = p.z; A[n * 4 + 3] = ty; B[n * 4] = f.x; B[n * 4 + 1] = f.y; B[n * 4 + 2] = f.z; B[n * 4 + 3] = s; C[n * 3] = u.x; C[n * 3 + 1] = u.y; C[n * 3 + 2] = u.z; n++; };
    for (const v of tanks) { const t = v.t; if (!t.alive || t.gone || n + PER > MAX * PER) continue; v.hull.updateWorldMatrix(true, false); /* al día en este mismo cuadro: los faros no se quedan atrás cuando el tanque corre */ const m = v.hull.matrixWorld, e = m.elements, f = this.f.set(e[8], e[9], e[10]).normalize(), up = this.up.set(e[4], e[5], e[6]).normalize(), s = t.frozen > 0 ? .35 : 1;
      for (const x of [-1, 1]) { this.p.set(x * 1.02, 1.00, 2.12).applyMatrix4(m); put(0, this.p, f, up, s); put(2, this.p, f, up, s); } this.o.set(0, .12, 1.6).applyMatrix4(m); put(1, this.o, f, up, s * (t.air > .3 ? .35 : 1)); }
    this.m.geometry.instanceCount = n; this.A.needsUpdate = this.B.needsUpdate = this.C.needsUpdate = true; return n;
  }
  /** Devuelve luces, cielo y aire a como estaban (al salir de la arena). */
  clear() { this.update(0, 0, [], null); }
}
