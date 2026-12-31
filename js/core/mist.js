// Cumbres Heladas: 20 segundos de batalla normal y después una niebla cerrada que dura 40. Extiende la partida; las demás arenas ni se enteran.
// La niebla no cambia la física ni los disparos: solo cuánto se ve. `sight` es la distancia a la que la IA distingue a un rival, la misma que ve el jugador,
// así nadie juega con ventaja: dentro de la niebla hay que buscarse.
import { CFG } from '../config.js';
import { Match } from './match.js';
const M = CFG.mist, sm = v => { v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
export class Mist extends Match {
  constructor(o) { super(o); this.mist = { k: 0, on: false, warned: false, n: 99, left: M.at }; this.sight = 88; }
  step(dt = CFG.step) {
    super.step(dt); if (this.state === 'countdown') return; const m = this.mist, t = this.time; m.left = Math.max(0, M.at - t);
    if (this.state === 'play') { if (!m.warned && t >= M.warn) { m.warned = true; this.emit('mist', { k: 'warn' }); } const n = Math.ceil(m.left); if (n < m.n) { m.n = n; if (n > 0 && n <= 3) this.emit('mist', { k: 'tick', n }); } }
    const on = t >= M.at && t < M.end; if (on !== m.on) { m.on = on; this.emit('mist', { k: on ? 'on' : 'off' }); }
    m.k = sm((t - M.at) / M.rise) * (1 - sm((t - M.end) / M.fade)); this.sight = 88 - (88 - M.sight) * m.k;
  }
}
