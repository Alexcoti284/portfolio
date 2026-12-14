// Dibujos en pixel art: la mano de cursor (abierta o agarrando), que trae a la mascota al cargar y es el cursor
// encima de ella, y el "¡pum!" del saco de boxeo.

import { COLORES } from '../mascot/look';

// ── La mano ──  (# = tinta · o = papel · . = transparente)

const OPEN = [
  '.................',
  '.......##........',
  '......#oo###.....',
  '....###oo#oo#....',
  '...#oo#oo#oo###..',
  '...#oo#oo#oo#oo#.',
  '...#oo#oo#oo#oo#.',
  '...#oo#oo#oo#oo#.',
  '...#oo#oo#oo#oo#.',
  '.###oo#oo#oo#oo#.',
  '#oo#oo#oo#oo#oo#.',
  '#oooooooooooooo#.',
  '#oooooooooooooo#.',
  '.#oo#oooooooooo#.',
  '..#oooooooooooo#.',
  '...#ooooooooooo#.',
  '...#ooooooooooo#.',
  '...#ooooooooooo#.',
  '....#ooooooooo#..',
  '....#ooooooooo#..',
  '....###########..',
];

const CLOSED = [
  '.................',
  '.................',
  '.................',
  '.................',
  '.................',
  '.................',
  '....##.##.##.##..',
  '...#oo#oo#oo#oo#.',
  '...#oo#oo#oo#oo#.',
  '...#oo#oo#oo#oo#.',
  '.###oo#oo#oo#oo#.',
  '#oo#ooooooooooo#.',
  '#oo#ooooooooooo#.',
  '.##oooooooooooo#.',
  '..#oooooooooooo#.',
  '...#ooooooooooo#.',
  '...#ooooooooooo#.',
  '...#ooooooooooo#.',
  '....#ooooooooo#..',
  '....#ooooooooo#..',
  '....###########..',
];

const W = 17, H = 21;

/** Alto / ancho */
export const HAND_RATIO = H / W;

/** Los píxeles de un color, como trazado SVG */
const path = (rows: string[], ch: string) =>
  rows.flatMap((row, y) => [...row].map((c, x) => (c === ch ? `M${x} ${y}h1v1h-1z` : ''))).join('');

const PATHS = {
  open: { ink: path(OPEN, '#'), paper: path(OPEN, 'o') },
  closed: { ink: path(CLOSED, '#'), paper: path(CLOSED, 'o') },
};

/** Valor de CSS "cursor" con la mano a doble tamaño (si el navegador no puede, la mano normal) */
export function handCursor(closed: boolean) {
  const p = closed ? PATHS.closed : PATHS.open;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2}" height="${H * 2}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges">`
    + `<path fill="${COLORES.papel}" d="${p.paper}"/><path fill="${COLORES.tinta}" d="${p.ink}"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${W} ${closed ? 18 : 14}, ${closed ? 'grabbing' : 'grab'}`;
}

export default function PixelHand({ closed }: { closed: boolean }) {
  const p = closed ? PATHS.closed : PATHS.open;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" aria-hidden="true">
      <path fill="var(--paper)" d={p.paper} />
      <path fill="var(--ink-dark)" d={p.ink} />
    </svg>
  );
}

// ── El "¡pum!": 8 rayos de puntos alrededor del golpe ──

const BURST = 21, C = 10;
const RAYS = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]]
  .flatMap(([dx, dy]) => [6, 7, 8].map((d) => `M${C + dx * d} ${C + dy * d}h1v1h-1z`))
  .join('');

export function PixelBurst({ x, y }: { x: number; y: number }) {
  return (
    <span className="g-pow" style={{ left: x, top: y }} aria-hidden="true">
      <svg viewBox={`0 0 ${BURST} ${BURST}`} shapeRendering="crispEdges">
        <path fill="currentColor" d={RAYS} />
      </svg>
    </span>
  );
}
