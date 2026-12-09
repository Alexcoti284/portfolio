// ─────────────────────────────────────────────────────────────
//  Los dibujos de los TESOROS para la pecera (los peces son 2D: sprites.ts):
//  cada uno en 3D (models.ts), en color y con puntos, con su contorno de tinta
//  (cel.ts), con el fondo transparente; y su silueta, para lo que aún no has
//  pescado. Se pintan una vez, en UN solo lienzo WebGL (el navegador no deja
//  tener muchos a la vez), y se guardan como imágenes: para la arena de la
//  pecera (tank.ts) y para sus casillas (journal.ts). Los puntos, como los de
//  la mascota: 2 px en escritorio y 1 px en móvil, nunca a medias.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { addCatchLights, createCel } from './cel';
import { TREASURE_IDS, type TreasureId } from './catalog';
import { buildCatch } from './models';

export type Thumb = { img: string; sil: string };
export type Thumbs = Record<TreasureId, Thumb>;

/** Todos los tesoros, de dots × dots puntos (outline: el contorno, de 1 o 2 puntos) */
export function makeThumbs(dots: number, outline: 1 | 2 = 2): Thumbs {
  const canvas = document.createElement('canvas');
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setClearColor(0x000000, 0);
  r.setSize(dots, dots, false);
  const cel = createCel(r, { outline });
  cel.setSize(dots, dots);
  const cam = new THREE.OrthographicCamera(-0.6, 0.6, 0.6, -0.6, -10, 10);
  const out = {} as Thumbs;
  for (const id of TREASURE_IDS) {
    const scene = new THREE.Scene();
    addCatchLights(scene);
    const m = buildCatch(id);
    // lo que tiene cara, casi de frente; lo demás, girado (que se vea su volumen)
    m.root.rotation.set(m.face ? 0.12 : 0.3, m.face ? -0.3 : -0.7, 0);
    m.anim?.(m.pose ?? 2.3); // (el reloj de arena, a media caída; la máscara, activada)
    scene.add(m.root);
    cel.render(scene, cam, { sil: 0, dissolve: 0 });
    const img = canvas.toDataURL();
    cel.render(scene, cam, { sil: 1, dissolve: 0 });
    out[id] = { img, sil: canvas.toDataURL() };
  }
  cel.dispose();
  r.dispose();
  r.forceContextLoss();
  return out;
}
