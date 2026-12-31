// Portada y menús: acomoda la ilustración a cualquier pantalla y permite navegar con dedo, teclado o mando.
const $ = id => document.getElementById(id), RW = 1672, RH = 941; // tamaño del diseño original
const SCREENS = { menu: 'menu', modes: 'modes', setup: 'setup', opts: 'optsw', pause: 'pause', result: 'result', bye: 'bye', benchr: 'benchr' }, FIRST = { menu: 'go', modes: 'n-inicio', setup: 'start', opts: 'optsOk', pause: 'resume', result: 'again', bye: 'back', benchr: 'bnOk' };
export class Menu {
  constructor(input) {
    this.input = input; this.mode = 'load'; this.prev = {}; this.hold = 0; this.dir = null;
    addEventListener('keydown', e => {
      if (!SCREENS[this.mode]) return; if (e.target.tagName === 'INPUT') return; const d = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r' }[e.code];
      if (d) { if (document.activeElement?.getAttribute('role') === 'slider' && (d === 'l' || d === 'r') && this.visible(document.activeElement)) { this.keys(true); return; } e.preventDefault(); this.keys(true); this.go(d); }
      else if (e.code === 'Tab') this.keys(true); else if (e.code === 'Escape' && !e.repeat && this.mode !== 'pause') { e.preventDefault(); this.back(); }
      else if (e.code === 'Enter' && !e.repeat && !this.current()) { e.preventDefault(); this.keys(true); this.focus(); }
    });
    addEventListener('pointerdown', () => this.keys(false), true);
  }
  keys(v) { document.body.classList.toggle('kbd', v); }
  /** Al entrar en una pantalla, el foco va a su botón principal. */
  enter(mode) { this.mode = mode; if (SCREENS[mode]) this.focus(); else document.activeElement?.blur?.(); }
  focus() { $(FIRST[this.mode])?.focus({ preventScroll: true }); }
  root() { return $(SCREENS[this.mode]); }
  visible(e) { return this.root()?.contains(e) && e.getClientRects().length > 0; }
  current() { const a = document.activeElement; return a && a !== document.body && this.visible(a) ? a : null; }
  box(e) { const r = e.getBoundingClientRect(); return this.input.rot ? { x: r.y + r.height / 2, y: innerWidth - r.x - r.width / 2, w: r.height, h: r.width } : { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; }
  /** Mueve el foco al control más cercano en esa dirección. */
  go(d) {
    const c = this.current(); if (!c) return this.focus(); const a = this.box(c), ver = d === 'u' || d === 'd', s = d === 'd' || d === 'r' ? 1 : -1; let best = null, bs = 1e9;
    for (const e of this.root().querySelectorAll('button,[role=slider]')) { if (e === c || !this.visible(e)) continue; const b = this.box(e), dy = b.y - a.y, dx = b.x - a.x, main = (ver ? dy : dx) * s, gap = ver ? Math.max(0, Math.abs(dx) - (a.w + b.w) / 2) : Math.abs(dy); if (main < 4 || (!ver && gap > (a.h + b.h) / 3)) continue; const k = main + gap * 2 + (ver ? Math.abs(dx) * .15 : 0); if (k < bs) { bs = k; best = e; } }
    best?.focus({ preventScroll: true });
  }
  back() { ({ modes: 'mBack', setup: 'sBack', opts: 'optsOk', pause: 'resume', result: 'toMenu2', bye: 'back', benchr: 'bnOk' })[this.mode] && $({ modes: 'mBack', setup: 'sBack', opts: 'optsOk', pause: 'resume', result: 'toMenu2', bye: 'back', benchr: 'bnOk' }[this.mode]).click(); }
  /** Mando (DualShock / DualSense u otro con mapeo estándar). */
  pad(dt) {
    let p = null; try { p = [...(navigator.getGamepads?.() || [])].find(g => g && g.connected && g.buttons.length > 9); } catch {} const I = this.input;
    if (!p) { if (I.pad) { I.pad = null; document.body.classList.remove('pad'); I.setTouch(I.coarse); } return; }
    const dn = i => !!p.buttons[i]?.pressed || (p.buttons[i]?.value || 0) > .35, hit = i => dn(i) && !this.prev[i], ax = i => { const v = p.axes[i] || 0, m = Math.abs(v); return m < .14 ? 0 : Math.sign(v) * (m - .14) / .86; };
    const used = p.buttons.some((b, i) => dn(i)) || [0, 1, 2, 3].some(i => ax(i)); if (used && !document.body.classList.contains('pad')) { document.body.classList.add('pad'); I.setTouch(false); }
    if (SCREENS[this.mode]) {
      I.pad = null; const hm = this.mode === 'modes' && window.__lobby?.().home, d = dn(12) || !hm && ax(1) < -.5 ? 'u' : dn(13) || !hm && ax(1) > .5 ? 'd' : dn(14) || !hm && ax(0) < -.5 ? 'l' : dn(15) || !hm && ax(0) > .5 ? 'r' : null;
      if (d !== this.dir) { this.dir = d; this.hold = .38; if (d) this.step(d); } else if (d && (this.hold -= dt) <= 0) { this.hold = .12; this.step(d); }
      const L = this.mode === 'modes' && window.__lobby?.(); if (L?.home) { L.px = ax(0); L.py = -ax(1); if (ax(2) || ax(3)) L.N?.look(ax(2) * 430 * dt, ax(3) * 330 * dt); if (hit(7)) L.N?.building ? L.N.craft.put() : L.N?.fire(); if (hit(3)) L.build2(!L.N?.building); if (L.N?.building) { if (hit(5)) L.N.craft.spin(); if (hit(2)) L.N.craft.drop(); } } if (hit(0) && L?.home && !document.body.classList.contains('kbd')) L.N?.jump(); else if (hit(0)) { this.keys(true); const c = this.current(); c ? c.click() : this.focus(); } else if (hit(1)) this.back(); else if (hit(9) && this.mode === 'pause') $('resume').click();
    } else if (this.mode === 'play') {
      const c = v => v * Math.abs(v) ** .6; I.pad = { x: ax(0), y: -ax(1), yaw: -c(ax(2)) * 2.9 * dt, pitch: -c(ax(3)) * 1.7 * dt, fire: dn(7), impact: dn(6) || dn(5), drift: dn(4) || dn(2), jump: hit(0), aim: hit(11), super: dn(3) }; if (hit(9)) $('bPause').click();
    }
    for (let i = 0; i < p.buttons.length; i++) this.prev[i] = dn(i);
  }
  step(d) { this.keys(true); const c = this.current(); if (c?.getAttribute('role') === 'slider' && (d === 'l' || d === 'r')) c.dispatchEvent(new KeyboardEvent('keydown', { code: d === 'l' ? 'ArrowLeft' : 'ArrowRight' })); else this.go(d); }
}
/** La portada usa las coordenadas de la imagen original; aquí solo se escala y se ancla a los bordes. */
export function fitArt(W, H) {
  const r = $('stage').style, tall = W / H < 1.12, s = tall ? W / 1100 : Math.max(Math.min(W / RW, H / RH), W / 2226), ui = tall ? Math.min(W / 800, H * .52 / 850) : s, ex = W - RW * s, ey = H - RH * s;
  document.body.classList.toggle('tall', tall); r.setProperty('--s', s); r.setProperty('--u', ui); r.setProperty('--ux', (tall ? (W - 806 * ui) / 2 : ex * .3) + 'px'); r.setProperty('--uy', (tall ? 0 : ey * .5) + 'px'); r.setProperty('--sx', (tall ? W - RW * s : ex) + 'px'); r.setProperty('--sy', ey + 'px'); r.setProperty('--mx0', (tall ? (W - 724 * ui) / 2 : ex) + 'px'); r.setProperty('--my0', (tall ? 0 : ey) + 'px'); const m = tall ? Math.min(W / 700, H / 1580) : Math.min(W / 1500, H / 864); r.setProperty('--m', m); r.setProperty('--my', (tall ? (H - 1580 * m) / 2 : (H - 864 * m) / 2) + 'px');
}
