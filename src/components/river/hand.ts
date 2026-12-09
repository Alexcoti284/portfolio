// ─────────────────────────────────────────────────────────────
//  El laguito (la zona personal): LA MANO de la mascota con su caña, que hace
//  de cursor (como el guante del saco de boxeo, guide/boxGlove.ts). Es el
//  guante blanco de la mascota, con su puño de borde enrollado, cerrado sobre
//  el mango de corcho de la caña (mascot/rod.ts, aquí más corta), en 3D y con
//  el dithering de 1 bit de la mascota (puntos de 2 px; 1 en móvil).
//
//  · Se ve desde arriba y un poco desde delante (TILT), como el laguito: lo
//    alto sube en la pantalla. Así el sedal cuelga de la punta "hacia abajo" y
//    el corcho, colgando, queda encima de su sombra en el agua.
//  · El punto del agua que queda bajo la punta de la caña es el "cursor" (donde
//    cae el corcho): la mano se coloca para que ese punto quede justo bajo el
//    puntero (ella queda al lado, abajo a la derecha).
//  · Sigue al puntero y se ladea con la inercia (y el corcho, colgando, se
//    balancea); aparece creciendo y se va encogiendo.
//  · lower: la caña baja (el corcho llega al agua) o sube · jerk: un tirón
//    hacia arriba (¡clic!) · bend: lo que se dobla cuando tira algo · reel: la
//    manivela gira · cheer: lo celebra · shake: "ahí no" (no hay agua).
//  Se pinta en el lienzo del laguito (river.ts), encima del agua y debajo de
//  lo que sale del agua. En calma: sin inercia, sin balanceo ni rebotes.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { createDither } from '../mascot/dither';
import { addLights, ROUGH } from '../mascot/model';
import { COLORES as C } from '../mascot/look';
import { buildRod } from '../mascot/rod';

type Pt = { x: number; y: number };

const FOV = 35;            // la perspectiva (como el guante de boxeo)
const TILT = 0.55;         // rad: lo que se inclina la vista (0 = desde arriba del todo): lo alto sube en la pantalla
const ROD_LEN = 2.3;       // el largo de la caña (unidades de la mascota; la que llevaba ella en la mano, 3,4)
const LINE = 1.15;         // lo que cuelga el sedal de la punta (unidades)
const AIR = { h: 0.95, pitch: 0.36 }; // la caña arriba: la mano a esa altura del agua y la caña así de levantada (rad)
const LOW = { h: 0.6, pitch: 0.06 };  // la caña bajada: el corcho, en el agua
const YAW = 0.42;          // hacia dónde apunta: hacia arriba y un poco a la izquierda (rad)…
const YAW_X = 0.55;        // …y más hacia el lado por el que vas (como si estuvieras de pie abajo, en medio)
const ROLL = 0.85;         // lo que gira el puño sobre la caña: los dedos, hacia arriba (que se vean desde aquí)
const LEAN = 0.3;          // lo que se ladea al moverla rápido (rad, como mucho)
const SWING = 26;          // lo que se balancea el corcho colgando (px, como mucho)
const GROW = 0.32, SHRINK = 0.22; // s que tarda en aparecer (crece pasándose un pelín) y en irse

/** El puño cerrado sobre el mango, en el marco de la caña: x hacia la punta, y a la izquierda, z hacia arriba (el
 *  cielo). Es el guante de la mascota (model.ts → makeArm: blanco, dedos gorditos de largos distintos, el pulgar corto
 *  y gordo y el puño con el borde enrollado), cerrado sobre el mango de corcho: los cuatro dedos lo rodean por la
 *  izquierda, uno detrás de otro (del índice, delante, al meñique); el dorso, a la derecha; el pulgar, encima, a lo
 *  largo de la caña, y el puño del guante sale hacia atrás (hacia la muñeca), con el borde enrollado y por dentro gris */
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
  // el puño del guante, hacia la muñeca (atrás, a la derecha y un poco abajo): un poco más ancho hacia el codo, con el
  // borde enrollado y, por dentro, gris (como el del guante de boxeo)
  const w = new THREE.Vector3(-0.8, -0.5, -0.25).normalize();
  const along = new THREE.Quaternion().setFromUnitVectors(Y, w);
  const base = new THREE.Vector3(-0.08, -0.1, 0);
  const at = (k: number) => base.clone().addScaledVector(w, k).toArray() as [number, number, number];
  add(new THREE.CylinderGeometry(0.235, 0.2, 0.26, 28), at(0.3), [1, 1, 1], along);
  add(new THREE.TorusGeometry(0.232, 0.034, 8, 28), at(0.43), [1, 1, 1], new THREE.Quaternion().setFromUnitVectors(Z, w));
  add(new THREE.CircleGeometry(0.21, 28), at(0.432), [1, 1, 1], new THREE.Quaternion().setFromUnitVectors(Z, w), inside);
  return g;
}

export interface Hand {
  /** el punto del agua que va bajo la punta de la caña (px de pantalla): el puntero */
  to(x: number, y: number, snap?: boolean): void;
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
  setSize(W: number, H: number, w: number, h: number, narrow: boolean): void;
  /** dónde están (px de pantalla): la punta, el corcho colgando, el punto del agua bajo la punta y la mano (su sombra) */
  readonly tip: Pt; readonly air: Pt; readonly ground: Pt; readonly palm: Pt;
  /** lo que mide (px por unidad de la mascota: para la sombra de la mano) y si se ve */
  readonly unit: number; readonly shown: number;
  dispose(): void;
}

const easeOutBack = (k: number) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Un muelle críticamente amortiguado (llega sin pasarse): w = lo rápido */
const spring = (s: { x: number; v: number }, to: number, w: number, dt: number) => {
  s.v += (w * w * (to - s.x) - 2 * w * s.v) * dt;
  s.x += s.v * dt;
};

export function createHand(renderer: THREE.WebGLRenderer, reduced: boolean): Hand {
  const scene = new THREE.Scene();
  addLights(scene);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 10000);
  const dither = createDither(renderer);
  const fx = { sil: 0, dissolve: 0, noise: 0, flash: 0, outline: 1 }; // con contorno: que se lea encima del agua

  // aim: dónde está y lo que mide · view: la vista inclinada · body: la mano, a su altura del agua · yawG / pitchG:
  // hacia dónde apunta la caña y lo levantada que va · grip: el puño y la caña (x = a lo largo de la caña)
  const aim = new THREE.Group(), view = new THREE.Group(), body = new THREE.Group();
  const yawG = new THREE.Group(), pitchG = new THREE.Group(), grip = new THREE.Group();
  view.rotation.x = -TILT;
  aim.add(view); view.add(body); body.add(yawG); yawG.add(pitchG); pitchG.add(grip);
  grip.add(buildFist());
  const rod = buildRod(ROD_LEN);
  rod.root.rotation.z = -Math.PI / 2; // su +y, a lo largo de la caña (x); el carrete, encima (z)
  grip.add(rod.root);
  scene.add(aim);
  aim.visible = false;

  let W = 1, H = 1, D = 1, U = 90;
  let tx = 0, ty = 0, px = 0, py = 0, vx = 0, vy = 0, placed = false, on = false, vis = 0, time = 0;
  const low = { x: 0, v: 0 }, bend = { x: 0, v: 0 }, jerk = { x: 0, v: 0 }, bob = { x: 0, v: 0 };
  let lowTo = 0, bendTo = 0, reeling = false, crank = 0, cheerT = -1, shakeT = -1;
  const swing = { x: 0, y: 0, vx: 0, vy: 0 }, tipV = { x: 0, y: 0 }, lastTip = { x: 0, y: 0 };
  const out = { tip: { x: 0, y: 0 }, air: { x: 0, y: 0 }, ground: { x: 0, y: 0 }, palm: { x: 0, y: 0 } };
  const v3 = new THREE.Vector3(), w3 = new THREE.Vector3(), t3 = new THREE.Vector3();

  const project = (p: THREE.Vector3, o: Pt) => {
    v3.copy(p).project(camera);
    o.x = ((v3.x + 1) / 2) * W; o.y = ((1 - v3.y) / 2) * H;
    return o;
  };
  /** El punto del agua bajo la punta (en el mundo) */
  const groundOf = (o: THREE.Vector3) => { rod.tip.getWorldPosition(o); view.worldToLocal(o); o.z = 0; return view.localToWorld(o); };
  const tmp = { x: 0, y: 0 };
  /** Coloca la mano para que el punto del agua bajo la punta quede en (x, y) (dos pasadas: con perspectiva no es lineal) */
  const place = (x: number, y: number) => {
    aim.position.set(x, -y, 0);
    for (let i = 0; i < 2; i++) {
      aim.updateMatrixWorld(true);
      groundOf(w3);
      project(w3, tmp);
      const k = (D - w3.z) / D; // a esa profundidad, un px de pantalla es esto en el mundo
      aim.position.x += (x - tmp.x) * k;
      aim.position.y -= (y - tmp.y) * k;
    }
    aim.updateMatrixWorld(true);
  };

  const hand: Hand = {
    to(x, y, snap = false) {
      tx = x; ty = y;
      if (snap || !placed) { px = x; py = y; vx = vy = 0; swing.x = swing.y = swing.vx = swing.vy = 0; placed = true; }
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
      aim.visible = vis > 0.001;
      // la velocidad del puntero (suavizada): para ladearla con la inercia
      if (dt > 0) {
        const k = 1 - Math.exp(-dt * 10);
        vx += ((tx - px) / dt - vx) * k; vy += ((ty - py) / dt - vy) * k;
      }
      px = tx; py = ty;
      spring(low, lowTo, reduced ? 30 : 15, dt);
      spring(bend, bendTo, 16, dt);
      spring(jerk, 0, 10, dt);
      spring(bob, 0, 6, dt);
      if (reeling) { crank += dt * 18; rod.crank(crank); }
      const sway = (v: number, m: number) => (reduced ? 0 : clamp(v, -m, m));
      let yaw = Math.PI / 2 + YAW + (YAW_X * (W / 2 - px)) / Math.max(1, W) + sway(-vx / 1800, LEAN);
      let pitch = AIR.pitch + (LOW.pitch - AIR.pitch) * low.x + jerk.x * 0.9 + sway(vy / 2600, LEAN * 0.5);
      let h = AIR.h + (LOW.h - AIR.h) * low.x + jerk.x * 0.22;
      if (!reduced) h += Math.sin(time * 1.7) * 0.015 * (1 - low.x); // respira un poco (colgando, el corcho se mece)
      // lo celebra: la caña arriba, dando saltitos y meneándola
      if (cheerT >= 0) {
        cheerT += dt;
        const k = Math.min(1, cheerT / 1.3), env = Math.sin(k * Math.PI);
        if (!reduced) { pitch += 0.55 * env; h += Math.abs(Math.sin(cheerT * 11)) * 0.22 * env; yaw += Math.sin(cheerT * 9) * 0.3 * env; }
        if (k >= 1) cheerT = -1;
      }
      // "ahí no": un meneo de lado a lado
      if (shakeT >= 0) {
        shakeT += dt;
        const k = Math.min(1, shakeT / 0.36);
        yaw += Math.sin(k * Math.PI * 4) * 0.14 * (1 - k);
        if (k >= 1) shakeT = -1;
      }
      body.position.z = h;
      yawG.rotation.z = yaw;
      pitchG.rotation.y = -pitch;
      grip.rotation.x = ROLL + sway(vx / 3500, 0.25); // y gira un poco más sobre la caña al moverla de lado
      rod.bend(-bend.x);
      const g = on ? easeOutBack(vis) : vis; // crece pasándose un pelín · encoge seguido
      aim.scale.setScalar(U * Math.max(0.001, g));
      place(px, py);
      // dónde quedan las cosas en la pantalla: la punta, el agua de debajo, el corcho colgando y la mano (su sombra)
      rod.tip.getWorldPosition(w3); project(w3, out.tip);
      t3.copy(w3); view.worldToLocal(t3); // la punta, en la vista: z = su altura sobre el agua
      w3.set(t3.x, t3.y, 0); view.localToWorld(w3); project(w3, out.ground);
      w3.set(t3.x, t3.y, Math.max(0, t3.z - LINE)); view.localToWorld(w3); project(w3, out.air);
      body.getWorldPosition(w3); view.worldToLocal(w3); w3.z = 0; view.localToWorld(w3); project(w3, out.palm);
      // el corcho colgando se balancea: va detrás de la punta cuando la mueves y vuelve (un péndulo)
      if (dt > 0) {
        const k = 1 - Math.exp(-dt * 14);
        const nvx = (out.tip.x - lastTip.x) / dt, nvy = (out.tip.y - lastTip.y) / dt;
        const ax = nvx - tipV.x, ay = nvy - tipV.y;
        tipV.x += (nvx - tipV.x) * k; tipV.y += (nvy - tipV.y) * k;
        if (!reduced && placed && vis > 0.5) {
          swing.vx += (-40 * swing.x - 4.5 * swing.vx) * dt - ax * 0.1 * k;
          swing.vy += (-40 * swing.y - 4.5 * swing.vy) * dt - ay * 0.05 * k;
          swing.x = clamp(swing.x + swing.vx * dt, -SWING, SWING);
          swing.y = clamp(swing.y + swing.vy * dt, -SWING * 0.4, SWING * 0.4);
        } else { swing.x = swing.y = swing.vx = swing.vy = 0; }
      }
      lastTip.x = out.tip.x; lastTip.y = out.tip.y;
      const hang = 1 - low.x; // al bajar la caña, el corcho deja de balancearse
      out.air.x += swing.x * hang; out.air.y += swing.y * hang;
    },
    render(t) {
      if (vis > 0.001) dither.render(scene, camera, fx, t, false);
    },
    setSize(w0, h0, w, h, narrow) {
      W = w0; H = h0;
      dither.setSize(w, h);
      U = narrow ? clamp(W * 0.22, 64, 96) : clamp(H * 0.14, 90, 140);
      D = H / 2 / Math.tan((FOV * Math.PI) / 360); // a esa distancia, 1 unidad del mundo = 1 px en z = 0
      camera.aspect = W / H;
      camera.position.set(W / 2, -H / 2, D);
      camera.near = D * 0.05; camera.far = D * 4;
      camera.lookAt(W / 2, -H / 2, 0);
      camera.updateProjectionMatrix();
    },
    get tip() { return out.tip; },
    get air() { return out.air; },
    get ground() { return out.ground; },
    get palm() { return out.palm; },
    get unit() { return U; },
    get shown() { return vis; },
    dispose() {
      dither.dispose();
      scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    },
  };
  return hand;
}
