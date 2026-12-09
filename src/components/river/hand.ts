// ─────────────────────────────────────────────────────────────
//  El laguito (la zona personal): LA MANO de la mascota con su caña, que hace
//  de cursor (como el guante del saco de boxeo, guide/boxGlove.ts, y como la
//  mano de la pesca de Wii Play). Es el guante blanco de la mascota, con su puño
//  de borde enrollado, cerrado sobre el mango de corcho de la caña
//  (mascot/rod.ts), en 3D y con el dithering de 1 bit de la mascota, con un
//  contorno de tinta para que se lea encima del agua.
//
//  · Va DENTRO de la escena (world.ts), con su misma cámara: la punta de la
//    caña queda en alto, justo encima del punto del agua al que apuntas (de ahí
//    cuelga el corcho, con el sedal largo) y la mano, más baja, por delante
//    (hacia ti) y un poco a la derecha: la caña levantada, como en la pesca de
//    Wii Play (así se ve larga). Del puño sale la manga de la sudadera (como
//    la de la mascota): se lee como un brazo.
//  · Sigue al puntero y se ladea con la inercia (y el corcho, colgando, se
//    balancea); aparece creciendo y se va encogiendo.
//  · lower: la caña baja (el corcho llega al agua) o sube · jerk: un tirón
//    hacia arriba (¡clic!) · bend: lo que se dobla cuando tira algo · reel: la
//    manivela gira · cheer: lo celebra · shake: "ahí no" (no hay agua).
//  Se pinta encima de la escena y debajo de lo que sale del agua. En calma: sin
//  inercia, sin balanceo ni rebotes.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { createDither } from '../mascot/dither';
import { ROUGH } from '../mascot/model';
import { AJUSTES as A, COLORES as C } from '../mascot/look';
import { buildRod } from '../mascot/rod';
import { WATER } from './world';

const FIST = 0.5;             // el tamaño del puño (y de la manga): unidades del suelo por cada unidad de la mascota
const LEN = 0.84;             // lo que mide la caña en la escena (unidades del suelo: el laguito mide 2 de fondo)…
const ROD_LEN = LEN / FIST;   // …y en el modelo (unidades de la mascota)
const LINE = 0.46;            // lo que cuelga el sedal de la punta, con la caña levantada (largo, como en Wii Play)
const AIR = { tip: 1.2, hand: 0.55 };  // la caña levantada: la punta y la mano, así de altas sobre el agua
const LOW = { tip: 0.78, hand: 0.42 }; // la caña bajada: el corcho, en el agua
const SIDE = 0.24;            // la mano, a la derecha de la línea que va de ti al corcho
const PLAYER = 2.7;           // dónde estás tú (delante del laguito: z = esto × su fondo): la caña apunta lejos de ti
const ROLL = -0.25;           // lo que gira el puño sobre la caña: se ven los nudillos y la manga sale hacia abajo a la derecha
const LEAN = 0.32;            // lo que se ladea al moverla rápido (rad, como mucho)
const SWING = 0.11;           // lo que se balancea el corcho colgando (unidades, como mucho)
const GROW = 0.32, SHRINK = 0.22; // s que tarda en aparecer (crece pasándose un pelín) y en irse

/** El puño cerrado sobre el mango, en el marco de la caña: x hacia la punta, y a la izquierda, z hacia arriba. Es el
 *  guante de la mascota (model.ts → makeArm: blanco, dedos gorditos de largos distintos, el pulgar corto y gordo y el
 *  puño con el borde enrollado), cerrado sobre el mango de corcho: los cuatro dedos lo rodean por la izquierda, uno
 *  detrás de otro (del índice, delante, al meñique); el dorso, a la derecha; el pulgar, encima, a lo largo de la caña,
 *  y el puño del guante sale hacia atrás (hacia la muñeca), con el borde enrollado y, de él, la manga de la sudadera */
function buildFist() {
  const glove = new THREE.MeshStandardMaterial({ color: C.guante, roughness: ROUGH.guante });
  const inside = new THREE.MeshStandardMaterial({ color: '#7d7d7d', roughness: 0.9 });
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, p: [number, number, number], s: [number, number, number] = [1, 1, 1], q?: THREE.Quaternion, m: THREE.Material = glove, parent: THREE.Object3D = g) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(...p); o.scale.set(...s);
    if (q) o.quaternion.copy(q);
    parent.add(o);
    return o;
  };
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  const rot = (axis: THREE.Vector3, a: number) => new THREE.Quaternion().setFromAxisAngle(axis, a);
  // el dorso de la mano: a la derecha del mango, redondeado
  add(new THREE.SphereGeometry(0.2, 24, 18), [-0.01, -0.1, 0.01], [1.3, 0.85, 1.05]);
  // los dedos: anillos gorditos alrededor del mango (por la izquierda, de abajo a arriba), con la punta redonda. Del
  // índice (delante) al meñique (detrás), como en la mascota: el corazón, el más gordo; el meñique, el más pequeño
  const R = 0.1; // del centro del mango al centro de cada dedo
  ([[0.155, 0.064], [0.05, 0.07], [-0.055, 0.066], [-0.15, 0.056]] as const).forEach(([x, r]) => {
    const ring = new THREE.Group();
    ring.position.x = x;
    ring.quaternion.copy(rot(X, -0.35)); // empieza abajo a la derecha (en la palma) y acaba arriba (junto al pulgar)
    g.add(ring);
    const arc = 3.5;
    add(new THREE.TorusGeometry(R, r, 10, 20, arc), [0, 0, 0], [1, 1, 1], rot(Y, Math.PI / 2), glove, ring);
    // las puntas redondas: donde empieza (en la palma) y donde acaba (la yema)
    add(new THREE.SphereGeometry(r, 12, 10), [0, 0, -R], [1, 1, 1], undefined, glove, ring);
    add(new THREE.SphereGeometry(r * 1.02, 12, 10), [0, R * Math.sin(arc), -R * Math.cos(arc)], [1, 1, 1], undefined, glove, ring);
  });
  // el pulgar: encima, a lo largo de la caña (hacia la punta), corto y gordo, un poco a la izquierda
  add(new THREE.CapsuleGeometry(0.068, 0.15, 6, 12), [0.1, 0.035, 0.14], [1, 1, 1], rot(Z, -Math.PI / 2).premultiply(rot(Y, 0.12)));
  // el puño del guante, hacia la muñeca (atrás y a la derecha): un poco más ancho hacia el codo y con
  // el borde enrollado (como el de la mascota)…
  const w = new THREE.Vector3(-0.9, -0.4, -0.05).normalize();
  const along = new THREE.Quaternion().setFromUnitVectors(Y, w);
  const base = new THREE.Vector3(-0.08, -0.1, 0);
  const at = (k: number) => base.clone().addScaledVector(w, k).toArray() as [number, number, number];
  add(new THREE.CylinderGeometry(0.235, 0.2, 0.26, 28), at(0.3), [1, 1, 1], along);
  add(new THREE.TorusGeometry(0.232, 0.034, 8, 28), at(0.43), [1, 1, 1], new THREE.Quaternion().setFromUnitVectors(Z, w));
  add(new THREE.CircleGeometry(0.21, 28), at(0.432), [1, 1, 1], new THREE.Quaternion().setFromUnitVectors(Z, w), inside);
  // …y, saliendo de él hacia ti, la manga de la sudadera (un pelín más estrecha que el puño, con el codo redondo): así
  // no parece un jarrón, sino un brazo
  const sleeve = new THREE.MeshStandardMaterial({ color: A.cuerpo.sudadera, roughness: ROUGH.tela });
  add(new THREE.CapsuleGeometry(0.19, 0.62, 6, 24), at(0.43 + 0.31), [1, 1, 1], along, sleeve);
  return g;
}

export interface Hand {
  /** el punto del agua (x, z) al que apuntas: la punta de la caña queda encima */
  to(x: number, z: number, snap?: boolean): void;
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
  step(dt: number): void;
  render(time: number): void;
  /** el tamaño del lienzo (en puntos) y el fondo del laguito (para saber dónde estás tú) */
  setSize(w: number, h: number, rz: number): void;
  /** dónde están (en la escena): la punta de la caña, el corcho colgando y la mano */
  readonly tip: THREE.Vector3; readonly air: THREE.Vector3; readonly palm: THREE.Vector3;
  /** si se ve (0 → 1) */
  readonly shown: number;
  dispose(): void;
}

const easeOutBack = (k: number) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Un muelle críticamente amortiguado (llega sin pasarse): w = lo rápido */
const spring = (s: { x: number; v: number }, to: number, w: number, dt: number) => {
  s.v += (w * w * (to - s.x) - 2 * w * s.v) * dt;
  s.x += s.v * dt;
};

export function createHand(renderer: THREE.WebGLRenderer, reduced: boolean, camera: THREE.Camera): Hand {
  const scene = new THREE.Scene();
  // la luz: de arriba a la izquierda y un poco de delante (como la de la escena), y una suave general
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6a6a6a, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 2.5);
  key.position.set(-3, 2.5, 2);
  scene.add(key);
  const dither = createDither(renderer);
  const fx = { sil: 0, dissolve: 0, noise: 0, flash: 0, outline: 1 }; // con contorno: que se lea encima del agua

  // grip: el puño y la caña (x = a lo largo de la caña), colocados en la escena. El puño gira sobre la caña (inner, que
  // se vean los dedos); la caña no: así, al doblarse, se dobla hacia el agua
  const grip = new THREE.Group(), inner = new THREE.Group(), holder = new THREE.Group();
  grip.add(inner, holder);
  inner.add(buildFist());
  const rod = buildRod(ROD_LEN);
  holder.rotation.z = -Math.PI / 2; // su +y, a lo largo de la caña (x)…
  rod.root.rotation.y = Math.PI;    // …y el carrete, debajo (-z: colgando, como el de una caña de verdad)
  holder.add(rod.root);
  scene.add(grip);
  grip.visible = false;

  let rz = 1, tx = 0, tz = 0, px = 0, pz = 0, vx = 0, vz = 0, placed = false, on = false, vis = 0, time = 0;
  const low = { x: 0, v: 0 }, bend = { x: 0, v: 0 }, jerk = { x: 0, v: 0 };
  let lowTo = 0, bendTo = 0, reeling = false, crank = 0, cheerT = -1, shakeT = -1;
  const swing = { x: 0, z: 0, vx: 0, vz: 0 }, tipV = new THREE.Vector3(), lastTip = new THREE.Vector3();
  const out = { tip: new THREE.Vector3(), air: new THREE.Vector3(), palm: new THREE.Vector3() };
  const T = new THREE.Vector3(), Hp = new THREE.Vector3(), A = new THREE.Vector3(), Up = new THREE.Vector3(0, 1, 0);
  const Xb = new THREE.Vector3(), Yb = new THREE.Vector3(), Zb = new THREE.Vector3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  const AX = new THREE.Vector3(1, 0, 0);

  const hand: Hand = {
    to(x, z, snap = false) {
      tx = x; tz = z;
      if (snap || !placed) { px = x; pz = z; vx = vz = 0; swing.x = swing.z = swing.vx = swing.vz = 0; placed = true; }
    },
    show(v) { on = v; },
    lower(v) { lowTo = v ? 1 : 0; },
    bend(k) { bendTo = k; },
    jerk(k = 1) { if (!reduced) jerk.v += 11 * k; else jerk.x = 0; },
    reel(v) { reeling = v; },
    cheer() { cheerT = 0; },
    shake() { if (!reduced) shakeT = 0; },
    step(dt) {
      time += dt;
      vis = reduced ? +on : clamp(vis + (on ? dt / GROW : -dt / SHRINK), 0, 1);
      grip.visible = vis > 0.001;
      // la velocidad del puntero (suavizada): para ladearla con la inercia
      if (dt > 0) {
        const k = 1 - Math.exp(-dt * 10);
        vx += ((tx - px) / dt - vx) * k; vz += ((tz - pz) / dt - vz) * k;
      }
      px = tx; pz = tz;
      spring(low, lowTo, reduced ? 30 : 15, dt);
      spring(bend, bendTo, 16, dt);
      spring(jerk, 0, 10, dt);
      if (reeling) { crank += dt * 18; rod.crank(crank); }
      const sway = (v: number, m: number) => (reduced ? 0 : clamp(v, -m, m));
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
      inner.quaternion.copy(q.setFromAxisAngle(AX, ROLL + sway(vx * 0.12, 0.25)));
      grip.position.copy(Hp);
      rod.bend(bend.x); // (con el carrete debajo, doblarse hacia su +z es hacia el agua)
      const g = on ? easeOutBack(vis) : vis; // crece pasándose un pelín · encoge seguido
      grip.scale.setScalar(FIST * Math.max(0.001, g));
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
        if (!reduced && placed && vis > 0.5) {
          swing.vx += (-22 * swing.x - 2.6 * swing.vx) * dt - ax * 0.12 * k;
          swing.vz += (-22 * swing.z - 2.6 * swing.vz) * dt - az * 0.12 * k;
          swing.x = clamp(swing.x + swing.vx * dt, -SWING, SWING);
          swing.z = clamp(swing.z + swing.vz * dt, -SWING, SWING);
        } else { swing.x = swing.z = swing.vx = swing.vz = 0; }
      }
      lastTip.copy(out.tip);
      const hang = 1 - low.x; // al bajar la caña, el corcho deja de balancearse
      out.air.set(out.tip.x + swing.x * hang, out.tip.y - LINE, out.tip.z + swing.z * hang);
    },
    render(t) {
      if (vis > 0.001) dither.render(scene, camera, fx, t, false);
    },
    setSize(w, h, depth) {
      dither.setSize(w, h);
      rz = depth;
    },
    get tip() { return out.tip; },
    get air() { return out.air; },
    get palm() { return out.palm; },
    get shown() { return vis; },
    dispose() {
      dither.dispose();
      scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    },
  };
  return hand;
}
