// Sonido sintetizado con WebAudio: efectos cálidos y una canción original (ver music.js).
import { renderSong, coinData } from './music.js';
// Pack de sonidos de Fer (V3). Si alguno no carga, suena la versión sintetizada.
const PACK = { puff: '01-explosion-puff', cannon: '08-canonazo', smash: '09-golpe-impulso', thump: '03-rocket-hit', pop: '06-jump-pop', wind: '10-inicio-cine' };
// Música de cada arena: 01 (inicio, una vez) y 02 (bucle). Solo está en memoria la del mapa elegido.
// atGo = el 01 empieza al terminar la cuenta y el 02 entra justo cuando acaba. La Rosquilla conserva su entrada de siempre.
const TRACKS = { // Cumbres Ardientes y Archipiélago de Cristal comparten música con Templos y Cumbres Heladas
  donut: { begin: '05-battle-begins', loop: '07-battle-loop', gain: .62 },
  temple: { begin: 'temple-01-start', loop: 'temple-02-loop', gain: .72, atGo: true },
  peaks: { begin: 'peaks-01-start', loop: 'peaks-02-loop', gain: .71, atGo: true },
};
TRACKS.ardiente = TRACKS.temple; TRACKS.cristal = TRACKS.peaks; TRACKS.cosecha = TRACKS.donut; TRACKS.garganta = TRACKS.temple; TRACKS.glaciar = TRACKS.peaks; TRACKS.villa = TRACKS.donut; TRACKS.fortaleza = TRACKS.temple; // los circuitos usan la música que ya existe
// Duración exacta en segundos. Los .mp3 llevan 0,25 s de margen a cada lado (en los bucles, el propio bucle repetido): se recortan al decodificar
const DUR = { '07-battle-loop': 30.4761875, 'temple-02-loop': 33.1034375, 'peaks-02-loop': 30.96775, 'temple-01-start': 3.1034375, 'peaks-01-start': 2.90321875, '05-battle-begins': 2.65 };
// Ruleta (audio de Fer): caída con golpe y moneda, una vez por apertura, y a los 0,95 s la música de feria en bucle. El .wav va guardado a 1/1,16 de su nivel para no recortar el golpe: FALL lo devuelve a su sitio.
const FAIR = { dur: 1085538 / 44100, at: .95, fall: 1.16 * .8, loop: .62 };
const FADE = .45; // salida de la música de batalla; la del menú espera a que termine
// evento del juego -> [sonido, volumen, velocidad, pausa mínima entre repeticiones]
// cannon = una bola sale de cualquiera de los dos cañones · smash = el especial alcanza a un tanque y lo lanza. Suenan tal cual, sin variar el tono.
const MAP = { shell: ['cannon', .62, 1, .03, 1], impact: ['cannon', .95, 1, .03, 1], smash: ['smash', 1.25, 1, .06, 1], blast: ['thump', 1, 1, .06], boom: ['puff', .5, 1.18, .06], wreck: ['puff', 1.05, .82, .08], jump: ['pop', .55, 1, .06], };
const HIT = 1.25, BEAT = 60 / 126, COUNTDOWN = 3.6; // golpe del 05, pulso del 07 y cuenta regresiva
/** Pide la canción y la moneda al hilo de música. Si el navegador no lo permite, las hace aquí como antes. */
function compose(rate) {
  const slow = () => ({ coin: Promise.resolve().then(() => coinData(rate)), song: renderSong() }); let w; try { w = new Worker(new URL('./song-worker.js', import.meta.url), { type: 'module' }); } catch { return slow(); }
  let C, S, no; const coin = new Promise(r => { C = r; }), song = new Promise(r => { S = r; }); w.onmessage = e => { if (e.data.coin) C(e.data.coin); if (e.data.song) S(e.data.song); }; w.onerror = e => { e.preventDefault?.(); if (no) return; no = true; w.terminate(); const q = slow(); q.coin.then(C); q.song.then(S); }; w.postMessage({ rate }); return { coin, song };
}
const toBuffer = (c, rate, ...ch) => { const b = c.createBuffer(ch.length, ch[0].length, rate); ch.forEach((d, k) => b.copyToChannel(d, k)); return b; };
/** Une el final del bucle con su principio en 4 ms para que no suene un clic. Solo en memoria: el archivo no cambia. */
function seam(b) { const n = b.sampleRate * .004 | 0, L = b.length; for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c), j = d[0] - d[L - 1]; for (let i = 0; i < n; i++) { const u = (i + 1) / n; d[L - n + i] += j * u * u; } } }
/** Recorta la pista a su duración exacta. Algunos decodificadores no quitan el retardo del formato (1105 muestras): se nota en el largo y se compensa. */
function trim(c, b, sec, hz = 32000) { const R = b.sampleRate, n = Math.round(sec * R), late = b.duration > sec + .5 + .03 ? 1105 / hz : 0, o = Math.round((.25 + late) * R), q = c.createBuffer(b.numberOfChannels, n, R); for (let i = 0; i < b.numberOfChannels; i++) q.getChannelData(i).set(b.getChannelData(i).subarray(o, o + n)); return q; }
export class Audio {
  constructor(map = 'donut') { this.vs = .8; this.vm = .6; this.last = {}; this.smp = {}; this.tok = 0;
    this.raw = {}; for (const k in PACK) this.raw[k] = this.get(PACK[k]); this.setMap(map); }
  get(f) { return typeof fetch === 'function' ? fetch(`snd/${f}.${DUR[f] ? 'mp3' : 'wav'}`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null) : null; }
  /** Cambia la música de batalla: suelta la del mapa anterior y trae solo la del nuevo. */
  setMap(id) {
    const T = TRACKS[id] || TRACKS.donut; if (T === this.trk) return; if (this.c) { this.tok++; this.cut(FADE); } this.trk = T;
    for (const k of ['begin', 'loop']) { delete this.smp[k]; this.raw[k] = this.get(T[k]); if (this.jobs) { delete this.jobs[k]; this.one(k); } }
  }
  /** Espera a la música del mapa, como mucho `max` ms: una red lenta nunca bloquea la partida. */
  ready(max = 5000) { return this.jobs ? Promise.race([Promise.all([this.jobs.begin, this.jobs.loop]), new Promise(r => setTimeout(r, max))]) : Promise.resolve(); }
  /** Decodifica el pack; cada archivo queda listo por separado. */
  load() { this.jobs = {}; return Promise.all([...Object.keys(PACK), 'begin', 'loop'].map(k => this.one(k))); }
  one(k) {
    const c = this.c, src = this.raw[k], T = this.trk, song = k === 'begin' || k === 'loop';
    return this.jobs[k] ||= Promise.resolve(src).then(b => b && (!song || T === this.trk) && new Promise((ok, no) => { const p = c.decodeAudioData(b, ok, no); p?.catch?.(no); })).then(b => { if (this.raw[k] === src) this.raw[k] = null; if (!b || song && T !== this.trk) return; if (song) b = trim(c, b, DUR[T[k]]); if (k === 'loop' && T.atGo) seam(b); this.smp[k] = b; }).catch(() => {});
  }
  /** Trae y decodifica el audio de la ruleta (una sola vez). Se pide al entrar en Personalización para que al abrirla suene sin espera. */
  fairLoad() {
    const c = this.c; if (!c || typeof fetch !== 'function') return Promise.resolve(); const dec = f => fetch('snd/' + f).then(r => r.ok ? r.arrayBuffer() : null).then(b => b && new Promise((ok, no) => { const p = c.decodeAudioData(b, ok, no); p?.catch?.(no); }));
    this.clacs(); return this.fairJ ||= Promise.all([dec('ruleta-caida.wav').then(b => { if (b) this.smp.fall = b; }), dec('ruleta-feria.mp3').then(b => { if (b) { b = trim(c, b, FAIR.dur, 44100); seam(b); this.smp.fair = b; } })]).catch(() => { this.fairJ = null; });
  }
  /** Abre o cierra el sonido de la ruleta. Al abrir devuelve los segundos que faltan para que empiece a oírse la caída (la animación arranca con ese retraso), -1 si solo entra la música y -2 si aún no hay nada que sonar.
   *  `solo` = solo la música (el audio llegó tarde: la moneda ya no viene a cuento). La canción del lobby calla mientras tanto y vuelve al cerrar. */
  fair(on, solo) {
    const c = this.c; if (!c) return -2; const t = c.currentTime; if (this.fr) { for (const q of this.fr) try { q.g.gain.cancelScheduledValues(t); q.g.gain.setTargetAtTime(0, t, .04); q.s.stop(t + .25); } catch { /* ya había terminado */ } this.fr = null; if (!on) { this.gs.gain.cancelScheduledValues(0); this.gs.gain.setTargetAtTime(1, t + .15, .4); } }
    if (!on || !this.smp.fair) return -2; const hit = !solo && !!this.smp.fall, at = t + .03, s = c.createBufferSource(), g = c.createGain(); this.fr = []; if (hit) this.fr.push(this.sample('fall', FAIR.fall, 1, at));
    s.buffer = this.smp.fair; s.loop = true; g.gain.value = FAIR.loop; s.connect(g).connect(this.M); s.start(hit ? at + FAIR.at : at); this.fr.push({ s, g }); this.gs.gain.cancelScheduledValues(0); this.gs.gain.setTargetAtTime(0, t, .1); return hit ? .03 + (c.outputLatency || 0) : -1;
  }
  /** «Clac» mecánico de las ruletas: una lengüeta que golpea un tope y vuelve. Cuatro tomas algo distintas, para que una ráfaga no suene a máquina de escribir. Se calculan una vez (unos milisegundos). */
  clacs() {
    const c = this.c; if (this.ck?.c === c) return this.ck.L; const hz = c.sampleRate, n = hz * .075 | 0; let q = 7; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647, L = [0, 1, 2, 3].map(() => {
      const b = c.createBuffer(1, n, hz), d = b.getChannelData(0), golpe = (t0, k, det) => { const M = [[196, .42, .011], [835, .55, .013], [1490, .9, .0085], [2380, .72, .0062], [3650, .5, .0042], [5450, .34, .0028], [7900, .2, .0017]].map(([f, a, z]) => [f * det * (1 + (rnd() - .5) * .07) * 6.2832 / hz, a * (.8 + rnd() * .4) * k, z * hz]), o = t0 * hz | 0; let y = 0;
        for (let i = 0; o + i < n; i++) { const u = Math.min(1, i / (hz * .00018)); let x = 0; for (const [w, a, z] of M) x += Math.sin(w * i) * a * Math.exp(-i / z); const r = rnd() * 2 - 1, h = r - y; y = r; /* chasquido: ruido agudo de un milisegundo */ d[o + i] += (x * .5 + h * .55 * k * Math.exp(-i / (hz * .0011))) * u; } };
      golpe(0, 1, 1); golpe(.0085 + rnd() * .002, .3, 1.16); let m = 0; for (let i = 0; i < n; i++) { d[i] = Math.tanh(d[i] * 1.25); m = Math.max(m, Math.abs(d[i])); } for (let i = 0; i < n; i++) d[i] *= .94 / m * Math.min(1, (n - i) / (hz * .006)); return b; });
    this.ck = { c, L, i: 0 }; return L;
  }
  /** Un click dentro de `en` segundos. `r` = rapidez (0–1): en plena carrera suenan más bajos y secos; los últimos, solos, con todo el cuerpo. */
  clac(en = 0, r = 0, v = 1) {
    const c = this.c; if (!c || !this.vs || c.state !== 'running') return; const L = this.clacs(), k = this.ck, s = c.createBufferSource(), g = c.createGain(), lenta = 1 - Math.min(1, r); s.buffer = L[k.i = (k.i + 1 + (Math.random() * 2 | 0)) % 4]; s.playbackRate.value = (.94 + .16 * Math.min(1, r)) * (1 + (Math.random() - .5) * .05);
    g.gain.value = v * (.30 + .62 * lenta * lenta); s.connect(g).connect(this.S); s.start(Math.max(c.currentTime, c.currentTime + en - (c.outputLatency || c.baseLatency || 0) + .016)); // el cuadro tarda un instante en verse y el sonido en oírse: se compensan
  }
  /** Aparta la música (la de la ruleta si está abierta; si no, la del lobby) a `k` de su nivel, y con k = 1 la devuelve. */
  aparta(k, s = .5) { const c = this.c; if (!c) return; const q = this.fr?.[this.fr.length - 1], t = c.currentTime; if (q) { q.g.gain.cancelScheduledValues(t); q.g.gain.setTargetAtTime(FAIR.loop * k, t, s); } else if (!this.bat) { this.gs.gain.cancelScheduledValues(t); this.gs.gain.setTargetAtTime(k, t, s); } }
  sample(k, v, rate = 1, at = 0, dst = this.S, off = 0) { const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.smp[k]; s.playbackRate.value = rate; g.gain.value = v; s.connect(g).connect(dst); s.start(at || c.currentTime, off); return { s, g }; }
  /** Construye la mezcla. `c` puede ser un OfflineAudioContext para pruebas. */
  build(c) {
    this.c = c; const cp = c.createDynamicsCompressor(); cp.threshold.value = -16; cp.ratio.value = 4; cp.attack.value = .004; cp.release.value = .18; const li = c.createDynamicsCompressor(); li.threshold.value = -4; li.ratio.value = 20; li.knee.value = 2; li.attack.value = .002; li.release.value = .12; cp.connect(li).connect(c.destination); // limitador: nunca satura
    this.S = c.createGain(); this.M = c.createGain(); this.mf = c.createBiquadFilter(); this.mf.frequency.value = 16000; this.gs = c.createGain(); this.gb = c.createGain(); this.gb.gain.value = 0; this.gs.connect(this.M); this.gb.connect(this.M); this.S.connect(cp); this.dk = c.createGain(); this.M.connect(this.mf).connect(this.dk).connect(cp); this.vol();
    const b = this.nb = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  /** iOS: el juego suena aunque el teléfono esté en silencio, como cualquier app de juegos. */
  session() {
    try { if (navigator.audioSession) { navigator.audioSession.type = 'playback'; return; } } catch {}
    if (this.el || !/iPhone|iPad|iPod/.test(navigator.userAgent) && !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return; // iOS antiguo: una pista muda en bucle cambia la categoría de audio
    try { const n = 4000, b = new DataView(new ArrayBuffer(44 + n)), w = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); b.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); w(36, 'data'); b.setUint32(40, n, true); for (let i = 0; i < n; i++) b.setUint8(44 + i, 128); const e = this.el = document.createElement('audio'); e.src = URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' })); e.loop = true; e.setAttribute('playsinline', ''); e.play().catch(() => { this.el = null; }); } catch { this.el = null; }
  }
  /** Se llama en cada toque: revive el audio si una llamada, otra app o el propio sistema lo cortó. */
  wake() {
    const c = this.c; if (!c) return; if (this.el?.paused) this.el.play().catch(() => {}); const now = performance.now(), W = this.wk ||= { at: 0, t: -1, bad: 0 }; if (c.state !== 'running') c.resume().catch(() => {}); if (now - W.at < 700) return;
    const stuck = c.state !== 'running' || W.t === c.currentTime; W.at = now; W.t = c.currentTime; W.bad = stuck ? W.bad + 1 : 0; if (W.bad === 1 && c.state === 'running') c.suspend().then(() => c.resume()).catch(() => {}); if (W.bad >= 3) { W.bad = 0; W.t = -1; this.tok++; this.c = this.bat = this.intro = null; try { c.close(); } catch {} this.start(); this.onrebuild?.(); } // último recurso: motor nuevo con los sonidos ya cargados
  }
  start() {
    if (this.c) { if (this.c.state !== 'running') this.c.resume().catch(() => {}); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; this.session(); this.build(new C()); const c = this.c; if (c.state !== 'running') c.resume().catch(() => {}); this.load();
    // Movimiento: motor redondo + rodar sobre piedra
    this.eng = c.createOscillator(); this.eng.type = 'triangle'; this.eg = c.createGain(); this.eg.gain.value = 0; this.eng.connect(this.eg).connect(this.S); this.eng.start();
    const r = c.createBufferSource(); r.buffer = this.nb; r.loop = true; this.rf = c.createBiquadFilter(); this.rf.type = 'bandpass'; this.rf.frequency.value = 260; this.rf.Q.value = .7; this.rg = c.createGain(); this.rg.gain.value = 0; r.connect(this.rf).connect(this.rg).connect(this.S); r.start();
    const Q = this.comp ||= compose(c.sampleRate); Q.coin.then(d => { this.coinBuf = toBuffer(c, c.sampleRate, d); }).catch(() => {}); this.song ||= Q.song.then(o => toBuffer(c, o.rate, o.L, o.R)); this.song.then(buf => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.loop = true; g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(1, c.currentTime + 1.2); s.connect(g).connect(this.gs); s.start(); }).catch(() => {});
  }
  vol() { if (!this.c) return; const t = this.c.currentTime; this.S.gain.setTargetAtTime(this.vs ** 1.6 * .72, t, .03); this.M.gain.setTargetAtTime(this.vm ** 1.6 * 1.5, t, .05); }
  /** Tono con curva de altura [[t, Hz], ...], ataque suave y vibrato opcional (elástico). */
  tone(curve, len, v, { type = 'sine', at = 0, a = .004, wob = 0, rate = 12, lp = 0, hold = 0 } = {}) {
    const c = this.c, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(curve[0][1], t); for (const [k, f] of curve.slice(1)) o.frequency.exponentialRampToValueAtTime(f, t + k);
    if (wob) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = rate; lg.gain.setValueAtTime(wob, t); lg.gain.exponentialRampToValueAtTime(.5, t + len); l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + len); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); if (hold) g.gain.linearRampToValueAtTime(v * .75, t + hold); g.gain.exponentialRampToValueAtTime(.0008, t + len); let n = o; if (lp) { const f = c.createBiquadFilter(); f.frequency.value = lp; n = o.connect(f); } n.connect(g).connect(this.S); o.start(t); o.stop(t + len + .03);
  }
  noise(len, v, f0, f1 = f0, { type = 'lowpass', at = 0, a = .003, q = .7 } = {}) {
    const c = this.c, t = c.currentTime + at, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = this.nb; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(f).connect(g).connect(this.S); s.start(t, Math.random() * .3); s.stop(t + len + .03);
  }
  /** Baja la música un instante para que un sonido importante se oiga claro. */
  duck() { const t = this.c.currentTime, g = this.dk.gain; g.cancelScheduledValues(t); g.setTargetAtTime(.42, t, .012); g.setTargetAtTime(1, t + .32, .28); }
  play(n, v = 1) {
    if (!this.c || !this.vs || v < .05) return; const now = this.c.currentTime, m = MAP[n], own = m && m[4] && v > .9; /* lo propio nunca se calla porque un rival dispare a la vez */ if (!own && now - (this.last[n] ?? -1) < .045) return; const have = m && this.smp[m[0]]; if (have) { if (!own && now - (this.last['_' + n] ?? -9) < m[3]) return; this.last['_' + n] = now; this.last[n] = now; this.sample(m[0], m[1] * v, m[4] ? 1 : m[2] * (1 + (Math.random() - .5) * .07)); if (n === 'smash' && v > .6) this.duck(); return; } this.last[n] = now; // evita apilar el mismo sonido
    const T = (...a) => this.tone(...a), N = (...a) => this.noise(...a), k = 1 + (Math.random() - .5) * .08, notes = (l, d, len, vol) => l.forEach((f, i) => { T([[0, f], [len, f]], len, vol, { type: 'triangle', at: i * d, lp: 2600 }); T([[0, f * 2], [len, f * 2]], len * .5, vol * .3, { at: i * d }); });
    ({
      // Normal: «¡POC!» seco y corto
      shell: () => { T([[0, 230 * k], [.05, 95], [.13, 58]], .15, .85 * v); T([[0, 620 * k], [.05, 240]], .07, .32 * v, { type: 'triangle' }); N(.05, .5 * v, 3400, 700); },
      // Impulso: «buUUOoomp» profundo que se estira y rebota
      impact: () => { T([[0, 48], [.13, 150], [.3, 62], [.62, 40]], .72, .95 * v, { a: .03, wob: 16, rate: 11, hold: .3 }); T([[0, 96], [.14, 330], [.34, 128], [.6, 84]], .6, .3 * v, { type: 'triangle', a: .03, wob: 30, rate: 11, lp: 900, hold: .28 }); N(.42, .3 * v, 220, 950, { type: 'bandpass', a: .09, q: 1.1 }); },
      boom: () => { T([[0, 130 * k], [.16, 46]], .22, .55 * v); N(.18, .34 * v, 1300, 160); },
      blast: () => { T([[0, 170], [.12, 66], [.5, 38]], .62, .85 * v, { wob: 18, rate: 9, hold: .16 }); T([[0, 260], [.1, 420], [.4, 130]], .42, .2 * v, { type: 'triangle', wob: 34, rate: 13, lp: 1200 }); N(.4, .26 * v, 900, 130); },
      wreck: () => { T([[0, 120], [.4, 34]], .6, .8 * v); N(.55, .45 * v, 1100, 90); [330, 262, 196].forEach((f, i) => T([[0, f], [.12, f * .8]], .13, .16 * v, { type: 'triangle', at: .1 + i * .09, lp: 1500 })); },
      // Soldado: expulsión con resorte, supersalto, tela del paracaídas, cohete y pasos
      eject: () => { T([[0, 130], [.1, 46]], .24, .8 * v); N(.6, .34 * v, 420, 2600, { type: 'bandpass', a: .05, q: .8 }); T([[0, 190], [.1, 420], [.5, 980]], .55, .26 * v, { type: 'triangle', a: .01, wob: 44, rate: 19, lp: 2600, hold: .2 }); },
      super: () => { T([[0, 150], [.09, 44]], .22, .85 * v); T([[0, 210], [.16, 520], [.6, 1320]], .66, .28 * v, { type: 'triangle', a: .012, wob: 14, rate: 12, lp: 3200, hold: .28 }); N(.85, .36 * v, 480, 3400, { type: 'bandpass', a: .05, q: .7 }); [1047, 1319, 1568].forEach((f, i) => T([[0, f], [.12, f * 1.02]], .16, .07 * v, { type: 'triangle', at: .16 + i * .07 })); },
      chute: () => { N(.09, .5 * v, 1500, 260); T([[0, 170], [.1, 78]], .15, .5 * v); N(.42, .2 * v, 1100, 380, { type: 'bandpass', at: .05, a: .04, q: .8 }); for (let i = 0; i < 4; i++) N(.045, .17 * v, 900 - i * 90, 380, { at: .13 + i * .075 }); },
      /* a volar: silbido de dibujos animados que sube y cae; y el «boing» de cada bote */ vuela: () => { T([[0, 330 * k], [.22, 1180 * k], [.7, 900 * k], [1.35, 260 * k]], 1.4, .17 * v, { type: 'triangle', a: .02, wob: 26, rate: 8, lp: 2600, hold: .7 }); N(.5, .12 * v, 500, 2200, { type: 'bandpass', a: .08 }); }, bota: () => { T([[0, 118 * k], [.05, 260 * k], [.16, 150 * k], [.30, 205 * k]], .34, .42 * v, { type: 'triangle', wob: 38, rate: 17, lp: 1500 }); T([[0, 140], [.07, 60]], .11, .4 * v); },
      fold: () => { N(.12, .16 * v, 1300, 420, { type: 'bandpass', a: .01 }); }, sjump: () => T([[0, 270 * k], [.11, 560]], .13, .2 * v, { type: 'triangle', a: .008, lp: 2000 }),
      sdouble: () => { T([[0, 380 * k], [.13, 900]], .16, .2 * v, { type: 'triangle', a: .006, lp: 2600 }); N(.2, .13 * v, 900, 2400, { type: 'bandpass', a: .03 }); }, sland: () => { T([[0, 150 * k], [.08, 66]], .12, .4 * v); N(.07, .14 * v, 700, 180); }, sstep: () => { N(.035, .16 * v, 950 * k, 260); T([[0, 135 * k], [.03, 80]], .045, .14 * v); },
      rocket: () => { T([[0, 260], [.09, 70]], .16, .6 * v); N(.4, .38 * v, 2400, 520, { type: 'bandpass', a: .008, q: .7 }); T([[0, 520 * k], [.22, 190]], .24, .13 * v, { type: 'triangle', lp: 1800 }); }, sboing: () => T([[0, 210 * k], [.07, 460], [.26, 340]], .28, .3 * v, { type: 'triangle', wob: 34, rate: 20, lp: 1900 }),
      sdie: () => { T([[0, 980], [.42, 170]], .46, .22 * v, { type: 'triangle', wob: 30, rate: 15, lp: 2400, hold: .25 }); N(.3, .34 * v, 1500, 240, { at: .3 }); T([[0, 170], [.12, 62]], .2, .5 * v, { at: .3 }); }, sready: () => notes([784, 1175], .06, .16, .13 * v),
      bounce: () => { T([[0, 170 * k], [.08, 330], [.34, 250]], .4, .4 * v, { type: 'triangle', wob: 38, rate: 17, lp: 1500, hold: .12 }); T([[0, 110], [.12, 70]], .14, .35 * v); },
      bumper: () => { T([[0, 300 * k], [.05, 480], [.24, 380]], .26, .32 * v, { type: 'triangle', wob: 46, rate: 21, lp: 1800 }); T([[0, 160], [.1, 80]], .13, .35 * v); },
      jump: () => T([[0, 190 * k], [.12, 380]], .15, .24 * v, { type: 'triangle', a: .012, lp: 1400 }),
      boost: () => { T([[0, 110], [.22, 300], [.4, 220]], .42, .36 * v, { type: 'triangle', a: .02, wob: 14, rate: 14, lp: 1200 }); N(.34, .22 * v, 380, 1300, { type: 'bandpass', a: .05 }); },
      land: () => { T([[0, 105 * k], [.1, 52]], .16, .5 * v); N(.09, .16 * v, 520, 140); },
      crash: () => { T([[0, 210 * k], [.07, 120]], .1, .28 * v, { type: 'triangle', lp: 1100 }); N(.07, .16 * v, 1100, 300); },
      drift: () => N(.22, .1 * v, 700, 420, { type: 'bandpass', a: .05 }),
      hit: () => T([[0, 880], [.05, 1175]], .08, .16 * v, { type: 'triangle' }), hurt: () => { T([[0, 170], [.13, 85]], .17, .34 * v, { type: 'triangle', lp: 700 }); },
      // «¡TINNN!»: moneda metálica pregenerada, con eco; aparta un instante la música si es tuya
      coin: () => { if (!this.coinBuf) return notes([1319, 1976], .06, .3, .2 * v); const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = this.coinBuf; g.gain.value = 1.15 * v; s.connect(g).connect(this.S); s.start(); if (v > .75) this.duck(); },
      ice: () => { N(.5, .3 * v, 5200, 1500, { type: 'highpass', a: .01 }); [1568, 1319, 1047, 784].forEach((f, i) => T([[0, f], [.25, f * .985]], .34, .13 * v, { type: 'triangle', at: i * .055 })); T([[0, 150], [.4, 62]], .5, .4 * v); },
      thaw: () => { for (let i = 0; i < 5; i++) N(.05, .3 * v, 3800 - i * 420, 1200, { type: 'bandpass', at: i * .035 + Math.random() * .015, q: 1.4 }); [880, 1175, 1397].forEach((f, i) => T([[0, f], [.1, f * 1.04]], .16, .1 * v, { type: 'triangle', at: .1 + i * .06 })); },
      block: () => { T([[0, 520 * k], [.2, 390]], .24, .26 * v, { type: 'triangle', wob: 22, rate: 19, lp: 1700 }); T([[0, 1040 * k], [.1, 980]], .14, .08 * v); },
      mega: () => T([[0, 150], [.35, 620], [.5, 540]], .55, .3 * v, { type: 'triangle', a: .02, wob: 20, rate: 13, lp: 1500 }),
      grow: () => T([[0, 98], [.42, 262], [.55, 247]], .62, .42 * v, { type: 'triangle', a: .03, wob: 10, rate: 9, lp: 900 }), shrink: () => T([[0, 294], [.32, 110]], .4, .3 * v, { type: 'triangle', a: .01, wob: 10, rate: 12, lp: 1000 }), off: () => T([[0, 587], [.16, 392]], .2, .13 * v, { type: 'triangle', lp: 1500 }),
      pickup: () => notes([523, 659, 784, 1047], .065, .22, .17 * v), saved: () => notes([392, 523, 659], .08, .24, .18 * v), ready: () => notes([659, 988], .06, .14, .1 * v), ui: () => T([[0, 520], [.04, 700]], .07, .14, { type: 'triangle' }), kill: () => notes([587, 784, 988], .07, .2, .17),
      // Tank Soccer: patada, bote, poste, barrera, silbato, grada y reaparición
      kickb: () => { T([[0, 92], [.05, 210], [.34, 78]], .42, .9 * v, { a: .004, wob: 26, rate: 15, hold: .1 }); T([[0, 330], [.12, 170]], .16, .3 * v, { type: 'triangle', lp: 1500 }); N(.08, .3 * v, 2200, 500); },
      ballb: () => { T([[0, 150 * k], [.05, 118], [.22, 88]], .26, .55 * v, { wob: 12, rate: 20 }); N(.05, .14 * v, 900, 250); },
      post: () => { [523, 1322, 2140].forEach((f, i) => T([[0, f * k], [.7, f * .995]], .85 - i * .2, .26 * v / (i + 1), { type: 'triangle' })); N(.03, .3 * v, 4200, 1800, { type: 'highpass' }); },
      shield: () => { T([[0, 700], [.18, 1150]], .24, .1 * v); T([[0, 180], [.16, 120]], .2, .3 * v, { wob: 20, rate: 24 }); },
      ref: () => { for (const [a, l] of [[0, .13], [.2, .42]]) for (const f of [2350, 2430]) T([[0, f], [.03, f * 1.03], [l, f]], l + .05, .11 * v, { type: 'triangle', at: a, a: .008, wob: 130, rate: 34, hold: l * .8 }); },
      goal: () => { N(2.8, .5, 700, 1150, { type: 'bandpass', a: .35, q: .5 }); N(2.2, .22, 1900, 2600, { type: 'bandpass', at: .15, a: .3, q: .9 }); [220, 277, 330, 440].forEach(f => T([[0, f * .97], [.08, f], [1, f]], 1.15, .13, { type: 'sawtooth', a: .03, lp: 1500, hold: .8 })); [523, 659, 784, 1047, 784, 1047].forEach((f, i) => T([[0, f], [.18, f]], .24, .15, { type: 'triangle', at: .5 + i * .12, lp: 3000 })); this.duck(); },
      ooh: () => { N(1.5, .34, 850, 420, { type: 'bandpass', a: .16, q: .6 }); [262, 233, 196].forEach((f, i) => T([[0, f], [.3, f * .97]], .34, .15, { type: 'triangle', at: .1 + i * .2, lp: 1200 })); },
      clavo: () => { for (const d of [0, .11]) { T([[0, 520 * k], [.03, 210]], .07, .5 * v, { type: 'triangle', at: d, lp: 2400 }); N(.03, .45 * v, 3200, 700, { at: d }); } }, empty: () => T([[0, 190], [.12, 120]], .16, .3 * v, { type: 'triangle', lp: 900 }), gozne: () => T([[0, 210], [.12, 290], [.3, 180]], .32, .10 * v, { type: 'triangle', wob: 12, rate: 17, lp: 1300 }),
      spawn: () => notes([330, 440, 659], .07, .26, .16 * v), tick: () => T([[0, 990], [.05, 940]], .09, .2, { type: 'triangle' }),
      // La Granja: sirena rural, llegada del tornado, trueno y alguien que sale despedido
      siren: () => { for (const [f, u] of [[310, .1], [313, .07]]) T([[0, f], [1.1, f * 1.9], [2.2, f * 1.9], [3.6, f * .95]], 3.8, u * v, { type: 'triangle', a: .3, lp: 1100, hold: 2.4 }); },
      twister: () => { N(2.6, .6 * v, 160, 1500, { type: 'bandpass', a: .9, q: .6 }); T([[0, 42], [1.2, 78], [2.4, 50]], 2.6, .7 * v, { a: .5, wob: 9, rate: 5, hold: 1.6 }); this.duck(); },
      thunder: () => { N(.12, .3 * v, 2600, 500, { at: .25 }); N(2.4, .55 * v, 420, 60, { at: .3, a: .05 }); T([[0, 62], [1.8, 30]], 2, .5 * v, { at: .3, a: .04, wob: 8, rate: 6 }); },
      fling: () => { N(.7, .42 * v, 500, 2600, { type: 'bandpass', a: .06, q: .8 }); T([[0, 520], [.8, 130]], .85, .2 * v, { type: 'triangle', wob: 26, rate: 9, lp: 1900 }); },
      splash: () => { N(.10, .5 * v, 2600, 500, { a: .004 }); N(.75, .5 * v, 900, 260, { type: 'bandpass', a: .02, q: .5 }); N(.9, .22 * v, 3200, 1100, { type: 'bandpass', at: .10, a: .08, q: .7 }); T([[0, 190], [.10, 70], [.3, 120]], .34, .5 * v, { a: .006 }); for (let i = 0; i < 4; i++) T([[0, 420 + i * 130], [.05, 720 + i * 160]], .07, .07 * v, { type: 'triangle', at: .26 + i * .075, lp: 2400 }); }, // chapuzón en Costa Dorada
      // Tank Racing: turbo, cosas que se rompen y avisos de vuelta
      turbo: () => { N(.75, .42 * v, 380, 3600, { type: 'bandpass', a: .04, q: .6 }); T([[0, 90], [.10, 210], [.6, 330]], .7, .42 * v, { type: 'triangle', a: .012, wob: 18, rate: 21, lp: 1500, hold: .3 }); T([[0, 150], [.08, 52]], .18, .6 * v); },
      adelanta: () => notes([659, 988], .055, .13, .10 * v), vuelta: () => notes([659, 784, 1047], .08, .24, .20 * v), ultima: () => notes([784, 784, 1047, 1319], .10, .24, .22 * v),
      paja: () => { N(.26, .55 * v, 2600, 700, { a: .003 }); N(.45, .24 * v, 1500, 500, { type: 'bandpass', at: .03, a: .02 }); T([[0, 150 * k], [.1, 62]], .15, .55 * v); }, polvo: () => { N(.30, .55 * v, 1500, 320, { a: .003 }); N(.5, .20 * v, 3600, 1400, { type: 'bandpass', at: .02, a: .02 }); T([[0, 130 * k], [.12, 50]], .18, .6 * v); }, latas: () => { T([[0, 170 * k], [.08, 70]], .13, .5 * v); for (let i = 0; i < 4; i++) { T([[0, (420 + i * 97) * k], [.09, 330 + i * 80]], .15, .20 * v, { type: 'triangle', at: i * .045, lp: 2200, wob: 20, rate: 30 }); N(.05, .22 * v, 2600, 900, { at: i * .05 }); } }, cae: () => T([[0, 700], [.5, 180]], .55, .20 * v, { type: 'triangle', wob: 26, rate: 9, lp: 2000, hold: .3 }),
      geiser: () => { T([[0, 120 * k], [.06, 46], [.5, 34]], .55, .75 * v, { a: .004 }); N(.16, .55 * v, 900, 3600, { a: .004 }); N(1.7, .50 * v, 5200, 1500, { type: 'bandpass', at: .04, a: .05, q: .45 }); N(1.5, .30 * v, 700, 240, { at: .03, a: .04 }); for (let i = 0; i < 3; i++) T([[0, 260 + i * 90], [.06, 520 + i * 130]], .08, .06 * v, { type: 'triangle', at: .9 + i * .11, lp: 2200 }); }, // Cumbres Ardientes: golpe sordo y soplido de vapor
      elevado: () => { N(.7, .34 * v, 500, 2900, { type: 'bandpass', a: .08, q: .7 }); T([[0, 130], [.35, 470], [.7, 620]], .7, .20 * v, { type: 'triangle', a: .03, lp: 1800 }); },
      lavazo: () => { T([[0, 120], [.16, 46], [.5, 62]], .6, .8 * v, { a: .008 }); N(.5, .5 * v, 700, 130, { a: .01 }); N(1.5, .30 * v, 3600, 1400, { type: 'bandpass', at: .12, a: .1, q: .5 }); for (let i = 0; i < 3; i++) T([[0, 90 + i * 24], [.09, 190 + i * 30]], .13, .22 * v, { at: .3 + i * .16, lp: 700 }); },
      grieta: () => { for (let i = 0; i < 4; i++) { const at = i * .035 + Math.random() * .03; N(.03, .42 * v, 6800, 3200, { type: 'highpass', at, a: .001 }); T([[0, 2300 * k + i * 410], [.05, 1500 + i * 260]], .06, .11 * v, { type: 'triangle', at }); } T([[0, 240], [.08, 120]], .1, .25 * v, { a: .003 }); }, // cristal que cede
      desprende: () => { T([[0, 170], [.22, 52]], .32, .65 * v, { a: .004 }); N(.5, .42 * v, 5200, 1200, { a: .003 }); for (let i = 0; i < 9; i++) T([[0, 1500 + (i * 577 % 1700)], [.16, 1300 + (i * 577 % 1700)]], .22, .075 * v, { type: 'triangle', at: .02 + i * .045 + (i * 31 % 7) * .008 }); N(.7, .26 * v, 420, 90, { at: .12, a: .06 }); },
      crece: () => { [523, 784, 1047, 1568].forEach((q, i) => T([[0, q * .5], [.12, q]], .5, .055 * v, { type: 'triangle', at: i * .07, a: .03, lp: 5200 })); N(.8, .07 * v, 2600, 6400, { type: 'bandpass', a: .3, q: .9 }); },
      // Ruletas: impulso del giro, mapa elegido, y el premio, que crece con su rareza (v = 1 a 4)
      lanza: () => { N(.55, .34 * v, 500, 3600, { type: 'bandpass', a: .05, q: .7 }); T([[0, 150], [.09, 62]], .2, .55 * v); T([[0, 210], [.16, 520]], .3, .10 * v, { type: 'triangle', a: .02, lp: 1800 }); },
      mapa: () => { T([[0, 128], [.10, 54], [.5, 40]], .6, .95 * v, { a: .003 }); N(.09, .5 * v, 2600, 420); N(.9, .16 * v, 1800, 5200, { type: 'bandpass', at: .02, a: .05, q: .6 }); [262, 392, 523, 659].forEach((f, i) => T([[0, f * .985], [.05, f]], 1.1 - i * .08, .13 * v, { type: 'triangle', at: .03 + i * .012, a: .008, lp: 2600, hold: .22 })); [1047, 1319, 1568, 2093].forEach((f, i) => T([[0, f], [.3, f]], .42, .06 * v, { type: 'triangle', at: .12 + i * .055, lp: 5200 })); this.duck(); },
      premio: () => { const w = Math.min(4, v), M = [523, 659, 784, 1047, 1319, 1568, 2093]; T([[0, 120], [.12, 50], [.5, 38]], .55, .5 + .1 * w); N(.08, .4, 3000, 500); N(.7 + w * .15, .10 + w * .03, 2200, 6800, { type: 'bandpass', a: .06, q: .7 }); [262, 330, 392, 523].slice(0, 2 + Math.min(2, w)).forEach(f => T([[0, f * .985], [.05, f]], 1 + w * .2, .10, { type: 'triangle', a: .01, lp: 2400, hold: .3 })); M.slice(0, 3 + w).forEach((f, i) => T([[0, f], [.3, f]], .34 + i * .03, .15, { type: 'triangle', at: .06 + i * .075, lp: 4600 })); for (let i = 0; i < w * 3; i++) T([[0, 2100 + (i * 733 % 1900)], [.2, 2060 + (i * 733 % 1900)]], .26, .035, { at: .4 + i * .06 }); this.duck(); },
      nada: () => { T([[0, 233], [.2, 196]], .3, .16 * v, { type: 'triangle', a: .012, lp: 900 }); T([[0, 175], [.28, 147]], .42, .15 * v, { type: 'triangle', at: .17, a: .012, lp: 800 }); },
      count: () => notes([392], 0, .2, .16), go: () => this.smp.begin && !(this.trk.atGo && !this.vm) || notes([523, 659, 784], .03, .5, .22), win: () => notes([392, 523, 659, 784, 659, 784, 1047], .13, .4, .2), lose: () => notes([523, 440, 392, 330], .2, .42, .17),
    })[n]?.();
  }
  /** Arranque de partida: el golpe del 05 cae en «¡A volar!» y el 07 entra dos pulsos después, en bucle exacto. */
  battle() {
    if (!this.c) return; if (this.trk.atGo) { this.tok++; this.cut(.12); this.gs.gain.cancelScheduledValues(0); this.gs.gain.setTargetAtTime(0, this.c.currentTime, .35); return; } const c = this.c, tok = ++this.tok, t0 = c.currentTime; this.cut(.12);
    const intro = () => { if (tok !== this.tok || !this.smp.begin) return; const at = t0 + COUNTDOWN - HIT; if (c.currentTime < at + .05) this.intro = this.sample('begin', .95, 1, Math.max(at, c.currentTime)); };
    const loop = () => { if (tok !== this.tok || !this.smp.loop) return; const at = Math.max(c.currentTime + .03, t0 + COUNTDOWN + BEAT * 2), s = c.createBufferSource(); s.buffer = this.smp.loop; s.loop = true; s.connect(this.gb); s.start(at); this.bat = s; this.batAt = at; this.gb.gain.cancelScheduledValues(0); this.gb.gain.setValueAtTime(this.trk.gain, c.currentTime); this.gs.gain.setTargetAtTime(0, c.currentTime, .35); };
    this.jobs.begin.then(intro); this.jobs.loop.then(loop);
  }
  /** Fin de la cuenta regresiva en los mapas con música propia: 01 una vez y, pegado a su final, 02 en bucle. */
  go() {
    if (!this.c || !this.trk.atGo) return; const c = this.c, T = this.trk, tok = ++this.tok, live = () => tok === this.tok && T === this.trk; this.cut(.05);
    this.jobs.begin.then(() => {
      if (!live()) return; let end = c.currentTime + .02; const b = this.smp.begin; if (b) { this.intro = this.sample('begin', T.gain * .92, 1, end, this.M); end += b.duration; }
      this.jobs.loop.then(() => { if (!live() || !this.smp.loop) return; const s = c.createBufferSource(), g = c.createGain(), at = Math.max(end, c.currentTime + .02); g.gain.value = T.gain; s.buffer = this.smp.loop; s.loop = true; s.connect(g).connect(this.M); s.start(at); this.bat = s; this.batG = g; this.batAt = at; });
    });
  }
  cut(k) { const t = this.c.currentTime;
    if (this.bat && this.batG) { this.batG.gain.setTargetAtTime(0, t, k / 4); this.bat.stop(t + k); this.bat = this.batG = null; }
    if (this.bat) { const s = this.bat; this.bat = null; this.gb.gain.cancelScheduledValues(0); this.gb.gain.setTargetAtTime(0, this.c.currentTime, k / 3); s.stop(this.c.currentTime + k); } if (this.intro) { try { this.intro.g.gain.setTargetAtTime(0, this.c.currentTime, .04); this.intro.s.stop(this.c.currentTime + .2); } catch {} this.intro = null; } }
  /** Vuelve la canción tranquila del menú. */
  relax() { if (!this.c) return; this.tok++; const on = this.bat || this.intro; this.cut(FADE); const t = this.c.currentTime; this.gs.gain.cancelScheduledValues(0); this.gs.gain.setTargetAtTime(1, t + (on ? FADE : 0), .4); }
  /** Capas continuas: motor y rodadura, siempre por debajo de lo demás. */
  engine(sp, on, drift = 0) { if (!this.eng) return; const t = this.c.currentTime, k = on ? (sp * 40 | 0) + (Math.min(9, drift) | 0) * 100 + 1 : 0; if (k === this.ek || t - (this.et || 0) < .07 && t >= this.et) return; this.ek = k; this.et = t; /* solo cuando cambia, y como mucho 14 veces por segundo: Safari acumula cada orden en una lista que recorre al sonar */ this.eg.gain.setTargetAtTime(on ? .035 + sp * .05 : 0, t, .1); this.eng.frequency.setTargetAtTime(52 + sp * 44, t, .09); this.rg.gain.setTargetAtTime(on ? sp * .07 + Math.min(1, drift / 9) * .1 : 0, t, .08); this.rf.frequency.setTargetAtTime(230 + sp * 170 + Math.min(1, drift / 9) * 380, t, .08); }
  /** Motor de carreras: cuatro marchas, ronco al dar gas y apagado al soltar. Se monta la primera vez que hace falta y se retira al salir de la carrera.
   *  v = velocidad (1 = punta normal) · gas 0–1 · drift = deslizamiento en m/s · turbo 0–0,45 · aire = ruedas en el aire · sup = agarre del suelo. */
  motor(v, gas, on, drift = 0, turbo = 0, aire = false, sup = 1) {
    const c = this.c; if (!c || !this.nb) return; let m = this.mt; const t = c.currentTime;
    if (!on) { if (!m || m.off) return; m.off = true; m.g.gain.setTargetAtTime(0, t, .08); this.rg?.gain.setTargetAtTime(0, t, .08); const o = m; setTimeout(() => { if (!o.off || this.mt !== o) return; for (const n of o.src) try { n.stop(); } catch { /* ya parado */ } o.g.disconnect(); this.mt = null; }, 700); return; }
    if (!m || m.c !== c) { const osc = (type, f) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; }, g = c.createGain(), lp = c.createBiquadFilter(), am = c.createGain(), a = osc('sawtooth', 50), b = osc('square', 25), s = osc('triangle', 100), l = osc('sine', 12), gl = c.createGain(), ga = c.createGain(), gb = c.createGain(), gs = c.createGain(), pi = osc('triangle', 400), gp = c.createGain(); g.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 300; lp.Q.value = 1.1; am.gain.value = .78; gl.gain.value = .22; ga.gain.value = .5; gb.gain.value = .34; gs.gain.value = .30; gp.gain.value = 0;
      a.connect(ga).connect(lp); b.connect(gb).connect(lp); s.connect(gs).connect(lp); l.connect(gl).connect(am.gain); lp.connect(am).connect(g); pi.connect(gp).connect(g); g.connect(this.S); m = this.mt = { c, g, lp, a, b, s, l, gl, pi, gp, src: [a, b, s, l, pi], mar: 0, et: 0 }; this.engine(0, false); }
    m.off = false; if (t - m.et < .045 && t >= m.et) return; m.et = t; const G = [0, .30, .56, .80, 1.6]; while (m.mar < 3 && v > G[m.mar + 1] + .02) { m.mar++; m.cam = t; } while (m.mar && v < G[m.mar] - .05) m.mar--; const lo = G[m.mar], hi = m.mar === 3 ? 1.22 : G[m.mar + 1], r = Math.min(1.25, .34 + .66 * Math.max(0, (v - lo) / (hi - lo))) + (aire ? .22 * gas : 0) + (v < .05 ? gas * .25 : 0), corte = t - (m.cam || -9) < .13 ? .35 : 1, f = 34 + r * 50, k = .055;
    m.a.frequency.setTargetAtTime(f, t, k); m.b.frequency.setTargetAtTime(f / 2, t, k); m.s.frequency.setTargetAtTime(f * 2.01, t, k); m.l.frequency.setTargetAtTime(f / 4 + 2, t, k); m.gl.gain.setTargetAtTime(.10 + .20 * (1 - Math.min(1, r)) + gas * .06, t, .1); m.lp.frequency.setTargetAtTime(240 + r * 420 + gas * 780 * corte + turbo * 1000, t, .07); m.g.gain.setTargetAtTime((.095 + r * .045 + gas * .115 * corte + turbo * .08), t, .07); m.pi.frequency.setTargetAtTime(330 + v * 420 + turbo * 900, t, .12); m.gp.gain.setTargetAtTime(gas * .012 + turbo * .10, t, .12);
    const d = Math.min(1, drift / 9), tierra = Math.max(0, 1 - sup); this.rg.gain.setTargetAtTime(aire ? .05 * v : v * .085 + d * .13 + tierra * v * .14, t, .08); this.rf.frequency.setTargetAtTime(250 + v * 330 + d * 520 - tierra * 120, t, .08);
  }
  /** Viento de La Granja. Dos corrientes de ruido giran de un oído al otro en sentido contrario, con un retumbo debajo. Los osciladores hacen el vaivén: nada se calcula por cuadro. */
  storm(k, on) {
    const c = this.c; if (!c || !this.nb || !k && !this.wind) return; const q = k ? Math.round(k * 25) + (on ? 100 : 0) : 0; let w = this.wind; if (w && w.c === c && w.q === q) return;
    if (!w || w.c !== c) {
      w = this.wind = { c, q: -1, L: [] }; const pan = p => { if (!c.createStereoPanner) return null; const n = c.createStereoPanner(); n.pan.value = p; return n; };
      for (const [f, Q, rate, sp, dir] of [[420, .8, .83, .11, .8], [780, 1.6, 1.13, .17, -.85], [95, .5, .47, 0, 0]]) {
        const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), p = dir ? pan(0) : null; s.buffer = this.nb; s.loop = true; s.playbackRate.value = rate; b.type = dir ? 'bandpass' : 'lowpass'; b.frequency.value = f; b.Q.value = Q; g.gain.value = 0; s.connect(b).connect(g); if (p) g.connect(p).connect(this.S); else g.connect(this.S);
        if (dir) { const o = c.createOscillator(), a = c.createGain(), h = c.createGain(); o.frequency.value = sp; a.gain.value = dir; h.gain.value = f * .35; if (p) o.connect(a).connect(p.pan); o.connect(h).connect(b.frequency); o.start(); } s.start(0, Math.random() * .5); w.L.push({ g, b, f });
      }
    }
    w.q = q; const t = c.currentTime, V = [.30, .15, .85]; w.L.forEach((l, i) => l.g.gain.setTargetAtTime(k * k * V[i] * (on ? 1 : .6), t, k ? .35 : .2)); w.L[0].b.frequency.setTargetAtTime(420 + k * 260 * (on ? 1.4 : 1), t, .5);
  }
  muffle(v) { if (this.c) this.mf.frequency.setTargetAtTime(v ? 700 : 16000, this.c.currentTime, .15); }
}
