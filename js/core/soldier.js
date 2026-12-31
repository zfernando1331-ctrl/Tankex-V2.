// Soldado de emergencia: sale del tanque destruido y es la última oportunidad. Física, reglas e IA; el aspecto vive en view/soldier.js.
import { CFG } from '../config.js';
import { sphereHit, clamp, wrap, lob } from './physics.js';
const S = CFG.soldier, hit = { x: 0, y: 0, z: 0 };

/** Cómo se mueve un personaje a pie en TODO el juego: en el suelo y en el aire. Lo usan los soldados de Sky Wars y Tank Soccer y los de Zona de Combate. `ux, uz` = hacia dónde empuja la palanca; `mag` = cuánto. */
export function camina(s, dt, ground, mag, ux, uz) {
  if (ground) { // camina pegado al plano del suelo
    const n = s.gn, sp = S.speed * mag; let ax = ux * sp, az = uz * sp, ay = -(ax * n.x + az * n.z) / Math.max(.4, n.y); const k = S.accel * dt, dx = ax - s.vx, dy = ay - s.vy, dz = az - s.vz, d = Math.hypot(dx, dy, dz), f = d > k ? k / d : 1; s.vx += dx * f; s.vy += dy * f; s.vz += dz * f;
  } else if (!s.ghost) {
    const top = s.chute ? S.glide : S.airSpeed; if (mag) { const al = s.vx * ux + s.vz * uz, a = clamp(top * mag - al, 0, S.airAccel * dt); s.vx += ux * a; s.vz += uz * a; const v = s.vx * ux + s.vz * uz, q = 1 - Math.exp(-1.6 * dt); s.vx -= (s.vx - ux * v) * q; s.vz -= (s.vz - uz * v) * q; } else if (s.home) { const hx = s.home.x - s.x, hz = s.home.z - s.z, d = Math.hypot(hx, hz) || 1, v = Math.min(15, d * 1.6), q = 1 - Math.exp(-5 * dt); s.vx += (hx / d * v - s.vx) * q; s.vz += (hz / d * v - s.vz) * q; } else if (!s.flying) { const q = Math.exp(-(s.chute ? 1.5 : .5) * dt); s.vx *= q; s.vz *= q; }
  }
}
export class Soldier {
  /** `t` es el tanque del que sale: conserva nombre, color, puntos y bajas. */
  constructor(t, m, how) {
    this.t = t; this.id = t.id; this.color = t.color; this.name = t.name; this.soldier = true; this.ai = t.ai; this.alive = true; this.r = S.r;
    this.hp = this.max = 1; this.shield = this.frozen = this.giant = 0; // lo que la IA mira de un blanco
    this.x = t.x; this.y = t.y + 1.3; this.z = t.z; this.yaw = this.aimYaw = t.aimYaw; this.aimPitch = 0; this.air = 1; this.age = 0; this.safe = S.safe;
    this.jumps = 1; this.cdS = S.superCd * .5; this.cdA = .35; this.cdB = .35; this.ch = S.charges; this.cdJ = 0; this.chute = false; this.cut = false; this.canCut = false; this.flying = null; this.ghost = null; this.high = 99; this.gn = { x: 0, y: 1, z: 0 }; this.mag = 0;
    this.input = { mx: 0, mz: 0, yaw: t.aimYaw, pitch: 0, fire: false, impact: false, super: false, jump: false, walk: false };
    if (how === 'fall') { // cayó al vacío: el asiento lo sube por fuera de la isla y lo deja sobre tierra firme
      const g = m.nav.shore(t.x, -2, t.z) || { x: 0, y: 0, z: 0 }; this.y = Math.max(this.y, -46); this.vx = this.vz = 0; this.vy = Math.min(CFG.maxSpeed, Math.sqrt(2 * CFG.gravity * (g.y + S.fallTop - this.y))); this.ghost = g;
    } else { const a = m.rnd() * 6.283; this.vx = t.vx * .25 + Math.cos(a) * 3; this.vz = t.vz * .25 + Math.sin(a) * 3; this.vy = S.eject; }
    this.px = this.x; this.py = this.y; this.pz = this.z; if (t.ai) this.brain = new Recruit(this, m);
  }
  step(m, dt, live) {
    const I = this.input, w = m.world; this.px = this.x; this.py = this.y; this.pz = this.z; this.age += dt; for (const k of ['cdA', 'cdB', 'cdS', 'cdJ', 'safe']) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
    this.aimYaw = wrap(this.aimYaw + clamp(wrap(I.yaw - this.aimYaw), -14 * dt, 14 * dt)); this.aimPitch += clamp(clamp(I.pitch, -1.35, 1.2) - this.aimPitch, -12 * dt, 12 * dt);
    const l = Math.hypot(I.mx, I.mz), mag = this.mag = live && l > .12 ? Math.min(1, l) * (I.walk ? .45 : 1) : 0, ux = mag ? I.mx / l : 0, uz = mag ? I.mz / l : 0, ground = this.air < .06;
    camina(this, dt, ground, mag, ux, uz);
    if (live && !this.ghost) this.leap(m, I, ux, uz, mag); I.jump = I.super = false;
    if (this.held) m.hold(this, dt); else { this.vy -= CFG.gravity * dt; this.fall(m, dt); }
    this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt; this.air += dt;
    if (this.ghost) this.rise(m); else if (!this.held && this.solids(m, dt, live)) return;
    if (this.y < S.killY) return m.fallen(this, null, 'fall');
    if (this.air < .08) this.ch = S.charges; // al pisar suelo vuelven las dos cargas
    if (!live || this.air <= .1 || this.ghost || m.state !== 'play') return;
    if (I.impact && this.ch > 0 && this.cdB <= 0) { this.ch--; this.cdB = S.chargeCd * (this.ai ? 2.5 : 1); this.cdA = Math.max(this.cdA, .2); m.bazooka(this, 'impact'); }
    else if (I.fire && this.cdA <= 0) { this.cdA = CFG.rocket.cd * (this.ai ? 1.7 : 1); m.bazooka(this, 'rocket'); }
  }
  leap(m, I, ux, uz, mag) {
    if (I.super && this.cdS <= 0) { this.vy = S.super; this.vx += ux * 3; this.vz += uz * 3; this.cdS = S.superCd; this.cdJ = .3; this.air = 1; this.jumps = 1; this.flying = this.home = null; this.shut(m); m.emit('ssuper', { s: this }); return; }
    if (!I.jump || this.cdJ > 0) return;
    if (this.air < .13) { this.vy = S.jump; this.cdJ = .14; this.air = 1; this.jumps = 1; m.emit('sjump', { s: this }); }
    else if (this.chute) { if (this.canCut) { this.shut(m); this.cut = true; } } // suelta el paracaídas para caer rápido, solo si hay suelo debajo
    else if (this.jumps > 0) { this.jumps--; this.vy = S.double; this.vx += ux * 2.5; this.vz += uz * 2.5; this.cdJ = .14; this.cut = false; m.emit('sdouble', { s: this }); }
    void mag;
  }
  shut(m) { if (this.chute) { this.chute = false; m.emit('sclose', { s: this }); } }
  /** Paracaídas automático: se abre al bajar con altura de sobra y se recoge justo antes de tocar suelo. */
  fall(m, dt) {
    if ((this.look = (this.look || 0) - dt) <= 0) { this.look = .05; const g = m.world.ground(this.x, this.z, this.y, false); this.high = g ? this.y - this.r - g.y : 99; this.canCut = !!g; }
    if (!this.chute) { if (this.vy < -3 && this.high > S.open && this.air > .3 && !this.flying && !this.cut && !this.ghost) { this.chute = true; m.emit('schute', { s: this }); } return; }
    if (this.high < .7) return this.shut(m); const v = -S.sink; if (this.vy < v) this.vy += (v - this.vy) * (1 - Math.exp(-9 * dt));
  }
  /** Subida desde el vacío: sin choques hasta superar el borde; luego se dirige a tierra firme. */
  rise(m) {
    const g = this.ghost; if (this.y < g.y + 2.5 || m.world.inside(this.x, this.y, this.z, this.r + .1)) { if (this.vy < 6) this.vy = 6; return; }
    const d = Math.hypot(g.x - this.x, g.z - this.z) || 1, v = Math.min(16, d / 1.5 + 3); this.vx = (g.x - this.x) / d * v; this.vz = (g.z - this.z) / d * v; this.ghost = null; this.home = g; // sin tocar nada, el asiento lo guía a tierra
  }
  solids(m, dt, live) {
    const w = m.world, fixed = w.near(this.x, this.z), nF = fixed.length, nA = this.y < w.low ? nF + w.movers.length : nF;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < nA; i++) {
      const s = i < nF ? fixed[i] : w.movers[i - nF], d = sphereHit(s, this.x, this.y, this.z, this.r, hit); if (d <= 0) continue; const vn = this.vx * hit.x + this.vy * hit.y + this.vz * hit.z;
      // Bordillos y escalones: el soldado los sube como un tanque los pisa
      if (hit.y < .6 && hit.y > -.3 && this.air < .1 && this.mag) { const f = this.y - this.r, g = w.ground(this.x - hit.x * (this.r + .25), this.z - hit.z * (this.r + .25), f + S.step + .05, false); if (g && g.y > f + .015 && g.y - f <= S.step) { this.y += Math.min(g.y - f + .02, 9 * dt); this.vy = Math.max(this.vy, 0); this.air = 0; continue; } }
      this.x += hit.x * d; this.y += hit.y * d; this.z += hit.z * d;
      if (hit.y > .55 && vn < 2) {
        if (s.launch && live) { this.vx = s.launch.x; this.vy = s.launch.y; this.vz = s.launch.z; this.air = 1; this.flying = s.launch.to; this.jumps = 1; this.cut = false; this.shut(m); m.emit('sbounce', { s: this, pad: s }); return true; }
        if (s.bounce && (s.style !== 'elastic' || vn < -s.bounce)) { this.vy = s.style === 'elastic' ? -vn * .7 : Math.max(s.bounce, -vn * .9); if (s.style === 'elastic') { this.vx *= .35; this.vz *= .35; } if (s.orbit?.rail) { this.vx = this.vx * .5 + s.hx * s.home; this.vz = this.vz * .5 + s.hz * s.home; } else if (s.home) { const r = Math.hypot(this.x, this.z) || 1; this.vx = this.vx * .5 + this.x / r * s.home; this.vz = this.vz * .5 + this.z / r * s.home; } this.air = 1; this.jumps = 1; this.cut = false; this.shut(m); m.emit('sbounce', { s: this, pad: s }); return true; }
        const n = this.gn; n.x = hit.x; n.y = hit.y; n.z = hit.z; if (this.air > .16) m.emit('sland', { s: this, v: Math.max(0, -vn) }); if (this.flying) { this.vx *= .4; this.vz *= .4; } this.air = 0; this.jumps = 1; this.flying = this.home = null; this.cut = false; this.shut(m);
      }
      if (vn < 0) { if (s.kick && Math.abs(hit.y) < .6) { const k = s.kick * .7 - vn; this.vx += hit.x * k; this.vz += hit.z * k; this.vy = Math.max(this.vy, 7); this.air = 1; m.emit('sbounce', { s: this, pad: s }); continue; } this.vx -= hit.x * vn; this.vy -= hit.y * vn; this.vz -= hit.z * vn; }
    }
    return false;
  }
}

/** Reglas del soldado que se suman a la partida. */
export const Reserve = {
  /** 'rocket' = normal, quita vida · 'impact' = el impulso de los tanques, mismo empuje y sin daño (`soft`). */
  bazooka(s, kind) {
    const c = CFG[kind], h = Math.cos(s.aimPitch), d = { x: Math.sin(s.aimYaw) * h, y: Math.sin(s.aimPitch), z: Math.cos(s.aimYaw) * h }, x = s.x + d.x * .8 - d.z * .26, y = s.y + .35 + d.y * .8, z = s.z + d.z * .8 + d.x * .26;
    const q = { kind, soft: kind === 'impact', super: false, by: s.t, x, y, z, vx: d.x * c.speed + s.vx * .25, vy: d.y * c.speed, vz: d.z * c.speed + s.vz * .25, life: c.life, dm: 1 }; this.emit('sfire', { s, kind, m: { x, y, z, d } }); s.vx -= d.x * 1.6; s.vz -= d.z * 1.6; s.vy -= d.y * 1.2; if (this.world.inside(x, y, z, .05)) return this.explode(q, null); this.shots.push(q);
  },
  /** Explosiones: cualquier impacto cercano lo elimina. */
  scorch(q) { for (const s of [...this.sols]) if (s.alive && s.t !== q.by && s.safe <= 0 && !s.ghost && Math.max(0, Math.hypot(s.x - q.x, s.y + .2 - q.y, s.z - q.z) - S.body) < CFG[q.kind].radius * S.splash) this.fallen(s, q.by, 'shot', q); },
  /** Contacto con tanques: a velocidad lo arrollan, despacio lo empujan y por arriba rebota. */
  trample() {
    for (const s of this.sols) if (s.alive && !s.ghost) for (const t of this.tanks) {
      if (!t.alive || !s.alive) continue; const dx = s.x - t.x, dy = s.y - t.y, dz = s.z - t.z, R = t.r + s.r + .25, d = Math.hypot(dx, dy, dz); if (d > R || d < 1e-4) continue;
      if (dy > t.r * .8) { if (s.vy < 1) { s.vy = 9.5; s.air = 1; s.jumps = 1; s.cut = false; s.shut(this); this.emit('sbounce', { s, on: t }); } continue; }
      const h = Math.hypot(dx, dz) || 1, v = (t.vx * dx + t.vz * dz) / h; if (v > S.crush && s.safe <= 0) { this.fallen(s, t, 'ram'); continue; } s.x += dx / h * (R - d); s.z += dz / h * (R - d); const n = (s.vx * dx + s.vz * dz) / h - v; if (n < 0) { s.vx -= dx / h * n; s.vz -= dz / h * n; }
    }
  },
  /** Fin definitivo: aquí el participante queda fuera de la partida. */
  fallen(s, by, how, q) {
    if (!s.alive) return; s.alive = false; s.chute = false; if (by === s.t) by = null; if (by) by.score += CFG.score.soldier; const k = q ? Math.hypot(q.vx, q.vz) || 1 : 1; this.emit('sdie', { s, t: s.t, by, how, dx: q ? q.vx / k : 0, dz: q ? q.vz / k : 0 }); this.out(s.t, by);
  },
};

/** IA del soldado: corre en zigzag, usa el supersalto y ataca desde el aire. Mismos controles que el jugador. */
class Recruit {
  constructor(s, m) { this.s = s; this.m = m; this.next = 0; this.dir = m.rnd() * 6.283; this.o = null; this.hop = 1 + m.rnd() * 2; this.err = 0; }
  think(dt) {
    const s = this.s, m = this.m, I = s.input, r = m.rnd, D = m.diff; I.fire = I.impact = I.jump = I.super = false; if (s.ghost) return; if (s.held) return m.glide(this, s, dt);
    if ((this.next -= dt) <= 0) {
      this.next = .35 + r() * .35; this.push = r() < .4; let b = 1e9; this.o = null; for (const o of m.foes()) if (o !== s) { const d = Math.hypot(o.x - s.x, o.y - s.y, o.z - s.z) * (o.soldier ? 1.3 : 1); if (d < b) { b = d; this.o = o; } } this.err = (r() - .5) * D.err * 3.2; this.erp = (r() - .5) * D.err * 2; this.see = !!this.o && b < 70 && m.world.sees(s, { x: this.o.x, y: this.o.y + .4, z: this.o.z }, 2);
      if (this.o) { const a = Math.atan2(this.o.x - s.x, this.o.z - s.z); this.dir = (b < 16 ? a + Math.PI : b > 34 ? a : a + Math.PI / 2 * (r() < .5 ? 1 : -1)) + (r() - .5) * 1.5; }
      // Lejos del blanco: camina por la misma red de rutas que los tanques, cruzando puentes
      if ((this.plan = (this.plan || 0) - .5) <= 0) { this.plan = 2.5; const N = m.nav; this.path = this.o && b > 32 && s.air < .3 ? N.path(N.near(s.x, s.y - s.r, s.z), N.near(this.o.x, this.o.y - this.o.r, this.o.z)) : null; this.i = 1; }
    }
    // Nunca correr hacia el vacío: prueba rumbos hasta encontrar suelo
    const w = m.world, far = s.air > .1 ? 7 : 3.6, ok = a => w.ground(s.x + Math.sin(a) * far, s.z + Math.cos(a) * far, s.y + 1.2, false); let a = this.dir; const P = this.path, q = P && P[this.i]; let route = false;
    if (q && s.air < 1.2) { const dx = q.x - s.x, dz = q.z - s.z, d = Math.hypot(dx, dz); if (d < 1.6) this.i++; else if (d < 22) { a = Math.atan2(dx, dz); route = true; } else this.path = null; }
    const o1 = this.o, bold = s.age > 40 && o1 && Math.hypot(o1.x - s.x, o1.z - s.z) > 20; // pasado un rato deja la prudencia y va por su rival
    if (bold) { route = false; a = Math.atan2(o1.x - s.x, o1.z - s.z); if (s.air > .1 && !s.chute && s.vy < -4 && !m.world.ground(s.x, s.z, s.y, false) && s.jumps > 0) I.jump = true; }
    if (!route && !bold && !ok(a)) { let f = false; for (const k of [.7, -.7, 1.4, -1.4, 2.1, -2.1, 3.14]) if (ok(a + k)) { a = this.dir = a + k; f = true; break; } if (!f) { const g = m.nav.shore(s.x, s.y, s.z); if (g) a = Math.atan2(g.x - s.x, g.z - s.z); if (s.air > .1 && !s.chute && s.vy < -4) { if (s.jumps > 0) I.jump = true; else if (s.cdS <= 0) I.super = true; } } }
    I.mx = Math.sin(a); I.mz = Math.cos(a);
    if (s.air < .06 && (this.hop -= dt) <= 0) { this.hop = 1.2 + r() * 2.4; if (route) this.hop = .8; else if (s.cdS <= 0 && r() < .75) I.super = true; else I.jump = true; } else if (s.air > .3 && s.jumps > 0 && s.vy < 2 && s.high < 3 && r() < dt * 2) I.jump = true;
    const o = this.o; if (!o || !o.alive) return; const im = this.push && s.ch > 0 && s.cdB <= 0, c = im ? CFG.impact : CFG.rocket; let dx = o.x - s.x, dz = o.z - s.z, h = Math.hypot(dx, dz) || 1; const l = h / c.speed * .7; dx += o.vx * l; dz += o.vz * l; h = Math.hypot(dx, dz) || 1; I.yaw = Math.atan2(dx, dz) + this.err; I.pitch = lob(h, o.y - s.y, c.speed, c.g) + this.erp;
    I[im ? 'impact' : 'fire'] = this.see && s.air > .25 && s.age > 1.1 && Math.abs(wrap(I.yaw - s.aimYaw)) < .08;
  }
}
