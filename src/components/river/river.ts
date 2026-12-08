// ─────────────────────────────────────────────────────────────
//  La playa (v3, la zona personal; por dentro aún se llama "river"): el
//  minijuego de pesca, en un lienzo.
//
//  · EL PAISAJE (un shader, en pixel art de colores planos sacados de los de la
//    playa, global.css → --river-*, sin dithering: Alex, con todo en puntos
//    quedaba recargado), visto desde la arena, en perspectiva: el cielo por
//    franjas con el sol, nubes que pasan y gaviotas; en el horizonte, un cabo y
//    un velero; el mar, oscuro a lo lejos y turquesa en la orilla, con las
//    crestas de las olas (más pequeñas cuanto más lejos) viniendo hacia aquí y
//    el brillo del sol; la espuma, que sube y baja por la arena mojada; y la
//    arena, con conchas y piedrecitas (en escritorio, una sombrilla y un cubo).
//    Encima, lo del juego: el sedal, el corcho, las ondas, las gotas y las
//    sombras de lo que nada debajo (más pequeñas cuanto más lejos; la raya, el
//    pulpo y el cangrejo, con su forma).
//  · LO QUE SALE DEL AGUA (models.ts): en 3D, en color y con dithering
//    (cel.ts). Salta del agua y se queda girando (lo que tiene cara o se ve
//    desde arriba se balancea de frente) mientras se lee su ficha; luego vuela
//    al cuaderno. La mascota y su caña, en puntos (como en toda la web).
//  · EL JUEGO: clic en el agua → la mascota lanza (el corcho sale de la punta
//    de su caña: evento 'guide-fish', que contesta dónde está la punta). Espera:
//    si es un pez, su sombra se acerca y mordisquea (el corcho cabecea); si es
//    un tesoro, algo brilla debajo. Cuando el corcho se hunde, ¡clic! Luego, a
//    tirones: el pez se pelea un rato (salpica, la caña se dobla) y se cansa;
//    entonces sale "¡Tira!" con un aro que se cierra: clic y lo acercas un
//    trozo (más tirones cuanto más lejos ha picado y más pesa). Tirar mientras
//    se pelea tensa el sedal: a la tercera, se rompe. Los tesoros no se pelean:
//    clic, clic… Con el teclado: Espacio.
//  · Píxeles de 2 px en escritorio y de 1 px en móvil (como la mascota). Se
//    pausa con la pestaña oculta. En modo calma: el agua va más despacio, nada
//    vuela (aparece y se funde) y hay más margen para picar y para tirar.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { addCatchLights, createCel } from './cel';
import { CAST_RELEASE, type FishState } from '../mascot/motion';
import { CATCHES, pickCatch, type CatchId } from './catalog';
import { buildCatch, disposeCatch, type CatchModel } from './models';
import { sfx } from '../../lib/sound';

export type LineKey = 'wait' | 'reel' | 'early' | 'missed' | 'rush' | 'snap' | 'escaped';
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
  /** el "!" cuando pica y el "¡Tira!" cuando se cansa (HTML, encima del lienzo: aquí solo se colocan) */
  bang: HTMLElement; cue: HTMLElement;
}

const NARROW = '(max-width: 720px)';
// ── Ajustes (segundos; las distancias, en px de pantalla) ──
const CAST = 0.62;             // el lanzamiento entero (el corcho sale en CAST_RELEASE)
const WAIT: [number, number] = [1.7, 4.4]; // hasta que pica
const BITE = 0.95;             // margen para hacer clic cuando se hunde el corcho (en calma, BITE_CALM)
const BITE_CALM = 1.6;
const PULL = 0.45;             // lo que dura un tirón (lo acerca un trozo)
const PULLS = 3, PULLS_W = 2;  // los tirones que hacen falta con lo que pica en el horizonte: PULLS + PULLS_W × lo que pesa
const REST_CALM = 1.6;         // en calma, el rato para tirar cuando se cansa, más largo
const STRAIN = 3;              // tirar mientras se pelea: a la tercera, se rompe el sedal (al tirar bien, vuelve a 0)
const GIVE_UP = 5;             // las veces que se cansa sin que tires: a la quinta, se suelta
const DEEP = 0.3;              // mar adentro (lo que queda más cerca del horizonte): ahí puede picar el siluro
const MAX_RIP = 8, MAX_DROP = 16, MAX_FISH = 4, LINE_N = 14;

const VERT = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FRAG = /* glsl */ `
  precision highp float;
  uniform vec2 uRes;
  uniform float uTime, uPix, uHz, uShore, uWash, uDim, uBobAir, uLineN, uLineHot, uNarrow;
  uniform vec3 uSky, uHaze, uSun, uDeep, uSea, uTurq, uDark, uSand, uWet, uFoam, uAccent, uInk;
  uniform vec4 uBob, uRing;
  uniform vec4 uFish[${MAX_FISH}];
  uniform float uFishA[${MAX_FISH}];
  uniform float uFishK[${MAX_FISH}];
  uniform vec4 uRip[${MAX_RIP}];
  uniform vec4 uDrop[${MAX_DROP}];
  uniform vec2 uLine[${LINE_N}];
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(float x) { float i = floor(x), f = fract(x); return mix(hash(vec2(i, 0.0)), hash(vec2(i + 1.0, 0.0)), f * f * (3.0 - 2.0 * f)); }
  float seg(vec2 p, vec2 a, vec2 b) { vec2 ab = b - a; float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 0.001), 0.0, 1.0); return length(p - a - ab * t); }
  // hasta dónde llega el agua por la arena: cada ola sube deprisa y baja despacio (no en todas partes a la vez)
  float foamY(float x) {
    float w = fract(uTime / 5.5 + 0.08 * sin(x * 0.004));
    float a = w < 0.3 ? sin(w / 0.3 * 1.5708) : 1.0 - smoothstep(0.3, 1.0, w);
    return uShore + uWash * a * (0.75 + 0.25 * sin(x * 0.006 + 1.3)) + 3.0 * sin(x * 0.021 + uTime * 0.8);
  }
  void main() {
    vec2 px = floor(gl_FragCoord.xy);
    vec2 c = vec2(px.x, uRes.y - 1.0 - px.y) * uPix; // en px de pantalla, desde arriba a la izquierda
    float H = uRes.y * uPix, W = uRes.x * uPix;
    bool nar = uNarrow > 0.5;
    float hz = uHz, sh = uShore - uHz;              // el horizonte y lo que mide el mar hasta la orilla
    vec2 sunC = vec2(W * (nar ? 0.8 : 0.62), hz * (nar ? 0.5 : 0.42));
    float sunR = nar ? 15.0 : 28.0;
    float fy = foamY(c.x);
    vec3 col;
    if (c.y < hz) {
      // ── el cielo: por franjas, más azul arriba y más claro en el horizonte ──
      col = mix(uSky, uHaze, floor(pow(c.y / hz, 1.5) * 6.0) / 5.0);
      // el sol, con su halo en escalones
      float sd = length(c - sunC);
      if (sd < sunR * 2.4) col = mix(col, uSun, 0.16);
      if (sd < sunR * 1.6) col = mix(col, uSun, 0.32);
      if (sd < sunR) col = sd < sunR * 0.55 ? mix(uSun, uFoam, 0.55) : uSun;
      // las nubes: bolas juntas con la base plana, que pasan despacio
      for (int i = 0; i < 4; i++) {
        float fi = float(i);
        float s = (nar ? 14.0 : 24.0) * (0.75 + 0.55 * hash(vec2(fi, 2.0)));
        float span = W + 8.0 * s;
        vec2 cc = vec2(mod(hash(vec2(fi, 5.0)) * span + uTime * (2.5 + 3.0 * hash(vec2(fi, 8.0))), span) - 4.0 * s, hz * (0.14 + 0.52 * hash(vec2(fi, 11.0))));
        vec2 d = c - cc;
        if (d.y > 0.42 * s) continue;
        bool inside = length(d - vec2(-1.3, 0.1) * s) < 0.7 * s || length(d - vec2(-0.4, -0.4) * s) < 0.95 * s
                   || length(d - vec2(0.6, -0.25) * s) < 0.85 * s || length(d - vec2(1.5, 0.15) * s) < 0.6 * s;
        if (inside) col = d.y > 0.1 * s ? mix(uFoam, uHaze, 0.5) : uFoam;
      }
      // el cabo, a lo lejos a la izquierda: dos tonos, con luz por arriba
      float hw = W * (nar ? 0.34 : 0.26), hx = W * 0.05;
      float hq = (c.x - hx) / hw, bump = 1.0 - hq * hq;
      if (bump > 0.0) {
        float top = hz - hz * (nar ? 0.08 : 0.09) * bump - 2.0 * uPix * noise(c.x / 9.0);
        if (c.y > top) col = c.y < top + 2.0 * uPix * (1.0 + bump) ? mix(uDeep, uHaze, 0.66) : mix(uDeep, uHaze, 0.48);
      }
      // gaviotas: una "v" que bate las alas
      for (int i = 0; i < 3; i++) {
        float fi = float(i);
        vec2 g = vec2(mod(hash(vec2(fi, 21.0)) * (W + 80.0) + uTime * (7.0 + 4.0 * fi), W + 80.0) - 40.0, hz * (0.2 + 0.45 * hash(vec2(fi, 23.0))) + sin(uTime * 0.7 + fi * 2.0) * 6.0);
        float w = nar ? 4.0 : 7.0, h = w * (0.15 + 0.5 * (0.5 + 0.5 * sin(uTime * (5.0 + fi) + fi)));
        if (min(seg(c, g, g + vec2(-w, -h)), seg(c, g, g + vec2(w, -h))) < 0.7 * uPix) col = mix(uDark, uSky, 0.3);
      }
    } else if (c.y < fy) {
      // ── el mar: por franjas que ondulan, oscuro a lo lejos y turquesa en la orilla ──
      float pp = clamp((c.y - hz) / sh, 0.0, 1.0);                 // 0 = el horizonte · 1 = la orilla
      float pw = pp + 0.015 * sin(c.x * 0.011 + uTime * 0.6 + pp * 9.0);
      col = pw < 0.2 ? uDeep : pw < 0.45 ? uSea : pw < 0.72 ? uTurq : mix(uTurq, uSand, 0.22);
      if (c.y - hz < 2.0 * uPix) col = mix(uHaze, uDeep, 0.35);    // la línea del horizonte
      // las crestas de las olas: rayitas claras que vienen hacia aquí, más pequeñas y juntas cuanto más lejos
      float z = 1.0 / (pp + 0.07);
      float rowF = z * 2.6 + uTime * 0.3, row = floor(rowF);
      float th = clamp(uPix * 1.1 / max((pp + 0.07) * (pp + 0.07) / 2.6 * sh, 0.01), 0.0, 0.5);
      float dashL = 14.0 + 110.0 * pp;
      float u = (c.x + hash(vec2(row, 3.0)) * 900.0 + sin(uTime * 0.5 + row) * 6.0) / dashL;
      if (fract(rowF) < th && hash(vec2(row, floor(u))) > 0.5 && fract(u) > 0.12 && fract(u) < 0.88) col = mix(col, uFoam, 0.25 + 0.45 * pp);
      // el brillo del sol en el agua: destellos (rayitas) que titilan bajo el sol, más juntos cerca del horizonte
      float gw = (nar ? 8.0 : 14.0) + 60.0 * pp;
      if (pp < 0.55 && abs(c.x - sunC.x) < gw * (0.5 + 0.5 * noise(c.y * 0.07 + uTime * 0.8))) {
        float h = hash(floor(c / vec2(6.0 * uPix, 2.0 * uPix)) + floor(uTime * 2.0) * 17.0);
        if (h > 0.9 + 0.06 * pp) col = mix(col, mix(uSun, uFoam, 0.5), 0.8);
      }
      // las sombras de lo que nada debajo (aplastadas por la perspectiva): un pez, la raya (un rombo con su cola) o
      // algo redondo con patas (el pulpo, el cangrejo)
      for (int i = 0; i < ${MAX_FISH}; i++) {
        float a = uFishA[i];
        if (a <= 0.01) continue;
        vec4 f = uFish[i];
        float sq = 0.45 + 0.4 * clamp((f.y - hz) / sh, 0.0, 1.0);
        vec2 d = (c - f.xy) / vec2(1.0, sq);
        float ca = cos(f.z), sa = sin(f.z);
        vec2 q = vec2(d.x * ca + d.y * sa, -d.x * sa + d.y * ca); // en su sentido: x hacia la cabeza
        float L = f.w, k = uFishK[i];
        bool on = false;
        if (k < 0.5) {
          q.y -= sin(uTime * 9.0 + q.x * 0.08) * L * 0.035 * clamp(-q.x / L, 0.0, 1.0); // la cola se mueve
          vec2 e = q / vec2(L * 0.5, L * 0.16);
          on = dot(e, e) < 1.0
            || (q.x < -0.4 * L && q.x > -0.68 * L && abs(q.y) < (-0.4 * L - q.x) * 0.75 + 0.02 * L);
        } else if (k < 1.5) {
          float wing = 0.5 * L * (1.0 + 0.12 * sin(uTime * 3.0));
          on = abs(q.x) / (0.32 * L) + abs(q.y) / wing < 1.0 || (q.x < -0.2 * L && q.x > -0.8 * L && abs(q.y) < max(0.025 * L, 0.6 * uPix));
        } else {
          on = length(q) < 0.24 * L * (1.0 + 0.3 * max(0.0, sin(atan(q.y, q.x) * 8.0 + uTime * 3.0)));
        }
        if (on) col = mix(col, uDark, a * 0.5);
      }
      // la espuma de la orilla: el borde, blanco; encima, a trocitos; y un velo claro
      float k = fy - c.y;
      if (k < 2.0 * uPix) col = uFoam;
      else if (k < 6.0 * uPix) { if (hash(floor(c / (2.0 * uPix)) + floor(uTime * 3.0) * 7.0) > 0.45) col = uFoam; }
      else if (k < 12.0 * uPix) col = mix(col, uFoam, 0.22);
    } else {
      // ── la arena: mojada donde llegan las olas (con brillo) y seca más abajo, con granitos ──
      float h = hash(floor(c / (2.0 * uPix)));
      if (c.y < uShore + uWash + 2.0 * uPix) col = mix(uWet, uHaze, 0.22);   // donde llegan las olas: brilla
      else if (c.y < uShore + uWash * 1.25 + 8.0 * uPix) col = uWet;
      else col = h > 0.86 ? mix(uSand, uWet, 0.55) : h < 0.05 ? mix(uSand, uFoam, 0.5) : uSand;
      if (c.y - fy < 2.0 * uPix) col = mix(col, uFoam, 0.5);       // donde acaba de llegar el agua
      // conchas y piedrecitas
      for (int i = 0; i < 6; i++) {
        float fi = float(i);
        vec2 o = vec2(hash(vec2(fi, 31.0)), 0.35 + 0.6 * hash(vec2(fi, 37.0)));
        vec2 sc = vec2(o.x * W, uShore + uWash * 1.4 + o.y * max(10.0, H - uShore - uWash * 1.4));
        float R = (nar ? 3.0 : 5.0) * (0.8 + 0.5 * hash(vec2(fi, 41.0)));
        vec2 d = c - sc;
        if (mod(fi, 2.0) < 0.5) { if (length(d * vec2(1.0, 1.4)) < R && d.y < 0.3 * R) col = d.x + d.y > 0.0 ? mix(uFoam, uAccent, 0.18) : mix(uFoam, uAccent, 0.4); }
        else if (length(d * vec2(1.0, 1.6)) < R * 0.7) col = mix(uWet, uDark, 0.35);
      }
      // la sombra de la sombrilla (escritorio)
      if (!nar && length((c - vec2(W * 0.1, H * 0.955)) / vec2(W * 0.07, H * 0.022)) < 1.0) col = mix(col, uDark, 0.18);
    }
    // el velero, en el horizonte (a lo lejos: pequeñito)
    {
      float s = nar ? 0.7 : 1.0;
      float bx = mod(W * 0.72 + uTime * 4.0, W + 60.0) - 30.0;
      vec2 d = (c - vec2(bx, hz)) / s;
      if (d.y > -3.0 && d.y < 0.5 && abs(d.x) < 7.0 + d.y * 0.8) col = mix(uDark, uHaze, 0.25);           // el casco
      if (d.y > -18.0 && d.y < -3.0 && d.x < 1.0 && d.x > -6.5 * (d.y + 18.0) / 15.0) col = uFoam;      // la vela
    }
    // la sombrilla (de rayas) y un cubo, en la arena (escritorio: en el móvil, ahí va la mascota)
    if (!nar) {
      vec2 base = vec2(W * 0.1, H * 0.965), top = vec2(W * 0.1 + 12.0, H * 0.965 - H * 0.21);
      float Ru = W * 0.075;
      if (seg(c, base, top) < 1.2 * uPix) col = mix(uFoam, uDark, 0.25);
      vec2 d = c - top;
      float sx = clamp(d.x / Ru, -1.0, 1.0);
      float edge = 0.06 * Ru * abs(sin((asin(sx) + 1.5708) * 3.0 / 1.5708 * 3.1416));
      if (d.y < edge + 0.02 * Ru && length(d / vec2(Ru, 0.42 * Ru)) < 1.0) {
        float panel = floor((asin(sx) / 1.5708 + 1.0) * 3.0);
        col = mod(panel, 2.0) < 0.5 ? uAccent : uFoam;
        if (d.x < -0.45 * Ru) col = mix(col, uDark, 0.18);
      }
      vec2 b = (c - vec2(W * 0.19, H * 0.94)) / 1.4;                  // el cubo
      float bw = 11.0 - b.y * 0.18;
      if (b.y > -9.0 && b.y < 9.0 && abs(b.x) < bw) col = b.y < -6.0 ? mix(uSun, uAccent, 0.55) : b.x > bw - 3.0 ? mix(uSun, uAccent, 0.5) : mix(uSun, uAccent, 0.3);
      if (abs(length(b - vec2(0.0, -9.0)) - 9.0) < 0.6 * uPix && b.y < -9.0) col = mix(uDark, uFoam, 0.3);
    }
    // las ondas en el agua (óvalos que se abren y se apagan; más aplastados cuanto más lejos)
    for (int i = 0; i < ${MAX_RIP}; i++) {
      vec4 r = uRip[i];
      if (r.w <= 0.0) continue;
      float rp = clamp((r.y - hz) / sh, 0.0, 1.0);
      float d = length((c - r.xy) * vec2(1.0, 1.0 / (0.3 + 0.25 * rp)));
      if (c.y > hz && c.y < fy && abs(d - r.z) < 1.6 * uPix) col = mix(col, uFoam, clamp(r.w, 0.0, 1.0) * 0.85);
    }
    // el sedal: de la punta de la caña al corcho (rojo un momento si tiras cuando no toca)
    for (int i = 0; i < ${LINE_N - 1}; i++) {
      if (float(i) >= uLineN - 1.0) break;
      if (seg(c, uLine[i], uLine[i + 1]) < 0.55 * uPix + 0.1) col = uLineHot > 0.5 ? uAccent : uFoam;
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
    // el aro de "¡tira!": se cierra alrededor del corcho mientras está cansado
    if (uRing.w > 0.0) {
      float d = length(c - uRing.xy);
      if (abs(d - uRing.z) < 1.0 * uPix) col = mix(col, uFoam, uRing.w);
      else if (abs(d - uRing.z + 1.8 * uPix) < 0.6 * uPix) col = mix(col, uDark, uRing.w * 0.45);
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

type Phase = 'arrive' | 'idle' | 'cast' | 'fly' | 'wait' | 'bite' | 'fight' | 'tired' | 'pull' | 'retrieve' | 'catch' | 'show' | 'store' | 'lost';
type Pt = { x: number; y: number };
/** Una sombra en el agua: kind 0 = un pez · 1 = la raya · 2 = algo redondo con patas (el pulpo, el cangrejo) */
type Shadow = { x: number; y: number; len: number; base: number; ang: number; vx: number; vy: number; wan: number; seed: number; alpha: number; flee: number; kind: number };

const cssColor = (name: string, fallback: string) => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  return new THREE.Color(v).convertLinearToSRGB();
};
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (k: number) => { const c = clamp(k, 0, 1); return c * c * (3 - 2 * c); };
const easeOut = (k: number) => 1 - (1 - clamp(k, 0, 1)) ** 3;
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
    uRes: { value: new THREE.Vector2(2, 2) }, uTime: { value: 0 }, uPix: { value: 2 }, uHz: { value: 200 }, uShore: { value: 600 }, uWash: { value: 30 },
    uDim: { value: 0 }, uBobAir: { value: 1 }, uLineN: { value: 0 }, uLineHot: { value: 0 }, uNarrow: { value: 0 },
    uSky: { value: cssColor('--river-sky', '#3a78e6') }, uHaze: { value: cssColor('--river-haze', '#a9d8f2') }, uSun: { value: cssColor('--river-sun', '#ffe9a8') },
    uDeep: { value: cssColor('--river-deep', '#1b4f9a') }, uSea: { value: cssColor('--river-sea', '#1f7fc0') }, uTurq: { value: cssColor('--river-light', '#2fb5b0') },
    uDark: { value: cssColor('--river-dark', '#0c2c52') }, uSand: { value: cssColor('--river-sand', '#f0d6a0') }, uWet: { value: cssColor('--river-wet', '#c9a66a') },
    uFoam: { value: cssColor('--paper', '#fbfaf7') }, uAccent: { value: cssColor('--river-float', '#ef5a3c') }, uInk: { value: cssColor('--river-dark', '#0c2c52') },
    uBob: { value: new THREE.Vector4(0, 0, 0, 0) }, uRing: { value: new THREE.Vector4(0, 0, 0, 0) },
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
  let W = 1, H = 1, PIX = 2, hz = 200, shore = 600;

  /** Lo cerca que está un punto del agua: 0 = en el horizonte · 1 = en la orilla */
  const persp = (y: number) => clamp((y - hz) / Math.max(1, shore - hz), 0, 1);
  /** Lo que mide algo en el agua según lo lejos que está (el corcho, las gotas, las ondas) */
  const near = (y: number) => 0.55 + 0.45 * persp(y);

  const resize = () => {
    PIX = narrow.matches ? 1 : 2;
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    const w = Math.max(2, Math.ceil(W / PIX)), h = Math.max(2, Math.ceil(H / PIX));
    renderer.setSize(w, h, false);
    cel.setSize(w, h);
    hz = Math.round(H * (narrow.matches ? 0.27 : 0.3));
    shore = Math.round(H * (narrow.matches ? 0.72 : 0.8));
    u.uRes.value.set(w, h); u.uPix.value = PIX; u.uNarrow.value = narrow.matches ? 1 : 0;
    u.uHz.value = hz; u.uShore.value = shore; u.uWash.value = Math.round(H * (narrow.matches ? 0.03 : 0.045));
    camera.right = W; camera.bottom = -H; camera.updateProjectionMatrix();
    if (g.phase === 'show') { const at = o.showAt?.(); if (at) g.show = at; } // la ficha se ha movido: el marco, con ella
    else if (g.phase !== 'arrive' && g.phase !== 'idle') reset(); // al cambiar de tamaño, vuelta a empezar
  };

  // ── El estado del juego ──
  const g = {
    phase: 'arrive' as Phase, t: 0, castT: -1,
    target: { x: 0, y: 0 } as Pt, from: { x: 0, y: 0 } as Pt, bob: { x: 0, y: 0 } as Pt, air: true, sub: 0, subTo: 0,
    id: null as CatchId | null, waitFor: 0, nibbles: [] as number[],
    // recogiendo: dónde picó, lo que falta (1 → 0), los tirones que hacen falta y los que llevas, hasta dónde lo acerca
    // el siguiente (rest), cuánto dura lo que hace ahora (span), y las veces que has tirado a destiempo y que no has tirado
    hook: { x: 0, y: 0 } as Pt, dist: 1, pulls: 1, pulled: 0, rest: 1, pullFrom: 1, span: 0, strain: 0, missed: 0,
    wig: Math.random() * 9, hot: 0, splashT: 0, tickT: 0,
    isNew: false, model: null as CatchModel | null, born: 0, show: { x: 0, y: 0, size: 100 }, flyFrom: { x: 0, y: 0 } as Pt,
  };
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
    shadows.push({ x: rnd(0.15, 0.85) * innerWidth, y: rnd(0.45, 0.7) * innerHeight, len: base, base, ang: 0, vx: 0, vy: 0, wan: Math.random() * 6, seed, alpha: 0.75, flee: 0, kind: i === 2 ? 1 : 0 });
  }
  /** La sombra de lo que va a picar (la última; con alfa 0 si no hay) */
  const biter: Shadow = { x: 0, y: 0, len: 90, base: 90, ang: 0, vx: 0, vy: 0, wan: 0, seed: 0.5, alpha: 0, flee: 0, kind: 0 };
  shadows.push(biter);
  const scareAll = (x: number, y: number, r = 220) => {
    for (const s of shadows) if (s !== biter && Math.hypot(s.x - x, s.y - y) < r) { s.flee = 1; s.wan = Math.atan2(s.y - y, s.x - x); }
  };

  // ── Dónde se puede lanzar y a dónde se acerca lo que pica ──
  const water = (p: Pt): Pt => {
    const x = clamp(p.x, W * 0.04, W * 0.96), y = clamp(p.y, hz + (shore - hz) * 0.1, shore - 24);
    const fig = document.querySelector('.g-figure')?.getBoundingClientRect();
    // ni encima de la mascota ni pegado a ella: se aparta hacia el agua
    if (fig && fig.width && x > fig.left - 30 && x < fig.right + 30 && y > fig.top - 40) return { x: Math.max(W * 0.04, fig.left - 60), y: Math.min(y, fig.top - 40) };
    return { x, y };
  };
  /** Donde acaba lo que recoges: en la orilla, junto a la espuma, bajo la punta de la caña */
  const landing = (): Pt => {
    const t = tip ?? fallbackTip();
    return { x: clamp(t.x - W * 0.05, W * 0.06, W * 0.94), y: shore - 12 };
  };
  const fallbackTip = (): Pt => {
    const r = document.querySelector('.g-figure')?.getBoundingClientRect();
    return r && r.width ? { x: r.left + r.width * 0.05, y: r.top + r.height * 0.1 } : { x: W * 0.7, y: H * 0.5 };
  };

  // ── Lanzar, picar y recoger a tirones ──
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
      Object.assign(biter, { x: g.bob.x + Math.cos(a) * d, y: clamp(g.bob.y + Math.sin(a) * d * 0.4, hz + 10, shore - 20), base, len: base * (0.3 + 0.7 * persp(g.bob.y)), alpha: 0, flee: 0, kind: g.id === 'ray' ? 1 : g.id === 'octopus' || g.id === 'crab' ? 2 : 0 });
    }
    go('wait');
    line('wait', true);
  };
  const scareBiter = () => { biter.flee = 1; biter.wan = Math.atan2(biter.y - g.bob.y, biter.x - g.bob.x); };
  const bite = () => {
    go('bite');
    g.subTo = 1;
    ripple(g.bob.x, g.bob.y, 55, 1.3); ripple(g.bob.x, g.bob.y, 30, 1);
    splash(g.bob.x, g.bob.y, 6, 0.6);
    sfx.bite();
  };
  /** ¡Enganchado! Cuántos tirones hacen falta: más cuanto más lejos ha picado y más pesa (cerca, uno) */
  const hook = () => {
    const def = CATCHES[g.id!];
    g.hook = { ...g.bob }; g.dist = 1; g.pulled = 0; g.rest = 1; g.strain = 0; g.missed = 0;
    g.pulls = Math.max(1, Math.round((1 - persp(g.hook.y)) * (PULLS + PULLS_W * def.weight)));
    line('reel', true);
    if (def.kind === 'fish') fight(); else tired();
  };
  /** Se pelea: salpica, tira hacia fuera y la caña se dobla. Al rato, se cansa */
  const fight = () => {
    const def = CATCHES[g.id!];
    go('fight');
    g.span = rnd(def.fight[0], def.fight[1]);
    g.splashT = 0;
    ripple(g.bob.x, g.bob.y, 50, 1);
  };
  /** Se cansa: el corcho se queda quieto, sale "¡Tira!" y un aro se cierra a su alrededor (el rato para tirar) */
  const tired = () => {
    const def = CATCHES[g.id!];
    go('tired');
    g.span = rnd(def.rest[0], def.rest[1]) * (reduced ? REST_CALM : 1);
  };
  /** ¡Tira!: lo acerca un trozo (con el último, sale del agua) */
  const pull = () => {
    g.pulled++;
    g.pullFrom = g.dist;
    g.rest = Math.max(0, 1 - g.pulled / g.pulls);
    g.strain = 0; g.missed = 0; g.tickT = 0;
    go('pull');
    sfx.swish();
  };
  /** Tirar mientras se pelea: el sedal se tensa (cruje y se pone rojo) y se lo lleva un poco. A la tercera, se rompe */
  const strain = () => {
    g.strain++;
    g.hot = 0.4;
    g.dist = Math.min(1, g.dist + 0.06);
    sfx.creak();
    splash(g.bob.x, g.bob.y, 4, 0.5);
    if (g.strain >= STRAIN) lost('snap'); else line('rush');
  };
  const retrieve = () => { go('retrieve'); g.from = { ...g.bob }; g.air = false; biter.flee = Math.max(biter.flee, 0.8); sfx.reel(); };
  const lost = (why: LineKey) => {
    line(why);
    if (why === 'snap') { // se rompe: el corcho se queda flotando y se va con las olas (lo de abajo, también)
      sfx.snap();
      scareBiter();
      go('lost');
    } else retrieve();
  };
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
    g.show = narrow.matches ? { x: W / 2, y: hz + (shore - hz) * 0.3 + size * 0.2, size } : { x: Math.min(W * 0.42, W - 520), y: H * 0.42, size };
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

  // ── Ratón, dedo y teclado: todo es un clic (o Espacio) ──
  const ptr: Pt & { on: boolean } = { x: -1, y: -1, on: false };
  const press = (at: Pt | null) => {
    if (performance.now() < blockUntil) return;
    switch (g.phase) {
      case 'idle': cast(at ?? { x: rnd(0.2, 0.6) * W, y: lerp(hz, shore, rnd(0.25, 0.6)) }); break;
      case 'fly': case 'wait': // ¡muy pronto! (si hay algo cerca, se asusta)
        if (g.phase === 'wait' && g.t > 0.25) { line('early'); scareBiter(); retrieve(); }
        break;
      case 'bite': hook(); break;
      case 'fight': strain(); break;
      case 'tired': pull(); break;
      case 'show': dismiss(); break;
    }
  };
  const onDown = (e: PointerEvent) => {
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true;
    if (e.button !== 0) return;
    const el = e.target as Element | null;
    if (el?.closest('a, button, dialog, .guide, [data-river-ui]')) return; // enlaces, botones, el cuaderno y la mascota van a lo suyo
    e.preventDefault();
    press({ x: e.clientX, y: e.clientY });
  };
  const onMove = (e: PointerEvent) => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true; };
  const typing = (e: KeyboardEvent) => { const t = e.target as Element | null; return !!t?.closest('a, button, input, textarea, dialog'); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== ' ' || typing(e)) return;
    e.preventDefault();
    if (e.repeat) return;
    press(ptr.on && ptr.y > hz ? { x: ptr.x, y: ptr.y } : null);
  };
  addEventListener('pointerdown', onDown);
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('keydown', onKey);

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
    else if (g.phase === 'fight') st.phase = 'fight';
    else if (g.phase === 'tired') st.phase = 'tired';
    else if (g.phase === 'pull') { st.phase = 'pull'; st.p = Math.min(1, g.t / PULL); st.reeling = true; }
    else if (g.phase === 'retrieve') { st.phase = 'reel'; st.reeling = true; }
    else if (g.phase === 'catch' || (g.phase === 'show' && g.t < 1.8)) st.phase = 'catch';
    else if (g.phase === 'lost') st.phase = 'lost';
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
      case 'fight': case 'tired': case 'pull': {
        if (!def) { reset(); break; }
        const fishy = def.kind === 'fish';
        if (g.phase === 'fight') { // se pelea: tira un poco hacia fuera, de lado a lado, salpicando
          g.wig += dt * 7;
          g.dist = Math.min(1, lerp(g.dist, g.rest + 0.05, Math.min(1, dt * 1.5)));
          if ((g.splashT -= dt) <= 0) { g.splashT = rnd(0.22, 0.45); splash(g.bob.x, g.bob.y, 3, 0.45); ripple(g.bob.x, g.bob.y, 36, 0.8); }
          g.sub = 0.5 + 0.35 * Math.abs(Math.sin(g.wig * 1.7));
          if (g.t >= g.span) tired();
        } else if (g.phase === 'tired') { // cansado: quieto, en su sitio (los tesoros esperan lo que haga falta)
          g.dist = lerp(g.dist, g.rest, Math.min(1, dt * 4));
          g.sub = 0.12;
          if (fishy && g.t >= g.span) {
            if (++g.missed >= GIVE_UP) { scareBiter(); lost('escaped'); } else fight();
          }
        } else { // el tirón: se acerca un trozo, dejando estela
          const k = Math.min(1, g.t / PULL);
          g.dist = lerp(g.pullFrom, g.rest, easeOut(k));
          g.sub = 0.3;
          if ((g.tickT -= dt) <= 0) { g.tickT = 0.06; sfx.reelTick(); if (k < 0.8) ripple(g.bob.x, g.bob.y, 22, 0.6); }
          if (k >= 1) { if (g.rest <= 0.001) landed(); else if (fishy) fight(); else tired(); }
        }
        if (g.phase !== 'fight' && g.phase !== 'tired' && g.phase !== 'pull') break; // ya ha salido (o se ha roto)
        const L = landing(), k = near(g.bob.y);
        const side = g.phase === 'fight' ? Math.sin(g.wig) * 26 * k : 0;
        g.bob = { x: lerp(L.x, g.hook.x, g.dist) + side, y: lerp(L.y, g.hook.y, g.dist) };
        if (fishy) { // la sombra, debajo del corcho y tirando hacia fuera
          const away = Math.atan2(g.hook.y - L.y, g.hook.x - L.x) + (g.phase === 'fight' ? Math.sin(g.wig * 1.3) * 0.6 : 0);
          biter.len = biter.base * (0.3 + 0.7 * persp(g.bob.y));
          Object.assign(biter, { x: g.bob.x + Math.cos(away) * biter.len * 0.35, y: g.bob.y + Math.sin(away) * biter.len * 0.2, ang: away, alpha: 0.85, flee: 0 });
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
      case 'lost': { // el corcho, suelto, se va con las olas y se apaga
        g.bob.x += dt * 30 * near(g.bob.y); g.sub = Math.max(0, g.sub - dt * 2);
        if (g.t > 1.1) go('idle');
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
    // al corcho y lo mordisquea
    const top = hz + (shore - hz) * 0.15, bot = shore - 30;
    for (const s of shadows) {
      if (s === biter) {
        if (g.phase === 'wait' && def?.kind === 'fish') {
          const dx = g.bob.x - s.x, dy = g.bob.y - s.y, dd = Math.hypot(dx, dy);
          const want = s.len * (g.t > g.waitFor - 0.6 || g.sub > 0.2 ? 0.45 : 0.75); // al mordisquear, más cerca
          const v = dd > want ? Math.min(90, (dd - want) * 1.5) : 0;
          s.ang = Math.atan2(dy, dx);
          s.x += Math.cos(s.ang) * v * dt; s.y += Math.sin(s.ang) * v * dt;
          s.alpha = Math.min(0.85, s.alpha + dt * 0.8);
        } else if (s.flee > 0 || (g.phase !== 'fight' && g.phase !== 'tired' && g.phase !== 'pull' && g.phase !== 'bite')) {
          s.x += Math.cos(s.wan) * 260 * dt; s.y += Math.sin(s.wan) * 80 * dt; s.ang = s.wan;
          s.alpha = Math.max(0, s.alpha - dt * 1.2); s.flee = Math.max(0, s.flee - dt);
        }
        continue;
      }
      s.wan += (Math.sin(time * 0.3 + s.seed * 40) * 0.5 + Math.sin(time * 0.7 + s.seed * 13) * 0.3) * dt;
      const k = 0.35 + 0.65 * persp(s.y);
      const sp = (s.flee > 0.05 ? 260 : 28 + 18 * s.seed) * (reduced ? 0.6 : 1) * k;
      let tx = Math.cos(s.wan) * sp, ty = Math.sin(s.wan) * sp * 0.4;
      if (s.x < 40) { tx += 80; s.wan = 0; } if (s.x > W - 40) { tx -= 80; s.wan = Math.PI; }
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
    if ((g.phase === 'wait' || g.phase === 'tired') && Math.random() < dt * 0.7) ripple(g.bob.x, g.bob.y, 16, 1.4, 4);
    // un tesoro: algo brilla bajo el corcho
    if (g.phase === 'wait' && def?.kind === 'treasure' && Math.random() < dt * 6 && !reduced) {
      if (drops.length >= MAX_DROP) drops.shift();
      const k = near(g.bob.y);
      drops.push({ x: g.bob.x + rnd(-14, 14) * k, y: g.bob.y + rnd(4, 14) * k, vx: 0, vy: 0, s: PIX > 1 ? 1.2 : 1, life: 0.25 });
    }

    // 5. El sedal: de la punta al corcho, colgando si está flojo y recto si tira
    const tp = tip ?? fallbackTip();
    pts.length = 0;
    let showLine = g.phase !== 'arrive' && g.phase !== 'catch' && g.phase !== 'show' && g.phase !== 'store' && g.phase !== 'lost';
    if (g.phase === 'idle' || (g.phase === 'cast' && g.castT >= 0)) { // en reposo, el corcho cuelga un poco por debajo de la punta
      const sw = reduced ? 0 : Math.sin(time * 1.8) * 4;
      g.bob = { x: tp.x + sw, y: tp.y + 26 }; g.air = true; g.sub = 0;
      if (!tip) showLine = false;
    }
    if (showLine) {
      const taut = g.phase === 'fight' || g.phase === 'pull' ? 1 : g.phase === 'tired' ? 0.55 : 0;
      const sag = taut ? (1 - taut) * 30 : g.air ? 4 : Math.min(90, Math.hypot(g.bob.x - tp.x, g.bob.y - tp.y) * 0.14);
      const end = { x: g.bob.x, y: g.bob.y - (g.air ? 0 : 1) };
      for (let i = 0; i < LINE_N; i++) {
        const k = i / (LINE_N - 1);
        pts.push({ x: lerp(tp.x, end.x, k), y: lerp(tp.y, end.y, k) + sag * 4 * k * (1 - k) });
      }
    }
    u.uLineN.value = pts.length;
    for (let i = 0; i < LINE_N; i++) { const p = pts[i]; if (p) lineU[i].set(p.x, p.y); }
    g.hot = Math.max(0, g.hot - dt);
    u.uLineHot.value = g.hot > 0 && Math.floor(time * 12) % 2 === 0 ? 1 : 0;

    // 6. Uniformes
    const bobOn = g.phase !== 'arrive' && g.phase !== 'catch' && g.phase !== 'show' && g.phase !== 'store' && (g.phase !== 'idle' || !!tip) && !(g.phase === 'lost' && g.t > 1);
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
    // el aro de "¡tira!": se cierra mientras está cansado (con los tesoros, que esperan, late)
    if (g.phase === 'tired' && def) {
      const k = def.kind === 'fish' ? Math.min(1, g.t / g.span) : (g.t % 1.1) / 1.1;
      u.uRing.value.set(g.bob.x, g.bob.y, lerp(44, bobR + 5, ease(k)) * near(g.bob.y), Math.min(1, g.t * 6));
    } else u.uRing.value.w = 0;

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
      if (!reduced) m.anim?.(time - g.born);
    }

    // 8. El "!" cuando pica y el "¡Tira!" cuando se cansa (HTML)
    const bangOn = g.phase === 'bite';
    o.bang.classList.toggle('on', bangOn);
    if (bangOn) o.bang.style.transform = `translate(${Math.round(g.bob.x)}px, ${Math.round(g.bob.y - 34)}px)`;
    const cueOn = g.phase === 'tired';
    o.cue.classList.toggle('on', cueOn);
    if (cueOn) o.cue.style.transform = `translate(${Math.round(clamp(g.bob.x, 60, W - 60))}px, ${Math.round(g.bob.y - 52 * near(g.bob.y) - 8)}px)`;

    // 9. Pintar: la playa y, encima, lo que sale del agua
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(bgScene, bgCam);
    if (m) cel.render(scene, camera, fx, false);
  };

  const ro = new ResizeObserver(resize);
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
  const onVisible = () => { last = performance.now(); };
  document.addEventListener('visibilitychange', onVisible);
  step(0.016);

  return {
    /** Cierra la ficha de lo nuevo (vuela al cuaderno) */
    dismiss,
    /** ¿Está enseñando una ficha? */
    showing: () => g.phase === 'show',
    /** En pausa (el cuaderno abierto: que no pique nada mientras lees) */
    hold(on: boolean) { held = on; },
    /** No hace caso a los clics un rato (mientras la mascota baila al completar el cuaderno) */
    block(sec: number) { blockUntil = performance.now() + sec * 1000; },
    stop() {
      cancelAnimationFrame(raf);
      removeEventListener('guide-frame', onTick);
      ro.disconnect();
      removeEventListener('pointerdown', onDown);
      removeEventListener('pointermove', onMove);
      removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisible);
      renderer.dispose(); cel.dispose();
    },
  };
}
