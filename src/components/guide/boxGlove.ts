// ─────────────────────────────────────────────────────────────
//  Saco de boxeo: el puño.
//
//  Mientras dura el truco, el cursor es un guante de boxeo en 3D, con el
//  mismo dithering y la misma luz que la mascota. Sus nudillos son la punta
//  del "cursor" (donde haces clic) y SIEMPRE apunta a la cabeza de la
//  mascota. Se ve con perspectiva (lo cercano, más grande) y la cabeza está
//  un poco detrás de la pantalla (DEPTH): lejos de ella se ve casi de perfil
//  y, encima de la cara, apunta hacia dentro y delante queda el puño de tela,
//  más grande, con sus dos rayas; nunca se ve de frente (SIDE). Como el de la
//  referencia de sebg.ch, pero el modelo es nuestro. Al moverlo se ladea con la inercia y al pegar (hit) lanza un
//  puñetazo corto girando un poco. Aparece creciendo desde nada y se va
//  encogiendo (al empezar y acabar el truco, y al entrar o salir el ratón de
//  la ventana). En pantallas táctiles aparece donde tocas.
//
//  Va en su propio lienzo, encima de todo y sin recibir el ratón (como la ropa
//  de la 404, dressUp.ts). Diseño propio: guante gris con el puño de tela
//  clara, dos franjas oscuras y el borde enrollado.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { createDither } from '../mascot/dither';
import { addLights, ROUGH } from '../mascot/model';
import { COLORES as C } from '../mascot/look';
import type { Mascot } from '../mascot/Mascot';

const pix = () => (matchMedia('(max-width: 720px)').matches ? 1 : 2); // puntos de 2 px (1 en móvil), como la mascota
const SIZE = 0.8;    // tamaño (1 = mide unas 1,8 unidades del muñeco); 0,8 ≈ tres cuartos del ancho de su cabeza
const FOV = 35;      // perspectiva de la cámara (grados): más = lo cercano se ve aún más grande
const DEPTH = 0.65;  // a qué profundidad queda la cabeza, detrás de la pantalla (unidades del muñeco)
const SIDE = 1.0;    // encima de la cara apunta como si estuviera al menos a esta distancia del centro: se ve de lado, nunca de frente
const PUNCH = 0.2;   // s que dura el puñetazo
const REACH = 0.4;   // cuánto avanza al pegar (unidades del guante)
const TURN = 12;     // lo rápido que se gira hacia la mascota (por segundo)
const LEAN = 0.5;    // lo que se ladea al moverlo rápido (rad como mucho)
const TWIST = 0.7;   // lo que gira sobre sí mismo al pegar (rad)
const GROW = 0.32;   // s que tarda en aparecer (crece pasándose un pelín) …
const SHRINK = 0.24; // … y en irse (encoge hasta desaparecer)

/** El guante, apuntando hacia +x (los nudillos en el origen) y con el pulgar hacia arriba (+y) y hacia delante */
function buildGlove() {
  const mat = (hex: string, rough: number) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough });
  const leather = mat(C.boxeo, ROUGH.guante), cloth = mat(C.guante, ROUGH.tela), band = mat(C.raya, ROUGH.oscuro);
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number], s: [number, number, number] = [1, 1, 1], r: [number, number, number] = [0, 0, 0]) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(...p); o.scale.set(...s); o.rotation.set(...r);
    g.add(o);
  };
  const along = Math.PI / 2; // los cilindros y cápsulas van de pie (y): girados, a lo largo del guante (x)
  const ink = new THREE.MeshBasicMaterial({ color: '#000000' }); // raya de tinta (como las de la cara)
  // el puño acolchado y, delante, los nudillos (más gordos)
  add(new THREE.SphereGeometry(0.5, 28, 20), leather, [-0.66, 0, 0], [1.08, 0.9, 0.86]);
  add(new THREE.SphereGeometry(0.45, 28, 20), leather, [-0.4, 0.03, 0], [0.84, 0.97, 0.92]);
  // el pulgar: arriba y hacia la cámara, de la muñeca hacia los nudillos (un poco caído), con su pliegue de tinta
  const thumb: [number, number, number] = [0, 0, -along - 0.25];
  add(new THREE.CapsuleGeometry(0.17, 0.3, 6, 14), leather, [-0.7, 0.3, 0.28], [1, 1, 1], thumb);
  add(new THREE.CapsuleGeometry(0.022, 0.4, 4, 8), ink, [-0.68, 0.15, 0.415], [1, 1, 1], thumb);
  // el puño de tela: claro, con dos franjas oscuras y el borde enrollado
  add(new THREE.CylinderGeometry(0.37, 0.4, 0.7, 28), cloth, [-1.48, 0, 0], [1, 1, 1], [0, 0, along]);
  add(new THREE.CylinderGeometry(0.405, 0.41, 0.12, 28), band, [-1.36, 0, 0], [1, 1, 1], [0, 0, along]);
  add(new THREE.CylinderGeometry(0.395, 0.4, 0.12, 28), band, [-1.6, 0, 0], [1, 1, 1], [0, 0, along]);
  add(new THREE.TorusGeometry(0.375, 0.05, 8, 28), cloth, [-1.83, 0, 0], [1, 1, 1], [0, along, 0]);
  add(new THREE.CircleGeometry(0.33, 28), leather, [-1.835, 0, 0], [1, 1, 1], [0, -along, 0]); // por dentro (cerrado, gris)
  return g;
}

interface Opts {
  mascot: Mascot;
  reduced: boolean;
  /** dónde estaba el puntero al empezar (si se sabe) */
  at?: { x: number; y: number } | null;
}

const easeOutBack = (k: number) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;

export function boxGlove({ mascot, reduced, at }: Opts) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '75', imageRendering: 'pixelated' });
  document.body.append(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: false });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  addLights(scene);
  // cámara con perspectiva, en px de pantalla: lo que está en z = 0 se ve en (x, y) a su tamaño; lo cercano, mayor
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 10000);
  const dither = createDither(renderer);
  const fx = { sil: 0, dissolve: 0, noise: 0, flash: 0 };

  // aim: apunta a la cabeza (en 3D) · lean: se ladea con la inercia · glove: el puñetazo (avanza y gira)
  const aim = new THREE.Group(), lean = new THREE.Group(), glove = buildGlove();
  lean.add(glove);
  aim.add(lean);
  scene.add(aim);
  aim.visible = false;
  const fwd = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3();
  const basis = new THREE.Matrix4(), want = new THREE.Quaternion();

  let x = at?.x ?? 0, y = at?.y ?? 0, shown = !!at, vis = 0, aimed = false, punchT = -1, side0 = 1;
  let vx = 0, vy = 0, px = x, py = y; // velocidad del puntero (suavizada), para ladearlo
  let raf = 0, last = 0, t0 = 0, dying = false, dead = false, W = 0, H = 0;

  const resize = () => {
    W = innerWidth; H = innerHeight;
    const P = pix();
    const w = Math.max(2, Math.round(W / P)), h = Math.max(2, Math.round(H / P));
    renderer.setSize(w, h, false);
    dither.setSize(w, h);
    const D = H / 2 / Math.tan((FOV * Math.PI) / 360); // a esa distancia, 1 unidad = 1 px en z = 0
    camera.aspect = W / H;
    camera.position.set(W / 2, -H / 2, D);
    camera.near = D * 0.05; camera.far = D * 4;
    camera.lookAt(W / 2, -H / 2, 0);
    camera.updateProjectionMatrix();
    kick();
  };

  const dispose = () => {
    dead = true;
    cancelAnimationFrame(raf);
    renderer.dispose();
    dither.dispose();
    canvas.remove();
  };

  const frame = (now: number) => {
    raf = 0;
    if (dead || document.hidden) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now; t0 += dt;
    // aparece creciendo (pasándose un pelín) y se va encogiendo
    vis = reduced ? +shown : Math.max(0, Math.min(1, vis + (shown ? dt / GROW : -dt / SHRINK)));
    aim.visible = vis > 0.001;
    if (aim.visible) {
      const head = mascot.anchor('head');
      const u = head.unit * SIZE; // px por unidad del guante
      // hacia la cabeza: en la pantalla (con la y hacia arriba) y hacia dentro, donde está ella (DEPTH). Encima de
      // la cara, como si estuviera un poco más lejos del centro (SIDE): así se ve de lado, como en la referencia
      let dx = head.x - x, dy = -(head.y - y);
      const d = Math.hypot(dx, dy), min = SIDE * head.unit;
      if (d < min) {
        if (d > 0.5) { dx *= min / d; dy *= min / d; }
        else { dx = side0 * min; dy = 0; }
      }
      side0 = dx >= 0 ? 1 : -1;
      fwd.set(dx, dy, -DEPTH * head.unit).normalize();
      // la base: adelante = fwd · arriba = lo más parecido a la vertical de la pantalla · el lado = adelante × arriba
      up.set(0, 1, 0).addScaledVector(fwd, -fwd.y).normalize();
      side.crossVectors(fwd, up);
      want.setFromRotationMatrix(basis.makeBasis(fwd, up, side));
      if (!aimed || reduced) { aim.quaternion.copy(want); aimed = true; }
      else aim.quaternion.slerp(want, 1 - Math.exp(-dt * TURN));
      // se ladea con la inercia: al moverlo deprisa gira un poco sobre sí mismo y cabecea, y luego se endereza
      if (dt > 0) {
        const k = 1 - Math.exp(-dt * 10);
        vx += ((x - px) / dt - vx) * k; vy += ((y - py) / dt - vy) * k;
      }
      px = x; py = y;
      const sway = (v: number) => (reduced ? 0 : Math.max(-LEAN, Math.min(LEAN, v / 2500)));
      lean.rotation.set(sway(vx), 0, sway(-vy) * 0.6);
      // el puñetazo: avanza hacia la cabeza girando un poco (como un golpe de verdad) y vuelve
      let k = 0;
      if (punchT >= 0) { punchT += dt; k = Math.sin(Math.min(1, punchT / PUNCH) * Math.PI); if (punchT >= PUNCH) punchT = -1; }
      const g = shown ? easeOutBack(vis) : vis; // crece pasándose un pelín · encoge seguido
      aim.position.set(x, -y, 0);
      aim.scale.set(u * g * (1 + 0.06 * k), u * g, u * g);
      glove.position.x = REACH * k;
      glove.rotation.x = -TWIST * k;
    }
    dither.render(scene, camera, fx, t0);
    if (dying && vis <= 0) { dispose(); return; }
    if (shown || vis > 0) raf = requestAnimationFrame(frame); // la mascota se mueve (se balancea): el guante la sigue
    else last = 0;
  };
  const kick = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); };

  const onMove = (e: PointerEvent) => { if (e.pointerType === 'mouse') { x = e.clientX; y = e.clientY; shown = true; kick(); } };
  const onOut = (e: MouseEvent) => { if (!e.relatedTarget) { shown = false; kick(); } }; // el ratón sale de la ventana
  const onVisible = () => { if (!document.hidden) { last = 0; kick(); } };
  addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('mouseout', onOut);
  document.addEventListener('visibilitychange', onVisible);
  addEventListener('resize', resize);
  resize();

  return {
    /** un golpe en (px, py): el guante va ahí (con el dedo, aparece) y lanza el puñetazo */
    hit(px: number, py: number) {
      if (dying) return;
      x = px; y = py; shown = true;
      if (!reduced) punchT = 0;
      kick();
    },
    /** se acaba: encoge hasta desaparecer y se borra */
    stop() {
      if (dying || dead) return;
      dying = true; shown = false;
      removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseout', onOut);
      document.removeEventListener('visibilitychange', onVisible);
      removeEventListener('resize', resize);
      if (reduced || vis <= 0 || document.hidden) dispose(); else kick();
    },
  };
}
