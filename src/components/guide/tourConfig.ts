// Qué hace la mascota en cada sección. El orden de las secciones, su color y el lado están en content.ts.

import type { Gesture, OutfitName, Pose } from '../mascot/Mascot';

/** La pose (el resto: gestos de explicar, 'point'). Solo saluda en el inicio y en la 404 */
export const ACT: Record<string, Pose> = {
  top: 'wave',
  about: 'tell',
  experience: 'deal',
  stack: 'idle',
  notfound: 'wave',
};

/** El tamaño (1 = normal). Guide.css repite el del inicio y el de la 404 (--fs) para el primer pintado */
export const SIZE: Record<string, number> = { top: 1.22, contact: 1.22, notfound: 1.22 };
/** En móvil, donde va en el centro, un poco más grande */
export const SIZE_NARROW: Record<string, number> = { top: 1.4, contact: 1.4, notfound: 1.4 };

/** La ropa */
export const WEAR: Record<string, OutfitName[]> = {
  experience: ['tie'],
  console: ['phones'],
  fishing: ['hat'],
};

/** El gesto de cada frase, en el orden de content.ts → guide (si falta, 'present': la mano abierta hacia el
 *  contenido). En móvil, 'point' pasa a 'pointUp': ahí el contenido queda encima */
export const SCRIPT: Record<string, Gesture[]> = {
  // proyecto final · consola desde cero · Godot · Raspberry Pi · la web · GitHub (el botón de arriba)
  console: ['present', 'explain', 'present', 'explain', 'point', 'pointUp'],
  // proyecto actual · capturas, spots y sesiones · web y móvil · "dos de mis pasiones"
  fishing: ['present', 'explain', 'point', 'thumbsUp'],
  // "Aquí concluye el recorrido" · escríbeme (señala el email)
  contact: ['tada', 'point'],
};
