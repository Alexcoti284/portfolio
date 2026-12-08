// ─────────────────────────────────────────────────────────────
//  Lo que sale del agua, en 3D (modelos nuestros, hechos con piezas
//  sencillas): EN COLOR y con luz suave; cel.ts los pasa a puntos (dithering de
//  color, con la matriz de Bayer de la mascota) con su contorno.
//    Peces (y lo demás que pica en la playa): pez espada, tiburón martillo,
//    pez globo, rape abisal, raya, pulpo, cangrejo y el siluro (el favorito de
//    Alex: es de río, pero aparece mar adentro).
//    Tesoros (catalog.ts: qué cuenta cada uno de Alex): la rueda de Junkrat
//    (Overwatch), un pico de cubos (Minecraft), el D6 (The Binding of Isaac),
//    la máscara de piedra (JoJo's), un silbato de explorador (Made in Abyss),
//    un reloj de arena (Re:Zero), un ovillo, el veneno de Twitch (League of
//    Legends y las ratas) y una bota vieja.
//  Casi todos se mueven (anim): la cola de los peces, el pez globo se hincha,
//  la luz del rape late, el dado se tira, el veneno burbujea, a la máscara le
//  salen los pinchos, el reloj se da la vuelta, el pico pica…
//  Todos miden 1 en su lado más largo y van centrados en el origen. Los peces
//  miran hacia +x (la cabeza); lo que tiene cara (face) o se ve desde arriba
//  (la raya, el pulpo, el cangrejo), hacia la cámara (+z).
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

// ── Peces (y lo demás que pica en la playa, aunque no sea un pez) ──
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
  add(body, flat(o.dorsal), fins);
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
  return { root, body, tail, skinAt, band };
}
function fishEye(parent: THREE.Object3D, x: number, y: number, z: number, r: number, iris = '#e2bd52') {
  for (const s of [-1, 1]) {
    add(parent, new THREE.SphereGeometry(r, 14, 10), mat(iris), [x, y, s * z]);
    add(parent, new THREE.SphereGeometry(r * 0.62, 12, 8), mat('#15130f'), [x + r * 0.05, y, s * (z + r * 0.45)]);
    add(parent, new THREE.SphereGeometry(r * 0.24, 8, 6), mat('#ffffff'), [x + r * 0.28, y + r * 0.3, s * (z + r * 0.78)]);
  }
}

function swordfish(): CatchModel { // el pez espada: largo y azul (el lomo azul marino, los costados azul plata y la panza blanca), la espada larga y plana delante, la aleta de arriba alta como una vela (la sube y la baja), la cola en media luna y los ojos grandes
  const f = fish({
    prof: [[0.02, -0.5], [0.04, -0.42], [0.07, -0.3], [0.1, -0.14], [0.118, 0.02], [0.115, 0.16], [0.1, 0.28], [0.075, 0.38], [0.045, 0.46], [0.02, 0.5]],
    h: 1.2, w: 0.75, back: '#1d3a78', skin: '#6f8fc0', belly: '#e9eef3', fin: '#22346c', eye: [0.37, 0.03, 0.058, 0.034], iris: '#c3d6ee',
    dorsal: [[-0.36, 0.05], [-0.4, 0.1], [-0.42, 0.04]], // la segunda, pequeñita, junto a la cola (la vela va aparte)
    tail: [[0.02, 0.025], [-0.17, 0.27], [-0.12, 0.08], [-0.1, 0], [-0.12, -0.08], [-0.17, -0.27], [0.02, -0.025]],
    anal: [[-0.2, -0.08], [-0.3, -0.16], [-0.32, -0.07]],
    pectoral: [[0.27, -0.06], [0.04, -0.2], [0.18, -0.08]],
  });
  // la espada: larga, plana y un poco más oscura
  add(f.body, new THREE.ConeGeometry(0.034, 0.54, 12), mat('#3a4f86'), [0.75, 0.012, 0], [1, 1, 0.45], [0, 0, -Math.PI / 2]);
  // la vela: alta y con la punta hacia atrás
  const sail = new THREE.Group();
  sail.position.set(0.26, 0.1, 0);
  f.body.add(sail);
  add(sail, flat([[0, 0], [-0.07, 0.31], [-0.13, 0.33], [-0.12, 0.22], [-0.2, 0.08], [-0.26, 0]]), mat('#22346c'));
  f.band(-0.3, 0.3, 0.55, mat('#2a4a92')); // el lomo, más oscuro
  return { root: f.root, tail: f.tail, anim: (t) => { sail.scale.y = 0.75 + 0.25 * (0.5 + 0.5 * Math.sin(t * 2.2)); } };
}
function hammerhead(): CatchModel { // el tiburón martillo, visto desde arriba (así se ve su forma de T): el lomo gris, las aletas del pecho abiertas a los lados, la de arriba alta, la cola con el lóbulo de arriba largo y, delante, el martillo (ancho y plano) con un ojo en cada punta. Lo mueve de un lado a otro, buscando
  const f = fish({
    prof: [[0.02, -0.5], [0.04, -0.4], [0.07, -0.26], [0.105, -0.08], [0.12, 0.06], [0.11, 0.18], [0.085, 0.28], [0.06, 0.36], [0.045, 0.42], [0.035, 0.46]],
    h: 1, w: 1.05, back: '#56687a', skin: '#8d9ca8', belly: '#eef0ec', fin: '#4d5e6f', eye: [0.47, 0.0, 0.335, 0.001], iris: '#e0c35a',
    dorsal: [[0.17, 0.1], [0.07, 0.37], [0.02, 0.36], [0.0, 0.1]],
    tail: [[0.02, 0.025], [-0.25, 0.28], [-0.2, 0.1], [-0.1, -0.02], [-0.14, -0.13], [0.02, -0.03]],
    anal: [[-0.22, -0.06], [-0.27, -0.12], [-0.3, -0.05]],
  });
  // las aletas del pecho, planas hacia los lados (desde arriba se ven enteras)
  const finM = mat('#4d5e6f');
  for (const s of [-1, 1]) add(f.body, flat([[0.2, 0.06], [0.02, 0.3], [-0.04, 0.29], [0.06, 0.06]]), finM, [0, -0.03, 0], undefined, [s * Math.PI / 2, 0, 0]);
  // el martillo: de un lado a otro (en z), plano, con el borde de delante un poco ondulado
  const head = new THREE.Group();
  f.body.add(head);
  add(head, ball(), mat('#56687a'), [0.475, 0.006, 0], [0.062, 0.036, 0.38]);
  add(head, ball(), mat('#e7e9e4'), [0.475, -0.014, 0], [0.056, 0.024, 0.36]); // por debajo, claro
  add(head, new THREE.BoxGeometry(0.01, 0.01, 0.62), mat('#3b4855'), [0.43, 0.04, 0]);    // el borde de atrás del martillo
  fishEye(head, 0.475, 0.0, 0.375, 0.03, '#e0c35a');
  // las agallas: cinco rayitas a cada lado, detrás de la cabeza
  const gill = mat('#3b4855');
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) add(f.body, new THREE.BoxGeometry(0.007, 0.075, 0.006), gill, f.skinAt(0.33 - i * 0.026, -0.05, s), undefined, [0, 0, 0.18]);
  add(f.body, ball(), mat('#2b2f33'), [0.45, -0.045, 0], [0.03, 0.01, 0.06]); // la boca, por debajo
  f.body.rotation.x = Math.PI / 2; // el lomo, hacia la cámara
  f.root.rotation.z = 0.5;           // y nadando en diagonal, hacia arriba
  return { root: f.root, tail: f.tail, face: true, anim: (t) => { head.rotation.y = Math.sin(t * 2.6) * 0.12; } };
}
function puffer(): CatchModel { // un pez globo: una bola con pinchos que se hincha y se deshincha (los pinchos salen al hincharse), los ojos grandes y saltones, la boquita de pico, manchas oscuras en el lomo, la panza clara y las aletitas, que no paran
  const root = new THREE.Group(), body = new THREE.Group(), tail = new THREE.Group();
  root.add(body);
  // la bola, con el color en cada vértice: el lomo con manchas, los costados y la panza clara
  const geo = new THREE.SphereGeometry(0.3, 40, 28);
  const pos = geo.getAttribute('position'), col = new Float32Array(pos.count * 3), c = new THREE.Color(), v = new THREE.Vector3();
  const BACK = new THREE.Color('#c08a34'), SIDE = new THREE.Color('#e6c05a'), BELLY = new THREE.Color('#f7efdc'), SPOT = new THREE.Color('#5f3f1c');
  const rnd = seeded(5), dots = Array.from({ length: 16 }, () => new THREE.Vector3(rnd() * 1.6 - 1.1, rnd() * 0.9 + 0.15, rnd() * 2 - 1).normalize());
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize();
    c.copy(v.y > 0.3 ? BACK : v.y > -0.28 ? SIDE : BELLY);
    if (v.y > -0.15 && v.x < 0.6 && dots.some((d) => d.distanceTo(v) < 0.17)) c.copy(SPOT);
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  add(body, geo, painted(), [0, 0, 0], [1.1, 1, 0.95]);
  // los pinchos, repartidos por la bola (en la cara, no)
  const spikes: THREE.Mesh[] = [], spikeM = mat('#f0dca6'), N = 70;
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    const d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    if (d.x > 0.72) continue;
    const m = add(body, new THREE.ConeGeometry(0.017, 0.085, 6), spikeM);
    m.position.set(d.x * 0.335, d.y * 0.305, d.z * 0.29);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    spikes.push(m);
  }
  fishEye(body, 0.2, 0.11, 0.19, 0.072, '#86c9a3');
  // la boca: un piquito
  add(body, ball(), mat('#d88d6b'), [0.335, -0.045, 0], [0.04, 0.034, 0.05]);
  add(body, ball(), mat('#3a2415'), [0.37, -0.045, 0], [0.01, 0.02, 0.03]);
  // la cola, las pectorales y las dos de atrás (arriba y abajo)
  const finM = mat('#d6a447');
  tail.position.set(-0.32, 0, 0);
  add(tail, flat([[0, 0.02], [-0.12, 0.11], [-0.15, 0], [-0.12, -0.11], [0, -0.02]]), finM);
  body.add(tail);
  const pecs = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(0.1, -0.02, s * 0.27);
    body.add(g);
    add(g, flat([[0, 0.04], [-0.09, 0.08], [-0.11, -0.02], [0, -0.03]]), finM, [0, 0, 0], undefined, [0, s * 0.6, 0]);
    return g;
  });
  add(body, flat([[-0.17, 0.25], [-0.3, 0.3], [-0.28, 0.17]]), finM);
  add(body, flat([[-0.17, -0.25], [-0.3, -0.3], [-0.28, -0.17]]), finM);
  // se hincha (con t = 0, hinchado: el tamaño de la ficha se mide así) y se deshincha
  const anim = (t: number) => {
    const puff = easeIO(0.5 + 0.5 * Math.cos(t * 1.5));
    body.scale.setScalar(0.8 + 0.26 * puff);
    for (const m of spikes) m.scale.set(1, 0.2 + 0.95 * puff, 1);
    pecs.forEach((g, i) => { g.rotation.y = (i ? 1 : -1) * Math.sin(t * 16) * 0.5; });
  };
  anim(0);
  return { root, tail, anim };
}
function angler(): CatchModel { // el rape abisal: casi todo cabeza y boca (enorme, con la mandíbula de abajo hacia fuera y los dientes largos), los ojillos arriba, el cuerpo que se estrecha hasta la cola y, colgando de la frente, su caña con la lucecita (late y se mece)
  const f = fish({
    prof: [[0.02, -0.5], [0.05, -0.42], [0.09, -0.3], [0.14, -0.15], [0.2, 0.0], [0.25, 0.13], [0.27, 0.24], [0.25, 0.34], [0.2, 0.42], [0.1, 0.48], [0.02, 0.5]],
    h: 1, w: 0.85, back: '#3b2e4c', skin: '#614d74', belly: '#a8919f', fin: '#2f2540', eye: [0.33, 0.17, 0.15, 0.03], iris: '#eef5b8',
    dorsal: [[-0.05, 0.18], [-0.12, 0.27], [-0.25, 0.2], [-0.28, 0.1]],
    tail: [[0.02, 0.03], [-0.14, 0.15], [-0.19, 0.05], [-0.19, -0.05], [-0.14, -0.15], [0.02, -0.03]],
    anal: [[-0.1, -0.14], [-0.24, -0.2], [-0.27, -0.08]],
    pectoral: [[0.12, -0.1], [-0.02, -0.21], [0.04, -0.06]],
  });
  // la boca: un hueco oscuro enorme delante y la mandíbula de abajo, hacia fuera, con los dientes
  const tooth = mat('#f4f0e2');
  add(f.body, ball(), mat('#160e1b'), [0.43, -0.03, 0], [0.09, 0.13, 0.2]);
  add(f.body, ball(), mat('#614d74'), [0.45, -0.155, 0], [0.11, 0.045, 0.21]);
  for (let i = 0; i < 9; i++) {
    const z = -0.15 + (i / 8) * 0.3, x = 0.5 - Math.abs(z) * 0.45;
    add(f.body, new THREE.ConeGeometry(0.013, 0.075, 6), tooth, [x, 0.05, z], undefined, [Math.PI, 0, -0.15]);
    if (i % 2 === 0) add(f.body, new THREE.ConeGeometry(0.014, 0.09, 6), tooth, [x + 0.03, -0.11, z], undefined, [0, 0, -0.2]);
  }
  // la caña de la frente y la lucecita (un material propio: brilla)
  const lure = new THREE.Group();
  lure.position.set(0.3, 0.25, 0);
  f.body.add(lure);
  add(lure, tube([[0, 0, 0], [0.05, 0.15, 0], [0.17, 0.22, 0], [0.26, 0.15, 0]], 0.009, 16), mat('#2f2540'));
  const glow = new THREE.MeshLambertMaterial({ color: '#e4ff9e', emissive: new THREE.Color('#c6ff66'), emissiveIntensity: 0.8 });
  const bulb = add(lure, new THREE.SphereGeometry(0.046, 14, 10), glow, [0.265, 0.11, 0]);
  return {
    root: f.root, tail: f.tail,
    anim: (t) => {
      lure.rotation.z = Math.sin(t * 1.8) * 0.12;
      const b = 0.5 + 0.5 * Math.sin(t * 4);
      glow.emissiveIntensity = 0.5 + 0.7 * b;
      bulb.scale.setScalar(0.9 + 0.18 * b);
    },
  };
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
function ray(): CatchModel { // raya de clavos, vista desde arriba: el rombo con las alas redondeadas (las mueve, como al nadar), marrón con pintas claras y oscuras, los ojos con los espiráculos detrás, los clavos por el medio y la cola larga
  const root = new THREE.Group();
  const skin = mat('#8b6945'), mid = mat('#7a5a3b'), light = mat('#dcc193'), dark = mat('#4b3724'), thorn = mat('#efe3c6');
  // un ala, la de la derecha (la otra, en espejo): del morro a la punta (el borde de delante, un poco cóncavo), la punta
  // redonda, el borde de atrás y la aletita de abajo, junto a la cola
  const s = new THREE.Shape();
  s.moveTo(0, 0.42);
  s.quadraticCurveTo(0.2, 0.2, 0.44, 0.07);
  s.quadraticCurveTo(0.53, 0.02, 0.45, -0.05);
  s.quadraticCurveTo(0.26, -0.18, 0.12, -0.29);
  s.quadraticCurveTo(0.16, -0.36, 0.1, -0.4);
  s.quadraticCurveTo(0.05, -0.42, 0, -0.34);
  s.lineTo(0, 0.42);
  const wingGeo = slab(s, 0.03, 0.012);
  const rnd = seeded(11);
  const inWing = (x: number, y: number) => x > 0.07 && x < 0.42 && y < 0.38 - 0.78 * x && y > -0.26 + (x - 0.12) * 0.7;
  const wings = [1, -1].map((side) => {
    const g = new THREE.Group(), inner = new THREE.Group();
    inner.scale.x = side;
    g.add(inner); root.add(g);
    add(inner, wingGeo, skin);
    for (let n = 0; n < 14;) { // las pintas: claras y, alguna, oscura
      const x = rnd() * 0.45, y = -0.3 + rnd() * 0.7;
      if (!inWing(x, y)) continue;
      add(inner, new THREE.CircleGeometry(0.012 + rnd() * 0.016, 10), n % 4 === 3 ? dark : light, [x, y, 0.029]);
      n++;
    }
    return g;
  });
  // el cuerpo, en medio, un poco abultado: los ojos (arriba), los espiráculos y los clavos
  add(root, ball(), mid, [0, 0, 0.012], [0.12, 0.3, 0.04]);
  for (const sd of [-1, 1]) {
    add(root, new THREE.SphereGeometry(0.03, 12, 8), mat('#cdb98a'), [sd * 0.055, 0.2, 0.035]);
    add(root, new THREE.SphereGeometry(0.017, 10, 8), mat('#17120d'), [sd * 0.058, 0.206, 0.058]);
    add(root, ball(), dark, [sd * 0.062, 0.135, 0.04], [0.022, 0.013, 0.008]);
  }
  for (const y of [0.08, 0, -0.08, -0.16, -0.24]) add(root, new THREE.ConeGeometry(0.012, 0.035, 6), thorn, [0, y, 0.06], undefined, [Math.PI / 2, 0, 0]);
  // la cola: larga, en dos trozos (se mueve), con clavos
  const t1 = new THREE.Group(), t2 = new THREE.Group();
  t1.position.set(0, -0.32, 0.01); root.add(t1);
  add(t1, new THREE.CylinderGeometry(0.026, 0.018, 0.26, 10), skin, [0, -0.13, 0]);
  for (const y of [-0.06, -0.13, -0.2]) add(t1, new THREE.ConeGeometry(0.009, 0.026, 6), thorn, [0, y, 0.025], undefined, [Math.PI / 2, 0, 0]);
  t2.position.set(0, -0.26, 0); t1.add(t2);
  add(t2, new THREE.CylinderGeometry(0.018, 0.005, 0.24, 8), skin, [0, -0.12, 0]);
  const pose = (t: number) => {
    const a = Math.sin(t * 2.4) * 0.2;
    wings[0].rotation.y = -a; wings[1].rotation.y = a; // las dos puntas a la vez, arriba y abajo
    t1.rotation.z = Math.sin(t * 2.4 - 0.7) * 0.16; t2.rotation.z = Math.sin(t * 2.4 - 1.5) * 0.3;
  };
  pose(0);
  return { root, tail: null, face: true, anim: pose };
}
/** Un tubo que se estrecha (r0 → r1) por unos puntos (en el plano x-y, sobre todo), con el color en cada vértice: por
 *  fuera, skin, y por la cara de dentro de la curva (la que mira hacia donde se enrosca, según side), inner (las
 *  ventosas del pulpo). update(pts) lo vuelve a doblar: los mismos vértices, así se puede mover en cada fotograma */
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
function octopus(): CatchModel { // un pulpo, de frente y con mucha cara (como los iconos de un bestiario): la cabeza (el manto) grande y redonda, con manchas; los ojos grandes, con la pupila en raya, su brillo y el párpado; y ocho brazos gruesos que se estrechan y se enroscan en la punta (por dentro, claros: las ventosas). Los brazos se mueven como una ola
  const root = new THREE.Group();
  const SKIN = '#e2583e', skin = mat(SKIN), dark = mat('#a63426'), PALE = '#f8d2bd';
  // el manto: grande, un poco echado hacia atrás, con manchas
  const mantle = add(root, ball(), skin, [0, 0.31, -0.07], [0.27, 0.3, 0.25], [-0.35, 0, 0]);
  for (const [x, y, z, s] of [[-0.5, 0.45, 0.74, 0.17], [0.45, 0.62, 0.64, 0.13], [0.08, 0.86, 0.5, 0.15], [-0.84, 0.12, 0.53, 0.12], [0.86, 0.22, 0.46, 0.14], [0.22, 0.38, 0.9, 0.09]] as [number, number, number, number][]) {
    const d = new THREE.Vector3(x, y, z).normalize();
    add(mantle, ball(), dark, [d.x, d.y, d.z], [s, s * 0.85, 0.07]);
  }
  // la cara: más ancha abajo, de donde salen los brazos
  add(root, ball(), skin, [0, 0.04, 0.02], [0.22, 0.14, 0.19]);
  for (const s of [-1, 1]) {
    add(root, new THREE.SphereGeometry(0.078, 18, 12), mat('#fcf2de'), [s * 0.1, 0.1, 0.15]);                // el ojo
    add(root, new THREE.BoxGeometry(0.07, 0.034, 0.02), mat('#1a1210'), [s * 0.1, 0.092, 0.224]);            // la pupila, en raya
    add(root, new THREE.SphereGeometry(0.015, 8, 6), mat('#ffffff'), [s * 0.1 + 0.022, 0.116, 0.228]);      // el brillo
    add(root, ball(), skin, [s * 0.1, 0.168, 0.135], [0.085, 0.034, 0.07], [0.3, 0, s * -0.18]);           // el párpado
  }
  add(root, tube([[0.17, -0.01, 0.1], [0.24, -0.03, 0.12], [0.285, 0.01, 0.14]], 0.022, 8), skin);           // el sifón
  // los brazos: cuatro a cada lado, abiertos en abanico hacia abajo y hacia fuera (unos delante y otros detrás);
  // se enroscan hacia arriba en la punta. Una ola los recorre
  const RINGS = 26, LEN = 0.44, arms: ((t: number) => void)[] = [];
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1, rank = i < 4 ? 3 - i : i - 4; // rank 0 = el de abajo del todo · 3 = el de más arriba
    const phi = -Math.PI / 2 + side * (0.16 + rank * 0.36);
    const z0 = rank % 2 ? -0.06 : 0.07, curl = 2.9 + ((i * 7) % 5) * 0.15;
    const tp = taper(RINGS, 10, 0.062, 0.011, SKIN, PALE, side);
    add(root, tp.geo, painted());
    const pts = Array.from({ length: RINGS }, () => new THREE.Vector3());
    // cada brazo, paso a paso: sale hacia fuera y, hacia la punta, gira cada vez más (se enrosca sobre sí mismo)
    const up = (t: number) => {
      const w = Math.sin(t * 2.1 + i * 0.9), ds = LEN / (RINGS - 1);
      let x = Math.cos(phi) * 0.1, y = -0.02 + Math.sin(phi) * 0.07;
      for (let k = 0; k < RINGS; k++) {
        const s = k / (RINGS - 1), h = phi + side * (curl * s ** 3 + 0.3 * w * s * s);
        pts[k].set(x, y, z0 + (rank % 2 ? -0.05 : 0.05) * s);
        x += Math.cos(h) * ds; y += Math.sin(h) * ds;
      }
      tp.update(pts);
    };
    up(0);
    arms.push(up);
  }
  return { root, tail: null, face: true, anim: (t) => arms.forEach((a) => a(t)) };
}
function crab(): CatchModel { // un cangrejo de las rocas de la playa (como el cranc pelut: rojizo, con la punta de las pinzas negra), visto desde arriba: el caparazón ancho con sus dientes en el borde, los ojos en sus palitos, las pinzas (las abre y las cierra) y cuatro patas a cada lado
  const root = new THREE.Group();
  const shell = mat('#c8563a'), rim = mat('#9f3f29'), leg = mat('#b84c31'), black = mat('#231511'), eye = mat('#120e0c'), speck = mat('#e39a73');
  // el caparazón: el contorno (con cuatro dientes a cada lado, delante), grueso y con el canto redondeado, y una cúpula encima
  const ell = (th: number, out = 0): [number, number] => [(0.34 + out) * Math.cos(th), 0.02 + (0.2 + out) * Math.sin(th)];
  const A0 = 1.22, A1 = 0.06, NT = 4, right: [number, number][] = [];
  for (let k = 0; k < NT; k++) {
    const a = A0 + ((A1 - A0) * k) / NT, b = A0 + ((A1 - A0) * (k + 1)) / NT;
    right.push(ell(a), ell(b + (a - b) * 0.25, 0.04));
  }
  right.push(ell(A1), [0.3, -0.07], [0.2, -0.17], [0.15, -0.2]);
  const outline: [number, number][] = [[0, 0.19], ...right, ...right.slice().reverse().map(([x, y]): [number, number] => [-x, y])];
  add(root, slab(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), 0.05, 0.018), shell);
  add(root, ball(), shell, [0, 0, 0.03], [0.26, 0.17, 0.045]);
  add(root, tube([[-0.1, 0.09, 0.07], [0, 0.05, 0.077], [0.1, 0.09, 0.07]], 0.006, 12), rim); // el surco
  const dome = (x: number, y: number) => 0.03 + 0.045 * Math.sqrt(Math.max(0, 1 - (x / 0.26) ** 2 - (y / 0.17) ** 2));
  for (const [x, y] of [[-0.14, 0.02], [0.12, -0.03], [-0.04, -0.09], [0.18, 0.08], [-0.2, 0.09], [0.04, 0.12]] as [number, number][]) add(root, ball(), speck, [x, y, Math.max(0.043, dome(x, y))], [0.014, 0.014, 0.006]);
  for (const s of [-1, 1]) { // los ojos, en sus palitos
    bar(root, [s * 0.05, 0.16, 0.05], [s * 0.068, 0.235, 0.07], 0.012, rim);
    add(root, new THREE.SphereGeometry(0.022, 10, 8), eye, [s * 0.07, 0.245, 0.075]);
  }
  // las pinzas: el brazo, la muñeca, la palma y los dos dedos (negros) hacia dentro; el de arriba se mueve
  const fingers: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    bar(root, [s * 0.2, 0.13, 0.02], [s * 0.33, 0.23, 0.03], 0.03, leg);
    bar(root, [s * 0.33, 0.23, 0.03], [s * 0.27, 0.33, 0.04], 0.034, leg);
    add(root, ball(), shell, [s * 0.2, 0.37, 0.045], [0.105, 0.062, 0.05], [0, 0, -s * 0.3]);
    bar(root, [s * 0.12, 0.37, 0.045], [s * 0.035, 0.395, 0.045], 0.017, black);
    const f = new THREE.Group();
    f.position.set(s * 0.13, 0.415, 0.05); root.add(f);
    bar(f, [0, 0, 0], [-s * 0.085, 0.012, 0], 0.016, black);
    fingers.push(f);
  }
  // cuatro patas a cada lado, hacia fuera (las de atrás, más hacia atrás), con la punta fina
  const legs: THREE.Group[] = [];
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const g = new THREE.Group(), back = k * 0.045;
    g.position.set(s * (0.27 - k * 0.03), 0.05 - k * 0.07, 0.01);
    root.add(g);
    const knee: V3 = [s * 0.13, 0.035 - back * 0.4, 0.025], foot: V3 = [s * 0.21, -0.06 - back, 0], tipP: V3 = [s * 0.235, -0.1 - back * 1.2, -0.01];
    bar(g, [0, 0, 0], knee, 0.021, leg);
    bar(g, knee, foot, 0.016, leg);
    bar(g, foot, tipP, 0.009, rim);
    legs.push(g);
  }
  const pose = (t: number) => {
    fingers.forEach((f, i) => { const s = i ? 1 : -1; f.rotation.z = -s * (0.06 + 0.42 * Math.abs(Math.sin(t * 2.6 + i * 1.4)) ** 3); });
    legs.forEach((g, i) => { g.rotation.z = Math.sin(t * 6 + i * 1.3) * 0.07; });
  };
  pose(0);
  return { root, tail: null, face: true, anim: pose };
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

const BUILD: Record<CatchId, () => CatchModel> = { swordfish, hammerhead, puffer, angler, ray, octopus, crab, wels, tire, pickaxe, d6, mask, whistle, hourglass, yarn, venom, boot };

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
