// ─────────────────────────────────────────────────────────────
//  El muñeco en 3D (solo la forma: la animación está en Mascot.ts).
//
//  Tipo Mii, como el personaje de sebg.ch: cabeza casi redonda, ojos
//  ovalados con brillo un pelín por debajo del centro, cejas cortas, barba
//  fina que sale de la cara (con piel alrededor de la boca), cuello alto
//  de sudadera, cuerpo en cúpula de hombros redondos y manos de guante
//  blanco (con su puño). El pelo es el de Alex: "messy middle part"
//  (raya en medio, cortinillas a los lados de la frente, volumen arriba y
//  mechones sueltos), y las patillas unen la barba con el pelo.
//  La ropa (corbata, auriculares, gorro y las gafas de la 404) está en outfit.ts.
//
//  Los rasgos (ojos, cejas, nariz, boca, orejas) se colocan sobre la
//  superficie real de la cabeza: se "dispara" un rayo contra ella y se
//  pegan en el punto donde choca, mirando hacia fuera.
//
//  Materiales físicos (MeshStandardMaterial) y la misma luz en todas partes
//  (addLights): de ahí salen los tonos que luego convierte en puntos dither.ts.
//
//  Coordenadas: el origen es la base del cuello; la cabeza mide 1 de radio.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AJUSTES as A, COLORES as C } from './look';
import { buildOutfit, type Outfit } from './outfit';

/** centro de la cabeza: hombros + cuello + barbilla */
/** Tamaño de las manos respecto al brazo (las cartas que sujeta lo compensan: Mascot.ts) */
export const HAND_SCALE = A.cuerpo.mano;
export const HEAD_Y = 0.02 + A.cuerpo.cuello + A.cabeza.barbilla * A.cabeza.alto;

/** La luz de la mascota (y de su ropa cuando sale volando): principal desde arriba a la izquierda,
 *  un contraluz desde detrás a la derecha que dibuja el borde y una luz de ambiente cielo/suelo */
export function addLights(scene: THREE.Scene) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x5a5a5a, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(-3, 4, 5);
  const back = new THREE.DirectionalLight(0xffffff, 2.2);
  back.position.set(5, 1.5, -4);
  scene.add(key, back);
}

/** Aspereza de cada material (más = luz más repartida, sin brillo) */
export const ROUGH = { piel: 0.55, pelo: 0.6, tela: 0.85, guante: 0.5, oscuro: 0.4 };

export interface ArmRig {
  d: 1 | -1;                 // 1 = brazo de la derecha de la pantalla · -1 = de la izquierda
  shoulder: THREE.Group; elbow: THREE.Group; wrist: THREE.Group; hand: THREE.Group;
  fingers: THREE.Group[]; index: THREE.Group; middle: THREE.Group; thumb: THREE.Group;
  glove: THREE.Group;        // guante de boxeo (truco)
}
export interface EyeRig { d: 1 | -1; oval: THREE.Group; happy: THREE.Mesh; closed: THREE.Mesh; spiral: THREE.Mesh }
export interface BrowRig { d: 1 | -1; bar: THREE.Mesh }
export interface Rig {
  root: THREE.Group;         // todo el muñeco (se mueve, salta, gira…)
  body: THREE.Group;         // cuerpo y brazos (se gira hacia el contenido)
  head: THREE.Group;
  eyes: EyeRig[];
  brows: BrowRig[];
  nose: THREE.Mesh;
  mouth: { group: THREE.Group; smile: THREE.Group; o: THREE.Mesh; closed: THREE.Mesh; flat: THREE.Mesh };
  arms: { R: ArmRig; L: ArmRig };
  outfit: Outfit;            // la ropa de cada sección (se pone y se quita con wear en Mascot.ts)
  hair: THREE.Group;         // los mechones, con el punto de giro sobre las orejas (el gorro los aplasta un poco)
}

type V3 = [number, number, number];
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const HAIR_PIVOT = 0.25; // altura (en la cabeza) desde la que se aplasta el pelo: más o menos encima de las orejas
const sm = (v: number, a: number, b: number) => { const k = clamp01((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export function buildModel(): Rig {
  // ── Ayudantes ──
  const mats = new Map<string, THREE.Material>();
  const mat = (hex: string, flat = false, rough = ROUGH.piel) => {
    const key = hex + (flat ? '!' : rough);
    if (!mats.has(key)) mats.set(key, flat ? new THREE.MeshBasicMaterial({ color: hex }) : new THREE.MeshStandardMaterial({ color: hex, roughness: rough }));
    return mats.get(key)!;
  };
  const add = <T extends THREE.Object3D>(parent: THREE.Object3D, obj: T, p: V3 = [0, 0, 0], s: V3 = [1, 1, 1], r: V3 = [0, 0, 0]) => {
    obj.position.set(...p); obj.scale.set(...s); obj.rotation.set(...r);
    parent.add(obj);
    return obj;
  };
  const mesh = (parent: THREE.Object3D, geo: THREE.BufferGeometry, hex: string, p?: V3, s?: V3, r?: V3, flat = false, rough?: number) =>
    add(parent, new THREE.Mesh(geo, mat(hex, flat, rough)), p, s, r);
  const group = (parent: THREE.Object3D, p?: V3) => add(parent, new THREE.Group(), p);
  const sphere = (r: number, w = 24, h = 18) => new THREE.SphereGeometry(r, w, h);
  const capsule = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 6, 14);
  const ink = (parent: THREE.Object3D, geo: THREE.BufferGeometry, p?: V3, s?: V3, r?: V3) => mesh(parent, geo, '#000000', p, s, r, true);

  const root = new THREE.Group();
  const body = group(root);
  const head = group(root, [0, HEAD_Y, 0.04]);

  // ── Cabeza: una bola un pelín ovalada (con "cuadrada" > 2, la mandíbula se ensancha abajo).
  //    surface(v) da el punto de la cabeza en la dirección v (unitaria) y normalAt(v) hacia dónde
  //    mira la piel ahí: con ellas se hace la malla y se peinan los mechones. ──
  const HC = A.cabeza;
  const nTop = lerp(2, HC.cuadrada, 0.45);
  const square = clamp01((HC.cuadrada - 2) / 0.25);
  const surface = (v: THREE.Vector3, out = new THREE.Vector3()) => {
    const n = lerp(nTop, HC.cuadrada, sm(-v.y, -0.25, 0.25)); // de redonda a cuadrada sin escalón
    const r = (Math.abs(v.x) ** n + Math.abs(v.y) ** n + Math.abs(v.z) ** n) ** (-1 / n);
    const jaw = 1 + 0.04 * square * clamp01(-v.y * 1.6);
    return out.set(v.x * r * HC.ancho * jaw, v.y * r * (v.y > 0 ? 1 : HC.barbilla) * HC.alto, v.z * r * HC.fondo);
  };
  const normalAt = (() => {
    const t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), q = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
    const diff = (v: THREE.Vector3, t: THREE.Vector3) =>
      surface(q.copy(v).addScaledVector(t, 0.003).normalize()).sub(surface(q.copy(v).addScaledVector(t, -0.003).normalize()));
    return (v: THREE.Vector3) => {
      t1.crossVectors(v, Math.abs(v.y) < 0.9 ? Y : X).normalize();
      t2.crossVectors(v, t1);
      const n = new THREE.Vector3().crossVectors(diff(v, t1), diff(v, t2)).normalize();
      return n.dot(v) < 0 ? n.negate() : n;
    };
  })();

  let headGeo: THREE.BufferGeometry = new THREE.SphereGeometry(1, 96, 72);
  headGeo.deleteAttribute('normal');
  headGeo.deleteAttribute('uv');
  headGeo = mergeVertices(headGeo); // sin costura: la luz no marca una raya en un lado
  {
    const p = headGeo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      surface(v.fromBufferAttribute(p, i).normalize(), v);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    headGeo.computeVertexNormals();
  }
  mesh(head, headGeo, HC.piel);

  // Para pegar cosas en la cara: un rayo desde delante (o desde un lado) contra la cabeza
  const probe = new THREE.Mesh(headGeo);
  const ray = new THREE.Raycaster();
  const Z = new THREE.Vector3(0, 0, 1);
  const hitHead = (from: THREE.Vector3, dir: THREE.Vector3) => {
    ray.set(from, dir);
    const h = ray.intersectObject(probe)[0];
    return { p: h.point.clone(), n: h.face!.normal.clone() };
  };
  /** Pone obj sobre la cara en (x, y), mirando hacia fuera, separado "out" de la piel */
  const onFace = <T extends THREE.Object3D>(obj: T, x: number, y: number, out = 0.012) => {
    const { p, n } = hitHead(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1));
    obj.position.copy(p).addScaledVector(n, out);
    obj.quaternion.setFromUnitVectors(Z, n);
    head.add(obj);
    return obj;
  };

  // ── Capas pegadas a la cabeza (barba y base del pelo): la misma malla, empujada hacia fuera ──
  // weight(p) → 0…1 (dónde hay capa) · lift(p, w) → cuánto sobresale · color opcional por vértice
  const layer = (weight: (p: THREE.Vector3) => number, lift: (p: THREE.Vector3, w: number) => number, color: string | ((w: number) => THREE.Color), rough = ROUGH.pelo) => {
    const pos = headGeo.attributes.position, nor = headGeo.attributes.normal, idx = headGeo.index!;
    const w = new Float32Array(pos.count), out = new Float32Array(pos.count * 3), col = new Float32Array(pos.count * 3);
    const p = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i); n.fromBufferAttribute(nor, i);
      w[i] = weight(p);
      p.addScaledVector(n, 0.004 + lift(p, w[i])); // 0.004: sin parpadeo contra la piel
      out.set([p.x, p.y, p.z], i * 3);
      if (typeof color !== 'string') { const c = color(w[i]); col.set([c.r, c.g, c.b], i * 3); }
    }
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
    const m = new THREE.Mesh(g, typeof color === 'string' ? mat(color, false, rough) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough }));
    head.add(m);
    return m;
  };

  // Dónde empieza el pelo (la base oscura, debajo de los mechones): la frente en V desde la raya,
  // por encima de las orejas (SIDE_Y, donde llega la patilla) y por detrás hasta la nuca.
  const H = A.pelo, B = A.barba;
  const SIDE_Y = H.lados, NAPE_Y = -0.6;
  const hairline = (p: THREE.Vector3) => {
    const r = Math.hypot(p.x, p.z) || 1, front = p.z / r; // 1 = delante · 0 = lado · -1 = detrás
    const fore = H.frente - 0.22 * sm(Math.abs(p.x - H.raya), 0.05, 0.6);
    return front >= 0 ? lerp(SIDE_Y, fore, sm(front, 0.15, 0.85)) : lerp(SIDE_Y, NAPE_Y, sm(-front, 0.22, 0.75));
  };

  // ── Barba: de patilla a patilla por la mandíbula, solo por delante de las orejas (nunca en la nuca),
  //    con el borde fundido con la mejilla. Puede dejar piel
  //    alrededor de la boca ("hueco" en look.ts; 0 = sin hueco). Sale un poco de la cara (algo
  //    más en la barbilla). Las patillas suben por delante de la oreja hasta el pelo, un poco
  //    más claras y más cortas arriba (degradado). ──
  const burnTop = SIDE_Y + 0.16; // la patilla se mete por debajo del pelo: sin hueco entre los dos
  const beardWeight = (p: THREE.Vector3) => {
    const ax = Math.abs(p.x) / HC.ancho;
    const front = sm(p.z, B.final - 0.1, B.final + 0.12);
    const top = lerp(B.inicio, B.patillas, sm(ax, 0.45, 0.95));
    const inside = B.suave > 0 ? sm(top - p.y, -0.02, B.suave) : top > p.y ? 1 : 0;
    const hole = B.hueco.ancho > 0 ? 1 - sm(Math.hypot(p.x / B.hueco.ancho, (p.y - B.hueco.y) / B.hueco.alto), 0.85, 1.12) : 0;
    let w = inside * front * (1 - hole);
    if (B.conectar) {
      const strip = sm(ax, 0.84, 0.93) * front * (1 - sm(p.z, 0.32, 0.44)) * (1 - sm(p.y, burnTop - 0.05, burnTop));
      w = Math.max(w, strip * (1 - B.degradado * sm(p.y, B.patillas, SIDE_Y)));
    }
    return w;
  };
  const beardLift = (p: THREE.Vector3, w: number) => {
    const short = B.conectar ? 1 - 0.7 * sm(p.y, B.patillas - 0.1, SIDE_Y) : 1;
    return w * short * B.volumen * (1 + 0.6 * clamp01((-p.y - 0.4) / 0.4)); // algo más en la barbilla
  };
  {
    const skin = new THREE.Color(HC.piel), beard = new THREE.Color(B.color);
    layer(beardWeight, beardLift, (w) => skin.clone().lerp(beard, w));
  }
  // Pelillos (como césped muy corto, pedido por Alex): conos finos por toda la barba que salen un poco de la cara,
  // inclinados hacia abajo y cada uno a su aire. Dan textura a los puntos y rompen el borde liso (la mandíbula, las
  // patillas). Más cortos y menos en el borde y junto a la boca. Siempre los mismos (azar con semilla)
  if (B.cesped > 0) {
    let seed = 7;
    const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let r = Math.imul(seed ^ (seed >>> 15), 1 | seed); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
    const pos = headGeo.attributes.position, nor = headGeo.attributes.normal, idx = headGeo.index!;
    const pa = new THREE.Vector3(), pb = new THREE.Vector3(), pc = new THREE.Vector3();
    const na = new THREE.Vector3(), nb = new THREE.Vector3(), nc = new THREE.Vector3();
    const p = new THREE.Vector3(), n = new THREE.Vector3(), dir = new THREE.Vector3(), tan = new THREE.Vector3(), jit = new THREE.Vector3();
    const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    const tufts: THREE.Matrix4[] = [];
    for (let t = 0; t < idx.count; t += 3) {
      pa.fromBufferAttribute(pos, idx.getX(t)); pb.fromBufferAttribute(pos, idx.getX(t + 1)); pc.fromBufferAttribute(pos, idx.getX(t + 2));
      p.copy(pa).add(pb).add(pc).divideScalar(3);
      if (beardWeight(p) < 0.3) continue;
      na.fromBufferAttribute(nor, idx.getX(t)); nb.fromBufferAttribute(nor, idx.getX(t + 1)); nc.fromBufferAttribute(nor, idx.getX(t + 2));
      const area = tan.subVectors(pb, pa).cross(jit.subVectors(pc, pa)).length() / 2;
      let many = area * B.densidad;
      for (; many > 0; many--) {
        if (many < 1 && rnd() > many) break;
        let u = rnd(), v = rnd();
        if (u + v > 1) { u = 1 - u; v = 1 - v; }
        p.copy(pa).multiplyScalar(1 - u - v).addScaledVector(pb, u).addScaledVector(pc, v);
        n.copy(na).multiplyScalar(1 - u - v).addScaledVector(nb, u).addScaledVector(nc, v).normalize();
        const w = beardWeight(p);
        if (w < 0.3) continue;
        const mouth = Math.hypot(p.x / B.hueco.ancho, (p.y - B.hueco.y) / B.hueco.alto); // 1 = el borde de la piel de la boca
        const len = B.cesped * (0.55 + 0.6 * rnd()) * sm(w, 0.3, 0.8) * (B.hueco.ancho > 0 ? sm(mouth, 1, 1.7) : 1);
        if (len < 0.006) continue;
        tan.copy(DOWN).addScaledVector(n, -n.dot(DOWN)); // hacia abajo, pegado a la cara
        if (tan.lengthSq() < 1e-4) tan.set(0, 0, 0); else tan.normalize();
        jit.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).addScaledVector(n, -0.5);
        dir.copy(n).multiplyScalar(0.8).addScaledVector(tan, 0.6).addScaledVector(jit, 0.5).normalize();
        p.addScaledVector(n, 0.004 + beardLift(p, w) * 0.5); // la raíz, un poco hundida en la barba
        q.setFromUnitVectors(UP, dir);
        const thick = 0.8 + 0.5 * rnd();
        tufts.push(new THREE.Matrix4().compose(p, q, sc.set(thick, len, thick)));
      }
    }
    const blade = new THREE.ConeGeometry(0.012, 1, 4, 1);
    blade.translate(0, 0.5, 0); // la base en el origen y la punta hacia arriba (+y): crece en la dirección del pelillo
    const grass = new THREE.InstancedMesh(blade, mat(B.color, false, ROUGH.pelo), tufts.length);
    tufts.forEach((m, i) => grass.setMatrixAt(i, m));
    grass.frustumCulled = false; // los pelillos están repartidos por la cara, no en el sitio de un solo cono
    head.add(grass);
  }
  /** cuánto sobresale la barba (o nada) en el punto de la cara (x, y): lo que hay que separar la boca */
  const beardAt = (x: number, y: number) => {
    const { p } = hitHead(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1));
    return 0.004 + beardLift(p, beardWeight(p));
  };

  // ── Pelo de Alex: "messy middle part". Raya en medio, cortinillas a los lados de la frente,
  //    volumen arriba, por encima de las orejas y por detrás hasta la nuca. Una base oscura pegada
  //    a la cabeza y, encima, mechones que siguen su forma (como hojas alargadas que acaban en punta). ──
  const hairPivot = group(head, [0, HAIR_PIVOT, 0]);
  {
    const M = H.despeinado;
    const base = '#' + new THREE.Color(H.color).multiplyScalar(0.35).getHexString(); // entre mechón y mechón se ve oscuro
    layer((p) => sm(p.y - hairline(p), -0.03, 0.03), (p, w) => w * (0.03 + 0.04 * clamp01(p.y)) * H.volumen, base);

    /** Mechón de "from" a "to" (direcciones desde el centro de la cabeza), curvado hacia "bend";
     *  w = ancho · puff = cuánto se separa de la cabeza en medio · flick = punta levantada */
    const lockGeo = (from: THREE.Vector3, to: THREE.Vector3, w: number, puff: number, bend: V3, flick: number, blunt: number) => {
      const K = 14, R = 8;
      const ctrl = from.clone().add(to).normalize().add(new THREE.Vector3(...bend));
      const C: THREE.Vector3[] = [], N: THREE.Vector3[] = [];
      for (let k = 0; k <= K; k++) {
        const s = k / K, u = 1 - s;
        const v = from.clone().multiplyScalar(u * u).addScaledVector(ctrl, 2 * u * s).addScaledVector(to, s * s).normalize();
        const n = normalAt(v);
        C.push(surface(v).addScaledVector(n, 0.045 - 0.02 * s + puff * Math.sin(Math.PI * s) ** 0.8 + flick * s ** 2.5));
        N.push(n);
      }
      const pos: number[] = [], col: number[] = [], idx: number[] = [];
      const T = new THREE.Vector3(), n = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3();
      for (let k = 0; k <= K; k++) {
        const s = k / K;
        T.subVectors(C[Math.min(K, k + 1)], C[Math.max(0, k - 1)]).normalize();
        n.copy(N[k]).addScaledVector(T, -N[k].dot(T)).normalize();
        b.crossVectors(T, n);
        const wide = w * (s < 0.3 ? 0.6 + 0.4 * Math.sin((s / 0.3) * (Math.PI / 2)) : Math.cos(((s - 0.3) / 0.7) * (Math.PI / 2)) ** blunt);
        for (let j = 0; j < R; j++) {
          const a = (j / R) * Math.PI * 2;
          q.copy(C[k]).addScaledVector(b, Math.cos(a) * wide).addScaledVector(n, Math.sin(a) * wide * 0.5);
          pos.push(q.x, q.y, q.z);
          // brillo en el lomo del mechón, bordes y raíz más oscuros: así se distinguen los mechones
          const shade = lerp(0.5, 1.25, Math.max(0, Math.sin(a)) ** 0.7) * lerp(0.65, 1, Math.min(1, s * 4));
          col.push(shade, shade, shade);
        }
      }
      for (let k = 0; k < K; k++) for (let j = 0; j < R; j++) {
        const a = k * R + j, c = k * R + ((j + 1) % R);
        idx.push(a, a + R, c, c, a + R, c + R);
      }
      const root = pos.length / 3; // tapa de la raíz
      pos.push(C[0].x, C[0].y, C[0].z);
      col.push(0.5, 0.5, 0.5);
      for (let j = 0; j < R; j++) idx.push(root, j, (j + 1) % R);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(idx);
      return g;
    };

    const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
    const dirAE = (az: number, el: number) => new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    /** un punto junto a la raya: phi 0 = delante · π/2 = arriba · π = detrás; d = a qué lado */
    const part = (phi: number, d: number) => new THREE.Vector3(H.raya + d * 0.06, Math.sin(phi), Math.cos(phi)).normalize();
    const geos: THREE.BufferGeometry[] = [];
    let seed = 1;
    const lock = (from: THREE.Vector3, to: THREE.Vector3, w: number, puff: number, bend: V3 = [0, 0, 0], flick = 0) => {
      const tuft = flick > 0;
      const j = 0.08 * M; // despeinado: cada mechón acaba un poco donde quiere
      to.add(new THREE.Vector3((rnd(seed++) - 0.5) * j, (rnd(seed++) - 0.5) * j, (rnd(seed++) - 0.5) * j)).normalize();
      geos.push(lockGeo(from, to, w * (0.9 + rnd(seed++) * 0.2), puff * H.volumen, bend, flick * M, tuft ? 0.35 : 0.7));
    };
    /** dirección hacia el punto de la cara que se ve de frente en (x, y); x en fracción del ancho de la cabeza */
    const toward = (x: number, y: number) => {
      const { p } = hitHead(new THREE.Vector3(x * HC.ancho, y, 5), new THREE.Vector3(0, 0, -1));
      return new THREE.Vector3(p.x / HC.ancho, p.y / ((p.y > 0 ? 1 : HC.barbilla) * HC.alto), p.z / HC.fondo).normalize();
    };
    const fl = H.flequillo - 0.6;
    for (const d of [1, -1]) {
      // cortinillas: de la raya hacia los lados de la frente y las sienes (la frente queda en arco)
      lock(part(1.12, d), toward(d * 0.54, 0.7 + fl), 0.19, 0.11, [d * 0.12, 0.14, 0]);
      lock(part(1.22, d), toward(d * 0.73, 0.56 + fl), 0.21, 0.13, [d * 0.12, 0.1, 0.02]);
      lock(part(1.32, d), toward(d * 0.86, 0.43 + fl), 0.22, 0.14, [d * 0.1, 0.06, 0.02]);
      lock(part(1.45, d), dirAE(d * 1.3, Math.asin(SIDE_Y + 0.04)), 0.22, 0.15);
      // por arriba y por los lados: de la raya hacia abajo; por detrás de la oreja, más largo
      for (let i = 0; i < 7; i++) {
        const k = i / 6;
        lock(part(1.5 + k * 0.9, d), dirAE(d * (1.45 + k * 1.15), lerp(0.42, -0.3, k)), 0.24, lerp(0.2, 0.1, k));
      }
      // despeinado: puntas que salen del contorno (arriba, a los lados y en la coronilla)
      lock(part(1.3, d), dirAE(d * 0.95, 0.95), 0.13, 0.2, [0, 0.12, 0], 0.26);
      lock(part(1.6, d), dirAE(d * 1.3, 0.72), 0.13, 0.2, [0, 0.1, 0], 0.24);
      lock(part(1.8, d), dirAE(d * 1.5, 0.45), 0.12, 0.18, [0, 0.06, 0], 0.2);
      lock(part(2.05, d), dirAE(d * 0.7, 1.12), 0.14, 0.2, [0, 0.12, 0], 0.24);
      lock(part(2.3, d), dirAE(d * 2.0, 0.8), 0.13, 0.17, [0, 0.1, 0], 0.22);
    }
    // por detrás: de la coronilla a la nuca, un poco más largo en el centro
    for (let j = -3; j <= 3; j++) lock(dirAE(Math.PI + j * 0.2, 1.2), dirAE(Math.PI + j * 0.28, -0.8 + Math.abs(j) * 0.12), 0.25, 0.1);
    // un mechón rebelde delante, arriba
    lock(part(1.15, 1), dirAE(0.28, 1.12), 0.11, 0.14, [0, 0.08, 0], 0.22);
    const hair = mergeGeometries(geos);
    hair.computeVertexNormals();
    add(hairPivot, new THREE.Mesh(hair, new THREE.MeshStandardMaterial({ color: H.color, vertexColors: true, roughness: ROUGH.pelo })), [0, -HAIR_PIVOT, 0]);
  }

  // ── Orejas ──
  for (const d of [-1, 1] as const) {
    const { p, n } = hitHead(new THREE.Vector3(d * 5, A.orejas.altura, -0.04), new THREE.Vector3(-d, 0, 0));
    const ear = group(head, [p.x, p.y, p.z]);
    ear.quaternion.setFromUnitVectors(new THREE.Vector3(d, 0, 0), n);
    const k = A.orejas.tamaño;
    mesh(ear, sphere(1), A.cabeza.piel, [d * 0.05 * k, 0, 0], [0.11 * k, 0.22 * k, 0.15 * k]);
    mesh(ear, sphere(1), C.orejaDentro, [d * 0.12 * k, 0, 0.01], [0.04 * k, 0.13 * k, 0.08 * k]);
  }

  // ── Ojos: óvalo negro con brillo · arcos para ojos felices (^ ^) y cerrados (‿ ‿) · espirales (mareada) ──
  const E = A.ojos;
  const coil = Array.from({ length: 33 }, (_, i) => { // dos vueltas, de dentro afuera
    const u = i / 32, a = u * Math.PI * 4, r = 0.012 + u * E.ancho * 1.05;
    return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0);
  });
  const spiralGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 48, 0.019, 5, false);
  const eyes: EyeRig[] = ([-1, 1] as const).map((d) => {
    const g = onFace(new THREE.Group(), d * E.separacion, E.altura, 0.01);
    const oval = group(g);
    ink(oval, sphere(1), [0, 0, 0], [E.ancho, E.alto, 0.03]);
    mesh(oval, sphere(1, 10, 8), '#ffffff', [E.ancho * 0.32, E.alto * 0.42, 0.02], [E.ancho * 0.3, E.ancho * 0.3, 0.01], undefined, true);
    const happy = ink(g, new THREE.TorusGeometry(E.ancho * 0.85, 0.027, 6, 20, Math.PI), [0, -E.alto * 0.15, 0.01], [1, 1, 0.4]);
    const closed = ink(g, new THREE.TorusGeometry(E.ancho * 0.85, 0.025, 6, 20, Math.PI), [0, E.alto * 0.1, 0.01], [1, 0.75, 0.4], [0, 0, Math.PI]);
    const spiral = ink(g, spiralGeo, [0, 0, 0.012], [d, 1.2, 0.5]);
    spiral.visible = false;
    return { d, oval, happy, closed, spiral };
  });

  // ── Cejas: cortas y gruesas ──
  const brows: BrowRig[] = ([-1, 1] as const).map((d) => {
    const g = onFace(new THREE.Group(), d * E.separacion, A.cejas.altura, 0.01);
    const bar = ink(g, capsule(A.cejas.grosor, A.cejas.largo - A.cejas.grosor * 2), [0, 0, 0], [1, 1, 0.5], [0, 0, Math.PI / 2]);
    return { d, bar };
  });

  // ── Nariz (pequeña, apenas se ve; se puede pinchar) ──
  const nose = onFace(new THREE.Mesh(sphere(A.nariz.tamaño), mat(A.cabeza.piel)), 0, A.nariz.altura, 0.03 + (A.nariz.tamaño - 0.085) * 0.6);
  nose.scale.set(1, 0.85, 0.8);

  // ── Boca: sonrisa en D (con lengua), "o", sonrisa cerrada y raya ──
  const mouthG = onFace(new THREE.Group(), 0, A.boca.altura, 0.012 + beardAt(0, A.boca.altura - 0.08)); // encima de la barba
  const mouthIn = group(mouthG); // escala de la boca (la del grupo la usa la animación)
  mouthIn.scale.setScalar(A.boca.ancho);
  const dShape = new THREE.Shape();
  dShape.moveTo(-0.15, 0); dShape.lineTo(0.15, 0);
  dShape.quadraticCurveTo(0.145, -0.17, 0, -0.175); dShape.quadraticCurveTo(-0.145, -0.17, -0.15, 0);
  const smile = group(mouthIn);
  ink(smile, new THREE.ShapeGeometry(dShape, 16));
  mesh(smile, new THREE.CircleGeometry(0.065, 20), C.lengua, [0, -0.125, 0.004], [1.3, 0.55, 1], undefined, true);
  const mouth = {
    group: mouthG,
    smile,
    o: ink(mouthIn, new THREE.CircleGeometry(0.065, 24), [0, -0.06, 0], [1, 1.25, 1]),
    closed: ink(mouthIn, new THREE.TorusGeometry(0.1, 0.022, 6, 20, Math.PI), [0, -0.01, 0], [1, 0.7, 1], [0, 0, Math.PI]),
    flat: ink(mouthIn, capsule(0.02, 0.12), [0, -0.05, 0], [1, 1, 1], [0, 0, Math.PI / 2]),
  };

  // ── Cuello alto de la sudadera y cuerpo en cúpula (como sebg.ch: hombros llenos y redondos que bajan
  //    hasta lo más ancho y luego caen rectos). Es largo: llega muy por debajo de la pantalla, así que
  //    nunca se ve dónde acaba (ni cuando la mano lo trae al cargar). ──
  const neckTop = 0.1 + A.cuerpo.cuello; // se mete un poco en la cabeza
  const NR = A.cuerpo.grosorCuello, RIB = A.cuerpo.borde;
  mesh(body, new THREE.CylinderGeometry(NR, NR + 0.04, neckTop + 0.06, 32), A.cuerpo.colorCuello, [0, (neckTop - 0.06) / 2, 0], undefined, undefined, false, ROUGH.tela);
  // el borde del jersey: un aro redondo alrededor de la base del cuello, apoyado en los hombros (como sebg.ch)
  mesh(body, new THREE.TorusGeometry(RIB.radio, RIB.grosor, 14, 48), A.cuerpo.colorBorde, [0, RIB.y, 0], undefined, [Math.PI / 2, 0, 0], false, ROUGH.tela);
  const BODY = { top: 0.05, rx: A.cuerpo.ancho, ry: A.cuerpo.alto, e: A.cuerpo.redondo };
  const torso: THREE.Vector2[] = [new THREE.Vector2(BODY.rx, -4.6)]; // de abajo arriba: si no, las caras miran hacia dentro
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * (Math.PI / 2); // superelipse: de lo más ancho (a = 0) a arriba del todo
    torso.push(new THREE.Vector2(BODY.rx * Math.cos(a) ** BODY.e, BODY.top - BODY.ry + BODY.ry * Math.sin(a) ** BODY.e));
  }
  torso[torso.length - 1].x = 0;
  /** dónde está la sudadera por delante en (x, y): para pegar cosas al pecho (la corbata) */
  const bodyZ = (x: number, y: number) => {
    const k = clamp01((y - BODY.top + BODY.ry) / BODY.ry); // 0 = lo más ancho · 1 = arriba del todo
    const r = BODY.rx * Math.cos(Math.asin(k ** (1 / BODY.e))) ** BODY.e;
    return 0.72 * Math.sqrt(Math.max(0, r * r - x * x));
  };
  mesh(body, new THREE.LatheGeometry(torso, 64, Math.PI), A.cuerpo.sudadera, [0, 0, 0], [1, 1, 0.72], undefined, false, ROUGH.tela); // la costura, detrás

  // ── Brazos: hombro → codo → muñeca, gruesos como el cuerpo. Brazo y antebrazo son del mismo grosor y sus
  //    extremos redondos están centrados en el codo: al doblarlo es una sola pieza, sin corte. La mano es un
  //    guante blanco con su puño (también blanco, tapa el final de la manga) y dedos de largos distintos
  //    (corazón > anular > índice > meñique, y el pulgar corto y gordo): que se lea como una mano.
  //    El hombro sale del costado del óvalo; con el brazo bajado queda dentro del cuerpo (no se ve). ──
  const T = A.cuerpo.brazo;
  const ARM_R = 0.24 * T;
  const makeArm = (d: 1 | -1): ArmRig => {
    const shoulder = group(body, [d * 0.8, -0.42, 0]);
    mesh(shoulder, capsule(ARM_R, 0.625), A.cuerpo.sudadera, [0, -0.4875, 0], undefined, undefined, false, ROUGH.tela); // de -0.175 al codo
    const elbow = group(shoulder, [0, -0.8, 0]);
    mesh(elbow, capsule(ARM_R * 0.97, 0.52), A.cuerpo.sudadera, [0, -0.26, 0], undefined, undefined, false, ROUGH.tela); // del codo a la muñeca
    // puño del guante: un poco más ancho que la manga, abierto hacia el codo y con el borde enrollado
    mesh(elbow, new THREE.CylinderGeometry(0.245 * T, 0.225 * T, 0.17 * T, 28), C.guante, [0, -0.6, 0], undefined, undefined, false, ROUGH.guante);
    mesh(elbow, new THREE.TorusGeometry(0.243 * T, 0.028 * T, 8, 28), C.guante, [0, -0.6 + 0.085 * T, 0], [1, 1, 1], [Math.PI / 2, 0, 0], false, ROUGH.guante);
    const wrist = group(elbow, [0, -0.68, 0]);
    const hand = group(wrist);
    hand.scale.setScalar(T * HAND_SCALE);
    mesh(hand, sphere(0.21), C.guante, [0, -0.16, 0], [1.05, 1.02, 0.62], undefined, false, ROUGH.guante);
    mesh(hand, sphere(0.16), C.guante, [0, -0.02, 0], [1.05, 0.8, 0.85], undefined, false, ROUGH.guante); // la muñeca: une la palma con el puño
    // de más cerca a más lejos del pulgar: índice, corazón, anular y meñique (x desde el centro hacia el pulgar,
    // alto donde nace, largo y grosor). En el array van de izquierda a derecha de la pantalla (lo usa Mascot.ts)
    const FINGERS = [
      { x: 0.13, y: -0.31, l: 0.13, r: 0.058 },
      { x: 0.045, y: -0.325, l: 0.16, r: 0.06 },
      { x: -0.042, y: -0.32, l: 0.14, r: 0.057 },
      { x: -0.12, y: -0.29, l: 0.095, r: 0.05 },
    ];
    const fingers = (d > 0 ? [0, 1, 2, 3] : [3, 2, 1, 0]).map((k) => {
      const F = FINGERS[k];
      const f = group(hand, [-d * F.x, F.y, 0]); // el pulgar está en -d
      mesh(f, capsule(F.r, F.l), C.guante, [0, -(F.l / 2 + F.r * 0.6), 0], undefined, undefined, false, ROUGH.guante);
      return f;
    });
    const thumb = group(hand, [-d * 0.18, -0.12, 0.05]);
    mesh(thumb, capsule(0.07, 0.1), C.guante, [0, -0.085, 0], undefined, undefined, false, ROUGH.guante);
    // guante de boxeo (con puño a rayas), para el truco
    const glove = group(wrist);
    glove.visible = false;
    mesh(glove, sphere(0.31), C.boxeo, [0, -0.33, 0.03], [1, 1.15, 1]);
    mesh(glove, sphere(0.13), C.boxeo, [-d * 0.23, -0.24, 0.14]);
    mesh(glove, new THREE.CylinderGeometry(0.22, 0.22, 0.09, 24), C.guante, [0, -0.04, 0]);
    mesh(glove, new THREE.CylinderGeometry(0.225, 0.225, 0.05, 24), C.raya, [0, -0.1, 0]);
    mesh(glove, new THREE.CylinderGeometry(0.22, 0.22, 0.05, 24), C.guante, [0, -0.15, 0]);
    // índice y corazón: los que se estiran para señalar o hacer la V
    return { d, shoulder, elbow, wrist, hand, fingers, index: fingers[d > 0 ? 0 : 3], middle: fingers[d > 0 ? 1 : 2], thumb, glove };
  };

  // ── Ropa de cada sección (outfit.ts): gafas, gorro y auriculares, escondidos hasta que se los pone ──
  const outfit = buildOutfit({ head, body, hitHead, onFace, eyeY: E.altura, eyeX: E.separacion, bodyZ });

  return { root, body, head, eyes, brows, nose, mouth, arms: { R: makeArm(1), L: makeArm(-1) }, outfit, hair: hairPivot };
}
