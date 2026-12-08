// ─────────────────────────────────────────────────────────────
//  Lo que sale del agua en el río, en 3D (modelos nuestros, hechos con piezas
//  sencillas): EN COLOR y con sombreado por tramos (MeshToonMaterial: luz,
//  media luz y sombra, sin degradados), sin dithering; cel.ts los pasa a puntos
//  con su contorno.
//    Peces: carpa, barbo, trucha, black bass, lucio, cangrejo de río y el
//    siluro (el favorito de Alex).
//    Tesoros (catalog.ts: qué cuenta cada uno de Alex): la rueda de Junkrat
//    (Overwatch), un pico de cubos (Minecraft), Brimstone (The Binding of
//    Isaac), la máscara de piedra (JoJo's), un silbato de explorador (Made in
//    Abyss), un reloj de arena (Re:Zero), un ovillo, un queso y una bota vieja.
//  Todos miden 1 en su lado más largo y van centrados en el origen. Los peces
//  miran hacia +x (la cabeza); lo que tiene cara (face), hacia la cámara (+z).
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import type { CatchId } from './catalog';

export interface CatchModel {
  root: THREE.Group;
  /** la cola de los peces (se mueve al sacarlo del agua) */
  tail: THREE.Object3D | null;
  /** tiene una cara que hay que ver (la rueda, la máscara…): al enseñarlo se balancea de frente en vez de dar vueltas */
  face?: boolean;
  /** su propia animación (el reloj de arena se da la vuelta, el cangrejo mueve la cola…): t = segundos */
  anim?: (t: number) => void;
}

// ── Materiales: un color plano por pieza y la luz por tramos (sombra · media luz · luz) ──
let grad: THREE.DataTexture | null = null;
const gradient = () => {
  if (!grad) {
    grad = new THREE.DataTexture(new Uint8Array([62, 62, 150, 255]), 4, 1, THREE.RedFormat);
    grad.minFilter = grad.magFilter = THREE.NearestFilter;
    grad.generateMipmaps = false;
    grad.needsUpdate = true;
  }
  return grad;
};
const mats = new Map<string, THREE.Material>();
const mat = (hex: string) => {
  if (!mats.has(hex)) mats.set(hex, new THREE.MeshToonMaterial({ color: hex, gradientMap: gradient(), side: THREE.DoubleSide }));
  return mats.get(hex)!;
};
/** Con el color en cada vértice (el cuerpo de los peces: el lomo oscuro, los costados y la panza clara) */
const painted = () => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradient(), side: THREE.DoubleSide });
/** Cristal: se ve lo de dentro (cel.ts lo junta con lo de detrás) */
const glassMat = (hex: string, opacity: number) => new THREE.MeshToonMaterial({ color: hex, gradientMap: gradient(), side: THREE.DoubleSide, transparent: true, opacity, depthWrite: false });

type V3 = [number, number, number];
const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, pos: V3 = [0, 0, 0], scale?: V3, rot?: V3) => {
  const o = new THREE.Mesh(geo, m);
  o.position.set(...pos);
  if (scale) o.scale.set(...scale);
  if (rot) o.rotation.set(...rot);
  parent.add(o);
  return o;
};
/** Una barra redondeada de a a b (cejas, patas, cordones…) */
const bar = (parent: THREE.Object3D, a: V3, b: V3, r: number, m: THREE.Material) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(1e-4, d.length()), 4, 10), m);
  o.position.copy(A).add(B).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  parent.add(o);
  return o;
};
const ball = () => new THREE.SphereGeometry(1, 20, 14);
/** Una pieza plana (aleta, pala…) a partir de un contorno (x, y) */
const flat = (pts: [number, number][]) => new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))));
/** Un tubo fino por unos puntos (bigotes, antenas, grietas…) */
const tube = (pts: V3[], r: number, seg = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 6, false);
/** Un contorno hecho grueso (en z, centrado) y con el canto redondeado */
const slab = (s: THREE.Shape, depth: number, bevel = 0) => {
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 28 });
  g.translate(0, 0, -depth / 2);
  return g;
};
const rrect = (x0: number, y0: number, x1: number, y1: number, r: number) => {
  const s = new THREE.Shape();
  s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r);
  s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r);
  s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
};
const disc = (cx: number, cy: number, r: number, hole = 0) => {
  const s = new THREE.Shape();
  s.absarc(cx, cy, r, 0, Math.PI * 2, false);
  if (hole) { const h = new THREE.Path(); h.absarc(cx, cy, hole, 0, Math.PI * 2, true); s.holes.push(h); }
  return s;
};
/** Azar con semilla: los modelos salen siempre iguales */
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const easeIO = (k: number) => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c); };

// ── Peces ──
interface FishOpts {
  /** el perfil del cuerpo, de la cola (y = -0,5) a la cabeza (y = 0,5): [radio, y] */
  prof: [number, number][];
  /** alto y ancho del cuerpo (el perfil es redondo: se aplasta de lado) */
  h: number; w: number;
  /** el lomo, los costados, la panza y las aletas */
  back: string; skin: string; belly: string; fin: string;
  /** el ojo: x, y, z y radio */
  eye: [number, number, number, number];
  dorsal: [number, number][]; tail: [number, number][];
  anal?: [number, number][]; pectoral?: [number, number][];
}
function fish(o: FishOpts) {
  const root = new THREE.Group(), body = new THREE.Group(), tail = new THREE.Group();
  root.add(body);
  const fins = mat(o.fin);
  const lathe = new THREE.LatheGeometry(o.prof.map(([r, y]) => new THREE.Vector2(r, y)), 32);
  // el color de cada vértice según lo arriba que queda (al girarlo, arriba = -x del torno)
  const pos = lathe.getAttribute('position'), col = new Float32Array(pos.count * 3), c = new THREE.Color();
  const BACK = new THREE.Color(o.back), SKIN = new THREE.Color(o.skin), BELLY = new THREE.Color(o.belly);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z), v = r > 1e-5 ? -x / r : 0;
    c.copy(v > 0.38 ? BACK : v < -0.3 ? BELLY : SKIN);
    col.set([c.r, c.g, c.b], i * 3);
  }
  lathe.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // (antes de girarlo: x = alto, y = largo, z = ancho)
  add(body, lathe, painted(), [0, 0, 0], [o.h, 1, o.w], [0, 0, -Math.PI / 2]);
  const R = Math.max(...o.prof.map(([r]) => r));
  fishEye(body, o.eye[0], o.eye[1], o.eye[2], o.eye[3]);
  add(body, flat(o.dorsal), fins);
  if (o.anal) add(body, flat(o.anal), fins);
  if (o.pectoral) for (const s of [-1, 1]) add(body, flat(o.pectoral), fins, [0, 0, s * R * o.w * 0.9], undefined, [0, s * 0.5, 0]);
  tail.position.set(-0.47, 0, 0);
  add(tail, flat(o.tail), fins);
  body.add(tail);
  /** Un punto de la piel: a lo largo (x) y de arriba a abajo (v: 1 = el lomo · 0 = el costado · -1 = la panza) */
  const skinAt = (x: number, v: number, side: number): V3 => {
    const ps = o.prof;
    let r = 0;
    for (let i = 1; i < ps.length; i++) if (x <= ps[i][1]) { const [r0, y0] = ps[i - 1], [r1, y1] = ps[i]; r = r0 + ((r1 - r0) * (x - y0)) / (y1 - y0); break; }
    return [x, v * r * o.h, side * Math.sqrt(Math.max(0, 1 - v * v)) * r * o.w];
  };
  return { root, body, tail, skinAt };
}
function fishEye(parent: THREE.Object3D, x: number, y: number, z: number, r: number) {
  for (const s of [-1, 1]) {
    add(parent, new THREE.SphereGeometry(r, 14, 10), mat('#e2bd52'), [x, y, s * z]);
    add(parent, new THREE.SphereGeometry(r * 0.62, 12, 8), mat('#15130f'), [x + r * 0.05, y, s * (z + r * 0.45)]);
    add(parent, new THREE.SphereGeometry(r * 0.24, 8, 6), mat('#ffffff'), [x + r * 0.28, y + r * 0.3, s * (z + r * 0.78)]);
  }
}
/** Pintas en la piel (pequeñas bolas medio metidas) */
function spots(f: ReturnType<typeof fish>, list: [number, number][], r: number, m: THREE.Material, stretch = 1) {
  for (const s of [-1, 1]) for (const [x, v] of list) add(f.body, new THREE.SphereGeometry(r, 8, 6), m, f.skinAt(x, v, s), [stretch, 1, 0.6]);
}

function carp(): CatchModel { // carpa: alta y dorada, con la aleta larga arriba, las aletas rojizas y dos bigotillos
  const f = fish({
    prof: [[0.03, -0.5], [0.06, -0.42], [0.12, -0.3], [0.19, -0.12], [0.22, 0.05], [0.2, 0.2], [0.15, 0.33], [0.09, 0.43], [0.03, 0.5]],
    h: 1, w: 0.5, back: '#6f5a2a', skin: '#c49443', belly: '#f2e0a6', fin: '#b2603a', eye: [0.38, 0.05, 0.068, 0.03],
    dorsal: [[-0.22, 0.17], [0.16, 0.2], [0.1, 0.33], [-0.18, 0.25]],
    tail: [[0, 0], [-0.2, 0.2], [-0.12, 0.02], [-0.2, -0.18]],
    anal: [[-0.2, -0.16], [-0.08, -0.18], [-0.16, -0.27]],
    pectoral: [[0.22, -0.1], [0.08, -0.14], [0.12, -0.22]],
  });
  for (const s of [-1, 1]) add(f.body, tube([[0.46, -0.04, s * 0.03], [0.5, -0.08, s * 0.05], [0.47, -0.12, s * 0.06]], 0.008), mat('#6b4d2a'));
  return { root: f.root, tail: f.tail };
}
function barbel(): CatchModel { // barbo: largo, el morro hacia abajo, cuatro bigotes y las aletas anaranjadas
  const f = fish({
    prof: [[0.02, -0.5], [0.04, -0.42], [0.08, -0.3], [0.12, -0.12], [0.14, 0.05], [0.13, 0.2], [0.1, 0.33], [0.06, 0.44], [0.02, 0.5]],
    h: 0.95, w: 0.65, back: '#6a6036', skin: '#ab9a5a', belly: '#f1e8c8', fin: '#cc783e', eye: [0.37, 0.04, 0.058, 0.025],
    dorsal: [[-0.04, 0.12], [0.1, 0.13], [0.02, 0.3]],
    tail: [[0, 0], [-0.18, 0.17], [-0.1, 0.01], [-0.18, -0.15]],
    anal: [[-0.2, -0.1], [-0.1, -0.11], [-0.18, -0.2]],
    pectoral: [[0.24, -0.08], [0.12, -0.1], [0.15, -0.17]],
  });
  for (const s of [-1, 1]) {
    add(f.body, tube([[0.47, -0.05, s * 0.02], [0.5, -0.11, s * 0.04], [0.46, -0.16, s * 0.05]], 0.007), mat('#6b4d2a'));
    add(f.body, tube([[0.42, -0.07, s * 0.03], [0.43, -0.13, s * 0.05], [0.39, -0.17, s * 0.06]], 0.007), mat('#6b4d2a'));
  }
  return { root: f.root, tail: f.tail };
}
function trout(): CatchModel { // trucha común: dorada, esbelta, con pintas negras y rojas
  const f = fish({
    prof: [[0.02, -0.5], [0.05, -0.42], [0.09, -0.3], [0.13, -0.12], [0.15, 0.05], [0.14, 0.2], [0.11, 0.33], [0.07, 0.44], [0.02, 0.5]],
    h: 1, w: 0.55, back: '#6c6236', skin: '#b4984f', belly: '#f4ebd0', fin: '#9a8549', eye: [0.37, 0.04, 0.058, 0.026],
    dorsal: [[-0.04, 0.13], [0.1, 0.14], [0.03, 0.27]],
    tail: [[0, 0], [-0.17, 0.15], [-0.16, -0.14]],
    anal: [[-0.2, -0.11], [-0.1, -0.12], [-0.17, -0.21]],
    pectoral: [[0.24, -0.08], [0.12, -0.1], [0.15, -0.17]],
  });
  add(f.body, flat([[-0.26, 0.1], [-0.2, 0.1], [-0.24, 0.15]]), mat('#9a8549')); // la aletita sin radios
  spots(f, [[-0.22, 0.5], [-0.1, 0.62], [0.02, 0.5], [0.14, 0.6], [0.24, 0.45], [-0.16, 0.25], [0.08, 0.3], [0.2, 0.2], [-0.04, 0.72]], 0.016, mat('#2a2219'));
  spots(f, [[-0.18, -0.05], [-0.04, 0.05], [0.1, -0.02], [0.22, 0.04]], 0.016, mat('#c93b2b'));
  return { root: f.root, tail: f.tail };
}
function bass(): CatchModel { // black bass: verde, la boca enorme, una franja oscura a manchas y la aleta de arriba con púas
  const f = fish({
    prof: [[0.03, -0.5], [0.06, -0.42], [0.11, -0.3], [0.17, -0.12], [0.19, 0.05], [0.18, 0.2], [0.15, 0.33], [0.11, 0.44], [0.05, 0.5]],
    h: 1, w: 0.55, back: '#45602b', skin: '#7f9c4c', belly: '#eef0dc', fin: '#5f7838', eye: [0.36, 0.06, 0.075, 0.03],
    dorsal: [[-0.2, 0.16], [-0.16, 0.3], [-0.1, 0.22], [-0.04, 0.32], [0.02, 0.22], [0.08, 0.3], [0.14, 0.18]],
    tail: [[0, 0], [-0.18, 0.18], [-0.13, 0], [-0.18, -0.17]],
    anal: [[-0.18, -0.15], [-0.06, -0.17], [-0.15, -0.26]],
    pectoral: [[0.22, -0.08], [0.1, -0.12], [0.13, -0.2]],
  });
  // la boca: una raja oscura grande delante, que llega hasta debajo del ojo
  add(f.body, ball(), mat('#26291c'), [0.43, -0.03, 0], [0.085, 0.025, 0.068]);
  spots(f, [[-0.3, 0.05], [-0.22, 0.0], [-0.14, 0.06], [-0.06, 0.0], [0.02, 0.05], [0.1, 0.0], [0.18, 0.04]], 0.03, mat('#2f421f'), 1.4);
  return { root: f.root, tail: f.tail };
}
function pike(): CatchModel { // lucio: largo y verde, el morro de pato, pintas claras y las aletas de arriba y abajo muy atrás
  const f = fish({
    prof: [[0.015, -0.5], [0.035, -0.44], [0.055, -0.36], [0.075, -0.26], [0.09, -0.12], [0.095, 0], [0.09, 0.12], [0.08, 0.22], [0.066, 0.31], [0.05, 0.38], [0.035, 0.44], [0.02, 0.48], [0.008, 0.5]],
    h: 1, w: 0.78, back: '#3f5527', skin: '#6f8c45', belly: '#efecd0', fin: '#93803f', eye: [0.33, 0.035, 0.036, 0.021],
    dorsal: [[-0.36, 0.06], [-0.21, 0.07], [-0.26, 0.16], [-0.34, 0.15]],
    tail: [[0, 0], [-0.13, 0.12], [-0.09, 0.0], [-0.13, -0.11]],
    anal: [[-0.36, -0.06], [-0.23, -0.07], [-0.28, -0.15], [-0.34, -0.14]],
    pectoral: [[0.22, -0.06], [0.13, -0.08], [0.15, -0.12]],
  });
  // el morro de pato (arriba) y la mandíbula, un poco más larga
  add(f.body, ball(), mat('#6f8c45'), [0.43, -0.006, 0], [0.1, 0.022, 0.042]);
  add(f.body, ball(), mat('#e6e2c2'), [0.44, -0.03, 0], [0.1, 0.016, 0.036]);
  const rnd = seeded(7);
  const SP: [number, number][] = [];
  for (let x = -0.33; x < 0.25; x += 0.055) for (const v of [0.42, 0.05, -0.3]) SP.push([x + (rnd() - 0.5) * 0.03, v + (rnd() - 0.5) * 0.12]);
  spots(f, SP, 0.013, mat('#dcd98c'), 1.7);
  return { root: f.root, tail: f.tail };
}
function wels(): CatchModel { // el siluro: largo y oscuro, a manchas, cabeza ancha y aplastada, bigotes largos
  const root = new THREE.Group(), body = new THREE.Group(), tail = new THREE.Group();
  root.add(body);
  const skin = mat('#545845'), dark = mat('#2b2c22');
  const prof: [number, number][] = [[0, -0.5], [0.035, -0.46], [0.065, -0.34], [0.1, -0.16], [0.125, 0.04], [0.14, 0.2], [0.135, 0.32], [0.11, 0.42], [0.07, 0.48], [0, 0.515]];
  const lathe = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 32);
  const pos = lathe.getAttribute('position'), col = new Float32Array(pos.count * 3), c = new THREE.Color();
  const BACK = new THREE.Color('#373a2c'), SKIN = new THREE.Color('#5c604b'), BELLY = new THREE.Color('#d7d1b6');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z), v = r > 1e-5 ? -x / r : 0;
    c.copy(v > 0.35 ? BACK : v < -0.35 ? BELLY : SKIN);
    col.set([c.r, c.g, c.b], i * 3);
  }
  lathe.setAttribute('color', new THREE.BufferAttribute(col, 3));
  add(body, lathe, painted(), [0, 0, 0], [0.82, 1, 1.15], [0, 0, -Math.PI / 2]);
  fishEye(body, 0.38, 0.05, 0.112, 0.022);
  add(body, flat([[0.1, -0.07], [-0.47, -0.02], [-0.45, -0.1], [0.0, -0.15]]), skin);
  add(body, flat([[0.08, 0.1], [0.18, 0.11], [0.12, 0.19]]), skin);
  tail.position.set(-0.47, 0, 0);
  add(tail, flat([[0, 0.02], [-0.1, 0.09], [-0.16, 0.04], [-0.16, -0.04], [-0.1, -0.09], [0, -0.02]]), skin);
  body.add(tail);
  // manchas más claras en los costados
  const rnd = seeded(3), mottle = mat('#7c8067');
  for (let i = 0; i < 16; i++) {
    const x = -0.38 + rnd() * 0.72, v = 0.05 + rnd() * 0.5, s = rnd() < 0.5 ? -1 : 1;
    const r = 0.06 + 0.075 * Math.max(0, Math.min(1, (x + 0.5) / 0.7));
    add(body, ball(), mottle, [x, v * r * 0.82, s * Math.sqrt(1 - v * v) * r * 1.15], [0.03 + rnd() * 0.02, 0.014, 0.01]);
  }
  for (const s of [-1, 1]) {
    add(body, tube([[0.47, -0.01, s * 0.08], [0.55, 0.0, s * 0.18], [0.5, -0.04, s * 0.3], [0.32, -0.1, s * 0.36], [0.16, -0.14, s * 0.36]], 0.011), dark);
    add(body, tube([[0.44, -0.07, s * 0.03], [0.45, -0.12, s * 0.05]], 0.007), dark);
  }
  return { root, tail };
}
function crayfish(): CatchModel { // cangrejo de río (rojo, como los de aquí), visto desde arriba: caparazón con su morro, la cola por segmentos con el abanico, dos pinzas grandes, patas y antenas
  const root = new THREE.Group(), body = new THREE.Group(), tail = new THREE.Group();
  // se hace de lado (x = de la cola a la cabeza, y = arriba, z = de un lado al otro) y se tumba hacia la cámara: se ve el lomo
  body.rotation.x = Math.PI / 2;
  root.add(body);
  root.rotation.z = 0.55; // con la cabeza hacia arriba a la derecha
  const shell = mat('#b33c23'), ring = mat('#94301c'), dark = mat('#5e1c10'), claw = mat('#c84a2c'), tip = mat('#f2c79c'), leg = mat('#8e2f1b');
  // el caparazón (cabeza y tórax), el surco del medio y el morro en punta
  add(body, ball(), shell, [0.05, 0, 0], [0.2, 0.078, 0.1]);
  add(body, tube([[-0.1, 0.072, 0], [0.04, 0.08, 0], [0.16, 0.06, 0]], 0.007, 10), ring);
  add(body, new THREE.ConeGeometry(0.035, 0.11, 10), shell, [0.29, 0.01, 0], undefined, [0, 0, -Math.PI / 2]);
  // los ojos, en sus palitos
  for (const s of [-1, 1]) {
    bar(body, [0.22, 0.03, s * 0.03], [0.25, 0.05, s * 0.055], 0.009, dark);
    add(body, new THREE.SphereGeometry(0.02, 10, 8), mat('#14110e'), [0.258, 0.055, s * 0.06]);
  }
  // la cola: segmentos cada vez más estrechos y el abanico (cinco palas, abiertas)
  tail.position.set(-0.13, 0, 0);
  body.add(tail);
  for (let i = 0; i < 5; i++) add(tail, ball(), i % 2 ? ring : shell, [-0.03 - i * 0.06, -i * 0.006, 0], [0.042, 0.055 - i * 0.004, 0.085 - i * 0.008]);
  const fan = new THREE.Group();
  fan.position.set(-0.31, -0.03, 0);
  tail.add(fan);
  const blade = flat([[0, -0.022], [-0.11, -0.04], [-0.125, 0.04], [0, 0.022]]);
  for (const a of [-0.85, -0.42, 0, 0.42, 0.85]) {
    const g = new THREE.Group(); g.rotation.y = a; fan.add(g);
    add(g, blade, a === 0 ? shell : ring, [0, 0, 0], undefined, [-Math.PI / 2, 0, 0]);
  }
  // las pinzas: brazo, antebrazo y la pinza (la palma y dos dedos con la punta clara), abiertas hacia delante
  for (const s of [-1, 1]) {
    bar(body, [0.17, 0, s * 0.07], [0.25, 0.01, s * 0.19], 0.022, leg);
    bar(body, [0.25, 0.01, s * 0.19], [0.36, 0.02, s * 0.21], 0.026, claw);
    add(body, ball(), claw, [0.43, 0.02, s * 0.21], [0.08, 0.035, 0.06], [0, s * 0.15, 0]);
    bar(body, [0.48, 0.02, s * 0.18], [0.58, 0.02, s * 0.165], 0.018, claw);
    bar(body, [0.49, 0.02, s * 0.235], [0.58, 0.02, s * 0.215], 0.018, claw);
    add(body, new THREE.SphereGeometry(0.019, 8, 6), tip, [0.595, 0.02, s * 0.162]);
    add(body, new THREE.SphereGeometry(0.019, 8, 6), tip, [0.595, 0.02, s * 0.212]);
    // cuatro patas finas, hacia los lados
    for (let k = 0; k < 4; k++) {
      const x = 0.12 - k * 0.055;
      bar(body, [x, -0.02, s * 0.07], [x - 0.02, -0.03, s * 0.16], 0.01, leg);
      bar(body, [x - 0.02, -0.03, s * 0.16], [x - 0.06, -0.06, s * 0.21], 0.009, leg);
    }
    // las antenas: largas, hacia delante y luego hacia atrás por los lados
    add(body, tube([[0.28, 0.02, s * 0.025], [0.42, 0.03, s * 0.08], [0.5, 0.03, s * 0.2], [0.44, 0.02, s * 0.33], [0.2, 0.0, s * 0.4]], 0.007), dark);
  }
  return { root, tail: null, face: true, anim: (t) => { tail.rotation.z = Math.sin(t * 6.5) * 0.18; } };
}

// ── Tesoros ──
function tire(): CatchModel { // la rueda de Junkrat (su definitiva, en Overwatch), en caricatura: neumático con tacos y pinchos, y en el tapacubos amarillo su cara (ojos de diana y una sonrisa enorme)
  const root = new THREE.Group();
  const rubber = mat('#3a3633'), tread = mat('#252321'), metal = mat('#cfcfc8'), hub = mat('#f5c936'), hubRim = mat('#cf8a1f');
  const ink = mat('#8e2414'), mouth = mat('#3a2014'), tooth = mat('#f8f3e6'), plate = mat('#8f8f88');
  // el neumático: un perfil redondeado que da la vuelta (eje z: la cara mira a la cámara)
  const R0 = 0.245, R1 = 0.43, W = 0.15, C = 0.07, prof: THREE.Vector2[] = [];
  const corner = (cx: number, cy: number, a0: number) => { for (let i = 0; i <= 5; i++) { const a = a0 + (i / 5) * (Math.PI / 2); prof.push(new THREE.Vector2(cx + Math.cos(a) * C, cy + Math.sin(a) * C)); } };
  corner(R0 + C, -W + C, Math.PI); corner(R1 - C, -W + C, -Math.PI / 2); corner(R1 - C, W - C, 0); corner(R0 + C, W - C, Math.PI / 2);
  prof.push(prof[0].clone());
  add(root, new THREE.LatheGeometry(prof, 48), rubber, [0, 0, 0], undefined, [Math.PI / 2, 0, 0]);
  // los tacos, alternados a un lado y al otro
  const N = 22;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    add(root, new THREE.BoxGeometry(0.075, 0.05, W * 1.05), tread, [Math.cos(a) * (R1 + 0.005), Math.sin(a) * (R1 + 0.005), (i % 2 ? 1 : -1) * W * 0.42], undefined, [0, 0, a]);
  }
  // los pinchos
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    add(root, new THREE.ConeGeometry(0.05, 0.2, 12), metal, [Math.cos(a) * (R1 + 0.1), Math.sin(a) * (R1 + 0.1), 0], undefined, [0, 0, a - Math.PI / 2]);
  }
  // el tapacubos (delante y detrás): la cara, con un aro y dos chapas atornilladas en la goma
  add(root, new THREE.CylinderGeometry(R0 + 0.01, R0 + 0.01, W * 1.5, 48), hub, [0, 0, 0], undefined, [Math.PI / 2, 0, 0]);
  const face = (side: number) => {
    const g = new THREE.Group();
    g.position.z = side * (W * 0.75 + 0.003);
    if (side < 0) g.rotation.y = Math.PI;
    root.add(g);
    add(g, new THREE.TorusGeometry(R0 - 0.005, 0.017, 8, 48), hubRim);
    for (const a of [0.75, 0.75 + Math.PI]) {
      add(g, new THREE.BoxGeometry(0.11, 0.05, 0.02), plate, [Math.cos(a) * 0.335, Math.sin(a) * 0.335, 0.004], undefined, [0, 0, a]);
      add(g, new THREE.CylinderGeometry(0.014, 0.014, 0.03, 10), metal, [Math.cos(a) * 0.335, Math.sin(a) * 0.335, 0.012], undefined, [Math.PI / 2, 0, 0]);
    }
    // los ojos: dianas (un aro con una cruz que sobresale), un poco torcidas
    for (const s of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(s * 0.1, 0.095, 0.003); eye.rotation.z = s * 0.25;
      g.add(eye);
      add(eye, new THREE.TorusGeometry(0.048, 0.012, 6, 28), ink);
      add(eye, new THREE.BoxGeometry(0.135, 0.017, 0.006), ink);
      add(eye, new THREE.BoxGeometry(0.017, 0.135, 0.006), ink);
    }
    // la sonrisa: media luna enorme, llena de dientes grandes
    add(g, new THREE.CircleGeometry(0.205, 36, Math.PI, Math.PI), mouth, [0, 0.025, 0.002], [1, 0.82, 1]);
    add(g, new THREE.CircleGeometry(0.185, 36, Math.PI, Math.PI), tooth, [0, 0.012, 0.004], [1, 0.8, 1]);
    for (const x of [-0.11, -0.037, 0.037, 0.11]) add(g, new THREE.BoxGeometry(0.013, 0.16, 0.004), mouth, [x, -0.065, 0.006]);
  };
  face(1); face(-1);
  return { root, tail: null, face: true };
}
function pickaxe(): CatchModel { // un pico hecho de cubos (Minecraft): el mango de madera y la cabeza de diamante, más oscura en las puntas
  const root = new THREE.Group();
  const C = 0.1, cube = new THREE.BoxGeometry(C, C, C);
  const wood = [mat('#9c6b37'), mat('#71481f')], gem = mat('#5ee2d5'), shine = mat('#bdf8f2'), tip = mat('#2b9d92');
  // (columna, fila) en una cuadrícula de 9 × 9, desde abajo a la izquierda
  const head: [number, number][] = [[1, 6], [2, 7], [3, 7], [4, 8], [5, 7], [6, 7], [7, 6], [3, 6], [4, 7], [5, 6]];
  const top: [number, number][] = [[2, 7], [3, 7], [4, 8], [5, 7], [6, 7]];
  const tips: [number, number][] = [[0, 5], [8, 5]];
  for (let r = 0; r <= 6; r++) add(root, cube, wood[r % 2], [0, (r - 4) * C, 0]);
  for (const [c, r] of head) add(root, cube, top.some(([a, b]) => a === c && b === r) ? shine : gem, [(c - 4) * C, (r - 4) * C, 0]);
  for (const [c, r] of tips) add(root, cube, tip, [(c - 4) * C, (r - 4) * C, 0]);
  root.rotation.z = -0.6; // inclinado, como se lleva al hombro
  const g = new THREE.Group(); g.add(root);
  return { root: g, tail: null };
}
function brimstone(): CatchModel { // Brimstone (The Binding of Isaac): el símbolo del azufre —una cruz doble sobre un infinito—, negro y con el borde rojo
  const root = new THREE.Group();
  const black = mat('#1a1511'), red = mat('#dc2b1f');
  const D = 0.07, O = 0.048; // grueso de cada capa · lo que asoma el borde rojo
  const cross = (o: number) => [
    rrect(-0.042 - o, -0.26 - o, 0.042 + o, 0.47 + o, 0.018 + o * 0.8), // el palo
    rrect(-0.15 - o, 0.3 - o, 0.15 + o, 0.375 + o, 0.018 + o * 0.8),   // el travesaño de arriba
    rrect(-0.24 - o, 0.13 - o, 0.24 + o, 0.205 + o, 0.018 + o * 0.8),  // el de abajo, más largo
  ];
  for (const s of [...cross(O), disc(-0.135, -0.27, 0.15 + O), disc(0.135, -0.27, 0.15 + O)]) add(root, slab(s, D, 0.012), red, [0, 0, -0.045]);
  for (const s of [...cross(0), disc(-0.135, -0.27, 0.15, 0.076), disc(0.135, -0.27, 0.15, 0.076)]) add(root, slab(s, D, 0.01), black, [0, 0, 0.03]);
  return { root, tail: null, face: true };
}
function mask(): CatchModel { // la máscara de piedra (JoJo's): piedra clara agrietada, la cresta que sube por la frente y se enrosca, el ceño fruncido, los ojos casi cerrados, la nariz grande y dos colmillos sobre la boca abierta
  const root = new THREE.Group();
  const stone = mat('#c4c0b4'), deep = mat('#8b867a'), hole = mat('#1e1c18'), fang = mat('#f6f1e3'), crack = mat('#5f5b52');
  const A = 0.38, B = 0.5, C = 0.3;
  // la cara: media cáscara, más estrecha en la barbilla
  const shell = new THREE.SphereGeometry(0.5, 44, 36, 0, Math.PI, 0.06, Math.PI - 0.16);
  const p = shell.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0) p.setX(i, p.getX(i) * (1 - 0.3 * (y / 0.5) ** 2)); }
  shell.computeVertexNormals();
  add(root, shell, stone, [0, 0, 0], [A / 0.5, 1, C / 0.5]);
  /** Un punto de la cara (x, y), un poco hacia fuera (out) */
  const at = (x: number, y: number, out = 0): V3 => {
    const k = y < 0 ? 1 - 0.3 * (y / B) ** 2 : 1, q = 1 - (x / (A * k)) ** 2 - (y / B) ** 2;
    return [x, y, C * Math.sqrt(Math.max(0, q)) + out];
  };
  // la cresta: sube del entrecejo por la frente y arriba se enrosca hacia un lado
  add(root, tube([at(0, 0.13), at(0, 0.27, 0.004), at(0.005, 0.38, 0.004), at(0.05, 0.45, 0.0), at(0.11, 0.43, 0.0), at(0.11, 0.37, 0.006), at(0.07, 0.36, 0.008)], 0.032, 40), stone);
  for (const s of [-1, 1]) {
    // las cejas, gruesas y con el ceño fruncido (lo de dentro, más abajo), y la arruga del entrecejo
    bar(root, at(s * 0.04, 0.1, 0.03), at(s * 0.22, 0.175, 0.02), 0.033, stone);
    add(root, tube([at(s * 0.03, 0.1, 0.004), at(s * 0.05, 0.2, 0.004)], 0.008, 6), deep);
    // las cuencas, en sombra, y los ojos casi cerrados: una raja oscura con el párpado gordo encima
    add(root, ball(), deep, at(s * 0.13, 0.045, -0.012), [0.085, 0.045, 0.03], [0, 0, s * 0.2]);
    add(root, ball(), hole, at(s * 0.13, 0.035, -0.004), [0.07, 0.02, 0.03], [0, 0, s * 0.22]);
    bar(root, at(s * 0.065, 0.065, 0.014), at(s * 0.195, 0.045, 0.01), 0.02, stone);
    // los pómulos y las arrugas de la nariz a la boca
    add(root, ball(), stone, at(s * 0.18, -0.08, -0.012), [0.07, 0.045, 0.035]);
    add(root, tube([at(s * 0.06, -0.1, 0.006), at(s * 0.12, -0.18, 0.004), at(s * 0.14, -0.27, 0.004)], 0.009, 12), deep);
  }
  // la nariz: larga y ancha abajo, con las aletas
  bar(root, at(0, 0.05, 0.02), at(0, -0.1, 0.07), 0.036, stone);
  add(root, ball(), stone, at(0, -0.12, 0.06), [0.06, 0.035, 0.04]);
  for (const s of [-1, 1]) add(root, ball(), deep, at(s * 0.03, -0.145, 0.07), [0.016, 0.01, 0.01]);
  // la boca, abierta y oscura, con el labio de arriba y dos colmillos grandes que cuelgan por delante
  add(root, ball(), hole, at(0, -0.275, -0.004), [0.1, 0.045, 0.035]);
  bar(root, at(-0.11, -0.225, 0.012), at(0.11, -0.225, 0.012), 0.02, stone);
  for (const s of [-1, 1]) add(root, new THREE.ConeGeometry(0.024, 0.085, 10), fang, at(s * 0.05, -0.27, 0.03), undefined, [Math.PI, 0, s * -0.12]);
  bar(root, at(-0.09, -0.33, 0.006), at(0.09, -0.33, 0.006), 0.018, stone); // el labio de abajo
  // las grietas
  const cracks: [number, number][][] = [
    [[-0.3, 0.2], [-0.24, 0.12], [-0.27, 0.02], [-0.2, -0.08]],
    [[0.22, 0.32], [0.17, 0.25], [0.24, 0.2]],
    [[0.26, -0.12], [0.3, -0.22], [0.24, -0.3], [0.2, -0.36]],
    [[-0.08, 0.42], [-0.14, 0.33], [-0.1, 0.25]],
    [[-0.16, -0.36], [-0.08, -0.42], [-0.02, -0.4]],
    [[-0.3, -0.12], [-0.25, -0.2]],
  ];
  for (const c of cracks) add(root, tube(c.map(([x, y]) => at(x, y, 0.004)), 0.007, 16), crack);
  return { root, tail: null, face: true };
}
function whistle(): CatchModel { // el silbato de explorador (Made in Abyss): una gota de piedra gris con un medallón en relieve (la cerradura y sus hojas), una flor de cinco pétalos, un botón con una luna en cada lado y la boquilla en la punta
  const root = new THREE.Group(), g = new THREE.Group();
  root.add(g);
  const body = mat('#b9bcbe'), face = mat('#d6d8d7'), relief = mat('#7f848a'), dark = mat('#26282b');
  // la silueta: redonda arriba y estrechándose hasta la boquilla (con los lados un poco abombados)
  const R = 0.28, CY = 0.1, A = 0.295, tx = R * Math.cos(A), ty = CY - R * Math.sin(A);
  const s = new THREE.Shape();
  s.moveTo(-0.11, -0.5); s.lineTo(0.11, -0.5);
  s.quadraticCurveTo(0.218, -0.25, tx, ty);
  s.absarc(0, CY, R, -A, Math.PI + A, false);
  s.quadraticCurveTo(-0.218, -0.25, -0.11, -0.5);
  const D = 0.12, BV = 0.05, F = D / 2 + BV; // la cara de delante, en z = F
  add(g, slab(s, D, BV), body);
  // el medallón: un disco en relieve con la cerradura en medio, dos hojas a cada lado, dos volutas arriba y un óvalo abajo
  const MY = CY + 0.01;
  add(g, new THREE.CylinderGeometry(0.155, 0.162, 0.03, 44), face, [0, MY, F], undefined, [Math.PI / 2, 0, 0]);
  const Z = F + 0.016;
  add(g, new THREE.CylinderGeometry(0.036, 0.036, 0.012, 20), dark, [0, MY + 0.05, Z], undefined, [Math.PI / 2, 0, 0]);
  add(g, slab(new THREE.Shape([new THREE.Vector2(-0.017, 0.05), new THREE.Vector2(0.017, 0.05), new THREE.Vector2(0.03, -0.065), new THREE.Vector2(-0.03, -0.065)]), 0.012), dark, [0, MY, Z]);
  for (const sx of [-1, 1]) {
    for (const [x, y, r] of [[0.085, 0.045, 0.75], [0.09, -0.04, -0.6]] as const) add(g, ball(), relief, [sx * x, MY + y, Z - 0.004], [0.048, 0.02, 0.008], [0, 0, sx * r]);
    add(g, new THREE.TorusGeometry(0.022, 0.006, 6, 16, Math.PI * 1.4), relief, [sx * 0.06, MY + 0.115, Z - 0.006], undefined, [0, 0, sx > 0 ? -0.6 : Math.PI - 0.8]);
  }
  add(g, ball(), relief, [0, MY - 0.11, Z - 0.004], [0.032, 0.016, 0.008]);
  // la flor de cinco pétalos, con su centro, y dos hojas encima
  const FY = -0.235;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
    add(g, ball(), face, [Math.cos(a) * 0.05, FY + Math.sin(a) * 0.05, F], [0.03, 0.054, 0.012], [0, 0, a - Math.PI / 2]);
  }
  add(g, new THREE.SphereGeometry(0.022, 12, 8), relief, [0, FY, F + 0.006], [1, 1, 0.5]);
  for (const sx of [-1, 1]) add(g, ball(), relief, [sx * 0.125, -0.095, F], [0.05, 0.022, 0.01], [0, 0, sx * 0.55]);
  // la boquilla: la punta, con la ranura oscura
  add(g, new THREE.BoxGeometry(0.16, 0.02, 0.09), dark, [0, -0.546, 0]);
  // en cada lado, un botón redondo con una luna
  for (const sx of [-1, 1]) {
    add(g, new THREE.CylinderGeometry(0.06, 0.064, 0.04, 24), face, [sx * 0.29, -0.04, 0], undefined, [0, 0, Math.PI / 2]);
    add(g, new THREE.TorusGeometry(0.032, 0.009, 6, 16, Math.PI * 1.25), dark, [sx * 0.312, -0.04, 0], undefined, [0, sx * Math.PI / 2, 0.9]);
  }
  g.rotation.set(-0.3, 0, 0.3); // inclinado, con la boquilla un poco hacia delante
  return { root, tail: null, face: true };
}
function hourglass(): CatchModel { // un reloj de arena (Re:Zero: volver a empezar): bases de latón y madera, columnas torneadas, el cristal y la arena que cae; cuando se vacía, se da la vuelta
  const root = new THREE.Group(), turn = new THREE.Group();
  root.add(turn);
  const brass = mat('#d8ac4c'), brassDark = mat('#9e762a'), wood = mat('#5a3851'), sandM = mat('#ecba4e');
  for (const s of [-1, 1]) {
    add(turn, new THREE.CylinderGeometry(0.33, 0.33, 0.05, 36), brass, [0, s * 0.455, 0]);
    add(turn, new THREE.CylinderGeometry(0.29, 0.31, 0.06, 36), wood, [0, s * 0.4, 0]);
    add(turn, new THREE.TorusGeometry(0.3, 0.013, 6, 40), brassDark, [0, s * 0.37, 0], undefined, [Math.PI / 2, 0, 0]);
    add(turn, new THREE.SphereGeometry(0.06, 14, 10), brass, [0, s * 0.485, 0], [1, 0.55, 1]);
  }
  // cuatro columnas torneadas (cuatro: al darse la vuelta queda igual)
  const bal: [number, number][] = [[0.03, -0.37], [0.03, -0.34], [0.046, -0.3], [0.024, -0.22], [0.035, -0.12], [0.02, -0.04], [0.033, 0], [0.02, 0.04], [0.035, 0.12], [0.024, 0.22], [0.046, 0.3], [0.03, 0.34], [0.03, 0.37]];
  const colG = new THREE.LatheGeometry(bal.map(([r, y]) => new THREE.Vector2(r, y)), 14);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; add(turn, colG, brass, [Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25]); }
  // el cristal: dos bulbos unidos por un cuello estrecho (se ve la arena de dentro)
  const glass: [number, number][] = [[0, -0.37], [0.15, -0.36], [0.2, -0.29], [0.19, -0.18], [0.12, -0.08], [0.04, -0.02], [0.03, 0], [0.04, 0.02], [0.12, 0.08], [0.19, 0.18], [0.2, 0.29], [0.15, 0.36], [0, 0.37]];
  add(turn, new THREE.LatheGeometry(glass.map(([r, y]) => new THREE.Vector2(r, y)), 36), glassMat('#d6f0f5', 0.34));
  const gr = (y: number) => { for (let i = 1; i < glass.length; i++) if (y <= glass[i][1]) { const [r0, y0] = glass[i - 1], [r1, y1] = glass[i]; return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0); } return 0; };
  // la arena, en rodajas (se ven más o menos según lo que queda): arriba, desde el cuello; abajo, desde el fondo
  const N = 7;
  const slices = (y0: number, y1: number) => Array.from({ length: N }, (_, i) => {
    const a = y0 + ((y1 - y0) * i) / N, b = y0 + ((y1 - y0) * (i + 1)) / N;
    const lo = Math.min(a, b), hi = Math.max(a, b);
    const pr = [new THREE.Vector2(0, lo), new THREE.Vector2(gr(lo) * 0.92, lo), new THREE.Vector2(gr(hi) * 0.92, hi), new THREE.Vector2(0, hi)];
    return add(turn, new THREE.LatheGeometry(pr, 28), sandM);
  });
  const top = slices(0.035, 0.27), bottom = slices(-0.355, -0.16);
  const stream = add(turn, new THREE.CylinderGeometry(0.009, 0.009, 1, 8), sandM);
  const fill = (k: number) => { // k: 0 = toda arriba · 1 = toda abajo
    const up = Math.round((1 - k) * N), down = Math.round(k * N);
    top.forEach((m, i) => { m.visible = i < up; });
    bottom.forEach((m, i) => { m.visible = i < down; });
    const lo = -0.355 + ((-0.16 + 0.355) * down) / N;
    stream.visible = up > 0 && k > 0;
    stream.scale.y = 0.03 - lo; stream.position.y = (0.03 + lo) / 2;
  };
  fill(0.45);
  const FLOW = 4.6, FLIP = 0.8, T = FLOW + FLIP;
  return {
    root, tail: null,
    anim: (t) => {
      const k = t % T;
      if (k < FLOW) { turn.rotation.z = 0; fill(k / FLOW); }
      else { fill(1); stream.visible = false; turn.rotation.z = easeIO((k - FLOW) / FLIP) * Math.PI; }
    },
  };
}
function yarn(): CatchModel { // un ovillo de lana roja: la bola con sus vueltas y una hebra suelta
  const root = new THREE.Group();
  const wool = mat('#d4483c'), strand = mat('#9e2c24');
  add(root, new THREE.SphereGeometry(0.36, 28, 20), wool);
  const ROT: V3[] = [[0, 0, 0], [Math.PI / 2, 0, 0], [0.6, 0.4, 0], [-0.7, 0.2, 0.5], [0.3, -0.9, 1.1], [1.2, 0.6, -0.4]];
  for (const r of ROT) add(root, new THREE.TorusGeometry(0.362, 0.022, 6, 44), strand, [0, 0, 0], undefined, r);
  add(root, tube([[0.3, -0.2, 0.1], [0.45, -0.32, 0.12], [0.55, -0.3, 0.05], [0.62, -0.38, 0.0]], 0.022), wool);
  return { root, tail: null };
}
function cheese(): CatchModel { // una cuña de queso (una porción de una rueda): amarilla, con la corteza detrás y sus agujeros
  const root = new THREE.Group();
  const paste = mat('#f6ca4c'), holeM = mat('#c98f2a'), rind = mat('#e79a34');
  const R = 0.86, HALF = 0.4, H = 0.34; // del pico a la corteza · medio ángulo · alto
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(-R * Math.cos(HALF), R * Math.sin(HALF));
  s.absarc(0, 0, R, Math.PI - HALF, Math.PI + HALF, false);
  s.lineTo(0, 0);
  const wedge = new THREE.Group();
  wedge.position.set(0.43, 0, 0);
  root.add(wedge);
  // el contorno, de pie: x = del pico hacia atrás, y = alto, z = ancho
  add(wedge, slab(s, H, 0.012), paste, [0, 0, 0], undefined, [Math.PI / 2, 0, 0]);
  // la corteza: un trozo de cilindro un pelín por fuera
  add(wedge, new THREE.CylinderGeometry(R + 0.008, R + 0.008, H + 0.02, 40, 1, true, -Math.PI / 2 - HALF, HALF * 2), rind);
  // los agujeros: arriba y en los dos lados
  const holes: [number, number, number][] = [[-0.3, 0.06, 0.05], [-0.55, -0.1, 0.06], [-0.18, -0.03, 0.035], [-0.62, 0.15, 0.04], [-0.42, 0.16, 0.03]];
  for (const [x, z, r] of holes) add(wedge, new THREE.SphereGeometry(r, 14, 10), holeM, [x, H / 2 + 0.012, z * (-x / 0.7)], [1, 0.25, 1]);
  const side = (x: number, y: number, r: number, sz: number) => {
    // en la cara de un lado: el plano que va del pico (0, 0) hacia la corteza con medio ángulo HALF
    const d = -x, z = sz * d * Math.tan(HALF);
    const o = add(wedge, new THREE.SphereGeometry(r, 14, 10), holeM, [x, y, z], [1, 1, 0.25]);
    o.rotation.y = -sz * HALF;
  };
  side(-0.32, 0.04, 0.05, 1); side(-0.58, -0.07, 0.06, 1); side(-0.2, -0.09, 0.03, 1); side(-0.66, 0.1, 0.035, 1);
  side(-0.4, -0.03, 0.05, -1); side(-0.65, 0.08, 0.04, -1);
  return { root, tail: null };
}
function boot(): CatchModel { // una bota vieja: la caña con su doblez y los cordones en cruz, un remiendo y la suela despegada en la punta (con los clavos como dientes)
  const root = new THREE.Group();
  const leather = mat('#8c5631'), dark = mat('#60391e'), sole = mat('#2f2721'), lace = mat('#f0e4c6'), patch = mat('#b9854e'), hole = mat('#1c130c'), nail = mat('#dedad0');
  // la caña, un poco echada hacia atrás, con el doblez arriba y la boca oscura
  const leg = new THREE.Group();
  leg.position.set(-0.17, 0.02, 0); leg.rotation.z = 0.08;
  root.add(leg);
  add(leg, new THREE.CylinderGeometry(0.155, 0.175, 0.52, 28), leather, [0, 0.12, 0]);
  add(leg, new THREE.TorusGeometry(0.163, 0.042, 10, 32), dark, [0, 0.38, 0], undefined, [Math.PI / 2, 0, 0]);
  add(leg, new THREE.CircleGeometry(0.13, 24), hole, [0, 0.39, 0], undefined, [-Math.PI / 2, 0, 0]);
  // los cordones en cruz, con sus ojales, y el lazo arriba
  for (let j = 0; j < 4; j++) {
    const y = -0.06 + j * 0.095;
    bar(leg, [0.152, y, -0.065], [0.152, y + 0.08, 0.065], 0.011, lace);
    bar(leg, [0.152, y, 0.065], [0.152, y + 0.08, -0.065], 0.011, lace);
    for (const z of [-0.075, 0.075]) add(leg, new THREE.TorusGeometry(0.014, 0.005, 6, 12), nail, [0.15, y, z], undefined, [0, Math.PI / 2, 0]);
  }
  for (const z of [-1, 1]) add(leg, new THREE.TorusGeometry(0.04, 0.011, 6, 16), lace, [0.17, 0.33, z * 0.045], undefined, [0, Math.PI / 2, z * 0.5]);
  // el remiendo, con sus puntadas
  add(leg, new THREE.BoxGeometry(0.13, 0.12, 0.012), patch, [-0.02, 0.1, 0.162]);
  for (const [x, y] of [[-0.075, 0.1], [0.035, 0.1], [-0.02, 0.15], [-0.02, 0.05]]) add(leg, new THREE.BoxGeometry(x === -0.02 ? 0.03 : 0.008, x === -0.02 ? 0.008 : 0.03, 0.01), hole, [x, y, 0.17]);
  // el pie, la puntera (un poco hacia arriba), la suela, el tacón y la punta despegada con los clavos
  add(root, ball(), leather, [0.07, -0.2, 0], [0.31, 0.13, 0.17]);
  add(root, ball(), dark, [0.34, -0.19, 0], [0.12, 0.11, 0.155], [0, 0, 0.15]);
  add(root, new THREE.BoxGeometry(0.5, 0.045, 0.3), sole, [-0.03, -0.33, 0]);
  add(root, new THREE.BoxGeometry(0.17, 0.08, 0.28), sole, [-0.2, -0.37, 0]);
  const flap = new THREE.Group();
  flap.position.set(0.22, -0.33, 0); flap.rotation.z = -0.38;
  root.add(flap);
  add(flap, new THREE.BoxGeometry(0.26, 0.04, 0.3), sole, [0.13, 0, 0]);
  add(root, new THREE.BoxGeometry(0.2, 0.05, 0.25), hole, [0.33, -0.33, 0], undefined, [0, 0, -0.18]);
  for (let i = 0; i < 4; i++) add(root, new THREE.ConeGeometry(0.014, 0.045, 6), nail, [0.27 + i * 0.05, -0.33 - i * 0.012, (i % 2 ? 1 : -1) * 0.06], undefined, [Math.PI, 0, 0]);
  // un agujero en el lado de la punta
  add(root, ball(), hole, [0.2, -0.19, 0.155], [0.035, 0.028, 0.012], [0, -0.4, 0]);
  return { root, tail: null };
}

const BUILD: Record<CatchId, () => CatchModel> = { carp, barbel, trout, bass, pike, crayfish, wels, tire, pickaxe, brimstone, mask, whistle, hourglass, yarn, cheese, boot };

/** Suelta lo que ocupa en la tarjeta gráfica un modelo que ya no se usa (los materiales de color, que se comparten, se quedan) */
export function disposeCatch(m: CatchModel) {
  const shared = new Set(mats.values());
  m.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    if (!shared.has(o.material)) (o.material as THREE.Material).dispose();
  });
}

/** El modelo de una cosa del río, de 1 de largo en su lado más largo y centrado */
export function buildCatch(id: CatchId): CatchModel {
  const m = BUILD[id]();
  const box = new THREE.Box3().setFromObject(m.root), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const k = 1 / Math.max(size.x, size.y, size.z);
  const g = new THREE.Group();
  m.root.position.sub(c);
  g.add(m.root);
  g.scale.setScalar(k);
  const out = new THREE.Group();
  out.add(g);
  return { root: out, tail: m.tail, face: m.face, anim: m.anim };
}
