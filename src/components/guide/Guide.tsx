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
//  de "Sobre mí" lo dice ella), las cartas de la trayectoria (evento 'guide-cards',
//  de page.ts → cards(): por dónde va el reparto, con el scroll; contesta dónde tiene
//  la carta en la mano, para que la de la página salga volando justo de ahí). Dormida le salen "Zzz"; si le pasas el ratón por la
//  nariz, estornuda. El truco del saco de boxeo no tiene fin: el cursor es un
//  guante de boxeo en 3D que apunta a la mascota (boxGlove.ts), cada clic en ella
//  es un golpe y un clic fuera (o hacer scroll) lo termina. Al cruzar los 720 px
//  de ancho dice "Modo móvil" / "De vuelta a la pantalla grande". En la 404 (prop
//  dressUp), el juego de lanzarle la ropa (dressUp.ts); sus frases se quedan
//  puestas (sticky) y, si estornuda vestida, se le vuela todo.
// ─────────────────────────────────────────────────────────────
import { useEffect, useRef, useState } from 'react';
import { sfx } from '../../lib/sound';
import { calm, setFullMotion, systemReduced } from '../../lib/motion';
import type { Mascot } from '../mascot/Mascot';
import { TRICK_NAMES, TRICK_TIME, type Trick } from '../mascot/tricks';
import { useTour, type Section } from './useTour';
import { carryIn } from './carryIn';
import { Typed, length } from './Typed';
import PixelHand, { handCursor, PixelBurst } from './PixelHand';
import './Guide.css';

type Tricks = { title: string; open: string; hint: string; wake: string; mobile: string; desktop: string; names: Record<Trick, string>; lines: Record<Trick, string[]> };
interface Props {
  sections: Section[]; lines: Record<string, string[]>; back: string; tricks: Tricks;
  /** reducir movimiento: aviso y botón en el saludo del inicio (lib/motion.ts) */
  motion: { calm: string; calmBtn: string; full: string; fullBtn: string };
  /** página 404: se le cae la ropa y hay que lanzársela (frases: se le ha volado / gracias / estornuda vestida) */
  dressUp?: { lost: string; thanks: string; sneeze: string };
}
type SayDetail = string | { text: string; sticky?: boolean };
/** page.ts → cards(): q = la carta de arriba del tapete (con decimales) y total. Con want, la mascota contesta en "at"
 *  dónde tiene la carta en la mano (o dónde la tendría al soltarla), para que la de la página salga de ahí */
type CardsDetail = { q: number; total: number; want?: boolean; at?: { x: number; y: number; w: number; angle: number } | null };

// cursor encima de la mascota: la mano en pixel art (abierta / agarrando)
const CURSORS = { '--hand-open': handCursor(false), '--hand-closed': handCursor(true) } as React.CSSProperties;

export default function Guide({ sections, lines, back, tricks, motion, dressUp }: Props) {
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
  const flags = useRef({ menu: false, busy: false, hinted: false, box: false });
  const [boxing, setBoxing] = useState(false); // saco de boxeo: el cursor es un guante
  const [pows, setPows] = useState<{ id: number; x: number; y: number }[]>([]); // golpes (dónde)
  const glove = useRef<{ hit(x: number, y: number): void; stop(): void } | null>(null); // el puño en 3D (boxGlove.ts)
  const pointer = useRef<{ x: number; y: number } | null>(null); // dónde está el ratón (para sacar el puño ahí)
  const dress = useRef<{ stop(): void; sneeze(line: string): boolean } | null>(null); // el juego de la 404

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
    if (flags.current.box) { // fin del saco de boxeo: se quita el guante
      flags.current.box = false; setBoxing(false);
      mascot.current?.box(false);
      glove.current?.stop(); glove.current = null;
      document.documentElement.classList.remove('boxing');
    }
  };
  /** Hace un truco y dice sus frases en su momento (mascot/tricks.ts) */
  const runTrick = (name: Trick) => {
    closeMenu();
    stopTrick(false);
    clearTimeout(sayTimer.current);
    flags.current.busy = true;
    setBusy(true);
    if (name === 'punch') { // saco de boxeo: sin fin, hasta que haces clic fuera de la mascota
      flags.current.box = true; setBoxing(true);
      mascot.current?.box(true);
      document.documentElement.classList.add('boxing');
      const m = mascot.current;
      if (m) import('./boxGlove').then(({ boxGlove }) => {
        if (!flags.current.box || glove.current) return;
        glove.current = boxGlove({ mascot: m, reduced: calm(), at: pointer.current });
      });
      sfx.ding();
      setSaid(tricks.lines.punch[0]); mascot.current?.talk(0.8);
      sayTimer.current = window.setTimeout(() => setSaid(null), 2800);
      return;
    }
    mascot.current?.trick(name);
    const { dur, lines: at } = TRICK_TIME[name];
    tricks.lines[name].forEach((line, i) => {
      timers.current.push(window.setTimeout(() => {
        // 404: si estornuda vestida, con el "¡achís!" se le vuela la ropa (y lo dice el juego)
        if (name === 'sneeze' && i === at.length - 1 && dressUp && dress.current?.sneeze(dressUp.sneeze)) return;
        setSaid(line); sfx.pop(); mascot.current?.talk(0.8);
      }, (at[i] ?? 0) * 1000));
    });
    timers.current.push(window.setTimeout(stopTrick, dur * 1000 + 300));
  };

  // Si el sistema pide reducir movimiento, el saludo lo dice y ofrece la web completa (o volver a la calma).
  // Solo en el inicio: se va con el saludo en cuanto bajas, sin molestar
  const [motionOffer, setMotionOffer] = useState<'calm' | 'full' | null>(null);
  useEffect(() => { if (!dressUp && systemReduced()) setMotionOffer(calm() ? 'calm' : 'full'); }, [dressUp]);

  useEffect(() => {
    try {
      if (localStorage.getItem('alex-visto') && back) setHello(back);
      localStorage.setItem('alex-visto', '1');
    } catch { /* sin almacenamiento: siempre el primer saludo */ }
  }, [back]);

  // Carga la mascota y, si toca, hace la entrada con la mano
  useEffect(() => {
    let alive = true, cancelCarry = () => {}, typing = 0;
    const html = document.documentElement;
    const reduced = calm(); // modo calma (lib/motion.ts): sin entrada con la mano, sin caminar ni rebotes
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
          dress.current = play({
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
    const onPointer = (e: PointerEvent) => { pointer.current = { x: e.clientX, y: e.clientY }; };
    addEventListener('pointermove', onPointer, { passive: true });
    addEventListener('guide-say', onSay);
    addEventListener('guide-talk', onTalk);
    const onCards = (e: Event) => {
      const d = (e as CustomEvent<CardsDetail>).detail, m = mascot.current;
      if (!m) return;
      if (d.want) d.at = flags.current.busy ? null : m.handCard(); // antes de soltarla: la carta sale de ahí
      m.cards(d.q, d.total);
    };
    addEventListener('guide-cards', onCards);
    addEventListener('guide-tricks', onTricks);
    addEventListener('guide-trick', onTrick);
    addEventListener('guide-scroll-away', onAway);
    return () => {
      alive = false;
      cancelCarry();
      dress.current?.stop(); dress.current = null;
      glove.current?.stop(); glove.current = null;
      removeEventListener('pointermove', onPointer);
      clearInterval(typing);
      mascot.current?.destroy();
      mascot.current = null;
      removeEventListener('guide-say', onSay);
      removeEventListener('guide-talk', onTalk);
      removeEventListener('guide-cards', onCards);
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

  // Saco de boxeo: cada clic IZQUIERDO en la mascota es un golpe (sale un "¡pum!" donde le das) y un clic fuera,
  // o Escape, le quita el guante. El clic derecho y la rueda no hacen nada.
  useEffect(() => {
    if (!boxing) return;
    let id = 0;
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) { if (figure.current?.contains(e.target as Node)) e.preventDefault(); return; }
      if (!figure.current?.contains(e.target as Node)) { stopTrick(); return; }
      e.preventDefault();
      mascot.current?.punch(e.clientX, e.clientY);
      glove.current?.hit(e.clientX, e.clientY);
      const pow = { id: ++id, x: e.clientX, y: e.clientY };
      setPows((l) => [...l.slice(-3), pow]);
      window.setTimeout(() => setPows((l) => l.filter((p) => p !== pow)), 450);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') stopTrick(); };
    addEventListener('pointerdown', onDown, true);
    addEventListener('keydown', onKey);
    return () => { removeEventListener('pointerdown', onDown, true); removeEventListener('keydown', onKey); };
  }, [boxing]);

  // Clic: triple clic (o Intro) → menú de trucos · en la nariz → estornuda · en el resto → se ríe y salta
  const onClick = (e: React.MouseEvent) => {
    if (flags.current.box) return; // saco de boxeo: los golpes van aparte
    if (e.detail === 0 || e.detail >= 3) { openMenu(); return; }
    const hit = mascot.current?.tap(e.clientX, e.clientY) ?? 'body';
    if (hit === 'nose') runTrick('sneeze');
    else if (hit === 'body') sfx.boing();
  };
  // Ratón encima: sorpresa y, la primera vez de la visita, la pista (se puede arrastrar y hacer trucos)
  const onHover = () => {
    if (flags.current.box) return;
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
              {isHello && motionOffer && (
                <span className="g-motion">
                  <span>{motionOffer === 'calm' ? motion.calm : motion.full}</span>
                  <button type="button" onClick={() => setFullMotion(motionOffer === 'calm')}>
                    {motionOffer === 'calm' ? motion.calmBtn : motion.fullBtn}
                  </button>
                </span>
              )}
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
        onContextMenu={(e) => { e.preventDefault(); if (!flags.current.box) openMenu(); }}
        aria-label={`Alex — ${tricks.open}`}
        aria-haspopup="menu"
        aria-expanded={menu}
      >
        <canvas ref={canvas} className="g-canvas" aria-hidden="true" />
      </button>
      {asleep && <div className="g-zzz" aria-hidden="true"><span>z</span><span>z</span><span>Z</span></div>}
      {pows.map((p) => <PixelBurst key={p.id} x={p.x} y={p.y} />)}
      <div ref={hand} className="g-hand" aria-hidden="true"><PixelHand closed={grab} /></div>
    </div>
  );
}
