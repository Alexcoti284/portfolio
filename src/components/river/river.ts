// ─────────────────────────────────────────────────────────────
//  El río (v3, la zona personal): el minijuego de pesca, en un lienzo.
//
//  · EL PAISAJE (un shader, en pixel art de colores planos: cada cosa con dos o
//    tres tonos de los colores del río, global.css → --river-*, sin dithering;
//    Alex: con todo en puntos quedaba recargado): arriba la otra orilla, un
//    bosque de matas con luz desde arriba a la izquierda y su reflejo en el
//    agua; el agua, por franjas que ondulan, con la corriente en rayitas que se
//    mueven; nenúfares (uno con flor), dos piedras con espuma, cañas en la
//    esquina de abajo y hierba en la orilla de aquí. Encima, lo del juego: el
//    sedal, el corcho, las ondas, las gotas y las sombras de los peces
//    (algunas pasean; la que va a picar se acerca).
//  · LO QUE SALE DEL AGUA (models.ts): en 3D, en color y con su contorno
//    (cel.ts). Salta del agua, crece y se queda girando (lo que tiene cara se
//    balancea de frente) mientras se lee su ficha; luego vuela al cuaderno.
//    Lo que sí va en puntos es la mascota y su caña (como en toda la web).
//  · EL JUEGO: clic en el agua → la mascota lanza (el corcho sale de la punta
//    de su caña: evento 'guide-fish', que contesta dónde está la punta). Espera:
//    si es un pez, su sombra se acerca y mordisquea (el corcho cabecea); si es
//    un tesoro, algo brilla debajo. Cuando el corcho se hunde, ¡clic! Luego,
//    mantener pulsado recoge; si tira fuerte (la caña se dobla, la tensión
//    sube), hay que soltar o se rompe el sedal. Con el teclado: Espacio.
//  · Píxeles de 2 px en escritorio y de 1 px en móvil (como la mascota). Se
//    pausa con la pestaña oculta. En modo calma: el agua va más despacio, nada
//    vuela (aparece y se funde) y hay más margen para picar y recoger.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { addCatchLights, createCel } from './cel';
import { CAST_RELEASE, type FishState } from '../mascot/motion';
import { CATCHES, pickCatch, type CatchId } from './catalog';
import { buildCatch, disposeCatch, type CatchModel } from './models';
import { sfx } from '../../lib/sound';

export type LineKey = 'wait' | 'reel' | 'early' | 'missed' | 'snap' | 'escaped';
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
  /** el "!" cuando pica y el medidor de la tensión (HTML, encima del lienzo: aquí solo se colocan) */
  bang: HTMLElement; meter: HTMLElement;
}

const NARROW = '(max-width: 720px)';
// ── Ajustes (segundos; las distancias, en px de pantalla) ──
const CAST = 0.62;             // el lanzamiento entero (el corcho sale en CAST_RELEASE)
const WAIT: [number, number] = [1.7, 4.4]; // hasta que pica
const BITE = 0.95;             // margen para hacer clic cuando se hunde el corcho (en calma, BITE_CALM)
const BITE_CALM = 1.6;
const REEL = 0.24;             // lo que se recoge por segundo (de la distancia: 1 = donde picó), con peso 1 y sin tirones
const GRACE = 0.35;            // con la tensión al máximo, lo que aguanta el sedal (en calma, GRACE_CALM)
const GRACE_CALM = 0.6;
const ESCAPE = 1.3;            // si se aleja hasta aquí (sin recoger), se va
const MAX_RIP = 8, MAX_DROP = 16, MAX_FISH = 4, LINE_N = 14;

const VERT = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FRAG = /* glsl */ `
  precision highp float;
  uniform vec2 uRes;
  uniform float uTime, uPix, uBank, uDim, uBobAir, uLineN, uLineHot, uNarrow;
  uniform vec3 uDeep, uLight, uDark, uLeaf, uSand, uFoam, uAccent, uInk;
  uniform vec4 uBob;
  uniform vec4 uFish[${MAX_FISH}];
  uniform float uFishA[${MAX_FISH}];
  uniform vec4 uRip[${MAX_RIP}];
  uniform vec4 uDrop[${MAX_DROP}];
  uniform vec2 uLine[${LINE_N}];
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(float x) { float i = floor(x), f = fract(x); return mix(hash(vec2(i, 0.0)), hash(vec2(i + 1.0, 0.0)), f * f * (3.0 - 2.0 * f)); }
  // las matas de la otra orilla: bolas (una por celda, con su tamaño) con luz desde arriba a la izquierda. Devuelve la
  // luz (0 → 1) de la más cercana a la vista; -1 = un hueco entre matas
  float bush(vec2 c) {
    float C = 46.0, best = -1.0, top = -1.0;
    vec2 cell = floor(c / C);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 k = cell + vec2(float(i), float(j));
      vec2 o = (k + 0.25 + 0.5 * vec2(hash(k), hash(k + 7.3))) * C;
      float R = C * (0.62 + 0.3 * hash(k + 3.1));
      vec2 d = (c - o) / R;
      float q = dot(d, d);
      if (q >= 1.0) continue;
      float z = sqrt(1.0 - q);
      if (z + hash(k + 1.7) * 0.4 > top) {
        top = z + hash(k + 1.7) * 0.4;
        best = clamp(dot(vec3(d.x, d.y, z), normalize(vec3(-0.55, -0.65, 0.55))), 0.0, 1.0);
      }
    }
    return best;
  }
  void main() {
    vec2 px = floor(gl_FragCoord.xy);
    vec2 p = vec2(px.x, uRes.y - 1.0 - px.y);   // en puntos, desde arriba a la izquierda
    vec2 c = p * uPix;                          // en px de pantalla (los tamaños van en px)
    float H = uRes.y * uPix, W = uRes.x * uPix;
    float bank = uBank;                         // la orilla de enfrente (px)
    float shore = 12.0 + 6.0 * noise(c.x / 40.0);
    // los tonos: cada cosa, en dos o tres colores planos sacados de los del río
    vec3 leafLo = mix(uLeaf, uDark, 0.55), leafHi = mix(uLeaf, uFoam, 0.2);
    vec3 col;
    if (c.y < bank - shore) {                   // el bosque de la otra orilla
      float b = bush(c);
      float l = b < 0.0 ? -1.0 : b * (0.72 + 0.28 * smoothstep(0.0, bank, c.y)); // más oscuro arriba
      col = l < 0.0 ? uDark : l < 0.3 ? leafLo : l < 0.7 ? uLeaf : leafHi;
    } else if (c.y < bank) {                    // la orilla: arena con piedrecitas, mojada junto al agua
      float g = hash(floor(c / (2.0 * uPix)));
      col = g > 0.82 ? mix(uSand, uDark, 0.32) : g < 0.07 ? mix(uSand, uFoam, 0.35) : uSand;
      if (c.y > bank - 3.0 * uPix) col = mix(uSand, uDeep, 0.45);
    } else {                                    // el agua
      float depth = clamp((c.y - bank) / (H - bank), 0.0, 1.0);
      // por franjas que ondulan: más clara al fondo, junto a la otra orilla, y más honda hacia aquí
      float l = 0.5 - 0.26 * depth + 0.022 * sin(c.x * 0.005 + uTime * 0.5 + depth * 5.0);
      col = l > 0.43 ? mix(uDeep, uLight, 0.62) : l > 0.36 ? mix(uDeep, uLight, 0.36) : l > 0.29 ? mix(uDeep, uLight, 0.16) : uDeep;
      // el reflejo de los árboles, temblando, justo debajo de la orilla: se rompe en rayas al alejarse
      float rd = c.y - bank, RL = bank * 0.5;
      if (rd < RL) {
        float k = rd / RL;
        float wob = sin(c.y * 0.35 + uTime * 2.2) * 3.0 * k;
        float b = bush(vec2(c.x + wob, bank - shore - rd * 1.15));
        float gap = step(0.5 + 0.5 * sin(c.y * 0.9 - uTime * 1.5 + c.x * 0.01), k * 0.95);
        if (gap < 0.5) col = b < 0.0 ? mix(col, uDark, 0.6) : mix(col, b > 0.55 ? uLeaf : leafLo, 0.6);
      }
      // la corriente: rayitas claras que van hacia la derecha (más largas y rápidas cerca)
      float rowF = pow(depth, 0.75) * 34.0, row = floor(rowF), fr = fract(rowF);
      float dashL = 28.0 + 70.0 * depth;
      float u = (c.x - uTime * (14.0 + 30.0 * depth) + hash(vec2(row, 3.0)) * 900.0) / dashL;
      float on = step(0.6, hash(vec2(row, floor(u)))) * step(fr, 0.16 + 0.06 * depth) * step(0.12, fract(u)) * step(fract(u), 0.84);
      if (on > 0.5) col = hash(vec2(row, floor(u) + 0.5)) > 0.85 ? mix(uLight, uFoam, 0.5) : mix(col, uLight, 0.8);
      // las sombras de los peces (transparentes)
      for (int i = 0; i < ${MAX_FISH}; i++) {
        float a = uFishA[i];
        if (a <= 0.01) continue;
        vec4 f = uFish[i];
        vec2 d = c - f.xy;
        float ca = cos(f.z), sa = sin(f.z);
        vec2 q = vec2(d.x * ca + d.y * sa, -d.x * sa + d.y * ca); // en su sentido: x hacia la cabeza
        float L = f.w;
        q.y -= sin(uTime * 9.0 + q.x * 0.08) * L * 0.035 * clamp(-q.x / L, 0.0, 1.0); // la cola se mueve
        bool body = pow(q.x / (L * 0.5), 2.0) + pow(q.y / (L * 0.16), 2.0) < 1.0;
        bool tail = q.x < -0.4 * L && q.x > -0.68 * L && abs(q.y) < (-0.4 * L - q.x) * 0.75 + 0.02 * L;
        if (body || tail) col = mix(col, uDark, a * 0.62);
      }
      // nenúfares (uno con flor): óvalos con su muesca y su sombra en el agua, con luz desde arriba a la izquierda
      for (int i = 0; i < 5; i++) {
        float fi = float(i);
        vec2 o = vec2(i == 0 ? 0.12 : i == 1 ? 0.2 : i == 2 ? 0.55 : i == 3 ? 0.3 : 0.07, i == 0 ? 0.42 : i == 1 ? 0.5 : i == 2 ? 0.31 : i == 3 ? 0.66 : 0.6);
        if (uNarrow > 0.5) o = vec2(i == 0 ? 0.1 : i == 1 ? 0.28 : i == 2 ? 0.8 : i == 3 ? 0.62 : 0.86, i == 0 ? 0.3 : i == 1 ? 0.36 : i == 2 ? 0.24 : i == 3 ? 0.5 : 0.58);
        vec2 oc = vec2(o.x * W, bank + o.y * (H - bank) * 1.15 - (H - bank) * 0.1);
        oc.y += sin(uTime * 0.9 + fi * 2.0) * 1.5;
        float dd = clamp((oc.y - bank) / (H - bank), 0.0, 1.0);
        float R = (i == 1 ? 20.0 : i == 4 ? 16.0 : 30.0) * (0.6 + 0.7 * dd) * (uNarrow > 0.5 ? 0.8 : 1.0);
        vec2 d = (c - oc) / vec2(R, R * 0.42);
        float q = dot(d, d);
        float ang = atan(d.y, d.x);
        bool notch = abs(ang - (0.6 + fi)) < 0.32 && q > 0.04;
        vec2 sd = (c - oc - vec2(2.0, 3.0) * uPix) / vec2(R, R * 0.42);
        if ((q >= 1.0 || notch) && dot(sd, sd) < 1.0) col = mix(col, uDark, 0.35);
        if (q < 1.0 && !notch) {
          float lit = 0.55 - 0.35 * d.x - 0.45 * d.y;
          col = q > 0.78 ? leafLo : lit > 0.78 ? leafHi : lit > 0.3 ? uLeaf : mix(uLeaf, uDark, 0.3);
          if (i == 0) { // la flor
            vec2 fd = (c - oc - vec2(-R * 0.2, -R * 0.12)) / R;
            if (length(fd * vec2(1.0, 1.4)) < 0.2) col = length(fd) < 0.07 ? uAccent : fd.y > 0.04 ? mix(uFoam, uAccent, 0.18) : uFoam;
          }
        }
      }
      // dos piedras con espuma alrededor
      for (int i = 0; i < 2; i++) {
        vec2 o = i == 0 ? vec2(0.44, 0.52) : vec2(0.05, 0.84);
        if (uNarrow > 0.5) o = i == 0 ? vec2(0.7, 0.4) : vec2(0.06, 0.64);
        vec2 oc = vec2(o.x * W, bank + o.y * (H - bank));
        float R = (i == 0 ? 26.0 : 34.0) * (uNarrow > 0.5 ? 0.75 : 1.0);
        vec2 d = (c - oc) / vec2(R, R * 0.6);
        float q = length(d);
        if (q < 1.0 && d.y < 0.45) { float lit = 0.6 - 0.4 * d.x - 0.6 * d.y; col = lit > 0.95 ? mix(uSand, uFoam, 0.3) : lit > 0.42 ? uSand : mix(uSand, uDark, 0.45); }
        else if (abs(q - 1.12 - 0.05 * sin(uTime * 1.6 + float(i))) < 0.06 && d.y > -0.3) col = mix(col, uFoam, 0.85);
      }
    }
    // las ondas en el agua (óvalos que se abren y se apagan)
    for (int i = 0; i < ${MAX_RIP}; i++) {
      vec4 r = uRip[i];
      if (r.w <= 0.0) continue;
      float d = length((c - r.xy) * vec2(1.0, 2.3));
      if (abs(d - r.z) < 1.3 * uPix) col = mix(col, uFoam, clamp(r.w, 0.0, 1.0) * 0.85);
    }
    // las cañas de la esquina de abajo y la hierba de esta orilla
    for (int i = 0; i < 9; i++) {
      float fi = float(i);
      float x0 = (uNarrow > 0.5 ? 0.012 : 0.01) * W + fi * (uNarrow > 0.5 ? 7.0 : 13.0) + hash(vec2(fi, 9.0)) * 8.0;
      float hgt = H * (0.13 + 0.14 * hash(vec2(fi, 4.0))) * (uNarrow > 0.5 ? 0.8 : 1.0);
      float k = (H - c.y) / hgt;
      if (k < 0.0 || k > 1.0) continue;
      float sx = x0 + sin(uTime * 0.9 + fi * 1.3) * k * k * 10.0 + k * k * 18.0 * (hash(vec2(fi, 1.0)) - 0.3);
      float w = mix(1.6, 0.8, k) * uPix;
      if (abs(c.x - sx) < w) col = k > 0.55 ? uLeaf : leafLo;
      if (mod(fi, 3.0) < 0.5 && k > 0.62 && k < 0.82 && abs(c.x - sx) < 3.0 * uPix) col = c.x - sx < -0.5 * uPix ? mix(uSand, uDark, 0.3) : mix(uSand, uDark, 0.55); // las mazorcas
    }
    float grass = H - (10.0 + 10.0 * noise(c.x / 9.0) + 6.0 * noise(c.x / 31.0));
    if (c.y > grass) col = c.y - grass < 2.0 * uPix ? uLeaf : leafLo;
    // el sedal: de la punta de la caña al corcho
    for (int i = 0; i < ${LINE_N - 1}; i++) {
      if (float(i) >= uLineN - 1.0) break;
      vec2 a = uLine[i], b = uLine[i + 1], ab = b - a;
      float t = clamp(dot(c - a, ab) / max(dot(ab, ab), 0.001), 0.0, 1.0);
      if (length(c - a - ab * t) < 0.55 * uPix + 0.1) col = uLineHot > 0.5 ? uAccent : uFoam;
    }
    // el corcho: arriba del color de resalte, abajo claro, con borde de tinta y su palito; en el agua se le ve
    // solo lo de arriba (y se hunde: uBob.w)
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
    // detrás de la ficha de lo que acabas de pescar, el río se oscurece
    col = mix(col, uDark, uDim * 0.62);
    gl_FragColor = vec4(col, 1.0);
  }
`;

type Phase = 'arrive' | 'idle' | 'cast' | 'fly' | 'wait' | 'bite' | 'reel' | 'retrieve' | 'catch' | 'show' | 'store' | 'lost';
type Pt = { x: number; y: number };
type Shadow = { x: number; y: number; a: number; len: number; ang: number; vx: number; vy: number; wan: number; seed: number; alpha: number; flee: number };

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
    uRes: { value: new THREE.Vector2(2, 2) }, uTime: { value: 0 }, uPix: { value: 2 }, uBank: { value: 100 }, uDim: { value: 0 },
    uBobAir: { value: 1 }, uLineN: { value: 0 }, uLineHot: { value: 0 }, uNarrow: { value: 0 },
    uDeep: { value: cssColor('--river-deep', '#0c3a42') }, uLight: { value: cssColor('--river-light', '#2c7c78') },
    uDark: { value: cssColor('--river-dark', '#072523') }, uLeaf: { value: cssColor('--river-leaf', '#4f7f3e') },
    uSand: { value: cssColor('--river-sand', '#a99a6c') }, uFoam: { value: cssColor('--paper', '#fbfaf7') },
    uAccent: { value: cssColor('--river-float', '#f5cf4b') }, uInk: { value: cssColor('--river-dark', '#072523') },
    uBob: { value: new THREE.Vector4(0, 0, 0, 0) },
    uFish: { value: fishU }, uFishA: { value: new Array(MAX_FISH).fill(0) }, uRip: { value: rip }, uDrop: { value: drop }, uLine: { value: lineU },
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
  let W = 1, H = 1, PIX = 2, bank = 100;

  const resize = () => {
    PIX = narrow.matches ? 1 : 2;
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    const w = Math.max(2, Math.ceil(W / PIX)), h = Math.max(2, Math.ceil(H / PIX));
    renderer.setSize(w, h, false);
    cel.setSize(w, h);
    bank = Math.round(H * (narrow.matches ? 0.15 : 0.2));
    u.uRes.value.set(w, h); u.uPix.value = PIX; u.uBank.value = bank; u.uNarrow.value = narrow.matches ? 1 : 0;
    camera.right = W; camera.bottom = -H; camera.updateProjectionMatrix();
    if (g.phase === 'show') { const at = o.showAt?.(); if (at) g.show = at; } // la ficha se ha movido: el marco, con ella
    else if (g.phase !== 'arrive' && g.phase !== 'idle') reset(); // al cambiar de tamaño, vuelta a empezar
  };

  // ── El estado del juego ──
  const g = {
    phase: 'arrive' as Phase, t: 0, castT: -1,
    target: { x: 0, y: 0 } as Pt, from: { x: 0, y: 0 } as Pt, bob: { x: 0, y: 0 } as Pt, air: true, sub: 0, subTo: 0,
    id: null as CatchId | null, waitFor: 0, nibbles: [] as number[],
    hook: { x: 0, y: 0 } as Pt, dist: 1, tension: 0, over: 0, lungeT: 0, nextLunge: 0, holding: false, wig: Math.random() * 9,
    isNew: false, model: null as CatchModel | null, born: 0, show: { x: 0, y: 0, size: 100 }, flyFrom: { x: 0, y: 0 } as Pt,
  };
  let first = true, tip: Pt | null = null, lastTipT = 0;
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
    ripples.push({ x, y, r, v, a: 1, fade });
  };
  type Drop = { x: number; y: number; vx: number; vy: number; s: number; life: number };
  const drops: Drop[] = [];
  const splash = (x: number, y: number, n: number, power = 1) => {
    if (reduced) { ripple(x, y, 40, 1); return; }
    for (let i = 0; i < n; i++) {
      if (drops.length >= MAX_DROP) drops.shift();
      drops.push({ x: x + rnd(-8, 8), y, vx: rnd(-140, 140) * power, vy: -rnd(160, 340) * power, s: rnd(1, 2) * (PIX > 1 ? 1.4 : 1.2), life: 1 });
    }
  };
  const shadows: Shadow[] = [];
  const AMBIENT = narrow.matches ? 2 : 3;
  for (let i = 0; i < AMBIENT; i++) {
    const seed = Math.random();
    shadows.push({ x: rnd(0.15, 0.85) * innerWidth, y: rnd(0.35, 0.8) * innerHeight, a: 0, len: 70 + 40 * seed, ang: 0, vx: 0, vy: 0, wan: Math.random() * 6, seed, alpha: 0.75, flee: 0 });
  }
  /** La sombra del pez que va a picar (la última; con alfa 0 si no hay) */
  const biter: Shadow = { x: 0, y: 0, a: 0, len: 90, ang: 0, vx: 0, vy: 0, wan: 0, seed: 0.5, alpha: 0, flee: 0 };
  shadows.push(biter);
  const scareAll = (x: number, y: number, r = 220) => {
    for (const s of shadows) if (s !== biter && Math.hypot(s.x - x, s.y - y) < r) { s.flee = 1; s.wan = Math.atan2(s.y - y, s.x - x); }
  };

  // ── Dónde se puede lanzar y a dónde se recoge ──
  const water = (p: Pt): Pt => {
    const x = clamp(p.x, W * 0.05, W * 0.95), y = clamp(p.y, bank + 26, H * (narrow.matches ? 0.72 : 0.88));
    const fig = document.querySelector('.g-figure')?.getBoundingClientRect();
    // ni encima de la mascota ni pegado a ella: se aparta hacia el agua
    if (fig && fig.width && x > fig.left - 30 && x < fig.right + 30 && y > fig.top - 40) return { x: Math.max(W * 0.05, fig.left - 60), y: Math.min(y, fig.top - 40) };
    return { x, y };
  };
  /** Donde acaba lo que recoges: en el agua, bajo la punta de la caña */
  const landing = (): Pt => {
    const t = tip ?? fallbackTip();
    return { x: clamp(t.x - W * 0.04, W * 0.06, W * 0.94), y: clamp(narrow.matches ? H * 0.66 : H * 0.84, bank + 60, H - 30) };
  };
  const fallbackTip = (): Pt => {
    const r = document.querySelector('.g-figure')?.getBoundingClientRect();
    return r && r.width ? { x: r.left + r.width * 0.05, y: r.top + r.height * 0.1 } : { x: W * 0.7, y: H * 0.5 };
  };

  // ── Lanzar, picar, recoger ──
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
    // qué va a picar: lejos de la orilla (el tercio de arriba del agua) puede salir el siluro
    const deep = g.bob.y < bank + (H - bank) * 0.33;
    g.id = pickCatch(o.got(), deep);
    const def = CATCHES[g.id];
    g.waitFor = rnd(WAIT[0], WAIT[1]) * (def.deep ? 1.25 : 1);
    g.nibbles = def.kind === 'fish' ? Array.from({ length: Math.floor(rnd(0, 2.99)) }, () => rnd(0.9, g.waitFor - 0.4)).sort((a, b) => a - b) : [];
    if (def.kind === 'fish') { // su sombra llega de lejos, por un lado
      const a = rnd(0, Math.PI * 2), d = 200 + 60 * def.size;
      Object.assign(biter, { x: g.bob.x + Math.cos(a) * d, y: clamp(g.bob.y + Math.sin(a) * d * 0.5, bank + 20, H - 40), len: 80 * def.size * depthK(g.bob.y), alpha: 0, flee: 0 });
    }
    go('wait');
    line('wait', true);
  };
  const depthK = (y: number) => 0.65 + 0.55 * clamp((y - bank) / (H - bank), 0, 1); // más lejos, más pequeño
  const scareBiter = () => { biter.flee = 1; biter.wan = Math.atan2(biter.y - g.bob.y, biter.x - g.bob.x); };
  const bite = () => {
    go('bite');
    g.subTo = 1;
    ripple(g.bob.x, g.bob.y, 55, 1.3); ripple(g.bob.x, g.bob.y, 30, 1);
    splash(g.bob.x, g.bob.y, 6, 0.6);
    sfx.bite();
  };
  const hook = () => {
    const def = CATCHES[g.id!];
    go('reel');
    g.hook = { ...g.bob }; g.dist = 1; g.tension = 0.3; g.over = 0; g.holding = true;
    g.lungeT = 0; g.nextLunge = def.lunge ? rnd(0.4, 1.2) : 1e9;
    line('reel', true);
  };
  const retrieve = () => { go('retrieve'); g.from = { ...g.bob }; g.air = false; biter.flee = Math.max(biter.flee, 0.8); sfx.reel(); };
  const lost = (why: LineKey) => {
    line(why);
    if (why === 'snap') { // se rompe: el corcho se queda flotando y se va con la corriente (lo de abajo, también)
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
    g.show = narrow.matches ? { x: W / 2, y: bank + (H - bank) * 0.22 + size * 0.2, size } : { x: Math.min(W * 0.42, W - 520), y: H * 0.4, size };
    if (!narrow.matches) g.show.x = Math.max(g.show.x, size * 0.7 + 40);
    if (g.isNew) { const to = o.showAt?.(); if (to) g.show = to; } // lo nuevo, al marco de su ficha
    go('catch');
  };
  /** Cierra la ficha de lo nuevo: vuela al cuaderno */
  const dismiss = () => { if (g.phase === 'show') { go('store'); g.flyFrom = { x: g.show.x, y: g.show.y }; o.onDismiss?.(); } };
  const reset = () => {
    if (g.model) { g.model.root.removeFromParent(); disposeCatch(g.model); g.model = null; }
    biter.alpha = 0; g.sub = 0; g.air = true; g.holding = false;
    go('idle');
  };

  // ── Ratón, dedo y teclado ──
  const ptr: Pt & { on: boolean } = { x: -1, y: -1, on: false };
  const press = (at: Pt | null) => {
    switch (g.phase) {
      case 'idle': cast(at ?? { x: rnd(0.2, 0.6) * W, y: bank + (H - bank) * rnd(0.2, 0.5) }); break;
      case 'fly': case 'wait': // ¡muy pronto! (si hay algo cerca, se asusta)
        if (g.phase === 'wait' && g.t > 0.25) { line('early'); scareBiter(); retrieve(); }
        break;
      case 'bite': hook(); break;
      case 'reel': g.holding = true; break;
      case 'show': dismiss(); break;
    }
  };
  const letGo = () => { g.holding = false; };
  const onDown = (e: PointerEvent) => {
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true;
    if (e.button !== 0) return;
    const el = e.target as Element | null;
    if (el?.closest('a, button, dialog, .guide, [data-river-ui]')) return; // enlaces, botones, el cuaderno y la mascota van a lo suyo
    e.preventDefault();
    press({ x: e.clientX, y: e.clientY });
  };
  const onUp = () => letGo();
  const onMove = (e: PointerEvent) => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true; };
  const typing = (e: KeyboardEvent) => { const t = e.target as Element | null; return !!t?.closest('a, button, input, textarea, dialog'); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== ' ' || typing(e)) return;
    e.preventDefault();
    if (e.repeat) return;
    press(ptr.on && ptr.y > bank ? { x: ptr.x, y: ptr.y } : null);
  };
  const onKeyUp = (e: KeyboardEvent) => { if (e.key === ' ') letGo(); };
  const onBlur = () => letGo();
  addEventListener('pointerdown', onDown);
  addEventListener('pointerup', onUp);
  addEventListener('pointercancel', onUp);
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('keydown', onKey);
  addEventListener('keyup', onKeyUp);
  addEventListener('blur', onBlur);

  // ── Un fotograma ──
  let time = 0, tick = 0, creak = 0;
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
    else if (g.phase === 'reel') { st.phase = 'reel'; st.tension = g.tension; st.reeling = g.holding; }
    else if (g.phase === 'retrieve') { st.phase = 'reel'; st.tension = 0; st.reeling = true; }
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
      case 'reel': {
        if (!def) { reset(); break; }
        // los tirones: cada poco tira con fuerza un rato (los tesoros no)
        if (def.lunge > 0) {
          if (g.lungeT > 0) g.lungeT -= dt;
          else if ((g.nextLunge -= dt) <= 0) { g.lungeT = rnd(def.dur[0], def.dur[1]); g.nextLunge = g.lungeT + rnd(def.every[0], def.every[1]); ripple(g.bob.x, g.bob.y, 50, 1); splash(g.bob.x, g.bob.y, 3, 0.4); }
        }
        const F = def.pull + (g.lungeT > 0 ? def.lunge * (reduced ? 0.8 : 1) : 0);
        if (g.holding) {
          g.tension += (0.28 + F - g.tension) * Math.min(1, dt * 6);
          g.dist -= dt * REEL / def.weight * (1 - 0.6 * Math.min(1, F));
          if ((tick -= dt) <= 0) { tick = 0.09; sfx.reelTick(); }
        } else {
          g.tension += (F * 0.35 - g.tension) * Math.min(1, dt * 5);
          g.dist += dt * F * 0.1;
        }
        if (g.tension > 1) g.over += dt; else g.over = Math.max(0, g.over - dt * 2);
        if (g.tension > 0.82 && (creak -= dt) <= 0) { creak = 0.28; sfx.creak(); }
        g.wig += dt * (1.4 + 3 * F);
        const L = landing();
        const side = Math.sin(g.wig) * 60 * g.dist * (def.kind === 'fish' ? 1 : 0.3);
        g.bob = { x: lerp(L.x, g.hook.x, g.dist) + side, y: lerp(L.y, g.hook.y, g.dist) };
        g.sub = def.kind === 'fish' ? 0.55 + 0.45 * Math.min(1, F) : 0.4;
        if (def.kind === 'fish') { // la sombra, debajo del corcho y tirando hacia fuera
          const away = Math.atan2(g.hook.y - L.y, g.hook.x - L.x) + Math.sin(g.wig * 1.3) * 0.5;
          Object.assign(biter, { x: g.bob.x + Math.cos(away) * biter.len * 0.35, y: g.bob.y + Math.sin(away) * biter.len * 0.35, ang: away, alpha: 0.85, flee: 0 });
        }
        if (g.over > (reduced ? GRACE_CALM : GRACE)) lost('snap');
        else if (g.dist >= ESCAPE) { scareBiter(); lost('escaped'); }
        else if (g.dist <= 0) landed();
        break;
      }
      case 'retrieve': { // el corcho vuelve a la punta de la caña, dando saltitos por el agua
        const T = 0.5, k = Math.min(1, g.t / T), to = tip ?? fallbackTip();
        g.bob = { x: lerp(g.from.x, to.x, ease(k)), y: lerp(g.from.y, to.y, ease(k)) - (reduced ? 0 : Math.abs(Math.sin(k * Math.PI * 3)) * 10 * (1 - k)) };
        g.sub = 0; g.air = k > 0.6;
        if (k >= 1) go('idle');
        break;
      }
      case 'lost': { // el corcho, suelto, se va con la corriente y se apaga
        g.bob.x += dt * 40; g.sub = Math.max(0, g.sub - dt * 2);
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

    // 3. Las sombras: pasean, huyen del chapoteo; la que va a picar se acerca al corcho y lo mordisquea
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
          s.x += Math.cos(s.wan) * 260 * dt; s.y += Math.sin(s.wan) * 120 * dt; s.ang = s.wan;
          s.alpha = Math.max(0, s.alpha - dt * 1.2); s.flee = Math.max(0, s.flee - dt);
        }
        continue;
      }
      s.wan += (Math.sin(time * 0.3 + s.seed * 40) * 0.5 + Math.sin(time * 0.7 + s.seed * 13) * 0.3) * dt;
      const sp = (s.flee > 0.05 ? 260 : 28 + 18 * s.seed) * (reduced ? 0.6 : 1);
      let tx = Math.cos(s.wan) * sp, ty = Math.sin(s.wan) * sp * 0.5;
      const top = bank + 40, bot = H * (narrow.matches ? 0.62 : 0.82);
      if (s.x < 40) { tx += 80; s.wan = 0; } if (s.x > W - 40) { tx -= 80; s.wan = Math.PI; }
      if (s.y < top) { ty += 50; s.wan = Math.abs(s.wan); } if (s.y > bot) { ty -= 50; s.wan = -Math.abs(s.wan); }
      s.vx += (tx - s.vx) * Math.min(1, dt * 2); s.vy += (ty - s.vy) * Math.min(1, dt * 2);
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.ang = Math.atan2(s.vy, s.vx);
      s.flee = Math.max(0, s.flee - dt * 0.7);
      s.len = (70 + 40 * s.seed) * depthK(s.y);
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
    if ((g.phase === 'wait') && Math.random() < dt * 0.7) ripple(g.bob.x, g.bob.y, 16, 1.4, 4);
    // un tesoro: algo brilla bajo el corcho
    if (g.phase === 'wait' && def?.kind === 'treasure' && Math.random() < dt * 6 && !reduced) {
      if (drops.length >= MAX_DROP) drops.shift();
      drops.push({ x: g.bob.x + rnd(-14, 14), y: g.bob.y + rnd(4, 14), vx: 0, vy: 0, s: PIX > 1 ? 1.2 : 1, life: 0.25 });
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
      const sag = g.phase === 'reel' ? (1 - Math.min(1, g.tension * 1.4)) * 30 : g.air ? 4 : Math.min(90, Math.hypot(g.bob.x - tp.x, g.bob.y - tp.y) * 0.14);
      const top = { x: tp.x, y: tp.y }, end = { x: g.bob.x, y: g.bob.y - (g.air ? 0 : 1) };
      const n = LINE_N;
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1);
        pts.push({ x: lerp(top.x, end.x, k), y: lerp(top.y, end.y, k) + sag * 4 * k * (1 - k) });
      }
    }
    u.uLineN.value = pts.length;
    for (let i = 0; i < LINE_N; i++) { const p = pts[i]; if (p) lineU[i].set(p.x, p.y); }
    u.uLineHot.value = g.phase === 'reel' && g.tension > 0.85 && Math.floor(time * 10) % 2 === 0 ? 1 : 0;

    // 6. Uniformes
    const bobR = narrow.matches ? 7 : 8;
    const bobOn = g.phase !== 'arrive' && g.phase !== 'catch' && g.phase !== 'show' && g.phase !== 'store' && (g.phase !== 'idle' || !!tip) && !(g.phase === 'lost' && g.t > 1);
    u.uBob.value.set(g.bob.x, g.bob.y, bobOn ? bobR : 0, g.sub);
    u.uBobAir.value = g.air ? 1 : 0;
    shadows.forEach((s, i) => {
      if (i >= MAX_FISH) return;
      fishU[i].set(s.x, s.y, s.ang, s.len);
      (u.uFishA.value as number[])[i] = s.alpha * (g.phase === 'show' ? 0.3 : 1);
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
      // los peces se balancean de lado; lo que tiene cara (la rueda, la máscara…), de frente; lo demás da vueltas
      const yaw = reduced ? (m.face ? -0.3 : -0.5) : m.face ? Math.sin(spin * 0.8) * 0.6 - 0.15 : fishy ? Math.sin(spin * 0.8) * 0.9 - 0.3 : spin;
      m.root.rotation.set(m.face ? 0.12 : 0.25, yaw, fishy && !reduced ? Math.sin(time * 9) * 0.12 * (g.phase === 'catch' ? 1 : 0.3) : 0);
      if (m.tail && !reduced) m.tail.rotation.y = Math.sin(time * 14) * 0.45;
      if (!reduced) m.anim?.(time - g.born);
    }

    // 8. El "!" y el medidor de la tensión (HTML)
    const bangOn = g.phase === 'bite';
    o.bang.classList.toggle('on', bangOn);
    if (bangOn) o.bang.style.transform = `translate(${Math.round(g.bob.x)}px, ${Math.round(g.bob.y - 34)}px)`;
    const meterOn = g.phase === 'reel';
    o.meter.classList.toggle('on', meterOn);
    if (meterOn) {
      const mx = clamp(g.bob.x, 70, W - 70), my = clamp(g.bob.y - 40, bank + 20, H - 40);
      o.meter.style.transform = `translate(${Math.round(mx)}px, ${Math.round(my)}px)`;
      o.meter.style.setProperty('--t', Math.min(1, g.tension).toFixed(3));
      o.meter.classList.toggle('hot', g.tension > 0.85);
    }

    // 9. Pintar: el río y, encima, lo que sale del agua
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(bgScene, bgCam);
    if (m) cel.render(scene, camera, fx, false);
  };

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  // ── Bucle (en pausa con la pestaña oculta o con el cuaderno abierto: hold) ──
  let raf = 0, last = performance.now(), held = false;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!document.hidden && !held) step(dt);
  };
  raf = requestAnimationFrame(loop);
  const onVisible = () => { last = performance.now(); letGo(); };
  document.addEventListener('visibilitychange', onVisible);
  step(0.016);

  return {
    /** Cierra la ficha de lo nuevo (vuela al cuaderno) */
    dismiss,
    /** ¿Está enseñando una ficha? */
    showing: () => g.phase === 'show',
    /** En pausa (el cuaderno abierto: que no pique nada mientras lees) */
    hold(on: boolean) { held = on; if (on) letGo(); },
    stop() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      removeEventListener('pointerdown', onDown);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
      removeEventListener('pointermove', onMove);
      removeEventListener('keydown', onKey);
      removeEventListener('keyup', onKeyUp);
      removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisible);
      renderer.dispose(); cel.dispose();
    },
  };
}
