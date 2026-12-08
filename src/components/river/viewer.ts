// ─────────────────────────────────────────────────────────────
//  El visor 3D del cuaderno (la página de la derecha): lo que eliges en la
//  izquierda, en 3D, en color y con puntos (cel.ts, con el contorno gordo de
//  las casillas), moviéndose (su anim) y dando vueltas despacio. Se puede girar
//  arrastrando (con el ratón o el dedo), con inercia; al soltarlo, al rato,
//  vuelve a girar solo. Lo que aún no has pescado, en silueta.
//  Su propio lienzo WebGL: solo mientras el cuaderno está abierto (start/stop).
//  Puntos de 2 px en escritorio y 1 px en móvil. En calma: no gira solo ni se
//  mueve (sí se puede girar arrastrando).
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { addCatchLights, createCel } from './cel';
import { CATCHES, type CatchId } from './catalog';
import { buildCatch, disposeCatch, type CatchModel } from './models';

const NARROW = '(max-width: 720px)';
const SPIN = 0.55;   // lo que gira solo (rad/s)
const IDLE = 1.4;    // tras soltarlo, lo que tarda en volver a girar solo (s)

export function createViewer(canvas: HTMLCanvasElement, reduced: boolean) {
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: false });
  r.setPixelRatio(1);
  r.setClearColor(0x000000, 0);
  const cel = createCel(r, { outline: 2 });
  const scene = new THREE.Scene();
  addCatchLights(scene);
  const cam = new THREE.OrthographicCamera(-0.62, 0.62, 0.62, -0.62, -10, 10);
  let model: CatchModel | null = null, id: CatchId | null = null, sil = 0;
  let yaw = 0, pitch = 0.12, base = 0, vy = 0, idle = IDLE, t = 0, raf = 0, last = 0, running = false;
  const drag = { on: false, x: 0, y: 0, t: 0 };

  // el lienzo llena su caja, pero en puntos enteros (si no, se verían a medias)
  const box = canvas.parentElement ?? canvas;
  const resize = () => {
    const pix = matchMedia(NARROW).matches ? 1 : 2;
    const w = Math.max(2, Math.floor(box.clientWidth / pix)), h = Math.max(2, Math.floor(box.clientHeight / pix));
    r.setSize(w, h, false);
    canvas.style.width = `${w * pix}px`; canvas.style.height = `${h * pix}px`;
    cel.setSize(w, h);
    // el modelo mide 1 en su lado más largo: que quepa con margen en lo más corto del lienzo
    const a = w / h, s = 0.64;
    cam.left = -s * Math.max(1, a); cam.right = s * Math.max(1, a); cam.top = s * Math.max(1, 1 / a); cam.bottom = -s * Math.max(1, 1 / a);
    cam.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(() => { resize(); if (!running) draw(); });
  ro.observe(box);

  const draw = () => {
    if (!model) { r.clear(); return; }
    const fishy = CATCHES[id!].kind === 'fish';
    model.root.rotation.set(pitch + (model.face ? 0 : 0.18), base + yaw, 0);
    if (!reduced) {
      if (model.tail && fishy) model.tail.rotation.y = Math.sin(t * 9) * 0.35;
      model.anim?.(t);
    }
    cel.render(scene, cam, { sil, dissolve: 0 });
  };
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    if (!drag.on) {
      yaw += vy * dt;
      vy *= Math.pow(0.04, dt); // la inercia se apaga
      idle += dt;
      if (!reduced && idle > IDLE && Math.abs(vy) < 0.2) yaw += SPIN * dt * Math.min(1, (idle - IDLE) / 0.8);
      pitch += (0.12 - pitch) * Math.min(1, dt * 1.5); // y vuelve a su sitio
    }
    draw();
  };

  // girar arrastrando
  canvas.addEventListener('pointerdown', (e) => {
    drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.t = performance.now();
    vy = 0;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag.on) return;
    const now = performance.now(), dx = e.clientX - drag.x, dy = e.clientY - drag.y, dt = Math.max(0.008, (now - drag.t) / 1000);
    yaw += dx * 0.012;
    pitch = Math.max(-0.7, Math.min(0.9, pitch + dy * 0.008));
    vy = (dx * 0.012) / dt;
    drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
    if (!running) draw();
  });
  const up = () => { if (!drag.on) return; drag.on = false; idle = 0; vy = Math.max(-8, Math.min(8, vy)); canvas.classList.remove('dragging'); };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('lostpointercapture', up);

  return {
    /** Enseña algo (got = ya lo tienes; si no, en silueta). null = nada (el dato secreto) */
    show(next: CatchId | null, got: boolean) {
      if (next !== id) {
        if (model) { model.root.removeFromParent(); disposeCatch(model); model = null; }
        id = next;
        if (next) {
          model = buildCatch(next);
          scene.add(model.root);
          base = model.face ? -0.3 : CATCHES[next].kind === 'fish' ? -0.5 : -0.7;
          yaw = 0; vy = 0; idle = IDLE; t = model.pose ?? 0;
          if (reduced) model.anim?.(model.pose ?? 2.3);
        }
      }
      sil = got ? 0 : 1;
      draw();
    },
    start() { if (running) return; running = true; resize(); last = performance.now(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); },
    dispose() {
      this.stop();
      ro.disconnect();
      if (model) { model.root.removeFromParent(); disposeCatch(model); model = null; }
      cel.dispose(); r.dispose(); r.forceContextLoss();
    },
  };
}
export type Viewer = ReturnType<typeof createViewer>;
