// ─────────────────────────────────────────────────────────────
//  Las casillas del bestiario del laguito, como los iconos de un bestiario (de
//  Monster Hunter, que le encanta a Alex): cada cosa en 3D (models.ts), en
//  color y con puntos, con el contorno gordo, sobre su pergamino (cel.ts: más
//  oscuro hacia los bordes, también a puntos); y su silueta, para lo que aún no
//  has pescado. Se pintan una vez, en UN solo lienzo WebGL (el navegador no deja
//  tener muchos a la vez), y se guardan como imágenes. Los puntos, como los de
//  la mascota: 2 px en escritorio y 1 px en móvil (THUMB: cuántos puntos mide
//  cada casilla), nunca a medias.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { addCatchLights, createCel } from './cel';
import { CATCH_IDS, CATCHES, type CatchId } from './catalog';
import { buildCatch } from './models';

/** Los puntos de cada casilla: en escritorio (2 px por punto) y en móvil (1 px) */
export const THUMB = { wide: 44, narrow: 48 };
export type Thumb = { img: string; sil: string };
export type Thumbs = Record<CatchId, Thumb>;

const css = (name: string, fallback: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

export function makeThumbs(dots: number): Thumbs {
  const canvas = document.createElement('canvas');
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setClearColor(0x000000, 0);
  r.setSize(dots, dots, false);
  const cel = createCel(r, { outline: 2, tile: [css('--river-parch', '#f1e4c3'), css('--river-parch2', '#d6bf8e')] });
  cel.setSize(dots, dots);
  const cam = new THREE.OrthographicCamera(-0.64, 0.64, 0.64, -0.64, -10, 10);
  const out = {} as Thumbs;
  for (const id of CATCH_IDS) {
    const scene = new THREE.Scene();
    addCatchLights(scene);
    const m = buildCatch(id);
    // lo que tiene cara, casi de frente; los peces, de lado y un poco de tres cuartos; lo demás, más girado (que se vea su volumen)
    m.root.rotation.set(m.face ? 0.12 : 0.3, m.face ? -0.3 : CATCHES[id].kind === 'fish' ? -0.5 : -0.7, 0);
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
