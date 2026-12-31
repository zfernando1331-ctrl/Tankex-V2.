// Anuncios recompensados, por módulos. El juego solo conoce `Ads.rewarded()`; quién muestra el anuncio es un «proveedor» intercambiable.
//  · 'sim'   → anuncio simulado, solo para desarrollo y pruebas: no carga publicidad real ni genera ingresos.
//  · 'admob' → puente con la app nativa (Android/iOS). Queda preparado; no se activa hasta que exista ese puente.
// Regla de oro: la recompensa se concede una sola vez y solo cuando el proveedor confirma que el video terminó entero.
import { ECON } from './economy.js';
const uid = () => { try { return crypto.randomUUID(); } catch { return 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2); } };
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
const CSS = `#adSim{position:absolute;inset:0;z-index:400;container-type:size;background:#050b16;color:#f6ecd6;display:grid;place-items:center;text-align:center}
#adSim .bx{font:600 clamp(13px,3.4cqmin,19px)/1.35 Montserrat,system-ui,sans-serif;width:min(86cqw,560px);padding:clamp(16px,4cqmin,34px);border-radius:22px;background:linear-gradient(#12284a,#0b1a33);border:2px solid #f0c15a55;box-shadow:0 18px 60px #000a}
#adSim b{display:block;font:italic 900 clamp(20px,5.4cqmin,34px)/1.05 Montserrat,sans-serif;color:#ffd978;margin-bottom:.35em}#adSim small{display:block;opacity:.75;margin-top:.5em}
#adSim .pb{height:10px;border-radius:9px;background:#ffffff1c;margin:1.2em 0 .5em;overflow:hidden}#adSim .pb i{display:block;height:100%;width:0;background:linear-gradient(90deg,#f0c15a,#ffe9a8)}
#adSim .rw{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:1.1em}#adSim button{font:inherit;color:#f6ecd6;background:#ffffff14;border:1.5px solid #ffffff38;border-radius:99px;padding:.6em 1.2em;min-height:44px;cursor:pointer}#adSim button:focus-visible{outline:3px solid #ffd978}`;

/** Anuncio simulado: una pantalla con cuenta atrás. Se puede cerrar antes (no hay premio) o forzar un fallo para probar ese camino. */
const sim = {
  name: 'sim', ready: () => true,
  show() {
    return new Promise(done => {
      if (!document.getElementById('adCss')) { const s = el('style'); s.id = 'adCss'; s.textContent = CSS; document.head.append(s); }
      const T = Math.max(1, ECON.ads.seconds), box = el('div'), bx = el('div', 'bx'), bar = el('i'), pb = el('div', 'pb'), left = el('span', '', ''), x = el('button', '', 'Cerrar sin premio'), f = el('button', '', 'Simular fallo'), rw = el('div', 'rw'); box.id = 'adSim'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Anuncio de prueba');
      pb.append(bar); rw.append(x, f); bx.append(el('b', '', 'Anuncio de prueba'), el('span', '', 'Aquí se verá el video publicitario.'), pb, left, rw, el('small', '', 'Simulación para desarrollo: no es publicidad real ni genera ingresos.')); box.append(bx); (document.getElementById('stage') || document.body).append(box); x.focus();
      const t0 = performance.now(); let raf = 0, over = false; const end = status => { if (over) return; over = true; cancelAnimationFrame(raf); clearInterval(iv); box.remove(); done({ status }); };
      const tick = () => { const k = Math.min(1, (performance.now() - t0) / 1000 / T); bar.style.width = k * 100 + '%'; left.textContent = k < 1 ? `El giro se concede al terminar · ${Math.ceil(T * (1 - k))} s` : 'Listo'; if (k >= 1) return end('completed'); raf = requestAnimationFrame(tick); }, iv = setInterval(() => { if ((performance.now() - t0) / 1000 >= T) end('completed'); }, 500); /* por si la pestaña pausa los cuadros */
      x.onclick = () => end('cancelled'); f.onclick = () => end('failed'); tick();
    });
  },
};

/** AdMob: la app nativa expondrá `window.TankAds.showRewarded(unidad)` → Promise<{ completed, token }>. Mientras no exista, este proveedor no está disponible y no se muestra nada. */
const admob = {
  name: 'admob', ready: () => typeof window.TankAds?.showRewarded === 'function',
  async show(placement) { const r = await window.TankAds.showRewarded(placement); return { status: r?.completed ? 'completed' : 'cancelled', token: r?.token || '' }; },
};
const PROVIDERS = { sim, admob };

export class Ads {
  /** `can()` = ¿se puede mostrar ahora? (nunca durante una partida). `quiet(on)` = silenciar la música mientras dura. */
  constructor({ can = () => true, quiet = () => {} } = {}) { this.can = can; this.quiet = quiet; this.busy = false; this.p = PROVIDERS[ECON.ads.provider] || sim; }
  get simulated() { return this.p === sim; }
  /** Motivo por el que ahora no hay anuncio, o '' si lo hay. */
  why() { return this.busy ? 'Ya hay un anuncio abierto' : !this.can() ? 'Los anuncios no se muestran durante la partida' : navigator.onLine === false ? 'Sin conexión: inténtalo más tarde' : !this.p.ready() ? 'No hay anuncios disponibles ahora' : ''; }
  /** Muestra un video recompensado. Resuelve { ok, status, id }: ok solo si terminó entero y quedó confirmado. `id` identifica este anuncio para no premiarlo dos veces. */
  async rewarded(placement = 'ruleta') {
    const no = this.why(); if (no) return { ok: false, status: 'unavailable', msg: no }; this.busy = true; this.quiet(true); const id = uid(); let r;
    try { r = await Promise.race([this.p.show(placement), new Promise(res => setTimeout(() => res({ status: 'failed' }), ECON.ads.timeout * 1000))]); } catch { r = { status: 'failed' }; }
    try { if (r.status === 'completed' && !(await this.verify(id, placement, r.token))) r = { status: 'rejected' }; } catch { r = { status: 'failed' }; }
    this.quiet(false); this.busy = false; const ok = r.status === 'completed';
    return { ok, status: r.status, id, msg: ok ? '' : r.status === 'cancelled' ? 'Cerraste el video antes del final: no hay giro' : r.status === 'rejected' ? 'No se pudo confirmar el anuncio' : 'El anuncio no se pudo mostrar. No se gastó ningún intento' };
  }
  /** Confirmación de la recompensa. Hoy, sin cuentas, decide el dispositivo. Con multijugador, el servidor (ECON.ads.verify) recibirá el aviso firmado de AdMob y será quien conceda el giro. */
  async verify(id, placement, token) {
    const url = ECON.ads.verify; if (!url) return true;
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, placement, token: token || '', provider: this.p.name }) }); if (!r.ok) return false; const j = await r.json(); return j?.ok === true;
  }
}
