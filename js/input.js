// Controles: táctil (palanca + arrastrar para apuntar) y teclado + ratón. Produce un estado neutro.
export class Input {
  constructor(stage, canvas) {
    this.x = this.y = 0; this.dyaw = this.dpitch = 0; this.fire = this.impact = this.drift = this.jump = this.aim = false; this.keys = {}; this.on = false; this.touch = matchMedia('(pointer:coarse)').matches; this.locked = false; this.sens = 1; this.rot = false; this.pad = null; this.coarse = this.touch;
    this.stick = document.getElementById('stick'); this.nub = document.getElementById('nub'); this.sid = null; this.look = new Map(); this.held = {}; this.edge = 0;
    const P = e => this.rot ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY]; this.P = P;
    addEventListener('keydown', e => { if (e.repeat) return; this.keys[e.code] = 1; if (e.code === 'Space') { this.jump = true; if (this.on) e.preventDefault(); } if (e.code === 'KeyQ') this.aim = true; if (this.on && /Arrow/.test(e.code)) e.preventDefault(); this.onkey?.(e.code); });
    addEventListener('keyup', e => { this.keys[e.code] = 0; }); addEventListener('blur', () => { this.keys = {}; });
    stage.addEventListener('contextmenu', e => e.preventDefault());
    /* La palanca vive en su sitio: la base no se mueve nunca y su centro es el que se ve. Se agarra tocándola (con un margen alrededor para el pulgar); solo la bolita sigue al dedo, dentro de su radio. */
    const agarra = (id, x, y) => {
      const r = this.stick.getBoundingClientRect(), w = r.width; if (!w) return false; const cx = this.rot ? r.y + r.height / 2 : r.x + w / 2, cy = this.rot ? innerWidth - r.x - w / 2 : r.y + r.height / 2; if (Math.hypot(x - cx, y - cy) > w * .74) return false;
      this.sid = id; this.sm = Math.max(44, this.stick.offsetWidth * .43); this.sx = cx; this.sy = cy; this.stick.classList.add('live'); mueve(id, x, y); return true;
    }, cerca = new Set(); // dedos apoyados a la izquierda fuera de la palanca: no hacen nada hasta que entran en ella
    /* La franja pegada a los bordes es de los gestos del sistema (atrás, cerrar, inicio): un dedo que nace ahí no mueve la cámara hasta que entra en el juego. Los botones no cambian */
    const BORDE = 14, borde = new Set(), orilla = (x, y) => { const W = this.rot ? innerHeight : innerWidth, H = this.rot ? innerWidth : innerHeight; return x < BORDE || y < BORDE || x > W - BORDE || y > H - BORDE; };
    // Un contacto = un dedo: `baja` al apoyarlo, `mueve` y `alza` al levantarlo. Los tres modos comparten estas reglas
    const baja = (id, x, y, el) => {
      document.body.classList.remove('pad'); this.setTouch(true); const b = el.closest('[data-act]'), W = this.rot ? innerHeight : innerWidth;
      if (b) { const a = b.dataset.act; if (a === 'jump') this.jump = true; if (a === 'aim') this.aim = true; if (a === 'agacha') this.agacha = true; this.held[a] = 1; b.classList.add('down'); this.look.set(id, { x, y, a, b }); }
      else if (x < W * .45 && this.sid === null) { if (!agarra(id, x, y)) cerca.add(id); }
      else if (orilla(x, y)) borde.add(id); else this.look.set(id, { x, y });
    };
    const mueve = (id, x, y) => {
      if (borde.has(id) && !orilla(x, y)) { borde.delete(id); this.look.set(id, { x, y }); return; }
      if (this.sid === null && cerca.has(id) && agarra(id, x, y)) { cerca.delete(id); return; }
      if (id === this.sid) { let dx = x - this.sx, dy = y - this.sy; const d = Math.hypot(dx, dy), M = this.sm; if (d > M) { dx *= M / d; dy *= M / d; } const m = Math.min(1, d / M), z = m < .14 ? 0 : 1; this.x = dx / M * z; this.y = -dy / M * z; this.nub.style.transform = `translate(${dx}px,${dy}px)`; }
      const l = this.look.get(id); if (l) { const k = .0058 * this.sens; this.dyaw -= (x - l.x) * k; this.dpitch -= (y - l.y) * k * .8; l.x = x; l.y = y; }
    };
    const alza = id => { cerca.delete(id); borde.delete(id); if (id === this.sid) { this.sid = null; this.x = this.y = 0; this.nub.style.transform = ''; this.stick.classList.remove('live'); } const l = this.look.get(id); if (l) { if (l.a) { this.held[l.a] = 0; l.b.classList.remove('down'); } this.look.delete(id); } };
    /* En pantallas táctiles manda el toque, no el puntero: Safari puede cancelar el puntero de un dedo que sigue apoyado (al mantenerlo quieto o al tocar con el otro),
       y la palanca volvía sola al centro. `preventDefault` en touchstart y touchmove, que solo están puestos mientras se juega, le quita además el gesto al sistema. */
    const T = 'ontouchstart' in window, C = new Set(), UI = new Map(), ajeno = e => T && e.pointerType === 'touch', NP = { passive: false, capture: true }, corta = e => { if (e.cancelable) e.preventDefault(); };
    /* Se escucha en toda la página y solo durante la partida. Todo dedo que toca se le quita al navegador desde el primer instante: así dos dedos a la vez no son un pellizco ni un arrastre de la pestaña */
    const ini = e => {
      if (!this.on) return; falta(e); corta(e); for (const t of e.changedTouches) {
        if (t.touchType === 'stylus' && t.target.closest?.('.ui') || C.has(t.identifier)) continue; const b = t.target.closest?.('.ui'); /* si el elemento desaparece bajo el dedo, su aviso de fin solo le llega a él */ t.target.addEventListener('touchend', falta, { passive: true }); t.target.addEventListener('touchcancel', falta, { passive: true });
        if (b) { UI.set(t.identifier, t.target.closest('button,[role=button]') || t.target); continue; } C.add(t.identifier); baja(t.identifier, ...P(t), t.target.closest ? t.target : stage);
      }
    };
    const sig = e => { if (!this.on) return; corta(e); if (e.touches.length < C.size + UI.size) falta(e); for (const t of e.changedTouches) if (C.has(t.identifier)) mueve(t.identifier, ...P(t)); };
    /** Suelta lo que ya no está en la pantalla, haya terminado o lo haya cancelado el sistema, aunque el aviso se perdiera. Cada dedo por su cuenta: los demás siguen. */
    const falta = e => {
      if (!C.size && !UI.size) return; const V = new Set(); for (const t of e.touches) V.add(t.identifier); for (const id of [...C]) if (!V.has(id)) { C.delete(id); alza(id); }
      for (const [id, b] of [...UI]) if (!V.has(id)) { UI.delete(id); /* el toque en «Pausa» se resuelve aquí: con otro dedo apoyado, iPhone no manda el clic */ if (e.type !== 'touchend' || !this.on) continue; for (const t of e.changedTouches) if (t.identifier === id) { const o = document.elementFromPoint(t.clientX, t.clientY); if (o && (o === b || b.contains(o))) b.click(); } }
    };
    this.escucha = v => { if (!T) return; for (const [n, f] of [['touchstart', ini], ['touchmove', sig]]) if (v) document.addEventListener(n, f, NP); else document.removeEventListener(n, f, NP); };
    if (T) for (const n of ['touchend', 'touchcancel']) addEventListener(n, falta, { passive: true, capture: true });
    /* pellizco de Safari (abre la vista de pestañas o hace zoom): nunca, tampoco en el lobby */ for (const n of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(n, corta, NP);
    /** Suelta todos los controles a la vez. */
    this.suelta = () => { for (const id of new Set([...C, ...this.look.keys(), ...(this.sid === null ? [] : [this.sid])])) alza(id); C.clear(); UI.clear(); cerca.clear(); borde.clear(); this.held = {}; this.x = this.y = 0; };
    /* si el sistema se lleva la pantalla (llamada, cambio de app, giro del teléfono) no llega ningún aviso de fin */ addEventListener('blur', this.suelta); addEventListener('pagehide', this.suelta); addEventListener('orientationchange', this.suelta); document.addEventListener('visibilitychange', () => { if (document.hidden) this.suelta(); });
    stage.addEventListener('pointerdown', e => {
      if (!this.on || e.target.closest('.ui')) return;
      if (e.pointerType === 'mouse') { this.held['m' + e.button] = 1; if (!this.locked) try { canvas.requestPointerLock()?.catch?.(() => {}); } catch {} return; }
      e.preventDefault(); if (!ajeno(e)) baja('p' + e.pointerId, ...P(e), e.target);
    });
    addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse') { if (!this.on) return; const k = .0024 * this.sens; this.dyaw -= e.movementX * k; this.dpitch -= e.movementY * k; this.edge = this.locked ? 0 : e.clientX < 40 ? 1 : e.clientX > innerWidth - 40 ? -1 : 0; return; }
      if (!ajeno(e)) mueve('p' + e.pointerId, ...P(e));
    });
    const up = e => { if (e.pointerType === 'mouse') this.held['m' + e.button] = 0; else if (!ajeno(e)) alza('p' + e.pointerId); };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === canvas; if (was && !this.locked && this.on) this.onunlock?.(); });
    this.setTouch(this.touch);
  }
  setTouch(v) { this.touch = v; document.body.classList.toggle('touch', v); }
  enable(v) { if (v !== this.on) { this.escucha(v); if (!v) this.suelta(); } this.on = v; this.held = {}; this.jump = this.aim = this.agacha = false; this.dyaw = this.dpitch = this.edge = 0; if (!v && this.locked) document.exitPointerLock(); }
  poll(dt) {
    const k = this.keys, h = this.held; let x = this.x, y = this.y; const kx = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0), ky = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0); if (kx || ky) { const m = Math.hypot(kx, ky); x = kx / m; y = ky / m; }
    this.dyaw += ((k.ArrowLeft ? 1 : 0) - (k.ArrowRight ? 1 : 0) + this.edge * .8) * 2.2 * dt;
    const q = this.pad; if (q) { if (q.x || q.y) { x = q.x; y = q.y; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } } this.dyaw += q.yaw; this.dpitch += q.pitch; if (q.jump) { this.jump = true; q.jump = false; } if (q.aim) { this.aim = true; q.aim = false; } }
    const o = { x, y, dyaw: this.dyaw, dpitch: this.dpitch, fire: !!(h.fire || h.m0 || k.KeyF || q?.fire), impact: !!(h.impact || h.m2 || k.KeyE || q?.impact), drift: !!(h.drift || k.ShiftLeft || k.ShiftRight || q?.drift), jump: this.jump, aim: this.aim, super: !!(h.super || k.KeyC || q?.super) }; this.dyaw = this.dpitch = 0; this.jump = this.aim = false; return o;
  }
}
