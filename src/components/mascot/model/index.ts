// El muñeco en 3D: solo la forma (la animación está en Mascot.ts).
//
// Tipo Mii: cabeza casi redonda, ojos ovalados con brillo, cejas cortas, barba, cuello alto de sudadera, cuerpo en
// cúpula y manos de guante blanco. El pelo es el de Alex. La ropa está en ../outfit.ts y los ajustes, en ../look.ts.
//
// Coordenadas: el origen es la base del cuello y la cabeza mide 1 de radio.

import * as THREE from 'three';
import { AJUSTES as A } from '../look';
import { buildOutfit } from '../outfit';
import { buildBeard } from './beard';
import { buildArm, buildTorso } from './body';
import { buildFace } from './face';
import { buildHair } from './hair';
import { buildEars, buildHead, HEAD_Y } from './head';
import { group } from './kit';
import type { Rig } from './types';

export { HEAD_Y } from './head';
export { HAND_SCALE } from './body';
export type { ArmRig, BrowRig, EyeRig, MouthRig, Rig } from './types';

export function buildModel(): Rig {
  const root = new THREE.Group();
  const body = group(root);
  const head = group(root, [0, HEAD_Y, 0.04]);

  // ── Cabeza ──
  const skull = buildHead(head);
  const beardAt = buildBeard(head, skull);
  const hair = buildHair(head, skull);
  buildEars(head, skull);
  const face = buildFace(skull, beardAt);

  // ── Cuerpo, ropa y brazos ──
  const bodyZ = buildTorso(body);
  const outfit = buildOutfit({ head, body, hitHead: skull.hit, onFace: skull.onFace, eyeY: A.ojos.altura, eyeX: A.ojos.separacion, bodyZ });
  const arms = { R: buildArm(body, 1), L: buildArm(body, -1) };

  return { root, body, head, ...face, arms, outfit, hair };
}
