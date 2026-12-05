// ─────────────────────────────────────────────────────────────
//  Los tiempos del reparto de cartas (trayectoria), compartidos entre la mascota (Mascot.ts / motion.ts)
//  y la página (scripts/page.ts → cards()). Sin imports: lo usan los dos lados.
//
//  Todo va con el scroll: page.ts lleva un número q (la carta de arriba del tapete, con decimales) y la
//  carta k se lanza mientras q va de k - 1 a k. Ese tramo es el AVANCE del lanzamiento, p (0 → 1):
//    0 → COCK      coge impulso: recoge el brazo junto al hombro, con la carta echada hacia atrás
//    COCK → RELEASE estira el brazo de golpe hacia las cartas y la SUELTA: desde aquí vuela por la página
//    RELEASE → FOLLOW acompaña el gesto hacia arriba, con la mano abierta
//    FOLLOW → BACK  vuelve a su postura; mientras, la carta de delante del abanico encoge (TAKE) y en la
//                   mano le crece la siguiente (GROW), como el guante de boxeo: de nada a mucho y al revés
//    BACK → 1       quieta, con la siguiente en la mano; la carta lanzada cae en el tapete justo en p = 1
// ─────────────────────────────────────────────────────────────
export const THROW = {
  COCK: 0.16,
  RELEASE: 0.3,
  FOLLOW: 0.42,
  BACK: 0.78,
  TAKE: [0.5, 0.7] as const,
  GROW: [0.55, 0.8] as const,
};

/** El estado del reparto para una posición q (de -1 a total - 1) del tapete:
 *  j = la carta que va en la mano o que está lanzando · p = el avance de su lanzamiento */
export function dealAt(q: number, total: number) {
  const j = Math.floor(q + 1 + 1e-6);
  const p = Math.min(1, Math.max(0, q + 1 - j));
  return { j, p, done: j >= total };
}
