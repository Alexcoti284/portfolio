// Saco de boxeo: cada golpe la empuja (un muelle la devuelve, pasándose un poco) con cara de "¡ay!". Al cuarto
// seguido se marea (ojos de espiral) y luego sacude la cabeza para despejarse.

import { sfx } from '../../lib/sound';
import { seg } from '../../lib/math';
import type { Target } from './motion';

const DIZZY = 2.8; // segundos mareada (los últimos 0,7, sacudiendo la cabeza)

export function createBag(reduced: boolean) {
  let on = false;
  const push = { x: 0, v: 0 }; // muelle del golpe (+ = empujada hacia la derecha)
  let hits = 0;                // golpes seguidos
  let hurt = 0;                // cara de "¡ay!" (cuenta atrás)
  let dizzy = 0;               // mareada (cuenta atrás)
  let shook = false;

  const set = (active: boolean) => {
    on = active;
    hits = 0;
  };

  /** Un golpe: dir = hacia dónde la empuja (1 derecha, -1 izquierda) */
  const punch = (dir: 1 | -1) => {
    push.v += dir * (reduced ? 0 : 7);
    hurt = 0.3;
    sfx.punch();
    if (dizzy <= 0 && ++hits >= 4) {
      hits = 0;
      dizzy = DIZZY;
      shook = false;
      setTimeout(() => sfx.dizzy(), 160);
    }
  };

  const apply = (P: Target, dt: number) => {
    if (on || dizzy > 0 || Math.abs(push.x) + Math.abs(push.v) > 0.001) {
      // ── El empujón ──
      push.v += (-70 * push.x - 6 * push.v) * dt;
      push.x += push.v * dt;
      if (Math.abs(push.x) + Math.abs(push.v) < 0.001) push.x = push.v = 0;
      P.px += push.x * 0.25;
      P.rz -= push.x * 0.3;
      P.hz -= push.x * 0.45;
      P.hy += push.x * 0.35;

      // ── La cara ──
      if (on) {
        P.browA = 0.22;
        P.browY = 0.03;
        if (P.mouth === 'smile') P.mouth = 'flat';
      }
      if (hurt > 0) {
        P.eyes = 'closed';
        P.mouth = 'o';
        P.mouthS = 0.8;
        P.browA = 0.4;
        P.look = 0;
      }

      // ── El mareo ──
      if (dizzy > 0) {
        const s = DIZZY - dizzy;
        if (s < 2.1) {
          const w = s * 5.5, k = 1 - seg(s, 1.7, 2.1);
          P.hz += Math.sin(w) * 0.22 * k;
          P.hx += Math.cos(w) * 0.14 * k;
          P.rz += Math.sin(w + 1) * 0.07 * k;
          P.eyes = 'dizzy';
          P.mouth = 'o';
          P.mouthS = 0.6;
          P.look = 0;
          P.browA = 0.3;
        } else { // ¡brrr!
          if (!shook) {
            shook = true;
            sfx.pim();
          }
          P.hy += Math.sin(s * 34) * 0.32 * (1 - seg(s, 2.1, DIZZY));
          P.eye = 1.2;
          P.eyes = 'open';
          P.mouth = 'closed';
          P.look = 0;
        }
      }
      if (reduced) P.hz = P.hy = P.hx = 0;
    }
    hurt = Math.max(0, hurt - dt);
    dizzy = Math.max(0, dizzy - dt);
  };

  return {
    set,
    punch,
    apply,
    get on() { return on; },
    get dizzy() { return dizzy > 0; },
  };
}
