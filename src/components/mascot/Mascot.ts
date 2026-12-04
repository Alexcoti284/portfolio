// ─────────────────────────────────────────────────────────────
//  La mascota: control y animación (la forma está en model.ts, el filtro
//  de puntos en dither.ts, las poses y los trucos en motion.ts y lo que
//  se puede tocar a mano en look.ts).
//
//  Qué hace:
//  · Respira, parpadea, sigue el ratón y se gira hacia el contenido.
//  · Según la sección saluda (solo en el inicio, con una mano u otra al azar), explica con gestos (mano
//    abierta, señalar, mano levantada), lo cuenta ella con el índice levantado ("Sobre mí"), señala
//    los letreros desde la vagoneta (trayectoria) o se queda quieta; mueve la boca al hablar.
//  · Al cambiar de lado "camina" al ritmo del scroll (travel).
//  · Clic → se ríe y da un saltito · clic en la nariz (o pasarle el ratón por la nariz) → estornuda.
//  · Se puede arrastrar dentro de un área pequeña (sin estirarse), como un Mii: cuelga
//    de la cabeza, se balancea como un péndulo y los brazos van tiesos. Tiene inercia:
//    al soltarla (o lanzarla) se pasa de su sitio y rebota adelante y atrás hasta pararse.
//    En el círculo de tecnologías se mueve menos y, mientras la llevas, puede salirse
//    un poco del círculo por arriba.
//  · A los 15 s sin el ratón en la página o sin el foco se duerme (como sebg.ch): un bostezo pequeño (con
//    sonido), se le cierran los ojos y baja un poco la cabeza, que se balancea despacio; le salen "Zzz"
//    (Guide.tsx). Los brazos no se mueven. En cuanto el ratón vuelve a moverse por la página se despierta
//    de golpe, sorprendida y con un "pim" (sin tener que hacer clic).
//  · Trucos (menú del triple clic): motion.ts → choreograph.
//  · Ropa de cada sección (wear): se la pone con un "pop" y un saltito de contenta.
//  · Se pausa con la pestaña oculta y respeta "reducir movimiento".
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { sfx } from '../../lib/sound';
import { TRICK_TIME, type Trick } from './tricks';
import { buildModel, addLights, HEAD_Y, type ArmRig } from './model';
import { OUTFIT_NAMES, type OutfitName } from './outfit';
import { createDither } from './dither';
import { REST, WAVE, waveBeat, YAWN, NOD, GEST, GESTURES, TELL, RIDE, neutral, choreograph, lerp, clamp01, seg, easeIO, easeOutBack, type Arm, type Hand, type Pose, type Gesture } from './motion';

export type { Pose, OutfitName };
export type Side = 'left' | 'right' | 'corner';
export interface Mascot {
  set(o: { side?: Side; pose?: Pose }): void;
  /** Clic en la figura: 'nose' (la nariz), 'body' (el resto) o 'drag' (la estabas arrastrando) */
  tap(x: number, y: number): 'nose' | 'body' | 'drag';
  trick(name: Trick): void;
  /** Menú de trucos abierto: mira hacia arriba, pensativo */
  thinking(on: boolean): void;
  poke(): void;
  /** Mueve la boca como hablando durante "sec" segundos */
  talk(sec: number): void;
  /** Gesto de presentación para la frase n (alterna: mano abierta, señalar, mano levantada) */
  gesture(n: number): void;
  /** Encuadre 0 → 1: de cuerpo entero a cabeza y hombros (para meterse en el círculo de tecnologías) */
  frame(v: number): void;
  /** Entrada: la mano la lleva agarrada (true) y la suelta (false: cae con un rebote y sonríe) */
  carry(on: boolean): void;
  /** Entrada: la levanta "lift" unidades y la ladea "tilt" radianes DENTRO de su lienzo (el cuerpo sigue llegando abajo) */
  hold(lift: number, tilt: number): void;
  /** Dónde está la coronilla en la pantalla (px): ahí agarra la mano de la entrada */
  headTop(): { x: number; y: number };
  /** Cambio de lado ligado al scroll: de "from" a "to", m de 0 a 1; dir = sentido del scroll (+1 bajando · -1 subiendo · 0 quieto) */
  travel(from: Side, to: Side, m: number, dir: number): void;
  /** La ropa que lleva (el resto se la quita). instant: sin animación (p. ej. en la 404, que sale volando) */
  wear(list: OutfitName[], instant?: boolean): void;
  /** La prenda en 3D (la 404 la clona para que salga volando) */
  item(name: OutfitName): THREE.Group;
  /** Se asusta (ojos muy abiertos, boca en "o" y un saltito) */
  startle(): void;
  /** Avisa cuando la agitan (la arrastras adelante y atrás rápido): dx, dy = hacia dónde iba la mano */
  onShake(cb: ((dx: number, dy: number) => void) | null): void;
  /** Dónde está en la pantalla una prenda (o la cabeza): centro en px, px por unidad del muñeco y su giro */
  anchor(what: OutfitName | 'head'): { x: number; y: number; unit: number; q: THREE.Quaternion };
  destroy(): void;
}
interface Opts {
  reduced: boolean;
  /** la entrada la hace Guide (una mano la trae colgando): sin la subida desde abajo */
  intro?: boolean;
  /** cuánto se desplaza la figura (px) al arrastrarla, saltar… → los bocadillos la siguen */
  onMove?: (x: number, y: number) => void;
  /** se despierta (el ratón vuelve a la página) */
  onWake?: () => void;
  /** se queda dormida (true) o se despierta (false): para los "Zzz" */
  onSleep?: (asleep: boolean) => void;
  /** le han pasado el ratón por la nariz: estornuda (el truco lo lanza Guide, con su frase) */
  onNose?: () => void;
}

const PIX = 2;              // cada punto del dithering mide 2×2 px de pantalla
const SLEEP_AFTER = 15000;  // ms sin ratón / sin foco hasta que se duerme
// Hasta dónde se deja arrastrar: un óvalo pequeño alrededor de su sitio, en unidades del muñeco (así va con su
// tamaño: en móvil y en el círculo de tecnologías, donde es más pequeña, se mueve menos)
const DRAG_AREA = { x: 0.75, y: 0.52 };
// Muelles del arrastre (k = fuerza, c = freno). Mientras la llevas la sigue con un pelín de retraso; al soltarla
// vuelve a su sitio con INERCIA: se pasa, rebota hacia atrás, otra vez… hasta pararse (c más bajo = más rebotes)
const SPRING = { held: { k: 260, c: 16 }, free: { k: 120, c: 3.6 } };
// péndulo al arrastrarla: g = lo que tira la gravedad (más = oscila más rápido) · damp = lo que tarda en pararse
// len = largo del péndulo (unidades del muñeco: más = se balancea menos) · max = inclinación máxima (rad)
const PEND = { g: 30, damp: 2, len: 3.6, max: 0.7 };
// Encuadre (de abajo a arriba, en unidades del muñeco, desde el centro de la cabeza): lo que cabe en la figura.
// Medio cuerpo, cortado por abajo (la cabeza arriba: se ve bastante sudadera) · en el círculo de tecnologías,
// cabeza, cuello y hombros, con aire alrededor (como el avatar de sebg.ch)
// (FRAME_BODY va a juego con el alto de la figura, --fh en Guide.css: 1.38 × el ancho)
const FRAME_BODY = [HEAD_Y - 2.85, HEAD_Y + 1.4], FRAME_HEAD = [HEAD_Y - 2.25, HEAD_Y + 1.7];
const sideX = (s: Side) => (s === 'right' ? 1 : 0);
const sideTurn = (s: Side) => (s === 'left' ? 0.3 : s === 'right' ? -0.3 : 0);
/** suavizado independiente de los fps: fracción del camino que se recorre en dt segundos */
const ease = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);

export function createMascot(canvas: HTMLCanvasElement, opts: Opts): Mascot {
  const { reduced } = opts;

  // ── Escena: luz desde arriba a la izquierda y contraluz detrás a la derecha (model.ts → addLights) ──
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: false });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 100);
  addLights(scene);
  const rig = buildModel();
  scene.add(rig.root);
  const dither = createDither(renderer);

  // ── Tamaño. Ojo: cambiar el tamaño de un lienzo lo BORRA; como la mascota cambia de tamaño
  //    al pasar de sección, se vuelve a dibujar en el acto (si no, parpadea un fotograma vacío).
  //    El lienzo es más ancho y alto que la figura (brazos y saltos no se cortan): ratioH. Y puede bajar
  //    más que ella (en el círculo, hasta el borde de la pantalla): belowR. ──
  const hit = canvas.parentElement ?? canvas; // el botón de la figura (recibe el ratón)
  let W = 2, H = 2, ratioH = 1, belowR = 0, figW = 0, figH = 0;
  let redraw: (() => void) | null = null;
  const resize = () => {
    const r = canvas.getBoundingClientRect(), fr = hit.getBoundingClientRect();
    ratioH = fr.height ? r.height / fr.height : 1;
    belowR = fr.height ? (r.bottom - fr.bottom) / fr.height : 0;
    figW = hit.offsetWidth; figH = hit.offsetHeight; // sin giros ni desplazamientos (para el recorte del círculo)
    const w = Math.max(2, Math.round(r.width / PIX)), h = Math.max(2, Math.round(r.height / PIX));
    if (w !== W || h !== H) {
      W = w; H = h;
      renderer.setSize(W, H, false);
      dither.setSize(W, H);
      camera.aspect = W / H;
    }
    redraw?.();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  // ── Estado ──
  let t = 0;
  let side: Side = 'right', pose: Pose = 'wave', gest: Gesture = 'present';
  let frame = 0, talkT = 0;
  let hover = 0, hoverTo = 0, sleep = 0, sleepTo = 0, sleepTimer = 0, think = 0, thinkTo = 0;
  let jump = 0, happyT = 0, startleT = 0, blink = 0, nextBlink = 1.6;
  let waveR = Math.random() < 0.5; // con qué mano saluda (se elige al azar cada vez que empieza a saludar)
  let yawnT = 0;                   // bostezo antes de dormirse (cuenta atrás, s)
  let noseCool = 0;                // pasarle el ratón por la nariz: no vuelve a estornudar hasta pasado un rato
  const lastP = { x: NaN, y: NaN }, nosePos = new THREE.Vector3();
  let enter = reduced || opts.intro ? 1 : 0; // subida desde abajo al cargar (0 → 1)
  let carried = false;
  const held = { y: 0, r: 0 }; // entrada: levantada y ladeada por la mano
  let act: { name: Trick; t: number; dur: number; fired: Set<string> } | null = null;
  const walk = { from: 'right' as Side, to: 'right' as Side, m: 0, face: 1, faceS: 1 }; // face: +1 hacia "to" · -1 de vuelta (al subir)
  const look = { x: 0, y: 0 }, lookTo = { x: 0, y: 0 };
  // arrastre (px): dónde está, su velocidad, a dónde la lleva la mano (tx, ty) y desde dónde la cogiste (bx, by)
  const drag = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, bx: 0, by: 0, on: false, sx: 0, sy: 0, moved: false };
  // agitarla: el camino que ha hecho la mano en el último medio segundo (mucho camino y poco desplazamiento = adelante y atrás)
  const shake = { pts: [] as { t: number; x: number; y: number }[], last: 0, cb: null as ((dx: number, dy: number) => void) | null };
  const pend = { a: 0, v: 0 }; // péndulo al arrastrarla: ángulo y velocidad
  let grab = 0;                // 0 → 1 mientras la tienes cogida
  let pop = 0;                 // 0 → 1: el círculo de tecnologías se abre por arriba (la estás moviendo)
  let clip = '';               // recorte de la figura que hay puesto ahora
  let tellBeat = 0;            // "Sobre mí": el dedo marca el ritmo mientras habla (0 → 1)
  let unitPx = 100;            // px de pantalla por unidad del muñeco (del último fotograma)
  const area = () => ({ x: DRAG_AREA.x * unitPx, y: DRAG_AREA.y * unitPx });
  const cur = neutral(0, true, REST, REST, 'open'); // lo que se ve ahora (persigue a la postura objetivo)
  // ropa: v = cuánto se ve (0 → 1, con un "pop" al ponérsela) y si la lleva o no
  const worn = Object.fromEntries(OUTFIT_NAMES.map((n) => [n, { v: 0, on: false }])) as Record<OutfitName, { v: number; on: boolean }>;

  // ── Ratón y foco ──
  const doze = () => {
    clearTimeout(sleepTimer);
    sleepTimer = window.setTimeout(() => {
      if (sleepTo) return;
      sleepTo = 1; yawnT = YAWN; // bostezo pequeño, se le cierran los ojos y se queda dormida
      sfx.yawn();
      opts.onSleep?.(true);
    }, SLEEP_AFTER);
  };
  const wake = () => {
    clearTimeout(sleepTimer);
    if (!sleepTo) return;
    if (sleep > 0.5) { sleep = 0; startleT = 1.3; jump = 1; sfx.pim(); opts.onWake?.(); } // ¡ay! abre los ojos de golpe, sorprendida
    sleepTo = 0; yawnT = 0;
    opts.onSleep?.(false);
  };
  /** ¿Le has pasado el ratón por la nariz? (cruza la vertical de la nariz a su altura) → estornuda */
  const noseSwipe = (x: number, y: number) => {
    const px = lastP.x, py = lastP.y;
    lastP.x = x; lastP.y = y;
    if (Number.isNaN(px) || px === x || performance.now() < noseCool || act || drag.on || sleep > 0.5) return;
    rig.nose.getWorldPosition(nosePos).project(camera);
    const r = canvas.getBoundingClientRect();
    const nx = r.left + ((nosePos.x + 1) / 2) * r.width, ny = r.top + ((1 - nosePos.y) / 2) * r.height;
    if ((px - nx) * (x - nx) > 0) return; // no ha cruzado la nariz de un lado al otro
    const cy = py + (y - py) * ((nx - px) / (x - px)); // a qué altura la cruza
    if (Math.abs(cy - ny) > Math.max(12, 0.17 * unitPx)) return;
    noseCool = performance.now() + 4000;
    opts.onNose?.();
  };
  const on = {
    move: (e: PointerEvent) => {
      const r = hit.getBoundingClientRect();
      lookTo.x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (innerWidth * 0.5)));
      lookTo.y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height * 0.3)) / (innerHeight * 0.5)));
      wake(); // basta con mover el ratón por la página, aunque la ventana no tenga el foco
      if (!document.hasFocus()) doze(); // …y si deja de moverse sin el foco, se vuelve a dormir
      if (e.pointerType === 'mouse') noseSwipe(e.clientX, e.clientY);
      if (drag.on) {
        const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
        if (Math.hypot(dx, dy) > 4) drag.moved = true;
        if (shake.cb) {
          const now = performance.now(), P = shake.pts;
          P.push({ t: now, x: e.clientX, y: e.clientY });
          while (P.length && now - P[0].t > 500) P.shift();
          let path = 0;
          for (let i = 1; i < P.length; i++) path += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y);
          const net = P.length ? Math.hypot(P[P.length - 1].x - P[0].x, P[P.length - 1].y - P[0].y) : 0;
          if (path > 520 && path > 2.4 * net && now - shake.last > 1200) {
            const a = P[Math.max(0, P.length - 3)]; // hacia dónde iba la mano justo ahora
            shake.last = now;
            P.length = 0;
            startleT = 1; sfx.surprise();
            shake.cb(e.clientX - a.x, e.clientY - a.y);
          }
        }
        // va hacia la mano, pero solo dentro de un óvalo pequeño (DRAG_AREA): al llegar al borde se frena
        const A = area(), x = drag.bx + dx, y = drag.by + dy;
        const r = Math.hypot(x / A.x, y / A.y), k = r > 0 ? Math.tanh(r) / r : 1;
        drag.tx = x * k; drag.ty = y * k;
      }
    },
    down: (e: PointerEvent) => {
      shake.pts.length = 0;
      // si la coges mientras aún rebota, sigue desde donde está (sin saltos): se deshace el freno del borde
      const A = area(), r = Math.min(0.95, Math.hypot(drag.x / A.x, drag.y / A.y)), k = r > 0 ? Math.atanh(r) / r : 1;
      Object.assign(drag, { on: true, moved: false, sx: e.clientX, sy: e.clientY, bx: drag.x * k, by: drag.y * k, tx: drag.x, ty: drag.y });
      hit.setPointerCapture(e.pointerId);
    },
    up: () => {
      if (!drag.on) return;
      drag.on = false;
      if (!drag.moved) return;
      sfx.boing();
      // la suelta con la velocidad que llevaba (inercia), con un tope para que no salga volando
      const A = area(), w = Math.sqrt(SPRING.free.k);
      drag.vx = Math.max(-w * A.x, Math.min(w * A.x, drag.vx));
      drag.vy = Math.max(-w * A.y, Math.min(w * A.y, drag.vy));
    },
    enter: () => { hoverTo = 1; },
    leave: () => { hoverTo = 0; },
    out: (e: MouseEvent) => { if (!e.relatedTarget) doze(); }, // el ratón sale de la ventana
    blur: () => doze(),
    focus: () => wake(),
    visible: () => { if (!document.hidden) loop(); },
  };
  addEventListener('pointermove', on.move, { passive: true });
  addEventListener('pointerup', on.up);
  addEventListener('pointercancel', on.up);
  addEventListener('blur', on.blur);
  addEventListener('focus', on.focus);
  hit.addEventListener('pointerdown', on.down);
  hit.addEventListener('pointerenter', on.enter);
  hit.addEventListener('pointerleave', on.leave);
  document.addEventListener('mouseout', on.out);
  document.addEventListener('visibilitychange', on.visible);

  // ── Manos y brazos ──
  const setHand = (arm: ArmRig, h: Hand) => {
    arm.hand.visible = h !== 'glove';
    arm.glove.visible = h === 'glove';
    const curl = (f: THREE.Group, c: number) => { f.rotation.x = -c * 1.9; };
    const closed = h === 'fist' || h === 'point' || h === 'peace';
    arm.fingers.forEach((f) => { curl(f, closed ? 1 : 0); f.rotation.z = 0; f.scale.setScalar(1); });
    if (h === 'point' || h === 'peace') curl(arm.index, 0);
    if (h === 'wave') // saludar: los dedos en abanico y un poco más largos (que se lea la mano abierta)
      arm.fingers.forEach((f, i) => { f.rotation.z = [-1, -0.35, 0.35, 1][i] * 0.22; f.scale.set(1.1, 1.25, 1.1); });
    if (h === 'peace') { // la V bien abierta y con los dedos largos: que se lea con los puntos
      curl(arm.middle, 0);
      arm.index.rotation.z = -arm.d * 0.34; arm.middle.rotation.z = arm.d * 0.3; // cada uno hacia su lado
      arm.index.scale.set(1.15, 1.6, 1.15); arm.middle.scale.set(1.15, 1.6, 1.15);
    }
    const open = h === 'open' || h === 'wave';
    arm.thumb.rotation.set(open ? 0 : -0.8, 0, -arm.d * (h === 'wave' ? 1.1 : open ? 0.9 : 0.4));
  };
  const placeArm = (arm: ArmRig, a: Arm, gloves: number) => {
    arm.shoulder.rotation.set(a.x, arm.d * a.y, arm.d * a.z);
    arm.elbow.rotation.set(a.ex, 0, arm.d * a.ez);
    arm.wrist.rotation.y = arm.d * (a.wy ?? 0);
    arm.wrist.rotation.z = arm.d * (a.wz ?? 0);
    arm.glove.scale.setScalar(Math.max(0.001, gloves) * (1 + Math.max(0, -a.x - 1.1) * 0.8)); // el puñetazo "se acerca"
  };
  const lerpArm = (a: Arm, b: Arm, f: number) => {
    a.x = lerp(a.x, b.x, f); a.y = lerp(a.y, b.y, f); a.z = lerp(a.z, b.z, f);
    a.ex = lerp(a.ex, b.ex, f); a.ez = lerp(a.ez, b.ez, f); a.wy = lerp(a.wy ?? 0, b.wy ?? 0, f); a.wz = lerp(a.wz ?? 0, b.wz ?? 0, f);
  };
  const once = (id: string, at: number, fn: () => void) => {
    if (act && act.t >= at && !act.fired.has(id)) { act.fired.add(id); fn(); }
  };

  // ── El círculo de tecnologías: la figura se recorta en círculo solo al final de la transición (el último
  //    20 %: mientras se encoge y camina hacia la esquina no se le corta nada). Mientras la mueves se abre por
  //    arriba y por los lados (pop): la cabeza y los brazos pueden salirse un poco; por abajo sigue cortada ──
  const circleClip = () => {
    if (!figW || !figH) return 'none';
    const k = Math.min(1, (1 - frame) * 5);
    const R = (0.5 + k * k * 2.6) * Math.hypot(figW, figH) / Math.SQRT2; // como circle(): % de la diagonal / √2
    if (R > Math.hypot(1.45 * figW, 1.1 * figH)) return 'none'; // ya no corta nada del lienzo
    if (pop < 0.01) return `circle(${R.toFixed(1)}px at 50% 50%)`;
    const pts: string[] = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2, s = Math.sin(a); // s < 0 = mitad de arriba
      const u = pop * easeIO(clamp01((0.3 - s) / 0.5)); // 0 abajo → 1 desde un poco por debajo del centro
      pts.push(`${(figW / 2 + Math.cos(a) * R * (1 + 0.5 * u)).toFixed(1)}px ${(figH / 2 + s * R * (1 + 1.6 * u)).toFixed(1)}px`);
    }
    return `polygon(${pts.join(',')})`;
  };

  // ── Un fotograma ──
  const update = (dt: number) => {
    t += dt;
    const contentRight = side !== 'right'; // el contenido queda a la derecha de la mascota

    // 1. Postura base: la de la sección (saludar, explicar con gestos, contarlo ella o quieta)
    const role: Pose = sleep > 0.5 || yawnT > 0 || think > 0.5 ? 'idle' : pose;
    tellBeat = lerp(tellBeat, talkT > 0 && !reduced ? 1 : 0, ease(dt, 5));
    const arm = role === 'wave' ? WAVE(t) : role === 'point' ? GEST[gest](t) : role === 'tell' ? TELL(t, tellBeat) : role === 'ride' ? RIDE(t) : REST;
    const armR = role === 'wave' ? waveR : contentRight; // saludar: con la mano que le haya tocado; el resto, hacia el contenido
    const rest = { R: armR ? arm : REST, L: armR ? REST : arm };
    const P = neutral(t, reduced, rest.R, rest.L, role === 'tell' || role === 'ride' || (role === 'point' && gest === 'point') ? 'point' : 'open');

    // 2. Reacciones
    if (enter < 1) { // subida desde abajo con un rebote (si no la trae la mano)
      enter = Math.min(1, enter + dt / 1.3);
      const e = easeOutBack(enter);
      P.py = -3.6 * (1 - e); P.rz = (contentRight ? 0.35 : -0.35) * (1 - e); P.eyes = enter > 0.7 ? 'open' : 'happy';
    }
    if (role === 'wave') { // mientras saluda se ríe con los ojos y ladea un poco la cabeza hacia la mano
      const k = waveBeat(t);
      if (waveR) P.handR = 'wave'; else P.handL = 'wave';
      if (k > 0.35) { P.eyes = 'happy'; P.mouth = 'grin'; }
      P.hz += (waveR ? -1 : 1) * 0.07 * k;
    }
    if (hover > 0.5) { P.mouthS = 1.12; P.browY = 0.03; }
    if (think > 0.5) { lookTo.y = -0.9; P.hz = 0.12; P.browY = 0.05; P.mouth = 'closed'; }
    if (happyT > 0) { P.eyes = 'happy'; P.mouth = 'grin'; P.mouthS = 1.15; }
    if (startleT > 0) { P.eyes = 'open'; P.eye = 1.3; P.mouth = 'o'; P.browY = 0.08; } // ojos como platos (también si estaba saludando)
    if (drag.on && drag.moved) { P.eye = 1.15; P.mouth = 'o'; P.browY = 0.06; }
    if (carried) { // colgando de la mano: sorprendido y con los brazos sueltos
      P.eye = 1.2; P.mouth = 'o'; P.browY = 0.07; P.look = 0;
      P.R = { x: 0.1, y: 0, z: 0.35 + Math.sin(t * 6) * 0.08, ex: 0, ez: 0.15 };
      P.L = { x: 0.1, y: 0, z: 0.35 + Math.sin(t * 6 + 1) * 0.08, ex: 0, ez: 0.15 };
      P.handR = P.handL = 'open';
    }
    if (yawnT > 0) { // se va quedando dormida (como sebg.ch): un bostezo pequeño con la boca, los párpados pesan
      //                 y se cierran, y la cabeza cae despacio. Los brazos no se mueven
      const s = YAWN - yawnT;
      P.look = 0; P.browY = -0.02 * seg(s, 0, YAWN);
      P.mouth = s > 0.35 && s < 1.3 ? 'o' : 'closed'; P.mouthS = 0.75;
      if (s < 1.5) P.open = lerp(1, 0.3, easeIO(seg(s, 0.2, 1.5))); else P.eyes = 'closed';
      P.hx = NOD * easeIO(seg(s, 0.5, YAWN));
    } else if (sleep > 0.5) { // dormida: la cabeza un poco caída que se balancea despacio de lado a lado y respira hondo
      const br = reduced ? 0 : Math.sin(t * 1.3);
      P.eyes = 'closed'; P.look = 0; P.mouth = 'closed'; P.browY = -0.02;
      P.hx = NOD + br * 0.03; P.hz = reduced ? 0 : Math.sin(t * 0.55) * 0.09; P.sy = 1 + br * 0.02;
    }

    // 3. Hablar: la boca se abre y se cierra
    let talkOpen = 1;
    if (talkT > 0 && !act && sleep < 0.5 && (P.mouth === 'smile' || P.mouth === 'grin')) {
      const o = Math.abs(Math.sin(t * 15)) * (0.6 + 0.4 * Math.abs(Math.sin(t * 4.3)));
      if (o < 0.2) P.mouth = 'closed'; else talkOpen = 0.35 + 0.65 * o;
      if (!reduced) P.hx += Math.sin(t * 7) * 0.02;
    }
    talkT = Math.max(0, talkT - dt);

    // 4. Truco en marcha (los brazos bajan salvo que el truco los use)
    if (act) {
      act.t += dt;
      if (act.t >= act.dur) act = null;
      else {
        P.R = { ...REST }; P.L = { ...REST }; P.handR = P.handL = 'open';
        choreograph(act.name, act.t, P, { once, rest, contentRight });
      }
    }
    if (reduced) { P.px = 0; P.rz = 0; P.hz = 0; }

    // 5. Suavizado hacia la postura objetivo
    const f = ease(dt, 14), fBody = ease(dt, act ? 22 : 10), fArm = ease(dt, act ? 16 : 8);
    cur.px = lerp(cur.px, P.px, fBody); cur.py = lerp(cur.py, P.py, fBody);
    cur.rz = lerp(cur.rz, P.rz, f); cur.spin = lerp(cur.spin, P.spin, ease(dt, 9)); cur.sy = lerp(cur.sy, P.sy, f);
    cur.hx = lerp(cur.hx, P.hx, f); cur.hy = lerp(cur.hy, P.hy, f); cur.hz = lerp(cur.hz, P.hz, f);
    cur.eye = lerp(cur.eye, P.eye, ease(dt, 18)); cur.open = lerp(cur.open, P.open, ease(dt, 12));
    cur.browY = lerp(cur.browY, P.browY, f); cur.browA = lerp(cur.browA, P.browA, f);
    cur.mouthS = lerp(cur.mouthS, P.mouthS, ease(dt, 18)); cur.gloves = lerp(cur.gloves, P.gloves, ease(dt, 12));
    cur.sil = P.sil; cur.dissolve = P.dissolve; cur.noise = P.noise; cur.flash = P.flash;
    lerpArm(cur.R, P.R, fArm); lerpArm(cur.L, P.L, fArm);
    hover = lerp(hover, hoverTo, ease(dt, 8));
    sleep = lerp(sleep, sleepTo, ease(dt, 2));
    think = lerp(think, thinkTo, ease(dt, 8));
    look.x = lerp(look.x, lookTo.x * P.look, ease(dt, 6));
    look.y = lerp(look.y, lookTo.y * P.look, ease(dt, 6));
    happyT = Math.max(0, happyT - dt);
    yawnT = Math.max(0, yawnT - dt);
    startleT = Math.max(0, startleT - dt * 1.2);
    jump = Math.max(0, jump - dt * 2.4);

    // 6. Caminar al cambiar de lado: de perfil hacia donde se mueve, brazos que se balancean y saltitos
    const wDir = sideX(walk.to) - sideX(walk.from);     // +1 hacia la derecha · -1 hacia la izquierda
    const wAmt = wDir && !reduced ? Math.sin(walk.m * Math.PI) : 0;
    const steps = walk.m * Math.PI * 6;                  // 3 pasos en todo el cruce
    walk.faceS = lerp(walk.faceS, walk.face, ease(dt, 10));
    const turn = lerp(sideTurn(walk.from), sideTurn(walk.to), walk.m) + wDir * walk.faceS * wAmt * 1.25;
    if (wAmt > 0.01) {
      const sw = Math.sin(steps) * 0.55 * wAmt;
      cur.R = { x: sw, y: 0, z: 0.12, ex: -0.3 * wAmt, ez: 0 };
      cur.L = { x: -sw, y: 0, z: 0.12, ex: -0.3 * wAmt, ez: 0 };
      P.handR = P.handL = 'open';
    }

    // 6b. Cogida con el ratón (como un Mii): cuelga de la cabeza, se balancea como un péndulo al moverla
    //     y los brazos van tiesos, abiertos hacia arriba. Muelles con inercia: mientras la llevas sigue a la
    //     mano; al soltarla vuelve a su sitio pasándose y rebotando. En pasos cortos: igual a cualquier fps
    const sub = Math.ceil(dt * 240), hs = dt / Math.max(1, sub);
    for (let i = 0; i < sub; i++) {
      const s = drag.on ? SPRING.held : SPRING.free;
      const c = reduced && !drag.on ? 2 * Math.sqrt(s.k) : s.c; // reducir movimiento: vuelve sin rebotes
      const ax = -s.k * (drag.x - (drag.on ? drag.tx : 0)) - c * drag.vx;
      const ay = -s.k * (drag.y - (drag.on ? drag.ty : 0)) - c * drag.vy;
      drag.vx += ax * hs; drag.vy += ay * hs;
      drag.x += drag.vx * hs; drag.y += drag.vy * hs;
      // péndulo: la gravedad lo endereza; al acelerar, el cuerpo se queda atrás (y al frenar, se pasa)
      if (reduced) pend.a = pend.v = 0;
      else {
        pend.v += (-PEND.g * Math.sin(pend.a) - PEND.damp * pend.v - (ax / (PEND.len * unitPx)) * Math.cos(pend.a)) * hs;
        pend.a += pend.v * hs;
        if (Math.abs(pend.a) > PEND.max) { pend.a = Math.sign(pend.a) * PEND.max; pend.v = 0; }
      }
    }
    if (!drag.on && Math.abs(drag.x) + Math.abs(drag.y) < 0.05 && Math.abs(drag.vx) + Math.abs(drag.vy) < 1) drag.x = drag.y = drag.vx = drag.vy = 0;
    const away = Math.abs(drag.x) + Math.abs(drag.y);
    grab = lerp(grab, drag.on && drag.moved ? 1 : 0, ease(dt, drag.on ? 14 : 4));
    // el círculo se abre mientras la mueves y no se cierra hasta que ha vuelto a su sitio
    pop = lerp(pop, (drag.on && drag.moved) || away > 3 ? 1 : 0, ease(dt, drag.on ? 12 : 5));
    hit.classList.toggle('held', grab > 0.02 || pop > 0.02 || away > 1);
    if (grab > 0.01 && !reduced) {
      // tiesos: sin doblar el codo. Al moverla se quedan un poco atrás (lx, ly) y tiemblan apenas
      const lx = Math.max(-0.5, Math.min(0.5, drag.vx / unitPx / 10)), ly = Math.max(-0.4, Math.min(0.4, drag.vy / unitPx / 10));
      const stiff = (ph: number): Arm => ({ x: -0.1, y: 0, z: 2.05 + ly + Math.sin(t * 16 + ph) * 0.05, ex: 0, ez: 0 });
      const aR = stiff(0), aL = stiff(1.3);
      aR.z -= lx; aL.z += lx;
      lerpArm(cur.R, aR, grab); lerpArm(cur.L, aL, grab);
      P.handR = P.handL = 'open';
    }

    // 7. Aplicar al muñeco
    rig.body.rotation.y = turn;
    rig.body.scale.set(1 / Math.sqrt(cur.sy), cur.sy, 1);
    rig.head.rotation.set(
      look.y * 0.22 * (1 - wAmt) + cur.hx,
      turn * (0.55 + 0.4 * wAmt) + look.x * 0.5 * (1 - wAmt) + cur.hy,
      -look.x * 0.05 + cur.hz,
    );
    rig.head.position.y = HEAD_Y + (reduced ? 0 : Math.sin(t * 1.7) * 0.02);

    if (!reduced && !act) { nextBlink -= dt; if (nextBlink < 0) { blink = 1; nextBlink = 2 + Math.random() * 3.5; } }
    blink = Math.max(0, blink - dt * 7);
    const open = Math.max(0.08, cur.open - Math.sin(blink * Math.PI));
    for (const e of rig.eyes) {
      const mode = P.eyes === 'winkL' ? (e.d < 0 ? 'happy' : 'open') : P.eyes === 'winkR' ? (e.d > 0 ? 'happy' : 'open') : P.eyes;
      e.oval.visible = mode === 'open';
      e.happy.visible = mode === 'happy';
      e.closed.visible = mode === 'closed';
      e.oval.scale.set(cur.eye, cur.eye * open, 1);
      e.oval.position.set(look.x * 0.03, -look.y * 0.025, 0); // los ojos miran al ratón
    }
    for (const b of rig.brows) {
      b.bar.position.y = cur.browY;
      b.bar.rotation.z = Math.PI / 2 - b.d * cur.browA - b.d * 0.06;
    }
    const m = rig.mouth;
    m.smile.visible = P.mouth === 'smile' || P.mouth === 'grin';
    m.o.visible = P.mouth === 'o';
    m.closed.visible = P.mouth === 'closed';
    m.flat.visible = P.mouth === 'flat';
    const ms = cur.mouthS * (P.mouth === 'grin' ? 1.15 : 1);
    m.group.scale.set(ms, ms * talkOpen, 1);
    setHand(rig.arms.R, P.handR); setHand(rig.arms.L, P.handL);
    placeArm(rig.arms.R, cur.R, cur.gloves); placeArm(rig.arms.L, cur.L, cur.gloves);
    for (const n of OUTFIT_NAMES) { // ponérsela: crece pasándose un poco (pop) · quitársela: encoge
      const w = worn[n], g = rig.outfit.items[n];
      w.v = reduced ? +w.on : Math.max(0, Math.min(1, w.v + (w.on ? dt / 0.42 : -dt / 0.22)));
      g.visible = w.v > 0.001;
      g.scale.setScalar(Math.max(0.001, w.on ? easeOutBack(w.v) : w.v));
    }

    // 8. Encuadre y posición de todo el muñeco
    const yBot = lerp(FRAME_BODY[0], FRAME_HEAD[0], frame), yTop = lerp(FRAME_BODY[1], FRAME_HEAD[1], frame);
    const span = yTop - yBot, h = span * ratioH, cy = yBot - belowR * span + h / 2;
    const unit = (H * PIX) / h; // px de pantalla por unidad del muñeco
    unitPx = unit;
    const hop = Math.sin(jump * Math.PI) * 0.35 + Math.abs(Math.sin(steps)) * 0.1 * wAmt;
    // el péndulo gira alrededor de la cabeza (de donde la tienes cogida): se compensa la posición
    const pivX = HEAD_Y * Math.sin(pend.a), pivY = HEAD_Y * (1 - Math.cos(pend.a));
    rig.root.position.set(cur.px + drag.x / unit + pivX, cur.py - drag.y / unit + hop + held.y + pivY, 0);
    rig.root.rotation.set(0, cur.spin, cur.rz + pend.a + Math.sin(steps) * 0.04 * wAmt + held.r);
    rig.root.scale.set(1, 1 - Math.sin(jump * Math.PI * 2) * 0.05, 1); // sin estirarse: solo el "chof" del salto
    opts.onMove?.(drag.x + cur.px * unit, drag.y - (hop + Math.max(-1.2, cur.py)) * unit);

    const dist = 15;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(h / 2 / dist));
    camera.position.set(0, cy, dist);
    camera.lookAt(0, cy, 0);
    camera.updateProjectionMatrix();
    dither.render(scene, camera, cur, t);

    // 9. Recorte del círculo de tecnologías
    const c = circleClip();
    if (c !== clip) { clip = c; hit.style.clipPath = c; }
  };

  // ── Bucle (en pausa con la pestaña oculta) ──
  const clock = new THREE.Clock();
  let raf = 0;
  const loop = () => {
    cancelAnimationFrame(raf);
    clock.getDelta();
    const step = () => {
      if (document.hidden) return;
      update(Math.min(0.05, clock.getDelta()));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  update(0.016);
  redraw = () => update(0);
  loop();

  // ── API ──
  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
  return {
    set(o) {
      if (o.side) side = o.side;
      if (o.pose && o.pose !== pose) { if (o.pose === 'wave') waveR = Math.random() < 0.5; pose = o.pose; }
    },
    tap(x, y) {
      if (drag.moved) { drag.moved = false; return 'drag'; }
      const r = canvas.getBoundingClientRect();
      ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      if (raycaster.intersectObject(rig.nose, false).length) return 'nose';
      if (!act) { happyT = 0.9; jump = 1; }
      return 'body';
    },
    trick(name) { act = { name, t: 0, dur: TRICK_TIME[name].dur, fired: new Set() }; thinkTo = 0; },
    thinking(v) { thinkTo = v ? 1 : 0; if (!v) lookTo.y = 0; },
    poke() { jump = 1; happyT = 0.6; },
    talk(sec) { talkT = Math.max(talkT, sec); },
    gesture(n) { gest = GESTURES[((n % 3) + 3) % 3]; },
    frame(v) { frame = Math.min(1, Math.max(0, v)); },
    carry(v) { carried = v; if (!v) { happyT = 1.3; jump = 1; } },
    hold(lift, tilt) { held.y = lift; held.r = tilt; },
    headTop() {
      const p = new THREE.Vector3(0, 1.15, 0);
      rig.root.updateMatrixWorld();
      rig.head.localToWorld(p).project(camera);
      const r = canvas.getBoundingClientRect();
      return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
    },
    travel(from, to, m, dir) {
      walk.from = from; walk.to = to; walk.m = m;
      if (dir) walk.face = dir > 0 ? 1 : -1; // al subir con la rueda se da la vuelta y camina hacia atrás de cara
    },
    wear(list, instant = false) {
      let fresh = false;
      for (const n of OUTFIT_NAMES) {
        const on = list.includes(n);
        if (on && !worn[n].on) fresh = true;
        worn[n].on = on;
        if (instant) worn[n].v = +on;
      }
      if (fresh && !instant) { sfx.pop(); if (!act && !reduced) { happyT = Math.max(happyT, 0.5); jump = Math.max(jump, 0.6); } }
      redraw?.();
    },
    item(name) { return rig.outfit.items[name]; },
    startle() { startleT = 1; jump = 1; sfx.surprise(); },
    onShake(cb) { shake.cb = cb; },
    anchor(what) {
      rig.root.updateMatrixWorld();
      const obj = what === 'head' ? rig.head : rig.outfit.items[what];
      const p = obj.getWorldPosition(new THREE.Vector3()).project(camera);
      const r = canvas.getBoundingClientRect();
      return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height, unit: unitPx, q: obj.getWorldQuaternion(new THREE.Quaternion()) };
    },
    destroy() {
      cancelAnimationFrame(raf);
      clearTimeout(sleepTimer);
      ro.disconnect();
      removeEventListener('pointermove', on.move);
      removeEventListener('pointerup', on.up);
      removeEventListener('pointercancel', on.up);
      removeEventListener('blur', on.blur);
      removeEventListener('focus', on.focus);
      hit.removeEventListener('pointerdown', on.down);
      hit.removeEventListener('pointerenter', on.enter);
      hit.removeEventListener('pointerleave', on.leave);
      document.removeEventListener('mouseout', on.out);
      document.removeEventListener('visibilitychange', on.visible);
      renderer.dispose();
      dither.dispose();
    },
  };
}
