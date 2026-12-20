// Tiempos del reparto de cartas (trayectoria), compartidos entre la mascota y la página (scripts/cards.ts).
//
// Todo va con el scroll: la página lleva un número q (la carta de arriba del tapete, con decimales) y la carta k se
// lanza mientras q va de k - 1 a k. Ese tramo es el avance p (0 → 1) de su lanzamiento:
//   0 → COCK         coge impulso junto al hombro
//   COCK → RELEASE   estira el brazo de golpe y la suelta: desde ahí vuela la carta de la página
//   RELEASE → FOLLOW acompaña el gesto con la mano abierta
//   FOLLOW → BACK    vuelve a su postura; mientras, encoge la del abanico (TAKE) y le crece otra en la mano (GROW)
//   BACK → 1         quieta; la carta lanzada llega al tapete justo en p = 1

import { clamp01 } from '../../lib/math';

export const THROW = {
  COCK: 0.16,
  RELEASE: 0.3,
  FOLLOW: 0.42,
  BACK: 0.78,
  TAKE: [0.5, 0.7] as const,
  GROW: [0.55, 0.8] as const,
};

/** Estado del reparto en q (de -1 a total - 1): j = la carta de la mano (o la que lanza) · p = su avance */
export function dealAt(q: number, total: number) {
  const j = Math.floor(q + 1 + 1e-6);
  const p = clamp01(q + 1 - j);
  return { j, p, done: j >= total };
}
