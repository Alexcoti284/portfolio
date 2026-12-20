// Trayectoria: las cartas de presentación (Path.astro) y su reparto.
//
// Todo sale de UN número, q (la carta de arriba del tapete, con decimales), que sigue al scroll con un muelle. La
// frase n de la mascota sale cuando has bajado n tramos (las mismas cuentas que guide/useTour.ts) y cada carta se
// lanza durante la suya (content.ts → path.deal).
//
// La mascota tiene las cartas en la mano: en cada fotograma se le pasa q (evento 'guide-cards') y ella coloca el
// brazo (mascot/deal.ts). Justo al soltar una, contesta dónde la tenía y la de la página sale de ahí, con el mismo
// tamaño y giro. Vuela en arco, se da la vuelta a medio camino y cae con su frase. Cuando llega otra encima,
// "pasa": gira hacia la mascota y forma un abanico. Al subir, todo se deshace.
import { THROW } from '../components/mascot/deal';
import type { CardsDetail } from '../components/guide/events';
import { calm } from '../lib/motion';
import { clamp, clamp01, smooth } from '../lib/math';
import { sfx } from '../lib/sound';

// ── Ajustes ──

const STIFFNESS = 11;  // muelle de q (más bajo = más lento)
const CATCH = 0.3;     // si q se queda más atrás que esto, el muelle aprieta (como mucho ×2)
const THROW_AT = [-0.3, 0.55] as const; // cuándo vuela cada carta, en tramos desde que empieza a salir su frase
const SPIN = 300;      // grados que gira en el aire (si no se sabe cómo la tenía en la mano)

const RELEASE = THROW.RELEASE;

// ── Tipos ──

/** De dónde sale (dentro del cuadrado): centro, escala y giro */
type From = { x: number; y: number; s: number; a: number };

interface Card {
  el: HTMLElement;
  turns: HTMLElement[];
  shade: HTMLElement | null;
  tilt: number; // lo torcida que cae
  // centro y medidas en reposo, dentro del cuadrado
  x: number;
  y: number;
  w: number;
  h: number;
  from: From | null; // dónde la tenía la mascota al soltarla
}

/** Cómo se pinta una carta en un momento dado */
interface Place {
  x: number;
  y: number;
  scale: number;
  rot: number;
  squash: number; // ancho relativo mientras se da la vuelta
  back: boolean;  // se ve el dorso
  lift: number;   // 0 = recién soltada, 1 = en el tapete (separa la sombra)
}

/** Variables de Path.astro que mandan en el abanico */
type FanStyle = { fan: number; pivot: number; shift: number; shade: number };

// ── Posiciones ──

/** La carta ya en el tapete, con d cartas encima (continuo): su sitio en el abanico */
function resting(c: Card, q: number, k: number, last: number, css: FanStyle): Place {
  const d = Math.max(0, q - k);
  // grados (negativo = hacia la mascota); con shift, todo el abanico gira al otro lado y queda centrado
  const rot =
    c.tilt * (1 - Math.min(1, d)) - css.fan * Math.min(d, last) + css.fan * css.shift * Math.min(last, Math.max(0, q));
  const r = (rot * Math.PI) / 180;
  const radius = css.pivot * c.h;
  return { x: radius * Math.sin(r), y: radius * (1 - Math.cos(r)), scale: 1, rot, squash: 1, back: false, lift: 1 };
}

/** La carta en el aire (f = avance de su lanzamiento): arco desde la mano hasta su sitio */
function flying(c: Card, to: Place, f: number, guess: From, toRight: boolean): Place {
  const t = (f - RELEASE) / (1 - RELEASE);
  const from = c.from ?? { ...guess, a: to.rot - (toRight ? SPIN : -SPIN) };
  const e = 1 - (1 - t) ** 2; // sale rápida (la acaba de lanzar) y frena al caer

  // arco: el punto alto, un poco por encima del destino
  const ax = from.x - c.x;
  const ay = from.y - c.y;
  const bx = (ax + to.x) / 2;
  const by = Math.min(ay, to.y) - Math.hypot(ax - to.x, ay - to.y) * 0.12;
  const curve = (a: number, b: number, z: number) => (1 - e) ** 2 * a + 2 * (1 - e) * e * b + e * e * z;

  // desde la mano: con el giro que tenía, más una vuelta entera
  const a0 = c.from ? from.a - (toRight ? 360 : -360) : from.a;
  const flip = smooth((t - 0.15) / 0.6); // 0 = boca abajo, 1 = boca arriba

  return {
    x: curve(ax, bx, to.x),
    y: curve(ay, by, to.y),
    scale: from.s + (1 - from.s) * e,
    rot: a0 + (to.rot - a0) * e,
    squash: Math.max(0.03, Math.abs(Math.cos(Math.PI * (1 - flip)))),
    back: flip < 0.5,
    lift: e,
  };
}

// en píxeles enteros: los puntos, nítidos
const px = (v: number) => Math.round(v * devicePixelRatio) / devicePixelRatio;

function draw(c: Card, p: Place, css: FanStyle) {
  // el filtro de puntos está en la capa que solo se traslada; el giro y el tamaño van por dentro
  c.el.style.transform = `translate(${px(p.x)}px, ${px(p.y)}px)`;
  const inner = `rotate(${p.rot.toFixed(2)}deg) scale(${(p.scale * p.squash).toFixed(4)}, ${p.scale.toFixed(4)})`;
  c.turns.forEach((t) => {
    t.style.transform = inner;
  });

  if (c.shade) {
    // la sombra cae siempre abajo a la derecha de la pantalla: hay que deshacer el giro
    const dist = css.shade * p.lift;
    const a = (p.rot * Math.PI) / 180;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const sx = (dist * cos + dist * sin) / (p.scale * p.squash);
    const sy = (dist * cos - dist * sin) / p.scale;
    c.shade.style.translate = `${sx.toFixed(2)}px ${sy.toFixed(2)}px`;
  }

  c.el.toggleAttribute('data-back', p.back);
}

// ── Reparto ──

export function cards() {
  const stage = document.querySelector<HTMLElement>('[data-cards]');
  const sec = stage?.closest<HTMLElement>('.screen');
  if (!stage || !sec) return;

  const reduced = calm(); // en calma, sin vuelo: aparecen en su sitio
  const lines = Number(stage.dataset.lines) || 1;
  const deal = (stage.dataset.deal ?? '').split(',').map(Number).filter((n) => n > 0);
  const landAt = (k: number) => deal[k] ?? k + 1; // en qué frase cae cada carta

  const els: Card[] = [...stage.querySelectorAll<HTMLElement>('.card')].map((el) => ({
    el,
    turns: [...el.querySelectorAll<HTMLElement>('.turn')],
    shade: el.querySelector<HTMLElement>('.shade'),
    tilt: parseFloat(el.style.getPropertyValue('--t0')) || 0,
    x: 0,
    y: 0,
    w: 0,
    h: 0,
    from: null,
  }));
  const total = els.length;
  const last = total - 1;
  // la figura de la mascota (la pinta React): se guarda mientras siga en la página
  let figure: Element | null = null;
  const figureRect = () => {
    if (!figure?.isConnected) figure = document.querySelector('.g-figure');
    return figure?.getBoundingClientRect();
  };
  const css: FanStyle = { fan: 8, pivot: 0.95, shift: 0, shade: 6 };

  /** q según el scroll: la carta k vuela mientras sale su frase; entre una y otra, el reparto espera */
  const goal = () => {
    const r = sec.getBoundingClientRect();
    const mid = innerHeight * 0.5;
    const segment = Math.max(1, r.height - mid) / lines;
    const u = (mid - r.top) / segment; // tramos bajados
    const [a, z] = THROW_AT;

    for (let k = 0; k <= last; k++) {
      const f = u - landAt(k);
      if (reduced) {
        if (f < 0.1) return k - 1;
        continue;
      }
      if (f < z) return k - 1 + smooth((f - a) / (z - a));
    }
    return last;
  };

  const measure = () => {
    const cs = getComputedStyle(stage);
    css.fan = parseFloat(cs.getPropertyValue('--fan')) || 8;
    css.pivot = parseFloat(cs.getPropertyValue('--pivot')) || 0.95;
    css.shift = parseFloat(cs.getPropertyValue('--shift')) || 0;
    css.shade = parseFloat(cs.getPropertyValue('--shade')) || 6;
    els.forEach((c) => {
      c.w = c.el.offsetWidth;
      c.h = c.el.offsetHeight;
      c.x = c.el.offsetLeft + c.w / 2;
      c.y = c.el.offsetTop + c.h / 2;
    });
  };

  let q = NaN;
  let v = 0;
  let raf = 0;
  let prev = 0;
  let released = -1; // cartas que ya ha soltado
  let landed = -1;   // última carta caída en el tapete

  /** Le dice a la mascota por dónde va el reparto; con want, contesta dónde tiene la carta */
  const tell = (want: boolean) => {
    const detail: CardsDetail = { q, total, want };
    dispatchEvent(new CustomEvent('guide-cards', { detail }));
    return detail.at ?? null;
  };

  /** Un paso del muelle de q hacia `to` */
  const follow = (to: number, dt: number) => {
    const w = STIFFNESS * Math.min(2, 1 + Math.max(0, Math.abs(to - q) - CATCH) * 2);
    const q0 = q;
    v += (w * w * (to - q) - 2 * w * v) * dt;
    q += v * dt;

    // sin pasarse de largo: una carta asomaría de la mano y volvería
    const passed = (to - q0) * (to - q) < 0;
    const settled = Math.abs(to - q) < 0.0005 && Math.abs(v) < 0.002;
    if (passed || settled) {
      q = to;
      v = 0;
    }
  };

  const frame = (now: number) => {
    raf = 0;
    const dt = prev ? Math.min(0.05, (now - prev) / 1000) : 0;
    prev = now;

    const to = goal();
    const jump = Number.isNaN(q) || reduced || Math.abs(to - q) > 1.5; // al cargar o tras un salto: sin vuelo ni sonido
    if (jump) {
      q = to;
      v = 0;
    } else follow(to, dt);

    // ¿acaba de soltar una? ¿o hay una volando sin saber de dónde salió? En los dos casos hay que preguntarlo
    const st = stage.getBoundingClientRect();
    const gone = clamp(Math.floor(q + 1 - RELEASE + 1e-6) + 1, 0, total);
    const thrown = gone === released + 1 && released >= 0 && !jump && dt > 0;
    const lost = els.some((c, k) => !c.from && q - k + 1 >= RELEASE && q - k + 1 < 1);
    const at = tell(thrown || lost);
    const fromHand = (a: NonNullable<typeof at>, c: Card): From => ({
      x: a.x - st.left,
      y: a.y - st.top,
      s: a.w / c.w,
      a: a.angle,
    });

    if (thrown) {
      const c = els[gone - 1];
      c.from = at && c.w ? fromHand(at, c) : null;
      sfx.flick();
    }
    released = gone;

    // si no se sabe dónde la tenía: más o menos donde está su mano
    const fig = figureRect();
    const toRight = !fig || fig.left + fig.width / 2 < innerWidth / 2; // la mascota está a la izquierda
    const guess: From = {
      x: fig ? fig.left + fig.width * (toRight ? 1.05 : -0.05) - st.left : -80,
      y: fig ? Math.min(innerHeight * 0.95, fig.top + fig.height * 0.5) - st.top : innerHeight * 0.7,
      s: 0.15,
      a: 0,
    };

    els.forEach((c, k) => {
      const f = clamp01(q - k + 1); // su lanzamiento: hasta RELEASE, en la mano; 1 = en el tapete
      if (f < RELEASE) {
        c.el.style.opacity = '0';
        c.from = null;
        return;
      }
      if (!c.from && at && c.w && f < 1) c.from = fromHand(at, c);
      c.el.style.opacity = '';
      const rest = resting(c, q, k, last, css);
      draw(c, f < 1 ? flying(c, rest, f, guess, toRight) : rest, css);
    });

    // "tac" al caer en el tapete, solo hacia delante
    const down = Math.floor(q + 0.02);
    if (down > landed && !jump && dt && down >= 0) sfx.card();
    landed = down;

    if (q !== to) raf = requestAnimationFrame(frame);
    else prev = 0;
  };

  const kick = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };

  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', () => {
    measure();
    kick();
  });
  addEventListener('guide-ready', () => {
    released = -1; // la mascota acaba de cargar: que sepa por dónde va
    kick();
  });
  document.fonts?.ready.then(() => {
    measure();
    kick();
  });

  measure();
  kick();
}
