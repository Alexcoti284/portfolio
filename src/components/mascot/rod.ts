// ─────────────────────────────────────────────────────────────
//  La caña de pescar (la zona personal): la de la mano del laguito
//  (river/hand.ts, más corta) y la que llevaba la mascota en la playa (Mascot.ts,
//  en la mano del lado del agua; desde el laguito, sin usar). Mango de corcho,
//  carrete con su manivela y la caña, cada vez más fina, con anillas. Se dobla
//  hacia donde tira el sedal (bend) y la manivela gira al recoger (crank). La
//  punta (tip) es de donde sale el sedal (river/river.ts lo dibuja desde ahí).
//  A lo largo de +y del grupo: el mango en el origen (donde la coge la mano).
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { ROPA } from './look';

export interface Rod {
  root: THREE.Group;
  tip: THREE.Object3D;
  /** 0 = recta · 1 = muy doblada (cuando pica o al recoger con tensión) */
  bend(k: number): void;
  /** la manivela del carrete, en radianes (gira al recoger) */
  crank(a: number): void;
}
/** Largo de la caña (unidades del muñeco), en cuántos trozos se dobla y a qué escala va en la mano (Alex: un pelín
 *  más grande; más, y al echarla atrás la punta se saldría del lienzo de la mascota) */
export const ROD = { len: 3.4, segs: 8, scale: 1.15 };

/** Los colores de la caña (la de la mascota, los de look.ts; la del laguito, en color: azul, como la de Wii Play) */
export interface RodColors { cork: string; blank: string; metal: string; reel: string }

/** len: el largo (la mano del laguito, river/hand.ts, lleva una más corta: si no, la punta se saldría de la pantalla) ·
 *  colors: otros colores (si no, los de la mascota) */
export function buildRod(len = ROD.len, colors?: RodColors): Rod {
  const root = new THREE.Group();
  const mat = (c: string, rough = 0.6) => new THREE.MeshStandardMaterial({ color: c, roughness: rough });
  const C = colors ?? { cork: ROPA.corcho, blank: ROPA.caña, metal: ROPA.anillas, reel: ROPA.carrete };
  const cork = mat(C.cork, 0.9), blank = mat(C.blank, 0.35), metal = mat(C.metal, 0.3), reelM = mat(C.reel, 0.45);
  const mesh = (geo: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, pos: [number, number, number], rot?: [number, number, number]) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(...pos);
    if (rot) o.rotation.set(...rot);
    parent.add(o);
    return o;
  };
  // el mango: corcho, un poco más gordo por detrás de la mano, con el talón redondo
  mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.62, 16), cork, root, [0, -0.06, 0]);
  mesh(new THREE.SphereGeometry(0.066, 14, 10), cork, root, [0, -0.37, 0]);
  // el carrete, por debajo de la caña y por delante de la mano: la bobina, su pie y la manivela
  const reel = new THREE.Group();
  reel.position.set(0, 0.36, 0.1);
  root.add(reel);
  mesh(new THREE.BoxGeometry(0.03, 0.16, 0.06), metal, reel, [0, 0, -0.04]);
  mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.09, 20), reelM, reel, [0, 0, 0.06], [0, 0, Math.PI / 2]);
  mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 16), metal, reel, [0, 0, 0.06], [0, 0, Math.PI / 2]);
  const crank = new THREE.Group();
  crank.position.set(0.06, 0, 0.06);
  reel.add(crank);
  mesh(new THREE.BoxGeometry(0.02, 0.13, 0.025), metal, crank, [0.01, 0.05, 0]);
  mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.06, 10), cork, crank, [0.045, 0.11, 0], [0, 0, Math.PI / 2]);
  // la caña: trozos encadenados (cada uno cuelga del anterior) que se pueden doblar; cada vez más finos, con anillas
  const n = ROD.segs, segL = (len - 0.25) / n;
  const segs: THREE.Group[] = [];
  let parent: THREE.Object3D = root;
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group();
    g.position.y = i === 0 ? 0.25 : segL;
    parent.add(g);
    segs.push(g);
    const r0 = 0.032 - (0.024 * i) / n, r1 = 0.032 - (0.024 * (i + 1)) / n;
    mesh(new THREE.CylinderGeometry(r1, r0, segL * 1.02, 8), blank, g, [0, segL / 2, 0]);
    if (i % 2 === 1 || i === n - 1) mesh(new THREE.TorusGeometry(0.028 - i * 0.002, 0.006, 6, 12), metal, g, [0, segL * 0.85, 0.035 - i * 0.002], [0, Math.PI / 2, 0]);
    parent = g;
  }
  const tip = new THREE.Object3D();
  tip.position.y = segL;
  parent.add(tip);
  return {
    root, tip,
    // se dobla más cuanto más cerca de la punta (como una caña de verdad), hacia delante (hacia el sedal)
    bend(k) { segs.forEach((g, i) => { g.rotation.x = k * 0.3 * ((i + 1) / n) ** 1.6; }); },
    crank(a) { crank.rotation.x = a; },
  };
}
