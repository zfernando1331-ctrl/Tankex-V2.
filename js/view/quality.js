// Los cuatro niveles gráficos en un solo sitio.
//  pr = densidad máxima de píxeles · dyn = mapa de sombra de los tanques (0 = sombra pintada en el suelo) · taps = lecturas por sombra
//  blades = briznas por parche junto a la cámara (0 = solo textura) · lawnR = radio en metros · tracks = huellas vivas · wear = cantos gastados
//  direct = dibuja directo a pantalla (sin búfer intermedio) · lite = luces baratas en el escenario · lo = menos divisiones en los cantos
export const LEVELS = [
  { id: 0, name: 'Bajo',  tier: 0, direct: true,  lite: true,  lo: true,  aa: false, pr: 1.1,  dyn: 0,    S: 30, fix: 2048, taps: 4, puffs: 14, seas: 1, parts: 300, blades: 0, lawnR: 0, tracks: 48, wear: false },
  { id: 1, name: 'Medio', tier: 1, direct: true,  lite: true,  lo: true,  aa: true,  pr: 1.3,  dyn: 1024, S: 34, fix: 2048, taps: 4, puffs: 24, seas: 1, parts: 550, blades: 90, lawnR: 15, tracks: 110, wear: true },
  { id: 2, name: 'Alto',  tier: 1, direct: true,  lite: true,  lo: false, aa: true,  pr: 1.8,  dyn: 1024, S: 38, fix: 2048, taps: 9, puffs: 38, seas: 2, parts: 800, blades: 140, lawnR: 20, tracks: 200, wear: true },
  { id: 3, name: 'Ultra', tier: 2, direct: false, lite: false, lo: false, aa: false, pr: 2,    dyn: 2048, S: 42, fix: 4096, taps: 9, puffs: 52, seas: 2, parts: 1500, blades: 260, lawnR: 28, tracks: 320, wear: true },
];
const WEAK = /Mali-(4|T|G31|G51|G52|G57)|Adreno \(TM\) ([345]\d\d|6[01]\d)|PowerVR|IMG|SwiftShader|llvmpipe|VideoCore/i, STRONG = /Adreno \(TM\) (6[5-9]\d|[78]\d\d)|Mali-G(7[7-9]|[67]\d\d)|Immortalis|Xclipse/i;
function card() { try { const g = document.createElement('canvas').getContext('webgl'), e = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return n; } catch { return ''; } }
/** Primera estimación por dispositivo; luego manda lo que se mida jugando. */
export function guess(coarse) {
  const n = navigator, cores = n.hardwareConcurrency || 4, mem = n.deviceMemory || 0, ios = /iPhone|iPad|iPod/.test(n.userAgent) || n.platform === 'MacIntel' && n.maxTouchPoints > 1;
  if (!coarse) return cores >= 8 ? 3 : 2; if (ios) return cores >= 6 ? 2 : 1; const gpu = card();
  // En Android manda la GPU: hay teléfonos económicos con 8 núcleos y 4 GB cuya gráfica no puede con más
  if (mem && mem <= 3 || cores <= 4 || WEAK.test(gpu)) return 0; return STRONG.test(gpu) && (!mem || mem >= 6) ? 2 : 1;
}
