// Las frases puntuales (p. ej. "¡Copiado!"): duran unos segundos o se quedan puestas (la 404).

import { useRef, useState, type RefObject } from 'react';
import { sfx } from '../../lib/sound';
import type { Mascot } from '../mascot/Mascot';

export function useSpeech(mascot: RefObject<Mascot | null>) {
  const [said, setSaid] = useState<string | null>(null);
  const sticky = useRef<string | null>(null); // la que se queda puesta (vuelve tras un truco u otra frase)
  const timer = useRef(0);

  /** La mascota dice una frase durante unos segundos, o la deja puesta (keep) */
  const say = (text: string, ms = 3500, keep = false) => {
    if (keep) sticky.current = text;
    setSaid(text);
    sfx.pop();
    mascot.current?.talk(Math.min(2, text.length * 0.05));
    clearTimeout(timer.current);
    if (!keep) timer.current = window.setTimeout(() => setSaid(sticky.current), ms);
  };

  /** Enseña una frase de un truco. Con ms, se quita sola */
  const show = (text: string, ms?: number) => {
    clearTimeout(timer.current);
    setSaid(text);
    if (ms) timer.current = window.setTimeout(() => setSaid(null), ms);
  };

  /** Quita la frase (restore: vuelve la que se quedaba puesta) */
  const hush = (restore = true) => setSaid(restore ? sticky.current : null);

  const stopTimer = () => clearTimeout(timer.current);

  return { said, say, show, hush, stopTimer };
}
