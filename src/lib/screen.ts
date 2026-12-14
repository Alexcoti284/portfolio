// El corte entre móvil y escritorio. En CSS es el mismo número, escrito en cada @media.

export const NARROW = '(max-width: 720px)';

export const isNarrow = () => matchMedia(NARROW).matches;

/** Lado (px) de cada punto del dithering: en móvil todo es más pequeño y con 2 px se vería pixelado */
export const dotSize = () => (isNarrow() ? 1 : 2);
