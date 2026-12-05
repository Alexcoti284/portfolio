// ─────────────────────────────────────────────────────────────
//  El dorso de las cartas de la trayectoria: UN solo dibujo para la carta 3D de la mano de la mascota
//  (cards.ts, pintado en un lienzo) y para la de la página (Path.astro, en SVG). Las dos pasan por el mismo
//  dithering (la de la mascota en su render; la de la página con el filtro de puntos de DitherDefs), así que
//  cuando la carta sale de la mano es la misma, solo que más grande.
//  Medidas en fracciones del ancho de la carta. Colores: ROPA.dorso y ROPA.rombos (look.ts).
//  Sin three.js: lo usa también la página al compilar.
// ─────────────────────────────────────────────────────────────
export const BACK = {
  ratio: 1.4,  // alto / ancho (5:7)
  r: 0.055,    // radio de las esquinas de la carta
  m: 0.07,     // margen de papel alrededor del campo oscuro
  rf: 0.035,   // radio de las esquinas del campo
  line: 0.022, // grosor del enrejado en rombos
  step: 0.16,  // separación del enrejado (líneas a 45°, en las dos direcciones)
  seal: 0.23,  // radio del sello (su aro de tinta)
  rim: 0.035,  // papel alrededor del aro
  ring: 0.03,  // grosor del aro
  font: 0.19,  // tamaño de las iniciales
};

/** Las líneas del enrejado en una carta de w × h: [x1, y1, x2, y2] (se recortan por el campo al pintarlas) */
export function lattice(w: number, h: number) {
  const out: [number, number, number, number][] = [];
  for (let k = -h; k < w + h; k += BACK.step * w) out.push([k, 0, k + h, h], [k, h, k + h, 0]);
  return out;
}
