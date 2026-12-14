// Los trucos: el menú "¿Qué hago?", cada truco con sus frases y el saco de boxeo (sin fin: el cursor es un guante,
// cada clic izquierdo en la mascota es un golpe y un clic fuera, Escape o el scroll lo terminan).

import { useEffect, useRef, useState, type RefObject } from 'react';
import { calm } from '../../lib/motion';
import { sfx } from '../../lib/sound';
import type { Mascot } from '../mascot/Mascot';
import { TRICK_NAMES, TRICK_TIME, type Trick } from '../mascot/tricks';
import type { useSpeech } from './useSpeech';

interface Opts {
  mascot: RefObject<Mascot | null>;
  figure: RefObject<HTMLButtonElement | null>;
  menuEl: RefObject<HTMLDivElement | null>;
  speech: ReturnType<typeof useSpeech>;
  lines: Record<Trick, string[]>;
  /** en la 404, el estornudo le vuela la ropa (y lo dice el juego). Devuelve si ha pasado */
  onSneeze: () => boolean;
}

type Glove = { hit(x: number, y: number): void; stop(): void };
type Pow = { id: number; x: number; y: number };

export function useTricks({ mascot, figure, menuEl, speech, lines, onSneeze }: Opts) {
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);   // haciendo un truco: se esconden los bocadillos del recorrido
  const [boxing, setBoxing] = useState(false);
  const [pows, setPows] = useState<Pow[]>([]);
  const flags = useRef({ menu: false, busy: false, box: false }); // lo mismo, al momento (sin esperar a React)
  const timers = useRef<number[]>([]);
  const glove = useRef<Glove | null>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null); // para sacar el guante donde está el ratón
  const lastTrick = useRef('');

  // ── Menú ──

  const openMenu = () => {
    flags.current.menu = true;
    setMenu(true);
    speech.hush(false);
    mascot.current?.thinking(true);
    sfx.pop();
  };

  const closeMenu = () => {
    flags.current.menu = false;
    setMenu(false);
    speech.hush();
    mascot.current?.thinking(false);
  };

  // ── Trucos ──

  const stopTrick = (restore = true) => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    flags.current.busy = false;
    setBusy(false);
    speech.hush(restore);
    if (!flags.current.box) return;

    flags.current.box = false; // se quita el guante
    setBoxing(false);
    mascot.current?.box(false);
    glove.current?.stop();
    glove.current = null;
    document.documentElement.classList.remove('boxing');
  };

  const startBoxing = () => {
    const m = mascot.current;
    flags.current.box = true;
    setBoxing(true);
    m?.box(true);
    document.documentElement.classList.add('boxing');
    if (m) {
      import('./boxGlove').then(({ boxGlove }) => {
        if (!flags.current.box || glove.current) return;
        glove.current = boxGlove({ mascot: m, reduced: calm(), at: pointer.current });
      });
    }
    sfx.ding();
    speech.show(lines.punch[0], 2800);
    m?.talk(0.8);
  };

  /** Hace un truco y dice sus frases en su momento (mascot/tricks.ts) */
  const runTrick = (name: Trick) => {
    closeMenu();
    stopTrick(false);
    speech.stopTimer();
    flags.current.busy = true;
    setBusy(true);
    if (name === 'punch') return startBoxing();

    mascot.current?.trick(name);
    const { dur, lines: at } = TRICK_TIME[name];
    lines[name].forEach((line, i) => {
      timers.current.push(window.setTimeout(() => {
        if (name === 'sneeze' && i === at.length - 1 && onSneeze()) return;
        speech.show(line);
        sfx.pop();
        mascot.current?.talk(0.8);
      }, (at[i] ?? 0) * 1000));
    });
    timers.current.push(window.setTimeout(stopTrick, dur * 1000 + 300));
  };

  /** El que piden o, sin nombre, uno al azar que no repita el anterior */
  const requestTrick = (want?: Trick) => {
    const others = TRICK_NAMES.filter((n) => n !== lastTrick.current);
    const name = want && TRICK_NAMES.includes(want) ? want : others[Math.floor(Math.random() * others.length)];
    lastTrick.current = name;
    runTrick(name);
  };

  /** Has hecho scroll: se cierra el menú y se corta el truco */
  const interrupt = () => {
    if (flags.current.menu) closeMenu();
    if (flags.current.busy) stopTrick();
  };

  const dispose = () => {
    glove.current?.stop();
    glove.current = null;
    timers.current.forEach(clearTimeout);
  };

  // ── El menú se cierra con Escape o haciendo clic fuera ──
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeMenu(); };
    const onDown = (e: PointerEvent) => {
      const n = e.target as Node;
      if (!menuEl.current?.contains(n) && !figure.current?.contains(n)) closeMenu();
    };
    addEventListener('keydown', onKey);
    addEventListener('pointerdown', onDown);
    menuEl.current?.querySelector('button')?.focus({ preventScroll: true });
    return () => {
      removeEventListener('keydown', onKey);
      removeEventListener('pointerdown', onDown);
    };
  }, [menu]);

  // ── Saco de boxeo: los golpes ──
  useEffect(() => {
    if (!boxing) return;
    let id = 0;
    const onDown = (e: PointerEvent) => {
      const onMascot = figure.current?.contains(e.target as Node);
      if (e.button !== 0) { // el clic derecho y la rueda no hacen nada
        if (onMascot) e.preventDefault();
        return;
      }
      if (!onMascot) return stopTrick();
      e.preventDefault();
      mascot.current?.punch(e.clientX, e.clientY);
      glove.current?.hit(e.clientX, e.clientY);
      const pow = { id: ++id, x: e.clientX, y: e.clientY };
      setPows((list) => [...list.slice(-3), pow]);
      window.setTimeout(() => setPows((list) => list.filter((p) => p !== pow)), 450);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') stopTrick(); };
    addEventListener('pointerdown', onDown, true);
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('pointerdown', onDown, true);
      removeEventListener('keydown', onKey);
    };
  }, [boxing]);

  return { menu, busy, boxing, pows, flags, pointer, openMenu, runTrick, requestTrick, interrupt, dispose };
}
