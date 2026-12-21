// Las piezas del muñeco que mueve la animación.

import type * as THREE from 'three';
import type { Outfit } from '../outfit';

export interface ArmRig {
  d: 1 | -1; // 1 = brazo de la derecha de la pantalla · -1 = de la izquierda
  shoulder: THREE.Group;
  elbow: THREE.Group;
  wrist: THREE.Group;
  hand: THREE.Group;
  /** índice, corazón, anular y meñique: dónde nace cada uno (se estira o se separa) y sus tres articulaciones (se doblan) */
  fingers: THREE.Group[];
  joints: THREE.Group[][];
  thumb: THREE.Group;
  thumbTip: THREE.Group;
  glove: THREE.Group; // guante de boxeo (truco)
}

export interface EyeRig {
  d: 1 | -1;
  oval: THREE.Group;
  happy: THREE.Mesh;
  closed: THREE.Mesh;
  spiral: THREE.Mesh;
}

export interface BrowRig {
  d: 1 | -1;
  bar: THREE.Mesh;
}

export interface MouthRig {
  group: THREE.Group;
  smile: THREE.Group;
  o: THREE.Mesh;
  closed: THREE.Mesh;
  flat: THREE.Mesh;
}

export interface Rig {
  root: THREE.Group; // todo el muñeco (se mueve, salta, gira…)
  body: THREE.Group; // cuerpo y brazos (se gira hacia el contenido)
  head: THREE.Group;
  eyes: EyeRig[];
  brows: BrowRig[];
  nose: THREE.Mesh;
  mouth: MouthRig;
  arms: { R: ArmRig; L: ArmRig };
  outfit: Outfit; // la ropa de cada sección
  hair: THREE.Group; // gira desde encima de las orejas: el gorro lo aplasta un poco
}
