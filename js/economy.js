// Economía de Tank Arena: todo lo que se puede ajustar sin tocar código está aquí.
// Los Tankos y los cosméticos son recompensas virtuales del juego: no se transfieren, no se canjean por dinero y no dan ninguna ventaja en combate.
export const ECON = {
  /** Tienda encendida: los cosméticos con precio se desbloquean con Tankos. Apagada, todo vuelve a estar libre. */
  shop: true,
  /** Tankos con los que empieza un perfil nuevo. */
  start: 350,
  /** Tankos por partida terminada. `max` es el tope de una sola partida. */
  earn: { match: 10, kill: 3, goal: 8, win: 25, max: 90 },
  /** Misiones y desafíos: Tankos = experiencia del premio × factor, redondeado a 5. */
  missions: { daily: .5, long: .6 },
  /** Precios: `scale` multiplica todos; `set` fija uno concreto por su clave (lista + número, p. ej. { hat3: 120, cap1: 90 }). */
  price: { scale: 1, set: {} },
  /** Rareza de los cosméticos que no la traen (los del tanque): según su precio, a partir de [normal, buena, épica, legendaria]. */
  rarity: [0, 70, 110, 160],
  wheel: {
    /** Videos recompensados por día. */
    ads: 3,
    /** Posibilidades, en %. Deben sumar 100. `r` = rareza de la skin (0 normal · 1 buena · 2 épica · 3 legendaria). */
    odds: [
      { id: 'none', p: 50, n: 'Sin premio' },
      { id: 'again', p: 20, n: 'Otro giro gratis' },
      { id: 'skin', r: 0, p: 20, n: 'Skin normal' },
      { id: 'skin', r: 1, p: 7, n: 'Skin buena' },
      { id: 'skin', r: 2, p: 2, n: 'Skin épica' },
      { id: 'skin', r: 3, p: 1, n: 'Skin legendaria' },
    ],
    /** Compensación en Tankos si la skin que sale ya es tuya, por rareza. */
    dupe: [30, 60, 150, 400],
  },
  ads: {
    /** 'sim' = anuncio simulado para desarrollo (no genera ingresos). 'admob' = puente nativo, cuando exista la app de Android/iOS. */
    provider: 'sim',
    /** Duración del anuncio simulado y espera máxima de cualquier anuncio, en segundos. */
    seconds: 6, timeout: 60,
    /** Dirección del servidor que confirmará cada recompensa (verificación de servidor de AdMob). Vacía = se confía en el dispositivo, solo válido sin cuentas. */
    verify: '',
  },
};
{ const s = ECON.wheel.odds.reduce((a, o) => a + o.p, 0); if (Math.abs(s - 100) > 1e-6) console.warn('Ruleta: las posibilidades suman ' + s + ' y deben sumar 100'); }
