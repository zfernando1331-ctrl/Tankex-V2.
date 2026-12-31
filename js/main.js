// Une todo: bucle principal, cámara, menús y eventos -> efectos.
import * as THREE from 'three';
import { CFG } from './config.js';
import { Match } from './core/match.js';
import { Soccer, SOC } from './core/soccer.js';
import { Storm } from './core/storm.js';
import { StormView } from './view/storm.js';
import { Mist } from './core/mist.js';
import { MistView } from './view/mist.js';
import { BallView } from './view/ball.js';
import { lob, clamp, wrap } from './core/physics.js';
import { buildSky, envFrom, SUN, HORIZON } from './view/sky.js';
import { lookOf } from './view/look.js';
import { buildWorld } from './view/world.js';
import { Snow, PAL } from './view/theme.js';
import { MAPS, SEDES, ARENAS } from './core/arena.js';
import { Geiser } from './core/geiser.js';
import { Fractura } from './core/fractura.js';
import { Race, RACE } from './core/race.js';
import { PISTAS } from './core/circuitos.js';
import { Carrera } from './carrera.js';
import { Zona } from './core/zona.js';
import { Asedio } from './core/asedio.js';
import { Combate } from './zona.js';
import { Viento } from './view/viento.js';
import { Career } from './career.js';
import { Lobby } from './lobby.js';
import { Cine } from './cine.js';
import { Squad, ready as gente, fijar } from './view/soldier.js';
import { traeT } from './view/modelo.js';
import { Flags } from './view/flag.js';
import { Tracks } from './view/tracks.js';
import { TankView, Fleet, SUSP } from './view/tank.js';
import { LEVELS, guess } from './view/quality.js';
import { Perf } from './perf.js';
import { noiseTexture } from './view/tex.js';
import { Lights } from './view/light.js';
import { Powers } from './view/power.js';
import { FX } from './view/fx.js';
import { Post } from './view/post.js';
import { Input } from './input.js';
import { Hud } from './hud.js';
import { Audio } from './audio.js';
import { Menu, fitArt } from './menu.js';
import { Carrete } from './carrete.js';

const $ = id => document.getElementById(id), stage = $('stage'), body = document.body, coarse = matchMedia('(pointer:coarse)').matches;
const store = { get(k, d) { try { return localStorage.getItem('taw-' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('taw-' + k, v); } catch {} } };
const opt = { diff: store.get('diff', 'normal'), rivals: +store.get('rivals', 5), q: store.get('q', 'auto'), map: store.get('map', 'rota'), game: 'battle', vs: +store.get('vs', store.get('sfx', '1') === '0' ? 0 : .8), vm: +store.get('vm', store.get('mus', '1') === '0' ? 0 : .6), calm: store.get('calm', matchMedia('(prefers-reduced-motion:reduce)').matches ? '1' : '0') === '1', best: +store.get('best', 0) };
opt.est = store.get('est', 'rota'); if (opt.est !== 'rota' && !SEDES.includes(opt.est)) opt.est = 'rota'; if (opt.map !== 'rota' && !ARENAS.includes(opt.map)) opt.map = 'rota'; if (!CFG.difficulty[opt.diff]) opt.diff = 'normal'; if (![3, 5, 7].includes(opt.rivals)) opt.rivals = 5; if (!['auto', '0', '1', '2', '3'].includes(opt.q)) opt.q = 'auto';
const CIRCUITOS = Object.keys(PISTAS); opt.cir = store.get('cir', 'rota'); if (opt.cir !== 'rota' && !CIRCUITOS.includes(opt.cir)) opt.cir = 'rota'; opt.rr = +store.get('rr', 7); if (![3, 5, 7].includes(opt.rr)) opt.rr = 7;
const ZONAS = ['villa', 'fortaleza'], ASEDIOS = { fortaleza: Asedio }; opt.zon = store.get('zon', 'rota'); if (opt.zon !== 'rota' && !ZONAS.includes(opt.zon)) opt.zon = 'rota'; if (store.get('rotaz', '') === '') store.set('rotaz', 0); /* al azar, la primera partida es en el mapa nuevo: el último «jugado» cuenta como Villa Cañón */
opt.fps = store.get('fps', '0') === '1';
const career = new Career(); let lobby = null, cine = null;
const perf = new Perf(); let auto = +store.get('auto', guess(coarse)), lim = +store.get('lim', 9); if (!LEVELS[auto]) auto = 1; // nivel automático y primer nivel que resultó pesado

let nav, V = null, match = null, mode = 'load', tanks = [], hud = new Hud(), input, W = 1, H = 1, acc = 0, last = 0, T = 0, shake = 0, hurt = 0, slow = 0, endT = 0, shown = 0, hk = -1;
const cam = { yaw: 0, pitch: -.14, p: new THREE.Vector3(), d: 11, k: 0, f: 62, aim: false, z: 0, so: 0, ex: 0, im: false, tip: 0, ch: 0, hold: 0, dip: 0, dv: 0, rl: 0, st: 0, sa: null, al: 0 }, v = new THREE.Vector3(), w = new THREE.Vector3();
/** Mapa al azar: `toca()` dice qué escenario sale en la próxima partida (el elegido a mano o, al azar, uno cualquiera menos el último que se jugó) y `turno()` lo toma y sortea el siguiente. Se sortea por adelantado para tener lista su música; nadie lo ve hasta que la ruleta de mapas se detiene en él. */
const ronda = (opc, clave, L) => { let sig = null; const ult = () => { const i = Math.trunc(+store.get(clave, -1)); return i >= 0 && i < L.length ? i : -1; }, sortea = () => { const R = L.filter((_, i) => i !== ult()); return R[Math.floor(Math.random() * R.length)]; }, toca = () => opt[opc] === 'rota' ? sig ||= sortea() : opt[opc]; return { L, toca, azar: () => opt[opc] === 'rota', turno() { const e = toca(); if (opt[opc] === 'rota') { store.set(clave, L.indexOf(e)); sig = null; } return e; } }; };
if (store.get('azar', '0') !== '1') { opt.map = opt.est = opt.cir = 'rota'; for (const k of ['map', 'est', 'cir']) store.set(k, 'rota'); store.set('azar', '1'); } // la ruleta de mapas estrena: todos empiezan con «Al azar», y quien quiera fija su mapa en Opciones
const rEst = ronda('est', 'rota', SEDES), rMapa = ronda('map', 'rotam', ARENAS), rPista = ronda('cir', 'rotac', CIRCUITOS), rZona = ronda('zon', 'rotaz', ZONAS); let zon = rZona.toca(), sede = rEst.toca(), campo = rMapa.toca(), cir = rPista.toca(); // los que se están usando
Object.defineProperties(opt, { toca: { get: () => rEst.azar() ? 'azar' : opt.est }, tocaMapa: { get: () => rMapa.azar() ? 'azar' : opt.map }, tocaPista: { get: () => rPista.azar() ? 'azar' : opt.cir }, tocaZona: { get: () => rZona.azar() ? 'azar' : opt.zon } }); // lo que anuncia el menú: al azar no se adelanta cuál será
/** Arenas con mecánica propia. */
const REGLAS = { farm: Storm, peaks: Mist, ardiente: Geiser, cristal: Fractura };
const snd = new Audio(campo); snd.vs = opt.vs; snd.vm = opt.vm;
const arena = () => opt.game === 'soccer' ? sede : opt.game === 'race' ? cir : opt.game === 'zona' ? zon : campo, level = () => opt.q === 'auto' ? auto : +opt.q, pause = ms => new Promise(r => setTimeout(r, ms));

function layout() {
  const iw = innerWidth, ih = innerHeight, rot = coarse && ih > iw; W = rot ? ih : iw; H = rot ? iw : ih; stage.style.width = W + 'px'; stage.style.height = H + 'px'; stage.style.transform = rot ? `translateX(${iw}px) rotate(90deg)` : ''; if (input) input.rot = rot; fitArt(W, H); { const st = stage.style, S = ['top', 'right', 'bottom', 'left']; S.forEach((k, i) => st.setProperty('--s' + (k === 'top' ? 't' : k[0]), `env(safe-area-inset-${S[rot ? (i + 1) % 4 : i]},0px)`)); st.setProperty('--t', clamp(H / 941 * 1.32, .54, 1).toFixed(3)); st.setProperty('--z', (coarse || input?.touch ? clamp(H / 941 * 1.12, .42, .85) : clamp(H / 941 * .8, .42, .8)).toFixed(3)); } body.classList.toggle('low', H < 470); body.classList.toggle('narrow', W < 700);
  if (V && !lobby?.on) { V.cam.aspect = W / H; V.cam.updateProjectionMatrix(); const pr = Math.min(devicePixelRatio, V.q.pr) * perf.scale; if (V.post) V.post.size(W, H, pr); else { V.r.setPixelRatio(pr); V.r.setSize(W, H, false); } }
}
/** Trae lo que el jugador lleva puesto: su personaje y, si es un modelo completo, su tanque. */
const todos = () => Promise.all([gente(career.d.look).catch(() => {}), career.d.rig.mod ? traeT(career.d.rig.mod).catch(() => {}) : 0]);
/** El motor (lienzo, renderer, cielo y reflejos) vive toda la sesión; el escenario se levanta solo para jugar y se suelta en el lobby. */
async function buildView(say, map = true) {
  if (!V || V.q !== LEVELS[level()]) await core(say); else strip(); if (map) await raise(say);
}
async function core(say) {
  const q = LEVELS[level()], old = $('gl'), cv = document.createElement('canvas'); cv.id = 'gl'; if (V) { strip(); const o = V.r; V = null; o.dispose(); o.forceContextLoss(); } old.replaceWith(cv);
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: q.aa, stencil: false, powerPreference: 'high-performance' }); r.debug.checkShaderErrors = false; /* revisar cada programa obligaba a esperar a la GPU */ r.toneMapping = q.direct ? THREE.CustomToneMapping : THREE.NoToneMapping; body.classList.toggle('vig', q.direct); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = false;
  const scene = new THREE.Scene(), c = new THREE.PerspectiveCamera(62, 1, .5, 3200); scene.fog = new THREE.Fog(HORIZON, .0024, .96);
  await say('Inflando las nubes', 40); const noise = noiseTexture(), sky = buildSky(scene, noise, { ...q, look: 'tarde', post: !q.direct }, r); scene.environment = envFrom(r, sky);
  perf.eco = 0; perf.ecoMax = [0, 1, 2, 2][q.id]; perf.piso = q.id ? .64 : .5; /* solo en Bajo se permite apurar más la resolución */ V = { q, r, scene, cam: c, noise, sky, cv, world: null, map: null }; fijar(r, q); perf.scale = 1; perf.cap = 60; perf.reset();
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (V && V.cv === cv) location.reload(); }); if (input) input.cv = cv; layout();
}
async function raise(say) {
  await Promise.race([todos(), pause(6000)]); /* los personajes y el tanque antes que nada: así se compilan con el resto y no en el primer cuadro */ const { q, r, scene, cam: c, noise } = V, light = new Lights(scene, q, match.map.far), LK = lookOf(match.map);
  /* cada arena con su luz y su cielo; el cielo solo se rehace si la anterior llevaba otro */ if (V.sky.look !== LK.sky) { V.sky.dispose(); V.sky = buildSky(scene, noise, { ...q, look: LK.sky, post: !q.direct }, r); const e = scene.environment; scene.environment = envFrom(r, V.sky); e?.dispose(); }
  { const s = light.dyn ? light.sun : light.fix; s.color.set(LK.sun); s.intensity = LK.si; light.hemi.color.set(LK.cielo); light.hemi.groundColor.set(LK.suelo); light.hemi.intensity = LK.hi; scene.fog.color.set(LK.fog); scene.fog.near = LK.fd; scene.fog.far = .96; }
  await say('Plantando el césped', 45); const world = buildWorld(scene, match.map, q, r); await say('Cargando los cañones', 75);
  const fx = new FX(scene, noise, q), mark = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.75, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .8, depthWrite: false })); mark.visible = false; mark.renderOrder = 7; scene.add(mark);
  const pow = new Powers(scene, q, match.pickups); if (!raise.icons) hud.icons(raise.icons = pow.thumbs(r)); world.G.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = false; }); const fleet = new Fleet(scene, q), squad = new Squad(scene, q, career.d.look, match.foot ? 12 : undefined), flags = (fleet.wear(career.d.rig), new Flags(scene, q, $('flImg'))); fx.dustC = PAL[match.map.theme]?.dust || fx.dustC; const race = match.map.race, snow = match.map.theme === 'peaks' || match.map.theme === 'cumbre' ? new Snow(scene, q) : null; Object.assign(V, { fleet, squad, flags, lawn: !!match.map.soccer, tracks: new Tracks(scene, q, match.map.theme, race), map: match.map.id, snow, viento: race ? new Viento(scene, q) : null, storm: match.map.theme === 'farm' && !race ? new StormView(scene, q, noise, light, V.sky, r) : null, mist: match.map.theme === 'peaks' && !race ? new MistView(scene, q, noise, light, V.sky) : null, ball: match.ball ? new BallView(scene, q, match.ball.r) : null, light, world, pow, fx, mark, post: new Post(r, scene, c, q, match.map.cover ? 64 : 0) }); perf.reset();
  layout(); await say('Encendiendo el sol', 88); try { await Promise.race([r.compileAsync(scene, c), pause(6000)]); } catch {} /* compila en paralelo, con la barra viva */ fx.dm.visible = false; light.bake(world.G, () => { r.info.reset(); r.render(scene, c); }, r); fx.dm.visible = true; tanks = match.tanks.map(t => { const o = new TankView(t, fleet); scene.add(o.g); return o; }); muelles(); layout();
}
/** Los programas de la GPU se conservan entre escenarios: volver a compilarlos era lo más lento de cada carga. */
function pin() { for (const p of V?.r.info.programs || []) if (!p.pin && !/ShaderMaterial/.test(p.type)) { p.pin = 1; p.usedTimes++; } }
/** Suelta el escenario entero: mallas, materiales, mapas de sombra y texturas. Lo compartido (cielo, ruido y reflejos) se queda. */
function strip() {
  if (!V?.world) return; V.storm?.clear(); V.mist?.clear(); pin(); const { scene, r, sky, noise } = V, own = new Set([noise, sky.cube, scene.environment, sky.spr]), T = new Set(), M = new Set(), G = new Set(), tex = t => { if (t?.isTexture && !own.has(t) && !t.userData.pj) T.add(t); /* las de los personajes las gobierna view/figure.js */ }, U = u => { for (const k in u) { const v = u[k]?.value; if (v?.isTexture) tex(v); } };
  for (const o of [...scene.children]) { if (o === sky.g) continue; o.traverse(e => { if (e.isLight) e.dispose?.(); if (e.geometry) G.add(e.geometry); if (e.isInstancedMesh) e.dispose(); for (const m of [].concat(e.material || [], e.customDepthMaterial || [])) M.add(m); }); scene.remove(o); }
  for (const m of M) { U(m.uniforms); U(r.properties.get(m)?.uniforms); for (const k in m) tex(m[k]); }
  for (const k in V.pow.geo) G.add(V.pow.geo[k]); if (V.fleet.K.ice?.isBufferGeometry) G.add(V.fleet.K.ice); tanks.forEach(t => t.dispose()); tanks = []; V.fleet.dispose(); V.squad.dispose(); V.flags.dispose(); V.post.dispose?.(); G.forEach(g => g.dispose()); M.forEach(m => m.dispose()); T.forEach(t => t.dispose()); if (V.ball) V.ball.m.material.map.version = 0; /* el pase de sombras de three se queda con la última textura que vio: sin esto volvía a subir la del balón ya soltado */ r.renderLists.dispose();
  for (const k of ['world', 'viento', 'map', 'light', 'fleet', 'squad', 'flags', 'tracks', 'snow', 'storm', 'mist', 'ball', 'pow', 'fx', 'mark', 'post']) V[k] = null;
}
function newMatch(demo, game = opt.game) { match = game === 'soccer' ? new Soccer({ map: arena(), difficulty: demo ? 'normal' : opt.diff, demo, countdown: demo ? 0 : 3.6 }) : game === 'race' ? new Race({ map: cir, rivals: demo ? 5 : opt.rr, difficulty: demo ? 'normal' : opt.diff, demo, countdown: demo ? 0 : 4.2 }) : game === 'zona' ? new (ASEDIOS[zon] || Zona)({ difficulty: demo ? 'normal' : opt.diff, demo, countdown: demo ? 0 : 3.6 }) : new (REGLAS[campo] || Match)({ map: campo, rivals: demo ? 5 : opt.rivals, difficulty: demo ? 'normal' : opt.diff, demo, countdown: demo ? 0 : 3.6 }); if (match.foot) combate.viste(match); else career.dress(match); acc = 0; if (V?.world) { V.squad.wear(career.d.look); V.fleet.wear(career.d.rig); V.squad.clear(); V.flags.clear(); V.tracks.clear(); const old = tanks; tanks = match.tanks.map((t, i) => { if (old[i]) { old[i].reset(t); return old[i]; } const o = new TankView(t, V.fleet); V.scene.add(o.g); return o; }); old.slice(tanks.length).forEach(o => o.dispose()); muelles(); } }
/** Cada modo con su suspensión: la misma, con distinta intensidad. */
function muelles() { const S = match.race ? SUSP.race : match.soccer ? SUSP.soccer : SUSP.battle; for (const t of tanks) t.sus = S; }
const NOMBRE = { donut: 'La Rosquilla', temple: 'Templos del Cielo', peaks: 'Cumbres Heladas', farm: 'La Granja', ardiente: 'Cumbres Ardientes', cristal: 'Archipiélago de Cristal', pitch: 'Estadio Clásico', costa: 'Costa Dorada', cumbre: 'Cumbre Helada', cosecha: 'La Cosecha', garganta: 'Garganta de Fuego', glaciar: 'Paso Glaciar', villa: 'Villa Cañón', fortaleza: 'Fortaleza de Cristal' };
const RONDA = { battle: rMapa, soccer: rEst, race: rPista, zona: rZona }, SORTEO = { battle: { modo: 'Sky Wars', titulo: 'ELIGIENDO ARENA' }, soccer: { modo: 'Tank Soccer', titulo: 'ELIGIENDO ESTADIO' }, race: { modo: 'Tank Racing', titulo: 'ELIGIENDO CIRCUITO' }, zona: { modo: 'Zona de Combate', titulo: 'ELIGIENDO ZONA' } };
const carrete = new Carrete({ play: (n, v) => snd.play(n, v), clac: (t, r) => snd.clac(t, r), listo: () => { if (snd.c) snd.clacs(); }, aparta: k => snd.aparta(k), calm: () => opt.calm, size: () => [W, H], ligero: () => level() === 0 });
const MAP_NAMES = { donut: 'La Rosquilla', temple: 'Templos del Cielo', peaks: 'Cumbres Heladas', farm: 'La Granja', ardiente: 'Cumbres Ardientes', cristal: 'Archipiélago de Cristal', pitch: 'l estadio', costa: ' Costa Dorada', cumbre: ' Cumbre Helada', cosecha: 'La Cosecha', garganta: 'Garganta de Fuego', glaciar: 'Paso Glaciar', villa: 'Villa Cañón', fortaleza: 'Fortaleza de Cristal' };
const frozen = () => mode === 'pause' || mode === 'opts' && !!match.player;
const onArt = () => mode === 'menu' || mode === 'modes' || mode === 'setup' || mode === 'bye' || mode === 'benchr' || mode === 'opts' && !match.player; // portada ilustrada: el 3D descansa
function show(m) { mode = m; body.dataset.mode = m; body.dataset.art = onArt() ? 1 : 0; body.dataset.isle = m === 'modes' || m === 'opts' && body.dataset.isle === '1' && !match.player ? 1 : 0; body.classList.toggle('calm', opt.calm); nav.enter(m); input.enable(m === 'play'); snd.muffle(frozen()); if (m !== 'play') snd.storm(0); if (m === 'modes') lobby?.enter(); else lobby?.leave(m); }
/** `misma` = repetir sin cambiar de estadio (reiniciar a mitad del partido). Empezar desde un botón: si el modo automático aprendió algo en la partida anterior, cambia de nivel ahora y nunca en pleno juego. */
async function begin(misma) {
  if (mode === 'load') return; let rul = null; if (misma !== true) { const R = RONDA[opt.game]; if (R?.azar()) rul = R.L; if (opt.game === 'soccer') sede = R.turno(); else if (opt.game === 'race') cir = R.turno(); else if (opt.game === 'zona') zon = R.turno(); else if (R) campo = R.turno(); }
  if (rul) { snd.start(); show('load'); } /* con mapa al azar, primero la ruleta: el lobby ya descansa y nada pesado corre mientras gira */ lobby.free(); snd.setMap(arena());
  if (opt.q === 'auto' && V) { const L = auto; if (perf.stress >= 3 && auto > 0) { lim = auto--; store.set('lim', lim); } else if (perf.easy >= 12 && auto + 1 < lim && auto < (coarse ? 2 : 3)) auto++; if (L !== auto) store.set('auto', auto); }
  if (rul) try { await carrete.abre({ ...SORTEO[opt.game], mapas: rul.map(m => [m, NOMBRE[m]]), gana: arena() }); } catch (e) { console.warn('Ruleta de mapas:', e); carrete.cierra(true); } // si algo falla, la partida empieza igual
  if (V && (V.map !== arena() || V.q !== LEVELS[level()])) { show('load'); await say('Volando a' + (opt.game === 'soccer' ? '' : ' ') + MAP_NAMES[arena()], 8); newMatch(true); await rebuild(); } if (mode === 'load') await snd.ready(); await Promise.race([todos(), pause(6000)]); /* personajes y tanque en memoria antes de empezar */ play(); carrete.cierra();
}
async function rebuild(map = true) { show('load'); await buildView(say, map); if (map) { camera(.016); await say('Calentando motores', 94); warm(); pin(); } }
function play() { perf.fresh(); newMatch(false); const p = match.player; cam.yaw = Math.atan2(-p.x, -p.z) + .5; p.input.yaw = p.aimYaw = cam.yaw; cam.pitch = -.14; cam.p.set(p.x, p.y, p.z); cam.k = 0; cam.by = null; aim(false); cam.z = cam.so = cam.ex = 0; cam.im = false; cam.tip = cam.ch = cam.hold = cam.st = 0; cam.sa = null; if (match.soccer) cam.yaw = p.input.yaw = p.aimYaw = Math.PI / 2; hurt = shake = slow = endT = 0; hud.begin(match); if (match.race) carrera.begin(match); if (match.foot) combate.begin(match); snd.start(); snd.battle(); show('play'); }
/** Mira 2×: solo cambia la cámara y la sensibilidad en pantalla; la partida no se entera. */
function aim(on) { cam.aim = on; body.classList.toggle('aim', on); $('bAim').setAttribute('aria-pressed', on); }
function menu() { career.flush(); snd.motor(0, 0, false); snd.relax(); newMatch(true, match.foot ? 'battle' : opt.game); /* el lobby toma de aquí su tanque modelo, y en Zona de Combate no hay tanques */ cam.k = cam.z = 0; aim(false); $('best').textContent = opt.best.toLocaleString('es'); lobby?.reset(); show('menu'); if (!window.__stop || window.__cine) setTimeout(() => { if (mode === 'menu') cine?.warm(); }, 60); if (!window.__stop) setTimeout(() => { if (mode === 'menu') lobby?.warm(); }, 500); }
function finish() {
  const p = match.player, soc = match.soccer, win = soc ? match.team === p.team : match.winner === p; $('rTab').hidden = !match.race; $('rTab').className = ''; document.querySelector('#result .stats').hidden = !!match.race || !!match.foot;
  if (match.foot) { document.body.classList.remove('dead'); const g = combate.final(); snd.relax(); snd.play(g ? 'win' : 'lose'); return show('result'); }
  if (match.race) { const { lugar, n } = carrera.final(), w = career.finish({ race: true, win: lugar === 1, lugar, map: match.map.id, time: p.meta, kills: 0, score: 0 }), k = career.ready(); $('rXp').textContent = `+${w.xp} XP · +${w.tk} Tankos` + (w.up ? ` · ¡Nivel ${w.up}!` : '') + (k ? ` · ${k === 1 ? 'Una misión lista' : k + ' misiones listas'}` : ''); $('result').classList.toggle('win', lugar <= 3); snd.motor(0, 0, false); snd.relax(); snd.play(lugar <= Math.min(3, n - 1) ? 'win' : 'lose'); return show('result'); }
  { const w = career.finish({ soccer: soc, win, score: p.score, kills: p.kills, goals: p.goals || 0, marks: soc ? match.goals.join(' – ') : '', map: match.map.id, time: match.time, foot: !!p.sol }), n = career.ready(); $('rXp').textContent = `+${w.xp} XP · +${w.tk} Tankos` + (w.up ? ` · ¡Nivel ${w.up}!` : '') + (w.place === 1 ? ' · Primer puesto de tu ranking' : '') + (n ? ` · ${n === 1 ? 'Una misión lista' : n + ' misiones listas'}` : ''); } $('rL1').textContent = soc ? 'Marcador' : 'Puesto'; $('rL3').textContent = soc ? 'Goles' : 'Puntos'; $('spec').hidden = $('ballT').hidden = true; body.classList.remove('dead', 'sol'); $('rTitle').textContent = win ? '¡Victoria!' : 'Derrota'; $('result').classList.toggle('win', win);
  if (soc) { // resultado propio: no toca el récord de la batalla
    const w = +store.get('soc', 0) + win; if (win) store.set('soc', w); $('rText').textContent = win ? (match.golden ? 'Gol de oro. Se cayó el estadio, y eso que flota.' : 'Los azules mandan en el cielo.') : match.golden ? 'Gol de oro en contra. Duele hasta el chasis.' : 'Hoy la red fue de los naranjas.';
    $('rPlace').textContent = match.goals.join(' – '); $('rKills').textContent = p.kills; $('rScore').textContent = p.goals; $('rBest').textContent = 'Victorias en Tank Soccer: ' + w; snd.relax(); snd.play(win ? 'win' : 'lose'); return show('result');
  }
  $('rText').textContent = win ? p.alive ? 'Último tanque en pie. El cielo es tuyo.' : 'Sin tanque y a pie: ganaste igual. ¡Qué soldado!' : p.sol ? 'Tu soldado lo dio todo.' : p.hp <= 0 ? 'Te dejaron hecho chatarra.' : 'Te fuiste por el borde sin arnés.';
  $('rPlace').textContent = (win ? 1 : p.place) + '.º de ' + match.tanks.length; $('rKills').textContent = p.kills; $('rScore').textContent = p.score.toLocaleString('es'); const rec = p.score > opt.best; if (rec) { opt.best = p.score; store.set('best', p.score); } $('rBest').textContent = rec ? '¡Nuevo récord!' : 'Récord: ' + opt.best.toLocaleString('es'); snd.relax(); snd.play(win ? 'win' : 'lose'); show('result');
}
/** Lo que controla el jugador: su tanque o, si lo perdió, su soldado. */
const actor = () => { const p = match.player; if (match.foot) return p?.alive ? p : null; return !p ? null : p.alive ? p : p.sol?.alive ? p.sol : null; };
const jolt = v => { if (!opt.calm) shake = Math.max(shake, v); };
const near = (x, y, z) => { const d = V.cam.position.distanceTo(v.set(x, y, z)); return clamp(1.15 - d / 95, 0, 1); };

/** Fogonazo en la boca que se ve: con un modelo de otra talla, el destello sale de su propio cañón. El disparo, de donde siempre. */
function boca(m, t, k = 1.05) { return t.boca(v) ? { ...m, x: v.x + m.d.x * k, y: v.y + m.d.y * k, z: v.z + m.d.z * k } : m; }
function events() {
  if (match.foot) return combate.eventos();
  const p = match.player, live = !!p, fx = V.fx, tv = t => tanks[t.id];
  const E = match.events; for (let ei = 0; ei < E.length; ei++) {
    const e = E[ei], q = e.t || e, k = q.x !== undefined ? near(q.x, q.y, q.z) : 1, me = e.t && e.t === p, a = n => live && snd.play(n, k * (me ? 1 : .7)), mine = s => s === p?.sol, a2 = (s, n, g = 1) => live && snd.play(n, near(s.x, s.y, s.z) * (mine(s) ? 1 : .6) * g);
    switch (e.type) {
      case 'fire': fx.muzzle(e.kind, boca(e.m, tv(e.t), e.kind === 'impact' ? 1.05 : .3)); tv(e.t)[e.kind === 'impact' ? 'recB' : 'recA'] = 1; tv(e.t).sv -= e.kind === 'impact' ? 2.2 : 1; tv(e.t).kick(e.m.d, (e.kind === 'impact' ? 1 : .55) * (opt.calm ? .5 : 1)); a(e.kind); if (me) jolt(e.kind === 'impact' ? .42 : .12); break;
      case 'boom': fx.boom(e); { let hit = false; if (e.kind === 'impact') for (let j = ei + 1; j < E.length && E[j].type !== 'boom'; j++) if (E[j].type === 'hurt' && E[j].kind === 'impact') hit = true; if (!hit) a(e.kind === 'impact' ? 'blast' : 'boom'); } /* si lanza a un tanque suena solo el golpe */ jolt(near(e.x, e.y, e.z) ** 3 * (e.kind === 'impact' ? .7 : .2)); if (e.by === p && e.direct) { hud.hit('hit'); if (e.kind !== 'impact') snd.play('hit'); } break;
      case 'hurt': if (e.kind === 'impact') a('smash'); tv(e.t).flash = opt.calm ? 0 : 1; if (e.dmg <= 0) break; /* impulso del soldado: empuja, no hiere */ if (me) { hurt = Math.min(opt.calm ? .25 : .8, hurt + .22 + e.dmg * .012); if (e.kind !== 'impact') snd.play('hurt'); } else if (e.by === p) hud.num(e.t, Math.max(1, Math.round(e.dmg)), e.kind === 'impact' ? '#ffd25e' : '#fff'); break;
      case 'bounce': fx.pad(e.t.x, e.s.y, e.t.z, e.s.style === 'launch' ? '#4fb0e8' : '#ff7f66'); V.world.kick(e.s); tv(e.t).sv += 4; a('bounce'); break;
      case 'bumper': V.world.kick(e.s); fx.ring(e.t.x, e.t.y, e.t.z, 3.5, '#ffffff'); a('bumper'); break;
      case 'land': tv(e.t).sv -= Math.min(6, e.v * .22); fx.dust(e.t.x, e.t.y - 1.2, e.t.z, Math.min(16, 4 + e.v * .5 | 0), 4 + e.v * .25, 1.1); a('land'); if (me) { cam.dv -= Math.min(3.4, e.v * .13); jolt(Math.min(.3, e.v * .010)); } break;
      case 'crash': fx.dust(e.t.x, e.t.y, e.t.z, 6, 7); a('crash'); break;
      case 'ram': fx.dust((e.a.x + e.b.x) / 2, e.a.y, (e.a.z + e.b.z) / 2, 9, 9); if (live) snd.play('crash', near(e.a.x, e.a.y, e.a.z)); break;
      case 'jump': fx.dust(e.t.x, e.t.y - 1.2, e.t.z, 7, 6); tv(e.t).sv += 3; a('jump'); break;
      case 'boost': fx.ring(e.t.x, e.t.y - 1, e.t.z, 3.5, '#ffffff', .35); fx.burst(12, e.t.x, e.t.y - 1.2, e.t.z, 9, { k: 1, s0: .8, s1: 2, l: .5, a: .85, color: '#ffffff', lift: -1.2, drag: 2.2 }); if (e.mega) { fx.burst(14, e.t.x, e.t.y - 1.3, e.t.z, 13, { k: 1, s0: 1, s1: 2.8, l: .8, a: .9, color: '#ffd873', lift: -1.6, drag: 2 }); a('mega'); } a('boost'); break;
      case 'pickup': { const c = CFG.power[e.k]; fx.collect(e.x, e.y, e.z, '#' + c.color.toString(16).padStart(6, '0')); a('coin'); if (e.k === 'giant') { a('grow'); fx.dust(e.t.x, e.t.y - 1, e.t.z, 14, 9, 1.3); tv(e.t).sv += 5; } if (me && live) career.add('powers'); if (me) hud.msg(c.msg, 2.2); break; }
      case 'freeze': fx.frost(e.t.x, e.t.y - e.t.r, e.t.z, CFG.power.freeze.radius); a('ice'); for (const o of e.hit) { tanks[o.id].sv += 3; if (o === p) { hud.msg('¡Te congelaron!', 2.4); snd.play('ice'); } else if (me) hud.num(o, '¡Hielo!', '#c9f1ff'); } break;
      case 'thaw': fx.shatter(e.t.x, e.t.y, e.t.z); tv(e.t).sv += 3; a('thaw'); break;
      case 'block': V.pow.hit(e.t.id, e.x, e.y, e.z); a('block'); if (e.by === p) hud.num(e.t, 'Escudo', '#bfe3ff'); break;
      case 'expire': if (me && live) snd.play(e.k === 'giant' ? 'shrink' : 'off'); if (e.k === 'freeze') break; if (e.k === 'giant') { fx.dust(e.t.x, e.t.y - 1, e.t.z, 8, 6); tv(e.t).sv -= 3; } else if (e.k === 'shield') fx.burst(8, e.t.x, e.t.y + .4, e.t.z, 7, { k: 1, drag: 2.4, s0: .5, s1: .1, l: .5, a: .8, color: '#cfe9ff' }); break;
      case 'saved': if (me && live) { hud.msg('¡Te salvaste!'); snd.play('saved'); } break;
      case 'count': if (live) { hud.big(e.n || (match.race ? '¡YA!' : match.soccer ? '¡A jugar!' : '¡A volar!'), e.n ? .95 : 1.1); snd.play(e.n ? 'count' : e.again ? 'ref' : 'go'); if (!e.n && !e.again) { snd.go(); if (match.soccer) snd.play('ref'); } } break;
      case 'sudden': if (live) hud.msg('Muerte súbita: los impactos empujan 50 % más', 3.5); break;
      case 'eject': V.squad.on('eject', e); fx.eject(e.s.x, e.s.y, e.s.z, e.s.color); a2(e.s, 'eject'); break;
      case 'ssuper': V.squad.on(e.type, e); fx.super(e.s.x, e.s.y - e.s.r, e.s.z); if (live && mine(e.s)) career.add('supers'); a2(e.s, 'super'); if (mine(e.s)) jolt(.4); break;
      case 'sjump': case 'sdouble': V.squad.on(e.type, e); fx.dust(e.s.x, e.s.y - e.s.r, e.s.z, 3, 3, .5); a2(e.s, e.type); break;
      case 'schute': V.squad.on(e.type, e); fx.chute(e.s.x, e.s.y + 1.8, e.s.z); a2(e.s, 'chute'); break;
      case 'sclose': a2(e.s, 'fold'); break;
      case 'sland': V.squad.on(e.type, e); fx.dust(e.s.x, e.s.y - e.s.r + .1, e.s.z, Math.min(9, 2 + e.v * .5 | 0), 2 + e.v * .2, .6); a2(e.s, 'sland', clamp(.35 + e.v * .05, 0, 1)); if (mine(e.s)) jolt(Math.min(.3, e.v * .014)); break;
      case 'sbounce': V.squad.on(e.type, e); if (e.pad) { V.world.kick(e.pad); fx.pad(e.s.x, e.pad.y ?? e.s.y - e.s.r, e.s.z, '#4fb0e8'); } else fx.dust(e.s.x, e.s.y - e.s.r, e.s.z, 4, 4, .6); a2(e.s, 'sboing'); break;
      case 'sfire': V.squad.on(e.type, e); fx.bazooka(e.m); a2(e.s, e.kind); if (mine(e.s)) jolt(.14); break;
      case 'sdie': V.squad.on(e.type, e); fx.burst(8, e.s.x, e.s.y, e.s.z, 6, { k: 1, s0: .6, s1: 1.8, l: .5, a: .9, color: '#ffffff', drag: 3 }); a2(e.s, 'sdie'); if (live) { hud.fell(e); if (me) { endT = 2.6; cam.hold = 1; jolt(.6); slow = opt.calm ? 0 : .7; cam.by = e.by && !e.by.alive && e.by.sol ? e.by.sol : e.by; } else if (e.by === p) { career.add('sols'); hud.hit('kill'); snd.play('kill'); hud.msg(`Soldado de ${e.t.name}, eliminado`); } } break;
      case 'kill': if (e.how === 'shot') { fx.wreck(e.t.x, e.t.y, e.t.z, e.t.color); a('wreck'); } if (live) { hud.feed(e); if (me && match.soccer) { jolt(.8); cam.by = match.ball; } else if (me && e.sol) { jolt(.8); slow = opt.calm ? 0 : .5; aim(false); hud.msg('¡Fuera del tanque! Un golpe y se acabó', 3.4); } else if (me) { endT = 1.9; jolt(.8); slow = opt.calm ? 0 : .6; cam.by = e.by; } else if (e.by === p) { career.add('kills'); if (e.how === 'fall') career.add('voids'); hud.hit('kill'); snd.play('kill'); hud.msg(e.how === 'fall' ? `${e.t.name} sin arnés` : `${e.t.name} fuera de servicio`); slow = opt.calm ? 0 : .35; } } break;
      // ---- Tank Soccer ----
      case 'kick': V.ball.kick(e.f); snd.c && live && snd.play('kickb', near(e.x, e.y, e.z) * (.5 + e.f * .5)); if (e.f > .8) fx.ring(e.x, e.y, e.z, 5, '#ffffff', .35); if (e.by === p) hud.hit('hit'); break;
      case 'ball': { const n = near(e.x, e.y, e.z) * Math.min(1, e.v / 26); if (e.k === 'barrera') { V.ball.wall(e.x, e.y, e.z, match.ball, e.v); if (live) snd.play('shield', n); } else if (e.k === 'poste') { V.ball.kick(.8); fx.burst(8, e.x, e.y, e.z, 9, { k: 1, s0: .4, s1: .1, l: .4, a: 1, color: '#ffffff', drag: 2 }); jolt(n * .3); if (live) snd.play('post', Math.max(.3, n)); } else { V.ball.kick(Math.min(1, e.v / 24) * .8); if (e.k === 'suelo') fx.dust(e.x, .3, e.z, Math.min(10, 3 + e.v * .3 | 0), 4 + e.v * .2, 1.2); if (live) snd.play('ballb', n); } break; }
      case 'goal': { const c = SOC.teams[e.team], C = CFG.soc[e.team], K = '#' + c.color.toString(16).padStart(6, '0'), s = e.team ? -1 : 1, G = [K, C, '#ffffff', '#ffd95a']; for (const z of [-13, 0, 13]) for (const q of G) fx.burst(V.q.lo ? 9 : 16, s * 63, z ? 5 : 12, z, 26, { k: 1, g: 11, drag: .9, s0: 1.25, s1: .8, l: 2.7, a: 1, color: q, lift: 1.4 }); fx.ring(e.x, 1, e.z, 16, K, .8); fx.ring(e.x, 2, e.z, 10, '#ffffff', .6);
        if (live) { if (e.by === p && e.team === p.team) career.add('goals'); const mine = e.team === p.team; hud.big(mine ? '¡GOOOL!' : 'Gol naranja', 2.4); $('big').style.color = mine ? '#ffffff' : C; hud.msg(e.by === p ? '¡Golazo tuyo!' : e.by ? 'Marca ' + e.by.name : 'En propia puerta', 3); snd.play(mine ? 'goal' : 'ooh'); jolt(.5); slow = opt.calm ? 0 : .7; for (const t of match.tanks) if (t.team === e.team && t.alive) tv(t).sv += 5; const b = $(e.team ? 's1' : 's0'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = 'goal 1.4s'; } break; }
      // ---- Cumbres Heladas ----
      case 'mist': if (!live) break; if (e.k === 'warn') { snd.play('siren'); hud.msg('Se acerca un banco de niebla…', 3); } else if (e.k === 'tick') snd.play('tick'); else if (e.k === 'on') { hud.big('¡NIEBLA!', 2); hud.msg('Faros encendidos: búscalos entre la niebla', 5); } else if (e.k === 'off') hud.msg('La niebla se levanta', 3); break;
      // ---- Cumbres Ardientes: ni aviso ni mensaje en pantalla, solo el chorro ----
      case 'geiser': { const g = e.v, n = near(g.x, g.y, g.z); V.world.lugar?.salta?.(g); fx.ring(g.x, g.y + .15, g.z, g.r * 2.6, '#fff4e6', .55); fx.burst(V.q.lo ? 6 : 13, g.x, g.y + .6, g.z, 12, { g: 22, drag: .5, s0: .42, s1: .10, l: 1.25, a: .95, k: 1, color: '#dffaf6', lift: 2.8 }); if (live) snd.play('geiser', n * n); if (n > .7) jolt((n - .7) * 1.1); break; }
      case 'vuela': tv(e.t).sv += 7; if (me) { jolt(.45); cam.dv += 2.2; if (live) snd.play('elevado'); } break;
      // ---- Archipiélago de Cristal ----
      case 'grieta': { const q = e.p, n = near(q.x, q.y, q.z); if (n < .12) break; if (live) snd.play('grieta', n * n * (.35 + e.n * .18)); if (e.n > 1) fx.burst(e.n * (V.q.lo ? 1 : 2), q.x + (Math.random() - .5) * 9, q.y + .1, q.z + (Math.random() - .5) * 9, 5, { g: 15, drag: .6, s0: .30, s1: .10, l: .7, a: .95, k: 1, color: e.n > 3 ? '#ff9fd6' : '#d8f6ff', lift: 1.9 }); break; }
      case 'desprende': { const q = e.p, n = near(q.x, q.y, q.z); V.tracks.borra(q.x, q.z, q.s.br); if (live) snd.play('desprende', n * n); for (let i = 0; i < (V.q.lo ? 6 : 14); i++) { const a = i / 14 * 6.283 * (V.q.lo ? 2.33 : 1), r = q.s.br * (.35 + Math.random() * .6); fx.add({ x: q.x + Math.cos(a) * r, y: q.y + .2, z: q.z + Math.sin(a) * r, vx: Math.cos(a) * 3, vy: 2 + Math.random() * 5, vz: Math.sin(a) * 3, g: 17, drag: .6, k: 1, s0: .28 + Math.random() * .4, s1: .1, l: 1 + Math.random() * .6, a: .95, color: ['#eafcff', '#9fe0ff', '#ffb8e2'][i % 3] }); } if (p && p.alive && p.placa === q) jolt(.35); break; }
      case 'crece': { const q = e.p; if (live) snd.play('crece', near(q.x, q.y, q.z) * .8); fx.ring(q.x, q.y - .4, q.z, q.s.br, '#a8ecff', 1.1); break; }
      // ---- La Granja ----
      case 'twister': if (e.k === 'out') { fx.ring(e.t.x, e.t.y, e.t.z, 7, '#ffffff', .5); fx.dust(e.t.x, e.t.y, e.t.z, 14, 12, 1.6); a('fling'); if (me) { hud.msg('¡Te sacaron del tornado!', 2.5); jolt(.8); } } if (!live) break;
        if (e.k === 'warn') { snd.play('siren'); hud.msg('El cielo se pone feo… prepárate para volar', 3); } else if (e.k === 'tick') snd.play('tick'); else if (e.k === 'on') { hud.big('¡TORNADO!', 2); snd.play('twister'); jolt(.9); hud.msg('Usa el IMPULSO para sacarlos del tornado', 5); } break;
      case 'kickoff': if (p) { if (match.kicks || match.goals[0] + match.goals[1]) wipe(); cam.by = null; if (p.alive) { cam.p.set(p.x, p.y, p.z); cam.yaw = p.input.yaw; cam.pitch = -.14; } $('big').style.color = ''; } break;
      case 'respawn': fx.ring(e.t.x, .3, e.t.z, 6, CFG.soc[e.t.team], .6); fx.burst(10, e.t.x, e.t.y, e.t.z, 8, { k: 1, drag: 2, s0: .8, s1: .2, l: .6, a: .9, color: CFG.soc[e.t.team], lift: 1.6 }); tv(e.t).reset(e.t); tv(e.t).sv += 6; if (me) { cam.by = null; cam.p.set(e.t.x, e.t.y, e.t.z); cam.yaw = e.t.yaw; cam.pitch = -.14; if (live) { snd.play('spawn'); hud.msg('¡De vuelta a la cancha!'); } } break;
      case 'clock': if (live) { if (e.n === 60) hud.msg('Último minuto', 2.5); else { snd.play('tick'); hud.big(e.n, .8); } } break;
      case 'golden': if (live) { hud.big('¡Gol de oro!', 2); hud.msg('El próximo gol gana', 4); snd.play('ref'); } break;
      case 'over': if (match.race) { if (live) { endT = 4.6; slow = opt.calm ? 0 : .5; } break; } if (live && match.soccer) { endT = 3.2; slow = opt.calm ? 0 : 1; if (!match.golden) hud.big('¡Final!', 2.4); snd.play('ref'); break; } if (live && e.winner === p) { endT = 2.2; slow = 1; } break;
      default: if (match.race) carrera.evento(e, tv);
    }
  }
  match.events.length = 0;
}
function control(dt) {
  if (match.race) return carrera.control(dt); if (match.foot) return combate.control(dt);
  const p = match.player, i = input.poll(dt), I = p.input, zs = 1 / (1 + cam.z); cam.yaw = wrap(cam.yaw + i.dyaw * zs); cam.pitch = clamp(cam.pitch + i.dpitch * zs, -.8, .55); const so = !p.alive && p.sol?.alive ? p.sol : null, A = so || p; if (!A.alive || match.state === 'over') { if (cam.aim) aim(false); if (!A.alive) return; } else if (i.aim) { aim(!cam.aim); snd.play('ui'); }
  if (so?.ghost) cam.yaw = wrap(cam.yaw + wrap(Math.atan2(so.ghost.x - so.x, so.ghost.z - so.z) - cam.yaw) * (1 - Math.exp(-2.6 * dt)));
  const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw); I.mx = fx * i.y - fz * i.x; I.mz = fz * i.y + fx * i.x; I.fire = i.fire; I.impact = i.impact; I.drift = i.drift; if (i.jump) I.jump = true;
  if (so) { const J = so.input; J.mx = I.mx; J.mz = I.mz; J.fire = i.fire; J.impact = i.impact; J.walk = i.drift; if (i.jump) J.jump = true; I.jump = false; if (i.super && !cam.im) J.super = true; if ((i.fire || i.impact) && !cam.fr && so.air < .08 && cam.tip < 3) { cam.tip++; hud.msg('Salta: la bazuca dispara en el aire', 1.8); } } cam.im = i.super; cam.fr = i.fire || i.impact;
  apunta(A, so, i, zs);
}
/** Punto de mira: rayo desde la cámara + ayuda suave de puntería. Lo usan Sky Wars, Tank Soccer y Tank Racing: el cañón va a donde mira la cruz. */
function apunta(A, so, i, zs) {
  const p = match.player, race = match.race, fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
  const C = V.cam.position, cp = Math.cos(cam.pitch), dx = fx * cp, dy = Math.sin(cam.pitch), dz = fz * cp, t0 = cam.d * (1 - cam.z) * .95; let t = t0 + match.world.ray(C.x + dx * t0, C.y + dy * t0, C.z + dz * t0, dx, dy, dz, 170), lock = null, bs = (input.touch || input.pad ? .085 : .028) * zs;
  const B = match.ball; if (B) { const ex = B.x - C.x, ey = B.y - C.y, ez = B.z - C.z, al = ex * dx + ey * dy + ez * dz, q2 = ex * ex + ey * ey + ez * ez - al * al, hit = al > t0 && q2 < B.r * B.r ? al - Math.sqrt(B.r * B.r - q2) : 0; if (hit && hit < t) t = hit; const L = Math.hypot(ex, ey, ez); if (i.impact && p.cdB <= 0 && al > t0 && Math.acos(clamp(al / L, -1, 1)) - B.r / L < bs * .8) { lock = B; bs = -1; } }
  for (const o of match.sols.length ? [...match.tanks, ...match.sols] : match.tanks) if (o !== p && o.t !== p && o.alive && (race ? match.expuesto(o) : !match.ally(o, p))) { const ex = o.x - C.x, ey = o.y + .3 - C.y, ez = o.z - C.z, L = Math.hypot(ex, ey, ez), al = ex * dx + ey * dy + ez * dz; if (al < t0 || L > (match.sight ?? 1e9) + 6) continue; /* la ayuda de mira no engancha a quien tapa la niebla */ const off = Math.max(0, Math.acos(clamp(al / L, -1, 1)) - (o.soldier ? .7 : 1.5) / L); if (off < bs && t > al - 4) { bs = off; lock = o; } }
  const c = race ? RACE.cohete : so ? i.impact && so.ch > 0 ? CFG.impact : CFG.rocket : i.impact && p.cdB <= 0 ? CFG.impact : CFG.shell; let ax = C.x + dx * t, ay = C.y + dy * t, az = C.z + dz * t; if (lock) { const h = Math.hypot(lock.x - A.x, lock.z - A.z), k = race ? alcanza(A, lock, c.speed) : h / c.speed * (input.touch ? .9 : .7); ax = lock.x + lock.vx * k; ay = lock.y + (lock.air > .2 ? lock.vy * k * .6 : 0); az = lock.z + lock.vz * k; }
  $('cross').classList.toggle('lock', !!lock); const hx = ax - A.x, hz = az - A.z, h = Math.hypot(hx, hz); if (h > (so ? .4 : 2)) { const J = A.input; J.yaw = Math.atan2(hx, hz); J.pitch = lob(h, ay - A.y - (so ? .35 : .75), c.speed, c.g); }
}
/** Segundos que tarda un proyectil en alcanzar a quien también corre: a 20 m/s la distancia al salir no basta. */
function alcanza(a, o, v) { let k = 0; for (let n = 0; n < 3; n++) k = Math.hypot(o.x + o.vx * k - a.x, o.z + o.vz * k - a.z) / v; return Math.min(k, 1.6); }
/** Metros que sube la cámara para que un modelo alto no tape lo que hay delante. */
const altura = () => { const I = V.fleet.info; return I ? clamp(I.alto - 3.1, 0, 1) * 1.05 : 0; };
function camera(dt) {
  const c = V.cam, p = match.player, A = actor(), so = A && A !== p ? A : null; let fov = 62; if (p) { const e = 1 - Math.exp(-3.2 * dt), al = so && so.air > .25 ? clamp((so.high - 3) / 16, 0, 1) : 0; cam.so += ((p.alive ? 0 : p.sol ? 1 : 0) - cam.so) * e; cam.ex += (al - cam.ex) * (1 - Math.exp(-2.4 * dt)); } const zt = cam.aim ? 1 : 0; cam.z += (zt - cam.z) * (1 - Math.exp(-11 * dt)); if (Math.abs(zt - cam.z) < .003) cam.z = zt;
  if (!p) { const a = T * .045 + .6; c.position.set(Math.cos(a) * 88, 26 + Math.sin(T * .1) * 5, Math.sin(a) * 88); w.set(-Math.sin(a) * 26 * (W > 700 ? 1 : 0), 1, Math.cos(a) * 26 * (W > 700 ? 1 : 0)); c.up.set(0, 1, 0); c.lookAt(w); fov = 56; }
  else if (match.race) fov = carrera.camara(dt, acc / CFG.step);
  else if (match.foot) fov = combate.fv = combate.camara(dt, acc / CFG.step);
  else {
    { const st = match.storm, up = A && A.held; if (st?.on) { // la cámara gira con el aire: los rivales quedan quietos en pantalla y es el mundo el que da vueltas
      const a = st.pa + (st.a - st.pa) * acc / CFG.step, d = cam.sa === null ? 0 : a - cam.sa; cam.sa = a; if (up) { const c = Math.cos(d), s = Math.sin(d), x = cam.p.x; cam.p.x = x * c + cam.p.z * s; cam.p.z = cam.p.z * c - x * s; cam.yaw = wrap(cam.yaw + d); if (A.lift > 0) { const e = 1 - Math.exp(-2.2 * dt); cam.yaw = wrap(cam.yaw + wrap(Math.atan2(-A.x, -A.z) - cam.yaw) * e); cam.pitch += (-.12 - cam.pitch) * e; } } } else cam.sa = null; cam.st += ((up ? 1 : 0) - cam.st) * (1 - Math.exp(-1.5 * dt)); }
    if (A || match.state !== 'over' && !(cam.by && cam.by.alive)) { const f = A ? 1 : 0; if (f) { w.set(A.px + (A.x - A.px) * acc / CFG.step, A.py + (A.y - A.py) * acc / CFG.step, A.pz + (A.z - A.pz) * acc / CFG.step); const e = 1 - Math.exp(-22 * dt); cam.p.x += (w.x - cam.p.x) * e; cam.p.z += (w.z - cam.p.z) * e; cam.p.y += (w.y - cam.p.y) * (1 - Math.exp(-(so ? 21 : 13) * dt)); } else cam.p.y += (Math.max(cam.p.y, -30) - cam.p.y) * dt; }
    else if ((cam.hold -= dt) > 0) { /* despedida del soldado */ } else { const b = cam.by && cam.by.alive ? cam.by : match.winner || p; cam.p.lerp(w.set(b.x, b.y, b.z), 1 - Math.exp(-3 * dt)); if (!A) { cam.yaw += dt * .25; cam.pitch += ((match.soccer ? -.34 : -.25) - cam.pitch) * dt; } }
    if (match.state === 'over' && A) { cam.yaw += dt * .5; cam.pitch += (-.2 - cam.pitch) * dt * 2; }
    const cp = Math.cos(cam.pitch), dx = Math.sin(cam.yaw) * cp, dy = Math.sin(cam.pitch), dz = Math.cos(cam.yaw) * cp; w.copy(cam.p);
    /* peso de cámara: se hunde un poco al caer y se ladea apenas en las curvas; el punto de mira no se mueve */
    { const h = Math.min(dt, .05) / 2, k = opt.calm ? 0 : 1; for (let i = 0; i < 2; i++) { cam.dv += (-cam.dip * 95 - cam.dv * 14) * h; cam.dip += cam.dv * h; } const lat = A && A.air < .3 ? A.vx * dz - A.vz * dx : 0; cam.rl += (clamp(lat * .0017, -.022, .022) * k * (1 - cam.z) - cam.rl) * (1 - Math.exp(-3.5 * dt)); w.y += clamp(cam.dip, -.45, .3) * k * (1 - cam.z); } const big = p.alive ? p.r - CFG.tank.r : 0; const spec = match.soccer && !p.alive ? 1 : 0; cam.al += ((p.alive ? altura() : 0) - cam.al) * (1 - Math.exp(-6 * dt)); let up = 3.3 + big * 2.6 + spec * 3 + cam.al * (p.alive ? p.r / CFG.tank.r : 1); cam.ch += ((so && so.chute ? 1 : 0) - cam.ch) * (1 - Math.exp(-4.5 * dt)); up += (1.62 + cam.ex * .7 + cam.ch * 1.75 - up) * cam.so; /* con el paracaídas abierto mira por encima de la tela */ if (cam.z > 0) up += (Math.min(up, Math.max(so ? .9 : 1.5, match.world.ray(w.x, w.y, w.z, 0, 1, 0, up + 1, .1) - .7)) - up) * cam.z; up += cam.st * 1.3 * (1 - cam.z); w.y += up; const far = cam.st * 5.5 * (1 - cam.so * .4) + 11 + big * 3 + spec * 12 + (5.1 + cam.ex * 3.2 + cam.ch * 1.6 - 11) * cam.so, want = Math.min(far, Math.max(2.5 - cam.so, match.world.ray(w.x, w.y, w.z, -dx, -dy, -dz, far + .7, .55) - .45)); cam.d += (want - cam.d) * (1 - Math.exp(-(want < cam.d ? 45 : 5) * dt));
    { const D = cam.d * (1 - cam.z); v.set(w.x - dx * D, w.y - dy * D, w.z - dz * D); } if (!opt.calm && cam.k < 1 && match.state === 'countdown') { cam.k = Math.min(1, cam.k + dt * .55); const e = 1 - (1 - cam.k) ** 3; v.x += (1 - e) * -dx * 45; v.y += (1 - e) * 34; v.z += (1 - e) * -dz * 45; }
    if (V.world.mar !== undefined && v.y < V.world.mar + 1.8) v.y = V.world.mar + 1.8; /* la cámara nunca se mete bajo el agua */ c.position.copy(v); c.lookAt(w.x + dx * 30, w.y + dy * 30, w.z + dz * 30); if (cam.rl) c.rotateZ(cam.rl); const Q = A || p, sp = Math.hypot(Q.vx, Q.vy, Q.vz); fov = (opt.calm ? 62 : 62 + clamp((sp - 12) * .4, 0, 9) * (1 - cam.st)) + cam.st * 5;
  }
  shake = Math.max(0, shake - dt * 2.4); if (shake) { const s = shake * shake / (1 + cam.z); c.rotateX(Math.sin(T * 38) * s * .009); c.rotateY(Math.sin(T * 31 + 1) * s * .009); c.rotateZ(Math.sin(T * 27) * s * .012); } // solo giro: así nunca atraviesa paredes
  const tgt = W / H < 1.2 ? fov + 14 : fov; if (Math.abs(cam.f - tgt) > .05) cam.f += (tgt - cam.f) * Math.min(1, dt * 6); c.zoom2 = 1 + cam.z; c.near2 = cam.z > .55 || !!match.foot && combate.cerca; const nf = 114.59156 * Math.atan(Math.tan(cam.f * .0087266463) / c.zoom2); if (Math.abs(c.fov - nf) > .01) { c.fov = nf; c.updateProjectionMatrix(); } c.updateMatrixWorld();
}
/** Un tanque cae al mar: columna de agua, espuma y chapuzón. */
function chapuzon(q) { const y = V.world.mar + .15, fx = V.fx; if (V.map === 'ardiente') { fx.ring(q.x, y + .3, q.z, 8, '#ffb43a', .8); for (const c of ['#ff7a1c', '#ffc23c', '#ff4a10']) fx.burst(V.q.lo ? 7 : 14, q.x, y + .5, q.z, 13, { g: 20, drag: .6, s0: 1.5, s1: .2, l: 1.1, a: 1, m: 1.7, color: c, lift: 2.4 }); fx.burst(6, q.x, y + 1, q.z, 5, { k: 1, drag: 1.6, s0: 2, s1: 6, l: 1.6, a: .55, color: '#5a3a44', lift: 2 }); fx.light(q.x, y + 2, q.z, '#ff7a20', 80); if (mode === 'play') snd.play('lavazo', near(q.x, y, q.z)); return; } fx.ring(q.x, y, q.z, 7, '#ffffff', .9); fx.ring(q.x, y, q.z, 4, '#c9f6f4', .6); for (const c of ['#ffffff', '#d5f7f6', '#8fe3e0']) fx.burst(V.q.lo ? 6 : 12, q.x, y + .4, q.z, 10, { k: 1, g: 20, drag: .7, s0: 1.1, s1: .3, l: 1.1, a: .95, color: c, lift: 2.6 }); if (mode === 'play') snd.play('splash', near(q.x, y, q.z)); }
/** Pisada del soldado: polvo leve y sonido suave. */
function wipe(ms = 420) { const o = $('wipe'); if (mode !== 'play' || window.__stop) return; o.style.transition = 'none'; o.style.opacity = 1; void o.offsetWidth; o.style.transition = `opacity ${ms}ms ease-out`; o.style.opacity = 0; }
function step(s, i, run, x, y, z) { if (V.fx.geo.instanceCount < V.fx.N * .5) V.fx.dust(x, y + .08, z, 1, 1, .3 + run * .25); if (mode === 'play') snd.play('sstep', near(x, y, z) * (s.main ? .75 : .3) * (.5 + run * .5)); }
function advance(dt) { // simulación + efectos, separado del dibujo para poder probarlo
  T += dt; const sdt = dt * (slow > 0 ? .35 : 1); slow = Math.max(0, slow - dt);
  if (mode === 'play') control(dt);
  if (!frozen()) { acc = Math.min(acc + sdt, .1); while (acc >= CFG.step) { match.step(); acc -= CFG.step; } }
  events(); if (!match.player && match.state === 'over' && (endT += dt) > 3) { endT = 0; newMatch(true); }
  if (mode === 'play' && endT > 0 && (endT -= dt) <= 0) { finish(); }
  V.fx.calm = opt.calm; const f = frozen() ? 0 : sdt; for (const t of tanks) { t.main = t.t === match.player; t.veil = t.main && cam.z > .3; t.calmo = opt.calm; t.update(f, acc / CFG.step, T); const q = t.t; if (match.race) carrera.estela(t, f); else if (q.alive && q.air < .05 && f) { const s = Math.hypot(q.vx, q.vz); const suelto = V.lawn && match.map.cover && s > 1 && match.map.cover(q.x, q.z) > .5; /* sobre arena o nieve salta polvo, no hierba */ if (V.lawn && !suelto && Math.random() < s * dt * (q.drift > 3 ? 2.2 : .35)) V.fx.clip(q.x - Math.sin(q.yaw) * 1.7 + (Math.random() - .5) * 3, q.y - q.r + .1, q.z - Math.cos(q.yaw) * 1.7 + (Math.random() - .5) * 3, q); if (Math.random() < s * dt * (q.drift > 3 ? 2.6 : .7) * (suelto ? 1.5 : V.lawn ? .45 : 1)) V.fx.dust(q.x - Math.sin(q.yaw) * 1.6 + (Math.random() - .5) * 2.4, q.y - q.r + .15, q.z - Math.cos(q.yaw) * 1.6 + (Math.random() - .5) * 2.4, 1, 1.5, q.drift > 3 ? .9 : .6); } if (V.world.mar !== undefined && q.alive) { const h = q.y - V.world.mar; if (t.sec > .3 && h <= .3) chapuzon(q); t.sec = h; } if (q.alive && q.air > .35 && f && Math.random() < dt * (q.held ? 7 : 40)) V.fx.add({ x: q.x, y: q.y, z: q.z, k: 1, s0: 1, s1: 2.2, l: .7, a: .3, color: '#fff' }); }
  for (const s of match.sols) s.main = s === (match.foot ? match.player : match.player?.sol); if (match.foot) V.squad && match.sols.forEach(s => V.squad.get(s)); hurt = Math.max(0, hurt - dt * 1.6); camera(dt); { const t = match.player && tanks[match.player.id]; V.squad.sube(t?.t.alive && t.main ? t : null); } V.squad.update(f, match, acc / CFG.step, V.cam, V.fx, step); V.flags.update(f, match.foot ? match.player ? [{ t: match.player.t }] : [] : tanks, V.squad, V.cam); V.fx.wounds(f, tanks, V.cam, V.q.id); V.fx.update(f, match, V.cam); V.world.update(T, match, f, V.cam); V.tracks.update(T, tanks); if (V.ball) V.ball.update(f, match.ball, acc / CFG.step, V.fx); V.pow.update(T, f, match, opt.calm, V.cam); V.sky.update(T, V.cam); V.snow?.update(T, V.cam); if (V.mist) { const k = match.mist?.k || 0; V.mist.update(T, k, tanks, V.cam); if (V.post.g) V.post.g.uniforms.ak.value = 1 - k; if (mode === 'play') snd.storm(k * .3, false); } if (V.storm) { if (V.post.g) V.post.g.uniforms.ak.value = 1 - (match.storm?.k || 0); if (V.storm.update(T, f, match, V.cam, opt.calm) && mode === 'play') snd.play('thunder'); if (mode === 'play') { const st = match.storm; snd.storm(st.k, st.on); if (st.on && !opt.calm && match.state === 'play') shake = Math.max(shake, .16); } }
  // Marca de aterrizaje: verde = tierra firme, rosa = rebotador
  const p = match.player, act = actor(), M = V.mark; M.visible = false; if (act && act !== p && act.air > .25 && !act.ghost && !act.held && mode === 'play') { const g = match.world.ground(act.x, act.z, act.y); if (g && act.y - g.y > 1.2) { M.visible = true; M.position.set(act.x, g.y + .12, act.z); M.scale.setScalar(.62 + Math.sin(T * 10) * .05); M.material.color.set('#ffffff'); } } else if (p && !match.race && !match.foot && p.alive && p.air > .18 && !p.held && !p.gone && mode === 'play') { let x = p.x, y = p.y - p.r, z = p.z, vy = p.vy; for (let i = 0; i < 70; i++) { x += p.vx * .05; z += p.vz * .05; vy -= CFG.gravity * .05; const n = y + vy * .05, g = vy < 0 && match.world.ground(x, z, y + .3); if (g && g.y >= n) { M.visible = true; M.position.set(x, g.y + .12, z); M.scale.setScalar(1 + Math.sin(T * 10) * .1); M.material.color.set(g.s.bounce ? '#ff8d74' : '#ffffff'); break; } y = n; if (y < -40) break; } }
  { const e = V.sky.eco = perf.eco, s = V.light.sun.shadow; if (V.world.lawn) V.world.lawn.eco = e; V.fx.eco = e; void s; } // con apuro: menos briznas, menos polvo y sin velo de nubes. Las sombras van siempre en todos los cuadros: saltarse uno sí y otro no daba un ritmo irregular
  // Sombras: el foco sigue a la acción, ajustado a la rejilla para que no parpadeen
  const F = p ? cam.p : v.set(V.cam.position.x * .55, 0, V.cam.position.z * .55); V.light.follow(F.x, F.z, cam.yaw, p ? 20 - cam.so * 12 : 0); V.light.contact(match);
  if (p && match.race) { hud.update(dt, match, V.cam, W, H, 1); carrera.hud(dt); carrera.motor(mode === 'play'); } else if (match.foot) { if (p) combate.hud(dt, W, H); snd.engine(0, false); } else if (p) { hud.update(dt, match, V.cam, W, H, V.cam.zoom2); snd.engine(clamp(Math.hypot(p.vx, p.vz) / 17, 0, 1), mode === 'play' && p.alive, p.air < .1 ? p.drift : 0); } else snd.engine(0, false);
}
function draw() { V.r.info.reset(); V.fleet.write(tanks, V.cam); const h = mode === 'play' ? Math.max(hurt * .5, match.foot ? sudor : 0) : 0; V.post.render(h, T); if (V.q.direct) { const k = Math.round(h * 20) / 20; if (k !== hk) { hk = k; $('hurt').style.opacity = k; $('hurt').hidden = !k; } } }
const carrera = new Carrera({ V: () => V, cam, snd, hud, opt, store, near, jolt, wipe, input: () => input, apunta, boca, altura });
let sudor = 0; const combate = new Combate({ V: () => V, cam, snd, hud, opt, store, career, near, jolt, wipe, input: () => input, herida: n => { hurt = Math.min(opt.calm ? .25 : .8, hurt + n); }, acaba: s => { if (match.player) endT = s; }, lento: s => { slow = s; }, sudor: n => { sudor = n; } });
let leave = 0;
function loop(now) {
  requestAnimationFrame(loop); perf.sample(now, mode !== 'play' && mode !== 'bench'); nav.pad(Math.min(.05, (now - last) / 1000 || .016));
  if (onArt() || !V || mode === 'load' || mode === 'cine' || mode === 'bench' && !bn || document.hidden || window.__stop) { last = now; perf.last = 0; if (V?.world && onArt() && mode !== 'benchr' && !window.__stop && now > leave) strip(); return; } leave = now + 20000; /* tras 20 s en el lobby se libera el mapa: la revancha inmediata no espera */
  // Batería y calor: 60 como tope (30 si no llega), 12 en pausa y 30 en el resultado
  const live = mode === 'play' || mode === 'bench'; if (live ? !perf.due(now) : now - last < (frozen() ? 80 : 30)) return;
  const raw = now - last; last = now; const dt = Math.min(.05, raw / 1000 || .016);
  if (live) { if (mode === 'play' && perf.govern(dt)) layout(); } else perf.last = 0; // cambiar el tamaño borra el lienzo: siempre antes de dibujar
  const t0 = performance.now(); if (mode === 'bench') benchStep(dt); advance(dt); draw(); if (live) perf.add(now, performance.now() - t0);
  if (opt.fps && live && now - shown > 500) { shown = now; const s = perf.stats(); $('fps').textContent = `${Math.round(s.fps)} FPS · CPU ${s.cpu.toFixed(1)} ms · peor ${s.worst.toFixed(0)} ms${perf.eco ? ' · eco ' + perf.eco : ''} · ${V.cv.width}×${V.cv.height} · ${V.q.name}`; }
}
// ---------- Prueba de rendimiento en el dispositivo real: 8 tanques, poderes y explosiones constantes ----------
let bn = null;
const raf = n => new Promise(r => { const A = []; let l = 0; const f = t => { if (l) A.push(t - l); l = t; A.length < n ? requestAnimationFrame(f) : r(A.sort((a, b) => a - b)[n >> 1]); }; requestAnimationFrame(f); });
function benchStep(dt) {
  const m = match, B = bn; B.t += dt; B.n++; m.tanks.forEach(t => { t.hp = t.max; if (!t.alive || t.y < -30) { t.alive = true; t.x = 60 * Math.cos(t.id); t.z = 60 * Math.sin(t.id); t.y = 3; t.vx = t.vy = t.vz = 0; } }); if (m.state === 'over') m.state = 'play';
  if ((B.e -= dt) < 0) { B.e = .33; const t = m.tanks[B.k++ % m.tanks.length]; m.explode({ kind: B.k % 3 ? 'shell' : 'impact', by: m.tanks[0], x: t.x + 1, y: t.y, z: t.z, vx: 0, vy: 0, vz: 5 }, null); if (B.k % 5 === 0) for (const k of ['shield', 'over']) m.tanks[B.k % 8][k] = 6; }
}
async function bench() {
  if (V.map !== campo) { newMatch(true, 'battle'); await rebuild(); }
  const was = !!match.player, free = opt.q === 'auto', ok = $('bnTxt'), msg = $('bnMsg'); bn = null; show('bench'); snd.relax(); msg.textContent = 'Midiendo la pantalla…'; $('bnEnd').hidden = true; const hz = 1000 / await raf(50), rows = []; let L = level();
  for (;;) {
    if (V.q.id !== L) { const keep = [opt.q, auto]; opt.q = String(L); await rebuild(); [opt.q, auto] = keep; } match = new (REGLAS[campo] || Match)({ map: campo, rivals: 7, demo: true, soldiers: false, difficulty: 'normal', countdown: 0 }); tanks.forEach(t => t.dispose()); tanks = match.tanks.map(t => { const o = new TankView(t, V.fleet); V.scene.add(o.g); return o; });
    bn = { t: 0, e: 0, k: 0, n: 0 }; perf.fresh(); perf.scale = 1; layout(); show('bench'); msg.textContent = `Probando gráficos en ${V.q.name}…`; await pause(2500); perf.reset(); await pause(6500); if (mode !== 'bench') return;
    const s = perf.stats(); rows.push({ ...s, name: V.q.name, L, px: V.cv.width + '×' + V.cv.height, calls: V.r.info.render.calls, tri: V.r.info.render.triangles }); if (!free || L === 0 || s.fps >= Math.min(60, hz) * .92) break; L--;
  }
  const top = rows[rows.length - 1]; if (free) { auto = L; if (rows.length > 1) lim = L + 1; else lim = 9; store.set('auto', auto); store.set('lim', lim); }
  const txt = rows.map(r => `${r.name}: ${r.fps.toFixed(0)} FPS (peor 5 %: ${r.low.toFixed(0)}) · CPU ${r.cpu.toFixed(1)} ms · ${r.px} · ${r.calls} dibujos · ${(r.tri / 1000).toFixed(0)} mil triángulos · tirones ${r.hitch}`), saver = hz < 40 ? `\nTu navegador solo entrega ${hz.toFixed(0)} cuadros por segundo. ¿Está activado el modo de bajo consumo? Con él, ningún juego web pasa de 30.` : '';
  bn.txt = `Pantalla: ${hz.toFixed(0)} Hz\n` + txt.join('\n') + (free ? `\nNivel elegido: ${top.name}` : '') + saver; ok.textContent = bn.txt; $('bnEnd').hidden = false; show('benchr'); bn.was = was;
}
function ui() {
  let back = 'menu'; input = new Input(stage, { requestPointerLock: () => V.cv.requestPointerLock(), }); Object.defineProperty(input, 'locked', { get: () => !!V && document.pointerLockElement === V.cv, set() {} }); nav = window.__nav = new Menu(input); let had = false; document.addEventListener('pointerlockchange', () => { const n = !!document.pointerLockElement; if (had && !n && mode === 'play') show('pause'); had = n; });
  const click = (id, f) => $(id).addEventListener('click', () => { snd.start(); snd.play('ui'); f(); });
  const seg = (id, key, f) => { const e = $(id), s = () => e.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.value === String(opt[key]))); e.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; snd.start(); snd.play('ui'); opt[key] = key === 'rivals' || key === 'rr' ? +b.value : b.value; store.set(key, b.value); s(); f?.(); }); s(); };
  const pick = g => { opt.game = g; body.dataset.game = g; };
  let tPrev = 0; lobby = new Lobby({ career, opt, previo: g => { clearTimeout(tPrev); if (RONDA[g]?.azar()) tPrev = setTimeout(() => carrete.trae(RONDA[g].L), 600); }, /* las fotos de sus mapas, listas antes de pulsar JUGAR */ V: () => V, base: () => match.tanks[0], rot: () => input.rot, size: () => [W, H], best: () => opt.best, calm: () => opt.calm, tap: () => { snd.start(); snd.play('ui'); }, play: (n, v) => snd.play(n, v), idle: () => mode === 'menu' || mode === 'modes', fair: (on, solo) => snd.fair(on, solo), fairLoad: () => snd.fairLoad(), clac: (t, r) => snd.clac(t, r), aparta: (k, s) => snd.aparta(k, s), quiet: on => { try { snd.dk.gain.setTargetAtTime(on ? 0 : 1, snd.c.currentTime, .12); } catch { /* sin audio todavía */ } }, pick, start: begin, setup: () => show('setup'), exit: () => { lobby.reset(); show('menu'); setTimeout(() => { if (mode === 'menu') cine?.warm(); }, 60); }, relayout: () => layout() }); click('lOpt', () => { back = 'modes'; show('opts'); });
  seg('diff', 'diff'); seg('map', 'map', () => { campo = rMapa.toca(); }); seg('est', 'est', () => { sede = rEst.toca(); }); seg('riv', 'rivals'); seg('cir', 'cir', () => { cir = rPista.toca(); }); seg('zon', 'zon', () => { zon = rZona.toca(); }); seg('rr', 'rr'); seg('qual', 'q', async () => { const m = mode; await rebuild(!!match.player); show(m); });
  body.dataset.game = opt.game; cine = new Cine({ V: () => V, snd, calm: () => opt.calm, show, pin, size: () => [W, H], nest: make => make ? lobby?.nest(V) : lobby?.N, base: () => match.tanks[0], menu: () => mode === 'menu', drawn: () => !!lobby?.drawn }); click('go', () => { const go = () => window.__stop && !window.__cine ? show('modes') : cine.play(); Promise.race([gente(career.d.look).catch(() => {}), pause(4000)]).then(go); }); click('start', () => begin()); click('sBack', () => { lobby.tab = 'modos'; show('modes'); }); click('exit', () => { show('bye'); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); setTimeout(() => mode === 'bye' && snd.c?.suspend(), 250); }); click('back', () => { snd.c?.resume(); show('menu'); }); click('opts', () => { back = 'menu'; show('opts'); }); click('opts2', () => show('opts')); click('optsOk', () => show(match.player ? 'pause' : back)); click('again', () => begin()); click('restart', () => begin(true)); click('bTest', bench); click('bnOk', () => { newMatch(true); show('opts'); }); click('bnCopy', async () => { let ok = false; try { await navigator.clipboard.writeText('Tank Arena\n' + bn.txt + '\n' + navigator.userAgent); ok = true; } catch {} $('bnCopy').textContent = ok ? '¡Copiado!' : 'Haz una captura'; setTimeout(() => $('bnCopy').textContent = 'Copiar', 1800); }); click('resume', () => show('play')); for (const id of ['toMenu', 'toMenu2']) click(id, menu); click('bPause', () => show('pause'));
  for (const [id, k] of [['vMus', 'vm'], ['vSfx', 'vs']]) {
    const e = $(id), set = (v, say) => { v = clamp(Math.round(v * 20) / 20, 0, 1); opt[k] = snd[k] = v; store.set(k, v); e.style.setProperty('--v', v * 100 + '%'); e.style.setProperty('--p', v); e.setAttribute('aria-valuenow', Math.round(v * 100)); e.querySelector('b').textContent = Math.round(v * 100); snd.vol(); if (say && k === 'vs') snd.play('shell'); };
    const at = ev => { const r = e.getBoundingClientRect(), rot = input.rot; return ((rot ? ev.clientY - r.top : ev.clientX - r.left) ) / ((rot ? r.height : r.width) - 44); }; let on = false;
    e.addEventListener('pointerdown', ev => { on = true; try { e.setPointerCapture(ev.pointerId); } catch {} snd.start(); set(at(ev)); }); e.addEventListener('pointermove', ev => on && set(at(ev))); for (const n of ['pointerup', 'pointercancel']) e.addEventListener(n, () => { if (on) set(opt[k], true); on = false; });
    e.addEventListener('keydown', ev => { const d = { ArrowRight: .05, ArrowUp: .05, ArrowLeft: -.05, ArrowDown: -.05 }[ev.code]; if (d) { ev.preventDefault(); snd.start(); set(opt[k] + d, true); } }); set(opt[k]);
  }
  { const s = () => $('calm').setAttribute('aria-checked', opt.calm); s(); click('calm', () => { opt.calm = !opt.calm; store.set('calm', opt.calm ? '1' : '0'); shake = hurt = 0; body.classList.toggle('calm', opt.calm); s(); }); }
  const fpsBtn = () => { $('bFps').setAttribute('aria-checked', opt.fps); store.set('fps', opt.fps ? '1' : '0'); if (!opt.fps) $('fps').textContent = ''; }; fpsBtn(); click('bFps', () => { opt.fps = !opt.fps; fpsBtn(); });
  input.onkey = c => { if (c === 'KeyR' && match.foot && mode === 'play') combate.recarga(); else if (c === 'KeyR' && ['play', 'result', 'pause'].includes(mode)) begin(mode !== 'result'); if ((c === 'KeyP' || c === 'Escape') && mode === 'play') show('pause'); else if (c === 'KeyP' && mode === 'pause') show('play'); if (c === 'F3') { opt.fps = !opt.fps; fpsBtn(); } };
  for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, () => snd.wake(), { capture: true, passive: true });
  snd.onrebuild = () => { if (mode === 'play') { snd.battle(); if (match.state !== 'countdown') snd.go(); } };
  $('bSnd').addEventListener('click', async () => { snd.start(); const o = $('sndTxt'); await pause(350); snd.play('shell'); const t = snd.c?.currentTime ?? 0; await pause(450); const run = snd.c?.state === 'running' && snd.c.currentTime > t; o.textContent = !snd.c ? 'Sin audio aquí' : !run ? 'Bloqueado: toca otra vez' : !opt.vs ? 'Sube los efectos' : `Audio activo · ${Object.keys(snd.smp).length} de 8`; });
  hud.onready = id => { if ((id === 'bImpact' || id === 'bFire') && mode === 'play') snd.play('ready'); if (id === 'bSuper' && mode === 'play') snd.play('sready', .9); }; document.addEventListener('visibilitychange', () => { if (document.hidden) { career.flush(); if (mode === 'play') show('pause'); snd.c?.suspend(); } else snd.c?.resume(); }); addEventListener('resize', () => { layout(); if (lobby.on || body.dataset.isle === '1') lobby.resize(); else if (V?.world && mode !== 'load' && !onArt()) draw(); });
}
const say = async (t, p) => { $('lt').textContent = t; $('lb').style.width = p + '%'; carrete.paso(p); await pause(20); };
/** Dibuja una vez, con la barra de carga puesta, TODO lo que puede aparecer en la partida: explosiones, escudos, hielo, soldado, paracaídas, bandera, bufanda…
 *  La GPU prepara cada combinación de programa y formato la primera vez que la usa; si eso pasa jugando, es un tirón. */
function warm() {
  const R = [], keep = (o, k, v) => { if (o[k] !== v) { R.push([o, k, o[k]]); o[k] = v; } }; V.fleet.write(tanks, V.cam);
  V.scene.traverse(o => { keep(o, 'visible', true); keep(o, 'frustumCulled', false); keep(o, 'warm', 1); const g = o.geometry; if (!g) return; if (!g.attributes.position) { o.visible = false; return; } if (o.isInstancedMesh) keep(o, 'count', Math.max(1, o.count)); else if (g.isInstancedBufferGeometry) keep(g, 'instanceCount', Math.max(1, g.instanceCount)); if (g.drawRange.count === 0) { const d = g.drawRange; keep(d, 'count', 3); } });
  for (let i = 0; i < 2; i++) { V.r.info.reset(); V.post.render(0, T); } for (let i = R.length; i--;) { const [o, k, v] = R[i]; o[k] = v; } V.pow.m = null; draw();
}
async function boot() {
  try { await say('Calculando rutas de escape', 8); newMatch(true); ui(); layout(); await buildView(say, false); await say('Listo', 100); menu(); requestAnimationFrame(loop); }
  catch (e) { console.error(e); $('lt').textContent = 'No pude arrancar los gráficos 3D en este navegador. Prueba con otro o actualízalo.'; }
}
// Gancho para pruebas automáticas
window.__snd = snd; window.__cineObj = () => cine; window.__lobby = () => lobby; window.__game = { get match() { return match; }, get V() { return V; }, cam, advance, draw, play, opt, strip, pin, load: () => rebuild(), get mode() { return mode; }, input: () => input };
boot();
