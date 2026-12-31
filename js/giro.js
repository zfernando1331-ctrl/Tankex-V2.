// Lo que comparten la ruleta de skins y la de mapas: la curva de frenado, los clicks sincronizados y el indicador.
// Aquí no se decide nada: el resultado llega ya sorteado y el giro solo lo representa.

/** Recorrido de `total` unidades en `T` segundos: arranca de golpe, se mantiene un instante a tope y frena cada vez más despacio.
 *  `llano` = parte del tiempo a tope; `p` = cuánto se alarga el final. Devuelve pos(t), vel(t) (0–1) y cuando(d) = segundo en que se alcanza `d`. */
export function recorrido(total, T, { llano = .2, p = 2.2, sube = .16 } = {}) {
  const N = 900, S = new Float64Array(N + 1), v = t => { const u = t / T, a = Math.min(1, t / sube); return a * a * (3 - 2 * a) * (u < llano ? 1 : Math.pow(Math.max(0, 1 - (u - llano) / (1 - llano)), p)); };
  for (let i = 1; i <= N; i++) S[i] = S[i - 1] + (v((i - 1) * T / N) + 4 * v((i - .5) * T / N) + v(i * T / N)) / 6; const K = total / S[N]; for (let i = 0; i <= N; i++) S[i] *= K;
  const pos = t => { const x = Math.min(N, Math.max(0, t / T * N)), i = Math.min(N - 1, x | 0); return S[i] + (S[i + 1] - S[i]) * (x - i); };
  const cuando = d => { let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= d) a = m; else b = m; } return (a + (S[b] > S[a] ? Math.min(1, Math.max(0, (d - S[a]) / (S[b] - S[a]))) : 0)) * T / N; };
  return { pos, vel: v, cuando, T, total };
}
/** Velocidad a tope (unidades por segundo) → recorrido que le corresponde en T segundos. */
export const largo = (vmax, T, llano = .2, p = 2.2) => vmax * T * (llano + (1 - llano) / (p + 1));

/** Mueve un elemento por el recorrido con una animación del navegador (la lleva el compositor: ni un tirón del hilo principal la frena) y, a su ritmo, suena un click por cada marca.
 *  o: el, R (recorrido), pinta(pos) → transform, saltos = segundos en que `pinta` da la vuelta, marcas = posiciones que hacen click, clac(dentro de s, rapidez 0–1), cuadro(pos, t), extra = [[elemento, fotogramas]]. */
export class Giro {
  constructor(o) {
    this.o = o; const { R, el, pinta } = o, T = R.T, F = [], paso = Math.min(.05, T / 60), Q = new Set(); for (let t = 0; t < T; t += paso) Q.add(t); Q.add(T);
    const L = [...Q, ...(o.saltos || []).flatMap(t => [t - 5e-5, t + 5e-5])].sort((a, b) => a - b); for (const t of L) F.push({ offset: Math.min(1, Math.max(0, t / T)), transform: pinta(R.pos(t), t) }); F[0].offset = 0; F[F.length - 1].offset = 1;
    const op = { duration: T * 1000, fill: 'forwards', easing: 'linear' }; this.an = el.animate(F, op); this.ex = (o.extra || []).map(([e, k]) => e.animate(k, op));
    this.M = o.marcas.map(d => R.cuando(d)).sort((a, b) => a - b); this.i = 0; this.fin = new Promise(r => { this.ok = r; }); this.an.finished.then(() => this.acaba(), () => this.acaba()); this.to = setTimeout(() => this.acaba(), T * 1000 + 900);
    this.raf = requestAnimationFrame(this.sigue = this.sigue.bind(this));
  }
  get t() { return Math.min(this.o.R.T, (this.an.currentTime || 0) / 1000); }
  /** Los clicks se encargan al reloj del audio con un poco de adelanto: caen en su sitio aunque el cuadro se retrase. */
  sigue() {
    if (this.hecho) return; this.raf = requestAnimationFrame(this.sigue); const { R, clac, cuadro } = this.o, t = this.t, M = this.M;
    while (this.i < M.length && M[this.i] < t + .13) { const d = M[this.i++] - t; if (d > -.05) clac?.(d, R.vel(M[this.i - 1])); } cuadro?.(R.pos(t), t);
  }
  /** Adelanta el giro hasta `s` segundos antes del final (el resultado es el mismo). */
  salta(s) { const T = this.o.R.T, a = T - s; if (this.hecho || this.t >= a) return false; for (const n of [this.an, ...this.ex]) n.currentTime = a * 1000; while (this.i < this.M.length && this.M[this.i] < a) this.i++; clearTimeout(this.to); this.to = setTimeout(() => this.acaba(), s * 1000 + 900); return true; }
  acaba() { if (this.hecho) return; this.hecho = true; cancelAnimationFrame(this.raf); clearTimeout(this.to); this.o.cuadro?.(this.o.R.total, this.o.R.T); this.ok(); }
  /** Deja fija la última pose y suelta las animaciones. */
  fija(css) { this.o.el.style.transform = css; for (const n of [this.an, ...this.ex]) n.cancel(); }
}

/** Lengüeta del indicador: cada marca la empuja, la dobla y, al pasar, la suelta como un resorte. `ancho` = tramo en que la marca la toca. */
export class Lengua {
  constructor(el, { max = 20, ancho = 4.5, sg = -1, base = '' } = {}) { Object.assign(this, { el, max, ancho, sg, base, a: 0, v: 0, u: 0 }); }
  /** `falta` = distancia a la próxima marca; `vel` 0–1. */
  mueve(falta, vel, t) {
    const dt = Math.min(.04, Math.max(0, t - this.u)); this.u = t; const e = falta < this.ancho ? this.max * (1 - falta / this.ancho) : 0; for (let n = Math.ceil(dt / .008), h = dt / n; n-- > 0;) { this.v += (-900 * this.a - 26 * this.v) * h; this.a += this.v * h; }
    const f = vel > .3 ? this.max * (.62 + .3 * Math.sin(t * 91)) * Math.min(1, (vel - .3) * 3) : 0; /* a toda velocidad no llega a volver: se queda doblada y tiembla */ if (e > this.a) { this.a = e; this.v = 0; } if (f > this.a) { this.a = f; this.v = 0; } this.pon();
  }
  pon() { const g = Math.round(this.a * this.sg * 10) / 10; if (g !== this.g) { this.g = g; this.el.style.transform = `${this.base} rotate(${g}deg)`; } }
  /** Vuelve sola a su sitio al terminar. */
  reposa() { let u = 0; const f = n => { if (!u) u = n; const t = (n - u) / 1000; u = n; for (let i = 0; i < 4; i++) { this.v += (-900 * this.a - 26 * this.v) * Math.min(.01, t / 4); this.a += this.v * Math.min(.01, t / 4); } if (Math.abs(this.a) + Math.abs(this.v) < .15 || !this.el.isConnected) { this.a = this.v = 0; this.pon(); return; } this.pon(); requestAnimationFrame(f); }; requestAnimationFrame(f); }
}
/** Destellos que salen del centro de `caja` y se apagan. Solo transform y opacity. */
export function chispas(caja, n, col, { r0 = 60, r1 = 330, d = 1100, y = .25, tam = 16 } = {}) {
  const F = document.createDocumentFragment(), L = []; for (let i = 0; i < n; i++) { const e = document.createElement('i'), a = i / n * 6.283 + Math.random() * .5, k = .45 + Math.random() * .55, s = tam * (.55 + Math.random() * .8), R = r1 * k, g = (Math.random() - .5) * 900, x = Math.cos(a), z = Math.sin(a);
    e.className = 'chs' + (i % 3 ? '' : ' re'); e.style.cssText = `width:${s}px;height:${i % 3 ? s * .55 : s}px;background:${col[i % col.length]}`; F.append(e); L.push([e, [{ transform: `translate(${x * r0}px,${z * r0}px) rotate(0) scale(.2)`, opacity: 1 }, { offset: .42, transform: `translate(${x * R * .82}px,${z * R * .82 - 30}px) rotate(${g * .5}deg) scale(1)`, opacity: 1, easing: 'cubic-bezier(.4,0,.9,.6)' }, { transform: `translate(${x * R}px,${z * R + r1 * y + 40}px) rotate(${g}deg) scale(.55)`, opacity: 0 }], d * (.75 + Math.random() * .5)]); }
  caja.append(F); for (const [e, k, t] of L) e.animate(k, { duration: t, easing: 'cubic-bezier(.12,.7,.3,1)', fill: 'forwards' }).finished.then(() => e.remove(), () => e.remove());
}
