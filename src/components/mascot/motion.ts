// ─────────────────────────────────────────────────────────────
//  Movimiento de la mascota: poses de los brazos, gestos al explicar
//  y la coreografía de cada truco.
//
//  Cada fotograma se calcula una POSTURA OBJETIVO (Target) y Mascot.ts
//  la persigue con suavidad. Una coreografía es una función del tiempo:
//  recibe el segundo del truco y cambia la postura.
// ─────────────────────────────────────────────────────────────
import { sfx } from '../../lib/sound';
import type { Move } from './tricks';
import { THROW } from './deal';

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
 *  (wx = doblarla hacia delante o atrás · wy = girarla sobre sí misma · wz = doblarla de lado, como al decir adiós) */
export interface Arm { x: number; y: number; z: number; ex: number; ez: number; wx?: number; wy?: number; wz?: number }
// wave = abierta con los dedos separados · hold = sujeta el abanico · pinch = la carta entre los dedos · thumb = el pulgar arriba
export type Hand = 'open' | 'wave' | 'point' | 'peace' | 'fist' | 'glove' | 'hold' | 'pinch' | 'thumb';
export type Eyes = 'open' | 'happy' | 'closed' | 'winkL' | 'winkR' | 'dizzy'; // dizzy = espirales que giran
export type Mouth = 'smile' | 'grin' | 'o' | 'closed' | 'flat';
export type Pose = 'wave' | 'point' | 'tell' | 'idle' | 'deal' | 'fish'; // fish = pescando con la caña (la playa)
/** Gestos al explicar (uno por frase: useTour → SCRIPT) */
export type Gesture = 'present' | 'point' | 'explain' | 'pointUp' | 'thumbsUp' | 'tada';

/** Postura objetivo de un fotograma */
export interface Target {
  px: number; py: number; rz: number; spin: number; sy: number; // cuerpo entero: posición, ladeo, vuelta, estirón
  hx: number; hy: number; hz: number;                            // cabeza
  eye: number; open: number; browY: number; browA: number; mouthS: number;
  browD: number;                                                 // una ceja más arriba que la otra (+/-)
  gloves: number; sil: number; dissolve: number; noise: number; flash: number;
  R: Arm; L: Arm;
  eyes: Eyes; mouth: Mouth; handR: Hand; handL: Hand;
  look: number; // 1 = sigue al ratón · 0 = no
  /** los trucos: a dónde miran los ojos (-1…1, como el ratón; x = hacia la derecha de la pantalla) */
  gaze?: [number, number];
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
/** Los brazos juntos y estirados por encima de la cabeza, con las manos unidas: tirarse de cabeza al agua */
const DIVE: Arm = { x: -0.15, y: 0, z: 2.75, ex: 0, ez: 0.05, wy: Math.PI / 2 };
/** Dormirse (como sebg.ch): en YAWN segundos los párpados pesan, se cierran y la cabeza cae un poco (sin brazos) */
export const YAWN = 2.4;
/** Cuánto cae la cabeza dormida (hacia delante, en radianes) */
export const NOD = 0.25;
/** Un gesto al explicar, como quien da una charla (como sebg.ch). arm = el brazo del lado del contenido; other = el
 *  otro, si es con las dos manos (si no, abajo). Las dos reciben (t, beat, s): t = segundos de la escena · beat = 0
 *  callada → 1 hablando (la mano marca el ritmo) · s = segundos desde que empezó el gesto (el "pop" de entrada; en
 *  modo calma llega Infinity: sin pop). Los gestos de un momento (hold) pasan luego a otro (then) */
export interface GestureDef {
  arm: (t: number, beat: number, s: number) => Arm;
  hand: Hand;
  other?: (t: number, beat: number, s: number) => Arm;
  otherHand?: Hand;
  /** la cara mientras dura: ojos, boca y cabeza [hx (- = arriba), hy (hacia el contenido), hz (ladeada hacia él)] */
  eyes?: Eyes; mouth?: Mouth; head?: [number, number, number];
  /** a dónde mira al empezar la frase (-1…1, como el ratón; x = hacia el contenido). Si no, al contenido */
  gaze?: [number, number];
  hold?: number; then?: Gesture;
}
/** El pulgar arriba ("¡ok!"): el puño delante, a la altura del hombro, con el antebrazo hacia delante y la muñeca
 *  girada; así el pulgar queda de pie (con el antebrazo de pie, el pulgar saldría de lado). k = un golpecito arriba */
export const THUMB = (k = 0): Arm => ({ x: -1.3, y: 0, z: 1.1, ex: -0.4, ez: 0.9 + k, wy: 1.3 });
/** El pulgar arriba, pero delante del pecho: al sacar algo del agua, con el brazo de fuera (la mascota está pegada al
 *  borde de la pantalla y el THUMB de siempre se saldría) */
export const THUMB_IN = (k = 0): Arm => ({ x: -1.6, y: 0, z: -0.15, ex: -0.7, ez: 1.7 + k, wy: 1.0 });
/** Las manos abiertas junto a las mejillas, con los dedos separados (el "¡cucú!" y el final del baile) */
const CHEEKS = (wig = 0): Arm => ({ x: -0.55, y: 0, z: 1.15, ex: 0, ez: 1.95, wy: Math.PI, wz: wig });
/** Brazos en jarras (enfurruñarse): los codos hacia fuera y las manos en la cintura (por debajo de la pantalla) */
const AKIMBO: Arm = { x: 0.3, y: 0, z: 1.0, ex: 0, ez: -1.9 };
export const GESTURES: Record<Gesture, GestureDef> = {
  // la mano abierta hacia el contenido: "esto de aquí"
  present: { hand: 'open', arm: (t, b) => ({ x: -0.2, y: 0, z: 1.1, ex: 0, ez: 0.62 + Math.sin(t * 1.8) * 0.05 + Math.sin(t * 6.5) * 0.08 * b, wy: 0.65 }) },
  // señalar con el índice (la web, la maqueta)
  point: { hand: 'point', arm: (t, b) => ({ x: -0.25, y: 0, z: 1.42, ex: 0, ez: 0.12 + Math.sin(t * 2.2) * 0.04 + Math.sin(t * 6) * 0.05 * b }) },
  // la mano levantada y abierta, que marca el ritmo mientras habla
  explain: { hand: 'open', arm: (t, b) => ({ x: -0.35, y: 0, z: 0.75, ex: 0, ez: 1.45 + Math.sin(t * 1.7) * 0.06 + Math.sin(t * 6.4) * 0.16 * b, wy: 0.3 + Math.sin(t * 6.4 + 0.7) * 0.15 * b }) },
  // señalar hacia arriba, mirando hacia allí (el botón de arriba; en móvil, lo que queda encima de la mascota)
  pointUp: { hand: 'point', gaze: [0.45, -0.8], head: [-0.1, 0.05, 0], arm: (t) => ({ x: -0.2, y: 0, z: 1.2, ex: 0, ez: 1.3 + Math.sin(t * 2) * 0.04 }) },
  // el pulgar arriba ("¡ok!") a la altura del hombro, riendo con los ojos: al llegar da un golpecito con el puño
  thumbsUp: {
    hand: 'thumb', eyes: 'happy', mouth: 'grin', head: [0, 0, 0.06], hold: 2.2, then: 'present',
    arm: (_t, _b, s) => THUMB(0.2 * bell(s, 0.15, 0.55)),
  },
  // "¡tachán!": las dos manos abiertas junto a la cara, con los dedos separados, que tiemblan un momento al llegar
  // (recogidas: con la mascota grande del contacto, unos brazos abiertos se saldrían por abajo o por el borde)
  tada: {
    hand: 'wave', otherHand: 'wave', eyes: 'happy', mouth: 'grin', hold: 2, then: 'present',
    arm: (t, _b, s) => ({ x: -0.3, y: 0, z: 1.25 + 0.1 * bell(s, 0.1, 0.5), ex: 0, ez: 1.6, wy: Math.PI, wz: Math.sin(t * 14) * 0.18 * (1 - seg(s, 0.9, 1.3)) }),
    other: (t, _b, s) => ({ x: -0.3, y: 0, z: 1.25 + 0.1 * bell(s, 0.1, 0.5), ex: 0, ez: 1.6, wy: Math.PI, wz: Math.sin(t * 14 + 1.4) * 0.18 * (1 - seg(s, 0.9, 1.3)) }),
  },
};
/** Repartir las cartas (trayectoria, pose 'deal'), con los brazos abiertos y las cartas de cara (que se vea el
 *  dorso, como el de la página): en la mano de fuera, el abanico con las que le quedan, en alto junto a la cara
 *  (FAN_HOLD; recogido, para que no se salga por el borde de la pantalla); en la del lado del contenido, la
 *  siguiente, a la altura del hombro (CARD_HOLD). Al lanzarla (avance p del lanzamiento, deal.ts → THROW): coge
 *  impulso junto al hombro (COCK), estira el brazo de golpe hacia las cartas y la suelta (RELEASE), acompaña el
 *  gesto hacia arriba con la mano abierta (FOLLOW) y vuelve. Va con el scroll: no hay tiempos, solo p. */
export const FAN_HOLD = (t: number): Arm => ({ x: -0.95, y: -0.77, z: 0.13 + Math.sin(t * 1.6) * 0.03, ex: 0.35, ez: 2.28, wy: -0.3, wz: 0.35 });
export const CARD_HOLD = (t: number): Arm => ({ x: 0.88, y: -0.57, z: 1.08 + Math.sin(t * 1.6 + 1) * 0.03, ex: 0.02, ez: 1.96, wx: 0.85, wy: 0.01, wz: -0.05 });
const COCK: Arm = { x: 0.32, y: -1.23, z: 1.28, ex: 0.64, ez: 1.97, wx: 0.43, wy: -0.36, wz: 0.55 };
/** Justo al soltarla: el brazo estirado hacia las cartas y la carta apuntando hacia ellas (Mascot.handCard la mide aquí) */
export const RELEASE: Arm = { x: 0.12, y: -0.14, z: 1.3, ex: -0.85, ez: 0.74, wx: 0.5, wy: -0.37, wz: -0.23 };
const FOLLOW: Arm = { x: -0.05, y: -0.37, z: 1.81, ex: -0.1, ez: 0.47, wx: 0.12, wy: -0.12, wz: -0.2 };
export const mixArm = (a: Arm, b: Arm, k: number): Arm => ({
  x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k), ex: lerp(a.ex, b.ex, k), ez: lerp(a.ez, b.ez, k),
  wx: lerp(a.wx ?? 0, b.wx ?? 0, k), wy: lerp(a.wy ?? 0, b.wy ?? 0, k), wz: lerp(a.wz ?? 0, b.wz ?? 0, k),
});
/** El brazo que lanza según el avance p (0 → 1): sale de "hold" y vuelve a "back" (la misma postura si le quedan
 *  cartas; si era la última, a explicar con gestos) */
export const throwArm = (p: number, hold: Arm, back: Arm): Arm => {
  const { COCK: c, RELEASE: r, FOLLOW: f, BACK: b } = THROW;
  if (p < c) return mixArm(hold, COCK, easeIO(seg(p, 0, c)));
  if (p < r) return mixArm(COCK, RELEASE, seg(p, c, r) ** 2);             // acelera hasta soltarla
  if (p < f) return mixArm(RELEASE, FOLLOW, 1 - (1 - seg(p, r, f)) ** 2); // y frena al acompañar el gesto
  return mixArm(FOLLOW, back, easeIO(seg(p, f, b)));
};

// ── Pescar (la playa, pose 'fish'): la caña (rod.ts) en el puño del brazo del lado del agua ──
/** Lo que pasa en la playa (river/river.ts → evento 'guide-fish'): phase = qué hace · p = avance del lanzamiento o del
 *  tirón (0 → 1; el corcho sale de la punta en CAST_RELEASE) · reeling = recogiendo (gira la manivela) · at = dónde
 *  está el corcho en la pantalla (lo mira). Al recoger, el pez se pelea (fight: la caña muy doblada, temblando), se
 *  cansa (tired: la caña quieta, lista) y, si haces clic, ella tira (pull: levanta la caña de golpe y recoge) */
export type FishPhase = 'idle' | 'cast' | 'wait' | 'bite' | 'fight' | 'tired' | 'pull' | 'reel' | 'catch' | 'lost';
export interface FishState { phase: FishPhase; p?: number; reeling?: boolean; at?: { x: number; y: number } | null }
/** En qué punto del lanzamiento sale el corcho de la punta de la caña (la playa lo lanza desde ahí) */
export const CAST_RELEASE = 0.5;
// el brazo de la caña: sujetándola delante, a la altura del pecho · echada atrás, junto a la cabeza · estirado al
// lanzar · esperando, con la punta hacia el agua · recogiendo, con la caña en alto · el tirón, aún más arriba y atrás
const ROD_HOLD: Arm = { x: -1.0, y: 0, z: 0.9, ex: -0.3, ez: 1.0 };
const ROD_BACK: Arm = { x: -0.5, y: 0, z: 1.35, ex: -0.2, ez: 1.6 };
const ROD_OUT: Arm = { x: -1.1, y: 0, z: 0.9, ex: -0.3, ez: 0.7 };
const ROD_WAIT: Arm = { x: -1.1, y: 0, z: 0.85, ex: -0.3, ez: 0.8 };
const ROD_REEL: Arm = { x: -0.95, y: 0, z: 1.0, ex: -0.3, ez: 1.3 };
const ROD_PULL: Arm = { x: -0.62, y: 0, z: 1.28, ex: -0.22, ez: 1.7 };
/** La caña en la mano según lo que hace: arm = el brazo · rx = giro de la caña en el puño (π/2 = de pie; menos = hacia
 *  atrás) · lean = cuánto se inclina hacia el agua (0 = de pie) · bend = cuánto se dobla (rod.ts) */
export function rodPose(s: FishState, t: number, calm: boolean): { arm: Arm; rx: number; lean: number; bend: number } {
  const R = Math.PI / 2, sway = calm ? 0 : 1;
  switch (s.phase) {
    case 'cast': { // atrás (sin prisa), adelante de golpe (suelta el corcho) y baja hasta quedarse esperando
      const p = s.p ?? 0;
      if (p < 0.35) { const k = easeIO(seg(p, 0, 0.35)); return { arm: mixArm(ROD_HOLD, ROD_BACK, k), rx: lerp(R, 1.3, k), lean: lerp(0.5, 0, k), bend: -0.15 * k }; }
      if (p < CAST_RELEASE) { const k = seg(p, 0.35, CAST_RELEASE) ** 2; return { arm: mixArm(ROD_BACK, ROD_OUT, k), rx: lerp(1.3, R, k), lean: lerp(0, 1.05, k), bend: lerp(-0.15, 0.45, k) }; }
      const k = easeIO(seg(p, CAST_RELEASE, 1));
      return { arm: mixArm(ROD_OUT, ROD_WAIT, k), rx: R, lean: lerp(1.05, 0.9, k), bend: 0.45 * (1 - k) + 0.05 * k };
    }
    case 'wait': return { arm: { ...ROD_WAIT, z: ROD_WAIT.z + Math.sin(t * 1.4) * 0.02 * sway }, rx: R, lean: 0.9 + Math.sin(t * 0.9) * 0.02 * sway, bend: 0.05 };
    case 'bite': return { arm: { ...ROD_WAIT, z: ROD_WAIT.z + 0.05 }, rx: R, lean: 0.95 + Math.sin(t * 34) * 0.05 * sway, bend: 0.6 };
    case 'fight': { // el pez se pelea: la caña muy doblada hacia el agua, dando tirones (y temblando)
      const jerk = Math.sin(t * 9) * 0.07 * sway, shake = Math.sin(t * 38) * 0.025 * sway;
      return { arm: { ...ROD_REEL, z: ROD_REEL.z - 0.06 + shake, ez: ROD_REEL.ez - 0.2 }, rx: R, lean: 0.72 + jerk + shake, bend: 1.0 + 0.15 * Math.sin(t * 11) * sway };
    }
    case 'tired': return { arm: { ...ROD_REEL, z: ROD_REEL.z + Math.sin(t * 2) * 0.01 * sway }, rx: R, lean: 0.5, bend: 0.4 };
    case 'pull': { // ¡el tirón!: la levanta de golpe (se dobla más) y la baja recogiendo
      const p = s.p ?? 0, k = easeIO(seg(p, 0, 0.3)) * (1 - easeIO(seg(p, 0.35, 1)));
      return { arm: mixArm(ROD_REEL, ROD_PULL, k), rx: R, lean: lerp(0.5, 0.12, k), bend: 0.4 + 0.55 * k };
    }
    case 'reel': return { arm: ROD_REEL, rx: R, lean: 0.45, bend: 0.2 };
    case 'catch': return { arm: { ...ROD_HOLD, z: 1.05, ez: 1.25 }, rx: R, lean: 0.3, bend: 0 };
    case 'lost': return { arm: ROD_HOLD, rx: R, lean: 0.75, bend: 0 };
    default: return { arm: { ...ROD_HOLD, z: ROD_HOLD.z + Math.sin(t * 1.7) * 0.015 * sway }, rx: R, lean: 0.5 + Math.sin(t * 0.8) * 0.02 * sway, bend: 0 };
  }
}

/** Contarlo él mismo, sin bocadillo ("Sobre mí"): el índice levantado que marca el ritmo mientras habla.
 *  beat: 0 = quieto (solo un vaivén suave) → 1 = hablando */
export const TELL = (t: number, beat: number): Arm => ({
  x: -0.3, y: 0, z: 1.3, ex: 0, // la mano a la altura de la barbilla, el antebrazo de pie
  ez: 1.7 + Math.sin(t * 7.5) * 0.12 * beat + Math.sin(t * 1.6) * 0.04,
  wy: 0.2 + Math.sin(t * 7.5 + 0.8) * 0.15 * beat,
});

export function neutral(t: number, reduced: boolean, R: Arm, L: Arm, hand: Hand): Target {
  return {
    px: 0, py: 0, rz: 0, spin: 0, sy: 1 + (reduced ? 0 : Math.sin(t * 1.7) * 0.008), // respira
    hx: 0, hy: 0, hz: 0, eye: 1, open: 1, browY: 0, browA: 0, browD: 0, mouthS: 1,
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
  /** altura (py) con la que solo asoman los ojos por el borde de abajo de la pantalla (el cucú) */
  peek: number;
}
/** Un tiempo del baile (s): unos 110 por minuto, sin prisa (la música de sound.ts va a juego) */
export const DANCE_BEAT = 0.55;

/** Cambia la postura P según el truco y el segundo s (el saco de boxeo no va aquí: lo lleva Mascot.ts → box/punch) */
export function choreograph(name: Move, s: number, P: Target, ctx: TrickCtx) {
  const { once, rest } = ctx;
  const both = (a: Arm, h: Hand) => { P.R = { ...a }; P.L = { ...a }; P.handR = h; P.handL = h; };
  switch (name) {
    case 'dance': { // baila sin prisa, al compás de su música (DANCE_BEAT): rebota en cada tiempo y se balancea de lado.
      //               1) los puños delante, dando vueltas (4 tiempos) · 2) señala arriba en diagonal, un brazo y luego
      //               el otro (3 tiempos) · 3) una vuelta entera sobre sí mismo · 4) termina con las manos abiertas
      //               junto a la cara ("¡tachán!")
      once('m', 0, sfx.dance);
      P.eyes = 'happy'; P.mouth = 'grin';
      const B = DANCE_BEAT, b = s / B, A = 4 * B, D = A + 3 * B; // fin de los puños · fin de señalar
      const groove = 1 - seg(s, D - 0.1, D + 0.1);
      const dip = Math.abs(Math.cos(b * Math.PI)) ** 3;   // 1 justo en cada tiempo: ahí baja (y se aplasta un poco)
      const sway = Math.sin((b * Math.PI) / 2);           // de lado a lado, cada dos tiempos
      P.py = -0.05 * dip * groove;
      P.sy = 1 - 0.035 * dip * groove;
      P.px = 0.07 * sway * groove; P.rz = -0.05 * sway * groove;
      P.hz = 0.06 * Math.sin((b * Math.PI) / 2 + 0.6) * groove; P.hx = 0.05 * dip * groove; // la cabeza, al compás
      if (s < A) { // los puños junto a los hombros, uno arriba y otro abajo, que se turnan en cada tiempo
        const a = easeIO(easeIO(0.5 + 0.5 * Math.cos(b * Math.PI))); // 1 = el derecho arriba
        const hi: Arm = { x: -0.8, y: 0, z: 1.6, ex: 0, ez: 2.0 }, lo: Arm = { x: -0.8, y: 0, z: 0.7, ex: 0, ez: 1.6 };
        P.R = mixArm(lo, hi, a); P.L = mixArm(lo, hi, 1 - a);
        P.handR = P.handL = 'fist';
      } else if (s < D) { // señala arriba en diagonal: un brazo y luego el otro, que llegan en cada tiempo
        const v = (s - A) / B;
        const a = easeIO(easeIO(0.5 + 0.5 * Math.cos(v * Math.PI))); // 1 = el derecho arriba · 0 = el izquierdo
        const up: Arm = { x: -0.2, y: 0, z: 2.4, ex: 0, ez: 0.15 }, down: Arm = { x: -0.3, y: 0, z: 0.6, ex: -0.2, ez: 0.3 };
        P.R = mixArm(down, up, a); P.L = mixArm(down, up, 1 - a);
        P.handR = a > 0.5 ? 'point' : 'open'; P.handL = a > 0.5 ? 'open' : 'point';
        P.rz += -(a - 0.5) * 0.14; P.hy = (a - 0.5) * 0.6; P.hx -= 0.1; // se inclina hacia la mano de arriba y la mira
      } else if (s < D + 1.1) { // la vuelta, con los brazos un poco abiertos
        once('spin', D, sfx.whoosh);
        both({ x: -0.1, y: 0, z: 0.75, ex: 0, ez: 0.25 }, 'open');
        P.spin = Math.PI * 2 * easeIO(seg(s, D + 0.05, D + 1.05));
        P.py = 0.1 * bell(s, D, D + 1.1);
      } else { // "¡tachán!": un saltito y las manos abiertas junto a la cara
        once('ta', D + 1.1, sfx.tada);
        P.spin = Math.PI * 2;
        P.py = 0.12 * bell(s, D + 1.1, D + 1.4); P.browY = 0.05; P.mouthS = 1.15;
        if (s < D + 1.7) both(CHEEKS(Math.sin(s * 15) * 0.12), 'wave');
        else { P.R = rest.R; P.L = rest.L; }
      }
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
    case 'peekaboo': { // se ríe y se esconde por debajo de la pantalla; asoma solo los ojos, mira a un lado y al otro…
      //                  y sale de golpe: "¡cucú!", con las manos abiertas junto a las mejillas (no por encima)
      const low = -4.6;
      P.look = 0;
      if (s < 0.7) { P.py = low * easeIO(seg(s, 0, 0.45)); P.eyes = 'happy'; P.mouth = 'grin'; }
      else if (s < 1.65) {
        P.py = lerp(low, ctx.peek, easeIO(seg(s, 0.7, 1.0)));
        P.mouth = 'closed'; P.browY = 0.03;
        const d = s < 1.3 ? -1 : 1;
        P.gaze = [d * 0.95, 0.05]; P.hy = d * 0.12;
      } else {
        once('boo', 1.65, sfx.surprise);
        P.py = lerp(ctx.peek, 0, easeOutBack(seg(s, 1.65, 1.95)));
        P.eye = 1.25; P.mouth = 'grin'; P.mouthS = 1.25; P.browY = 0.07;
        if (s > 2.4) P.eyes = 'happy'; // y se ríe
        if (s < 3.0) both(CHEEKS(Math.sin(s * 16) * 0.12 * (1 - seg(s, 2.3, 2.7))), 'wave'); // los dedos tiemblan un momento
        else { P.R = rest.R; P.L = rest.L; }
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
    case 'vanish': {
      P.eyes = s > 2.4 ? 'happy' : 'open'; P.mouth = s > 2.4 ? 'grin' : 'smile';
      P.sil = s < 1.9 ? seg(s, 0, 0.35) : 0;
      if (s < 1.9) P.dissolve = seg(s, 0.35, 0.95);
      else { P.dissolve = 1 - seg(s, 1.9, 2.7); P.noise = 1 - seg(s, 2.7, 3.2); }
      once('v', 0.35, sfx.vanish); once('a', 1.9, sfx.appear);
      break;
    }
    case 'pose': { // posa para UNA foto con el pulgar arriba ("¡ok!"; más profesional que la V), los ojos abiertos y
      //              sonriendo. Justo con el flash, un golpecito del puño
      // con la mano del lado del contenido: el pulgar sale hacia un lado y por el otro, pegada al borde de la
      // pantalla, se quedaría fuera
      const arm = ctx.contentRight ? 'R' : 'L';
      const d = arm === 'R' ? 1 : -1;
      P.look = 0; P.eyes = 'open'; P.eye = 1.05; P.mouth = 'grin'; P.mouthS = 1.1; // ojos abiertos aunque estuviera saludando
      if (s < 2.1) {
        const k = seg(s, 0.15, 0.5);
        if (k > 0) { P[arm] = THUMB(0.18 * bell(s, 0.95, 1.3)); P[arm === 'R' ? 'handR' : 'handL'] = 'thumb'; }
        P.hz = -d * 0.12 * easeIO(k) * (1 - seg(s, 1.8, 2.1)); // se ladea un poco hacia la mano
        P.browY = 0.03 * k;
        P.flash = bell(s, 1.05, 1.35);
        once('c1', 1.05, sfx.shutter);
      } else { P.R = rest.R; P.L = rest.L; }
      break;
    }
    case 'sulk': { // se enfurruña: "¡hmpf!", brazos en jarras, la cabeza hacia el otro lado con la barbilla alta y los ojos
      //              cerrados. Al rato mira de reojo si le haces caso; lo pillas y vuelve a girarse ("¡hmpf!"). Al
      //              final se le pasa: vuelve de frente con una sonrisa pequeña (su segunda frase)
      const away = ctx.contentRight ? -1 : 1;              // hacia el lado contrario al contenido
      once('h', 0.08, sfx.hmpf); once('h2', 2.35, sfx.hmpf);
      const on = easeIO(seg(s, 0.05, 0.35)) * (1 - easeIO(seg(s, 3.1, 3.5)));
      const peek = easeIO(seg(s, 1.55, 1.8)) * (1 - easeIO(seg(s, 2.25, 2.4)));
      P.spin = away * 0.3 * on;
      P.hy = away * 0.8 * on * (1 - 0.6 * peek); P.hx = -0.15 * on * (1 - peek);
      P.sy = 1 - 0.05 * bell(s, 0.08, 0.32) - 0.05 * bell(s, 2.35, 2.6); // al resoplar, se encoge de golpe
      if (on > 0.01) { P.R = mixArm(REST, AKIMBO, on); P.L = mixArm(REST, AKIMBO, on); P.handR = P.handL = 'fist'; }
      P.look = 0;
      if (s < 3.1) {
        P.mouth = 'flat'; P.browA = -0.35 * on;
        if (peek > 0.3) { P.eyes = 'open'; P.open = 0.6; P.gaze = [-away * 0.95, 0]; } // de reojo, hacia ti
        else P.eyes = 'closed';
      } else { P.eyes = 'happy'; P.mouth = 'smile'; P.hz = away * 0.06 * bell(s, 3.2, 4.4); }
      break;
    }
    case 'panic': { // pánico: UN brazo en alto agitando la mano, pasitos de un lado a otro y mirando a todas partes
      once('a', 0, sfx.panic); once('b', 1.1, sfx.panic); once('c', 2.2, sfx.panic);
      const k = 1 - easeIO(seg(s, 2.75, 3.2));            // al final se calma
      const up = ctx.contentRight ? 'R' : 'L';            // el del lado del contenido (el de fuera, con la mascota
      //                                                     pegada al borde, sacaría la mano de la pantalla)
      const st = Math.sin(s * Math.PI * 2.6);             // de un lado a otro (1,3 veces por segundo)
      P.eye = 1.3; P.browY = 0.08; P.browA = 0.4; P.mouth = 'o'; P.mouthS = 1.1 + 0.15 * Math.abs(Math.sin(s * 11)); P.look = 0;
      P.px = st * 0.16 * k; P.rz = -st * 0.05 * k; P.py = Math.abs(Math.cos(s * Math.PI * 2.6)) * 0.05 * k;
      P.hy = st * 0.4 * k; P.gaze = [st * 0.9, 0];       // mira hacia donde va
      P[up] = mixArm(REST, { x: -0.3, y: 0, z: 2.5, ex: 0, ez: 0.4 + Math.sin(s * 17) * 0.4, wy: Math.PI, wz: Math.sin(s * 17 - 0.9) * 0.3 }, k); // casi de pie, por encima de la cabeza
      P[up === 'R' ? 'handR' : 'handL'] = 'wave';
      P[up === 'R' ? 'L' : 'R'] = { x: 0, y: 0, z: 0.3 + Math.sin(s * 23) * 0.04, ex: 0, ez: 0.25 };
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
        P.eyes = 'dizzy'; P.browA = 0.3; P.mouth = 'o'; P.mouthS = 0.6; P.look = 0;
      } else { P.hy = Math.sin(s * 32) * 0.3 * (1 - seg(s, 2.9, 3.7)); P.eye = 1.15; P.mouth = 'smile'; }
      break;
    }
    // ── Movimientos que no salen en el menú (tricks.ts → MOVES) ──
    case 'dive': { // se tira al agua (el anzuelo del contacto): se agacha con los brazos juntos por encima de la cabeza,
      //              da un saltito y cae por debajo de la pantalla, donde sube el agua (scripts/dive.ts)
      P.look = 0;
      both(DIVE, 'open');
      if (s < 0.3) { const k = easeIO(seg(s, 0, 0.3)); P.sy = 1 - 0.1 * k; P.py = -0.1 * k; P.eyes = 'happy'; P.mouth = 'grin'; }
      else if (s < 0.55) {
        once('j', 0.3, sfx.whoosh);
        P.py = -0.1 + 0.6 * Math.sin(seg(s, 0.3, 0.55) * Math.PI / 2); P.sy = 1.04;
        P.eye = 1.15; P.mouth = 'o'; P.mouthS = 0.7; P.browY = 0.05;
      } else { // aguanta la respiración y cae, cada vez más deprisa
        const k = seg(s, 0.55, 1.15);
        P.py = 0.5 - 8 * k * k; P.eyes = 'closed'; P.mouth = 'closed'; P.mouthS = 0.8; P.browY = 0.03;
      }
      break;
    }
    case 'emerge': { // sale del agua (llega a la playa desde el contacto, con las gafas de buceo puestas; la subida desde
      //                abajo es la de siempre, enter): los brazos aún juntos por encima de la cabeza y los ojos cerrados,
      //                aguantando la respiración; los baja, se sacude el agua (¡brrr!) y se queda contenta. Guide le cambia
      //                las gafas por el gorro de pescar
      P.look = 0;
      const k = easeIO(seg(s, 0.55, 1.1));
      P.R = mixArm(DIVE, ctx.rest.R, k); P.L = mixArm(DIVE, ctx.rest.L, k);
      if (s < 1.05) { P.eyes = 'closed'; P.mouth = 'closed'; P.mouthS = 0.8; P.browY = 0.03; }
      else if (s < 1.75) {
        once('b', 1.05, sfx.swish);
        P.hy = Math.sin(s * 34) * 0.3 * (1 - seg(s, 1.45, 1.75)); P.eyes = 'closed'; P.mouth = 'o'; P.mouthS = 0.7;
      } else { P.eyes = 'happy'; P.mouth = 'grin'; }
      break;
    }
  }
}
