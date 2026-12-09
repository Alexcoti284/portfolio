// ─────────────────────────────────────────────────────────────
//  Lo que se puede pescar en el laguito (la zona personal; por dentro aún se
//  llama "river"): 9 bichos de agua dulce (Alex pidió peces de río en vez de
//  los del mar; el ajolote lo quitó) —el carpín dorado, la perca, el cangrejo
//  de río, la trucha arcoíris, la carpa koi, la anguila, el lucio, el esturión
//  y el siluro, el favorito de Alex, que vive en lo más hondo— y 9 "tesoros" que
//  cuentan algo de Alex (sus videojuegos, animes y animales favoritos, y la
//  pesca). Cada cosa tiene su ficha en la pecera (textos: content.ts →
//  river.catches, en los 3 idiomas) y su dibujo: los peces, en 2D
//  (sprites.ts); los tesoros, en 3D (models.ts).
//  Aquí, sin three.js: el orden de la pecera, lo difícil que es cada uno (de
//  eso depende lo grande que es su sombra y cómo pica: river.ts → LEVEL), la
//  forma de su sombra, por dónde anda (home) y lo que mide (cm).
// ─────────────────────────────────────────────────────────────

/** El orden de la pecera (sus fichas): primero los peces (el siluro, el último) y luego los tesoros */
export const CATCH_IDS = ['goldfish', 'perch', 'crayfish', 'trout', 'koi', 'eel', 'pike', 'sturgeon', 'wels', 'tire', 'pickaxe', 'd6', 'mask', 'whistle', 'hourglass', 'yarn', 'venom', 'boot'] as const;
export type CatchId = (typeof CATCH_IDS)[number];
/** Los peces (en 2D: sprites.ts) y los tesoros (en 3D: models.ts) */
export type FishId = 'goldfish' | 'perch' | 'crayfish' | 'trout' | 'koi' | 'eel' | 'pike' | 'sturgeon' | 'wels';
export type TreasureId = Exclude<CatchId, FishId>;
export type CatchKind = 'fish' | 'treasure';
/** Lo difícil que es de pescar: lo grande que es su sombra, lo que tarda en decidirse, si sale corriendo y el margen
 *  para hacer clic cuando pica (river.ts → LEVEL). Lo difícil es también lo más raro */
export type Level = 'easy' | 'normal' | 'hard';
/** Por dónde anda: cerca de la orilla, en medio o en lo más hondo (su ficha lo dice: así sabes dónde echar el corcho) */
export type Home = 'shore' | 'open' | 'deep';
/** La forma de su sombra (el número va al shader, world.ts → shape): un pez rechoncho, uno alargado, una anguila, un
 *  cangrejo de río, el siluro (cabeza ancha y bigotes), el esturión (el morro en punta) y algo quieto en el fondo
 *  que brilla (los tesoros) */
export const SHAPES = { fish: 0, long: 1, eel: 2, craw: 3, cat: 4, sturgeon: 5, thing: 6 } as const;
export type Shape = keyof typeof SHAPES;

export interface CatchDef {
  kind: CatchKind;
  level: Level;
  /** la forma de su sombra */
  shape: Shape;
  /** por dónde anda (los tesoros: dónde se quedan, en el fondo) */
  home: Home;
  /** lo fácil que es que salga (relativo a los demás) */
  odds: number;
  /** solo sale en lo más hondo, y cuando ya tienes media colección: el siluro */
  deep?: boolean;
  /** su sombra, algo más grande o más pequeña que las de su dificultad (1 = igual) */
  size?: number;
  /** lo que mide, del más pequeño al más grande (cm): cada uno sale de un tamaño (la pecera guarda el récord) */
  cm?: [number, number];
  /** su nombre científico (en latín: el mismo en todos los idiomas) */
  latin?: string;
}

export const CATCHES: Record<CatchId, CatchDef> = {
  goldfish:  { kind: 'fish', level: 'easy', shape: 'fish', home: 'shore', odds: 1.2, size: 0.78, cm: [8, 30], latin: 'Carassius auratus' },
  perch:     { kind: 'fish', level: 'easy', shape: 'fish', home: 'open', odds: 1.15, size: 0.95, cm: [12, 45], latin: 'Perca fluviatilis' },
  crayfish:  { kind: 'fish', level: 'easy', shape: 'craw', home: 'shore', odds: 1.05, size: 0.9, cm: [6, 16], latin: 'Austropotamobius pallipes' },
  trout:     { kind: 'fish', level: 'normal', shape: 'long', home: 'open', odds: 1, size: 1.05, cm: [25, 75], latin: 'Oncorhynchus mykiss' },
  koi:       { kind: 'fish', level: 'normal', shape: 'fish', home: 'open', odds: 0.95, size: 1.1, cm: [35, 95], latin: 'Cyprinus rubrofuscus' },
  eel:       { kind: 'fish', level: 'normal', shape: 'eel', home: 'shore', odds: 0.9, size: 1.3, cm: [40, 130], latin: 'Anguilla anguilla' },
  pike:      { kind: 'fish', level: 'hard', shape: 'long', home: 'shore', odds: 0.85, size: 1.05, cm: [45, 130], latin: 'Esox lucius' },
  sturgeon:  { kind: 'fish', level: 'hard', shape: 'sturgeon', home: 'deep', odds: 0.7, size: 1.2, cm: [80, 250], latin: 'Acipenser sturio' },
  wels:      { kind: 'fish', level: 'hard', shape: 'cat', home: 'deep', odds: 0.7, deep: true, size: 1.3, cm: [80, 270], latin: 'Silurus glanis' },
  tire:      { kind: 'treasure', level: 'normal', shape: 'thing', home: 'open', odds: 0.8 },
  pickaxe:   { kind: 'treasure', level: 'normal', shape: 'thing', home: 'open', odds: 0.8 },
  d6:        { kind: 'treasure', level: 'hard', shape: 'thing', home: 'deep', odds: 0.8 },
  mask:      { kind: 'treasure', level: 'hard', shape: 'thing', home: 'deep', odds: 0.8 },
  whistle:   { kind: 'treasure', level: 'normal', shape: 'thing', home: 'deep', odds: 0.8 },
  hourglass: { kind: 'treasure', level: 'normal', shape: 'thing', home: 'open', odds: 0.8 },
  yarn:      { kind: 'treasure', level: 'easy', shape: 'thing', home: 'shore', odds: 0.8 },
  venom:     { kind: 'treasure', level: 'normal', shape: 'thing', home: 'open', odds: 0.8 },
  boot:      { kind: 'treasure', level: 'easy', shape: 'thing', home: 'shore', odds: 1.1 },
};

export const isFish = (id: CatchId): id is FishId => CATCHES[id].kind === 'fish';
export const TREASURE_IDS = CATCH_IDS.filter((id): id is TreasureId => !isFish(id));

/** El siluro solo sale cuando ya tienes esta parte de la pecera */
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

/** Lo grande que sale cada uno (0 = el más pequeño · 1 = el más grande; su sombra, también). Casi siempre, de por
 *  medio; a veces, uno gigante o uno en miniatura (con corona, como en Monster Hunter) */
export const CROWN = { big: 0.93, small: 0.07 };
export function rollSize() {
  const r = Math.random();
  if (r < 0.05) return CROWN.big + Math.random() * (1 - CROWN.big);
  if (r < 0.1) return Math.random() * CROWN.small;
  return 0.1 + 0.8 * ((Math.random() + Math.random()) / 2);
}
/** De 0 → 1 a centímetros (lo que no tiene medida, null) */
export const toCm = (id: CatchId, x: number) => { const c = CATCHES[id].cm; return c ? Math.round(c[0] + (c[1] - c[0]) * x) : null; };
