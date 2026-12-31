// Cerebro de los rivales. Usa los MISMOS controles que el jugador (t.input).
import { CFG } from '../config.js';
import { clamp, wrap, lob, moverAt } from './physics.js';
const T = CFG.tank, Q = {};
export class Brain {
  constructor(t, m) { this.t = t; this.m = m; this.next = m.rnd() * 0.5; this.path = null; this.i = 0; this.target = null; this.see = false; this.seen = 0; this.stuck = 0; this.err = { y: 0, p: 0 }; this.plan = 0; this.try = false; this.wasAir = false; }
  think(dt) {
    const t = this.t, m = this.m, I = t.input, r = m.rnd; I.fire = I.impact = I.drift = false;
    if ((this.next -= dt) <= 0) { this.next = 0.25 + r() * 0.2; this.decide(); }
    if (t.held || t.gone) m.glide(this, t, dt); else if (t.air > 0.3) this.recover(); else { this.wasAir = false; if (!m.escapa?.(this, t)) this.follow(dt); }
    this.aim(dt);
  }
  decide() {
    const t = this.t, m = this.m, D = m.diff, r = m.rnd;
    let best = null, bs = 1e9;
    for (const o of m.foes()) if (o !== t) {
      let s = Math.hypot(o.x - t.x, (o.y - t.y) * 2, o.z - t.z) * (o === this.target ? 0.75 : 1) - (1 - o.hp / o.max) * 10 + (o.shield > 1.5 ? 30 : 0) - (o.frozen > 0 ? 12 : 0) + (o.giant > 0 && t.giant <= 0 ? 8 : 0);
      if ((o.t || o) === m.player) s /= D.focus; if (o.soldier) s = s * 1.25 + (o.age < 3 ? 40 : 4); // un respiro al salir expulsado
      if (t.last && t.last.by === o && m.time - t.last.time < 4) s *= 0.65;
      if (s < bs) { bs = s; best = o; }
    }
    this.target = best;
    const eye = { x: t.x, y: t.y + 0.9, z: t.z };
    const see = !!best && Math.hypot(best.x - t.x, best.z - t.z) < (m.sight ?? 88) && m.world.sees(eye, { x: best.x, y: best.y + 0.6, z: best.z }, 2);
    this.see = see; this.seen = see ? this.seen + 0.35 : 0;
    this.err.y = (r() - 0.5) * 2 * D.err; this.err.p = (r() - 0.5) * D.err;
    // ¿Merece la pena el cañón de impacto? Sí, si el rival saldría volando al vacío
    this.useImpact = false;
    if (see && t.cdB < 0.3 && best.shield <= 0) {
      const dx = best.x - t.x, dz = best.z - t.z, h = Math.hypot(dx, dz) || 1; let voids = 0;
      for (const k of [14, 22, 30]) if (!m.world.ground(best.x + dx / h * k, best.z + dz / h * k, best.y + 12, false)) voids++;
      this.useImpact = h < 48 && (voids >= 2 || r() < 0.12);
    }
    if (t.air > 0.3) return;
    if ((this.plan -= 0.35) > 0 && this.path) return;
    this.plan = 1.6 + r() * 2;
    // Objetivo de movimiento: curarse, sobrecargarse o rodear al rival
    let gx, gy, gz; let P = null, pd = t.hp < t.max * 0.45 ? 95 : r() < 0.5 ? 42 : 0; const hurt = 1 - t.hp / t.max;
    // Poderes: con poca vida busca botiquín o escudo; si no, los que le queden de paso
    for (const p of m.pickups) { if (p.wait > 0 || (p.type === 'heal' ? hurt < 0.3 : t[p.type] > 4)) continue; const d = Math.hypot(p.x - t.x, (p.y - t.y) * 2, p.z - t.z) * (p.type === 'heal' ? 1.3 - hurt : p.type === 'shield' || p.type === 'giant' || p.type === 'freeze' ? 0.75 : 1); if (d < pd) { pd = d; P = p; } }
    if (P) { gx = P.x; gy = P.y; gz = P.z; }
    else if (best) {
      const a = Math.atan2(t.z - best.z, t.x - best.x) + (r() - 0.5) * 2.2, d = 13 + r() * 14;
      gx = best.x + Math.cos(a) * d; gz = best.z + Math.sin(a) * d; gy = Math.max(0, best.y - 1);
      // No pararse de espaldas al vacío
      if (!m.map.free) { const R = Math.hypot(gx, gz); const M = m.map.R, o = M.out - 11, i = M.in + 11; if (gy < 3 && R > M.out - 8) { gx *= o / R; gz *= o / R; } else if (gy < 3 && R < M.in + 7 && R > 14) { gx *= i / R; gz *= i / R; } }
    } else return;
    const N = m.nav; this.path = N.path(N.near(t.x, t.y - t.r, t.z), N.near(gx, gy, gz)); this.i = this.path && this.path.length > 1 ? 1 : 0;
  }
  follow(dt) {
    const t = this.t, I = t.input, p = this.path; I.mx = I.mz = 0;
    if (!p || this.i >= p.length) { this.plan = 0; return; }
    let n = p[this.i], dx = n.x - t.x, dz = n.z - t.z, d = Math.hypot(dx, dz);
    if (d < (n.pad ? 0.8 : 2.1)) { if (++this.i >= p.length) { this.plan = 0; return; } n = p[this.i]; dx = n.x - t.x; dz = n.z - t.z; d = Math.hypot(dx, dz) || 1; }
    if (d > 16 || n.y - (t.y - t.r) > 5) { this.path = null; this.plan = 0; return; }
    let g = 1; const sp = Math.hypot(t.vx, t.vz), narrow = n.s.style === 'bridge' || n.s.style === 'chute', ahead = t.slip ? .95 : .55;
    // Frenar si la inercia nos lleva al vacío
    const w = this.m.world, fx = t.x + t.vx * ahead, fz = t.z + t.vz * ahead;
    if (sp > 5 && !w.ground(fx, fz, t.y + 2, false)) { dx = dx / d - t.vx / sp * 1.6; dz = dz / d - t.vz / sp * 1.6; d = Math.hypot(dx, dz) || 1; }
    else if (narrow) { // centrado en el puente
      const s = n.s, off = (t.x - s.x) * s.c - (t.z - s.z) * s.s; dx -= s.c * off * 1.4; dz += s.s * off * 1.4; d = Math.hypot(dx, dz) || 1; g = 0.62;
    }
    I.mx = dx / d * g; I.mz = dz / d * g;
    // Atasco: saltar y replantear
    this.stuck = sp < 1.6 ? this.stuck + dt : 0;
    if (this.stuck > 0.9) { this.stuck = 0; this.plan = 0; this.path = null; I.jump = true; const a = this.m.rnd() * 6.28; t.vx += Math.cos(a) * 3; t.vz += Math.sin(a) * 3; }
  }
  recover() {
    const t = this.t, m = this.m, I = t.input, w = m.world;
    if (!this.wasAir) { this.wasAir = true; this.try = m.rnd() < m.diff.save; this.plan = 0; this.path = null; }
    I.mx = I.mz = 0;
    if (t.flying) { const dx = t.flying.x - t.x, dz = t.flying.z - t.z, tt = Math.max(0.15, this.fall(t.flying.y)), ex = dx / tt - t.vx, ez = dz / tt - t.vz, h = Math.hypot(ex, ez); if (h > 1) { I.mx = ex / h; I.mz = ez / h; } return; }
    if (!this.try) return; if (m.map.free) return this.home();
    const tt = this.fall(0), lx = t.x + t.vx * tt, lz = t.z + t.vz * tt;
    const g = t.y > -1 ? w.ground(lx, lz, t.y + 1, false) : null;
    if (g && Math.hypot(lx, lz) > m.map.R.in + 2 && Math.hypot(lx, lz) < m.map.R.out - 2) return;
    // Ir hacia tierra firme si se llega; si no, al rebotador más cercano
    const R = Math.hypot(t.x, t.z) || 1, E = m.map.R, inner = R < (E.in + E.out) / 2, edge = inner ? E.in + 4 : E.out - 4, need = Math.abs(edge - R), can = tt * 11 + (t.cdBoost <= 0 ? 14 : 0);
    let tx = t.x / R * edge, tz = t.z / R * edge;
    if (need > can || t.y < 0.5) {
      const tp = this.fall(-15); let b = 1e9;
      for (const s of w.movers) { const a = s.orbit.a + (w.time + tp) * s.orbit.w, x = Math.cos(a) * s.orbit.r, z = Math.sin(a) * s.orbit.r, d = Math.hypot(x - t.x - t.vx * tp * 0.5, z - t.z - t.vz * tp * 0.5); if (d < b) { b = d; if (t.vy < 6 || need > can) { tx = x; tz = z; } } }
      if (t.vy > 6 && t.y > -14) { tx = t.x / R * edge; tz = t.z / R * edge; }
    }
    const dx = tx - t.x, dz = tz - t.z, h = Math.hypot(dx, dz) || 1; I.mx = dx / h; I.mz = dz / h;
    if (t.cdBoost <= 0 && t.vy < -2 && ((t.y < 1.5 && t.y > -7 && need < 14) || t.y < -19)) I.jump = true;
  }
  /** Igual que recover, para arenas de forma libre y varias alturas. */
  home() {
    const t = this.t, m = this.m, I = t.input, w = m.world; if (!this.sh || (this.sht = (this.sht || 0) - CFG.step) < 0) { this.sh = m.nav.shore(t.x, t.y, t.z); this.sht = .15; } const S = this.sh; if (!S) return;
    const tt = this.fall(S.y), g = t.y > S.y - 1 ? w.ground(t.x + t.vx * tt, t.z + t.vz * tt, t.y + 1, false) : null; if (g) return;
    const h = Math.hypot(S.x - t.x, S.z - t.z) || 1, can = tt * 11 + (t.cdBoost <= 0 ? 14 : 0), rel = t.y - S.y; let tx = S.x, tz = S.z;
    if ((h > can || rel < .5) && !(t.vy > 6 && rel > -14)) { const tp = this.fall(S.y - 15); let b = 1e9; for (const s of w.movers) { moverAt(s, w.time + tp, Q); if (s.orbit.rail && Q.y > t.y) continue; const d = Math.hypot(Q.x - t.x - t.vx * tp * .5, Q.z - t.z - t.vz * tp * .5); if (d < b) { b = d; tx = Q.x; tz = Q.z; } } }
    const dx = tx - t.x, dz = tz - t.z, l = Math.hypot(dx, dz) || 1; I.mx = dx / l; I.mz = dz / l;
    if (t.cdBoost <= 0 && t.vy < -2 && ((rel < 1.5 && rel > -7 && h < 16) || rel < -19)) I.jump = true;
  }
  fall(y) { const v = this.t.vy, h = this.t.y - this.t.r - y, q = v * v + 2 * CFG.gravity * h; return q <= 0 ? 0.1 : (v + Math.sqrt(q)) / CFG.gravity; }
  aim(dt) {
    const t = this.t, o = this.target, m = this.m, I = t.input; if (!o || !o.alive) return;
    const c = this.useImpact ? CFG.impact : CFG.shell; let dx = o.x - t.x, dy = o.y - t.y - 0.75, dz = o.z - t.z, h = Math.hypot(dx, dz) || 1;
    const lead = h / c.speed * (m.diff.err < 0.05 ? 0.9 : 0.5); dx += o.vx * lead; dz += o.vz * lead; if (o.air > 0.2) dy += o.vy * lead * 0.6; h = Math.hypot(dx, dz) || 1;
    I.yaw = Math.atan2(dx, dz) + this.err.y * (o.soldier ? 2.2 : 1); I.pitch = lob(h, dy, c.speed, c.g) + this.err.p * (o.soldier ? 1.6 : 1); void dt;
    const ok = Math.abs(wrap(I.yaw - t.aimYaw)) < 0.05 && Math.abs(I.pitch - t.aimPitch) < 0.06;
    if (!this.see || this.seen < m.diff.react || !ok || h > (m.sight ?? 88) - 6) return;
    if (this.useImpact && t.cdB <= 0) { I.impact = true; this.useImpact = false; } else I.fire = true;
  }
}
