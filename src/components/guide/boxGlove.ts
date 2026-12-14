// Saco de boxeo: mientras dura el truco, el cursor es un guante de boxeo en 3D (diseño propio). Sus nudillos son
// la punta del cursor y siempre apunta a la cabeza de la mascota, con perspectiva: lejos se ve de perfil y, encima
// de la cara, se mete hacia dentro. Se ladea con la inercia, lanza un puñetazo corto al pegar y aparece y se va
// creciendo y encogiendo. En pantallas táctiles sale donde tocas.

import * as THREE from 'three';
import { clamp, damp, easeOutBack } from '../../lib/math';
import { ROUGH } from '../mascot/light';
import { COLORES as C } from '../mascot/look';
import type { Mascot } from '../mascot/Mascot';
import { createOverlay } from './overlay';

const SIZE = 0.8;    // 1 = mide unas 1,8 unidades del muñeco
const FOV = 35;      // perspectiva de la cámara (grados): más = lo cercano se ve aún más grande
const DEPTH = 0.65;  // a qué profundidad queda la cabeza, detrás de la pantalla (unidades del muñeco)
const SIDE = 1.0;    // encima de la cara apunta como si estuviera al menos a esta distancia: nunca se ve de frente
const PUNCH = 0.2;   // segundos que dura el puñetazo
const REACH = 0.4;   // cuánto avanza al pegar (unidades del guante)
const TURN = 12;     // lo rápido que se gira hacia la mascota (por segundo)
const LEAN = 0.5;    // lo que se ladea al moverlo rápido (rad como mucho)
const TWIST = 0.7;   // lo que gira sobre sí mismo al pegar (rad)
const GROW = 0.32;   // segundos que tarda en aparecer…
const SHRINK = 0.24; // …y en irse

// ── El guante: apuntando hacia +x (nudillos en el origen), con el pulgar arriba y hacia delante ──

type V3 = [number, number, number];

function buildGlove() {
  const mat = (hex: string, rough: number) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough });
  const leather = mat(C.boxeo, ROUGH.guante), cloth = mat(C.guante, ROUGH.tela), band = mat(C.raya, ROUGH.oscuro);
  const ink = new THREE.MeshBasicMaterial({ color: '#000000' });

  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, at: V3, scale: V3 = [1, 1, 1], rot: V3 = [0, 0, 0]) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(...at);
    o.scale.set(...scale);
    o.rotation.set(...rot);
    g.add(o);
  };
  const along = Math.PI / 2; // cilindros y cápsulas van de pie (y): girados, a lo largo del guante (x)

  // el puño acolchado y, delante, los nudillos
  add(new THREE.SphereGeometry(0.5, 28, 20), leather, [-0.66, 0, 0], [1.08, 0.9, 0.86]);
  add(new THREE.SphereGeometry(0.45, 28, 20), leather, [-0.4, 0.03, 0], [0.84, 0.97, 0.92]);

  // el pulgar, con su pliegue de tinta
  const thumb: V3 = [0, 0, -along - 0.25];
  add(new THREE.CapsuleGeometry(0.17, 0.3, 6, 14), leather, [-0.7, 0.3, 0.28], [1, 1, 1], thumb);
  add(new THREE.CapsuleGeometry(0.022, 0.4, 4, 8), ink, [-0.68, 0.15, 0.415], [1, 1, 1], thumb);

  // el puño de tela: claro, con dos franjas oscuras, el borde enrollado y cerrado por dentro
  add(new THREE.CylinderGeometry(0.37, 0.4, 0.7, 28), cloth, [-1.48, 0, 0], [1, 1, 1], [0, 0, along]);
  add(new THREE.CylinderGeometry(0.405, 0.41, 0.12, 28), band, [-1.36, 0, 0], [1, 1, 1], [0, 0, along]);
  add(new THREE.CylinderGeometry(0.395, 0.4, 0.12, 28), band, [-1.6, 0, 0], [1, 1, 1], [0, 0, along]);
  add(new THREE.TorusGeometry(0.375, 0.05, 8, 28), cloth, [-1.83, 0, 0], [1, 1, 1], [0, along, 0]);
  add(new THREE.CircleGeometry(0.33, 28), leather, [-1.835, 0, 0], [1, 1, 1], [0, -along, 0]);
  return g;
}

// ── El cursor ──

interface Opts {
  mascot: Mascot;
  reduced: boolean;
  /** dónde estaba el puntero al empezar, si se sabe */
  at?: { x: number; y: number } | null;
}

export function boxGlove({ mascot, reduced, at }: Opts) {
  // cámara con perspectiva, en px de pantalla: lo que está en z = 0 se ve en (x, y) a su tamaño
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 10000);
  const overlay = createOverlay(camera, 75);

  // aim apunta a la cabeza (en 3D) · lean se ladea con la inercia · glove da el puñetazo
  const aim = new THREE.Group(), lean = new THREE.Group(), glove = buildGlove();
  lean.add(glove);
  aim.add(lean);
  overlay.scene.add(aim);
  aim.visible = false;

  const fwd = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3();
  const basis = new THREE.Matrix4(), want = new THREE.Quaternion();

  let x = at?.x ?? 0, y = at?.y ?? 0; // el puntero
  let px = x, py = y, vx = 0, vy = 0; // su posición anterior y su velocidad (suavizada)
  let shown = !!at;
  let vis = 0;                        // cuánto se ve (0 → 1)
  let aimed = false, lastSide = 1;
  let punchT = -1;                    // segundos de puñetazo (-1 = quieto)
  let raf = 0, last = 0, time = 0;
  let dying = false, dead = false;

  /** Gira hacia la cabeza, se ladea y avanza si está pegando */
  const place = (dt: number) => {
    const head = mascot.anchor('head');
    const u = head.unit * SIZE; // px por unidad del guante

    // ── Apuntar: en la pantalla (con la y hacia arriba) y hacia dentro, donde está la cabeza ──
    let dx = head.x - x, dy = -(head.y - y);
    const d = Math.hypot(dx, dy), min = SIDE * head.unit;
    if (d < min) { // encima de la cara: como si estuviera un poco más lejos del centro
      if (d > 0.5) {
        dx *= min / d;
        dy *= min / d;
      } else {
        dx = lastSide * min;
        dy = 0;
      }
    }
    lastSide = dx >= 0 ? 1 : -1;
    fwd.set(dx, dy, -DEPTH * head.unit).normalize();
    up.set(0, 1, 0).addScaledVector(fwd, -fwd.y).normalize(); // lo más parecido a la vertical de la pantalla
    side.crossVectors(fwd, up);
    want.setFromRotationMatrix(basis.makeBasis(fwd, up, side));
    if (!aimed || reduced) {
      aim.quaternion.copy(want);
      aimed = true;
    } else {
      aim.quaternion.slerp(want, damp(dt, TURN));
    }

    // ── Ladearse con la inercia ──
    if (dt > 0) {
      const k = damp(dt, 10);
      vx += ((x - px) / dt - vx) * k;
      vy += ((y - py) / dt - vy) * k;
    }
    px = x;
    py = y;
    const sway = (v: number) => (reduced ? 0 : clamp(v / 2500, -LEAN, LEAN));
    lean.rotation.set(sway(vx), 0, sway(-vy) * 0.6);

    // ── El puñetazo: avanza hacia la cabeza girando un poco y vuelve ──
    let k = 0;
    if (punchT >= 0) {
      punchT += dt;
      k = Math.sin(Math.min(1, punchT / PUNCH) * Math.PI);
      if (punchT >= PUNCH) punchT = -1;
    }
    const g = shown ? easeOutBack(vis, 1.4) : vis; // crece pasándose un pelín · encoge seguido
    aim.position.set(x, -y, 0);
    aim.scale.set(u * g * (1 + 0.06 * k), u * g, u * g);
    glove.position.x = REACH * k;
    glove.rotation.x = -TWIST * k;
  };

  const dispose = () => {
    dead = true;
    cancelAnimationFrame(raf);
    overlay.dispose();
  };

  const frame = (now: number) => {
    raf = 0;
    if (dead || document.hidden) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    time += dt;

    vis = reduced ? +shown : Math.max(0, Math.min(1, vis + (shown ? dt / GROW : -dt / SHRINK)));
    aim.visible = vis > 0.001;
    if (aim.visible) place(dt);
    overlay.render(time);

    if (dying && vis <= 0) return dispose();
    if (shown || vis > 0) raf = requestAnimationFrame(frame); // la mascota se balancea: el guante la sigue
    else last = 0;
  };
  const kick = () => {
    if (!raf && !dead) raf = requestAnimationFrame(frame);
  };

  const resize = () => {
    const { W, H } = overlay.resize();
    const D = H / 2 / Math.tan((FOV * Math.PI) / 360); // a esa distancia, 1 unidad = 1 px en z = 0
    camera.aspect = W / H;
    camera.position.set(W / 2, -H / 2, D);
    camera.near = D * 0.05;
    camera.far = D * 4;
    camera.lookAt(W / 2, -H / 2, 0);
    camera.updateProjectionMatrix();
    kick();
  };

  // ── Eventos ──
  const abort = new AbortController();
  const { signal } = abort;
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    x = e.clientX;
    y = e.clientY;
    shown = true;
    kick();
  }, { passive: true, signal });
  document.addEventListener('mouseout', (e) => { // el ratón sale de la ventana
    if (e.relatedTarget) return;
    shown = false;
    kick();
  }, { signal });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    last = 0;
    kick();
  }, { signal });
  addEventListener('resize', resize, { signal });
  resize();

  return {
    /** Un golpe en (hx, hy): el guante va ahí (con el dedo, aparece) y lanza el puñetazo */
    hit(hx: number, hy: number) {
      if (dying) return;
      x = hx;
      y = hy;
      shown = true;
      if (!reduced) punchT = 0;
      kick();
    },
    /** Se acaba: encoge hasta desaparecer y se borra */
    stop() {
      if (dying || dead) return;
      dying = true;
      shown = false;
      abort.abort();
      if (reduced || vis <= 0 || document.hidden) dispose();
      else kick();
    },
  };
}
