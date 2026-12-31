// Medición real y control de rendimiento: ritmo de cuadros, tirones y resolución dinámica.
// Regla de oro: un tirón suelto nunca cambia la calidad; solo cuenta que la GPU vaya justa de forma sostenida. Cambiar el tamaño del lienzo
// ya cuesta un cuadro, así que en plena partida solo se baja (poco y pocas veces); recuperar nitidez se intenta al empezar la siguiente.
const N = 240, W = new Float32Array(N), pct = (n, src, p) => { if (!n) return 0; W.set(src.subarray(0, n)); const S = W.subarray(0, n).sort(); return S[Math.min(n - 1, n * p | 0)]; };
export class Perf {
  constructor() { this.dt = new Float32Array(N); this.cpu = new Float32Array(N); this.i = 0; this.n = 0; this.cap = 60; this.last = 0; this.scale = 1; this.min = .64; this.piso = .64; this.t = 0; this.bad = 0; this.hold = 0; this.stress = 0; this.easy = 0; this.auto = true; this.eco = 0; this.ecoMax = 2; this.R = new Float32Array(48); this.ri = this.rn = 0; this.tick = 0; this.k = 0; this.ref = 60; this.good = 0; this.try = null; this.seen = 0; this.jank = 0; }
  reset() { this.i = this.n = 0; this.last = 0; this.t = 0; this.bad = this.good = 0; this.try = null; this.k = 0; }
  /** Se llama en cada refresco. En los menús (idle) mide la pantalla de verdad; jugando solo puede descubrir que es más rápida, nunca culparla de un cuadro lento. */
  sample(now, idle) { const d = this.tick ? now - this.tick : 0; this.tick = now; if (idle !== this.idle) { this.idle = idle; this.rn = this.ri = 0; return; } if (d < 2 || d > 60) return; this.R[this.ri] = d; this.ri = (this.ri + 1) % 48; if (this.rn < 48) this.rn++; if (this.rn < 24 || this.ri & 15) return; const m = 1000 / pct(this.rn, this.R, .3), r = m > 132 ? 144 : m > 105 ? 120 : m > 80 ? 90 : m > 45 ? 60 : 30; this.ref = idle ? r : Math.max(this.ref, r); }
  /** Cada cuántos refrescos se dibuja, y los cuadros por segundo que eso da de verdad: a 60 Hz son 60 o 30; a 90 Hz, 45 o 30; a 120 Hz, 60, 40 o 30. Medir contra otra cifra hacía creer que un teléfono de 90 Hz iba mal cuando iba clavado. */
  get cada() { return Math.max(1, Math.round(this.ref / this.cap)); }
  get meta() { return this.ref / this.cada; }
  /** ¿Toca dibujar? Cuenta refrescos de pantalla en vez de milisegundos: a 60, 90 o 120 Hz cada cuadro dura siempre lo mismo. */
  due(now) {
    if (!this.last) { this.k = 0; return true; } const every = this.cada, T = every * 1000 / this.ref; if (++this.k >= every || now - this.last >= T * .92) { this.k = 0; return true; } return false;
  }
  /** Registra un cuadro. ms = trabajo de CPU en JavaScript. */
  add(now, ms) { const d = this.last ? now - this.last : 0; this.last = now; if (d > 0 && d < 400) { this.dt[this.i] = d; this.cpu[this.i] = ms; this.i = (this.i + 1) % N; if (this.n < N) this.n++; this.seen++; if (d > 1500 / this.meta + 9) this.jank++; } return d; }
  stats() { const n = this.n; if (!n) return { fps: 0, low: 0, cpu: 0, cpu95: 0, hitch: 0, mid: 0, worst: 0 }; let s = 0, c = 0, h = 0, w = 0; for (let i = 0; i < n; i++) { s += this.dt[i]; c += this.cpu[i]; w = Math.max(w, this.dt[i]); } const m = s / n; for (let i = 0; i < n; i++) if (this.dt[i] > m * 1.9 + 4) h++; return { fps: 1000 / m, low: 1000 / pct(n, this.dt, .95), cpu: c / n, cpu95: pct(n, this.cpu, .95), hitch: h, mid: pct(n, this.dt, .5), p80: pct(n, this.dt, .8), worst: w }; }
  /** Decide cada 2,5 s. Devuelve true si cambió la escala (hay que redimensionar antes de dibujar). */
  govern(dt) {
    if ((this.t += dt) < 2.5 || this.n < 40) return false; this.t = 0; const s = this.stats(), goal = 1000 / this.meta; this.i = this.n = 0; if (this.hold > 0) this.hold -= 2.5;
    // Carga sostenida = más de uno de cada cinco cuadros llega tarde. Un tirón por ventana no basta
    const late = s.p80 > goal * 1.3, cpuBound = s.cpu > goal * .7; if (this.try) { const T = this.try; this.try = null; if (late && s.mid > T.mid * .97) { this.stuck = (this.stuck || 0) + 1; } else this.stuck = 0; }
    if (!late) { this.bad = 0; this.good++; if (this.cap >= 60 && this.scale >= .999 && !this.eco && s.cpu95 < 8) this.easy++; return false; }
    this.good = 0; if (++this.bad < 2 || this.hold > 0) return false; this.bad = 0; this.stress++; if (cpuBound) this.stress++;
    if (!cpuBound && this.eco < this.ecoMax) { this.eco++; this.try = { mid: s.mid }; return false; }
    if (!cpuBound && this.scale > this.min + .01 && (this.stuck || 0) < 2) { this.scale = Math.max(this.min, this.scale - (s.mid > goal * 1.6 ? .18 : .10)); this.try = { mid: s.mid }; this.hold = 5; this.stress++; return true; }
    /* la nitidez ya no da más: se baja al siguiente ritmo que la pantalla puede sostener sin saltos, nunca por debajo de 30 */ const n = this.ref / (this.cada + 1); if (this.auto && n > 29 && s.fps < this.meta * .77) { this.cap = n; this.hold = 7.5; this.stuck = 0; this.stress += 3; return false; }
    /* último recurso en teléfonos muy modestos: con el ritmo en 30 y aún corto, un poco menos de resolución */ if (!cpuBound && n <= 29 && this.piso < this.min && this.scale > this.piso + .01 && (this.stuck || 0) < 2) { this.scale = Math.max(this.piso, this.scale - .08); this.try = { mid: s.mid }; this.hold = 5; return true; } return false;
  }
  /** Partida nueva: conserva lo aprendido y, si la anterior fue holgada, recupera un paso de nitidez o de efectos. */
  fresh() { const calm = this.seen > 1500 && this.jank / this.seen < .02; this.reset(); if (calm) this.cap = 60; this.hold = 0; if (calm) { if (this.scale < 1) this.scale = Math.min(1, this.scale + .08); else if (this.eco > 0) this.eco--; } this.stress = this.easy = 0; this.stuck = 0; this.seen = this.jank = 0; }
}
