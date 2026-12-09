// ─────────────────────────────────────────────────────────────
//  Lo que sale del agua, en 3D (modelos nuestros, hechos con piezas
//  sencillas): EN COLOR y con luz suave; cel.ts los pasa a puntos (dithering de
//  color, con la matriz de Bayer de la mascota) con su contorno.
//    Peces (y lo demás que pica en el laguito; todo, de agua dulce): el carpín
//    dorado, la perca, el cangrejo de río, la trucha arcoíris, la carpa koi, la
//    anguila, el ajolote, el lucio, el esturión y el siluro (el favorito de Alex:
//    vive en lo más hondo).
//    Tesoros (catalog.ts: qué cuenta cada uno de Alex): la rueda de Junkrat
//    (Overwatch), un pico de cubos (Minecraft), el D6 (The Binding of Isaac),
//    la máscara de piedra (JoJo's), un silbato de explorador (Made in Abyss),
//    un reloj de arena (Re:Zero), un ovillo, el veneno de Twitch (League of
//    Legends y las ratas) y una bota vieja.
//  Casi todos se mueven (anim): la cola de los peces, el cangrejo abre las
//  pinzas, la anguila ondula, el ajolote mueve las branquias, el lucio abre la
//  boca, el dado se tira, el veneno burbujea, a la máscara le salen los
//  pinchos, el reloj se da la vuelta, el pico pica…
//  Todos miden 1 en su lado más largo y van centrados en el origen. Los peces
//  miran hacia +x (la cabeza); lo que tiene cara (face) o se ve desde arriba
//  (el cangrejo de río), hacia la cámara (+z).
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { CatchId } from './catalog';

export interface CatchModel {
  root: THREE.Group;
  /** la cola de los peces (se mueve al sacarlo del agua) */
  tail: THREE.Object3D | null;
  /** tiene una cara que hay que ver (la rueda, la máscara…): al enseñarlo se balancea de frente en vez de dar vueltas */
  face?: boolean;
  /** su propia animación (el reloj de arena se da la vuelta, el cangrejo mueve las pinzas…): t = segundos */
  anim?: (t: number) => void;
  /** el momento de la animación para las fotos fijas (la miniatura del cuaderno): la máscara, activada */
  pose?: number;
  /** cuánto ocupa en su marco (1 = su lado más largo, de lado a lado; el dado, que es un cubo, menos) */
  fit?: number;
}

// ── Materiales: un color por pieza con luz suave (Lambert); los puntos los pone cel.ts al pasarlo al lienzo ──
const mats = new Map<string, THREE.Material>();
const mat = (hex: string) => {
  if (!mats.has(hex)) mats.set(hex, new THREE.MeshLambertMaterial({ color: hex, side: THREE.DoubleSide }));
  return mats.get(hex)!;
};
/** Con el color en cada vértice (el cuerpo de los peces: el lomo oscuro, los costados y la panza clara) */
const painted = () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
/** Cristal: se ve lo de dentro (cel.ts lo junta con lo de detrás) */
const glassMat = (hex: string, opacity: number) => new THREE.MeshLambertMaterial({ color: hex, side: THREE.DoubleSide, transparent: true, opacity, depthWrite: false });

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

// ── Peces (y lo demás que pica en el laguito, aunque no sea un pez) ──
interface FishOpts {
  /** el perfil del cuerpo, de la cola (y = -0,5) a la cabeza (y = 0,5): [radio, y] */
  prof: [number, number][];
  /** alto y ancho del cuerpo (el perfil es redondo: se aplasta de lado) */
  h: number; w: number;
  /** el lomo, los costados, la panza y las aletas */
  back: string; skin: string; belly: string; fin: string;
  /** el ojo: x, y, z y radio (y el color del iris, si no es el dorado de siempre) */
  eye: [number, number, number, number]; iris?: string;
  dorsal: [number, number][]; tail: [number, number][];
  anal?: [number, number][]; pectoral?: [number, number][];
  /** el color de la aleta de arriba, si no es el de las demás (la perca: verde, y las de abajo, rojas) */
  dorsalColor?: string;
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
  fishEye(body, o.eye[0], o.eye[1], o.eye[2], o.eye[3], o.iris);
  add(body, flat(o.dorsal), o.dorsalColor ? mat(o.dorsalColor) : fins);
  if (o.anal) add(body, flat(o.anal), fins);
  if (o.pectoral) for (const s of [-1, 1]) add(body, flat(o.pectoral), fins, [0, 0, s * R * o.w * 0.9], undefined, [0, s * 0.5, 0]);
  tail.position.set(-0.47, 0, 0);
  add(tail, flat(o.tail), fins);
  body.add(tail);
  /** El radio del cuerpo a lo largo (x: de la cola, -0,5, a la cabeza, 0,5) */
  const rAt = (x: number) => {
    const ps = o.prof;
    for (let i = 1; i < ps.length; i++) if (x <= ps[i][1]) { const [r0, y0] = ps[i - 1], [r1, y1] = ps[i]; return r0 + ((r1 - r0) * (x - y0)) / (y1 - y0); }
    return 0;
  };
  /** Un punto de la piel: a lo largo (x) y de arriba a abajo (v: 1 = el lomo · 0 = el costado · -1 = la panza) */
  const skinAt = (x: number, v: number, side: number): V3 => {
    const r = rAt(x);
    return [x, v * r * o.h, side * Math.sqrt(Math.max(0, 1 - v * v)) * r * o.w];
  };
  /** Una franja pintada alrededor del cuerpo, de x0 a x1, desde el lomo hasta v (1 = el lomo · 0 = el costado · -1 = la
   *  panza: la vuelta entera). Las rayas del sargo, la ceja dorada de la dorada… */
  const band = (x0: number, x1: number, v: number, m: THREE.Material) => {
    const d = Math.acos(Math.min(1, Math.max(-1, v))), lift = 1.025;
    const geo = new THREE.LatheGeometry([new THREE.Vector2(rAt(x0) * lift + 0.002, x0), new THREE.Vector2(rAt(x1) * lift + 0.002, x1)], 32, (3 * Math.PI) / 2 - d, 2 * d);
    return add(body, geo, m, [0, 0, 0], [o.h, 1, o.w], [0, 0, -Math.PI / 2]);
  };
  /** Una franja a lo largo, a los dos lados, de x0 a x1 y entre v0 (arriba) y v1 (abajo): la franja rosa de la trucha */
  const stripe = (x0: number, x1: number, v0: number, v1: number, m: THREE.Material) => {
    const a0 = Math.acos(Math.min(1, Math.max(-1, v0))), a1 = Math.acos(Math.min(1, Math.max(-1, v1))), lift = 1.02;
    const xs = [x0, ...o.prof.map(([, y]) => y).filter((y) => y > x0 && y < x1), x1];
    const prof = xs.map((x) => new THREE.Vector2(rAt(x) * lift + 0.002, x));
    for (const start of [(3 * Math.PI) / 2 + a0, (3 * Math.PI) / 2 - a1]) add(body, new THREE.LatheGeometry(prof, 12, start, a1 - a0), m, [0, 0, 0], [o.h, 1, o.w], [0, 0, -Math.PI / 2]);
  };
  return { root, body, tail, skinAt, band, stripe };
}
function fishEye(parent: THREE.Object3D, x: number, y: number, z: number, r: number, iris = '#e2bd52') {
  for (const s of [-1, 1]) {
    add(parent, new THREE.SphereGeometry(r, 14, 10), mat(iris), [x, y, s * z]);
    add(parent, new THREE.SphereGeometry(r * 0.62, 12, 8), mat('#15130f'), [x + r * 0.05, y, s * (z + r * 0.45)]);
    add(parent, new THREE.SphereGeometry(r * 0.24, 8, 6), mat('#ffffff'), [x + r * 0.28, y + r * 0.3, s * (z + r * 0.78)]);
  }
}

function goldfish(): CatchModel { // un carpín dorado: rechoncho y naranja (el lomo más oscuro y la panza clara), la cola grande y vaporosa en dos lóbulos, las aletas anchas y los ojos dorados
  const f = fish({
    prof: [[0.02, -0.5], [0.05, -0.44], [0.1, -0.34], [0.155, -0.2], [0.185, -0.04], [0.185, 0.1], [0.16, 0.24], [0.12, 0.36], [0.07, 0.45], [0.02, 0.5]],
    h: 1.25, w: 0.8, back: '#cf4d16', skin: '#ef7a25', belly: '#fbc77e', fin: '#f49a48', eye: [0.33, 0.05, 0.085, 0.042], iris: '#ecc75c',
    dorsal: [[0.16, 0.18], [0.09, 0.33], [-0.05, 0.34], [-0.19, 0.25], [-0.24, 0.16]],
    tail: [[0.02, 0.04], [-0.16, 0.27], [-0.31, 0.25], [-0.22, 0.1], [-0.17, 0], [-0.22, -0.1], [-0.31, -0.25], [-0.16, -0.27], [0.02, -0.04]],
    anal: [[-0.12, -0.19], [-0.2, -0.29], [-0.27, -0.19]],
    pectoral: [[0.24, -0.06], [0.09, -0.18], [0.2, -0.1]],
  });
  return { root: f.root, tail: f.tail };
}
function perch(): CatchModel { // una perca: verde dorada con seis rayas oscuras, la aleta de arriba de pinchos (con su mancha negra), la de detrás blanda, y las de abajo y la cola, rojas
  const f = fish({
    prof: [[0.02, -0.5], [0.045, -0.42], [0.08, -0.3], [0.13, -0.14], [0.155, 0.02], [0.15, 0.16], [0.125, 0.3], [0.085, 0.41], [0.045, 0.48], [0.015, 0.505]],
    h: 1.2, w: 0.7, back: '#3c5720', skin: '#a3b24a', belly: '#efe9c4', fin: '#e0582a', eye: [0.37, 0.04, 0.062, 0.036], iris: '#e7b93c',
    dorsal: [[-0.1, 0.13], [-0.13, 0.25], [-0.3, 0.19], [-0.33, 0.11]], dorsalColor: '#6b7a39',
    tail: [[0.02, 0.03], [-0.15, 0.2], [-0.12, 0.07], [-0.1, 0], [-0.12, -0.07], [-0.15, -0.2], [0.02, -0.03]],
    anal: [[-0.18, -0.1], [-0.26, -0.19], [-0.31, -0.1]],
    pectoral: [[0.24, -0.05], [0.1, -0.15], [0.2, -0.08]],
  });
  // la aleta de pinchos: púas con su membrana y, atrás, una mancha negra (a los dos lados)
  add(f.body, flat([[0.22, 0.14], [0.2, 0.33], [0.17, 0.2], [0.13, 0.34], [0.1, 0.21], [0.06, 0.33], [0.03, 0.2], [-0.01, 0.3], [-0.04, 0.18], [-0.07, 0.23], [-0.09, 0.12]]), mat('#5d6c30'));
  for (const s of [-1, 1]) add(f.body, new THREE.CircleGeometry(0.028, 14), mat('#1c1d14'), [-0.03, 0.21, s * 0.003]);
  // las rayas: de arriba abajo, hasta media panza
  for (const x of [0.2, 0.09, -0.02, -0.13, -0.24, -0.34]) f.band(x - 0.026, x + 0.026, -0.4, mat('#2b3a15'));
  return { root: f.root, tail: f.tail };
}
function crayfish(): CatchModel { // un cangrejo de río, visto desde arriba: el caparazón alargado con su punta, la cola de anillos con el abanico, las pinzas grandes delante (las abre y las cierra, con la punta clara), los ojillos en sus palitos, las antenas largas y cuatro patas a cada lado
  const root = new THREE.Group();
  const shell = mat('#a8432a'), shell2 = mat('#b9553a'), dark = mat('#6c2416'), light = mat('#d88a5e'), tipM = mat('#efdfc0'), eyeM = mat('#120c0a');
  // el caparazón y su punta (la cabeza, hacia +y; la cámara mira desde +z)
  add(root, ball(), shell, [0, 0.1, 0], [0.1, 0.165, 0.075]);
  add(root, new THREE.ConeGeometry(0.028, 0.08, 8), shell, [0, 0.29, 0.012]);
  add(root, tube([[-0.06, 0.05, 0.064], [0, 0.025, 0.074], [0.06, 0.05, 0.064]], 0.005, 10), dark); // el surco
  // la cola: cinco anillos cada vez más pequeños y el abanico (se mueve)
  const tail = new THREE.Group();
  tail.position.set(0, -0.055, 0); root.add(tail);
  for (let i = 0; i < 5; i++) add(tail, ball(), i % 2 ? shell : shell2, [0, -0.03 - i * 0.048, 0.005], [0.082 - i * 0.008, 0.031, 0.05 - i * 0.005]);
  const fan = new THREE.Group();
  fan.position.set(0, -0.285, 0.004); tail.add(fan);
  for (const [a, s] of [[0, 1], [0.5, 0.92], [-0.5, 0.92], [1.0, 0.78], [-1.0, 0.78]] as [number, number][]) add(fan, ball(), light, [Math.sin(a) * 0.04, -0.045 * Math.cos(a), 0], [0.028 * s, 0.052 * s, 0.012], [0, 0, a]);
  // los ojos, en sus palitos
  for (const s of [-1, 1]) {
    bar(root, [s * 0.03, 0.23, 0.03], [s * 0.052, 0.275, 0.05], 0.01, shell);
    add(root, new THREE.SphereGeometry(0.018, 10, 8), eyeM, [s * 0.055, 0.283, 0.055]);
  }
  // las antenas: largas, hacia atrás (se mecen)
  const ants: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(s * 0.02, 0.3, 0.02); root.add(g);
    add(g, tube([[0, 0, 0], [s * 0.07, 0.1, 0.01], [s * 0.18, 0.13, 0], [s * 0.3, 0.06, -0.01]], 0.0045, 20), dark);
    ants.push(g);
  }
  // las pinzas: el brazo, la palma y los dos dedos (el de fuera, quieto; el de dentro se mueve)
  const fingers: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    bar(root, [s * 0.07, 0.19, 0], [s * 0.15, 0.25, 0.01], 0.021, shell);
    bar(root, [s * 0.15, 0.25, 0.01], [s * 0.14, 0.34, 0.02], 0.024, shell);
    add(root, ball(), shell2, [s * 0.135, 0.41, 0.025], [0.052, 0.085, 0.035], [0, 0, -s * 0.12]);
    bar(root, [s * 0.155, 0.47, 0.025], [s * 0.15, 0.565, 0.025], 0.016, tipM);
    const f = new THREE.Group();
    f.position.set(s * 0.115, 0.47, 0.025); root.add(f);
    bar(f, [0, 0, 0], [-s * 0.004, 0.085, 0], 0.014, tipM);
    fingers.push(f);
  }
  // cuatro patas a cada lado, hacia fuera y hacia atrás
  const legs: THREE.Group[] = [];
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const g = new THREE.Group();
    g.position.set(s * 0.075, 0.12 - k * 0.045, -0.01); root.add(g);
    const knee: V3 = [s * 0.075, 0.015 - k * 0.012, 0.02], foot: V3 = [s * 0.125, -0.035 - k * 0.02, -0.01];
    bar(g, [0, 0, 0], knee, 0.009, shell);
    bar(g, knee, foot, 0.007, dark);
    legs.push(g);
  }
  const pose = (t: number) => {
    fingers.forEach((f, i) => { const s = i ? 1 : -1; f.rotation.z = s * (0.04 + 0.45 * Math.abs(Math.sin(t * 2.2 + i * 1.3)) ** 3); });
    ants.forEach((g, i) => { g.rotation.z = Math.sin(t * 1.6 + i * 2) * 0.14; });
    legs.forEach((g, i) => { g.rotation.z = Math.sin(t * 6 + i * 1.1) * 0.08; });
    tail.rotation.x = Math.sin(t * 1.3) * 0.1;
  };
  pose(0);
  return { root, tail: null, face: true, anim: pose };
}
function trout(): CatchModel { // una trucha arcoíris: alargada, el lomo verde oliva con pintas negras, la franja rosa del costado y la panza plateada; las aletas de arriba y la cola, también con pintas, y la aletita adiposa
  const f = fish({
    prof: [[0.02, -0.5], [0.04, -0.43], [0.065, -0.32], [0.095, -0.16], [0.11, 0], [0.11, 0.14], [0.095, 0.28], [0.07, 0.39], [0.04, 0.47], [0.015, 0.505]],
    h: 1.2, w: 0.72, back: '#526a39', skin: '#c0c8b6', belly: '#f2efe6', fin: '#7c8a5e', eye: [0.39, 0.03, 0.05, 0.03], iris: '#d9c27a',
    dorsal: [[0.08, 0.11], [0.04, 0.21], [-0.06, 0.19], [-0.09, 0.1]],
    tail: [[0.02, 0.025], [-0.14, 0.17], [-0.11, 0.06], [-0.1, 0], [-0.11, -0.06], [-0.14, -0.17], [0.02, -0.025]],
    anal: [[-0.17, -0.08], [-0.23, -0.15], [-0.28, -0.07]],
    pectoral: [[0.27, -0.04], [0.14, -0.12], [0.22, -0.07]],
  });
  f.stripe(-0.42, 0.44, 0.28, -0.22, mat('#e47487')); // la franja rosa (el arcoíris)
  add(f.body, flat([[-0.27, 0.07], [-0.3, 0.12], [-0.34, 0.065]]), mat('#7c8a5e')); // la aletita adiposa
  // las pintas negras: por el lomo y los costados de arriba, en la aleta de arriba y en la cola
  const rnd = seeded(7), spot = mat('#1b2014');
  for (let i = 0; i < 34; i++) add(f.body, ball(), spot, f.skinAt(-0.44 + rnd() * 0.84, 0.3 + rnd() * 0.68, rnd() < 0.5 ? -1 : 1), [0.011, 0.011, 0.011]);
  for (let i = 0; i < 8; i++) { const x = -0.03 - rnd() * 0.06, y = (rnd() - 0.5) * (0.06 - x * 1.1); for (const s of [-1, 1]) add(f.tail, new THREE.CircleGeometry(0.008, 8), spot, [x, y, s * 0.002]); }
  return { root: f.root, tail: f.tail };
}
function koi(): CatchModel { // una carpa koi (kohaku): blanca con grandes manchas rojas en el lomo, unas pintas negras, los bigotes cortos y las aletas grandes y vaporosas
  const f = fish({
    prof: [[0.02, -0.5], [0.045, -0.42], [0.08, -0.3], [0.12, -0.15], [0.14, 0], [0.14, 0.14], [0.12, 0.28], [0.085, 0.39], [0.05, 0.47], [0.02, 0.505]],
    h: 1.05, w: 0.92, back: '#f1ebe1', skin: '#f6f1e9', belly: '#fbf8f2', fin: '#eee5d6', eye: [0.38, 0.04, 0.07, 0.03], iris: '#d8c9a8',
    dorsal: [[0.12, 0.13], [0.06, 0.23], [-0.18, 0.21], [-0.25, 0.12]],
    tail: [[0.02, 0.03], [-0.17, 0.21], [-0.25, 0.19], [-0.16, 0.05], [-0.14, 0], [-0.16, -0.05], [-0.25, -0.19], [-0.17, -0.21], [0.02, -0.03]],
    anal: [[-0.18, -0.1], [-0.24, -0.16], [-0.28, -0.08]],
    pectoral: [[0.27, -0.06], [0.07, -0.23], [0.2, -0.1]],
  });
  const red = mat('#e1452a'), black = mat('#1e1a18');
  for (const [x, w, v] of [[0.36, 0.06, 0.25], [0.13, 0.1, 0.05], [-0.12, 0.08, 0.3], [-0.3, 0.05, 0.4]] as [number, number, number][]) f.band(x - w, x + w, v, red);
  for (const [x, v, s] of [[0.01, 0.75, 1], [-0.2, 0.5, -1], [0.24, 0.62, -1]] as [number, number, number][]) add(f.body, ball(), black, f.skinAt(x, v, s), [0.02, 0.02, 0.02]);
  for (const s of [-1, 1]) add(f.body, tube([[0.47, -0.03, s * 0.025], [0.52, -0.06, s * 0.04], [0.53, -0.09, s * 0.05]], 0.005, 8), mat('#e9d9c3')); // los bigotes
  return { root: f.root, tail: f.tail };
}
function eel(): CatchModel { // una anguila: larga como una serpiente (el lomo verde oliva y la panza amarillenta), la cabecita con el morro en punta, los ojillos y las aletitas del pecho; ondula entera, de lado a lado
  const root = new THREE.Group();
  const RINGS = 42, back = '#55532b';
  const tp = taper(RINGS, 12, 0.036, 0.009, back, '#d8c76a', 1);
  add(root, tp.geo, painted());
  const head = new THREE.Group();
  root.add(head);
  add(head, ball(), mat(back), [0.01, 0.002, 0], [0.075, 0.046, 0.044]);
  add(head, ball(), mat('#d8c76a'), [0.02, -0.02, 0], [0.06, 0.024, 0.036]);
  fishEye(head, 0.045, 0.018, 0.032, 0.011, '#cbb46a');
  for (const s of [-1, 1]) add(head, flat([[0, 0], [-0.03, 0.02], [-0.04, -0.01]]), mat('#6e6a35'), [-0.03, -0.005, s * 0.04], undefined, [0, s * 0.6, 0]);
  const pts = Array.from({ length: RINGS }, () => new THREE.Vector3());
  const pose = (t: number) => {
    for (let k = 0; k < RINGS; k++) { const s = k / (RINGS - 1); pts[k].set(0.4 - s * 0.9, 0, Math.sin(t * 3 - s * 7.5) * 0.075 * (0.35 + s)); }
    tp.update(pts);
    head.position.set(pts[0].x + 0.03, 0, pts[0].z);
    head.rotation.y = -Math.atan2(pts[0].z - pts[1].z, pts[0].x - pts[1].x);
  };
  pose(0);
  return { root, tail: null, anim: pose, pose: 1.1 };
}
function axolotl(): CatchModel { // un ajolote (rosa): la cabeza ancha con su sonrisa, los ojillos negros, tres branquias como plumas a cada lado (las mueve), cuatro patitas con sus deditos y la cola plana con la cresta que le sube por el lomo
  const root = new THREE.Group();
  const skin = mat('#f2a0b4'), pale = mat('#f8c9d4'), gill = mat('#dc4a71'), eyeM = mat('#1b1013'), mouthM = mat('#a2485f');
  add(root, ball(), skin, [-0.03, 0, 0], [0.23, 0.072, 0.075]);
  add(root, flat([[0.12, 0.05], [-0.06, 0.1], [-0.24, 0.082], [-0.24, 0.04], [0.12, 0.04]]), pale); // la cresta del lomo
  const head = new THREE.Group();
  head.position.set(0.24, 0.012, 0); root.add(head);
  add(head, ball(), skin, [0, 0, 0], [0.1, 0.072, 0.115]);
  for (const s of [-1, 1]) add(head, new THREE.SphereGeometry(0.016, 10, 8), eyeM, [0.045, 0.04, s * 0.074]);
  add(head, tube([[0.078, -0.022, -0.07], [0.097, -0.03, 0], [0.078, -0.022, 0.07]], 0.006, 12), mouthM); // la sonrisa
  const gills: THREE.Group[] = [];
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const g = new THREE.Group();
    g.position.set(-0.03, 0.035 - k * 0.022, s * 0.1); head.add(g);
    const a = 0.75 - k * 0.6, tip: V3 = [-0.1, Math.sin(a) * 0.11, s * (0.06 + Math.cos(a) * 0.025)];
    add(g, tube([[0, 0, 0], [-0.04, tip[1] * 0.5, s * 0.03], tip], 0.008, 10), gill);
    for (let j = 1; j <= 4; j++) { const kk = j / 4.5; add(g, ball(), gill, [tip[0] * kk, tip[1] * kk, tip[2] * kk], [0.011, 0.024, 0.008], [0, 0, a + 0.4]); }
    gills.push(g);
  }
  const legs: THREE.Group[] = [];
  for (const [x, s] of [[0.13, -1], [0.13, 1], [-0.15, -1], [-0.15, 1]] as [number, number][]) {
    const g = new THREE.Group();
    g.position.set(x, -0.03, s * 0.06); root.add(g);
    bar(g, [0, 0, 0], [0.01, -0.05, s * 0.05], 0.014, skin);
    for (const k of [-1, 0, 1]) bar(g, [0.01, -0.05, s * 0.05], [0.028, -0.062, s * 0.05 + k * 0.016], 0.006, pale);
    legs.push(g);
  }
  const tail = new THREE.Group();
  tail.position.set(-0.22, 0, 0); root.add(tail);
  add(tail, flat([[0, 0.07], [-0.12, 0.085], [-0.27, 0.045], [-0.31, 0], [-0.27, -0.03], [-0.12, -0.05], [0, -0.06]]), pale);
  add(tail, ball(), skin, [-0.05, 0, 0], [0.1, 0.045, 0.04]);
  const pose = (t: number) => {
    gills.forEach((g, i) => { g.rotation.y = Math.sin(t * 2.4 + i) * 0.12; g.rotation.z = Math.sin(t * 1.9 + i * 0.7) * 0.12; });
    tail.rotation.y = Math.sin(t * 2) * 0.3;
    legs.forEach((g, i) => { g.rotation.z = Math.sin(t * 2.6 + i * 1.6) * 0.3; });
  };
  pose(0);
  return { root, tail: null, anim: pose };
}
function pike(): CatchModel { // un lucio: largo como un torpedo, el morro de pato con los dientes (abre y cierra la boca), verde con manchas claras alargadas, las aletas de arriba y de abajo muy atrás, junto a la cola, y el ojo dorado
  const f = fish({
    prof: [[0.02, -0.5], [0.04, -0.42], [0.06, -0.3], [0.085, -0.14], [0.095, 0], [0.092, 0.14], [0.08, 0.26], [0.065, 0.36], [0.05, 0.44], [0.035, 0.5]],
    h: 1.15, w: 0.85, back: '#2e4824', skin: '#5f7d36', belly: '#ebe6c6', fin: '#8a6a33', eye: [0.37, 0.045, 0.05, 0.028], iris: '#e7c454',
    dorsal: [[-0.2, 0.08], [-0.26, 0.17], [-0.36, 0.14], [-0.37, 0.06]],
    tail: [[0.02, 0.025], [-0.15, 0.17], [-0.11, 0.05], [-0.09, 0], [-0.11, -0.05], [-0.15, -0.17], [0.02, -0.025]],
    anal: [[-0.22, -0.07], [-0.28, -0.15], [-0.37, -0.11], [-0.37, -0.05]],
    pectoral: [[0.28, -0.05], [0.17, -0.11], [0.24, -0.07]],
  });
  add(f.body, ball(), mat('#45642a'), [0.55, 0.008, 0], [0.11, 0.028, 0.055]); // el morro de pato
  const jaw = new THREE.Group();
  jaw.position.set(0.47, -0.02, 0); f.body.add(jaw);
  add(jaw, ball(), mat('#dcd6b2'), [0.09, -0.004, 0], [0.11, 0.018, 0.05]);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) add(jaw, new THREE.ConeGeometry(0.006, 0.02, 5), mat('#fbf7ea'), [0.03 + i * 0.025, 0.013, s * (0.04 - i * 0.005)]);
  const rnd = seeded(5), spotM = mat('#d6d189');
  for (let i = 0; i < 34; i++) add(f.body, ball(), spotM, f.skinAt(-0.42 + rnd() * 0.8, -0.15 + rnd() * 0.85, rnd() < 0.5 ? -1 : 1), [0.022, 0.009, 0.01]);
  return { root: f.root, tail: f.tail, anim: (t) => { jaw.rotation.z = -Math.max(0, Math.sin(t * 1.3)) * 0.18; } };
}
function sturgeon(): CatchModel { // un esturión: largo y prehistórico, el lomo gris pardo con cinco filas de escudos de hueso (claros), el morro largo en punta (un poco hacia arriba) con cuatro bigotes debajo, las aletas del pecho grandes y la cola con el lóbulo de arriba largo, como la de un tiburón
  const f = fish({
    prof: [[0.015, -0.5], [0.03, -0.42], [0.05, -0.3], [0.075, -0.14], [0.09, 0], [0.09, 0.14], [0.08, 0.26], [0.06, 0.36], [0.04, 0.44], [0.02, 0.5]],
    h: 1.1, w: 1, back: '#4b5256', skin: '#868d92', belly: '#e8e5da', fin: '#5b6266', eye: [0.33, 0.04, 0.06, 0.02], iris: '#c9c4b2',
    dorsal: [[-0.24, 0.08], [-0.3, 0.15], [-0.36, 0.07]],
    tail: [[0.02, 0.02], [-0.12, 0.1], [-0.3, 0.21], [-0.2, 0.05], [-0.1, -0.02], [-0.13, -0.08], [0.02, -0.03]],
    anal: [[-0.2, -0.06], [-0.25, -0.12], [-0.31, -0.06]],
    pectoral: [[0.24, -0.06], [0.05, -0.2], [0.18, -0.08]],
  });
  add(f.body, new THREE.ConeGeometry(0.045, 0.22, 12), mat('#6b7276'), [0.6, 0.025, 0], [1, 1, 0.75], [0, 0, -Math.PI / 2 + 0.12]); // el morro
  for (const s of [-1, 1]) for (const x of [0.54, 0.59]) add(f.body, tube([[x, -0.01, s * 0.012], [x + 0.005, -0.05, s * 0.02]], 0.004, 6), mat('#d8d2c0'));
  const scute = mat('#ebe4cf'), dia = new THREE.OctahedronGeometry(1);
  for (let i = 0; i < 12; i++) add(f.body, dia, scute, f.skinAt(-0.36 + i * 0.066, 1, 1), [0.02, 0.024, 0.013]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 14; i++) add(f.body, dia, scute, f.skinAt(-0.4 + i * 0.062, 0.15, s), [0.017, 0.014, 0.014]);
    for (let i = 0; i < 9; i++) add(f.body, dia, scute, f.skinAt(-0.25 + i * 0.06, -0.55, s), [0.012, 0.011, 0.011]);
  }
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
/** Un tubo que se estrecha (r0 → r1) por unos puntos (en el plano x-y, sobre todo), con el color en cada vértice: por
 *  fuera, skin, y por la cara de dentro de la curva (la que mira hacia donde se enrosca, según side), inner (las
 *  panza de la anguila). update(pts) lo vuelve a doblar: los mismos vértices, así se puede mover en cada fotograma */
function taper(rings: number, radial: number, r0: number, r1: number, skin: string, inner: string, side: number) {
  const geo = new THREE.BufferGeometry(), count = rings * radial + 1;
  const pos = new THREE.BufferAttribute(new Float32Array(count * 3), 3), col = new Float32Array(count * 3);
  const S = new THREE.Color(skin), I = new THREE.Color(inner);
  for (let i = 0; i < rings; i++) for (let j = 0; j < radial; j++) {
    const c = Math.cos((j / radial) * Math.PI * 2) * side > 0.45 && i > 1 ? I : S;
    col.set([c.r, c.g, c.b], (i * radial + j) * 3);
  }
  col.set([S.r, S.g, S.b], (count - 1) * 3);
  const idx: number[] = [];
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < radial; j++) {
    const a = i * radial + j, b = i * radial + ((j + 1) % radial);
    idx.push(a, a + radial, b, b, a + radial, b + radial);
  }
  for (let j = 0; j < radial; j++) idx.push((rings - 1) * radial + j, count - 1, (rings - 1) * radial + ((j + 1) % radial));
  geo.setIndex(idx);
  geo.setAttribute('position', pos);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), p = new THREE.Vector3();
  const update = (pts: THREE.Vector3[]) => {
    for (let i = 0; i < rings; i++) {
      T.subVectors(pts[Math.min(rings - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
      N.crossVectors(Z, T).normalize();
      B.crossVectors(T, N);
      const r = r0 + ((r1 - r0) * i) / (rings - 1);
      for (let j = 0; j < radial; j++) {
        const a = (j / radial) * Math.PI * 2;
        p.copy(pts[i]).addScaledVector(N, Math.cos(a) * r).addScaledVector(B, Math.sin(a) * r * 0.85);
        pos.setXYZ(i * radial + j, p.x, p.y, p.z);
      }
    }
    p.copy(pts[rings - 1]).addScaledVector(T, r1);
    pos.setXYZ(count - 1, p.x, p.y, p.z);
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  };
  return { geo, update };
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
  // se mece adelante y atrás, como si fuera a salir rodando, y bota (la definitiva de Junkrat va botando)
  const out = new THREE.Group();
  out.add(root);
  return { root: out, tail: null, face: true, anim: (t) => { root.rotation.z = Math.sin(t * 2.2) * 0.3; root.position.y = Math.abs(Math.sin(t * 4.4)) * 0.05; } };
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
  // pica: lo echa atrás despacio y da el golpe de golpe (con un rebote)
  return {
    root: g, tail: null,
    anim: (t) => {
      const k = (t % 1.5) / 1.5;
      const a = k < 0.7 ? easeIO(k / 0.7) * 0.55 : k < 0.8 ? 0.55 * (1 - ((k - 0.7) / 0.1) ** 2) : -0.08 * Math.sin(((k - 0.8) / 0.2) * Math.PI);
      root.rotation.z = -0.6 + a;
    },
  };
}
function d6(): CatchModel { // el D6 (The Binding of Isaac): un dado rojo de seis caras, con las esquinas redondeadas y los puntos negros hundidos. Cada poco se tira solo: da un saltito, una vuelta y cae con otra cara
  const root = new THREE.Group(), die = new THREE.Group();
  root.add(die);
  const red = mat('#d8362b'), pipM = mat('#1b0c0a'), S = 0.62, H = S / 2;
  add(die, new RoundedBoxGeometry(S, S, S, 4, 0.085), red);
  // las caras: la normal, dos ejes en la cara y cuántos puntos (las opuestas suman 7)
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  const faces: [THREE.Vector3, THREE.Vector3, THREE.Vector3, number][] = [
    [Z, X, Y, 1], [Z.clone().negate(), X, Y, 6], [X, Z, Y, 3], [X.clone().negate(), Z, Y, 4], [Y, X, Z, 2], [Y.clone().negate(), X, Z, 5],
  ];
  const LAYOUT: Record<number, [number, number][]> = {
    1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, -1], [-1, 1], [1, -1], [1, 1]],
    5: [[-1, -1], [-1, 1], [0, 0], [1, -1], [1, 1]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]],
  };
  const pipGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.024, 18), big = new THREE.CylinderGeometry(0.085, 0.085, 0.024, 22);
  for (const [n, u, v, k] of faces) for (const [a, b] of LAYOUT[k]) {
    const m = add(die, k === 1 ? big : pipGeo, pipM);
    m.position.copy(n).multiplyScalar(H - 0.006).addScaledVector(u, a * 0.165).addScaledVector(v, b * 0.165);
    m.quaternion.setFromUnitVectors(Y, n);
  }
  // se tira cada P segundos: la vuelta (90° sobre un eje al azar, siempre el mismo para cada tirada) en ROLL segundos
  const P = 2.6, ROLL = 0.55, AXES = [X, Y, X.clone().negate(), Y.clone().negate(), Z];
  const q = new THREE.Quaternion(), step = new THREE.Quaternion(), next = new THREE.Quaternion();
  const axis = (j: number) => AXES[Math.floor(seeded(j * 31 + 7)() * AXES.length)];
  return {
    root, tail: null, face: true,
    anim: (t) => {
      const k = Math.floor(t / P), u = t - k * P;
      q.identity();
      for (let j = 0; j < k; j++) q.premultiply(step.setFromAxisAngle(axis(j), Math.PI / 2));
      const r = easeIO(Math.min(1, u / ROLL));
      next.copy(q).premultiply(step.setFromAxisAngle(axis(k), Math.PI / 2));
      die.quaternion.slerpQuaternions(q, next, r);
      die.position.y = Math.sin(Math.min(1, u / ROLL) * Math.PI) * 0.2;
    },
    fit: 0.7,
  };
}
function mask(): CatchModel { // la máscara de piedra (JoJo's): un óvalo alto de piedra, la cresta del medio de la frente (con su agujero arriba y un botón redondo) que se abre en las cejas, en V; el bloque con la espiral cuadrada arriba a un lado; los ojos grandes, rasgados y huecos; los pómulos marcados; la nariz larga y recta; los labios gruesos, entreabiertos, con dos colmillos, y unas pocas grietas. Cada poco SE ACTIVA (como en el anime, con sangre): le salen los pinchos de hueso por los bordes y le brillan los ojos en rojo; luego los recoge
  const root = new THREE.Group();
  const stone = mat('#d7cba9'), groove = mat('#958664'), hole = mat('#1b1510'), fang = mat('#f7f1df'), crack = mat('#6f6248');
  const A = 0.3, B = 0.5, C = 0.24;
  // la frente ancha y más estrecha hacia la barbilla (redonda): k = lo ancha que es a cada altura
  const k = (y: number) => (y < 0 ? 1 - 0.2 * (y / B) ** 2 : 1 + 0.28 * (y / B) ** 2);
  const shell = new THREE.SphereGeometry(0.5, 48, 40, 0, Math.PI, 0.04, Math.PI - 0.08);
  const p = shell.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * k(p.getY(i)));
  shell.computeVertexNormals();
  add(root, shell, stone, [0, 0, 0], [A / 0.5, 1, C / 0.5]);
  /** Un punto de la cara (x, y), un poco hacia fuera (out) */
  const at = (x: number, y: number, out = 0): V3 => {
    const q = 1 - (x / (A * k(y))) ** 2 - (y / B) ** 2;
    return [x, y, C * Math.sqrt(Math.max(0, q)) + out];
  };
  // la cresta: de arriba del todo (con su agujero) hasta el entrecejo, con dos aros y un botón redondo
  add(root, tube([at(0, 0.49, -0.01), at(0, 0.42, 0.032), at(0, 0.33, 0.034), at(0, 0.27, 0.034)], 0.052, 20), stone);
  add(root, new THREE.CylinderGeometry(0.024, 0.024, 0.03, 14), hole, at(0, 0.485, 0.014), undefined, [-0.35, 0, 0]);
  for (const y of [0.42, 0.34]) add(root, new THREE.TorusGeometry(0.053, 0.008, 6, 20), groove, at(0, y, 0.024), undefined, [Math.PI / 2 - 0.25, 0, 0]);
  add(root, ball(), stone, at(0, 0.2, 0.034), [0.066, 0.08, 0.05]);
  add(root, new THREE.TorusGeometry(0.068, 0.008, 6, 24), groove, at(0, 0.2, 0.05), [1, 1.18, 1]);
  add(root, tube([at(0, 0.14, 0.024), at(0, 0.1, 0.028), at(0, 0.065, 0.024)], 0.044, 10), stone);
  // los ojos, por dentro: el brillo rojo al activarse (un material propio)
  const glare = new THREE.MeshLambertMaterial({ color: '#ff3b2a', emissive: new THREE.Color('#ff2a12'), emissiveIntensity: 0 });
  const glow: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    // las cejas: gruesas, desde el entrecejo hacia fuera y hacia arriba (en V: el ceño fruncido)
    bar(root, at(s * 0.03, 0.065, 0.034), at(s * 0.24, 0.14, 0.014), 0.032, stone);
    // los ojos: grandes y rasgados (la punta de fuera, más arriba), huecos, con el párpado de arriba anguloso
    add(root, ball(), hole, at(s * 0.135, 0.0, -0.014), [0.112, 0.045, 0.03], [0, 0, s * 0.24]);
    glow.push(add(root, new THREE.SphereGeometry(1, 12, 8), glare, at(s * 0.13, 0.0, 0.012), [0.052, 0.022, 0.012], [0, 0, s * 0.24]));
    bar(root, at(s * 0.04, 0.022, 0.014), at(s * 0.24, 0.07, 0.01), 0.018, stone);
    bar(root, at(s * 0.05, -0.032, 0.01), at(s * 0.235, 0.0, 0.008), 0.01, stone);
    // el pómulo: una curva en relieve desde la nariz hacia la barbilla, y la arruga de la boca
    add(root, tube([at(s * 0.08, -0.07, 0.012), at(s * 0.17, -0.12, 0.01), at(s * 0.21, -0.22, 0.008)], 0.016, 12), stone);
    add(root, tube([at(s * 0.065, -0.16, 0.008), at(s * 0.105, -0.22, 0.006), at(s * 0.115, -0.29, 0.006)], 0.008, 10), groove);
  }
  // la nariz: larga y recta, y la punta ancha con las aletas y los agujeros
  bar(root, at(0, 0.04, 0.026), at(0, -0.12, 0.056), 0.034, stone);
  add(root, new THREE.CylinderGeometry(0.048, 0.076, 0.064, 4, 1), stone, at(0, -0.16, 0.04), [1, 1, 0.65], [0, Math.PI / 4, 0]);
  for (const s of [-1, 1]) {
    add(root, ball(), stone, at(s * 0.058, -0.176, 0.012), [0.03, 0.024, 0.032]);
    add(root, ball(), hole, at(s * 0.025, -0.192, 0.04), [0.015, 0.008, 0.012]);
  }
  // la boca: labios gruesos y entreabiertos, y dos colmillos que bajan por delante
  add(root, ball(), hole, at(0, -0.29, -0.004), [0.1, 0.024, 0.03]);
  for (const s of [-1, 1]) add(root, ball(), stone, at(s * 0.047, -0.262, 0.01), [0.068, 0.027, 0.034], [0, 0, s * -0.12]);
  add(root, ball(), stone, at(0, -0.33, 0.008), [0.09, 0.037, 0.038]);
  for (const s of [-1, 1]) add(root, new THREE.ConeGeometry(0.02, 0.095, 10), fang, at(s * 0.064, -0.318, 0.036), undefined, [Math.PI, 0, s * -0.1]);
  // el bloque con la espiral cuadrada (arriba, al lado izquierdo de la cara)
  const blk = new THREE.Group();
  blk.position.set(...at(-0.155, 0.34, 0.014));
  blk.rotation.set(-0.45, -0.42, 0.3);
  root.add(blk);
  add(blk, slab(rrect(-0.07, -0.065, 0.07, 0.065, 0.018), 0.055, 0.01), stone);
  const sp: [number, number][] = [[-0.048, 0.048], [0.048, 0.048], [0.048, -0.048], [-0.032, -0.048], [-0.032, 0.03], [0.03, 0.03], [0.03, -0.026], [-0.013, -0.026], [-0.013, 0.011], [0.011, 0.011]];
  for (let i = 1; i < sp.length; i++) bar(blk, [sp[i - 1][0], sp[i - 1][1], 0.04], [sp[i][0], sp[i][1], 0.04], 0.008, groove);
  // unas pocas grietas, más marcadas (con muchas finas, a puntos, parecía ruido)
  const cracks: [number, number][][] = [
    [[-0.27, 0.2], [-0.22, 0.13], [-0.25, 0.04], [-0.19, -0.06]],
    [[0.2, 0.25], [0.15, 0.2], [0.22, 0.14], [0.18, 0.08]],
    [[0.25, -0.14], [0.21, -0.22], [0.23, -0.3], [0.17, -0.37]],
    [[-0.08, 0.45], [-0.12, 0.38], [-0.08, 0.3]],
    [[-0.14, -0.38], [-0.07, -0.43], [0.0, -0.41], [0.06, -0.45]],
  ];
  for (const c of cracks) add(root, tube(c.map(([x, y]) => at(x, y, 0.003)), 0.007, 14), crack);
  // los pinchos de hueso: por el borde (los lados y arriba), hacia fuera y hacia atrás
  const bone = mat('#f1e7cc'), spikes: { m: THREE.Mesh; d: number }[] = [];
  for (let i = 0; i < 11; i++) {
    const a = -0.55 + (i / 10) * (Math.PI + 1.1), y = B * 0.98 * Math.sin(a), x = A * k(y) * 0.98 * Math.cos(a);
    const dir = new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.9, -0.55).normalize();
    const len = 0.14 + 0.05 * Math.abs(Math.sin(i * 2.1));
    const m = add(root, new THREE.ConeGeometry(0.022, len, 10), bone);
    m.position.set(x, y, -0.01);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    m.geometry.translate(0, len / 2, 0); // que crezca desde la base
    spikes.push({ m, d: i * 0.025 });
  }
  // se activa cada PERIOD segundos (con t = 0,7, del todo: el tamaño de la ficha se mide así)
  const PERIOD = 5.5;
  const anim = (t: number) => {
    const u = (t + 2.8) % PERIOD;
    for (const s of spikes) {
      const o = u - 2.6 - s.d, k = o < 0 ? 0 : o < 0.22 ? Math.min(1.12, Math.sin((o / 0.22) * 1.9) * 1.12) : u < 4.6 ? 1 : Math.max(0, 1 - (u - 4.6) / 0.5);
      s.m.scale.set(1, Math.max(0.001, k), 1);
      s.m.visible = k > 0.01;
    }
    const on = u > 2.7 && u < 4.8 ? Math.min(1, (u - 2.7) / 0.15, (4.8 - u) / 0.3) : 0;
    glare.emissiveIntensity = 1.4 * on;
    for (const g of glow) g.visible = on > 0.02;
    root.rotation.z = on > 0 && u < 3.1 ? Math.sin(t * 70) * 0.02 : 0; // al activarse, tiembla un momento
  };
  anim(0.7);
  return { root, tail: null, face: true, anim, pose: 0.7 };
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
  // se balancea como colgado del cuello y, a ratos, "pita" (da un respingo)
  return { root, tail: null, face: true, anim: (t) => { const toot = Math.max(0, Math.sin(t * 1.9)) ** 12; g.rotation.z = 0.3 + Math.sin(t * 1.6) * 0.16; g.scale.setScalar(1 + toot * 0.06); } };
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
  const end = new THREE.Group();
  end.position.set(0.3, -0.2, 0.1);
  root.add(end);
  add(end, tube([[0, 0, 0], [0.15, -0.12, 0.02], [0.25, -0.1, -0.05], [0.32, -0.18, -0.1]], 0.022), wool);
  // rueda hacia un lado y hacia el otro (como si lo empujara un gato) y la hebra se menea
  const out = new THREE.Group();
  out.add(root);
  return { root: out, tail: null, anim: (t) => { root.rotation.z = Math.sin(t * 1.3) * 0.9; end.rotation.z = -root.rotation.z + Math.sin(t * 5) * 0.25; } };
}
function venom(): CatchModel { // el veneno de Twitch (la rata de League of Legends): un frasco redondo de cristal con el veneno verde, que brilla y burbujea; el tapón de corcho (que se mueve, y se escapa un poco de vapor verde), una cuerda en el cuello y, delante, una etiqueta con la cara de una rata
  const root = new THREE.Group();
  // el frasco: redondo y con el cuello largo; dentro, el veneno (hasta la base del cuello) y su superficie, más clara
  const prof: [number, number][] = [[0, -0.42], [0.18, -0.405], [0.3, -0.31], [0.345, -0.14], [0.31, 0.04], [0.2, 0.15], [0.105, 0.21], [0.095, 0.36], [0.115, 0.39], [0.115, 0.42], [0.09, 0.42]];
  add(root, new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 40), glassMat('#e4f7ea', 0.3));
  const liquid = new THREE.MeshLambertMaterial({ color: '#79d443', emissive: new THREE.Color('#3f9a1c'), emissiveIntensity: 0.45 });
  const liq: [number, number][] = [[0, -0.395], [0.17, -0.38], [0.28, -0.3], [0.322, -0.14], [0.29, 0.02], [0.22, 0.09], [0, 0.09]];
  add(root, new THREE.LatheGeometry(liq.map(([r, y]) => new THREE.Vector2(r, y)), 36), liquid);
  add(root, new THREE.CircleGeometry(0.215, 32), mat('#b9f27a'), [0, 0.091, 0], undefined, [-Math.PI / 2, 0, 0]);
  // las burbujas: suben por dentro y vuelven a empezar
  const bubM = mat('#d4fb9f'), rnd = seeded(23);
  const bubbles = Array.from({ length: 8 }, () => {
    const m = add(root, new THREE.SphereGeometry(1, 10, 8), bubM);
    return { m, x: (rnd() - 0.5) * 0.36, z: 0.05 + rnd() * 0.15, r: 0.016 + rnd() * 0.02, sp: 0.18 + rnd() * 0.16, o: rnd() };
  });
  // el tapón, la cuerda del cuello y el vapor que se escapa
  const cork = new THREE.Group();
  cork.position.y = 0.42;
  root.add(cork);
  add(cork, new THREE.CylinderGeometry(0.1, 0.085, 0.13, 20), mat('#b47b45'), [0, 0.03, 0]);
  add(cork, new THREE.CylinderGeometry(0.1, 0.1, 0.01, 20), mat('#8f5c2e'), [0, 0.096, 0]);
  add(root, new THREE.TorusGeometry(0.105, 0.018, 8, 28), mat('#7a5233'), [0, 0.3, 0], undefined, [Math.PI / 2, 0, 0]);
  add(root, tube([[0.09, 0.29, 0.06], [0.14, 0.22, 0.1], [0.13, 0.13, 0.13]], 0.012, 10), mat('#7a5233'));
  const puffM = mat('#a6e86c');
  const puffs = [0, 1, 2].map(() => add(root, new THREE.SphereGeometry(1, 10, 8), puffM));
  // la etiqueta: un óvalo de papel delante, con la cara de una rata (la cabeza gris, las orejas rosas, los ojillos,
  // el hocico y los bigotes)
  const tag = new THREE.Group();
  tag.position.set(0, -0.14, 0.35);
  tag.rotation.x = -0.05;
  root.add(tag);
  add(tag, new THREE.CircleGeometry(0.15, 32), mat('#efe3c3'), [0, 0, 0], [1, 0.86, 1]);
  add(tag, new THREE.TorusGeometry(0.15, 0.008, 6, 40), mat('#6d4f2e'), [0, 0, 0.002], [1, 0.86, 1]);
  const grey = mat('#8f8b86'), pink = mat('#f19aa2'), ink = mat('#231c18');
  add(tag, ball(), grey, [0, -0.01, 0.01], [0.07, 0.058, 0.02]);
  for (const s of [-1, 1]) {
    add(tag, new THREE.CircleGeometry(0.045, 20), grey, [s * 0.06, 0.055, 0.012]);
    add(tag, new THREE.CircleGeometry(0.028, 18), pink, [s * 0.06, 0.055, 0.016]);
    add(tag, new THREE.SphereGeometry(0.011, 8, 6), ink, [s * 0.027, 0.005, 0.03]);
    for (const dy of [-0.012, 0.004]) bar(tag, [s * 0.03, -0.038 + dy, 0.03], [s * 0.1, -0.03 + dy * 2, 0.03], 0.003, ink);
  }
  add(tag, new THREE.SphereGeometry(0.014, 8, 6), pink, [0, -0.04, 0.03]);
  tag.scale.setScalar(1.3);
  const anim = (t: number) => {
      for (const b of bubbles) {
        const k = (t * b.sp + b.o) % 1, y = -0.34 + k * 0.42;
        b.m.position.set(b.x * (1 - k * 0.3), y, b.z);
        b.m.scale.setScalar(b.r * (k > 0.9 ? (1 - k) / 0.1 : 1));
      }
      const pop = Math.max(0, Math.sin(t * 2.4)) ** 8; // a ratos, el tapón da un saltito
      cork.position.y = 0.42 + pop * 0.04;
      cork.rotation.z = Math.sin(t * 9) * 0.06 * pop;
      puffs.forEach((m, i) => {
        const k = (t * 0.45 + i / 3) % 1;
        m.position.set(Math.sin(k * 5 + i) * 0.05, 0.55 + k * 0.28, 0);
        m.scale.setScalar(Math.max(0.001, 0.045 * Math.sin(k * Math.PI)));
      });
  };
  anim(0);
  return { root, tail: null, face: true, anim, fit: 1.1 };
}
function boot(): CatchModel { // una bota vieja, una bota de verdad (de lado, un poco caída de la punta, como colgada del anzuelo): la caña y el pie de cuero de una pieza, la puntera, la suela con su tacón, los cordones en cruz con su lazo, la boca con su borde y la lengüeta de atrás, y un remiendo
  const root = new THREE.Group(), g = new THREE.Group();
  root.add(g);
  g.rotation.z = -0.42;
  const leather = mat('#8a5330'), dark = mat('#5e3418'), sole = mat('#2c2420'), lace = mat('#efe2c2'), patch = mat('#b8844f'), hole = mat('#1a110b');
  // el cuero: el perfil de la bota de lado (x = hacia la punta, y = arriba), hecho grueso y con los cantos redondos
  const W = 0.2, BV = 0.06; // grueso (sin el canto) y el canto: por fuera mide W + 2·BV
  const s = new THREE.Shape();
  s.moveTo(-0.34, 0.4);
  s.lineTo(-0.1, 0.42);
  s.quadraticCurveTo(-0.07, 0.2, -0.04, 0.0);
  s.quadraticCurveTo(0.06, -0.08, 0.22, -0.1);
  s.quadraticCurveTo(0.42, -0.12, 0.44, -0.22);
  s.lineTo(0.42, -0.28);
  s.lineTo(-0.32, -0.28);
  s.quadraticCurveTo(-0.39, -0.26, -0.38, -0.14);
  s.quadraticCurveTo(-0.35, 0.02, -0.37, 0.2);
  s.lineTo(-0.34, 0.4);
  add(g, slab(s, W, BV), leather);
  // la puntera, de un cuero más oscuro (un poco por fuera del resto)
  const toe = new THREE.Shape();
  toe.moveTo(0.2, -0.105); toe.quadraticCurveTo(0.42, -0.12, 0.44, -0.22); toe.lineTo(0.42, -0.28); toe.lineTo(0.2, -0.28);
  toe.quadraticCurveTo(0.16, -0.19, 0.2, -0.105);
  add(g, slab(toe, W + 0.012, BV), dark);
  // la suela y el tacón
  const so = new THREE.Shape();
  so.moveTo(-0.43, -0.34); so.lineTo(0.47, -0.34); so.quadraticCurveTo(0.52, -0.34, 0.51, -0.3); so.lineTo(0.47, -0.3); so.lineTo(-0.43, -0.3); so.lineTo(-0.43, -0.34);
  add(g, slab(so, W + 2 * BV - 0.02, 0.012), sole);
  add(g, new THREE.BoxGeometry(0.21, 0.08, W + 2 * BV - 0.04), sole, [-0.33, -0.38, 0]);
  // la boca: su borde enrollado (más oscuro) y lo de dentro, oscuro
  add(g, new THREE.TorusGeometry(1, 0.13, 8, 28), dark, [-0.22, 0.41, 0], [0.13, 0.13, 0.15], [Math.PI / 2, 0.08, 0]);
  add(g, new THREE.CircleGeometry(1, 24), hole, [-0.22, 0.416, 0], [0.12, 0.13, 1], [-Math.PI / 2, 0, -0.08]);
  // la lengüeta de atrás, para calzársela
  add(g, slab(rrect(-0.03, -0.05, 0.03, 0.05, 0.02), 0.03, 0.01), dark, [-0.39, 0.42, 0], undefined, [0, 0, 0.15]);
  // los cordones: en cruz por delante de la caña (de la boca al empeine), con sus ojales y el lazo arriba
  const front = (y: number) => -0.1 + ((0.42 - y) / 0.42) * 0.06 + BV + 0.004; // la cara de delante de la caña, a cada altura
  for (const y of [0.34, 0.25, 0.16, 0.07]) {
    const x = front(y);
    bar(g, [x, y - 0.035, -0.08], [x + 0.004, y + 0.035, 0.08], 0.011, lace);
    bar(g, [x, y - 0.035, 0.08], [x + 0.004, y + 0.035, -0.08], 0.011, lace);
    for (const z of [-0.095, 0.095]) for (const dy of [-0.035, 0.035]) add(g, new THREE.TorusGeometry(0.012, 0.005, 6, 10), hole, [x - 0.004, y + dy, z], undefined, [0, Math.PI / 2, 0]);
  }
  const bx = front(0.41);
  for (const z of [-1, 1]) add(g, new THREE.TorusGeometry(0.038, 0.01, 6, 16), lace, [bx + 0.01, 0.43, z * 0.04], undefined, [0, Math.PI / 2, z * 0.6]);
  for (const z of [-1, 1]) add(g, tube([[bx + 0.01, 0.42, z * 0.01], [bx + 0.03, 0.36, z * 0.05], [bx + 0.02, 0.3, z * 0.07]], 0.009, 8), lace);
  // un remiendo en el lado, con sus puntadas
  const pz = W / 2 + BV + 0.004;
  add(g, new THREE.BoxGeometry(0.13, 0.11, 0.01), patch, [-0.2, -0.04, pz], undefined, [0, 0, 0.1]);
  for (const [x, y, w, h] of [[-0.265, -0.04, 0.008, 0.035], [-0.135, -0.03, 0.008, 0.035], [-0.2, 0.015, 0.035, 0.008], [-0.2, -0.095, 0.035, 0.008]]) add(g, new THREE.BoxGeometry(w, h, 0.012), hole, [x, y, pz + 0.004], undefined, [0, 0, 0.1]);
  // cuelga del anzuelo: se balancea
  return { root, tail: null, anim: (t) => { g.rotation.z = -0.42 + Math.sin(t * 1.7) * 0.13; } };
}

const BUILD: Record<CatchId, () => CatchModel> = { goldfish, perch, crayfish, trout, koi, eel, axolotl, pike, sturgeon, wels, tire, pickaxe, d6, mask, whistle, hourglass, yarn, venom, boot };

/** Suelta lo que ocupa en la tarjeta gráfica un modelo que ya no se usa (los materiales de color, que se comparten, se quedan) */
export function disposeCatch(m: CatchModel) {
  const shared = new Set(mats.values());
  m.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    if (!shared.has(o.material)) (o.material as THREE.Material).dispose();
  });
}

/** El modelo de lo que se pesca, de 1 de largo en su lado más largo y centrado */
export function buildCatch(id: CatchId): CatchModel {
  const m = BUILD[id]();
  const box = new THREE.Box3().setFromObject(m.root), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const k = (m.fit ?? 1) / Math.max(size.x, size.y, size.z);
  const g = new THREE.Group();
  m.root.position.sub(c);
  g.add(m.root);
  g.scale.setScalar(k);
  const out = new THREE.Group();
  out.add(g);
  return { root: out, tail: m.tail, face: m.face, anim: m.anim, pose: m.pose };
}
