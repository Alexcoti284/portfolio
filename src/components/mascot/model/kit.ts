// Ayudas para montar el muñeco: materiales (uno por color) y mallas colocadas de una vez.

import * as THREE from 'three';
import { ROUGH } from '../light';

export type V3 = [number, number, number];

interface MeshOpts {
  at?: V3;
  scale?: V3;
  rot?: V3;
  flat?: boolean; // sin luz: la tinta y los brillos
  rough?: number;
}

const mats = new Map<string, THREE.Material>();

export function mat(hex: string, flat = false, rough = ROUGH.piel) {
  const key = hex + (flat ? '!' : rough);
  if (!mats.has(key)) {
    mats.set(key, flat ? new THREE.MeshBasicMaterial({ color: hex }) : new THREE.MeshStandardMaterial({ color: hex, roughness: rough }));
  }
  return mats.get(key)!;
}

export function add<T extends THREE.Object3D>(parent: THREE.Object3D, obj: T, at: V3 = [0, 0, 0], scale: V3 = [1, 1, 1], rot: V3 = [0, 0, 0]) {
  obj.position.set(...at);
  obj.scale.set(...scale);
  obj.rotation.set(...rot);
  parent.add(obj);
  return obj;
}

export const group = (parent: THREE.Object3D, at?: V3) => add(parent, new THREE.Group(), at);

export const mesh = (parent: THREE.Object3D, geo: THREE.BufferGeometry, hex: string, { at, scale, rot, flat, rough }: MeshOpts = {}) =>
  add(parent, new THREE.Mesh(geo, mat(hex, flat, rough)), at, scale, rot);

/** En negro plano: ojos, cejas, boca… */
export const ink = (parent: THREE.Object3D, geo: THREE.BufferGeometry, opts: MeshOpts = {}) =>
  mesh(parent, geo, '#000000', { ...opts, flat: true });

export const sphere = (r: number, w = 24, h = 18) => new THREE.SphereGeometry(r, w, h);
export const capsule = (r: number, length: number) => new THREE.CapsuleGeometry(r, length, 6, 14);
