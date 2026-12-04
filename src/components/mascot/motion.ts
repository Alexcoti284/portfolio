// ─────────────────────────────────────────────────────────────
//  Movimiento de la mascota: poses de los brazos, gestos al explicar
//  y la coreografía de cada truco.
//
//  Cada fotograma se calcula una POSTURA OBJETIVO (Target) y Mascot.ts
//  la persigue con suavidad. Una coreografía es una función del tiempo:
//  recibe el segundo del truco y cambia la postura.
// ─────────────────────────────────────────────────────────────
import { sfx } from '../../lib/sound';
import type { Trick } from './tricks';

// ── Utilidades ──
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** 0 → 1 entre a y b */
export const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
/** 0 → 1 → 0 entre a y b */
export const bell = (t: number, a: number, b: number) => Math.sin(seg(t, a, b) * Math.PI);
export const easeIO = (k: number) => k * k * (3 - 2 * k);
export const easeOutBack = (k: number) => { const c = 1.7; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };

// ── Tipos ──
/** Brazo: giro del hombro (x adelante/atrás, y, z abrir hacia fuera), del codo (ex, ez) y de la muñeca
 *  (wy = girarla sobre sí misma · wz = doblarla de lado, como al decir adiós) */
export interface Arm { x: number; y: number; z: number; ex: number; ez: number; wy?: number; wz?: number }
export type Hand = 'open' | 'wave' | 'point' | 'peace' | 'fist' | 'glove'; // wave = abierta con los dedos separados
export type Eyes = 'open' | 'happy' | 'closed' | 'winkL' | 'winkR';
export type Mouth = 'smile' | 'grin' | 'o' | 'closed' | 'flat';
export type Pose = 'wave' | 'point' | 'tell' | 'ride' | 'idle';
export type Gesture = 'present' | 'point' | 'explain';

/** Postura objetivo de un fotograma */
export interface Target {
  px: number; py: number; rz: number; spin: number; sy: number; // cuerpo entero: posición, ladeo, vuelta, estirón
  hx: number; hy: number; hz: number;                            // cabeza
  eye: number; open: number; browY: number; browA: number; mouthS: number;
  gloves: number; sil: number; dissolve: number; noise: number; flash: number;
  R: Arm; L: Arm;
  eyes: Eyes; mouth: Mouth; handR: Hand; handL: Hand;
  look: number; // 1 = sigue al ratón · 0 = no
}

// ── Poses de los brazos ──
export const REST: Arm = { x: 0, y: 0, z: -0.05, ex: 0, ez: 0 };
/** Saludar (como sebg.ch; solo en el inicio): el brazo abierto hacia fuera, el codo doblado, el antebrazo de pie
 *  y la mano abierta (dedos separados: mano 'wave') junto a la cara, entre la boca y los ojos, con la palma hacia
 *  delante (wy = π: el pulgar hacia la cabeza). Saluda moviendo el antebrazo y la muñeca de lado a lado.
 *  En ráfagas: ~2,5 s saludando y ~2 s con la mano quieta en alto.
 *  waveBeat = cuánto está saludando ahora (0 → 1): con él se ríe con los ojos y ladea la cabeza (Mascot.ts) */
export const WAVE_CYCLE = 4.6;
export const waveBeat = (t: number) => { const c = t % WAVE_CYCLE; return easeIO(seg(c, 0, 0.3)) * (1 - easeIO(seg(c, 2.4, 2.8))); };
export const WAVE = (t: number): Arm => {
  const k = waveBeat(t);
  return { x: 0.2, y: 0, z: 2.0, ex: 0, ez: 1.15 + Math.sin(t * 11) * 0.2 * k, wy: Math.PI, wz: Math.sin(t * 11 - 0.9) * 0.35 * k };
};
/** Dormirse (como sebg.ch): en YAWN segundos los párpados pesan, se cierran y la cabeza cae un poco (sin brazos) */
export const YAWN = 2.4;
/** Cuánto cae la cabeza dormida (hacia delante, en radianes) */
export const NOD = 0.25;
/** Gestos de presentación (brazo del lado del contenido), como quien explica algo en una charla */
export const GESTURES: Gesture[] = ['present', 'point', 'explain'];
export const GEST: Record<Gesture, (t: number) => Arm> = {
  present: (t) => ({ x: -0.2, y: 0, z: 1.1, ex: 0, ez: 0.62 + Math.sin(t * 1.8) * 0.05, wy: 0.65 }),  // mano abierta hacia el contenido
  point: (t) => ({ x: -0.25, y: 0, z: 1.42, ex: 0, ez: 0.12 + Math.sin(t * 2.2) * 0.04 }),          // señalar con el índice
  explain: (t) => ({ x: -0.35, y: 0, z: 0.75, ex: 0, ez: 1.45 + Math.sin(t * 3.2) * 0.2, wy: 0.3 }), // mano levantada que se mueve
};
/** Contarlo él mismo, sin bocadillo ("Sobre mí"): el índice levantado que marca el ritmo mientras habla.
 *  beat: 0 = quieto (solo un vaivén suave) → 1 = hablando */
export const TELL = (t: number, beat: number): Arm => ({
  x: -0.3, y: 0, z: 1.3, ex: 0, // la mano a la altura de la barbilla, el antebrazo de pie
  ez: 1.7 + Math.sin(t * 7.5) * 0.12 * beat + Math.sin(t * 1.6) * 0.04,
  wy: 0.2 + Math.sin(t * 7.5 + 0.8) * 0.15 * beat,
});

/** En la vagoneta de la trayectoria: señala hacia delante, a los letreros, con el brazo por encima del borde
 *  (los gestos de explicar quedarían escondidos detrás de la vagoneta) */
export const RIDE = (t: number): Arm => ({ x: -0.25, y: 0, z: 1.95, ex: 0, ez: 0.1 + Math.sin(t * 2.2) * 0.05 });

export function neutral(t: number, reduced: boolean, R: Arm, L: Arm, hand: Hand): Target {
  return {
    px: 0, py: 0, rz: 0, spin: 0, sy: 1 + (reduced ? 0 : Math.sin(t * 1.7) * 0.008), // respira
    hx: 0, hy: 0, hz: 0, eye: 1, open: 1, browY: 0, browA: 0, mouthS: 1,
    gloves: 0, sil: 0, dissolve: 0, noise: 0, flash: 0,
    R: { ...R }, L: { ...L },
    eyes: 'open', mouth: 'smile', handR: hand, handL: hand, look: 1,
  };
}

// ── Trucos ──
export interface TrickCtx {
  /** dispara fn una sola vez cuando el truco pasa por el segundo "at" (para los sonidos) */
  once: (id: string, at: number, fn: () => void) => void;
  /** brazos de la pose de la sección (para volver a ella al final del truco) */
  rest: { R: Arm; L: Arm };
  /** el contenido queda a la derecha de la mascota */
  contentRight: boolean;
}

/** Cambia la postura P según el truco y el segundo s */
export function choreograph(name: Trick, s: number, P: Target, ctx: TrickCtx) {
  const { once, rest } = ctx;
  const both = (a: Arm, h: Hand) => { P.R = { ...a }; P.L = { ...a }; P.handR = h; P.handL = h; };
  switch (name) {
    case 'dance': {
      once('m', 0, sfx.dance);
      P.eyes = 'happy'; P.mouth = 'grin';
      P.py = Math.abs(Math.sin(s * Math.PI * 2.2)) * 0.14;
      P.rz = Math.sin(s * Math.PI * 1.1) * 0.12;
      P.hz = -P.rz * 0.8; P.hy = Math.sin(s * Math.PI * 1.1) * 0.25;
      const up: Arm = { x: -0.2, y: 0, z: 2.75, ex: 0, ez: 0.25 }, down: Arm = { x: -0.7, y: 0, z: 0.5, ex: -0.4, ez: 0.6 };
      const flip = Math.sin(s * Math.PI * 1.1) > 0;
      P.R = flip ? up : down; P.L = flip ? down : up;
      P.handR = 'point'; P.handL = 'point';
      break;
    }
    case 'fly': { // vuela "un poco": se agacha, despega con los brazos abiertos, flota y aterriza
      P.look = 0; P.eye = 1.15; P.browY = 0.05;
      if (s < 0.45) { P.sy = 1 - 0.12 * seg(s, 0, 0.45); P.mouth = 'o'; both({ x: -0.1, y: 0, z: 1.45, ex: 0, ez: 0.1 }, 'open'); }
      else if (s < 3.0) {
        once('up', 0.45, sfx.whoosh);
        const k = easeIO(seg(s, 0.45, 1.2)) * (1 - easeIO(seg(s, 2.4, 3.0)));
        P.py = k * (0.95 + Math.sin(s * 4) * 0.08); P.rz = Math.sin(s * 3) * 0.07; P.hx = -0.15;
        P.mouth = 'grin'; P.eyes = s > 1.2 && s < 2.4 ? 'happy' : 'open';
        both({ x: -0.1, y: 0, z: 1.5 + Math.sin(s * 13) * 0.28, ex: 0, ez: 0.1 }, 'open');
      } else {
        once('land', 3.0, sfx.boing);
        P.sy = 1 - 0.14 * bell(s, 3.0, 3.45); P.eyes = 'happy'; P.mouth = 'grin'; P.R = rest.R; P.L = rest.L;
      }
      break;
    }
    case 'peekaboo': {
      if (s < 1.5) { P.py = -4.6 * easeIO(seg(s, 0, 0.5)); P.eyes = 'happy'; P.mouth = 'grin'; }
      else {
        once('boo', 1.5, sfx.surprise);
        P.py = -4.6 * (1 - easeOutBack(seg(s, 1.5, 1.85)));
        P.eye = 1.25; P.mouth = 'grin'; P.mouthS = 1.25; P.browY = 0.07;
        both({ x: -0.55, y: 0, z: 2.2, ex: 0, ez: 1.05 }, 'open');
        if (s > 2.9) { P.R = rest.R; P.L = rest.L; }
      }
      break;
    }
    case 'sneeze': {
      if (s < 1.45) {
        once('a1', 0.3, sfx.ah); once('a2', 0.95, sfx.ah);
        const k = seg(s, 0, 1.45);
        P.hx = -0.22 * k; P.open = 1 - 0.55 * k; P.browY = 0.06 * k; P.browA = 0.25 * k;
        P.mouth = 'o'; P.mouthS = 0.6 + 0.6 * k;
        P.py = 0.06 * (bell(s, 0.25, 0.55) + bell(s, 0.9, 1.2));
      } else if (s < 1.75) {
        once('achoo', 1.45, sfx.achoo);
        P.hx = 0.5; P.eyes = 'closed'; P.mouth = 'o'; P.mouthS = 0.7; P.py = -0.12; P.sy = 0.92;
      } else { P.eyes = 'happy'; P.mouth = 'closed'; P.hz = 0.1; }
      break;
    }
    case 'punch': {
      once('ding', 0, sfx.ding);
      P.gloves = s < 4.0 ? 1 : 0;
      P.browA = -0.3; P.mouth = 'flat'; P.hz = Math.sin(s * 6) * 0.07; P.hy = Math.sin(s * 3) * 0.14;
      const guard: Arm = { x: -1.35, y: 0, z: 0.5, ex: -2.0, ez: 0 };
      both(guard, 'glove');
      [0.9, 1.35, 1.8, 2.2, 2.6, 3.0, 3.35].forEach((tj, i) => {
        const k = bell(s, tj, tj + 0.3);
        if (k <= 0) return;
        once('p' + i, tj + 0.13, sfx.punch);
        const a = i % 2 ? P.L : P.R;
        a.x = guard.x - 0.25 * k; a.ex = guard.ex * (1 - k * 0.92); a.z = guard.z - 0.35 * k;
        P.rz = (i % 2 ? 0.06 : -0.06) * k; P.mouth = 'grin';
      });
      break;
    }
    case 'vanish': {
      P.eyes = s > 2.4 ? 'happy' : 'open'; P.mouth = s > 2.4 ? 'grin' : 'smile';
      P.sil = s < 1.9 ? seg(s, 0, 0.35) : 0;
      if (s < 1.9) P.dissolve = seg(s, 0.35, 0.95);
      else { P.dissolve = 1 - seg(s, 1.9, 2.7); P.noise = 1 - seg(s, 2.7, 3.2); }
      once('v', 0.35, sfx.vanish); once('a', 1.9, sfx.appear);
      break;
    }
    case 'pose': { // posa para la foto: la V junto a la cara (guiño) y luego con las dos manos
      // mano junto a la cabeza, dedos hacia arriba y la palma hacia delante
      const vSign = (k: number): Arm => ({ x: -0.35, y: 0, z: 2.6, ex: 0, ez: 0.8 + Math.sin(s * 9) * 0.04 * k });
      const outer = ctx.contentRight ? 'L' : 'R'; // la mano del lado de fuera (no tapa el contenido)
      const d = outer === 'R' ? 1 : -1;
      P.look = 0; P.mouth = 'grin';
      if (s < 1.75) { // una mano: se ladea hacia ella y guiña el ojo de ese lado
        const k = seg(s, 0.15, 0.5);
        if (k > 0) { P[outer] = vSign(k); P[outer === 'R' ? 'handR' : 'handL'] = 'peace'; }
        P.hz = -d * 0.16 * easeIO(k);
        if (s > 0.55) P.eyes = d > 0 ? 'winkR' : 'winkL';
        P.flash = bell(s, 1.0, 1.3);
        once('c1', 1.0, sfx.shutter);
      } else if (s < 3.3) { // las dos manos, saltito y ojos contentos
        both(vSign(1), 'peace');
        P.eyes = 'happy'; P.mouthS = 1.15;
        P.py = 0.1 * bell(s, 1.75, 2.1);
        P.hz = Math.sin(seg(s, 1.75, 2.2) * Math.PI) * d * 0.08;
        P.flash = bell(s, 2.4, 2.7);
        once('c2', 2.4, sfx.shutter);
      } else { P.R = rest.R; P.L = rest.L; P.eyes = 'happy'; }
      break;
    }
    case 'sulk': { // se da la vuelta y mira por encima del hombro
      once('h', 0.15, sfx.hmpf);
      P.spin = Math.PI * (easeIO(seg(s, 0, 0.6)) - easeIO(seg(s, 3.7, 4.3)));
      P.hy = -Math.PI * 0.5 * bell(s, 2.3, 3.4);
      P.sy = 1 + 0.03 * Math.sin(s * 3.5);
      P.browA = -0.35; P.open = 0.7; P.mouth = 'flat'; P.look = 0;
      break;
    }
    case 'panic': {
      once('a', 0, sfx.panic); once('b', 1.4, sfx.panic);
      P.eye = 1.3; P.browY = 0.08; P.browA = 0.4; P.mouth = 'o'; P.mouthS = 1.25;
      P.px = Math.sin(s * 45) * 0.04; P.hz = Math.sin(s * 20) * 0.06;
      P.R = { x: -0.35, y: 0, z: 2.4, ex: 0, ez: 0.4 + Math.sin(s * 18) * 0.5 };
      P.L = { x: -0.35, y: 0, z: 2.4, ex: 0, ez: 0.4 + Math.sin(s * 18 + 1.5) * 0.5 };
      break;
    }
    case 'hiccup': {
      P.mouth = 'closed'; P.mouthS = 0.8;
      [0.35, 1.35, 2.35].forEach((h, i) => {
        once('h' + i, h, sfx.hic);
        const k = bell(s, h, h + 0.24);
        if (k <= 0) return;
        P.py += 0.18 * k; P.hx -= 0.18 * k; P.eye = 1 + 0.3 * k; P.browY = 0.07 * k;
        if (k > 0.15) P.mouth = 'o';
      });
      break;
    }
    case 'dizzy': {
      once('d', 0, sfx.dizzy);
      if (s < 2.9) {
        const w = s * 5.5;
        P.hz = Math.sin(w) * 0.22; P.hx = Math.cos(w) * 0.14; P.rz = Math.sin(w + 1) * 0.07;
        P.open = 0.45; P.browA = 0.3; P.mouth = 'o'; P.mouthS = 0.6; P.look = 0;
      } else { P.hy = Math.sin(s * 32) * 0.3 * (1 - seg(s, 2.9, 3.7)); P.eye = 1.15; P.mouth = 'smile'; }
      break;
    }
  }
}
