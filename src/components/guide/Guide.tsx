// ─────────────────────────────────────────────────────────────
//  El guía: la mascota fija en pantalla y sus bocadillos.
//
//  · useTour.ts   → todo lo que va con el scroll (bocadillos, cambio de lado, círculo…)
//  · carryIn.ts   → la entrada al cargar (una mano la trae colgando)
//  · ../mascot    → la mascota 3D (three.js, se carga aparte para no frenar la página)
//
//  Además: frases puntuales (evento 'guide-say', p. ej. "¡Copiado!"), la pista
//  de la primera vez, despertarse, el menú de trucos (triple clic, clic derecho,
//  Intro o el evento 'guide-tricks'), un truco al azar (evento 'guide-trick' del
//  botón "Haz un truco") y hablar sin bocadillo (evento 'guide-talk': el párrafo
//  de "Sobre mí" lo dice ella).
// ─────────────────────────────────────────────────────────────
import { useEffect, useRef, useState } from 'react';
import { sfx } from '../../lib/sound';
import type { Mascot } from '../mascot/Mascot';
import { TRICK_NAMES, TRICK_TIME, type Trick } from '../mascot/tricks';
import { useTour, type Section } from './useTour';
import { carryIn } from './carryIn';
import { Typed, length } from './Typed';
import PixelHand, { handCursor } from './PixelHand';
import './Guide.css';

type Tricks = { title: string; open: string; hint: string; wake: string; names: Record<Trick, string>; lines: Record<Trick, string[]> };
interface Props { sections: Section[]; lines: Record<string, string[]>; back: string; tricks: Tricks }

// cursor encima de la mascota: la mano en pixel art (abierta / agarrando)
const CURSORS = { '--hand-open': handCursor(false), '--hand-closed': handCursor(true) } as React.CSSProperties;

export default function Guide({ sections, lines, back, tricks }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const figure = useRef<HTMLButtonElement>(null);
  const hand = useRef<HTMLDivElement>(null);
  const menuEl = useRef<HTMLDivElement>(null);
  const mascot = useRef<Mascot | null>(null);

  // Saludo del inicio: si ya habías entrado antes, "has vuelto" (se recuerda en este navegador)
  const [hello, setHello] = useState(lines[sections[0].id]?.[0] ?? '');
  const helloRef = useRef(hello);
  helloRef.current = hello;
  const [helloTyped, setHelloTyped] = useState(Infinity); // con la entrada animada se escribe solo
  const [helloWait, setHelloWait] = useState(false);      // escondido mientras la mano trae a la mascota
  const [grab, setGrab] = useState(true);                 // mano cerrada (la lleva) o abierta (la suelta)

  // Frases puntuales y trucos
  const [said, setSaid] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false); // haciendo un truco (se esconden los bocadillos del recorrido)
  const timers = useRef<number[]>([]);
  const sayTimer = useRef(0);
  const flags = useRef({ menu: false, busy: false, hinted: false });

  const { bubbles, active, bind } = useTour({ sections, lines, root, mascot, onNewLine: () => setSaid(null) });

  /** La mascota dice una frase durante unos segundos */
  const say = (text: string, ms = 3500) => {
    setSaid(text);
    sfx.pop();
    mascot.current?.talk(Math.min(2, text.length * 0.05));
    clearTimeout(sayTimer.current);
    sayTimer.current = window.setTimeout(() => setSaid(null), ms);
  };
  const openMenu = () => { flags.current.menu = true; setMenu(true); setSaid(null); mascot.current?.thinking(true); sfx.pop(); };
  const closeMenu = () => { flags.current.menu = false; setMenu(false); mascot.current?.thinking(false); };
  const stopTrick = () => { timers.current.forEach(clearTimeout); timers.current = []; flags.current.busy = false; setBusy(false); setSaid(null); };
  /** Hace un truco y dice sus frases en su momento (mascot/tricks.ts) */
  const runTrick = (name: Trick) => {
    closeMenu();
    stopTrick();
    clearTimeout(sayTimer.current);
    flags.current.busy = true;
    setBusy(true);
    mascot.current?.trick(name);
    const { dur, lines: at } = TRICK_TIME[name];
    tricks.lines[name].forEach((line, i) => {
      timers.current.push(window.setTimeout(() => { setSaid(line); sfx.pop(); mascot.current?.talk(0.8); }, (at[i] ?? 0) * 1000));
    });
    timers.current.push(window.setTimeout(stopTrick, dur * 1000 + 300));
  };

  useEffect(() => {
    try {
      if (localStorage.getItem('alex-visto')) setHello(back);
      localStorage.setItem('alex-visto', '1');
    } catch { /* sin almacenamiento: siempre el primer saludo */ }
  }, [back]);

  // Carga la mascota y, si toca, hace la entrada con la mano
  useEffect(() => {
    let alive = true, cancelCarry = () => {}, typing = 0;
    const html = document.documentElement;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    import('../mascot/Mascot').then(({ createMascot }) => {
      if (!alive || !canvas.current) return;
      // Layout pone .carry si se puede animar; solo si se carga arriba del todo
      const intro = html.classList.contains('carry') && scrollY < 80;
      try {
        mascot.current = createMascot(canvas.current, {
          reduced,
          intro,
          // los bocadillos siguen a la mascota cuando la arrastras, salta…
          onMove: (x, y) => { root.current?.style.setProperty('--dx', `${x.toFixed(1)}px`); root.current?.style.setProperty('--dy', `${y.toFixed(1)}px`); },
          onWake: () => say(tricks.wake, 3000),
        });
      } catch { /* sin WebGL: no se ve la mascota */ }
      dispatchEvent(new Event('guide-ready'));
      const m = mascot.current, fig = figure.current, g = root.current, h = hand.current;
      if (!intro || !m || !fig || !g || !h) { html.classList.remove('carry'); setTimeout(() => mascot.current?.talk(1.6), 1100); return; }
      setHelloWait(true);
      setHelloTyped(0);
      html.classList.remove('carry');
      cancelCarry = carryIn({
        figure: fig, root: g, hand: h, mascot: m,
        onRelease: () => setGrab(false),
        onLanded: () => { // aparece el saludo y se escribe solo
          setHelloWait(false);
          const total = length(helloRef.current), t1 = performance.now();
          typing = window.setInterval(() => {
            const n = Math.min(total, Math.round(((performance.now() - t1) / 900) * total));
            setHelloTyped(n); sfx.tick(); mascot.current?.talk(0.2);
            if (n >= total) { clearInterval(typing); setHelloTyped(Infinity); }
          }, 30);
        },
      });
    });

    // Otros componentes hacen hablar a la mascota, abren el menú o le piden un truco
    const onSay = (e: Event) => { say((e as CustomEvent<string>).detail); mascot.current?.poke(); };
    const onTalk = (e: Event) => mascot.current?.talk((e as CustomEvent<number>).detail);
    const onTricks = () => openMenu();
    let lastTrick = '';
    const onTrick = () => { // uno al azar, que no repita el anterior
      const pick = TRICK_NAMES.filter((n) => n !== lastTrick);
      const name = pick[Math.floor(Math.random() * pick.length)];
      lastTrick = name;
      runTrick(name);
    };
    // al hacer scroll: se cierra el menú y, si estaba haciendo un truco, vuelven los bocadillos del recorrido
    const onAway = () => { if (flags.current.menu) closeMenu(); if (flags.current.busy) stopTrick(); };
    addEventListener('guide-say', onSay);
    addEventListener('guide-talk', onTalk);
    addEventListener('guide-tricks', onTricks);
    addEventListener('guide-trick', onTrick);
    addEventListener('guide-scroll-away', onAway);
    return () => {
      alive = false;
      cancelCarry();
      clearInterval(typing);
      mascot.current?.destroy();
      mascot.current = null;
      removeEventListener('guide-say', onSay);
      removeEventListener('guide-talk', onTalk);
      removeEventListener('guide-tricks', onTricks);
      removeEventListener('guide-trick', onTrick);
      removeEventListener('guide-scroll-away', onAway);
      timers.current.forEach(clearTimeout);
      clearTimeout(sayTimer.current);
    };
  }, []);

  // Menú abierto: se cierra con Escape o haciendo clic fuera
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
    return () => { removeEventListener('keydown', onKey); removeEventListener('pointerdown', onDown); };
  }, [menu]);

  // Clic: triple clic (o Intro) → menú de trucos · en la nariz → estornuda · en el resto → se ríe y salta
  const onClick = (e: React.MouseEvent) => {
    if (e.detail === 0 || e.detail >= 3) { openMenu(); return; }
    const hit = mascot.current?.tap(e.clientX, e.clientY) ?? 'body';
    if (hit === 'nose') runTrick('sneeze');
    else if (hit === 'body') sfx.boing();
  };
  // Ratón encima: sorpresa y, la primera vez de la visita, la pista (se puede arrastrar y hacer trucos)
  const onHover = () => {
    sfx.surprise();
    if (flags.current.hinted || menu || busy) return;
    flags.current.hinted = true;
    try { if (sessionStorage.getItem('alex-pista')) return; sessionStorage.setItem('alex-pista', '1'); } catch { /* sin almacenamiento */ }
    say(tricks.hint, 4500);
  };

  const cur = sections[active];
  return (
    <div ref={root} className={`guide t-${cur.theme} side-${cur.side}`} style={CURSORS}>
      {menu ? (
        <div ref={menuEl} className="g-bubble dots-shadow said menu" role="menu" aria-label={tricks.title.replaceAll('*', '')}>
          <p className="g-menu-title"><Typed text={tricks.title} /></p>
          <div className="g-menu">
            {TRICK_NAMES.map((n) => <button key={n} type="button" role="menuitem" onClick={() => runTrick(n)}>{tricks.names[n]}</button>)}
          </div>
        </div>
      ) : said ? (
        <p className="g-bubble dots-shadow said" key={`say-${said}`} aria-live="polite"><Typed text={said} /></p>
      ) : busy ? null : (
        bubbles.map((b) => {
          const s = sections[b.sec];
          const isHello = b.key === '0-0';
          return (
            <p
              key={b.key}
              ref={bind(b.key)}
              className={`g-bubble dots-shadow t-${s.theme} side-${s.side}${isHello ? ` hello${helloWait ? ' wait' : ''}` : ''}`}
              aria-live={b.sec === active ? 'polite' : undefined}
            >
              <Typed text={isHello ? hello : lines[s.id][b.line]} typed={isHello ? helloTyped : b.typed} />
            </p>
          );
        })
      )}
      <button
        ref={figure}
        type="button"
        className="g-figure"
        onClick={onClick}
        onMouseEnter={onHover}
        onContextMenu={(e) => { e.preventDefault(); openMenu(); }}
        aria-label={`Alex — ${tricks.open}`}
        aria-haspopup="menu"
        aria-expanded={menu}
      >
        <canvas ref={canvas} className="g-canvas" aria-hidden="true" />
      </button>
      <div ref={hand} className="g-hand" aria-hidden="true"><PixelHand closed={grab} /></div>
    </div>
  );
}
