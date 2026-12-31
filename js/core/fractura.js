// Archipiélago de Cristal: las placas del panal se agrietan a la vista, se desprenden y al rato vuelven a crecer. Extiende la partida; las demás arenas ni se enteran.
// `k` va de 0 (sana) a 1 (se cae). La suben el peso de los tanques, los impactos y las fallas naturales; sola, una placa se cura despacio.
import { CFG } from '../config.js';
import { Match } from './match.js';
import { probe } from './physics.js';
const F = CFG.placas, E = {};
export const SANA = 0, CAE = 1, FUERA = 2, CRECE = 3;
export class Fractura extends Match {
  constructor(o) {
    super(o); const w = this.world, S = this.map.placas; w.solids = [...w.solids]; w.fixed = [...w.fixed]; // copias: el trazado se comparte entre partidas
    this.placas = S.map((p, i) => ({ i, x: p.x, z: p.z, y: p.s.y, s: p.s, k: 0, st: SANA, t: 0, n: 0, auto: false, celdas: [], peso: 0 })); for (const p of this.placas) p.s.riesgo = 0;
    for (const c of w.cells) for (const s of c) if (s.placa !== undefined) this.placas[s.placa].celdas.push(c); this.falla = F.first; this.fuera = 0;
  }
  /** Placa que está bajo un punto y sigue en su sitio. */
  bajo(x, z) { for (const p of this.placas) if (p.st === SANA) { const dx = x - p.x, dz = z - p.z; if (dx * dx + dz * dz < p.s.br * p.s.br && probe(p.s, x, z, E).d < .3) return p; } return null; }
  place(p) { const S = this.map.pickups; if (this.placas) { const L = S.filter(s => s.placa === undefined || this.placas[s.placa].st === SANA && this.placas[s.placa].k < .35); if (L.length > this.pickups.length) this.map = { ...this.map, pickups: L }; } super.place(p); this.map.pickups = S; p.placa = S.find(s => s.x === p.x && s.z === p.z)?.placa; }
  step(dt = CFG.step) {
    super.step(dt); if (this.state === 'countdown') return; const r = this.rnd, P = this.placas, tope = this.sudden ? .58 : F.max;
    for (const p of P) p.peso = 0; for (const t of this.tanks) if (t.alive && t.air < .15 && t.y - t.r < 4.6) { const p = this.bajo(t.x, t.z); t.placa = p; if (p) p.peso += t.giant > 0 ? 2 : 1; } else t.placa = null; for (const s of this.sols) if (s.alive && s.air < .15) { const p = this.bajo(s.x, s.z); if (p) p.peso += .2; }
    for (const e of this.events) if (e.type === 'boom' && !e.cr) { e.cr = 1; if (e.y > 9 || e.y < 1) continue; const p = this.bajo(e.x, e.z); if (p) p.k += e.kind === 'impact' ? F.impacto * (e.super ? 1.6 : 1) : F.bala; }
    // Fallas naturales: con el tiempo llegan más seguidas
    if ((this.falla -= dt) <= 0) { const a = Math.max(.5, 1 - this.time / 260); this.falla = (F.wait[0] + r() * (F.wait[1] - F.wait[0])) * a; const n = 1 + (r() < .55) + (r() < this.time / 160); for (let i = 0; i < n; i++) this.quiebra(tope); }
    for (const p of P) {
      if (p.st === SANA) {
        if (p.auto) p.k += dt / F.falla; if (p.peso) p.k += dt * p.peso / F.peso; else if (!p.auto && p.k > 0) p.k = Math.max(0, p.k - dt / F.cura);
        const n = p.k >= .78 ? 4 : p.k >= .55 ? 3 : p.k >= .32 ? 2 : p.k >= .10 ? 1 : 0; if (n > p.n) this.emit('grieta', { p, n }); p.n = n; p.s.riesgo = p.k > .7 ? 60 : p.k > .4 ? 14 : 0; if (p.k >= 1) this.cae(p);
      } else { p.t += dt; if (p.st === CAE && p.t > 2.6) { p.st = FUERA; p.t = 0; p.espera = (F.vuelve[0] + r() * (F.vuelve[1] - F.vuelve[0])) * (this.sudden ? 1.7 : 1); }
        else if (p.st === FUERA && p.t > p.espera && this.libre(p)) { p.st = CRECE; p.t = 0; this.emit('crece', { p }); }
        else if (p.st === CRECE && p.t > F.crece) { if (this.libre(p)) this.pon(p); } }
    }
  }
  /** Marca una placa para romperse. A menudo, la de alguien que lleva rato quieto: así nadie se acomoda. */
  quiebra(tope) {
    const P = this.placas; if (this.fuera + P.reduce((n, p) => n + p.auto, 0) >= P.length * tope) return; const L = P.filter(p => p.st === SANA && !p.auto), C = this.rnd() < F.near ? L.filter(p => p.peso) : []; const p = (C.length ? C : L)[Math.floor(this.rnd() * (C.length || L.length))]; if (p) { p.auto = true; if (p.k < .10) p.k = .10; }
  }
  cae(p) {
    const w = this.world; for (const c of p.celdas) { const i = c.indexOf(p.s); if (i >= 0) c.splice(i, 1); } for (const L of [w.solids, w.fixed]) { const i = L.indexOf(p.s); if (i >= 0) L.splice(i, 1); }
    p.st = CAE; p.t = 0; p.auto = false; p.k = 1; p.s.riesgo = 999; this.fuera++; this.emit('desprende', { p }); for (const q of this.pickups) if (q.wait <= 0 && q.placa === p.i) q.wait = 1.2; // el poder cae con ella y sale en otro sitio
  }
  pon(p) { const w = this.world; for (const c of p.celdas) c.push(p.s); w.solids.push(p.s); w.fixed.push(p.s); p.st = SANA; p.t = 0; p.k = 0; p.n = 0; p.s.riesgo = 0; this.fuera--; }
  /** ¿Hueco despejado? Una placa nunca crece dentro de un tanque. */
  libre(p) { for (const t of [...this.tanks, ...this.sols]) if (t.alive && Math.abs(t.y - p.y) < 6 && Math.hypot(t.x - p.x, t.z - p.z) < p.s.br + 2.4) return false; return true; }
  /** Rivales: cuando la placa que pisan está por caerse, buscan suelo firme y, si hace falta, saltan. Reaccionan mejor cuanto mayor es la dificultad. */
  escapa(b, t) {
    const p = t.placa, lim = .5 + .42 * (1 - this.diff.save); if (!p || p.k < lim) { b.huye = null; return false; } const w = this.world, I = t.input;
    if (!b.huye || b.huye.s.riesgo > 40 || this.time > b.hasta) { let m = 1e9, B = null; for (const n of this.nav.nodes) { if (n.pad || n.s === p.s || n.s.riesgo > 12 || Math.abs(n.y - p.y) > 3) continue; const d = Math.hypot(n.x - t.x, n.z - t.z); if (d < m) { m = d; B = n; } } b.huye = B; b.hasta = this.time + .6; if (!B) return false; }
    const n = b.huye, dx = n.x - t.x, dz = n.z - t.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; I.mx = ux; I.mz = uz; b.path = null; b.plan = 0; if (d > 3 && t.air < .1 && !w.ground(t.x + ux * 2.6, t.z + uz * 2.6, t.y + 1, false)) I.jump = true; return true;
  }
}
