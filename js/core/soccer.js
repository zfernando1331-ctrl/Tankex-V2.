// Tank Soccer: 3 contra 3. Hereda física, disparos y poderes de la batalla y cambia solo las reglas.
import { CFG } from '../config.js';
import { Match } from './match.js';
import { Brain } from './ai.js';
import { FIELD as F } from './maps.js';
import { clamp, wrap, lob } from './physics.js';
export const SOC = {
  time: 300, respawn: 10, slots: 4, impactCd: .5, // el disparo especial recarga antes: aquí es el que mueve el balón
  teams: [{ name: 'Azul', color: 0x2f8cf0, tint: [0x2f8cf0, 0x56a8ff, 0x1f6fd0] }, { name: 'Naranja', color: 0xff8427, tint: [0xff8427, 0xffa04a, 0xec6a12] }],
  ball: { r: 3.5, g: 19, bounce: .7, wall: .82, roll: .36, air: .05, max: 52, kick: 33, lift: 8, spread: 7 },
};
const B = SOC.ball, own = t => t.team ? 1 : -1; // lado de la cancha que defiende cada equipo
/** Balón: esfera dentro de una caja de esquinas redondas con dos bocas de portería. Solo lo mueve el disparo especial. */
export class Ball {
  constructor() { this.alive = true; this.r = B.r; this.air = 0; this.reset(); }
  reset() { Object.assign(this, { x: 0, y: B.r + 5, z: 0, px: 0, py: B.r + 5, pz: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, last: null, prev: null }); }
  step(dt, hit) {
    const b = this, r = B.r; b.px = b.x; b.py = b.y; b.pz = b.z; b.vy -= B.g * dt; let v = Math.hypot(b.vx, b.vy, b.vz); if (v > B.max) { v = B.max / v; b.vx *= v; b.vy *= v; b.vz *= v; }
    const k = Math.exp(-B.air * dt); b.vx *= k; b.vz *= k; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.air += dt;
    const bounce = (nx, ny, nz, d, e, kind) => { b.x += nx * d; b.y += ny * d; b.z += nz * d; const n = b.vx * nx + b.vy * ny + b.vz * nz; if (n >= 0) return; const j = -n * (1 + (n < -1.6 ? e : 0)); b.vx += nx * j; b.vy += ny * j; b.vz += nz * j; if (n < -3) hit(kind, -n, b.x - nx * r, b.y - ny * r, b.z - nz * r); };
    if (b.y < r) { bounce(0, 1, 0, r - b.y, B.bounce, 'suelo'); b.air = 0; const f = Math.exp(-B.roll * dt), h = Math.hypot(b.vx, b.vz), s = h > .02 ? Math.max(0, h * f - .5 * dt) / h : 0; b.vx *= s; b.vz *= s; b.wx = b.vz / r; b.wz = -b.vx / r; b.wy *= .98; }
    if (b.y > F.top - r) bounce(0, -1, 0, b.y - F.top + r, .5, 'barrera');
    // Postes y travesaño
    for (const s of [-1, 1]) { const dx = b.x - s * F.L; if (Math.abs(dx) > r + 1) continue; for (const q of [-1, 1]) if (b.y < F.gh + r) { const dz = b.z - q * (F.gw + .5), dy = Math.max(0, b.y - F.gh), d = Math.hypot(dx, dy, dz) || 1e-6; if (d < r + .7) bounce(dx / d, dy / d, dz / d, r + .7 - d, .78, 'poste'); } if (Math.abs(b.z) < F.gw + .5) { const dy = b.y - F.gh - .5, d = Math.hypot(dx, dy) || 1e-6; if (d < r + .6) bounce(dx / d, dy / d, 0, r + .6 - d, .78, 'poste'); } }
    const ax = Math.abs(b.x), az = Math.abs(b.z), sx = Math.sign(b.x) || 1, sz = Math.sign(b.z) || 1, mouth = az < F.gw && b.y < F.gh;
    if (ax > F.L && mouth) { // dentro de la portería: la red amortigua
      if (az > F.gw - r) bounce(0, 0, -sz, az - F.gw + r, .25, 'red'); if (b.y > F.gh - r) bounce(0, -1, 0, b.y - F.gh + r, .2, 'red'); if (ax > F.L + F.gd - r) { bounce(-sx, 0, 0, ax - F.L - F.gd + r, .18, 'red'); b.vz *= .7; }
    } else { // barrera invisible
      const cx = F.L - F.R, cz = F.W - F.R; if (ax > cx && az > cz) { const dx = ax - cx, dz = az - cz, d = Math.hypot(dx, dz); if (d > F.R - r) bounce(-sx * dx / d, 0, -sz * dz / d, d - F.R + r, B.wall, 'barrera'); }
      else { if (az > F.W - r) bounce(0, 0, -sz, az - F.W + r, B.wall, 'barrera'); if (ax > F.L - r && !mouth) bounce(-sx, 0, 0, ax - F.L + r, B.wall, 'barrera'); }
    }
  }
  /** Equipo que encaja si el balón cruzó entero la línea, o -1. */
  goal() { return Math.abs(this.x) > F.L + B.r * .92 ? (this.x < 0 ? 0 : 1) : -1; }
}
export class Soccer extends Match {
  constructor(o = {}) {
    super({ ...o, soldiers: false, map: o.map || 'pitch', rivals: 5 }); this.soccer = true; this.impactCd = SOC.impactCd; this.goals = [0, 0]; this.left = SOC.time; this.golden = false; this.kicks = 0; this.ball = new Ball();
    this.tanks.forEach((t, i) => { t.team = i & 1; t.slot = i >> 1; t.color = SOC.teams[t.team].tint[t.slot]; t.goals = 0; t.wait = 0; if (t.ai) t.brain = new Striker(t, this); this.home(t); });
    this.pickups.length = Math.min(this.pickups.length, SOC.slots);
  }
  ally(a, b) { return !!a && !!b && a !== b && a.team === b.team; }
  /** Deja un tanque en la zona de su equipo, como nuevo. */
  home(t, clear = false) {
    const s = own(t); let S = this.map.spawns.filter(p => Math.sign(p.x) === s), p = S[t.slot]; if (clear) p = S.reduce((a, q) => { const d = Math.min(...this.tanks.map(o => o !== t && o.alive ? Math.hypot(o.x - q.x, o.z - q.z) : 99), Math.hypot(this.ball.x - q.x, this.ball.z - q.z)); return !a || d > a.d ? { ...q, d } : a; }, null);
    Object.assign(t, { alive: true, x: p.x, y: p.y + CFG.tank.r, z: p.z, vx: 0, vy: 0, vz: 0, air: 0, stun: 0, spin: 0, flying: null, danger: false, slip: 0, gy: 0, last: null }); t.px = t.x; t.py = t.y; t.pz = t.z; t.yaw = t.aimYaw = t.input.yaw = Math.atan2(-s, 0); t.input.mx = t.input.mz = 0;
  }
  fresh(t) { for (const k of ['shield', 'mega', 'over', 'giant', 'freeze', 'frozen', 'rest', 'cdA', 'cdBoost', 'cdJ']) t[k] = 0; t.max = t.hp = CFG.tank.hp; t.r = CFG.tank.r; t.cdB = .8; }
  step(dt = CFG.step) {
    this.world.move(dt); const S = this.state;
    if (S === 'countdown') { const a = Math.ceil(this.clock); this.clock -= dt; const b = Math.ceil(this.clock); if (a !== b && b <= 3) this.emit('count', { n: Math.max(0, b), again: this.kicks > 0 }); if (this.clock <= 0) { this.state = 'play'; this.kicks++; } }
    else this.time += dt;
    if (S === 'play' && !this.golden) { const a = Math.ceil(this.left); this.left = Math.max(0, this.left - dt); const b = Math.ceil(this.left); if (a !== b && b > 0 && (b <= 10 || b === 60)) this.emit('clock', { n: b }); if (!this.left) { if (this.goals[0] !== this.goals[1]) this.end(); else { this.golden = true; this.emit('golden', {}); } } }
    if (S === 'goal' && (this.pause -= dt) <= 0) this.kickoff();
    const live = this.state !== 'countdown';
    for (const t of this.tanks) if (t.alive) { if (live && t.brain && t.frozen <= 0) t.brain.think(dt); this.drive(t, dt, live); } else if (S !== 'over' && (t.wait -= dt) <= 0) { this.home(t, true); this.fresh(t); t.shield = 2.5; this.emit('respawn', { t }); }
    this.bump(); this.block(); this.fly(dt); if (live) { this.ball.step(dt, (k, v, x, y, z) => this.emit('ball', { k, v, x, y, z })); const g = this.ball.goal(); if (g >= 0 && this.state === 'play') this.score(g); }
    else { this.ball.y += (B.r - this.ball.y) * Math.min(1, dt * 3); this.ball.px = this.ball.x; this.ball.py = this.ball.y; this.ball.pz = this.ball.z; }
    if (live) this.collect(dt);
  }
  collect(dt) { const W = CFG.power; for (const p of this.pickups) { if (p.wait > 0) { if ((p.wait -= dt) <= 0) this.place(p); continue; } for (const t of this.tanks) if (t.alive && Math.hypot(t.x - p.x, t.y - t.r - p.y, t.z - p.z) < t.r + 1.5) { if (!this.grant(t, p.type)) continue; p.wait = W.wait[0] + this.rnd() * (W.wait[1] - W.wait[0]); this.emit('pickup', { t, k: p.type, x: p.x, y: p.y, z: p.z }); break; } } }
  /** El balón es sólido para los tanques, pero ellos no lo mueven: solo se apartan. */
  block() {
    const b = this.ball; for (const t of this.tanks) { if (!t.alive) continue; let nx = t.x - b.x, ny = t.y - b.y, nz = t.z - b.z; const R = b.r + t.r, d = Math.hypot(nx, ny, nz); if (d >= R || d < 1e-5) continue; let p = R - d; const h = Math.hypot(nx, nz) || 1e-5;
      if (ny < 0) { p = Math.sqrt(R * R - ny * ny) - h; nx /= h; nz /= h; ny = 0; } else { nx /= d; ny /= d; nz /= d; } t.x += nx * p; t.y += ny * p; t.z += nz * p; const v = (t.vx - b.vx) * nx + (t.vy - b.vy) * ny + (t.vz - b.vz) * nz; if (v < 0) { t.vx -= nx * v * 1.25; t.vy -= ny * v * 1.25; t.vz -= nz * v * 1.25; if (v < -9) this.emit('crash', { t, v: -v }); } }
  }
  fly(dt) {
    const b = this.ball; for (let i = this.shots.length; i--;) { const s = this.shots[i], re = s.kind === 'impact' ? .8 : .45; if ((s.x - b.x) ** 2 + (s.y - b.y) ** 2 + (s.z - b.z) ** 2 < (b.r + re) ** 2) { this.shots.splice(i, 1); this.explode(s, null, true); } } super.fly(dt);
  }
  explode(s, direct, onBall = false) {
    super.explode(s, direct); if (s.kind !== 'impact' || this.state !== 'play') return; const b = this.ball, dx = b.x - s.x, dy = b.y - s.y, dz = b.z - s.z, d = Math.max(0, Math.hypot(dx, dy, dz) - b.r - .8); if (!onBall && d > B.spread) return;
    const f = onBall ? 1 : 1 - .75 * d / B.spread, h = Math.hypot(dx, dz) || 1, pv = Math.hypot(s.vx, s.vz); let ux = dx / h, uz = dz / h; if (pv > 1) { ux = ux * .42 + s.vx / pv * .58; uz = uz * .42 + s.vz / pv * .58; const m = Math.hypot(ux, uz) || 1; ux /= m; uz /= m; }
    const K = B.kick * f * (s.super ? 1.4 : 1); b.vx = b.vx * .3 + ux * K; b.vz = b.vz * .3 + uz * K; b.vy = Math.max(b.vy, 0) * .3 + B.lift * f * (1 + clamp(dy / b.r, -.6, .9)) * (s.super ? 1.25 : 1); b.wx = b.vz / b.r; b.wz = -b.vx / b.r; b.wy = (this.rnd() - .5) * 6; b.air = .1; if (b.last !== s.by) b.prev = b.last; b.last = s.by; this.emit('kick', { by: s.by, f, super: s.super, x: s.x, y: s.y, z: s.z });
  }
  hurt(t, dmg, by, kind) { if (!this.ally(by, t)) super.hurt(t, dmg, by, kind); }
  score(side) {
    const team = 1 - side, b = this.ball, by = b.last && b.last.team === team ? b.last : b.prev && b.prev.team === team ? b.prev : null; this.goals[team]++; if (by) { by.goals++; by.score += 300; } this.shots.length = 0; this.emit('goal', { team, by, own: !by, x: b.x, y: b.y, z: b.z });
    if (this.golden) return this.end(); this.state = 'goal'; this.pause = 3.4;
  }
  kickoff() { this.ball.reset(); this.shots.length = 0; for (const t of this.tanks) if (t.alive) { this.home(t); t.frozen = 0; if (t.ai) t.brain = new Striker(t, this); } this.state = 'countdown'; this.clock = 3; this.emit('kickoff', {}); this.emit('count', { n: 3, again: true }); }
  end() { this.state = 'over'; this.team = this.goals[0] > this.goals[1] ? 0 : 1; this.winner = this.tanks.filter(t => t.team === this.team).sort((a, b) => b.goals - a.goals)[0]; this.emit('over', { winner: this.winner, team: this.team }); }
  kill(t, how) {
    if (!t.alive) return; t.alive = false; t.hp = 0; t.wait = SOC.respawn; const by = t.last && this.time - t.last.time < CFG.creditTime && t.last.by !== t && !this.ally(t.last.by, t) ? t.last.by : null; if (by) { by.kills++; by.score += CFG.score.kill; }
    const x = t.x, y = t.y; void x; void y; this.emit('kill', { t, by, how }); for (const k of ['shield', 'mega', 'over', 'giant', 'freeze', 'frozen']) t[k] = 0;
  }
}
/** Rival de fútbol: delantero, apoyo o portero según quién esté mejor colocado. Mismos controles que el jugador. */
class Striker extends Brain {
  constructor(t, m) { super(t, m); this.role = 0; this.spot = { x: t.x, z: t.z }; this.kick = false; this.ready = 0; this.side = m.rnd() < .5 ? -1 : 1; }
  think(dt) {
    const t = this.t, I = t.input; I.fire = I.impact = I.drift = false; if ((this.next -= dt) <= 0) { this.next = .16 + this.m.rnd() * .14; this.decide(); } if (t.air > .3) this.recover(); else { this.wasAir = false; this.steer(dt); } this.aim(dt);
  }
  decide() {
    const t = this.t, m = this.m, b = m.ball, s = own(t), D = m.diff, r = m.rnd, cost = o => Math.hypot(o.x - b.x, o.z - b.z) + ((o.x - b.x) * own(o) < -2 ? 16 : 0) - (o === t ? 2 : 0);
    const L = m.tanks.filter(o => o.alive && o.team === t.team).sort((a, c) => cost(a) - cost(c)); this.role = L.indexOf(t); if (this.role === L.length - 1 && L.length > 1) this.role = 2;
    const q = .45, bx = clamp(b.x + b.vx * q, -F.L, F.L), bz = clamp(b.z + b.vz * q, -F.W + 4, F.W - 4), gx = -s * F.L, gz = clamp(bz * .35, -8, 8), ux = gx - bx, uz = gz - bz, l = Math.hypot(ux, uz) || 1, danger = Math.abs(bx - s * F.L) < 34, S = this.spot;
    if (this.role === 0) { const k = b.r + 9; S.x = bx - ux / l * k; S.z = bz - uz / l * k; if (danger) { S.x = bx + s * (b.r + 7); S.z = bz * .9; } }
    else if (this.role === 2) { S.x = s * (F.L - (danger ? 5 : 13)); S.z = clamp(bz * .4, -10, 10); }
    else { S.x = bx + s * 19; S.z = clamp(bz + this.side * 17, -F.W, F.W); if (r() < .04) this.side *= -1; }
    let P = null, pd = t.hp < 45 ? 48 : this.role ? 15 : 0; for (const p of m.pickups) if (p.wait <= 0 && (p.type !== 'heal' || t.hp < 60)) { const d = Math.hypot(p.x - t.x, p.z - t.z) * (p.type === 'heal' ? .8 : 1); if (d < pd) { pd = d; P = p; } } if (P) { S.x = P.x; S.z = P.z; } S.x = clamp(S.x, -F.L - 6, F.L + 6); S.z = clamp(S.z, -F.W - 5, F.W + 5);
    // ¿Vale la pena pegarle? Que salga hacia la portería rival o, en apuros, lejos de la propia
    const dx = b.x - t.x, dz = b.z - t.z, h = Math.hypot(dx, dz) || 1, fwd = -s * dx / h, zAt = b.z + dz / (Math.abs(dx) || .1) * Math.abs(gx - b.x), aim = fwd > .25 && Math.abs(zAt) < F.gw + 12; this.kick = h < 40 && b.y < 13 && (danger ? fwd > .02 : aim || fwd > .72 && this.role === 0 && h < 24);
    this.err.y = (r() - .5) * 2 * D.err * 1.5; this.err.p = (r() - .5) * D.err;
    let best = null, bs = 1e9; for (const o of m.tanks) if (o.alive && o.team !== t.team) { const k = Math.hypot(o.x - t.x, o.z - t.z) * (o === this.target ? .75 : 1) + (o.shield > 1.5 ? 30 : 0) - (1 - o.hp / o.max) * 10; if (k < bs) { bs = k; best = o; } } this.target = best; this.see = !!best && bs < 70 && !this.masked(best); this.seen = this.see ? this.seen + .23 : 0; this.useImpact = false;
  }
  /** ¿Tapa el balón la línea de tiro? */
  masked(o) { const t = this.t, b = this.m.ball, dx = o.x - t.x, dz = o.z - t.z, l2 = dx * dx + dz * dz || 1, u = clamp(((b.x - t.x) * dx + (b.z - t.z) * dz) / l2, 0, 1); return Math.hypot(t.x + dx * u - b.x, t.z + dz * u - b.z) < b.r + .5; }
  steer(dt) {
    const t = this.t, I = t.input, b = this.m.ball, S = this.spot; let dx = S.x - t.x, dz = S.z - t.z, d = Math.hypot(dx, dz); I.mx = I.mz = 0; if (d < 1.6) return; let g = Math.min(1, d / 6 + .25); dx /= d; dz /= d;
    { const ex = b.x - t.x, ez = b.z - t.z, al = ex * dx + ez * dz, side = ex * dz - ez * dx, R = b.r + 3.2; if (al > 0 && al < d && Math.abs(side) < R && Math.hypot(ex, ez) < 22) { const k = (side > 0 ? 1 : -1) * (R - Math.abs(side)) / R * 1.7, nx = -dz * k, nz = dx * k; dx += nx; dz += nz; const m = Math.hypot(dx, dz); dx /= m; dz /= m; } } // rodea el balón
    for (const o of this.m.tanks) if (o !== t && o.alive) { const ex = t.x - o.x, ez = t.z - o.z, k = Math.hypot(ex, ez); if (k < 6 && k > .1) { dx += ex / k * (6 - k) * .16; dz += ez / k * (6 - k) * .16; } }
    const sp = Math.hypot(t.vx, t.vz); if (sp > 5 && !this.m.world.ground(t.x + t.vx * .55, t.z + t.vz * .55, t.y + 2, false)) { dx -= t.vx / sp * 1.6; dz -= t.vz / sp * 1.6; } const m = Math.hypot(dx, dz) || 1; I.mx = dx / m * g; I.mz = dz / m * g;
    this.stuck = sp < 1.5 && d > 4 ? this.stuck + dt : 0; if (this.stuck > .8) { this.stuck = 0; I.jump = true; const a = this.m.rnd() * 6.28; t.vx += Math.cos(a) * 4; t.vz += Math.sin(a) * 4; this.side *= -1; }
  }
  aim(dt) {
    const t = this.t, m = this.m, b = m.ball, I = t.input; if (!(this.kick && t.cdB <= .35 && m.state === 'play')) { this.ready = 0; if (this.target?.alive) super.aim(dt); return; }
    const c = CFG.impact, lead = Math.hypot(b.x - t.x, b.z - t.z) / c.speed, x = b.x + b.vx * lead, y = Math.max(b.r, b.y + b.vy * lead * .6), z = b.z + b.vz * lead, dx = x - t.x, dz = z - t.z, h = Math.hypot(dx, dz) || 1; I.yaw = Math.atan2(dx, dz) + this.err.y; I.pitch = lob(h, y - t.y - 1.3, c.speed, c.g) + this.err.p;
    this.ready += dt; if (t.cdB <= 0 && this.ready > m.diff.react * .55 && Math.abs(wrap(I.yaw - t.aimYaw)) < .07 && Math.abs(I.pitch - t.aimPitch) < .08) { I.impact = true; this.ready = 0; }
  }
}
