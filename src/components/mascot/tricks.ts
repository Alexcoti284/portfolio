// Trucos de la mascota (menú del triple clic): cuáles hay y cuánto dura cada uno.
// Sin three.js, para que el guía lo use sin cargarlo. Nombres y frases: content.ts → tricks.

/** En el orden del menú, que se lee por columnas (4 filas × 3 columnas) */
export const TRICK_NAMES = [
  'dance', 'fly', 'peekaboo', 'sneeze',
  'punch', 'vanish', 'pose', 'sulk',
  'panic', 'hiccup', 'dizzy',
] as const;

export type Trick = (typeof TRICK_NAMES)[number];

/** dur = lo que dura (s) · lines = en qué segundo sale cada una de sus frases */
export const TRICK_TIME: Record<Trick, { dur: number; lines: number[] }> = {
  dance: { dur: 5.8, lines: [0] },
  fly: { dur: 3.6, lines: [0] },
  peekaboo: { dur: 3.6, lines: [1.65] },   // al salir de su escondite
  sneeze: { dur: 3, lines: [0, 1.45] },
  punch: { dur: 0, lines: [0] },           // sin fin: dura hasta que haces clic fuera
  vanish: { dur: 3.4, lines: [0] },
  pose: { dur: 2.6, lines: [0] },
  sulk: { dur: 4.6, lines: [0, 3.1] },     // la segunda, cuando se le pasa
  panic: { dur: 3.2, lines: [0] },
  hiccup: { dur: 3.4, lines: [0] },
  dizzy: { dur: 3.8, lines: [0] },
};
