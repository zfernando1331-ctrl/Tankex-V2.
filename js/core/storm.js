// La Granja: 15 segundos de batalla normal y después un tornado que levanta a todos. Extiende la partida; las demás arenas ni se enteran.
// El aire gira como un sólido: cada paso se rota a la vez todo lo que flota (tanques, disparos y poderes). Vistos entre sí están quietos,
// de modo que puntería, ayuda de mira, IA y empujes son exactamente los de siempre.
import { CFG } from '../config.js';
import { Match } from './match.js';
import { clamp, wrap, lob } from './physics.js';
const S = CFG.storm, TAU = Math.PI * 2;

export class Storm extends Match {
  constructor(o) { super(o); this.storm = { on: false, k: 0, t: 0, a: 0, pa: 0, w: 0, edge: S.edge, warned: false, n: 99, left: S.at }; }
  step(dt = CFG.step) {
    const st = this.storm; super.step(dt); if (this.state === 'countdown') return;
    st.left = Math.max(0, S.at - this.time);
    if (!st.on && this.state === 'play') {
      if (!st.warned && this.time >= S.warn) { st.warned = true; this.emit('twister', { k: 'warn' }); }
      const n = Math.ceil(st.left); if (n < st.n) { st.n = n; if (n > 0 && n <= 3) this.emit('twister', { k: 'tick', n }); }
      if (this.time >= S.at) this.rise();
    }
    const u = clamp((this.time - S.warn) / (S.at - S.warn), 0, 1); st.k = st.on ? Math.min(1, st.k + dt * .16) : u * u * (3 - 2 * u) * .72;
    if (!st.on) return;
    st.t += dt; st.w = S.spin * clamp(st.t / S.lift, 0, 1); st.edge = Math.max(S.tight, S.edge - Math.max(0, st.t - 9) * S.shrink); st.pa = st.a; const d = st.w * dt; st.a += d; this.turn(d);
  }
  /** Gira alrededor del eje todo lo que va por el aire. */
  turn(d) {
    const c = Math.cos(d), s = Math.sin(d), P = o => { const x = o.x; o.x = x * c + o.z * s; o.z = o.z * c - x * s; }, V = o => { const x = o.vx; o.vx = x * c + o.vz * s; o.vz = o.vz * c - x * s; };
    for (const L of [this.tanks, this.sols]) for (const t of L) if (t.alive && t.held) { P(t); V(t); t.yaw = wrap(t.yaw + d); t.aimYaw = wrap(t.aimYaw + d); t.input.yaw = wrap(t.input.yaw + d); }
    for (const q of this.shots) { P(q); V(q); } for (const p of this.pickups) if (p.wait <= 0) P(p);
  }
  /** Comienza el tornado. Nadie sale perdiendo por sorteo: los puestos se reparten a la misma distancia según dónde estaba cada uno. */
  rise() {
    const st = this.storm; st.on = true; st.t = 0; this.soldiers = false; // arriba no hay segunda oportunidad: caer es quedar fuera
    const L = [...this.tanks, ...this.sols].filter(t => t.alive).sort((a, b) => Math.atan2(a.x, a.z) - Math.atan2(b.x, b.z)), n = L.length, off = n ? Math.atan2(L[0].x, L[0].z) : 0;
    L.forEach((t, i) => { t.held = true; t.lift = S.lift; t.slot = off + i / n * TAU; t.fl = 0; t.stun = t.spin = 0; t.flying = null; t.danger = false; t.air = 1; if (t.ai && !t.soldier) t.cdB = S.lift + .4 + this.rnd() * 4; if (t.soldier) { t.ghost = t.home = null; t.shut(this); } });
    this.pickups.forEach((p, i) => { p.wait = i < S.powers ? S.lift + 1 + i * 2.5 : 1e9; });
    this.emit('twister', { k: 'on' });
  }
  /** Los poderes flotan dentro del embudo, repartidos y siempre alcanzables. */
  place(p) {
    if (!this.storm?.on) return super.place(p); const i = this.pickups.indexOf(p), a = (i + this.rnd() * .7) / S.powers * TAU, r = 8 + this.rnd() * 13; p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = S.y - 2.5 + (i & 1 ? 2 : -2); p.type = this.deal(); p.wait = 0; p.n++;
  }
  /** Sustituye a la gravedad mientras el viento sostiene a alguien. */
  hold(t, dt) {
    const st = this.storm, r = Math.hypot(t.x, t.z) || 1e-3, ux = t.x / r, uz = t.z / r; if (t.soldier) t.chute = false;
    if (t.lift > 0) { // subida: muelle suave hasta su puesto
      t.lift -= dt; const w = 2.1, a = t.slot + st.a, tx = Math.sin(a) * S.ring, tz = Math.cos(a) * S.ring, u = 1 - Math.max(0, t.lift) / S.lift, q = 2 * w; t.vx += ((tx - t.x) * w * w * u * 1.6 - t.vx * q) * dt; t.vz += ((tz - t.z) * w * w * u * 1.6 - t.vz * q) * dt; t.vy += ((S.y - t.y) * w * w * .8 - t.vy * q) * dt; return;
    }
    if (t.fl > 0) t.fl -= dt; const k = Math.exp(-(t.fl > 0 ? 1.05 : 1.5) * dt); t.vx *= k; t.vz *= k;
    let vr = t.vx * ux + t.vz * uz;
    if (t.fl > 0) { if (r > st.edge && vr > 0) return this.expel(t, r, ux, uz); }
    else { // sin un impulso rival de por medio, la pared del tornado siempre devuelve hacia dentro
      const o = r - (st.edge - S.soft); if (o > 0) { let a = o * 5 * dt; if (vr > 0) a += vr * Math.min(1, o * 1.4 * dt); if (r > st.edge - .8 && vr > 0) a = Math.max(a, vr); t.vx -= ux * a; t.vz -= uz * a; }
    }
    const y = S.y + Math.sin(st.t * .7 + t.id * 1.9) * 1.6; t.vy += ((y - t.y) * 2.6 - t.vy * 1.9) * dt; t.vy = clamp(t.vy, -20, 18);
  }
  /** Sale despedido: el viento le da justo la velocidad necesaria para pasar por encima del borde y caer al vacío. */
  expel(t, r, ux, uz) {
    t.held = false; t.gone = true; t.vy = Math.max(t.vy, 3); const g = CFG.gravity, T = (t.vy + Math.sqrt(t.vy * t.vy + 2 * g * (t.y + 4))) / g, v = Math.max(t.vx * ux + t.vz * uz, (this.map.rim + 16 - r) / T), s = t.vz * ux - t.vx * uz; t.vx = ux * v - uz * s * .3; t.vz = uz * v + ux * s * .3; t.stun = 3; t.air = 1; this.emit('twister', { k: 'out', t });
  }
  drive(t, dt, live) { if (t.gone) { const I = t.input; I.mx = I.mz = 0; I.jump = false; } super.drive(t, dt, live); }
  hurt(t, dmg, by, kind) {
    if (!t.held) return super.hurt(t, dmg, by, kind); if (kind === 'impact' && by !== t && t.lift <= 0) t.fl = S.fling;
    super.hurt(t, kind === 'shell' ? dmg * S.shell : dmg, by, kind); // arriba decide el impulso, no el desgaste
  }
  explode(s, direct) { const L = this.storm.on ? this.tanks.filter(t => t.held && t.lift > 0).map(t => [t, t.vx, t.vy, t.vz]) : null; super.explode(s, direct); if (L) for (const [t, x, y, z] of L) { t.vx = x; t.vy = y; t.vz = z; t.stun = t.spin = 0; } } // durante la subida no se empuja a nadie
  /** Rivales en el aire: buscan quedar entre el centro y su blanco, para que su impulso lo saque. */
  glide(b, t, dt) {
    const I = t.input, st = this.storm, r = this.rnd; I.mx = I.mz = 0; if (t.gone || t.lift > 0) return; const R = Math.hypot(t.x, t.z) || 1e-3; let o = b.target;
    if (t.soldier && ((b.next -= dt) <= 0 || !b.o?.alive)) { b.next = .6; let m = 1e9; b.o = null; for (const q of this.foes()) if (q !== t && q !== t.t) { const d = Math.hypot(q.x - t.x, q.y - t.y, q.z - t.z); if (d < m) { m = d; b.o = q; } } b.e = (r() - .5) * this.diff.err * 3; } if (t.soldier) o = b.o;
    if ((b.gt = (b.gt || 0) - dt) <= 0) {
      b.gt = .6 + r() * .8; let a = r() * TAU, q = 5 + r() * 12, P = null, pd = t.hp < t.max * .5 ? 40 : 17; if (!t.soldier) for (const p of this.pickups) { if (p.wait > 0 || p.type === 'heal' && t.hp > t.max * .7) continue; const d = Math.hypot(p.x - t.x, p.z - t.z); if (d < pd) { pd = d; P = p; } }
      if (P) { a = Math.atan2(P.x, P.z); q = Math.hypot(P.x, P.z); } else if (o) { a = Math.atan2(o.x, o.z) + (r() - .5) * 2; q = Math.min(st.edge - 12, Math.hypot(o.x, o.z) * (.2 + r() * .7)); } b.ga = a - st.a; b.gr = q;
    }
    const a = b.ga + st.a; let dx = Math.sin(a) * b.gr - t.x, dz = Math.cos(a) * b.gr - t.z; if (t.fl > 0 || R > st.edge - 7) { dx = -t.x; dz = -t.z; if (t.fl > 0 && !b.tried && R > st.edge - 13) { b.tried = true; if (r() < this.diff.save * .55 && t.cdBoost <= 0) I.jump = true; } } else b.tried = false;
    if (o && !t.soldier) { const ox = o.x - t.x, oz = o.z - t.z, d = Math.hypot(ox, oz) || 1; if (d < 7) { dx -= ox * 1.5; dz -= oz * 1.5; } const O = Math.hypot(o.x, o.z) || 1, out = (ox * o.x + oz * o.z) / d / O; b.useImpact = b.see && t.cdB < .3 && o.shield <= 0 && out > .15 && O + (15 + 9 * (1 - o.hp / o.max)) * out > st.edge - 1; }
    const h = Math.hypot(dx, dz); if (h > 1.5) { I.mx = dx / h; I.mz = dz / h; }
    if (t.soldier && o) { const ox = o.x - t.x, oz = o.z - t.z, d = Math.hypot(ox, oz) || 1, c = CFG.rocket, l = d / c.speed * .7; I.yaw = Math.atan2(ox + o.vx * l, oz + o.vz * l) + b.e; I.pitch = lob(d, o.y - t.y, c.speed, c.g); I.fire = d < 60 && Math.abs(wrap(I.yaw - t.aimYaw)) < .08; }
  }
}
