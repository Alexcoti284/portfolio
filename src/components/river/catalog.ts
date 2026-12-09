// ─────────────────────────────────────────────────────────────
//  Lo que se puede pescar en el laguito (la zona personal; por dentro aún se
//  llama "river"): 8 peces —los "épicos" (pez espada, tiburón martillo, pez
//  globo y rape abisal), la raya, el pulpo y el cangrejo (en este laguito pica
//  de todo) y el siluro, el favorito de Alex, que vive en lo más hondo— y 9
//  "tesoros" que cuentan algo de Alex (sus videojuegos, animes y animales
//  favoritos, y la pesca). Cada cosa tiene su ficha en el cuaderno (textos:
//  content.ts → river.catches, en los 3 idiomas) y su modelo 3D (models.ts).
//  Aquí, sin three.js: el orden del cuaderno, lo difícil que es cada uno (de
//  eso depende lo grande que es su sombra y cómo pica: river.ts → LEVEL) y la
//  forma de su sombra en el agua.
// ─────────────────────────────────────────────────────────────

/** El orden del cuaderno: primero los peces (el siluro, el último) y luego los tesoros */
export const CATCH_IDS = ['swordfish', 'hammerhead', 'puffer', 'angler', 'ray', 'octopus', 'crab', 'wels', 'tire', 'pickaxe', 'd6', 'mask', 'whistle', 'hourglass', 'yarn', 'venom', 'boot'] as const;
export type CatchId = (typeof CATCH_IDS)[number];
export type CatchKind = 'fish' | 'treasure';
/** Lo difícil que es de pescar: lo grande que es su sombra, lo que tarda en decidirse y el margen para hacer clic
 *  cuando pica (river.ts → LEVEL). Lo difícil es también lo más raro */
export type Level = 'easy' | 'normal' | 'hard';
/** La forma de su sombra (river.ts la dibuja; el número es el que va al shader): un pez, la raya (un rombo con cola),
 *  algo redondo (el pez globo, el pulpo, el cangrejo), un pez con espada, uno con la cabeza de martillo, uno con su
 *  lucecita delante (el rape) y algo quieto en el fondo que brilla (los tesoros) */
export const SHAPES = { fish: 0, ray: 1, round: 2, sword: 3, hammer: 4, angler: 5, thing: 6 } as const;
export type Shape = keyof typeof SHAPES;

export interface CatchDef {
  kind: CatchKind;
  level: Level;
  /** la forma de su sombra */
  shape: Shape;
  /** lo fácil que es que salga (relativo a los demás) */
  odds: number;
  /** solo sale en lo más hondo, y cuando ya tienes media colección: el siluro */
  deep?: boolean;
  /** su sombra, algo más grande o más pequeña que las de su dificultad (1 = igual) */
  size?: number;
}

export const CATCHES: Record<CatchId, CatchDef> = {
  swordfish:  { kind: 'fish', level: 'hard', shape: 'sword', odds: 0.8 },
  hammerhead: { kind: 'fish', level: 'hard', shape: 'hammer', odds: 0.8 },
  puffer:     { kind: 'fish', level: 'normal', shape: 'round', odds: 1.1, size: 0.9 },
  angler:     { kind: 'fish', level: 'normal', shape: 'angler', odds: 0.9 },
  ray:        { kind: 'fish', level: 'easy', shape: 'ray', odds: 1.1, size: 1.15 },
  octopus:    { kind: 'fish', level: 'normal', shape: 'round', odds: 1 },
  crab:       { kind: 'fish', level: 'easy', shape: 'round', odds: 1.1, size: 0.85 },
  wels:       { kind: 'fish', level: 'hard', shape: 'fish', odds: 0.7, deep: true, size: 1.35 },
  tire:       { kind: 'treasure', level: 'normal', shape: 'thing', odds: 0.8 },
  pickaxe:    { kind: 'treasure', level: 'normal', shape: 'thing', odds: 0.8 },
  d6:         { kind: 'treasure', level: 'hard', shape: 'thing', odds: 0.8 },
  mask:       { kind: 'treasure', level: 'hard', shape: 'thing', odds: 0.8 },
  whistle:    { kind: 'treasure', level: 'normal', shape: 'thing', odds: 0.8 },
  hourglass:  { kind: 'treasure', level: 'normal', shape: 'thing', odds: 0.8 },
  yarn:       { kind: 'treasure', level: 'easy', shape: 'thing', odds: 0.8 },
  venom:      { kind: 'treasure', level: 'normal', shape: 'thing', odds: 0.8 },
  boot:       { kind: 'treasure', level: 'easy', shape: 'thing', odds: 1.1 },
};

/** El siluro solo sale cuando ya tienes esta parte del cuaderno */
export const DEEP_AFTER = 8;

/** Lo que sale (una sombra nueva en el agua): al azar, con más suerte para lo que aún no tienes (got = cuántos de cada
 *  uno llevas) y, en lo más hondo (deep), el siluro si ya toca. skip: lo que no puede salir ahora (lo que ya nada por
 *  el laguito, para que no se repita) */
export function pickCatch(got: Partial<Record<CatchId, number>>, deep: boolean, skip: (id: CatchId) => boolean = () => false): CatchId {
  const have = CATCH_IDS.filter((id) => (got[id] ?? 0) > 0).length;
  let pool = CATCH_IDS.filter((id) => (!CATCHES[id].deep || (deep && have >= DEEP_AFTER)) && !skip(id));
  if (!pool.length) pool = CATCH_IDS.filter((id) => !CATCHES[id].deep);
  const w = pool.map((id) => CATCHES[id].odds * ((got[id] ?? 0) > 0 ? 1 : 4) * (CATCHES[id].deep ? 2.5 : 1));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) return pool[i]; }
  return pool[pool.length - 1];
}
