// ─────────────────────────────────────────────────────────────
//  Lo que se puede pescar en la playa (la zona personal; por dentro aún se
//  llama "river"): 7 peces —de los de la playa (dorada, lubina, sargo, raya,
//  pulpo y cangrejo, aunque no sean todos peces) y el siluro, el favorito de
//  Alex, que es de río pero aparece mar adentro— y 9 "tesoros" que cuentan algo
//  de Alex (sus videojuegos, animes y animales favoritos, y la pesca). Cada cosa
//  tiene su ficha en el cuaderno (textos: content.ts → river.catches, en los 3
//  idiomas) y su modelo 3D (models.ts).
//  Aquí, sin three.js: el orden del cuaderno y cómo se porta cada uno al picar.
// ─────────────────────────────────────────────────────────────

/** El orden del cuaderno: primero los peces (el siluro, el último) y luego los tesoros */
export const CATCH_IDS = ['bream', 'seabass', 'sargo', 'ray', 'octopus', 'crab', 'wels', 'tire', 'pickaxe', 'brimstone', 'mask', 'whistle', 'hourglass', 'yarn', 'cheese', 'boot'] as const;
export type CatchId = (typeof CATCH_IDS)[number];
export type CatchKind = 'fish' | 'treasure';

export interface CatchDef {
  kind: CatchKind;
  /** lo que pesa: cada tirón lo acerca menos (1 = normal · más = hacen falta más tirones) */
  weight: number;
  /** al recogerlo: cuánto rato se pelea (s, de-a) y cuánto se queda cansado (s, de-a: el rato para tirar). Los tesoros
   *  no se pelean (fight [0, 0]): se tira de ellos cuando quieras */
  fight: [number, number]; rest: [number, number];
  /** lo fácil que es que pique (relativo a los demás) */
  odds: number;
  /** solo pica lejos (mar adentro) y cuando ya tienes media colección: el siluro */
  deep?: boolean;
  /** tamaño de su sombra en el agua y del modelo al sacarlo (1 = normal) */
  size: number;
}

const TREASURE = { kind: 'treasure', fight: [0, 0], rest: [9, 9], odds: 0.8 } as const;
export const CATCHES: Record<CatchId, CatchDef> = {
  bream:     { kind: 'fish', weight: 1.0, fight: [0.9, 1.6], rest: [0.9, 1.3], odds: 1.2, size: 1 },
  seabass:   { kind: 'fish', weight: 1.1, fight: [0.8, 1.4], rest: [0.8, 1.1], odds: 1, size: 1.05 },
  sargo:     { kind: 'fish', weight: 0.9, fight: [0.6, 1.1], rest: [0.8, 1.2], odds: 1.1, size: 0.9 },
  ray:       { kind: 'fish', weight: 1.4, fight: [1.2, 2.0], rest: [1.0, 1.4], odds: 0.8, size: 1.15 },
  octopus:   { kind: 'fish', weight: 1.2, fight: [0.7, 1.2], rest: [1.0, 1.4], odds: 0.9, size: 1 },
  crab:      { kind: 'fish', weight: 0.6, fight: [0.4, 0.8], rest: [1.0, 1.4], odds: 1, size: 0.7 },
  wels:      { kind: 'fish', weight: 1.6, fight: [1.4, 2.2], rest: [0.8, 1.1], odds: 0.7, deep: true, size: 1.7 },
  tire:      { ...TREASURE, weight: 1.3, size: 1.05, rest: [9, 9], fight: [0, 0] },
  pickaxe:   { ...TREASURE, weight: 1.0, size: 1, rest: [9, 9], fight: [0, 0] },
  brimstone: { ...TREASURE, weight: 0.8, size: 0.9, rest: [9, 9], fight: [0, 0] },
  mask:      { ...TREASURE, weight: 1.0, size: 0.95, rest: [9, 9], fight: [0, 0] },
  whistle:   { ...TREASURE, weight: 0.7, size: 0.8, rest: [9, 9], fight: [0, 0] },
  hourglass: { ...TREASURE, weight: 0.9, size: 0.9, rest: [9, 9], fight: [0, 0] },
  yarn:      { ...TREASURE, weight: 0.8, size: 0.85, rest: [9, 9], fight: [0, 0] },
  cheese:    { ...TREASURE, weight: 0.9, size: 0.9, rest: [9, 9], fight: [0, 0] },
  boot:      { ...TREASURE, weight: 1.3, size: 1.05, rest: [9, 9], fight: [0, 0], odds: 1.1 },
};

/** El siluro solo pica cuando ya tienes esta parte del cuaderno */
export const DEEP_AFTER = 8;

/** Lo que pica al lanzar: al azar, con más suerte para lo que aún no tienes (got = cuántos de cada uno llevas) y, mar
 *  adentro (deep), el siluro si ya toca. Si lo único que falta es el siluro y no has lanzado lejos, pica otra cosa */
export function pickCatch(got: Partial<Record<CatchId, number>>, deep: boolean): CatchId {
  const have = CATCH_IDS.filter((id) => (got[id] ?? 0) > 0).length;
  const pool = CATCH_IDS.filter((id) => !CATCHES[id].deep || (deep && have >= DEEP_AFTER));
  const w = pool.map((id) => CATCHES[id].odds * ((got[id] ?? 0) > 0 ? 1 : 4) * (CATCHES[id].deep ? 2.5 : 1));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) return pool[i]; }
  return pool[pool.length - 1];
}
