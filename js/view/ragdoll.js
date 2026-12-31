// Muñeco de trapo de Zona de Combate: lo que hace el cuerpo de un personaje cuando el impulso lo manda a volar.
// La partida (core/zona.js) decide por dónde va; aquí se calcula, solo para verlo, cómo da vueltas y cómo se le van los brazos y las piernas:
// el tronco es un cuerpo que gira con inercia, y manos y pies son cuatro bolitas con peso atadas a él, que chocan con el suelo y con su propio cuerpo. Sin memoria nueva por cuadro.
import * as THREE from 'three';
import { A1, A2, L1, L2, LIFT, HIPX } from './figure.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PV = 3.1, G = 24, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, r1 = () => Math.random() * 2 - 1;
const u = V(), f = V(), t = V(), h = V(), an = V(), va = V(), q1 = new THREE.Quaternion(), qi = new THREE.Quaternion(), qy = new THREE.Quaternion(), qa = new THREE.Quaternion(), UP = V(0, 1, 0);
const LB = (A1 + A2) * 1.38 /* de juguete: brazos y piernas dan un poco de sí */, LP = (L1 + L2) * 1.40;
export class Ragdoll {
  constructor() { this.Q = new THREE.Quaternion(); this.W = V(); this.C = V(); this.L = Array.from({ length: 4 }, () => ({ p: V(), v: V(), o: V(), f: Math.random() * 6 })); this.on = false; this.w = 0; this.cab = V(); this.cv = V(); this.k = 0; this.vivo = 1; }
  /** Empieza (o se relanza en pleno vuelo): dirección del empujón y lo fuerte que fue. */
  lanza(x, y, z, yaw, dx, dz, fz, esc) {
    if (!this.on) { this.Q.setFromAxisAngle(UP, yaw); this.w = 0; this.C.set(x, y + PV * esc, z); this.nuevo = true; this.cab.set(0, 0, 0); this.cv.set(0, 0, 0); }
    /* voltereta en el sentido del vuelo (a veces al revés), con un trompo de regalo */ const s = Math.random() < .72 ? 1 : -1, g = (7.5 + Math.random() * 3.5) * (.55 + .45 * fz); this.W.set(dz * g * s + r1() * 2, r1() * 5, -dx * g * s + r1() * 2); this.on = true; this.k = 0; this.t = Math.random() * 6; this.giro = .8 + Math.random() * .5;
  }
  /** Rebote contra el suelo o una pared: el golpe se convierte en giro. */
  bota(vx, vz, v) { const k = Math.min(1, v / 14); this.W.multiplyScalar(.45); this.W.x += vz * .85 + r1() * 5 * k; this.W.z += -vx * .85 + r1() * 5 * k; this.W.y += r1() * 4 * k; for (const l of this.L) { l.v.x += r1() * 3 * k; l.v.y += Math.random() * 6 * k; l.v.z += r1() * 3 * k; } this.cv.x -= 9 * k; this.cv.z += r1() * 9 * k; }
  /** Un cuadro. s = soldado; (x, y, z) = sus pies; gy = suelo que tiene debajo; n = inclinación de ese suelo; esc = metros por unidad; R = medidas del personaje. */
  paso(dt, s, x, y, z, vx, vy, vz, gy, n, esc, R, sube, yaw) {
    const Q = this.Q, W = this.W, C = this.C, H = Math.min(dt, .05), toca = y - gy < .12, cerca = 1 - sm(.05, 1.3, y - gy), T = this.t += H; this.k = sube;
    this.vivo += ((toca || sube > 0 ? .12 : 1) - this.vivo) * (1 - Math.exp(-(toca ? 12 : 9) * H));
    // Giro del tronco. En el aire conserva la inercia; en el suelo rueda, se tumba y se queda boca arriba o boca abajo
    if (sube <= 0) {
      u.set(0, 1, 0).applyQuaternion(Q); if (toca) { const d = Math.exp(-6.5 * H); W.multiplyScalar(d); const sp = Math.hypot(vx, vz), ro = (1 - d) * sm(1.5, 7, sp) * 1.7; W.x += vz * ro; W.z -= vx * ro; const l = Math.hypot(u.x, u.z); if (l > .02) h.set(u.x / l, 0, u.z / l); else h.set(1, 0, 0).applyQuaternion(Q).setY(0).normalize(); t.crossVectors(u, h); W.addScaledVector(t, 95 * H); f.set(0, 0, 1).applyQuaternion(Q); h.set(0, f.y >= 0 ? 1 : -1, 0); t.crossVectors(f, h); W.addScaledVector(u, t.dot(u) * 60 * H); } else W.multiplyScalar(Math.exp(-.12 * H));
      const w = W.length(); if (w > 17) W.multiplyScalar(17 / w); if (w > 1e-4) { q1.setFromAxisAngle(t.copy(W).divideScalar(w), Math.min(w, 17) * H); Q.premultiply(q1).normalize(); } qa.copy(Q); this.yaw = undefined;
    } else { /* se levanta: de como cayó a estar de pie, pasando de largo un poquito y volviendo */ qy.setFromAxisAngle(UP, yaw); const e = sm(.10, .78, sube); q1.setFromAxisAngle(t.set(1, 0, .4).normalize().applyQuaternion(qy), Math.sin(sm(.55, 1, sube) * Math.PI * 2) * .13); Q.slerpQuaternions(qa, qy, e).premultiply(q1); W.multiplyScalar(Math.exp(-10 * H)); }
    // Altura del centro: lo que ocupa el cuerpo hacia abajo tal como está girado, para que nunca atraviese el suelo
    u.set(0, 1, 0).applyQuaternion(Q); const cuesta = toca && n ? (1 - n.y) * .5 : 0, ext = Math.max(.40 - u.y * .42, .29 + u.y * .31, .30) * (esc / .2209) + cuesta, pie = PV * esc, alto = sube > 0 ? ext + (pie - ext) * sm(.25, .85, sube) : ext, cy = Math.max(y + pie + (alto - pie) * cerca, gy + alto); C.x = x; C.z = z; C.y = this.nuevo ? y + pie : C.y + (cy - C.y) * (1 - Math.exp(-(cy > C.y ? 60 : 38) * H)); if (C.y < gy + alto) C.y = gy + alto;
    // Extremidades: molinetes con los brazos y pedaleo con las piernas, pero mandan el peso, la inercia y los choques
    qi.copy(Q).invert(); const m = 2, dh = H / m; for (let i = 0; i < 4; i++) {
      const l = this.L[i], k = i & 1 ? -1 : 1, br = i < 2, F = T * (br ? 13.5 : 11) * this.giro + (br ? i * 2.1 : i * Math.PI) , A = this.vivo;
      if (br) { an.set(k * R.hx, R.hy - PV, R.hz); t.set(k * (1.55 + .45 * Math.sin(F * .53 + l.f)), .35 * A + Math.sin(F) * 1.75 * A + (1 - A) * -.5, Math.cos(F) * 1.55 * A * k + .15); } else { an.set(k * HIPX * .8, 1.45 + LIFT - PV, 0); t.set(k * (.40 + .55 * A * (1 + Math.sin(F * .41 + l.f))), -1.15 + .5 * A * Math.sin(F * .5 + l.f), Math.sin(F) * 1.5 * A + .12); }
      an.multiplyScalar(esc).applyQuaternion(Q); t.multiplyScalar(esc).applyQuaternion(Q).add(an).add(C); va.crossVectors(W, an); va.x += vx; va.y += vy; va.z += vz; an.add(C); const M = (br ? LB : LP) * esc, K = br ? 130 : 160, D = 5, p = l.p, v = l.v; if (this.nuevo) { p.copy(t); v.copy(va); }
      for (let j = 0; j < m; j++) {
        v.y -= (toca ? G : G * .55) * dh; v.x += ((t.x - p.x) * K - (v.x - va.x) * D) * dh; v.y += ((t.y - p.y) * K - (v.y - va.y) * D) * dh; v.z += ((t.z - p.z) * K - (v.z - va.z) * D) * dh; p.addScaledVector(v, dh);
        /* atada al hombro o a la cadera: no se estira más de la cuenta */ h.copy(p).sub(an); let d = h.length() || 1e-4; if (d > M || d < M * .42) { const q = d > M ? M : M * .42; h.divideScalar(d); p.copy(an).addScaledVector(h, q); const e = (v.x - va.x) * h.x + (v.y - va.y) * h.y + (v.z - va.z) * h.z; if (d > M ? e > 0 : e < 0) v.addScaledVector(h, -e * 1.25); }
        const sy = gy - (toca && n && n.y < .97 ? (n.x * (p.x - x) + n.z * (p.z - z)) / n.y : 0) + (br ? .10 : .16); if (p.y < sy) { p.y = sy; if (v.y < 0) v.y *= -.3; v.x *= .8; v.z *= .8; }
      }
      /* fuera del tronco, de la cabeza y de la otra pierna */ h.copy(p).sub(C).applyQuaternion(qi).divideScalar(esc); let nx = h.x * k; if (br) { h.y += PV; const c = Math.hypot(h.x, (h.y - 5.1), h.z); if (c < 2.05) { const q = 2.05 / (c || 1); h.x *= q; h.y = 5.1 + (h.y - 5.1) * q; h.z *= q; } nx = h.x * k; const c2 = Math.hypot(nx, h.z); if (h.y < 3.4 && c2 < 1.5) { const q = 1.5 / (c2 || 1); nx = Math.max(.5, nx * q); h.z *= q; } } else { h.y += PV; nx = clamp(nx, .42, 2.5); if (h.y > 1.9) h.y = 1.9; } l.o.set(nx * k, h.y, h.z);
    }
    this.nuevo = false;
    // Cabeza floja: va siempre un poco por detrás del cuerpo
    t.copy(W).applyQuaternion(qi); { const c = this.cab, v = this.cv, A = sube > 0 ? 1 - sube : 1; v.x += (-c.x * 130 - v.x * 7 - t.x * 6 * A) * H; v.y += (-c.y * 130 - v.y * 7 - t.y * 6 * A) * H; v.z += (-c.z * 130 - v.z * 7 - t.z * 6 * A) * H; c.addScaledVector(v, H); c.x = clamp(c.x, -.55, .5); c.y = clamp(c.y, -.7, .7); c.z = clamp(c.z, -.5, .5); }
    this.lw = this.lw || V(); this.lw.copy(t); this.toca = toca; this.gy = gy; this.esc = esc; this.w += (1 - this.w) * (1 - Math.exp(-24 * H));
  }
  /** Hacia dónde queda mirando al ponerse de pie desde como está tumbado: por el camino más corto. */
  frente() { u.set(0, 1, 0).applyQuaternion(this.Q); f.set(0, 0, 1).applyQuaternion(this.Q); return Math.atan2(f.x * u.y - u.x * f.y, f.z * u.y - u.z * f.y); }
}
export { PV };
