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
//  botón "Haz un truco"), hablar sin bocadillo (evento 'guide-talk': el párrafo
//  de "Sobre mí" lo dice ella) y dar un saltito (evento 'guide-hop': al subir y
//  bajar de la vagoneta de la trayectoria). Dormida le salen "Zzz"; si le pasas el ratón por la
//  nariz, estornuda. Al cruzar los 720 px de ancho dice "Modo móvil" / "De vuelta a
//  la pantalla grande". En la 404 (prop dressUp), el juego de lanzarle
//  la ropa (dressUp.ts); sus frases se quedan puestas (sticky).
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

type Tricks = { title: string; open: string; hint: string; wake: string; mobile: string; desktop: string; names: Record<Trick, string>; lines: Record<Trick, string[]> };
interface Props {
  sections: Section[]; lines: Record<string, string[]>; back: string; tricks: Tricks;
  /** página 404: se le cae la ropa y hay que lanzársela (frases: se le ha volado / gracias) */
  dressUp?: { lost: string; thanks: string };
}
type SayDetail = string | { text: string; sticky?: boolean };

// cursor encima de la mascota: la mano en pixel art (abierta / agarrando)
const CURSORS = { '--hand-open': handCursor(false), '--hand-closed': handCursor(true) } as React.CSSProperties;

export default function Guide({ sections, lines, back, tricks, dressUp }: Props) {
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
  const sticky = useRef<string | null>(null); // frase que se queda puesta (vuelve tras un truco o una frase puntual)
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false); // haciendo un truco (se esconden los bocadillos del recorrido)
  const [asleep, setAsleep] = useState(false); // dormida: "Zzz" encima de la cabeza
  const timers = useRef<number[]>([]);
  const sayTimer = useRef(0);
  const flags = useRef({ menu: false, busy: false, hinted: false });

  const { bubbles, active, bind } = useTour({ sections, lines, root, mascot, onNewLine: () => setSaid(null), wardrobe: !dressUp });

  /** La mascota dice una frase durante unos segundos (o la deja puesta: sticky) */
  const say = (text: string, ms = 3500, keep = false) => {
    if (keep) sticky.current = text;
    setSaid(text);
    sfx.pop();
    mascot.current?.talk(Math.min(2, text.length * 0.05));
    clearTimeout(sayTimer.current);
    if (!keep) sayTimer.current = window.setTimeout(() => setSaid(sticky.current), ms);
  };
  const openMenu = () => { flags.current.menu = true; setMenu(true); setSaid(null); mascot.current?.thinking(true); sfx.pop(); };
  const closeMenu = () => { flags.current.menu = false; setMenu(false); setSaid(sticky.current); mascot.current?.thinking(false); };
  const stopTrick = (restore = true) => {
    timers.current.forEach(clearTimeout); timers.current = []; flags.current.busy = false; setBusy(false); setSaid(restore ? sticky.current : null);
  };
  /** Hace un truco y dice sus frases en su momento (mascot/tricks.ts) */
  const runTrick = (name: Trick) => {
    closeMenu();
    stopTrick(false);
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
      if (localStorage.getItem('alex-visto') && back) setHello(back);
      localStorage.setItem('alex-visto', '1');
    } catch { /* sin almacenamiento: siempre el primer saludo */ }
  }, [back]);

  // Carga la mascota y, si toca, hace la entrada con la mano
  useEffect(() => {
    let alive = true, cancelCarry = () => {}, typing = 0, stopDress = () => {};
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
          onSleep: (v) => setAsleep(v),
          onNose: () => { if (!flags.current.busy && !flags.current.menu) runTrick('sneeze'); },
        });
      } catch { /* sin WebGL: no se ve la mascota */ }
      if (dressUp && mascot.current) { // 404: sale vestida… y se le cae la ropa
        const m = mascot.current;
        m.wear(['hat', 'glasses', 'phones', 'tie'], true);
        import('./dressUp').then(({ dressUp: play }) => {
          if (!alive) return;
          stopDress = play({
            mascot: m, reduced, lost: dressUp.lost, thanks: dressUp.thanks,
            say: (text) => say(text, 0, true),
            cursor: { open: handCursor(false), closed: handCursor(true) },
            onDone: () => { // señala el botón de volver al inicio
              const sec = document.getElementById(sections[0].id);
              if (sec) sec.dataset.pose = 'point';
              m.set({ pose: 'point' });
              m.gesture(1);
            },
            onLost: () => { // la has agitado y se le ha vuelto a caer: vuelve a saludar
              const sec = document.getElementById(sections[0].id);
              if (sec) delete sec.dataset.pose;
              m.set({ pose: 'wave' });
            },
          });
        });
      }
      dispatchEvent(new Event('guide-ready'));
      const m = mascot.current, fig = figure.current, g = root.current, h = hand.current;
      if (!intro || !m || !fig || !g || !h) { html.classList.remove('carry'); if (!dressUp) setTimeout(() => mascot.current?.talk(1.6), 1100); return; }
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
    const onSay = (e: Event) => {
      const d = (e as CustomEvent<SayDetail>).detail;
      if (typeof d === 'string') say(d); else say(d.text, 3500, d.sticky);
      mascot.current?.poke();
    };
    const onTalk = (e: Event) => mascot.current?.talk((e as CustomEvent<number>).detail);
    const onHop = () => mascot.current?.poke(); // un saltito (la vagoneta de la trayectoria: subir y bajar)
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
    // al estrechar la ventana hasta el modo móvil (o al volver a ensancharla) lo dice, como sebg.ch
    const narrow = matchMedia('(max-width: 720px)');
    const onMode = () => {
      if (flags.current.busy || flags.current.menu) return;
      say(narrow.matches ? tricks.mobile : tricks.desktop, 2600);
      mascot.current?.poke();
    };
    narrow.addEventListener('change', onMode);
    addEventListener('guide-say', onSay);
    addEventListener('guide-talk', onTalk);
    addEventListener('guide-hop', onHop);
    addEventListener('guide-tricks', onTricks);
    addEventListener('guide-trick', onTrick);
    addEventListener('guide-scroll-away', onAway);
    return () => {
      alive = false;
      cancelCarry();
      stopDress();
      clearInterval(typing);
      mascot.current?.destroy();
      mascot.current = null;
      removeEventListener('guide-say', onSay);
      removeEventListener('guide-talk', onTalk);
      removeEventListener('guide-hop', onHop);
      removeEventListener('guide-tricks', onTricks);
      removeEventListener('guide-trick', onTrick);
      removeEventListener('guide-scroll-away', onAway);
      narrow.removeEventListener('change', onMode);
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
      {asleep && <div className="g-zzz" aria-hidden="true"><span>z</span><span>z</span><span>Z</span></div>}
      <div ref={hand} className="g-hand" aria-hidden="true"><PixelHand closed={grab} /></div>
    </div>
  );
}
