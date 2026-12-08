// ─────────────────────────────────────────────────────────────
//  Las miniaturas del cuaderno de la playa: cada cosa en 3D (models.ts), en color y
//  con su contorno (cel.ts, como al sacarla del agua), y su silueta (para lo que
//  aún no has pescado, como en un bestiario). Se pintan una vez, en UN solo
//  lienzo WebGL (el navegador no deja tener muchos a la vez), y se guardan como
//  imágenes. Dos tamaños, en puntos: el de la casilla (THUMB.small) y el de la
//  ficha (THUMB.big). Se enseñan a 1 o 2 px por punto (nunca a medias: se
//  verían puntos de distinto tamaño).
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { addCatchLights, createCel } from './cel';
import { CATCH_IDS, CATCHES, type CatchId } from './catalog';
import { buildCatch } from './models';

export const THUMB = { small: 48, big: 80 };
export type Thumb = { img: string; sil: string };
export type Thumbs = Record<CatchId, { small: Thumb; big: Thumb }>;

export function makeThumbs(): Thumbs {
  const canvas = document.createElement('canvas');
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setClearColor(0x000000, 0);
  const cel = createCel(r);
  const cam = new THREE.OrthographicCamera(-0.6, 0.6, 0.6, -0.6, -10, 10);
  const shot = (scene: THREE.Scene, dots: number): Thumb => {
    r.setSize(dots, dots, false);
    cel.setSize(dots, dots);
    cel.render(scene, cam, { sil: 0, dissolve: 0 });
    const img = canvas.toDataURL();
    cel.render(scene, cam, { sil: 1, dissolve: 0 });
    return { img, sil: canvas.toDataURL() };
  };
  const out = {} as Thumbs;
  for (const id of CATCH_IDS) {
    const scene = new THREE.Scene();
    addCatchLights(scene);
    const m = buildCatch(id);
    // lo que tiene cara, casi de frente; los peces, de lado y un poco de tres cuartos; lo demás, más girado (que se vea su volumen)
    m.root.rotation.set(m.face ? 0.12 : 0.3, m.face ? -0.3 : CATCHES[id].kind === 'fish' ? -0.5 : -0.7, 0);
    m.anim?.(2.3); // el reloj de arena, a media caída
    scene.add(m.root);
    out[id] = { small: shot(scene, THUMB.small), big: shot(scene, THUMB.big) };
  }
  cel.dispose();
  r.dispose();
  r.forceContextLoss();
  return out;
}
