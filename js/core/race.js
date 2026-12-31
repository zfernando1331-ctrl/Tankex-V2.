// Tank Racing: tres vueltas contra siete rivales. Reglas, conducción y rivales; no sabe nada de gráficos: emite eventos como las demás partidas.
// La conducción es propia de este modo: los números de abajo no tocan CFG.tank, así que Sky Wars y Tank Soccer se mueven igual que siempre.
import { CFG, ROSTER } from '../config.js';
import { World, sphereHit, clamp, wrap, lob } from './physics.js';
import { PISTAS } from './circuitos.js';
const T = CFG.tank, hip = Math.hypot, hit = { x: 0, y: 0, z: 0 };
export const RACE = {
  vueltas: 3, vel: T.speed * 1.2, // 20 % más rápido que en los otros modos
  acel: 17, curva: 1.5,      // empuje al arrancar y cuánto se agota al acercarse a la punta: pesa al salir, empuja siempre
  freno: 27, suelta: 4.2, atras: 7, acelAtras: 13,
  giro: 2.05, giroPunta: 1.42, manoGiro: 8.5, // giro a media marcha, a tope y lo que tarda en responder el volante
  agarre: 7.4, agarreHielo: 1.35, agarreTierra: 4.6, conserva: .82, // conserva = parte de la velocidad que no se pierde al deslizar
  fuera: .62, atajo: .86,    // punta fuera de pista y en los atajos de tierra suelta
  turbo: 1.45, turboAcel: 46, turboT: 1.25, // solo en las zonas de turbo del suelo
  choque: .5, caja: .80, cajaVuelve: 9, golpe: 7.5, // al rozar una valla se pierde poco; al embestir una paca, la quinta parte
  caida: 15, perdido: 26, regreso: 1.15, quieto: 2.2,
  salto: 11.5, saltoCd: .55, // un salto: libra vallas, pacas y cohetes
  // Cohete: uno cada 10 s y sin guía, va a donde apunta el cañón. `speed` y `g` se llaman como en CFG para usar la misma puntería que Sky Wars
  cohete: { cd: 10, listo: 4, speed: 54, g: 7, vida: 3.2, r: .85, lleno: 2.6, radio: 4.6, alcance: 60, torreta: 11, frena: .36, sube: 9, stun: .6, inmune: 2.8 },
  red: { vy: 28, sobre: 6.5, sale: 13, iman: 62, lejos: 28 }, // trampolines: impulso, metros por encima de la pista, velocidad al aterrizar y ayuda para caer encima
};
/** Rivales: punta relativa, precisión, cuánto arriesgan y goma elástica (se acercan un poco si van lejos, aflojan si se escapan). */
const NIVEL = { facil: { v: .885, err: 1.5, curva: .86, atajo: .15, goma: [.03, .22], tiro: [13, 21], tregua: 12, esquiva: .1, punt: .17 }, normal: { v: .955, err: .9, curva: .97, atajo: .45, goma: [.05, .10], tiro: [10.5, 16], tregua: 8, esquiva: .3, punt: .11 }, dificil: { v: 1.0, err: .45, curva: 1.09, atajo: .8, goma: [.05, .035], tiro: [10, 12], tregua: 5, esquiva: .55, punt: .06 } };

/** Piloto automático: sigue la trazada, frena donde toca y esquiva. También lleva el tanque del jugador cuando ya cruzó la meta. */
class Piloto {
  constructor(t, m) { this.t = t; this.m = m; const r = m.rnd; this.q = (r() - .5) * 3.2; this.fase = r() * 9; this.v = 1 - r() * .035 - t.id * .004; this.lado = 0; this.via = null; this.pensado = -1; this.tq = 0; this.atasco = 0; this.tc = 2 + r() * 4; this.tb = r(); this.o = null; this.ey = this.ep = this.avisa = 0; this.visto = false; }
  think(dt) {
    const t = this.t, m = this.m, I = t.input, V = m.via, N = V.S.length, D = m.nivel, sp = hip(t.vx, t.vz); I.jump = I.fire = false; if (!t.fin) this.armas(dt, D);
    if (this.atasco > 0) { this.atasco -= dt; I.gas = -1; I.giro = this.vira; return; }
    // Atajos: se decide unos metros antes de cada entrada
    const s = ((t.s % V.L) + V.L) % V.L; if (!t.at) { for (const A of V.A) { const d = ((A.s0 - s) % V.L + V.L) % V.L, k = (t.vuelta || 0) * 10 + A.i; if (d < 34 && d > 4 && this.pensado !== k) { this.pensado = k; this.via = m.rnd() < D.atajo * A.ia * 2 ? A : null; } } if (this.via) { let d = ((this.via.s0 - s) % V.L + V.L) % V.L; if (d > V.L / 2) d -= V.L; if (d < -46) this.via = null; } } else this.via = t.at;
    // Punto al que mira: más lejos cuanto más corre
    const look = 6.5 + sp * .52; let tx, tz, kl = 0, P, q = 0; const A = this.via; let falta = 0; if (A && t.at !== A) { falta = ((A.s0 - s) % V.L + V.L) % V.L; if (falta > V.L / 2) falta -= V.L; } const enA = A && falta < look; // falta < 0: ya pasó la boca y todavía está entrando
    if (enA) { const u = t.at === A ? t.ak : Math.max(0, -falta / 2), i = u + (t.at === A ? look : Math.max(look * .6, look - Math.max(0, falta)) ) / 2, iM = Math.min(A.length - 1, Math.max(0, Math.round(i))); P = A[iM]; if (i >= A.length - 1) { P = V.S[(Math.round((A.s1 + (i - A.length + 1) * 2) / 2) % N + N) % N]; q = P.q; } for (let j = 0; j < 8; j++) { const p = A[Math.min(A.length - 1, Math.round(u) + j * 2)]; kl = Math.max(kl, p.kl * 1.25); } }
    else {
      const i0 = t.k; P = V.S[(i0 + Math.round(look / 2)) % N]; q = P.q;
      for (let j = 1; j < 17; j++) { const p = V.S[(i0 + j) % N], vm = Math.sqrt(12.5 * D.curva / Math.max(.004, p.kl)), fr = Math.sqrt(vm * vm + 2 * 15 * Math.max(0, j * 2 - 3)); if (fr < 60) kl = Math.max(kl, 12.5 * D.curva / (fr * fr)); }
      if (A && falta > 0) for (let j = 0; j < 10; j++) { const vm = Math.sqrt(9.5 / Math.max(.004, A[j].kl)), fr = Math.sqrt(vm * vm + 24 * Math.max(0, falta + j * 2 - 4)); if (fr < 60) kl = Math.max(kl, 12.5 * D.curva / (fr * fr)); } // la boca de un atajo se toma más despacio
      // Esquiva: tanques lentos, pacas y rocas que quedan en su camino
      if ((this.tq -= dt) <= 0) { this.tq = .12; let l = 0; const yo = (t.x - V.S[t.k].x) * V.S[t.k].nx + (t.z - V.S[t.k].z) * V.S[t.k].nz, mira = (d, oq, r, k) => { const a = (P.q + this.q + this.lado) * Math.min(1, d / 12) + yo * Math.max(0, 1 - d / 12), e = a - oq; if (Math.abs(e) < r) { const L = P.h - 1.7; let sg = e >= 0 ? 1 : -1; if (oq + sg * r > L) sg = -1; else if (oq - r < -L && sg < 0) sg = 1; l += (sg * r - e) * k; } };
        for (const f of V.fijos) { const d = ((f.s - s) % V.L + V.L) % V.L; if (d > 2 && d < 30 && !f.cuna) mira(d, f.q, f.r + 2.1, .9); } for (const c of m.cajas) if (c.t <= 0) { const d = ((c.s - s) % V.L + V.L) % V.L; if (d > 2 && d < 20) mira(d, c.q, c.r + 1.5, D.err > 1 ? .3 : .8); }
        for (const v of m.vents) { const d = ((v.s - s) % V.L + V.L) % V.L; if (d > 1 && d < 26 && Math.abs(v.q) < P.h + 1) mira(d, v.q, v.r + 1.6, .8); }
        for (const o of m.tanks) if (o !== t && o.alive && !o.at) { const d = o.tot - t.tot; if (d > 1.5 && d < 13 && hip(o.vx, o.vz) < sp + 1.5) { const p = V.S[o.k], oq = (o.x - p.x) * p.nx + (o.z - p.z) * p.nz; mira(d, oq, 3.1, .7); } }
        this.lado = clamp(this.lado * .86 + l * .55, -9, 9); }
      q = clamp(q + this.q * (1 - Math.min(1, P.kl * 26)) + Math.sin(m.time * .7 + this.fase) * D.err * .6 + this.lado, -(P.h - 1.9), P.h - 1.9);
    }
    tx = P.x + P.nx * q; tz = P.z + P.nz * q; const want = Math.atan2(tx - t.x, tz - t.z), d = wrap(want - t.yaw); I.giro = clamp(-d * 2.7, -1, 1);
    const vm = Math.sqrt(12.5 * D.curva / Math.max(.004, kl)); I.gas = Math.abs(d) > 1.9 ? .35 : sp > vm + 1.2 && t.turbo <= 0 ? (sp > vm + 5 ? -1 : 0) : 1;
    if (sp < 2.2 && m.state === 'play' && t.air < .2) { if ((this.para = (this.para || 0) + dt) > .8) { this.para = 0; this.atasco = .75 + m.rnd() * .4; this.vira = I.giro > 0 ? -1 : 1; } } else this.para = 0;
  }
  /** Los rivales juegan con las mismas reglas: giran la torreta, calculan la delantera y fallan según su puntería. También saltan (a veces) si les viene un cohete encima. */
  armas(dt, D) {
    const t = this.t, m = this.m, I = t.input, C = RACE.cohete; const q = m.shots.length ? m.peligro(t) : 9; if (q > 1.2) this.visto = false; else if (!this.visto && q < .85) { this.visto = true; if (m.rnd() < D.esquiva && t.air < .1) this.brinco = Math.max(.01, q - .48); }
    if (this.brinco > 0 && (this.brinco -= dt) <= 0) I.jump = true;
    if ((this.tb -= dt) <= 0) { this.tb = .35 + m.rnd() * .25; if (t.cdR > 1.5 || t.vuelo) this.o = null; else if (!this.o || !this.vale(this.o)) { this.avisa = 0; let b = 1e9; this.o = null; this.ey = (m.rnd() + m.rnd() - 1) * D.punt; this.ep = (m.rnd() + m.rnd() - 1) * D.punt * .22; for (const o of m.tanks) if (this.vale(o)) { const a = Math.abs(wrap(Math.atan2(o.x - t.x, o.z - t.z) - t.yaw)), c = hip(o.x - t.x, o.z - t.z) + a * 16 + m.rnd() * 14; if (c < b) { b = c; this.o = o; } } } }
    const o = this.o; if (!o) { I.yaw = wrap(t.yaw - I.giro * .3); I.pitch = 0; return; }
    let k = 0, x = 0, z = 0, h = 1; for (let i = 0; i < 2; i++) { x = o.x + o.vx * k - t.x; z = o.z + o.vz * k - t.z; h = hip(x, z); k = h / C.speed; } I.yaw = wrap(Math.atan2(x, z) + this.ey); I.pitch = lob(h, o.y - t.y - .75, C.speed, C.g) + this.ep;
    if (t.cdR > 0 || (this.tc -= dt) > 0) return; this.tc = .2; const yo = o === m.player; if (Math.abs(wrap(I.yaw - t.aimYaw)) > .06 || Math.abs(I.pitch - t.aimPitch) > .06 || yo && m.time < m.tregua || !m.world.sees(t, o, 2.5)) { this.avisa = 0; return; }
    if (yo && !this.avisa) { this.avisa = m.time; this.tc = .45; return; } /* al jugador se le avisa casi medio segundo antes: «¡TE APUNTAN!» */ I.fire = true; this.o = null; this.avisa = 0; this.tc = D.tiro[0] + m.rnd() * (D.tiro[1] - D.tiro[0]); if (o === m.player) m.tregua = m.time + D.tregua;
  }
  vale(o) { const t = this.t; if (o === t || o.fin || o.inmune > .4 || o.fant > 0 || o.vuelo) return false; const d = hip(o.x - t.x, o.z - t.z); return d > 7 && d < 46 && Math.abs(o.y - t.y) < 8; }
}

export class Race {
  constructor({ map = 'cosecha', rivals = 7, difficulty = 'normal', demo = false, rnd = Math.random, countdown = 3.6 } = {}) {
    const M = this.map = PISTAS[map](); this.race = true; this.via = M.via; this.world = new World(M.solids); this.diff = CFG.difficulty[difficulty]; this.nivel = NIVEL[difficulty]; this.rnd = rnd; this.demo = demo; this.vueltas = RACE.vueltas;
    this.events = []; this.shots = []; this.sols = []; this.pickups = []; this.time = 0; this.clock = countdown; this.state = countdown > 0 ? 'countdown' : 'play'; this.sudden = false; this.fin = 0; this.winner = null; this.tregua = 9; this.red = M.red || [];
    const n = rivals + 1, L = this.via.L; this.cajas = this.via.cajas.map((c, i) => ({ ...c, i })); this.vents = (M.vents || []).map((v, i) => ({ ...v, i, t: -1, n: 1.5 + i * 1.7 % 4 }));
    this.tanks = Array.from({ length: n }, (_, i) => {
      const g = this.via.G[demo || i ? i - (demo ? 0 : 1) : n - 1], ai = demo || i > 0; // el jugador sale el último: hay a quién adelantar
      const t = { id: i, ...ROSTER[i], ai, x: g.x, y: g.y + T.r, z: g.z, gy: 0, slip: 0, vx: 0, vy: 0, vz: 0, yaw: g.yaw, aimYaw: g.yaw, aimPitch: 0, up: { x: 0, y: 1, z: 0 }, gn: { x: 0, y: 1, z: 0 }, air: 0, stun: 0, rev: false, drift: 0, throttle: 0, spin: 0, hp: T.hp, alive: true, cdA: 0, cdB: 0, cdJ: 0, cdBoost: 0, over: 0, shield: 0, mega: 0, giant: 0, freeze: 0, frozen: 0, rest: 0, r: T.r, max: T.hp, score: 0, kills: 0, place: i + 1, danger: false, last: null,
        input: { gas: 0, giro: 0, jump: false, fire: false, yaw: g.yaw, pitch: 0 },
        s: g.s, tot: g.s, k: ((Math.round(g.s / L * this.via.S.length) % this.via.S.length) + this.via.S.length) % this.via.S.length, at: null, ak: 0, sobre: true, vuelta: 0, ini: 0, tv: [], mejor: 0, meta: 0, om: 0, turbo: 0, turboK: 1, cdR: RACE.cohete.listo, cdS: 0, inmune: 0, vuelo: null, golpes: 0, dl: 0, ac: 0, lat: 0, vf: 0, gas: 0, freno: 0, sup: 1, bien: null, lejos: 0, parado: 0, fant: 0, contra: 0, piano: 0 };
      t.px = t.x; t.py = t.y; t.pz = t.z; if (ai) t.brain = new Piloto(t, this); t.bien = { k: t.k, at: null, ak: 0 }; return t;
    });
    this.player = demo ? null : this.tanks[0]; this.orden = [...this.tanks]; this.ordena();
  }
  emit(type, d) { this.events.push({ type, ...d }); }
  ally() { return true; }
  alive() { return this.tanks.length; }
  in() { return true; }
  foes() { return []; }

  step(dt = CFG.step) {
    if (this.state === 'countdown') { const a = Math.ceil(this.clock); this.clock -= dt; const b = Math.ceil(this.clock); if (a !== b && b <= 3) this.emit('count', { n: Math.max(0, b) }); if (this.clock <= 0) this.state = 'play'; } else this.time += dt;
    const live = this.state !== 'countdown', L = this.via.L;
    for (const t of this.tanks) { if (live && t.brain) t.brain.think(dt); this.drive(t, dt, live); }
    this.bump(); if (!live) return;
    for (const c of this.cajas) if (c.t > 0) { c.t -= dt; if (c.t <= 0 && this.tanks.some(t => hip(t.x - c.x, t.z - c.z) < 7)) c.t = .5; }
    for (const v of this.vents) this.vapor(v, dt); if (this.shots.length) this.cohetes(dt);
    for (const t of this.tanks) this.sigue(t, dt); this.ordena();
    void L;
  }
  /** Orden de carrera: primero los que ya llegaron, por tiempo; después, por metros recorridos. */
  ordena() { const O = this.orden; for (let i = 1; i < O.length; i++) { const t = O[i]; let j = i; while (j && this.antes(t, O[j - 1])) { O[j] = O[j - 1]; j--; } O[j] = t; } for (let i = 0; i < O.length; i++) O[i].place = i + 1; }
  antes(a, b) { return a.meta && b.meta ? a.meta < b.meta : a.meta ? true : b.meta ? false : a.tot > b.tot; }
  /** Factor de goma: solo rivales, y poco. */
  goma(t) { const p = this.player; if (!p || !t.ai || t === p) return 1; const d = (p.tot - t.tot) / this.via.L, g = this.nivel.goma; return 1 + clamp(d * .8, -g[1], g[0]); }

  drive(t, dt, live) {
    const I = t.input, R = RACE, w = this.world; t.px = t.x; t.py = t.y; t.pz = t.z; for (const k of ['cdJ', 'cdS', 'stun', 'turbo', 'fant', 'piano', 'inmune']) if (t[k] > 0) t[k] = Math.max(0, t[k] - dt); if (live && t.cdR > 0) t.cdR = Math.max(0, t.cdR - dt);
    const gas = live ? clamp(I.gas, -1, 1) : 0, giro = live ? clamp(I.giro, -1, 1) : 0, ground = t.air < .09, sp = hip(t.vx, t.vz); t.gas += (gas - t.gas) * Math.min(1, dt * 9); t.throttle = gas;
    // Torreta: gira hacia donde apunta el mando, sin importar a dónde vaya el tanque. Misma velocidad que en Sky Wars
    { const e = (t.brain && !t.fin ? this.diff.turret : R.cohete.torreta) * dt; t.aimYaw = wrap(t.aimYaw + clamp(wrap(I.yaw - t.aimYaw), -e, e)); t.aimPitch += clamp(clamp(I.pitch, -.6, .9) - t.aimPitch, -e, e); }
    // Volante con peso: el giro tarda un poco en llegar y un poco en irse
    const v01 = clamp(sp / R.vel, 0, 1.5), wm = (v01 < .5 ? R.giro : R.giro + (R.giroPunta - R.giro) * clamp((v01 - .5) * 2, 0, 1.25)) * (ground ? 1 : t.vuelo ? 0 : .35), back = t.vf < -.6 ? -1 : 1;
    t.om += (-giro * wm * back - t.om) * (1 - Math.exp(-R.manoGiro * (ground ? 1 : .3) * dt)); t.yaw = wrap(t.yaw + t.om * dt);
    const fx = Math.sin(t.yaw), fz = Math.cos(t.yaw), v0x = t.vx, v0z = t.vz;
    if (ground) {
      const n = t.gn, dot = fx * n.x + fz * n.z; let ax = fx - n.x * dot, ay = -n.y * dot, az = fz - n.z * dot; const m = hip(ax, ay, az); ax /= m; ay /= m; az /= m; const sx = n.y * az - n.z * ay, sy = n.z * ax - n.x * az, sz = n.x * ay - n.y * ax;
      let vf = t.vx * ax + t.vy * ay + t.vz * az, vs = t.vx * sx + t.vy * sy + t.vz * sz; const f0 = vf, s0 = vs, tb = t.turbo > 0, top = R.vel * (tb ? t.turboK : 1) * t.sup * (t.brain && !t.fin ? this.nivel.v * this.via.ritmo * t.brain.v * this.goma(t) : t.fin ? .72 : 1);
      if (t.stun > 0) vf -= clamp(vf, -6 * dt, 6 * dt);
      else if (gas > .05) { if (vf < -.2) vf += R.freno * dt; else { const a = tb ? R.turboAcel : R.acel * Math.max(0, 1 - Math.pow(Math.max(0, vf) / (top * 1.012), R.curva) * .985); if (vf < top * gas) vf = Math.min(top * gas, vf + a * dt); else vf -= Math.min(vf - top * gas, (t.sup < 1 ? 13 : 5.5) * dt); } }
      else if (gas < -.05) { if (vf > .4) vf = Math.max(0, vf - R.freno * -gas * dt); else vf = Math.max(-R.atras, vf - R.acelAtras * -gas * dt); }
      else vf -= clamp(vf, -R.suelta * dt, R.suelta * dt);
      const g = (t.slip ? R.agarreHielo : t.sup < .7 ? R.agarreTierra : R.agarre), gr = t.stun > 0 ? 1.1 : g; vs *= Math.exp(-gr * dt); { const e = s0 * s0 - vs * vs; if (e > 0 && Math.abs(vf) > 3 && gas > 0) vf = Math.sign(vf) * Math.sqrt(vf * vf + e * R.conserva); }
      t.vf = vf; t.dl = vs; t.drift = Math.abs(vs); t.vx += ax * (vf - f0) + sx * (vs - s0); t.vy += ay * (vf - f0) + sy * (vs - s0); t.vz += az * (vf - f0) + sz * (vs - s0); t.freno = gas < -.05 && vf > 2 ? 1 : 0;
    } else { t.drift = 0; t.freno = 0; if (t.vuelo) { const P = t.vuelo; t.yaw = wrap(t.yaw + wrap(Math.atan2(P.tx, P.tz) - t.yaw) * Math.min(1, dt * 2.4)); } else { const a = 5 * dt; t.vx += (fx * gas * .5 + -fz * giro) * a; t.vz += (fz * gas * .5 + fx * giro) * a; if (t.vy < 3 && (t.y < t.gy - 1.2 || !t.brinco && !w.ground(t.x, t.z, t.gy))) this.iman(t, dt); /* ya salió de la isla. En un salto de rampa no se ayuda hasta que de verdad se quedó corto */ } t.vf = t.vx * fx + t.vz * fz; }
    // Salto y cohete
    if (live && I.jump && t.air < .12 && t.cdS <= 0 && t.stun <= 0) { t.vy = Math.max(t.vy, 0) + R.salto; t.air = .13; t.cdS = R.saltoCd; this.emit('jump', { t }); } I.jump = false; if (live && I.fire && t.cdR <= 0 && t.stun <= 0 && !t.fin) this.lanza(t);
    // Aceleraciones suavizadas: de aquí salen la suspensión y el sonido
    { const e = 1 - Math.exp(-16 * dt), ax = (t.vx - v0x) / dt, az = (t.vz - v0z) / dt; t.ac += (clamp(ax * fx + az * fz, -40, 40) - t.ac) * e; t.lat += (clamp(t.om * t.vf, -34, 34) - t.lat) * e; }
    t.vy -= CFG.gravity * dt; { const s = hip(t.vx, t.vy, t.vz); if (s > 60) { const k = 60 / s; t.vx *= k; t.vy *= k; t.vz *= k; } }
    t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt; const antes = t.air; t.air += dt;
    // Colisiones: las mismas esferas contra prismas de siempre. La inclinación del chasis nunca entra aquí
    const F = w.near(t.x, t.z); let cuna = null;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < F.length; i++) {
      const s = F[i], d = sphereHit(s, t.x, t.y, t.z, t.r, hit); if (d <= 0) continue; t.x += hit.x * d; t.y += hit.y * d; t.z += hit.z * d; const vn = t.vx * hit.x + t.vy * hit.y + t.vz * hit.z;
      if (s.style === 'cojin') { if (hit.y > .3 && vn < 0) { this.rebota(t, s); return; } } else if (hit.y > .55) { if (t.vuelo && vn < 0) { /* aterriza ya en marcha */ const P = t.vuelo; t.vx = P.tx * R.red.sale; t.vz = P.tz * R.red.sale; t.vuelo = null; t.stun = 0; } if (vn < 2) { t.gn.x = hit.x; t.gn.y = hit.y; t.gn.z = hit.z; if (vn < -5 && antes > .22) { this.emit('land', { t, v: -vn }); t.brinco = 0; } t.air = 0; t.gy = t.y; t.slip = s.ice ? 1 : 0; t.spin = 0; } if (s.rampa) cuna = s.rampa; else t.brinco = 0; if (vn < 0) { t.vx -= hit.x * vn; t.vy -= hit.y * vn; t.vz -= hit.z * vn; } }
      else if (vn < 0) { const e = vn < -9 ? .28 : 0; t.vx -= hit.x * vn * (1 + e); t.vy -= hit.y * vn * (1 + e) * .3; t.vz -= hit.z * vn * (1 + e); const k = 1 - clamp(-vn / 26, 0, 1) * R.choque; if (!pass) { t.vx *= k; t.vz *= k; if (vn < -R.golpe && !(t.cdJ > 0)) { t.cdJ = .3; this.emit('crash', { t, v: -vn, nx: hit.x, nz: hit.z }); } }
        // Ayuda: al rozar una valla, el morro se alinea con ella en vez de quedarse clavado
        const c = fx * hit.x + fz * hit.z; if (c < 0 && c > -.92) { const lado = -fz * hit.x + fx * hit.z; t.yaw = wrap(t.yaw - Math.sign(lado) * Math.min(2.6, .7 - vn * .12) * dt); } }
    }
    // Rampa: al dejar el filo con velocidad, impulso de salto
    if (cuna) { t.cuna = cuna; } else if (t.cuna) { const c = t.cuna, v = t.vx * Math.sin(c.yaw) + t.vz * Math.cos(c.yaw), u = (t.x - c.x) * Math.sin(c.yaw) + (t.z - c.z) * Math.cos(c.yaw); if (v > (c.min ? 3 : 9) && u > -1.6) { if (c.min) { /* salto obligatorio: sale recto, con fuerza de sobra y centrándose, para que nadie se quede atascado en el cañón */ const s = Math.sin(c.yaw), k = Math.cos(c.yaw), V = Math.max(v, c.min), off = (t.x - c.x) * k - (t.z - c.z) * s; t.vx = s * V - k * off * .5; t.vz = k * V + s * off * .5; t.yaw = wrap(t.yaw + wrap(c.yaw - t.yaw) * .8); t.om = 0; } t.vy = Math.max(t.vy, c.vy * clamp(Math.max(v, c.min) / 20, .6, 1.08)); t.air = Math.max(t.air, .1); t.brinco = 1; this.emit('rampa', { t }); } t.cuna = null; }
    // Turbos del suelo
    if (live && t.air < .3) for (const b of this.via.turbos) { const dx = t.x - b.x, dz = t.z - b.z; if (dx * dx + dz * dz > 90 || Math.abs(t.y - t.r - b.y) > 1.5) continue; const c = Math.cos(b.yaw), s = Math.sin(b.yaw); if (Math.abs(dx * c - dz * s) < b.w / 2 + .7 && Math.abs(dx * s + dz * c) < b.l / 2 + .8 && t.vx * s + t.vz * c > 3) { const nuevo = t.turbo < R.turboT - .45; this.empuja(t, R.turboT, R.turbo); if (nuevo) this.emit('turbo', { t }); } }
    // Pacas, cajas y barriles: se hacen trizas y frenan un poco
    if (live) for (const c of this.cajas) { if (c.t > 0) continue; const dx = c.x - t.x, dz = c.z - t.z; if (dx * dx + dz * dz > (c.r + t.r - .15) ** 2 || t.y - t.r > c.y + c.r * 1.6 || t.y < c.y - 1) continue; c.t = R.cajaVuelve; if (t.turbo <= 0) { t.vx *= R.caja; t.vz *= R.caja; } this.emit('rompe', { t, c, x: c.x, y: c.y, z: c.z }); }
    // Inclinación con el terreno
    const tg = t.air < .12 ? t.gn : { x: -t.vx * .006, y: 1, z: -t.vz * .006 }, k = 1 - Math.exp(-(t.air < .12 ? 13 : 2.5) * dt), u = t.up; u.x += (tg.x - u.x) * k; u.y += (tg.y - u.y) * k; u.z += (tg.z - u.z) * k; const um = hip(u.x, u.y, u.z); u.x /= um; u.y /= um; u.z /= um;
  }
  empuja(t, s, k) { if (t.turbo > 0 && t.turboK > k) return; t.turbo = Math.max(t.turbo, s); t.turboK = k; }
  // ---------- Cohetes ----------
  /** Boca del cañón: la misma cuenta que en Sky Wars. Sale hacia donde apunta la torreta, mire a donde mire el tanque. */
  boca(t) { const c = Math.cos(t.aimPitch), d = { x: Math.sin(t.aimYaw) * c, y: Math.sin(t.aimPitch), z: Math.cos(t.aimYaw) * c }; return { x: t.x + d.x * 2.5, y: t.y + .75 + d.y * 2.5, z: t.z + d.z * 2.5, d }; }
  lanza(t) {
    const C = RACE.cohete, m = this.boca(t), v = C.speed; t.cdR = C.cd; const s = { kind: 'rocket', esc: 2.2, by: t, x: m.x, y: m.y, z: m.z, vx: m.d.x * v, vy: m.d.y * v, vz: m.d.z * v, life: C.vida }; this.emit('cohete', { t, m }); if (this.tapa(m.x, m.y, m.z)) return this.estalla(s, null); this.shots.push(s);
  }
  /** ¿Se le puede dar? Recién golpeado, volando desde un trampolín o recién reaparecido, no: la mira tampoco se engancha. */
  expuesto(o) { return !o.fin && o.inmune <= 0 && o.fant <= 0 && !o.vuelo; }
  tapa(x, y, z) { const b = this.world.inside(x, y, z, .1); return b && b.style !== 'cojin'; }
  /** Nadie los guía: vuelan por donde se apuntó, con la caída justa para librar un cambio de rasante. */
  cohetes(dt) {
    const C = RACE.cohete;
    for (let i = this.shots.length; i--;) {
      const s = this.shots[i]; let hecho = false; s.vy -= C.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.life -= dt;
      for (const t of this.tanks) if (t !== s.by && t.fant <= 0 && !t.vuelo && (t.x - s.x) ** 2 + (t.y - s.y) ** 2 + (t.z - s.z) ** 2 < (t.r + (t.air > .1 && t.cdS > 0 ? .3 : C.r)) ** 2) { this.estalla(s, t); hecho = true; break; } // recién saltado se perdona el roce: librarlo tiene que sentirse justo
      if (!hecho) for (const c of this.cajas) if (c.t <= 0 && hip(c.x - s.x, c.z - s.z) < c.r + .7 && Math.abs(c.y + 1 - s.y) < 1.8) { c.t = RACE.cajaVuelve; this.emit('rompe', { t: s.by, s, c, x: c.x, y: c.y, z: c.z }); }
      if (!hecho && (s.life <= 0 || this.tapa(s.x, s.y, s.z))) { this.estalla(s, null); hecho = true; } if (hecho) this.shots.splice(i, 1);
    }
  }
  /** De lleno o muy cerca: vuelta de campana. Más lejos, un empujón. Recién golpeado, solo el empujón. */
  estalla(s, directo) {
    const C = RACE.cohete; this.emit('boom', { kind: 'rocket', super: false, x: s.x, y: s.y, z: s.z, direct: directo, by: s.by });
    for (const t of this.tanks) { if (t === s.by || t.fant > 0 || t.vuelo) continue; const d = hip(t.x - s.x, t.y - s.y, t.z - s.z); if (t !== directo && d > C.radio) continue; if (t.inmune <= 0 && (t === directo || d < C.lleno)) { t.turbo = 0; t.vx *= C.frena; t.vz *= C.frena; t.vy = C.sube; t.air = Math.max(t.air, .13); t.stun = C.stun; t.spin = (this.rnd() < .5 ? -1 : 1) * 7.5; t.inmune = C.inmune; t.golpes++; s.by.score++; this.emit('tocado', { t, by: s.by }); } else { t.vx *= .86; t.vz *= .86; t.vy = Math.max(t.vy, 3.2); } }
  }
  /** ¿Algún rival lo tiene ya en la mira y está por disparar? */
  apuntado(t) { return this.tanks.some(o => o.brain?.avisa && o.brain.o === t && this.time - o.brain.avisa < 1); }
  /** Segundos que faltan para que un cohete ajeno pase rozando a este tanque; 9 = ninguno viene hacia él. */
  peligro(t) {
    let m = 9; if (t.inmune > 0 || t.vuelo) return m; for (const s of this.shots) { if (s.by === t) continue; const x = t.x - s.x, y = t.y - s.y, z = t.z - s.z, u = s.vx - t.vx, w = s.vz - t.vz, q = (x * u + z * w) / Math.max(1, u * u + w * w); if (q < 0 || q > 2.2 || q >= m || hip(x - u * q, z - w * q) > 2.9 || Math.abs(y - s.vy * q) > 5) continue; m = q; } return m;
  }
  // ---------- Trampolines: rodean las islas y devuelven a la carrera a quien se cae ----------
  /** Un empujoncito en la caída para acertarle al trampolín más cercano a donde iba a caer. */
  iman(t, dt) {
    const R = RACE.red; let b = null, m = R.lejos, B = 0; for (const s of this.red) { const h = t.y - t.r - s.y; if (h < .2 || h > 22) continue; const f = (t.vy + Math.sqrt(t.vy * t.vy + 2 * CFG.gravity * h)) / CFG.gravity, d = hip(s.x - t.x - t.vx * f, s.z - t.z - t.vz * f); if (d < m) { m = d; b = s; B = f; } } if (!b) return;
    const f = Math.max(.12, B), ax = (b.x - t.x - t.vx * f) / f * 5, az = (b.z - t.z - t.vz * f) / f * 5, a = hip(ax, az), k = a > R.iman ? R.iman / a : 1; t.vx += ax * k * dt; t.vz += az * k * dt; const v = hip(t.vx, t.vz); if (v > 27) { const c = 1 - Math.min(1, dt * 6) * (1 - 27 / v); t.vx *= c; t.vz *= c; }
  }
  /** Rebote dirigido: cae sobre la pista, un poco más adelante de donde se salió, y ya mirando hacia la carrera. */
  rebota(t, s) {
    const V = this.via, S = V.S, N = S.length, R = RACE.red; let P; if (t.at?.salto) { const A = t.at; let i = t.ak; while (i < A.length - 1 && A[i].d === null) i++; P = A[Math.min(A.length - 1, i + (i > t.ak ? 4 : 2))]; if (P.d === null) P = S[Math.round(A.s1 / 2) % N]; }
    else { let b = t.k, m = 1e9; for (let j = -5; j <= 15; j++) { const p = S[(t.k + j + N) % N], d = hip(p.x - s.x, p.z - s.z); if (d < m) { m = d; b = t.k + j; } } let i = b + 3, c = 0; while (c++ < 30 && (S[(i + N) % N].aire || S[(i + N + 3) % N].aire || S[(i + N - 3) % N].aire)) i++; P = S[(i + N) % N]; }
    const q = clamp(P.q || 0, -(P.h - 3.4), P.h - 3.4), dy = P.y + t.r + .1 - t.y, g = CFG.gravity, vy = Math.max(R.vy, Math.sqrt(2 * g * Math.max(1, dy + R.sobre))), T = (vy + Math.sqrt(Math.max(1, vy * vy - 2 * g * dy))) / g; t.vx = (P.x + P.nx * q - t.x) / T; t.vz = (P.z + P.nz * q - t.z) / T; t.vy = vy; t.air = 1; t.stun = t.turbo = t.om = 0; t.spin = (this.rnd() < .5 ? -1 : 1) * 3.1; t.vuelo = P; t.lejos = 0; this.emit('trampolin', { t, s });
  }
  /** Manantial: ritmo propio, siempre igual; se puede aprender a pasar. */
  vapor(v, dt) {
    if (v.t < 0) { if ((v.n -= dt) <= 0) { v.t = 0; v.hit = new Set(); this.emit('geiser', { v }); } else return; } else if ((v.t += dt) > 1.1) { v.t = -1; v.n = v.cada || 4.2; return; }
    for (const t of this.tanks) { if (v.hit.has(t)) continue; const h = t.y - t.r - v.y; if (h < -1 || h > 9 || hip(t.x - v.x, t.z - v.z) > v.r + 1) continue; v.hit.add(t); t.vy = 15; t.vx *= .72; t.vz *= .72; t.air = 1; t.stun = .25; t.spin = (this.rnd() < .5 ? -1 : 1) * 4.2; this.emit('vuela', { t, v }); }
  }
  /** Por dónde va: avanza por la pista (o por un atajo) sin poder saltarse un trozo, cuenta vueltas y rescata a quien se cae. */
  sigue(t, dt) {
    const V = this.via, S = V.S, N = S.length, L = V.L; let bi = t.k, bd = 1e9; const dist = p => hip(p.x - t.x, p.z - t.z) + Math.max(0, Math.abs(p.y + t.r - t.y) - 4) * 1.5;
    if (!t.at) { for (let j = -8; j <= 16; j++) { const i = (t.k + j + N) % N, d = dist(S[i]); if (d < bd) { bd = d; bi = i; } } }
    else { bd = 1e9; let ai = t.ak; for (let j = -8; j <= 16; j++) { const i = t.ak + j; if (i < 0 || i >= t.at.length) continue; const d = dist(t.at[i]); if (d < bd) { bd = d; ai = i; } } t.ak = ai; }
    // Entrar y salir de los atajos
    if (!t.at) { const s = bi * L / N; for (const A of V.A) { const e = ((s - A.s0 + 14) % L + L) % L, w = ((A.s1 - A.s0 + 28) % L + L) % L; if (e > w * .6) continue; const p = S[bi], fuera = Math.abs((t.x - p.x) * p.nx + (t.z - p.z) * p.nz) - p.h; if (fuera < .4) continue; let m = 1e9, mi = 0; for (let i = 0; i < A.length; i += 1) { const d = dist(A[i]); if (d < m) { m = d; mi = i; } } if (m < A[mi].h + .8 && mi < A.length * .6) { t.at = A; t.ak = mi; bd = m; this.emit('atajo', { t }); break; } } }
    else { const A = t.at; let m = 1e9, mi = 0; const c = Math.round(A.s1 / L * N); for (let j = -12; j <= 14; j++) { const i = ((c + j) % N + N) % N, p = S[i], q = Math.abs((t.x - p.x) * p.nx + (t.z - p.z) * p.nz), d = hip(p.x - t.x, p.z - t.z) + Math.max(0, Math.abs(p.y + t.r - t.y) - 4) * 1.5; if (d < m && q < p.h + .3) { m = d; mi = i; } } if (m < 1e8 && m < S[mi].h + .5) { t.at = null; bi = mi; bd = m; }
      else if (t.ak < 9) { const c0 = Math.round(A.s0 / L * N); for (let j = -10; j <= 10; j++) { const i = ((c0 + j) % N + N) % N, p = S[i], d = dist(p); if (d < p.h) { t.at = null; bi = i; bd = d; break; } } } }
    // Metros recorridos
    let s; const P = t.at ? t.at[t.ak] : S[bi]; if (t.at) { const A = t.at, w = ((A.s1 - A.s0) % L + L) % L; s = A.s0 + w * t.ak / (A.length - 1); } else { t.k = bi; s = bi * L / N + clamp((t.x - P.x) * P.tx + (t.z - P.z) * P.tz, -1.2, 1.2); }
    let ds = (s - t.s) % L; if (ds > L / 2) ds -= L; if (ds < -L / 2) ds += L; t.s += ds; t.tot = t.s; if (t.at) t.k = ((Math.round(s / L * N) % N) + N) % N;
    // Superficie
    const q = (t.x - P.x) * P.nx + (t.z - P.z) * P.nz, on = Math.abs(q) < P.h + .6; t.q = q; t.sobre = on; if (t.air < .1) t.sup += ((on ? t.at && !t.at.salto ? t.at.hielo ? .91 : RACE.atajo : 1 : t.turbo > 0 ? .92 : RACE.fuera) - t.sup) * Math.min(1, dt * 6); if (on && t.air < .1 && Math.abs(q) > P.h - 1.1) t.piano = .1;
    if ((P.hielo || t.at?.hielo) && on && t.air < .1) t.slip = 1;
    // Vueltas
    const v = Math.floor(t.tot / L); if (!t.meta && v > t.vuelta - 1 && t.tot >= 0) { if (t.vuelta > 0 && v >= t.vuelta) { const tv = this.time - t.ini; t.tv.push(tv); t.ini = this.time; const rec = !t.mejor || tv < t.mejor; if (rec) t.mejor = tv; if (t.vuelta >= this.vueltas) this.llega(t); else { t.vuelta++; this.emit('vuelta', { t, n: t.vuelta, tv, rec: rec && t.tv.length > 1 }); } } else if (!t.vuelta) { t.vuelta = 1; } }
    // En sentido contrario
    const av = t.vx * P.tx + t.vz * P.tz; t.contra = av < -4 && t.vf > 3 ? t.contra + dt : 0;
    // Último sitio bueno: pista firme, bien orientado
    if (on && t.air < .05 && !(P.pu && t.at) && av > 0) { t.bien.k = t.k; t.bien.at = t.at; t.bien.ak = t.ak; }
    // Caídas, extravíos y atascos. Mientras lo devuelve un trampolín no hay nada que rescatar
    if (t.vuelo) { t.lejos = t.parado = 0; if (t.brain) t.brain.duro = 0; if (t.y > CFG.killY && t.y > Math.min(P.y, t.gy) - 40) return; }
    t.otra = t.air < .1 && Math.abs(P.y + t.r - t.y) > 5 ? (t.otra || 0) + dt : 0; if (t.otra > .7) return this.vuelve(t); // cayó en otro tramo, por debajo del suyo
    t.lejos = bd > RACE.perdido ? t.lejos + dt : 0; t.parado = hip(t.vx, t.vz) < 1.5 && t.air < .2 && !on ? t.parado + dt : 0;
    const base = t.at?.salto ? Math.min(P.y, t.at[0].y, t.at[t.at.length - 1].y) : P.y; if (t.y < base - RACE.caida || t.y < CFG.killY || t.lejos > .9 || t.parado > RACE.quieto || t.brain && t.brain.duro > 4) this.vuelve(t);
    if (t.brain) t.brain.duro = Math.abs(av) < 1.2 ? (t.brain.duro || 0) + dt : 0;
  }
  /** Lo devuelve a la pista, mirando hacia delante, con algo de velocidad y un segundo sin choques. */
  vuelve(t) {
    const V = this.via, N = V.S.length; let P; if (t.bien.at && !t.bien.at.salto) P = t.bien.at[Math.max(0, t.bien.ak - 3)]; else { const A = t.bien.at, k = A ? Math.round(A.s0 / V.L * N) - 3 : t.bien.k - 2; P = V.S[((k % N) + N) % N]; t.k = ((k % N) + N) % N; if (P.pu) { let i = t.k, c = 0; while (V.S[i].pu && c++ < 60) i = (i + N - 1) % N; P = V.S[i]; t.k = i; } for (let j = 0; j < 14; j++) if (V.S[(t.k + j) % N].aire) { t.k = (t.k + j - 24 + N) % N; P = V.S[t.k]; break; } /* antes de un cañón se deja carrerilla */ t.at = null; }
    this.emit('cae', { t, x: t.x, y: t.y, z: t.z }); let q = clamp(P.q || 0, -(P.h - 2.4), P.h - 2.4); for (const o of this.tanks) if (o !== t && hip(o.x - P.x - P.nx * q, o.z - P.z - P.nz * q) < 3.4) q = q > 0 ? q - 3.6 : q + 3.6;
    t.x = t.px = P.x + P.nx * q; t.z = t.pz = P.z + P.nz * q; t.y = t.py = P.y + t.r + .5; t.yaw = t.aimYaw = t.input.yaw = Math.atan2(P.tx, P.tz); t.vx = P.tx * 6; t.vz = P.tz * 6; t.vy = 0; t.om = t.turbo = t.stun = t.lejos = t.parado = t.spin = t.otra = 0; t.vuelo = null; t.gy = t.y; t.air = .2; t.fant = RACE.regreso; t.sup = 1; t.cuna = null; t.up.x = t.up.z = 0; t.up.y = 1; if (t.brain) { t.brain.duro = t.brain.atasco = 0; t.brain.lado = 0; t.brain.via = null; }
    { let s = (t.at ? t.at.s0 + ((t.at.s1 - t.at.s0) % V.L + V.L) % V.L * t.ak / (t.at.length - 1) : t.k * V.L / N), ds = (s - t.s) % V.L; if (ds > V.L / 2) ds -= V.L; if (ds < -V.L / 2) ds += V.L; t.s += ds; t.tot = t.s; } this.emit('vuelve', { t });
  }
  llega(t) {
    t.meta = this.time; t.fin = 1; this.fin++; t.lugar = this.fin; if (this.fin === 1) this.winner = t; if (!t.brain) { t.brain = new Piloto(t, this); t.brain.v = .9; } this.emit('meta', { t, n: this.fin });
    if (t === this.player || !this.player && this.fin >= 3 || this.fin === this.tanks.length) { if (this.state !== 'over') { this.state = 'over'; this.emit('over', { winner: this.winner }); } }
  }
  /** Al terminar el jugador, corre a cámara rápida lo que les queda a los demás para dar una clasificación de verdad. */
  remata(max = 75) { const n = Math.round(max * 60); for (let i = 0; i < n && this.fin < this.tanks.length; i++) { this.step(1 / 60); this.events.length = 0; } return this.orden.map(t => ({ t, lugar: t.place, tiempo: t.meta || 0, mejor: t.mejor })); }
  bump() {
    const A = this.tanks; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
      const a = A[i], b = A[j]; if (a.fant > 0 || b.fant > 0 || a.vuelo || b.vuelo) continue; let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; const D = a.r + b.r + .25, d2 = dx * dx + dy * dy + dz * dz; if (d2 > D * D || d2 < 1e-6) continue; const d = Math.sqrt(d2); dx /= d; dy /= d; dz /= d; const o = (D - d) / 2;
      a.x -= dx * o; a.z -= dz * o; b.x += dx * o; b.z += dz * o; if (Math.abs(dy) > .6) { a.y -= dy * o; b.y += dy * o; } const v = (b.vx - a.vx) * dx + (b.vz - a.vz) * dz; if (v >= 0) continue; const J = -v * .72; a.vx -= dx * J; a.vz -= dz * J; b.vx += dx * J; b.vz += dz * J; if (-v > 4.5) this.emit('ram', { a, b, v: -v });
    }
  }
}
