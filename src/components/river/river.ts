// ─────────────────────────────────────────────────────────────
//  El laguito (v3, la zona personal; por dentro aún se llama "river"): el
//  minijuego de pesca, en un lienzo. Mezcla la pesca de Animal Crossing con la
//  de Wii Play (pedido por Alex):
//
//  · EL LAGUITO (un shader, en pixel art de colores planos, sin dithering;
//    los colores, de global.css → --river-*), visto desde arriba y un poco de
//    lado: la hierba con matojos y florecillas, árboles en las esquinas, el
//    agua más clara en la orilla y más oscura en lo hondo, con brillos,
//    nenúfares (alguno con flor), juncos que se mecen y piedras. Encima, lo
//    del juego: las sombras de lo que nada debajo, el sedal, el corcho, las
//    ondas y las gotas.
//  · LA MANO de la mascota con su caña es el cursor (hand.ts, como el guante
//    del saco de boxeo): el corcho cuelga de la punta, sobre su sombra en el
//    agua. Clic → la caña baja y el corcho cae al agua (si es agua). En el
//    agua, el corcho va detrás de la caña con el sedal flojo: si la mueves
//    mucho, lo arrastras (y lo que estaba picando se asusta).
//  · LAS SOMBRAS (como en Animal Crossing): más grandes cuanto más difícil
//    (catalog.ts → level; la forma, según lo que es). Pasean; si ven el corcho
//    delante, se acercan (lo difícil, que es lo más raro, se lo piensa más:
//    se para por el camino) y lo mordisquean unas cuantas veces, "pim, pim"
//    (el corcho cabecea; nunca sabes cuántas), hasta que pican de verdad: el
//    corcho se hunde y sale un "!". Hay que hacer clic justo entonces: el
//    margen depende de la dificultad (en lo difícil, casi hay que adivinarlo:
//    vale adelantarse un pelín, si lo ves venir). Antes de tiempo o tarde, se
//    escapa. Si el corcho les cae encima, se asustan. Los tesoros son sombras
//    quietas que brillan: hay que dejar el corcho justo encima.
//  · LO QUE SALE DEL AGUA (models.ts): en 3D, en color y con dithering
//    (cel.ts). Salta del agua y, si es nuevo, se queda girando en el marco de
//    su ficha; luego vuela al cuaderno.
//  · Puntos de 2 px en escritorio y de 1 px en móvil. Se pausa con la pestaña
//    oculta. En modo calma: lo del agua va más despacio, nada vuela (aparece y
//    se funde) y hay más margen para picar.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { addCatchLights, createCel } from './cel';
import { createHand } from './hand';
import { CATCHES, SHAPES, pickCatch, type CatchId, type Level } from './catalog';
import { buildCatch, disposeCatch, type CatchModel } from './models';
import { sfx } from '../../lib/sound';

/** Las frases del juego (content.ts → river.lines) */
export type LineKey = 'wait' | 'early' | 'late' | 'scared' | 'spooked' | 'big' | 'shiny';
interface Opts {
  canvas: HTMLCanvasElement;
  reduced: boolean;
  /** lo que llevas pescado (el cuaderno, journal.ts) */
  got: () => Partial<Record<CatchId, number>>;
  /** una frase del juego (River.astro la pone en el bocadillo de abajo) */
  line: (key: LineKey) => void;
  /** ha salido algo del agua: se apunta ya en el cuaderno (contesta si es nuevo) */
  onCatch: (id: CatchId) => boolean;
  /** algo nuevo: dónde se enseña (el marco de su ficha, en la página: centro y lo que mide). Se pregunta justo después
   *  de onCatch, cuando la ficha ya está rellena (aún sin verse); si no contesta, en un sitio fijo */
  showAt?: () => { x: number; y: number; size: number } | null;
  /** algo nuevo: ya ha llegado a su marco. La ficha se queda hasta que llamas a dismiss() (o un clic en el agua) */
  onReveal: (id: CatchId, at: { x: number; y: number; size: number }) => void;
  /** se cierra la ficha (lo nuevo se va volando al cuaderno) */
  onDismiss?: () => void;
  /** ya está en el cuaderno (ha llegado volando al botón) */
  onStored: (id: CatchId, isNew: boolean) => void;
  /** el primer lanzamiento (el saludo ya no hace falta) */
  onFirstCast: () => void;
  /** el botón del cuaderno (a donde vuela lo que pescas) */
  book: () => DOMRect | null;
  /** el "!" cuando pica (HTML, encima del lienzo: aquí solo se coloca) */
  bang: HTMLElement;
  /** s hasta que aparece la mano (llegando del contacto, cuando el agua ya se ha ido) */
  delay?: number;
}

const NARROW = '(max-width: 720px)';
// ── Ajustes (segundos; las distancias, en px de pantalla en escritorio: en móvil, × SMALL) ──
const BASE = 46;               // lo que mide una sombra normal
const SMALL = 0.72;            // en móvil, todo lo del agua algo más pequeño
const SWIMMERS = { wide: 6, narrow: 4 }; // cuántas sombras hay a la vez…
const TREASURES = { wide: 2, narrow: 1 }; // …y, de ellas, cuántos tesoros como mucho
const LOWER = 0.28;            // lo que tarda el corcho en llegar al agua al bajar la caña
const RAISE = 0.34;            // y en volver a colgar al recogerla
const SLACK = 12;              // en el agua, el corcho no se mueve hasta que la punta se aleja esto (el sedal, flojo)
const DRAG = 5;                // y luego va detrás de ella así de rápido
const STIR = 14;               // si lo arrastras esto mientras pican, se asustan
const HOOKED = 0.8;            // el tirón y recogerlo, hasta que sale del agua
const LURE = 9;                // con el corcho quieto en el agua, lo que nada a menos de esto (× BASE) va acercándose a curiosear
const CALM = { speed: 0.6, window: 1.6, early: 1.3 }; // en calma: más despacio y con más margen
// Por dificultad (como en Animal Crossing): lo grande de la sombra (size, × BASE), desde dónde ve el corcho (range,
// × BASE) y las ganas que tiene (notice, por segundo), lo rápido que se acerca (speed, px/s), cuántas veces se para a
// pensárselo (hes) y cuánto (hesT), cuántos mordisquitos da antes de picar (nib) y lo que espera entre uno y otro (gap),
// la pausa justo antes de picar (windup: la intriga), el margen para hacer clic cuando se hunde el corcho (window) y lo
// que se puede adelantar (early: si lo ves venir, vale)
const LEVEL: Record<Level, {
  size: number; range: number; notice: number; speed: number; hes: [number, number]; hesT: [number, number];
  nib: [number, number]; gap: [number, number]; windup: [number, number]; window: number; early: number;
}> = {
  easy: { size: 0.72, range: 5.5, notice: 2.4, speed: 78, hes: [0, 1], hesT: [0.3, 0.7], nib: [0, 2], gap: [0.45, 1.1], windup: [0.25, 0.5], window: 0.95, early: 0.12 },
  normal: { size: 1, range: 5, notice: 1.3, speed: 66, hes: [0, 2], hesT: [0.4, 1.0], nib: [1, 3], gap: [0.4, 1.5], windup: [0.3, 0.75], window: 0.6, early: 0.14 },
  hard: { size: 1.4, range: 4.5, notice: 0.65, speed: 56, hes: [1, 3], hesT: [0.5, 1.5], nib: [1, 5], gap: [0.35, 2.2], windup: [0.35, 1.0], window: 0.36, early: 0.18 },
};
const MAX_FISH = 8, MAX_PADS = 6, MAX_TREES = 4, MAX_ROCKS = 5, MAX_RIP = 10, MAX_DROP = 18, LINE_N = 14;

const VERT = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FRAG = /* glsl */ `
  precision highp float;
  uniform vec2 uRes;
  uniform float uTime, uPix, uDim, uK, uBobAir, uLineN, uLineHot;
  uniform vec4 uPond;
  uniform vec3 uBands;
  uniform vec3 uGrass, uGrass2, uLeaf, uLeaf2, uMud, uShallow, uWater, uDeep, uDark, uFoam, uFloat, uInk, uPink, uSun, uStone, uWood;
  uniform vec4 uBob, uHandSh, uRodSh, uLineBox;
  uniform vec3 uBobSh;
  uniform vec4 uFish[${MAX_FISH}];
  uniform float uFishA[${MAX_FISH}];
  uniform float uFishK[${MAX_FISH}];
  uniform vec4 uPads[${MAX_PADS}];
  uniform vec4 uTrees[${MAX_TREES}];
  uniform vec4 uRocks[${MAX_ROCKS}];
  uniform vec4 uReeds[2];
  uniform vec4 uRip[${MAX_RIP}];
  uniform vec4 uDrop[${MAX_DROP}];
  uniform vec2 uLine[${LINE_N}];
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float seg(vec2 p, vec2 a, vec2 b) { vec2 ab = b - a; float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 0.001), 0.0, 1.0); return length(p - a - ab * t); }
  // el borde del laguito: un óvalo con ondas (el mismo que en river.ts → wob / depth)
  float wob(float a) { return 0.055 * sin(3.0 * a + 1.1) + 0.035 * sin(5.0 * a + 2.3) + 0.02 * sin(9.0 * a + 0.4); }
  // lo que hay desde el borde hacia dentro (px; en la hierba, negativo)
  float depth(vec2 c) {
    vec2 q = (c - uPond.xy) / uPond.zw;
    float r = length(q);
    return (1.0 + wob(atan(q.y, q.x)) - r) * length(c - uPond.xy) / max(r, 1e-3);
  }
  void main() {
    vec2 px = floor(gl_FragCoord.xy);
    vec2 c = (vec2(px.x, uRes.y - 1.0 - px.y) + 0.5) * uPix; // en px de pantalla, desde arriba a la izquierda
    float k = uK, d = depth(c);
    vec3 col;
    // ── la hierba: dos verdes a manchas, matojos y florecillas ──
    {
      float m = vnoise(c * 0.011) * 0.65 + vnoise(c * 0.037 + 17.0) * 0.35;
      col = m > 0.57 ? uGrass2 : uGrass;
      vec2 cs = vec2(15.0, 12.0) * k, cell = floor(c / cs);
      vec2 o = c - (cell + vec2(0.25 + 0.5 * hash(cell + 3.0), 0.75)) * cs;
      if (hash(cell) > 0.78 && o.y <= 0.0 && o.y > -4.5 * k && abs(abs(o.x) + o.y * 0.55) < 0.75 * uPix) col = mix(uGrass2, uLeaf2, 0.55);
      vec2 fs = vec2(29.0, 25.0) * k, fc = floor(c / fs);
      vec2 fo = floor((c - (fc + vec2(0.2 + 0.6 * hash(fc + 5.0), 0.2 + 0.6 * hash(fc + 9.0))) * fs) / uPix);
      if (hash(fc) > 0.84) {
        float h2 = hash(fc + 1.7);
        vec3 pc = h2 < 0.4 ? uFoam : h2 < 0.72 ? uSun : uPink;
        if (abs(fo.x) + abs(fo.y) < 1.5 && !(fo.x == 0.0 && fo.y == 0.0)) col = pc;
        if (fo.x == 0.0 && fo.y == 0.0) col = h2 < 0.4 ? uSun : uFoam;
      }
    }
    // la sombra de los árboles (las copas, más abajo)
    for (int i = 0; i < ${MAX_TREES}; i++) {
      vec4 t = uTrees[i];
      if (t.z <= 0.0) continue;
      vec2 o = c - t.xy - vec2(0.14, 0.22) * t.z;
      if (abs(o.x) > t.z * 1.1 || abs(o.y) > t.z * 1.1) continue; // lejos: ni se mira
      float an = atan(o.y, o.x);
      if (length(o) < t.z * (1.0 + 0.07 * sin(an * 7.0 + t.w))) col = mix(col, uDark, 0.26);
    }
    // ── el agua: la orilla (barro), lo poco hondo, lo de en medio y lo hondo; con bordes ondulados y brillos ──
    if (d > -2.0 * k && d < 0.0) col = mix(col, uLeaf2, 0.35); // la hierba de la orilla, más oscura
    if (d >= 0.0) {
      float n = (2.5 * sin(c.x * 0.05 + c.y * 0.021) + 1.8 * sin(c.y * 0.063 - c.x * 0.017 + 1.7)) * k;
      float dd = d + n;
      col = dd < uBands.x ? uMud : dd < uBands.y ? uShallow : dd < uBands.z ? uWater : uDeep;
      if (dd >= uBands.x && dd < uBands.x + 2.0 * k && sin(uTime * 1.6 + atan(c.y - uPond.y, c.x - uPond.x) * 9.0) > 0.2) col = mix(col, uFoam, 0.45);
      vec2 gs = vec2(17.0, 7.0) * k, gc = floor(c / gs);
      float gt = floor(uTime * 0.9 + hash(gc) * 9.0);
      vec2 go = c - (gc + 0.5) * gs;
      if (dd > uBands.x + 5.0 * k && hash(gc + gt * 3.1) > 0.962 && abs(go.y) < 0.6 * uPix && abs(go.x) < gs.x * (0.18 + 0.15 * hash(gc + gt))) col = mix(col, uFoam, dd < uBands.y ? 0.7 : 0.5);
      // las sombras de lo que nada debajo
      for (int i = 0; i < ${MAX_FISH}; i++) {
        float a = uFishA[i];
        if (a <= 0.01) continue;
        vec4 f = uFish[i];
        vec2 dv = c - f.xy;
        if (abs(dv.x) > f.w + 8.0 || abs(dv.y) > f.w + 8.0) continue;
        float kind = floor(uFishK[i] + 0.001), seed = fract(uFishK[i]) * 10.0;
        float ca = cos(f.z), sa = sin(f.z);
        vec2 q = vec2(dv.x * ca + dv.y * sa, -dv.x * sa + dv.y * ca); // en su sentido: x hacia la cabeza
        float L = f.w;
        bool on = false;
        if (kind < 0.5 || (kind > 2.5 && kind < 5.5)) { // un pez (con espada, con martillo o con su lucecita)
          q.y -= sin(uTime * 8.0 + q.x * 0.09 + seed) * L * 0.045 * clamp(-q.x / L, 0.0, 1.0); // la cola se mueve
          vec2 e = q / vec2(L * 0.5, L * (kind > 4.5 ? 0.22 : 0.16));
          on = dot(e, e) < 1.0 || (q.x < -0.4 * L && q.x > -0.68 * L && abs(q.y) < (-0.4 * L - q.x) * 0.8 + 0.02 * L);
          if (kind > 2.5 && kind < 3.5) on = on || (q.x > 0.4 * L && q.x < 0.92 * L && abs(q.y) < max(0.022 * L, 0.6 * uPix));
          if (kind > 3.5 && kind < 4.5) on = on || (q.x > 0.3 * L && q.x < 0.45 * L && abs(q.y) < 0.25 * L);
        } else if (kind < 1.5) { // la raya: un rombo con su cola larga
          float wing = 0.5 * L * (1.0 + 0.12 * sin(uTime * 3.0 + seed));
          on = abs(q.x) / (0.32 * L) + abs(q.y) / wing < 1.0 || (q.x < -0.2 * L && q.x > -0.85 * L && abs(q.y) < max(0.025 * L, 0.6 * uPix));
        } else if (kind < 2.5) { // algo redondo, con bultitos (los brazos del pulpo, las patas del cangrejo, los pinchos)
          on = length(q) < 0.27 * L * (1.0 + 0.22 * max(0.0, sin(atan(q.y, q.x) * 8.0 + uTime * 2.5 + seed)));
        } else { // un tesoro: algo quieto en el fondo
          vec2 r = abs(q) - vec2(0.2, 0.14) * L;
          on = length(max(r, 0.0)) + min(max(r.x, r.y), 0.0) < 0.08 * L;
        }
        if (on && dd > uBands.x) col = mix(col, uDark, a * 0.42);
        if (kind > 4.5 && kind < 5.5 && length(q - vec2(0.64 * L, 0.0)) < max(1.2 * uPix, 0.05 * L)) col = mix(col, uSun, a * (0.65 + 0.35 * sin(uTime * 4.0 + seed))); // la luz del rape
        if (kind > 5.5) { // el brillo del tesoro: una estrellita que se enciende de vez en cuando
          float tw = sin(uTime * 2.1 + seed * 7.0);
          float s = (tw - 0.55) / 0.45 * (3.5 * k + 1.0 * uPix);
          if (tw > 0.55 && ((abs(dv.x) < 0.6 * uPix && abs(dv.y) < s) || (abs(dv.y) < 0.6 * uPix && abs(dv.x) < s))) col = mix(col, uFoam, a);
        }
      }
      // las ondas (un poco achatadas: se ven de lado)
      for (int i = 0; i < ${MAX_RIP}; i++) {
        vec4 r = uRip[i];
        if (r.w <= 0.0) continue;
        float rr = length((c - r.xy) * vec2(1.0, 1.6));
        if (abs(rr - r.z) < 0.9 * uPix + 0.3) col = mix(col, uFoam, clamp(r.w, 0.0, 1.0) * 0.8);
      }
      // los nenúfares (alguno con su flor)
      for (int i = 0; i < ${MAX_PADS}; i++) {
        vec4 p = uPads[i];
        if (p.z <= 0.0 || abs(c.x - p.xy.x) > p.z * 1.2 || abs(c.y - p.xy.y) > p.z * 1.2) continue;
        vec2 o = (c - p.xy - vec2(0.0, sin(uTime * 0.8 + float(i) * 1.7) * 0.7 * k)) * vec2(1.0, 1.25);
        float r = length(o);
        if (r < p.z) {
          float an = mod(atan(o.y, o.x) - p.w + 3.14159, 6.28318) - 3.14159;
          if (abs(an) > 0.34 || r < p.z * 0.1) {
            col = r > p.z - 1.2 * uPix ? uLeaf2 : (o.x + o.y < -p.z * 0.3 ? mix(uLeaf, uGrass, 0.55) : uLeaf);
            if (abs(mod(atan(o.y, o.x) + 0.3, 1.2) - 0.6) < 0.06 && r > p.z * 0.25 && r < p.z * 0.85) col = mix(col, uLeaf2, 0.5); // las venas
          }
        }
        if (mod(float(i), 3.0) < 0.5) {
          vec2 fo = o - vec2(-0.12, -0.18) * p.z;
          float fr = length(fo), pa = atan(fo.y, fo.x);
          if (fr < 0.38 * p.z * (0.5 + 0.5 * abs(cos(pa * 2.0 + 0.8)))) col = fr < 0.12 * p.z ? uSun : (fo.x + fo.y < 0.0 ? mix(uPink, uFoam, 0.45) : uPink);
        }
      }
    }
    // las piedras de la orilla
    for (int i = 0; i < ${MAX_ROCKS}; i++) {
      vec4 r = uRocks[i];
      if (r.z <= 0.0 || abs(c.x - r.x) > r.z * 1.3 || abs(c.y - r.y) > r.z * 1.3) continue;
      vec2 o = (c - r.xy) / vec2(1.0, 0.8);
      float an = atan(o.y, o.x), l = length(o);
      float rr = r.z * (1.0 + 0.12 * sin(an * 3.0 + r.w) + 0.06 * sin(an * 5.0 + r.w * 2.0));
      if (l < rr) col = l > rr - 1.2 * uPix ? mix(uStone, uInk, 0.5) : (o.x + o.y < -rr * 0.25 ? mix(uStone, uFoam, 0.35) : (o.y > rr * 0.3 ? mix(uStone, uInk, 0.22) : uStone));
    }
    // las copas de los árboles: redondas, a bultos, con luz arriba a la izquierda
    for (int i = 0; i < ${MAX_TREES}; i++) {
      vec4 t = uTrees[i];
      if (t.z <= 0.0) continue;
      vec2 o = c - t.xy;
      if (abs(o.x) > t.z * 1.15 || abs(o.y) > t.z * 1.15) continue;
      float an = atan(o.y, o.x), l = length(o);
      float rr = t.z * (1.0 + 0.07 * sin(an * 7.0 + t.w) + 0.04 * sin(an * 13.0 + t.w * 2.0));
      if (l < rr) {
        col = uLeaf;
        float lit = dot(o / max(l, 1.0), vec2(-0.6, -0.8)) * (l / rr) + (vnoise(c * 0.045 + t.w) - 0.5) * 0.7;
        if (lit > 0.25) col = mix(uLeaf, uGrass, 0.5);
        if (lit > 0.62) col = mix(uLeaf, uGrass, 0.85);
        if (l > rr - 2.0 * uPix * (1.0 + k) && dot(o / max(l, 1.0), vec2(0.6, 0.8)) > 0.1) col = uLeaf2;
      }
    }
    // los juncos: tallos que se mecen, con su espiga
    for (int j = 0; j < 2; j++) {
      vec4 r = uReeds[j];
      if (r.z <= 0.0 || abs(c.x - r.x) > r.z * 0.5 + 6.0 * k || c.y > r.y + r.z * 0.18 + 2.0 || c.y < r.y - r.z * 0.18 - r.w - 2.0) continue;
      for (int i = 0; i < 9; i++) {
        float fi = float(i) + float(j) * 10.0;
        float bx = r.x + (hash(vec2(fi, 1.0)) - 0.5) * r.z;
        float by = r.y + (hash(vec2(fi, 2.0)) - 0.5) * r.z * 0.35;
        float hh = r.w * (0.55 + 0.45 * hash(vec2(fi, 3.0)));
        float t = clamp((by - c.y) / hh, 0.0, 1.0);
        float sx = bx + sin(uTime * 1.3 + fi) * 2.0 * k * t * t;
        if (c.y <= by && c.y >= by - hh && abs(c.x - sx) < 0.6 * uPix + 0.25) col = mix(uLeaf2, uLeaf, 0.25 + 0.5 * t);
        vec2 eo = (c - vec2(sx, by - hh + 4.5 * k)) / vec2(1.4 * k + 0.6 * uPix, 4.5 * k);
        if (hash(vec2(fi, 4.0)) > 0.3 && dot(eo, eo) < 1.0) col = mix(uWood, uInk, eo.x > 0.2 ? 0.25 : 0.0);
      }
    }
    // la sombra de la mano y de la caña, en el agua (o en la hierba)
    if (uHandSh.w > 0.0) {
      if (length((c - uHandSh.xy) / vec2(1.0, 0.62)) < uHandSh.z) col = mix(col, uDark, 0.24 * uHandSh.w);
      if (seg(c, uRodSh.xy, uRodSh.zw) < (0.9 * uPix + 0.6 * k)) col = mix(col, uDark, 0.2 * uHandSh.w);
    }
    // la sombra del corcho colgando
    if (uBobSh.z > 0.0 && length((c - uBobSh.xy) / vec2(1.0, 0.55)) < uBob.z * 0.95) col = mix(col, uDark, 0.32 * uBobSh.z);
    // el sedal: de la punta de la caña al corcho
    if (c.x > uLineBox.x && c.y > uLineBox.y && c.x < uLineBox.z && c.y < uLineBox.w) for (int i = 0; i < ${LINE_N - 1}; i++) {
      if (float(i) >= uLineN - 1.0) break;
      if (seg(c, uLine[i], uLine[i + 1]) < 0.55 * uPix + 0.1) col = uLineHot > 0.5 ? uFloat : mix(uFoam, uSun, 0.15);
    }
    // el corcho: arriba rojo y abajo claro, con borde de tinta y su palito. En el agua se le ve lo de arriba, con un
    // aro de espuma (y se hunde: uBob.w); hundido del todo, se le adivina debajo
    if (uBob.z > 0.0) {
      vec2 o = c - uBob.xy;
      float r = uBob.z, q = length(o);
      float wl = uBobAir > 0.5 ? 1e9 : uBob.y + r * mix(0.25, -1.75, uBob.w);
      if (c.y < wl) {
        if (q < r) col = q > r - 1.1 * uPix ? uInk : (o.y < -0.08 * r ? uFloat : uFoam);
        if (q < r * 0.5 && o.y < -0.25 * r && o.x < -r * 0.05 && o.x > -r * 0.55) col = mix(uFloat, uFoam, 0.55);
        if (abs(o.x) < 0.55 * uPix && o.y < -r + 0.5 && o.y > -r * 1.8) col = uInk;
      } else if (uBobAir < 0.5 && q < r) col = mix(col, uDark, 0.3);
      if (uBobAir < 0.5) {
        vec2 w = (c - vec2(uBob.x, wl)) * vec2(1.0, 2.6);
        if (abs(length(w) - r * 1.2) < 0.9 * uPix) col = mix(col, uFoam, 0.7);
      }
    }
    // gotas que salpican
    for (int i = 0; i < ${MAX_DROP}; i++) {
      vec4 g = uDrop[i];
      if (g.w <= 0.0) continue;
      vec2 dd = abs(c - g.xy);
      if (max(dd.x, dd.y) < g.z) col = uFoam;
    }
    // detrás de la ficha de lo que acabas de pescar, el laguito se oscurece
    col = mix(col, uDark, uDim * 0.55);
    gl_FragColor = vec4(col, 1.0);
  }
`;

type Phase = 'idle' | 'lower' | 'wait' | 'bite' | 'hooked' | 'raise' | 'catch' | 'show' | 'store';
type Pt = { x: number; y: number };
/** Una sombra: lo que es, cómo es y qué hace (pasea, se acerca, mordisquea, huye o está enganchada) */
type Swimmer = {
  id: CatchId; level: Level; treasure: boolean; shape: number; seed: number; len: number;
  x: number; y: number; ang: number; wan: number; turnT: number; cruise: number;
  alpha: number; on: boolean; life: number; respawn: number;
  state: 'wander' | 'approach' | 'nibble' | 'flee' | 'hooked';
  hes: number; hesAt: number; hesT: number; nib: number; last: boolean; windT: number;
  step: 'pause' | 'lunge' | 'back'; st: number; stT: number; dist: number; from: number; anchor: Pt;
};

const cssColor = (name: string, fallback: string) => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  return new THREE.Color(v).convertLinearToSRGB();
};
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const rndInt = ([a, b]: [number, number]) => Math.floor(rnd(a, b + 0.999));
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (k: number) => { const c = clamp(k, 0, 1); return c * c * (3 - 2 * c); };
const easeOutBack = (k: number) => { const c = 1.7; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };
/** La diferencia entre dos ángulos (−π → π) */
const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
/** Gira a hacia b, como mucho max */
const turnTo = (a: number, b: number, max: number) => a - clamp(angDiff(a, b), -max, max);
/** El borde del laguito: el mismo que el del shader (wob / depth) */
const wob = (a: number) => 0.055 * Math.sin(3 * a + 1.1) + 0.035 * Math.sin(5 * a + 2.3) + 0.02 * Math.sin(9 * a + 0.4);

export function startRiver(o: Opts) {
  const { canvas, reduced } = o;
  const narrow = matchMedia(NARROW);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: false });
  renderer.setPixelRatio(1);
  renderer.autoClear = false;
  renderer.setClearColor(0x000000, 0);

  // ── El laguito ──
  const v4 = (n: number) => Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 0));
  const rip = v4(MAX_RIP), drop = v4(MAX_DROP), fishU = v4(MAX_FISH), padU = v4(MAX_PADS), treeU = v4(MAX_TREES), rockU = v4(MAX_ROCKS), reedU = v4(2);
  const lineU = Array.from({ length: LINE_N }, () => new THREE.Vector2(0, 0));
  const u = {
    uRes: { value: new THREE.Vector2(2, 2) }, uTime: { value: 0 }, uPix: { value: 2 }, uDim: { value: 0 }, uK: { value: 1 },
    uBobAir: { value: 1 }, uLineN: { value: 0 }, uLineHot: { value: 0 },
    uPond: { value: new THREE.Vector4(0, 0, 1, 1) }, uBands: { value: new THREE.Vector3(5, 20, 60) },
    uGrass: { value: cssColor('--river-grass', '#8fcf6e') }, uGrass2: { value: cssColor('--river-grass2', '#74bb5e') },
    uLeaf: { value: cssColor('--river-leaf', '#3f8f4e') }, uLeaf2: { value: cssColor('--river-leaf2', '#2b6a3e') },
    uMud: { value: cssColor('--river-mud', '#cdb57c') }, uShallow: { value: cssColor('--river-light', '#5fc6d4') },
    uWater: { value: cssColor('--river-sea', '#3f9fd0') }, uDeep: { value: cssColor('--river-deep', '#2d74b3') },
    uDark: { value: cssColor('--river-dark', '#16324a') }, uFoam: { value: cssColor('--paper', '#fbfaf7') },
    uFloat: { value: cssColor('--river-float', '#ef5a3c') }, uInk: { value: cssColor('--river-dark', '#16324a') },
    uPink: { value: cssColor('--river-pink', '#f28fb8') }, uSun: { value: cssColor('--river-sun', '#ffe07a') },
    uStone: { value: cssColor('--river-stone', '#a3a59c') }, uWood: { value: cssColor('--river-wood', '#7a4a2e') },
    uBob: { value: new THREE.Vector4(0, 0, 0, 0) }, uBobSh: { value: new THREE.Vector3(0, 0, 0) },
    uHandSh: { value: new THREE.Vector4(0, 0, 0, 0) }, uRodSh: { value: new THREE.Vector4(0, 0, 0, 0) }, uLineBox: { value: new THREE.Vector4(0, 0, 0, 0) },
    uFish: { value: fishU }, uFishA: { value: new Array(MAX_FISH).fill(0) }, uFishK: { value: new Array(MAX_FISH).fill(0) },
    uPads: { value: padU }, uTrees: { value: treeU }, uRocks: { value: rockU }, uReeds: { value: reedU },
    uRip: { value: rip }, uDrop: { value: drop }, uLine: { value: lineU },
  };
  const bgScene = new THREE.Scene();
  bgScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, depthTest: false, depthWrite: false })));
  const bgCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // ── Lo que sale del agua, en 3D (cámara en px de pantalla: (x, y) → (x, -y)) ──
  const scene = new THREE.Scene();
  addCatchLights(scene);
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, -2000, 2000);
  const cel = createCel(renderer);
  const fx = { sil: 0, dissolve: 0 };

  // ── La mano con la caña (el cursor) ──
  const hand = createHand(renderer, reduced);

  // ── Las medidas: el laguito (centro y radios), lo que mide todo (K) y dónde van los nenúfares, las piedras… ──
  let W = 1, H = 1, PIX = 2, K = 1;
  const P = { cx: 0, cy: 0, rx: 1, ry: 1 };
  type Pad = { x: number; y: number; r: number };
  const pads: Pad[] = [];
  /** Lo que hay desde el borde del laguito hacia dentro (px; en la hierba, negativo) */
  const depth = (x: number, y: number) => {
    const qx = (x - P.cx) / P.rx, qy = (y - P.cy) / P.ry, r = Math.hypot(qx, qy);
    return ((1 + wob(Math.atan2(qy, qx)) - r) * Math.hypot(x - P.cx, y - P.cy)) / Math.max(r, 1e-3);
  };
  /** Lo hondo que es (0 = en el borde · 1 = en medio del todo) */
  const deepness = (x: number, y: number) => {
    const qx = (x - P.cx) / P.rx, qy = (y - P.cy) / P.ry;
    return 1 - Math.hypot(qx, qy) / (1 + wob(Math.atan2(qy, qx)));
  };
  /** Un punto del borde (a = ángulo; f = 1 en el borde, menos hacia dentro) */
  const rim = (a: number, f: number): Pt => ({ x: P.cx + Math.cos(a) * P.rx * (1 + wob(a)) * f, y: P.cy + Math.sin(a) * P.ry * (1 + wob(a)) * f });
  const onPad = (x: number, y: number, m = 0) => pads.some((p) => Math.hypot(x - p.x, (y - p.y) * 1.25) < p.r + m);
  /** El punto del agua más cercano (si está fuera, hacia el centro hasta que haya esto de agua) */
  const toWater = (x: number, y: number, m: number): Pt => {
    if (depth(x, y) >= m) return { x, y };
    let a = 0, b = 1;
    for (let i = 0; i < 16; i++) { const t = (a + b) / 2; if (depth(lerp(x, P.cx, t), lerp(y, P.cy, t)) >= m) b = t; else a = t; }
    return { x: lerp(x, P.cx, b), y: lerp(y, P.cy, b) };
  };
  /** Un sitio al azar en el agua (lejos del borde, de lo hondo que se pida y lejos del corcho si está en el agua) */
  const spot = (margin: number, minDeep = 0, away?: Pt | null): Pt => {
    let best: Pt = { x: P.cx, y: P.cy };
    for (let i = 0; i < 40; i++) {
      const a = rnd(0, Math.PI * 2), r = Math.sqrt(Math.random());
      const x = P.cx + Math.cos(a) * P.rx * r, y = P.cy + Math.sin(a) * P.ry * r;
      if (depth(x, y) < margin || deepness(x, y) < minDeep) continue;
      best = { x, y };
      if (!away || Math.hypot(x - away.x, y - away.y) > 140 * K) break;
    }
    return best;
  };

  const resize = () => {
    const nar = narrow.matches;
    PIX = nar ? 1 : 2; K = nar ? SMALL : 1;
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    const w = Math.max(2, Math.ceil(W / PIX)), h = Math.max(2, Math.ceil(H / PIX));
    renderer.setSize(w, h, false);
    cel.setSize(w, h);
    hand.setSize(W, H, w, h, nar);
    // el laguito: casi toda la pantalla (arriba, el botón de volver y el cuaderno; abajo, los bocadillos)
    if (nar) Object.assign(P, { cx: W * 0.5, cy: H * 0.47, rx: W * 0.44, ry: H * 0.3 });
    else Object.assign(P, { cx: W * 0.5, cy: H * 0.53, rx: Math.min(W * 0.38, 620), ry: Math.min(H * 0.33, 340) });
    const minR = Math.min(P.rx, P.ry);
    u.uRes.value.set(w, h); u.uPix.value = PIX; u.uK.value = K;
    u.uPond.value.set(P.cx, P.cy, P.rx, P.ry);
    u.uBands.value.set(5 * K, Math.max(16 * K, minR * 0.14), minR * 0.42);
    // los nenúfares (ángulo, lo cerca del borde, tamaño), las piedras y los juncos, en el borde; los árboles, en las esquinas
    pads.length = 0;
    const PADS: [number, number, number][] = [[0.75, 0.8, 1], [2.25, 0.78, 0.85], [3.6, 0.82, 1.1], [4.45, 0.8, 0.9], [5.55, 0.79, 1], [1.5, 0.84, 0.75]];
    PADS.forEach(([a, f, s], i) => {
      if (nar && i >= 4) { padU[i].set(0, 0, 0, 0); return; }
      const p = rim(a, f), r = BASE * 0.42 * s * K;
      pads.push({ x: p.x, y: p.y, r });
      padU[i].set(p.x, p.y, r, a * 2.1 + i);
    });
    [[1.95, 1.1], [3.05, 0.9], [5.15, 1.25], [0.2, 0.8], [4.0, 1]].forEach(([a, s], i) => {
      const p = rim(a, 1.0);
      rockU[i].set(p.x, p.y, 11 * K * s, i * 1.7);
    });
    [[3.3, 1], [5.95, 0.85]].forEach(([a, s], i) => {
      const p = rim(a, 1.01);
      reedU[i].set(p.x, p.y, 40 * K * s, 46 * K * s);
    });
    const TREES: [number, number, number][] = nar
      ? [[0.02, 0.05, 0.27], [1.0, 0.13, 0.2], [0.0, 0.97, 0.22], [0, 0, 0]]
      : [[0.04, 0.1, 0.19], [0.965, 0.08, 0.16], [0.03, 0.94, 0.15], [0.985, 0.98, 0.12]];
    TREES.forEach(([x, y, r], i) => treeU[i].set(x * W, y * H, r * (nar ? W : H), i * 2.3 + 0.7));
    camera.right = W; camera.bottom = -H; camera.updateProjectionMatrix();
    // lo que nadaba, de vuelta al agua (si se ha quedado fuera)
    for (const s of swimmers) { const p = toWater(s.x, s.y, s.len * 0.6 + 12 * K); s.x = p.x; s.y = p.y; s.len = sizeOf(s.id); }
    if (!ptr.has) hand.to(P.cx - P.rx * 0.12, P.cy - P.ry * 0.1, true); // hasta que muevas el ratón: en medio del laguito
    if (g.phase === 'show') { const at = o.showAt?.(); if (at) g.show = at; } // la ficha se ha movido: el marco, con ella
    else if (g.phase !== 'idle' && g.phase !== 'catch' && g.phase !== 'store') reelIn(true); // al cambiar de tamaño, se recoge
  };

  // ── El estado del juego ──
  const g = {
    phase: 'idle' as Phase, t: 0,
    F: { x: 0, y: 0 } as Pt, from: { x: 0, y: 0 } as Pt, air: true, sub: 0, fs: 0, still: 0, wake: 0, at: { x: 0, y: 0 } as Pt,
    id: null as CatchId | null, isNew: false, model: null as CatchModel | null, born: 0,
    show: { x: 0, y: 0, size: 100 }, flyFrom: { x: 0, y: 0 } as Pt,
  };
  let eng: Swimmer | null = null; // lo que se está acercando, picando o enganchado
  let first = true, blockUntil = 0, time = 0, shinyT = 0, appear = Math.max(0.01, o.delay ?? 0.4);
  const said = new Map<LineKey, number>();
  /** Una frase, pero no la misma muy seguido (once: solo la primera vez) */
  const line = (k: LineKey, once = false) => {
    const last = said.get(k);
    if (last !== undefined && (once || performance.now() - last < 12000)) return;
    said.set(k, performance.now());
    o.line(k);
  };
  const go = (p: Phase) => { g.phase = p; g.t = 0; };

  // ── Ondas y gotas ──
  type Ripple = { x: number; y: number; r: number; v: number; a: number; fade: number };
  const ripples: Ripple[] = [];
  const ripple = (x: number, y: number, v = 30, fade = 1.1, r = 2) => {
    if (ripples.length >= MAX_RIP) ripples.shift();
    ripples.push({ x, y, r: r * K, v: v * K, a: 1, fade });
  };
  type Drop = { x: number; y: number; vx: number; vy: number; s: number; life: number; fall: boolean };
  const drops: Drop[] = [];
  const splash = (x: number, y: number, n: number, power = 1) => {
    if (reduced) { ripple(x, y, 36, 1); return; }
    for (let i = 0; i < n; i++) {
      if (drops.length >= MAX_DROP) drops.shift();
      drops.push({ x: x + rnd(-6, 6) * K, y, vx: rnd(-110, 110) * power * K, vy: -rnd(140, 300) * power * K, s: rnd(1, 2) * (PIX > 1 ? 1.4 : 1.2), life: 1, fall: true });
    }
  };
  /** Destellos quietos (un tesoro que tintinea, lo celebra…) */
  const sparkle = (x: number, y: number, n: number, r = 14) => {
    if (reduced) return;
    for (let i = 0; i < n; i++) {
      if (drops.length >= MAX_DROP) drops.shift();
      drops.push({ x: x + rnd(-r, r) * K, y: y + rnd(-r, r) * 0.6 * K, vx: 0, vy: -rnd(8, 20) * K, s: PIX > 1 ? 1.2 : 1, life: rnd(0.3, 0.6), fall: false });
    }
  };

  // ── Las sombras ──
  const swimmers: Swimmer[] = [];
  const sizeOf = (id: CatchId) => BASE * K * LEVEL[CATCHES[id].level].size * (CATCHES[id].size ?? 1);
  /** Hasta dónde llega lo que pica para morder el corcho (su cabeza; un tesoro, justo debajo) */
  const touchOf = (s: Swimmer) => (s.treasure ? 0 : s.shape === SHAPES.round ? s.len * 0.27 : s.shape === SHAPES.ray ? s.len * 0.34 : s.len * 0.5) + 2 * K;
  /** Una sombra nueva (o la misma, otra vez: otra cosa en otro sitio) */
  const spawn = (s?: Swimmer): Swimmer => {
    const nar = narrow.matches;
    const others = swimmers.filter((x) => x !== s && (x.on || x.alpha > 0));
    const nT = others.filter((x) => x.treasure).length;
    const id = pickCatch(o.got(), true, (k) => others.some((x) => x.id === k) || (CATCHES[k].kind === 'treasure' && nT >= TREASURES[nar ? 'narrow' : 'wide']));
    const def = CATCHES[id], len = sizeOf(id);
    const treasure = def.kind === 'treasure';
    let at = spot(len * 0.6 + 14 * K, def.deep ? 0.55 : 0, g.air ? null : g.F);
    if (treasure) for (let i = 0; i < 6 && onPad(at.x, at.y, len * 0.5); i++) at = spot(len * 0.6 + 14 * K, 0, g.air ? null : g.F);
    const n: Swimmer = s ?? ({} as Swimmer);
    Object.assign(n, {
      id, level: def.level, treasure, shape: SHAPES[def.shape], seed: Math.random(), len,
      x: at.x, y: at.y, ang: rnd(0, Math.PI * 2), wan: 0, turnT: 0, cruise: rnd(0.6, 1),
      alpha: 0, on: true, life: rnd(24, 48), respawn: 0, state: 'wander',
      hes: 0, hesAt: 0, hesT: 0, nib: 0, last: false, windT: 0, step: 'pause', st: 0, stT: 0, dist: 0, from: 0, anchor: { x: 0, y: 0 },
    } satisfies Swimmer);
    n.wan = n.ang;
    return n;
  };
  /** Se va (y al rato sale otra cosa en otro sitio) */
  const leave = (s: Swimmer, flee: boolean, from?: Pt) => {
    if (eng === s) eng = null;
    s.on = false; s.respawn = rnd(2.5, 5);
    if (flee && !s.treasure) {
      s.state = 'flee';
      s.ang = s.wan = from ? Math.atan2(s.y - from.y, s.x - from.x) + rnd(-0.4, 0.4) : s.ang + Math.PI;
    } else s.state = 'wander';
  };

  // ── Lanzar, esperar, picar ──
  /** El corcho, a donde apuntas: si es agua (y no un nenúfar), la caña baja; si no, "ahí no" */
  const cast = () => {
    const G = hand.ground;
    if (depth(G.x, G.y) < 10 * K || onPad(G.x, G.y, 3 * K)) { hand.shake(); return; }
    g.at = { ...G };
    g.from = { ...g.F };
    hand.lower(true);
    go('lower');
    if (!reduced) sfx.whoosh();
  };
  const land = () => {
    g.F = { ...g.at }; g.air = false; g.sub = 0.3; g.still = 0; g.wake = 0;
    ripple(g.F.x, g.F.y, 34, 1.2); ripple(g.F.x, g.F.y, 20, 0.9);
    splash(g.F.x, g.F.y, 4, 0.45);
    sfx.plop();
    // si le cae encima a algo que nada, se asusta
    let spooked = false;
    for (const s of swimmers) {
      if (s.treasure || !s.on || s.alpha < 0.3) continue;
      if (Math.hypot(s.x - g.F.x, s.y - g.F.y) < s.len * 0.45 + 8 * K) { leave(s, true, g.F); spooked = true; }
    }
    go('wait');
    if (first) { first = false; o.onFirstCast(); line('wait', true); }
    else if (spooked) line('spooked', true);
  };
  /** Recoge el sedal: el corcho vuelve a colgar de la punta */
  const reelIn = (quiet = false) => {
    if (eng) { if (eng.state === 'approach' || eng.treasure) eng.state = 'wander'; else leave(eng, true, g.F); eng = null; }
    hand.lower(false); hand.bend(0); hand.reel(false);
    o.bang.classList.remove('on');
    g.from = { ...g.F };
    go('raise');
    if (!quiet) sfx.reel();
  };
  /** Cuánto falta para que pique de verdad (para dejar adelantarse un pelín); si aún faltan mordisquitos, nada */
  const toBite = (s: Swimmer) => {
    if (s.state !== 'nibble' || s.nib > 0) return Infinity;
    const lunge = 0.12;
    if (s.step === 'back') return s.stT - s.st + s.windT + lunge;
    if (s.step === 'pause') return s.last ? s.stT - s.st + lunge : Infinity;
    return s.last ? s.stT - s.st : Infinity;
  };
  const nibble = (s: Swimmer) => {
    s.nib--;
    g.sub = 0.62;
    ripple(g.F.x, g.F.y, 24, 0.9);
    if (s.treasure) { sparkle(s.x, s.y, 4, s.len * 0.4); sfx.tink(); } else sfx.nibble();
    hand.bend(0.16); setTimeout(() => { if (g.phase === 'wait') hand.bend(0); }, 120);
  };
  const bite = (s: Swimmer) => {
    go('bite');
    g.sub = 1;
    ripple(g.F.x, g.F.y, 50, 1.2); ripple(g.F.x, g.F.y, 28, 1);
    splash(g.F.x, g.F.y, 6, 0.6);
    if (s.treasure) sparkle(s.x, s.y, 6, s.len * 0.5);
    sfx.bite();
    hand.bend(0.45);
  };
  /** ¡Enganchado! Un tirón y a recogerlo */
  const hook = () => {
    const s = eng!;
    s.state = 'hooked';
    g.id = s.id; g.from = { ...g.F };
    hand.jerk(1); hand.reel(true); hand.bend(0.8);
    o.bang.classList.remove('on');
    splash(g.F.x, g.F.y, 7, 0.8); ripple(g.F.x, g.F.y, 44, 1);
    sfx.swish();
    go('hooked');
  };
  /** Antes de tiempo (aún mordisqueaba) o tarde (se ha llevado el cebo): se escapa */
  const escape = (key: 'early' | 'late') => {
    const s = eng;
    if (!s) return;
    leave(s, true, g.F);
    if (key === 'early') hand.jerk(0.45);
    hand.bend(0);
    o.bang.classList.remove('on');
    g.sub = 0.2; g.still = 0;
    ripple(g.F.x, g.F.y, 36, 1);
    sfx.swish();
    line(key);
    go('wait');
  };

  // ── Lo que sale del agua ──
  const landed = () => { // ¡fuera del agua!
    const s = eng, id = g.id!, at = { ...g.F };
    if (s) { s.alpha = 0; leave(s, false); }
    eng = null;
    g.isNew = o.onCatch(id);
    sfx.splash(); if (g.isNew) sfx.fanfare(); else sfx.tada();
    splash(at.x, at.y, 12, 1); ripple(at.x, at.y, 56, 1.2); ripple(at.x, at.y, 32, 1);
    if (g.model) { g.model.root.removeFromParent(); disposeCatch(g.model); }
    g.model = buildCatch(id);
    g.born = time;
    scene.add(g.model.root);
    g.flyFrom = at;
    const size = narrow.matches ? Math.min(W * 0.5, H * 0.3) : Math.min(260, Math.max(170, Math.min(W, H) * 0.27));
    g.show = { x: clamp(at.x, size * 0.7 + 20, W - size * 0.7 - 20), y: clamp(at.y - size * 0.8, size * 0.6 + 60, H - size * 0.6), size };
    if (g.isNew) { const to = o.showAt?.(); if (to) g.show = to; } // lo nuevo, al marco de su ficha
    hand.reel(false); hand.bend(0); hand.lower(false);
    if (g.isNew) hand.show(false); // la ficha: con la flecha de siempre
    g.air = true; g.sub = 0;
    go('catch');
  };
  /** Cierra la ficha de lo nuevo: vuela al cuaderno */
  const dismiss = () => { if (g.phase === 'show') { go('store'); g.flyFrom = { x: g.show.x, y: g.show.y }; hand.show(true); o.onDismiss?.(); } };

  // ── Ratón, dedo y teclado: la mano va con el puntero (con el dedo, arrastrando); un clic (o Espacio) baja la caña,
  //    engancha o la recoge ──
  const ptr = { x: 0, y: 0, has: false, over: false, touch: false, mouse: false };
  const isUi = (el: EventTarget | null) => !!(el as Element | null)?.closest?.('a, button, dialog, [data-river-ui]');
  const press = () => {
    if (performance.now() < blockUntil) return;
    switch (g.phase) {
      case 'idle': cast(); break;
      case 'wait': {
        const s = eng;
        if (s && s.state === 'nibble') {
          if (toBite(s) <= LEVEL[s.level].early * (reduced ? CALM.early : 1)) { bite(s); hook(); } // ¡lo has visto venir!
          else escape('early');
        } else reelIn();
        break;
      }
      case 'bite': hook(); break;
      case 'show': dismiss(); break;
    }
  };
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0 || isUi(e.target)) return;
    e.preventDefault();
    ptr.mouse = e.pointerType === 'mouse';
    if (appear > 0) { appear = 0; hand.show(true); } // aún no había salido: sale ya
    if (e.pointerType !== 'mouse') {
      ptr.touch = true;
      // con el dedo: sin nada en el agua, la mano va a donde tocas (y ahí lanza)
      if (g.phase === 'idle') { ptr.x = e.clientX; ptr.y = e.clientY; ptr.has = true; ptr.over = false; hand.to(ptr.x, ptr.y, true); hand.step(0); }
    } else { ptr.x = e.clientX; ptr.y = e.clientY; ptr.has = true; ptr.over = false; }
    press();
  };
  const onUp = () => { ptr.touch = false; };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' && !ptr.touch) return;
    ptr.mouse = e.pointerType === 'mouse';
    ptr.over = isUi(e.target);
    if (ptr.over) return; // encima de un botón, el cuaderno…: la mano se queda donde estaba
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.has = true;
  };
  const onOut = (e: MouseEvent) => { if (!e.relatedTarget) ptr.over = true; }; // el ratón sale de la ventana
  const typing = (e: KeyboardEvent) => { const t = e.target as Element | null; return !!t?.closest('a, button, input, textarea, dialog'); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== ' ' || typing(e)) return;
    e.preventDefault();
    if (!e.repeat) press();
  };
  addEventListener('pointerdown', onDown);
  addEventListener('pointerup', onUp);
  addEventListener('pointercancel', onUp);
  addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('mouseout', onOut);
  addEventListener('keydown', onKey);

  // ── Un fotograma ──
  const pts: Pt[] = [];
  const step = (dt: number) => {
    time += dt;
    g.t += dt;
    u.uTime.value += dt * (reduced ? 0.4 : 1);
    const spd = reduced ? CALM.speed : 1;

    // 1. La mano: aparece al llegar, sigue al puntero (encima de los botones, quieta) y, con algo en la ficha, se esconde
    if (appear > 0 && (appear -= dt) <= 0) hand.show(g.phase !== 'show' && !(g.phase === 'catch' && g.isNew));
    if (ptr.has && !ptr.over && g.phase !== 'hooked') hand.to(ptr.x, ptr.y);
    hand.step(dt);
    const aim = hand.shown > 0.5 && ptr.mouse; // con el ratón, la mano es el cursor (sin la flecha)
    if (aim !== canvas.classList.contains('aim')) canvas.classList.toggle('aim', aim);

    // 2. El corcho y el juego
    switch (g.phase) {
      case 'idle': g.F = { ...hand.air }; g.air = true; g.sub = 0; break;
      case 'lower': { // la caña baja: el corcho, de donde colgaba al agua
        const k = Math.min(1, g.t / (reduced ? 0.15 : LOWER));
        const A = hand.air;
        g.F = { x: lerp(A.x, g.at.x, ease(k)), y: lerp(A.y, g.at.y, k * k) };
        if (k >= 1) land();
        break;
      }
      case 'raise': { // lo recoge: del agua a la punta, dando un saltito
        const k = Math.min(1, g.t / RAISE), A = hand.air;
        g.F = { x: lerp(g.from.x, A.x, ease(k)), y: lerp(g.from.y, A.y, ease(k)) - (reduced ? 0 : Math.sin(k * Math.PI) * 16 * K) };
        g.air = k > 0.35; g.sub = 0;
        if (k >= 1) go('idle');
        break;
      }
      case 'wait': case 'bite': {
        // el corcho va detrás de la caña, con el sedal flojo (no se mueve hasta que la punta se aleja); al picar, lo sujeta
        // lo que ha picado. Nunca sale del agua
        const G = hand.ground, before = { ...g.F };
        if (g.phase === 'wait') {
          const dx = G.x - g.F.x, dy = G.y - g.F.y, dd = Math.hypot(dx, dy), slack = SLACK * K;
          if (dd > slack) {
            const m = (dd - slack) * Math.min(1, dt * DRAG);
            const p = toWater(g.F.x + (dx / dd) * m, g.F.y + (dy / dd) * m, 8 * K);
            g.F = p;
          }
        }
        const moved = Math.hypot(g.F.x - before.x, g.F.y - before.y);
        g.fs = lerp(g.fs, dt > 0 ? moved / dt : 0, Math.min(1, dt * 8));
        g.still = g.fs < 22 * K ? g.still + dt : 0;
        g.wake += moved;
        if (g.wake > 34 * K) { g.wake = 0; ripple(g.F.x, g.F.y, 22, 0.8, 3); } // arrastrándolo, deja estela
        if (g.phase === 'wait') {
          g.sub = Math.max(0, g.sub - dt * 2.2);
          if (Math.random() < dt * 0.5) ripple(g.F.x, g.F.y, 14, 1.4, 4); // flotando: una onda suave de vez en cuando
        } else {
          g.sub = 1;
          if (g.t > LEVEL[eng?.level ?? 'normal'].window * (reduced ? CALM.window : 1)) escape('late');
        }
        break;
      }
      case 'hooked': { // ¡enganchado! Lo recoge un poco (el corcho va hacia la mano, salpicando) y sale del agua
        const k = Math.min(1, g.t / HOOKED), to = hand.palm;
        const shake = reduced ? 0 : Math.sin(g.t * 38) * 4 * K * (1 - k);
        g.F = { x: lerp(g.from.x, lerp(g.from.x, to.x, 0.3), ease(k)) + shake, y: lerp(g.from.y, lerp(g.from.y, to.y, 0.3), ease(k)) };
        g.sub = 0.9;
        if (Math.random() < dt * 9) { splash(g.F.x, g.F.y, 2, 0.5); ripple(g.F.x, g.F.y, 26, 0.7); }
        if (k >= 1) landed();
        break;
      }
      case 'catch': { // salta del agua y vuela, creciendo, hasta donde se enseña (o al cuaderno, si ya lo tenías)
        g.F = { ...hand.air };
        if (g.t >= (reduced ? 0.01 : 0.8)) {
          if (g.isNew) { go('show'); o.onReveal(g.id!, { ...g.show }); } else { go('store'); g.flyFrom = { ...g.show }; }
        }
        break;
      }
      case 'show': g.F = { ...hand.air }; break;
      case 'store': {
        g.F = { ...hand.air };
        if (g.t >= (reduced ? 0.35 : 0.6)) {
          const id = g.id!, isNew = g.isNew;
          if (g.model) { g.model.root.removeFromParent(); disposeCatch(g.model); g.model = null; }
          go('idle');
          sfx.pop();
          o.onStored(id, isNew);
        }
        break;
      }
    }

    // 3. Las sombras: pasean; si ven el corcho (quieto, en el agua, delante), se acercan, lo mordisquean y pican.
    //    Los tesoros, quietos: pican si el corcho se queda justo encima
    const want = narrow.matches ? SWIMMERS.narrow : SWIMMERS.wide;
    while (swimmers.length < want) { const s = spawn(); s.alpha = 0; swimmers.push(s); s.respawn = swimmers.length * 0.35; s.on = false; }
    for (let i = swimmers.length - 1; i >= 0 && swimmers.length > want; i--) if (swimmers[i] !== eng) swimmers.splice(i, 1); // la pantalla se ha estrechado
    const inWater = g.phase === 'wait' && !g.air;
    const lure = inWater && !eng && g.still > 1.2; // el corcho lleva un rato quieto: lo de cerca se acerca a curiosear
    for (const s of swimmers) {
      // aparecer y desaparecer
      if (!s.on && s.alpha <= 0 && s.state !== 'hooked') {
        if ((s.respawn -= dt) <= 0) spawn(s);
        continue;
      }
      s.alpha = clamp(s.alpha + (s.on ? dt / 0.9 : -dt / (s.state === 'flee' ? 0.7 : 1.2)), 0, 1);
      const L = LEVEL[s.level];
      switch (s.state) {
        case 'wander': {
          if (s.on && s !== eng && (s.life -= dt) <= 0) { leave(s, false); break; }
          if (s.treasure) break;
          if ((s.turnT -= dt) <= 0) { s.wan += rnd(-1.3, 1.3); s.turnT = rnd(1.6, 4.2); s.cruise = Math.random() < 0.2 ? 0 : rnd(0.55, 1); }
          const margin = s.len * 0.6 + 12 * K;
          if (depth(s.x, s.y) < margin || (CATCHES[s.id].deep && deepness(s.x, s.y) < 0.45)) s.wan = turnTo(s.wan, Math.atan2(P.cy - s.y, P.cx - s.x), dt * 3);
          if (lure && Math.hypot(g.F.x - s.x, g.F.y - s.y) < LURE * BASE * K) {
            s.wan = turnTo(s.wan, Math.atan2(g.F.y - s.y, g.F.x - s.x), dt * 0.6);
            s.cruise = Math.max(s.cruise, 0.75);
          }
          s.ang = turnTo(s.ang, s.wan, dt * 1.5);
          const v = (12 + 14 * s.seed) * K * s.cruise * spd;
          s.x += Math.cos(s.ang) * v * dt; s.y += Math.sin(s.ang) * v * dt;
          break;
        }
        case 'flee': {
          const v = 230 * K * spd;
          s.x += Math.cos(s.ang) * v * dt; s.y += Math.sin(s.ang) * v * dt;
          if (depth(s.x, s.y) < s.len * 0.5) s.on = false;
          break;
        }
        case 'approach': { // se acerca al corcho (y se para a pensárselo)
          const dx = g.F.x - s.x, dy = g.F.y - s.y, dd = Math.hypot(dx, dy);
          const rest = touchOf(s) + 9 * K, left = dd - rest;
          s.ang = turnTo(s.ang, Math.atan2(dy, dx), dt * (s.hesT > 0 ? 0.8 : 3.5));
          if (g.fs > 320 * K) { leave(s, true, g.F); line('scared'); break; } // lo has arrastrado deprisa: ¡huye!
          if (s.hesT > 0) { s.hesT -= dt; break; }
          if (g.fs > 110 * K) { s.hesT = 0.5; break; } // se mueve el corcho: se para
          if (s.hes > 0 && left < s.hesAt) { s.hes--; s.hesT = rnd(L.hesT[0], L.hesT[1]) * (reduced ? 1.2 : 1); s.hesAt = left * rnd(0.35, 0.7); s.ang += rnd(-0.6, 0.6); break; }
          const v = Math.min(L.speed * K * spd, Math.max(left, 0) * 3 + 6 * K);
          s.x += (dx / dd) * v * dt; s.y += (dy / dd) * v * dt;
          if (left < 1.5 * K) { // ¡ya está! Empieza a mordisquear
            s.state = 'nibble'; s.anchor = { ...g.F }; s.dist = rest; s.step = 'pause'; s.st = 0;
            s.nib = rndInt(L.nib); s.last = s.nib === 0;
            s.stT = s.last ? rnd(L.windup[0], L.windup[1]) : rnd(0.2, 0.6);
          }
          break;
        }
        case 'nibble': { // pim… pim… (el corcho cabecea) y, cuando toca, ¡pica!
          if (Math.hypot(g.F.x - s.anchor.x, g.F.y - s.anchor.y) > STIR * K) { // lo has movido: se asusta (el tesoro se suelta)
            if (s.treasure) { s.state = 'wander'; eng = null; } else { leave(s, true, g.F); line('scared'); }
            break;
          }
          if (g.phase === 'bite') { s.dist = touchOf(s); }
          else {
            const touch = touchOf(s), rest = touch + 9 * K, wind = touch + 18 * K;
            s.st += dt;
            const gapK = reduced ? 1.2 : 1;
            if (s.step === 'pause') {
              if (s.st >= s.stT) { s.step = 'lunge'; s.st = 0; s.stT = s.last ? 0.12 : 0.1; s.from = s.dist; }
            } else if (s.step === 'lunge') {
              const k = Math.min(1, s.st / s.stT);
              s.dist = lerp(s.from, touch, k * k);
              if (k >= 1) {
                if (s.last) bite(s);
                else {
                  nibble(s);
                  s.step = 'back'; s.st = 0; s.stT = 0.22; s.from = touch;
                  if (s.nib <= 0) s.windT = rnd(L.windup[0], L.windup[1]) * gapK;
                }
              }
            } else {
              const k = Math.min(1, s.st / s.stT);
              s.dist = lerp(s.from, s.nib > 0 ? rest : wind, ease(k));
              if (k >= 1) {
                s.step = 'pause'; s.st = 0;
                if (s.nib > 0) s.stT = rnd(L.gap[0], L.gap[1]) * gapK;
                else { s.last = true; s.stT = s.windT; }
              }
            }
          }
          if (!s.treasure) { s.x = g.F.x - Math.cos(s.ang) * s.dist; s.y = g.F.y - Math.sin(s.ang) * s.dist; }
          break;
        }
        case 'hooked': { // enganchado: debajo del corcho, dando coletazos
          if (!s.treasure) {
            s.ang += Math.sin(time * 17) * dt * 6 * (reduced ? 0 : 1);
            s.x = g.F.x - Math.cos(s.ang) * touchOf(s); s.y = g.F.y - Math.sin(s.ang) * touchOf(s);
          } else { s.x = g.F.x; s.y = g.F.y; }
          break;
        }
      }
    }
    // ¿alguien ve el corcho? (quieto, en el agua y sin nada picando). Los tesoros: si se queda encima
    if (inWater && !eng) {
      for (const s of swimmers) {
        if (s.state !== 'wander' || !s.on || s.alpha < 0.7) continue;
        const dx = g.F.x - s.x, dy = g.F.y - s.y, dd = Math.hypot(dx, dy), L = LEVEL[s.level];
        if (s.treasure) {
          if (dd < s.len * 0.45 + 14 * K && g.still > 0.4) {
            s.state = 'nibble'; s.anchor = { ...g.F }; s.step = 'pause'; s.st = 0; s.dist = 0;
            s.nib = rndInt(L.nib); s.last = s.nib === 0; s.stT = s.last ? rnd(L.windup[0], L.windup[1]) : rnd(0.5, 1.1);
            eng = s;
            break;
          }
          continue;
        }
        const R = L.range * BASE * K;
        const front = Math.abs(angDiff(Math.atan2(dy, dx), s.ang)) < 1.9;
        if (dd < R && (front || dd < R * 0.45) && g.still > 0.2 && Math.random() < L.notice * dt * (reduced ? 1.3 : 1)) {
          s.state = 'approach'; s.hes = rndInt(L.hes); s.hesAt = (dd - touchOf(s)) * rnd(0.4, 0.75); s.hesT = 0;
          eng = s;
          if (s.level === 'hard') line('big', true);
          break;
        }
      }
    }
    // ¿algo que brilla y aún no tienes ningún tesoro? Una pista (una vez)
    if (swimmers.some((s) => s.treasure && s.on && s.alpha > 0.8)) shinyT += dt;
    if (shinyT > 22 && (g.phase === 'idle' || g.phase === 'wait') && !eng) {
      const got = o.got();
      if (!Object.keys(got).some((id) => CATCHES[id as CatchId].kind === 'treasure')) line('shiny', true);
      shinyT = -1e9;
    }

    // 4. Ondas y gotas
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.r += r.v * dt * (reduced ? 0.7 : 1); r.a -= dt / r.fade;
      if (r.a <= 0) ripples.splice(i, 1);
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const p = drops[i];
      if (p.fall) p.vy += 820 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * (p.fall ? 1.5 : 1.8);
      if (p.life <= 0 || p.y > H + 10) drops.splice(i, 1);
    }

    // 5. El sedal: de la punta al corcho (colgando, recto; en el agua, flojo; si pica o lo recoges, tenso)
    const tp = hand.tip;
    pts.length = 0;
    const lineOn = hand.shown > 0.05;
    if (lineOn) {
      const taut = g.phase === 'bite' || g.phase === 'hooked';
      const dd = Math.hypot(g.F.x - tp.x, g.F.y - tp.y);
      const sag = g.air || taut ? 1.5 * K : Math.min(46 * K, dd * 0.16);
      for (let i = 0; i < LINE_N; i++) {
        const k = i / (LINE_N - 1);
        pts.push({ x: lerp(tp.x, g.F.x, k), y: lerp(tp.y, g.F.y - (g.air ? g.sub : 0), k) + sag * 4 * k * (1 - k) });
      }
    }
    u.uLineN.value = pts.length;
    for (let i = 0; i < LINE_N; i++) { const p = pts[i]; if (p) lineU[i].set(p.x, p.y); }
    if (pts.length) { // la caja del sedal (fuera de ella, el shader ni lo mira)
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
      u.uLineBox.value.set(x0 - 4, y0 - 4, x1 + 4, y1 + 4);
    } else u.uLineBox.value.set(0, 0, 0, 0);
    u.uLineHot.value = g.phase === 'bite' && Math.floor(time * 10) % 2 === 0 ? 1 : 0;

    // 6. Uniformes
    const bobR = 7 * K + (narrow.matches ? 0.5 : 0);
    u.uBob.value.set(g.F.x, g.F.y, lineOn ? bobR * (0.4 + 0.6 * Math.min(1, hand.shown)) : 0, g.air ? 0 : g.sub);
    u.uBobAir.value = g.air ? 1 : 0;
    // la sombra del corcho colgando: en el agua, justo debajo (con el balanceo)
    const G = hand.ground;
    u.uBobSh.value.set(g.F.x, G.y + (g.F.y - hand.air.y), g.air && lineOn ? 1 : 0);
    u.uHandSh.value.set(hand.palm.x, hand.palm.y, hand.unit * 0.36 * hand.shown, hand.shown);
    u.uRodSh.value.set(hand.palm.x, hand.palm.y, G.x, G.y);
    swimmers.forEach((s, i) => {
      if (i >= MAX_FISH) return;
      fishU[i].set(s.x, s.y, s.ang, s.len);
      (u.uFishA.value as number[])[i] = s.alpha * (g.phase === 'show' ? 0.3 : 1);
      (u.uFishK.value as number[])[i] = s.shape + s.seed * 0.099;
    });
    for (let i = swimmers.length; i < MAX_FISH; i++) (u.uFishA.value as number[])[i] = 0;
    for (let i = 0; i < MAX_RIP; i++) { const r = ripples[i]; if (r) rip[i].set(r.x, r.y, r.r, r.a); else rip[i].w = 0; }
    for (let i = 0; i < MAX_DROP; i++) { const p = drops[i]; if (p) drop[i].set(p.x, p.y, p.s * PIX * 0.5 + 0.5, p.life); else drop[i].w = 0; }
    const dimTo = g.phase === 'show' || (g.phase === 'catch' && g.isNew) ? 1 : 0;
    u.uDim.value = lerp(u.uDim.value, dimTo, Math.min(1, dt * (dimTo ? 4 : 6)));

    // 7. Lo que sale del agua (3D)
    const m = g.model;
    if (m) {
      let x = g.show.x, y = g.show.y, s = g.show.size, spin = time * 1.1;
      if (g.phase === 'catch') {
        const k = reduced ? 1 : Math.min(1, g.t / 0.8);
        x = lerp(g.flyFrom.x, g.show.x, ease(k)); y = lerp(g.flyFrom.y, g.show.y, ease(k)) - (reduced ? 0 : Math.sin(k * Math.PI) * 120);
        s = g.show.size * (reduced ? 1 : Math.max(0.05, easeOutBack(k)));
        spin = time * 1.1 + (1 - k) * 6;
        fx.dissolve = reduced ? 1 - Math.min(1, g.t / 0.3) : 0;
      } else if (g.phase === 'store') {
        const T = reduced ? 0.35 : 0.6, k = Math.min(1, g.t / T), b = o.book();
        const to = b ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : { x: W - 60, y: 40 };
        if (reduced) { fx.dissolve = k; }
        else { x = lerp(g.flyFrom.x, to.x, ease(k)); y = lerp(g.flyFrom.y, to.y, ease(k)) - Math.sin(k * Math.PI) * 60; s = g.show.size * lerp(1, 0.12, ease(k)); fx.dissolve = 0; }
      } else fx.dissolve = 0;
      const fishy = CATCHES[g.id!].kind === 'fish';
      m.root.position.set(x, -y, 0);
      m.root.scale.setScalar(s);
      // los peces se balancean de lado; lo que tiene cara o se ve desde arriba, de frente; lo demás da vueltas
      const yaw = reduced ? (m.face ? -0.3 : -0.5) : m.face ? Math.sin(spin * 0.8) * 0.6 - 0.15 : fishy ? Math.sin(spin * 0.8) * 0.9 - 0.3 : spin;
      m.root.rotation.set(m.face ? 0.12 : 0.25, yaw, fishy && !reduced ? Math.sin(time * 9) * 0.12 * (g.phase === 'catch' ? 1 : 0.3) : 0);
      if (m.tail && !reduced) m.tail.rotation.y = Math.sin(time * 14) * 0.45;
      m.anim?.(reduced ? (m.pose ?? 0) : time - g.born);
    }

    // 8. El "!" cuando pica (HTML)
    const bangOn = g.phase === 'bite';
    if (bangOn !== o.bang.classList.contains('on')) o.bang.classList.toggle('on', bangOn);
    if (bangOn) o.bang.style.transform = `translate(${Math.round(g.F.x)}px, ${Math.round(g.F.y - 16 * K)}px)`;

    // 9. Pintar: el laguito, la mano con la caña y, encima, lo que sale del agua
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(bgScene, bgCam);
    hand.render(time);
    if (m) cel.render(scene, camera, fx, false);
  };

  const ro = new ResizeObserver(() => resize());
  ro.observe(canvas);
  resize();

  // ── Bucle (en pausa con la pestaña oculta o con el cuaderno abierto: hold) ──
  let raf = 0, last = performance.now(), held = false;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    if (document.hidden || held) return;
    step(dt);
  };
  raf = requestAnimationFrame(loop);
  const onVisible = () => { last = performance.now(); };
  document.addEventListener('visibilitychange', onVisible);
  step(0.016);

  return {
    /** Cierra la ficha de lo nuevo (vuela al cuaderno) */
    dismiss,
    /** ¿Está enseñando una ficha? */
    showing: () => g.phase === 'show',
    /** En pausa (el cuaderno abierto: que no pique nada mientras lees) */
    hold(on: boolean) { held = on; ptr.touch = false; },
    /** No hace caso a los clics un rato (mientras lo celebra) */
    block(sec: number) { blockUntil = performance.now() + sec * 1000; },
    /** ¡Cuaderno completo! La mano lo celebra (y el agua brilla) */
    cheer() {
      hand.cheer(); sfx.tada();
      for (let i = 0; i < 3; i++) setTimeout(() => sparkle(hand.ground.x, hand.ground.y, 6, 40), i * 260);
    },
    stop() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      removeEventListener('pointerdown', onDown);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
      removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseout', onOut);
      removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisible);
      hand.dispose(); renderer.dispose(); cel.dispose();
    },
  };
}
