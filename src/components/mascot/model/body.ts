// El cuerpo: cuello alto de sudadera, cúpula de hombros redondos y brazos gruesos con manos de guante.

import * as THREE from 'three';
import { AJUSTES as A, COLORES as C } from '../look';
import { ROUGH } from '../light';
import { capsule, group, mesh, sphere } from './kit';
import type { ArmRig } from './types';
import { clamp01 } from '../../../lib/math';

/** Tamaño de las manos respecto al brazo (las cartas que sujeta lo compensan) */
export const HAND_SCALE = A.cuerpo.mano;

const cloth = ROUGH.tela;
const glovey = ROUGH.guante;

// ── Cuello y torso ──

/** Pone el cuello y el cuerpo. Devuelve dónde está la sudadera por delante: z en (x, y), para pegarle la corbata */
export function buildTorso(body: THREE.Group) {
  const { cuello, grosorCuello: NR, colorCuello, borde, colorBorde, ancho, alto, redondo, sudadera } = A.cuerpo;
  const neckTop = 0.1 + cuello; // se mete un poco en la cabeza

  mesh(body, new THREE.CylinderGeometry(NR, NR + 0.04, neckTop + 0.06, 32), colorCuello, { at: [0, (neckTop - 0.06) / 2, 0], rough: cloth });

  // el borde del jersey: un aro apoyado en los hombros
  mesh(body, new THREE.TorusGeometry(borde.radio, borde.grosor, 14, 48), colorBorde, { at: [0, borde.y, 0], rot: [Math.PI / 2, 0, 0], rough: cloth });

  // la cúpula: hombros llenos que bajan hasta lo más ancho y luego caen rectos hasta muy abajo, fuera de la pantalla
  const top = 0.05;
  const torso: THREE.Vector2[] = [new THREE.Vector2(ancho, -4.6)]; // de abajo arriba: si no, las caras miran hacia dentro
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * (Math.PI / 2); // superelipse: de lo más ancho (a = 0) a arriba del todo
    torso.push(new THREE.Vector2(ancho * Math.cos(a) ** redondo, top - alto + alto * Math.sin(a) ** redondo));
  }
  torso[torso.length - 1].x = 0;
  mesh(body, new THREE.LatheGeometry(torso, 64, Math.PI), sudadera, { scale: [1, 1, 0.72], rough: cloth }); // la costura, detrás

  return (x: number, y: number) => {
    const k = clamp01((y - top + alto) / alto); // 0 = lo más ancho · 1 = arriba del todo
    const r = ancho * Math.cos(Math.asin(k ** (1 / redondo))) ** redondo;
    return 0.72 * Math.sqrt(Math.max(0, r * r - x * x));
  };
}

// ── Brazos: hombro → codo → muñeca ──

/** De más cerca a más lejos del pulgar: índice, corazón, anular y meñique (x desde el centro, dónde nace, largo y grosor) */
const FINGERS = [
  { x: 0.13, y: -0.31, l: 0.13, r: 0.058 },
  { x: 0.045, y: -0.325, l: 0.16, r: 0.06 },
  { x: -0.042, y: -0.32, l: 0.14, r: 0.057 },
  { x: -0.12, y: -0.29, l: 0.095, r: 0.05 },
];

/** Guante blanco: palma, muñeca, dedos de largos distintos y el pulgar corto y gordo (en el lado -d) */
function buildHand(wrist: THREE.Group, d: 1 | -1) {
  const hand = group(wrist);
  hand.scale.setScalar(A.cuerpo.brazo * HAND_SCALE);
  mesh(hand, sphere(0.21), C.guante, { at: [0, -0.16, 0], scale: [1.05, 1.02, 0.62], rough: glovey });
  mesh(hand, sphere(0.16), C.guante, { at: [0, -0.02, 0], scale: [1.05, 0.8, 0.85], rough: glovey }); // une la palma con el puño

  // en el array, de izquierda a derecha de la pantalla
  const fingers = (d > 0 ? [0, 1, 2, 3] : [3, 2, 1, 0]).map((k) => {
    const F = FINGERS[k];
    const f = group(hand, [-d * F.x, F.y, 0]);
    mesh(f, capsule(F.r, F.l), C.guante, { at: [0, -(F.l / 2 + F.r * 0.6), 0], rough: glovey });
    return f;
  });

  const thumb = group(hand, [-d * 0.18, -0.12, 0.05]);
  mesh(thumb, capsule(0.07, 0.1), C.guante, { at: [0, -0.085, 0], rough: glovey });

  return { hand, fingers, index: fingers[d > 0 ? 0 : 3], middle: fingers[d > 0 ? 1 : 2], thumb };
}

/** Guante de boxeo con puño a rayas, para el truco (escondido) */
function buildBoxingGlove(wrist: THREE.Group, d: 1 | -1) {
  const glove = group(wrist);
  glove.visible = false;
  mesh(glove, sphere(0.31), C.boxeo, { at: [0, -0.33, 0.03], scale: [1, 1.15, 1] });
  mesh(glove, sphere(0.13), C.boxeo, { at: [-d * 0.23, -0.24, 0.14] });
  mesh(glove, new THREE.CylinderGeometry(0.22, 0.22, 0.09, 24), C.guante, { at: [0, -0.04, 0] });
  mesh(glove, new THREE.CylinderGeometry(0.225, 0.225, 0.05, 24), C.raya, { at: [0, -0.1, 0] });
  mesh(glove, new THREE.CylinderGeometry(0.22, 0.22, 0.05, 24), C.guante, { at: [0, -0.15, 0] });
  return glove;
}

/** El hombro sale del costado del cuerpo: con el brazo bajado queda dentro y no se ve */
export function buildArm(body: THREE.Group, d: 1 | -1): ArmRig {
  const T = A.cuerpo.brazo;
  const R = 0.24 * T;
  const sleeve = A.cuerpo.sudadera;

  // brazo y antebrazo del mismo grosor, con los extremos redondos centrados en el codo: al doblarlo no hay corte
  const shoulder = group(body, [d * 0.8, -0.42, 0]);
  mesh(shoulder, capsule(R, 0.625), sleeve, { at: [0, -0.4875, 0], rough: cloth });
  const elbow = group(shoulder, [0, -0.8, 0]);
  mesh(elbow, capsule(R * 0.97, 0.52), sleeve, { at: [0, -0.26, 0], rough: cloth });

  // puño del guante: tapa el final de la manga, con el borde enrollado
  mesh(elbow, new THREE.CylinderGeometry(0.245 * T, 0.225 * T, 0.17 * T, 28), C.guante, { at: [0, -0.6, 0], rough: glovey });
  mesh(elbow, new THREE.TorusGeometry(0.243 * T, 0.028 * T, 8, 28), C.guante, { at: [0, -0.6 + 0.085 * T, 0], rot: [Math.PI / 2, 0, 0], rough: glovey });

  const wrist = group(elbow, [0, -0.68, 0]);
  return { d, shoulder, elbow, wrist, ...buildHand(wrist, d), glove: buildBoxingGlove(wrist, d) };
}
