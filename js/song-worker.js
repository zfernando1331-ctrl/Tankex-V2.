// Compone la canción del menú y la moneda en un hilo aparte: son cerca de 5 millones de muestras y, hechas en el hilo del juego, daban tirones de hasta 220 ms.
import { renderSong, coinData } from './music.js';
onmessage = async e => { const c = coinData(e.data.rate); postMessage({ coin: c }, [c.buffer]); const s = await renderSong(); postMessage({ song: s }, [s.L.buffer, s.R.buffer]); close(); };
