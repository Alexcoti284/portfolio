// La cara "viva": acentos cortos que se suman a la postura. Al empezar cada frase sube las cejas, mira hacia el
// contenido y cabecea; mientras habla, otro acento cada poco; callada, menos a menudo (mira a los lados, arriba o
// al suelo, ladea la cabeza, sonríe con los ojos…). Nunca el mismo dos veces seguidas.
//
// Los ojos van rápido y la cabeza detrás, sin prisa (en Mascot.ts su giro pasa por un muelle).

import { bell, easeIO, seg } from '../../lib/math';
import type { Target } from './motion';

/** A dónde mira: los ojos (x, y, con peso w; 0 = al ratón) y el giro de cabeza que lo acompaña */
export interface Gaze {
  x: number; y: number; w: number;
  yaw: number; pitch: number; headW: number;
}

export const noGaze = (): Gaze => ({ x: 0, y: 0, w: 0, yaw: 0, pitch: 0, headW: 0 });

interface Accent {
  t0: number;       // cuándo empieza
  dur: number;
  brow?: number;    // cejas arriba
  browD?: number;   // una más que la otra
  nod?: number;     // cabeceo
  tilt?: number;    // ladeo
  gx?: number;      // a dónde mira (en la pantalla, -1…1 como el ratón)
  gy?: number;
  head?: number;    // cuánto gira la cabeza con la mirada (0 solo los ojos · 1 como con el ratón · más gira más)
  ease?: number;    // lo que tarda la cabeza en ir y en volver
  happy?: boolean;  // sonríe con los ojos
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const sign = () => (Math.random() < 0.5 ? -1 : 1);

export interface FrameState {
  t: number;
  dt: number;
  talking: boolean;
  contentRight: boolean;
  /** false si está ocupada (un truco, dormida, cogida…): no hace acentos */
  lively: boolean;
}

export function createLife() {
  let accents: Accent[] = [];
  let nextCue = 2;                     // segundos hasta el siguiente acento al azar
  const shut = { on: false, left: 4 }; // callada, a ratos cierra la boca
  const lastCue = { talk: -1, still: -1 };

  /** Mira hacia (gx, gy) desde t0 durante dur s. Devuelve cuándo acaba */
  const glance = (t0: number, dur: number, gx: number, gy: number, head: number, ease = 0.45) => {
    accents.push({ t0, dur, gx, gy, head, ease });
    return t0 + dur;
  };

  /** Una opción al azar según su peso, sin repetir la última */
  const pick = (kind: keyof typeof lastCue, weights: number[]) => {
    let r = Math.random() * weights.reduce((sum, x, i) => sum + (i === lastCue[kind] ? 0 : x), 0);
    for (let i = 0; i < weights.length; i++) {
      if (i === lastCue[kind]) continue;
      if ((r -= weights[i]) <= 0) return (lastCue[kind] = i);
    }
    return (lastCue[kind] = weights.length - 1);
  };

  // ── Al empezar una frase ──

  const line = (t: number, contentRight: boolean, gaze?: [number, number]) => {
    const cs = contentRight ? 1 : -1; // hacia el contenido, en la pantalla

    if (Math.random() < 0.65) accents.push({ t0: t + 0.05, dur: rnd(0.7, 1), brow: rnd(0.035, 0.05) });
    else accents.push({ t0: t + 0.05, dur: rnd(0.9, 1.3), brow: 0.015, browD: sign() * 0.04 });

    // casi siempre mira hacia lo que cuenta; a veces solo ladea la cabeza
    let end = t + 1;
    if (gaze || Math.random() < 0.75) {
      const g = gaze ?? [rnd(0.55, 0.95), rnd(-0.05, 0.2)];
      end = glance(t + 0.08, gaze ? rnd(1.3, 1.8) : rnd(1.0, 1.6), cs * g[0], g[1], rnd(0.3, 0.75));
    } else {
      accents.push({ t0: t + 0.1, dur: rnd(1.1, 1.6), tilt: sign() * rnd(0.035, 0.06) });
    }

    if (Math.random() < 0.7) accents.push({ t0: t + 0.1, dur: rnd(0.4, 0.55), nod: rnd(0.04, 0.07) });
    nextCue = Math.max(rnd(1.6, 2.6), end - t + 0.3);
  };

  // ── Mientras habla ──

  const cueTalking = (t: number, cs: number) => {
    const d = sign();
    let end = t;
    switch (pick('talk', [22, 14, 24, 8, 14, 12, 6])) {
      case 0: accents.push({ t0: t, dur: rnd(0.5, 0.8), brow: rnd(0.03, 0.05) }); break;
      case 1: accents.push({ t0: t, dur: rnd(0.8, 1.2), brow: 0.012, browD: d * 0.04 }); break;
      case 2: end = glance(t, rnd(0.9, 1.5), cs * rnd(0.55, 0.95), rnd(-0.1, 0.15), rnd(0.25, 0.65)); break; // hacia el contenido
      case 3: end = glance(t, rnd(0.7, 1.1), -cs * rnd(0.4, 0.75), rnd(-0.1, 0.1), rnd(0.1, 0.35), 0.35); break; // de reojo, hacia fuera
      case 4: accents.push({ t0: t, dur: rnd(0.38, 0.5), nod: rnd(0.035, 0.06) }); break;
      case 5: accents.push({ t0: t, dur: rnd(1.1, 1.7), tilt: d * rnd(0.04, 0.075) }); break;
      default: // lo piensa: mira hacia arriba
        end = glance(t, rnd(1.0, 1.4), cs * rnd(0.1, 0.35), -rnd(0.45, 0.7), 0.4);
        accents.push({ t0: t, dur: 1.2, brow: 0.03 });
    }
    nextCue = Math.max(rnd(1.1, 2.3), end - t + 0.2);
  };

  // ── Callada ──

  const cueStill = (t: number, cs: number) => {
    const d = sign();
    let end = t;
    switch (pick('still', [18, 15, 9, 11, 14, 8, 10, 8, 7])) {
      case 0: // mira a un lado
        end = glance(t, rnd(1.0, 1.8), d * rnd(0.5, 0.95), rnd(-0.15, 0.2), rnd(0.3, 0.8));
        break;
      case 1: { // a un lado y luego al otro, sin pararse en medio
        const a = rnd(1.3, 1.9), h = rnd(0.5, 1.1), y = rnd(-0.1, 0.15);
        glance(t, a, d * rnd(0.6, 0.95), y, h, 0.5);
        end = glance(t + a - 0.55, rnd(1.3, 1.9), -d * rnd(0.6, 0.95), y + rnd(-0.1, 0.1), h * rnd(0.8, 1.2), 0.5);
        break;
      }
      case 2: // ¿y eso? gira bien la cabeza y se queda mirando un rato
        end = glance(t, rnd(1.8, 2.6), d * rnd(0.8, 1), rnd(-0.05, 0.12), rnd(1.25, 1.6), 0.7);
        accents.push({ t0: t + 0.3, dur: 1.4, brow: 0.025 });
        break;
      case 3: // "mmm…": una ceja arriba, mirando hacia arriba
        accents.push({ t0: t, dur: rnd(1.4, 2.0), brow: 0.012, browD: d * 0.04 });
        end = glance(t, rnd(1.4, 2.0), 0.25 * cs * d, -rnd(0.5, 0.7), rnd(0.35, 0.6));
        break;
      case 4: // ladea la cabeza
        accents.push({ t0: t, dur: rnd(1.4, 2.2), tilt: d * rnd(0.04, 0.085) });
        break;
      case 5: // mira al suelo un momento
        end = glance(t, rnd(1.0, 1.5), d * rnd(0.1, 0.4), rnd(0.45, 0.7), rnd(0.35, 0.6));
        break;
      case 6: // sube las cejas
        accents.push({ t0: t, dur: rnd(0.6, 0.9), brow: rnd(0.025, 0.04) });
        break;
      case 7: // una sonrisa con los ojos
        accents.push({ t0: t, dur: rnd(0.9, 1.3), happy: true, brow: 0.02 });
        break;
      default: { // un vistazo alrededor: a un lado, arriba y vuelve
        const h = rnd(0.5, 0.9);
        glance(t, 1.5, d * rnd(0.6, 0.9), 0.05, h, 0.5);
        end = glance(t + 1.0, 1.5, d * rnd(0.1, 0.3), -rnd(0.5, 0.7), h * 0.7, 0.5);
      }
    }
    nextCue = Math.max(rnd(2.8, 5.5), end - t + rnd(1, 2));
  };

  // ── Cada fotograma ──

  /** Suma los acentos en marcha a la postura P y dice a dónde mira */
  const apply = (P: Target, { t, dt, talking, contentRight, lively }: FrameState) => {
    const gaze = noGaze();
    if (accents.length) accents = accents.filter((a) => t - a.t0 < a.dur);
    if (!lively) return gaze;

    if ((nextCue -= dt) <= 0) (talking ? cueTalking : cueStill)(t, contentRight ? 1 : -1);

    for (const a of accents) {
      const s = t - a.t0;
      if (s < 0) continue;
      const k = easeIO(seg(s, 0, 0.14)) * (1 - easeIO(seg(s, a.dur - 0.28, a.dur)));
      const e = Math.min(a.ease ?? 0.45, a.dur / 2.2); // la cabeza entra y sale despacio
      const kh = easeIO(seg(s, 0, e)) * (1 - easeIO(seg(s, a.dur - e * 1.15, a.dur)));

      P.browY += (a.brow ?? 0) * k;
      P.browD += (a.browD ?? 0) * k;
      P.hz += (a.tilt ?? 0) * kh;
      P.hx += (a.nod ?? 0) * bell(s, 0, a.dur);
      if (a.happy && k > 0.4 && !talking) {
        P.eyes = 'happy';
        if (P.mouth === 'smile') P.mouth = 'grin';
      }

      if (a.gx === undefined) continue;
      // los ojos: se queda la mirada que más pesa
      const w = easeIO(seg(s, 0, 0.1)) * (1 - easeIO(seg(s, a.dur - 0.16, a.dur)));
      if (w > gaze.w) {
        gaze.w = w;
        gaze.x = a.gx;
        gaze.y = a.gy ?? 0;
      }
      // la cabeza: se suman todas (al encadenar dos miradas pasa de una a otra sin saltar)
      const h = a.head ?? 0.5, f = Math.min(1, h) * kh, far = Math.max(1, h);
      gaze.yaw += f * a.gx * 0.5 * far;
      gaze.pitch += f * (a.gy ?? 0) * 0.22 * far;
      gaze.headW += f;
    }

    // callada, a ratos cierra la boca
    if ((shut.left -= dt) <= 0) {
      shut.on = !shut.on && Math.random() < 0.6;
      shut.left = shut.on ? rnd(1.5, 4) : rnd(3, 8);
    }
    if (shut.on && !talking && P.mouth === 'smile') P.mouth = 'closed';

    // y cambia el peso de un lado a otro, muy despacio
    P.rz += Math.sin(t * 0.43) * 0.012 + Math.sin(t * 0.21 + 1.3) * 0.008;
    P.px += Math.sin(t * 0.43 + 0.5) * 0.02;

    return gaze;
  };

  return { line, apply };
}
