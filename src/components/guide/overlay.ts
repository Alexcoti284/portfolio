// Un lienzo 3D encima de toda la página, sin recibir el ratón, con el mismo dithering y la misma luz que la
// mascota. Lo usan el guante de boxeo y la ropa de la 404.

import * as THREE from 'three';
import { dotSize } from '../../lib/screen';
import { createDither } from '../mascot/dither';
import { addLights } from '../mascot/light';

const NO_FX = { sil: 0, dissolve: 0, noise: 0, flash: 0 };

export function createOverlay(camera: THREE.Camera, zIndex: number) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    zIndex: String(zIndex),
    imageRendering: 'pixelated',
  });
  document.body.append(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: false });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  addLights(scene);
  const dither = createDither(renderer);

  return {
    scene,
    /** Ajusta el lienzo a la ventana, con los mismos puntos que la mascota. Devuelve el tamaño de la ventana */
    resize() {
      const W = innerWidth, H = innerHeight, dot = dotSize();
      const w = Math.max(2, Math.round(W / dot)), h = Math.max(2, Math.round(H / dot));
      renderer.setSize(w, h, false);
      dither.setSize(w, h);
      return { W, H };
    },
    render(time: number) {
      dither.render(scene, camera, NO_FX, time);
    },
    dispose() {
      renderer.dispose();
      dither.dispose();
      canvas.remove();
    },
  };
}
