// Zona de Combate: seis contra seis a pie. Reglas, movimiento, armas e inteligencia; no sabe nada de gráficos: emite sucesos como las demás partidas.
// Los números de este archivo son propios del modo: el soldado de emergencia de Sky Wars se mueve igual que siempre.
import { CFG, ROSTER } from '../config.js';
import { World, sphereHit, clamp, wrap, lob } from './physics.js';
import { villa, LIM, CARRIL } from './villa.js';
import { Soldier, camina } from './soldier.js';
import { Red } from './red.js';
const hip = Math.hypot, hit = { x: 0, y: 0, z: 0 };
export const ZONA = {
  tiempo: 300, meta: 40, vuelve: 5, porEquipo: 6,
  r: .42, alto: 1.5, bajo: 1.08, paso: .8, // tamaño: de pie, agachado y escalón que sube andando
  // velocidad, aceleración y salto: los de CFG.soldier, como en los demás modos
  desliza: { v: 12.2, t: .62, cd: 1.1, min: 7.4 }, // agacharse corriendo a tope
  levanta: .8, // segundos en ponerse de pie tras volar
  vida: 100, calma: 4, cura: 26, protege: 2, // segundos sin recibir daño para curarse y vida por segundo
  cohete: { speed: 64, g: 3, cd: .42, dmg: 30, onda: 12, radio: 2.1, vida: 2.4, cargador: 8, recarga: 1.7 },
  empuje: { speed: 46, g: 7, cd: .5, dmg: 26, onda: 16, radio: 4.4, vida: 2.6, cargas: 2 /* por vida: no se recargan hasta reaparecer */, h: 12.5, v: 19 /* al rival: sale por encima de los tejados */, yo: { h: 7.5, v: 13 } /* a uno mismo, apuntando al suelo: un gran salto sin perder el control */ },
};
/** Rivales y compañeros: reacción (s), dispersión (rad), giro (rad/s), daño que hacen al jugador y pausa entre ráfagas. */
const NIVEL = { facil: { react: .62, err: .115, giro: 4.2, dmg: .62, pausa: [1.1, 2.3], adel: .45 }, normal: { react: .40, err: .082, giro: 6, dmg: .8, pausa: [.8, 1.8], adel: .75 }, dificil: { react: .22, err: .058, giro: 9, dmg: 1, pausa: [.65, 1.45], adel: .95 } };
export const EQUIPO = [{ n: 'Azul', c: 0x2b7be4 }, { n: 'Rojo', c: 0xe23f34 }];
export const ORDEN = ['ataca', 'ataca', 'ataca', 'apoyo', 'guarda', 'guarda']; // en el asedio: qué hace cada compañero o rival
const NOMBRES = [...ROSTER.slice(1).map(r => r.name), 'Bujía', 'Voltaje', 'Tornillo', 'Relámpago'];

class Infante {
  constructor(m, id, team, name, ai) {
    this.m = m; this.id = id; this.team = team; this.name = name; this.ai = ai; this.soldier = this.tac = true; this.color = EQUIPO[team].c; this.r = ZONA.r; this.max = ZONA.vida; this.bajas = this.caidas = this.score = this.racha = this.asist = 0; this.shield = this.frozen = this.giant = 0; this.gn = { x: 0, y: 1, z: 0 };
    this.t = { id, name, color: this.color, sol: this }; this.input = { mx: 0, mz: 0, yaw: 0, pitch: 0, fire: false, impact: false, jump: false, baja: false, mira: false, recarga: false }; this.alive = false; this.wait = 0; this.main = !ai && !m.demo; /* el jugador lleva su personaje */ this.x = this.y = this.z = 0; this.yaw = this.aimYaw = this.aimPitch = 0; if (ai) this.cabeza = new Cabeza(this, m);
  }
  nace(p) {
    Object.assign(this, { x: p.x, y: p.y + this.r, z: p.z, px: p.x, py: p.y + this.r, pz: p.z, vx: 0, vy: 0, vz: 0, yaw: p.yaw, aimYaw: p.yaw, aimPitch: 0, air: 0, hp: ZONA.vida, alive: true, wait: 0, safe: ZONA.protege, balas: ZONA.cohete.cargador, rec: 0, ch: ZONA.empuje.cargas, rag: 0, ragT: 0, ragQ: 0, ragL: 0, cdA: .3, cdB: .3, dolor: 99, baja: false, alt: ZONA.alto, desl: 0, cdD: 0, cdJ: 0, jumps: 1, chute: false, flying: false, home: null, emp: 0, tiro: 9, mira: false, corre: false, mag: 0, ult: null, da: {} }); this.input.yaw = p.yaw; this.input.pitch = 0; this.input.baja = this.input.jump = false; this.cabeza?.nace();
  }
  step(dt, live) {
    const Z = ZONA, m = this.m, w = m.world, I = this.input; this.px = this.x; this.py = this.y; this.pz = this.z; for (const k of ['cdA', 'cdB', 'safe', 'cdD', 'cdJ', 'emp']) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt); this.dolor += dt; this.tiro += dt;
    const gi = this.ai ? m.nivel.giro : 14; this.aimYaw = wrap(this.aimYaw + clamp(wrap(I.yaw - this.aimYaw), -gi * dt, gi * dt)); this.aimPitch += clamp(clamp(I.pitch, -1.2, 1.1) - this.aimPitch, -gi * dt, gi * dt);
    if (this.hp < this.max && this.dolor > Z.calma) this.hp = Math.min(this.max, this.hp + Z.cura * dt);
    // Cargador y cargas de impulso
    if (this.rec > 0) { this.rec -= dt; if (this.rec <= 0) { this.rec = 0; this.balas = Z.cohete.cargador; m.emit('zlista', { s: this }); } } else if ((this.balas <= 0 || I.recarga && this.balas < Z.cohete.cargador) && live) { this.rec = this.recT = Z.cohete.recarga; m.emit('zrecarga', { s: this }); } I.recarga = false;
    if (this.rag) { I.mx = I.mz = 0; I.fire = I.impact = I.jump = I.baja = I.mira = false; this.desl = 0; } /* hecho un muñeco: ni camina ni dispara */
    const l = hip(I.mx, I.mz), mag = this.mag = live && l > .12 ? Math.min(1, l) : 0, ux = mag ? I.mx / l : 0, uz = mag ? I.mz / l : 0, ground = this.air < .06, sp = hip(this.vx, this.vz); this.mira = I.mira && live;
    // Postura: agacharse corriendo a tope es deslizarse
    if (I.baja && !this.baja && live) { this.baja = true; if (ground && sp > Z.desliza.min && this.cdD <= 0) { this.desl = Z.desliza.t; this.cdD = Z.desliza.cd + Z.desliza.t; const k = Math.max(sp, Z.desliza.v) / sp; this.vx *= k; this.vz *= k; m.emit('zdesliza', { s: this }); } } else if (!I.baja && this.baja && this.desl <= 0 && this.hayAltura()) this.baja = false;
    if (this.desl > 0) { this.desl -= dt; if (this.desl <= 0 || !ground && this.air > .25 || sp < 3) this.desl = 0; } const at = this.baja || this.rag === 1 ? Z.bajo : Z.alto; this.alt += clamp(at - this.alt, -3.4 * dt, 3.4 * dt);
    this.corre = ground && mag > .85 && !this.baja;
    if (this.rag) { const q = Math.exp(-(ground ? this.rag === 2 ? 12 : this.gn.y > .93 ? 3.8 : .25 /* por tejados y escaleras resbala hasta abajo */ : .10) * dt); this.vx *= q; this.vz *= q; }
    else if (this.desl > 0) { const q = Math.exp(-.95 * dt); this.vx *= q; this.vz *= q; if (mag) { this.vx += ux * 5 * dt; this.vz += uz * 5 * dt; } }
    else { /* andar, correr, girar, saltar y doble salto: el mismo código y las mismas medidas que los soldados del resto del juego (core/soldier.js) */ this.flying = this.emp > 0; camina(this, dt, ground, this.baja ? mag * .45 : mag, ux, uz); if (I.jump && this.baja && !this.hayAltura()) I.jump = false; if (live) { const v = this.vy; Soldier.prototype.leap.call(this, m, I, ux, uz, mag); if (this.vy !== v) this.desl = 0; } }
    I.jump = false;
    this.vy = Math.max(-34, this.vy - CFG.gravity * dt); this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt; this.air += dt; this.choca(w, dt); if (this.y < -8) { const p = m.sitio(this); this.x = p.x; this.y = p.y + 1; this.z = p.z; this.vy = 0; }
    if (this.rag) this.trapo(dt); if (!live || this.rag) return; { if (I.impact && this.ch > 0 && this.cdB <= 0) { this.ch--; this.cdB = Z.empuje.cd; this.cdA = Math.max(this.cdA, .25); this.dispara('impact'); } else if (I.fire && this.rec <= 0 && this.cdA <= 0 && this.balas > 0) { this.balas--; this.cdA = Z.cohete.cd * (this.ai ? 1.25 : 1); this.dispara('rocket'); } }
  }
  /** El impulso lo alcanza: pierde el control y sale volando. */
  vuela(nx, nz, k) { this.rag = 1; this.ragT = this.ragQ = 0; this.desl = this.emp = 0; this.baja = false; this.rec = this.rec > 0 ? this.rec : 0; this.m.emit('zvuela', { s: this, dx: nx, dz: nz, k }); }
  /** Muñeco de trapo: rueda hasta quedarse quieto, se levanta y recupera el mando. */
  trapo(dt) {
    this.ragT += dt; if (this.rag === 1) { if (this.air < .06 && hip(this.vx, this.vz) < 2.6 && this.gn.y > .8) this.ragQ += dt; if (this.ragQ > .16 || this.ragT > 7) { this.rag = 2; this.ragL = this.ragM = ZONA.levanta; this.m.emit('zlevanta', { s: this }); } }
    else if ((this.ragL -= dt) <= 0) { this.rag = 0; this.baja = !this.hayAltura(); if (this.cabeza) { this.cabeza.R = null; this.cabeza.tp = 0; } }
  }
  /** ¿Hay sitio encima para ponerse de pie? */
  hayAltura() { const y = this.y - this.r; for (const s of this.m.world.near(this.x, this.z)) { if (s.style === 'limite' || s.lo > y + ZONA.alto || s.hi < y + 1) continue; if (sphereHit(s, this.x, y + ZONA.alto - this.r, this.z, this.r - .06, hit) > 0) return false; } return true; }
  /** Dos esferas: los pies y la cabeza. Los escalones bajos se suben andando. */
  choca(w, dt) {
    const L = w.near(this.x, this.z), up = this.alt - this.r * 2; let suelo = false; for (let pass = 0; pass < 2; pass++) for (const s of L) {
      let d = sphereHit(s, this.x, this.y, this.z, this.r, hit); if (d > 0) {
        if (s.launch && hit.y > .5 && !this.rag && this.m.state === 'play') { const l = s.launch; this.vx = l.x; this.vy = l.y; this.vz = l.z; this.y += d; this.air = 1; this.jumps = 1; this.emp = 2 * l.y / CFG.gravity; this.desl = 0; this.baja = false; this.cabeza?.vuelo(l.to); this.m.emit('sbounce', { s: this, pad: s }); return; }
        if (hit.y < .6 && hit.y > -.3 && this.air < .12 && this.mag) { const f = this.y - this.r, g = w.ground(this.x - hit.x * (this.r + .25), this.z - hit.z * (this.r + .25), f + ZONA.paso + .05, false); if (g && g.y > f + .015 && g.y - f <= ZONA.paso) { this.y += Math.min(g.y - f + .02, 9 * dt); this.vy = Math.max(this.vy, 0); this.air = 0; continue; } }
        this.x += hit.x * d; this.y += hit.y * d; this.z += hit.z * d; const vn = this.vx * hit.x + this.vy * hit.y + this.vz * hit.z; if (this.rag === 1 && vn < (hit.y > .55 ? -5.5 : -3) && hit.y > -.55) { /* bota como un juguete */ const e = hit.y > .55 ? 1.34 : 1.5, q = hit.y > .55 ? .74 : .9; this.vx = (this.vx - hit.x * vn * e) * q; this.vy -= hit.y * vn * e; this.vz = (this.vz - hit.z * vn * e) * q; this.air = Math.max(this.air, .17); this.m.emit('zrebota', { s: this, v: -vn, suelo: hit.y > .55 }); continue; } if (hit.y > .55 && vn < 2) { const n = this.gn; n.x = hit.x; n.y = hit.y; n.z = hit.z; if (this.air > .16) { this.m.emit('sland', { s: this, v: Math.max(0, -vn) }); this.emp = 0; } this.air = 0; this.jumps = 1; suelo = true; } if (vn < 0) { this.vx -= hit.x * vn; this.vy -= hit.y * vn; this.vz -= hit.z * vn; } }
      if (this.rag && s.hi > this.y) { /* tumbado ocupa más a lo ancho: no se mete en las paredes */ d = sphereHit(s, this.x, this.y + .25, this.z, .64, hit); if (d > 0 && Math.abs(hit.y) < .5) { this.x += hit.x * d; this.z += hit.z * d; const vn = this.vx * hit.x + this.vz * hit.z; if (vn < 0) { const e = vn < -3 ? 1.5 : 1; this.vx -= hit.x * vn * e; this.vz -= hit.z * vn * e; if (vn < -3) this.m.emit('zrebota', { s: this, v: -vn, suelo: false }); } } }
      if (up > .1 && s.hi > this.y) { d = sphereHit(s, this.x, this.y + up, this.z, this.r, hit); if (d > 0 && hit.y < .5) { this.x += hit.x * d; this.z += hit.z * d; if (hit.y < 0) this.y += hit.y * d; const vn = this.vx * hit.x + this.vy * hit.y + this.vz * hit.z; if (vn < 0) { this.vx -= hit.x * vn; if (hit.y < -.3) this.vy -= hit.y * vn; this.vz -= hit.z * vn; } } }
    } void suelo;
  }
  dispara(kind) {
    const c = kind === 'rocket' ? ZONA.cohete : ZONA.empuje, h = Math.cos(this.aimPitch), d = { x: Math.sin(this.aimYaw) * h, y: Math.sin(this.aimPitch), z: Math.cos(this.aimYaw) * h }, y0 = this.y - this.r + this.alt * .70; let k = .85, x = this.x + d.x * k - d.z * .26, y = y0 + d.y * k, z = this.z + d.z * k + d.x * .26; this.tiro = 0; this.safe = 0;
    this.m.emit('sfire', { s: this, kind, m: { x, y, z, d } }); const q = { kind, by: this, team: this.team, x, y, z, vx: d.x * c.speed, vy: d.y * c.speed, vz: d.z * c.speed, life: c.vida, c }; if (kind === 'impact') { this.vx -= d.x * 2; this.vz -= d.z * 2; }
    if (this.m.world.inside(x, y, z, .04) || !this.m.world.sees({ x: this.x, y: y0, z: this.z }, q, .15)) { q.x = this.x + d.x * .3; q.y = y0; q.z = this.z + d.z * .3; return this.m.estalla(q, null); } this.m.shots.push(q);
  }
}

export class Zona {
  constructor({ difficulty = 'normal', demo = false, rnd = Math.random, countdown = 3.6, map = null } = {}) {
    const M = this.map = map || villa(); this.lim = M.lim || LIM; this.carril = M.carril || CARRIL; this.foot = true; this.world = new World(M.solids); this.red = (Zona.redes ||= {})[M.id] ||= new Red(this.world, this.lim, 7, M.fondo, M.solids.filter(s => s.launch)); this.red.W = this.world; this.diff = CFG.difficulty[difficulty]; this.nivel = NIVEL[difficulty]; this.rnd = rnd; this.demo = demo; this.events = []; this.shots = []; this.tanks = []; this.pickups = []; this.time = 0; this.left = ZONA.tiempo; this.clock = countdown; this.state = countdown > 0 ? 'countdown' : 'play'; this.puntos = [0, 0]; this.team = -1; this.winner = null; this.sudden = false; this.cola = 0;
    const N = NOMBRES.slice(), P = ZONA.porEquipo; this.sols = Array.from({ length: P * 2 }, (_, i) => { const team = i < P ? 0 : 1, yo = !demo && i === 0; return new Infante(this, i, team, yo ? 'Tú' : N.shift(), !yo); }); this.player = demo ? null : this.sols[0]; this.sols.forEach(s => s.nace(M.spawns[s.team][s.id % P])); this.nav = { near: () => null, path: () => null, shore: () => null };
  }
  emit(type, d) { this.events.push({ type, ...d }); }
  ally(a, b) { return a.team === b.team; }
  alive() { return this.sols.filter(s => s.alive).length; }
  foes() { return []; }
  in() { return true; }
  step(dt = CFG.step) {
    if (this.state === 'countdown') { const a = Math.ceil(this.clock); this.clock -= dt; const b = Math.ceil(this.clock); if (a !== b && b <= 3) this.emit('count', { n: Math.max(0, b) }); if (this.clock <= 0) this.state = 'play'; } const live = this.state === 'play';
    if (live) { this.time += dt; const a = Math.ceil(this.left); this.left = Math.max(0, this.left - dt); const b = Math.ceil(this.left); if (a !== b && (b === 60 || b <= 10 && b > 0)) this.emit('clock', { n: b }); }
    this.cola -= dt; for (const s of this.sols) { if (!s.alive) { if (live && (s.wait -= dt) <= 0) { s.nace(this.sitio(s)); this.emit('znace', { s }); } continue; } if (live && s.ai) s.cabeza.piensa(dt); s.step(dt, live); }
    this.separa(); this.balas(dt); if (live) this.juzga(dt);
  }
  /** ¿Se acabó? Tiempo o eliminaciones; el asedio (core/asedio.js) tiene su propia regla. */
  juzga() { if (this.left <= 0 || Math.max(...this.puntos) >= ZONA.meta) this.fin(); }
  fin() { const [a, b] = this.puntos; this.state = 'over'; this.team = a === b ? -1 : a > b ? 0 : 1; this.emit('zfin', { team: this.team }); for (const s of this.sols) { s.input.fire = s.input.impact = s.input.baja = false; } }
  /** Dónde reaparecer: en su base, en el punto más lejano del enemigo; si se la tomaron, en uno de los flancos. */
  sitio(s) { let b = null, m = -1e9; const E = this.sols.filter(o => o.alive && o.team !== s.team), A = this.sols.filter(o => o.alive && o.team === s.team && o !== s); for (const [L, k] of [[this.map.spawns[s.team], 6], [this.map.alternas[s.team], 0]]) for (const p of L) { let d = 40; for (const o of E) { const e = hip(o.x - p.x, o.z - p.z); d = Math.min(d, e); } for (const o of A) if (hip(o.x - p.x, o.z - p.z) < 1.4) d -= 12; d += k + this.rnd() * 3; if (d > m) { m = d; b = p; } } return b; }
  /** Dos soldados no ocupan el mismo sitio. */
  separa() { const S = this.sols; for (let i = 0; i < S.length; i++) if (S[i].alive) for (let j = i + 1; j < S.length; j++) { const a = S[i], b = S[j]; if (!b.alive || Math.abs(a.y - b.y) > 1.3) continue; const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz; if (d2 > .72 || d2 < 1e-6) continue; const d = Math.sqrt(d2), k = (.85 - d) / d * .5; if (k <= 0) continue; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; } }
  balas(dt) {
    const w = this.world; this.shots = this.shots.filter(q => {
      q.life -= dt; q.vy -= q.c.g * dt; const n = q.kind === 'rocket' ? 2 : 1; for (let i = 0; i < n; i++) { q.x += q.vx * dt / n; q.y += q.vy * dt / n; q.z += q.vz * dt / n; for (const s of this.sols) if (s.alive && s.team !== q.team) { const y0 = s.y - s.r, dy = q.y - y0; if (dy < -.15 || dy > s.alt + .14) continue; const dx = q.x - s.x, dz = q.z - s.z, R = q.kind === 'rocket' ? .56 : .75; if (dx * dx + dz * dz < R * R) { this.estalla(q, s); return false; } } } 
      if (this.cr && this.golpea(q)) return false; const den = w.inside(q.x, q.y, q.z, .05); if (den) for (let k = 0; k < 8 && w.inside(q.x, q.y, q.z, .02); k++) { q.x -= q.vx * dt * .14; q.y -= q.vy * dt * .14; q.z -= q.vz * dt * .14; } /* estalla sobre la superficie, no dentro: si no, la onda queda tapada por el propio suelo */
      if (q.life <= 0 || den) { this.estalla(q, null); return false; } return true;
    });
  }
  /** Explosión: golpe directo más onda. El impulso además empuja, también a quien lo dispara (sin herirlo). */
  estalla(q, dir) {
    const im = q.kind === 'impact', c = q.c, v = hip(q.vx, q.vz) || 1; let dio = false, mata = false; for (const s of this.sols) { if (!s.alive) continue; const yo = s === q.by; if (s.team === q.team && !(yo && im)) continue; const cy = s.y - s.r + s.alt * .5, dx = s.x - q.x, dy = cy - q.y, dz = s.z - q.z, d = Math.max(0, hip(dx, dy, dz) - .55); if (s !== dir && d > c.radio) continue; if (s !== dir && !this.world.sees({ x: q.x - q.vx / v * .15, y: q.y + .2, z: q.z - q.vz / v * .15 }, { x: s.x, y: cy, z: s.z }, .6)) continue; const k = s === dir ? 1 : 1 - d / c.radio;
      if (im && s.safe <= 0) { let nx = dx, nz = dz, L = hip(nx, nz); if (s === dir || L < .2) { nx = q.vx; nz = q.vz; L = v; } const F = yo ? c.yo : c, f = F.h * (.45 + .55 * k); s.vx += nx / L * f; s.vz += nz / L * f; s.vy = Math.max(s.vy, F.v * (.62 + .38 * k)); s.air = Math.max(s.air, .17); s.emp = .5; s.desl = 0; if (!yo) s.vuela(nx / L, nz / L, k); }
      if (yo) continue; dio = true; mata = this.hiere(s, q.by, (s === dir ? c.dmg : c.onda * k), q) || mata; }
    this.emit('zboom', { kind: q.kind, x: q.x, y: q.y, z: q.z, by: q.by, dio, mata });
  }
  hiere(s, by, dmg, q) {
    if (s.safe > 0 || this.state !== 'play') { if (s.safe > 0) this.emit('zescudo', { s, by }); return false; } if (by.ai && s === this.player) dmg *= this.nivel.dmg; s.hp -= dmg; s.dolor = 0; s.ult = by; s.da[by.id] = this.time; by.score += dmg * .5; s.cabeza?.golpe(by); this.emit('zdano', { s, by, dmg, x: q.x, z: q.z });
    if (s.hp > 0) return false; s.hp = 0; s.alive = false; s.wait = ZONA.vuelve; s.caidas++; s.racha = 0; by.bajas++; by.racha++; by.score += 100; for (const id in s.da) if (+id !== by.id && this.time - s.da[id] < 6) { const o = this.sols[id]; o.asist++; o.score += 40; } if (this.puntos[by.team] < (this.meta || ZONA.meta)) this.puntos[by.team]++; const v = hip(q.vx, q.vz) || 1; this.emit('sdie', { s, t: s.t, by, how: 'shot', im: q.kind === 'impact', dx: q.vx / v, dz: q.vz / v }); return true;
  }
}

/** Inteligencia: mismos mandos que el jugador. Va por rutas distintas, se cubre, dispara a ráfagas y falla según la dificultad. */
class Cabeza {
  constructor(s, m) { this.s = s; this.m = m; const r = m.rnd; this.carril = [-1, 0, 1][s.id % 3]; this.valor = .35 + r() * .6; this.zurdo = r() < .5 ? 1 : -1; this.nace(); }
  nace() { const r = this.m.rnd; this.o = null; this.R = null; this.i = 0; this.tm = r() * .3; this.tr = 0; this.ve = 0; this.raf = 0; this.tp = r(); this.lado = 1; this.tl = 0; this.ey = this.ep = 0; this.prisa = true; this.quieto = 0; this.qx = this.qz = 0; this.huye = 0; this.oido = null; this.ab = 0; this.te = 0; this.fase = 0; this.esp = 0; if (r() < .3) this.carril = [-1, 0, 1][r() * 3 | 0]; }
  golpe(by) { if (!this.o) { this.oido = { x: by.x, y: by.y, z: by.z, t: 1.6 }; } this.tm = Math.min(this.tm, .08); if (this.s.hp < 42 && this.m.rnd() < .55 && this.huye <= 0) { this.huye = 2.6; this.R = null; } }
  /** Una lanzadera lo manda lejos: si no era su camino, busca otro al caer. */
  vuelo(to) { const N = this.m.red, a = this.R?.[Math.min(this.i + 1, this.R.length - 1)], b = this.R?.[this.i]; for (const k of [a, b]) if (k !== undefined && hip(N.X[k] - to.x, N.Z[k] - to.z) < 6) { this.i = this.R.indexOf(k); return; } this.R = null; this.tp = 1.4; }
  /** Busca blanco: delante a cualquier distancia útil, muy cerca en cualquier dirección. */
  mira() {
    const s = this.s, m = this.m; let b = 1e9, o = null; const ojo = { x: s.x, y: s.y - s.r + s.alt * .85, z: s.z }; for (const e of m.sols) { if (!e.alive || e.team === s.team) continue; const dx = e.x - s.x, dz = e.z - s.z, d = hip(dx, dz); if (d > 52) continue; const a = Math.abs(wrap(Math.atan2(dx, dz) - s.aimYaw)); if (a > 1.05 && d > 7 && e !== this.o && !(e.tiro < .3 && d < 24)) continue; const c = d + a * 5 - (e === this.o ? 7 : 0) + (e.safe > 0 ? 15 : 0) + (e.rag ? 14 : 0) /* a quien va por los aires, lo dejan en paz si hay otro */; if (c >= b) continue; if (!m.world.sees(ojo, { x: e.x, y: e.y - e.r + e.alt * .72, z: e.z }, .7)) continue; b = c; o = e; }
    if (m.cr) { const c = m.blanco(s), d = c ? hip(c.x - s.x, c.z - s.z) : 1e9; if (d < 23 && 13 + d * .1 < b && m.world.sees(ojo, { x: c.x, y: c.y + 2.4, z: c.z }, 3.4)) o = c; }
    if (o !== this.o) { if (o) { this.ve = -m.nivel.react * (.7 + m.rnd() * .7); this.te = 0; } else if (this.o && !this.o.cristal) this.oido = { x: this.o.x, y: this.o.y, z: this.o.z, t: 3 }; this.o = o; }
  }
  /** Elige a dónde ir: a cubrirse, a donde oyó algo o hacia el frente por su carril. */
  destino() {
    const s = this.s, m = this.m, N = m.red, r = m.rnd, P = m.map.puntos; let g = null; const E = m.sols.filter(o => o.alive && o.team !== s.team);
    if (this.huye > 0 && E.length) { let b = 1e9; for (const p of P) { const d = hip(p.x - s.x, p.z - s.z); if (d > 24 || d < 2) continue; let k = d; for (const e of E) if (hip(e.x - p.x, e.z - p.z) < 34 && m.world.sees({ x: p.x, y: p.y + 1, z: p.z }, { x: e.x, y: e.y + .6, z: e.z }, .8)) k += 16; if (k < b) { b = k; g = p; } } }
    else if (this.oido && r() < .7) { g = this.oido; } else if (m.cr) g = m.mision(s, this); else { let b = 1e9, cx = 0, cz = 0; for (const e of E) { cx += e.x; cz += e.z; } if (E.length) { cx /= E.length; cz /= E.length; } const f = s.team ? -1 : 1; for (const p of P) { const d = hip(p.x - s.x, p.z - s.z); if (d < 5) continue; const k = hip(p.x - cx, p.z - cz) * .7 + d * .35 + Math.abs(p.z - this.carril * m.carril) * .8 + (p.y > 2 ? -5 * this.valor : 0) + r() * 26 + (p.x * f > m.lim.x * .6 ? 14 : 0); if (k < b) { b = k; g = p; } } if (r() < .25) this.carril = [-1, 0, 1][r() * 3 | 0]; }
    if (!g || m.cola > 0) return; m.cola = .05; /* una búsqueda de camino cada vez, para no juntar varias en un mismo cuadro */ const c = (g.lado ?? this.carril) * m.carril; this.R = N.ruta(N.cerca(s.x, s.y - s.r, s.z), N.cerca(g.x, g.y - (g.t ? s.r : 0), g.z), this.huye > 0 ? null : i => Math.min(.8, Math.abs(N.Z[i] - c) * .022)); this.i = 0; this.tp = 5 + r() * 4;
  }
  piensa(dt) {
    const s = this.s, m = this.m, I = s.input, r = m.rnd, N = m.red, D = m.nivel; I.fire = I.impact = false; this.huye -= dt; this.tp -= dt; this.te += dt; if (this.oido && (this.oido.t -= dt) <= 0) this.oido = null; if ((this.tm -= dt) <= 0) { this.tm = .16 + r() * .12; this.mira(); } const o = this.o && this.o.alive ? this.o : null; if (!o) this.o = null;
    const dist = o ? hip(o.x - s.x, o.z - s.z) : 99, lucha = o && this.huye <= 0; let mx = 0, mz = 0, v = 1;
    // ---- Pies ----
    if (lucha && dist < 30 && !(this.R && dist > 22)) { this.R = null; this.prisa = false; if ((this.tl -= dt) <= 0) { this.tl = .45 + r() * .9; this.lado = r() < .5 ? 1 : -1; this.av = dist > 17 ? .8 : dist < 7 ? -.75 : (r() - .45) * .8 * (this.valor + .4); this.pausa = r() < (s.rec > 0 ? 0 : .22); if (r() < .30) this.ab = .7 + r() * 1.1; if (r() < .12 && dist < 18) I.jump = true; } const ax = (o.x - s.x) / dist, az = (o.z - s.z) / dist; mx = ax * this.av - az * this.lado; mz = az * this.av + ax * this.lado; const l = hip(mx, mz) || 1; mx /= l; mz /= l; if (N.pisa(s.x + mx * 1.3, s.y - s.r, s.z + mz * 1.3) < 0) { if (N.pisa(s.x - mx * 1.3, s.y - s.r, s.z - mz * 1.3) >= 0 && s.air < .1) { this.lado *= -1; mx = -mx; mz = -mz; } else mx = mz = 0; } v = this.pausa ? 0 : .72; }
    else {
      this.prisa = !o; if (!this.R && this.tp <= .0 || !this.R && this.tp > 0 && this.huye > 0 || this.tp <= 0) this.destino(); if (!this.R) this.tp = Math.min(this.tp, .25 + r() * .3); else {
        const y = s.y - s.r, R = this.R; if (s.air < .1 && (this.ts = (this.ts || 0) - dt) <= 0) { this.ts = .14; for (let k = Math.min(R.length - 1, this.i + 7); k > this.i; k--) if (N.recto(s.x, y, s.z, R[k])) { this.i = k; break; } } let a = R[this.i], dx = N.X[a] - s.x, dz = N.Z[a] - s.z, d = hip(dx, dz); if (d < .55 && this.i < R.length - 1) { a = R[++this.i]; dx = N.X[a] - s.x; dz = N.Z[a] - s.z; d = hip(dx, dz); } if (this.i >= R.length - 1 && d < .8) { this.R = null; this.tp = .5 + r() * (this.huye > 0 ? 2 : 1.6); if (r() < .4) this.ab = this.tp; } else { mx = dx / (d || 1); mz = dz / (d || 1); if (N.Y[a] - y > .56 && d < 1.7 && s.air < .08) I.jump = true; } }
    }
    // Atasco: si quiere moverse y no avanza, salta y busca otro camino
    if ((mx || mz) && v) { if ((this.quieto += dt) > .7) { if (hip(s.x - this.qx, s.z - this.qz) < .5) { I.jump = true; this.R = null; this.tp = 0; this.lado *= -1; } this.quieto = 0; this.qx = s.x; this.qz = s.z; } } else { this.quieto = 0; this.qx = s.x; this.qz = s.z; }
    this.ab -= dt; I.baja = this.ab > 0 && !(this.prisa && this.R) && s.air < .2 || s.desl > 0; if (this.prisa && this.R && s.corre && s.cdD <= 0 && r() < dt * .10) { this.ab = .5; I.baja = true; } I.mx = mx * v; I.mz = mz * v; I.mira = false;
    // ---- Manos ----
    if (!o) { if (s.balas < 5 && s.rec <= 0) I.recarga = true; let yaw = I.yaw; if (this.oido && !this.R) yaw = Math.atan2(this.oido.x - s.x, this.oido.z - s.z); else if (mx || mz) yaw = Math.atan2(mx, mz) + Math.sin(m.time * 1.1 + s.id * 2) * .35; I.yaw = wrap(yaw); I.pitch *= Math.exp(-4 * dt); return; }
    this.ve += dt; const c = ZONA.cohete; if ((this.et = (this.et || 0) - dt) <= 0) { this.et = .28 + r() * .25; const e = D.err * (1 + 1.5 * Math.exp(-this.te / .9)) * (1 + Math.min(1, hip(o.vx, o.vz) / 9) * .5) * (s.baja ? .75 : 1); this.ey = (r() + r() - 1) * e * 1.5; this.ep = (r() + r() - 1) * e * .7; }
    let k = 0, x = 0, z = 0, h = 1; for (let i = 0; i < 2; i++) { x = o.x + o.vx * k * D.adel - s.x; z = o.z + o.vz * k * D.adel - s.z; h = hip(x, z) || 1; k = h / c.speed; } const y0 = s.y - s.r + s.alt * .70, ty = o.y - o.r + o.alt * (.35 + .25 * this.valor); I.yaw = wrap(Math.atan2(x, z) + this.ey + .26 / Math.max(3, h)); I.pitch = lob(h, ty - y0, c.speed, c.g) + this.ep; if (this.ve < 0) return;
    if (this.raf <= -.01) { this.raf += dt; if (this.raf > -.01) this.raf = 2 + r() * 4 | 0; return; } const listo = Math.abs(wrap(I.yaw - s.aimYaw)) < .07 && Math.abs(I.pitch - s.aimPitch) < .07; if (!listo || s.rec > 0) return; if (s.ch > 0 && !o.cristal && s.cdB <= 0 && dist < 13 && dist > 3 && r() < dt * 1.1) { I.impact = true; return; } if (s.cdA <= 0 && s.balas > 0) { I.fire = true; if (--this.raf <= 0) this.raf = -(D.pausa[0] + r() * (D.pausa[1] - D.pausa[0])); }
  }
}
