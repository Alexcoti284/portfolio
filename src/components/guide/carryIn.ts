// Entrada al cargar: una mano en pixel art trae a la mascota agarrada del pelo desde la derecha, un poco más alta y
// balanceándose; la deja en su sitio, la suelta (cae con un rebote y sonríe) y se va.
//
// La figura entera se mueve de lado con --ix; hacia arriba se mueve dentro de su lienzo (mascot.hold), que ya tiene
// margen: así el lienzo no cambia de tamaño al cargar y el cuerpo nunca se ve cortado.

import { clamp01 } from '../../lib/math';
import { sfx } from '../../lib/sound';
import type { Mascot } from '../mascot/Mascot';
import { HAND_RATIO } from './PixelHand';

// momentos (ms)
const SLIDE = [80, 1100]; // entra desde la derecha hasta su sitio
const RELEASE = 1300;     // la suelta
const FALL = 230;         // lo que tarda en caer
const LANDED = 1600;      // aparece el saludo
const END = 1900;

const LIFT = 0.75;        // cuánto más alta la trae (unidades de la mascota)

const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

interface CarryOpts {
  figure: HTMLElement;
  root: HTMLElement;
  hand: HTMLElement;
  mascot: Mascot;
  onRelease: () => void; // la mano se abre
  onLanded: () => void;  // ya ha aterrizado: toca el saludo
}

/** Devuelve cómo cancelarla */
export function carryIn({ figure, root, hand, mascot, onRelease, onLanded }: CarryOpts) {
  const W = figure.getBoundingClientRect().width;
  const from = innerWidth - figure.getBoundingClientRect().left + W * 0.15; // fuera de la pantalla
  const px = Math.max(2, Math.round((W * 0.4) / 17));                      // la mano en píxeles enteros
  const handW = px * 17, handH = Math.round(handW * HAND_RATIO);
  hand.style.width = `${handW}px`;
  hand.style.height = `${handH}px`;
  const grip = { x: 0, y: 0 };

  const place = (ms: number) => {
    const k = easeInOut(clamp01((ms - SLIDE[0]) / (SLIDE[1] - SLIDE[0])));
    const speed = Math.sin(k * Math.PI); // 0 → 1 → 0 durante el viaje
    const fall = clamp01((ms - RELEASE) / FALL);

    // la mascota: se balancea al moverse y oscila un poco al pararse
    const sway = ms < RELEASE ? speed * 0.13 + Math.sin(ms * 0.008) * 0.04 * (1 - k * 0.5) : 0;
    root.style.setProperty('--ix', `${(from * (1 - k)).toFixed(1)}px`);
    mascot.hold(LIFT * (1 - fall * fall), sway);

    // la mano: encima de la coronilla mientras la lleva; al soltarla sube y desaparece
    if (ms < RELEASE) {
      const top = mascot.headTop();
      grip.x = top.x - handW / 2;
      grip.y = top.y - handH * 0.86;
    }
    const away = clamp01((ms - RELEASE - 40) / 420);
    hand.style.transform = `translate(${(grip.x + 30 * away).toFixed(1)}px, ${(grip.y - 220 * away * away).toFixed(1)}px)`;
    hand.style.opacity = String(clamp01(ms / 120) * (1 - clamp01((ms - RELEASE - 220) / 220)));
  };

  const finish = () => {
    root.style.setProperty('--ix', '0px');
    mascot.hold(0, 0);
    hand.style.opacity = '0';
  };

  mascot.carry(true);
  place(0);
  const t0 = performance.now();
  let released = false, landed = false, raf = 0;
  const step = (now: number) => {
    const ms = now - t0;
    if (ms >= RELEASE && !released) {
      released = true;
      onRelease();
      mascot.carry(false);
      sfx.boing();
    }
    if (ms > LANDED && !landed) {
      landed = true;
      onLanded();
    }
    place(Math.min(ms, END));
    if (ms < END) raf = requestAnimationFrame(step);
    else finish();
  };
  raf = requestAnimationFrame(step);

  return () => {
    cancelAnimationFrame(raf);
    finish();
  };
}
