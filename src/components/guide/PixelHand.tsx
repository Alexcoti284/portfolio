// ─────────────────────────────────────────────────────────────
//  Mano de cursor en pixel art (17×21), como la de sebg.ch: blanca, con
//  contorno de tinta y los dedos separados por rayas.
//   · abierta: dedos hacia arriba (el del medio, el más alto) y el pulgar fuera
//   · cerrada: agarrando (se ven los nudillos) y el pulgar doblado
//  Se usa en la entrada al cargar (trae a la mascota) y como cursor encima de
//  ella (handCursor → CSS "cursor").
//  Aquí también el "¡pum!" del saco de boxeo, que sale donde le das (PixelBurst).
// ─────────────────────────────────────────────────────────────
import { COLORES } from '../mascot/look';

// # = tinta · o = papel · . = transparente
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

/** Contorno de los píxeles de un color, como trazado SVG */
const path = (rows: string[], ch: string) =>
  rows.flatMap((row, y) => [...row].map((c, x) => (c === ch ? `M${x} ${y}h1v1h-1z` : ''))).join('');

const PATHS = { open: { ink: path(OPEN, '#'), paper: path(OPEN, 'o') }, closed: { ink: path(CLOSED, '#'), paper: path(CLOSED, 'o') } };

/** Valor de CSS "cursor" con la mano (a doble tamaño); si el navegador no puede, la mano normal */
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

/** Proporción de la mano (alto / ancho) */
export const HAND_RATIO = H / W;

// "¡Pum!" del saco de boxeo: 8 rayos de puntos alrededor del golpe (el puño en 3D es guide/boxGlove.ts)
const BURST = 21, C = 10;
const RAYS = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]]
  .flatMap(([dx, dy]) => [6, 7, 8].map((d) => `M${C + dx * d} ${C + dy * d}h1v1h-1z`)).join('');

/** Golpe del saco de boxeo en (x, y) */
export function PixelBurst({ x, y }: { x: number; y: number }) {
  return (
    <span className="g-pow" style={{ left: x, top: y }} aria-hidden="true">
      <svg viewBox={`0 0 ${BURST} ${BURST}`} shapeRendering="crispEdges">
        <path fill="currentColor" d={RAYS} />
      </svg>
    </span>
  );
}
