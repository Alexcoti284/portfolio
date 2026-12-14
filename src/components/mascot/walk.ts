// Cambiar de lado al ritmo del scroll: antes de echar a andar baja la mano, camina de perfil hacia donde va,
// balanceando los brazos y dando saltitos. En móvil y en calma solo se desliza.

import { clamp01, damp, easeIO, lerp } from '../../lib/math';
import { mixArm, type Arm } from './motion';
import type { Side } from './types';

const sideX = (s: Side) => (s === 'right' ? 1 : 0);
const sideTurn = (s: Side) => (s === 'left' ? 0.3 : s === 'right' ? -0.3 : 0);

export function createWalk() {
  let from: Side = 'right', to: Side = 'right', m = 0; // m = por dónde va el cambio, de 0 a 1
  let face = 1, faceS = 1;                             // +1 de cara hacia "to" · -1 de vuelta (al subir)

  return {
    /** dir = sentido del scroll: +1 bajando · -1 subiendo · 0 quieto */
    travel(a: Side, b: Side, progress: number, dir: number) {
      from = a;
      to = b;
      m = progress;
      if (dir) face = dir > 0 ? 1 : -1;
    },

    /** 0 → 1 en cuanto empieza el cruce: la mano del gesto baja antes de caminar */
    get leaving() {
      return from !== to ? clamp01(Math.sin(m * Math.PI) * 4) : 0;
    },

    /** amount = cuánto está caminando · steps = fase de los pasos · turn = giro del cuerpo */
    update(dt: number, still: boolean) {
      const dir = sideX(to) - sideX(from); // +1 hacia la derecha · -1 hacia la izquierda
      const amount = dir && !still ? Math.sin(m * Math.PI) : 0;
      const steps = m * Math.PI * 6;       // 3 pasos en todo el cruce
      faceS = lerp(faceS, face, damp(dt, 10));
      const turn = lerp(sideTurn(from), sideTurn(to), m) + dir * faceS * amount * 1.25;
      return { amount, steps, turn };
    },

    /** Los brazos balanceándose encima de los que se le den (entran poco a poco). swinging = ya se nota */
    arms(R: Arm, L: Arm, amount: number, steps: number) {
      const k = easeIO(clamp01((amount - 0.1) * 2.5));
      if (!(k > 0)) return { R, L, swinging: false };
      const swing = Math.sin(steps) * 0.55 * amount;
      return {
        R: mixArm(R, { x: swing, y: 0, z: 0.12, ex: -0.3 * amount, ez: 0 }, k),
        L: mixArm(L, { x: -swing, y: 0, z: 0.12, ex: -0.3 * amount, ez: 0 }, k),
        swinging: k > 0.5,
      };
    },
  };
}
