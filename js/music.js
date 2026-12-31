// «Domingo en las nubes»: tema original, 104 bpm, sol mayor, 32 compases.
// Se dibuja una sola vez a un búfer circular.
const BPM = 104, S16 = 60 / BPM / 4, BARS = 32, hz = m => 440 * 2 ** ((m - 69) / 12);
export const LOOP = BARS * 16 * S16;
const CH = { G: [43, 59, 62, 67], Em: [40, 59, 64, 67], C: [48, 60, 64, 67], D: [50, 57, 62, 66], Am: [45, 60, 64, 69], Bm: [47, 59, 62, 66], G7: [43, 59, 65, 67] };
const PROG = 'G Em C D G Em Am/D G G Em C D G Em Am/D G C D Bm Em Am D G G7 G Em C D C D G D'.split(' ');
// Melodía: [paso, nota] por compás
const A = [[[0, 79], [3, 83], [6, 86], [10, 83], [12, 81]], [[0, 79], [3, 76], [6, 79], [8, 81], [12, 83]], [[0, 84], [3, 83], [6, 79], [10, 76], [12, 79]], [[0, 81], [4, 78], [7, 81], [10, 86]], [[0, 83], [3, 86], [6, 83], [8, 79], [12, 76]], [[0, 79], [2, 81], [4, 83], [8, 79], [11, 76], [14, 74]], [[0, 76], [3, 79], [6, 84], [8, 81], [11, 78], [14, 74]], [[0, 79], [6, 83], [8, 79]]];
const A2 = [[[0, 79], [3, 83], [6, 86], [8, 88], [10, 86], [12, 83]], [[0, 83], [3, 79], [6, 76], [10, 79], [12, 83]], [[0, 84], [2, 86], [4, 84], [6, 79], [10, 84]], [[0, 86], [3, 81], [6, 78], [10, 81], [12, 84]], A[4], [[0, 79], [2, 81], [4, 83], [6, 86], [10, 83]], A[6], [[0, 79], [4, 74], [6, 76], [8, 79]]];
const B = [[[0, 79, 6], [6, 76, 2], [8, 79, 7]], [[0, 81, 6], [6, 78, 2], [8, 81, 7]], [[0, 83, 4], [4, 81, 2], [6, 78, 2], [8, 74, 7]], [[0, 76, 4], [4, 79, 4], [8, 83, 7]], [[0, 84, 4], [4, 83, 2], [6, 81, 2], [8, 76, 6]], [[0, 78, 4], [4, 81, 4], [8, 84, 4], [12, 81, 4]], [[0, 83, 6], [6, 79, 9]]];
const FILL = [[0, 74], [2, 76], [4, 79], [6, 81], [8, 83], [10, 86], [12, 88], [14, 86]], END = [[[0, 79], [3, 83], [6, 86], [10, 83], [12, 81]], [[0, 79], [3, 76], [6, 79], [12, 83]], [[0, 84], [4, 83], [6, 79], [10, 84]], [[0, 86], [4, 84], [6, 81], [10, 78]], [[0, 79], [3, 84], [6, 88], [10, 84]], [[0, 81], [3, 86], [6, 90], [10, 86]], [[0, 83], [4, 79], [8, 86], [12, 83]], [[0, 81], [4, 78], [8, 74], [11, 76], [14, 78]]];

// Síntesis directa a muestras: rápida, y cede el hilo entre compases para no trabar el juego.
export async function renderSong(rate = 32000) {
  const N = Math.round(LOOP * rate), L = new Float32Array(N), R = new Float32Array(N), E = new Float32Array(N), P2 = Math.PI * 2; // las colas dan la vuelta con % N: bucle sin costura
  const bus = (g, pan = 0, send = 0) => { const a = (pan + 1) * Math.PI / 4; return { l: g * Math.cos(a) * 1.2, r: g * Math.sin(a) * 1.2, e: g * send }; };
  const mar = bus(.3, .12, .6), uke = bus(.13, -.32, .25), bass = bus(.42), fl = bus(.17, -.08, .7), glo = bus(.07, .38, .8), per = bus(.5), shk = bus(.055, .28), pad = bus(.05, 0, .3);
  let sd = 11; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 2147483648 - 1, W = 4096, SIN = new Float32Array(W + 1), TRI = new Float32Array(W + 1);
  for (let i = 0; i <= W; i++) { const x = i / W * P2; SIN[i] = Math.sin(x); TRI[i] = .81 * (Math.sin(x) - Math.sin(3 * x) / 9 + Math.sin(5 * x) / 25); }
  const osc = (t, f, len, v, d, type = 'sine', a = .003, vib = 0) => {
    const T = type === 'triangle' ? TRI : SIN, n = len * rate | 0, na = Math.max(1, a * rate | 0), sus = a > .01, rel = .08 * rate, k = Math.exp(Math.log(.0008) / n); let i0 = Math.round(t * rate) % N, ph = 0, e = v; const inc = f / rate * W;
    for (let i = 0; i < n; i++) { let g; if (sus) g = v * Math.min(1, i / na, (n - i) / rel); else { g = i < na ? e * i / na : e; e *= k; if (n - i < 60) g *= (n - i) / 60; } const x = T[ph | 0] * g; ph += vib ? inc * (1 + vib / f * Math.min(1, i / rate * 4) * SIN[(i / rate * 5.2 % 1) * W | 0]) : inc; while (ph >= W) ph -= W; L[i0] += x * d.l; R[i0] += x * d.r; E[i0] += x * d.e; if (++i0 === N) i0 = 0; }
  };
  const hiss = (t, len, v, f, d, type = 'bandpass') => { // ruido por un filtro de estado variable
    const n = len * rate | 0, k = Math.exp(Math.log(.0008) / n), w = 2 * Math.sin(Math.PI * Math.min(f, rate / 6.5) / rate), hp = type === 'highpass'; let i0 = Math.round(t * rate) % N, e = v, lo = 0, ba = 0;
    for (let i = 0; i < n; i++) { const x = rnd(), hi = x - lo - 1.1 * ba; ba += w * hi; lo += w * ba; const y = (hp ? hi * .6 : ba) * e * Math.min(1, i / 90); e *= k; L[i0] += y * d.l; R[i0] += y * d.r; E[i0] += y * d.e; if (++i0 === N) i0 = 0; } };
  const kick = (t, v) => { const n = .2 * rate | 0; let i0 = Math.round(t * rate) % N, ph = 0; for (let i = 0; i < n; i++) { const s = i / rate, f = 52 + 66 * Math.exp(-s * 34), y = Math.sin(ph) * v * Math.exp(-s * 24) * Math.min(1, i / 100) * Math.min(1, (n - i) / 200); ph += P2 * f / rate; L[i0] += y * per.l; R[i0] += y * per.r; if (++i0 === N) i0 = 0; } };
  const at = (bar, st) => (bar * 16 + st + (st % 4 === 2 ? .28 : st % 2 ? .18 : 0)) * S16; // un poco de swing
  const marimba = (t, m, v) => { osc(t, hz(m), .5, v, mar); osc(t, hz(m) * 3.98, .09, v * .32, mar); osc(t, hz(m - 12), .32, v * .28, mar); };
  const pluck = (t, m, v) => { osc(t, hz(m), .3, v, uke, 'triangle'); osc(t, hz(m) * 2, .13, v * .35, uke); };
  for (let b = 0; b < BARS; b++) {
    if (b % 2 === 0) await new Promise(r => setTimeout(r, 0));
    const sec = b >> 3, two = PROG[b].split('/'), ch = s => CH[two[two.length > 1 && s >= 8 ? 1 : 0]], full = b >= 4;
    // Melodía
    if (sec !== 2) for (const [s, m] of (sec === 0 ? A : sec === 1 ? A2 : END)[b & 7]) { marimba(at(b, s), m, .85 + (s === 0 ? .15 : 0)); if (sec === 3) osc(at(b, s), hz(m + 12), .7, .8, glo); }
    else if ((b & 7) < 7) for (const [s, m, l] of B[b & 7]) { const t = at(b, s); osc(t, hz(m), l * S16 * .95, .9, fl, 'sine', .04, 5); osc(t, hz(m) * 2, l * S16 * .8, .12, fl, 'sine', .05); }
    else for (const [s, m] of FILL) marimba(at(b, s), m, .9);
    // Ukelele, bajo y colchón
    for (const [s, v] of [[4, 1], [6, .45], [10, .6], [12, 1]]) ch(s).slice(1).forEach((m, i) => pluck(at(b, s) + i * .011, m + (sec === 2 ? 0 : 12 * (i === 0 ? 1 : 0)), v));
    for (const [s, k, v] of [[0, 0, 1], [6, 0, .55], [8, 7, .85], [14, sec === 2 ? 0 : 12, .5]]) { const m = ch(s)[0] + (k === 7 && two.length > 1 ? 0 : k); osc(at(b, s), hz(m), .42, v, bass); osc(at(b, s), hz(m) * 2, .2, v * .22, bass, 'triangle'); }
    if (sec >= 1) ch(0).slice(1).forEach(m => osc(at(b, 0), hz(m), 15.5 * S16, .8, pad, 'sine', .25));
    // Percusión ligera: bombo de mano, chasquido, maraca y madera
    for (const s of b % 4 === 3 ? [0, 7, 10] : [0, 8, 10]) kick(at(b, s), s === 10 ? .28 : .5);
    if (full) for (const s of [4, 12]) { hiss(at(b, s), .07, .34, 1700, per); hiss(at(b, s) + .012, .09, .2, 2300, per); }
    for (let s = 0; s < 16; s += 1) hiss(at(b, s), s % 4 === 2 ? .07 : .035, [.55, .25, 1, .3][s % 4], 6200, shk, 'highpass');
    if (sec === 1 || sec === 3) for (const s of [3, 11]) osc(at(b, s), s === 3 ? 830 : 660, .06, .1, per);
  }
  // Eco cálido (dos vueltas para que también sea continuo en la costura) y nivel final
  const dn = Math.round(S16 * 3 * rate), D = new Float32Array(N); let lp = 0, pk = 0; for (let p = 0; p < 2; p++) for (let i = 0, j = N - dn; i < N; i++) { lp += .35 * (E[j] + D[j] * .28 - lp); D[i] = lp; if (++j === N) j = 0; }
  for (let i = 0; i < N; i++) { L[i] = Math.tanh((L[i] + D[i] * .24) * 1.1); R[i] = Math.tanh((R[i] + D[i] * .3) * 1.1); pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); }
  for (let i = 0; i < N; i++) { L[i] = L[i] / pk * .85; R[i] = R[i] / pk * .85; } return { L, R, rate };
}
/** Moneda original: golpe, nota breve y campana metálica brillante con dos ecos. */
export function coinData(r) {
  const n = r * 1.35 | 0, d = new Float32Array(n), P2 = Math.PI * 2, dry = new Float32Array(n);
  const ring = (t0, f, amp, L) => { const i0 = t0 * r | 0; for (const [k, a, dec, det] of L) { const w = P2 * f * k / r, w2 = P2 * (f * k + det) / r; for (let i = 0; i + i0 < n; i++) { const t = i / r; if (t > dec * 7) break; dry[i + i0] += amp * a * .5 * (Math.sin(w * i) + Math.sin(w2 * i)) * Math.exp(-t / dec) * Math.min(1, i / 28); } } };
  for (let i = 0; i < r * .004; i++) dry[i] += (Math.random() * 2 - 1) * .5 * (1 - i / (r * .004)); // golpe del metal
  ring(0, 1661, .55, [[1, 1, .045, 2], [2.76, .35, .02, 3]]);
  ring(.052, 2489, 1, [[1, 1, .21, 3.1], [2, .34, .13, 4], [2.76, .30, .09, 5], [5.4, .13, .035, 7], [.5, .28, .06, 0]]);
  let pk = 0; for (let i = 0; i < n; i++) { let v = dry[i]; for (const [t, g] of [[.118, .36], [.236, .17], [.354, .07]]) { const j = i - (t * r | 0); if (j > 0) v += (dry[j] * .6 + dry[j - 1] * .4) * g; } d[i] = v * Math.min(1, (n - i) / 2000); pk = Math.max(pk, Math.abs(d[i])); }
  for (let i = 0; i < n; i++) d[i] *= .92 / pk; return d;
}
