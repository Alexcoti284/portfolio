// El corte entre móvil y escritorio: pantallas estrechas (≤ 720 px) y también las altas y no muy anchas (una
// tableta en vertical: la mascota abajo y el contenido encima, como en un móvil). En CSS es la misma condición,
// escrita en cada @media.

export const NARROW = '(max-width: 720px), (max-width: 1100px) and (max-aspect-ratio: 1/1)';

export const isNarrow = () => matchMedia(NARROW).matches;

/** Lado (px) de cada punto del dithering: en móvil todo es más pequeño y con 2 px se vería pixelado */
export const dotSize = () => (isNarrow() ? 1 : 2);
