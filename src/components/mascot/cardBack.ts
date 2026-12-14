// El dorso de las cartas: un solo dibujo para la carta 3D de la mano (cards.ts) y la de la página (Path.astro),
// así al soltarla es la misma carta, solo que más grande. Sin three.js: la página también lo usa al compilar.
// Colores: ROPA.dorso y ROPA.rombos (look.ts).

/** Medidas en fracciones del ancho de la carta (menos ratio) */
export const BACK = {
  ratio: 1.4,  // alto / ancho (5:7)
  r: 0.055,    // radio de las esquinas de la carta
  m: 0.07,     // margen de papel alrededor del campo oscuro
  rf: 0.035,   // radio de las esquinas del campo
  line: 0.022, // grosor del enrejado en rombos
  step: 0.16,  // separación del enrejado
  seal: 0.23,  // radio del sello (su aro de tinta)
  rim: 0.035,  // papel alrededor del aro
  ring: 0.03,  // grosor del aro
  font: 0.19,  // tamaño de las iniciales
};

/** Líneas del enrejado (a 45°, en las dos direcciones) de una carta de w × h: [x1, y1, x2, y2] */
export function lattice(w: number, h: number) {
  const out: [number, number, number, number][] = [];
  for (let k = -h; k < w + h; k += BACK.step * w) out.push([k, 0, k + h, h], [k, h, k + h, 0]);
  return out;
}
