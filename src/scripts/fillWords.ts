// Párrafos que se rellenan palabra a palabra con el scroll ([data-fill], "Sobre mí"). Mientras tanto la mascota
// "lo dice" (evento 'guide-talk') y, con el sonido puesto, cada palabra hace "bum".
import { clamp01 } from '../lib/math';
import { NARROW } from '../lib/screen';
import { sfx } from '../lib/sound';

const RATE = 40; // palabras por segundo como mucho

export function fillWords() {
  const fills = [...document.querySelectorAll<HTMLElement>('[data-fill]')].map((el) => ({
    el,
    sec: el.closest<HTMLElement>('.screen')!,
    words: [...el.querySelectorAll<HTMLElement>('.w')],
    shown: 0,
    acc: 1,
  }));
  type Fill = (typeof fills)[number];

  const narrow = matchMedia(NARROW);
  let tour = false; // el guía está en marcha (si no llega a cargar, el párrafo va solo con el scroll)
  let raf = 0;
  let last = 0;
  let talked = 0;

  /** Cuántas palabras tocan según el scroll */
  const goal = (f: Fill) => {
    // móvil: la sección no se queda fija; de asomar sobre la mascota (85 % de la pantalla) a acabar al 55 %
    if (narrow.matches) {
      const r = f.el.getBoundingClientRect();
      const vh = innerHeight;
      return Math.round(clamp01((vh * 0.85 - r.top) / (r.height + vh * 0.3)) * f.words.length);
    }

    // escritorio: cuando la sección se queda fija y la mascota ya ha llegado (data-guide-arrived, useTour.ts)
    if (tour && !f.sec.hasAttribute('data-guide-arrived')) return 0;
    const r = f.sec.getBoundingClientRect();
    const span = Math.max(1, r.height - innerHeight); // lo que dura fija
    return Math.round(clamp01(-r.top / (span * 0.8)) * f.words.length);
  };

  const show = (f: Fill, n: number) => f.words.forEach((w, i) => w.classList.toggle('on', i < n));

  const paint = (now: number) => {
    raf = 0;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    let busy = false;

    for (const f of fills) {
      const to = goal(f);
      if (to === f.shown) {
        f.acc = 1; // en reposo: la próxima palabra sale en el acto
        continue;
      }

      const r = f.sec.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) {
        // fuera de la pantalla (tras un salto): al momento y sin sonido
        show(f, to);
        f.shown = to;
        continue;
      }

      f.acc += dt * RATE;
      const step = Math.min(Math.abs(to - f.shown), Math.floor(f.acc));
      busy = true;
      if (step < 1) continue;
      f.acc -= step;

      const n = f.shown + Math.sign(to - f.shown) * step;
      show(f, n);
      if (n !== f.shown) {
        sfx.word(); // suena al rellenar y también al vaciar
        if (now - talked > 150) {
          talked = now;
          dispatchEvent(new CustomEvent('guide-talk', { detail: 0.35 }));
        }
      }
      f.shown = n;
    }

    if (busy) kick();
    else last = 0;
  };

  const kick = () => {
    if (!raf) raf = requestAnimationFrame(paint);
  };

  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', kick);
  addEventListener('guide-reach', () => {
    tour = true;
    kick();
  });
  kick();
}
