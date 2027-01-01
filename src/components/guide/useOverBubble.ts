// El bocadillo de encima de la cabeza (el menú o una frase puntual). Al cambiar, el que había no desaparece de
// golpe: se va con un fundido (.g-leave) mientras entra el nuevo. Y siempre cabe entero en la pantalla: el menú se
// reparte en más o menos filas (--rows) y, si hace falta, el bocadillo se corre hacia dentro (--nudge y --drop).

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';

interface Over {
  key: string; // cambia con cada uno ('' = ninguno)
  menu: boolean;
  text: string | null;
}
/** Lo que se corre (px) y, en el menú, en cuántas filas va */
export interface Place {
  nudge: number;
  drop: number;
  rows: number;
}
export type GoneBubble = Over & { id: number; place: Place };

const MARGIN = 24;          // px de aire con los lados
const MARGIN_TOP = 12;      // y con el borde de arriba
const ROWS = [4, 3, 2, 6];  // repartos del menú, por orden de preferencia (menos filas = más bajo y más ancho)
const SETTLE = 500;         // ms: la mascota aún puede estar llegando a su sitio; se vuelve a medir
let goneId = 0;

export const placeStyle = (p: Place) => ({ '--nudge': `${p.nudge}px`, '--drop': `${p.drop}px`, '--rows': p.rows }) as CSSProperties;

/** Dónde va el bocadillo para que se vea entero. Se mide sin la animación de entrada (aún está encogido) ni lo que
 *  lo mueve la mascota (--dx, --dy) */
function findPlace(g: HTMLElement, el: HTMLElement): Place {
  const grid = el.querySelector<HTMLElement>('.g-menu');
  const moved = (name: string) => parseFloat(g.style.getPropertyValue(name)) || 0;

  const measure = (rows: number) => {
    el.style.setProperty('--rows', String(rows));
    const r = el.getBoundingClientRect();
    const wide = r.width > innerWidth || (!!grid && grid.scrollWidth > grid.clientWidth);
    return { rows, wide, top: r.top - moved('--dy'), width: r.width, center: (r.left + r.right) / 2 - moved('--dx') };
  };

  el.style.setProperty('--nudge', '0px');
  el.style.setProperty('--drop', '0px');
  el.style.setProperty('scale', '1', 'important');
  const options = (grid ? ROWS : ROWS.slice(0, 1)).map(measure);
  el.style.removeProperty('scale');

  // el primero que cabe; si no cabe ninguno por arriba, el más bajo de los que caben a lo ancho
  const narrow = options.filter((o) => !o.wide);
  const best = narrow.find((o) => o.top >= MARGIN_TOP) ?? (narrow.length ? narrow : options).reduce((a, b) => (b.top > a.top ? b : a));

  // si ni así cabe con margen a los dos lados (frase larga en móvil), centrado en la pantalla
  const { center: c, width: w } = best;
  const nudge = w > innerWidth - 2 * MARGIN ? innerWidth / 2 - c
    : c - w / 2 < MARGIN ? MARGIN - (c - w / 2)
    : c + w / 2 > innerWidth - MARGIN ? innerWidth - MARGIN - (c + w / 2)
    : 0;
  return { nudge: Math.round(nudge), drop: Math.max(0, Math.ceil(MARGIN_TOP - best.top)), rows: best.rows };
}

export function useOverBubble(root: RefObject<HTMLDivElement | null>, menu: boolean, said: string | null, active: number) {
  const key = menu ? 'menu' : said ? `say-${said}` : '';
  const [over, setOver] = useState<Over>({ key: '', menu: false, text: null });
  const [gone, setGone] = useState<GoneBubble[]>([]);
  const place = useRef<Place>({ nudge: 0, drop: 0, rows: ROWS[0] }); // el de ahora (el que se va se queda donde estaba)

  // estado que sigue a otro: se ajusta aquí mismo, sin pintar un fotograma sin bocadillo
  if (over.key !== key) {
    if (over.key) {
      const leaving = { ...over, id: ++goneId, place: place.current };
      setGone((list) => [...list.filter((x) => x.key !== key), leaving]);
    }
    setOver({ key, menu, text: said });
  }

  useEffect(() => { // fuera en cuanto acaba su fundido
    if (!gone.length) return;
    const id = window.setTimeout(() => setGone([]), 320);
    return () => clearTimeout(id);
  }, [gone]);

  useLayoutEffect(() => {
    const g = root.current;
    const el = g?.querySelector<HTMLElement>(':scope > .g-bubble.said:not(.g-leave)');
    if (!g || !el) return;

    const fit = () => {
      place.current = findPlace(g, el);
      for (const [name, value] of Object.entries(placeStyle(place.current))) el.style.setProperty(name, String(value));
    };
    let timer = 0;
    const refit = () => {
      fit();
      clearTimeout(timer);
      timer = window.setTimeout(fit, SETTLE);
    };

    refit();
    addEventListener('resize', refit);
    return () => {
      clearTimeout(timer);
      removeEventListener('resize', refit);
    };
  }, [said, menu, active]);

  return gone;
}
