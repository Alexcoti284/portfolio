// ─────────────────────────────────────────────────────────────
//  Filtro de DITHERING ORDENADO de 1 bit (matriz de Bayer 4×4), como sebg.ch:
//  la escena se pinta en una textura (en coma flotante: sin escalones en las
//  sombras) y cada píxel sale tinta o papel según su luminancia (con la curva
//  de gamma de la pantalla) comparada con un umbral que cambia en cada punto
//  de la matriz (0, 1/16 … 15/16).
//
//  Efectos para los trucos:
//    sil      0 → 1  silueta negra
//    dissolve 0 → 1  se deshace en puntos (desaparece)
//    noise    0 → 1  umbral aleatorio en vez de Bayer (ruido al reaparecer)
//    flash    0 → 1  más luz (flash de la foto, truco de posar)
//    outline  0 / 1   un contorno de tinta de un punto alrededor (la mano del
//                     laguito, river/hand.ts: que se lea encima del agua)
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { COLORES } from './look';

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec3 uInk, uPaper;
  uniform float uSil, uDissolve, uNoise, uFlash, uSeed, uOutline;
  uniform vec2 uTexel;
  varying vec2 vUv;
  float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
  float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
  void main() {
    vec4 c = texture2D(tDiffuse, vUv);
    if (c.a < 0.5) {
      // el contorno: lo de fuera que toca algo de dentro, en tinta
      if (uOutline > 0.5 && texture2D(tDiffuse, vUv + vec2(uTexel.x, 0.0)).a + texture2D(tDiffuse, vUv - vec2(uTexel.x, 0.0)).a
          + texture2D(tDiffuse, vUv + vec2(0.0, uTexel.y)).a + texture2D(tDiffuse, vUv - vec2(0.0, uTexel.y)).a > 0.5) {
        gl_FragColor = vec4(uInk, 1.0);
        return;
      }
      discard;
    }
    vec2 px = floor(gl_FragCoord.xy);
    if (uDissolve > 0.0 && hash(px * 1.37) < uDissolve) discard;
    // luminancia de la luz real (lineal) y luego la curva de la pantalla
    float l = pow(max(dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.0), 1.0 / 2.2);
    l = (l + uFlash) * (1.0 - uSil);
    float th = mix(bayer4(px), hash(px + 7.0), uNoise);
    gl_FragColor = vec4(l > th ? uPaper : uInk, 1.0);
  }
`;

export interface DitherFx { sil: number; dissolve: number; noise: number; flash: number; outline?: number }

export function createDither(renderer: THREE.WebGLRenderer) {
  const target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const u = {
    tDiffuse: { value: target.texture },
    uInk: { value: new THREE.Color(COLORES.tinta).convertLinearToSRGB() },
    uPaper: { value: new THREE.Color(COLORES.papel).convertLinearToSRGB() },
    uSil: { value: 0 }, uDissolve: { value: 0 }, uNoise: { value: 0 }, uFlash: { value: 0 }, uSeed: { value: 0 },
    uOutline: { value: 0 }, uTexel: { value: new THREE.Vector2(0.5, 0.5) },
  };
  const quad = new THREE.Scene();
  quad.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true })));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const keep = new THREE.Color();

  return {
    setSize(w: number, h: number) { target.setSize(w, h); u.uTexel.value.set(1 / w, 1 / h); },
    /** Pinta la escena en la textura y la pasa por el filtro al lienzo (clear = false: encima de lo que ya hay,
     *  p. ej. los peces sobre el fondo del mar; el renderer, con autoClear = false) */
    render(scene: THREE.Scene, camera: THREE.Camera, fx: DitherFx, time: number, clear = true) {
      u.uSil.value = fx.sil;
      u.uDissolve.value = fx.dissolve;
      u.uNoise.value = fx.noise;
      u.uFlash.value = fx.flash;
      u.uOutline.value = fx.outline ?? 0;
      u.uSeed.value = fx.noise > 0 ? (time * 13.7) % 100 : 0;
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
