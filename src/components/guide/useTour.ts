// ─────────────────────────────────────────────────────────────
//  El recorrido con el scroll (nada con temporizadores):
//
//  · POSICIÓN DEL RECORRIDO: un número continuo, la sección + el avance
//    hacia la siguiente (2.4 = 40 % del cruce de la 2 a la 3). El cruce va
//    mientras la siguiente sección sube desde abajo hasta la mitad de la
//    pantalla. Se suaviza con un muelle (arranca despacio, acelera y frena
//    sin pasarse): como es UN solo número, no hay saltos ni tirones al llegar. De ahí salen el lado de la mascota (--m),
//    su tamaño (--fs), el círculo de tecnologías (--cm) y el "caminar".
//
//  · BOCADILLOS: cada frase es su propio bocadillo, con una vida ligada al
//    scroll: sale de dentro de la mascota, se queda mientras se escribe
//    letra a letra y se va hacia arriba mientras sale la siguiente (puede
//    haber dos a la vez). Al subir, todo al revés.
//
//  · INCLINACIÓN: según la velocidad de la rueda los bocadillos se inclinan
//    (bajar → izquierda, subir → derecha) y un muelle los endereza.
//
//  · LLEGADA: cuando la mascota ya está colocada en una sección, esa sección
//    (y las de antes) llevan data-guide-arrived y se avisa con 'guide-reach'.
//    Lo usa el párrafo de "Sobre mí" para no empezar a rellenarse antes.
//
//  · SALTOS: si el scroll da un salto de golpe (el botón "Hablemos" del inicio, Inicio / Fin…), la
//    mascota y los bocadillos se colocan en el acto, sin recorrer todo el camino.
//
//  · ROPA: al llegar a una sección se pone la suya (WEAR) y al irse se la quita.
//    Una sección puede cambiar la pose con data-pose (la 404, al acabar el juego).
// ─────────────────────────────────────────────────────────────
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { GuideSide, Theme } from '../../i18n/content';
import { sfx } from '../../lib/sound';
import { calm } from '../../lib/motion';
import type { Mascot, Pose as MascotPose, OutfitName, Gesture } from '../mascot/Mascot';
import { length } from './Typed';

export type Section = { id: string; theme: Theme; side: GuideSide };
export type TourBubble = { key: string; sec: number; line: number; typed: number };
type Life = { o: number; e: number; y: number }; // opacidad · cuánto está aún dentro de la mascota (1 → 0) · subida en px

// Qué hace la mascota en cada sección (el resto: gestos de explicar, 'point') y su tamaño (1 = normal).
// Solo saluda con la mano en el inicio (y en la 404, que es su propia página). En "Sobre mí" lo cuenta ella y en
// la trayectoria reparte las cartas ('deal': el abanico en una mano y la siguiente en la otra). En la playa, pesca ('fish')
const ACT: Record<string, MascotPose> = { top: 'wave', about: 'tell', experience: 'deal', stack: 'idle', notfound: 'wave', river: 'fish' };
const SIZE: Record<string, number> = { top: 1.22, contact: 1.22, notfound: 1.22 };
// en móvil, donde va en el centro (inicio, contacto y 404), un poco más grande; en la playa, algo menos (va a la
// derecha, como en escritorio: con la caña, en el centro no cabía)
const SIZE_NARROW: Record<string, number> = { top: 1.4, contact: 1.4, notfound: 1.4, river: 1.15 };
// Ropa de cada sección: corbata en la trayectoria, auriculares en la consola y gorro de pescador en la app de pesca (en
// la playa se la cambia Guide: sale del agua con las gafas de buceo y se pone el gorro)
const WEAR: Record<string, OutfitName[]> = { experience: ['tie'], console: ['phones'], fishing: ['hat'] };
// El gesto con el que acompaña cada frase, en el orden de sus frases (content.ts → guide; si falta, 'present': la
// mano abierta hacia el contenido). En móvil, 'point' pasa a 'pointUp': ahí el contenido queda ENCIMA de la mascota
const SCRIPT: Record<string, Gesture[]> = {
  // proyecto final · consola desde cero (lo explica) · Godot · Raspberry Pi · la web (la señala) · GitHub, en el botón
  // de arriba
  console: ['present', 'explain', 'present', 'explain', 'point', 'pointUp'],
  // proyecto actual · capturas, spots y sesiones (lo explica) · web y móvil (lo señala) · "dos de mis pasiones" (el
  // pulgar arriba)
  fishing: ['present', 'explain', 'point', 'thumbsUp'],
  // "Aquí concluye el recorrido" (¡tachán!) · escríbeme (señala el email)
  contact: ['tada', 'point'],
};

// Vida de cada frase, en "tramos" de scroll (1 = lo que dura su frase)
const EMERGE = 0.45;    // 0 → EMERGE: sale de la mascota
const TYPE_SHARE = 0.6; // 0 → TYPE_SHARE: se escribe
const LEAVE = 0.42;     // 1 → 1 + LEAVE: se va por arriba (solapa con la siguiente)
const MARGIN = 0.08;    // antes y después sigue montado (invisible) para que el suavizado acabe
const RISE = 28;        // px que sube mientras está en su sitio
const AWAY = 170;       // px que sube al irse (en móvil, AWAY_NARROW: no pasa por encima del contenido)
const AWAY_NARROW = 60;
const TILT = 4.5;       // grados máximos de inclinación
const INERTIA = 9;      // suavizado de los bocadillos (por segundo): más bajo = más suave y con más inercia
const GLIDE = 4;        // "muelle" del viaje de la mascota: arranca y frena con suavidad (más bajo = más lento)

const smooth = (k: number) => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c); };

/** Dónde está un bocadillo según su punto de vida t */
function life(t: number, keep: boolean, away: number): Life {
  if (t < EMERGE) { const k = smooth(t / EMERGE); return { o: k, e: 1 - k, y: 0 }; }
  const rest = (-Math.min(t - EMERGE, 1 - EMERGE) / (1 - EMERGE)) * RISE;
  if (t <= 1 || keep) return { o: 1, e: 0, y: rest };
  const k = smooth((t - 1) / LEAVE);
  return { o: 1 - k, e: 0, y: rest - k * away };
}

/** Lo mismo en modo calma: sin moverse de su sitio. Como ahí se pisarían, se turnan: la que se va se funde
 *  del todo (1 → 1 + CALM_OUT) antes de que aparezca la siguiente (CALM_OUT → CALM_IN; dentro de una sección,
 *  la t de la siguiente es la de la anterior menos 1) */
const CALM_OUT = 0.15, CALM_IN = 0.35;
function lifeCalm(t: number, keep: boolean): Life {
  const o = t < CALM_IN ? smooth((t - CALM_OUT) / (CALM_IN - CALM_OUT))
    : t <= 1 || keep ? 1 : 1 - smooth((t - 1) / CALM_OUT);
  return { o, e: 0, y: 0 };
}

interface TourOpts {
  sections: Section[];
  lines: Record<string, string[]>;
  root: RefObject<HTMLDivElement | null>;
  mascot: RefObject<Mascot | null>;
  /** sale una frase nueva (para quitar las frases puntuales) */
  onNewLine: () => void;
  /** la ropa la lleva el recorrido (WEAR); en la 404 la lleva el juego */
  wardrobe?: boolean;
}

export function useTour({ sections, lines, root, mascot, onNewLine, wardrobe = true }: TourOpts) {
  const first = lines[sections[0].id]?.[0] ?? '';
  const [bubbles, setBubbles] = useState<TourBubble[]>(first ? [{ key: '0-0', sec: 0, line: 0, typed: length(first) }] : []);
  const [active, setActive] = useState(0);
  const nodes = useRef(new Map<string, HTMLElement>());
  const target = useRef(new Map<string, Life>()); // a dónde tiene que ir cada bocadillo
  const shown = useRef(new Map<string, Life>());  // dónde está ahora (lo sigue con suavidad)
  const newLine = useRef(onNewLine);
  newLine.current = onNewLine;

  const apply = (key: string) => {
    const el = nodes.current.get(key), p = shown.current.get(key);
    if (!el || !p) return;
    el.style.setProperty('--o', p.o.toFixed(3));
    el.style.setProperty('--e', p.e.toFixed(3));
    el.style.setProperty('--y', `${p.y.toFixed(2)}px`);
  };
  /** ref de cada bocadillo */
  const bind = (key: string) => (el: HTMLElement | null) => {
    if (el) { nodes.current.set(key, el); apply(key); } else nodes.current.delete(key);
  };

  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id));
    const n = sections.length;
    const reduced = calm(); // modo calma (lib/motion.ts): se coloca al momento y los bocadillos solo se funden
    const narrow = matchMedia('(max-width: 720px)');
    let pTo = 0, pNow = -1, pVel = 0, pair = '', reached = -1, wearing: string | null = null;
    let prev = { list: '', top: '0-0', active: 0 };

    // Coloca la mascota según la posición del recorrido
    const place = (p: number, dir: number) => {
      const g = root.current;
      if (!g) return;
      const from = Math.min(n - 1, Math.floor(p)), to = Math.min(n - 1, from + 1), m = p - from;
      const a = sections[from], b = sections[to];
      if (pair !== `${from}>${to}`) { // de qué sección a cuál (en móvil, algunas la ponen en el centro: Guide.css)
        pair = `${from}>${to}`;
        Object.assign(g.dataset, { from: a.side, to: b.side, fromId: a.id, toId: b.id });
      }
      const cm = (a.side === 'corner' ? 1 - m : 0) + (b.side === 'corner' ? m : 0); // dentro del círculo de tecnologías
      const S = narrow.matches ? SIZE_NARROW : SIZE;
      const fs = (S[a.id] ?? 1) + ((S[b.id] ?? 1) - (S[a.id] ?? 1)) * m;
      g.style.setProperty('--m', m.toFixed(4));
      g.style.setProperty('--cm', cm.toFixed(4));
      g.style.setProperty('--fs', fs.toFixed(4));
      const now = m < 0.5 ? a : b, nowEl = els[m < 0.5 ? from : to];
      mascot.current?.set({ side: now.side, pose: (nowEl?.dataset.pose as MascotPose) || (ACT[now.id] ?? 'point') });
      mascot.current?.frame(cm);
      mascot.current?.travel(a.side, b.side, m, dir);
      // ya colocada en una sección (casi al final del cruce): se marca y se avisa
      const reach = Math.floor(p + 0.02);
      if (reach !== reached) {
        reached = reach;
        els.forEach((el, i) => el?.toggleAttribute('data-guide-arrived', i <= reach));
        dispatchEvent(new Event('guide-reach'));
      }
      // ropa: la de la sección donde está; mientras camina hacia otra, sin nada (la primera vez, sin animación)
      const at = Math.abs(p - Math.round(p)) < 0.03 ? sections[Math.min(n - 1, Math.round(p))].id : '';
      const outfit = WEAR[at] ?? [], key = outfit.join();
      if (wardrobe && mascot.current && key !== wearing) { mascot.current.wear(outfit, wearing === null); wearing = key; }
    };

    // Suavizado (con inercia) de la posición y de los bocadillos
    let gliding = 0, last = 0;
    const glide = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); // tope: en equipos lentos no se queda atrás
      last = now;
      const f = reduced ? 1 : 1 - Math.exp(-dt * INERTIA);
      let moving = false;
      const before = pNow;
      // muelle críticamente amortiguado: sin el arranque brusco de un suavizado normal y sin pasarse
      if (reduced) pNow = pTo;
      else {
        pVel += (GLIDE * GLIDE * (pTo - pNow) - 2 * GLIDE * pVel) * dt;
        pNow += pVel * dt;
        if (Math.abs(pTo - pNow) < 0.0005 && Math.abs(pVel) < 0.002) { pNow = pTo; pVel = 0; }
      }
      if (pNow !== pTo) moving = true;
      place(pNow, Math.sign(pNow - before));
      for (const [k, to] of target.current) {
        const c = shown.current.get(k);
        if (!c) continue;
        for (const p of ['o', 'e', 'y'] as const) {
          c[p] = Math.abs(to[p] - c[p]) < 0.002 ? to[p] : c[p] + (to[p] - c[p]) * f;
          if (c[p] !== to[p]) moving = true;
        }
        apply(k);
      }
      gliding = moving ? requestAnimationFrame(glide) : 0;
    };
    const kick = () => { if (!gliding) { last = performance.now(); gliding = requestAnimationFrame(glide); } };

    const update = () => {
      ticking = false;
      const mid = innerHeight * 0.5;
      const jump = jumped;
      jumped = false;
      if (jump) shown.current.clear(); // tras un salto, los bocadillos aparecen ya en su sitio

      // Sección activa (la última cuyo borde de arriba ya ha pasado la mitad) y avance hacia la siguiente
      let act = 0;
      els.forEach((el, i) => { if (el && el.getBoundingClientRect().top <= mid) act = i; });
      const next = els[act + 1];
      const m = next ? smooth((innerHeight - next.getBoundingClientRect().top) / mid) : 0;
      // Posición: la suma de lo que ha subido cada sección (de abajo a la mitad de la pantalla). Con secciones
      // altas es act + m; con una corta (en móvil, "Sobre mí") dos cruces se solapan y la mascota pasa de largo
      // por ella sin dar ningún salto
      let pos = 0;
      for (let i = 1; i < n; i++) { const el = els[i]; if (el) pos += smooth((innerHeight - el.getBoundingClientRect().top) / mid); }
      pTo = reduced ? Math.round(pos) : pos;
      if (pNow < 0 || jump) { pNow = pTo; pVel = 0; place(pNow, 0); } // al cargar (o tras un salto): ya en su sitio

      // Bocadillos vivos: los de la sección activa y la anterior (su última frase aún se está yendo)
      const live: TourBubble[] = [];
      let top: TourBubble | null = null; // la frase "actual" (la más nueva que ya ha salido)
      for (const i of [act - 1, act]) {
        const el = els[i];
        const list = lines[sections[i]?.id] ?? [];
        if (!el || !list.length) continue;
        const r = el.getBoundingClientRect();
        const seg = Math.max(1, r.height - mid) / list.length;
        const d = mid - r.top; // px recorridos dentro de la sección
        list.forEach((text, n2) => {
          const b: TourBubble = { key: `${i}-${n2}`, sec: i, line: n2, typed: length(text) };
          let goal: Life, t = (d - n2 * seg) / seg;
          if (i === 0 && n2 === 0) {
            // Saludo del inicio: ya está fuera al cargar y desaparece en el primer tercio del cruce (antes de
            // pasar por encima del título)
            if (act > 1) return;
            goal = { o: act === 0 ? 1 - smooth(m * 3) : 0, e: 0, y: 0 };
            t = 1;
          } else {
            const keep = i === sections.length - 1 && n2 === list.length - 1; // la última frase de la página no se va
            if (t < -MARGIN || (!keep && t > 1 + LEAVE + MARGIN)) return;
            b.typed = Math.round(Math.min(1, t / TYPE_SHARE) * b.typed);
            goal = reduced ? lifeCalm(t, keep) : life(t, keep, narrow.matches ? AWAY_NARROW : AWAY);
          }
          target.current.set(b.key, goal);
          if (!shown.current.has(b.key)) shown.current.set(b.key, { ...goal, o: 0 }); // nuevo: aparece desde transparente
          live.push(b);
          if (i === act && t >= 0) top = b;
        });
      }
      const alive = new Set(live.map((b) => b.key));
      for (const k of [...target.current.keys()]) if (!alive.has(k)) { target.current.delete(k); shown.current.delete(k); }
      kick();

      // React solo se vuelve a pintar si cambian las frases o las letras escritas
      const sig = live.map((b) => `${b.key}:${b.typed}`).join('|');
      const topB = top as TourBubble | null;
      if (topB && topB.key !== prev.top) {
        sfx.pop();
        newLine.current();
        const el = els[topB.sec];
        if (el) el.dataset.line = String(topB.line); // la maqueta cambia según la frase
        const g = SCRIPT[sections[topB.sec].id]?.[topB.line] ?? 'present'; // cada frase, su gesto
        mascot.current?.gesture(narrow.matches && g === 'point' ? 'pointUp' : g);
        mascot.current?.talk(0.5);
      } else if (sig !== prev.list) { sfx.tick(); mascot.current?.talk(0.3); } // suena y "habla" al escribir
      if (act !== prev.active) setActive(act);
      if (sig !== prev.list) setBubbles(live);
      prev = { list: sig, top: topB?.key ?? prev.top, active: act };
    };

    // Inclinación según la velocidad del scroll, con un muelle que la devuelve a 0
    let lastY = scrollY, awayY = scrollY, push = 0, tilt = 0, tilting = 0, ticking = false, jumped = false;
    const spring = () => {
      push *= 0.82;
      tilt += (push - tilt) * 0.2;
      root.current?.style.setProperty('--tilt', `${tilt.toFixed(2)}deg`);
      tilting = Math.abs(tilt) > 0.02 || Math.abs(push) > 0.02 ? requestAnimationFrame(spring) : 0;
    };
    const onScroll = () => {
      const dy = scrollY - lastY;
      lastY = scrollY;
      // un salto de golpe (el botón "Hablemos", Inicio / Fin, la barra de scroll): la mascota y los bocadillos
      // se colocan en el acto, sin recorrer todo el camino (como sebg.ch)
      if (Math.abs(dy) > innerHeight * 1.2) jumped = true;
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
      // si sigues bajando o subiendo con el menú de trucos abierto (o durante un truco), se cierra y sigue el recorrido
      if (Math.abs(scrollY - awayY) > 40) { awayY = scrollY; dispatchEvent(new Event('guide-scroll-away')); }
      if (reduced || jumped) return;
      push = Math.max(-TILT, Math.min(TILT, push - dy * 0.06)); // bajar → izquierda · subir → derecha
      if (!tilting) tilting = requestAnimationFrame(spring);
    };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    addEventListener('guide-ready', onScroll); // la mascota ya ha cargado: que se coloque
    update();
    return () => {
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', onScroll);
      removeEventListener('guide-ready', onScroll);
      cancelAnimationFrame(tilting);
      cancelAnimationFrame(gliding);
    };
  }, [sections, lines]);

  return { bubbles, active, bind };
}
