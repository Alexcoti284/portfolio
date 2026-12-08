// ─────────────────────────────────────────────────────────────
//  La playa (v3, la zona personal; por dentro aún se llama "river"): el
//  minijuego de pesca, en un lienzo.
//
//  · EL PAISAJE (un shader, en pixel art de colores planos sacados de los de la
//    playa, global.css → --river-*, sin dithering: Alex, con todo en puntos
//    quedaba recargado), AL ATARDECER y visto desde la orilla, en perspectiva:
//    el cielo por franjas (de casi noche arriba a naranja en el horizonte) con
//    las primeras estrellas, nubes alargadas encendidas por debajo y gaviotas;
//    el sol poniéndose, a rayas; a la izquierda, un cabo con su faro (la luz da
//    vueltas); un velero a contraluz; el mar, con el reflejo del sol y las
//    crestas de las olas viniendo hacia aquí; abajo a la izquierda, la arena
//    (las olas suben y bajan; en escritorio, una sombrilla cerrada y un
//    castillo de arena) y a la derecha EL MUELLE de madera, que se mete en el
//    mar (con sus postes y un farol en la punta): la mascota pesca desde ahí.
//    Encima, lo del juego: el sedal, el corcho, las ondas, las gotas y las
//    sombras de lo que nada debajo (más pequeñas cuanto más lejos).
//  · LO QUE SALE DEL AGUA (models.ts): en 3D, en color y con dithering
//    (cel.ts). Salta del agua y se queda girando mientras se lee su ficha;
//    luego vuela al cuaderno. La mascota y su caña, en puntos (como en toda la
//    web).
//  · EL JUEGO: clic en el agua → la mascota lanza (el corcho sale de la punta
//    de su caña: evento 'guide-fish', que contesta dónde está la punta). Espera:
//    si es un pez, su sombra se acerca y mordisquea (el corcho cabecea); si es
//    un tesoro, algo brilla debajo. Cuando el corcho se hunde, ¡clic! Y empieza
//    LA BARRA (como en Stardew Valley, pedido por Alex): una caja alta con lo
//    que has enganchado, que sube y baja a su manera (catalog.ts: según su
//    dificultad y su especial), y una barra verde que sube mientras mantienes
//    pulsado (o Espacio) y cae al soltar. Con lo pescado dentro de la barra,
//    la línea de al lado se llena; fuera, se vacía. Llena: ¡fuera! Vacía: se
//    escapa. Mientras, el corcho se acerca a la orilla.
//  · Píxeles de 2 px en escritorio y de 1 px en móvil (como la mascota). Se
//    pausa con la pestaña oculta. En modo calma: el agua va más despacio, nada
//    vuela (aparece y se funde), hay más margen para picar y en la barra todo
//    va más despacio (y la barra verde es más grande).
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { addCatchLights, createCel } from './cel';
import { CAST_RELEASE, type FishState } from '../mascot/motion';
import { CATCHES, pickCatch, type CatchId, type Level, type Move } from './catalog';
import { buildCatch, disposeCatch, type CatchModel } from './models';
import { sfx } from '../../lib/sound';

export type LineKey = 'wait' | 'reel' | 'early' | 'missed' | 'escaped' | 'tough' | 'rewind';
interface Opts {
  canvas: HTMLCanvasElement;
  reduced: boolean;
  /** lo que llevas pescado (el cuaderno, journal.ts) */
  got: () => Partial<Record<CatchId, number>>;
  /** la mascota dice una de sus frases del juego */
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
  /** el primer lanzamiento (el saludo de la mascota ya no vuelve) */
  onFirstCast: () => void;
  /** el botón del cuaderno (a donde vuela lo que pescas) */
  book: () => DOMRect | null;
  /** el "!" cuando pica (HTML, encima del lienzo: aquí solo se coloca) */
  bang: HTMLElement;
  /** la barra del minijuego (HTML, River.astro): aquí se coloca y se mueve lo de dentro */
  gauge: HTMLElement;
  /** el nombre de cada dificultad (encima de la barra) */
  level: (l: Level) => string;
}

const NARROW = '(max-width: 720px)';
// ── Ajustes (segundos; las distancias, en px de pantalla) ──
const CAST = 0.62;             // el lanzamiento entero (el corcho sale en CAST_RELEASE)
const WAIT: [number, number] = [1.7, 4.4]; // hasta que pica
const BITE = 0.95;             // margen para hacer clic cuando se hunde el corcho (en calma, BITE_CALM)
const BITE_CALM = 1.6;
const DEEP = 0.3;              // mar adentro (lo que queda más cerca del horizonte): ahí puede picar el siluro
// La barra (todo en "alturas de la caja": 0 = abajo · 1 = arriba). Por dificultad: lo rápido que se mueve (speed), cada
// cuánto cambia de idea (every, s), lo lejos que va (reach), lo que llena y vacía la línea por segundo (gain, drain) y lo
// que mide la barra verde (bar)
const LEVEL: Record<Level, { speed: number; every: [number, number]; reach: number; gain: number; drain: number; bar: number }> = {
  easy: { speed: 0.6, every: [1.0, 1.9], reach: 0.4, gain: 0.3, drain: 0.12, bar: 0.34 },
  normal: { speed: 1.0, every: [0.55, 1.25], reach: 0.65, gain: 0.22, drain: 0.18, bar: 0.28 },
  hard: { speed: 1.15, every: [0.45, 1.05], reach: 0.75, gain: 0.2, drain: 0.17, bar: 0.26 },
};
const LIFT = 3.4, FALL = 3.1, BAR_MAX = 1.5; // la barra verde: lo que acelera al subir y al caer, y su velocidad máxima
const START = 0.3;             // la línea, al empezar
const CALM_SPEED = 0.68, CALM_BAR = 0.07, CALM_DRAIN = 0.75; // en calma: más despacio, la barra más grande, se vacía menos
const MAX_RIP = 8, MAX_DROP = 16, MAX_FISH = 4, LINE_N = 14;

const VERT = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FRAG = /* glsl */ `
  precision highp float;
  uniform vec2 uRes;
  uniform float uTime, uPix, uHz, uDim, uBobAir, uLineN, uLineHot, uNarrow, uPierY;
  uniform vec3 uSky, uDusk, uHaze, uSun, uDeep, uSea, uTurq, uDark, uSand, uWet, uFoam, uAccent, uInk, uWood;
  uniform vec4 uBob, uPier;
  uniform vec2 uShoreS;
  uniform vec4 uFish[${MAX_FISH}];
  uniform float uFishA[${MAX_FISH}];
  uniform float uFishK[${MAX_FISH}];
  uniform vec4 uRip[${MAX_RIP}];
  uniform vec4 uDrop[${MAX_DROP}];
  uniform vec2 uLine[${LINE_N}];
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(float x) { float i = floor(x), f = fract(x); return mix(hash(vec2(i, 0.0)), hash(vec2(i + 1.0, 0.0)), f * f * (3.0 - 2.0 * f)); }
  float seg(vec2 p, vec2 a, vec2 b) { vec2 ab = b - a; float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 0.001), 0.0, 1.0); return length(p - a - ab * t); }
  // la ola que sube por la arena: deprisa al subir, despacio al bajar (0 → 1)
  float wash(float y) {
    float w = fract(uTime / 5.5 + 0.06 * sin(y * 0.01));
    return w < 0.3 ? sin(w / 0.3 * 1.5708) : 1.0 - smoothstep(0.3, 1.0, w);
  }
  void main() {
    vec2 px = floor(gl_FragCoord.xy);
    vec2 c = vec2(px.x, uRes.y - 1.0 - px.y) * uPix; // en px de pantalla, desde arriba a la izquierda
    float H = uRes.y * uPix, W = uRes.x * uPix, hz = uHz;
    bool nar = uNarrow > 0.5;
    float sunR = nar ? W * 0.12 : H * 0.085;
    vec2 sunC = vec2(W * (nar ? 0.42 : 0.47), hz - sunR * 0.18);
    float pp = clamp((c.y - hz) / (H - hz), 0.0, 1.0);             // en el agua: 0 = el horizonte · 1 = abajo del todo
    vec3 col;
    if (c.y < hz) {
      // ── el cielo: por franjas, de casi noche arriba a naranja junto al horizonte ──
      float k = floor(pow(c.y / hz, 1.25) * 9.0) / 8.0;
      col = k < 0.45 ? mix(uSky, uDusk, k / 0.45) : k < 0.8 ? mix(uDusk, uHaze, (k - 0.45) / 0.35) : mix(uHaze, uSun, (k - 0.8) / 0.4);
      // las primeras estrellas (arriba), titilando
      if (c.y < hz * 0.4) {
        vec2 cell = floor(c / (6.0 * uPix));
        float h = hash(cell);
        if (h > 0.986 && length(c - (cell + 0.5) * 6.0 * uPix) < uPix * 0.8 && sin(uTime * (1.5 + 3.0 * h) + h * 40.0) > -0.3) col = mix(col, uFoam, 0.85);
      }
      // el sol, poniéndose: con su halo y a rayas por abajo (las rayas, más gordas cuanto más abajo)
      float sd = length(c - sunC);
      if (sd < sunR * 2.6) col = mix(col, uSun, 0.12);
      if (sd < sunR * 1.7) col = mix(col, uSun, 0.22);
      if (sd < sunR) {
        float yy = (c.y - (sunC.y - sunR * 0.05)) / sunR;           // 0 = un poco por encima del centro · 1 = abajo
        bool gap = yy > 0.0 && fract(yy * 4.0) < 0.12 + 0.35 * yy;
        if (!gap) col = sd < sunR * 0.6 ? mix(uSun, uFoam, 0.45) : uSun;
      }
      // las nubes: alargadas, oscuras por arriba y encendidas por debajo (pasan despacio)
      for (int i = 0; i < 5; i++) {
        float fi = float(i);
        float len = W * (nar ? 0.22 : 0.12) * (0.7 + 0.8 * hash(vec2(fi, 3.0)));
        float span = W + 2.0 * len;
        vec2 cc = vec2(mod(hash(vec2(fi, 5.0)) * span + uTime * (1.5 + 2.0 * hash(vec2(fi, 8.0))), span) - len, hz * (0.2 + 0.6 * hash(vec2(fi, 11.0))));
        float th = (nar ? 3.0 : 5.0) * (0.8 + 0.6 * hash(vec2(fi, 13.0))) * (1.0 - pow((c.x - cc.x) / len, 2.0));
        float dy = c.y - cc.y;
        if (th > 0.0 && abs(dy) < th) col = dy > th * 0.25 ? mix(uHaze, uSun, 0.35) : mix(uDusk, uSky, 0.35);
      }
      // el cabo, a la izquierda, a contraluz (con su faro)
      float cw = W * (nar ? 0.42 : 0.3);
      float cq = c.x / cw, bump = 1.0 - cq * cq;
      float capeTop = hz - hz * (nar ? 0.07 : 0.085) * max(bump, 0.0) - 1.5 * uPix * noise(c.x / 7.0);
      if (bump > 0.0 && c.y > capeTop) col = c.y < capeTop + 2.0 * uPix ? mix(uDark, uDusk, 0.45) : mix(uDark, uDusk, 0.22);
      // el faro: blanco a rayas rojas, el balcón y la linterna, que se enciende cuando la luz mira hacia aquí; el haz da
      // vueltas (largo cuando va de lado, corto cuando mira hacia nosotros)
      float s = nar ? 0.75 : 1.0;
      float lx = W * (nar ? 0.12 : 0.1), lb = hz - hz * (nar ? 0.07 : 0.085) * (1.0 - pow(lx / cw, 2.0));
      float lh = 46.0 * s, ly = lb - lh;                             // la base y lo alto de la torre
      float ang = uTime * 0.8, beam = cos(ang);
      vec2 lamp = vec2(lx, ly - 7.0 * s);
      vec2 bd = c - lamp;
      float along = bd.x * sign(beam), reach = abs(beam) * W * (nar ? 0.5 : 0.35);
      if (along > 0.0 && along < reach && abs(bd.y) < along * 0.09 + 2.0 * s) col = mix(col, uSun, 0.32 * (1.0 - along / max(reach, 1.0)));
      float tw = (5.5 - 1.5 * (c.y - ly) / lh) * s;                  // la torre, más estrecha arriba
      if (c.y > ly && c.y < lb && abs(c.x - lx) < tw) col = mod(floor((c.y - ly) / (9.0 * s)), 2.0) < 1.0 ? mix(uAccent, uDark, 0.15) : mix(uFoam, uHaze, 0.25);
      if (c.y > ly - 2.0 * s && c.y < ly && abs(c.x - lx) < 6.0 * s) col = uDark;                  // el balcón
      if (c.y > ly - 10.0 * s && c.y < ly - 2.0 * s && abs(c.x - lx) < 3.5 * s) col = mix(uSun, uFoam, 0.4 + 0.6 * max(0.0, -sin(ang))); // la linterna
      if (c.y > ly - 14.0 * s && c.y < ly - 10.0 * s && abs(c.x - lx) < (c.y - (ly - 14.0 * s)) * 1.1) col = uDark;   // el tejadito
      // gaviotas: una "v" oscura que bate las alas
      for (int i = 0; i < 3; i++) {
        float fi = float(i);
        vec2 g = vec2(mod(hash(vec2(fi, 21.0)) * (W + 80.0) + uTime * (6.0 + 4.0 * fi), W + 80.0) - 40.0, hz * (0.25 + 0.4 * hash(vec2(fi, 23.0))) + sin(uTime * 0.7 + fi * 2.0) * 6.0);
        float w = nar ? 4.0 : 6.5, h = w * (0.15 + 0.5 * (0.5 + 0.5 * sin(uTime * (5.0 + fi) + fi)));
        if (min(seg(c, g, g + vec2(-w, -h)), seg(c, g, g + vec2(w, -h))) < 0.7 * uPix) col = uDark;
      }
    } else {
      // ── el mar: oscuro a lo lejos (refleja el cielo) y más claro cerca ──
      float pw = pp + 0.012 * sin(c.x * 0.011 + uTime * 0.6 + pp * 9.0);
      col = pw < 0.14 ? uDeep : pw < 0.38 ? mix(uDeep, uSea, 0.6) : pw < 0.68 ? uSea : mix(uSea, uTurq, 0.7);
      if (c.y - hz < 2.0 * uPix) col = mix(uHaze, uSun, 0.3);       // la línea del horizonte, encendida
      // el reflejo del sol: rayitas doradas que titilan debajo de él, cada vez más anchas hacia aquí
      float gw = sunR * 0.9 + (nar ? 50.0 : 120.0) * pp;
      if (abs(c.x - sunC.x) < gw * (0.55 + 0.45 * noise(c.y * 0.05 + uTime * 0.7))) {
        float h = hash(floor(c / vec2(7.0 * uPix, 2.0 * uPix)) + floor(uTime * 2.5) * 17.0);
        if (h > 0.55 + 0.35 * pp) col = mix(uHaze, uSun, 0.35 + 0.5 * h);
      }
      // las crestas de las olas: rayitas que vienen hacia aquí, más pequeñas y juntas cuanto más lejos
      float z = 1.0 / (pp + 0.07);
      float rowF = z * 2.6 + uTime * 0.3, row = floor(rowF);
      float th = clamp(uPix * 1.1 / max((pp + 0.07) * (pp + 0.07) / 2.6 * (H - hz), 0.01), 0.0, 0.5);
      float dashL = 14.0 + 110.0 * pp;
      float u = (c.x + hash(vec2(row, 3.0)) * 900.0 + sin(uTime * 0.5 + row) * 6.0) / dashL;
      if (fract(rowF) < th && hash(vec2(row, floor(u))) > 0.5 && fract(u) > 0.12 && fract(u) < 0.88) col = mix(col, mix(uHaze, uFoam, 0.5), 0.2 + 0.35 * pp);
      // las sombras de lo que nada debajo (aplastadas por la perspectiva): un pez, la raya o algo redondo
      for (int i = 0; i < ${MAX_FISH}; i++) {
        float a = uFishA[i];
        if (a <= 0.01) continue;
        vec4 f = uFish[i];
        float sq = 0.45 + 0.4 * clamp((f.y - hz) / (H - hz), 0.0, 1.0);
        vec2 d = (c - f.xy) / vec2(1.0, sq);
        float ca = cos(f.z), sa = sin(f.z);
        vec2 q = vec2(d.x * ca + d.y * sa, -d.x * sa + d.y * ca); // en su sentido: x hacia la cabeza
        float L = f.w, k2 = uFishK[i];
        bool on = false;
        if (k2 < 0.5) {
          q.y -= sin(uTime * 9.0 + q.x * 0.08) * L * 0.035 * clamp(-q.x / L, 0.0, 1.0); // la cola se mueve
          vec2 e = q / vec2(L * 0.5, L * 0.16);
          on = dot(e, e) < 1.0 || (q.x < -0.4 * L && q.x > -0.68 * L && abs(q.y) < (-0.4 * L - q.x) * 0.75 + 0.02 * L);
        } else if (k2 < 1.5) {
          float wing = 0.5 * L * (1.0 + 0.12 * sin(uTime * 3.0));
          on = abs(q.x) / (0.32 * L) + abs(q.y) / wing < 1.0 || (q.x < -0.2 * L && q.x > -0.8 * L && abs(q.y) < max(0.025 * L, 0.6 * uPix));
        } else {
          on = length(q) < 0.24 * L * (1.0 + 0.3 * max(0.0, sin(atan(q.y, q.x) * 8.0 + uTime * 3.0)));
        }
        if (on) col = mix(col, uDark, a * 0.5);
      }
      // ── la arena, abajo a la izquierda: la orilla en diagonal; la ola sube y baja por ella ──
      if (c.y > uShoreS.x) {
        float sx = uShoreS.y * (c.y - uShoreS.x) / (H - uShoreS.x);   // hasta dónde llega la arena seca
        float reach = (nar ? 14.0 : 30.0) * (0.4 + 0.6 * pp);         // lo que sube la ola (en x)
        float edge = sx - reach * wash(c.y);
        if (c.x < edge) {
          float h = hash(floor(c / (2.0 * uPix)));
          col = c.x > sx - reach * 1.15 ? mix(uWet, uHaze, 0.15) : (h > 0.88 ? mix(uSand, uWet, 0.5) : h < 0.05 ? mix(uSand, uFoam, 0.5) : uSand);
          if (edge - c.x < 2.0 * uPix) col = mix(uFoam, uSun, 0.15);  // la espuma, en el borde
        } else if (c.x - edge < (nar ? 5.0 : 9.0) * uPix) {
          if (hash(floor(c / (2.0 * uPix)) + floor(uTime * 3.0) * 7.0) > 0.5) col = mix(uFoam, uHaze, 0.2);
        }
        // conchas y piedrecitas
        for (int i = 0; i < 5; i++) {
          float fi = float(i);
          float yy = uShoreS.x + (H - uShoreS.x) * (0.35 + 0.6 * hash(vec2(fi, 37.0)));
          vec2 sc = vec2(uShoreS.y * (yy - uShoreS.x) / (H - uShoreS.x) * (0.1 + 0.55 * hash(vec2(fi, 31.0))), yy);
          float R = (nar ? 2.5 : 4.5) * (0.8 + 0.5 * hash(vec2(fi, 41.0)));
          vec2 d = c - sc;
          if (mod(fi, 2.0) < 0.5) { if (length(d * vec2(1.0, 1.4)) < R && d.y < 0.3 * R) col = d.x + d.y > 0.0 ? mix(uFoam, uAccent, 0.2) : mix(uFoam, uAccent, 0.45); }
          else if (length(d * vec2(1.0, 1.6)) < R * 0.7) col = mix(uWet, uDark, 0.35);
        }
        // (escritorio) una sombrilla cerrada, clavada, y un castillo de arena
        if (!nar) {
          vec2 base = vec2(W * 0.075, H * 0.985), top = vec2(W * 0.09, H * 0.74);
          if (seg(c, base, top) < 1.3 * uPix) col = mix(uWood, uDark, 0.3);
          vec2 a = top + (base - top) * 0.06, b = top + (base - top) * 0.42;     // la tela, plegada
          float t2 = clamp(dot(c - a, b - a) / dot(b - a, b - a), 0.0, 1.0);
          if (length(c - a - (b - a) * t2) < (2.0 + 9.0 * sin(t2 * 3.1416) * (1.0 - 0.35 * t2)) * 1.0) col = mod(floor(t2 * 6.0), 2.0) < 1.0 ? uAccent : uFoam;
          vec2 cb = (c - vec2(W * 0.17, H * 0.955)) / 1.3;                     // el castillo: tres torres y la muralla
          float wall = abs(cb.x) < 22.0 && cb.y > -8.0 && cb.y < 10.0 ? 1.0 : 0.0;
          float tw2 = (abs(cb.x) < 7.0 && cb.y > -22.0 && cb.y < 10.0) || (abs(abs(cb.x) - 20.0) < 6.0 && cb.y > -16.0 && cb.y < 10.0) ? 1.0 : 0.0;
          float cren = (abs(cb.x) < 7.0 && cb.y > -26.0 && cb.y < -22.0 && mod(floor((cb.x + 7.0) / 3.5), 2.0) < 1.0) ? 1.0 : 0.0;
          if (wall + tw2 + cren > 0.0) col = cb.x > 3.0 ? mix(uSand, uWet, 0.45) : mix(uSand, uSun, 0.25);
          if (abs(cb.x) < 2.0 && cb.y > -8.0 && cb.y < 10.0 && cb.y > 3.0) col = mix(uWet, uDark, 0.4);   // la puerta
          if (seg(cb, vec2(0.0, -26.0), vec2(0.0, -36.0)) < 0.8) col = uDark;                            // la banderita
          if (cb.x > 0.0 && cb.x < 7.0 && cb.y > -36.0 && cb.y < -31.0 + cb.x * 0.0) col = uAccent;
        }
      }
      // las ondas en el agua (óvalos que se abren y se apagan; más aplastados cuanto más lejos)
      for (int i = 0; i < ${MAX_RIP}; i++) {
        vec4 r = uRip[i];
        if (r.w <= 0.0) continue;
        float rp = clamp((r.y - hz) / (H - hz), 0.0, 1.0);
        float d = length((c - r.xy) * vec2(1.0, 1.0 / (0.3 + 0.25 * rp)));
        if (abs(d - r.z) < 1.6 * uPix) col = mix(col, mix(uFoam, uHaze, 0.2), clamp(r.w, 0.0, 1.0) * 0.85);
      }
      // ── el muelle, a la derecha: se mete en el mar hasta su punta (uPierY). Se ve la tabla de arriba (los tablones de
      // lado a lado, cada vez más juntos a lo lejos), el canto de la izquierda y los postes que bajan al agua ──
      if (c.y > uPierY - 40.0) {
        float span = H - uPierY;
        float t = (c.y - uPierY) / span;                               // 0 = la punta · 1 = abajo del todo
        float L = mix(uPier.z, uPier.x, t), R = mix(uPier.w, uPier.y, t);
        float thick = (nar ? 2.0 : 3.0) + (nar ? 8.0 : 14.0) * t;         // el canto (más gordo cerca)
        // los postes, en el borde de la izquierda (a lo lejos, más juntos)
        for (int i = 1; i < 9; i++) {
          float u = pow(float(i) / 8.0, 1.7);
          float py = uPierY + span * u, pl = mix(uPier.z, uPier.x, u);
          float pw = (nar ? 1.5 : 2.5) + (nar ? 3.0 : 6.0) * u, ph = thick * 0.0 + (nar ? 3.0 : 4.0) + (nar ? 14.0 : 30.0) * u;
          float ptop = py + (nar ? 2.0 : 3.0) + (nar ? 8.0 : 14.0) * u;
          if (abs(c.x - pl - pw) < pw && c.y > py && c.y < ptop + ph) col = c.x - pl - pw > pw * 0.3 ? mix(uWood, uDark, 0.55) : mix(uWood, uDark, 0.25);
          if (abs(c.x - pl - pw) < pw * 2.2 && abs(c.y - ptop - ph) < 1.0 * uPix + 0.5 && hash(vec2(floor(c.x / (2.0 * uPix)), floor(uTime * 3.0))) > 0.3) col = mix(uFoam, uHaze, 0.2);
        }
        // el canto: debajo del borde izquierdo (que va en diagonal)
        float ye = uPierY + (c.x - uPier.z) / max(uPier.x - uPier.z, 1.0) * span;   // la y del borde a esta x
        if (c.x >= uPier.z - 2.0 && c.y > ye && c.y < ye + mix((nar ? 2.0 : 3.0), (nar ? 10.0 : 17.0), clamp((ye - uPierY) / span, 0.0, 1.0)) && c.x < L + 1.0) col = mix(uWood, uDark, 0.45);
        // la tabla de arriba: los tablones (claros y oscuros, con la rendija entre uno y otro)
        if (c.y >= uPierY && c.x >= L && c.x <= R) {
          float zz = 1.0 / (t + 0.18), pl = fract(zz * 2.2);
          col = mod(floor(zz * 2.2), 2.0) < 1.0 ? uWood : mix(uWood, uSun, 0.12);
          if (pl < 0.08 + 0.05 * t) col = mix(uWood, uDark, 0.5);
          if (c.x - L < 2.0 * uPix) col = mix(uWood, uSun, 0.3);       // el borde, con la luz del sol
        }
        // el farol de la punta: un palo y la luz (con su halo)
        float fx = mix(uPier.z, uPier.w, 0.3), fh = nar ? 22.0 : 34.0;
        if (abs(c.x - fx) < (nar ? 1.0 : 1.5) * uPix && c.y > uPierY - fh && c.y < uPierY + 2.0) col = uDark;
        vec2 lamp = vec2(fx, uPierY - fh - (nar ? 3.0 : 5.0));
        float ld = length(c - lamp);
        if (ld < (nar ? 14.0 : 24.0)) col = mix(col, uSun, 0.18);
        if (ld < (nar ? 3.0 : 5.0)) col = mix(uSun, uFoam, 0.5);
      }
    }
    // el velero, en el horizonte, a contraluz
    {
      float s = nar ? 0.7 : 1.0;
      float bx = mod(W * 0.66 + uTime * 3.0, W + 60.0) - 30.0;
      vec2 d = (c - vec2(bx, hz)) / s;
      if (d.y > -3.0 && d.y < 0.5 && abs(d.x) < 7.0 + d.y * 0.8) col = uDark;
      if (d.y > -18.0 && d.y < -3.0 && d.x < 1.0 && d.x > -6.5 * (d.y + 18.0) / 15.0) col = d.x > -1.5 ? mix(uHaze, uSun, 0.4) : mix(uDark, uDusk, 0.3);
    }
    // el sedal: de la punta de la caña al corcho
    for (int i = 0; i < ${LINE_N - 1}; i++) {
      if (float(i) >= uLineN - 1.0) break;
      if (seg(c, uLine[i], uLine[i + 1]) < 0.55 * uPix + 0.1) col = uLineHot > 0.5 ? uAccent : mix(uFoam, uSun, 0.2);
    }
    // el corcho: arriba rojo, abajo claro, con borde de tinta y su palito; en el agua se le ve solo lo de arriba (y se
    // hunde: uBob.w)
    if (uBob.z > 0.0) {
      vec2 d = c - uBob.xy;
      float r = uBob.z;
      float wl = uBobAir > 0.5 ? 1e9 : uBob.y + r * mix(0.3, -1.6, uBob.w);
      if (c.y < wl) {
        float q = length(d);
        if (q < r) col = q > r - 1.2 * uPix ? uInk : (d.y < -0.1 * r ? uAccent : uFoam);
        if (abs(d.x) < 0.6 * uPix && d.y < -r + 0.5 && d.y > -r * 1.9) col = uInk;
      }
    }
    // gotas que salpican
    for (int i = 0; i < ${MAX_DROP}; i++) {
      vec4 g = uDrop[i];
      if (g.w <= 0.0) continue;
      vec2 d = abs(c - g.xy);
      if (max(d.x, d.y) < g.z) col = uFoam;
    }
    // detrás de la ficha de lo que acabas de pescar, la playa se oscurece
    col = mix(col, uDark, uDim * 0.62);
    gl_FragColor = vec4(col, 1.0);
  }
`;

type Phase = 'arrive' | 'idle' | 'cast' | 'fly' | 'wait' | 'bite' | 'reel' | 'retrieve' | 'catch' | 'show' | 'store';
type Pt = { x: number; y: number };
/** Una sombra en el agua: kind 0 = un pez · 1 = la raya · 2 = algo redondo (el pulpo, el cangrejo, el pez globo) */
type Shadow = { x: number; y: number; len: number; base: number; ang: number; vx: number; vy: number; wan: number; seed: number; alpha: number; flee: number; kind: number };

const cssColor = (name: string, fallback: string) => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  return new THREE.Color(v).convertLinearToSRGB();
};
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (k: number) => { const c = clamp(k, 0, 1); return c * c * (3 - 2 * c); };
const easeOutBack = (k: number) => { const c = 1.7; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };

export function startRiver(o: Opts) {
  const { canvas, reduced } = o;
  const narrow = matchMedia(NARROW);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: false });
  renderer.setPixelRatio(1);
  renderer.autoClear = false;
  renderer.setClearColor(0x000000, 0);

  // ── El paisaje ──
  const rip = Array.from({ length: MAX_RIP }, () => new THREE.Vector4(0, 0, 0, 0));
  const drop = Array.from({ length: MAX_DROP }, () => new THREE.Vector4(0, 0, 0, 0));
  const fishU = Array.from({ length: MAX_FISH }, () => new THREE.Vector4(0, 0, 0, 0));
  const lineU = Array.from({ length: LINE_N }, () => new THREE.Vector2(0, 0));
  const u = {
    uRes: { value: new THREE.Vector2(2, 2) }, uTime: { value: 0 }, uPix: { value: 2 }, uHz: { value: 200 },
    uDim: { value: 0 }, uBobAir: { value: 1 }, uLineN: { value: 0 }, uLineHot: { value: 0 }, uNarrow: { value: 0 },
    uPier: { value: new THREE.Vector4(0, 0, 0, 0) }, uPierY: { value: 500 }, uShoreS: { value: new THREE.Vector2(800, 300) },
    uSky: { value: cssColor('--river-sky', '#24306e') }, uDusk: { value: cssColor('--river-dusk', '#c4618f') }, uHaze: { value: cssColor('--river-haze', '#f39a62') },
    uSun: { value: cssColor('--river-sun', '#ffe2a0') }, uDeep: { value: cssColor('--river-deep', '#2c3780') }, uSea: { value: cssColor('--river-sea', '#2f5ea8') },
    uTurq: { value: cssColor('--river-light', '#2a8aa6') }, uDark: { value: cssColor('--river-dark', '#141a3f') }, uSand: { value: cssColor('--river-sand', '#eab88a') },
    uWet: { value: cssColor('--river-wet', '#b8876a') }, uWood: { value: cssColor('--river-wood', '#7a4a2e') },
    uFoam: { value: cssColor('--paper', '#fbfaf7') }, uAccent: { value: cssColor('--river-float', '#ef5a3c') }, uInk: { value: cssColor('--river-dark', '#141a3f') },
    uBob: { value: new THREE.Vector4(0, 0, 0, 0) },
    uFish: { value: fishU }, uFishA: { value: new Array(MAX_FISH).fill(0) }, uFishK: { value: new Array(MAX_FISH).fill(0) },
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
  // las medidas del paisaje (px de pantalla): el horizonte, el muelle (sus bordes cerca, abajo del todo, y lejos, en su
  // punta) y la arena (dónde empieza por la izquierda y dónde acaba abajo)
  let W = 1, H = 1, PIX = 2, hz = 200;
  const pier = { nl: 0, nr: 0, fl: 0, fr: 0, y: 0 }, sand = { y: 0, x: 0 };

  /** Lo cerca que está un punto del agua: 0 = en el horizonte · 1 = abajo del todo */
  const persp = (y: number) => clamp((y - hz) / Math.max(1, H - hz), 0, 1);
  /** Lo que mide algo en el agua según lo lejos que está (el corcho, las gotas, las ondas) */
  const near = (y: number) => 0.5 + 0.5 * persp(y);
  /** El borde izquierdo del muelle a la altura y (más allá de su punta, fuera de la pantalla) */
  const pierLeft = (y: number) => (y < pier.y ? W * 2 : lerp(pier.fl, pier.nl, (y - pier.y) / Math.max(1, H - pier.y)));
  /** Hasta dónde llega la arena a la altura y */
  const sandRight = (y: number) => (y < sand.y ? -1 : (sand.x * (y - sand.y)) / Math.max(1, H - sand.y));

  const resize = () => {
    const nar = narrow.matches;
    PIX = nar ? 1 : 2;
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    const w = Math.max(2, Math.ceil(W / PIX)), h = Math.max(2, Math.ceil(H / PIX));
    renderer.setSize(w, h, false);
    cel.setSize(w, h);
    hz = Math.round(H * (nar ? 0.3 : 0.34));
    Object.assign(pier, nar
      ? { nl: W * 0.6, nr: W * 1.1, fl: W * 0.66, fr: W * 0.77, y: Math.round(hz + (H - hz) * 0.42) }
      : { nl: W * 0.7, nr: W * 1.06, fl: W * 0.6, fr: W * 0.67, y: Math.round(hz + (H - hz) * 0.3) });
    Object.assign(sand, nar ? { y: Math.round(H * 0.84), x: W * 0.3 } : { y: Math.round(hz + (H - hz) * 0.6), x: W * 0.36 });
    u.uRes.value.set(w, h); u.uPix.value = PIX; u.uNarrow.value = nar ? 1 : 0; u.uHz.value = hz;
    u.uPier.value.set(pier.nl, pier.nr, pier.fl, pier.fr); u.uPierY.value = pier.y; u.uShoreS.value.set(sand.y, sand.x);
    camera.right = W; camera.bottom = -H; camera.updateProjectionMatrix();
    if (g.phase === 'show') { const at = o.showAt?.(); if (at) g.show = at; } // la ficha se ha movido: el marco, con ella
    else if (g.phase !== 'arrive' && g.phase !== 'idle') reset(); // al cambiar de tamaño, vuelta a empezar
  };

  // ── El estado del juego ──
  const g = {
    phase: 'arrive' as Phase, t: 0, castT: -1,
    target: { x: 0, y: 0 } as Pt, from: { x: 0, y: 0 } as Pt, bob: { x: 0, y: 0 } as Pt, air: true, sub: 0,
    id: null as CatchId | null, waitFor: 0, nibbles: [] as number[], hook: { x: 0, y: 0 } as Pt, wig: 0, splashT: 0,
    isNew: false, model: null as CatchModel | null, born: 0, show: { x: 0, y: 0, size: 100 }, flyFrom: { x: 0, y: 0 } as Pt,
    lost: false, // se ha escapado: mientras recoge, cara de fastidio
  };
  // la barra (el minijuego): dónde está lo enganchado (fish, su velocidad fv y a dónde va ft; cuándo cambia de idea), la
  // barra verde (bar = su borde de abajo, bv = su velocidad, bh = lo que mide), la línea (prog) y lo de los especiales
  const mg = {
    fish: 0.3, fv: 0, ft: 0.3, next: 0, stiff: 1, bar: 0, bv: 0, bh: 0.3, prog: START, inside: false,
    spT: 0, spOn: 0, warn: 0, hidden: 0, puff: 0, ink: 0, inkY: 0.5, bumped: 0, rewound: false, menace: 0, note: 0, pop: 0, lastGood: false,
  };
  let pressing = false;
  let first = true, tip: Pt | null = null, lastTipT = 0, blockUntil = 0;
  const said = new Map<LineKey, number>();
  /** Una frase de la mascota, pero no la misma muy seguido */
  const line = (k: LineKey, once = false) => {
    const last = said.get(k);
    if (last !== undefined && (once || performance.now() - last < 15000)) return;
    said.set(k, performance.now());
    o.line(k);
  };
  const go = (p: Phase) => { g.phase = p; g.t = 0; };

  // ── Ondas, gotas y sombras ──
  type Ripple = { x: number; y: number; r: number; v: number; a: number; fade: number };
  const ripples: Ripple[] = [];
  const ripple = (x: number, y: number, v = 34, fade = 1.1, r = 2) => {
    if (ripples.length >= MAX_RIP) ripples.shift();
    const k = near(y);
    ripples.push({ x, y, r: r * k, v: v * k, a: 1, fade });
  };
  type Drop = { x: number; y: number; vx: number; vy: number; s: number; life: number };
  const drops: Drop[] = [];
  const splash = (x: number, y: number, n: number, power = 1) => {
    if (reduced) { ripple(x, y, 40, 1); return; }
    const k = near(y);
    for (let i = 0; i < n; i++) {
      if (drops.length >= MAX_DROP) drops.shift();
      drops.push({ x: x + rnd(-8, 8) * k, y, vx: rnd(-140, 140) * power * k, vy: -rnd(160, 340) * power * k, s: rnd(1, 2) * (PIX > 1 ? 1.4 : 1.2), life: 1 });
    }
  };
  const shadows: Shadow[] = [];
  const AMBIENT = narrow.matches ? 2 : 3;
  for (let i = 0; i < AMBIENT; i++) {
    const seed = Math.random(), base = 70 + 40 * seed;
    shadows.push({ x: rnd(0.2, 0.5) * innerWidth, y: rnd(0.5, 0.7) * innerHeight, len: base, base, ang: 0, vx: 0, vy: 0, wan: Math.random() * 6, seed, alpha: 0.75, flee: 0, kind: i === 2 ? 1 : 0 });
  }
  /** La sombra de lo que va a picar (la última; con alfa 0 si no hay) */
  const biter: Shadow = { x: 0, y: 0, len: 90, base: 90, ang: 0, vx: 0, vy: 0, wan: 0, seed: 0.5, alpha: 0, flee: 0, kind: 0 };
  shadows.push(biter);
  const scareAll = (x: number, y: number, r = 220) => {
    for (const s of shadows) if (s !== biter && Math.hypot(s.x - x, s.y - y) < r) { s.flee = 1; s.wan = Math.atan2(s.y - y, s.x - x); }
  };

  // ── Dónde se puede lanzar y a dónde se acerca lo que pica ──
  /** Un punto del agua (ni en la arena, ni en el muelle, ni encima de la mascota) */
  const water = (p: Pt): Pt => {
    let y = clamp(p.y, hz + (H - hz) * 0.08, H - 30);
    let x = clamp(p.x, Math.max(W * 0.04, sandRight(y) + 40 * near(y)), pierLeft(y) - 30 * near(y));
    const fig = document.querySelector('.g-figure')?.getBoundingClientRect();
    if (fig && fig.width && x > fig.left - 30 && x < fig.right + 30 && y > fig.top - 40) { y = Math.min(y, fig.top - 40); x = Math.min(x, fig.left - 60); }
    return { x: Math.max(W * 0.04, x), y };
  };
  /** Donde acaba lo que recoges: junto al muelle, abajo, bajo la punta de la caña */
  const landing = (): Pt => {
    const y = H - (H - hz) * 0.14;
    const t = tip ?? fallbackTip();
    return { x: clamp(Math.min(t.x - W * 0.04, pierLeft(y) - 36), Math.max(W * 0.08, sandRight(y) + 30), W * 0.94), y };
  };
  const fallbackTip = (): Pt => {
    const r = document.querySelector('.g-figure')?.getBoundingClientRect();
    return r && r.width ? { x: r.left + r.width * 0.05, y: r.top + r.height * 0.1 } : { x: W * 0.7, y: H * 0.5 };
  };

  // ── Lanzar y picar ──
  const cast = (at: Pt) => {
    g.target = water(at);
    go('cast'); g.castT = 0;
    g.id = null;
    if (first) { first = false; o.onFirstCast(); }
  };
  /** Lo suelta: el corcho sale de la punta de la caña hacia el sitio */
  const release = () => {
    g.from = tip ?? fallbackTip();
    g.bob = { ...g.from }; g.air = true; g.sub = 0;
    go('fly');
    sfx.whoosh();
  };
  const land = () => {
    g.air = false; g.sub = 0;
    ripple(g.bob.x, g.bob.y, 40, 1.2); ripple(g.bob.x, g.bob.y, 22, 0.9);
    splash(g.bob.x, g.bob.y, 5, 0.5);
    sfx.plop();
    scareAll(g.bob.x, g.bob.y);
    // qué va a picar: mar adentro (lo más cerca del horizonte) puede salir el siluro
    g.id = pickCatch(o.got(), persp(g.bob.y) < DEEP);
    const def = CATCHES[g.id];
    g.waitFor = rnd(WAIT[0], WAIT[1]) * (def.deep ? 1.25 : 1);
    g.nibbles = def.kind === 'fish' ? Array.from({ length: Math.floor(rnd(0, 2.99)) }, () => rnd(0.9, g.waitFor - 0.4)).sort((a, b) => a - b) : [];
    if (def.kind === 'fish') { // su sombra llega de lejos, por un lado
      const a = rnd(0, Math.PI * 2), d = (160 + 60 * def.size) * near(g.bob.y);
      const base = 80 * def.size;
      Object.assign(biter, { x: g.bob.x + Math.cos(a) * d, y: clamp(g.bob.y + Math.sin(a) * d * 0.4, hz + 10, H - 30), base, len: base * (0.3 + 0.7 * persp(g.bob.y)), alpha: 0, flee: 0, kind: def.shadow ?? 0 });
    }
    go('wait');
    line('wait', true);
  };
  const scareBiter = () => { biter.flee = 1; biter.wan = Math.atan2(biter.y - g.bob.y, biter.x - g.bob.x); };
  const bite = () => {
    go('bite');
    ripple(g.bob.x, g.bob.y, 55, 1.3); ripple(g.bob.x, g.bob.y, 30, 1);
    splash(g.bob.x, g.bob.y, 6, 0.6);
    sfx.bite();
  };

  // ── La barra (el minijuego) ──
  const gaugeEls = {
    track: o.gauge.querySelector<HTMLElement>('[data-track]')!, zone: o.gauge.querySelector<HTMLElement>('[data-zone]')!,
    icon: o.gauge.querySelector<HTMLElement>('[data-icon]')!, fill: o.gauge.querySelector<HTMLElement>('[data-fill]')!,
    ink: o.gauge.querySelector<HTMLElement>('[data-ink]')!, lvl: o.gauge.querySelector<HTMLElement>('[data-lvl]')!,
  };
  const lv = () => LEVEL[CATCHES[g.id!].level];
  /** ¡Enganchado! Empieza la barra */
  const hook = () => {
    const def = CATCHES[g.id!], L = lv();
    g.hook = { ...g.bob }; g.wig = 0; g.splashT = 0;
    Object.assign(mg, {
      fish: rnd(0.2, 0.45), fv: 0, ft: rnd(0.3, 0.7), next: 0.6, stiff: 1, bar: 0, bv: 0, bh: L.bar + (reduced ? CALM_BAR : 0), prog: START,
      inside: false, spT: rnd(1.4, 2.4), spOn: 0, warn: 0, hidden: 0, puff: 0, ink: 0, bumped: 0, rewound: false, menace: 0, note: 0, pop: 0, lastGood: false,
    });
    o.gauge.dataset.kind = def.kind; o.gauge.dataset.special = def.special; o.gauge.dataset.level = def.level;
    gaugeEls.lvl.textContent = o.level(def.level);
    placeGauge();
    go('reel');
    if (!said.has('reel')) line('reel', true); else if (def.level === 'hard') line('tough');
    ripple(g.bob.x, g.bob.y, 50, 1); splash(g.bob.x, g.bob.y, 5, 0.6);
  };
  /** La caja, a la izquierda de la caña (de su punta y de la mascota: que no tape nada ni la tapen), a media pantalla */
  const placeGauge = () => {
    const fig = document.querySelector('.g-figure')?.getBoundingClientRect();
    const gw = o.gauge.offsetWidth || 70, gh = o.gauge.offsetHeight || 300;
    const right = Math.min(tip ? tip.x : W * 0.6, fig && fig.width ? fig.left + fig.width * 0.1 : W);
    const x = right - gw - (narrow.matches ? 16 : 44);
    // (en móvil, algo más arriba: abajo están la mascota y su bocadillo)
    const y = clamp(narrow.matches ? H * 0.33 : (H - gh) * 0.5, 64, H - gh - 16);
    o.gauge.style.transform = `translate(${Math.round(clamp(x, 10, W - gw - 10))}px, ${Math.round(y)}px)`;
  };
  /** A dónde va ahora (cada cierto tiempo cambia de idea, según cómo se mueve) */
  const retarget = (move: Move, L: (typeof LEVEL)[Level]) => {
    const r = L.reach;
    const pick = move === 'mixed' ? (['smooth', 'dart', 'sinker', 'floater'] as Move[])[Math.floor(Math.random() * 4)] : move;
    if (pick === 'dart') mg.ft = Math.random() < 0.6 ? (mg.fish > 0.5 ? rnd(0.02, 0.35) : rnd(0.65, 0.98)) : mg.fish + rnd(-r, r) * 0.5;
    else if (pick === 'sinker') mg.ft = Math.random() < 0.7 ? rnd(0.02, 0.4) : mg.fish + rnd(-r, r);
    else if (pick === 'floater') mg.ft = Math.random() < 0.7 ? rnd(0.6, 0.98) : mg.fish + rnd(-r, r);
    else mg.ft = mg.fish + rnd(-r, r);
    mg.ft = clamp(mg.ft, 0.02, 0.98);
    mg.stiff = pick === 'dart' ? 1.6 : 1;
    mg.next = rnd(L.every[0], L.every[1]) * (reduced ? 1 / CALM_SPEED : 1);
  };
  /** Un paso de la barra (dt en s) */
  const reelStep = (dt: number) => {
    const def = CATCHES[g.id!], L = lv(), sp = def.special;
    const speed = L.speed * (reduced ? CALM_SPEED : 1);
    // la barra verde: sube mientras mantienes pulsado, cae al soltar (y rebota un poco abajo del todo)
    mg.bv = clamp(mg.bv + (pressing ? LIFT : -FALL) * dt, -BAR_MAX, BAR_MAX);
    mg.bar += mg.bv * dt;
    if (mg.bar < 0) { mg.bar = 0; mg.bv = mg.bv < -0.4 ? -mg.bv * 0.3 : 0; }
    if (mg.bar > 1 - mg.bh) { mg.bar = 1 - mg.bh; mg.bv = Math.min(0, mg.bv); }
    // lo enganchado: va hacia su sitio (un muelle) y cada poco cambia de idea
    if ((mg.next -= dt) <= 0) retarget(def.move, L);
    // los especiales
    mg.spT -= dt;
    mg.warn = Math.max(0, mg.warn - dt); mg.hidden = Math.max(0, mg.hidden - dt); mg.bumped = Math.max(0, mg.bumped - dt);
    mg.ink = Math.max(0, mg.ink - dt / 2.2); mg.note = Math.max(0, mg.note - dt * 2); mg.pop = Math.max(0, mg.pop - dt * 3);
    let k = 26 * speed * speed * mg.stiff, damp = 7;
    let free = false; // se mueve solo (la rueda bota: sin muelle)
    switch (sp) {
      case 'dash': // coge carrerilla (tiembla) y cruza la caja de golpe
        if (mg.spT <= 0 && mg.spOn <= 0) { mg.warn = 0.45; mg.spOn = 0.45 + 0.3; mg.spT = rnd(2.4, 3.6) / speed; sfx.creak(); }
        if (mg.spOn > 0) { mg.spOn -= dt; if (mg.spOn < 0.3 && mg.spOn + dt >= 0.3) { mg.ft = clamp(mg.fish + (mg.fish > 0.5 ? -1 : 1) * rnd(0.4, 0.6), 0.03, 0.97); mg.next = 0.5; } if (mg.spOn < 0.3) { k *= 3; damp = 9; } else { mg.fv *= 0.8; } }
        break;
      case 'ram': // va a por la barra verde y, si la toca, la hunde
        if (mg.spT <= 0) { mg.ft = clamp(mg.bar + mg.bh / 2, 0.05, 0.95); mg.next = 0.9; mg.spOn = 0.9; mg.spT = rnd(3.0, 4.2) / speed; mg.warn = 0.3; }
        if (mg.spOn > 0) { mg.spOn -= dt; k *= 2; if (mg.inside && mg.bumped <= 0) { mg.bv = -1.0; mg.bumped = 0.6; mg.spOn = 0; o.gauge.classList.remove('hit'); void o.gauge.offsetWidth; o.gauge.classList.add('hit'); sfx.punch(); } }
        break;
      case 'puff': // se hincha y sube flotando; al deshincharse, cae
        if (mg.spT <= 0) { mg.spOn = 1.8; mg.spT = rnd(3.2, 4.4); sfx.boing(); }
        if (mg.spOn > 0) { mg.spOn -= dt; mg.ft = 0.96; mg.next = 0.3; k *= 0.25; if (mg.spOn <= 0) { mg.ft = 0.06; mg.next = 0.7; mg.stiff = 2.2; } }
        mg.puff += ((mg.spOn > 0 ? 1 : 0) - mg.puff) * Math.min(1, dt * 6);
        break;
      case 'glide': // planea despacio y, a veces, se entierra en el fondo un rato
        k *= 0.6;
        if (mg.spT <= 0) { mg.ft = 0.03; mg.next = 1.6; mg.spT = rnd(3.5, 5); }
        break;
      case 'ink': // suelta tinta: tapa un trozo de la caja
        if (mg.spT <= 0) { mg.ink = 1; mg.inkY = clamp(mg.fish + rnd(-0.1, 0.2), 0.2, 0.8); mg.spT = rnd(3.2, 4.6); splash(g.bob.x, g.bob.y, 3, 0.4); sfx.squirt(); }
        break;
      case 'cling': // agarrado al fondo, a pasitos (tiembla de lado a lado)
        mg.fish += Math.sin(time * 26) * 0.004;
        break;
      case 'plunge': // tirones enormes hacia el fondo
        if (mg.spT <= 0) { mg.ft = 0.02; mg.next = 0.8; mg.stiff = 2.4; mg.spT = rnd(2.2, 3.2) / speed; mg.warn = 0.25; splash(g.bob.x, g.bob.y, 6, 0.8); sfx.creak(); }
        break;
      case 'bounce': // bota como una pelota (la definitiva de Junkrat)
        free = true;
        mg.fv -= 2.6 * speed * dt;
        if (mg.fish <= 0.03 && mg.fv < 0) { mg.fish = 0.03; mg.fv = rnd(1.0, 1.55) * Math.sqrt(speed); mg.pop = 1; sfx.boing(); }
        if (mg.fish >= 0.97 && mg.fv > 0) { mg.fish = 0.97; mg.fv = -mg.fv * 0.5; }
        break;
      case 'blocky': break; // se mueve a bloques: se ve (y cuenta) en escalones, abajo
      case 'reroll': // cada poco, ¡tirada!: tiembla y aparece en otro sitio
        if (mg.spT <= 0 && mg.warn <= 0 && mg.spOn <= 0) { mg.warn = 0.4; mg.spOn = 0.4; mg.spT = rnd(2.2, 3.2) / Math.sqrt(speed); }
        if (mg.spOn > 0) { mg.spOn -= dt; if (mg.spOn <= 0) { const d = rnd(0.25, 0.5); let to = mg.fish + (Math.random() < 0.5 ? d : -d); if (to < 0.05 || to > 0.95) to = mg.fish * 2 - to; mg.fish = mg.ft = clamp(to, 0.05, 0.95); mg.fv = 0; mg.pop = 1; sfx.card(); } }
        break;
      case 'menace': // se queda quieto, amenazando (ゴゴゴ)… y sale disparado
        if (mg.spT <= 0 && mg.menace <= 0) { mg.menace = rnd(1.0, 1.7); mg.spT = rnd(2.6, 3.6); sfx.rumble(); }
        if (mg.menace > 0) { mg.menace -= dt; mg.ft = mg.fish; mg.fv *= 0.85; mg.next = 0.5; if (mg.menace <= 0) { mg.ft = mg.fish > 0.5 ? rnd(0.12, 0.3) : rnd(0.7, 0.88); mg.stiff = 2.2; mg.next = 0.7; } }
        break;
      case 'whistle': // cuando silba, pega un salto hacia arriba
        if (mg.spT <= 0) { mg.ft = clamp(mg.fish + rnd(0.3, 0.42), 0.1, 0.97); mg.stiff = 2.6; mg.next = 0.8; mg.note = 1; mg.spT = rnd(2.6, 3.6); sfx.whistle(); }
        break;
      case 'rewind': break; // (al escaparse: ver abajo)
      case 'playful': // rebota sin parar, como un juguete de gato
        if (mg.next > 0.45) mg.next = rnd(0.25, 0.45);
        break;
      case 'stealth': // el camuflaje de Twitch: invisible un rato
        if (mg.spT <= 0) { mg.hidden = 1.5; mg.spT = rnd(3.0, 4.2); sfx.vanish(); }
        break;
      case 'sink': // se hunde poco a poco
        k *= 0.5;
        if (mg.next > 0.2 && Math.random() < dt * 0.5) mg.ft = Math.max(0.02, mg.ft - 0.2);
        break;
    }
    if (!free) mg.fv += ((mg.ft - mg.fish) * k - mg.fv * damp) * dt;
    mg.fish = clamp(mg.fish + mg.fv * dt, 0.02, 0.98);
    // dentro o fuera de la barra verde; la línea se llena o se vacía
    const at = sp === 'blocky' ? Math.round(mg.fish * 7) / 7 : mg.fish;
    mg.inside = at >= mg.bar && at <= mg.bar + mg.bh;
    mg.prog = clamp(mg.prog + (mg.inside ? L.gain * (sp === 'plunge' ? 0.85 : 1) : -L.drain * (reduced ? CALM_DRAIN : 1)) * dt, 0, 1);
    if (mg.inside !== mg.lastGood) { mg.lastGood = mg.inside; if (mg.inside && !reduced) sfx.reelTick(); }
    if (mg.prog >= 1) { landed(); return; }
    if (mg.prog <= 0) {
      if (sp === 'rewind' && !mg.rewound) { // el reloj de arena: vuelta a empezar (una vez)
        mg.rewound = true; mg.prog = 0.45; mg.fish = 0.5; mg.fv = 0; mg.bar = 0.5 - mg.bh / 2; mg.bv = 0;
        o.gauge.classList.remove('rewind'); void o.gauge.offsetWidth; o.gauge.classList.add('rewind');
        line('rewind'); sfx.rewind();
      } else { line('escaped'); scareBiter(); retrieve(); g.lost = true; return; }
    }
    // el corcho: se acerca a la orilla según la línea, y se menea con lo que tira (y salpica si da un tirón)
    g.wig += dt * (5 + 10 * Math.abs(mg.fv));
    if ((g.splashT -= dt) <= 0) { g.splashT = rnd(0.25, 0.5); if (Math.abs(mg.fv) > 0.6) splash(g.bob.x, g.bob.y, 3, 0.45); ripple(g.bob.x, g.bob.y, 30, 0.8); }
  };
  /** Lo de la caja (HTML): la barra verde, lo enganchado, la línea y los especiales */
  const drawGauge = () => {
    const on = g.phase === 'reel';
    o.gauge.classList.toggle('on', on);
    if (!on) return;
    const at = g.id && CATCHES[g.id].special === 'blocky' ? Math.round(mg.fish * 7) / 7 : mg.fish;
    const s = o.gauge.style;
    s.setProperty('--bar', mg.bar.toFixed(4)); s.setProperty('--bh', mg.bh.toFixed(4));
    s.setProperty('--fy', at.toFixed(4)); s.setProperty('--prog', mg.prog.toFixed(4));
    s.setProperty('--puff', mg.puff.toFixed(3)); s.setProperty('--ink', mg.ink.toFixed(3)); s.setProperty('--ink-y', mg.inkY.toFixed(3));
    o.gauge.classList.toggle('in', mg.inside);
    o.gauge.classList.toggle('low', mg.prog < 0.22);
    o.gauge.classList.toggle('warn', mg.warn > 0);
    o.gauge.classList.toggle('hidden', mg.hidden > 0);
    o.gauge.classList.toggle('menace', mg.menace > 0);
    o.gauge.classList.toggle('note', mg.note > 0.5);
    o.gauge.classList.toggle('pop', mg.pop > 0.5);
    o.gauge.classList.toggle('held', pressing);
  };

  const retrieve = () => { go('retrieve'); g.lost = false; g.from = { ...g.bob }; g.air = false; biter.flee = Math.max(biter.flee, 0.8); sfx.reel(); };
  const landed = () => { // ¡fuera del agua!
    const id = g.id!, at = landing();
    g.isNew = o.onCatch(id);
    sfx.splash(); if (g.isNew) sfx.fanfare(); else sfx.tada();
    splash(at.x, at.y, 12, 1); ripple(at.x, at.y, 60, 1.2); ripple(at.x, at.y, 34, 1);
    biter.alpha = 0;
    if (g.model) { g.model.root.removeFromParent(); disposeCatch(g.model); }
    g.model = buildCatch(id);
    g.born = time;
    scene.add(g.model.root);
    g.flyFrom = at;
    const size = narrow.matches ? Math.min(W * 0.5, H * 0.3) : Math.min(260, Math.max(170, Math.min(W, H) * 0.27));
    g.show = narrow.matches ? { x: W / 2, y: hz + (H - hz) * 0.25 + size * 0.2, size } : { x: Math.min(W * 0.42, W - 520), y: H * 0.42, size };
    if (!narrow.matches) g.show.x = Math.max(g.show.x, size * 0.7 + 40);
    if (g.isNew) { const to = o.showAt?.(); if (to) g.show = to; } // lo nuevo, al marco de su ficha
    go('catch');
  };
  /** Cierra la ficha de lo nuevo: vuela al cuaderno */
  const dismiss = () => { if (g.phase === 'show') { go('store'); g.flyFrom = { x: g.show.x, y: g.show.y }; o.onDismiss?.(); } };
  const reset = () => {
    if (g.model) { g.model.root.removeFromParent(); disposeCatch(g.model); g.model = null; }
    biter.alpha = 0; g.sub = 0; g.air = true;
    go('idle');
  };

  // ── Ratón, dedo y teclado: un clic (o Espacio) lanza, engancha…; en la barra, mantener pulsado sube la barra verde ──
  const ptr: Pt & { on: boolean } = { x: -1, y: -1, on: false };
  const press = (at: Pt | null) => {
    if (performance.now() < blockUntil) return;
    switch (g.phase) {
      case 'idle': cast(at ?? { x: rnd(0.2, 0.5) * W, y: lerp(hz, H, rnd(0.25, 0.55)) }); break;
      case 'fly': case 'wait': // ¡muy pronto! (si hay algo cerca, se asusta)
        if (g.phase === 'wait' && g.t > 0.25) { line('early'); scareBiter(); retrieve(); }
        break;
      case 'bite': hook(); break;
      case 'show': dismiss(); break;
    }
  };
  const onDown = (e: PointerEvent) => {
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true;
    if (e.button !== 0) return;
    const el = e.target as Element | null;
    if (el?.closest('a, button, dialog, .guide, [data-river-ui]')) return; // enlaces, botones, el cuaderno y la mascota van a lo suyo
    e.preventDefault();
    pressing = true;
    press({ x: e.clientX, y: e.clientY });
  };
  const onUp = () => { pressing = false; };
  const onMove = (e: PointerEvent) => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true; };
  const typing = (e: KeyboardEvent) => { const t = e.target as Element | null; return !!t?.closest('a, button, input, textarea, dialog'); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== ' ' || typing(e)) return;
    e.preventDefault();
    if (e.repeat) return;
    pressing = true;
    press(ptr.on && ptr.y > hz ? { x: ptr.x, y: ptr.y } : null);
  };
  const onKeyUp = (e: KeyboardEvent) => { if (e.key === ' ') pressing = false; };
  addEventListener('pointerdown', onDown);
  addEventListener('pointerup', onUp);
  addEventListener('pointercancel', onUp);
  addEventListener('blur', onUp);
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('keydown', onKey);
  addEventListener('keyup', onKeyUp);

  // ── Un fotograma ──
  let time = 0;
  const pts: Pt[] = [];
  const step = (dt: number) => {
    time += dt;
    g.t += dt;
    u.uTime.value += dt * (reduced ? 0.35 : 1);
    const def = g.id ? CATCHES[g.id] : null;

    // 1. La mascota: lo que pasa ahora, y dónde tiene la punta de la caña
    const castP = g.castT >= 0 ? Math.min(1, g.castT / CAST) : 1;
    if (g.castT >= 0) { g.castT += dt; if (castP >= 1) g.castT = -1; }
    const st: FishState = { phase: 'idle' };
    if (g.castT >= 0) { st.phase = 'cast'; st.p = castP; }
    else if (g.phase === 'wait' || g.phase === 'fly') st.phase = 'wait';
    else if (g.phase === 'bite') st.phase = 'bite';
    else if (g.phase === 'reel') { st.phase = 'reel'; st.p = mg.bar / Math.max(0.01, 1 - mg.bh); st.reeling = pressing; st.tug = clamp((mg.fish - (mg.bar + mg.bh / 2)) * 2.5, -1, 1); st.good = mg.inside; }
    else if (g.phase === 'retrieve') { st.phase = g.lost && g.t < 0.9 ? 'lost' : 'retrieve'; st.reeling = true; }
    else if (g.phase === 'catch' || (g.phase === 'show' && g.t < 1.8)) st.phase = 'catch';
    if (g.phase !== 'idle' && g.phase !== 'arrive' && !g.air) st.at = { ...g.bob };
    const d: { state: FishState; tip?: Pt | null } = { state: st };
    dispatchEvent(new CustomEvent('guide-fish', { detail: d }));
    if (d.tip) { tip = d.tip; lastTipT = time; } else if (time - lastTipT > 0.4) tip = null;

    // 2. El juego
    switch (g.phase) {
      case 'arrive': if (g.t > (reduced ? 0.6 : 2.4)) go('idle'); break;
      case 'cast': if (castP >= CAST_RELEASE) release(); break;
      case 'fly': {
        const dist = Math.hypot(g.target.x - g.from.x, g.target.y - g.from.y);
        const T = 0.42 + dist * 0.0006, k = Math.min(1, g.t / T);
        const arc = reduced ? 0 : (70 + dist * 0.22) * 4 * k * (1 - k);
        g.bob = { x: lerp(g.from.x, g.target.x, k), y: lerp(g.from.y, g.target.y, ease(k) * 0.3 + k * 0.7) - arc };
        if (k >= 1) land();
        break;
      }
      case 'wait': {
        // los mordisquitos: el corcho cabecea
        if (g.nibbles.length && g.t >= g.nibbles[0]) {
          g.nibbles.shift();
          g.sub = 0.45; ripple(g.bob.x, g.bob.y, 26, 1.1); sfx.nibble();
        }
        g.sub = Math.max(0, g.sub - dt * 2.4);
        if (g.t >= g.waitFor) bite();
        break;
      }
      case 'bite': {
        g.sub = Math.min(1, g.sub + dt * 9);
        if (g.t > (reduced ? BITE_CALM : BITE)) { line('missed'); scareBiter(); retrieve(); }
        break;
      }
      case 'reel': {
        if (!def) { reset(); break; }
        reelStep(dt);
        if (g.phase !== 'reel') break; // ya ha salido (o se ha escapado)
        const L = landing(), k = near(g.bob.y), dist = 1 - mg.prog;
        const side = reduced ? 0 : Math.sin(g.wig) * (10 + 22 * Math.min(1, Math.abs(mg.fv))) * k;
        g.bob = { x: lerp(L.x, g.hook.x, dist) + side, y: lerp(L.y, g.hook.y, dist) };
        g.sub = mg.inside ? 0.35 : 0.6 + 0.25 * Math.abs(Math.sin(g.wig * 1.7));
        if (def.kind === 'fish') { // la sombra, debajo del corcho y tirando hacia fuera
          const away = Math.atan2(g.hook.y - L.y, g.hook.x - L.x) + Math.sin(g.wig * 1.3) * 0.5;
          biter.len = biter.base * (0.3 + 0.7 * persp(g.bob.y));
          Object.assign(biter, { x: g.bob.x + Math.cos(away) * biter.len * 0.35, y: g.bob.y + Math.sin(away) * biter.len * 0.2, ang: away, alpha: mg.hidden > 0 ? 0.15 : 0.85, flee: 0 });
        }
        break;
      }
      case 'retrieve': { // el corcho vuelve a la punta de la caña, dando saltitos por el agua
        const T = 0.5, k = Math.min(1, g.t / T), to = tip ?? fallbackTip();
        g.bob = { x: lerp(g.from.x, to.x, ease(k)), y: lerp(g.from.y, to.y, ease(k)) - (reduced ? 0 : Math.abs(Math.sin(k * Math.PI * 3)) * 10 * (1 - k)) };
        g.sub = 0; g.air = k > 0.6;
        if (k >= 1) go('idle');
        break;
      }
      case 'catch': { // salta del agua y vuela, creciendo, hasta donde se enseña (o al cuaderno, si ya lo tenías)
        const T = reduced ? 0.01 : 0.8, k = Math.min(1, g.t / T);
        if (k >= 1) {
          if (g.isNew) { go('show'); o.onReveal(g.id!, { ...g.show }); } else { go('store'); g.flyFrom = { ...g.show }; }
        }
        break;
      }
      case 'store': {
        const T = reduced ? 0.35 : 0.6;
        if (g.t >= T) {
          const id = g.id!, isNew = g.isNew;
          if (g.model) { g.model.root.removeFromParent(); disposeCatch(g.model); g.model = null; }
          go('idle');
          sfx.pop();
          o.onStored(id, isNew);
        }
        break;
      }
    }

    // 3. Las sombras: pasean (más despacio y más pequeñas a lo lejos), huyen del chapoteo; la que va a picar se acerca
    // al corcho y lo mordisquea. No se meten en la arena ni debajo del muelle
    const top = hz + (H - hz) * 0.15, bot = H - 40;
    for (const s of shadows) {
      if (s === biter) {
        if (g.phase === 'wait' && def?.kind === 'fish') {
          const dx = g.bob.x - s.x, dy = g.bob.y - s.y, dd = Math.hypot(dx, dy);
          const want = s.len * (g.t > g.waitFor - 0.6 || g.sub > 0.2 ? 0.45 : 0.75); // al mordisquear, más cerca
          const v = dd > want ? Math.min(90, (dd - want) * 1.5) : 0;
          s.ang = Math.atan2(dy, dx);
          s.x += Math.cos(s.ang) * v * dt; s.y += Math.sin(s.ang) * v * dt;
          s.alpha = Math.min(0.85, s.alpha + dt * 0.8);
        } else if (s.flee > 0 || (g.phase !== 'reel' && g.phase !== 'bite')) {
          s.x += Math.cos(s.wan) * 260 * dt; s.y += Math.sin(s.wan) * 80 * dt; s.ang = s.wan;
          s.alpha = Math.max(0, s.alpha - dt * 1.2); s.flee = Math.max(0, s.flee - dt);
        }
        continue;
      }
      s.wan += (Math.sin(time * 0.3 + s.seed * 40) * 0.5 + Math.sin(time * 0.7 + s.seed * 13) * 0.3) * dt;
      const k = 0.35 + 0.65 * persp(s.y);
      const sp = (s.flee > 0.05 ? 260 : 28 + 18 * s.seed) * (reduced ? 0.6 : 1) * k;
      let tx = Math.cos(s.wan) * sp, ty = Math.sin(s.wan) * sp * 0.4;
      const lo = Math.max(40, sandRight(s.y) + 50), hi = Math.min(W - 40, pierLeft(s.y) - 50);
      if (s.x < lo) { tx += 80; s.wan = 0; } if (s.x > hi) { tx -= 80; s.wan = Math.PI; }
      if (s.y < top) { ty += 40; s.wan = Math.abs(s.wan); } if (s.y > bot) { ty -= 40; s.wan = -Math.abs(s.wan); }
      s.vx += (tx - s.vx) * Math.min(1, dt * 2); s.vy += (ty - s.vy) * Math.min(1, dt * 2);
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.ang = Math.atan2(s.vy, s.vx);
      s.flee = Math.max(0, s.flee - dt * 0.7);
      s.len = s.base * (0.3 + 0.7 * persp(s.y));
    }

    // 4. Ondas y gotas
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.r += r.v * dt * (reduced ? 0.7 : 1); r.a -= dt / r.fade;
      if (r.a <= 0) ripples.splice(i, 1);
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const p = drops[i];
      p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 1.4;
      if (p.life <= 0 || p.y > H + 10) drops.splice(i, 1);
    }
    // el corcho flotando: una onda suave de vez en cuando
    if (g.phase === 'wait' && Math.random() < dt * 0.7) ripple(g.bob.x, g.bob.y, 16, 1.4, 4);
    // un tesoro: algo brilla bajo el corcho
    if (g.phase === 'wait' && def?.kind === 'treasure' && Math.random() < dt * 6 && !reduced) {
      if (drops.length >= MAX_DROP) drops.shift();
      const k = near(g.bob.y);
      drops.push({ x: g.bob.x + rnd(-14, 14) * k, y: g.bob.y + rnd(4, 14) * k, vx: 0, vy: 0, s: PIX > 1 ? 1.2 : 1, life: 0.25 });
    }

    // 5. El sedal: de la punta al corcho, colgando si está flojo y recto si tira
    const tp = tip ?? fallbackTip();
    pts.length = 0;
    let showLine = g.phase !== 'arrive' && g.phase !== 'catch' && g.phase !== 'show' && g.phase !== 'store';
    if (g.phase === 'idle' || (g.phase === 'cast' && g.castT >= 0)) { // en reposo, el corcho cuelga un poco por debajo de la punta
      const sw = reduced ? 0 : Math.sin(time * 1.8) * 4;
      g.bob = { x: tp.x + sw, y: tp.y + 26 }; g.air = true; g.sub = 0;
      if (!tip) showLine = false;
    }
    if (showLine) {
      const taut = g.phase === 'reel' ? (mg.inside ? 0.7 : 1) : 0;
      const sag = taut ? (1 - taut) * 30 : g.air ? 4 : Math.min(90, Math.hypot(g.bob.x - tp.x, g.bob.y - tp.y) * 0.14);
      const end = { x: g.bob.x, y: g.bob.y - (g.air ? 0 : 1) };
      for (let i = 0; i < LINE_N; i++) {
        const k = i / (LINE_N - 1);
        pts.push({ x: lerp(tp.x, end.x, k), y: lerp(tp.y, end.y, k) + sag * 4 * k * (1 - k) });
      }
    }
    u.uLineN.value = pts.length;
    for (let i = 0; i < LINE_N; i++) { const p = pts[i]; if (p) lineU[i].set(p.x, p.y); }
    u.uLineHot.value = g.phase === 'reel' && mg.prog < 0.22 && Math.floor(time * 8) % 2 === 0 ? 1 : 0; // a punto de escaparse

    // 6. Uniformes
    const bobOn = g.phase !== 'arrive' && g.phase !== 'catch' && g.phase !== 'show' && g.phase !== 'store' && (g.phase !== 'idle' || !!tip);
    const bobR = (narrow.matches ? 7 : 8) * (g.air ? 1 : near(g.bob.y));
    u.uBob.value.set(g.bob.x, g.bob.y, bobOn ? bobR : 0, g.sub);
    u.uBobAir.value = g.air ? 1 : 0;
    shadows.forEach((s, i) => {
      if (i >= MAX_FISH) return;
      fishU[i].set(s.x, s.y, s.ang, s.len);
      (u.uFishA.value as number[])[i] = s.alpha * (g.phase === 'show' ? 0.3 : 1);
      (u.uFishK.value as number[])[i] = s.kind;
    });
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
        const to = b ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : { x: 60, y: H - 40 };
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

    // 8. El "!" cuando pica y la caja de la barra (HTML)
    const bangOn = g.phase === 'bite';
    o.bang.classList.toggle('on', bangOn);
    if (bangOn) o.bang.style.transform = `translate(${Math.round(g.bob.x)}px, ${Math.round(g.bob.y - 34)}px)`;
    drawGauge();

    // 9. Pintar: la playa y, encima, lo que sale del agua
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(bgScene, bgCam);
    if (m) cel.render(scene, camera, fx, false);
  };

  const ro = new ResizeObserver(() => { resize(); if (g.phase === 'reel') placeGauge(); });
  ro.observe(canvas);
  resize();

  // ── Bucle (en pausa con la pestaña oculta o con el cuaderno abierto: hold) ──
  // Se pinta justo después de la mascota ('guide-frame', en cada fotograma suyo): así el sedal y el corcho salen de la
  // punta de la caña de ese mismo fotograma. Si no hay mascota (aún no ha cargado, sin WebGL…), con su propio bucle
  let raf = 0, last = performance.now(), held = false, ticked = -1e9, inStep = false;
  const run = (now: number) => {
    if (inStep) return; // la mascota se ha repintado desde dentro de un paso (p. ej. al cambiarse de ropa)
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    if (document.hidden || held) return;
    inStep = true;
    try { step(dt); } finally { inStep = false; }
  };
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (performance.now() - ticked > 250) run(now);
  };
  const onTick = () => { ticked = performance.now(); run(ticked); };
  raf = requestAnimationFrame(loop);
  addEventListener('guide-frame', onTick);
  const onVisible = () => { last = performance.now(); pressing = false; };
  document.addEventListener('visibilitychange', onVisible);
  step(0.016);

  return {
    /** Cierra la ficha de lo nuevo (vuela al cuaderno) */
    dismiss,
    /** ¿Está enseñando una ficha? */
    showing: () => g.phase === 'show',
    /** En pausa (el cuaderno abierto: que no pique nada mientras lees) */
    hold(on: boolean) { held = on; pressing = false; },
    /** No hace caso a los clics un rato (mientras la mascota baila al completar el cuaderno) */
    block(sec: number) { blockUntil = performance.now() + sec * 1000; },
    stop() {
      cancelAnimationFrame(raf);
      removeEventListener('guide-frame', onTick);
      ro.disconnect();
      removeEventListener('pointerdown', onDown);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
      removeEventListener('blur', onUp);
      removeEventListener('pointermove', onMove);
      removeEventListener('keydown', onKey);
      removeEventListener('keyup', onKeyUp);
      document.removeEventListener('visibilitychange', onVisible);
      renderer.dispose(); cel.dispose();
    },
  };
}
