// La ropa de la mascota (diseños nuestros):
//   tie      corbata a rayas con cuello de camisa (trayectoria)
//   phones   auriculares al cuello (consola)
//   hat      gorro de pescador (app de pesca)
//   glasses  gafas redondas de montura fina (solo en la 404)
//
// Cada prenda es UN grupo con su centro en el medio de la pieza: así Mascot.ts la pone y la quita con un "pop",
// y la 404 la clona para que salga volando y se pueda lanzar de vuelta a la cabeza.

import * as THREE from 'three';
import { ROPA } from './look';

export type OutfitName = 'hat' | 'glasses' | 'phones' | 'tie';
export const OUTFIT_NAMES: OutfitName[] = ['hat', 'glasses', 'phones', 'tie'];

export interface Outfit {
  items: Record<OutfitName, THREE.Group>;
  /** dónde va cada prenda: 'head' (se mueve con la cabeza) o 'body' */
  on: Record<OutfitName, 'head' | 'body'>;
}

/** Lo que se necesita del muñeco para vestirlo */
interface Ctx {
  head: THREE.Group;
  body: THREE.Group;
  hitHead: (from: THREE.Vector3, dir: THREE.Vector3) => { p: THREE.Vector3; n: THREE.Vector3 };
  onFace: <T extends THREE.Object3D>(obj: T, x: number, y: number, out?: number) => T;
  eyeY: number;
  eyeX: number;
  /** la sudadera por delante: z en (x, y) */
  bodyZ: (x: number, y: number) => number;
}

// ── Materiales y ayudas ──

const ROUGH = { plastico: 0.35, tela: 0.9, metal: 0.3 };
const mats = new Map<string, THREE.Material>();

/** Un material por color y aspereza. Por las dos caras: el ala del gorro, la cinta y la corbata se ven por dentro */
function mat(hex: string, rough: number, flat = false) {
  const key = hex + rough + flat;
  if (!mats.has(key)) {
    mats.set(key, flat
      ? new THREE.MeshBasicMaterial({ color: hex })
      : new THREE.MeshStandardMaterial({ color: hex, roughness: rough, side: THREE.DoubleSide }));
  }
  return mats.get(key)!;
}

/** Pone el origen del grupo en el centro de lo que lleva (sin moverlo de sitio) */
function recenter(g: THREE.Group) {
  // se mide suelto y sin mover: así no depende de cómo estén las matrices del padre
  const parent = g.parent;
  const pos = g.position.clone(), quat = g.quaternion.clone(), scale = g.scale.clone();
  parent?.remove(g);
  g.position.set(0, 0, 0);
  g.quaternion.identity();
  g.scale.set(1, 1, 1);
  g.updateMatrixWorld(true);

  const c = new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3());
  for (const ch of g.children) ch.position.sub(c);
  g.position.copy(pos).add(c.multiply(scale).applyQuaternion(quat));
  g.quaternion.copy(quat);
  g.scale.copy(scale);
  parent?.add(g);
}

/** Malla a partir de una rejilla de puntos (filas × columnas) */
function gridMesh(rows: THREE.Vector3[][], material: THREE.Material, closed = false) {
  const pos: number[] = [];
  const idx: number[] = [];
  const C = rows[0].length;

  rows.forEach((r) => r.forEach((p) => pos.push(p.x, p.y, p.z)));
  for (let j = 0; j < rows.length - 1; j++) {
    for (let i = 0; i < C - (closed ? 0 : 1); i++) {
      const a = j * C + i, b = j * C + ((i + 1) % C), c = a + C, d = b + C;
      idx.push(a, c, b, b, c, d);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}

// ── Gafas: montura fina alrededor de cada ojo, puente y patillas ──

function buildGlasses({ hitHead, onFace, eyeX, eyeY }: Ctx) {
  const glasses = new THREE.Group();
  const R = 0.2, T = 0.024; // radio de cada cristal y grosor de la montura
  const frame = mat(ROPA.gafas, ROUGH.plastico);
  const ring = new THREE.TorusGeometry(R, T, 10, 40);

  for (const d of [-1, 1] as const) {
    const rim = onFace(new THREE.Mesh(ring, frame), d * eyeX, eyeY + 0.01, 0.07);

    // patilla: del borde de fuera de la montura hasta encima de la oreja, rozando la cabeza
    const from = new THREE.Vector3(d * R * 0.97, R * 0.25, 0).applyQuaternion(rim.quaternion).add(rim.position);
    const { p, n } = hitHead(new THREE.Vector3(d * 5, eyeY + 0.12, -0.25), new THREE.Vector3(-d, 0, 0));
    const to = p.addScaledVector(n, 0.03);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(T * 0.8, T * 0.8, from.distanceTo(to), 8), frame);
    arm.position.copy(from).add(to).multiplyScalar(0.5);
    arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());

    glasses.add(rim, arm);
  }

  // puente: un arco pequeño por encima de la nariz
  const gap = eyeX * 2 - R * 2 + T * 2;
  glasses.add(onFace(new THREE.Mesh(new THREE.TorusGeometry(gap / 2, T * 0.85, 8, 20, Math.PI), frame), 0, eyeY + 0.04, 0.1));

  return glasses;
}

// ── Gorro de pescador ──

const HAT_BASE = 0.42; // altura de la base de la copa (sobre el centro de la cabeza)
const HAT_R = 1.18;    // y su radio

/** Copa: lados que se estrechan hacia arriba y la parte de arriba redondeada (tapa todo el pelo). k de 0 a 1 */
const crownR = (k: number) => (k < 0.75 ? HAT_R - 0.26 * (k / 0.75) : (HAT_R - 0.26) * Math.cos(((k - 0.75) / 0.25) * (Math.PI / 2)) ** 0.6);
const crownY = (k: number) => HAT_BASE + (k < 0.75 ? 0.78 * (k / 0.75) : 0.78 + 0.16 * Math.sin(((k - 0.75) / 0.25) * (Math.PI / 2)));

/** Anzuelo: una J */
function hook() {
  const metal = mat(ROPA.gafas, ROUGH.metal);
  const g = new THREE.Group();
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.12, 6), metal);
  shank.position.y = -0.04;
  const bend = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.009, 6, 12, Math.PI * 1.2), metal);
  bend.position.set(0.035, -0.1, 0);
  bend.rotation.z = Math.PI * 0.95;
  g.add(shank, bend);
  return g;
}

/** Señuelo de plástico: un pececillo con su babero y un anzuelo debajo */
function fishLure() {
  const light = mat(ROPA.señuelo, ROUGH.plastico), metal = mat(ROPA.gafas, ROUGH.metal);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), light);
  body.scale.set(1.7, 0.75, 0.55);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.13, 12), light);
  tail.rotation.z = -Math.PI / 2;
  tail.position.x = -0.21;
  tail.scale.set(1, 1, 0.35);

  const lip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 0.06), metal);
  lip.position.set(0.19, -0.02, 0);
  lip.rotation.z = -0.5;

  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), mat('#000000', 1, true));
  eye.position.set(0.1, 0.025, 0.05);

  const h = hook();
  h.position.set(0.02, -0.07, 0);

  const g = new THREE.Group();
  g.add(body, tail, lip, eye, h);
  return g;
}

/** Mosca: cuerpo, alas de plumas y anzuelo */
function fly() {
  const light = mat(ROPA.señuelo, ROUGH.plastico), dark = mat(ROPA.cinta, ROUGH.tela);
  const g = new THREE.Group();

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.07, 4, 8), dark);
  body.rotation.z = Math.PI / 2;
  g.add(body);

  for (const s of [-1, 0, 1]) {
    const feather = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.16, 8), light);
    feather.position.set(-0.06, 0.05, 0);
    feather.rotation.z = Math.PI / 2 + 0.6 + s * 0.3;
    g.add(feather);
  }

  const h = hook();
  h.position.set(0.05, -0.02, 0);
  h.scale.setScalar(0.8);
  g.add(h);
  return g;
}

/** Cucharilla */
function spoonLure() {
  const spoon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 10), mat(ROPA.señuelo, ROUGH.plastico));
  spoon.scale.set(0.65, 1.2, 0.25);
  const h = hook();
  h.position.set(0, -0.11, 0);

  const g = new THREE.Group();
  g.add(spoon, h);
  return g;
}

/** Clava un señuelo en la cinta del gorro, mirando hacia fuera */
function pin(hat: THREE.Group, lure: THREE.Object3D, angle: number, dy: number, tilt: number) {
  const g = new THREE.Group();
  lure.scale.multiplyScalar(1.55); // grandes: con los puntos, si no, no se leen
  g.add(lure);
  g.position.set(Math.sin(angle) * (HAT_R + 0.08), HAT_BASE + 0.1 + dy, Math.cos(angle) * (HAT_R + 0.08));
  g.rotation.set(0, angle, tilt);
  hat.add(g);
}

function buildHat() {
  const hat = new THREE.Group();
  const cloth = mat(ROPA.gorro, ROUGH.tela), dark = mat(ROPA.cinta, ROUGH.tela);

  // ── Copa ──
  const crown: THREE.Vector2[] = [];
  for (let i = 0; i <= 18; i++) crown.push(new THREE.Vector2(crownR(i / 18), crownY(i / 18)));
  crown[crown.length - 1].x = 0;
  hat.add(new THREE.Mesh(new THREE.LatheGeometry(crown, 48), cloth));

  // ── Ala blanda: cae hacia fuera y se ondula un poco en el borde ──
  const brimAt = (k: number, a: number) => {
    const r = HAT_R - 0.04 + 0.46 * k;
    const y = HAT_BASE + 0.02 - 0.32 * k ** 1.3 + 0.045 * Math.sin(5 * a + 0.7) * k * k;
    return new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
  };
  const S = 72;
  const around = (k: number) => Array.from({ length: S }, (_, i) => brimAt(k, (i / S) * Math.PI * 2));
  hat.add(gridMesh(Array.from({ length: 9 }, (_, j) => around(j / 8)), cloth, true));

  // pespuntes: tres vueltas que siguen las ondas
  for (const k of [0.3, 0.58, 0.86]) {
    const pts = around(k).map((p) => p.add(new THREE.Vector3(0, 0.012, 0)));
    hat.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 120, 0.016, 4, true), dark));
  }

  // ── Cinta ──
  const band = new THREE.Mesh(new THREE.CylinderGeometry(crownR(0.18) + 0.012, HAT_R + 0.012, 0.18, 48, 1, true), dark);
  band.position.y = HAT_BASE + 0.09;
  hat.add(band);

  // ── Ojales de ventilación a los lados de la copa ──
  const ring = mat(ROPA.señuelo, ROUGH.metal), hole = mat(ROPA.ojales, ROUGH.tela);
  for (const a of [Math.PI / 2 - 0.3, Math.PI / 2 + 0.3, -Math.PI / 2 - 0.3, -Math.PI / 2 + 0.3]) {
    const k = 0.5, r = crownR(k) + 0.008;
    const eyelet = new THREE.Group();
    eyelet.add(
      new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), hole),
      new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.014, 6, 16), ring),
    );
    eyelet.position.set(Math.sin(a) * r, crownY(k), Math.cos(a) * r);
    eyelet.lookAt(eyelet.position.clone().multiplyScalar(2).setY(eyelet.position.y));
    hat.add(eyelet);
  }

  // ── Señuelos clavados en la cinta ──
  pin(hat, fishLure(), 0.5, 0.02, 0.3);
  pin(hat, fly(), -0.45, 0.02, -0.4);
  pin(hat, fly(), 1.35, 0.02, 0.5);
  pin(hat, spoonLure(), -1.4, -0.02, 0.15);

  hat.rotation.x = -0.1; // un poco echado hacia atrás: se le ve la cara
  hat.position.set(0, 0.02, -0.04);
  return hat;
}

// ── Auriculares al cuello: diadema por detrás y las dos almohadillas sobre el pecho ──

function buildPhones() {
  const phones = new THREE.Group();
  const dark = mat(ROPA.auriculares, ROUGH.plastico), pad = mat(ROPA.almohadillas, ROUGH.tela);

  const band = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.07, 10, 40, Math.PI * 1.15), dark);
  band.rotation.set(-Math.PI / 2 + 0.45, 0, -Math.PI * 0.075); // el arco pasa por detrás del cuello
  band.position.set(0, 0.24, -0.05);
  phones.add(band);

  for (const d of [-1, 1] as const) {
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.14, 28), dark);
    const cushion = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.075, 10, 28), pad);
    cushion.rotation.x = Math.PI / 2;
    cushion.position.y = -0.08;

    const cup = new THREE.Group();
    cup.add(shell, cushion);
    cup.position.set(d * 0.6, 0.02, 0.3);
    cup.rotation.set(1.1, 0, d * -0.4); // apoyadas en el pecho, con la tapa hacia delante y un poco hacia fuera
    phones.add(cup);
  }

  return phones;
}

// ── Corbata a rayas en diagonal, con el cuello de la camisa, pegada al pecho ──

function buildTie({ bodyZ }: Ctx) {
  const tie = new THREE.Group();
  const onChest = (x: number, y: number, lift: number) => new THREE.Vector3(x, y, bodyZ(x, y) + lift);

  // cuello de la camisa: dos picos a los lados del nudo, del punto A (junto al nudo) y B (hacia el hombro) a C
  const shirt = mat(ROPA.camisa, ROUGH.tela);
  const [A, B, C] = [[0.03, -0.06], [0.33, -0.1], [0.13, -0.33]];
  for (const d of [-1, 1]) {
    const rows: THREE.Vector3[][] = [];
    for (let j = 0; j <= 6; j++) {
      const t = j / 6;
      const l = [A[0] + (C[0] - A[0]) * t, A[1] + (C[1] - A[1]) * t];
      const r = [B[0] + (C[0] - B[0]) * t, B[1] + (C[1] - B[1]) * t];
      rows.push([0, 1, 2, 3].map((i) => onChest(d * (l[0] + ((r[0] - l[0]) * i) / 3), l[1] + ((r[1] - l[1]) * i) / 3, 0.02)));
    }
    tie.add(gridMesh(rows, shirt));
  }

  // nudo
  const knot = [[-0.05, 0.115], [-0.13, 0.1], [-0.22, 0.072]].map(([y, w]) => [-1, 1].map((s) => onChest(s * w, y, 0.04)));
  tie.add(gridMesh(knot, mat(ROPA.corbata, ROUGH.tela)));

  // pala: se ensancha hacia abajo y acaba en punta, con bandas anchas oscuras y finas claras
  const width = (y: number) => (y > -0.95 ? 0.08 + (0.19 - 0.08) * ((-0.2 - y) / 0.75) : 0.19 * Math.max(0, (y + 1.13) / 0.18));
  const row = (y: number) => [-1, 1].map((s) => {
    const w = width(y);
    return onChest(s * w, y + s * -0.07 * (w / 0.19), 0.03);
  });
  const plain = mat(ROPA.corbata, ROUGH.tela), stripe = mat(ROPA.rayaCorbata, ROUGH.tela);
  let y = -0.2, odd = false;
  while (y > -1.13) {
    const next = Math.max(-1.13, y - (odd ? 0.05 : 0.13));
    tie.add(gridMesh([row(y), row(next)], odd ? stripe : plain));
    y = next;
    odd = !odd;
  }

  return tie;
}

// ── Vestir al muñeco ──

export function buildOutfit(ctx: Ctx): Outfit {
  const on: Outfit['on'] = { hat: 'head', glasses: 'head', phones: 'body', tie: 'body' };
  const items: Outfit['items'] = {
    hat: buildHat(),
    glasses: buildGlasses(ctx),
    phones: buildPhones(),
    tie: buildTie(ctx),
  };

  for (const name of OUTFIT_NAMES) {
    const g = items[name];
    ctx[on[name]].add(g);
    recenter(g);
    g.visible = false;
  }

  return { items, on };
}
