// La coreografía de cada truco: una función del segundo s que cambia la postura P.
// (El saco de boxeo no está aquí: depende de tus golpes y va en bag.ts.)

import { sfx } from '../../lib/sound';
import { bell, easeIO, easeOutBack, lerp, seg } from '../../lib/math';
import type { Trick } from './tricks';
import { mixArm, REST, THUMB, type Arm, type Hand, type Target } from './motion';

export interface TrickCtx {
  /** ejecuta fn una sola vez cuando el truco pasa por el segundo "at" (para los sonidos) */
  once: (id: string, at: number, fn: () => void) => void;
  /** brazos de la pose de la sección, para volver a ellos al final */
  rest: { R: Arm; L: Arm };
  /** el contenido queda a la derecha de la mascota */
  contentRight: boolean;
  /** altura (py) con la que solo asoman los ojos por el borde de abajo (el cucú) */
  peek: number;
  /** móvil: la mascota va más grande respecto a la pantalla */
  narrow: boolean;
}

/** Un tiempo del baile, en segundos (la música de sound.ts va al mismo ritmo) */
export const DANCE_BEAT = 0.55;

/** Las manos abiertas junto a las mejillas, con los dedos separados */
const CHEEKS = (wig = 0): Arm => ({ x: -0.55, y: 0, z: 1.15, ex: 0, ez: 1.95, wy: Math.PI, wz: wig });
/** Brazos en jarras: los codos hacia fuera y las manos en la cintura */
const AKIMBO: Arm = { x: 0.3, y: 0, z: 1.0, ex: 0, ez: -1.9 };
/** El "ok" recogido de posar en móvil: con el brazo abierto, la mano se salía de la pantalla */
const THUMB_NARROW = (k: number): Arm => ({ ...THUMB(k), z: 1.4, ez: 1.5 + k });

/** Los dos brazos y las dos manos igual */
function both(P: Target, arm: Arm, hand: Hand) {
  P.R = { ...arm };
  P.L = { ...arm };
  P.handR = P.handL = hand;
}

/** Vuelve a los brazos de la sección */
function backToRest(P: Target, ctx: TrickCtx) {
  P.R = ctx.rest.R;
  P.L = ctx.rest.L;
}

type Step = (s: number, P: Target, ctx: TrickCtx) => void;

// ── Bailar: 4 tiempos de puños, 3 señalando arriba, una vuelta entera y "¡tachán!" ──

const dance: Step = (s, P, ctx) => {
  ctx.once('m', 0, sfx.dance);
  P.eyes = 'happy';
  P.mouth = 'grin';

  const B = DANCE_BEAT, b = s / B;
  const A = 4 * B;       // fin de los puños
  const D = A + 3 * B;   // fin de señalar

  // rebota en cada tiempo y se balancea de lado cada dos
  const groove = 1 - seg(s, D - 0.1, D + 0.1);
  const dip = Math.abs(Math.cos(b * Math.PI)) ** 3; // 1 justo en cada tiempo
  const sway = Math.sin((b * Math.PI) / 2);
  P.py = -0.05 * dip * groove;
  P.sy = 1 - 0.035 * dip * groove;
  P.px = 0.07 * sway * groove;
  P.rz = -0.05 * sway * groove;
  P.hz = 0.06 * Math.sin((b * Math.PI) / 2 + 0.6) * groove;
  P.hx = 0.05 * dip * groove;

  if (s < A) { // los puños junto a los hombros, turnándose
    const a = easeIO(easeIO(0.5 + 0.5 * Math.cos(b * Math.PI))); // 1 = el derecho arriba
    const hi: Arm = { x: -0.8, y: 0, z: 1.6, ex: 0, ez: 2.0 };
    const lo: Arm = { x: -0.8, y: 0, z: 0.7, ex: 0, ez: 1.6 };
    P.R = mixArm(lo, hi, a);
    P.L = mixArm(lo, hi, 1 - a);
    P.handR = P.handL = 'fist';
  } else if (s < D) { // señala arriba en diagonal, un brazo y luego el otro
    const a = easeIO(easeIO(0.5 + 0.5 * Math.cos(((s - A) / B) * Math.PI))); // 1 = el derecho arriba
    const up: Arm = { x: -0.2, y: 0, z: 2.4, ex: 0, ez: 0.15 };
    const down: Arm = { x: -0.3, y: 0, z: 0.6, ex: -0.2, ez: 0.3 };
    P.R = mixArm(down, up, a);
    P.L = mixArm(down, up, 1 - a);
    P.handR = a > 0.5 ? 'point' : 'open';
    P.handL = a > 0.5 ? 'open' : 'point';
    P.rz += -(a - 0.5) * 0.14; // se inclina hacia la mano de arriba y la mira
    P.hy = (a - 0.5) * 0.6;
    P.hx -= 0.1;
  } else if (s < D + 1.1) { // la vuelta, con los brazos un poco abiertos
    ctx.once('spin', D, sfx.whoosh);
    both(P, { x: -0.1, y: 0, z: 0.75, ex: 0, ez: 0.25 }, 'open');
    P.spin = Math.PI * 2 * easeIO(seg(s, D + 0.05, D + 1.05));
    P.py = 0.1 * bell(s, D, D + 1.1);
  } else { // "¡tachán!": un saltito y las manos junto a la cara
    ctx.once('ta', D + 1.1, sfx.tada);
    P.spin = Math.PI * 2;
    P.py = 0.12 * bell(s, D + 1.1, D + 1.4);
    P.browY = 0.05;
    P.mouthS = 1.15;
    if (s < D + 1.7) both(P, CHEEKS(Math.sin(s * 15) * 0.12), 'wave');
    else backToRest(P, ctx);
  }
};

// ── Volar: se agacha, despega con los brazos abiertos, flota y aterriza ──

const fly: Step = (s, P, ctx) => {
  P.look = 0;
  P.eye = 1.15;
  P.browY = 0.05;

  if (s < 0.45) {
    P.sy = 1 - 0.12 * seg(s, 0, 0.45);
    P.mouth = 'o';
    both(P, { x: -0.1, y: 0, z: 1.45, ex: 0, ez: 0.1 }, 'open');
  } else if (s < 3.0) {
    ctx.once('up', 0.45, sfx.whoosh);
    const k = easeIO(seg(s, 0.45, 1.2)) * (1 - easeIO(seg(s, 2.4, 3.0)));
    P.py = k * (0.95 + Math.sin(s * 4) * 0.08);
    P.rz = Math.sin(s * 3) * 0.07;
    P.hx = -0.15;
    P.mouth = 'grin';
    P.eyes = s > 1.2 && s < 2.4 ? 'happy' : 'open';
    both(P, { x: -0.1, y: 0, z: 1.5 + Math.sin(s * 13) * 0.28, ex: 0, ez: 0.1 }, 'open');
  } else {
    ctx.once('land', 3.0, sfx.boing);
    P.sy = 1 - 0.14 * bell(s, 3.0, 3.45);
    P.eyes = 'happy';
    P.mouth = 'grin';
    backToRest(P, ctx);
  }
};

// ── Cucú: se esconde, asoma los ojos, mira a los lados y sale de golpe ──

const peekaboo: Step = (s, P, ctx) => {
  const low = -4.6;
  P.look = 0;

  if (s < 0.7) {
    P.py = low * easeIO(seg(s, 0, 0.45));
    P.eyes = 'happy';
    P.mouth = 'grin';
  } else if (s < 1.65) {
    P.py = lerp(low, ctx.peek, easeIO(seg(s, 0.7, 1.0)));
    P.mouth = 'closed';
    P.browY = 0.03;
    const d = s < 1.3 ? -1 : 1;
    P.gaze = [d * 0.95, 0.05];
    P.hy = d * 0.12;
  } else {
    ctx.once('boo', 1.65, sfx.surprise);
    P.py = lerp(ctx.peek, 0, easeOutBack(seg(s, 1.65, 1.95)));
    P.eye = 1.25;
    P.mouth = 'grin';
    P.mouthS = 1.25;
    P.browY = 0.07;
    if (s > 2.4) P.eyes = 'happy';
    if (s < 3.0) both(P, CHEEKS(Math.sin(s * 16) * 0.12 * (1 - seg(s, 2.3, 2.7))), 'wave');
    else backToRest(P, ctx);
  }
};

// ── Estornudar ──

const sneeze: Step = (s, P, ctx) => {
  if (s < 1.45) {
    ctx.once('a1', 0.3, sfx.ah);
    ctx.once('a2', 0.95, sfx.ah);
    const k = seg(s, 0, 1.45);
    P.hx = -0.22 * k;
    P.open = 1 - 0.55 * k;
    P.browY = 0.06 * k;
    P.browA = 0.25 * k;
    P.mouth = 'o';
    P.mouthS = 0.6 + 0.6 * k;
    P.py = 0.06 * (bell(s, 0.25, 0.55) + bell(s, 0.9, 1.2));
  } else if (s < 1.75) {
    ctx.once('achoo', 1.45, sfx.achoo);
    P.hx = 0.5;
    P.eyes = 'closed';
    P.mouth = 'o';
    P.mouthS = 0.7;
    P.py = -0.12;
    P.sy = 0.92;
  } else {
    P.eyes = 'happy';
    P.mouth = 'closed';
    P.hz = 0.1;
  }
};

// ── Desaparecer: silueta, se deshace en puntos y vuelve ──

const vanish: Step = (s, P, ctx) => {
  P.eyes = s > 2.4 ? 'happy' : 'open';
  P.mouth = s > 2.4 ? 'grin' : 'smile';
  P.sil = s < 1.9 ? seg(s, 0, 0.35) : 0;
  if (s < 1.9) {
    P.dissolve = seg(s, 0.35, 0.95);
  } else {
    P.dissolve = 1 - seg(s, 1.9, 2.7);
    P.noise = 1 - seg(s, 2.7, 3.2);
  }
  ctx.once('v', 0.35, sfx.vanish);
  ctx.once('a', 1.9, sfx.appear);
};

// ── Posar para una foto, con el pulgar arriba ──

const pose: Step = (s, P, ctx) => {
  // con la mano del lado del contenido: la otra, pegada al borde, se saldría de la pantalla
  const arm = ctx.contentRight ? 'R' : 'L';
  const d = arm === 'R' ? 1 : -1;
  P.look = 0;
  P.eyes = 'open';
  P.eye = 1.05;
  P.mouth = 'grin';
  P.mouthS = 1.1;

  if (s >= 2.1) return backToRest(P, ctx);

  const k = seg(s, 0.15, 0.5);
  if (k > 0) {
    P[arm] = (ctx.narrow ? THUMB_NARROW : THUMB)(0.18 * bell(s, 0.95, 1.3)); // un golpecito justo con el flash
    P[arm === 'R' ? 'handR' : 'handL'] = 'thumb';
  }
  P.hz = -d * 0.12 * easeIO(k) * (1 - seg(s, 1.8, 2.1)); // se ladea un poco hacia la mano
  P.browY = 0.03 * k;
  P.flash = bell(s, 1.05, 1.35);
  ctx.once('c1', 1.05, sfx.shutter);
};

// ── Enfurruñarse: brazos en jarras, mira de reojo y al final se le pasa ──

const sulk: Step = (s, P, ctx) => {
  const away = ctx.contentRight ? -1 : 1; // hacia el lado contrario al contenido
  ctx.once('h', 0.08, sfx.hmpf);
  ctx.once('h2', 2.35, sfx.hmpf);

  const on = easeIO(seg(s, 0.05, 0.35)) * (1 - easeIO(seg(s, 3.1, 3.5)));
  const peek = easeIO(seg(s, 1.55, 1.8)) * (1 - easeIO(seg(s, 2.25, 2.4)));
  P.spin = away * 0.3 * on;
  P.hy = away * 0.8 * on * (1 - 0.6 * peek);
  P.hx = -0.15 * on * (1 - peek);
  P.sy = 1 - 0.05 * bell(s, 0.08, 0.32) - 0.05 * bell(s, 2.35, 2.6); // al resoplar, se encoge de golpe
  if (on > 0.01) {
    P.R = mixArm(REST, AKIMBO, on);
    P.L = mixArm(REST, AKIMBO, on);
    P.handR = P.handL = 'fist';
  }
  P.look = 0;

  if (s >= 3.1) { // se le pasa
    P.eyes = 'happy';
    P.mouth = 'smile';
    P.hz = away * 0.06 * bell(s, 3.2, 4.4);
    return;
  }
  P.mouth = 'flat';
  P.browA = -0.35 * on;
  if (peek > 0.3) { // de reojo, hacia ti
    P.eyes = 'open';
    P.open = 0.6;
    P.gaze = [-away * 0.95, 0];
  } else {
    P.eyes = 'closed';
  }
};

// ── Pánico: un brazo en alto agitando la mano, de un lado a otro ──

const panic: Step = (s, P, ctx) => {
  ctx.once('a', 0, sfx.panic);
  ctx.once('b', 1.1, sfx.panic);
  ctx.once('c', 2.2, sfx.panic);

  const k = 1 - easeIO(seg(s, 2.75, 3.2));  // al final se calma
  const up = ctx.contentRight ? 'R' : 'L';  // el brazo del lado del contenido (el otro se saldría de la pantalla)
  const st = Math.sin(s * Math.PI * 2.6);   // de un lado a otro

  P.eye = 1.3;
  P.browY = 0.08;
  P.browA = 0.4;
  P.mouth = 'o';
  P.mouthS = 1.1 + 0.15 * Math.abs(Math.sin(s * 11));
  P.look = 0;
  P.px = st * 0.16 * k;
  P.rz = -st * 0.05 * k;
  P.py = Math.abs(Math.cos(s * Math.PI * 2.6)) * 0.05 * k;
  P.hy = st * 0.4 * k;
  P.gaze = [st * 0.9, 0];

  const waving: Arm = { x: -0.3, y: 0, z: 2.5, ex: 0, ez: 0.4 + Math.sin(s * 17) * 0.4, wy: Math.PI, wz: Math.sin(s * 17 - 0.9) * 0.3 };
  P[up] = mixArm(REST, waving, k);
  P[up === 'R' ? 'handR' : 'handL'] = 'wave';
  P[up === 'R' ? 'L' : 'R'] = { x: 0, y: 0, z: 0.3 + Math.sin(s * 23) * 0.04, ex: 0, ez: 0.25 };
};

// ── Hipo ──

const hiccup: Step = (s, P, ctx) => {
  P.mouth = 'closed';
  P.mouthS = 0.8;
  [0.35, 1.35, 2.35].forEach((at, i) => {
    ctx.once('h' + i, at, sfx.hic);
    const k = bell(s, at, at + 0.24);
    if (k <= 0) return;
    P.py += 0.18 * k;
    P.hx -= 0.18 * k;
    P.eye = 1 + 0.3 * k;
    P.browY = 0.07 * k;
    if (k > 0.15) P.mouth = 'o';
  });
};

// ── Mareo: espirales, la cabeza dando vueltas y una sacudida ──

const dizzy: Step = (s, P, ctx) => {
  ctx.once('d', 0, sfx.dizzy);
  if (s < 2.9) {
    const w = s * 5.5;
    P.hz = Math.sin(w) * 0.22;
    P.hx = Math.cos(w) * 0.14;
    P.rz = Math.sin(w + 1) * 0.07;
    P.eyes = 'dizzy';
    P.browA = 0.3;
    P.mouth = 'o';
    P.mouthS = 0.6;
    P.look = 0;
  } else {
    P.hy = Math.sin(s * 32) * 0.3 * (1 - seg(s, 2.9, 3.7));
    P.eye = 1.15;
    P.mouth = 'smile';
  }
};

const STEPS: Partial<Record<Trick, Step>> = { dance, fly, peekaboo, sneeze, vanish, pose, sulk, panic, hiccup, dizzy };

/** Cambia la postura P según el truco y el segundo s */
export function choreograph(name: Trick, s: number, P: Target, ctx: TrickCtx) {
  STEPS[name]?.(s, P, ctx);
}
