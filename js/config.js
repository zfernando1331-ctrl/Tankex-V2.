// Todos los números que definen cómo se SIENTE el juego. Cambia aquí primero.
export const CFG = {
  step: 1 / 120,
  gravity: 24,
  maxSpeed: 72,
  killY: -58,
  tank: {
    r: 1.4, hp: 100, speed: 17, accel: 32, brake: 24, turn: 3.3, driftTurn: 4.8,
    grip: 9, driftGrip: 1.5, stunGrip: 0.9, airAccel: 17, airSpeed: 19,
    iceGrip: 2.6, iceAccel: 0.72, iceBrake: 0.42, // hielo: resbala un poco, sin perder el mando
    jump: 11.5, boostUp: 15, boostSide: 9, boostCd: 6,
  },
  shell:  { speed: 95, g: 5, dmg: 7, splash: 2.8, radius: 2.6, knock: 3.5, cd: 0.55, life: 3 },
  impact: { speed: 62, g: 9, dmg: 6, radius: 6.5, knockH: 25, knockV: 14, cd: 4.5, life: 4, self: 0.62 },
  ram: { min: 13, dmg: 0.9 },
  // Soldado de emergencia: un solo impacto lo elimina. Alturas: salto 2,3 m · doble +2 m · supersalto ~32 m
  soldier: { r: .42, body: .62, speed: 8.6, accel: 62, airAccel: 26, airSpeed: 9.5, glide: 11, jump: 10.6, double: 10.2, super: 39.5, superCd: 7, charges: 2, chargeCd: .6, /* impulso: el proyectil de CFG.impact sin daño, dos por vuelo */ eject: 27, fallTop: 13, sink: 6.6, open: 4.5, step: .95, splash: .42, crush: 5.5, safe: 1.3, killY: -52 },
  rocket: { speed: 54, g: 3, dmg: 10, radius: 3.4, knock: 6, cd: .85, life: 3 }, // disparo normal del soldado
  creditTime: 8,
  suddenDeath: 150,
  // La Granja. `at` = instante del tornado: el segundo 16 del reloj. Todos giran juntos como un sólido, así que entre ellos se apunta igual que en tierra firme
  mist: { warn: 15, at: 20, end: 60, rise: 3.5, fade: 6, sight: 30 }, // Cumbres Heladas: aviso, llegada, final, segundos que tarda en cerrarse y en abrirse, y metros que se ven
  storm: { warn: 7, at: 15, lift: 3, spin: .4, y: 27, ring: 17.5, edge: 38, tight: 28, shrink: .24, soft: 6.5, fling: 1.05, shell: .22, powers: 4 },
  // Cumbres Ardientes. `up` = impulso del chorro (sube unos 37 m) · `wait` = segundos entre estallidos · `racha` = cada cuánto revientan varios a la vez
  geiser: { up: 42, r: 1.3, top: 13, time: 1.8, rest: 3.4, wait: [.9, 2.3], first: 3, racha: [12, 19], varios: [6, 10], near: .8, again: 4, sol: 34 },
  // Archipiélago de Cristal. Una placa sana aguanta `peso` s con un tanque encima; una falla natural la rompe en `falla` s
  placas: { peso: 8.5, falla: 5.2, cura: 26, wait: [2.6, 4.6], first: 6, impacto: .24, bala: .035, vuelve: [9, 13], crece: 1.5, max: .42, near: .55 },
  // Poderes. `bag` es la baraja: cuántas veces sale cada uno por ronda.
  power: {
    slots: 8, wait: [10, 16], apart: 24, bag: { heal: 2, shield: 1, mega: 2, over: 2, giant: 1, freeze: 1 },
    heal:   { name: 'Botiquín',       color: 0x4cbf6b, msg: 'Salud al 100 %' },
    shield: { name: 'Escudo',         color: 0x3f9be8, time: 15, msg: 'Escudo: nada te hace daño' },
    mega:   { name: 'Megasalto',      color: 0xffc531, time: 18, up: 27, side: 12, cd: 2.2, msg: 'Megasalto: salta otra vez en el aire' },
    over:   { name: 'Superimpulso',   color: 0xff7a3c, time: 12, h: 1.7, v: 1.25, cd: 0.6, msg: 'Superimpulso: mándalos lejísimos' },
    giant:  { name: 'Tanque gigante', color: 0x9a6be0, time: 10, r: 1.9, scale: 1.5, hp: 2, dmg: 1.6, weight: 0.45, msg: '¡Tanque gigante!' },
    freeze: { name: 'Congelamiento',  color: 0x2fbfe3, time: 7, radius: 32, rest: 3, msg: '¡Rivales congelados!' },
  },
  soc: ['#7cbcff', '#ffb066'], // estela del balón por equipo
  score: { hit: 10, impact: 25, kill: 100, ringOut: 200, save: 50, soldier: 50, win: 500 },
  difficulty: {
    facil:   { label: 'Fácil',   err: 0.085, react: 0.75, fire: 2.6, save: 0.45, turret: 2.6, focus: 0.5 },
    normal:  { label: 'Normal',  err: 0.045, react: 0.42, fire: 1.9, save: 0.7,  turret: 3.8, focus: 0.9 },
    dificil: { label: 'Difícil', err: 0.018, react: 0.2,  fire: 1.4, save: 0.92, turret: 5.5, focus: 1.3 },
  },
};
export const ROSTER = [
  { name: 'Tú',            color: 0x1fab9f },
  { name: 'Cortocircuito', color: 0xe8574a },
  { name: 'Don Voltio',    color: 0x4a90e2 },
  { name: 'Chispas',       color: 0xf7c543 },
  { name: 'La Tuerca',     color: 0xff8a3c },
  { name: 'Fusible',       color: 0xf08bb4 },
  { name: 'Amperio',       color: 0x9a7fdb },
  { name: 'Mufa Loca',     color: 0xf3ecdc },
];
