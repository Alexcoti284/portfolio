// La barba: de patilla a patilla por la mandíbula, solo por delante de las orejas, con el borde fundido con la
// mejilla y pelillos muy cortos que sobresalen. Puede dejar piel alrededor de la boca ("hueco" en look.ts).

import * as THREE from 'three';
import { AJUSTES as A } from '../look';
import { ROUGH } from '../light';
import { addLayer, type Skull } from './head';
import { mat } from './kit';
import { clamp01, lerp, smoothstep } from '../../../lib/math';

const B = A.barba;
const BURN_TOP = A.pelo.lados + 0.16; // la patilla se mete por debajo del pelo: sin hueco entre los dos

/** 0…1: cuánta barba hay en el punto p de la cabeza */
function weight(p: THREE.Vector3) {
  const ax = Math.abs(p.x) / A.cabeza.ancho;
  const front = smoothstep(p.z, B.final - 0.1, B.final + 0.12);
  const top = lerp(B.inicio, B.patillas, smoothstep(ax, 0.45, 0.95));
  const inside = B.suave > 0 ? smoothstep(top - p.y, -0.02, B.suave) : top > p.y ? 1 : 0;
  const hole = B.hueco.ancho > 0 ? 1 - smoothstep(mouthDistance(p), 0.85, 1.12) : 0;
  const w = inside * front * (1 - hole);
  if (!B.conectar) return w;

  // las patillas suben por delante de la oreja hasta el pelo, un poco más claras arriba
  const strip = smoothstep(ax, 0.84, 0.93) * front * (1 - smoothstep(p.z, 0.32, 0.44)) * (1 - smoothstep(p.y, BURN_TOP - 0.05, BURN_TOP));
  return Math.max(w, strip * (1 - B.degradado * smoothstep(p.y, B.patillas, A.pelo.lados)));
}

/** Lo que sobresale de la cara: algo más en la barbilla y menos al subir por la patilla */
function lift(p: THREE.Vector3, w: number) {
  const short = B.conectar ? 1 - 0.7 * smoothstep(p.y, B.patillas - 0.1, A.pelo.lados) : 1;
  return w * short * B.volumen * (1 + 0.6 * clamp01((-p.y - 0.4) / 0.4));
}

/** Distancia a la piel de alrededor de la boca (1 = su borde) */
function mouthDistance(p: THREE.Vector3) {
  return Math.hypot(p.x / B.hueco.ancho, (p.y - B.hueco.y) / B.hueco.alto);
}

/** Azar con semilla: los pelillos salen siempre iguales */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pelillos como césped muy corto: conos finos inclinados hacia abajo, cada uno a su aire */
function buildTufts(geo: THREE.BufferGeometry) {
  const rnd = seeded(7);
  const pos = geo.attributes.position, nor = geo.attributes.normal, idx = geo.index!;
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), pc = new THREE.Vector3();
  const na = new THREE.Vector3(), nb = new THREE.Vector3(), nc = new THREE.Vector3();
  const p = new THREE.Vector3(), n = new THREE.Vector3(), dir = new THREE.Vector3(), tan = new THREE.Vector3(), jit = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
  const q = new THREE.Quaternion(), scale = new THREE.Vector3();
  const tufts: THREE.Matrix4[] = [];

  // en cada triángulo con barba, tantos pelillos como pida su área
  for (let t = 0; t < idx.count; t += 3) {
    pa.fromBufferAttribute(pos, idx.getX(t));
    pb.fromBufferAttribute(pos, idx.getX(t + 1));
    pc.fromBufferAttribute(pos, idx.getX(t + 2));
    p.copy(pa).add(pb).add(pc).divideScalar(3);
    if (weight(p) < 0.3) continue;

    na.fromBufferAttribute(nor, idx.getX(t));
    nb.fromBufferAttribute(nor, idx.getX(t + 1));
    nc.fromBufferAttribute(nor, idx.getX(t + 2));
    const area = tan.subVectors(pb, pa).cross(jit.subVectors(pc, pa)).length() / 2;

    for (let many = area * B.densidad; many > 0; many--) {
      if (many < 1 && rnd() > many) break;

      // un punto al azar del triángulo
      let u = rnd(), v = rnd();
      if (u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      p.copy(pa).multiplyScalar(1 - u - v).addScaledVector(pb, u).addScaledVector(pc, v);
      n.copy(na).multiplyScalar(1 - u - v).addScaledVector(nb, u).addScaledVector(nc, v).normalize();
      const w = weight(p);
      if (w < 0.3) continue;

      // más cortos en el borde de la barba y junto a la boca
      const len = B.cesped * (0.55 + 0.6 * rnd()) * smoothstep(w, 0.3, 0.8) * (B.hueco.ancho > 0 ? smoothstep(mouthDistance(p), 1, 1.7) : 1);
      if (len < 0.006) continue;

      tan.copy(DOWN).addScaledVector(n, -n.dot(DOWN)); // hacia abajo, pegado a la cara
      if (tan.lengthSq() < 1e-4) tan.set(0, 0, 0);
      else tan.normalize();
      jit.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).addScaledVector(n, -0.5);
      dir.copy(n).multiplyScalar(0.8).addScaledVector(tan, 0.6).addScaledVector(jit, 0.5).normalize();

      p.addScaledVector(n, 0.004 + lift(p, w) * 0.5); // la raíz, un poco hundida en la barba
      q.setFromUnitVectors(UP, dir);
      const thick = 0.8 + 0.5 * rnd();
      tufts.push(new THREE.Matrix4().compose(p, q, scale.set(thick, len, thick)));
    }
  }

  const blade = new THREE.ConeGeometry(0.012, 1, 4, 1);
  blade.translate(0, 0.5, 0); // la base en el origen: crece en la dirección del pelillo
  const grass = new THREE.InstancedMesh(blade, mat(B.color, false, ROUGH.pelo), tufts.length);
  tufts.forEach((m, i) => grass.setMatrixAt(i, m));
  grass.frustumCulled = false; // están repartidos por la cara, no en el sitio de un solo cono
  return grass;
}

/** Pone la barba. Devuelve cuánto sobresale en (x, y): lo que hay que separar la boca */
export function buildBeard(head: THREE.Group, skull: Skull) {
  const skin = new THREE.Color(A.cabeza.piel), beard = new THREE.Color(B.color);
  addLayer(head, skull.geo, { weight, lift, color: (w) => skin.clone().lerp(beard, w) });
  if (B.cesped > 0) head.add(buildTufts(skull.geo));

  return (x: number, y: number) => {
    const { p } = skull.frontHit(x, y);
    return 0.004 + lift(p, weight(p));
  };
}
