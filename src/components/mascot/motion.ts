// Poses de los brazos y gestos con los que explica. Cada fotograma se calcula una postura objetivo (Target) y
// Mascot.ts la persigue con suavidad. La coreografía de los trucos está en choreograph.ts.

import { THROW } from './deal';
import { bell, easeIO, lerp, seg } from '../../lib/math';

// ── Tipos ──

/** Brazo: giro del hombro (x adelante/atrás, y, z abrir hacia fuera), del codo (ex, ez) y de la muñeca
 *  (wx doblarla hacia delante o atrás · wy girarla sobre sí misma · wz doblarla de lado, como al decir adiós) */
export interface Arm {
  x: number; y: number; z: number;
  ex: number; ez: number;
  wx?: number; wy?: number; wz?: number;
}

// wave = abierta con los dedos separados · hold = sujeta el abanico · pinch = la carta entre los dedos
export type Hand = 'open' | 'wave' | 'point' | 'peace' | 'fist' | 'glove' | 'hold' | 'pinch' | 'thumb';
export type Eyes = 'open' | 'happy' | 'closed' | 'winkL' | 'winkR' | 'dizzy'; // dizzy = espirales que giran
export type Mouth = 'smile' | 'grin' | 'o' | 'closed' | 'flat';

/** Lo que hace en cada sección */
export type Pose = 'wave' | 'point' | 'tell' | 'idle' | 'deal';
/** Gestos al explicar, uno por frase (useTour → SCRIPT) */
export type Gesture = 'present' | 'point' | 'explain' | 'pointUp' | 'thumbsUp' | 'tada';

/** Postura objetivo de un fotograma */
export interface Target {
  // cuerpo entero: posición, ladeo, vuelta y estirón
  px: number; py: number; rz: number; spin: number; sy: number;
  // cabeza
  hx: number; hy: number; hz: number;
  // cara (browD = una ceja más arriba que la otra)
  eye: number; open: number; browY: number; browA: number; browD: number; mouthS: number;
  eyes: Eyes; mouth: Mouth;
  // efectos
  gloves: number; sil: number; dissolve: number; noise: number; flash: number;
  // brazos y manos
  R: Arm; L: Arm; handR: Hand; handL: Hand;
  /** 1 = sigue al ratón · 0 = no */
  look: number;
  /** en los trucos, a dónde miran los ojos (-1…1, como el ratón; x = hacia la derecha de la pantalla) */
  gaze?: [number, number];
}

/** La postura de partida: respirando, sonriendo y con los brazos que se le den */
export function neutral(t: number, reduced: boolean, R: Arm, L: Arm, hand: Hand): Target {
  return {
    px: 0, py: 0, rz: 0, spin: 0, sy: 1 + (reduced ? 0 : Math.sin(t * 1.7) * 0.008),
    hx: 0, hy: 0, hz: 0,
    eye: 1, open: 1, browY: 0, browA: 0, browD: 0, mouthS: 1,
    eyes: 'open', mouth: 'smile',
    gloves: 0, sil: 0, dissolve: 0, noise: 0, flash: 0,
    R: { ...R }, L: { ...L }, handR: hand, handL: hand,
    look: 1,
  };
}

// ── Brazos ──

export const REST: Arm = { x: 0, y: 0, z: -0.05, ex: 0, ez: 0 };

export const mixArm = (a: Arm, b: Arm, k: number): Arm => ({
  x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k),
  ex: lerp(a.ex, b.ex, k), ez: lerp(a.ez, b.ez, k),
  wx: lerp(a.wx ?? 0, b.wx ?? 0, k), wy: lerp(a.wy ?? 0, b.wy ?? 0, k), wz: lerp(a.wz ?? 0, b.wz ?? 0, k),
});

// ── Saludar (solo en el inicio): el antebrazo de pie y la mano abierta junto a la cara ──

/** En ráfagas: ~2,5 s saludando y ~2 s con la mano quieta en alto */
const WAVE_CYCLE = 4.6;

/** Cuánto está saludando ahora (0 → 1): con él se ríe con los ojos y ladea la cabeza */
export const waveBeat = (t: number) => {
  const c = t % WAVE_CYCLE;
  return easeIO(seg(c, 0, 0.3)) * (1 - easeIO(seg(c, 2.4, 2.8)));
};

export const WAVE = (t: number): Arm => {
  const k = waveBeat(t);
  return { x: 0.2, y: 0, z: 2.0, ex: 0, ez: 1.15 + Math.sin(t * 11) * 0.2 * k, wy: Math.PI, wz: Math.sin(t * 11 - 0.9) * 0.35 * k };
};

// ── Gestos al explicar ──
// Las funciones del brazo reciben: t = segundos de la escena · beat = 0 callada → 1 hablando (la mano marca el ritmo)
// s = segundos desde que empezó el gesto, para el "pop" de entrada (en calma llega Infinity: sin pop)

export interface GestureDef {
  /** el brazo del lado del contenido */
  arm: (t: number, beat: number, s: number) => Arm;
  hand: Hand;
  /** el otro brazo, en los gestos con las dos manos */
  other?: (t: number, beat: number, s: number) => Arm;
  otherHand?: Hand;
  // la cara mientras dura: cabeza = [hx (- arriba), hy (hacia el contenido), hz (ladeada hacia él)]
  eyes?: Eyes;
  mouth?: Mouth;
  head?: [number, number, number];
  /** a dónde mira al empezar la frase (x = hacia el contenido) */
  gaze?: [number, number];
  /** los gestos de un momento duran "hold" segundos y siguen con "then" */
  hold?: number;
  then?: Gesture;
}

/** El pulgar arriba ("¡ok!"): el puño delante, a la altura del hombro. k = un golpecito hacia arriba */
export const THUMB = (k = 0): Arm => ({ x: -1.3, y: 0, z: 1.1, ex: -0.4, ez: 0.9 + k, wy: 1.3 });

/** Un brazo del "¡tachán!": la mano abierta junto a la cara, que tiembla un momento al llegar */
const tadaArm = (phase: number) => (t: number, _beat: number, s: number): Arm => (
  { x: -0.3, y: 0, z: 1.25 + 0.1 * bell(s, 0.1, 0.5), ex: 0, ez: 1.6, wy: Math.PI, wz: Math.sin(t * 14 + phase) * 0.18 * (1 - seg(s, 0.9, 1.3)) }
);

export const GESTURES: Record<Gesture, GestureDef> = {
  // la mano abierta hacia el contenido: "esto de aquí"
  present: {
    hand: 'open',
    arm: (t, b) => ({ x: -0.2, y: 0, z: 1.1, ex: 0, ez: 0.62 + Math.sin(t * 1.8) * 0.05 + Math.sin(t * 6.5) * 0.08 * b, wy: 0.65 }),
  },
  // señalar con el índice (la web, la maqueta)
  point: {
    hand: 'point',
    arm: (t, b) => ({ x: -0.25, y: 0, z: 1.42, ex: 0, ez: 0.12 + Math.sin(t * 2.2) * 0.04 + Math.sin(t * 6) * 0.05 * b }),
  },
  // la mano levantada y abierta, que marca el ritmo mientras habla
  explain: {
    hand: 'open',
    arm: (t, b) => ({ x: -0.35, y: 0, z: 0.75, ex: 0, ez: 1.45 + Math.sin(t * 1.7) * 0.06 + Math.sin(t * 6.4) * 0.16 * b, wy: 0.3 + Math.sin(t * 6.4 + 0.7) * 0.15 * b }),
  },
  // señalar hacia arriba, mirando hacia allí
  pointUp: {
    hand: 'point',
    gaze: [0.45, -0.8],
    head: [-0.1, 0.05, 0],
    arm: (t) => ({ x: -0.2, y: 0, z: 1.2, ex: 0, ez: 1.3 + Math.sin(t * 2) * 0.04 }),
  },
  // el pulgar arriba, riendo con los ojos, con un golpecito del puño al llegar
  thumbsUp: {
    hand: 'thumb',
    eyes: 'happy',
    mouth: 'grin',
    head: [0, 0, 0.06],
    hold: 2.2,
    then: 'present',
    arm: (_t, _b, s) => THUMB(0.2 * bell(s, 0.15, 0.55)),
  },
  // "¡tachán!": las dos manos (recogidas: con la mascota grande del contacto, abiertas se saldrían de la pantalla)
  tada: {
    hand: 'wave',
    otherHand: 'wave',
    eyes: 'happy',
    mouth: 'grin',
    hold: 2,
    then: 'present',
    arm: tadaArm(0),
    other: tadaArm(1.4),
  },
};

// ── Contarlo ella, sin bocadillo ("Sobre mí"): el índice levantado que marca el ritmo ──

export const TELL = (t: number, beat: number): Arm => ({
  x: -0.3, y: 0, z: 1.3, ex: 0,
  ez: 1.7 + Math.sin(t * 7.5) * 0.12 * beat + Math.sin(t * 1.6) * 0.04,
  wy: 0.2 + Math.sin(t * 7.5 + 0.8) * 0.15 * beat,
});

// ── Repartir las cartas (trayectoria) ──
// En la mano de fuera, el abanico en alto junto a la cara (FAN_HOLD); en la del lado del contenido, la siguiente a la
// altura del hombro (CARD_HOLD). Se lanza con el scroll, sin tiempos: solo el avance p (deal.ts → THROW).

export const FAN_HOLD = (t: number): Arm => ({ x: -0.95, y: -0.77, z: 0.13 + Math.sin(t * 1.6) * 0.03, ex: 0.35, ez: 2.28, wy: -0.3, wz: 0.35 });
export const CARD_HOLD = (t: number): Arm => ({ x: 0.88, y: -0.57, z: 1.08 + Math.sin(t * 1.6 + 1) * 0.03, ex: 0.02, ez: 1.96, wx: 0.85, wy: 0.01, wz: -0.05 });

/** Coger impulso junto al hombro */
const COCK: Arm = { x: 0.32, y: -1.23, z: 1.28, ex: 0.64, ez: 1.97, wx: 0.43, wy: -0.36, wz: 0.55 };
/** Justo al soltarla: el brazo estirado hacia las cartas */
export const RELEASE: Arm = { x: 0.12, y: -0.14, z: 1.3, ex: -0.85, ez: 0.74, wx: 0.5, wy: -0.37, wz: -0.23 };
/** Acompañar el gesto hacia arriba con la mano abierta */
const FOLLOW: Arm = { x: -0.05, y: -0.37, z: 1.81, ex: -0.1, ez: 0.47, wx: 0.12, wy: -0.12, wz: -0.2 };

/** El brazo que lanza según el avance p (0 → 1): sale de "hold" y vuelve a "back" */
export const throwArm = (p: number, hold: Arm, back: Arm): Arm => {
  const { COCK: c, RELEASE: r, FOLLOW: f, BACK: b } = THROW;
  if (p < c) return mixArm(hold, COCK, easeIO(seg(p, 0, c)));
  if (p < r) return mixArm(COCK, RELEASE, seg(p, c, r) ** 2);             // acelera hasta soltarla
  if (p < f) return mixArm(RELEASE, FOLLOW, 1 - (1 - seg(p, r, f)) ** 2); // y frena al acompañar el gesto
  return mixArm(FOLLOW, back, easeIO(seg(p, f, b)));
};
