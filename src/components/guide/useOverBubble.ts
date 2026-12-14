// El bocadillo de encima de la cabeza (el menú o una frase puntual). Al cambiar, el que había no desaparece de
// golpe: se va con un fundido (.g-leave) mientras entra el nuevo. Y si se saldría de la pantalla, se corre hacia
// dentro (--nudge).

import { useEffect, useRef, useState, type RefObject } from 'react';

interface Over {
  key: string; // cambia con cada uno ('' = ninguno)
  menu: boolean;
  text: string | null;
}
export type GoneBubble = Over & { id: number; nudge: number };

const MARGIN = 24; // px de aire con los bordes
let goneId = 0;

export function useOverBubble(root: RefObject<HTMLDivElement | null>, menu: boolean, said: string | null, active: number) {
  const key = menu ? 'menu' : said ? `say-${said}` : '';
  const [over, setOver] = useState<Over>({ key: '', menu: false, text: null });
  const [gone, setGone] = useState<GoneBubble[]>([]);
  const nudge = useRef(0); // lo que se ha corrido el de ahora (el que se va se queda donde estaba)

  // estado que sigue a otro: se ajusta aquí mismo, sin pintar un fotograma sin bocadillo
  if (over.key !== key) {
    if (over.key) {
      const leaving = { ...over, id: ++goneId, nudge: nudge.current };
      setGone((list) => [...list.filter((x) => x.key !== key), leaving]);
    }
    setOver({ key, menu, text: said });
  }

  useEffect(() => { // fuera en cuanto acaba su fundido
    if (!gone.length) return;
    const id = window.setTimeout(() => setGone([]), 320);
    return () => clearTimeout(id);
  }, [gone]);

  useEffect(() => {
    const g = root.current;
    const el = g?.querySelector<HTMLElement>(':scope > .g-bubble.said:not(.g-leave)');
    nudge.current = 0;
    if (!g || !el) return;

    // al entrar aún está un poco encogido: se mide sin la animación
    el.style.setProperty('--nudge', '0px');
    el.style.setProperty('scale', '1', 'important');
    const r = el.getBoundingClientRect();
    const dx = parseFloat(g.style.getPropertyValue('--dx')) || 0;
    el.style.removeProperty('scale');

    const c = (r.left + r.right) / 2 - dx, w = el.offsetWidth;
    // si ni así cabe con margen a los dos lados (frase larga en móvil), centrado en la pantalla
    const n = w > innerWidth - 2 * MARGIN ? innerWidth / 2 - c
      : c - w / 2 < MARGIN ? MARGIN - (c - w / 2)
      : c + w / 2 > innerWidth - MARGIN ? innerWidth - MARGIN - (c + w / 2)
      : 0;
    nudge.current = Math.round(n);
    el.style.setProperty('--nudge', `${nudge.current}px`);
  }, [said, menu, active]);

  return gone;
}
