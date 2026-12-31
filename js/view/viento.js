// Líneas de velocidad: trazos finos que pasan junto a la cámara al ir muy rápido. Un dibujo, todo en la GPU, y solo existe durante las carreras.
import * as THREE from 'three';
export class Viento {
  constructor(scene, q) {
    const n = [16, 26, 40, 60][q.id], g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4); let s = 77; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < n; i++) a.set([r() * 6.2832, 2.6 + r() * 4.6, r(), r()], i * 4);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('s', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; this.u = { t: { value: 0 }, k: { value: 0 }, c: { value: new THREE.Color('#ffffff') } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `attribute vec4 s; uniform float t,k; varying float a,e; void main(){ float z=-30.+mod(s.z*32.+t*(.75+s.w*.5),32.), L=1.1+k*3.4*(.5+s.w); vec3 d=vec3(cos(s.x),sin(s.x)*.72+.05,0.), p=d*s.y*(1.+z*-.012); p.z=z-position.y*L; p+=vec3(-d.y,d.x,0.)*position.x*(.010+.012*s.w)*(1.-z*.03); e=position.x; a=smoothstep(-30.,-20.,z)*(1.-smoothstep(-5.,-1.6,z))*(1.-position.y)*k*step(s.w,.35+k); gl_Position=a<.004?vec4(2.,2.,2.,1.):projectionMatrix*vec4(p,1.); }`, fragmentShader: 'uniform vec3 c; varying float a,e; void main(){ gl_FragColor=vec4(c,a*(1.-e*e)*.62); }' })); this.m.frustumCulled = false; this.m.renderOrder = 9; this.m.visible = false; scene.add(this.m); this.t = 0;
  }
  /** v = velocidad en m/s · k = intensidad (0 apaga el dibujo). */
  update(dt, v, k) { this.t += v * dt; this.u.t.value = this.t % 3200; this.u.k.value += (k - this.u.k.value) * Math.min(1, dt * 5); this.m.visible = this.u.k.value > .02; }
}
