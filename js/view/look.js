// Aspecto de cada arena: la misma dirección de arte de la isla (sol cálido, sombras que rellena el azul del cielo, rebote verde dorado del suelo
// y un aire limpio que da distancia sin velar los colores), con el carácter de cada lugar. Son solo colores de luz, cielo y bruma: no cuesta nada por cuadro.
export const LOOKS = {
  '': { sky: 'tarde', sun: '#ffe0b0', si: 5.55, cielo: '#9cc4ff', suelo: '#c6c478', hi: 1.26, fog: '#bfdcf8', fd: .0024 }, // La Rosquilla
  temple: { sky: 'tarde', sun: '#ffdca6', si: 5.60, cielo: '#9cc2ff', suelo: '#d2c080', hi: 1.24, fog: '#c4dcf4', fd: .0024 }, // piedra dorada
  farm: { sky: 'tarde', sun: '#ffdea8', si: 5.60, cielo: '#9cc4ff', suelo: '#c8c074', hi: 1.26, fog: '#bfdcf8', fd: .0024 },
  pitch: { sky: 'tarde', sun: '#ffe6c0', si: 5.35, cielo: '#a6caff', suelo: '#bcc884', hi: 1.32, fog: '#c2def8', fd: .0022 }, // estadio: más luz, menos contraste
  peaks: { sky: 'frio', sun: '#fff3e0', si: 5.20, cielo: '#a0c0ff', suelo: '#e4ebf8', hi: 1.26, fog: '#d6e6f8', fd: .0028 }, // sol limpio sobre la nieve y sombras azules
};
LOOKS.costa = { sky: 'tropico', sun: '#ffe3b0', si: 5.55, cielo: '#a2d2ff', suelo: '#ecd49a', hi: 1.32, fog: '#aedcf2', fd: .00125 }; // sol alto de playa: la arena devuelve luz dorada a las sombras
LOOKS.cumbre = { sky: 'alpino', sun: '#ffeccc', si: 5.35, cielo: '#a2c4ff', suelo: '#dfe8f8', hi: 1.24, fog: '#b9d6f6', fd: .00118 }; // sombras azules y montañas que se alejan en capas
LOOKS.ardiente = { sky: 'ocaso', sun: '#ffc48c', si: 5.60, cielo: '#b4a4ff', suelo: '#ff9c62', hi: 1.42, fog: '#d88a80', fd: .00085 }; // atardecer encendido: la lava devuelve luz naranja por debajo
LOOKS.cristal = { sky: 'aurora', sun: '#fff0d8', si: 5.40, cielo: '#a6baff', suelo: '#c4d2ff', hi: 1.34, fog: '#ccd8fb', fd: .0018 }; // luz limpia y sombras añil
LOOKS.villa = { sky: 'tarde', sun: '#ffdfae', si: 5.60, cielo: '#a4c8ff', suelo: '#d4c48c', hi: 1.40, fog: '#c4dcf4', fd: .0022 }; // tarde de pueblo: sol cálido y sombras claras, para que dentro de las casas se vea bien
LOOKS.fortaleza = { sky: 'aurora', sun: '#ffe9c8', si: 5.45, cielo: '#aab4ff', suelo: '#cfc8ff', hi: 1.38, fog: '#d3d0f6', fd: .0021 }; // valle de cuarzo: sol de tarde y sombras violeta
export const lookOf = map => LOOKS[map.theme || ''] || LOOKS[''];
