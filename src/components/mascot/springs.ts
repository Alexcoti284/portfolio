// Muelles críticamente amortiguados, con la solución exacta (iguales a cualquier fps): arrancan y frenan con
// suavidad y no se pasan. w = rapidez.

import type { Arm } from './motion';

export interface Spring {
  x: number; // dónde está
  v: number; // su velocidad
}

export function follow(s: Spring, goal: number, w: number, dt: number) {
  const e = Math.exp(-w * dt);
  const x0 = s.x - goal;
  const q = (s.v + w * x0) * dt;
  s.x = goal + (x0 + q) * e;
  s.v = (s.v - w * q) * e;
}

const ARM_KEYS = ['x', 'y', 'z', 'ex', 'ez', 'wx', 'wy', 'wz'] as const;

export const STILL_ARM: Arm = { x: 0, y: 0, z: 0, ex: 0, ez: 0, wx: 0, wy: 0, wz: 0 };

/** El mismo muelle para un brazo entero: a = cómo está, v = su velocidad, goal = a dónde va */
export function springArm(a: Arm, v: Arm, goal: Arm, w: number, dt: number) {
  const s: Spring = { x: 0, v: 0 };
  for (const k of ARM_KEYS) {
    s.x = a[k] ?? 0;
    s.v = v[k] ?? 0;
    follow(s, goal[k] ?? 0, w, dt);
    a[k] = s.x;
    v[k] = s.v;
  }
}
