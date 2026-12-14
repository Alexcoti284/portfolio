// Lo que viaja en los eventos con los que la página le habla a la mascota (todos en window):
//
//   guide-say     SayDetail          una frase puntual (p. ej. "¡Copiado!")
//   guide-talk    number             mover la boca sin bocadillo, en segundos ("Sobre mí")
//   guide-tricks  —                  abrir el menú de trucos
//   guide-trick   nombre o nada      hacer un truco (sin nombre, uno al azar)
//   guide-cards   CardsDetail        por dónde va el reparto de cartas (scripts/cards.ts)
//
// Internos: guide-ready (la mascota ha cargado), guide-reach (ha llegado a una sección) y guide-scroll-away (has
// hecho scroll: se cierra el menú y se corta el truco).

export type SayDetail = string | { text: string; sticky?: boolean };

export interface CardsDetail {
  q: number;     // la carta de arriba del tapete (con decimales)
  total: number;
  /** justo al soltar una: la mascota contesta en "at" dónde la tiene, para que la de la página salga de ahí */
  want?: boolean;
  at?: { x: number; y: number; w: number; angle: number } | null;
}
