// ─────────────────────────────────────────────────────────────
//  Lo que se puede pescar en el río (la zona personal): 7 peces (uno es un
//  cangrejo de río) y 9 "tesoros" que cuentan algo de Alex (sus videojuegos,
//  animes y animales favoritos, y la pesca). Cada cosa tiene su ficha en el
//  cuaderno (textos: content.ts → river.catches, en los 3 idiomas) y su modelo
//  3D (models.ts).
//  Aquí, sin three.js: el orden del cuaderno y cómo se porta cada uno al picar.
// ─────────────────────────────────────────────────────────────

/** El orden del cuaderno: primero los peces (el siluro, el último) y luego los tesoros */
export const CATCH_IDS = ['carp', 'barbel', 'trout', 'bass', 'pike', 'crayfish', 'wels', 'tire', 'pickaxe', 'brimstone', 'mask', 'whistle', 'hourglass', 'yarn', 'cheese', 'boot'] as const;
export type CatchId = (typeof CATCH_IDS)[number];
export type CatchKind = 'fish' | 'treasure';

export interface CatchDef {
  kind: CatchKind;
  /** lo que cuesta recogerlo (1 = normal · más = más lento) */
  weight: number;
  /** lo que tira siempre (0 → 1) */
  pull: number;
  /** los tirones: lo fuertes que son (0 = ninguno: los tesoros no tiran), cada cuánto llegan y cuánto duran (s) */
  lunge: number; every: [number, number]; dur: [number, number];
  /** lo fácil que es que pique (relativo a los demás) */
  odds: number;
  /** solo pica lejos de la orilla (en lo más hondo) y cuando ya tienes media colección: el siluro */
  deep?: boolean;
  /** tamaño de su sombra en el agua y del modelo al sacarlo (1 = normal) */
  size: number;
}

export const CATCHES: Record<CatchId, CatchDef> = {
  carp:      { kind: 'fish', weight: 1.1, pull: 0.25, lunge: 0.6, every: [1.6, 3.0], dur: [0.7, 1.1], odds: 1.2, size: 1.1 },
  barbel:    { kind: 'fish', weight: 1.0, pull: 0.3, lunge: 0.6, every: [1.4, 2.6], dur: [0.6, 1.0], odds: 1, size: 1 },
  trout:     { kind: 'fish', weight: 0.8, pull: 0.25, lunge: 0.65, every: [0.9, 1.7], dur: [0.35, 0.6], odds: 1, size: 0.85 },
  bass:      { kind: 'fish', weight: 0.9, pull: 0.3, lunge: 0.7, every: [1.1, 2.2], dur: [0.45, 0.8], odds: 1, size: 0.95 },
  pike:      { kind: 'fish', weight: 1.2, pull: 0.3, lunge: 0.8, every: [1.0, 2.0], dur: [0.5, 0.9], odds: 0.9, size: 1.2 },
  crayfish:  { kind: 'fish', weight: 0.6, pull: 0.15, lunge: 0.35, every: [1.5, 2.5], dur: [0.3, 0.5], odds: 1, size: 0.7 },
  wels:      { kind: 'fish', weight: 1.5, pull: 0.4, lunge: 0.85, every: [1.3, 2.4], dur: [0.9, 1.5], odds: 0.7, deep: true, size: 1.7 },
  tire:      { kind: 'treasure', weight: 1.3, pull: 0.18, lunge: 0, every: [9, 9], dur: [0, 0], odds: 0.8, size: 1.05 },
  pickaxe:   { kind: 'treasure', weight: 1.0, pull: 0.15, lunge: 0, every: [9, 9], dur: [0, 0], odds: 0.8, size: 1 },
  brimstone: { kind: 'treasure', weight: 0.8, pull: 0.12, lunge: 0, every: [9, 9], dur: [0, 0], odds: 0.8, size: 0.9 },
  mask:      { kind: 'treasure', weight: 1.0, pull: 0.15, lunge: 0, every: [9, 9], dur: [0, 0], odds: 0.8, size: 0.95 },
  whistle:   { kind: 'treasure', weight: 0.7, pull: 0.1, lunge: 0, every: [9, 9], dur: [0, 0], odds: 0.8, size: 0.8 },
  hourglass: { kind: 'treasure', weight: 0.9, pull: 0.12, lunge: 0, every: [9, 9], dur: [0, 0], odds: 0.8, size: 0.9 },
  yarn:      { kind: 'treasure', weight: 0.8, pull: 0.12, lunge: 0, every: [9, 9], dur: [0, 0], odds: 0.8, size: 0.85 },
  cheese:    { kind: 'treasure', weight: 0.9, pull: 0.12, lunge: 0, every: [9, 9], dur: [0, 0], odds: 0.8, size: 0.9 },
  boot:      { kind: 'treasure', weight: 1.3, pull: 0.2, lunge: 0, every: [9, 9], dur: [0, 0], odds: 1.1, size: 1.05 },
};

/** El siluro solo pica cuando ya tienes esta parte del cuaderno */
export const DEEP_AFTER = 8;

/** Lo que pica al lanzar: al azar, con más suerte para lo que aún no tienes (got = cuántos de cada uno llevas) y, en lo
 *  más hondo (deep), el siluro si ya toca. Si lo único que falta es el siluro y no has lanzado lejos, pica otra cosa */
export function pickCatch(got: Partial<Record<CatchId, number>>, deep: boolean): CatchId {
  const have = CATCH_IDS.filter((id) => (got[id] ?? 0) > 0).length;
  const pool = CATCH_IDS.filter((id) => !CATCHES[id].deep || (deep && have >= DEEP_AFTER));
  const w = pool.map((id) => CATCHES[id].odds * ((got[id] ?? 0) > 0 ? 1 : 4) * (CATCHES[id].deep ? 2.5 : 1));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) return pool[i]; }
  return pool[pool.length - 1];
}
