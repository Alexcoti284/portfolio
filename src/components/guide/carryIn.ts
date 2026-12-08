// ─────────────────────────────────────────────────────────────
//  Entrada al cargar la página (como sebg.ch): la mano de cursor trae a la
//  mascota agarrada por el pelo desde el borde derecho, un poco más alta y
//  balanceándose; la deja en su sitio, la suelta (cae con un rebote y sonríe)
//  y se va.
//
//  El cuerpo NUNCA se ve cortado: la mascota se mueve de lado con --ix (la
//  figura entera) y hacia arriba DENTRO de su lienzo (mascot.hold), que ya
//  tiene medio cuerpo de margen por arriba (Guide.css, .g-canvas): no hace
//  falta agrandarlo, y así el lienzo no cambia de tamaño al cargar (Lighthouse
//  lo contaba como salto de diseño, CLS). Como el cuerpo es largo, siempre
//  llega hasta abajo de la pantalla.
// ─────────────────────────────────────────────────────────────
import { sfx } from '../../lib/sound';
import type { Mascot } from '../mascot/Mascot';
import { HAND_RATIO } from './PixelHand';

interface CarryOpts {
  figure: HTMLElement;
  root: HTMLElement;
  hand: HTMLElement;
  mascot: Mascot;
  /** la mano se abre (suelta a la mascota) */
  onRelease: () => void;
  /** ya ha aterrizado: toca el saludo */
  onLanded: () => void;
}

const clamp01 = (k: number) => Math.min(1, Math.max(0, k));
const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

// Momentos (ms)
const SLIDE = [80, 1100];  // entra desde la derecha hasta su sitio
const RELEASE = 1300;      // la suelta
const FALL = 230;          // lo que tarda en caer
const LANDED = 1600;       // aparece el saludo
const END = 1900;

const LIFT = 0.75;         // cuánto más alta la trae (en unidades de la mascota)

export function carryIn({ figure, root, hand, mascot, onRelease, onLanded }: CarryOpts) {
  const W = figure.getBoundingClientRect().width;
  const from = innerWidth - figure.getBoundingClientRect().left + W * 0.15; // fuera de la pantalla, a la derecha
  const px = Math.max(2, Math.round((W * 0.4) / 17));                      // la mano en píxeles enteros
  const hw = px * 17, hh = Math.round(hw * HAND_RATIO);
  hand.style.width = `${hw}px`;
  hand.style.height = `${hh}px`;

  const place = (ms: number) => {
    const k = easeInOut(clamp01((ms - SLIDE[0]) / (SLIDE[1] - SLIDE[0])));
    const speed = Math.sin(k * Math.PI); // 0 → 1 → 0 durante el viaje
    const fall = clamp01((ms - RELEASE) / FALL);
    const lift = LIFT * (1 - fall * fall);
    // se balancea al moverse (el cuerpo se queda atrás) y oscila un poco al pararse
    const sway = ms < RELEASE ? speed * 0.13 + Math.sin(ms * 0.008) * 0.04 * (1 - k * 0.5) : 0;
    root.style.setProperty('--ix', `${(from * (1 - k)).toFixed(1)}px`);
    mascot.hold(lift, sway);
    // la mano: encima de la coronilla mientras la lleva; al soltar se queda donde estaba,
    // sube y desaparece (la mascota cae sola)
    if (ms < RELEASE) { const top = mascot.headTop(); grip.x = top.x - hw / 2; grip.y = top.y - hh * 0.86; }
    const away = clamp01((ms - RELEASE - 40) / 420);
    hand.style.transform = `translate(${(grip.x + 30 * away).toFixed(1)}px, ${(grip.y - 220 * away * away).toFixed(1)}px)`;
    hand.style.opacity = String(clamp01(ms / 120) * (1 - clamp01((ms - RELEASE - 220) / 220)));
  };
  const grip = { x: 0, y: 0 };

  mascot.carry(true);
  place(0);
  const t0 = performance.now();
  let released = false, landed = false, raf = 0;
  const step = (now: number) => {
    const ms = now - t0;
    if (ms >= RELEASE && !released) { released = true; onRelease(); mascot.carry(false); sfx.boing(); }
    if (ms > LANDED && !landed) { landed = true; onLanded(); }
    place(Math.min(ms, END));
    if (ms < END) raf = requestAnimationFrame(step);
    else finish();
  };
  const finish = () => {
    root.style.setProperty('--ix', '0px');
    mascot.hold(0, 0);
    hand.style.opacity = '0';
  };
  raf = requestAnimationFrame(step);
  return () => { cancelAnimationFrame(raf); finish(); };
}
