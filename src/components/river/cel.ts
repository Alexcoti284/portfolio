// ─────────────────────────────────────────────────────────────
//  Lo que sale del agua en el río (y sus miniaturas del cuaderno), EN COLOR:
//  a diferencia de la mascota y su caña, sin dithering (Alex: con todo en
//  puntos, el río quedaba recargado). Sigue en puntos grandes (el lienzo va a
//  2 px por punto en escritorio y a 1 px en móvil, como la mascota), con el
//  sombreado por tramos de MeshToonMaterial (models.ts: luz, media luz y
//  sombra, sin degradados) y, aquí, un contorno de tinta de un punto.
//  La escena se pinta en una textura y este filtro la pasa al lienzo:
//    · donde hay algo, su color;
//    · donde no hay nada pero sí justo al lado, el contorno.
//  Efectos: sil (0 → 1: la silueta, para lo que aún no tienes en el cuaderno)
//  y dissolve (0 → 1: se deshace en puntos; en calma, aparecer y desaparecer).
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { COLORES } from '../mascot/look';

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uTexel;
  uniform vec3 uInk;
  uniform float uSil, uDissolve;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  // la escena está en luz lineal: a la curva de la pantalla (sRGB)
  vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
  void main() {
    if (uDissolve > 0.0 && hash(floor(gl_FragCoord.xy) * 1.37) < uDissolve) discard;
    vec4 c = texture2D(tDiffuse, vUv);
    if (c.a < 0.5) {
      float n = max(max(texture2D(tDiffuse, vUv + vec2(uTexel.x, 0.0)).a, texture2D(tDiffuse, vUv - vec2(uTexel.x, 0.0)).a),
                    max(texture2D(tDiffuse, vUv + vec2(0.0, uTexel.y)).a, texture2D(tDiffuse, vUv - vec2(0.0, uTexel.y)).a));
      if (n < 0.5) discard;
      gl_FragColor = vec4(uInk, 1.0);
      return;
    }
    gl_FragColor = vec4(mix(toSRGB(clamp(c.rgb, 0.0, 1.0)), uInk, uSil), 1.0);
  }
`;

export interface CelFx { sil: number; dissolve: number }

/** La luz de lo que sale del agua: una luz general suave (así la sombra no se queda negra) y una principal desde
 *  arriba a la izquierda, por delante (la de la mascota, sin la de contra: con color, lo quemaba) */
export function addCatchLights(scene: THREE.Scene) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d4c8, 1.35));
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(-3, 4, 5);
  scene.add(key);
}

export function createCel(renderer: THREE.WebGLRenderer) {
  const target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const u = {
    tDiffuse: { value: target.texture },
    uTexel: { value: new THREE.Vector2(0.5, 0.5) },
    uInk: { value: new THREE.Color(COLORES.tinta).convertLinearToSRGB() },
    uSil: { value: 0 }, uDissolve: { value: 0 },
  };
  const quad = new THREE.Scene();
  quad.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true })));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    setSize(w: number, h: number) { target.setSize(w, h); u.uTexel.value.set(1 / w, 1 / h); },
    /** Pinta la escena en la textura y la pasa al lienzo (clear = false: encima de lo que ya hay, el río; el renderer,
     *  con autoClear = false) */
    render(scene: THREE.Scene, camera: THREE.Camera, fx: CelFx, clear = true) {
      u.uSil.value = fx.sil;
      u.uDissolve.value = fx.dissolve;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      if (clear) renderer.clear();
      renderer.render(quad, cam);
    },
    dispose() { target.dispose(); },
  };
}
