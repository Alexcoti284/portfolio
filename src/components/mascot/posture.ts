// La postura de la sección, antes de las reacciones: saludar, explicar con gestos, contarlo ella, repartir las
// cartas o estar quieta. Y el suavizado con el que lo que se ve persigue a esa postura.

import { bell, clamp01, damp, lerp } from '../../lib/math';
import { THROW } from './deal';
import type { DealPlan } from './dealer';
import {
  CARD_HOLD, FAN_HOLD, GESTURES, mixArm, neutral, REST, TELL, throwArm, WAVE,
  type Gesture, type Pose, type Target,
} from './motion';

/** El gesto de la frase en curso. Su reloj no corre hasta que ha llegado, y los de un momento pasan a otro */
export function createGesture() {
  let name: Gesture = 'present';
  let time = 0; // segundos con este gesto

  return {
    start(next: Gesture) {
      name = next;
      time = 0;
    },
    update(dt: number, arrived: boolean) {
      if (arrived) time += dt;
      let def = GESTURES[name];
      if (def.hold !== undefined && def.then && time > def.hold) {
        name = def.then;
        time = 0;
        def = GESTURES[name];
      }
      return { def, time };
    },
  };
}

/** Lo que se ve (cur) persigue a la postura objetivo (P): el cuerpo, la cabeza y la cara, cada uno a su ritmo.
 *  Los efectos de los trucos (silueta, puntos…) pasan tal cual. Los brazos van aparte, en Mascot.ts */
export function easeToward(cur: Target, P: Target, dt: number, acting: boolean) {
  const f = damp(dt, 14), fBody = damp(dt, acting ? 22 : 10);
  cur.px = lerp(cur.px, P.px, fBody);
  cur.py = lerp(cur.py, P.py, fBody);
  // tras dar una vuelta entera (el baile) ya está en su sitio: no la deshace
  if (Math.abs(cur.spin - P.spin) > Math.PI) cur.spin -= Math.sign(cur.spin - P.spin) * Math.PI * 2;
  cur.spin = lerp(cur.spin, P.spin, damp(dt, 9));
  cur.rz = lerp(cur.rz, P.rz, f);
  cur.sy = lerp(cur.sy, P.sy, f);
  cur.hx = lerp(cur.hx, P.hx, f);
  cur.hy = lerp(cur.hy, P.hy, f);
  cur.hz = lerp(cur.hz, P.hz, f);
  cur.eye = lerp(cur.eye, P.eye, damp(dt, 18));
  cur.open = lerp(cur.open, P.open, damp(dt, 12));
  cur.browY = lerp(cur.browY, P.browY, f);
  cur.browA = lerp(cur.browA, P.browA, f);
  cur.browD = lerp(cur.browD, P.browD, f);
  cur.mouthS = lerp(cur.mouthS, P.mouthS, damp(dt, 18));
  cur.gloves = lerp(cur.gloves, P.gloves, damp(dt, 12));
  cur.sil = P.sil;
  cur.dissolve = P.dissolve;
  cur.noise = P.noise;
  cur.flash = P.flash;
}

interface Input {
  t: number;
  role: Pose;
  contentRight: boolean;
  waveRight: boolean;  // con qué mano saluda
  tellBeat: number;    // 0 → 1 mientras habla
  leave: number;       // 0 → 1: baja la mano para echar a andar
  reduced: boolean;
  gesture: ReturnType<ReturnType<typeof createGesture>['update']>;
  deal: DealPlan;
}

export function sectionPose({ t, role, contentRight, waveRight, tellBeat, leave, reduced, gesture, deal }: Input) {
  const G = gesture.def;
  const { D, dealing, more, fan } = deal;
  const gesturing = role === 'point' || (role === 'deal' && !dealing); // tras la última carta, vuelve a explicar
  const since = reduced ? Infinity : gesture.time; // en calma, sin el "pop" de entrada

  // ── Brazos ──
  const gArm = G.arm(t, tellBeat, since);
  const main = role === 'wave' ? WAVE(t)
    : gesturing ? gArm
    : role === 'tell' ? TELL(t, tellBeat)
    : dealing ? throwArm(D.p, CARD_HOLD(t), more ? CARD_HOLD(t) : gArm)
    : REST;
  // el otro: con el abanico en alto mientras queden cartas, o en los gestos con las dos manos
  const other = dealing ? mixArm(REST, FAN_HOLD(t), clamp01(fan))
    : gesturing && G.other ? G.other(t, tellBeat, since)
    : REST;
  const mainIsR = role === 'wave' ? waveRight : contentRight;
  const rest = { R: mixArm(mainIsR ? main : other, REST, leave), L: mixArm(mainIsR ? other : main, REST, leave) };

  // ── Manos y cara ──
  const P = neutral(t, false, rest.R, rest.L, 'open');
  const mainHand = mainIsR ? 'handR' : 'handL';
  const otherHand = mainIsR ? 'handL' : 'handR';
  const cs = contentRight ? 1 : -1;

  if (role === 'tell') P[mainHand] = 'point';
  if (gesturing && leave < 0.5) {
    P[mainHand] = G.hand;
    if (G.other) P[otherHand] = G.otherHand ?? G.hand;
    if (G.eyes) P.eyes = G.eyes;
    if (G.mouth) P.mouth = G.mouth;
    if (G.head) {
      P.hx += G.head[0];
      P.hy += cs * G.head[1];
      P.hz -= cs * G.head[2];
    }
  }
  if (dealing) {
    // con carta en la mano (hasta soltarla y desde que le crece la siguiente), pinza; al soltarla, la mano abierta
    if (D.p < THROW.RELEASE || (more && D.p >= THROW.GROW[0])) P[mainHand] = 'pinch';
    if (fan > 0.02) P[otherHand] = 'hold';
    if (!reduced) P.hy += cs * 0.2 * bell(D.p, 0.05, THROW.BACK); // mira hacia donde la lanza
  }

  return { P, rest };
}
