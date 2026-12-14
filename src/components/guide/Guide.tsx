// El guía: la mascota fija en pantalla y sus bocadillos.
//
//   useTour.ts        todo lo que va con el scroll      useSpeech.ts      las frases puntuales
//   tourConfig.ts     qué hace en cada sección          useTricks.ts      los trucos y el saco de boxeo
//   useHello.ts       el saludo del inicio              useOverBubble.ts  el bocadillo de encima
//   carryIn.ts        la entrada con la mano            dressUp.ts        el juego de la 404
//   events.ts         cómo le habla el resto de la página
//
// La mascota 3D (../mascot) se carga aparte para no frenar la página.

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent } from 'react';
import { calm } from '../../lib/motion';
import { isNarrow, NARROW } from '../../lib/screen';
import { sfx } from '../../lib/sound';
import type { Mascot } from '../mascot/Mascot';
import { TRICK_NAMES, type Trick } from '../mascot/tricks';
import { carryIn } from './carryIn';
import type { CardsDetail, SayDetail } from './events';
import PixelHand, { handCursor, PixelBurst } from './PixelHand';
import { Typed } from './Typed';
import { useHello } from './useHello';
import { useOverBubble } from './useOverBubble';
import { useSpeech } from './useSpeech';
import { useTour, type Section } from './useTour';
import { useTricks } from './useTricks';
import './Guide.css';

interface Props {
  sections: Section[];
  /** las frases de cada sección */
  lines: Record<string, string[]>;
  /** el saludo de quien ya había entrado */
  back: string;
  tricks: {
    title: string;
    open: string;
    hint: string;
    wake: string;
    mobile: string;
    desktop: string;
    names: Record<Trick, string>;
    lines: Record<Trick, string[]>;
  };
  /** página 404: se le cae la ropa y hay que lanzársela */
  dressUp?: { lost: string; thanks: string; sneeze: string };
}

// cursor encima de la mascota: la mano en pixel art (abierta / agarrando)
const CURSORS = { '--hand-open': handCursor(false), '--hand-closed': handCursor(true) } as CSSProperties;

export default function Guide({ sections, lines, back, tricks, dressUp }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const figure = useRef<HTMLButtonElement>(null);
  const hand = useRef<HTMLDivElement>(null);
  const menuEl = useRef<HTMLDivElement>(null);
  const mascot = useRef<Mascot | null>(null);
  const game = useRef<{ stop(): void; sneeze(line: string): boolean } | null>(null); // el de la 404

  const [grab, setGrab] = useState(true);      // la mano de la entrada: cerrada (la lleva) o abierta
  const [asleep, setAsleep] = useState(false); // "Zzz" encima de la cabeza
  const hinted = useRef(false);                // la pista de "puedes arrastrarme", una vez

  const speech = useSpeech(mascot);
  const hello = useHello(lines[sections[0].id]?.[0] ?? '', back, mascot);
  const trick = useTricks({
    mascot, figure, menuEl, speech,
    lines: tricks.lines,
    onSneeze: () => !!dressUp && !!game.current?.sneeze(dressUp.sneeze),
  });
  // la ropa la pone el recorrido, salvo en la 404
  const { bubbles, active, bind } = useTour({ sections, lines, root, mascot, onNewLine: () => speech.hush(false), wardrobe: !dressUp });
  const gone = useOverBubble(root, trick.menu, speech.said, active);

  // ── Cargar la mascota y escuchar a la página ──
  useEffect(() => {
    let alive = true;
    let cancelCarry = () => {};
    const abort = new AbortController();
    const { signal } = abort;
    const html = document.documentElement;
    const reduced = calm();

    /** 404: sale vestida… y se le cae la ropa */
    const startDressUp = (m: Mascot, texts: NonNullable<Props['dressUp']>) => {
      m.wear(['hat', 'glasses', 'phones', 'tie'], true);
      import('./dressUp').then(({ dressUp: play }) => {
        if (!alive) return;
        game.current = play({
          mascot: m, reduced, section: sections[0].id, lost: texts.lost, thanks: texts.thanks,
          say: (text) => speech.say(text, 0, true),
        });
      });
    };

    /** La entrada con la mano; si no toca, saluda sin más */
    const enter = (intro: boolean) => {
      const m = mascot.current, fig = figure.current, g = root.current, h = hand.current;
      if (!intro || !m || !fig || !g || !h) {
        html.classList.remove('carry');
        if (!dressUp) setTimeout(() => mascot.current?.talk(1.6), 1100);
        return;
      }
      hello.hold();
      html.classList.remove('carry');
      cancelCarry = carryIn({ figure: fig, root: g, hand: h, mascot: m, onRelease: () => setGrab(false), onLanded: hello.type });
    };

    import('../mascot/Mascot').then(({ createMascot }) => {
      if (!alive || !canvas.current) return;
      // Layout pone .carry si se puede animar; solo si se carga arriba del todo
      const intro = html.classList.contains('carry') && scrollY < 80;
      try {
        mascot.current = createMascot(canvas.current, {
          reduced,
          intro,
          onMove: (x, y) => { // los bocadillos la siguen cuando la arrastras, salta…
            root.current?.style.setProperty('--dx', `${x.toFixed(1)}px`);
            root.current?.style.setProperty('--dy', `${y.toFixed(1)}px`);
          },
          onWake: () => speech.say(tricks.wake, 3000),
          onSleep: setAsleep,
          onNose: () => { if (!trick.flags.current.busy && !trick.flags.current.menu) trick.runTrick('sneeze'); },
        });
      } catch { /* sin WebGL: no se ve la mascota */ }
      if (dressUp && mascot.current) startDressUp(mascot.current, dressUp);
      dispatchEvent(new Event('guide-ready'));
      enter(intro);
    });

    // lo que le pide el resto de la página (events.ts)
    const listen = <T,>(type: string, fn: (detail: T) => void) => {
      addEventListener(type, (e) => fn((e as CustomEvent<T>).detail), { signal });
    };
    listen<SayDetail>('guide-say', (d) => {
      if (typeof d === 'string') speech.say(d);
      else speech.say(d.text, 3500, d.sticky);
      mascot.current?.poke();
    });
    listen<number>('guide-talk', (sec) => mascot.current?.talk(sec));
    listen<CardsDetail>('guide-cards', (d) => {
      const m = mascot.current;
      if (!m) return;
      if (d.want) d.at = trick.flags.current.busy ? null : m.handCard();
      m.cards(d.q, d.total);
    });
    listen('guide-tricks', trick.openMenu);
    listen<Trick | undefined>('guide-trick', trick.requestTrick);
    listen('guide-scroll-away', trick.interrupt);

    // al cruzar los 720 px de ancho, lo dice
    const narrow = matchMedia(NARROW);
    narrow.addEventListener('change', () => {
      if (trick.flags.current.busy || trick.flags.current.menu) return;
      speech.say(isNarrow() ? tricks.mobile : tricks.desktop, 2600);
      mascot.current?.poke();
    }, { signal });

    addEventListener('pointermove', (e) => { trick.pointer.current = { x: e.clientX, y: e.clientY }; }, { passive: true, signal });

    return () => {
      alive = false;
      abort.abort();
      cancelCarry();
      game.current?.stop();
      game.current = null;
      trick.dispose();
      hello.stop();
      speech.stopTimer();
      mascot.current?.destroy();
      mascot.current = null;
    };
  }, []);

  // ── La figura ──

  /** Triple clic (o Intro) → menú de trucos · en la nariz → estornuda · en el resto → se ríe y salta */
  const onClick = (e: ReactMouseEvent) => {
    if (trick.flags.current.box) return; // en el saco de boxeo los golpes van aparte
    if (e.detail === 0 || e.detail >= 3) return trick.openMenu();
    const where = mascot.current?.tap(e.clientX, e.clientY) ?? 'body';
    if (where === 'nose') trick.runTrick('sneeze');
    else if (where === 'body') sfx.boing();
  };

  /** Ratón encima: sorpresa y, la primera vez de la visita, la pista */
  const onHover = () => {
    if (trick.flags.current.box) return;
    sfx.surprise();
    if (hinted.current || trick.menu || trick.busy) return;
    hinted.current = true;
    try {
      if (sessionStorage.getItem('alex-pista')) return;
      sessionStorage.setItem('alex-pista', '1');
    } catch { /* sin almacenamiento */ }
    speech.say(tricks.hint, 4500);
  };

  // ── Pintar ──

  const { menu } = trick;
  const { said } = speech;
  const aside = menu || !!said || trick.busy; // los bocadillos del recorrido se apartan
  const cur = sections[active];
  const nudged = (nudge: number) => ({ '--nudge': `${nudge}px` }) as CSSProperties;

  const menuBody = (
    <>
      <p className="g-menu-title"><Typed text={tricks.title} /></p>
      <div className="g-menu">
        {TRICK_NAMES.map((n) => <button key={n} type="button" role="menuitem" onClick={() => trick.runTrick(n)}>{tricks.names[n]}</button>)}
      </div>
    </>
  );

  return (
    // data-from/-to ya en el HTML (luego los pone useTour): la mascota sale en su sitio desde el primer pintado
    <div
      ref={root}
      className={`guide t-${cur.theme} side-${cur.side}${aside ? ' aside' : ''}`}
      style={CURSORS}
      data-from={sections[0].side}
      data-to={sections[0].side}
      data-from-id={sections[0].id}
      data-to-id={sections[0].id}
    >
      {/* Bocadillos del recorrido */}
      {bubbles.map((b) => {
        const s = sections[b.sec];
        const isHello = b.key === '0-0';
        return (
          <p
            key={b.key}
            ref={bind(b.key)}
            className={`g-bubble dots-shadow t-${s.theme} side-${s.side}${isHello ? ` hello${hello.waiting ? ' wait' : ''}` : ''}`}
            aria-live={!aside && b.sec === active ? 'polite' : undefined}
            aria-hidden={aside || undefined}
          >
            <Typed text={isHello ? hello.text : lines[s.id][b.line]} typed={isHello ? hello.typed : b.typed} />
          </p>
        );
      })}

      {/* El de encima que se está yendo */}
      {gone.map((g) => g.menu ? (
        <div key={`gone-${g.id}`} className="g-bubble dots-shadow said menu g-leave" style={nudged(g.nudge)} aria-hidden="true" inert>{menuBody}</div>
      ) : (
        <p key={`gone-${g.id}`} className="g-bubble dots-shadow said g-leave" style={nudged(g.nudge)} aria-hidden="true"><Typed text={g.text ?? ''} /></p>
      ))}

      {/* El de encima: el menú o una frase puntual */}
      {menu ? (
        <div ref={menuEl} className="g-bubble dots-shadow said menu" role="menu" aria-label={tricks.title.replaceAll('*', '')}>{menuBody}</div>
      ) : said ? (
        <p className="g-bubble dots-shadow said" key={`say-${said}`} aria-live="polite"><Typed text={said} /></p>
      ) : null}

      <button
        ref={figure}
        type="button"
        className="g-figure"
        onClick={onClick}
        onMouseEnter={onHover}
        onContextMenu={(e) => {
          e.preventDefault();
          if (!trick.flags.current.box) trick.openMenu();
        }}
        aria-label={`Alex — ${tricks.open}`}
        aria-haspopup="menu"
        aria-expanded={menu}
      >
        <canvas ref={canvas} className="g-canvas" aria-hidden="true" />
      </button>

      {asleep && <div className="g-zzz" aria-hidden="true"><span>z</span><span>z</span><span>Z</span></div>}
      {trick.pows.map((p) => <PixelBurst key={p.id} x={p.x} y={p.y} />)}
      <div ref={hand} className="g-hand" aria-hidden="true"><PixelHand closed={grab} /></div>
    </div>
  );
}
