// Cinemática de JUGAR: el viento empuja la cámara hacia el soldado, él apunta a la pantalla, dispara una vez y todo queda en negro.
// Parte del encuadre de la portada, que se funde con la isla real del lobby: misma luz, mismo soldado y el tanque del jugador a su lado.
import * as THREE from 'three';
import { UNIT } from './view/soldier.js';
import { Fleet, TankView } from './view/tank.js';
import { SITES } from './view/home.js';
import { traeT, listoT } from './view/modelo.js';
const AZ0 = -.82, AZ = -.18, CA = Math.cos(AZ), SA = Math.sin(AZ), TK = [2.0, -5.9, -.66, -.27, .9], MELT = .27; // la cámara llega rodeando al soldado (de AZ0 a AZ); el tanque aparca detrás de él (x, z, giro del casco y de la torreta en el encuadre final, y la misma escala que en el taller); la portada tarda MELT s en fundirse
const RW = 1672, RH = 941, FOV = 30, D0 = 12.97, D1 = 2.12, EL0 = .27, TY0 = .75, FX = 1322, FY = 454, PADL = 560, PADT = 480; // encuadre con el que se preparó la portada
const SHOT = 1.46, BLACK = 1.66, END = 2.02, FADE = .42; // segundos; el lobby se ve completo a los 2,44
// Intensidad del viento cada 100 ms, medida en el propio audio: la velocidad de la cámara es esta curva.
const WIND = [.0, .03, .069, .121, .169, .219, .296, .328, .295, .199, .119, .033, 0], mix = (a, b, k) => a + (b - a) * k, cl = v => v < 0 ? 0 : v > 1 ? 1 : v, sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const PUSH = (() => { const N = 120, T = [0]; for (let i = 1; i <= N; i++) { const x = i / N * (WIND.length - 1), j = Math.min(WIND.length - 2, x | 0); T.push(T[i - 1] + mix(WIND[j], WIND[j + 1], x - j)); } const m = T[N]; return t => { const x = cl(t / 1.12) * N, j = Math.min(N - 1, x | 0); return mix(T[j], T[j + 1], x - j) / m; }; })();
const $ = id => document.getElementById(id);

export class Cine {
  /** `api`: V() vista, snd, calm(), show(modo), size() → [ancho, alto], nest(crear) isla del lobby, base() tanque modelo, menu() ¿sigue la portada?, drawn() ¿el lobby ya pintó? */
  constructor(api) { this.a = api; this.on = false; this.S = null; this.v = new THREE.Vector3(); this.frame = this.frame.bind(this); }
  /** Se prepara con la portada a la vista, en cuanto la isla está levantada, para que al pulsar no haya ningún tirón. */
  warm(now) {
    const V = this.a.V(); if (!V || this.on) return; clearTimeout(this.wt); const N = this.a.nest(now); if (!N || !(now ? N.go(true) : N.ready && N.sq.key /* con el personaje ya vestido */)) { if (!now) this.wt = setTimeout(() => this.a.menu() && this.warm(), 240); return; }
    { /* un modelo completo tiene que estar en memoria antes de rodar la escena */ const i = N.a.look().rig?.mod; if (i && !listoT(i) && !this.falla) { if (!now) { traeT(i).catch(() => { this.falla = true; }).then(() => this.a.menu() && this.warm()); return; } traeT(i).catch(() => {}); } }
    if (this.S?.N === N) return this.dress(); this.drop(); try { this.build(V, N); this.dress(); this.stage(); this.pose(0, 0); for (const o of this.S.fx.children) o.visible = true; this.draw(); /* humo y fogonazo quedan compilados */ this.pose(0, 0); this.draw(); N.k.ox = null; } catch (e) { console.warn(e); this.drop(); }
  }
  build(V, N) {
    const H = N.home, sc = H.sc, img = $('cvImg'), tex = new THREE.Texture(img); tex.colorSpace = THREE.NoColorSpace; tex.wrapS = THREE.MirroredRepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4; tex.needsUpdate = img.complete && img.naturalWidth > 0; if (!tex.needsUpdate && !tex.version) throw Error('portada sin cargar');
    // La portada ilustrada va encima y se deshace sobre la isla; el mismo plano da el fogonazo del disparo
    const osc = new THREE.Scene(), bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, transparent: true, uniforms: { m: { value: tex }, w: { value: new THREE.Vector4() }, b: { value: 0 }, f: { value: 0 }, a: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,1.,1.); }',
      fragmentShader: `uniform sampler2D m; uniform vec4 w; uniform float b,f,a; varying vec2 u; void main(){ vec3 c=vec3(0.); if(a>0.){ vec2 p=w.xy+u*w.zw; vec2 r=vec2(1./${RW + PADL}.,1./${RH + PADT}.)*exp2(b)*.62; c=texture2D(m,p,b).rgb*.28; for(int i=0;i<6;i++){ float g=float(i)*1.0472+.4; c+=texture2D(m,p+vec2(cos(g),sin(g))*r,b).rgb*.12; } } gl_FragColor=vec4(mix(c,vec3(1.,.93,.8),f/max(a+f-a*f,1e-4)),a+f-a*f); }` })); bg.frustumCulled = false; osc.add(bg);
    const dot = (() => { const n = 128, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = i / 26 * 34, R = 30 - i * .5, g = x.createRadialGradient(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 0, 64 + Math.cos(a) * r, 64 + Math.sin(a) * r, R); g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    sc.traverse(o => { if (o.isLight) o.layers.enable(1); }); for (const m of N.sq.M) m?.layers.enable(1); /* capa 1: el soldado solo, para pintarlo sobre la portada mientras se funde */ const fx = new THREE.Group(); sc.add(fx); const spr = (color, add) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color, transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); m.visible = false; m.renderOrder = add ? 46 : 45; fx.add(m); return m; };
    const smoke = Array.from({ length: 14 }, (_, i) => ({ m: spr(i % 4 ? '#ffffff' : '#ffe2bf'), a: i * 2.4, r: .25 + (i * 37 % 10) * .07, k: .7 + (i * 53 % 10) * .06 })), flash = [spr('#fff3d0', true), spr('#ffb347', true)], ball = new THREE.Mesh(new THREE.SphereGeometry(.1, 48, 32), new THREE.MeshBasicMaterial({ color: '#ff8a2a', toneMapped: false, fog: false, side: THREE.DoubleSide, depthTest: false })); ball.visible = false; ball.renderOrder = 44; fx.add(ball);
    // El tanque del jugador, entero y con su equipo, aparcado junto al soldado: el mismo modelo que rueda en combate
    const fl = new Fleet(sc, { ...H.q, fine: H.q.id > 0, dyn: 1 }), t = { ...this.a.base(), id: 0, alive: true, x: 0, y: 1.4, z: 0, px: 0, py: 1.4, pz: 0, vx: 0, vy: 0, vz: 0, hp: 100, max: 100, r: 1.4, air: 0, spin: 0, frozen: 0, over: 0, cdB: 0, giant: 0, shield: 0, flag: 0, yaw: 0, aimYaw: 0, aimPitch: .03, up: { x: 0, y: 1, z: 0 } }, tv = new TankView(t, fl), tg = new THREE.Group(); tv.main = true; tg.scale.setScalar(TK[4]); tg.add(tv.g); sc.add(tg);
    this.S = { r: V.r, V, N, H, sc, osc, tg, ocam: new THREE.Camera(), bg, tex, dot, fx, fl, t, tv, s: N.s, q: N.sq, smoke, flash, ball, cam: H.cam, mz: new THREE.Vector3(), vp: new THREE.Vector4(), B: [0, 0, 0], L: [0, 0, 0] };
  }
  /** Colores y equipo guardados del jugador. */
  dress() { const S = this.S, k = S.N.a.look(), key = k.color + '|' + JSON.stringify(k.rig || 0); if (S.key === key) return; S.key = key; S.t.color = k.color; S.t.skin = 0; S.tv.body.set(k.color); S.fl.still = true; S.fl.wear(k.rig); this.shade(); }
  /** Con sombras fijas (calidad baja) el tanque entra en el mapa horneado de la isla. */
  shade() { const S = this.S, dyn = !!S.H.L.dyn; for (const l of S.fl.L) for (const k in l) l[k].userData.dyn = dyn; if (S.fl.X) for (const o of [S.fl.X.o, S.fl.X.zo]) if (o) o.userData.dyn = dyn; if (S.fl.Z) for (const k in S.fl.Z) S.fl.Z[k].userData.dyn = dyn; if (!dyn) S.H.dirty = true; }
  /** Soldado y tanque en su marca: el claro de llegada de la isla. */
  stage() {
    const S = this.S, { N, H, t, s } = S, P = SITES.spawn, b = N.b, k = N.k, w = (x, z) => [P.x + x * CA + z * SA, P.z - x * SA + z * CA]; const by = H.floor(P.x, P.z); S.B = [P.x, by, P.z];
    Object.assign(b, { x: P.x, z: P.z, y: by, gy: by, vx: 0, vy: 0, vz: 0, yaw: Math.PI, air: 0, jumps: 0 }); Object.assign(k, { yaw: Math.PI, pitch: -.16, x: P.x, z: P.z, fy: by, ox: null }); Object.assign(s, { x: P.x, z: P.z, px: P.x, pz: P.z, y: by + .42, py: by + .42, gy: by, vx: 0, vy: 0, vz: 0, air: 0 });
    const [tx, tz] = w(TK[0], TK[1]); S.tg.position.set(tx, H.floor(tx, tz), tz); Object.assign(t, { yaw: TK[2] + AZ, aimYaw: TK[3] + AZ, alive: true }); S.tg.visible = true; S.tg.updateMatrixWorld(true); S.fx.visible = true; S.tv.update(1 / 60, 1, 0); S.tv.update(0, 1, 0); S.staged = true;
  }
  /** Devuelve la isla tal como la espera el lobby: sin tanque en el claro y con el soldado de espaldas a la cámara. */
  strike() {
    const S = this.S; if (!S?.staged) return; S.staged = false; const { N, s, t } = S; t.alive = false; S.tg.visible = false; S.fl.write([], S.cam); S.fx.visible = false; if (!S.H.L.dyn) S.H.dirty = true;
    Object.assign(s, { hold: 0, aimPitch: 0, aimYaw: Math.PI, yaw: Math.PI }); S.q.clear(); S.q.get(s).yaw = Math.PI; N.k.ox = null; S.cam.clearViewOffset();
  }
  reset() { const S = this.S; if (!S.staged) this.stage(); S.q.clear(); Object.assign(S.s, { yaw: .4 + AZ0, aimYaw: .08 + AZ0, aimPitch: 0, hold: 0 }); const a = S.q.get(S.s); a.blink = 99; for (let i = 0; i < 40; i++) { a.t = .35; S.q.update(1 / 60, { state: 'play' }, 1, S.cam, FXN, NOP); } a.t = .35; a.blink = .34; this.fired = false; }
  /** Coloca todo en el instante t. El encuadre inicial coincide punto por punto con la portada. */
  pose(t, dt) {
    const S = this.S, { cam, s, B, L } = S, [W, H] = this.a.size(), css = $('stage').style, k = +css.getPropertyValue('--s'), sx = parseFloat(css.getPropertyValue('--sx')), sy = parseFloat(css.getPropertyValue('--sy')), p = PUSH(t), A = mix(AZ0, AZ, sm(0, 1, p)), ca = Math.cos(A), sa = Math.sin(A), put = (o, x, y, z) => o.set(B[0] + x * ca + z * sa, B[1] + y, B[2] - x * sa + z * ca); S.az = A; if (!S.on) { S.on = 1; this.reset(); }
    const  drift = sm(1, 1.6, t) * .035, d = D0 * (D1 / D0) ** (p + drift), el = mix(EL0, .035, sm(0, 1, p)), ty = mix(TY0, 1.05, p), tx = mix(0, -.13, p); L[0] = tx; L[1] = ty + Math.sin(el) * d; L[2] = Math.cos(el) * d; cam.fov = FOV; cam.aspect = RW / RH; cam.up.set(0, 1, 0); put(cam.position, L[0], L[1], L[2]); cam.lookAt(put(this.v, tx, ty, 0));
    let ox = 0, oy = 0; if (t > SHOT) { const u = t - SHOT, A = (this.a.calm() ? 3 : 11) * Math.exp(-u * 13); ox = Math.sin(u * 95) * A; oy = Math.cos(u * 78) * A; cam.rotateZ(Math.sin(u * 60) * A * .0009); }
    // Ventana de pantalla en el plano del diseño: de la posición de la portada al centro
    const c = 1 - (1 - p) ** 1.7, ww = W / k, wh = H / k; let x0 = mix(-sx / k - (FX - RW / 2), (RW - ww) / 2, c) + ox, y0 = mix(-sy / k - (FY - RH / 2), (RH - wh) / 2, c) + oy; cam.clearViewOffset(); cam.updateMatrixWorld();
    // El fondo queda unos metros detrás: crece menos que el soldado y se desenfoca al acercarse
    const h = mix(0, 1.22, sm(.1, .9, p)), v = put(this.v, 0, h, 0).project(cam), lx = RW / 2 + v.x * RW / 2, ly = RH / 2 - v.y * RH / 2; const K = (D0 + 3.2) / (d + 3.2), v0 = this.at0(h), px = l => v0[0] + (l - lx) / K, py = l => v0[1] + (l - ly) / K, ovX = Math.max(0, px(x0 + ww) - RW) * K, ovY = Math.max(0, py(y0 + wh) - RH) * K; x0 -= ovX; y0 -= ovY; /* nunca se asoma más allá del borde de la ilustración */ const X0 = px(x0), X1 = px(x0 + ww), Y0 = py(y0), Y1 = py(y0 + wh), TW = RW + PADL, TH = RH + PADT, U = S.bg.material.uniforms; U.w.value.set((X0 + PADL) / TW, 1 - (Y1 + PADT) / TH, (X1 - X0) / TW, (Y1 - Y0) / TH); U.b.value = 3.4 * sm(.12, 1, p); U.a.value = 1 - sm(.04, MELT, t);
    cam.setViewOffset(RW, RH, x0, y0, ww, wh); cam.updateMatrixWorld();
    // Actuación: mira a cámara, planta los pies, sube la bazuca y sostiene la puntería
    const turn = sm(.26, .98, t), hold = sm(.44, 1.18, t); s.hold = hold; const gx = -2.64 * UNIT, gy = 3.9 * UNIT, ax = L[0] - gx, az = L[2] - .3, tyaw = Math.atan2(ax, az), tp = Math.atan2(L[1] - gy, Math.hypot(ax, az)); s.aimYaw = mix(.08, tyaw, turn) + A; s.aimPitch = mix(0, tp, hold); const a = S.q.get(s); a.yaw = mix(.4, .05, turn) + A; a.turn = turn > .02 && turn < .98;
    if (t >= SHOT && !this.fired) { this.fired = true; S.q.on('sfire', { s }); }
    if (dt > 0) S.q.update(dt, { state: 'play' }, 1, cam, FXN, NOP); S.tv.update(dt, 1, t); S.fl.write([S.tv], cam); S.N.fg.update(dt, [S.N.T1], S.q, cam); S.H.update(dt, s, this.a.calm());
    // Boca del lanzador en el mundo
    S.mz.set(0, .82, 1.95).applyMatrix4(S.q.B[8]); const u = t - SHOT, on = u >= 0, soft = this.a.calm() ? .35 : 1;
    S.flash.forEach((m, i) => { m.visible = on && u < .13; m.position.copy(S.mz); m.scale.setScalar((i ? 1.5 : .8) * (.55 + u * 9)); m.material.opacity = Math.max(0, 1 - u / .13) * soft; }); U.f.value = on ? .75 * soft * Math.max(0, 1 - u / .1) : 0;
    S.ball.visible = on && u < .3; if (S.ball.visible) S.ball.position.lerpVectors(S.mz, cam.position, sm(-.04, .17, u) * .93);
    for (const q of S.smoke) { q.m.visible = on; if (!on) continue; const g = 1 - Math.exp(-u * 11 * q.k); q.m.position.lerpVectors(S.mz, cam.position, g * .5 * q.k); q.m.position.x += Math.cos(q.a) * q.r * g * .8; q.m.position.y += Math.sin(q.a) * q.r * g * .6 + u * .3; q.m.scale.setScalar(.22 + g * .75 * q.k); q.m.material.opacity = .9 * Math.min(1, u * 40) * (1 - g * .35); q.m.material.rotation = q.a + u * 2; }
    $('cineB').style.opacity = sm(SHOT + .115, SHOT + .18, t);
  }
  /** Punto de la portada que corresponde a una altura h sobre los pies del soldado. */
  at0(h) { const S = this.S; if (!S.c0) { const c = S.c0 = new THREE.PerspectiveCamera(FOV, RW / RH, .05, 60); c.position.set(0, TY0 + Math.sin(EL0) * D0, Math.cos(EL0) * D0); c.lookAt(0, TY0, 0); c.updateMatrixWorld(); S.v0 = new THREE.Vector3(); } const v = S.v0.set(0, h, 0).project(S.c0); return [FX + v.x * RW / 2, FY - v.y * RH / 2]; }
  draw() { const S = this.S, r = S.r, tm = r.toneMapping, V = S.V, U = S.bg.material.uniforms; r.getViewport(S.vp); r.setRenderTarget(null); r.setScissorTest(false); const pr = r.getPixelRatio(); r.setViewport(0, 0, V.cv.width / pr, V.cv.height / pr); r.toneMapping = THREE.CustomToneMapping; r.info.reset(); S.N.draw(); if (U.a.value > 0 || U.f.value > 0) { const ac = r.autoClear; r.autoClear = false; r.toneMapping = THREE.NoToneMapping; r.render(S.osc, S.ocam); if (U.a.value > 0) { r.toneMapping = THREE.CustomToneMapping; r.clearDepth(); S.cam.layers.set(1); r.render(S.sc, S.cam); S.cam.layers.set(0); } r.autoClear = ac; } r.setViewport(S.vp); r.toneMapping = tm; }
  /** Reproduce la secuencia completa y termina mostrando el lobby. Los toques repetidos no la cortan. */
  async play() {
    if (this.on || this.going) return; this.going = true; const snd = this.a.snd, raf = () => new Promise(r => requestAnimationFrame(r)), ok = () => this.S && this.S.r === this.a.V()?.r;
    try { this.warm(true); for (let i = 0; i < 3 && !ok(); i++) { /* portada o isla a medio cargar: se espera, no se salta */ await $('cvImg').decode().catch(() => {}); await new Promise(r => setTimeout(r, 150)); this.warm(true); } } finally { this.going = false; }
    if (!ok()) return this.a.show('modes'); this.on = true; this.S.on = 0; this.src = []; this.c = null; const b = $('cineB'); b.style.transition = 'none'; b.style.pointerEvents = 'auto'; this.pose(0, 1 / 60); this.draw(); this.a.show('cine');
    // Salida en falso: con el primer cuadro quieto (idéntico a la portada) se espera a que el dibujo fluya y el audio esté listo y en marcha. El reloj aún no corre
    const i0 = performance.now(), c = snd.c, ct = c?.currentTime ?? 0; let l = i0, ok3 = 0; for (;;) { await raf(); const n = performance.now(); ok3 = n - l < 50 ? ok3 + 1 : 0; l = n; const sonido = !c || snd.smp.wind && snd.smp.cannon && c.currentTime > ct; if (ok3 > 2 && sonido || n - i0 > 1500) break; this.pose(0, 0); this.draw(); }
    this.lat = c?.outputLatency || 0; this.t = -(.03 + this.lat); this.black = false; this.at = 0; if (snd.c) this.sound(); this.last = performance.now(); requestAnimationFrame(this.frame);
  }
  /** Coloca el audio para que su instante `t` suene cuando la imagen va por `t`. Tras un tirón se vuelve a llamar y lo recoloca. */
  sound() {
    const snd = this.a.snd, c = this.c = snd.c, now = c.currentTime + .01, A = this.A = c.currentTime - this.t - this.lat; this.at = performance.now(); for (const q of this.src) try { q.g.gain.setTargetAtTime(0, c.currentTime, .012); q.s.stop(c.currentTime + .08); } catch {} this.src = [];
    for (const [k, v, t0] of [['wind', 1, 0], ['cannon', .95, SHOT]]) { const B = snd.smp[k], off = now - A - t0; if (B && off < B.duration - .05) this.src.push(snd.sample(k, v, 1, Math.max(now, A + t0), undefined, Math.max(0, off))); }
    const g = snd.dk.gain; g.cancelScheduledValues(now); g.setTargetAtTime(.22, now, .12); g.setTargetAtTime(1, Math.max(now, A + END), .35);
  }
  /** El tiempo avanza con los cuadros que de verdad se dibujan: un cuadro lento retrasa la escena, nunca se la come. */
  frame(now) {
    if (!this.on) return; const gap = Math.max(0, (now - this.last) / 1000), dt = Math.min(.1, gap), b = $('cineB'); this.last = Math.max(this.last, now); this.t += this.black ? gap : dt; const t = Math.max(0, this.t);
    const c = this.a.snd.c, m = this.a.snd.smp; if (!this.black && c?.state === 'running' && (c !== this.c || !this.src.length && m.wind && m.cannon /* llegó tarde: entra en su punto */ || Math.abs(c.currentTime - this.t - this.lat - this.A) > .07) && now - this.at > 120) this.sound();
    if (this.black && t >= END) return this.end(); if (t < BLACK + .02) { this.pose(t, Math.min(.05, dt)); this.draw(); } else if (!this.black) { this.black = true; this.t = t; b.style.opacity = 1; this.ready(); } requestAnimationFrame(this.frame);
  }
  /** Ya en negro: recoge el decorado y deja pintado el primer cuadro del lobby, para que aparezca sin esperas. */
  ready() { const S = this.S; if (!S?.staged) return; this.strike(); try { const [W, H] = this.a.size(), r = S.r, tm = r.toneMapping, N = S.N; r.toneMapping = THREE.CustomToneMapping; N.mx = N.my = 0; N.update(1 / 60, { x: 0, y: 0, w: W, h: H }, W, H); N.draw(); N.k.ox = null; r.toneMapping = tm; } catch (e) { console.warn(e); } }
  /** Tanque, efectos y copia de la portada: solo hacen falta mientras se ve la portada. */
  drop() { const S = this.S; clearTimeout(this.wt); if (!S) return; this.S = null; try { this.S = S; this.strike(); } catch (e) { console.warn(e); } this.S = null; try { S.tv.dispose(); S.tg.removeFromParent(); S.fl.dispose(); S.fx.removeFromParent(); S.fx.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); S.dot.dispose(); S.tex.dispose(); S.bg.geometry.dispose(); S.bg.material.dispose(); } catch (e) { console.warn(e); } }
  /** Cambia al lobby detrás del negro y no lo destapa hasta que su primer cuadro está pintado. */
  end() {
    this.on = false; this.ready(); setTimeout(() => { if (!this.on && !this.a.menu()) { this.a.pin?.(); this.drop(); } }, 1200); const b = $('cineB'), i0 = performance.now(); b.style.opacity = 1; this.a.show('modes');
    let n = 0; const ver = () => { if (this.on) return; if (this.a.drawn()) n++; if (n < 2 && performance.now() - i0 < 1500) return void requestAnimationFrame(ver); b.style.pointerEvents = ''; b.style.transition = `opacity ${FADE}s ease-out`; b.style.opacity = 0; }; requestAnimationFrame(ver);
  }
}
const NOP = () => {}, FXN = { add() {}, burst() {} };
