// Balón gigante de Tank Soccer: dibujo clásico de parches, giro real, marca en el suelo y destello de la barrera.
import * as THREE from 'three';
import { canvas, ctex, normalFrom } from './tex.js';
import { CFG } from '../config.js';
/** Textura esférica: 12 pentágonos y 20 hexágonos con costuras. */
function skin(n) {
  const g = (1 + Math.sqrt(5)) / 2, P = [], H = [], N = v => { const l = Math.hypot(...v); return v.map(q => q / l); }; for (const a of [-1, 1]) for (const b of [-g, g]) P.push(N([0, a, b]), N([a, b, 0]), N([b, 0, a]));
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) { const d = (a, b) => P[a][0] * P[b][0] + P[a][1] * P[b][1] + P[a][2] * P[b][2]; if (d(i, j) > .4 && d(j, k) > .4 && d(i, k) > .4) H.push(N([0, 1, 2].map(q => P[i][q] + P[j][q] + P[k][q]))); }
  const w = n, h = n / 2, c = canvas(w, h), x = c.getContext('2d'), im = x.createImageData(w, h), D = im.data, hc = canvas(w, h), hx = hc.getContext('2d'), hi = hx.createImageData(w, h), Hd = hi.data; let gr = 5; const rn = () => (gr = (gr * 16807) % 2147483647) / 2147483647;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const t = (j + .5) / h * Math.PI, f = (i + .5) / w * Math.PI * 2, v = [-Math.cos(f) * Math.sin(t), Math.cos(t), Math.sin(f) * Math.sin(t)]; let a = -9, b = -9, pen = false; for (let k = 0; k < 32; k++) { const q = k < 12 ? P[k] : H[k - 12], s = (v[0] * q[0] + v[1] * q[1] + v[2] * q[2]) - (k < 12 ? .0 : -.018); if (s > a) { b = a; a = s; pen = k < 12; } else if (s > b) b = s; } const e = Math.min(1, Math.max(0, (a - b - .002) / .009)), o = (j * w + i) * 4, puff = Math.min(1, (a - b) / .055), m = rn() * 5 - 2.5, C = pen ? [30, 38, 56] : [238, 240, 240], S = [74, 80, 90]; for (let q = 0; q < 3; q++) D[o + q] = S[q] + (C[q] * (.90 + .10 * puff) + m - S[q]) * e; D[o + 3] = 255; Hd[o] = Hd[o + 1] = Hd[o + 2] = 60 + 150 * Math.sqrt(puff) * e + rn() * 5; Hd[o + 3] = 255; }
  x.putImageData(im, 0, 0); hx.putImageData(hi, 0, 0); return { map: ctex(c, true), normalMap: normalFrom(hc, 1.6) };
}
export class BallView {
  constructor(scene, q, r) {
    const lo = q.lo; this.r = r; this.m = new THREE.Mesh(new THREE.SphereGeometry(r, lo ? 28 : 44, lo ? 20 : 30), new THREE.MeshStandardMaterial({ ...skin(q.id ? 1024 : 512), roughness: .46, metalness: 0 })); { const m = this.m.material; m.onBeforeCompile = s => { /* luz verde que devuelve la hierba y sombra propia hacia abajo */ s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float d=inverseTransformDirection(normal,viewMatrix).y; reflectedLight.indirectDiffuse*=mix(vec3(.62,.80,.50),vec3(1.08),smoothstep(-.75,.35,d)); }'); }; } this.m.castShadow = q.dyn > 0; this.m.receiveShadow = true; this.m.userData.dyn = true; scene.add(this.m);
    this.k = new THREE.Mesh(new THREE.RingGeometry(r * .93, r, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .5, depthWrite: false })); this.k.renderOrder = 6; scene.add(this.k);
    this.w = [0, 1].map(() => { const o = new THREE.Mesh(new THREE.RingGeometry(.55, 1, 6, 1), new THREE.MeshBasicMaterial({ color: '#bfeaff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); o.visible = false; o.renderOrder = 8; o.u = 0; scene.add(o); return o; }); this.wi = 0; this.q = new THREE.Quaternion(); this.a = new THREE.Vector3(); this.sq = 0; this.sv = 0; this.p = new THREE.Vector3();
  }
  /** Destello hexagonal donde el balón toca la barrera invisible. */
  wall(x, y, z, b, v) { const o = this.w[this.wi ^= 1]; o.position.set(x, y, z); o.lookAt(b.x, b.y, b.z); o.u = 1; o.s = 2.5 + Math.min(1, v / 40) * 5; o.visible = true; }
  kick(f) { this.sv -= 5 * f; }
  update(dt, b, al, fx) {
    const p = this.p.set(b.px + (b.x - b.px) * al, b.py + (b.y - b.py) * al, b.pz + (b.z - b.pz) * al), w = Math.hypot(b.wx, b.wy, b.wz); if (w > .01) this.m.quaternion.premultiply(this.q.setFromAxisAngle(this.a.set(b.wx / w, b.wy / w, b.wz / w), w * dt));
    this.sv += (-this.sq * 210 - this.sv * 11) * dt; this.sq += this.sv * dt; const s = 1 + Math.max(-.16, Math.min(.16, this.sq)); this.m.position.copy(p); this.m.scale.setScalar(s); this.k.position.set(p.x, .09, p.z); this.k.visible = p.y > this.r + .5; const h = Math.min(1, (p.y - this.r) / 16); this.k.scale.setScalar(1 + h * .5); this.k.material.opacity = .62 - h * .22;
    if (dt && Math.hypot(b.vx, b.vy, b.vz) > 23) fx.add({ x: p.x, y: p.y, z: p.z, k: 1, s0: 3.6, s1: 1.4, l: .38, a: .26, color: b.last ? CFG.soc[b.last.team] : '#fff' });
    for (const o of this.w) if (o.visible) { o.u -= dt * 2.4; if (o.u <= 0) o.visible = false; else { o.scale.setScalar(o.s * (1.35 - o.u * .6)); o.material.opacity = o.u * .75; } }
  }
}
