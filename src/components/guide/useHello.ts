// El saludo del inicio: si ya habías entrado antes dice "has vuelto" y, tras la entrada con la mano, se escribe solo.

import { useEffect, useRef, useState, type RefObject } from 'react';
import { sfx } from '../../lib/sound';
import type { Mascot } from '../mascot/Mascot';
import { length } from './Typed';

export function useHello(first: string, back: string, mascot: RefObject<Mascot | null>) {
  const [text, setText] = useState(first);
  const textRef = useRef(text);
  textRef.current = text;
  const [typed, setTyped] = useState(Infinity);  // letras escritas
  const [waiting, setWaiting] = useState(false); // escondido mientras la mano trae a la mascota
  const typing = useRef(0);

  // se recuerda en este navegador
  useEffect(() => {
    try {
      if (localStorage.getItem('alex-visto') && back) setText(back);
      localStorage.setItem('alex-visto', '1');
    } catch { /* sin almacenamiento: siempre el primer saludo */ }
  }, [back]);

  const hold = () => {
    setWaiting(true);
    setTyped(0);
  };

  /** Aparece y se escribe solo */
  const type = () => {
    setWaiting(false);
    const total = length(textRef.current), t0 = performance.now();
    clearInterval(typing.current);
    typing.current = window.setInterval(() => {
      const n = Math.min(total, Math.round(((performance.now() - t0) / 900) * total));
      setTyped(n);
      sfx.tick();
      mascot.current?.talk(0.2);
      if (n >= total) {
        clearInterval(typing.current);
        setTyped(Infinity);
      }
    }, 30);
  };

  const stop = () => clearInterval(typing.current);

  return { text, typed, waiting, hold, type, stop };
}
