// ─────────────────────────────────────────────────────────────
//  "Vísteme": el easter egg de la página 404.
//
//  La mascota sale vestida con toda su ropa (gorro, gafas, auriculares y
//  corbata), se asusta y la ropa sale volando: flota por la pantalla dando
//  vueltas, como sin gravedad, y rebota en los bordes (nunca se sale). Hay
//  que cogerla (arrastrar) y lanzársela (o dejársela) en la cabeza: se la
//  vuelve a poner con un "pop". Con todo puesto da las gracias y señala el
//  botón de volver al inicio. Si la agitas (la arrastras adelante y atrás
//  rápido), se le vuelve a caer lo que lleve puesto. Y si estornuda (clic en
//  la nariz), con el "¡achís!" le sale todo volando: sneeze() desde Guide.tsx.
//
//  La ropa voladora se pinta en su propio lienzo, encima de todo y sin recibir
//  el ratón (se coge mirando a qué distancia está el puntero), con el mismo
//  dithering y la misma luz que la mascota.
//  Con "reducir movimiento": la ropa se queda quieta repartida por la pantalla.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { createDither } from '../mascot/dither';
import { addLights } from '../mascot/model';
import { OUTFIT_NAMES, type OutfitName } from '../mascot/outfit';
import type { Mascot } from '../mascot/Mascot';
import { sfx } from '../../lib/sound';

interface Opts {
  mascot: Mascot;
  reduced: boolean;
  /** la mascota dice una frase y la deja puesta */
  say: (text: string) => void;
  lost: string;
  thanks: string;
  /** cursores de la mano en pixel art (abierta / agarrando) */
  cursor: { open: string; closed: string };
  /** se lo ha puesto todo */
  onDone: () => void;
  /** se le ha caído la ropa (otra vez) */
  onLost: () => void;
}

// cada punto del dithering: 2×2 px en escritorio y 1×1 en móvil (como la mascota, Mascot.ts)
const narrow = () => matchMedia('(max-width: 720px)').matches;
const pix = () => (narrow() ? 1 : 2);
const SHED_AT = 1900;   // ms desde que sale hasta que se le cae la ropa
const SPEED = 950;      // px/s: con lo que sale volando (más un poco al azar)
const DRAG = 1.1;       // lo que frena en el aire (por segundo): más bajo = vuela más lejos
const DRIFT = 50;       // px/s: lo que flota cuando ya ha frenado
const CATCH = 1.45;     // radio de acierto alrededor de la cabeza, en unidades del muñeco
const MAX_THROW = 2400; // px/s: tope al lanzarla
// en móvil, la ropa que vuela va un poco más pequeña (el gorro, sobre todo: se veía enorme)
const FLY_NARROW: Partial<Record<OutfitName, number>> = { hat: 0.68 };
const BOUNCE = 0.7;     // lo que conserva al rebotar en un borde
// con "reducir movimiento": dónde se queda cada prenda (fracción de la pantalla), en escritorio y en móvil
const STILL_WIDE = [[0.57, 0.66], [0.53, 0.2], [0.6, 0.42], [0.68, 0.17]];
const STILL_NARROW = [[0.3, 0.46], [0.76, 0.42], [0.7, 0.56], [0.22, 0.58]];

type Piece = {
  name: OutfitName; obj: THREE.Group;
  k: number;    // su tamaño en vuelo (1 = el que tiene puesta)
  r: number;    // radio para cogerla (px)
  m: number;    // lo que mide desde el centro hasta el borde (px): no se sale de la pantalla
  x: number; y: number; vx: number; vy: number;
  w: THREE.Vector3; age: number; seed: number;
  touched: boolean; // solo se la pone si se la has lanzado tú (flotando sola por la cabeza, no)
};

export function dressUp({ mascot, reduced, say, lost, thanks, cursor, onDone, onLost }: Opts) {
  // ── Lienzo propio, encima de todo ──
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '70', imageRendering: 'pixelated' });
  document.body.append(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: false });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  addLights(scene);
  // cámara en px de pantalla (y hacia arriba): (x, y) de la pantalla → (x, -y)
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, -2000, 2000);
  const dither = createDither(renderer);
  const fx = { sil: 0, dissolve: 0, noise: 0, flash: 0 };

  const pieces: Piece[] = [];
  let worn: OutfitName[] = [...OUTFIT_NAMES]; // lo que lleva puesto
  let held: Piece | null = null, grabDX = 0, grabDY = 0, lastX = 0, lastY = 0, lastT = 0, over = false, eatClick = false;
  let raf = 0, timer = 0, dead = false, t0 = 0, done = false, W = 0, H = 0;
  const html = document.documentElement;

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
    dither.render(scene, camera, fx, t0);
  };
  const resize = () => {
    W = innerWidth; H = innerHeight;
    const PIX = pix();
    const w = Math.max(2, Math.round(W / PIX)), h = Math.max(2, Math.round(H / PIX));
    renderer.setSize(w, h, false);
    dither.setSize(w, h);
    camera.right = W; camera.bottom = -H;
    camera.updateProjectionMatrix();
    for (const p of pieces) keepIn(p);
    draw();
  };

  // ── Se le cae la ropa: cada prenda sale de donde la lleva, hacia arriba y hacia fuera (o hacia donde la agitas).
  //    Con un estornudo (line), sin susto, más fuerte y diciendo esa frase en vez de la de siempre ──
  const shed = ({ dx = 0, dy = 0, line = '' } = {}) => {
    if (!worn.length) return false;
    if (!dx && !dy && !line) mascot.startle();
    sfx.whoosh();
    const len = Math.hypot(dx, dy), push = len > 0 ? { x: dx / len, y: dy / len } : null;
    worn.forEach((name, i) => {
      const a = mascot.anchor(name);
      const obj = mascot.item(name).clone();
      obj.visible = true;
      obj.scale.setScalar(1);
      const size = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
      const k = narrow() ? FLY_NARROW[name] ?? 0.9 : 1;
      const half = (Math.max(size.x, size.y, size.z) / 2) * a.unit * k;
      obj.quaternion.copy(a.q);
      scene.add(obj);
      // en abanico hacia arriba; si la agitas, sobre todo hacia donde iba la mano
      const ang = -Math.PI / 2 + (i - (worn.length - 1) / 2) * 0.6 + (Math.random() - 0.5) * 0.3;
      const sp = (SPEED + Math.random() * 350) * (line ? 1.25 : 1);
      let vx = Math.cos(ang) * sp - 180, vy = Math.sin(ang) * sp;
      if (push) { vx = vx * 0.5 + push.x * sp; vy = vy * 0.5 + push.y * sp - 200; }
      const p: Piece = {
        name, obj, k, r: Math.max(34, half * 0.8), m: half * 0.85,
        x: a.x, y: a.y, vx: reduced ? 0 : vx, vy: reduced ? 0 : vy,
        w: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(reduced ? 0 : 3 + Math.random() * 2),
        age: 0, seed: Math.random() * 100, touched: false,
      };
      if (reduced) { // sin vuelo: quietas en el hueco entre el 404 y la mascota (en móvil, entre el botón y el bocadillo)
        const [fx, fy] = (W < 720 ? STILL_NARROW : STILL_WIDE)[i % 4];
        p.x = W * fx; p.y = H * fy;
      }
      keepIn(p);
      pieces.push(p);
    });
    worn = [];
    mascot.wear([], true);
    if (done) { done = false; onLost(); }
    if (line) say(line);
    else setTimeout(() => { if (!dead && !worn.length) say(lost); }, reduced ? 0 : 600);
    draw();
    loop();
    return true;
  };
  mascot.onShake((dx, dy) => { if (!dead) shed({ dx, dy }); });

  // ── Coger y lanzar (el lienzo no recibe el ratón: se mira qué prenda hay debajo del puntero) ──
  const pick = (x: number, y: number) => {
    let best: Piece | null = null, bd = Infinity;
    for (const p of pieces) {
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < p.r && d < bd) { best = p; bd = d; }
    }
    return best;
  };
  const setOver = (o: boolean) => { if (o !== over) { over = o; html.classList.toggle('dress-over', o); } };
  const onMove = (e: PointerEvent) => {
    if (held) {
      const now = performance.now(), dt = Math.max(0.008, (now - lastT) / 1000);
      // velocidad de la mano (suavizada): con ella sale lanzada al soltar
      const vx = held.vx * 0.5 + ((e.clientX - lastX) / dt) * 0.5;
      const vy = held.vy * 0.5 + ((e.clientY - lastY) / dt) * 0.5;
      lastX = e.clientX; lastY = e.clientY; lastT = now;
      held.x = e.clientX + grabDX; held.y = e.clientY + grabDY;
      keepIn(held); // tampoco se puede sacar arrastrándola
      held.vx = vx; held.vy = vy;
      return;
    }
    setOver(!!pick(e.clientX, e.clientY));
  };
  const onDown = (e: PointerEvent) => {
    const p = pick(e.clientX, e.clientY);
    if (!p || held) return;
    e.preventDefault();
    e.stopPropagation();
    eatClick = true; // que el clic no llegue a lo que haya debajo (el botón, la mascota…)
    try { html.setPointerCapture(e.pointerId); } catch { /* sin captura: se suelta al salir */ }
    held = p;
    grabDX = p.x - e.clientX; grabDY = p.y - e.clientY;
    lastX = e.clientX; lastY = e.clientY; lastT = performance.now();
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
    if (performance.now() - lastT > 90) { p.vx = 0; p.vy = 0; } // la habías parado antes de soltarla
    const v = Math.hypot(p.vx, p.vy);
    if (v > MAX_THROW) { p.vx *= MAX_THROW / v; p.vy *= MAX_THROW / v; }
    if (reduced) p.vx = p.vy = 0;
    if (v > 600) sfx.whoosh();
    p.touched = true; // a partir de ahora, si llega a la cabeza, se la pone
    html.style.setProperty('--dress-cursor', cursor.open);
    tryCatch(p);
    loop();
  };
  const onClick = (e: MouseEvent) => {
    if (!eatClick) return;
    eatClick = false;
    e.preventDefault();
    e.stopPropagation();
  };
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('pointerdown', onDown, { capture: true });
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  html.addEventListener('lostpointercapture', release);
  addEventListener('blur', release);
  addEventListener('click', onClick, { capture: true });
  addEventListener('resize', resize);
  html.style.setProperty('--dress-cursor', cursor.open);

  // ── ¿Ha llegado a la cabeza? ──
  const tryCatch = (p: Piece) => {
    if (!p.touched) return;
    const h = mascot.anchor('head');
    if (Math.hypot(p.x - h.x, p.y - h.y) > CATCH * h.unit) return;
    scene.remove(p.obj);
    pieces.splice(pieces.indexOf(p), 1);
    worn.push(p.name);
    mascot.wear([...worn]); // se la pone con un "pop" y un saltito
    if (!held) setOver(false);
    if (!pieces.length) { done = true; say(thanks); onDone(); }
  };

  // ── Un fotograma: flotan, frenan hasta ir a la deriva, rebotan en los bordes y dan vueltas ──
  const q = new THREE.Quaternion(), axis = new THREE.Vector3();
  const update = (dt: number) => {
    for (const p of [...pieces]) {
      p.age += dt;
      if (p !== held && !reduced) {
        const v = Math.hypot(p.vx, p.vy);
        if (v > DRIFT) { const k = Math.exp(-dt * DRAG); p.vx *= k; p.vy *= k; } // frena hasta ir a la deriva
        // un poco de "corriente" para que nunca se quede quieta del todo
        p.vx += Math.sin(p.age * 0.7 + p.seed) * 22 * dt;
        p.vy += Math.cos(p.age * 0.53 + p.seed * 1.3) * 22 * dt;
        // en pasos cortos: por muy rápido que vaya, no atraviesa el borde
        const n = Math.max(1, Math.ceil((Math.hypot(p.vx, p.vy) * dt) / 20));
        for (let i = 0; i < n; i++) { p.x += (p.vx * dt) / n; p.y += (p.vy * dt) / n; keepIn(p); }
        if (p.w.length() > 0.9) p.w.multiplyScalar(Math.exp(-dt * 0.6)); // giro: frena hasta dar vueltas despacio
        tryCatch(p);
      } else keepIn(p);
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
      last = now; t0 += dt;
      update(dt);
      if (pieces.length && (!reduced || held)) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  const onVisible = () => { if (!document.hidden) loop(); };
  document.addEventListener('visibilitychange', onVisible);

  resize();
  timer = window.setTimeout(() => shed(), reduced ? 600 : SHED_AT);

  /** estornuda: si lleva algo puesto, se le vuela y dice `line` (devuelve si se le ha volado algo) */
  const sneeze = (line: string) => !dead && shed({ line });
  const stop = () => {
    if (dead) return;
    dead = true;
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    mascot.onShake(null);
    removeEventListener('resize', resize);
    removeEventListener('pointermove', onMove);
    removeEventListener('pointerdown', onDown, { capture: true });
    removeEventListener('pointerup', release);
    removeEventListener('pointercancel', release);
    html.removeEventListener('lostpointercapture', release);
    removeEventListener('blur', release);
    removeEventListener('click', onClick, { capture: true });
    document.removeEventListener('visibilitychange', onVisible);
    html.classList.remove('dress-over');
    html.style.removeProperty('--dress-cursor');
    renderer.dispose();
    dither.dispose();
    canvas.remove();
  };
  return { stop, sneeze };
}
