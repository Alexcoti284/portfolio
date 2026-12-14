// La mascota: la escena y, en cada fotograma, lo que hace. Cada comportamiento está en su archivo:
//
//   model/         la forma del muñeco           posture.ts     la postura de cada sección
//   outfit.ts      la ropa                       motion.ts      poses y gestos
//   look.ts        lo que se ajusta a mano       choreograph.ts los trucos
//   dither.ts      el filtro de puntos           life.ts        la cara "viva"
//   frame.ts       encuadre y círculo            sleep.ts       dormirse
//   walk.ts        cambiar de lado               drag.ts        arrastrarla
//   dealer.ts      las cartas en la mano         bag.ts         el saco de boxeo
//
// En cada fotograma se calcula una postura objetivo (P) y lo que se ve (cur) la persigue con suavidad.

import * as THREE from 'three';
import { sfx } from '../../lib/sound';
import { clamp, damp, easeOutBack, lerp } from '../../lib/math';
import { dotSize, NARROW } from '../../lib/screen';
import { createBag } from './bag';
import { choreograph } from './choreograph';
import { createDealer } from './dealer';
import { createDither } from './dither';
import { createDrag } from './drag';
import { createExpression, speak } from './expression';
import { circleClip, frameBounds } from './frame';
import { placeArm, setHand } from './hands';
import { createLife, noGaze } from './life';
import { addLights } from './light';
import { buildModel, HEAD_Y } from './model';
import { GESTURES, mixArm, neutral, REST, waveBeat } from './motion';
import { createGesture, sectionPose } from './posture';
import { createSleep } from './sleep';
import { follow, springArm, STILL_ARM, type Spring } from './springs';
import { TRICK_TIME, type Trick } from './tricks';
import type { Mascot, MascotOpts, Pose, Side } from './types';
import { createWalk } from './walk';
import { createWardrobe } from './wardrobe';

export type { Gesture, Mascot, MascotOpts, OutfitName, Pose, Side } from './types';

// rapidez de los muelles de los brazos (con 13 el gesto se coloca en ~0,35 s); repartiendo cartas siguen al scroll
const ARM_W = 13;
const ARM_DEAL = 60;
const HEAD_W = 7.5; // la cabeza detrás de los ojos: ~0,5 s en llegar, sin pasarse

export function createMascot(canvas: HTMLCanvasElement, opts: MascotOpts): Mascot {
  const { reduced } = opts;
  const narrow = matchMedia(NARROW);
  const abort = new AbortController(); // quita todos los escuchadores al destruirla
  const signal = abort.signal;

  // ── Escena ──
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: false });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 100);
  addLights(scene);
  const rig = buildModel();
  scene.add(rig.root);
  const dither = createDither(renderer);

  // ── Tamaño ──
  // El lienzo es más grande que la figura (brazos y saltos no se cortan): ratioH. Y puede bajar más que ella (en
  // el círculo, hasta el borde de la pantalla): belowR
  const hit = canvas.parentElement ?? canvas; // el botón de la figura, que recibe el ratón
  let dot = dotSize();
  let W = 2, H = 2, ratioH = 1, belowR = 0, figW = 0, figH = 0;
  let redraw: (() => void) | null = null;

  const resize = () => {
    const r = canvas.getBoundingClientRect(), fr = hit.getBoundingClientRect();
    ratioH = fr.height ? r.height / fr.height : 1;
    belowR = fr.height ? (r.bottom - fr.bottom) / fr.height : 0;
    figW = hit.offsetWidth; // sin giros ni desplazamientos, para el recorte del círculo
    figH = hit.offsetHeight;
    const w = Math.max(2, Math.round(r.width / dot)), h = Math.max(2, Math.round(r.height / dot));
    if (w !== W || h !== H) {
      W = w;
      H = h;
      renderer.setSize(W, H, false);
      dither.setSize(W, H);
      camera.aspect = W / H;
    }
    redraw?.(); // cambiar el tamaño borra el lienzo: se redibuja en el acto
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  narrow.addEventListener('change', () => {
    dot = dotSize();
    resize();
  }, { signal });

  // ── Estado ──
  let t = 0;
  let side: Side = 'right';
  let pose: Pose = 'wave';
  let frame = 0; // encuadre: 0 cuerpo entero → 1 cabeza y hombros
  let unitPx = 100; // px de pantalla por unidad del muñeco (del último fotograma)
  let clip = '';  // el recorte que hay puesto

  // reacciones (cuentas atrás y niveles)
  let talkT = 0, tellBeat = 0;
  let hover = 0, hoverTo = 0;
  let think = 0, thinkTo = 0;
  let jump = 0, happyT = 0, startleT = 0;
  let waveR = Math.random() < 0.5; // con qué mano saluda

  // entrada: sube desde abajo, o la trae la mano
  let enter = reduced || opts.intro ? 1 : 0;
  let carried = false;
  const held = { y: 0, r: 0 };

  // truco en marcha
  let act: { name: Trick; t: number; dur: number; fired: Set<string>; peek: number } | null = null;
  const once = (id: string, at: number, fn: () => void) => {
    if (act && act.t >= at && !act.fired.has(id)) {
      act.fired.add(id);
      fn();
    }
  };

  // hacia dónde mira
  const look = { x: 0, y: 0 }, lookTo = { x: 0, y: 0 };
  const headAim: { yaw: Spring; pitch: Spring } = { yaw: { x: 0, v: 0 }, pitch: { x: 0, v: 0 } };

  // lo que se ve
  const cur = neutral(0, true, REST, REST, 'open');
  const vel = { R: { ...STILL_ARM }, L: { ...STILL_ARM } };
  const shown = { R: cur.R, L: cur.L }; // los brazos con el caminar y el arrastre encima

  // ── Comportamientos ──
  const walk = createWalk();
  const gesture = createGesture();
  const life = createLife();
  const bag = createBag(reduced);
  const dealer = createDealer(rig, reduced);
  const wardrobe = createWardrobe(rig, reduced);
  const expression = createExpression(rig);
  const sleep = createSleep({
    onSleep: opts.onSleep,
    onStartle: () => {
      startleT = 1.3;
      jump = 1;
      opts.onWake?.();
    },
  });
  const drag = createDrag(hit, { reduced, unit: () => unitPx, onStartle: () => { startleT = 1; } });

  // ── Ratón, puntero y foco ──

  /** Pasarle el ratón por la nariz (cruzar su vertical a su altura) la hace estornudar */
  const lastPointer = { x: NaN, y: NaN };
  const nosePos = new THREE.Vector3();
  let noseCool = 0; // no vuelve a estornudar hasta pasado un rato
  const noseSwipe = (x: number, y: number) => {
    const px = lastPointer.x, py = lastPointer.y;
    lastPointer.x = x;
    lastPointer.y = y;
    if (Number.isNaN(px) || px === x || performance.now() < noseCool || act || bag.on || drag.on || sleep.level > 0.5) return;

    rig.nose.getWorldPosition(nosePos).project(camera);
    const r = canvas.getBoundingClientRect();
    const nx = r.left + ((nosePos.x + 1) / 2) * r.width, ny = r.top + ((1 - nosePos.y) / 2) * r.height;
    if ((px - nx) * (x - nx) > 0) return; // no la ha cruzado
    const cy = py + (y - py) * ((nx - px) / (x - px)); // a qué altura la cruza
    if (Math.abs(cy - ny) > Math.max(12, 0.17 * unitPx)) return;

    noseCool = performance.now() + 4000;
    opts.onNose?.();
  };

  const lookAhead = () => { lookTo.x = lookTo.y = 0; };

  addEventListener('pointermove', (e) => {
    const r = hit.getBoundingClientRect();
    lookTo.x = clamp((e.clientX - (r.left + r.width / 2)) / (innerWidth * 0.5), -1, 1);
    lookTo.y = clamp((e.clientY - (r.top + r.height * 0.3)) / (innerHeight * 0.5), -1, 1);
    sleep.wake(); // basta con mover el ratón por la página, aunque la ventana no tenga el foco
    if (!document.hasFocus()) sleep.countdown();
    if (e.pointerType === 'mouse') noseSwipe(e.clientX, e.clientY);
    drag.move(e);
  }, { passive: true, signal });

  const release = (e: PointerEvent) => {
    if (e.pointerType === 'touch') lookAhead(); // al levantar el dedo vuelve a mirar al frente
    drag.up();
  };
  addEventListener('pointerup', release, { signal });
  addEventListener('pointercancel', release, { signal });
  addEventListener('blur', () => sleep.countdown(), { signal });
  addEventListener('focus', () => sleep.wake(), { signal });

  hit.addEventListener('pointerdown', (e) => {
    if (!bag.on) drag.down(e as PointerEvent); // en el saco de boxeo los clics son golpes
  }, { signal });
  hit.addEventListener('pointerenter', () => { hoverTo = 1; }, { signal });
  hit.addEventListener('pointerleave', () => { hoverTo = 0; }, { signal });

  // el ratón sale de la ventana: mira al frente y empieza a contar para dormirse
  document.addEventListener('mouseout', (e) => {
    if (e.relatedTarget) return;
    lookAhead();
    sleep.countdown();
  }, { signal });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return sleep.stop(); // en otra pestaña: ni se duerme ni suena
    loop();
    if (!document.hasFocus()) sleep.countdown();
  }, { signal });

  // ── Un fotograma ──
  const update = (dt: number) => {
    t += dt;
    const contentRight = side !== 'right'; // el contenido queda a la derecha de la mascota

    // 1. La postura de la sección. Dormida, con el menú o en el saco de boxeo se queda quieta
    const role: Pose = sleep.level > 0.5 || sleep.yawning || think > 0.5 || bag.on ? 'idle' : pose;
    tellBeat = lerp(tellBeat, talkT > 0 ? 1 : 0, damp(dt, 5));
    const deal = dealer.plan(role);
    const leave = walk.leaving;
    const { P, rest } = sectionPose({
      t, role, contentRight, waveRight: waveR, tellBeat, leave, reduced, deal,
      gesture: gesture.update(dt, leave < 0.5),
    });

    // 2. Reacciones
    if (enter < 1) { // subida desde abajo con un rebote (si no la trae la mano)
      enter = Math.min(1, enter + dt / 1.3);
      const e = easeOutBack(enter);
      P.py = -3.6 * (1 - e);
      P.rz = (contentRight ? 0.35 : -0.35) * (1 - e);
      P.eyes = enter > 0.7 ? 'open' : 'happy';
    }
    if (role === 'wave') { // al saludar se ríe con los ojos y ladea la cabeza hacia la mano
      const k = waveBeat(t);
      P[waveR ? 'handR' : 'handL'] = 'wave';
      if (k > 0.35) {
        P.eyes = 'happy';
        P.mouth = 'grin';
      }
      P.hz += (waveR ? -1 : 1) * 0.07 * k;
    }
    if (hover > 0.5) {
      P.mouthS = 1.12;
      P.browY = 0.03;
    }
    if (think > 0.5) {
      lookTo.y = -0.9;
      P.hz = 0.12;
      P.browY = 0.05;
      P.mouth = 'closed';
    }
    if (happyT > 0) {
      P.eyes = 'happy';
      P.mouth = 'grin';
      P.mouthS = 1.15;
    }
    if (startleT > 0) { // ojos como platos
      P.eyes = 'open';
      P.eye = 1.3;
      P.mouth = 'o';
      P.browY = 0.08;
    }
    if (drag.dragging) {
      P.eye = 1.15;
      P.mouth = 'o';
      P.browY = 0.06;
    }
    if (carried) { // colgando de la mano: sorprendida y con los brazos sueltos
      P.eye = 1.2;
      P.mouth = 'o';
      P.browY = 0.07;
      P.look = 0;
      P.R = { x: 0.1, y: 0, z: 0.35 + Math.sin(t * 6) * 0.08, ex: 0, ez: 0.15 };
      P.L = { x: 0.1, y: 0, z: 0.35 + Math.sin(t * 6 + 1) * 0.08, ex: 0, ez: 0.15 };
      P.handR = P.handL = 'open';
    }
    sleep.apply(P, t);
    bag.apply(P, dt);

    // 3. La cara viva (solo si está tranquila)
    const lively = !act && !bag.on && !bag.dizzy && sleep.level < 0.1 && !sleep.yawning && !carried && think < 0.5
      && !drag.dragging && startleT <= 0 && enter >= 1;
    let gaze = life.apply(P, { t, dt, talking: talkT > 0, contentRight, lively });

    // 4. Hablar
    let talkOpen = 1;
    if (talkT > 0 && !act && sleep.level < 0.5 && (P.mouth === 'smile' || P.mouth === 'grin')) talkOpen = speak(P, t);
    talkT = Math.max(0, talkT - dt);

    // 5. Truco en marcha
    if (act) {
      act.t += dt;
      if (act.t >= act.dur) {
        act = null;
      } else {
        // brazos y cara salen de cero: si estaba saludando, no se queda con los ojos riendo
        P.R = { ...REST };
        P.L = { ...REST };
        P.handR = P.handL = 'open';
        P.eyes = 'open';
        P.mouth = 'smile';
        choreograph(act.name, act.t, P, { once, rest, contentRight, peek: act.peek });
        if (P.gaze) {
          const [x, y] = P.gaze;
          gaze = { ...noGaze(), x, y, w: 1, yaw: x * 0.5 * 0.25, pitch: y * 0.22 * 0.25, headW: 0.25 };
        }
      }
    }
    if (reduced) P.px = P.rz = P.hz = 0;

    // 6. Suavizado hacia la postura objetivo
    const f = damp(dt, 14), fBody = damp(dt, act ? 22 : 10);
    cur.px = lerp(cur.px, P.px, fBody);
    cur.py = lerp(cur.py, P.py, fBody);
    // tras dar una vuelta entera (el baile) ya está en su sitio: no la deshace
    if (Math.abs(cur.spin - P.spin) > Math.PI) cur.spin -= Math.sign(cur.spin - P.spin) * Math.PI * 2;
    cur.spin = lerp(cur.spin, P.spin, damp(dt, 9));
    cur.rz = lerp(cur.rz, P.rz, f);
    cur.sy = lerp(cur.sy, P.sy, f);
    cur.hx = lerp(cur.hx, P.hx, f);
    cur.hy = lerp(cur.hy, P.hy, f);
    cur.hz = lerp(cur.hz, P.hz, f);
    cur.eye = lerp(cur.eye, P.eye, damp(dt, 18));
    cur.open = lerp(cur.open, P.open, damp(dt, 12));
    cur.browY = lerp(cur.browY, P.browY, f);
    cur.browA = lerp(cur.browA, P.browA, f);
    cur.browD = lerp(cur.browD, P.browD, f);
    cur.mouthS = lerp(cur.mouthS, P.mouthS, damp(dt, 18));
    cur.gloves = lerp(cur.gloves, P.gloves, damp(dt, 12));
    cur.sil = P.sil;
    cur.dissolve = P.dissolve;
    cur.noise = P.noise;
    cur.flash = P.flash;

    if (act) { // en los trucos, un suavizado simple sigue bien los vaivenes rápidos
      const fArm = damp(dt, 16);
      Object.assign(cur.R, mixArm(cur.R, P.R, fArm));
      Object.assign(cur.L, mixArm(cur.L, P.L, fArm));
      Object.assign(vel.R, STILL_ARM);
      Object.assign(vel.L, STILL_ARM);
    } else { // muelles: el gesto arranca y frena con suavidad
      const w = lerp(ARM_W, ARM_DEAL, deal.dealing ? dealer.shown : 0);
      springArm(cur.R, vel.R, P.R, w, dt);
      springArm(cur.L, vel.L, P.L, w, dt);
    }

    hover = lerp(hover, hoverTo, damp(dt, 8));
    think = lerp(think, thinkTo, damp(dt, 8));
    look.x = lerp(look.x, lookTo.x * P.look, damp(dt, 6));
    look.y = lerp(look.y, lookTo.y * P.look, damp(dt, 6));
    sleep.update(dt);
    happyT = Math.max(0, happyT - dt);
    startleT = Math.max(0, startleT - dt * 1.2);
    jump = Math.max(0, jump - dt * 2.4);

    // 7. Caminar y arrastre (van encima de los brazos)
    const { amount: walking, steps, turn } = walk.update(dt, reduced || narrow.matches);
    const swing = walk.arms(cur.R, cur.L, walking, steps);
    shown.R = swing.R;
    shown.L = swing.L;
    if (swing.swinging) P.handR = P.handL = 'open';

    drag.step(dt);
    const stiff = drag.stiffArms(shown.R, shown.L, t);
    if (stiff) {
      shown.R = stiff.R;
      shown.L = stiff.L;
      P.handR = P.handL = 'open';
    }

    // 8. Aplicar al muñeco
    rig.body.rotation.y = turn;
    rig.body.scale.set(1 / Math.sqrt(cur.sy), cur.sy, 1);

    // la cabeza mira al ratón o, con un acento, hacia donde miran los ojos; con un muelle, sin saltos
    const k = Math.min(1, gaze.headW);
    const yaw = gaze.headW > 1 ? gaze.yaw / gaze.headW : look.x * 0.5 * (1 - k) + gaze.yaw;
    const pitch = gaze.headW > 1 ? gaze.pitch / gaze.headW : look.y * 0.22 * (1 - k) + gaze.pitch;
    follow(headAim.yaw, yaw, HEAD_W, dt);
    follow(headAim.pitch, pitch, HEAD_W, dt);
    rig.head.rotation.set(
      headAim.pitch.x * (1 - walking) + cur.hx,
      turn * (0.55 + 0.4 * walking) + headAim.yaw.x * (1 - walking) + cur.hy,
      -headAim.yaw.x * 0.1 + cur.hz,
    );
    rig.head.position.y = HEAD_Y + Math.sin(t * 1.7) * 0.02;

    expression.update(dt, t, P, cur, look, gaze, talkOpen, !!act);
    setHand(rig.arms.R, P.handR);
    setHand(rig.arms.L, P.handL);
    placeArm(rig.arms.R, shown.R, cur.gloves);
    placeArm(rig.arms.L, shown.L, cur.gloves);
    wardrobe.update(dt);
    // las cartas se esconden al caminar, dormirse o hacer un truco
    dealer.update(dt, role === 'deal' && !act && walking < 0.2 && deal.dealing, contentRight, deal);

    // 9. Encuadre y posición de todo el muñeco
    const { bottom, span } = frameBounds(frame);
    const h = span * ratioH, cy = bottom - belowR * span + h / 2;
    unitPx = (H * dot) / h;
    const hop = Math.sin(jump * Math.PI) * 0.35 + Math.abs(Math.sin(steps)) * 0.1 * walking;
    // el péndulo gira alrededor de la cabeza (de donde la tienes cogida): se compensa la posición
    const a = drag.angle;
    rig.root.position.set(
      cur.px + drag.x / unitPx + HEAD_Y * Math.sin(a),
      cur.py - drag.y / unitPx + hop + held.y + HEAD_Y * (1 - Math.cos(a)),
      0,
    );
    rig.root.rotation.set(0, cur.spin, cur.rz + a + Math.sin(steps) * 0.04 * walking + held.r);
    rig.root.scale.set(1, 1 - Math.sin(jump * Math.PI * 2) * 0.05, 1); // el "chof" del salto
    opts.onMove?.(drag.x + cur.px * unitPx, drag.y - (hop + Math.max(-1.2, cur.py)) * unitPx);

    const dist = 15;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(h / 2 / dist));
    camera.position.set(0, cy, dist);
    camera.lookAt(0, cy, 0);
    camera.updateProjectionMatrix();
    dither.render(scene, camera, cur, t);

    const nextClip = circleClip(frame, drag.open, figW, figH);
    if (nextClip !== clip) {
      clip = nextClip;
      hit.style.clipPath = nextClip;
    }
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
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  /** De un punto del mundo a la pantalla */
  const toScreen = (p: THREE.Vector3) => {
    p.project(camera);
    const r = canvas.getBoundingClientRect();
    return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
  };

  return {
    set(o) {
      if (o.side) side = o.side;
      if (o.pose && o.pose !== pose) {
        if (o.pose === 'wave') waveR = Math.random() < 0.5;
        pose = o.pose;
      }
    },
    travel: walk.travel,
    frame(v) { frame = clamp(v, 0, 1); },
    talk(sec) { talkT = Math.max(talkT, sec); },
    gesture(name) {
      gesture.start(name);
      life.line(t, side !== 'right', GESTURES[name].gaze);
    },
    cards: dealer.set,
    handCard() {
      const contentRight = side !== 'right';
      return dealer.onScreen(camera, canvas, contentRight, contentRight ? shown.R : shown.L, cur.gloves);
    },

    tap(x, y) {
      if (drag.consumeMoved()) return 'drag';
      const r = canvas.getBoundingClientRect();
      ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      if (raycaster.intersectObject(rig.nose, false).length) return 'nose';
      if (!act) {
        happyT = 0.9;
        jump = 1;
      }
      return 'body';
    },
    trick(name) {
      // cucú: la altura con la que solo asoman los ojos por el borde de abajo (en móvil ya queda algo hundida)
      const fr = hit.getBoundingClientRect();
      const { bottom, span } = frameBounds(frame);
      const under = fr.height ? Math.max(0, (fr.bottom - innerHeight) / fr.height) : 0; // lo que queda por debajo
      const peek = bottom + under * span - HEAD_Y + 0.25;
      act = { name, t: 0, dur: TRICK_TIME[name].dur, fired: new Set(), peek };
      thinkTo = 0;
    },
    thinking(on) {
      thinkTo = on ? 1 : 0;
      if (!on) lookTo.y = 0;
    },
    poke() {
      jump = 1;
      happyT = 0.6;
    },
    box(on) {
      bag.set(on);
      if (on) {
        act = null;
        thinkTo = 0;
      }
    },
    punch(x) {
      if (!bag.on) return;
      const r = hit.getBoundingClientRect();
      bag.punch(x < r.left + r.width / 2 ? 1 : -1); // le das por la izquierda → se va a la derecha
    },

    carry(on) {
      carried = on;
      if (!on) {
        happyT = 1.3;
        jump = 1;
      }
    },
    hold(lift, tilt) {
      held.y = lift;
      held.r = tilt;
    },
    headTop() {
      rig.root.updateMatrixWorld();
      return toScreen(rig.head.localToWorld(new THREE.Vector3(0, 1.15, 0)));
    },

    wear(list, instant = false) {
      if (wardrobe.wear(list, instant) && !act && !reduced) {
        happyT = Math.max(happyT, 0.5);
        jump = Math.max(jump, 0.6);
      }
      redraw?.();
    },
    item(name) { return rig.outfit.items[name]; },
    startle() {
      startleT = 1;
      jump = 1;
      sfx.surprise();
    },
    onShake: drag.onShake,
    anchor(what) {
      rig.root.updateMatrixWorld();
      const obj = what === 'head' ? rig.head : rig.outfit.items[what];
      const at = toScreen(obj.getWorldPosition(new THREE.Vector3()));
      return { ...at, unit: unitPx, q: obj.getWorldQuaternion(new THREE.Quaternion()) };
    },

    destroy() {
      cancelAnimationFrame(raf);
      sleep.stop();
      ro.disconnect();
      abort.abort();
      renderer.dispose();
      dither.dispose();
    },
  };
}
