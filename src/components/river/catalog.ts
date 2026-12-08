// ─────────────────────────────────────────────────────────────
//  Lo que se puede pescar en la playa (la zona personal; por dentro aún se
//  llama "river"): 8 peces —los "épicos" (pez espada, tiburón martillo, pez
//  globo y rape abisal), los de la orilla (raya, pulpo y cangrejo, aunque no
//  sean todos peces) y el siluro, el favorito de Alex, que es de río pero
//  aparece mar adentro— y 9 "tesoros" que cuentan algo de Alex (sus
//  videojuegos, animes y animales favoritos, y la pesca). Cada cosa tiene su
//  ficha en el cuaderno (textos: content.ts → river.catches, en los 3 idiomas)
//  y su modelo 3D (models.ts).
//  Aquí, sin three.js: el orden del cuaderno, lo difícil que es cada uno y cómo
//  se mueve en la barra al recogerlo (el minijuego, river.ts).
// ─────────────────────────────────────────────────────────────

/** El orden del cuaderno: primero los peces (el siluro, el último) y luego los tesoros */
export const CATCH_IDS = ['swordfish', 'hammerhead', 'puffer', 'angler', 'ray', 'octopus', 'crab', 'wels', 'tire', 'pickaxe', 'd6', 'mask', 'whistle', 'hourglass', 'yarn', 'venom', 'boot'] as const;
export type CatchId = (typeof CATCH_IDS)[number];
export type CatchKind = 'fish' | 'treasure';
/** Lo difícil que es de sacar (la velocidad y los saltos en la barra; river.ts → LEVEL) */
export type Level = 'easy' | 'normal' | 'hard';
/** Cómo se mueve en la barra: smooth = suave · dart = a saltos · sinker = tira hacia el fondo · floater = hacia arriba
 *  · mixed = de todo un poco */
export type Move = 'smooth' | 'dart' | 'sinker' | 'floater' | 'mixed';
/** Lo que hace cada uno de especial al recogerlo (river.ts → specials):
 *  · dash = coge carrerilla (tiembla) y cruza la barra de golpe (el pez espada)
 *  · ram = embiste la barra verde y la hunde (el tiburón martillo)
 *  · puff = se hincha y sube flotando; al deshincharse, cae (el pez globo)
 *  · dark = la barra se queda a oscuras: solo se ve su lucecita (el rape abisal)
 *  · glide = planea despacio y a veces se entierra en el fondo (la raya)
 *  · ink = suelta tinta y tapa un trozo de la barra (el pulpo)
 *  · cling = agarrado al fondo, a pasitos de lado (el cangrejo)
 *  · plunge = tirones enormes hacia el fondo y llenar cuesta más (el siluro)
 *  · bounce = bota como una pelota (la rueda de Junkrat)
 *  · blocky = se mueve a bloques, como en Minecraft (el pico)
 *  · reroll = cada poco se teletransporta a otro sitio al azar (el D6)
 *  · menace = se queda quieto amenazando (ゴゴゴ) y sale disparado (la máscara)
 *  · whistle = cuando silba, pega un salto hacia arriba (el silbato)
 *  · rewind = si se escapa, vuelta a empezar (una vez; el reloj de arena)
 *  · playful = rebota sin parar, como un juguete de gato (el ovillo)
 *  · stealth = se hace invisible un rato (el camuflaje de Twitch)
 *  · sink = se hunde poco a poco (la bota) */
export type Special = 'dash' | 'ram' | 'puff' | 'dark' | 'glide' | 'ink' | 'cling' | 'plunge' | 'bounce' | 'blocky' | 'reroll' | 'menace' | 'whistle' | 'rewind' | 'playful' | 'stealth' | 'sink';

export interface CatchDef {
  kind: CatchKind;
  level: Level;
  move: Move;
  special: Special;
  /** lo fácil que es que pique (relativo a los demás) */
  odds: number;
  /** solo pica lejos (mar adentro) y cuando ya tienes media colección: el siluro */
  deep?: boolean;
  /** tamaño de su sombra en el agua y del modelo al sacarlo (1 = normal) */
  size: number;
  /** la forma de su sombra en el agua: 0 = un pez · 1 = la raya · 2 = algo redondo (el pulpo, el cangrejo, el pez globo) */
  shadow?: 0 | 1 | 2;
}

export const CATCHES: Record<CatchId, CatchDef> = {
  swordfish:  { kind: 'fish', level: 'hard', move: 'smooth', special: 'dash', odds: 0.8, size: 1.35 },
  hammerhead: { kind: 'fish', level: 'hard', move: 'mixed', special: 'ram', odds: 0.8, size: 1.4 },
  puffer:     { kind: 'fish', level: 'normal', move: 'floater', special: 'puff', odds: 1.1, size: 0.75, shadow: 2 },
  angler:     { kind: 'fish', level: 'normal', move: 'smooth', special: 'dark', odds: 0.9, size: 0.9 },
  ray:        { kind: 'fish', level: 'easy', move: 'smooth', special: 'glide', odds: 1.1, size: 1.15, shadow: 1 },
  octopus:    { kind: 'fish', level: 'normal', move: 'mixed', special: 'ink', odds: 1, size: 1, shadow: 2 },
  crab:       { kind: 'fish', level: 'easy', move: 'sinker', special: 'cling', odds: 1.1, size: 0.7, shadow: 2 },
  wels:       { kind: 'fish', level: 'hard', move: 'smooth', special: 'plunge', odds: 0.7, deep: true, size: 1.7 },
  tire:       { kind: 'treasure', level: 'normal', move: 'mixed', special: 'bounce', odds: 0.8, size: 1.05 },
  pickaxe:    { kind: 'treasure', level: 'normal', move: 'mixed', special: 'blocky', odds: 0.8, size: 1 },
  d6:         { kind: 'treasure', level: 'hard', move: 'smooth', special: 'reroll', odds: 0.8, size: 0.8 },
  mask:       { kind: 'treasure', level: 'hard', move: 'dart', special: 'menace', odds: 0.8, size: 0.95 },
  whistle:    { kind: 'treasure', level: 'normal', move: 'sinker', special: 'whistle', odds: 0.8, size: 0.8 },
  hourglass:  { kind: 'treasure', level: 'normal', move: 'smooth', special: 'rewind', odds: 0.8, size: 0.9 },
  yarn:       { kind: 'treasure', level: 'easy', move: 'floater', special: 'playful', odds: 0.8, size: 0.85 },
  venom:      { kind: 'treasure', level: 'normal', move: 'mixed', special: 'stealth', odds: 0.8, size: 0.85 },
  boot:       { kind: 'treasure', level: 'easy', move: 'sinker', special: 'sink', odds: 1.1, size: 1.05 },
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
