// Los rasgos, pegados sobre la superficie de la cabeza: ojos, cejas, nariz y boca.

import * as THREE from 'three';
import { AJUSTES as A, COLORES as C } from '../look';
import type { Skull } from './head';
import { capsule, group, ink, mat, mesh, sphere } from './kit';
import type { BrowRig, EyeRig, MouthRig } from './types';

const E = A.ojos;

/** Óvalo con brillo, arcos para ojos felices (^ ^) y cerrados (‿ ‿) y espirales (mareada) */
function buildEyes(skull: Skull): EyeRig[] {
  const coil = Array.from({ length: 33 }, (_, i) => { // dos vueltas, de dentro afuera
    const u = i / 32, a = u * Math.PI * 4, r = 0.012 + u * E.ancho * 1.05;
    return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0);
  });
  const spiralGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 48, 0.019, 5, false);

  return ([-1, 1] as const).map((d) => {
    const g = skull.onFace(new THREE.Group(), d * E.separacion, E.altura, 0.01);

    const oval = group(g);
    ink(oval, sphere(1), { scale: [E.ancho, E.alto, 0.03] });
    mesh(oval, sphere(1, 10, 8), '#ffffff', { at: [E.ancho * 0.32, E.alto * 0.42, 0.02], scale: [E.ancho * 0.3, E.ancho * 0.3, 0.01], flat: true });

    const happy = ink(g, new THREE.TorusGeometry(E.ancho * 0.85, 0.027, 6, 20, Math.PI), { at: [0, -E.alto * 0.15, 0.01], scale: [1, 1, 0.4] });
    const closed = ink(g, new THREE.TorusGeometry(E.ancho * 0.85, 0.025, 6, 20, Math.PI), { at: [0, E.alto * 0.1, 0.01], scale: [1, 0.75, 0.4], rot: [0, 0, Math.PI] });
    const spiral = ink(g, spiralGeo, { at: [0, 0, 0.012], scale: [d, 1.2, 0.5] });
    spiral.visible = false;

    return { d, oval, happy, closed, spiral };
  });
}

/** Cortas y gruesas */
function buildBrows(skull: Skull): BrowRig[] {
  const { grosor, largo, altura } = A.cejas;
  return ([-1, 1] as const).map((d) => {
    const g = skull.onFace(new THREE.Group(), d * E.separacion, altura, 0.01);
    const bar = ink(g, capsule(grosor, largo - grosor * 2), { scale: [1, 1, 0.5], rot: [0, 0, Math.PI / 2] });
    return { d, bar };
  });
}

/** Pequeña, apenas se ve; se puede pinchar */
function buildNose(skull: Skull) {
  const { tamaño, altura } = A.nariz;
  const nose = skull.onFace(new THREE.Mesh(sphere(tamaño), mat(A.cabeza.piel)), 0, altura, 0.03 + (tamaño - 0.085) * 0.6);
  nose.scale.set(1, 0.85, 0.8);
  return nose;
}

/** Sonrisa en D (con lengua), "o", sonrisa cerrada y raya */
function buildMouth(skull: Skull, beardAt: (x: number, y: number) => number): MouthRig {
  const { altura, ancho } = A.boca;
  const outer = skull.onFace(new THREE.Group(), 0, altura, 0.012 + beardAt(0, altura - 0.08)); // encima de la barba
  const inner = group(outer); // la escala de la boca (la del grupo de fuera la usa la animación)
  inner.scale.setScalar(ancho);

  const dShape = new THREE.Shape();
  dShape.moveTo(-0.15, 0);
  dShape.lineTo(0.15, 0);
  dShape.quadraticCurveTo(0.145, -0.17, 0, -0.175);
  dShape.quadraticCurveTo(-0.145, -0.17, -0.15, 0);

  const smile = group(inner);
  ink(smile, new THREE.ShapeGeometry(dShape, 16));
  mesh(smile, new THREE.CircleGeometry(0.065, 20), C.lengua, { at: [0, -0.125, 0.004], scale: [1.3, 0.55, 1], flat: true });

  return {
    group: outer,
    smile,
    o: ink(inner, new THREE.CircleGeometry(0.065, 24), { at: [0, -0.06, 0], scale: [1, 1.25, 1] }),
    closed: ink(inner, new THREE.TorusGeometry(0.1, 0.022, 6, 20, Math.PI), { at: [0, -0.01, 0], scale: [1, 0.7, 1], rot: [0, 0, Math.PI] }),
    flat: ink(inner, capsule(0.02, 0.12), { at: [0, -0.05, 0], rot: [0, 0, Math.PI / 2] }),
  };
}

export function buildFace(skull: Skull, beardAt: (x: number, y: number) => number) {
  return {
    eyes: buildEyes(skull),
    brows: buildBrows(skull),
    nose: buildNose(skull),
    mouth: buildMouth(skull, beardAt),
  };
}
