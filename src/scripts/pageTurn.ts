// El paso de una captura a la siguiente mientras se explica un proyecto, siempre a color: la pantalla (la de la web y
// la del móvil) baja como una página. En calma (lib/motion.ts), un fundido.
import { calm } from '../lib/motion';

const SLIDE = 700; // la página
const FADE = 420; // en calma

/** La captura nueva empuja a la vieja hacia arriba (dir = -1, al volver atrás: hacia abajo) */
function slide(from: HTMLElement, to: HTMLElement, dir: number) {
  const options = { duration: SLIDE, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' };
  from.animate([{ opacity: 1, transform: 'translateY(0)' }, { opacity: 1, transform: `translateY(${-100 * dir}%)` }], options);
  return to.animate([{ transform: `translateY(${100 * dir}%)` }, { transform: 'translateY(0)' }], options).finished;
}

function fade(from: HTMLElement, to: HTMLElement) {
  from.animate([{ opacity: 1 }, { opacity: 0 }], FADE);
  return to.animate([{ opacity: 0 }, { opacity: 1 }], FADE).finished;
}

interface Turn {
  from: HTMLElement;
  to: HTMLElement;
  /** pone la captura nueva */
  swap: () => void;
  /** 1 = hacia delante, -1 = hacia atrás */
  dir: number;
}

export function pageTurn({ from, to, swap, dir }: Turn): Promise<unknown> {
  swap();
  return calm() ? fade(from, to) : slide(from, to, dir);
}
