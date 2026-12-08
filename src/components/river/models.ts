// ─────────────────────────────────────────────────────────────
//  Lo que sale del agua, en 3D (modelos nuestros, hechos con piezas
//  sencillas): EN COLOR y con luz suave; cel.ts los pasa a puntos (dithering de
//  color, con la matriz de Bayer de la mascota) con su contorno.
//    Peces (y lo demás que pica en la playa): dorada, lubina, sargo, raya,
//    pulpo, cangrejo y el siluro (el favorito de Alex: es de río, pero aparece
//    mar adentro).
//    Tesoros (catalog.ts: qué cuenta cada uno de Alex): la rueda de Junkrat
//    (Overwatch), un pico de cubos (Minecraft), Brimstone (The Binding of
//    Isaac), la máscara de piedra (JoJo's), un silbato de explorador (Made in
//    Abyss), un reloj de arena (Re:Zero), un ovillo, un queso y una bota vieja.
//  Todos miden 1 en su lado más largo y van centrados en el origen. Los peces
//  miran hacia +x (la cabeza); lo que tiene cara (face) o se ve desde arriba
//  (la raya, el pulpo, el cangrejo), hacia la cámara (+z).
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
/** Pintas en la piel (pequeñas bolas medio metidas) */
function spots(f: ReturnType<typeof fish>, list: [number, number][], r: number, m: THREE.Material, stretch = 1) {
  for (const s of [-1, 1]) for (const [x, v] of list) add(f.body, new THREE.SphereGeometry(r, 8, 6), m, f.skinAt(x, v, s), [stretch, 1, 0.6]);
}

function bream(): CatchModel { // dorada: alta y plateada, la frente empinada, la "ceja" dorada de ojo a ojo, la mancha oscura de la agalla y la cola en horquilla
  const f = fish({
    prof: [[0.03, -0.5], [0.07, -0.42], [0.14, -0.3], [0.2, -0.15], [0.235, 0], [0.23, 0.12], [0.2, 0.24], [0.15, 0.34], [0.09, 0.43], [0.03, 0.5]],
    h: 1, w: 0.42, back: '#56646f', skin: '#b9c3c7', belly: '#eef0ec', fin: '#707c85', eye: [0.36, 0.05, 0.055, 0.032], iris: '#cfd5d8',
    dorsal: [[-0.32, 0.11], [0.2, 0.19], [0.12, 0.31], [-0.02, 0.33], [-0.18, 0.29], [-0.3, 0.2]],
    tail: [[0.02, 0.03], [-0.2, 0.19], [-0.13, 0], [-0.2, -0.19], [0.02, -0.03]],
    anal: [[-0.24, -0.13], [-0.04, -0.18], [-0.2, -0.27]],
    pectoral: [[0.22, -0.06], [0.06, -0.12], [0.12, -0.18]],
  });
  f.band(0.378, 0.43, 0.3, mat('#f2b22c'));             // la ceja dorada, por encima de la cabeza (de ahí su nombre)
  spots(f, [[0.2, 0.48]], 0.024, mat('#262b30'), 1.5);  // la mancha de la agalla, en el borde de arriba
  add(f.body, ball(), mat('#3c4248'), [0.49, -0.025, 0], [0.022, 0.012, 0.02]); // la boca, pequeña
  return { root: f.root, tail: f.tail };
}
function seabass(): CatchModel { // lubina: alargada y plateada, el lomo gris azulado, dos aletas arriba (la primera, de púas), la boca grande y la mancha de la agalla
  const f = fish({
    prof: [[0.02, -0.5], [0.05, -0.42], [0.09, -0.3], [0.13, -0.14], [0.15, 0.02], [0.145, 0.16], [0.125, 0.28], [0.095, 0.38], [0.06, 0.45], [0.02, 0.5]],
    h: 1, w: 0.55, back: '#3e4d5b', skin: '#a8b5be', belly: '#f1f3f1', fin: '#68767f', eye: [0.38, 0.045, 0.046, 0.026],
    dorsal: [[0.18, 0.12], [0.15, 0.24], [0.11, 0.19], [0.07, 0.25], [0.03, 0.19], [-0.01, 0.23], [-0.05, 0.12]],
    tail: [[0.02, 0.025], [-0.17, 0.16], [-0.11, 0], [-0.17, -0.16], [0.02, -0.025]],
    anal: [[-0.18, -0.1], [-0.06, -0.12], [-0.15, -0.2]],
    pectoral: [[0.24, -0.06], [0.1, -0.08], [0.14, -0.14]],
  });
  add(f.body, flat([[-0.1, 0.11], [-0.32, 0.07], [-0.28, 0.17], [-0.13, 0.2]]), mat('#68767f')); // la segunda aleta de arriba, la blanda
  spots(f, [[0.3, 0.38]], 0.018, mat('#27313a'), 1.4);                                        // la mancha de la agalla
  add(f.body, ball(), mat('#2c3238'), [0.465, -0.035, 0], [0.05, 0.011, 0.038]);               // la boca, grande
  return { root: f.root, tail: f.tail };
}
function sargo(): CatchModel { // sargo: ovalado y plateado, con rayas negras de arriba abajo (unas más anchas que otras), la mancha negra en la base de la cola
  const f = fish({
    prof: [[0.03, -0.5], [0.07, -0.42], [0.13, -0.3], [0.19, -0.14], [0.215, 0.02], [0.205, 0.16], [0.17, 0.28], [0.12, 0.38], [0.07, 0.45], [0.025, 0.5]],
    h: 1, w: 0.42, back: '#6e7981', skin: '#c7ced1', belly: '#f2f3f0', fin: '#7f8a90', eye: [0.37, 0.05, 0.048, 0.03],
    dorsal: [[-0.32, 0.1], [0.18, 0.16], [0.1, 0.28], [-0.05, 0.3], [-0.2, 0.27], [-0.3, 0.18]],
    tail: [[0.02, 0.03], [-0.19, 0.18], [-0.12, 0], [-0.19, -0.18], [0.02, -0.03]],
    anal: [[-0.22, -0.13], [-0.04, -0.17], [-0.18, -0.25]],
    pectoral: [[0.22, -0.06], [0.07, -0.11], [0.12, -0.18]],
  });
  const stripe = mat('#353d43');
  for (const [x, w] of [[0.25, 0.022], [0.15, 0.036], [0.04, 0.022], [-0.07, 0.036], [-0.18, 0.022], [-0.28, 0.03]] as [number, number][]) f.band(x - w / 2, x + w / 2, -0.35, stripe);
  f.band(-0.45, -0.39, -1, stripe); // la mancha de la cola: una silla negra que da la vuelta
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
function octopus(): CatchModel { // un pulpo, de frente: la cabeza (el manto) con sus manchas, los ojos grandes con la pupila en raya y ocho brazos que se enroscan en la punta, con sus ventosas (se mueven como una ola)
  const root = new THREE.Group();
  const skin = mat('#c9664b'), dark = mat('#984130'), pale = mat('#f2cfb9');
  const mantle = add(root, ball(), skin, [0, 0.27, -0.05], [0.2, 0.25, 0.19], [-0.3, 0, 0]);
  for (const [x, y, z] of [[-0.45, 0.35, 0.82], [0.5, 0.1, 0.86], [0.05, 0.62, 0.78], [-0.75, -0.1, 0.65], [0.78, 0.45, 0.45], [0.2, 0.3, 0.93]] as V3[]) {
    const d = new THREE.Vector3(x, y, z).normalize(); // en la piel del manto (sus medidas: las del manto)
    add(mantle, ball(), dark, [d.x, d.y, d.z], [0.13, 0.11, 0.08]);
  }
  add(root, ball(), skin, [0, 0.06, 0.03], [0.17, 0.12, 0.15]); // la cara
  for (const s of [-1, 1]) {
    add(root, ball(), skin, [s * 0.085, 0.14, 0.12], [0.065, 0.035, 0.045]);                       // el párpado
    add(root, new THREE.SphereGeometry(0.048, 14, 10), mat('#f1e3c2'), [s * 0.085, 0.1, 0.13]);     // el ojo
    add(root, new THREE.BoxGeometry(0.056, 0.016, 0.01), mat('#16110e'), [s * 0.085, 0.098, 0.177]); // la pupila, en raya
  }
  // los brazos: abiertos en abanico hacia abajo, unos delante y otros detrás; cada uno, en trozos (para enroscarlo)
  const N = 7, SEG = 0.058, arms: { segs: THREE.Group[]; side: number }[] = [];
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (i - 3.5) * 0.36, side = Math.cos(a) >= 0 ? 1 : -1;
    const base = new THREE.Group();
    base.position.set(Math.cos(a) * 0.1, Math.sin(a) * 0.04, i % 2 ? 0.06 : -0.02);
    base.rotation.z = a + Math.PI / 2;
    root.add(base);
    const segs: THREE.Group[] = [];
    let parent: THREE.Object3D = base;
    for (let j = 0; j < N; j++) {
      const k = j / (N - 1), r = 0.042 + (0.012 - 0.042) * k;
      const sg = new THREE.Group();
      if (j) sg.position.y = -SEG;
      parent.add(sg);
      add(sg, new THREE.CapsuleGeometry(r, SEG, 4, 10), skin, [0, -SEG / 2, 0]);
      if (j) add(sg, new THREE.SphereGeometry(r * 0.5, 8, 6), pale, [side * r * 0.6, -SEG / 2, r * 0.65]); // la ventosa, por dentro de la curva
      segs.push(sg);
      parent = sg;
    }
    arms.push({ segs, side });
  }
  // se enroscan hacia fuera y hacia arriba, más en la punta; una ola los recorre
  const pose = (t: number) => arms.forEach(({ segs, side }, i) => segs.forEach((sg, j) => {
    const k = j / (N - 1);
    sg.rotation.z = side * (0.04 + 0.62 * k ** 3 + Math.sin(t * 2.2 + i * 0.8 - j * 0.6) * 0.14 * k);
  }));
  pose(0);
  return { root, tail: null, face: true, anim: pose };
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
function mask(): CatchModel { // la máscara de piedra (JoJo's), como la del anime y las réplicas: un óvalo alto de piedra clara agrietada; la cresta que baja por el medio de la frente (con su agujero arriba y un botón redondo) y se abre en las cejas, en V; el bloque con la espiral cuadrada arriba a un lado; los ojos abiertos, rasgados y huecos; la nariz larga y recta con la punta ancha; los labios gruesos, entreabiertos, con dos colmillos, y grietas por todas partes
  const root = new THREE.Group();
  const stone = mat('#dcd8cf'), groove = mat('#9d988d'), hole = mat('#121110'), fang = mat('#f4f0e6'), crack = mat('#6f6b63');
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
  // la cresta: de arriba del todo (con su agujero) hasta el entrecejo, a trozos, con un botón redondo en medio
  add(root, tube([at(0, 0.49, -0.01), at(0, 0.42, 0.028), at(0, 0.33, 0.03), at(0, 0.27, 0.03)], 0.048, 20), stone);
  add(root, new THREE.CylinderGeometry(0.022, 0.022, 0.03, 14), hole, at(0, 0.485, 0.012), undefined, [-0.35, 0, 0]);
  for (const y of [0.42, 0.34]) add(root, new THREE.TorusGeometry(0.049, 0.006, 6, 20), groove, at(0, y, 0.02), undefined, [Math.PI / 2 - 0.25, 0, 0]);
  add(root, ball(), stone, at(0, 0.2, 0.03), [0.062, 0.075, 0.045]);
  add(root, new THREE.TorusGeometry(0.064, 0.006, 6, 24), groove, at(0, 0.2, 0.045), [1, 1.18, 1]);
  add(root, tube([at(0, 0.14, 0.02), at(0, 0.1, 0.024), at(0, 0.065, 0.02)], 0.04, 10), stone);
  for (const s of [-1, 1]) {
    // las cejas: desde el entrecejo, hacia fuera y hacia arriba (en V, con el ceño fruncido)
    bar(root, at(s * 0.03, 0.06, 0.028), at(s * 0.235, 0.13, 0.012), 0.026, stone);
    // los ojos: rasgados (la punta de fuera, más arriba), abiertos y huecos, con su párpado de arriba anguloso
    add(root, ball(), hole, at(s * 0.135, 0.005, -0.012), [0.1, 0.036, 0.03], [0, 0, s * 0.22]);
    bar(root, at(s * 0.045, 0.02, 0.012), at(s * 0.225, 0.06, 0.008), 0.015, stone);
    bar(root, at(s * 0.055, -0.024, 0.008), at(s * 0.22, 0.0, 0.006), 0.009, stone);
    // la arruga de la nariz a la boca
    add(root, tube([at(s * 0.065, -0.16, 0.006), at(s * 0.1, -0.22, 0.004), at(s * 0.11, -0.29, 0.004)], 0.006, 10), groove);
  }
  // la nariz: larga y recta, y abajo la punta ancha (un trapecio) con las aletas y los agujeros
  bar(root, at(0, 0.035, 0.022), at(0, -0.12, 0.05), 0.03, stone);
  add(root, new THREE.CylinderGeometry(0.045, 0.072, 0.06, 4, 1), stone, at(0, -0.16, 0.035), [1, 1, 0.65], [0, Math.PI / 4, 0]);
  for (const s of [-1, 1]) {
    add(root, ball(), stone, at(s * 0.055, -0.175, 0.01), [0.028, 0.022, 0.03]);
    add(root, ball(), hole, at(s * 0.024, -0.19, 0.035), [0.014, 0.007, 0.012]);
  }
  // la boca: labios gruesos y entreabiertos (el de arriba con su pico en medio) y dos colmillos que bajan por delante
  add(root, ball(), hole, at(0, -0.29, -0.004), [0.092, 0.019, 0.03]);
  for (const s of [-1, 1]) add(root, ball(), stone, at(s * 0.045, -0.265, 0.008), [0.064, 0.024, 0.032], [0, 0, s * -0.12]);
  add(root, ball(), stone, at(0, -0.326, 0.006), [0.085, 0.034, 0.036]);
  for (const s of [-1, 1]) add(root, new THREE.ConeGeometry(0.018, 0.085, 10), fang, at(s * 0.062, -0.312, 0.034), undefined, [Math.PI, 0, s * -0.1]);
  // el bloque con la espiral cuadrada (arriba, al lado izquierdo de la cara)
  const blk = new THREE.Group();
  blk.position.set(...at(-0.155, 0.34, 0.012));
  blk.rotation.set(-0.45, -0.42, 0.3);
  root.add(blk);
  add(blk, slab(rrect(-0.065, -0.06, 0.065, 0.06, 0.018), 0.05, 0.01), stone);
  const sp: [number, number][] = [[-0.045, 0.045], [0.045, 0.045], [0.045, -0.045], [-0.03, -0.045], [-0.03, 0.028], [0.028, 0.028], [0.028, -0.024], [-0.012, -0.024], [-0.012, 0.01], [0.01, 0.01]];
  for (let i = 1; i < sp.length; i++) bar(blk, [sp[i - 1][0], sp[i - 1][1], 0.036], [sp[i][0], sp[i][1], 0.036], 0.006, groove);
  // las grietas: unas cuantas a mano y muchas finas al azar (siempre las mismas)
  const cracks: [number, number][][] = [
    [[-0.27, 0.2], [-0.22, 0.13], [-0.25, 0.04], [-0.19, -0.06]],
    [[0.2, 0.25], [0.15, 0.2], [0.22, 0.14], [0.18, 0.08]],
    [[0.25, -0.14], [0.21, -0.22], [0.23, -0.3], [0.17, -0.37]],
    [[-0.08, 0.45], [-0.12, 0.38], [-0.08, 0.3], [-0.11, 0.24]],
    [[-0.14, -0.38], [-0.07, -0.43], [0.0, -0.41], [0.06, -0.45]],
    [[-0.26, -0.12], [-0.2, -0.2], [-0.22, -0.28]],
    [[0.08, 0.42], [0.12, 0.36], [0.1, 0.28]],
    [[-0.05, -0.1], [-0.09, -0.15]],
  ];
  const rnd = seeded(11);
  for (let i = 0; i < 16; i++) {
    let x = (rnd() - 0.5) * 0.5, y = (rnd() - 0.5) * 0.86;
    const path: [number, number][] = [[x, y]];
    for (let j = 0; j < 3; j++) { x += (rnd() - 0.5) * 0.09; y += (rnd() - 0.5) * 0.09; path.push([x, y]); }
    cracks.push(path);
  }
  for (const c of cracks) {
    const pts = c.filter(([x, y]) => (x / (A * k(y))) ** 2 + (y / B) ** 2 < 0.9);
    if (pts.length > 1) add(root, tube(pts.map(([x, y]) => at(x, y, 0.003)), 0.0045, 14), crack);
  }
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
  return { root, tail: null };
}

const BUILD: Record<CatchId, () => CatchModel> = { bream, seabass, sargo, ray, octopus, crab, wels, tire, pickaxe, brimstone, mask, whistle, hourglass, yarn, cheese, boot };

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
  const k = 1 / Math.max(size.x, size.y, size.z);
  const g = new THREE.Group();
  m.root.position.sub(c);
  g.add(m.root);
  g.scale.setScalar(k);
  const out = new THREE.Group();
  out.add(g);
  return { root: out, tail: m.tail, face: m.face, anim: m.anim };
}
