// Catálogo de trucos de la mascota (menú del triple clic).
// Va aparte de Mascot.ts para que el guía lo pueda usar sin cargar three.js.
// Los textos (nombre y frases) están en content.ts → tricks, en los 3 idiomas.

// Orden del menú: se lee por columnas (4 filas × 3 columnas)
export const TRICK_NAMES = [
  'dance', 'fly', 'peekaboo', 'sneeze',
  'punch', 'vanish', 'pose', 'sulk',
  'panic', 'hiccup', 'dizzy',
] as const;
export type Trick = (typeof TRICK_NAMES)[number];

// dur: lo que dura (s) · lines: en qué segundo sale cada frase (tantas como frases tenga en content.ts)
export const TRICK_TIME: Record<Trick, { dur: number; lines: number[] }> = {
  dance: { dur: 5.8, lines: [0] },
  fly: { dur: 3.6, lines: [0] },
  peekaboo: { dur: 3.6, lines: [1.65] }, // la frase, justo al salir (motion.ts)
  sneeze: { dur: 3, lines: [0, 1.45] },
  punch: { dur: 0, lines: [0] }, // saco de boxeo: sin fin, hasta que haces clic fuera de la mascota (Guide.tsx)
  vanish: { dur: 3.4, lines: [0] },
  pose: { dur: 2.6, lines: [0] },
  sulk: { dur: 4.6, lines: [0, 3.1] },    // la segunda, cuando se le pasa
  panic: { dur: 3.2, lines: [0] },
  hiccup: { dur: 3.4, lines: [0] },
  dizzy: { dur: 3.8, lines: [0] },
};

// Movimientos que no salen en el menú (sin frases), con lo que duran (s): tirarse al agua desde el contacto (el
// corcho) y salir del agua al llegar a la playa. 'dive' lo pide el evento 'guide-move'; 'emerge', la prop arrive (Guide.tsx)
export const MOVES = { dive: 1.7, emerge: 2.0 } as const;
export type Move = Trick | keyof typeof MOVES;
export const moveTime = (m: Move) => (m in MOVES ? MOVES[m as keyof typeof MOVES] : TRICK_TIME[m as Trick].dur);
