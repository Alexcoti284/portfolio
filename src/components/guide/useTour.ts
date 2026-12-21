// El recorrido con el scroll (nada con temporizadores).
//
//  · Posición: un solo número continuo, sección + avance hacia la siguiente (2.4 = 40 % del cruce de la 2 a la 3).
//    El cruce va mientras la siguiente sube desde abajo hasta la mitad de la pantalla, suavizado con un muelle.
//    De ahí salen el lado de la mascota (--m), su tamaño (--fs), el círculo de tecnologías (--cm) y el caminar.
//  · Bocadillos: cada frase es el suyo, con su vida ligada al scroll (bubbleLife.ts).
//  · Inclinación: según la velocidad de la rueda se inclinan y un muelle los endereza.
//  · Llegada: las secciones a las que ya ha llegado llevan data-guide-arrived (y se avisa con 'guide-reach').
//  · Saltos (el botón "Hablemos", Inicio / Fin): todo se coloca en el acto.

import { useEffect, useRef, useState, type RefObject } from 'react';
import type { GuideSide, Theme } from '../../i18n/content';
import { clamp, damp, smooth } from '../../lib/math';
import { calm } from '../../lib/motion';
import { NARROW } from '../../lib/screen';
import { sfx } from '../../lib/sound';
import type { Mascot, Pose } from '../mascot/Mascot';
import { LEAVE, life, lifeCalm, TYPE_SHARE, type Life } from './bubbleLife';
import { roomFor } from './roomFor';
import { ACT, SCRIPT, SIZE, SIZE_NARROW, WEAR } from './tourConfig';
import { length } from './Typed';

export type Section = { id: string; theme: Theme; side: GuideSide };
export type TourBubble = { key: string; sec: number; line: number; typed: number };

const MARGIN = 0.08;    // antes y después de su vida el bocadillo sigue montado, para que el suavizado acabe
const AWAY = 170;       // px que sube al irse
const AWAY_NARROW = 60; // en móvil, menos: no pasa por encima del contenido
const TILT = 4.5;       // grados máximos de inclinación
const INERTIA = 9;      // suavizado de los bocadillos (por segundo): más bajo = más inercia
const GLIDE = 4;        // muelle del viaje de la mascota: más bajo = más lento

interface TourOpts {
  sections: Section[];
  lines: Record<string, string[]>;
  root: RefObject<HTMLDivElement | null>;
  mascot: RefObject<Mascot | null>;
  /** sale una frase nueva (para quitar las puntuales) */
  onNewLine: () => void;
  /** la ropa la pone el recorrido (en la 404 la pone el juego) */
  wardrobe?: boolean;
}

export function useTour({ sections, lines, root, mascot, onNewLine, wardrobe = true }: TourOpts) {
  const first = lines[sections[0].id]?.[0] ?? '';
  const [bubbles, setBubbles] = useState<TourBubble[]>(first ? [{ key: '0-0', sec: 0, line: 0, typed: length(first) }] : []);
  const [active, setActive] = useState(0);
  const nodes = useRef(new Map<string, HTMLElement>());
  const target = useRef(new Map<string, Life>()); // a dónde tiene que ir cada bocadillo
  const shown = useRef(new Map<string, Life>());  // dónde está ahora
  const newLine = useRef(onNewLine);
  newLine.current = onNewLine;

  const apply = (key: string) => {
    const el = nodes.current.get(key), p = shown.current.get(key);
    if (!el || !p) return;
    el.style.setProperty('--o', p.o.toFixed(3));
    el.style.setProperty('--e', p.e.toFixed(3));
    el.style.setProperty('--y', `${p.y.toFixed(2)}px`);
  };

  /** El ref de cada bocadillo */
  const bind = (key: string) => (el: HTMLElement | null) => {
    if (!el) return void nodes.current.delete(key);
    nodes.current.set(key, el);
    apply(key);
  };

  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id));
    const n = sections.length;
    const reduced = calm(); // se coloca al momento y los bocadillos solo se funden
    const narrow = matchMedia(NARROW);

    let pTo = 0, pNow = -1, pVel = 0; // posición del recorrido: a dónde va, dónde está y su velocidad
    let pair = '', reached = -1, wearing: string | null = null;
    let prev = { list: '', top: '0-0', active: 0 };
    let ticking = false, jumped = false;

    // ── Tamaño: en móvil, el del inicio y la 404 se limita a lo que deja libre su contenido ──
    let room = new Map<string, number>();
    const measure = () => {
      room = narrow.matches ? roomFor(sections.map((s) => s.id)) : new Map();
    };
    const sizeOf = (id: string) => {
      const base = (narrow.matches ? SIZE_NARROW : SIZE)[id] ?? 1;
      return Math.min(base, room.get(id) ?? base);
    };

    // ── Colocar la mascota ──
    const place = (p: number, dir: number) => {
      const g = root.current;
      if (!g) return;
      const from = Math.min(n - 1, Math.floor(p)), to = Math.min(n - 1, from + 1), m = p - from;
      const a = sections[from], b = sections[to];

      // de qué sección a cuál (en móvil, algunas la ponen en el centro: Guide.css)
      if (pair !== `${from}>${to}`) {
        pair = `${from}>${to}`;
        Object.assign(g.dataset, { from: a.side, to: b.side, fromId: a.id, toId: b.id });
      }
      const circle = (a.side === 'corner' ? 1 - m : 0) + (b.side === 'corner' ? m : 0);
      const size = sizeOf(a.id) + (sizeOf(b.id) - sizeOf(a.id)) * m;
      g.style.setProperty('--m', m.toFixed(4));
      g.style.setProperty('--cm', circle.toFixed(4));
      g.style.setProperty('--fs', size.toFixed(4));

      // una sección puede cambiar la pose con data-pose (la 404, al acabar el juego)
      const now = m < 0.5 ? a : b, nowEl = els[m < 0.5 ? from : to];
      mascot.current?.set({ side: now.side, pose: (nowEl?.dataset.pose as Pose) || (ACT[now.id] ?? 'point') });
      mascot.current?.frame(circle);
      mascot.current?.travel(a.side, b.side, m, dir);

      // ya colocada en una sección (casi al final del cruce)
      const reach = Math.floor(p + 0.02);
      if (reach !== reached) {
        reached = reach;
        els.forEach((el, i) => el?.toggleAttribute('data-guide-arrived', i <= reach));
        dispatchEvent(new Event('guide-reach'));
      }

      // la ropa de la sección donde está; mientras camina, sin nada (la primera vez, sin animación)
      const at = Math.abs(p - Math.round(p)) < 0.03 ? sections[Math.min(n - 1, Math.round(p))].id : '';
      const outfit = WEAR[at] ?? [], key = outfit.join();
      if (wardrobe && mascot.current && key !== wearing) {
        mascot.current.wear(outfit, wearing === null);
        wearing = key;
      }
    };

    // ── Suavizado, con inercia, de la posición y los bocadillos ──
    let gliding = 0, last = 0;
    const glide = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); // con tope: en equipos lentos no se queda atrás
      last = now;

      const before = pNow;
      if (reduced) {
        pNow = pTo;
      } else { // muelle críticamente amortiguado: arranca y frena con suavidad, sin pasarse
        pVel += (GLIDE * GLIDE * (pTo - pNow) - 2 * GLIDE * pVel) * dt;
        pNow += pVel * dt;
        if (Math.abs(pTo - pNow) < 0.0005 && Math.abs(pVel) < 0.002) {
          pNow = pTo;
          pVel = 0;
        }
      }
      let moving = pNow !== pTo;
      place(pNow, Math.sign(pNow - before));

      const f = reduced ? 1 : damp(dt, INERTIA);
      for (const [key, to] of target.current) {
        const c = shown.current.get(key);
        if (!c) continue;
        for (const prop of ['o', 'e', 'y'] as const) {
          c[prop] = Math.abs(to[prop] - c[prop]) < 0.002 ? to[prop] : c[prop] + (to[prop] - c[prop]) * f;
          if (c[prop] !== to[prop]) moving = true;
        }
        apply(key);
      }
      gliding = moving ? requestAnimationFrame(glide) : 0;
    };
    const kick = () => {
      if (gliding) return;
      last = performance.now();
      gliding = requestAnimationFrame(glide);
    };

    // ── Los bocadillos vivos: los de la sección activa y la anterior (su última frase aún se está yendo) ──
    const liveBubbles = (rects: (DOMRect | undefined)[], act: number, m: number, mid: number) => {
      const live: TourBubble[] = [];
      let top: TourBubble | null = null; // la frase actual: la más nueva que ya ha salido

      for (const i of [act - 1, act]) {
        const r = rects[i];
        const list = lines[sections[i]?.id] ?? [];
        if (!r || !list.length) continue;
        const step = Math.max(1, r.height - mid) / list.length; // scroll de cada frase
        const d = mid - r.top;                                  // recorrido dentro de la sección

        for (let line = 0; line < list.length; line++) {
          const b: TourBubble = { key: `${i}-${line}`, sec: i, line, typed: length(list[line]) };
          let goal: Life;
          let t = (d - line * step) / step;
          if (i === 0 && line === 0) {
            // el saludo ya está al cargar y desaparece en el primer tercio del cruce, antes de pisar el título
            if (act > 1) continue;
            goal = { o: act === 0 ? 1 - smooth(m * 3) : 0, e: 0, y: 0 };
            t = 1;
          } else {
            const keep = i === n - 1 && line === list.length - 1; // la última de la página no se va
            if (t < -MARGIN || (!keep && t > 1 + LEAVE + MARGIN)) continue;
            b.typed = Math.round(Math.min(1, t / TYPE_SHARE) * b.typed);
            goal = reduced ? lifeCalm(t, keep) : life(t, keep, narrow.matches ? AWAY_NARROW : AWAY);
          }
          target.current.set(b.key, goal);
          if (!shown.current.has(b.key)) shown.current.set(b.key, { ...goal, o: 0 }); // nuevo: desde transparente
          live.push(b);
          if (i === act && t >= 0) top = b;
        }
      }

      const alive = new Set(live.map((b) => b.key));
      for (const key of [...target.current.keys()]) {
        if (alive.has(key)) continue;
        target.current.delete(key);
        shown.current.delete(key);
      }
      return { live, top };
    };

    /** Ha salido una frase nueva: la maqueta y la mascota la acompañan */
    const announce = (b: TourBubble) => {
      sfx.pop();
      newLine.current();
      const el = els[b.sec];
      if (el) el.dataset.line = String(b.line);
      const gesture = SCRIPT[sections[b.sec].id]?.[b.line] ?? 'present';
      mascot.current?.gesture(narrow.matches && gesture === 'point' ? 'pointUp' : gesture);
      mascot.current?.talk(0.5);
    };

    // ── Leer el scroll ──
    const update = () => {
      ticking = false;
      const mid = innerHeight * 0.5;
      const jump = jumped;
      jumped = false;
      if (jump) shown.current.clear(); // tras un salto, los bocadillos salen ya en su sitio

      // todas las medidas de una vez, antes de tocar nada
      const rects = els.map((el) => el?.getBoundingClientRect());

      // sección activa (la última cuyo borde de arriba ha pasado la mitad) y avance hacia la siguiente
      let act = 0;
      rects.forEach((r, i) => { if (r && r.top <= mid) act = i; });
      const next = rects[act + 1];
      const m = next ? smooth((innerHeight - next.top) / mid) : 0;

      // posición: la suma de lo que ha subido cada sección. Con una corta (en móvil, "Sobre mí") dos cruces se
      // solapan y la mascota pasa de largo sin saltos
      let pos = 0;
      for (let i = 1; i < n; i++) {
        const r = rects[i];
        if (r) pos += smooth((innerHeight - r.top) / mid);
      }
      pTo = reduced ? Math.round(pos) : pos;
      if (pNow < 0 || jump) { // al cargar o tras un salto, ya en su sitio
        pNow = pTo;
        pVel = 0;
        place(pNow, 0);
      }

      const { live, top } = liveBubbles(rects, act, m, mid);
      kick();

      // React solo vuelve a pintar si cambian las frases o las letras escritas
      const sig = live.map((b) => `${b.key}:${b.typed}`).join('|');
      if (top && top.key !== prev.top) {
        announce(top);
      } else if (sig !== prev.list) { // se está escribiendo: suena y "habla"
        sfx.tick();
        mascot.current?.talk(0.3);
      }
      if (act !== prev.active) setActive(act);
      if (sig !== prev.list) setBubbles(live);
      prev = { list: sig, top: top?.key ?? prev.top, active: act };
    };

    // ── Inclinación según la velocidad del scroll, y saltos ──
    let lastY = scrollY, awayY = scrollY, push = 0, tilt = 0, tilting = 0;
    const spring = () => {
      push *= 0.82;
      tilt += (push - tilt) * 0.2;
      root.current?.style.setProperty('--tilt', `${tilt.toFixed(2)}deg`);
      tilting = Math.abs(tilt) > 0.02 || Math.abs(push) > 0.02 ? requestAnimationFrame(spring) : 0;
    };

    const onScroll = () => {
      const dy = scrollY - lastY;
      lastY = scrollY;
      if (Math.abs(dy) > innerHeight * 1.2) jumped = true;
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
      // si sigues bajando o subiendo con el menú de trucos abierto (o en un truco), sigue el recorrido
      if (Math.abs(scrollY - awayY) > 40) {
        awayY = scrollY;
        dispatchEvent(new Event('guide-scroll-away'));
      }
      if (reduced || jumped) return;
      push = clamp(push - dy * 0.06, -TILT, TILT); // bajar → izquierda · subir → derecha
      if (!tilting) tilting = requestAnimationFrame(spring);
    };

    const abort = new AbortController();
    const { signal } = abort;
    addEventListener('scroll', onScroll, { passive: true, signal });
    addEventListener('resize', () => { measure(); onScroll(); }, { signal });
    addEventListener('guide-ready', () => { measure(); onScroll(); }, { signal }); // la mascota ha cargado: que se coloque
    document.fonts?.ready.then(() => { // con la letra definitiva, el titular mide lo que va a medir
      if (signal.aborted) return;
      measure();
      onScroll();
    });
    measure();
    update();

    return () => {
      abort.abort();
      cancelAnimationFrame(tilting);
      cancelAnimationFrame(gliding);
    };
  }, [sections, lines]);

  return { bubbles, active, bind };
}
