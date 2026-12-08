// ─────────────────────────────────────────────────────────────
//  Manos y brazos del muñeco: la forma de la mano (dedos y pulgar) y el giro de hombro, codo y muñeca.
//  Lo usan Mascot.ts (cada fotograma) y el estudio de poses (para diseñar gestos sin recorrer la web).
// ─────────────────────────────────────────────────────────────
import type * as THREE from 'three';
import type { ArmRig } from './model';
import type { Arm, Hand } from './motion';

/** Forma de la mano: dedos estirados o doblados, el índice (señalar, la V), el pulgar… */
export function setHand(arm: ArmRig, h: Hand) {
  arm.hand.visible = h !== 'glove';
  arm.glove.visible = h === 'glove';
  // el guante es una mano "en espejo" (el pulgar, del lado contrario al que tocaría según hacia dónde se cierran los
  // dedos). Al resto de gestos les da igual, pero con el pulgar arriba se veía el dorso, como un pulgar hacia atrás:
  // en 'thumb' los dedos se cierran hacia el otro lado (se ven los nudillos doblados) y el pulgar nace de ese lado
  const flip = h === 'thumb' ? -1 : 1;
  const curl = (f: THREE.Group, c: number) => { f.rotation.x = -c * 1.9 * flip; };
  const closed = h === 'fist' || h === 'point' || h === 'peace' || h === 'thumb';
  // sujetar el abanico: los dedos a medio cerrar · la carta: casi abiertos, como una pinza con el pulgar
  arm.fingers.forEach((f) => { curl(f, closed ? 1 : h === 'hold' ? 0.55 : h === 'pinch' ? 0.35 : 0); f.rotation.z = 0; f.scale.setScalar(1); });
  if (h === 'point' || h === 'peace') curl(arm.index, 0);
  if (h === 'point') arm.index.scale.set(1.1, 1.35, 1.1); // el índice, un poco más largo: que se lea hacia dónde señala
  if (h === 'wave') // saludar: los dedos en abanico y un poco más largos (que se lea la mano abierta)
    arm.fingers.forEach((f, i) => { f.rotation.z = [-1, -0.35, 0.35, 1][i] * 0.22; f.scale.set(1.1, 1.25, 1.1); });
  if (h === 'peace') { // la V bien abierta y con los dedos largos: que se lea con los puntos
    curl(arm.middle, 0);
    arm.index.rotation.z = -arm.d * 0.34; arm.middle.rotation.z = arm.d * 0.3; // cada uno hacia su lado
    arm.index.scale.set(1.15, 1.6, 1.15); arm.middle.scale.set(1.15, 1.6, 1.15);
  }
  const open = h === 'open' || h === 'wave';
  arm.thumb.position.z = 0.05 * flip;
  if (h === 'thumb') { // el pulgar arriba ("¡ok!"): sale de lado, perpendicular a los dedos, largo y gordo para que se lea
    arm.thumb.rotation.set(0, 0, -arm.d * 1.5);
    arm.thumb.scale.set(1.15, 1.45, 1.15);
  } else {
    arm.thumb.rotation.set(open ? 0 : h === 'pinch' ? -0.5 : -0.8, 0, -arm.d * (h === 'wave' ? 1.1 : open ? 0.9 : 0.4));
    arm.thumb.scale.setScalar(1);
  }
}

/** Coloca el brazo: hombro, codo y muñeca (los giros de lado van con d, así el mismo gesto vale para las dos manos) */
export function placeArm(arm: ArmRig, a: Arm, gloves = 0) {
  arm.shoulder.rotation.set(a.x, arm.d * a.y, arm.d * a.z);
  arm.elbow.rotation.set(a.ex, 0, arm.d * a.ez);
  arm.wrist.rotation.x = a.wx ?? 0;
  arm.wrist.rotation.y = arm.d * (a.wy ?? 0);
  arm.wrist.rotation.z = arm.d * (a.wz ?? 0);
  arm.glove.scale.setScalar(Math.max(0.001, gloves) * (1 + Math.max(0, -a.x - 1.1) * 0.8)); // el puñetazo "se acerca"
}
