// Modo de construcción: martillo, vista previa, colocar, girar, mover y retirar. Las reglas viven en core/plot.js.
import * as THREE from 'three';
import { CELL, WALL, EDGE, Plot, side } from './core/plot.js';
const $ = id => document.getElementById(id), NAME = { base: 'Cimiento', muro: 'Pared', puerta: 'Puerta', ventana: 'Ventana', techo: 'Techo' };
export class Craft {
  /** `o`: home, play(sonido, vol), save(piezas), say(texto), burst(x, y, z). */
  constructor(o) {
    Object.assign(this, o); this.on = false; this.kind = null; this.rot = 0; this.held = null; this.pick = null; this.pin = null; const mk = (c, op) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, toneMapped: false }); this.mt = { ok: mk('#7dffb0', .62), no: mk('#ff5a4a', .55), sel: mk('#59e6ff', .34) }; const H = this.home; this.g = new THREE.Mesh(H.pg.base, this.mt.ok); this.g.visible = false; this.g.renderOrder = 9; this.g.frustumCulled = false; this.g.userData.dyn = true; H.sc.add(this.g); this.m = new THREE.Matrix4(); this.v = new THREE.Vector3(); this.d = new THREE.Vector3(); this.g.matrixAutoUpdate = false;
  }
  start() { this.on = true; this.kind = this.home.plot.size ? null : 'base'; this.rot = 0; this.ui(); this.tell(); }
  stop() { if (this.held) this.cancel(); this.on = false; this.kind = null; this.g.visible = false; this.home.u.gb.value.w = 0; }
  choose(k) { if (this.held) this.cancel(); this.kind = this.kind === k ? null : k; this.rot = 0; this.pin = null; this.ui(); this.tell(); }
  tell(t) { this.say(t || (this.held ? 'Elige el nuevo lugar y toca Colocar' : this.kind ? { base: 'Los cimientos van sobre terreno despejado', muro: 'Las paredes van en el borde de un cimiento', puerta: 'La puerta se abre sola al acercarte', ventana: 'Las ventanas van en el borde de un cimiento', techo: 'El techo une las celdas y se acomoda solo' }[this.kind] : 'Mira o toca una pieza para moverla, girarla o retirarla')); }
  /** Rayo desde la cámara. nx, ny de −1 a 1; por defecto, un poco por debajo del centro. */
  ray(nx = 0, ny = -.12) { const c = this.home.cam, o = c.position; this.v.set(nx, ny, .5).unproject(c); return this.d.copy(this.v).sub(o).normalize(); }
  /** Primer punto del suelo o de un piso en el rayo, a no más de 11 m del jugador. */
  hit(d) { const H = this.home, o = H.cam.position; let t = .5; for (; t < 26; t += .16) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (Math.hypot(x - this.s.x, z - this.s.z) > 11 && t > 3) break; const b = H.plot.floor(x, z), g = Math.max(H.land.h(x, z), b ?? -99); if (y <= g) break; } return { x: o.x + d.x * t, z: o.z + d.z * t }; }
  /** Mejor sitio para la pieza cerca del punto: prefiere uno válido antes que uno más cercano pero imposible. */
  slot(k, p) {
    const P = this.home.plot, ci = Math.floor(p.x / CELL), cj = Math.floor(p.z / CELL); let best = null, bs = 1e9; const test = (q, x, z) => { const why = P.why(q), s = Math.hypot(x - p.x, z - p.z) + (why ? 1.7 : 0); if (s < bs) { bs = s; best = { ...q, why }; } };
    if (!EDGE[k]) { for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) test({ k, i, j, o: k === 'base' ? this.rot % 2 : 0 }, (i + .5) * CELL, (j + .5) * CELL); }
    else for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (let r = 0; r < 4; r++) { const e = side(i, j, r), b = Plot.box(e); if (!P.B.has(i + ',' + j) && P.B.size) continue; test({ k, ...e, f: this.rot % 2 ? -e.f : e.f }, b.x, b.z); }
    return best;
  }
  height(q) { const P = this.home.plot; if (q.k === 'base') return P.level(q.i, q.j); if (EDGE[q.k]) return P.foot(q) ?? this.home.land.h(...(b => [b.x, b.z])(Plot.box(q))) + .16; const w = P.edges(q.i, q.j)[0]; return (w ? w.y : P.near(q) || P.level(q.i, q.j)) + WALL; }
  /** Toque en pantalla: fija ahí la pieza, o elige la que haya. */
  tap(nx, ny) { const c = this.home.cam; this.pin = { nx, ny, x: c.position.x, y: c.position.y, z: c.position.z, a: c.rotation.y, q: c.quaternion.clone() }; this.pin.d = this.ray(nx, ny).clone(); }
  update(dt, s) {
    this.s = s; const H = this.home, c = H.cam, gb = H.u.gb.value; gb.w += ((this.on ? 1 : 0) - gb.w) * Math.min(1, dt * 6); if (!this.on) return; if (this.pin && (c.position.distanceTo(this.v.copy(this.pin)) > .7 || c.quaternion.angleTo(this.pin.q) > .10)) this.pin = null; const d = this.pin ? this.d.copy(this.pin.d) : this.ray(); const k = this.held?.k || this.kind;
    if (k) { const p = this.hit(d), q = this.slot(k, p); this.q = q; gb.x += (p.x - gb.x) * .3; gb.y += (p.z - gb.y) * .3; this.g.visible = !!q; if (!q) return this.state(false, 'Coloca primero un cimiento'); q.y = this.height(q); this.g.geometry = H.pg[k]; H.pose(q, this.m); this.g.matrix.copy(this.m).scale(this.v.setScalar(1.012)); this.g.material = q.why ? this.mt.no : this.mt.ok; this.state(!q.why, q.why); }
    else { const o = c.position, near = Math.max(.2, o.distanceTo(this.v.set(s.x, s.y + .8, s.z)) - .3), r = H.plot.ray(o.x + d.x * near, o.y + d.y * near, o.z + d.z * near, d.x, d.y, d.z, 12); gb.x = s.x; gb.y = s.z; this.pick = r.p; this.g.visible = !!r.p; if (r.p) { this.g.geometry = H.pg[r.p.k]; H.pose(r.p, this.m); this.g.matrix.copy(this.m).scale(this.v.setScalar(1.03)); this.g.material = this.mt.sel; } this.state(!!r.p, ''); }
  }
  state(ok, why) { const key = ok + '|' + why + '|' + !!this.pick + '|' + (this.held ? 1 : 0) + '|' + this.kind; if (key === this.key) return; this.key = key; $('cPut').classList.toggle('off', !ok); $('build').classList.toggle('sel', !this.kind && !this.held && !!this.pick); if (this.kind || this.held) { if (why) this.say(why); else this.tell(); } else this.say(this.pick ? NAME[this.pick.k] : 'Mira o toca una pieza para moverla, girarla o retirarla'); }
  done(p) { const H = this.home; H.rebuild(); this.save(H.plot.save()); const b = EDGE[p.k] ? Plot.box(p) : { x: (p.i + .5) * CELL, z: (p.j + .5) * CELL }; this.burst(b.x, (p.y ?? 0) + .1, b.z); this.key = null; this.pin = null; }
  put() { if (!this.on) return; const q = this.q; if (!(this.kind || this.held) || !q) return; if (q.why) { this.play('empty'); return this.say(q.why); } if (this.blocked(q)) { this.play('empty'); return this.say('Estás parado justo ahí: apártate un poco'); } const p = this.home.plot.add(q); this.play('clavo'); if (this.held) { this.held = null; this.kind = null; this.ui(); } this.done(p); }
  /** No deja encerrar al jugador dentro de una pared. */
  blocked(q) { if (!EDGE[q.k] || q.k === 'puerta') return false; const b = Plot.box(q); return Math.abs(this.s.x - b.x) < b.hx + .25 && Math.abs(this.s.z - b.z) < b.hz + .25 && Math.abs(this.s.y - q.y) < 2; }
  spin() { if (!this.on) return; if (this.kind || this.held) { if ((this.held?.k || this.kind) === 'techo') return this.say('El techo se acomoda solo, no hace falta girarlo'); this.rot++; this.play('ui'); this.key = null; return; } const p = this.pick; if (!p) return; if (p.k === 'techo') return this.say('El techo se acomoda solo, no hace falta girarlo'); if (EDGE[p.k]) p.f *= -1; else p.o = p.o ? 0 : 1; this.play('ui'); this.done(p); }
  take() { const p = this.pick; if (!this.on || !p || this.held) return; const why = this.home.plot.hold(p); if (why) { this.play('empty'); return this.say(why); } this.home.plot.remove(p); this.held = p; this.rot = EDGE[p.k] ? 0 : p.o; this.pick = null; this.play('pop'); this.home.rebuild(); this.key = null; this.pin = null; this.ui(); this.tell(); }
  cancel() { const p = this.held; if (p) { this.held = null; this.home.plot.add(p); this.home.rebuild(); } this.kind = null; this.key = null; this.ui(); this.tell(); }
  drop() { const p = this.pick; if (!this.on || !p) return; const why = this.home.plot.hold(p); if (why) { this.play('empty'); return this.say(why); } this.home.plot.remove(p); this.pick = null; this.play('pop'); this.done(p); }
  ui() { for (const b of $('cBar').children) b.setAttribute('aria-pressed', b.dataset.k === (this.held ? '' : this.kind || 'mano')); $('build').classList.toggle('held', !!this.held); $('build').classList.toggle('kind', !!this.kind || !!this.held); }
  dispose() { for (const k in this.mt) this.mt[k].dispose(); this.g.removeFromParent(); }
}
