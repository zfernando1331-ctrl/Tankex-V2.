// Asedio: las reglas de la Fortaleza de Cristal. Es Zona de Combate (mismos soldados, armas y movimiento) con otro objetivo: romper el cristal rival y cuidar el propio.
import { Zona, ZONA, ORDEN } from './zona.js';
import { fortaleza } from './fortaleza.js';
const hip = Math.hypot;
export const ASEDIO = {
  tiempo: 360, // al acabarse empieza la sobrecarga: los dos cristales reciben el doble y se van gastando solos
  vida: 3000, r: 2.6, alto: 14, // resistencia y tamaño del cristal
  alcance: 25, // hay que estar dentro de la fortaleza: de más lejos, el escudo lo detiene
  junta: 4, bono: .25, tope: 5, // cada compañero que golpeó el mismo cristal en los últimos segundos suma un 25 % al daño de todos
  onda: { r: 24, h: 15, v: 17, escudo: 8 }, // al perder cada cuarto, el cristal suelta una onda que manda a volar a los atacantes y se protege unos segundos: hay que volver a organizarse
  bots: .55, sobre: 2, gasto: .010,
};
export class Asedio extends Zona {
  constructor(o = {}) {
    super({ ...o, map: fortaleza() }); this.left = ASEDIO.tiempo; this.meta = 9999; this.sobre = false; this.frente = [0, 1].map(() => ({ k: this.rnd() * 3 | 0, t: 25 + this.rnd() * 20 }));
    /* cada cristal sirve también de blanco para los rivales: por eso lleva los mismos campos que un soldado quieto */ this.cr = this.map.cristales.map((c, team) => ({ ...c, team, cristal: true, alive: true, r: 0, alt: 5.4, vx: 0, vz: 0, safe: 0, hp: ASEDIO.vida, max: ASEDIO.vida, etapa: 4, ult: -99, quien: new Map(), n: 0 })); for (const s of this.sols) { s.rol = ORDEN[s.id % ZONA.porEquipo]; s.cri = 0; }
  }
  /** Una bala contra los cristales. */
  golpea(q) {
    for (const c of this.cr) { const dx = q.x - c.x, dz = q.z - c.z; if (dx * dx + dz * dz > (ASEDIO.r + .15) ** 2 || q.y < c.y - .2 || q.y > c.y + ASEDIO.alto) continue; this.estalla(q, null); if (c.team !== q.team) this.hiereCristal(c, q); else this.emit('cpropio', { c, by: q.by }); return true; } return false;
  }
  hiereCristal(c, q) {
    if (this.state !== 'play' || c.hp <= 0) return; const by = q.by, A = ASEDIO; if (hip(by.x - c.x, by.z - c.z) > A.alcance) return this.emit('cescudo', { c, by, x: q.x, y: q.y, z: q.z, lejos: true }); if (c.safe > 0) return this.emit('cescudo', { c, by, x: q.x, y: q.y, z: q.z });
    c.quien.set(by.id, this.time); let n = 0; for (const t of c.quien.values()) if (this.time - t < A.junta) n++; n = Math.min(n, A.tope); c.n = n; const antes = c.ult, dmg = Math.min(c.hp, q.c.dmg * (1 + A.bono * (n - 1)) * (by.ai ? A.bots : 1) * (this.sobre ? A.sobre : 1)); c.hp -= dmg; c.ult = this.time; by.cri += dmg; by.score += dmg * .6; this.emit('cdano', { c, by, dmg, n, x: q.x, y: q.y, z: q.z, alarma: this.time - antes > 8 }); this.agrieta(c, by.team);
  }
  /** Cada cuarto de resistencia perdido se nota: se desprenden pedazos. En cero, estalla y se acaba la partida. */
  agrieta(c, team) { const e = Math.ceil(c.hp / c.max * 4); if (e < c.etapa) { c.etapa = e; if (e > 0) { this.emit('cgrieta', { c, n: e }); this.onda(c); } } if (c.hp <= 0) { c.hp = 0; c.alive = false; this.emit('croto', { c }); this.fin(team); } }
  onda(c) {
    const O = ASEDIO.onda; c.safe = O.escudo; for (const s of this.sols) { if (!s.alive || s.team === c.team || s.safe > 0) continue; const dx = s.x - c.x, dz = s.z - c.z, d = hip(dx, dz) || 1; if (d > O.r || Math.abs(s.y - c.y) > 9) continue; const k = 1 - .45 * d / O.r; s.vx = dx / d * O.h * k; s.vz = dz / d * O.h * k; s.vy = O.v * k; s.air = Math.max(s.air, .17); s.emp = .5; s.vuela(dx / d, dz / d, k); } this.emit('conda', { c });
  }
  juzga(dt) {
    for (const c of this.cr) if (c.safe > 0) c.safe = Math.max(0, c.safe - dt);
    for (const f of this.frente) if ((f.t -= dt) <= 0) { f.t = 28 + this.rnd() * 22; f.k = (f.k + 1 + (this.rnd() * 2 | 0)) % 3; } // el equipo cambia de frente a la vez: atacan juntos
    if (this.left > 0) return; if (!this.sobre) { this.sobre = true; this.emit('csobre', {}); } const [a, b] = this.cr, d = ASEDIO.vida * ASEDIO.gasto * dt;
    for (const [c, o] of [[a, b], [b, a]]) { if (this.state !== 'play') return; c.hp = c.hp - d > 0 || o.hp > c.hp + .5 ? Math.max(0, c.hp - d) : Math.min(c.hp, 1); /* empatados hasta el final: decide el próximo golpe */ this.agrieta(c, o.team); }
  }
  fin(team) { this.state = 'over'; this.team = team; this.emit('zfin', { team }); for (const s of this.sols) s.input.fire = s.input.impact = s.input.baja = false; }
  /** El cristal que le toca romper a un soldado. */
  blanco(s) { const c = this.cr[1 - s.team]; return c.alive && c.safe <= 0 ? c : null; }
  /** A dónde va cada uno: los atacantes se juntan antes de cruzar y entran por el mismo frente; los guardias patrullan; si atacan el cristal, vuelve quien está cerca. */
  mision(s, h) {
    const r = this.rnd, M = this.map, mio = this.cr[s.team], suyo = this.cr[1 - s.team], pide = this.time - mio.ult < 5, dm = hip(mio.x - s.x, mio.z - s.z), f = this.frente[s.team], lado = [-1, 0, 1][f.k] * (s.team ? -1 : 1), va = L => { let b = 1e9, g = L[0]; for (const p of L) { const d = hip(p.x - s.x, p.z - s.z), k = (d < 3 ? 30 : d * .3) + r() * 22; if (k < b) { b = k; g = p; } } return { ...g, lado }; };
    if (s.rol === 'guarda' || pide && dm < (s.rol === 'apoyo' ? 130 : 48)) { if (pide) { let b = 1e9, g = null; for (const e of this.sols) if (e.alive && e.team !== s.team) { const d = hip(e.x - mio.x, e.z - mio.z); if (d < 34 && d < b) { b = d; g = e; } } if (g) return { x: g.x, y: g.y - g.r, z: g.z, lado: 0 }; } return va(M.guardia[s.team]); }
    if (hip(suyo.x - s.x, suyo.z - s.z) < 58) h.fase = 1; if (h.fase === 0) { const g = M.reunion[s.team][f.k]; if (hip(g.x - s.x, g.z - s.z) > 9) return { ...g, x: g.x + (r() - .5) * 5, z: g.z + (r() - .5) * 5, lado }; let n = 0; for (const o of this.sols) if (o !== s && o.alive && o.team === s.team && hip(o.x - s.x, o.z - s.z) < 18) n++; if (n < 2 && ++h.esp < 4) return { x: g.x + (r() - .5) * 9, y: g.y, z: g.z + (r() - .5) * 6, lado }; h.fase = 1; }
    return va(M.asalto[1 - s.team]);
  }
}
