// Muelles con la solución exacta (iguales a cualquier fps): arrancan y frenan con suavidad. w = rapidez y
// z = amortiguación: 1 no se pasa de su sitio; menos, se pasa un poco y vuelve, como una muñeca suelta.

import { lerp } from '../../lib/math';
import type { Arm } from './motion';

export interface Spring {
  x: number; // dónde está
  v: number; // su velocidad
}

export function follow(s: Spring, goal: number, w: number, dt: number, z = 1) {
  const x0 = s.x - goal;

  if (z >= 1) {
    const e = Math.exp(-w * dt);
    const q = (s.v + w * x0) * dt;
    s.x = goal + (x0 + q) * e;
    s.v = (s.v - w * q) * e;
    return;
  }

  const a = z * w;
  const b = w * Math.sqrt(1 - z * z);
  const k = (s.v + a * x0) / b;
  const e = Math.exp(-a * dt);
  const c = Math.cos(b * dt);
  const n = Math.sin(b * dt);
  s.x = goal + e * (x0 * c + k * n);
  s.v = e * ((k * b - a * x0) * c - (x0 * b + a * k) * n);
}

// ── Brazos ──

export const STILL_ARM: Arm = { x: 0, y: 0, z: 0, ex: 0, ez: 0, wx: 0, wy: 0, wz: 0 };

/** Cada articulación a su ritmo: [rapidez respecto a la base, amortiguación]. El hombro, el más pesado, llega sin
 *  pasarse; el codo, casi igual; la muñeca va suelta y se pasa un poquito, y así la mano acompaña al brazo */
const JOINT: Record<keyof Arm, [number, number]> = {
  x: [0.85, 1], y: [0.85, 1], z: [0.85, 1],
  ex: [1, 0.92], ez: [1, 0.92],
  wx: [1.15, 0.74], wy: [1.15, 0.74], wz: [1.15, 0.74],
};

/** El muelle de cada articulación de un brazo: a = cómo está, v = su velocidad, goal = a dónde va. Con loose = 0
 *  todas llegan sin pasarse (al repartir cartas, que siguen al scroll) */
export function springArm(a: Arm, v: Arm, goal: Arm, w: number, dt: number, loose = 1) {
  const s: Spring = { x: 0, v: 0 };
  for (const k of Object.keys(JOINT) as (keyof Arm)[]) {
    const [rate, damping] = JOINT[k];
    s.x = a[k] ?? 0;
    s.v = v[k] ?? 0;
    follow(s, goal[k] ?? 0, w * rate, dt, lerp(1, damping, loose));
    a[k] = s.x;
    v[k] = s.v;
  }
}
