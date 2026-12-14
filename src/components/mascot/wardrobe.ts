// La ropa puesta: aparece con un "pop" y se va encogiendo. El gorro le aplasta un poco el pelo.

import { sfx } from '../../lib/sound';
import { easeOutBack } from '../../lib/math';
import type { Rig } from './model';
import { OUTFIT_NAMES, type OutfitName } from './outfit';

const HAT_FLAT = 0.07; // cuánto aplasta el pelo el gorro (de alto)

export function createWardrobe(rig: Rig, reduced: boolean) {
  // v = cuánto se ve (0 → 1) · on = la lleva
  const worn = Object.fromEntries(OUTFIT_NAMES.map((n) => [n, { v: 0, on: false }])) as Record<OutfitName, { v: number; on: boolean }>;
  const hair = { s: 0, v: 0 }; // cuánto está aplastado y su velocidad

  return {
    /** La ropa que lleva. Devuelve true si se ha puesto algo nuevo con animación */
    wear(list: OutfitName[], instant: boolean) {
      let fresh = false;
      for (const n of OUTFIT_NAMES) {
        const on = list.includes(n);
        if (on && !worn[n].on) fresh = true;
        worn[n].on = on;
        if (instant) worn[n].v = +on;
      }
      if (!fresh || instant) return false;
      sfx.pop();
      return true;
    },

    update(dt: number) {
      for (const n of OUTFIT_NAMES) {
        const w = worn[n], g = rig.outfit.items[n];
        w.v = reduced ? +w.on : Math.max(0, Math.min(1, w.v + (w.on ? dt / 0.42 : -dt / 0.22)));
        g.visible = w.v > 0.001;
        g.scale.setScalar(Math.max(0.001, w.on ? easeOutBack(w.v) : w.v));
      }

      // al quitarse el gorro, el pelo vuelve a subir con un rebote muy leve
      const flat = worn.hat.on && worn.hat.v > 0.5 ? HAT_FLAT : 0;
      if (reduced) {
        hair.s = flat;
        hair.v = 0;
      } else {
        hair.v += (180 * (flat - hair.s) - 9 * hair.v) * dt;
        hair.s += hair.v * dt;
      }
      rig.hair.scale.set(1 + hair.s * 0.3, 1 - hair.s, 1 + hair.s * 0.3);
    },
  };
}
