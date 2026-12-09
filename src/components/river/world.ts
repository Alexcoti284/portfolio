// ─────────────────────────────────────────────────────────────
//  El laguito (la zona personal; por dentro aún se llama "river"): LA ESCENA,
//  como la pesca de Wii Play (pedido por Alex, con el vídeo de referencia), pero
//  nuestra y TODA BLANCA, con puntos (dithering):
//    · vista en perspectiva, como si estuvieras de pie delante del laguito: un
//      óvalo con el borde de tinta gordo (más gordo por delante), la pared del
//      fondo por dentro y el agua, un poco más baja;
//    · arriba, el cielo: un degradado azul con nubes, a puntos (como en Wii
//      Play), por el que de vez en cuando pasan unos pájaros;
//    · el suelo, papel; detrás del agua, unos árboles redondos (con su sombra en
//      el suelo y su reflejo en el agua), unas matas de hierba y unas flores;
//      una rana en su nenúfar, dos mariposas y una libélula;
//    · en el agua (un shader): puntos azules, en tres escalones de hondura (la
//      orilla clara, en medio y lo más hondo, oscuro), con brillos, nenúfares y
//      el reflejo de los árboles y del cielo; encima, las sombras de lo que nada
//      (más oscuras y nítidas cerca de la superficie, más claras y borrosas en lo
//      hondo), los alevines, las ondas, la estela y la sombra del corcho, que es
//      donde apuntas.
//  Cada punto es papel o la tinta de lo que hay (2 px en escritorio y 1 px en
//  móvil: el lienzo ya va a esa resolución), con la matriz de Bayer 4×4 de la
//  mascota. Lo que está encima del suelo (árboles, hierba, flores, el corcho y
//  las gotas) se pinta aparte y se le pone un contorno de tinta de un punto.
//  Las coordenadas del juego (river.ts) son las del suelo: (x, z), con +z hacia
//  ti; el agua está en y = WATER.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';

export type V2 = { x: number; z: number };

/** La altura del agua (el laguito está un poco hundido: se ve la pared de dentro, al fondo) */
export const WATER = -0.05;
export const MAX_FISH = 12, MAX_MINNOW = 8, MAX_RIP = 16, MAX_TREE = 8, MAX_DROP = 28, MAX_PAD = 4, MAX_BIRD = 3;
/** Los tres niveles del fondo (de lo hondo: 0 = el borde · 1 = en medio): dónde empieza "en medio" y dónde "lo más
 *  hondo" (se ven en el agua; cada pez anda por el suyo: river.ts → HOME, y su ficha de la pecera lo dice) */
export const DEPTH = [0.28, 0.6] as const;
const N_LINE = 18;

/** El borde del laguito: un óvalo con ondas (el mismo en el shader) */
export const wob = (a: number) => 0.045 * Math.sin(3 * a + 1.1) + 0.03 * Math.sin(5 * a + 2.3) + 0.015 * Math.sin(9 * a + 0.4);

const css = (name: string, fallback: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
/** Un color de CSS tal cual (los shaders lo escriben sin convertir) */
const srgb = (hex: string) => new THREE.Color(hex).convertLinearToSRGB();
const v4s = (n: number) => Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 0));

const COMMON = /* glsl */ `
  float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
  float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float wob(float a) { return 0.045 * sin(3.0 * a + 1.1) + 0.03 * sin(5.0 * a + 2.3) + 0.015 * sin(9.0 * a + 0.4); }
  float seg(vec2 p, vec2 a, vec2 b) { vec2 ab = b - a; float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0); return length(p - a - ab * t); }
`;
const VERT_W = /* glsl */ `
  varying vec3 vW;
  void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;
/** Lo que hay desde el borde hacia dentro (unidades del suelo; fuera, negativo) */
const EDGE = /* glsl */ `
  uniform vec2 uPond;
  float edge(vec2 p) { vec2 q = p / uPond; float r = length(q); return (1.0 + wob(atan(q.y, q.x)) - r) * length(p) / max(r, 1e-3); }
`;

// ── El suelo: papel, con el cielo arriba (como en Wii Play: un degradado azul con nubes, a puntos), la sombra de los
//    árboles, el borde de tinta del laguito y la sombra del corcho. Y, por el cielo, de vez en cuando, unos pájaros ──
const GROUND = /* glsl */ `
  uniform vec3 uPaper, uInk, uShade, uSky, uSky2;
  uniform vec4 uTrees[${MAX_TREE}];
  uniform vec4 uCursor;
  uniform vec4 uBirds[${MAX_BIRD}]; // x, y (en partes de la pantalla), el aleteo, lo grande (en puntos)
  uniform float uRim, uTime, uBand;
  uniform vec2 uRes;
  varying vec3 vW;
  ${COMMON}
  ${EDGE}
  void main() {
    vec2 p = vW.xz;
    float th = bayer4(gl_FragCoord.xy);
    vec3 col = uPaper;
    // el cielo: arriba, azul (más oscuro arriba del todo), que se va aclarando hacia abajo hasta el papel, con nubes
    // alargadas que pasan despacio (en la pantalla: como si miraras el laguito desde arriba y, al fondo, el cielo)
    vec2 sc = gl_FragCoord.xy / uRes;
    float k = smoothstep(1.0 - uBand * (1.0 + 0.12 * (vnoise(vec2(sc.x * 5.0 + 3.0, 1.0)) - 0.5)), 1.0, sc.y);
    if (k > 0.0) {
      vec2 cp = vec2(sc.x * uRes.x / uRes.y + uTime * 0.006, sc.y);
      float cl = vnoise(cp * vec2(2.6, 9.0) + vec2(0.0, 3.1)) * 0.62 + vnoise(cp * vec2(6.0, 22.0) + vec2(4.2, 0.0)) * 0.38;
      float cloud = smoothstep(0.52, 0.72, cl) * smoothstep(0.08, 0.4, k);
      float sky = max(0.0, pow(k, 1.6) * 1.0 - 0.05) * (1.0 - 0.85 * cloud);
      if (th < sky) col = th < sky * k * k * 0.55 ? uSky2 : uSky;
    }
    // los pájaros: una "v" que aletea (dos rayitas de tinta)
    for (int i = 0; i < ${MAX_BIRD}; i++) {
      vec4 b = uBirds[i];
      if (b.w <= 0.0) continue;
      vec2 q = gl_FragCoord.xy - b.xy * uRes;
      if (abs(q.x) > b.w * 1.4 || abs(q.y) > b.w) continue;
      float f = sin(b.z) * 0.55;
      float d = min(seg(q, vec2(0.0), vec2(-b.w, b.w * (0.35 + f))), seg(q, vec2(0.0), vec2(b.w, b.w * (0.35 + f))));
      if (d < 0.7) col = uInk;
    }
    // la sombra de los árboles: a la derecha y hacia ti (la luz viene de arriba a la izquierda, del fondo)
    for (int i = 0; i < ${MAX_TREE}; i++) {
      vec4 t = uTrees[i];
      if (t.z <= 0.0) continue;
      vec2 o = (p - t.xy - vec2(0.5, 0.16) * t.z) / (t.z * vec2(1.3, 0.62));
      float k = 1.0 - dot(o, o);
      if (k > 0.0 && th < (k > 0.25 ? 0.34 : 0.17)) col = uShade;
    }
    // el borde del laguito: una línea de tinta gorda (más gorda por delante, como dibujada a mano)
    float e = edge(p);
    float w = uRim * (1.0 + 0.9 * clamp(p.y / uPond.y, 0.0, 1.0)) * (0.85 + 0.3 * vnoise(p * 9.0));
    if (e > -w) col = uInk;
    // la sombra del corcho (donde apuntas), si está encima de la hierba
    if (uCursor.w > 0.0) {
      vec2 o = (p - uCursor.xy) / (uCursor.z * vec2(1.0, 0.62));
      if (dot(o, o) < 1.0 && th < (0.85 - 0.45 * dot(o, o)) * uCursor.w) col = uShade;
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;
// ── La pared de dentro (solo se ve la del fondo): puntitos claros, más hacia el agua ──
const WALL = /* glsl */ `
  uniform vec3 uPaper, uWater;
  uniform float uTop;
  varying vec3 vW;
  ${COMMON}
  void main() {
    float k = clamp(vW.y / uTop, 0.0, 1.0); // 0 = el agua · 1 = arriba
    gl_FragColor = vec4(bayer4(gl_FragCoord.xy) < mix(0.42, 0.12, k) ? uWater : uPaper, 1.0);
  }
`;
// ── El agua ──
const WATER_FRAG = /* glsl */ `
  uniform vec3 uPaper, uInk, uWater, uDeep, uShade, uFloat, uShallow, uAbyss, uPad, uPadDark, uStone;
  uniform float uTime, uCalm;
  uniform vec2 uDepth;               // dónde empiezan (de lo hondo: 0 = el borde · 1 = en medio) el segundo y el tercer nivel
  uniform vec4 uPads[${MAX_PAD}];    // los nenúfares: x, z, radio, giro (hacia dónde va el corte)
  uniform vec4 uFish[${MAX_FISH}];   // x, z, ángulo (hacia la cabeza), largo
  uniform vec4 uFishB[${MAX_FISH}];  // alfa, hondo (0 = arriba · 1 = al fondo), forma, fase de la cola
  uniform float uFishW[${MAX_FISH}]; // lo que se mueve la cola (con la velocidad)
  uniform vec4 uMin[${MAX_MINNOW}];  // los alevines: x, z, ángulo, alfa
  uniform vec4 uRip[${MAX_RIP}];     // ondas: x, z, radio, alfa
  uniform vec4 uRefl[${MAX_TREE}];   // el reflejo de cada árbol: x, z, radio, alto
  uniform vec4 uCursor;              // la sombra del corcho: x, z, radio, alfa
  uniform vec4 uBob;                 // el corcho en el agua: x, z, el aro, hundido (0 → 1)
  uniform vec4 uWake;                // la estela (cuando sale corriendo): x, z, ángulo, fuerza
  uniform vec4 uSpark;               // un destello (lo que celebra): x, z, radio, alfa
  varying vec3 vW;
  ${COMMON}
  ${EDGE}
  // lo de dentro de un óvalo: 1 en el centro, 0 en el borde y negativo fuera
  float ell(vec2 p, vec2 c, vec2 r) { return 1.0 - length((p - c) / r); }
  float ellR(vec2 p, vec2 c, vec2 r, float a) { vec2 d = p - c; float s = sin(a), co = cos(a); return 1.0 - length(vec2(d.x * co + d.y * s, -d.x * s + d.y * co) / r); }
  // la silueta de cada cosa vista desde arriba (q: x hacia la cabeza, y de lado; L = el largo). Lo de dentro: > 0
  float shape(vec2 q, float L, float kind, float ph, float amp) {
    float s = -1.0;
    if (kind < 1.5) { // un pez (0, rechoncho) o alargado (1)
      float wd = kind < 0.5 ? 0.15 : 0.1;
      q.y -= sin(ph + q.x / L * 2.6) * L * amp * clamp(0.35 - q.x / L, 0.0, 1.0); // la cola (y el cuerpo, un poco)
      s = ell(q, vec2(0.04 * L, 0.0), vec2(0.43 * L, wd * L));
      s = max(s, ellR(q, vec2(-0.47 * L, 0.055 * L), vec2(0.1 * L, 0.045 * L), 0.55)); // la cola, en dos
      s = max(s, ellR(q, vec2(-0.47 * L, -0.055 * L), vec2(0.1 * L, 0.045 * L), -0.55));
      s = max(s, ellR(q, vec2(0.16 * L, (wd + 0.03) * L), vec2(0.07 * L, 0.035 * L), -0.6)); // las aletas del pecho
      s = max(s, ellR(q, vec2(0.16 * L, -(wd + 0.03) * L), vec2(0.07 * L, 0.035 * L), 0.6));
    } else if (kind < 2.5) { // una anguila: una cinta que ondula entera
      float x = q.x / L;
      float c = sin(ph * 0.8 - x * 7.0) * L * (0.05 + 0.08 * clamp(0.5 - x, 0.0, 1.0)) * (0.5 + amp * 4.0);
      float w = 0.05 * L * clamp((0.5 - abs(x)) * 4.0, 0.0, 1.0) * (x > 0.35 ? 1.1 : 1.0);
      s = abs(x) < 0.5 ? 1.0 - abs(q.y - c) / max(w, 1e-4) : -1.0;
    } else if (kind < 3.5) { // un cangrejo de río: el caparazón, la cola en abanico y las pinzas delante
      s = ell(q, vec2(0.1 * L, 0.0), vec2(0.17 * L, 0.1 * L));
      s = max(s, ell(q, vec2(-0.16 * L, 0.0), vec2(0.17 * L, 0.075 * L)));
      s = max(s, ell(q, vec2(-0.37 * L, 0.0), vec2(0.06 * L, 0.12 * L)));
      float open = 0.25 + 0.2 * sin(ph * 0.5);
      for (int i = 0; i < 2; i++) {
        float sd = i == 0 ? 1.0 : -1.0;
        s = max(s, ellR(q, vec2(0.3 * L, sd * 0.11 * L), vec2(0.1 * L, 0.035 * L), -sd * 0.5));
        s = max(s, ellR(q, vec2(0.43 * L, sd * 0.13 * L), vec2(0.11 * L, 0.06 * L), sd * open));
      }
    } else if (kind < 4.5) { // el siluro: la cabeza ancha y plana, el cuerpo que se estrecha y los bigotes
      q.y -= sin(ph + q.x / L * 3.0) * L * amp * clamp(0.2 - q.x / L, 0.0, 1.0);
      s = ell(q, vec2(0.28 * L, 0.0), vec2(0.2 * L, 0.16 * L));
      s = max(s, ell(q, vec2(-0.05 * L, 0.0), vec2(0.45 * L, 0.12 * L)));
      for (int i = 0; i < 2; i++) {
        float sd = i == 0 ? 1.0 : -1.0;
        float d = min(seg(q, vec2(0.44 * L, sd * 0.06 * L), vec2(0.56 * L, sd * 0.2 * L)), seg(q, vec2(0.56 * L, sd * 0.2 * L), vec2(0.5 * L, sd * 0.32 * L)));
        s = max(s, 1.0 - d / (0.016 * L));
      }
    } else if (kind < 5.5) { // el esturión: largo, el morro en punta y las aletas del pecho grandes
      q.y -= sin(ph + q.x / L * 2.4) * L * amp * clamp(0.3 - q.x / L, 0.0, 1.0);
      s = ell(q, vec2(0.0, 0.0), vec2(0.46 * L, 0.095 * L));
      s = max(s, ell(q, vec2(0.42 * L, 0.0), vec2(0.13 * L, 0.035 * L)));
      s = max(s, ellR(q, vec2(0.2 * L, 0.12 * L), vec2(0.08 * L, 0.04 * L), -0.7));
      s = max(s, ellR(q, vec2(0.2 * L, -0.12 * L), vec2(0.08 * L, 0.04 * L), 0.7));
      s = max(s, ellR(q, vec2(-0.5 * L, 0.04 * L), vec2(0.1 * L, 0.035 * L), 0.5));
    } else { // un tesoro: algo quieto en el fondo (una caja redondeada)
      vec2 r = abs(q) - vec2(0.13, 0.07) * L;
      s = -(length(max(r, 0.0)) + min(max(r.x, r.y), 0.0) - 0.05 * L) / (0.06 * L);
    }
    return s;
  }
  void main() {
    vec2 p = vW.xz;
    float th = bayer4(gl_FragCoord.xy), t = uTime;
    float e = edge(p);
    // lo hondo (0 = en el borde · 1 = en medio), con el fondo un poco irregular
    vec2 qn = p / uPond;
    float dn = 1.0 - length(qn) / (1.0 + wob(atan(qn.y, qn.x))) + 0.08 * (vnoise(p * 2.1 + 1.7) - 0.5);
    // el fondo, en tres niveles (como escalones; pedido por Alex: que se note lo hondo): la orilla, poco honda y clara
    // (se ve el fondo, con alguna piedrecita), en medio y lo más hondo, oscuro. Entre uno y otro, el escalón: una
    // línea de puntos más densa. Por encima, el reflejo del cielo: nubes que pasan despacio
    float s1 = smoothstep(uDepth.x - 0.03, uDepth.x + 0.03, dn), s2 = smoothstep(uDepth.y - 0.035, uDepth.y + 0.035, dn);
    float step1 = 1.0 - smoothstep(0.0, 0.016, abs(dn - uDepth.x)), step2 = 1.0 - smoothstep(0.0, 0.018, abs(dn - uDepth.y));
    float d = mix(0.34, mix(0.5, 0.66, s2), s1) + 0.2 * smoothstep(0.05, 0.0, e) + 0.3 * max(step1, step2)
            + 0.07 * (vnoise(p * 1.6 + vec2(t * 0.04, t * 0.015)) - 0.5);
    // el reflejo de los árboles (al fondo): manchas más oscuras
    float refl = 0.0;
    for (int i = 0; i < ${MAX_TREE}; i++) {
      vec4 r = uRefl[i];
      if (r.z <= 0.0) continue;
      vec2 o = (p - r.xy) / vec2(r.z, r.w);
      float an = atan(o.y, o.x);
      float k = 1.0 - length(o) / (1.0 + 0.1 * sin(an * 6.0 + r.x * 9.0) + 0.04 * sin(t * 1.3 + p.x * 20.0));
      if (k > 0.0) refl = max(refl, 0.16 + 0.1 * smoothstep(0.0, 0.4, k));
    }
    d += refl;
    // el color de cada punto: el del nivel (en la frontera, mezclados a puntos, con otra matriz para no repetir)
    float th2 = bayer4(gl_FragCoord.xy + vec2(2.0, 1.0));
    vec3 ink = th2 < s2 ? uAbyss : th2 < s1 ? uWater : uShallow;
    if (max(step1, step2) > 0.5) ink = step2 > 0.5 ? uAbyss : uWater;
    vec3 col = th < d ? ink : uPaper;
    // las piedrecitas del fondo de la orilla (donde no cubre)
    if (s1 < 0.5 && e > 0.03) {
      vec2 sc = p * 34.0, ci = floor(sc);
      float hs = hash(ci);
      if (hs > 0.86 && length(fract(sc) - 0.5 - (vec2(hash(ci + 3.1), hash(ci + 7.7)) - 0.5) * 0.4) < 0.12 + 0.1 * hash(ci + 1.3)) col = th < 0.7 ? uStone : uPaper;
    }
    // brillos: rayitas de papel que aparecen y se van
    {
      vec2 gs = vec2(0.17, 0.05), gc = floor(p / gs);
      float gt = floor(t * 0.8 + hash(gc) * 9.0);
      vec2 go = p - (gc + 0.5) * gs;
      if (e > 0.06 && hash(gc + gt * 3.1) > 0.93 && abs(go.y) < 0.004 && abs(go.x) < gs.x * (0.15 + 0.2 * hash(gc + gt))) col = uPaper;
    }
    // la estela de lo que sale corriendo: una V de espuma detrás de donde entra el sedal
    if (uWake.w > 0.0) {
      vec2 o = p - uWake.xy;
      float ca = cos(uWake.z), sa = sin(uWake.z);
      vec2 q = vec2(o.x * ca + o.y * sa, -o.x * sa + o.y * ca); // x hacia donde va
      float back = -q.x;
      if (back > 0.0 && back < 0.5 * uWake.w) {
        float arm = abs(abs(q.y) - back * 0.45);
        if (arm < 0.008 && hash(floor(p * 140.0) + floor(t * 12.0)) > 0.25) col = uPaper;
      }
      if (length(o) < 0.03 && th < 0.8) col = uPaper;
    }
    // las sombras de lo que nada: cerca de la superficie, oscuras y nítidas; en lo hondo, más claras y borrosas
    for (int i = 0; i < ${MAX_FISH}; i++) {
      vec4 b = uFishB[i];
      if (b.x <= 0.01) continue;
      vec4 f = uFish[i];
      vec2 dv = p - f.xy;
      if (abs(dv.x) > f.w * 0.75 || abs(dv.y) > f.w * 0.75) continue;
      float ca = cos(f.z), sa = sin(f.z);
      vec2 q = vec2(dv.x * ca + dv.y * sa, -dv.x * sa + dv.y * ca);
      float deep = b.y, L = f.w * (1.0 + 0.1 * deep);
      float s = shape(q, L, b.z, b.w, uFishW[i]);
      float soft = 0.04 + 0.3 * deep;
      float k = smoothstep(0.0, soft, s) * b.x;
      if (b.z > 5.5) { // los tesoros: en el fondo, con una estrellita que se enciende de vez en cuando
        if (th < k * 0.5) col = uShade;
        float tw = sin(t * 2.1 + f.z * 7.0);
        float sz = (tw - 0.55) / 0.45 * 0.05;
        if (tw > 0.55 && ((abs(dv.x) < 0.0045 && abs(dv.y) < sz) || (abs(dv.y) < 0.0045 && abs(dv.x) < sz))) col = uPaper;
      } else if (th < k * mix(1.0, 0.62, deep)) col = uShade;
    }
    // los alevines: rayitas oscuras en grupo
    for (int i = 0; i < ${MAX_MINNOW}; i++) {
      vec4 m = uMin[i];
      if (m.w <= 0.01) continue;
      vec2 dv = p - m.xy;
      if (abs(dv.x) > 0.06 || abs(dv.y) > 0.06) continue;
      float ca = cos(m.z), sa = sin(m.z);
      vec2 q = vec2(dv.x * ca + dv.y * sa, -dv.x * sa + dv.y * ca);
      if (ell(q, vec2(0.0), vec2(0.045, 0.012)) > 0.0 && th < 0.8 * m.w) col = uShade;
    }
    // los nenúfares: hojas redondas con su corte, flotando (tapan lo que nada por debajo), con sus nervios y un
    // contorno de tinta
    for (int i = 0; i < ${MAX_PAD}; i++) {
      vec4 pd = uPads[i];
      if (pd.z <= 0.0) continue;
      vec2 o = p - pd.xy;
      float l = length(o / vec2(1.0, 0.92));
      if (l > pd.z + 0.012) continue;
      float an = atan(o.y, o.x) - pd.w;
      an = atan(sin(an), cos(an));
      float notch = abs(an) < 0.32 * smoothstep(0.0, pd.z * 0.5, l) ? 1.0 : 0.0; // el corte, hasta el centro
      if (notch > 0.5) continue;
      if (l > pd.z - 0.007 || abs(abs(an) - 0.32 * smoothstep(0.0, pd.z * 0.5, l)) < 0.05 * (pd.z / max(l, 0.01)) * 0.15) { col = uInk; continue; }
      float vein = abs(sin(an * 3.5)) < 0.12 && l > pd.z * 0.2 ? 1.0 : 0.0;
      col = vein > 0.5 ? (th < 0.8 ? uPadDark : uPad) : (th < 0.78 - 0.25 * l / pd.z ? uPad : uPaper);
    }
    // las ondas: aros de espuma (achatados por la perspectiva, solos)
    for (int i = 0; i < ${MAX_RIP}; i++) {
      vec4 r = uRip[i];
      if (r.w <= 0.0) continue;
      float rr = length(p - r.xy);
      if (abs(rr - r.z) < 0.006 + 0.004 * r.w && th < 0.35 + 0.65 * r.w) col = uPaper;
    }
    // el corcho en el agua: su aro de espuma (y, hundido, se le adivina debajo)
    if (uBob.z > 0.0) {
      float rr = length((p - uBob.xy) * vec2(1.0, 1.15));
      if (abs(rr - uBob.z) < 0.006) col = uPaper;
      if (uBob.w > 0.5 && rr < uBob.z * 0.55 && th < 0.5) col = uFloat;
    }
    // la sombra del corcho colgando (donde apuntas: ahí caerá), más oscura en medio
    if (uCursor.w > 0.0) {
      vec2 o = (p - uCursor.xy) / (uCursor.z * vec2(1.0, 0.62));
      if (dot(o, o) < 1.0 && th < (1.0 - 0.5 * dot(o, o)) * uCursor.w) col = uShade;
    }
    // un destello (al completar la pecera, el agua brilla)
    if (uSpark.w > 0.0) {
      vec2 o = p - uSpark.xy;
      float an = atan(o.y, o.x), l = length(o);
      if (l < uSpark.z && abs(sin(an * 4.0 + t * 2.0)) > 0.92 && hash(floor(p * 160.0) + floor(t * 10.0)) < uSpark.w) col = uPaper;
    }
    // el borde de tinta, por dentro (tapa la juntura con el suelo)
    if (e < 0.004) col = uInk;
    gl_FragColor = vec4(col, 1.0);
  }
`;
// ── Lo que está encima del suelo: cada pieza, papel o su tinta según la luz (en la vista: de arriba a la izquierda,
//    un poco de delante). Luego, al pasarlo al lienzo, se le pone el contorno ──
const VERT_N = /* glsl */ `
  varying vec3 vN; varying vec3 vW; varying vec3 vL;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz; vL = position;
    vN = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const INK = /* glsl */ `
  uniform vec3 uInk, uPaper, uInk2;
  uniform float uLo, uHi, uCut, uSplit, uMode, uGrad;
  varying vec3 vN; varying vec3 vW; varying vec3 vL;
  ${COMMON}
  void main() {
    if (vW.y < uCut) discard; // el corcho: lo de debajo del agua no se ve
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    float l = clamp(dot(n, normalize(vec3(-0.55, 0.75, 0.45))) * 0.85 + 0.15, 0.0, 1.0);
    if (uGrad > 0.0) l = clamp(vL.y / uGrad, 0.0, 1.0); // lo plano (la hierba): más oscuro abajo
    float dens = mix(uHi, uLo, l);
    vec3 ink = uMode > 0.5 && vL.y < uSplit ? uInk2 : uInk; // el corcho: rojo arriba y claro abajo
    float hi = uMode > 0.5 && vL.y < uSplit ? 0.35 : 1.0;
    gl_FragColor = vec4(bayer4(gl_FragCoord.xy) < dens * hi ? ink : uPaper, 1.0);
  }
`;
const DROP = /* glsl */ `
  uniform vec3 uPaper;
  void main() { gl_FragColor = vec4(uPaper, 1.0); }
`;
const QUAD_V = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
/** Lo de encima del suelo, al lienzo: tal cual y, alrededor, un contorno de tinta de un punto */
const OUTLINE = /* glsl */ `
  uniform sampler2D tProps;
  uniform vec2 uTexel;
  uniform vec3 uInk;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(tProps, vUv);
    if (c.a >= 0.5) { gl_FragColor = vec4(c.rgb, 1.0); return; }
    float n = texture2D(tProps, vUv + vec2(uTexel.x, 0.0)).a + texture2D(tProps, vUv - vec2(uTexel.x, 0.0)).a
            + texture2D(tProps, vUv + vec2(0.0, uTexel.y)).a + texture2D(tProps, vUv - vec2(0.0, uTexel.y)).a;
    if (n > 0.5) { gl_FragColor = vec4(uInk, 1.0); return; }
    discard;
  }
`;
const LINE_F = /* glsl */ `uniform vec3 uColor; void main() { gl_FragColor = vec4(uColor, 1.0); }`;
/** Lo que sale del agua, en medio de la pantalla (como en Wii Play): detrás, la escena más pálida (papel por encima;
 *  k = cuánto: 0 → 1) y un resplandor de puntos amarillos con rayos que giran despacio (uGlow: el centro, en puntos
 *  desde abajo, el radio y cuánto) */
const VEIL = /* glsl */ `
  uniform vec3 uPaper; uniform vec3 uSun; uniform float uK; uniform vec4 uGlow; uniform float uT;
  ${COMMON}
  void main() {
    if (uGlow.w > 0.002) {
      vec2 o = gl_FragCoord.xy - uGlow.xy;
      float r = length(o) / uGlow.z;
      if (r < 1.0) {
        float an = atan(o.y, o.x) + uT * 0.35;
        float ray = smoothstep(0.35, 0.95, 0.5 + 0.5 * cos(an * 7.0));
        float fall = 1.0 - smoothstep(0.0, 1.0, r);
        float v = fall * fall * (0.3 + 0.7 * ray) * uGlow.w * 1.5 + (1.0 - smoothstep(0.0, 0.42, r)) * 0.5 * uGlow.w;
        // el umbral, con un poco de ruido: así el borde (donde empiezan los puntos) no queda como una raya
        float th = bayer4(gl_FragCoord.xy) * 0.9 + hash(floor(gl_FragCoord.xy)) * 0.14;
        if (th < v) { gl_FragColor = vec4(uSun, 1.0); return; }
      }
    }
    gl_FragColor = vec4(uPaper, uK);
  }
`;
const LINE_V = /* glsl */ `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

export interface Fish { x: number; z: number; ang: number; len: number; alpha: number; deep: number; shape: number; phase: number; amp: number }
export interface Minnow { x: number; z: number; ang: number; alpha: number }
export interface Ripple { x: number; z: number; r: number; a: number }
export interface Drop { x: number; y: number; z: number; s: number }

export function createWorld(renderer: THREE.WebGLRenderer, reduced = false) {
  const PAPER = srgb(css('--paper', '#fbfaf7'));
  const INK_C = srgb(css('--river-ink', '#0b0b0c'));
  const WATER_C = srgb(css('--river-water', '#2f78c4'));
  const SHADE_C = srgb(css('--river-dark', '#16324a'));
  const LEAF_C = srgb(css('--river-leaf', '#2f8a46'));
  const WOOD_C = srgb(css('--river-wood', '#7a4a2e'));
  const PINK_C = srgb(css('--river-pink', '#e2508f'));
  const SUN_C = srgb(css('--river-sun', '#f2b417'));
  const FLOAT_C = srgb(css('--river-float', '#ef5a3c'));
  const SKY_C = srgb(css('--river-sky', '#8ccaf2')), SKY2_C = srgb(css('--river-sky2', '#4f9fe3'));
  const SHALLOW_C = srgb(css('--river-shallow', '#6cc3cf')), ABYSS_C = srgb(css('--river-abyss', '#1c4a8e'));
  const STONE_C = srgb(css('--river-stone', '#a3a8ad')), PAD_C = srgb(css('--river-pad', '#4f9a3c'));
  renderer.setClearColor(PAPER, 1);

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  const pond = { rx: 1.5, rz: 1 };

  // ── El suelo, la pared y el agua (una escena, con profundidad) ──
  const ground = new THREE.Scene();
  const treeU = v4s(MAX_TREE), reflU = v4s(MAX_TREE), padU = v4s(MAX_PAD), birdU = v4s(MAX_BIRD);
  const cursorU = new THREE.Vector4(0, 0, 0, 0);
  const pondU = { value: new THREE.Vector2(pond.rx, pond.rz) };
  const timeU = { value: 0 };
  const gU = {
    uPaper: { value: PAPER }, uInk: { value: INK_C }, uShade: { value: SHADE_C }, uSky: { value: SKY_C }, uSky2: { value: SKY2_C }, uPond: pondU,
    uTrees: { value: treeU }, uCursor: { value: cursorU }, uRim: { value: 0.022 }, uBirds: { value: birdU },
    uTime: timeU, uBand: { value: 0.45 }, uRes: { value: new THREE.Vector2(2, 2) },
  };
  const groundMat = new THREE.ShaderMaterial({ vertexShader: VERT_W, fragmentShader: GROUND, uniforms: gU });
  const wallMat = new THREE.ShaderMaterial({ vertexShader: VERT_W, fragmentShader: WALL, uniforms: { uPaper: { value: PAPER }, uWater: { value: WATER_C }, uTop: { value: -WATER } } });
  const fishU = v4s(MAX_FISH), fishB = v4s(MAX_FISH), minU = v4s(MAX_MINNOW), ripU = v4s(MAX_RIP);
  const wU = {
    uPaper: { value: PAPER }, uInk: { value: INK_C }, uWater: { value: WATER_C }, uDeep: { value: WATER_C }, uShade: { value: SHADE_C }, uFloat: { value: FLOAT_C },
    uShallow: { value: SHALLOW_C }, uAbyss: { value: ABYSS_C }, uPad: { value: PAD_C }, uPadDark: { value: LEAF_C }, uStone: { value: STONE_C },
    uDepth: { value: new THREE.Vector2(DEPTH[0], DEPTH[1]) }, uPads: { value: padU },
    uPond: pondU, uTime: timeU, uCalm: { value: 0 },
    uFish: { value: fishU }, uFishB: { value: fishB }, uFishW: { value: new Array(MAX_FISH).fill(0) },
    uMin: { value: minU }, uRip: { value: ripU }, uRefl: { value: reflU }, uCursor: { value: cursorU },
    uBob: { value: new THREE.Vector4(0, 0, 0, 0) }, uWake: { value: new THREE.Vector4(0, 0, 0, 0) }, uSpark: { value: new THREE.Vector4(0, 0, 0, 0) },
  };
  const waterMat = new THREE.ShaderMaterial({ vertexShader: VERT_W, fragmentShader: WATER_FRAG, uniforms: wU });
  let groundMesh: THREE.Mesh | null = null, wallMesh: THREE.Mesh | null = null, waterMesh: THREE.Mesh | null = null;

  /** Un punto del borde (a = ángulo, desde +x hacia +z; f = 1 en el borde) */
  const rim = (a: number, f = 1): V2 => ({ x: Math.cos(a) * pond.rx * (1 + wob(a)) * f, z: Math.sin(a) * pond.rz * (1 + wob(a)) * f });
  const buildPond = () => {
    for (const m of [groundMesh, wallMesh, waterMesh]) if (m) { ground.remove(m); m.geometry.dispose(); }
    const N = 200, pts: V2[] = Array.from({ length: N }, (_, i) => rim((i / N) * Math.PI * 2));
    // el suelo: un rectángulo grande con el agujero del laguito (la forma va en x, -z: al tumbarla, y → -z)
    const outer = new THREE.Shape([new THREE.Vector2(-30, -30), new THREE.Vector2(30, -30), new THREE.Vector2(30, 30), new THREE.Vector2(-30, 30)]);
    outer.holes.push(new THREE.Path(pts.map((p) => new THREE.Vector2(p.x, -p.z))));
    const gGeo = new THREE.ShapeGeometry(outer);
    gGeo.rotateX(-Math.PI / 2);
    groundMesh = new THREE.Mesh(gGeo, groundMat);
    // la pared: del borde (y = 0) al agua, mirando hacia dentro
    const wp: number[] = [], wi: number[] = [];
    pts.forEach((p) => { wp.push(p.x, 0, p.z, p.x, WATER, p.z); });
    for (let i = 0; i < N; i++) { const a = i * 2, b = ((i + 1) % N) * 2; wi.push(a, b, a + 1, b, b + 1, a + 1); }
    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
    wGeo.setIndex(wi);
    wGeo.computeVertexNormals();
    wallMesh = new THREE.Mesh(wGeo, wallMat);
    wallMat.side = THREE.DoubleSide;
    // el agua: la misma forma, un poco más abajo
    const aGeo = new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, -p.z))));
    aGeo.rotateX(-Math.PI / 2);
    aGeo.translate(0, WATER, 0);
    waterMesh = new THREE.Mesh(aGeo, waterMat);
    ground.add(groundMesh, wallMesh, waterMesh);
  };

  // ── Lo de encima del suelo: árboles, hierba, flores, el corcho y las gotas (en su textura; luego, con contorno) ──
  const props = new THREE.Scene();
  const propsRT = new THREE.WebGLRenderTarget(2, 2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const ink = (c: THREE.Color, lo: number, hi: number, extra: Partial<Record<'uCut' | 'uSplit' | 'uMode' | 'uGrad', number>> = {}, c2 = c) =>
    new THREE.ShaderMaterial({
      vertexShader: VERT_N, fragmentShader: INK, side: THREE.DoubleSide,
      uniforms: {
        uInk: { value: c }, uInk2: { value: c2 }, uPaper: { value: PAPER }, uLo: { value: lo }, uHi: { value: hi },
        uCut: { value: extra.uCut ?? -99 }, uSplit: { value: extra.uSplit ?? 0 }, uMode: { value: extra.uMode ?? 0 }, uGrad: { value: extra.uGrad ?? 0 },
      },
    });
  const leafM = ink(LEAF_C, 0.1, 0.85), trunkM = ink(WOOD_C, 0.45, 0.95), grassM = ink(LEAF_C, 0.3, 0.95, { uGrad: 1 });
  const petalM = ink(PINK_C, 0.25, 0.9), sunM = ink(SUN_C, 0.35, 0.95), stemM = ink(LEAF_C, 0.5, 0.95);
  const decor = new THREE.Group();
  props.add(decor);
  /** Una copa redonda a bultos (una esfera con ondas), como las de Wii Play */
  const crownGeo = (() => {
    const g = new THREE.IcosahedronGeometry(1, 4), p = g.getAttribute('position'), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      const a = Math.atan2(v.z, v.x), b = Math.asin(v.y);
      const r = 1 + 0.07 * Math.sin(a * 5 + 0.7) * Math.cos(b * 3) + 0.05 * Math.sin(a * 9 + b * 6 + 1.3) + 0.04 * Math.sin(b * 7);
      p.setXYZ(i, v.x * r, v.y * r, v.z * r);
    }
    g.computeVertexNormals();
    return g;
  })();
  const trunkGeo = new THREE.CylinderGeometry(0.09, 0.13, 1, 10);
  /** Una mata de hierba: un abanico de hojas en punta, de pie (mira a la cámara) */
  const tuftGeo = (n: number, seed: number) => {
    const s = new THREE.Shape();
    s.moveTo(-0.5, 0);
    for (let i = 0; i < n; i++) {
      const x0 = -0.5 + i / n, x1 = -0.5 + (i + 1) / n, h = 0.55 + 0.45 * Math.abs(Math.sin(seed + i * 2.3));
      s.lineTo(x0 + (x1 - x0) * 0.5 + Math.sin(seed * 3 + i) * 0.06, h);
      s.lineTo(x1, 0.18 + 0.08 * Math.sin(seed + i));
    }
    s.lineTo(0.5, 0); s.lineTo(-0.5, 0);
    return new THREE.ShapeGeometry(s);
  };
  const petalGeo = new THREE.SphereGeometry(1, 12, 8);
  type Tree = { x: number; z: number; r: number; h: number };
  let trees: Tree[] = [];
  type Pad = { x: number; z: number; r: number; w: number };
  let pads: Pad[] = [];
  let flowers: V2[] = [];
  const faceCam = (o: THREE.Object3D) => { o.rotation.y = Math.atan2(camera.position.x - o.position.x, camera.position.z - o.position.z); };
  const buildDecor = (narrow: boolean) => {
    decor.clear();
    const { rx, rz } = pond;
    // los árboles: detrás del laguito y alguno a los lados (x en partes de rx; z en partes de rz). Pocos (pedido por
    // Alex: alguno más, pero no muchos)
    const T: [number, number, number][] = narrow
      ? [[-0.78, -1.42, 0.2], [0.05, -1.55, 0.23], [0.8, -1.35, 0.19], [0.42, -1.9, 0.15]]
      : [[-1.08, -0.72, 0.2], [-0.5, -1.45, 0.26], [0.28, -1.58, 0.29], [0.82, -1.24, 0.23], [1.16, -0.38, 0.18], [-0.98, -1.55, 0.16], [-0.1, -1.95, 0.18]];
    trees = T.map(([x, z, r]) => ({ x: x * rx, z: z * rz, r, h: r * 0.95 }));
    trees.forEach((t, i) => {
      const g = new THREE.Group();
      g.position.set(t.x, 0, t.z);
      const trunk = new THREE.Mesh(trunkGeo, trunkM);
      trunk.scale.set(t.r * 0.9, t.h, t.r * 0.9);
      trunk.position.y = t.h / 2;
      const crown = new THREE.Mesh(crownGeo, leafM);
      crown.scale.set(t.r, t.r * 0.95, t.r);
      crown.position.y = t.h + t.r * 0.72;
      crown.rotation.y = i * 1.7;
      g.add(trunk, crown);
      decor.add(g);
    });
    // la hierba: matas sueltas o de dos en dos, alrededor del laguito (por delante, solo a los lados: en medio está el
    // bocadillo)
    const G: [number, number, number][] = narrow
      ? [[-0.25, -1.16, 0.16], [0.5, -1.13, 0.14], [-0.58, -1.12, 0.11], [-0.75, 1.13, 0.17], [-0.55, 1.2, 0.11], [0.62, 1.12, 0.12], [0.86, -0.95, 0.11]]
      : [[-0.28, -1.12, 0.17], [0.18, -1.14, 0.2], [0.56, -1.12, 0.13], [-0.74, 1.1, 0.2], [-0.36, 1.2, 0.14], [1.07, 0.5, 0.13], [1.13, 0.64, 0.09],
         [-1.12, -0.2, 0.15], [-1.08, -0.34, 0.1], [0.98, 0.98, 0.11], [-0.82, -1.06, 0.12]];
    G.forEach(([x, z, s], i) => {
      const m = new THREE.Mesh(tuftGeo(5 + (i % 3), i * 1.9 + 0.4), grassM);
      m.position.set(x * rx, 0, z * rz);
      m.scale.set(s * 1.6, s, s);
      faceCam(m);
      decor.add(m);
    });
    // las flores: una por delante a la derecha y otra pequeña a la izquierda
    const F: [number, number, number][] = narrow ? [[0.8, 1.12, 0.11], [-1.12, -0.2, 0.08]] : [[0.8, 1.06, 0.12], [-1.12, 0.42, 0.085]];
    flowers = F.map(([x, z]) => ({ x: x * rx, z: z * rz }));
    F.forEach(([x, z, s]) => {
      const g = new THREE.Group();
      g.position.set(x * rx, 0, z * rz);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1, 6), stemM);
      stem.scale.set(s * 0.6, s * 1.3, s * 0.6); stem.position.y = s * 0.65;
      g.add(stem);
      const head = new THREE.Group();
      head.position.y = s * 1.4;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + 0.3, pm = new THREE.Mesh(petalGeo, petalM);
        pm.scale.set(s * 0.34, s * 0.34, s * 0.14);
        pm.position.set(Math.cos(a) * s * 0.36, Math.sin(a) * s * 0.36, 0);
        head.add(pm);
      }
      const c = new THREE.Mesh(petalGeo, sunM);
      c.scale.set(s * 0.22, s * 0.22, s * 0.16); c.position.z = s * 0.06;
      head.add(c);
      for (const sd of [-1, 1]) {
        const lf = new THREE.Mesh(petalGeo, stemM);
        lf.scale.set(s * 0.32, s * 0.12, s * 0.08); lf.position.set(sd * s * 0.3, s * 0.35, 0); lf.rotation.z = sd * 0.5;
        g.add(lf);
      }
      g.add(head);
      faceCam(g);
      head.rotation.x = -0.35;
      decor.add(g);
    });
    // en el suelo y en el agua: la sombra y el reflejo de cada árbol
    for (let i = 0; i < MAX_TREE; i++) {
      const t = trees[i];
      if (!t) { treeU[i].set(0, 0, 0, 0); reflU[i].set(0, 0, 0, 0); continue; }
      treeU[i].set(t.x, t.z, t.r, 0);
      // el reflejo: donde se ve, en el agua, la copa reflejada (de la cámara a la copa "bajo el agua")
      const top = t.h + t.r * 0.72, m = new THREE.Vector3(t.x, 2 * WATER - top, t.z), c = camera.position;
      const k = (c.y - WATER) / (c.y - m.y);
      const hx = c.x + (m.x - c.x) * k, hz = c.z + (m.z - c.z) * k;
      reflU[i].set(hx, hz, t.r * 0.95, t.r * 0.62);
    }
    // los nenúfares: en la orilla (donde no cubre), uno grande (el de la rana) con otro pequeño al lado y, al fondo,
    // otros dos (w: hacia dónde va su corte)
    const PD: [number, number, number, number][] = narrow
      ? [[-0.56, 0.5, 0.075, 0.6], [-0.42, 0.6, 0.05, 2.4], [0.58, -0.62, 0.06, 4.0]]
      : [[-0.62, 0.44, 0.085, 0.6], [-0.5, 0.56, 0.055, 2.4], [0.6, -0.6, 0.065, 4.0], [0.7, -0.47, 0.042, 1.2]];
    pads = PD.map(([x, z, r, w]) => ({ x: x * rx, z: z * rz, r, w }));
    for (let i = 0; i < MAX_PAD; i++) { const pd = pads[i]; if (pd) padU[i].set(pd.x, pd.z, pd.r, pd.w); else padU[i].set(0, 0, 0, 0); }
    fauna.reset();
  };

  // el corcho: arriba rojo y abajo claro (lo de debajo del agua no se ve), con su palito y, debajo, el anzuelo
  const BOB = 0.026;
  const bob = new THREE.Group();
  const bobM = ink(FLOAT_C, 0.75, 1, { uMode: 1, uSplit: 0 }, INK_C); // abajo, claro: solo unos puntos de tinta en la sombra
  const bobBall = new THREE.Mesh(new THREE.SphereGeometry(BOB, 16, 12), bobM);
  const stickM = ink(INK_C, 0.9, 1);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(BOB * 0.16, BOB * 0.16, BOB * 1.3, 6), stickM);
  stick.position.y = BOB * 1.4;
  const hookG = new THREE.Group();
  const hookM = ink(INK_C, 0.9, 1);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(BOB * 0.45, BOB * 0.11, 6, 14, Math.PI * 1.3), hookM);
  hook.rotation.z = Math.PI * 0.85;
  hook.position.y = -BOB * 2.6;
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(BOB * 0.1, BOB * 0.1, BOB * 1.6, 5), hookM);
  shank.position.set(BOB * 0.45, -BOB * 1.9, 0);
  hookG.add(hook, shank);
  bob.add(bobBall, stick, hookG);
  props.add(bob);
  const bobMats = [bobM, stickM, hookM];

  // las gotas que salpican: cuadraditos de papel (con contorno)
  const dropGeo = new THREE.BufferGeometry();
  const dropPos = new Float32Array(MAX_DROP * 3), dropSize = new Float32Array(MAX_DROP);
  dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
  dropGeo.setAttribute('size', new THREE.BufferAttribute(dropSize, 1));
  const dropMat = new THREE.ShaderMaterial({
    uniforms: { uPaper: { value: PAPER } },
    vertexShader: /* glsl */ `attribute float size; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = size; }`,
    fragmentShader: DROP,
  });
  const drops = new THREE.Points(dropGeo, dropMat);
  drops.frustumCulled = false;
  props.add(drops);

  // ── La fauna (pedido por Alex: un poco más de vida). Con puntos y contorno, como lo demás:
  //    · una rana en su nenúfar: se le hincha el cuello, mira a los lados y, si el corcho cae cerca (o porque sí), salta
  //      al agua (¡chof!) o a otro nenúfar; al rato vuelve a subir;
  //    · dos mariposas por las flores y una libélula que va a saltos por encima del agua (y se para en los nenúfares);
  //    · por el cielo, de vez en cuando, unos pájaros.
  //    En calma: la rana no salta, las mariposas y la libélula van despacio y los pájaros planean ──
  const FROG_C = srgb(css('--river-zone', '#5fd35a')), FLY_C = srgb(css('--river-rod', '#2f6fd0'));
  const FROG_S = 1.8, BUTTERFLY_S = 2.3, DRAGON_S = 1.6; // lo grande de cada uno (que se lea con los puntos)
  const frogM = ink(FROG_C, 0.18, 0.9), whiteM = ink(PAPER, 0, 0), blackM = ink(INK_C, 1, 1);
  const wingYM = ink(SUN_C, 0.55, 0.95), wingPM = ink(PINK_C, 0.5, 0.95), flyM = ink(FLY_C, 0.5, 1), clearM = ink(PAPER, 0.06, 0.18);
  const frog = new THREE.Group(), throat = new THREE.Mesh(petalGeo, whiteM);
  {
    const part = (m: THREE.Material, s: [number, number, number], p: [number, number, number]) => { const o = new THREE.Mesh(petalGeo, m); o.scale.set(...s); o.position.set(...p); frog.add(o); return o; };
    part(frogM, [0.03, 0.02, 0.034], [0, 0.018, -0.004]);          // el cuerpo (mira hacia +z)
    part(frogM, [0.026, 0.017, 0.02], [0, 0.026, 0.024]);          // la cabeza
    for (const sd of [-1, 1]) {
      part(frogM, [0.013, 0.01, 0.026], [sd * 0.028, 0.01, -0.012]); // las patas de atrás, dobladas
      part(frogM, [0.006, 0.012, 0.006], [sd * 0.017, 0.008, 0.03]); // las de delante
      part(whiteM, [0.0095, 0.0095, 0.0095], [sd * 0.014, 0.041, 0.03]); // los ojos, encima
      part(blackM, [0.0045, 0.0045, 0.004], [sd * 0.015, 0.044, 0.037]);
    }
    throat.scale.setScalar(0.001); throat.position.set(0, 0.016, 0.036);
    frog.add(throat);
  }
  props.add(frog);
  const butterflies = [wingYM, wingPM].map((m) => {
    const g = new THREE.Group(), body = new THREE.Mesh(petalGeo, blackM);
    body.scale.set(0.003, 0.003, 0.012);
    g.add(body);
    const wings = [-1, 1].map((sd) => {
      const w = new THREE.Group();
      for (const [z, sx, sz] of [[0.006, 0.014, 0.011], [-0.007, 0.01, 0.008]] as const) {
        const o = new THREE.Mesh(petalGeo, m);
        o.scale.set(sx, 0.0015, sz); o.position.set(sd * sx * 0.95, 0, z);
        w.add(o);
      }
      g.add(w);
      return w;
    });
    g.scale.setScalar(BUTTERFLY_S);
    props.add(g);
    return { g, wings, home: { x: 0, z: 0 }, x: 0, y: 0.15, z: 0, ang: 0, t: Math.random() * 9, alt: 0 };
  });
  const dragon = (() => {
    const g = new THREE.Group(), body = new THREE.Mesh(petalGeo, flyM);
    body.scale.set(0.0035, 0.0035, 0.03); body.position.z = -0.008;
    const head = new THREE.Mesh(petalGeo, flyM);
    head.scale.setScalar(0.006); head.position.z = 0.024;
    g.add(body, head);
    for (const z of [0.012, 0.002]) for (const sd of [-1, 1]) {
      const w = new THREE.Mesh(petalGeo, clearM);
      w.scale.set(0.024, 0.001, 0.0055); w.position.set(sd * 0.024, 0.002, z); w.rotation.y = sd * (z > 0.01 ? -0.15 : 0.15);
      g.add(w);
    }
    g.scale.setScalar(DRAGON_S);
    props.add(g);
    return { g, x: 0, y: 0.12, z: 0, ang: 0, from: { x: 0, y: 0, z: 0 }, to: { x: 0, y: 0, z: 0 }, t: 0, T: 1, mode: 'hover' as 'hover' | 'dash', wait: 2 };
  })();
  type FrogState = 'sit' | 'jump' | 'gone' | 'up';
  const fr = { state: 'sit' as FrogState, pad: 0, x: 0, y: 0, z: 0, ang: 0, t: 0, T: 0.55, from: { x: 0, y: 0, z: 0 }, to: { x: 0, y: 0, z: 0 }, wait: 20, puffT: 3, puff: 0, lookT: 2, look: 0, water: false };
  const birds: { x: number; y: number; v: number; ph: number; s: number }[] = [];
  let birdT = 6, lastIn = false;
  const calm = reduced;
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  /** Un sitio por encima del agua, cerca de la orilla (para la libélula) */
  const overWater = () => {
    for (let i = 0; i < 30; i++) {
      const a = rnd(0, Math.PI * 2), r = rnd(0.6, 0.85), x = Math.cos(a) * pond.rx * r, z = Math.sin(a) * pond.rz * r;
      if (world.edge(x, z) > 0.08) return { x, z };
    }
    return { x: 0, z: 0 };
  };
  const sitOn = (i: number) => { const pd = pads[i]; if (!pd) return; fr.pad = i; fr.x = pd.x; fr.z = pd.z; fr.y = WATER + 0.004; fr.state = 'sit'; };
  /** La rana salta: a otro nenúfar (al agua si no, o si se asusta: away = de dónde huye) */
  const frogJump = (away?: V2) => {
    if (fr.state !== 'sit' || calm) return;
    const other = pads.map((_, i) => i).filter((i) => i !== fr.pad && pads[i].r > 0.05);
    let to: { x: number; z: number }, water = true;
    if (!away && other.length && Math.random() < 0.55) { const pd = pads[other[Math.floor(Math.random() * other.length)]]; to = pd; water = false; fr.pad = pads.indexOf(pd); }
    else {
      const a = away ? Math.atan2(fr.z - away.z, fr.x - away.x) : rnd(0, Math.PI * 2);
      to = { x: fr.x + Math.cos(a) * 0.22, z: fr.z + Math.sin(a) * 0.22 };
      if (world.edge(to.x, to.z) < 0.05) to = { x: fr.x * 0.8, z: fr.z * 0.8 };
    }
    fr.from = { x: fr.x, y: fr.y, z: fr.z };
    fr.to = { x: to.x, y: water ? WATER - 0.01 : WATER + 0.004, z: to.z };
    fr.water = water;
    fr.ang = Math.atan2(to.x - fr.x, to.z - fr.z);
    fr.state = 'jump'; fr.t = 0; fr.T = water ? 0.5 : 0.62;
  };
  const fauna = {
    /** Todo a su sitio (al cambiar de tamaño) */
    reset() {
      sitOn(0); fr.ang = 0.6; fr.wait = rnd(14, 26);
      const F = flowers.length ? flowers : [{ x: 0, z: pond.rz }];
      butterflies.forEach((b, i) => { const f = F[i % F.length]; b.home = { x: f.x, z: f.z }; b.x = f.x; b.z = f.z; });
      const p = overWater(); Object.assign(dragon, { x: p.x, z: p.z, y: 0.12, mode: 'hover', wait: rnd(1, 3) });
    },
    step(dt: number, t: number, bob: { x: number; z: number; landed: boolean }) {
      const k = calm ? 0.45 : 1;
      // la rana
      frog.visible = fr.state !== 'gone';
      if (bob.landed && fr.state === 'sit' && Math.hypot(bob.x - fr.x, bob.z - fr.z) < 0.34) frogJump(bob);
      if (fr.state === 'sit') {
        if ((fr.wait -= dt) <= 0) { fr.wait = rnd(16, 30); frogJump(); }
        if ((fr.puffT -= dt) <= 0) { fr.puffT = rnd(2.5, 6); fr.puff = 1; }
        fr.puff = Math.max(0, fr.puff - dt * 1.4);
        if ((fr.lookT -= dt) <= 0) { fr.lookT = rnd(1.5, 4); fr.look = rnd(-0.7, 0.7); }
      } else if (fr.state === 'jump') {
        fr.t += dt;
        const u = Math.min(1, fr.t / fr.T);
        fr.x = fr.from.x + (fr.to.x - fr.from.x) * u; fr.z = fr.from.z + (fr.to.z - fr.from.z) * u;
        fr.y = fr.from.y + (fr.to.y - fr.from.y) * u + Math.sin(u * Math.PI) * 0.1;
        if (u >= 1) {
          if (fr.water) { fr.state = 'gone'; fr.wait = rnd(9, 16); world.onSplash?.(fr.x, fr.z, true); }
          else { fr.state = 'sit'; fr.y = fr.to.y; world.onSplash?.(fr.x, fr.z, false); }
        }
      } else if (fr.state === 'gone') {
        if ((fr.wait -= dt) <= 0) { // vuelve a subir a un nenúfar (al que haya)
          const i = pads.findIndex((pd) => pd.r > 0.05);
          const pd = pads[i];
          if (pd) {
            const a = rnd(0, Math.PI * 2);
            fr.from = { x: pd.x + Math.cos(a) * pd.r * 1.4, y: WATER - 0.02, z: pd.z + Math.sin(a) * pd.r * 1.4 };
            fr.to = { x: pd.x, y: WATER + 0.004, z: pd.z }; fr.pad = i;
            fr.x = fr.from.x; fr.z = fr.from.z; fr.y = fr.from.y;
            fr.ang = Math.atan2(fr.to.x - fr.from.x, fr.to.z - fr.from.z);
            fr.water = false; fr.state = 'jump'; fr.t = 0; fr.T = 0.4;
            world.onSplash?.(fr.from.x, fr.from.z, false);
          }
        }
      }
      frog.position.set(fr.x, fr.y, fr.z);
      frog.rotation.y = fr.ang + (fr.state === 'sit' && !calm ? fr.look * 0.3 : 0);
      const stretch = fr.state === 'jump' ? 1 + 0.35 * Math.sin(Math.min(1, fr.t / fr.T) * Math.PI) : 1;
      frog.scale.set(FROG_S, FROG_S / Math.sqrt(stretch), FROG_S * stretch);
      throat.scale.setScalar(Math.max(0.001, 0.011 * Math.sin(fr.puff * Math.PI)));
      // las mariposas: dan vueltas por su flor, subiendo y bajando, y aletean
      butterflies.forEach((b, i) => {
        b.t += dt * k;
        const tx = b.home.x + Math.sin(b.t * 0.7 + i * 2) * 0.16 + Math.sin(b.t * 1.9 + i) * 0.05;
        const tz = b.home.z + Math.cos(b.t * 0.55 + i * 3) * 0.1 + Math.cos(b.t * 2.3) * 0.03;
        const vx = tx - b.x, vz = tz - b.z;
        if (Math.hypot(vx, vz) > 1e-4) b.ang = Math.atan2(vx, vz);
        b.x = tx; b.z = tz;
        b.y = 0.13 + 0.05 * Math.sin(b.t * 1.3 + i) + 0.015 * Math.abs(Math.sin(b.t * 7));
        b.g.position.set(b.x, b.y, b.z);
        b.g.rotation.y = b.ang;
        const flap = calm ? 0.5 + 0.3 * Math.sin(t * 3 + i) : 0.25 + 1.05 * Math.abs(Math.sin(t * 13 + i * 1.7));
        b.wings[0].rotation.z = -flap; b.wings[1].rotation.z = flap;
      });
      // la libélula: quieta en el aire (temblando un poco) y, de repente, a otro sitio; a veces se para en un nenúfar
      const d = dragon;
      if (d.mode === 'hover') {
        if ((d.wait -= dt * k) <= 0) {
          const perch = Math.random() < 0.3 && pads.length > 2;
          const pd = pads[2 + Math.floor(Math.random() * (pads.length - 2))];
          const p = perch && pd ? { x: pd.x + 0.01, z: pd.z } : overWater();
          d.from = { x: d.x, y: d.y, z: d.z };
          d.to = { x: p.x, y: perch ? WATER + 0.012 : rnd(0.08, 0.16), z: p.z };
          d.ang = Math.atan2(p.x - d.x, p.z - d.z);
          d.mode = 'dash'; d.t = 0; d.T = Math.max(0.3, Math.hypot(p.x - d.x, p.z - d.z) * 0.6) / k;
        }
      } else {
        d.t += dt;
        const u = Math.min(1, d.t / d.T), e = u * u * (3 - 2 * u);
        d.x = d.from.x + (d.to.x - d.from.x) * e; d.y = d.from.y + (d.to.y - d.from.y) * e + Math.sin(u * Math.PI) * 0.03; d.z = d.from.z + (d.to.z - d.from.z) * e;
        if (u >= 1) { d.mode = 'hover'; d.wait = d.to.y < 0.02 ? rnd(3, 6) : rnd(1, 3.5); }
      }
      const jit = d.mode === 'hover' && d.y > 0.03 && !calm ? 0.004 : 0;
      d.g.position.set(d.x + Math.sin(t * 9.1) * jit, d.y + Math.sin(t * 7.3) * jit, d.z + Math.cos(t * 8.2) * jit);
      d.g.rotation.y = d.ang;
      // los pájaros: de vez en cuando, uno o unos pocos cruzan el cielo
      if ((birdT -= dt) <= 0) {
        birdT = rnd(16, 34);
        const n = 1 + Math.floor(Math.random() * 3), dir = Math.random() < 0.5 ? 1 : -1, y = rnd(0.86, 0.95);
        birds.length = 0;
        for (let i = 0; i < n && i < MAX_BIRD; i++) birds.push({ x: dir > 0 ? -0.05 - i * 0.04 : 1.05 + i * 0.04, y: y - i * 0.025 + rnd(-0.01, 0.01), v: dir * rnd(0.05, 0.07) * (calm ? 0.6 : 1), ph: rnd(0, 6), s: rnd(5, 7) });
      }
      for (let i = 0; i < MAX_BIRD; i++) {
        const b = birds[i];
        if (!b || b.x < -0.1 || b.x > 1.1) { birdU[i].set(0, 0, 0, 0); continue; }
        b.x += b.v * dt; b.ph += dt * (calm ? 0 : 9);
        birdU[i].set(b.x, b.y, calm ? 0.6 : b.ph, b.s);
      }
    },
  };

  // ── El sedal: de la punta de la caña al corcho (una línea de un punto, sin contorno) ──
  const lineScene = new THREE.Scene();
  const lineGeo = new THREE.BufferGeometry();
  const linePos = new Float32Array(N_LINE * 3);
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
  const lineMat = new THREE.ShaderMaterial({ vertexShader: LINE_V, fragmentShader: LINE_F, uniforms: { uColor: { value: INK_C } }, depthTest: false });
  const line = new THREE.Line(lineGeo, lineMat);
  line.frustumCulled = false;
  lineScene.add(line);

  // ── Pasar lo de encima del suelo al lienzo, con contorno ──
  const quad = new THREE.Scene();
  const oU = { tProps: { value: propsRT.texture }, uTexel: { value: new THREE.Vector2(0.5, 0.5) }, uInk: { value: INK_C } };
  quad.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: QUAD_V, fragmentShader: OUTLINE, uniforms: oU, transparent: true, depthTest: false, depthWrite: false })));
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const veilU = { uPaper: { value: PAPER }, uSun: { value: srgb(css('--river-sun', '#f2b417')) }, uK: { value: 0 }, uGlow: { value: new THREE.Vector4(0, 0, 1, 0) }, uT: { value: 0 } };
  const veil = new THREE.Scene();
  veil.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: QUAD_V, fragmentShader: VEIL, uniforms: veilU, transparent: true, depthTest: false, depthWrite: false })));

  let W = 1, H = 1, PIX = 2;
  const v = new THREE.Vector3(), ray = new THREE.Vector3();

  /** Coloca la cámara: el laguito, en el sitio de la pantalla que toca (en escritorio, ancho y por debajo de los
   *  árboles; en móvil, más desde arriba, para que se vea más alto) */
  const fit = (narrow: boolean) => {
    const phi = narrow ? 1.02 : 0.9, fov = narrow ? 40 : 34, t = Math.tan((fov * Math.PI) / 360), aspect = W / H;
    // dónde va el borde de atrás y el de delante (de arriba abajo, en partes de la pantalla) y lo ancho que es
    // (en móvil, el borde de atrás más abajo: arriba están los botones y, entre ellos y el agua, los árboles)
    // (y el de delante, por encima del bocadillo de abajo)
    const yT = narrow ? 0.37 : 0.36, yB = narrow ? 0.8 : 0.85, xW = narrow ? 0.9 : 0.76;
    const Yf = 1 - 2 * yT, Yn = 1 - 2 * yB;
    const zf = -pond.rz * 1.06, zn = pond.rz * 1.06; // con las ondas del borde
    const sp = Math.sin(phi), cp = Math.cos(phi);
    const dOf = (tz: number) => ((zf - tz) * (Yf * t * cp - sp)) / (Yf * t);
    // dónde cae el borde de delante (en la pantalla, de -1 abajo a 1 arriba; si queda detrás de la cámara, -∞): cuanto
    // más hacia atrás se mira (tz), más arriba
    const yNear = (tz: number) => { const d = dOf(tz), a = zn - tz, den = d - a * cp; return den > 1e-3 ? (-a * sp) / (t * den) : -Infinity; };
    let lo = -1, hi = 1;
    for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (yNear(m) > Yn) hi = m; else lo = m; }
    const tz = (lo + hi) / 2, d = dOf(tz);
    camera.fov = fov; camera.aspect = aspect;
    camera.position.set(0, d * sp, tz + d * cp);
    camera.lookAt(0, 0, tz);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    // lo ancho: el laguito llena xW de la pantalla (dentro de lo razonable)
    let maxX = 0;
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2, s = 1 + wob(a);
      v.set(Math.cos(a) * s, 0, Math.sin(a) * pond.rz * s).project(camera);
      maxX = Math.max(maxX, Math.abs(v.x));
    }
    pond.rx = Math.min(2.1, Math.max(0.6, xW / maxX));
    pondU.value.set(pond.rx, pond.rz);
  };

  const world = {
    camera, pond,
    /** El tamaño de la pantalla (px) y de los puntos */
    resize(w: number, h: number, pix: number, narrow: boolean) {
      W = w; H = h; PIX = pix;
      const cw = Math.max(2, Math.ceil(W / PIX)), ch = Math.max(2, Math.ceil(H / PIX));
      propsRT.setSize(cw, ch);
      oU.uTexel.value.set(1 / cw, 1 / ch);
      gU.uRim.value = narrow ? 0.03 : 0.024;
      gU.uRes.value.set(cw, ch);
      gU.uBand.value = narrow ? 0.36 : 0.44;
      fit(narrow);
      buildPond();
      buildDecor(narrow);
    },
    /** De la pantalla (px) al agua (o al suelo, a la misma altura): null si no da */
    toWater(sx: number, sy: number, out: V2): V2 | null {
      v.set((sx / W) * 2 - 1, -(sy / H) * 2 + 1, 0.5).unproject(camera);
      ray.copy(v).sub(camera.position).normalize();
      if (ray.y >= -1e-4) return null;
      const k = (WATER - camera.position.y) / ray.y;
      out.x = camera.position.x + ray.x * k; out.z = camera.position.z + ray.z * k;
      return out;
    },
    /** De un punto (x, y, z) a la pantalla (px) */
    toScreen(x: number, y: number, z: number, out: { x: number; y: number }) {
      v.set(x, y, z).project(camera);
      out.x = ((v.x + 1) / 2) * W; out.y = ((1 - v.y) / 2) * H;
      return out;
    },
    /** Lo que hay desde el borde del agua hacia dentro (unidades; fuera, negativo) */
    edge(x: number, z: number) {
      const qx = x / pond.rx, qz = z / pond.rz, r = Math.hypot(qx, qz);
      return ((1 + wob(Math.atan2(qz, qx)) - r) * Math.hypot(x, z)) / Math.max(r, 1e-3);
    },
    /** Lo hondo (0 = en el borde · 1 = en medio del todo) */
    deep(x: number, z: number) {
      const qx = x / pond.rx, qz = z / pond.rz;
      return 1 - Math.hypot(qx, qz) / (1 + wob(Math.atan2(qz, qx)));
    },
    rim,
    /** Lo de cada fotograma: las sombras, los alevines, las ondas, el corcho, la estela, el sedal y las gotas */
    set(o: {
      time: number; fish: Fish[]; minnows: Minnow[]; ripples: Ripple[]; drops: Drop[];
      cursor: { x: number; z: number; r: number; a: number } | null;
      bob: { x: number; y: number; z: number; show: number; inWater: boolean; sunk: number; hook: boolean };
      line: THREE.Vector3[] | null;
      wake: { x: number; z: number; ang: number; k: number } | null;
      spark: { x: number; z: number; r: number; a: number } | null;
      /** el velo de detrás de lo que sale del agua (0 → 1) */
      veil?: number;
      /** y su resplandor: el centro (px de la pantalla), el radio (px) y cuánto (0 → 1) */
      glow?: { x: number; y: number; r: number; a: number } | null;
      /** lo que ha pasado desde el anterior (s: la fauna) */
      dt?: number;
    }) {
      timeU.value = o.time;
      const landed = o.bob.inWater && !lastIn;
      lastIn = o.bob.inWater;
      fauna.step(o.dt ?? 0, o.time, { x: o.bob.x, z: o.bob.z, landed });
      veilU.uK.value = o.veil ?? 0;
      veilU.uT.value = reduced ? 0 : o.time; // en calma, los rayos quietos
      if (o.glow && o.glow.a > 0.002) veilU.uGlow.value.set(o.glow.x / PIX, (H - o.glow.y) / PIX, o.glow.r / PIX, o.glow.a);
      else veilU.uGlow.value.w = 0;
      const fw = wU.uFishW.value as number[];
      for (let i = 0; i < MAX_FISH; i++) {
        const f = o.fish[i];
        if (!f || f.alpha <= 0.01) { fishB[i].x = 0; continue; }
        fishU[i].set(f.x, f.z, f.ang, f.len);
        fishB[i].set(f.alpha, f.deep, f.shape, f.phase);
        fw[i] = f.amp;
      }
      for (let i = 0; i < MAX_MINNOW; i++) { const m = o.minnows[i]; if (m) minU[i].set(m.x, m.z, m.ang, m.alpha); else minU[i].w = 0; }
      for (let i = 0; i < MAX_RIP; i++) { const r = o.ripples[i]; if (r) ripU[i].set(r.x, r.z, r.r, r.a); else ripU[i].w = 0; }
      if (o.cursor) cursorU.set(o.cursor.x, o.cursor.z, o.cursor.r, o.cursor.a); else cursorU.w = 0;
      const b = o.bob;
      bob.visible = b.show > 0.01;
      bob.position.set(b.x, b.y, b.z);
      bob.scale.setScalar(Math.max(0.001, b.show));
      hookG.visible = b.hook;
      const cut = b.inWater ? WATER + 0.002 : -99;
      for (const m of bobMats) m.uniforms.uCut.value = cut;
      (wU.uBob.value as THREE.Vector4).set(b.x, b.z, b.inWater && b.show > 0.5 ? BOB * (1.25 + 0.3 * b.sunk) : 0, b.sunk);
      if (o.wake) (wU.uWake.value as THREE.Vector4).set(o.wake.x, o.wake.z, o.wake.ang, o.wake.k); else (wU.uWake.value as THREE.Vector4).w = 0;
      if (o.spark) (wU.uSpark.value as THREE.Vector4).set(o.spark.x, o.spark.z, o.spark.r, o.spark.a); else (wU.uSpark.value as THREE.Vector4).w = 0;
      // el sedal
      if (o.line && o.line.length) {
        line.visible = true;
        for (let i = 0; i < N_LINE; i++) { const p = o.line[Math.min(o.line.length - 1, i)]; linePos.set([p.x, p.y, p.z], i * 3); }
        (lineGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
        lineGeo.setDrawRange(0, Math.min(N_LINE, o.line.length));
      } else line.visible = false;
      // las gotas
      for (let i = 0; i < MAX_DROP; i++) {
        const d = o.drops[i];
        if (d) { dropPos.set([d.x, d.y, d.z], i * 3); dropSize[i] = d.s; } else { dropPos.set([0, -99, 0], i * 3); dropSize[i] = 0; }
      }
      (dropGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (dropGeo.getAttribute('size') as THREE.BufferAttribute).needsUpdate = true;
    },
    /** Lo pinta: el suelo y el agua, lo de encima (con contorno) y el sedal */
    render() {
      renderer.setRenderTarget(null);
      renderer.clear();
      renderer.render(ground, camera);
      renderer.setRenderTarget(propsRT);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(props, camera);
      renderer.setClearColor(PAPER, 1);
      renderer.setRenderTarget(null);
      renderer.render(quad, quadCam);
      renderer.render(lineScene, camera);
      if (veilU.uK.value > 0.002 || veilU.uGlow.value.w > 0.002) renderer.render(veil, quadCam);
    },
    /** Las piezas de la escena, por si hace falta (el corcho: su radio) */
    BOB,
    /** Algo de la fauna cae al agua (la rana: big = se tira; si no, sube a un nenúfar): river.ts salpica */
    onSplash: null as ((x: number, z: number, big: boolean) => void) | null,
    dispose() {
      propsRT.dispose();
      for (const s of [ground, props, lineScene, quad, veil]) s.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh || (o as THREE.Points).isPoints || (o as THREE.Line).isLine) { m.geometry?.dispose(); (m.material as THREE.Material)?.dispose(); } });
      crownGeo.dispose(); trunkGeo.dispose(); petalGeo.dispose();
    },
  };
  return world;
}
export type World = ReturnType<typeof createWorld>;
