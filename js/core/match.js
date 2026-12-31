// Reglas de la partida: tanques, proyectiles, daño, puntos y victoria.
// Emite eventos en `match.events`; gráficos, sonido y HUD solo los escuchan.
import { CFG, ROSTER } from '../config.js';
import { World, sphereHit, clamp, wrap } from './physics.js';
import { MAPS } from './arena.js';
import { Nav } from './nav.js';
import { Brain } from './ai.js';
import { Soldier, Reserve } from './soldier.js';

const T = CFG.tank, W = CFG.power, hit = { x: 0, y: 0, z: 0 };
let navCache = {};

export class Match {
  constructor({ map = 'donut', rivals = 5, difficulty = 'normal', demo = false, rnd = Math.random, countdown = 3.6, soldiers = true } = {}) {
    this.map = MAPS[map](); this.world = new World(this.map.solids);
    this.nav = navCache[map] ||= new Nav(new World(MAPS[map]().solids));
    this.diff = CFG.difficulty[difficulty]; this.rnd = rnd; this.demo = demo;
    this.events = []; this.shots = []; this.sols = []; this.soldiers = soldiers; // soldados de emergencia en juego
    this.time = 0; this.clock = countdown; this.state = 'countdown'; this.sudden = false;
    const sp = this.map.spawns, off = Math.floor(rnd() * sp.length), n = rivals + 1;
    this.tanks = Array.from({ length: n }, (_, i) => {
      const s = sp[(off + Math.floor(i * sp.length / n)) % sp.length], ai = demo || i > 0;
      const t = {
        id: i, ...ROSTER[i], ai, x: s.x, y: (s.y || 0) + T.r, z: s.z, gy: 0, slip: 0, vx: 0, vy: 0, vz: 0, yaw: Math.atan2(-s.x, -s.z) + Math.PI / 2,
        aimYaw: 0, aimPitch: 0, up: { x: 0, y: 1, z: 0 }, gn: { x: 0, y: 1, z: 0 }, air: 0, stun: 0, rev: false, drift: 0, throttle: 0, spin: 0,
        hp: T.hp, alive: true, cdA: 0, cdB: 1.5, cdJ: 0, cdBoost: 0, over: 0, shield: 0, mega: 0, giant: 0, freeze: 0, frozen: 0, rest: 0, r: T.r, max: T.hp, score: 0, kills: 0, place: 0, danger: false,
        last: null, input: { mx: 0, mz: 0, yaw: 0, pitch: 0, fire: false, impact: false, jump: false, drift: false },
      };
      t.aimYaw = t.input.yaw = t.yaw; t.px = t.x; t.py = t.y; t.pz = t.z;
      if (ai) t.brain = new Brain(t, this);
      return t;
    });
    this.player = demo ? null : this.tanks[0];
    this.bag = []; this.pickups = []; for (let i = 0; i < W.slots; i++) { const p = { x: 0, y: 0, z: 0, type: null, wait: 1, n: 0 }; this.pickups.push(p); this.place(p); }
  }
  emit(type, d) { this.events.push({ type, ...d }); }
  /** Baraja de poderes: aleatorio, pero sin rachas injustas. */
  deal() { if (!this.bag.length) { for (const k in W.bag) for (let i = 0; i < W.bag[k]; i++) this.bag.push(k); for (let i = this.bag.length; i-- > 1;) { const j = Math.floor(this.rnd() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } } return this.bag.pop(); }
  /** Coloca un poder en un sitio libre: lejos de otros poderes y no encima de un tanque. */
  place(p) {
    const S = this.map.pickups, off = Math.floor(this.rnd() * S.length); let best = null, bs = -1;
    for (let i = 0; i < S.length; i++) { const s = S[(off + i * 7) % S.length]; let d = 99; for (const q of this.pickups) if (q !== p && q.wait <= 0) d = Math.min(d, Math.hypot(q.x - s.x, q.z - s.z) + Math.abs(q.y - s.y)); for (const t of this.tanks) if (t.alive) d = Math.min(d, Math.hypot(t.x - s.x, t.z - s.z, t.y - s.y) * 1.6); if (d >= W.apart) { best = s; break; } if (d > bs) { bs = d; best = s; } }
    p.x = best.x; p.y = best.y; p.z = best.z; p.type = this.deal(); p.wait = 0; p.n++;
  }
  /** Aplica un poder. Devuelve false si no serviría de nada (botiquín con la vida llena). */
  grant(t, k) {
    if (k === 'heal') { if (t.hp >= t.max) return false; t.hp = t.max; return true; }
    if (k === 'giant' && t.giant <= 0) { t.max = T.hp * W.giant.hp; t.hp *= W.giant.hp; }
    if (k === 'freeze') { // congela a los rivales cercanos; si no hay ninguno, al menos al más próximo
      const L = this.tanks.filter(o => o !== t && !this.ally(o, t) && o.alive && o.shield <= 0 && o.rest <= 0).map(o => [Math.hypot(o.x - t.x, o.y - t.y, o.z - t.z), o]).sort((a, b) => a[0] - b[0]), hit = L.filter(([d], i) => d <= W.freeze.radius || !i).map(q => q[1]);
      for (const o of hit) { o.frozen = W.freeze.time; o.last = { by: t, time: this.time, kind: 'freeze' }; } this.emit('freeze', { t, hit });
    }
    if (k === 'over') t.cdB = 0; if (k === 'mega') t.cdBoost = 0; t[k] = W[k].time; return true;
  }
  tick(t, dt) {
    if (t.rest > 0) t.rest -= dt; if (t.frozen > 0 && (t.frozen -= dt) <= 0) { t.frozen = 0; t.rest = W.freeze.rest; this.emit('thaw', { t }); }
    for (const k of ['shield', 'mega', 'over', 'giant', 'freeze']) if (t[k] > 0 && (t[k] -= dt) <= 0) { t[k] = 0; if (k === 'giant') { t.max = T.hp; t.hp = Math.max(1, t.hp / W.giant.hp); } this.emit('expire', { t, k }); }
    const r = t.giant > 0 ? W.giant.r : T.r; t.r += (r - t.r) * Math.min(1, dt * 7); if (Math.abs(r - t.r) < .004) t.r = r;
  }
  /** ¿Van en el mismo equipo? En la batalla normal, nadie. */
  ally() { return false; }
  alive() { return this.tanks.reduce((n, t) => n + this.in(t), 0); }
  /** ¿Sigue en la partida? Con su tanque o a pie. */
  in(t) { return t.alive || !!t.sol?.alive; }
  /** Blancos posibles para la IA. */
  foes() { if (!this.sols.length) return this.tanks.filter(t => t.alive); return [...this.tanks.filter(t => t.alive), ...this.sols.filter(s => s.alive && s.safe <= 0 && !s.ghost)]; }

  step(dt = CFG.step) {
    this.world.move(dt);
    if (this.state === 'countdown') {
      const a = Math.ceil(this.clock); this.clock -= dt; const b = Math.ceil(this.clock);
      if (a !== b && b <= 3) this.emit('count', { n: Math.max(0, b) });
      if (this.clock <= 0) this.state = 'play';
    } else this.time += dt;
    const live = this.state !== 'countdown';
    if (live && !this.sudden && this.time > CFG.suddenDeath) { this.sudden = true; this.emit('sudden', {}); }
    for (const t of this.tanks) if (t.alive) { if (live && t.brain && t.frozen <= 0) t.brain.think(dt); this.drive(t, dt, live); }
    for (const s of this.sols) if (s.alive) { if (live && s.brain) s.brain.think(dt); s.step(this, dt, live); }
    this.bump(); if (this.sols.length) this.trample(); this.fly(dt);
    if (live) for (const p of this.pickups) {
      if (p.wait > 0) { if ((p.wait -= dt) <= 0) this.place(p); continue; }
      for (const t of this.tanks) if (t.alive && Math.hypot(t.x - p.x, t.y - t.r - p.y, t.z - p.z) < t.r + 1.5) {
        if (!this.grant(t, p.type)) continue;
        p.wait = W.wait[0] + this.rnd() * (W.wait[1] - W.wait[0]); this.emit('pickup', { t, k: p.type, x: p.x, y: p.y, z: p.z }); break;
      }
    }
  }

  drive(t, dt, live) {
    this.tick(t, dt); const I = t.input, w = this.world; t.px = t.x; t.py = t.y; t.pz = t.z;
    for (const k of ['cdA', 'cdB', 'cdJ', 'cdBoost', 'stun']) if (t[k] > 0) t[k] = Math.max(0, t[k] - dt);
    const ice = t.frozen > 0; if (ice) { I.mx = I.mz = 0; I.fire = I.impact = I.jump = I.drift = false; } // bloque de hielo: ni se mueve, ni salta, ni dispara
    // Torreta
    const rate = ice ? 0 : (t.ai ? this.diff.turret : 11) * dt;
    t.aimYaw = wrap(t.aimYaw + clamp(wrap(I.yaw - t.aimYaw), -rate, rate));
    t.aimPitch += clamp(clamp(I.pitch, -0.6, 0.9) - t.aimPitch, -rate, rate);
    // Dirección
    let thr = 0; const mag = live ? Math.min(1, Math.hypot(I.mx, I.mz)) : 0, ground = t.air < 0.09;
    if (mag > 0.1) {
      const want = Math.atan2(I.mx, I.mz), df = Math.abs(wrap(want - t.yaw));
      t.rev = t.rev ? df > 1.75 : df > 2.35;
      const d = wrap(want + (t.rev ? Math.PI : 0) - t.yaw), tr = (ground ? (I.drift ? T.driftTurn : T.turn) : 2.4) * dt;
      t.yaw = wrap(t.yaw + clamp(d * 9 * dt, -tr, tr));
      thr = mag * (t.rev ? -0.8 : 1) * Math.max(0.15, Math.cos(d));
    }
    t.throttle = thr;
    const fx = Math.sin(t.yaw), fz = Math.cos(t.yaw);
    if (ground) {
      const n = t.gn, dot = fx * n.x + fz * n.z;
      let ax = fx - n.x * dot, ay = -n.y * dot, az = fz - n.z * dot; const m = Math.hypot(ax, ay, az); ax /= m; ay /= m; az /= m;
      const sx = n.y * az - n.z * ay, sy = n.z * ax - n.x * az, sz = n.x * ay - n.y * ax;
      let vf = t.vx * ax + t.vy * ay + t.vz * az, vs = t.vx * sx + t.vy * sy + t.vz * sz;
      const f0 = vf, s0 = vs, goal = thr * T.speed, sl = t.slip && !ice && t.stun <= 0, ac = (sl ? (Math.abs(thr) > 0.05 ? T.accel * T.iceAccel : T.brake * T.iceBrake) : ice ? (t.stun > 0 ? 5 : 48) : t.stun > 0 ? 7 : Math.abs(thr) > 0.05 ? T.accel * (I.drift ? 0.7 : 1) : T.brake) * dt;
      vf += clamp(goal - vf, -ac, ac);
      vs *= Math.exp(-(ice ? (t.stun > 0 ? 0.7 : 8) : t.stun > 0 ? T.stunGrip : I.drift ? T.driftGrip : sl ? T.iceGrip : T.grip) * dt);
      t.drift = Math.abs(vs);
      t.vx += ax * (vf - f0) + sx * (vs - s0); t.vy += ay * (vf - f0) + sy * (vs - s0); t.vz += az * (vf - f0) + sz * (vs - s0);
    } else {
      t.drift = 0;
      if (mag > 0.1) {
        const ux = I.mx / Math.hypot(I.mx, I.mz), uz = I.mz / Math.hypot(I.mx, I.mz), al = t.vx * ux + t.vz * uz;
        const a = Math.min(T.airAccel * mag * dt * (t.stun > 0 ? 0.45 : 1), Math.max(0, T.airSpeed - al)); t.vx += ux * a; t.vz += uz * a;
        // corrige la deriva lateral para que el aire se sienta controlable
        const lx = t.vx - ux * (t.vx * ux + t.vz * uz), lz = t.vz - uz * (t.vx * ux + t.vz * uz), k = 1 - Math.exp(-0.7 * dt); t.vx -= lx * k; t.vz -= lz * k;
      }
    }
    // Salto y propulsor aéreo
    if (live && I.jump) {
      if (t.air < 0.12 && t.cdJ <= 0) { t.vy = Math.max(t.vy, 0) + T.jump; t.cdJ = 0.45; t.air = 1; this.emit('jump', { t }); }
      else if (t.air > 0.12 && t.cdJ <= 0 && t.cdBoost <= 0) {
        const M = t.mega > 0, up = M ? W.mega.up : T.boostUp, sd = M ? W.mega.side : T.boostSide; t.vy = Math.max(t.vy * 0.3, 0) + up; if (mag > 0.1) { t.vx += I.mx / mag * sd * mag; t.vz += I.mz / mag * sd * mag; }
        t.cdBoost = M ? W.mega.cd : T.boostCd; t.cdJ = 0.45; t.stun = 0; t.spin = 0; this.emit('boost', { t, mega: M });
      }
    }
    I.jump = false;
    if (t.held) this.hold(t, dt); else t.vy -= CFG.gravity * dt; // `held` y `gone` solo existen en La Granja (storm.js)
    const sp = Math.hypot(t.vx, t.vy, t.vz); if (sp > CFG.maxSpeed) { const k = CFG.maxSpeed / sp; t.vx *= k; t.vy *= k; t.vz *= k; }
    t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt; t.air += dt;
    // Colisiones
    const fixed = w.near(t.x, t.z), nF = t.held || t.gone ? 0 : fixed.length, nA = t.held || t.gone ? 0 : t.y < w.low ? nF + w.movers.length : nF;
    for (let pass = 0; pass < 2; pass++) for (let si = 0; si < nA; si++) { const s = si < nF ? fixed[si] : w.movers[si - nF];
      const d = sphereHit(s, t.x, t.y, t.z, t.r, hit); if (d <= 0) continue;
      t.x += hit.x * d; t.y += hit.y * d; t.z += hit.z * d;
      const vn = t.vx * hit.x + t.vy * hit.y + t.vz * hit.z;
      if (hit.y > 0.55 && vn < 2) {
        if (s.launch) { if (live) { t.vx = s.launch.x; t.vy = s.launch.y; t.vz = s.launch.z; t.air = 1; t.stun = 0; t.flying = s.launch.to; this.emit('bounce', { t, s }); return; } }
        else if (s.bounce && (s.style !== 'elastic' || vn < -s.bounce)) {
          t.vy = s.style === 'elastic' ? -vn * 0.7 : Math.max(s.bounce, -vn * 0.9); t.stun = 0;
          if (s.style === 'elastic') { t.vx *= 0.35; t.vz *= 0.35; }
          if (s.orbit?.rail) { t.vx = t.vx * 0.5 + s.hx * s.home; t.vz = t.vz * 0.5 + s.hz * s.home; } else if (s.home) { const r = Math.hypot(t.x, t.z) || 1; t.vx = t.vx * 0.5 + t.x / r * s.home; t.vz = t.vz * 0.5 + t.z / r * s.home; }
          t.air = 1; t.flying = null; this.emit('bounce', { t, s }); return;
        }
        t.gn.x = hit.x; t.gn.y = hit.y; t.gn.z = hit.z;
        if (vn < -6 && t.air > 0.25) this.emit('land', { t, v: -vn });
        if (t.flying) { t.vx *= 0.45; t.vz *= 0.45; }
        t.air = 0; t.flying = null; t.spin = 0; t.gy = t.y; t.slip = s.ice ? 1 : 0;
        if (t.danger && s.style !== 'orbit') { t.danger = false; if (t.last && this.time - t.last.time < 12) t.score += CFG.score.save; this.emit('saved', { t }); }
      }
      if (vn < 0) {
        if (s.kick && Math.abs(hit.y) < 0.6) {
          const k = s.kick - vn; t.vx += hit.x * k; t.vz += hit.z * k; t.vy = Math.max(t.vy, 6); t.stun = 0.35; t.air = 1; this.emit('bumper', { t, s }); continue;
        }
        const e = vn < -10 ? (t.stun > 0 ? 0.42 : 0.24) : 0;
        t.vx -= hit.x * vn * (1 + e); t.vy -= hit.y * vn * (1 + e); t.vz -= hit.z * vn * (1 + e);
        if (Math.abs(hit.y) < 0.5 && vn < -9) this.emit('crash', { t, v: -vn });
      }
    }
    // Inclinación visual
    const tgt = t.air < 0.12 ? t.gn : { x: -t.vx * 0.006, y: 1, z: -t.vz * 0.006 }, k = 1 - Math.exp(-(t.air < 0.12 ? 13 : 2.5) * dt), u = t.up;
    u.x += (tgt.x - u.x) * k; u.y += (tgt.y - u.y) * k; u.z += (tgt.z - u.z) * k; const um = Math.hypot(u.x, u.y, u.z); u.x /= um; u.y /= um; u.z /= um;
    if (this.map.free ? t.air > .5 && !t.flying && t.y < t.gy - 5 && !w.ground(t.x, t.z, t.y, false) : t.y < -3.5) t.danger = true;
    if (t.y < CFG.killY) return this.kill(t, 'fall');
    if (this.state !== 'play') return;
    // Disparos
    if (I.fire && t.cdA <= 0) { t.cdA = CFG.shell.cd * (t.ai ? this.diff.fire : 1); this.shoot(t, 'shell'); }
    if (I.impact && t.cdB <= 0) { t.cdB = CFG.impact.cd * (t.ai ? 1.15 : 1) * (t.over > 0 ? W.over.cd : 1) * (this.impactCd || 1); this.shoot(t, 'impact'); }
  }

  muzzle(t) {
    const z = t.r / T.r, c = Math.cos(t.aimPitch), d = { x: Math.sin(t.aimYaw) * c, y: Math.sin(t.aimPitch), z: Math.cos(t.aimYaw) * c };
    return { x: t.x + d.x * 2.5 * z, y: t.y + 0.75 * z + d.y * 2.5 * z, z: t.z + d.z * 2.5 * z, d };
  }
  shoot(t, kind) {
    const m = this.muzzle(t), c = CFG[kind], v = c.speed;
    const s = { kind, by: t, x: m.x, y: m.y, z: m.z, vx: m.d.x * v + t.vx * 0.25, vy: m.d.y * v, vz: m.d.z * v + t.vz * 0.25, life: c.life, super: kind === 'impact' && t.over > 0, dm: t.giant > 0 ? W.giant.dmg : 1 };
    this.emit('fire', { t, kind, m });
    if (this.world.inside(m.x, m.y, m.z, 0.1)) return this.explode(s, null);
    if (kind === 'impact') { t.vx -= m.d.x * 4; t.vz -= m.d.z * 4; }
    this.shots.push(s);
  }
  fly(dt) {
    const h = dt / 2;
    for (let i = this.shots.length; i--;) {
      const s = this.shots[i]; let dead = false; s.life -= dt;
      for (let j = 0; j < 2 && !dead; j++) {
        s.vy -= CFG[s.kind].g * h; s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h;
        const re = s.kind === 'impact' ? 0.8 : 0.45;
        for (const t of this.tanks) if (t.alive && t !== s.by && !this.ally(s.by, t) && (t.x - s.x) ** 2 + (t.y - s.y) ** 2 + (t.z - s.z) ** 2 < (t.r + re) ** 2) { this.explode(s, t); dead = true; break; }
        if (!dead && this.sols.length) for (const o of this.sols) if (o.alive && o.t !== s.by && o.safe <= 0 && !o.ghost && (o.x - s.x) ** 2 + (o.y + .2 - s.y) ** 2 + (o.z - s.z) ** 2 < (CFG.soldier.body + re * .5) ** 2) { this.explode(s, null); dead = true; break; }
        if (!dead && this.world.inside(s.x, s.y, s.z, 0.12)) { this.explode(s, null); dead = true; }
      }
      if (!dead && s.life <= 0) { this.explode(s, null); dead = true; }
      if (dead) this.shots.splice(i, 1);
    }
  }
  explode(s, direct) {
    const c = CFG[s.kind], pv = Math.hypot(s.vx, s.vz) || 1;
    this.emit('boom', { super: s.super, kind: s.kind, x: s.x, y: s.y, z: s.z, direct, by: s.by });
    if (this.sols.length) this.scorch(s);
    for (const t of this.tanks) {
      if (!t.alive) continue;
      const dx = t.x - s.x, dy = t.y - s.y, dz = t.z - s.z, d = Math.max(0, Math.hypot(dx, dy, dz) - t.r + 0.4);
      if (t !== direct && d > c.radius) continue;
      const own = t === s.by; if (own && s.kind === 'shell' || this.ally(s.by, t)) continue;
      if (!own && t.shield > 0) { this.emit('block', { t, by: s.by, x: s.x, y: s.y, z: s.z }); continue; } // el escudo para daño y empuje
      const f = t === direct ? 1 : 1 - 0.65 * d / c.radius, h = Math.hypot(dx, dz) || 1;
      let ux = dx / h, uz = dz / h;
      if (!own) { ux = ux * 0.35 + s.vx / pv * 0.75; uz = uz * 0.35 + s.vz / pv * 0.75; const m = Math.hypot(ux, uz) || 1; ux /= m; uz /= m; }
      if (s.kind === 'impact') {
        // Mientras más dañado, más vuela
        const k = f * (own ? c.self : 1 + 0.55 * (1 - t.hp / t.max)) * (this.sudden ? 1.5 : 1) * (t.giant > 0 && !own ? W.giant.weight : 1), sh = s.super ? W.over.h : 1, sv = s.super ? W.over.v : 1;
        t.vx = t.vx * 0.4 + ux * c.knockH * k * sh; t.vz = t.vz * 0.4 + uz * c.knockH * k * sh; t.vy = Math.max(t.vy, 0) + c.knockV * (own ? 1 : Math.min(k, 1.35)) * sv; t.air = 1;
        if (!own) { t.stun = 0.75; t.spin = (this.rnd() < 0.5 ? -1 : 1) * (5 + 4 * k); }
      } else { t.vx += ux * c.knock * f; t.vz += uz * c.knock * f; }
      if (!own) this.hurt(t, s.soft ? 0 : (t === direct ? c.dmg : s.kind === 'shell' ? c.splash * f : c.dmg * f) * (s.dm || 1), s.by, s.kind);
    }
  }
  hurt(t, dmg, by, kind) {
    if (this.state !== 'play' || t.shield > 0) return;
    t.hp -= dmg; if (by) { t.last = { by, time: this.time, kind }; by.score += Math.round(kind === 'impact' ? CFG.score.impact : CFG.score.hit); }
    this.emit('hurt', { t, dmg, by, kind });
    if (t.hp <= 0) this.kill(t, 'shot');
  }
  bump() {
    const A = this.tanks;
    for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
      const a = A[i], b = A[j]; if (!a.alive || !b.alive) continue;
      let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; const D2 = a.r + b.r + 0.25, d = Math.hypot(dx, dy, dz); if (d > D2 || d < 1e-4) continue;
      dx /= d; dy /= d; dz /= d; const o = (D2 - d) / 2;
      a.x -= dx * o; a.y -= dy * o; a.z -= dz * o; b.x += dx * o; b.y += dy * o; b.z += dz * o;
      const v = (b.vx - a.vx) * dx + (b.vy - a.vy) * dy + (b.vz - a.vz) * dz; if (v >= 0) continue;
      const ma = a.giant > 0 ? 3 : 1, mb = b.giant > 0 ? 3 : 1, J = -v * 1.7 / (ma + mb), ja = J * mb, jb = J * ma; a.vx -= dx * ja; a.vy -= dy * ja; a.vz -= dz * ja; b.vx += dx * jb; b.vy += dy * jb; b.vz += dz * jb;
      if (-v > CFG.ram.min) {
        const sa = a.vx * a.vx + a.vz * a.vz; this.emit('ram', { a, b, v: -v });
        const dm = (-v - CFG.ram.min + 4) * CFG.ram.dmg; a.stun = b.stun = 0.25; this.hurt(a, dm * 0.6, b, 'ram'); if (b.alive) this.hurt(b, dm * 0.6, a, 'ram'); void sa;
      }
    }
  }
  kill(t, how) {
    if (!t.alive) return;
    t.alive = false; t.hp = Math.max(0, t.hp); t.place = this.alive() + 1;
    const by = t.last && this.time - t.last.time < CFG.creditTime && t.last.by !== t ? t.last.by : null;
    if (by) { by.kills++; by.score += how === 'fall' ? CFG.score.ringOut : CFG.score.kill; }
    const s = this.soldiers && this.state === 'play' && !t.sol ? t.sol = new Soldier(t, this, how) : null; // una sola vez por tanque
    this.emit('kill', { t, by, how, sol: s });
    if (s) { this.sols.push(s); this.emit('eject', { s, how }); } else this.out(t, by);
  }
  /** El participante queda fuera; si solo queda uno, gana. */
  out(t, by) {
    t.place = this.alive() + 1; const L = this.tanks.filter(q => this.in(q));
    if (this.state === 'play' && L.length <= 1) {
      this.state = 'over'; const w = L[0] || by || null; this.winner = w;
      if (w) { w.place = 1; w.score += CFG.score.win; } this.emit('over', { winner: w });
    }
  }
}
Object.assign(Match.prototype, Reserve);
