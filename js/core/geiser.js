// Cumbres Ardientes: chorros de vapor que revientan sin avisar y mandan a los tanques muy arriba. Extiende la partida; las demás arenas ni se enteran.
// No hay cuenta atrás ni mensaje: los manantiales se ven siempre igual, así que se puede aprender DÓNDE están, pero nunca CUÁNDO van a estallar.
import { CFG } from '../config.js';
import { Match } from './match.js';
const G = CFG.geiser;
export class Geiser extends Match {
  constructor(o) { super(o); this.vents = this.map.vents.map((v, i) => ({ ...v, i, t: -1, rest: 0, hit: new Set() })); this.next = G.first; this.racha = G.racha[0] + this.rnd() * (G.racha[1] - G.racha[0]); this.cola = []; }
  step(dt = CFG.step) {
    super.step(dt); if (this.state === 'countdown') return; const r = this.rnd, k = this.sudden ? .6 : 1;
    if ((this.next -= dt) <= 0) { this.next = (G.wait[0] + r() * (G.wait[1] - G.wait[0])) * k; this.salta(); if (r() < .35) this.salta(); }
    // De vez en cuando, varios seguidos: el aire se llena de tanques
    if ((this.racha -= dt) <= 0) { this.racha = (G.racha[0] + r() * (G.racha[1] - G.racha[0])) * k; const n = G.varios[0] + Math.floor(r() * (G.varios[1] - G.varios[0] + 1)); for (let i = 0; i < n; i++) this.cola.push(r() * 1.3); }
    for (let i = this.cola.length; i--;) if ((this.cola[i] -= dt) <= 0) { this.cola.splice(i, 1); this.salta(); }
    for (const v of this.vents) { if (v.rest > 0) v.rest -= dt; if (v.t < 0) continue; v.t += dt; if (v.t > G.time) { v.t = -1; v.rest = G.rest; v.hit.clear(); continue; } this.sopla(v); }
  }
  /** Elige un manantial: a menudo uno con alguien encima o al lado; si no, cualquiera que se pueda ver. */
  salta() {
    const L = this.vents.filter(v => v.t < 0 && v.rest <= 0); if (!L.length) return; const T = this.tanks.filter(t => t.alive && t.air < .3), d = (v, t) => Math.hypot(t.x + t.vx * .25 - v.x, t.z + t.vz * .25 - v.z) + Math.abs(t.y - t.r - v.y) * 3;
    let C = this.rnd() < G.near ? L.filter(v => T.some(t => d(v, t) < v.r + 3.2 && !(t.vapor > this.time))) : []; if (!C.length) C = L.filter(v => T.some(t => d(v, t) < 42)); if (!C.length) C = L; this.revienta(C[Math.floor(this.rnd() * C.length)]);
  }
  revienta(v) { v.t = 0; v.hit.clear(); this.emit('geiser', { v }); this.sopla(v); }
  sopla(v) {
    const k = 1 - Math.max(0, v.t - G.time * .55) / (G.time * .45); // al final pierde fuerza
    for (const t of this.tanks) { if (!t.alive || v.hit.has(t) || t.held || t.gone) continue; const h = t.y - t.r - v.y; if (h < -1 || h > G.top || Math.hypot(t.x - v.x, t.z - v.z) > v.r + G.r) continue;
      v.hit.add(t); const up = G.up * (.55 + .45 * k) * (t.giant > 0 ? .8 : 1); if (t.vy > up) continue; t.vy = up; t.vx *= .6; t.vz *= .6; t.air = 1; t.stun = 0; t.flying = null; t.cdBoost = 0; t.cdJ = .3; t.spin = (this.rnd() < .5 ? -1 : 1) * 2.6; t.vapor = this.time + G.again; this.emit('vuela', { t, v }); } // el propulsor queda listo: arriba se puede maniobrar
    for (const s of this.sols) { if (!s.alive || s.ghost || s.held || v.hit.has(s)) continue; const h = s.y - s.r - v.y; if (h < -1 || h > G.top || Math.hypot(s.x - v.x, s.z - v.z) > v.r + G.r) continue; v.hit.add(s); s.vy = Math.max(s.vy, G.sol * (.55 + .45 * k)); s.air = 1; }
  }
}
