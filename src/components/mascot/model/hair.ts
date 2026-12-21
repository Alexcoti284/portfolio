// El pelo de Alex ("messy middle part"): raya en medio, cortinillas a los lados de la frente, volumen arriba y
// por detrás hasta la nuca. Una base oscura pegada a la cabeza y, encima, mechones que siguen su forma.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AJUSTES as A } from '../look';
import { ROUGH } from '../light';
import { addLayer, type Skull } from './head';
import { add, group, type V3 } from './kit';
import { clamp01, lerp, smoothstep } from '../../../lib/math';

const H = A.pelo;
const SIDE_Y = H.lados;  // por encima de las orejas, donde llega la patilla
const NAPE_Y = -0.6;     // la nuca
const PIVOT = 0.25;      // altura desde la que se aplasta con el gorro: más o menos encima de las orejas

/** Dónde empieza el pelo en la dirección de p: la frente en V desde la raya, los lados y la nuca */
function hairline(p: THREE.Vector3) {
  const r = Math.hypot(p.x, p.z) || 1;
  const front = p.z / r; // 1 = delante · 0 = lado · -1 = detrás
  const fore = H.frente - 0.22 * smoothstep(Math.abs(p.x - H.raya), 0.05, 0.6);
  return front >= 0 ? lerp(SIDE_Y, fore, smoothstep(front, 0.15, 0.85)) : lerp(SIDE_Y, NAPE_Y, smoothstep(-front, 0.22, 0.75));
}

interface Lock {
  from: THREE.Vector3; // dirección desde el centro de la cabeza
  to: THREE.Vector3;
  width: number;
  puff: number;        // cuánto se separa de la cabeza en medio
  bend: V3;            // hacia dónde se curva
  flick: number;       // punta levantada
  blunt: number;       // lo afilada que acaba la punta
}

/** La malla de un mechón: como una hoja alargada que acaba en punta */
function lockGeometry(skull: Skull, { from, to, width, puff, bend, flick, blunt }: Lock) {
  const K = 14, R = 8; // tramos a lo largo y puntos alrededor

  // ── Eje: una curva sobre la cabeza ──
  const ctrl = from.clone().add(to).normalize().add(new THREE.Vector3(...bend));
  const axis: THREE.Vector3[] = [], normals: THREE.Vector3[] = [];
  for (let k = 0; k <= K; k++) {
    const s = k / K, u = 1 - s;
    const v = from.clone().multiplyScalar(u * u).addScaledVector(ctrl, 2 * u * s).addScaledVector(to, s * s).normalize();
    const n = skull.normalAt(v);
    axis.push(skull.surface(v).addScaledVector(n, 0.045 - 0.02 * s + puff * Math.sin(Math.PI * s) ** 0.8 + flick * s ** 2.5));
    normals.push(n);
  }

  // ── Anillos alrededor del eje ──
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const T = new THREE.Vector3(), n = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3();
  for (let k = 0; k <= K; k++) {
    const s = k / K;
    T.subVectors(axis[Math.min(K, k + 1)], axis[Math.max(0, k - 1)]).normalize();
    n.copy(normals[k]).addScaledVector(T, -normals[k].dot(T)).normalize();
    b.crossVectors(T, n);
    const wide = width * (s < 0.3 ? 0.6 + 0.4 * Math.sin((s / 0.3) * (Math.PI / 2)) : Math.cos(((s - 0.3) / 0.7) * (Math.PI / 2)) ** blunt);
    for (let j = 0; j < R; j++) {
      const a = (j / R) * Math.PI * 2;
      q.copy(axis[k]).addScaledVector(b, Math.cos(a) * wide).addScaledVector(n, Math.sin(a) * wide * 0.5);
      pos.push(q.x, q.y, q.z);
      // brillo en el lomo, bordes y raíz más oscuros: así se distinguen los mechones
      const shade = lerp(0.5, 1.25, Math.max(0, Math.sin(a)) ** 0.7) * lerp(0.65, 1, Math.min(1, s * 4));
      col.push(shade, shade, shade);
    }
  }
  for (let k = 0; k < K; k++) {
    for (let j = 0; j < R; j++) {
      const a = k * R + j, c = k * R + ((j + 1) % R);
      idx.push(a, a + R, c, c, a + R, c + R);
    }
  }

  // ── Tapa de la raíz ──
  const root = pos.length / 3;
  pos.push(axis[0].x, axis[0].y, axis[0].z);
  col.push(0.5, 0.5, 0.5);
  for (let j = 0; j < R; j++) idx.push(root, j, (j + 1) % R);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/** El peinado: dónde nace y dónde acaba cada mechón */
function buildLocks(skull: Skull) {
  const HC = A.cabeza;
  const M = H.despeinado;
  const rnd = (i: number) => {
    const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  /** Dirección por azimut y elevación */
  const dirAE = (az: number, el: number) => new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));

  /** Un punto junto a la raya: phi 0 = delante · π/2 = arriba · π = detrás; d = a qué lado */
  const part = (phi: number, d: number) => new THREE.Vector3(H.raya + d * 0.06, Math.sin(phi), Math.cos(phi)).normalize();

  /** Dirección hacia el punto de la cara que se ve de frente en (x, y); x en fracción del ancho de la cabeza */
  const toward = (x: number, y: number) => {
    const { p } = skull.frontHit(x * HC.ancho, y);
    return new THREE.Vector3(p.x / HC.ancho, p.y / ((p.y > 0 ? 1 : HC.barbilla) * HC.alto), p.z / HC.fondo).normalize();
  };

  const locks: THREE.BufferGeometry[] = [];
  let seed = 1;
  const lock = (from: THREE.Vector3, to: THREE.Vector3, width: number, puff: number, bend: V3 = [0, 0, 0], flick = 0) => {
    const j = 0.08 * M; // despeinado: cada mechón acaba un poco donde quiere
    to.add(new THREE.Vector3((rnd(seed++) - 0.5) * j, (rnd(seed++) - 0.5) * j, (rnd(seed++) - 0.5) * j)).normalize();
    locks.push(lockGeometry(skull, {
      from,
      to,
      width: width * (0.9 + rnd(seed++) * 0.2),
      puff: puff * H.volumen,
      bend,
      flick: flick * M,
      blunt: flick > 0 ? 0.35 : 0.7,
    }));
  };

  const fl = H.flequillo - 0.6;
  for (const d of [1, -1]) {
    // cortinillas: de la raya hacia los lados de la frente y las sienes (la frente queda en arco)
    lock(part(1.12, d), toward(d * 0.54, 0.7 + fl), 0.19, 0.11, [d * 0.12, 0.14, 0]);
    lock(part(1.22, d), toward(d * 0.73, 0.56 + fl), 0.21, 0.13, [d * 0.12, 0.1, 0.02]);
    lock(part(1.32, d), toward(d * 0.86, 0.43 + fl), 0.22, 0.14, [d * 0.1, 0.06, 0.02]);
    lock(part(1.45, d), dirAE(d * 1.3, Math.asin(SIDE_Y + 0.04)), 0.22, 0.15);

    // por arriba y por los lados, más largo por detrás de la oreja
    for (let i = 0; i < 7; i++) {
      const k = i / 6;
      lock(part(1.5 + k * 0.9, d), dirAE(d * (1.45 + k * 1.15), lerp(0.42, -0.3, k)), 0.24, lerp(0.2, 0.1, k));
    }

    // puntas que salen del contorno (arriba, a los lados y en la coronilla)
    lock(part(1.3, d), dirAE(d * 0.95, 0.95), 0.13, 0.2, [0, 0.12, 0], 0.26);
    lock(part(1.6, d), dirAE(d * 1.3, 0.72), 0.13, 0.2, [0, 0.1, 0], 0.24);
    lock(part(1.8, d), dirAE(d * 1.5, 0.45), 0.12, 0.18, [0, 0.06, 0], 0.2);
    lock(part(2.05, d), dirAE(d * 0.7, 1.12), 0.14, 0.2, [0, 0.12, 0], 0.24);
    lock(part(2.3, d), dirAE(d * 2.0, 0.8), 0.13, 0.17, [0, 0.1, 0], 0.22);
  }

  // por detrás: de la coronilla a la nuca, un poco más largo en el centro
  for (let j = -3; j <= 3; j++) lock(dirAE(Math.PI + j * 0.2, 1.2), dirAE(Math.PI + j * 0.28, -0.8 + Math.abs(j) * 0.12), 0.25, 0.1);

  // mechones rebeldes delante, arriba: uno a cada lado de la raya, el de la izquierda más rizado
  lock(part(1.15, 1), dirAE(0.28, 1.12), 0.11, 0.14, [0, 0.08, 0], 0.22);
  lock(part(1.05, -1), dirAE(-0.2, 1.2), 0.1, 0.2, [-0.1, 0.1, 0.05], 0.34);

  return locks;
}

/** Pone el pelo. Devuelve el grupo de los mechones (con su giro sobre las orejas) */
export function buildHair(head: THREE.Group, skull: Skull) {
  const pivot = group(head, [0, PIVOT, 0]);

  // la base: entre mechón y mechón se ve oscuro
  addLayer(head, skull.geo, {
    weight: (p) => smoothstep(p.y - hairline(p), -0.03, 0.03),
    lift: (p, w) => w * (0.03 + 0.04 * clamp01(p.y)) * H.volumen,
    color: '#' + new THREE.Color(H.color).multiplyScalar(0.35).getHexString(),
  });

  // los mechones, fundidos en una sola malla
  const hair = mergeGeometries(buildLocks(skull));
  hair.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ color: H.color, vertexColors: true, roughness: ROUGH.pelo });
  add(pivot, new THREE.Mesh(hair, material), [0, -PIVOT, 0]);

  return pivot;
}
