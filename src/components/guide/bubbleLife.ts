// La vida de un bocadillo según el scroll. t = cuántos tramos de su frase lleva: sale de la mascota, se escribe, se
// queda subiendo despacio y se va por arriba mientras sale la siguiente.

import { smooth } from '../../lib/math';

export interface Life {
  o: number; // opacidad
  e: number; // cuánto está aún dentro de la mascota (1 → 0)
  y: number; // subida en px
}

const EMERGE = 0.45;           // 0 → EMERGE: sale de la mascota
export const TYPE_SHARE = 0.6; // 0 → TYPE_SHARE: se escribe
export const LEAVE = 0.42;     // 1 → 1 + LEAVE: se va por arriba (solapa con la siguiente)
export const RISE = 28;        // px que sube mientras está en su sitio

/** keep = no se va (la última de la página) · away = px que sube al irse */
export function life(t: number, keep: boolean, away: number): Life {
  if (t < EMERGE) {
    const k = smooth(t / EMERGE);
    return { o: k, e: 1 - k, y: 0 };
  }
  const rest = (-Math.min(t - EMERGE, 1 - EMERGE) / (1 - EMERGE)) * RISE;
  if (t <= 1 || keep) return { o: 1, e: 0, y: rest };
  const k = smooth((t - 1) / LEAVE);
  return { o: 1 - k, e: 0, y: rest - k * away };
}

// En modo calma no se mueven de su sitio, así que se turnan: la que se va se funde del todo (1 → 1 + CALM_OUT)
// antes de que aparezca la siguiente (CALM_OUT → CALM_IN)
const CALM_OUT = 0.15, CALM_IN = 0.35;

export function lifeCalm(t: number, keep: boolean): Life {
  const o = t < CALM_IN ? smooth((t - CALM_OUT) / (CALM_IN - CALM_OUT))
    : t <= 1 || keep ? 1
    : 1 - smooth((t - 1) / CALM_OUT);
  return { o, e: 0, y: 0 };
}
