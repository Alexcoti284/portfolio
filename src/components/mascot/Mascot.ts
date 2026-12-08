// ─────────────────────────────────────────────────────────────
//  La mascota: control y animación (la forma está en model.ts, el filtro
//  de puntos en dither.ts, las poses y los trucos en motion.ts y lo que
//  se puede tocar a mano en look.ts).
//
//  Qué hace:
//  · Respira, parpadea, sigue el ratón y se gira hacia el contenido.
//  · Según la sección saluda (solo en el inicio, con una mano u otra al azar), explica con un gesto por frase
//    (mano abierta, explicar, señalar, hacia arriba, el pulgar arriba, "¡tachán!": motion.ts → GESTURES;
//    cuál va con cada frase: useTour → SCRIPT), lo cuenta ella con el índice levantado ("Sobre mí") o se queda
//    quieta; mueve la boca al hablar. Antes de cambiar de lado, baja la mano.
//  · Vida (como sebg.ch): al empezar cada frase y de vez en cuando sube las cejas (a veces solo una), mira de
//    reojo, cabecea y, callada, a ratos cierra la boca (acentos: cue).
//  · Los brazos van con muelles críticamente amortiguados: arrancan y frenan con suavidad, sin pasarse.
//  · Al cambiar de lado "camina" al ritmo del scroll (travel). En móvil solo se desliza, sin caminar.
//  · Dithering: puntos de 2 px en escritorio y de 1 px en móvil (la figura es más pequeña: así no se ve
//    tan pixelada).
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
//  · Trucos (menú del triple clic): motion.ts → choreograph. El saco de boxeo va aparte (box/punch): el
//    cursor es un guante (Guide.tsx), cada clic en ella es un golpe que encaja con un muelle y, al cuarto
//    seguido, se marea (ojos de espiral) y sacude la cabeza para despejarse.
//  · Ropa de cada sección (wear): se la pone con un "pop" y un saltito de contenta.
//  · Trayectoria (pose 'deal'): en una mano el abanico de cartas y en la otra la siguiente; las lanza de una en
//    una hacia el contenido (cards: la página dice cuántas le quedan y cuándo lanza; cards.ts = las cartas en 3D).
//  · La playa (pose 'fish'): pesca con la caña (rod.ts) en la mano del lado del agua. El juego (river/river.ts) le dice
//    en cada fotograma qué pasa (fish: lanzar, esperar, ¡ha picado!, recoger con la caña doblada, ¡lo tengo! o se ha
//    escapado) y ella contesta dónde tiene la punta de la caña (rodTip): de ahí sale el sedal.
//  · Se pausa con la pestaña oculta y respeta "reducir movimiento".
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { sfx } from '../../lib/sound';
import { moveTime, type Move } from './tricks';
import { buildModel, addLights, HEAD_Y, HAND_SCALE } from './model';
import { setHand, placeArm } from './hands';
import { OUTFIT_NAMES, type OutfitName } from './outfit';
import { createDither } from './dither';
import { buildCards, CARD } from './cards';
import { buildRod, ROD } from './rod';
import { REST, WAVE, waveBeat, THUMB_IN, rodPose, YAWN, NOD, GESTURES, TELL, FAN_HOLD, CARD_HOLD, RELEASE, throwArm, mixArm, neutral, choreograph, lerp, clamp01, seg, bell, easeIO, easeOutBack, type Arm, type Pose, type Gesture, type FishState } from './motion';
import { THROW, dealAt } from './deal';

export type { Pose, OutfitName, Gesture, FishState };
export type Side = 'left' | 'right' | 'corner';
export interface Mascot {
  set(o: { side?: Side; pose?: Pose }): void;
  /** Clic en la figura: 'nose' (la nariz), 'body' (el resto) o 'drag' (la estabas arrastrando) */
  tap(x: number, y: number): 'nose' | 'body' | 'drag';
  /** Un truco del menú o un movimiento sin menú (tirarse al agua, salir del agua en la playa: tricks.ts → MOVES) */
  trick(name: Move): void;
  /** Menú de trucos abierto: mira hacia arriba, pensativo */
  thinking(on: boolean): void;
  poke(): void;
  /** Mueve la boca como hablando durante "sec" segundos */
  talk(sec: number): void;
  /** Empieza una frase: su gesto (motion.ts → GESTURES) y los acentos de la cara (cejas, mirada, cabeceo) */
  gesture(name: Gesture): void;
  /** Trayectoria (pose 'deal'): q = la carta de arriba del tapete (con decimales: sigue al scroll; deal.ts) y
   *  total = cuántas hay. De ahí sale todo: cuántas le quedan, por dónde va el lanzamiento y qué carta crece o encoge */
  cards(q: number, total: number): void;
  /** Dónde está en la pantalla la carta de la mano: centro, ancho (px) y giro (grados, como CSS). Si ahora no la
   *  tiene en la mano, dónde estaría al soltarla (RELEASE). null si no tiene las cartas a la vista */
  handCard(): { x: number; y: number; w: number; angle: number } | null;
  /** La playa (pose 'fish'): qué pasa ahora (lanzando, esperando, recogiendo…; motion.ts → FishState) */
  fish(s: FishState): void;
  /** Dónde está la punta de la caña en la pantalla (px): de ahí sale el sedal. null si no tiene la caña a la vista */
  rodTip(): { x: number; y: number } | null;
  /** Quieta (pescando, en la playa): no se deja coger ni reacciona al ratón ni a la nariz (si no, se mezclaba con el
   *  lanzamiento y se veía mal). Sigue mirando, respirando y hablando */
  still(on: boolean): void;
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
  /** Saco de boxeo: on = el truco está en marcha (no se deja arrastrar y pone cara de "a ver qué pasa") */
  box(on: boolean): void;
  /** Un golpe en el punto (x, y) de la pantalla (saco de boxeo) */
  punch(x: number, y: number): void;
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
  /** reducir movimiento (modo calma, lib/motion.ts): sin caminar, sin rebotes ni vaivenes grandes; respira,
   *  parpadea y mira igual */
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
  /** se acaba de pintar (cada fotograma). La playa se pinta justo después, con la punta de la caña de este mismo
   *  fotograma: si no, el sedal y el corcho irían un fotograma por detrás (al lanzar, la punta corre ~100 px por fotograma) */
  onFrame?: () => void;
}

// cada punto del dithering mide PIX × PIX px de pantalla: 2 en escritorio y 1 en móvil (la figura es pequeña)
const PIX_WIDE = 2, PIX_NARROW = 1;
const NARROW = '(max-width: 720px)';
const DIZZY = 2.8;          // saco de boxeo: segundos mareada (los últimos 0,7, sacudiendo la cabeza)
const HAT_FLAT = 0.07;      // lo que el gorro aplasta el pelo (de alto); al quitárselo vuelve a subir con un rebote leve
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
// rapidez de los muelles de los brazos (más = llegan antes; con 13 el gesto se coloca en unos 0,35 s) · repartiendo
// cartas, el brazo sigue al scroll casi sin retraso (ARM_DEAL)
const ARM_W = 13, ARM_DEAL = 60;
/** suavizado independiente de los fps: fracción del camino que se recorre en dt segundos */
const ease = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);

export function createMascot(canvas: HTMLCanvasElement, opts: Opts): Mascot {
  const { reduced } = opts;
  const narrow = matchMedia(NARROW);
  let PIX = narrow.matches ? PIX_NARROW : PIX_WIDE;

  // ── Escena: luz desde arriba a la izquierda y contraluz detrás a la derecha (model.ts → addLights) ──
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: false });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 100);
  addLights(scene);
  const rig = buildModel();
  scene.add(rig.root);
  // las cartas de la trayectoria, en las dos manos (se usan las de un lado u otro según dónde quede el contenido)
  const hands = { R: buildCards(), L: buildCards() };
  for (const k of ['R', 'L'] as const) { rig.arms[k].hand.add(hands[k].fan, hands[k].card); hands[k].fan.visible = hands[k].card.visible = false; }
  // la caña de pescar (la playa): va en la mano del lado del agua (se cambia de mano si cambia de lado)
  const rod = buildRod();
  rod.root.visible = false;
  rod.root.position.set(0, -0.15, 0);
  rig.arms.L.hand.add(rod.root);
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
  const onNarrow = () => { PIX = narrow.matches ? PIX_NARROW : PIX_WIDE; resize(); };
  narrow.addEventListener('change', onNarrow);

  // ── Estado ──
  let t = 0;
  let side: Side = 'right', pose: Pose = 'wave', gest: Gesture = 'present', gestT = 0; // gestT = segundos con el gesto de ahora
  let frame = 0, talkT = 0;
  // cartas (trayectoria): q y total, de page.ts (deal.ts) · v = cuánto se ven (0 → 1, con un "pop" al llegar)
  const deck = { q: -1, total: 0, v: 0 };
  // la playa: lo que pasa (river.ts) y la caña tal como se ve (v = cuánto se ve, con un "pop"; inclinación, giro en el
  // puño, cuánto se dobla y la manivela del carrete)
  let fishing: FishState = { phase: 'idle' };
  const rodNow = { v: 0, lean: 0.5, rx: Math.PI / 2, bend: 0, crank: 0 };
  let hover = 0, hoverTo = 0, sleep = 0, sleepTo = 0, sleepTimer = 0, think = 0, thinkTo = 0;
  let jump = 0, happyT = 0, startleT = 0, blink = 0, nextBlink = 1.6;
  let waveR = Math.random() < 0.5; // con qué mano saluda (se elige al azar cada vez que empieza a saludar)
  let yawnT = 0;                   // bostezo antes de dormirse (cuenta atrás, s)
  let noseCool = 0;                // pasarle el ratón por la nariz: no vuelve a estornudar hasta pasado un rato
  let quiet = false;               // quieta (pescando): ni se deja coger ni reacciona al ratón (API → still)
  const lastP = { x: NaN, y: NaN }, nosePos = new THREE.Vector3();
  let enter = reduced || opts.intro ? 1 : 0; // subida desde abajo al cargar (0 → 1)
  let carried = false;
  const held = { y: 0, r: 0 }; // entrada: levantada y ladeada por la mano
  let act: { name: Move; t: number; dur: number; fired: Set<string>; peek: number } | null = null;
  const walk = { from: 'right' as Side, to: 'right' as Side, m: 0, face: 1, faceS: 1 }; // face: +1 hacia "to" · -1 de vuelta (al subir)
  const look = { x: 0, y: 0 }, lookTo = { x: 0, y: 0 };
  // arrastre (px): dónde está, su velocidad, a dónde la lleva la mano (tx, ty) y desde dónde la cogiste (bx, by)
  const drag = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, bx: 0, by: 0, on: false, sx: 0, sy: 0, moved: false };
  // agitarla: el camino que ha hecho la mano en el último medio segundo (mucho camino y poco desplazamiento = adelante y atrás)
  const shake = { pts: [] as { t: number; x: number; y: number }[], last: 0, cb: null as ((dx: number, dy: number) => void) | null };
  const pend = { a: 0, v: 0 }; // péndulo al arrastrarla: ángulo y velocidad
  // saco de boxeo: x/v = muelle del golpe (+ = empujada hacia la derecha) · hits = golpes seguidos
  // hitT = cara de "¡ay!" (cuenta atrás) · dizzyT = mareada (cuenta atrás)
  const bag = { on: false, x: 0, v: 0, hits: 0, hitT: 0, dizzyT: 0, shook: false };
  let grab = 0;                // 0 → 1 mientras la tienes cogida
  let pop = 0;                 // 0 → 1: el círculo de tecnologías se abre por arriba (la estás moviendo)
  let clip = '';               // recorte de la figura que hay puesto ahora
  let tellBeat = 0;            // "Sobre mí": el dedo marca el ritmo mientras habla (0 → 1)
  let unitPx = 100;            // px de pantalla por unidad del muñeco (del último fotograma)
  const area = () => ({ x: DRAG_AREA.x * unitPx, y: DRAG_AREA.y * unitPx });
  const cur = neutral(0, true, REST, REST, 'open'); // lo que se ve ahora (persigue a la postura objetivo)
  const ZERO: Arm = { x: 0, y: 0, z: 0, ex: 0, ez: 0, wx: 0, wy: 0, wz: 0 };
  const vel = { R: { ...ZERO }, L: { ...ZERO } }; // velocidad de cada brazo (muelles)
  const shown = { R: cur.R, L: cur.L };           // los brazos tal como se ven (con el caminar y el arrastre encima)
  // ropa: v = cuánto se ve (0 → 1, con un "pop" al ponérsela) y si la lleva o no
  const worn = Object.fromEntries(OUTFIT_NAMES.map((n) => [n, { v: 0, on: false }])) as Record<OutfitName, { v: number; on: boolean }>;
  const hair = { s: 0, v: 0 }; // cuánto le aplasta el pelo el gorro (0 = nada) y su velocidad

  // ── Ratón y foco ──
  // Se duerme si la página se ve pero no le haces caso (estás en otra aplicación, el ratón fuera de la ventana).
  // Con la pestaña escondida (estás en otra pestaña) no: no cuenta el tiempo ni suena el bostezo
  const doze = () => {
    clearTimeout(sleepTimer);
    if (document.hidden) return;
    sleepTimer = window.setTimeout(() => {
      if (sleepTo || document.hidden) return;
      sleepTo = 1; yawnT = YAWN; // bostezo pequeño, se le cierran los ojos y se queda dormida
      sfx.yawn();
      opts.onSleep?.(true);
    }, SLEEP_AFTER);
  };
  const wake = () => {
    clearTimeout(sleepTimer);
    if (!sleepTo) return;
    // ¡ay! abre los ojos de golpe, sorprendida (pescando, sin el salto: no se mezcla con la caña)
    if (sleep > 0.5) { sleep = 0; startleT = 1.3; if (!quiet) jump = 1; sfx.pim(); opts.onWake?.(); }
    sleepTo = 0; yawnT = 0;
    opts.onSleep?.(false);
  };
  /** ¿Le has pasado el ratón por la nariz? (cruza la vertical de la nariz a su altura) → estornuda */
  const noseSwipe = (x: number, y: number) => {
    const px = lastP.x, py = lastP.y;
    lastP.x = x; lastP.y = y;
    if (Number.isNaN(px) || px === x || performance.now() < noseCool || act || bag.on || drag.on || sleep > 0.5 || quiet) return;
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
      if (bag.on || quiet) return; // saco de boxeo: los clics son golpes, no se deja coger · pescando, tampoco
      shake.pts.length = 0;
      // si la coges mientras aún rebota, sigue desde donde está (sin saltos): se deshace el freno del borde
      const A = area(), r = Math.min(0.95, Math.hypot(drag.x / A.x, drag.y / A.y)), k = r > 0 ? Math.atanh(r) / r : 1;
      Object.assign(drag, { on: true, moved: false, sx: e.clientX, sy: e.clientY, bx: drag.x * k, by: drag.y * k, tx: drag.x, ty: drag.y });
      hit.setPointerCapture(e.pointerId);
    },
    up: (e?: PointerEvent) => {
      if (e?.pointerType === 'touch') lookTo.x = lookTo.y = 0; // al levantar el dedo vuelve a mirar al frente
      if (!drag.on) return;
      drag.on = false;
      if (!drag.moved) return;
      sfx.boing();
      // la suelta con la velocidad que llevaba (inercia), con un tope para que no salga volando
      const A = area(), w = Math.sqrt(SPRING.free.k);
      drag.vx = Math.max(-w * A.x, Math.min(w * A.x, drag.vx));
      drag.vy = Math.max(-w * A.y, Math.min(w * A.y, drag.vy));
    },
    enter: () => { if (!quiet) hoverTo = 1; },
    leave: () => { hoverTo = 0; },
    // el ratón sale de la ventana: deja de mirar donde estaba y vuelve a mirar al frente (y empieza a contar para dormirse)
    out: (e: MouseEvent) => { if (!e.relatedTarget) { lookTo.x = lookTo.y = 0; doze(); } },
    blur: () => doze(),
    focus: () => wake(),
    visible: () => {
      if (document.hidden) { clearTimeout(sleepTimer); return; } // en otra pestaña: ni se duerme ni suena
      loop();
      if (!document.hasFocus()) doze(); // vuelve a verse pero sin el foco: vuelve a contar
    },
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

  // ── Brazos (la forma de la mano y los giros, en hands.ts) ──
  const ARM_KEYS = ['x', 'y', 'z', 'ex', 'ez', 'wx', 'wy', 'wz'] as const;
  /** Muelle críticamente amortiguado hacia g, con la solución exacta (igual a cualquier fps): arranca y frena con
   *  suavidad y no se pasa. v = su velocidad · w = rapidez */
  const springArm = (a: Arm, v: Arm, g: Arm, w: number, dt: number) => {
    const e = Math.exp(-w * dt);
    for (const k of ARM_KEYS) {
      const x0 = (a[k] ?? 0) - (g[k] ?? 0), v0 = v[k] ?? 0, q = (v0 + w * x0) * dt;
      a[k] = (g[k] ?? 0) + (x0 + q) * e;
      v[k] = (v0 - w * q) * e;
    }
  };
  const lerpArm = (a: Arm, b: Arm, f: number) => {
    a.x = lerp(a.x, b.x, f); a.y = lerp(a.y, b.y, f); a.z = lerp(a.z, b.z, f);
    a.ex = lerp(a.ex, b.ex, f); a.ez = lerp(a.ez, b.ez, f);
    a.wx = lerp(a.wx ?? 0, b.wx ?? 0, f); a.wy = lerp(a.wy ?? 0, b.wy ?? 0, f); a.wz = lerp(a.wz ?? 0, b.wz ?? 0, f);
  };
  const once = (id: string, at: number, fn: () => void) => {
    if (act && act.t >= at && !act.fired.has(id)) { act.fired.add(id); fn(); }
  };

  // ── Vida (como sebg.ch): ACENTOS cortos que se suman a la cara. Al empezar cada frase sube las cejas (a veces solo
  //    una), mira hacia el contenido y cabecea; mientras habla, cada poco, otro acento al azar; callada, menos a
  //    menudo: mira a un lado, a un lado y al otro, gira bien la cabeza un rato, mira arriba ("mmm…") o al suelo, ladea
  //    la cabeza o sonríe con los ojos. Nunca el mismo dos veces seguidas, y cada vez con otra amplitud y otro tiempo.
  //    Cada acento: desde t0, dur segundos. brow/browD = cejas · nod = cabeceo · tilt = ladeo · gx/gy = a dónde mira
  //    (en la pantalla, -1…1 como el ratón) · head = cuánto gira la cabeza con la mirada (0 = solo los ojos · 1 = como
  //    al seguir al ratón · más = gira más) · ease = lo que tarda la cabeza en ir y en volver.
  //    Los OJOS van rápido (como de verdad); la CABEZA, detrás y sin prisa: su giro pasa por un muelle (headAim), así
  //    que recorre todo el camino, sin saltos, aunque los acentos se encadenen (Alex: parecía un aspersor) ──
  type Accent = { t0: number; dur: number; brow?: number; browD?: number; nod?: number; tilt?: number; gx?: number; gy?: number; head?: number; ease?: number; happy?: boolean };
  let accents: Accent[] = [];
  let nextCue = 2;                      // segundos hasta el siguiente acento al azar
  const shut = { on: false, left: 4 };  // callada: a ratos cierra la boca (una sonrisa cerrada), y cuánto le queda
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  const sign = () => (Math.random() < 0.5 ? -1 : 1);
  /** Mira hacia (gx, gy) desde t0 durante dur s, girando la cabeza "head" (la cabeza tarda "ease" en ir y en volver) */
  const glance = (t0: number, dur: number, gx: number, gy: number, head: number, ease = 0.45) => { accents.push({ t0, dur, gx, gy, head, ease }); return t0 + dur; };
  /** Al azar según el peso de cada opción, sin repetir la última (last: la de cada tipo de acento) */
  const lastCue = { talk: -1, still: -1 };
  const pick = (k: keyof typeof lastCue, w: number[]) => {
    let r = Math.random() * w.reduce((s, x, i) => s + (i === lastCue[k] ? 0 : x), 0);
    for (let i = 0; i < w.length; i++) { if (i === lastCue[k]) continue; if ((r -= w[i]) <= 0) return (lastCue[k] = i); }
    return (lastCue[k] = w.length - 1);
  };
  const cueLine = (gaze?: [number, number]) => {
    const cs = side !== 'right' ? 1 : -1; // hacia el contenido, en la pantalla
    if (Math.random() < 0.65) accents.push({ t0: t + 0.05, dur: rnd(0.7, 1), brow: rnd(0.035, 0.05) });
    else accents.push({ t0: t + 0.05, dur: rnd(0.9, 1.3), brow: 0.015, browD: sign() * 0.04 });
    // casi siempre mira hacia lo que cuenta (la cabeza la sigue cada vez un poco distinto); a veces solo ladea la cabeza
    let end = t + 1;
    if (gaze || Math.random() < 0.75) {
      const g = gaze ?? [rnd(0.55, 0.95), rnd(-0.05, 0.2)];
      end = glance(t + 0.08, gaze ? rnd(1.3, 1.8) : rnd(1.0, 1.6), cs * g[0], g[1], rnd(0.3, 0.75));
    } else accents.push({ t0: t + 0.1, dur: rnd(1.1, 1.6), tilt: sign() * rnd(0.035, 0.06) });
    if (Math.random() < 0.7) accents.push({ t0: t + 0.1, dur: rnd(0.4, 0.55), nod: rnd(0.04, 0.07) });
    nextCue = Math.max(rnd(1.6, 2.6), end - t + 0.3);
  };
  const cueRandom = (talking: boolean) => {
    const cs = side !== 'right' ? 1 : -1, d = sign();
    let end = t;
    if (talking) {
      switch (pick('talk', [22, 14, 24, 8, 14, 12, 6])) {
        case 0: accents.push({ t0: t, dur: rnd(0.5, 0.8), brow: rnd(0.03, 0.05) }); break;
        case 1: accents.push({ t0: t, dur: rnd(0.8, 1.2), brow: 0.012, browD: d * 0.04 }); break;
        case 2: end = glance(t, rnd(0.9, 1.5), cs * rnd(0.55, 0.95), rnd(-0.1, 0.15), rnd(0.25, 0.65)); break; // hacia el contenido
        case 3: end = glance(t, rnd(0.7, 1.1), -cs * rnd(0.4, 0.75), rnd(-0.1, 0.1), rnd(0.1, 0.35), 0.35); break; // de reojo, hacia fuera
        case 4: accents.push({ t0: t, dur: rnd(0.38, 0.5), nod: rnd(0.035, 0.06) }); break;
        case 5: accents.push({ t0: t, dur: rnd(1.1, 1.7), tilt: d * rnd(0.04, 0.075) }); break;
        default: // lo piensa: mira hacia arriba
          end = glance(t, rnd(1.0, 1.4), cs * rnd(0.1, 0.35), -rnd(0.45, 0.7), 0.4);
          accents.push({ t0: t, dur: 1.2, brow: 0.03 });
      }
      nextCue = Math.max(rnd(1.1, 2.3), end - t + 0.2);
    } else {
      switch (pick('still', [18, 15, 9, 11, 14, 8, 10, 8, 7])) {
        case 0: end = glance(t, rnd(1.0, 1.8), d * rnd(0.5, 0.95), rnd(-0.15, 0.2), rnd(0.3, 0.8)); break; // mira a un lado
        case 1: { // a un lado y luego al otro: la cabeza pasa de un lado al otro sin prisa (la segunda mirada empieza antes
          //         de que acabe la primera: no se para en medio)
          const a = rnd(1.3, 1.9), h = rnd(0.5, 1.1), y = rnd(-0.1, 0.15);
          glance(t, a, d * rnd(0.6, 0.95), y, h, 0.5);
          end = glance(t + a - 0.55, rnd(1.3, 1.9), -d * rnd(0.6, 0.95), y + rnd(-0.1, 0.1), h * rnd(0.8, 1.2), 0.5);
          break;
        }
        case 2: // ¿y eso? gira bien la cabeza hacia un lado, se queda mirando un rato y vuelve despacio
          end = glance(t, rnd(1.8, 2.6), d * rnd(0.8, 1), rnd(-0.05, 0.12), rnd(1.25, 1.6), 0.7);
          accents.push({ t0: t + 0.3, dur: 1.4, brow: 0.025 });
          break;
        case 3: // "mmm…": una ceja arriba, mirando hacia arriba
          accents.push({ t0: t, dur: rnd(1.4, 2.0), brow: 0.012, browD: d * 0.04 });
          end = glance(t, rnd(1.4, 2.0), 0.25 * cs * d, -rnd(0.5, 0.7), rnd(0.35, 0.6));
          break;
        case 4: accents.push({ t0: t, dur: rnd(1.4, 2.2), tilt: d * rnd(0.04, 0.085) }); break; // ladea la cabeza
        case 5: end = glance(t, rnd(1.0, 1.5), d * rnd(0.1, 0.4), rnd(0.45, 0.7), rnd(0.35, 0.6)); break; // mira al suelo un momento
        case 6: accents.push({ t0: t, dur: rnd(0.6, 0.9), brow: rnd(0.025, 0.04) }); break;
        case 7: accents.push({ t0: t, dur: rnd(0.9, 1.3), happy: true, brow: 0.02 }); break; // una sonrisa con los ojos
        default: { // un vistazo alrededor: a un lado y luego arriba, y vuelve
          const h = rnd(0.5, 0.9);
          glance(t, 1.5, d * rnd(0.6, 0.9), 0.05, h, 0.5);
          end = glance(t + 1.0, 1.5, d * rnd(0.1, 0.3), -rnd(0.5, 0.7), h * 0.7, 0.5);
        }
      }
      nextCue = Math.max(rnd(2.8, 5.5), end - t + rnd(1, 2));
    }
  };
  // la cabeza, siguiendo a la mirada: giro (yaw) e inclinación (pitch), cada uno con su muelle (x = ahora, v = velocidad)
  const headAim = { yaw: { x: 0, v: 0 }, pitch: { x: 0, v: 0 } };
  const HEAD_W = 7.5; // rapidez del muelle: ~0,5 s en llegar, sin pasarse
  const follow = (s: { x: number; v: number }, goal: number, w: number, dt: number) => {
    const e = Math.exp(-w * dt), x0 = s.x - goal, q = (s.v + w * x0) * dt;
    s.x = goal + (x0 + q) * e; s.v = (s.v - w * q) * e;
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
    // dormida (o con el menú, o en el saco de boxeo) se queda quieta; pescando, dormida, no suelta la caña
    const role: Pose = pose === 'fish' && !bag.on && think <= 0.5 ? 'fish' : sleep > 0.5 || yawnT > 0 || think > 0.5 || bag.on ? 'idle' : pose;
    tellBeat = lerp(tellBeat, talkT > 0 ? 1 : 0, ease(dt, 5));
    // repartiendo cartas: mientras le queden (o esté lanzando la última); luego explica con gestos, como en 'point'.
    // Todo sale de q (deal.ts): j = la carta de la mano (o la que lanza) y p = por dónde va el lanzamiento
    const D = dealAt(deck.q, deck.total);
    const dealing = role === 'deal' && deck.total > 0 && !D.done;
    const gesturing = role === 'point' || (role === 'deal' && !dealing);
    const more = D.j + 1 < deck.total;                                     // tras esta, le quedan más
    const take = more ? seg(D.p, THROW.TAKE[0], THROW.TAKE[1]) : 0;        // la de delante del abanico, encogiendo
    const fanN = Math.max(0, deck.total - D.j - 1 - take);                 // las del abanico (con decimales)
    // al cambiar de lado, antes de echar a andar baja la mano (como sebg.ch): en cuanto empieza el cruce
    const leave = walk.from !== walk.to ? clamp01(Math.sin(walk.m * Math.PI) * 4) : 0;
    // el gesto de la frase (su reloj no corre hasta que ha llegado: la primera frase sale mientras aún camina); los de
    // un momento (el pulgar arriba…), pasado su rato, siguen con otro (then)
    if (leave < 0.5) gestT += dt;
    let G = GESTURES[gest];
    if (G.hold !== undefined && G.then && gestT > G.hold) { gest = G.then; gestT = 0; G = GESTURES[gest]; }
    const gs = reduced ? Infinity : gestT; // en calma, sin el "pop" de entrada
    const gArm = G.arm(t, tellBeat, gs);
    // el brazo del contenido lanza (o sujeta la siguiente); tras la última, vuelve a explicar con gestos
    // pescando (la playa): el brazo y la caña según lo que pasa (motion.ts → rodPose)
    const fp = role === 'fish' ? rodPose(fishing, t, reduced) : null;
    const arm = role === 'wave' ? WAVE(t) : fp ? fp.arm : gesturing ? gArm : role === 'tell' ? TELL(t, tellBeat) : dealing ? throwArm(D.p, CARD_HOLD(t), more ? CARD_HOLD(t) : gArm) : REST;
    const armR = role === 'wave' ? waveR : contentRight; // saludar: con la mano que le haya tocado; el resto, hacia el contenido
    // la otra mano: con el abanico en alto mientras queden cartas en él; al quedarse sin ninguna, la baja. Los gestos
    // con las dos manos (G.other) la usan también
    // la otra mano: pescando, abajo (y al sacar algo, el pulgar arriba)
    const other = fp ? (fishing.phase === 'catch' ? THUMB_IN(0.12 * Math.sin(t * 9)) : REST) : dealing ? mixArm(REST, FAN_HOLD(t), clamp01(fanN)) : gesturing && G.other ? G.other(t, tellBeat, gs) : REST;
    const rest = { R: mixArm(armR ? arm : other, REST, leave), L: mixArm(armR ? other : arm, REST, leave) };
    const P = neutral(t, false, rest.R, rest.L, 'open');
    if (role === 'tell') P[armR ? 'handR' : 'handL'] = 'point';
    if (fp) { // el puño en la caña; la cara, según lo que pasa
      P[armR ? 'handR' : 'handL'] = 'fist';
      const ph = fishing.phase;
      if (ph === 'catch') { P[armR ? 'handL' : 'handR'] = 'thumb'; P.eyes = 'happy'; P.mouth = 'grin'; P.mouthS = 1.15; }
      else if (ph === 'bite') { P.eye = 1.28; P.mouth = 'o'; P.mouthS = 0.8; P.browY = 0.07; }
      else if (ph === 'reel') { // recogiendo: SONRIENDO (pedido por Alex: antes se quedaba seria); con el pez dentro de la
        // barra, más (enseña los dientes); fuera, la sonrisa normal y las cejas arriba (¡que no se escape!)
        P.mouth = fishing.good ? 'grin' : 'smile'; P.mouthS = fishing.good ? 1.1 : 1;
        P.browY = fishing.good ? 0.03 : 0.05; P.browA = fishing.good ? -0.06 : 0.06;
        if (!reduced && !fishing.good) P.hz += Math.sin(t * 31) * 0.006 * Math.min(1, Math.abs(fishing.tug ?? 0));
      } else if (ph === 'retrieve') { P.mouth = 'smile'; }
      else if (ph === 'lost') { P.browA = -0.2; P.browY = 0.02; P.mouth = 'flat'; P.hx += 0.08; }
    }
    if (gesturing && leave < 0.5) { // la mano y la cara del gesto
      P[armR ? 'handR' : 'handL'] = G.hand;
      if (G.other) P[armR ? 'handL' : 'handR'] = G.otherHand ?? G.hand;
      if (G.eyes) P.eyes = G.eyes;
      if (G.mouth) P.mouth = G.mouth;
      if (G.head) { const cs = contentRight ? 1 : -1; P.hx += G.head[0]; P.hy += cs * G.head[1]; P.hz -= cs * G.head[2]; }
    }
    if (dealing) {
      // con carta en la mano (hasta soltarla y desde que le crece la siguiente): pinza; al soltarla, la mano abierta
      if (D.p < THROW.RELEASE || (more && D.p >= THROW.GROW[0])) P[armR ? 'handR' : 'handL'] = 'pinch';
      if (fanN > 0.02) P[armR ? 'handL' : 'handR'] = 'hold';
      if (!reduced) P.hy += (contentRight ? 1 : -1) * 0.2 * bell(D.p, 0.05, THROW.BACK); // mira hacia donde la lanza
    }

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
      const br = Math.sin(t * 1.3);
      P.eyes = 'closed'; P.look = 0; P.mouth = 'closed'; P.browY = -0.02;
      P.hx = NOD + br * 0.03; P.hz = Math.sin(t * 0.55) * 0.09; P.sy = 1 + br * 0.02;
    }

    // 2b. Saco de boxeo: cada golpe la empuja (un muelle la devuelve, pasándose un poco) con cara de "¡ay!";
    //     al cuarto seguido se marea (ojos de espiral, la cabeza dando vueltas) y luego la sacude para despejarse
    if (bag.on || bag.dizzyT > 0 || Math.abs(bag.x) + Math.abs(bag.v) > 0.001) {
      bag.v += (-70 * bag.x - 6 * bag.v) * dt;
      bag.x += bag.v * dt;
      if (Math.abs(bag.x) + Math.abs(bag.v) < 0.001) bag.x = bag.v = 0;
      P.px += bag.x * 0.25; P.rz -= bag.x * 0.3; P.hz -= bag.x * 0.45; P.hy += bag.x * 0.35;
      if (bag.on) { P.browA = 0.22; P.browY = 0.03; if (P.mouth === 'smile') P.mouth = 'flat'; }
      if (bag.hitT > 0) { P.eyes = 'closed'; P.mouth = 'o'; P.mouthS = 0.8; P.browA = 0.4; P.look = 0; }
      if (bag.dizzyT > 0) {
        const s = DIZZY - bag.dizzyT;
        if (s < 2.1) {
          const w = s * 5.5, k = 1 - seg(s, 1.7, 2.1);
          P.hz += Math.sin(w) * 0.22 * k; P.hx += Math.cos(w) * 0.14 * k; P.rz += Math.sin(w + 1) * 0.07 * k;
          P.eyes = 'dizzy'; P.mouth = 'o'; P.mouthS = 0.6; P.look = 0; P.browA = 0.3;
        } else { // ¡brrr! sacude la cabeza y abre bien los ojos
          if (!bag.shook) { bag.shook = true; sfx.pim(); }
          P.hy += Math.sin(s * 34) * 0.32 * (1 - seg(s, 2.1, DIZZY)); P.eye = 1.2; P.eyes = 'open'; P.mouth = 'closed'; P.look = 0;
        }
      }
      if (reduced) { P.hz = 0; P.hy = 0; P.hx = 0; }
    }
    bag.hitT = Math.max(0, bag.hitT - dt);
    bag.dizzyT = Math.max(0, bag.dizzyT - dt);

    // 2c. Vida: los acentos (cejas, mirada de reojo, cabeceo, ladeo) y, callada, la boca que a ratos se cierra. No
    //     con un truco, dormida, colgando, cogida, asustada, en el saco de boxeo ni con el menú abierto
    let gx = 0, gy = 0, gw = 0; // mirada de reojo: a dónde y cuánto (0 = mira al ratón)
    let ay = 0, ap = 0, aw = 0; // la cabeza con la mirada: su giro y su inclinación (ya pesados) y cuánto pesan en total
    // pescando (con el sedal en el agua) no se distrae: mira al corcho
    const focused = pose === 'fish' && fishing.phase !== 'idle';
    const lively = !act && !bag.on && bag.dizzyT <= 0 && sleep < 0.1 && yawnT <= 0 && !carried && think < 0.5 && !(drag.on && drag.moved) && startleT <= 0 && enter >= 1;
    if (accents.length) accents = accents.filter((a) => t - a.t0 < a.dur);
    if (lively) {
      if ((nextCue -= dt) <= 0 && !focused) cueRandom(talkT > 0);
      for (const a of accents) {
        const s = t - a.t0;
        if (s < 0) continue;
        const k = easeIO(seg(s, 0, 0.14)) * (1 - easeIO(seg(s, a.dur - 0.28, a.dur)));
        const e = Math.min(a.ease ?? 0.45, a.dur / 2.2); // la cabeza: entra y sale despacio
        const kh = easeIO(seg(s, 0, e)) * (1 - easeIO(seg(s, a.dur - e * 1.15, a.dur)));
        P.browY += (a.brow ?? 0) * k; P.browD += (a.browD ?? 0) * k; P.hz += (a.tilt ?? 0) * kh;
        P.hx += (a.nod ?? 0) * bell(s, 0, a.dur);
        if (a.happy && k > 0.4 && talkT <= 0) { P.eyes = 'happy'; if (P.mouth === 'smile') P.mouth = 'grin'; }
        if (a.gx !== undefined) {
          // los ojos, rápido (como de verdad); se queda la mirada que más pesa
          const w = easeIO(seg(s, 0, 0.1)) * (1 - easeIO(seg(s, a.dur - 0.16, a.dur)));
          if (w > gw) { gw = w; gx = a.gx; gy = a.gy ?? 0; }
          // la cabeza: se suman todas (al encadenar dos miradas pasa de una a otra sin saltar)
          const h = a.head ?? 0.5, f = Math.min(1, h) * kh, far = Math.max(1, h);
          ay += f * a.gx * 0.5 * far; ap += f * (a.gy ?? 0) * 0.22 * far; aw += f;
        }
      }
      if ((shut.left -= dt) <= 0) { shut.on = !shut.on && Math.random() < 0.6; shut.left = shut.on ? rnd(1.5, 4) : rnd(3, 8); }
      if (shut.on && talkT <= 0 && P.mouth === 'smile') P.mouth = 'closed';
      // y cambia el peso de un lado a otro, muy despacio (casi ni se nota)
      P.rz += Math.sin(t * 0.43) * 0.012 + Math.sin(t * 0.21 + 1.3) * 0.008;
      P.px += Math.sin(t * 0.43 + 0.5) * 0.02;
    }

    // 3. Hablar: la boca se abre y se cierra
    let talkOpen = 1;
    if (talkT > 0 && !act && sleep < 0.5 && (P.mouth === 'smile' || P.mouth === 'grin')) {
      const o = Math.abs(Math.sin(t * 15)) * (0.6 + 0.4 * Math.abs(Math.sin(t * 4.3)));
      const gap = Math.sin(t * 2.3) + Math.sin(t * 3.7 + 1) < -1.25; // entre palabras, a ratos, la cierra un momento
      if (o < 0.2 || gap) P.mouth = 'closed'; else talkOpen = 0.35 + 0.65 * o;
      P.hx += Math.sin(t * 7) * 0.02;
    }
    talkT = Math.max(0, talkT - dt);

    // 4. Truco en marcha (los brazos bajan salvo que el truco los use)
    if (act) {
      act.t += dt;
      if (act.t >= act.dur) act = null;
      else {
        // la cara también sale de cero: si estaba saludando, no se queda con los ojos riendo del saludo
        P.R = { ...REST }; P.L = { ...REST }; P.handR = P.handL = 'open'; P.eyes = 'open'; P.mouth = 'smile';
        choreograph(act.name, act.t, P, { once, rest, contentRight, peek: act.peek });
        if (P.gaze) { // a dónde mira (los ojos, de golpe, como de verdad; la cabeza, un poco y con su muelle)
          gx = P.gaze[0]; gy = P.gaze[1]; gw = 1;
          ay = gx * 0.5 * 0.25; ap = gy * 0.22 * 0.25; aw = 0.25;
        }
      }
    }
    if (reduced) { P.px = 0; P.rz = 0; P.hz = 0; }

    // 5. Suavizado hacia la postura objetivo
    const f = ease(dt, 14), fBody = ease(dt, act ? 22 : 10);
    cur.px = lerp(cur.px, P.px, fBody); cur.py = lerp(cur.py, P.py, fBody);
    // tras dar una vuelta entera (el baile) ya está en su sitio: no la deshace al acabar
    if (Math.abs(cur.spin - P.spin) > Math.PI) cur.spin -= Math.sign(cur.spin - P.spin) * Math.PI * 2;
    cur.rz = lerp(cur.rz, P.rz, f); cur.spin = lerp(cur.spin, P.spin, ease(dt, 9)); cur.sy = lerp(cur.sy, P.sy, f);
    cur.hx = lerp(cur.hx, P.hx, f); cur.hy = lerp(cur.hy, P.hy, f); cur.hz = lerp(cur.hz, P.hz, f);
    cur.eye = lerp(cur.eye, P.eye, ease(dt, 18)); cur.open = lerp(cur.open, P.open, ease(dt, 12));
    cur.browY = lerp(cur.browY, P.browY, f); cur.browA = lerp(cur.browA, P.browA, f); cur.browD = lerp(cur.browD, P.browD, f);
    cur.mouthS = lerp(cur.mouthS, P.mouthS, ease(dt, 18)); cur.gloves = lerp(cur.gloves, P.gloves, ease(dt, 12));
    cur.sil = P.sil; cur.dissolve = P.dissolve; cur.noise = P.noise; cur.flash = P.flash;
    if (act) { // trucos: como siempre (un suavizado simple sigue bien sus vaivenes rápidos)
      const fArm = ease(dt, 16);
      lerpArm(cur.R, P.R, fArm); lerpArm(cur.L, P.L, fArm);
      Object.assign(vel.R, ZERO); Object.assign(vel.L, ZERO);
    } else { // muelles: el gesto arranca y frena con suavidad. Repartiendo, el brazo sigue al scroll casi sin retraso
      const w = fp && (fishing.phase === 'cast' || fishing.phase === 'reel') ? ARM_DEAL : lerp(ARM_W, ARM_DEAL, dealing ? deck.v : 0); // el lanzamiento, de golpe; recogiendo, con la barra
      springArm(cur.R, vel.R, P.R, w, dt); springArm(cur.L, vel.L, P.L, w, dt);
    }
    hover = lerp(hover, hoverTo, ease(dt, 8));
    sleep = lerp(sleep, sleepTo, ease(dt, 2));
    think = lerp(think, thinkTo, ease(dt, 8));
    // pescando, con el corcho en el agua: lo mira a él (y no al ratón)
    let lt = lookTo;
    if (fp && fishing.at && fishing.phase !== 'idle' && fishing.phase !== 'catch') {
      const r = hit.getBoundingClientRect(), a = fishing.at;
      lt = { x: Math.max(-1, Math.min(1, (a.x - (r.left + r.width / 2)) / (innerWidth * 0.5))), y: Math.max(-1, Math.min(1, (a.y - (r.top + r.height * 0.3)) / (innerHeight * 0.5))) };
    }
    look.x = lerp(look.x, lt.x * P.look, ease(dt, 6));
    look.y = lerp(look.y, lt.y * P.look, ease(dt, 6));
    happyT = Math.max(0, happyT - dt);
    yawnT = Math.max(0, yawnT - dt);
    startleT = Math.max(0, startleT - dt * 1.2);
    jump = Math.max(0, jump - dt * 2.4);

    // 6. Caminar al cambiar de lado: de perfil hacia donde se mueve, brazos que se balancean y saltitos
    const wDir = sideX(walk.to) - sideX(walk.from);     // +1 hacia la derecha · -1 hacia la izquierda
    const wAmt = wDir && !reduced && !narrow.matches ? Math.sin(walk.m * Math.PI) : 0; // en móvil solo se desliza
    const steps = walk.m * Math.PI * 6;                  // 3 pasos en todo el cruce
    walk.faceS = lerp(walk.faceS, walk.face, ease(dt, 10));
    const turn = lerp(sideTurn(walk.from), sideTurn(walk.to), walk.m) + wDir * walk.faceS * wAmt * 1.25;
    // los brazos que se balancean al caminar entran poco a poco (antes ya ha bajado la mano: leave)
    const kWalk = easeIO(clamp01((wAmt - 0.1) * 2.5));
    shown.R = cur.R; shown.L = cur.L;
    if (kWalk > 0) {
      const sw = Math.sin(steps) * 0.55 * wAmt;
      shown.R = mixArm(cur.R, { x: sw, y: 0, z: 0.12, ex: -0.3 * wAmt, ez: 0 }, kWalk);
      shown.L = mixArm(cur.L, { x: -sw, y: 0, z: 0.12, ex: -0.3 * wAmt, ez: 0 }, kWalk);
      if (kWalk > 0.5) P.handR = P.handL = 'open';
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
      shown.R = mixArm(shown.R, aR, grab); shown.L = mixArm(shown.L, aL, grab);
      P.handR = P.handL = 'open';
    }

    // 7. Aplicar al muñeco
    rig.body.rotation.y = turn;
    rig.body.scale.set(1 / Math.sqrt(cur.sy), cur.sy, 1);
    // la cabeza mira al ratón y, con un acento, hacia donde miran los ojos (pesando lo que diga el acento); todo pasa por
    // un muelle: recorre el camino entero, sin saltos
    {
      const k = Math.min(1, aw), my = look.x * 0.5, mp = look.y * 0.22;
      follow(headAim.yaw, aw > 1 ? ay / aw : my * (1 - k) + ay, HEAD_W, dt);
      follow(headAim.pitch, aw > 1 ? ap / aw : mp * (1 - k) + ap, HEAD_W, dt);
    }
    rig.head.rotation.set(
      headAim.pitch.x * (1 - wAmt) + cur.hx,
      turn * (0.55 + 0.4 * wAmt) + headAim.yaw.x * (1 - wAmt) + cur.hy,
      -headAim.yaw.x * 0.1 + cur.hz,
    );
    rig.head.position.y = HEAD_Y + Math.sin(t * 1.7) * 0.02;

    // parpadea cada 2-5,5 s; a veces, dos seguidos
    if (!act) { nextBlink -= dt; if (nextBlink < 0) { blink = 1; nextBlink = Math.random() < 0.18 ? 0.28 : 2 + Math.random() * 3.5; } }
    blink = Math.max(0, blink - dt * 7);
    const open = Math.max(0.08, cur.open - Math.sin(blink * Math.PI));
    for (const e of rig.eyes) {
      const mode = P.eyes === 'winkL' ? (e.d < 0 ? 'happy' : 'open') : P.eyes === 'winkR' ? (e.d > 0 ? 'happy' : 'open') : P.eyes;
      e.oval.visible = mode === 'open';
      e.happy.visible = mode === 'happy';
      e.closed.visible = mode === 'closed';
      e.spiral.visible = mode === 'dizzy';
      if (mode === 'dizzy') e.spiral.rotation.z = -t * 9 * e.d; // las espirales giran
      e.oval.scale.set(cur.eye, cur.eye * open, 1);
      e.oval.position.set(lerp(look.x, gx, gw) * 0.03, -lerp(look.y, gy, gw) * 0.025, 0); // miran al ratón (o de reojo)
    }
    for (const b of rig.brows) {
      b.bar.position.y = cur.browY + b.d * cur.browD; // browD: una más arriba que la otra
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
    placeArm(rig.arms.R, shown.R, cur.gloves); placeArm(rig.arms.L, shown.L, cur.gloves);
    for (const n of OUTFIT_NAMES) { // ponérsela: crece pasándose un poco (pop) · quitársela: encoge
      const w = worn[n], g = rig.outfit.items[n];
      w.v = reduced ? +w.on : Math.max(0, Math.min(1, w.v + (w.on ? dt / 0.42 : -dt / 0.22)));
      g.visible = w.v > 0.001;
      g.scale.setScalar(Math.max(0.001, w.on ? easeOutBack(w.v) : w.v));
    }
    // cartas (trayectoria): el abanico en la mano de fuera y la siguiente en la del contenido. Aparecen con un "pop"
    // al llegar a la sección y se van al cambiar de pose, al caminar, dormirse o hacer un truco. Al lanzar, la de la
    // mano desaparece justo al soltarla (desde ahí vuela la de la página, igual y en el mismo sitio); luego la de
    // delante del abanico encoge y en la mano le crece la siguiente (deal.ts → TAKE / GROW). Al subir, al revés
    {
      const show = role === 'deal' && !act && wAmt < 0.2 && dealing;
      deck.v = reduced ? +show : Math.max(0, Math.min(1, deck.v + (show ? dt / 0.35 : -dt / 0.2)));
      const th = contentRight ? hands.R : hands.L, fh = contentRight ? hands.L : hands.R;
      hands.R.fan.visible = hands.L.card.visible = false; // por si cambia de lado
      hands.L.fan.visible = hands.R.card.visible = false;
      const pop = Math.max(0.001, easeOutBack(deck.v));
      const grow = more ? seg(D.p, THROW.GROW[0], THROW.GROW[1]) : 0;
      const inHand = D.done ? 0 : D.p < THROW.RELEASE ? 1 : easeOutBack(grow);
      th.card.visible = deck.v > 0.001 && inHand > 0.001;
      th.card.scale.setScalar((pop * Math.max(0.001, inHand)) / HAND_SCALE); // las manos son más grandes: la carta no
      fh.fan.visible = deck.v > 0.001 && fanN > 0.001;
      fh.fan.scale.setScalar(pop / HAND_SCALE);
      fh.setFan(fanN);
    }
    // la caña (la playa): en el puño del lado del agua. Aparece con un "pop" y se va con un truco, al caminar o dormirse.
    // Al lanzar va de golpe con el brazo; si no, se mueve con suavidad
    {
      const show = role === 'fish' && !act && wAmt < 0.2;
      rodNow.v = reduced ? +show : Math.max(0, Math.min(1, rodNow.v + (show ? dt / 0.35 : -dt / 0.2)));
      rod.root.visible = rodNow.v > 0.001;
      if (rod.root.visible) {
        const a = rig.arms[contentRight ? 'R' : 'L'];
        if (rod.root.parent !== a.hand) a.hand.add(rod.root);
        const g = fp ?? rodPose({ phase: 'idle' }, t, reduced), f = fishing.phase === 'cast' ? 1 : ease(dt, fishing.phase === 'reel' ? 18 : 12);
        rodNow.lean = lerp(rodNow.lean, g.lean, f); rodNow.rx = lerp(rodNow.rx, g.rx, f);
        rodNow.bend = lerp(rodNow.bend, g.bend, ease(dt, 10));
        rod.root.rotation.set(rodNow.rx, 0, a.d * rodNow.lean);
        rod.bend(rodNow.bend);
        if (fishing.reeling) { rodNow.crank += dt * 16; rod.crank(rodNow.crank); }
        rod.root.scale.setScalar((Math.max(0.001, easeOutBack(rodNow.v)) * ROD.scale) / HAND_SCALE); // las manos son más grandes: la caña no
      }
    }
    // el gorro le aplasta un poco el pelo; al quitárselo, el pelo vuelve a subir con un rebote muy leve (muelle)
    const flat = worn.hat.on && worn.hat.v > 0.5 ? HAT_FLAT : 0;
    if (reduced) { hair.s = flat; hair.v = 0; }
    else { hair.v += (180 * (flat - hair.s) - 9 * hair.v) * dt; hair.s += hair.v * dt; }
    rig.hair.scale.set(1 + hair.s * 0.3, 1 - hair.s, 1 + hair.s * 0.3);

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
    opts.onFrame?.();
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
    trick(name) {
      // cucú: la altura con la que solo asoman los ojos por el borde de abajo (en móvil la figura ya queda algo hundida)
      const fr = hit.getBoundingClientRect();
      const yBot = lerp(FRAME_BODY[0], FRAME_HEAD[0], frame), span = lerp(FRAME_BODY[1], FRAME_HEAD[1], frame) - yBot;
      const under = fr.height ? Math.max(0, (fr.bottom - innerHeight) / fr.height) : 0; // lo que queda por debajo
      const peek = yBot + under * span - HEAD_Y + 0.25; // los ojos (a -0,03 del centro de la cabeza), enteros por encima
      act = { name, t: 0, dur: moveTime(name), fired: new Set(), peek }; thinkTo = 0;
    },
    thinking(v) { thinkTo = v ? 1 : 0; if (!v) lookTo.y = 0; },
    poke() { jump = 1; happyT = 0.6; },
    talk(sec) { talkT = Math.max(talkT, sec); },
    gesture(name) { gest = name; gestT = 0; cueLine(GESTURES[name].gaze); },
    cards(q, total) { deck.q = q; deck.total = Math.max(0, total); },
    handCard() {
      const k = side !== 'right' ? 'R' : 'L', card = hands[k].card;
      if (deck.v < 0.5) return null; // no tiene las cartas a la vista (caminando, en un truco…)
      // si ahora no la tiene en la mano (ya la ha soltado), dónde estaría al soltarla
      const now = card.visible && card.scale.x * HAND_SCALE > 0.6, sc = card.scale.x;
      if (!now) { placeArm(rig.arms[k], RELEASE, cur.gloves); card.scale.setScalar(1 / HAND_SCALE); }
      rig.root.updateMatrixWorld();
      const r = canvas.getBoundingClientRect();
      const toScreen = (v: THREE.Vector3) => { v.project(camera); return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height }; };
      const c = toScreen(card.localToWorld(new THREE.Vector3(0, 0, 0)));
      const top = toScreen(card.localToWorld(new THREE.Vector3(0, CARD.h / 2, 0)));
      const h = Math.hypot(top.x - c.x, top.y - c.y) * 2; // alto en pantalla (el ancho puede verse de canto)
      if (!now) { placeArm(rig.arms[k], shown[k], cur.gloves); card.scale.setScalar(sc); rig.root.updateMatrixWorld(); }
      return { x: c.x, y: c.y, w: h / 1.4, angle: (Math.atan2(top.x - c.x, c.y - top.y) * 180) / Math.PI };
    },
    fish(s) {
      if (s.phase !== fishing.phase && !reduced) { // ¡lo tengo! da un salto · ¡ha picado! un respingo
        if (s.phase === 'catch') { jump = 1; happyT = Math.max(happyT, 0.4); }
        if (s.phase === 'bite') jump = Math.max(jump, 0.45);
      }
      fishing = { ...s };
    },
    still(on) { quiet = on; if (on) { hoverTo = 0; drag.on = false; } },
    rodTip() {
      if (rodNow.v < 0.5 || !rod.root.visible) return null;
      rig.root.updateMatrixWorld();
      const p = rod.tip.getWorldPosition(new THREE.Vector3()).project(camera);
      const r = canvas.getBoundingClientRect();
      return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
    },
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
    box(on) { bag.on = on; bag.hits = 0; if (on) { act = null; thinkTo = 0; } },
    punch(x) {
      if (!bag.on) return;
      const r = hit.getBoundingClientRect();
      const dir = x < r.left + r.width / 2 ? 1 : -1; // le das por la izquierda → se va hacia la derecha
      bag.v += dir * (reduced ? 0 : 7);
      bag.hitT = 0.3;
      sfx.punch();
      if (bag.dizzyT <= 0 && ++bag.hits >= 4) { // al cuarto golpe seguido, se marea
        bag.hits = 0; bag.dizzyT = DIZZY; bag.shook = false;
        setTimeout(() => sfx.dizzy(), 160);
      }
    },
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
      narrow.removeEventListener('change', onNarrow);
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
