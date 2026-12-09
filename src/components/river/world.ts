// ─────────────────────────────────────────────────────────────
//  El laguito (la zona personal; por dentro aún se llama "river"): LA ESCENA,
//  como la pesca de Wii Play (pedido por Alex, con el vídeo de referencia), pero
//  nuestra y TODA BLANCA, con puntos (dithering):
//    · vista en perspectiva, como si estuvieras de pie delante del laguito: un
//      óvalo con el borde de tinta gordo (más gordo por delante), la pared del
//      fondo por dentro y el agua, un poco más baja;
//    · el suelo, papel; detrás del agua, unos árboles redondos (con su sombra en
//      el suelo y su reflejo en el agua), unas matas de hierba y unas flores;
//    · en el agua (un shader): puntos azules, más densos hacia el borde, con
//      brillos y el reflejo de los árboles; encima, las sombras de lo que nada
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
export const MAX_FISH = 12, MAX_MINNOW = 8, MAX_RIP = 16, MAX_TREE = 6, MAX_DROP = 28;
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

// ── El suelo: papel, con la sombra de los árboles, el borde de tinta del laguito y la sombra del corcho ──
const GROUND = /* glsl */ `
  uniform vec3 uPaper, uInk, uShade;
  uniform vec4 uTrees[${MAX_TREE}];
  uniform vec4 uCursor;
  uniform float uRim;
  varying vec3 vW;
  ${COMMON}
  ${EDGE}
  void main() {
    vec2 p = vW.xz;
    float th = bayer4(gl_FragCoord.xy);
    vec3 col = uPaper;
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
  uniform vec3 uPaper, uInk, uWater, uDeep, uShade, uFloat;
  uniform float uTime, uCalm;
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
    } else if (kind < 6.5) { // el ajolote: la cabeza con sus branquias, cuatro patitas y la cola plana
      q.y -= sin(ph + q.x / L * 3.0) * L * amp * clamp(-q.x / L, 0.0, 1.0);
      s = ell(q, vec2(0.02 * L, 0.0), vec2(0.27 * L, 0.085 * L));
      s = max(s, ell(q, vec2(0.3 * L, 0.0), vec2(0.11 * L, 0.11 * L)));
      s = max(s, ell(q, vec2(-0.36 * L, 0.0), vec2(0.2 * L, 0.04 * L)));
      for (int i = 0; i < 2; i++) {
        float sd = i == 0 ? 1.0 : -1.0;
        for (int j = 0; j < 3; j++) { float a = 0.5 + float(j) * 0.45; s = max(s, ellR(q, vec2(0.26 * L, sd * 0.1 * L) + vec2(-sin(a), sd * cos(a)) * 0.06 * L, vec2(0.05 * L, 0.018 * L), sd * (1.57 - a))); }
        float st = sin(ph * 0.7 + sd) * 0.3;
        s = max(s, ellR(q, vec2(0.14 * L, sd * 0.11 * L), vec2(0.06 * L, 0.025 * L), -sd * (1.1 + st)));
        s = max(s, ellR(q, vec2(-0.14 * L, sd * 0.1 * L), vec2(0.06 * L, 0.025 * L), -sd * (1.9 - st)));
      }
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
    // el agua: más clara en medio y más oscura hacia el borde, con nubes que pasan despacio (el reflejo del cielo)
    float d = 0.2 + 0.36 * smoothstep(0.16, 0.0, e) + 0.06 * (vnoise(p * 1.6 + vec2(t * 0.04, t * 0.015)) - 0.5);
    // el reflejo de los árboles (al fondo): manchas más oscuras
    for (int i = 0; i < ${MAX_TREE}; i++) {
      vec4 r = uRefl[i];
      if (r.z <= 0.0) continue;
      vec2 o = (p - r.xy) / vec2(r.z, r.w);
      float an = atan(o.y, o.x);
      float k = 1.0 - length(o) / (1.0 + 0.1 * sin(an * 6.0 + r.x * 9.0) + 0.04 * sin(t * 1.3 + p.x * 20.0));
      if (k > 0.0) d += 0.16 + 0.1 * smoothstep(0.0, 0.4, k);
    }
    vec3 col = th < d ? uWater : uPaper;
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
      if (b.z > 6.5) { // los tesoros: en el fondo, con una estrellita que se enciende de vez en cuando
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
    // un destello (al completar el cuaderno, el agua brilla)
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
/** El velo de detrás de la ficha de lo nuevo: la escena, más pálida (papel por encima; k = cuánto: 0 → 1) */
const VEIL = /* glsl */ `
  uniform vec3 uPaper; uniform float uK;
  void main() { gl_FragColor = vec4(uPaper, uK); }
`;
const LINE_V = /* glsl */ `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

export interface Fish { x: number; z: number; ang: number; len: number; alpha: number; deep: number; shape: number; phase: number; amp: number }
export interface Minnow { x: number; z: number; ang: number; alpha: number }
export interface Ripple { x: number; z: number; r: number; a: number }
export interface Drop { x: number; y: number; z: number; s: number }

export function createWorld(renderer: THREE.WebGLRenderer) {
  const PAPER = srgb(css('--paper', '#fbfaf7'));
  const INK_C = srgb(css('--river-ink', '#0b0b0c'));
  const WATER_C = srgb(css('--river-water', '#2f78c4'));
  const SHADE_C = srgb(css('--river-dark', '#16324a'));
  const LEAF_C = srgb(css('--river-leaf', '#2f8a46'));
  const WOOD_C = srgb(css('--river-wood', '#7a4a2e'));
  const PINK_C = srgb(css('--river-pink', '#e2508f'));
  const SUN_C = srgb(css('--river-sun', '#f2b417'));
  const FLOAT_C = srgb(css('--river-float', '#ef5a3c'));
  renderer.setClearColor(PAPER, 1);

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  const pond = { rx: 1.5, rz: 1 };

  // ── El suelo, la pared y el agua (una escena, con profundidad) ──
  const ground = new THREE.Scene();
  const treeU = v4s(MAX_TREE), reflU = v4s(MAX_TREE);
  const cursorU = new THREE.Vector4(0, 0, 0, 0);
  const pondU = { value: new THREE.Vector2(pond.rx, pond.rz) };
  const gU = {
    uPaper: { value: PAPER }, uInk: { value: INK_C }, uShade: { value: SHADE_C }, uPond: pondU,
    uTrees: { value: treeU }, uCursor: { value: cursorU }, uRim: { value: 0.022 },
  };
  const groundMat = new THREE.ShaderMaterial({ vertexShader: VERT_W, fragmentShader: GROUND, uniforms: gU });
  const wallMat = new THREE.ShaderMaterial({ vertexShader: VERT_W, fragmentShader: WALL, uniforms: { uPaper: { value: PAPER }, uWater: { value: WATER_C }, uTop: { value: -WATER } } });
  const fishU = v4s(MAX_FISH), fishB = v4s(MAX_FISH), minU = v4s(MAX_MINNOW), ripU = v4s(MAX_RIP);
  const wU = {
    uPaper: { value: PAPER }, uInk: { value: INK_C }, uWater: { value: WATER_C }, uDeep: { value: WATER_C }, uShade: { value: SHADE_C }, uFloat: { value: FLOAT_C },
    uPond: pondU, uTime: { value: 0 }, uCalm: { value: 0 },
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
  const faceCam = (o: THREE.Object3D) => { o.rotation.y = Math.atan2(camera.position.x - o.position.x, camera.position.z - o.position.z); };
  const buildDecor = (narrow: boolean) => {
    decor.clear();
    const { rx, rz } = pond;
    // los árboles: detrás del laguito y alguno a los lados (x en partes de rx; z en partes de rz)
    const T: [number, number, number][] = narrow
      ? [[-0.78, -1.42, 0.2], [0.05, -1.55, 0.23], [0.8, -1.35, 0.19]]
      : [[-1.08, -0.72, 0.2], [-0.5, -1.45, 0.26], [0.28, -1.58, 0.29], [0.82, -1.24, 0.23], [1.16, -0.38, 0.18]];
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
    // la hierba: detrás, por delante a la izquierda y a un lado
    const G: [number, number, number][] = narrow
      ? [[-0.25, -1.16, 0.16], [0.5, -1.13, 0.14], [-0.75, 1.13, 0.17], [0.3, 1.16, 0.13]]
      : [[-0.28, -1.12, 0.17], [0.18, -1.14, 0.2], [-0.74, 1.1, 0.2], [-0.36, 1.2, 0.14], [1.07, 0.5, 0.13]];
    G.forEach(([x, z, s], i) => {
      const m = new THREE.Mesh(tuftGeo(5 + (i % 3), i * 1.9 + 0.4), grassM);
      m.position.set(x * rx, 0, z * rz);
      m.scale.set(s * 1.6, s, s);
      faceCam(m);
      decor.add(m);
    });
    // las flores: una por delante a la derecha y otra pequeña a la izquierda
    const F: [number, number, number][] = narrow ? [[0.8, 1.12, 0.11], [-1.12, -0.2, 0.08]] : [[0.8, 1.06, 0.12], [-1.12, 0.42, 0.085]];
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
  const veilU = { uPaper: { value: PAPER }, uK: { value: 0 } };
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
      /** el velo de detrás de la ficha de lo nuevo (0 → 1) */
      veil?: number;
    }) {
      wU.uTime.value = o.time;
      veilU.uK.value = o.veil ?? 0;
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
      if (veilU.uK.value > 0.002) renderer.render(veil, quadCam);
    },
    /** Las piezas de la escena, por si hace falta (el corcho: su radio) */
    BOB,
    dispose() {
      propsRT.dispose();
      for (const s of [ground, props, lineScene, quad, veil]) s.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh || (o as THREE.Points).isPoints || (o as THREE.Line).isLine) { m.geometry?.dispose(); (m.material as THREE.Material)?.dispose(); } });
      crownGeo.dispose(); trunkGeo.dispose(); petalGeo.dispose();
    },
  };
  return world;
}
export type World = ReturnType<typeof createWorld>;
