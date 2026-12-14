// Manos y brazos del muñeco: la forma de la mano y el giro de hombro, codo y muñeca.

import type * as THREE from 'three';
import type { ArmRig } from './model';
import type { Arm, Hand } from './motion';

/** Forma de la mano: dedos estirados o doblados, índice, pulgar… */
export function setHand(arm: ArmRig, h: Hand) {
  arm.hand.visible = h !== 'glove';
  arm.glove.visible = h === 'glove';

  // la mano está "en espejo": con el pulgar arriba se vería el dorso, así que ahí los dedos cierran al otro lado
  const flip = h === 'thumb' ? -1 : 1;
  const curl = (f: THREE.Group, c: number) => { f.rotation.x = -c * 1.9 * flip; };
  const closed = h === 'fist' || h === 'point' || h === 'peace' || h === 'thumb';
  const bent = closed ? 1 : h === 'hold' ? 0.55 : h === 'pinch' ? 0.35 : 0; // hold = el abanico · pinch = una carta

  // ── Dedos ──
  arm.fingers.forEach((f) => {
    curl(f, bent);
    f.rotation.z = 0;
    f.scale.setScalar(1);
  });

  if (h === 'point' || h === 'peace') curl(arm.index, 0);
  if (h === 'point') arm.index.scale.set(1.1, 1.35, 1.1); // más largo: se lee hacia dónde señala

  if (h === 'wave') { // en abanico, para que se lea la mano abierta
    arm.fingers.forEach((f, i) => {
      f.rotation.z = [-1, -0.35, 0.35, 1][i] * 0.22;
      f.scale.set(1.1, 1.25, 1.1);
    });
  }

  if (h === 'peace') { // la V, bien abierta
    curl(arm.middle, 0);
    arm.index.rotation.z = -arm.d * 0.34;
    arm.middle.rotation.z = arm.d * 0.3;
    arm.index.scale.set(1.15, 1.6, 1.15);
    arm.middle.scale.set(1.15, 1.6, 1.15);
  }

  // ── Pulgar ──
  const open = h === 'open' || h === 'wave';
  arm.thumb.position.z = 0.05 * flip;

  if (h === 'thumb') { // arriba, de lado y gordo para que se lea
    arm.thumb.rotation.set(0, 0, -arm.d * 1.5);
    arm.thumb.scale.set(1.15, 1.45, 1.15);
  } else {
    const x = open ? 0 : h === 'pinch' ? -0.5 : -0.8;
    const z = h === 'wave' ? 1.1 : open ? 0.9 : 0.4;
    arm.thumb.rotation.set(x, 0, -arm.d * z);
    arm.thumb.scale.setScalar(1);
  }
}

/** Coloca el brazo. Los giros de lado van multiplicados por d, así el mismo gesto vale para las dos manos */
export function placeArm(arm: ArmRig, a: Arm, gloves = 0) {
  arm.shoulder.rotation.set(a.x, arm.d * a.y, arm.d * a.z);
  arm.elbow.rotation.set(a.ex, 0, arm.d * a.ez);

  arm.wrist.rotation.x = a.wx ?? 0;
  arm.wrist.rotation.y = arm.d * (a.wy ?? 0);
  arm.wrist.rotation.z = arm.d * (a.wz ?? 0);

  arm.glove.scale.setScalar(Math.max(0.001, gloves) * (1 + Math.max(0, -a.x - 1.1) * 0.8)); // el puñetazo "se acerca"
}
