// Manos y brazos del muñeco: la forma de la mano (cada dedo y el pulgar con su muelle) y el giro de hombro, codo y
// muñeca.

import type { ArmRig } from './model';
import type { Arm, Hand } from './motion';
import { follow, type Spring } from './springs';

type Four = [number, number, number, number];

/** Una forma de la mano. Los dedos van del índice al meñique */
interface Shape {
  curl: Four;   // 0 = estirado · 1 = cerrado · negativo = cierra hacia atrás (el pulgar arriba)
  spread: Four; // separación de lado, en radianes: negativo hacia el pulgar
  reach: Four;  // largo (1 = el normal; más, para que se lea hacia dónde señala)
  thumb: { bend: number; out: number; tip: number; reach: number; back: number };
}

const all = (n: number): Four => [n, n, n, n];

const SHAPES: Record<Exclude<Hand, 'glove'>, Shape> = {
  // relajada: los dedos un poco curvos y algo abiertos
  open: {
    curl: [0.1, 0.14, 0.2, 0.28], spread: [-0.05, -0.02, 0.03, 0.09], reach: all(1),
    thumb: { bend: 0, out: 0.9, tip: 0.2, reach: 1, back: 0.05 },
  },
  // abierta del todo, en abanico, para que se lea con los puntos
  wave: {
    curl: [0.03, 0.03, 0.05, 0.09], spread: [-0.22, -0.077, 0.077, 0.22], reach: all(1.12),
    thumb: { bend: 0, out: 1.1, tip: 0.1, reach: 1.1, back: 0.05 },
  },
  point: {
    curl: [0, 1, 1, 1], spread: [0, 0, 0, 0], reach: [1.3, 1, 1, 1],
    thumb: { bend: -0.5, out: 0.55, tip: 0.5, reach: 1, back: 0.05 },
  },
  peace: {
    curl: [0, 0, 1, 1], spread: [-0.34, 0.3, 0, 0], reach: [1.45, 1.45, 1, 1],
    thumb: { bend: -0.8, out: 0.4, tip: 0.6, reach: 1, back: 0.05 },
  },
  fist: {
    curl: all(1), spread: all(0), reach: all(1),
    thumb: { bend: -0.8, out: 0.4, tip: 0.7, reach: 1, back: 0.05 },
  },
  // sujeta el abanico de cartas
  hold: {
    curl: all(0.55), spread: all(0), reach: all(1),
    thumb: { bend: -0.8, out: 0.4, tip: 0.5, reach: 1, back: 0.05 },
  },
  // una carta entre el pulgar y los dedos
  pinch: {
    curl: all(0.35), spread: all(0), reach: all(1),
    thumb: { bend: -0.5, out: 0.4, tip: 0.35, reach: 1, back: 0.05 },
  },
  // la mano está "en espejo": con el pulgar arriba se vería el dorso, así que ahí los dedos cierran al otro lado
  thumb: {
    curl: all(-1), spread: all(0), reach: all(1),
    thumb: { bend: 0, out: 1.5, tip: 0, reach: 1.45, back: -0.05 },
  },
};

/** Cuánto se dobla cada falange cuando el dedo está cerrado del todo (radianes) */
const BEND = [1.2, 1.5, 1.05];

// rapidez de los muelles de los dedos: cierran en cascada, del índice al meñique, y el pulgar va un poco detrás
const W_CURL = 17;
const STAGGER = [1, 0.93, 0.86, 0.8];
const W_SPREAD = 14;
const W_THUMB = 14;
const DAMPING = 0.75; // se pasa un pelín y vuelve: la mano no se para en seco

interface HandState {
  curl: Spring[];
  spread: Spring[];
  reach: Spring[];
  thumb: Record<keyof Shape['thumb'], Spring>;
}

const spring = (x: number): Spring => ({ x, v: 0 });

function startState(s: Shape): HandState {
  return {
    curl: s.curl.map(spring),
    spread: s.spread.map(spring),
    reach: s.reach.map(spring),
    thumb: {
      bend: spring(s.thumb.bend), out: spring(s.thumb.out), tip: spring(s.thumb.tip),
      reach: spring(s.thumb.reach), back: spring(s.thumb.back),
    },
  };
}

/** Las dos manos: cada fotograma pasan de su forma a la que se pide, dedo a dedo, con muelles */
export function createHands(arms: { R: ArmRig; L: ArmRig }) {
  const state = { R: startState(SHAPES.open), L: startState(SHAPES.open) };

  function step(arm: ArmRig, st: HandState, name: Hand, dt: number, t: number, speed: number) {
    arm.hand.visible = name !== 'glove';
    arm.glove.visible = name === 'glove';
    if (name === 'glove') return;

    const goal = SHAPES[name];
    const d = arm.d;

    arm.fingers.forEach((root, i) => {
      // un vaivén mínimo en los dedos que no están ni estirados ni cerrados: la mano se nota viva
      const c = goal.curl[i], bent = Math.abs(c);
      const sway = Math.sin(t * 1.3 + i * 0.9) * 0.035 * (1 - bent) * Math.min(1, bent * 6);
      follow(st.curl[i], c + sway, W_CURL * STAGGER[i] * speed, dt, DAMPING);
      follow(st.spread[i], goal.spread[i], W_SPREAD * speed, dt, DAMPING);
      follow(st.reach[i], goal.reach[i], W_SPREAD * speed, dt);

      const k = st.curl[i].x;
      const joints = arm.joints[i];
      joints.forEach((j, n) => { j.rotation.x = -k * BEND[n]; });
      root.rotation.z = d * st.spread[i].x;
      const r = st.reach[i].x;
      root.scale.set(1 + (r - 1) * 0.25, r, 1 + (r - 1) * 0.25);
    });

    const T = st.thumb, G = goal.thumb;
    follow(T.bend, G.bend, W_THUMB * speed, dt, DAMPING);
    follow(T.out, G.out, W_THUMB * speed, dt, DAMPING);
    follow(T.tip, G.tip, W_THUMB * speed, dt, DAMPING);
    follow(T.reach, G.reach, W_THUMB * speed, dt);
    follow(T.back, G.back, W_THUMB * speed, dt);
    arm.thumb.rotation.set(T.bend.x, 0, -d * T.out.x);
    arm.thumb.position.z = T.back.x;
    arm.thumb.scale.set(1 + (T.reach.x - 1) * 0.35, T.reach.x, 1 + (T.reach.x - 1) * 0.35);
    arm.thumbTip.rotation.x = -T.tip.x;
  }

  return {
    /** speed > 1: las manos cambian más deprisa (al soltar una carta, la mano se abre de golpe) */
    update(dt: number, t: number, R: Hand, L: Hand, speed = 1) {
      step(arms.R, state.R, R, dt, t, speed);
      step(arms.L, state.L, L, dt, t, speed);
    },
  };
}

/** Coloca el brazo. Los giros de lado van multiplicados por d, así el mismo gesto vale para las dos manos */
export function placeArm(arm: ArmRig, a: Arm, gloves = 0) {
  arm.shoulder.rotation.set(a.x, arm.d * a.y, arm.d * a.z);
  arm.elbow.rotation.set(a.ex, 0, arm.d * a.ez);

  arm.wrist.rotation.x = a.wx ?? 0;
  arm.wrist.rotation.y = arm.d * (a.wy ?? 0);
  arm.wrist.rotation.z = arm.d * (a.wz ?? 0);

  arm.glove.scale.setScalar(Math.max(0.001, gloves) * (1 + Math.max(0, -a.x - 1.1) * 0.8)); // el puñetazo "se acerca"
}
