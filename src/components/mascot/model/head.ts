// La cabeza: una bola un pelín ovalada, la forma de pegarle cosas (rasgos, barba, pelo) y las orejas.

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AJUSTES as A, COLORES as C } from '../look';
import { ROUGH } from '../light';
import { group, mat, mesh, sphere } from './kit';
import { clamp01, lerp, smoothstep } from '../../../lib/math';

/** Altura del centro de la cabeza sobre la base del cuello: hombros + cuello + barbilla */
export const HEAD_Y = 0.02 + A.cuerpo.cuello + A.cabeza.barbilla * A.cabeza.alto;

export type Skull = ReturnType<typeof buildHead>;

export function buildHead(head: THREE.Group) {
  const HC = A.cabeza;

  // ── Forma: con "cuadrada" > 2, la mandíbula se ensancha abajo ──
  const nTop = lerp(2, HC.cuadrada, 0.45);
  const square = clamp01((HC.cuadrada - 2) / 0.25);

  /** Punto de la cabeza en la dirección v (unitaria) */
  const surface = (v: THREE.Vector3, out = new THREE.Vector3()) => {
    const n = lerp(nTop, HC.cuadrada, smoothstep(-v.y, -0.25, 0.25)); // de redonda a cuadrada sin escalón
    const r = (Math.abs(v.x) ** n + Math.abs(v.y) ** n + Math.abs(v.z) ** n) ** (-1 / n);
    const jaw = 1 + 0.04 * square * clamp01(-v.y * 1.6);
    return out.set(v.x * r * HC.ancho * jaw, v.y * r * (v.y > 0 ? 1 : HC.barbilla) * HC.alto, v.z * r * HC.fondo);
  };

  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
  const t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), q = new THREE.Vector3();
  const diff = (v: THREE.Vector3, t: THREE.Vector3) =>
    surface(q.copy(v).addScaledVector(t, 0.003).normalize()).sub(surface(q.copy(v).addScaledVector(t, -0.003).normalize()));

  /** Hacia dónde mira la piel en esa dirección */
  const normalAt = (v: THREE.Vector3) => {
    t1.crossVectors(v, Math.abs(v.y) < 0.9 ? Y : X).normalize();
    t2.crossVectors(v, t1);
    const n = new THREE.Vector3().crossVectors(diff(v, t1), diff(v, t2)).normalize();
    return n.dot(v) < 0 ? n.negate() : n;
  };

  // ── Malla ──
  let geo: THREE.BufferGeometry = new THREE.SphereGeometry(1, 96, 72);
  geo.deleteAttribute('normal');
  geo.deleteAttribute('uv');
  geo = mergeVertices(geo); // sin costura: la luz no marca una raya en un lado

  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    surface(v.fromBufferAttribute(pos, i).normalize(), v);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  mesh(head, geo, HC.piel);

  // ── Pegar cosas: se lanza un rayo contra la cabeza y se coloca donde choca ──
  const probe = new THREE.Mesh(geo);
  const ray = new THREE.Raycaster();
  const Z = new THREE.Vector3(0, 0, 1);

  const hit = (from: THREE.Vector3, dir: THREE.Vector3) => {
    ray.set(from, dir);
    const h = ray.intersectObject(probe)[0];
    return { p: h.point.clone(), n: h.face!.normal.clone() };
  };

  /** El punto de la cara que se ve de frente en (x, y) */
  const frontHit = (x: number, y: number) => hit(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1));

  /** Pone obj sobre la cara en (x, y), mirando hacia fuera, separado "out" de la piel */
  const onFace = <T extends THREE.Object3D>(obj: T, x: number, y: number, out = 0.012) => {
    const { p, n } = frontHit(x, y);
    obj.position.copy(p).addScaledVector(n, out);
    obj.quaternion.setFromUnitVectors(Z, n);
    head.add(obj);
    return obj;
  };

  return { geo, surface, normalAt, hit, frontHit, onFace };
}

// ── Capas pegadas a la cabeza (barba y base del pelo): la misma malla, empujada hacia fuera ──

interface Layer {
  /** 0…1: dónde hay capa */
  weight: (p: THREE.Vector3) => number;
  /** cuánto sobresale */
  lift: (p: THREE.Vector3, w: number) => number;
  /** un color, o uno por vértice según el peso */
  color: string | ((w: number) => THREE.Color);
}

export function addLayer(head: THREE.Group, geo: THREE.BufferGeometry, { weight, lift, color }: Layer) {
  const pos = geo.attributes.position, nor = geo.attributes.normal, idx = geo.index!;
  const w = new Float32Array(pos.count);
  const out = new Float32Array(pos.count * 3);
  const col = new Float32Array(pos.count * 3);
  const p = new THREE.Vector3(), n = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    n.fromBufferAttribute(nor, i);
    w[i] = weight(p);
    p.addScaledVector(n, 0.004 + lift(p, w[i])); // 0.004: sin parpadeo contra la piel
    out.set([p.x, p.y, p.z], i * 3);
    if (typeof color !== 'string') {
      const c = color(w[i]);
      col.set([c.r, c.g, c.b], i * 3);
    }
  }

  // solo los triángulos que tienen algo de capa
  const keep: number[] = [];
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2);
    if (Math.max(w[a], w[b], w[c]) > 0.01) keep.push(a, b, c);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  if (typeof color !== 'string') g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(keep);
  g.computeVertexNormals();

  const material = typeof color === 'string'
    ? mat(color, false, ROUGH.pelo)
    : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: ROUGH.pelo });
  head.add(new THREE.Mesh(g, material));
}

// ── Orejas ──

export function buildEars(head: THREE.Group, skull: Skull) {
  for (const d of [-1, 1] as const) {
    const { p, n } = skull.hit(new THREE.Vector3(d * 5, A.orejas.altura, -0.04), new THREE.Vector3(-d, 0, 0));
    const ear = group(head, [p.x, p.y, p.z]);
    ear.quaternion.setFromUnitVectors(new THREE.Vector3(d, 0, 0), n);

    const k = A.orejas.tamaño;
    mesh(ear, sphere(1), A.cabeza.piel, { at: [d * 0.05 * k, 0, 0], scale: [0.11 * k, 0.22 * k, 0.15 * k] });
    mesh(ear, sphere(1), C.orejaDentro, { at: [d * 0.12 * k, 0, 0.01], scale: [0.04 * k, 0.13 * k, 0.08 * k] });
  }
}
