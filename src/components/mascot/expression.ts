// Pone la cara de la postura en el muñeco: parpadeo, ojos, cejas y boca.

import { lerp } from '../../lib/math';
import type { Rig } from './model';
import type { Target } from './motion';
import type { Gaze } from './life';

/** Hablando: la boca se abre y se cierra, y la cabeza se mueve un poco. Devuelve cuánto se abre */
export function speak(P: Target, t: number) {
  const o = Math.abs(Math.sin(t * 15)) * (0.6 + 0.4 * Math.abs(Math.sin(t * 4.3)));
  const gap = Math.sin(t * 2.3) + Math.sin(t * 3.7 + 1) < -1.25; // entre palabras, a ratos, la cierra un momento
  P.hx += Math.sin(t * 7) * 0.02;
  if (o < 0.2 || gap) {
    P.mouth = 'closed';
    return 1;
  }
  return 0.35 + 0.65 * o;
}

export function createExpression(rig: Rig) {
  let blink = 0, nextBlink = 1.6;

  return {
    /** P = la postura de este fotograma (formas) · cur = la suavizada (tamaños) · look = hacia el ratón */
    update(dt: number, t: number, P: Target, cur: Target, look: { x: number; y: number }, gaze: Gaze, talkOpen: number, busy: boolean) {
      // parpadea cada 2-5,5 s; a veces, dos seguidos
      if (!busy) {
        nextBlink -= dt;
        if (nextBlink < 0) {
          blink = 1;
          nextBlink = Math.random() < 0.18 ? 0.28 : 2 + Math.random() * 3.5;
        }
      }
      blink = Math.max(0, blink - dt * 7);
      const open = Math.max(0.08, cur.open - Math.sin(blink * Math.PI));

      // ── Ojos ──
      for (const e of rig.eyes) {
        const mode = P.eyes === 'winkL' ? (e.d < 0 ? 'happy' : 'open') : P.eyes === 'winkR' ? (e.d > 0 ? 'happy' : 'open') : P.eyes;
        e.oval.visible = mode === 'open';
        e.happy.visible = mode === 'happy';
        e.closed.visible = mode === 'closed';
        e.spiral.visible = mode === 'dizzy';
        if (mode === 'dizzy') e.spiral.rotation.z = -t * 9 * e.d;
        e.oval.scale.set(cur.eye, cur.eye * open, 1);
        e.oval.position.set(lerp(look.x, gaze.x, gaze.w) * 0.03, -lerp(look.y, gaze.y, gaze.w) * 0.025, 0); // al ratón o de reojo
      }

      // ── Cejas ──
      for (const b of rig.brows) {
        b.bar.position.y = cur.browY + b.d * cur.browD;
        b.bar.rotation.z = Math.PI / 2 - b.d * cur.browA - b.d * 0.06;
      }

      // ── Boca ──
      const m = rig.mouth;
      m.smile.visible = P.mouth === 'smile' || P.mouth === 'grin';
      m.o.visible = P.mouth === 'o';
      m.closed.visible = P.mouth === 'closed';
      m.flat.visible = P.mouth === 'flat';
      const s = cur.mouthS * (P.mouth === 'grin' ? 1.15 : 1);
      m.group.scale.set(s, s * talkOpen, 1);
    },
  };
}
