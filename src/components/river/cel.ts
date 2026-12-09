// ─────────────────────────────────────────────────────────────
//  Lo que sale del agua en el laguito (y sus miniaturas del cuaderno): EN COLOR
//  Y CON DITHERING (Alex: en color le gustan, pero los quería con puntos, como
//  la mascota). La escena se pinta con luz suave (models.ts) en una textura y
//  este filtro la pasa al lienzo:
//    · donde hay algo, su color, con el BRILLO cuantizado en unos pocos tonos
//      con la matriz de Bayer 4×4 (la de la mascota, mascot/dither.ts): cada
//      punto se queda con el tono de arriba o el de abajo según su umbral, así
//      las sombras y las luces salen a puntos. El tono (el color) no cambia:
//      solo lo claro u oscuro;
//    · donde no hay nada pero sí justo al lado, un contorno de tinta (de un
//      punto o, en el cuaderno, de dos: más gordo, como los iconos de un
//      bestiario de Monster Hunter);
//    · en las casillas del cuaderno (tile), detrás, el pergamino: claro en medio
//      y más oscuro hacia los bordes, también a puntos.
//  Los puntos miden lo que los del lienzo: 2 px en escritorio y 1 px en móvil.
//  Efectos: sil (0 → 1: la silueta, para lo que aún no tienes en el cuaderno)
//  y dissolve (0 → 1: se deshace en puntos; en calma, aparecer y desaparecer).
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { COLORES } from '../mascot/look';

/** En cuántos tonos se reparte el brillo (más = más suave; menos = más puntos) */
export const DITHER_LEVELS = 4;

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uTexel;
  uniform vec3 uInk, uBg, uBg2;
  uniform float uSil, uDissolve, uLevels, uOut, uTile;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  // la matriz de Bayer 4×4, como la de la mascota (mascot/dither.ts)
  float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
  float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
  // la escena está en luz lineal: a la curva de la pantalla (sRGB)
  vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
  void main() {
    vec2 px = floor(gl_FragCoord.xy);
    if (uDissolve > 0.0 && hash(px * 1.37) < uDissolve) discard;
    vec4 c = texture2D(tDiffuse, vUv);
    if (c.a < 0.5) {
      vec2 X = vec2(uTexel.x, 0.0), Y = vec2(0.0, uTexel.y);
      float n = max(max(texture2D(tDiffuse, vUv + X).a, texture2D(tDiffuse, vUv - X).a),
                    max(texture2D(tDiffuse, vUv + Y).a, texture2D(tDiffuse, vUv - Y).a));
      if (uOut > 1.5) { // el contorno gordo: dos puntos (y las esquinas)
        n = max(n, max(max(texture2D(tDiffuse, vUv + 2.0 * X).a, texture2D(tDiffuse, vUv - 2.0 * X).a),
                       max(texture2D(tDiffuse, vUv + 2.0 * Y).a, texture2D(tDiffuse, vUv - 2.0 * Y).a)));
        n = max(n, max(max(texture2D(tDiffuse, vUv + X + Y).a, texture2D(tDiffuse, vUv - X - Y).a),
                       max(texture2D(tDiffuse, vUv + X - Y).a, texture2D(tDiffuse, vUv - X + Y).a)));
      }
      if (n >= 0.5) { gl_FragColor = vec4(uInk, 1.0); return; }
      if (uTile < 0.5) discard;
      // el pergamino de la casilla: claro en medio y más oscuro hacia los bordes (a puntos, con la misma matriz)
      float v = smoothstep(0.3, 1.35, length((vUv - 0.5) * 2.0));
      gl_FragColor = vec4(bayer4(px) < v ? uBg2 : uBg, 1.0);
      return;
    }
    vec3 s = toSRGB(clamp(c.rgb, 0.0, 1.0));
    float v = max(max(s.r, s.g), s.b);              // lo claro que es (el color, a tope, es s / v)
    float q = clamp(floor(v * uLevels + bayer4(px)) / uLevels, 0.0, 1.0);
    vec3 col = q <= 0.0 ? uInk : s / max(v, 1e-4) * q;
    gl_FragColor = vec4(mix(col, uInk, uSil), 1.0);
  }
`;

export interface CelFx { sil: number; dissolve: number }
/** outline = lo gordo del contorno (1 o 2 puntos) · tile = el pergamino detrás (las casillas del cuaderno: sus dos
 *  tonos, en sRGB) */
export interface CelOpts { outline?: 1 | 2; tile?: [string, string] }

/** La luz de lo que sale del agua: una luz general suave (así la sombra no se queda negra) y una principal desde
 *  arriba a la izquierda, por delante (la de la mascota, sin la de contra: con color, lo quemaba) */
export function addCatchLights(scene: THREE.Scene) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9b2a4, 0.8));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(-3, 4, 5);
  scene.add(key);
}

export function createCel(renderer: THREE.WebGLRenderer, opts: CelOpts = {}) {
  const target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const u = {
    tDiffuse: { value: target.texture },
    uTexel: { value: new THREE.Vector2(0.5, 0.5) },
    uInk: { value: new THREE.Color(COLORES.tinta).convertLinearToSRGB() },
    uSil: { value: 0 }, uDissolve: { value: 0 }, uLevels: { value: DITHER_LEVELS },
    uOut: { value: opts.outline ?? 1 }, uTile: { value: opts.tile ? 1 : 0 },
    uBg: { value: new THREE.Color(opts.tile?.[0] ?? '#ffffff').convertLinearToSRGB() },
    uBg2: { value: new THREE.Color(opts.tile?.[1] ?? '#ffffff').convertLinearToSRGB() },
  };
  const quad = new THREE.Scene();
  quad.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true })));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const keep = new THREE.Color();
  return {
    setSize(w: number, h: number) { target.setSize(w, h); u.uTexel.value.set(1 / w, 1 / h); },
    /** Pinta la escena en la textura y la pasa al lienzo (clear = false: encima de lo que ya hay, el laguito; el
     *  renderer, con autoClear = false) */
    render(scene: THREE.Scene, camera: THREE.Camera, fx: CelFx, clear = true) {
      u.uSil.value = fx.sil;
      u.uDissolve.value = fx.dissolve;
      // la textura, transparente (aunque el lienzo se limpie con otro color: el papel del laguito)
      renderer.getClearColor(keep); const keepA = renderer.getClearAlpha();
      renderer.setClearColor(0x000000, 0);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.setClearColor(keep, keepA);
      if (clear) renderer.clear();
      renderer.render(quad, cam);
    },
    dispose() { target.dispose(); },
  };
}
