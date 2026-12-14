// Las cartas en las manos (trayectoria): el abanico en la de fuera y la siguiente en la del lado del contenido.
// La página manda q, la carta de arriba del tapete (scripts/cards.ts), y de ahí sale todo (deal.ts).

import * as THREE from 'three';
import { easeOutBack, seg } from '../../lib/math';
import { buildCards, CARD } from './cards';
import { dealAt, THROW } from './deal';
import { placeArm } from './hands';
import { HAND_SCALE, type Rig } from './model';
import { RELEASE, type Arm, type Pose } from './motion';

/** Lo que toca hacer con las cartas en este fotograma */
export interface DealPlan {
  D: ReturnType<typeof dealAt>; // j = la carta de la mano (o la que lanza) · p = su lanzamiento
  dealing: boolean;             // quedan cartas por repartir
  more: boolean;                // tras esta, le quedan más
  fan: number;                  // cuántas hay en el abanico (con decimales: la de delante está encogiendo)
}

export function createDealer(rig: Rig, reduced: boolean) {
  // un juego por mano: se usan las de un lado u otro según dónde quede el contenido
  const hands = { R: buildCards(), L: buildCards() };
  for (const k of ['R', 'L'] as const) {
    rig.arms[k].hand.add(hands[k].fan, hands[k].card);
    hands[k].fan.visible = hands[k].card.visible = false;
  }

  let q = -1, total = 0;
  let shown = 0; // cuánto se ven (0 → 1, con un "pop" al llegar)

  return {
    set(nextQ: number, nextTotal: number) {
      q = nextQ;
      total = Math.max(0, nextTotal);
    },

    get shown() { return shown; },

    plan(role: Pose): DealPlan {
      const D = dealAt(q, total);
      const dealing = role === 'deal' && total > 0 && !D.done;
      const more = D.j + 1 < total;
      const take = more ? seg(D.p, THROW.TAKE[0], THROW.TAKE[1]) : 0;
      return { D, dealing, more, fan: Math.max(0, total - D.j - 1 - take) };
    },

    /** Enseña u oculta las cartas. Al lanzar, la de la mano desaparece justo al soltarla (desde ahí vuela la de la
     *  página, igual y en el mismo sitio); luego encoge la del abanico y en la mano le crece la siguiente */
    update(dt: number, show: boolean, contentRight: boolean, { D, more, fan }: DealPlan) {
      shown = reduced ? +show : Math.max(0, Math.min(1, shown + (show ? dt / 0.35 : -dt / 0.2)));
      const throwing = contentRight ? hands.R : hands.L;
      const holding = contentRight ? hands.L : hands.R;
      hands.R.fan.visible = hands.L.card.visible = false; // por si cambia de lado
      hands.L.fan.visible = hands.R.card.visible = false;

      const pop = Math.max(0.001, easeOutBack(shown));
      const grow = more ? seg(D.p, THROW.GROW[0], THROW.GROW[1]) : 0;
      const inHand = D.done ? 0 : D.p < THROW.RELEASE ? 1 : easeOutBack(grow);

      throwing.card.visible = shown > 0.001 && inHand > 0.001;
      throwing.card.scale.setScalar((pop * Math.max(0.001, inHand)) / HAND_SCALE); // las manos son más grandes: la carta no
      holding.fan.visible = shown > 0.001 && fan > 0.001;
      holding.fan.scale.setScalar(pop / HAND_SCALE);
      holding.setFan(fan);
    },

    /** Dónde está en la pantalla la carta de la mano: centro, ancho (px) y giro (grados, como CSS). Si ahora no la
     *  tiene, dónde estaría al soltarla. null si no tiene las cartas a la vista */
    onScreen(camera: THREE.Camera, canvas: HTMLCanvasElement, contentRight: boolean, arm: Arm, gloves: number) {
      if (shown < 0.5) return null;
      const k = contentRight ? 'R' : 'L', card = hands[k].card;
      const inHand = card.visible && card.scale.x * HAND_SCALE > 0.6;
      const scale = card.scale.x;
      if (!inHand) { // se coloca un momento como al soltarla, para medirla
        placeArm(rig.arms[k], RELEASE, gloves);
        card.scale.setScalar(1 / HAND_SCALE);
      }
      rig.root.updateMatrixWorld();

      const r = canvas.getBoundingClientRect();
      const toScreen = (v: THREE.Vector3) => {
        v.project(camera);
        return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
      };
      const c = toScreen(card.localToWorld(new THREE.Vector3(0, 0, 0)));
      const top = toScreen(card.localToWorld(new THREE.Vector3(0, CARD.h / 2, 0)));
      const h = Math.hypot(top.x - c.x, top.y - c.y) * 2; // por el alto (el ancho puede verse de canto)

      if (!inHand) {
        placeArm(rig.arms[k], arm, gloves);
        card.scale.setScalar(scale);
        rig.root.updateMatrixWorld();
      }
      return { x: c.x, y: c.y, w: h / 1.4, angle: (Math.atan2(top.x - c.x, c.y - top.y) * 180) / Math.PI };
    },
  };
}
