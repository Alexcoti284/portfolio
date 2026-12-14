// "Vísteme", el juego de la 404. La mascota sale vestida, se asusta y la ropa sale volando por la pantalla. Hay
// que cogerla y lanzársela a la cabeza. Con todo puesto da las gracias y señala el botón de volver. Si la agitas o
// estornuda, se le vuelve a caer. En calma, la ropa se queda quieta repartida por la pantalla.
//
// La ropa que vuela va en su propio lienzo, que no recibe el ratón: se coge mirando qué hay bajo el puntero.

import * as THREE from 'three';
import { isNarrow } from '../../lib/screen';
import { sfx } from '../../lib/sound';
import type { Mascot } from '../mascot/Mascot';
import { OUTFIT_NAMES, type OutfitName } from '../mascot/outfit';
import { createOverlay } from './overlay';
import { handCursor } from './PixelHand';

const SHED_AT = 1900;   // ms desde que sale hasta que se le cae la ropa
const SPEED = 950;      // px/s con los que sale volando (más un poco al azar)
const DRAG = 1.1;       // lo que frena en el aire (por segundo): más bajo = vuela más lejos
const DRIFT = 50;       // px/s que flota cuando ya ha frenado
const CATCH = 1.45;     // radio de acierto alrededor de la cabeza, en unidades del muñeco
const MAX_THROW = 2400; // px/s: tope al lanzarla
const BOUNCE = 0.7;     // lo que conserva al rebotar en un borde
const FLY_NARROW: Partial<Record<OutfitName, number>> = { hat: 0.68 }; // en móvil vuela un poco más pequeña
// en calma, dónde se queda cada prenda (fracción de la pantalla)
const STILL_WIDE = [[0.57, 0.66], [0.53, 0.2], [0.6, 0.42], [0.68, 0.17]];
const STILL_NARROW = [[0.3, 0.46], [0.76, 0.42], [0.7, 0.56], [0.22, 0.58]];

interface Opts {
  mascot: Mascot;
  reduced: boolean;
  /** id de la sección: al vestirla cambia su pose */
  section: string;
  /** la mascota dice una frase y la deja puesta */
  say: (text: string) => void;
  lost: string;
  thanks: string;
}

interface Piece {
  name: OutfitName;
  obj: THREE.Group;
  k: number;        // su tamaño en vuelo (1 = el que tiene puesta)
  r: number;        // radio para cogerla (px)
  m: number;        // del centro al borde (px): no se sale de la pantalla
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: THREE.Vector3; // giro
  age: number;
  seed: number;
  touched: boolean; // solo se la pone si se la has lanzado tú
}

export function dressUp({ mascot, reduced, section, say, lost, thanks }: Opts) {
  // cámara en px de pantalla (y hacia arriba): (x, y) de la pantalla → (x, -y)
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, -2000, 2000);
  const overlay = createOverlay(camera, 70);
  const cursor = { open: handCursor(false), closed: handCursor(true) };
  const html = document.documentElement;

  const pieces: Piece[] = [];
  let worn: OutfitName[] = [...OUTFIT_NAMES];
  let W = 0, H = 0, time = 0, raf = 0, timer = 0;
  let done = false, dead = false;

  // la que tienes cogida, y dónde y cuándo estaba el puntero
  let held: Piece | null = null;
  let grabX = 0, grabY = 0, lastX = 0, lastY = 0, lastT = 0;
  let over = false, eatClick = false;

  // ── La pose de la mascota ──

  /** Vestida: señala el botón de volver (en móvil queda encima) */
  const pointAtButton = () => {
    const el = document.getElementById(section);
    if (el) el.dataset.pose = 'point';
    mascot.set({ pose: 'point' });
    mascot.gesture(isNarrow() ? 'pointUp' : 'point');
  };

  /** Se le ha vuelto a caer: vuelve a saludar */
  const waveAgain = () => {
    const el = document.getElementById(section);
    if (el) delete el.dataset.pose;
    mascot.set({ pose: 'wave' });
  };

  // ── Dibujar ──

  /** Dentro de la pantalla: si toca un borde, rebota hacia dentro */
  const keepIn = (p: Piece) => {
    const mx = Math.min(p.m, W / 2), my = Math.min(p.m, H / 2);
    if (p.x < mx) { p.x = mx; p.vx = Math.abs(p.vx) * BOUNCE; }
    if (p.x > W - mx) { p.x = W - mx; p.vx = -Math.abs(p.vx) * BOUNCE; }
    if (p.y < my) { p.y = my; p.vy = Math.abs(p.vy) * BOUNCE; }
    if (p.y > H - my) { p.y = H - my; p.vy = -Math.abs(p.vy) * BOUNCE; }
  };

  const draw = () => {
    if (!W) return;
    const unit = mascot.anchor('head').unit;
    for (const p of pieces) {
      p.obj.position.set(p.x, -p.y, 0);
      p.obj.scale.setScalar(unit * p.k * (p === held ? 1.08 : 1));
    }
    overlay.render(time);
  };

  const resize = () => {
    ({ W, H } = overlay.resize());
    camera.right = W;
    camera.bottom = -H;
    camera.updateProjectionMatrix();
    for (const p of pieces) keepIn(p);
    draw();
  };

  // ── Se le cae la ropa ──

  /** Cada prenda sale de donde la lleva, en abanico hacia arriba (o hacia donde la agitas: dx, dy). Con "line" es
   *  un estornudo: sin susto, más fuerte y diciendo esa frase */
  const shed = ({ dx = 0, dy = 0, line = '' } = {}) => {
    if (!worn.length) return false;
    if (!dx && !dy && !line) mascot.startle();
    sfx.whoosh();
    const len = Math.hypot(dx, dy);
    const push = len > 0 ? { x: dx / len, y: dy / len } : null;

    worn.forEach((name, i) => {
      const a = mascot.anchor(name);
      const obj = mascot.item(name).clone();
      obj.visible = true;
      obj.scale.setScalar(1);
      const size = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
      const k = isNarrow() ? FLY_NARROW[name] ?? 0.9 : 1;
      const half = (Math.max(size.x, size.y, size.z) / 2) * a.unit * k;
      obj.quaternion.copy(a.q);
      overlay.scene.add(obj);

      const angle = -Math.PI / 2 + (i - (worn.length - 1) / 2) * 0.6 + (Math.random() - 0.5) * 0.3;
      const speed = (SPEED + Math.random() * 350) * (line ? 1.25 : 1);
      let vx = Math.cos(angle) * speed - 180, vy = Math.sin(angle) * speed;
      if (push) {
        vx = vx * 0.5 + push.x * speed;
        vy = vy * 0.5 + push.y * speed - 200;
      }
      const spin = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
        .normalize().multiplyScalar(reduced ? 0 : 3 + Math.random() * 2);

      const p: Piece = {
        name, obj, k, r: Math.max(34, half * 0.8), m: half * 0.85,
        x: a.x, y: a.y, vx: reduced ? 0 : vx, vy: reduced ? 0 : vy,
        w: spin, age: 0, seed: Math.random() * 100, touched: false,
      };
      if (reduced) { // sin vuelo: a un hueco fijo
        const [fx, fy] = (isNarrow() ? STILL_NARROW : STILL_WIDE)[i % 4];
        p.x = W * fx;
        p.y = H * fy;
      }
      keepIn(p);
      pieces.push(p);
    });

    worn = [];
    mascot.wear([], true);
    if (done) {
      done = false;
      waveAgain();
    }
    if (line) say(line);
    else setTimeout(() => { if (!dead && !worn.length) say(lost); }, reduced ? 0 : 600);
    draw();
    loop();
    return true;
  };

  // ── ¿Ha llegado a la cabeza? ──

  const tryCatch = (p: Piece) => {
    if (!p.touched) return;
    const h = mascot.anchor('head');
    if (Math.hypot(p.x - h.x, p.y - h.y) > CATCH * h.unit) return;
    overlay.scene.remove(p.obj);
    pieces.splice(pieces.indexOf(p), 1);
    worn.push(p.name);
    mascot.wear([...worn]); // con un "pop" y un saltito
    if (!held) setOver(false);
    if (!pieces.length) {
      done = true;
      say(thanks);
      pointAtButton();
    }
  };

  // ── Un fotograma: flotan, frenan hasta ir a la deriva, rebotan y dan vueltas ──

  const q = new THREE.Quaternion(), axis = new THREE.Vector3();

  const fly = (p: Piece, dt: number) => {
    const v = Math.hypot(p.vx, p.vy);
    if (v > DRIFT) {
      const k = Math.exp(-dt * DRAG);
      p.vx *= k;
      p.vy *= k;
    }
    // un poco de "corriente" para que nunca se quede quieta del todo
    p.vx += Math.sin(p.age * 0.7 + p.seed) * 22 * dt;
    p.vy += Math.cos(p.age * 0.53 + p.seed * 1.3) * 22 * dt;
    // en pasos cortos: por muy rápido que vaya, no atraviesa el borde
    const n = Math.max(1, Math.ceil((Math.hypot(p.vx, p.vy) * dt) / 20));
    for (let i = 0; i < n; i++) {
      p.x += (p.vx * dt) / n;
      p.y += (p.vy * dt) / n;
      keepIn(p);
    }
    if (p.w.length() > 0.9) p.w.multiplyScalar(Math.exp(-dt * 0.6)); // el giro frena hasta ir despacio
    tryCatch(p);
  };

  const update = (dt: number) => {
    for (const p of [...pieces]) {
      p.age += dt;
      if (p !== held && !reduced) fly(p, dt);
      else keepIn(p);
      if (!reduced && p.w.lengthSq() > 0) {
        axis.copy(p.w).normalize();
        q.setFromAxisAngle(axis, p.w.length() * dt * (p === held ? 0.3 : 1));
        p.obj.quaternion.premultiply(q);
      }
    }
    draw();
  };

  let last = 0;
  const loop = () => {
    if (raf || dead) return;
    last = performance.now();
    const step = (now: number) => {
      raf = 0;
      if (dead || document.hidden) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      update(dt);
      if (pieces.length && (!reduced || held)) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };

  // ── Coger y lanzar ──

  const pick = (x: number, y: number) => {
    let best: Piece | null = null, bestD = Infinity;
    for (const p of pieces) {
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < p.r && d < bestD) {
        best = p;
        bestD = d;
      }
    }
    return best;
  };

  const setOver = (next: boolean) => {
    if (next === over) return;
    over = next;
    html.classList.toggle('dress-over', next);
  };

  const onMove = (e: PointerEvent) => {
    if (!held) return setOver(!!pick(e.clientX, e.clientY));

    const now = performance.now(), dt = Math.max(0.008, (now - lastT) / 1000);
    // velocidad de la mano (suavizada): con ella sale lanzada al soltar
    const vx = held.vx * 0.5 + ((e.clientX - lastX) / dt) * 0.5;
    const vy = held.vy * 0.5 + ((e.clientY - lastY) / dt) * 0.5;
    lastX = e.clientX;
    lastY = e.clientY;
    lastT = now;
    held.x = e.clientX + grabX;
    held.y = e.clientY + grabY;
    keepIn(held); // tampoco se puede sacar arrastrándola
    held.vx = vx;
    held.vy = vy;
  };

  const onDown = (e: PointerEvent) => {
    const p = pick(e.clientX, e.clientY);
    if (!p || held) return;
    e.preventDefault();
    e.stopPropagation();
    eatClick = true; // que el clic no llegue a lo que haya debajo
    try { html.setPointerCapture(e.pointerId); } catch { /* sin captura: se suelta al salir */ }
    held = p;
    grabX = p.x - e.clientX;
    grabY = p.y - e.clientY;
    lastX = e.clientX;
    lastY = e.clientY;
    lastT = performance.now();
    p.vx = p.vy = 0;
    html.style.setProperty('--dress-cursor', cursor.closed);
    setOver(true);
    sfx.pop();
    loop();
  };

  const release = () => {
    if (!held) return;
    const p = held;
    held = null;
    setTimeout(() => { eatClick = false; }, 0); // el clic (si lo hay) llega justo después de soltar
    if (performance.now() - lastT > 90) p.vx = p.vy = 0; // la habías parado antes de soltarla
    const v = Math.hypot(p.vx, p.vy);
    if (v > MAX_THROW) {
      p.vx *= MAX_THROW / v;
      p.vy *= MAX_THROW / v;
    }
    if (reduced) p.vx = p.vy = 0;
    if (v > 600) sfx.whoosh();
    p.touched = true; // a partir de ahora, si llega a la cabeza, se la pone
    html.style.setProperty('--dress-cursor', cursor.open);
    tryCatch(p);
    loop();
  };

  // ── Eventos y arranque ──

  const abort = new AbortController();
  const { signal } = abort;
  addEventListener('pointermove', onMove, { passive: true, signal });
  addEventListener('pointerdown', onDown, { capture: true, signal });
  addEventListener('pointerup', release, { signal });
  addEventListener('pointercancel', release, { signal });
  html.addEventListener('lostpointercapture', release, { signal });
  addEventListener('blur', release, { signal });
  addEventListener('click', (e) => {
    if (!eatClick) return;
    eatClick = false;
    e.preventDefault();
    e.stopPropagation();
  }, { capture: true, signal });
  addEventListener('resize', resize, { signal });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loop(); }, { signal });

  html.style.setProperty('--dress-cursor', cursor.open);
  mascot.onShake((dx, dy) => { if (!dead) shed({ dx, dy }); });
  resize();
  timer = window.setTimeout(() => shed(), reduced ? 600 : SHED_AT);

  return {
    /** Si lleva algo puesto, se le vuela al estornudar y dice "line". Devuelve si se le ha volado */
    sneeze: (line: string) => !dead && shed({ line }),
    stop() {
      if (dead) return;
      dead = true;
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      abort.abort();
      mascot.onShake(null);
      html.classList.remove('dress-over');
      html.style.removeProperty('--dress-cursor');
      overlay.dispose();
    },
  };
}
