// ─────────────────────────────────────────────────────────────
//  El laguito (la zona personal): LA MANO de la mascota, que hace de cursor
//  (como el guante del saco de boxeo, guide/boxGlove.ts, y como la mano de la
//  pesca de Wii Play). Es el guante blanco de la mascota (con las tres
//  costuras en el dorso, como los guantes de los dibujos animados), con su
//  puño de borde enrollado y la manga de la sudadera, EN COLOR y con puntos
//  (cel.ts, como lo que se pesca), con su contorno de tinta. Dos manos:
//
//  · ENCIMA DEL LAGUITO, con la caña (azul, como la de Wii Play; mascot/rod.ts):
//    el puño cerrado sobre el mango. La punta de la caña queda en alto, justo
//    encima del punto del agua al que apuntas (de ahí cuelga el corcho, con el
//    sedal largo) y la mano, más baja, por delante (hacia ti) y un poco a la
//    derecha: la caña levantada, como en Wii Play. Va dentro de la escena
//    (world.ts), con su misma cámara.
//  · FUERA DEL LAGUITO (pedido por Alex: para poder darle a "Volver al
//    portfolio" y a la pecera), la caña se va encogiendo y sale el guante
//    SEÑALANDO con el índice, como el puntero de la Wii: la punta del dedo es
//    el cursor. Este va siempre del mismo tamaño (pegado a la cámara).
//
//  Se pinta en SU PROPIO LIENZO, encima de todo (también de los botones: es el
//  cursor), con la cámara de la escena. Sigue al puntero y se ladea con la
//  inercia (y el corcho, colgando, se balancea); aparece creciendo y se va
//  encogiendo. lower: la caña baja (el corcho llega al agua) o sube · jerk: un
//  tirón hacia arriba (¡clic!) · bend: lo que se dobla cuando tira algo ·
//  reel: la manivela gira · cheer: lo celebra · shake: "ahí no" (no hay agua) ·
//  tap: el dedo hace clic. En calma: sin inercia, sin balanceo ni rebotes.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { ROUGH } from '../mascot/model';
import { COLORES as C } from '../mascot/look';
import { buildRod } from '../mascot/rod';
import { createCel } from './cel';
import { WATER } from './world';

const FIST = 0.6;             // el tamaño del puño (y de la manga): unidades del suelo por cada unidad de la mascota
const LEN = 0.86;             // lo que mide la caña en la escena (unidades del suelo: el laguito mide 2 de fondo)…
const ROD_LEN = LEN / FIST;   // …y en el modelo (unidades de la mascota)
const LINE = 0.46;            // lo que cuelga el sedal de la punta, con la caña levantada (largo, como en Wii Play)
const AIR = { tip: 1.2, hand: 0.55 };  // la caña levantada: la punta y la mano, así de altas sobre el agua
const LOW = { tip: 0.78, hand: 0.42 }; // la caña bajada: el corcho, en el agua
const SIDE = 0.26;            // la mano, a la derecha de la línea que va de ti al corcho
const PLAYER = 2.7;           // dónde estás tú (delante del laguito: z = esto × su fondo): la caña apunta lejos de ti
const ROLL = 0.3;             // lo que gira el puño sobre la caña: los dedos, hacia ti (que se vea que la agarra)
const LEAN = 0.32;            // lo que se ladea al moverla rápido (rad, como mucho)
const SWING = 0.11;           // lo que se balancea el corcho colgando (unidades, como mucho)
const GROW = 0.3, SHRINK = 0.2; // s que tarda en aparecer (crece pasándose un pelín) y en irse
const POINTER = { wide: 86, narrow: 64 }; // lo que mide el guante que señala (px, de la punta del dedo al puño)
/** Los colores de la mano (los de la caña, como la de Wii Play: azul, con el mango y el carrete oscuros) */
const css = (name: string, fallback: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
const SLEEVE = '#8e949c'; // la sudadera (la de la mascota es gris)
const SEAM = '#9aa3ad';   // las costuras del guante

type Mats = { glove: THREE.Material; seam: THREE.Material; sleeve: THREE.Material; dark: THREE.Material };
const sph = new THREE.SphereGeometry(1, 24, 16);
/** Una pieza: geometría, sitio, escala, giro y material */
function piece(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number], s: [number, number, number] = [1, 1, 1], q?: THREE.Quaternion) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(...p); o.scale.set(...s);
  if (q) o.quaternion.copy(q);
  parent.add(o);
  return o;
}
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const rot = (axis: THREE.Vector3, a: number) => new THREE.Quaternion().setFromAxisAngle(axis, a);
const along = (from: THREE.Vector3, d: THREE.Vector3) => new THREE.Quaternion().setFromUnitVectors(from, d.clone().normalize());

/** El puño del guante y la manga, saliendo hacia w (del puño hacia el codo), desde base */
function cuff(g: THREE.Object3D, M: Mats, base: THREE.Vector3, w: THREE.Vector3, sleeve: number) {
  const at = (k: number) => base.clone().addScaledVector(w, k).toArray() as [number, number, number];
  const q = along(Y, w);
  // un poco más ancho hacia el codo, con el borde enrollado (como el de la mascota)
  piece(g, new THREE.CylinderGeometry(0.25, 0.2, 0.24, 28), M.glove, at(0.12), [1, 1, 1], q);
  piece(g, new THREE.TorusGeometry(0.25, 0.042, 10, 28), M.glove, at(0.25), [1, 1, 1], along(Z, w));
  piece(g, new THREE.CircleGeometry(0.22, 28), M.dark, at(0.252), [1, 1, 1], along(Z, w));
  // y, saliendo de él, la manga de la sudadera (un pelín más estrecha que el puño): se lee como un brazo
  if (sleeve > 0) piece(g, new THREE.CapsuleGeometry(0.2, sleeve, 6, 24), M.sleeve, at(0.27 + sleeve / 2), [1, 1, 1], q);
}

/** El puño cerrado sobre el mango, en el marco de la caña: x hacia la punta, y a la izquierda, z hacia arriba. Los
 *  cuatro dedos rodean el mango (del índice, delante, al meñique), separados por un pliegue; el dorso, a la derecha y
 *  hacia arriba, con sus tres costuras; el pulgar, encima, a lo largo de la caña. Del dorso sale el puño del guante,
 *  hacia atrás y a la derecha (hacia ti), y de él la manga */
function buildFist(M: Mats) {
  const g = new THREE.Group();
  // el dorso: a la derecha del mango, redondeado
  piece(g, sph, M.glove, [-0.03, -0.12, 0.03], [0.22, 0.12, 0.16]);
  // los dedos: anillos gorditos alrededor del mango, con la yema redonda; entre uno y otro, el pliegue
  const R = 0.098;
  const F = [[0.158, 0.052], [0.054, 0.055], [-0.05, 0.053], [-0.148, 0.046]] as const;
  F.forEach(([x, r], i) => {
    const ring = new THREE.Group();
    ring.position.x = x;
    ring.quaternion.copy(rot(X, -0.3)); // empieza abajo a la derecha (en la palma) y acaba arriba (junto al pulgar)
    g.add(ring);
    const arc = 3.55;
    piece(ring, new THREE.TorusGeometry(R, r, 12, 28, arc), M.glove, [0, 0, 0], [1, 1, 1], rot(Y, Math.PI / 2));
    piece(ring, sph, M.glove, [0, 0, -R], [r, r, r]);
    piece(ring, sph, M.glove, [0, R * Math.sin(arc), -R * Math.cos(arc)], [r * 1.04, r * 1.04, r * 1.04]);
    if (i < F.length - 1) { // el pliegue con el siguiente: una rayita más oscura
      const crease = new THREE.Group();
      crease.position.x = (x + F[i + 1][0]) / 2;
      crease.quaternion.copy(rot(X, -0.3));
      g.add(crease);
      piece(crease, new THREE.TorusGeometry(R + 0.012, 0.011, 6, 28, 3.2), M.seam, [0, 0, 0], [1, 1, 1], rot(Y, Math.PI / 2));
    }
  });
  // el pulgar: encima, a lo largo de la caña (hacia la punta), corto y gordo, un poco a la izquierda
  piece(g, new THREE.CapsuleGeometry(0.062, 0.15, 8, 16), M.glove, [0.09, 0.035, 0.135], [1, 1, 1], rot(Z, -Math.PI / 2).premultiply(rot(Y, 0.1)));
  // las tres costuras del dorso (de la muñeca hacia los nudillos)
  for (const a of [0.55, 0.9, 1.25]) {
    const p: [number, number, number] = [-0.06, -0.12 - 0.118 * Math.sin(a), 0.03 + 0.158 * Math.cos(a)];
    piece(g, new THREE.CapsuleGeometry(0.012, 0.13, 4, 8), M.seam, p, [1, 1, 1], rot(Z, Math.PI / 2));
  }
  // el puño del guante (hacia la muñeca: atrás y a la derecha) y la manga
  cuff(g, M, new THREE.Vector3(-0.14, -0.12, 0), new THREE.Vector3(-0.9, -0.42, -0.06).normalize(), 0.3);
  return g;
}

/** El guante señalando, en su marco: el índice hacia arriba (+y; la yema, en el origen: es la punta del cursor), el
 *  dorso hacia ti (+z, con sus costuras); los otros tres dedos, doblados (se ven los nudillos), y el pulgar, recogido
 *  a la izquierda. Debajo, el puño y un trozo de manga */
function buildPointer(M: Mats) {
  const g = new THREE.Group();
  // el índice: largo y gordito, con la punta redonda
  piece(g, new THREE.CapsuleGeometry(0.066, 0.24, 8, 18), M.glove, [0, -0.186, 0]);
  // la mano (el dorso, hacia ti)
  piece(g, sph, M.glove, [0.1, -0.5, -0.01], [0.215, 0.2, 0.13]);
  // los otros tres dedos, doblados: sus nudillos, en fila (del corazón al meñique, cada uno un poco más bajo)
  ([[0.1, -0.33, 0.064], [0.19, -0.355, 0.06], [0.272, -0.395, 0.052]] as const).forEach(([x, y, r]) => {
    piece(g, new THREE.CapsuleGeometry(r, 0.06, 6, 14), M.glove, [x, y, 0.01], [1, 1, 1], rot(X, Math.PI / 2 - 0.4));
  });
  // el pulgar, recogido a la izquierda (por delante de los dedos)
  piece(g, new THREE.CapsuleGeometry(0.066, 0.11, 8, 16), M.glove, [-0.09, -0.47, 0.05], [1, 1, 1], rot(Z, 0.75));
  // las tres costuras del dorso
  for (const x of [0.02, 0.1, 0.18]) piece(g, new THREE.CapsuleGeometry(0.012, 0.15, 4, 8), M.seam, [x, -0.55, 0.124 - Math.abs(x - 0.1) * 0.25]);
  // el puño y un trozo de manga, hacia abajo
  cuff(g, M, new THREE.Vector3(0.1, -0.66, -0.01), new THREE.Vector3(0.12, -1, 0).normalize(), 0.16);
  return g;
}

export interface Hand {
  /** el punto del agua (x, z) al que apuntas con la caña: la punta queda encima */
  to(x: number, z: number, snap?: boolean): void;
  /** el punto de la pantalla (px) al que señala el guante (fuera del laguito) */
  point(sx: number, sy: number, snap?: boolean): void;
  /** con la caña (encima del laguito) o señalando (fuera) */
  setMode(m: 'rod' | 'point'): void;
  readonly mode: 'rod' | 'point';
  /** se ve o no (crece / encoge) */
  show(on: boolean): void;
  /** la caña baja (el corcho llega al agua) o sube */
  lower(on: boolean): void;
  /** lo que se dobla hacia el agua (0 → 1: tira algo) */
  bend(k: number): void;
  /** un tirón hacia arriba (k: lo fuerte; 1 = ¡enganchado!) */
  jerk(k?: number): void;
  /** la manivela gira (recogiendo) */
  reel(on: boolean): void;
  cheer(): void;
  shake(): void;
  /** el dedo hace clic */
  tap(): void;
  step(dt: number): void;
  render(): void;
  /** el tamaño del lienzo (en puntos y en px) y el fondo del laguito (para saber dónde estás tú) */
  setSize(w: number, h: number, W: number, H: number, rz: number, narrow: boolean): void;
  /** dónde están (en la escena): la punta de la caña, el corcho colgando y la mano */
  readonly tip: THREE.Vector3; readonly air: THREE.Vector3; readonly palm: THREE.Vector3;
  /** si se ve (0 → 1) y si se ve la caña (0 → 1: con el sedal y el corcho) */
  readonly shown: number; readonly rodShown: number;
  dispose(): void;
}

const easeOutBack = (k: number) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Un muelle críticamente amortiguado (llega sin pasarse): w = lo rápido */
const spring = (s: { x: number; v: number }, to: number, w: number, dt: number) => {
  s.v += (w * w * (to - s.x) - 2 * w * s.v) * dt;
  s.x += s.v * dt;
};

export function createHand(canvas: HTMLCanvasElement, reduced: boolean, camera: THREE.PerspectiveCamera): Hand {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: false });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  // la luz: la de lo que se pesca (de arriba a la izquierda, por delante), con más luz general: el guante, blanco
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9c4b8, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(-3, 4, 5);
  scene.add(key);
  const cel = createCel(renderer, { outline: 1 });
  const fx = { sil: 0, dissolve: 0 };
  const M: Mats = {
    glove: new THREE.MeshStandardMaterial({ color: C.guante, roughness: ROUGH.guante }),
    seam: new THREE.MeshStandardMaterial({ color: SEAM, roughness: 0.8 }),
    sleeve: new THREE.MeshStandardMaterial({ color: SLEEVE, roughness: ROUGH.tela }),
    dark: new THREE.MeshStandardMaterial({ color: '#555b63', roughness: 0.9 }),
  };

  // grip: el puño y la caña (x = a lo largo de la caña), colocados en la escena. El puño gira sobre la caña (inner, que
  // se vea el dorso); la caña no: así, al doblarse, se dobla hacia el agua
  const grip = new THREE.Group(), inner = new THREE.Group(), holder = new THREE.Group();
  grip.add(inner, holder);
  inner.add(buildFist(M));
  const rod = buildRod(ROD_LEN, { cork: '#22304d', blank: css('--river-rod', '#2f6fd0'), metal: '#c9cfd6', reel: '#3a4250' });
  holder.rotation.z = -Math.PI / 2; // su +y, a lo largo de la caña (x)…
  rod.root.rotation.y = Math.PI;    // …y el carrete, debajo (-z: colgando, como el de una caña de verdad)
  holder.add(rod.root);
  // el guante que señala (fuera del laguito)
  const pointer = new THREE.Group();
  pointer.add(buildPointer(M));
  scene.add(grip, pointer);
  grip.visible = pointer.visible = false;

  let rz = 1, W = 1, H = 1, narrow = false;
  let tx = 0, tz = 0, px = 0, pz = 0, vx = 0, vz = 0, placed = false, on = false, vis = 0, time = 0, blank = false;
  let mode: 'rod' | 'point' = 'rod', rodK = 1, ptrK = 0;
  const sp = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, placed: false };
  const low = { x: 0, v: 0 }, bend = { x: 0, v: 0 }, jerk = { x: 0, v: 0 }, tapS = { x: 0, v: 0 };
  let lowTo = 0, bendTo = 0, reeling = false, crank = 0, cheerT = -1, shakeT = -1;
  const swing = { x: 0, z: 0, vx: 0, vz: 0 }, tipV = new THREE.Vector3(), lastTip = new THREE.Vector3();
  const out = { tip: new THREE.Vector3(), air: new THREE.Vector3(), palm: new THREE.Vector3() };
  const T = new THREE.Vector3(), Hp = new THREE.Vector3(), Up = new THREE.Vector3(0, 1, 0);
  const Xb = new THREE.Vector3(), Yb = new THREE.Vector3(), Zb = new THREE.Vector3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  const ray = new THREE.Vector3(), tilt = new THREE.Quaternion(), e = new THREE.Euler();

  const hand: Hand = {
    to(x, z, snap = false) {
      tx = x; tz = z;
      if (snap || !placed) { px = x; pz = z; vx = vz = 0; swing.x = swing.z = swing.vx = swing.vz = 0; placed = true; }
    },
    point(x, y, snap = false) {
      sp.tx = x; sp.ty = y;
      if (snap || !sp.placed) { sp.x = x; sp.y = y; sp.vx = 0; sp.placed = true; }
    },
    setMode(m) { mode = m; },
    get mode() { return mode; },
    show(v) { on = v; },
    lower(v) { lowTo = v ? 1 : 0; },
    bend(k) { bendTo = k; },
    jerk(k = 1) { if (!reduced) jerk.v += 11 * k; else jerk.x = 0; },
    reel(v) { reeling = v; },
    cheer() { cheerT = 0; },
    shake() { if (!reduced) shakeT = 0; },
    tap() { if (!reduced) tapS.v += 9; },
    step(dt) {
      time += dt;
      vis = reduced ? +on : clamp(vis + (on ? dt / GROW : -dt / SHRINK), 0, 1);
      // de la caña al dedo (y al revés): primero se encoge lo que había y luego crece lo otro
      const rodTo = mode === 'rod' && ptrK < 0.35 ? 1 : 0, ptrTo = mode === 'point' && rodK < 0.35 ? 1 : 0;
      if (reduced) { rodK = rodTo; ptrK = ptrTo; }
      else {
        rodK = clamp(rodK + (rodTo > rodK ? dt / GROW : -dt / 0.14), 0, 1);
        ptrK = clamp(ptrK + (ptrTo > ptrK ? dt / 0.22 : -dt / 0.12), 0, 1);
      }
      const gR = vis * rodK, gP = vis * ptrK;
      grip.visible = gR > 0.001; pointer.visible = gP > 0.001;
      // la velocidad del puntero (suavizada): para ladearla con la inercia
      if (dt > 0) {
        const k = 1 - Math.exp(-dt * 10);
        vx += ((tx - px) / dt - vx) * k; vz += ((tz - pz) / dt - vz) * k;
        sp.vx += ((sp.tx - sp.x) / dt - sp.vx) * k;
      }
      px = tx; pz = tz; sp.x = sp.tx; sp.y = sp.ty;
      spring(low, lowTo, reduced ? 30 : 15, dt);
      spring(bend, bendTo, 16, dt);
      spring(jerk, 0, 10, dt);
      spring(tapS, 0, 22, dt);
      if (reeling) { crank += dt * 18; rod.crank(crank); }
      const sway = (v: number, m: number) => (reduced ? 0 : clamp(v, -m, m));

      // ── la mano con la caña ──
      // hacia dónde apunta la caña: lejos de ti (de donde estás, delante del laguito, al punto al que apuntas); al
      // moverla, la mano se queda un poco atrás (se ladea)
      let yaw = Math.atan2(px, pz - PLAYER * rz) + sway(-vx * 0.35, LEAN);
      let tipH = AIR.tip + (LOW.tip - AIR.tip) * low.x + jerk.x * 0.1;
      let handH = AIR.hand + (LOW.hand - AIR.hand) * low.x + jerk.x * 0.05;
      if (!reduced) tipH += Math.sin(time * 1.7) * 0.006 * (1 - low.x); // respira un poco (colgando, el corcho se mece)
      // lo celebra: la caña arriba, dando saltitos y meneándola
      if (cheerT >= 0) {
        cheerT += dt;
        const k = Math.min(1, cheerT / 1.3), env = Math.sin(k * Math.PI);
        if (!reduced) { tipH += 0.12 * env; handH += 0.06 * env + Math.abs(Math.sin(cheerT * 11)) * 0.07 * env; yaw += Math.sin(cheerT * 9) * 0.25 * env; }
        if (k >= 1) cheerT = -1;
      }
      // "ahí no": un meneo de lado a lado
      if (shakeT >= 0) {
        shakeT += dt;
        const k = Math.min(1, shakeT / 0.36);
        yaw += Math.sin(k * Math.PI * 4) * 0.16 * (1 - k);
        if (k >= 1) shakeT = -1;
      }
      // dónde va la punta (encima del punto) y dónde la mano (de vuelta hacia ti, a la derecha y más alta)
      const ux = Math.sin(yaw), uz = Math.cos(yaw); // de ti hacia el punto (en el suelo)
      const nx = -uz, nz = ux;                      // a la derecha (en la pantalla)
      T.set(px, WATER + tipH, pz);
      const dh = handH - tipH, back = Math.sqrt(Math.max(0.01, LEN * LEN - dh * dh - SIDE * SIDE));
      // (la caña no se estira: si la punta sube más de lo que llega, se queda donde llega; el sedal sale de su punta)
      Hp.set(px - ux * back + nx * SIDE, WATER + handH, pz - uz * back + nz * SIDE);
      // la caña, de la mano a la punta: x a lo largo, z hacia arriba (lo más posible), y a la izquierda
      Xb.subVectors(T, Hp).normalize();
      Zb.copy(Up).addScaledVector(Xb, -Xb.dot(Up)).normalize();
      Yb.crossVectors(Zb, Xb);
      m4.makeBasis(Xb, Yb, Zb);
      grip.quaternion.setFromRotationMatrix(m4);
      inner.quaternion.copy(q.setFromAxisAngle(X, ROLL + sway(vx * 0.12, 0.25)));
      grip.position.copy(Hp);
      rod.bend(bend.x); // (con el carrete debajo, doblarse hacia su +z es hacia el agua)
      const gr = on && rodK > 0 ? easeOutBack(gR) : gR; // crece pasándose un pelín · encoge seguido
      grip.scale.setScalar(FIST * Math.max(0.001, gr));
      grip.updateMatrixWorld(true);
      // dónde quedan las cosas: la punta (con lo doblada que esté), el corcho colgando y la mano
      rod.tip.getWorldPosition(out.tip);
      out.palm.copy(Hp);
      // el corcho colgando se balancea: va detrás de la punta cuando la mueves y vuelve (un péndulo)
      if (dt > 0) {
        const k = 1 - Math.exp(-dt * 14);
        const nvx = (out.tip.x - lastTip.x) / dt, nvz = (out.tip.z - lastTip.z) / dt;
        const ax = nvx - tipV.x, az = nvz - tipV.z;
        tipV.x += (nvx - tipV.x) * k; tipV.z += (nvz - tipV.z) * k;
        if (!reduced && placed && gR > 0.5) {
          swing.vx += (-22 * swing.x - 2.6 * swing.vx) * dt - ax * 0.12 * k;
          swing.vz += (-22 * swing.z - 2.6 * swing.vz) * dt - az * 0.12 * k;
          swing.x = clamp(swing.x + swing.vx * dt, -SWING, SWING);
          swing.z = clamp(swing.z + swing.vz * dt, -SWING, SWING);
        } else { swing.x = swing.z = swing.vx = swing.vz = 0; }
      }
      lastTip.copy(out.tip);
      const hang = 1 - low.x; // al bajar la caña, el corcho deja de balancearse
      out.air.set(out.tip.x + swing.x * hang, out.tip.y - LINE, out.tip.z + swing.z * hang);

      // ── el guante que señala: pegado a la cámara (siempre del mismo tamaño), con la yema del índice justo en el
      //    puntero; se ladea un poco con la inercia y, al hacer clic, se hunde un poco ──
      if (pointer.visible) {
        const D = 1;
        ray.set((sp.x / W) * 2 - 1, -(sp.y / H) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize();
        pointer.position.copy(camera.position).addScaledVector(ray, D * (1 + tapS.x * 0.03));
        const lean = sway(-sp.vx * 0.0004, 0.3);
        tilt.setFromEuler(e.set(0.18 - tapS.x * 0.06, -0.38, 0.42 + lean));
        pointer.quaternion.copy(camera.quaternion).multiply(tilt);
        const pxPerUnit = H / (2 * D * Math.tan((camera.fov * Math.PI) / 360));
        const size = (narrow ? POINTER.narrow : POINTER.wide) / 0.7 / pxPerUnit; // 0.7 = de la yema al puño, en el modelo
        const gp = on && ptrK > 0 ? easeOutBack(gP) : gP;
        pointer.scale.setScalar(size * Math.max(0.001, gp) * (1 - tapS.x * 0.04));
      }
    },
    render() {
      if (!grip.visible && !pointer.visible) {
        if (!blank) { renderer.setRenderTarget(null); renderer.clear(); blank = true; }
        return;
      }
      blank = false;
      cel.render(scene, camera, fx, true);
    },
    setSize(w, h, w2, h2, depth, nar) {
      renderer.setSize(w, h, false);
      cel.setSize(w, h);
      W = w2; H = h2; rz = depth; narrow = nar;
    },
    get tip() { return out.tip; },
    get air() { return out.air; },
    get palm() { return out.palm; },
    get shown() { return vis * Math.max(rodK, ptrK); },
    get rodShown() { return vis * rodK; },
    dispose() {
      cel.dispose();
      scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { if (m.geometry !== sph) m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
      renderer.dispose();
    },
  };
  return hand;
}
