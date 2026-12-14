// La luz de la mascota (y la de su ropa volando y el guante de boxeo). De sus tonos salen los puntos (dither.ts).

import * as THREE from 'three';

/** Aspereza de cada material (más = luz más repartida, sin brillo) */
export const ROUGH = { piel: 0.55, pelo: 0.6, tela: 0.85, guante: 0.5, oscuro: 0.4 };

/** Principal desde arriba a la izquierda, contraluz desde detrás a la derecha y ambiente cielo/suelo */
export function addLights(scene: THREE.Scene) {
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(-3, 4, 5);

  const back = new THREE.DirectionalLight(0xffffff, 2.2); // dibuja el borde
  back.position.set(5, 1.5, -4);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x5a5a5a, 1.1), key, back);
}
