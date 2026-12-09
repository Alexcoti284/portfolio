// ─────────────────────────────────────────────────────────────
//  El laguito (v3, la zona personal; por dentro aún se llama "river"): el
//  minijuego de pesca, en un lienzo. Como la pesca de Wii Play (pedido por
//  Alex, con el vídeo de referencia), con las sombras y los mordisquitos de
//  Animal Crossing:
//
//  · LA ESCENA (world.ts): el laguito en perspectiva, toda blanca y con puntos,
//    con árboles, hierba y flores alrededor.
//  · LA MANO de la mascota con su caña es el cursor (hand.ts): el corcho cuelga
//    de la punta, encima de su sombra en el agua (donde apuntas). Clic → la
//    caña baja y el corcho cae al agua (si es agua). En el agua, el corcho va
//    detrás de la caña con el sedal flojo: si la mueves mucho, lo arrastras (y
//    lo que estaba picando se asusta).
//  · LAS SOMBRAS: más grandes cuanto más difícil (y cuanto más grande sale cada
//    uno: catalog.ts → rollSize). Nadan a coletazos (aceleran y se dejan
//    llevar), se paran, salen disparadas, suben a la superficie (la carpa koi
//    boquea), bajan a lo hondo (la sombra, más clara y borrosa) y, de vez en
//    cuando, una salta. El cangrejo y el ajolote andan por el fondo; el lucio
//    espera quieto y ataca de golpe; los alevines van en grupo y se dispersan.
//    Cada uno anda por su sitio (la orilla, en medio o lo más hondo).
//  · PICAR: si ven el corcho (quieto, delante), se acercan (lo difícil se lo
//    piensa más: se para, o le da una vuelta), lo mordisquean, "pim… pim…", y
//    pican: el corcho se hunde y sale un "!". Entonces, clic y lo sacas. A veces
//    SALE CORRIENDO con el corcho (el sedal tenso, la caña doblada, la estela):
//    hay que hacer clic antes de que se suelte. Si haces clic mientras solo
//    mordisquea, se escapa; si tardas, se lleva el cebo. Los tesoros son sombras
//    quietas que brillan: hay que dejar el corcho justo encima.
//  · LO QUE SALE DEL AGUA salta del corcho al centro de la pantalla (como en
//    Wii Play): detrás, el laguito más pálido y un resplandor de puntos
//    amarillos; encima, su nombre (y si es nuevo o un récord) y, debajo, lo que
//    mide (el cartel lo rellena River.astro). Los peces, en 2D (sprites.ts),
//    coleteando; los tesoros, en 3D (models.ts, en color y con puntos: cel.ts),
//    girando. Al rato (o con un clic) vuela a la pecera.
//  Puntos de 2 px en escritorio y de 1 px en móvil. Se pausa con la pestaña
//  oculta. En modo calma: lo del agua va más despacio, nada salta ni vuela
//  (aparece y se funde) y hay más margen para picar.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { addCatchLights, createCel } from './cel';
import { createHand } from './hand';
import { createWorld, WATER, DEPTH, MAX_FISH, MAX_RIP, MAX_DROP, type Fish, type Minnow, type Ripple, type Drop, type V2 } from './world';
import { CATCHES, SHAPES, isFish, pickCatch, rollSize, type CatchId, type Home, type Level } from './catalog';
import { buildCatch, disposeCatch, type CatchModel } from './models';
import { makeSprite, frameAt, ASPECT, type Sprite } from './sprites';
import { sfx } from '../../lib/sound';

/** Las frases del juego (content.ts → river.lines) */
export type LineKey = 'wait' | 'early' | 'late' | 'scared' | 'spooked' | 'big' | 'shiny' | 'run' | 'loose';
interface Opts {
  canvas: HTMLCanvasElement;
  /** el lienzo de la mano (encima de todo: es el cursor) */
  handCanvas: HTMLCanvasElement;
  reduced: boolean;
  /** lo que llevas pescado (la pecera, journal.ts) */
  got: () => Partial<Record<CatchId, number>>;
  /** una frase del juego (River.astro la pone en el bocadillo de abajo) */
  line: (key: LineKey) => void;
  /** ha salido algo del agua (size: lo grande que es, de 0 a 1): se apunta ya en la pecera (contesta si es nuevo) y se
   *  rellena el cartel (card) */
  onCatch: (id: CatchId, size: number) => boolean;
  /** el cartel de lo que sale del agua: el nombre encima y lo que mide debajo (aquí solo se coloca —--cx, --cy, --ah:
   *  el centro y la mitad de lo alto de lo pescado— y se enseña, con .on) */
  card: HTMLElement;
  /** el lienzo del pez en 2D (dentro del cartel) */
  art: HTMLCanvasElement;
  /** ya ha llegado al centro de la pantalla */
  onShow?: (id: CatchId, isNew: boolean) => void;
  /** ya está en la pecera (ha llegado volando al botón) */
  onStored: (id: CatchId, isNew: boolean) => void;
  /** el primer lanzamiento (el saludo ya no hace falta) */
  onFirstCast: () => void;
  /** el botón de la pecera (a donde vuela lo que pescas) */
  book: () => DOMRect | null;
  /** el "!" cuando pica (HTML, encima del lienzo: aquí solo se coloca) */
  bang: HTMLElement;
  /** s hasta que aparece la mano (llegando del contacto, cuando el agua ya se ha ido) */
  delay?: number;
}

const NARROW = '(max-width: 720px)';
// ── Ajustes (segundos; las distancias, en unidades del suelo: el laguito mide 2 de fondo y algo más de ancho) ──
const BASE = 0.34;             // lo que mide la sombra de un pez normal (pedido por Alex: algo más grandes)
const SWIMMERS = { wide: 6, narrow: 5 }; // cuántas sombras hay a la vez…
const TREASURES = { wide: 2, narrow: 1 }; // …y, de ellas, cuántos tesoros como mucho
const MINNOWS = { wide: 7, narrow: 5 };  // los alevines (no se pescan: van en grupo)
const LOWER = 0.3;             // lo que tarda el corcho en llegar al agua al bajar la caña
const RAISE = 0.34;            // y en volver a colgar al recogerla
const SLACK = 0.05;            // en el agua, el corcho no se mueve hasta que la punta se aleja esto (el sedal, flojo)
const DRAG = 5;                // y luego va detrás de ella así de rápido
const STIR = 0.05;             // si lo arrastras esto mientras pican, se asustan
const HOOKED = 0.75;           // el tirón y recogerlo, hasta que sale del agua
const LURE = 1.5;              // con el corcho quieto, lo que nada a menos de esto va acercándose a curiosear
const RUN_V = 0.62;            // lo rápido que sale corriendo con el corcho
const ZONE = 0.3;              // lejos del laguito (más de esto fuera del borde) o encima de un botón, la mano deja la caña y señala
const CALM = { speed: 0.6, window: 1.5, early: 1.3, run: 1.4 }; // en calma: más despacio y con más margen
const JUMP = 0.75;             // lo que tarda lo pescado en saltar del corcho al centro de la pantalla
const SHOW = { fresh: 2.8, again: 1.6 }; // lo que se queda en el centro (lo nuevo, más) antes de irse a la pecera
const STORE = 0.55;            // y lo que tarda en llegar volando al botón
// Por dificultad (como en Animal Crossing): lo grande de la sombra (size, × BASE), desde dónde ve el corcho (range) y
// las ganas que tiene (notice, por segundo), lo rápido que se acerca (speed), cuántas veces se para a pensárselo (hes)
// y cuánto (hesT), cuántos mordisquitos da antes de picar (nib) y lo que espera entre uno y otro (gap), la pausa justo
// antes de picar (windup: la intriga), el margen para hacer clic cuando se hunde el corcho (window), lo que se puede
// adelantar (early), las veces que sale corriendo al picar (run) y lo que tarda entonces en soltarse (runT)
const LEVEL: Record<Level, {
  size: number; range: number; notice: number; speed: number; hes: [number, number]; hesT: [number, number];
  nib: [number, number]; gap: [number, number]; windup: [number, number]; window: number; early: number; run: number; runT: [number, number];
}> = {
  easy: { size: 0.8, range: 1.1, notice: 2.4, speed: 0.26, hes: [0, 1], hesT: [0.3, 0.7], nib: [0, 2], gap: [0.45, 1.1], windup: [0.25, 0.5], window: 1.15, early: 0.14, run: 0.2, runT: [2.6, 3.2] },
  normal: { size: 1, range: 1, notice: 1.4, speed: 0.22, hes: [0, 2], hesT: [0.4, 1.0], nib: [1, 3], gap: [0.4, 1.5], windup: [0.3, 0.75], window: 0.9, early: 0.16, run: 0.4, runT: [2.1, 2.7] },
  hard: { size: 1.35, range: 0.9, notice: 0.7, speed: 0.19, hes: [1, 3], hesT: [0.5, 1.5], nib: [1, 5], gap: [0.35, 2.2], windup: [0.35, 1.0], window: 0.7, early: 0.18, run: 0.6, runT: [1.6, 2.2] },
};
/** Cómo nada cada uno (pedido por Alex: más entretenido): lo rápido que va de seguido (v), lo fuerte de cada coletazo
 *  (burst) y cada cuánto da uno (beat), lo que gira (turn, rad/s), las ganas de pararse (idle) o de salir disparado
 *  (dart), por segundo, lo hondo que anda (deep: 0 = arriba · 1 = al fondo), si sale corriendo al picar más o menos que
 *  los de su dificultad (run) y sus manías: lurk = espera quieto y ataca de golpe (el lucio) · walk = anda por el fondo
 *  (y, asustado, va hacia atrás: el cangrejo) · rise = las ganas de subir a la superficie (y boquear) */
type Temper = { v: number; burst: number; beat: [number, number]; turn: number; idle: number; dart: number; deep: [number, number]; run?: number; lurk?: boolean; walk?: boolean; rise?: number };
const TEMPER: Partial<Record<CatchId, Temper>> = {
  goldfish: { v: 0.06, burst: 0.17, beat: [0.4, 0.9], turn: 2.6, idle: 0.12, dart: 0.08, deep: [0.12, 0.5], rise: 0.05 },
  perch: { v: 0.07, burst: 0.15, beat: [0.6, 1.2], turn: 1.8, idle: 0.1, dart: 0.06, deep: [0.3, 0.7] },
  crayfish: { v: 0.03, burst: 0.06, beat: [0.6, 1.4], turn: 1.4, idle: 0.35, dart: 0, deep: [0.72, 0.88], walk: true, run: 0.08 },
  trout: { v: 0.09, burst: 0.24, beat: [0.5, 1.0], turn: 2.0, idle: 0.05, dart: 0.15, deep: [0.25, 0.65], run: 0.65 },
  koi: { v: 0.05, burst: 0.11, beat: [0.9, 1.6], turn: 1.1, idle: 0.08, dart: 0.02, deep: [0.08, 0.45], rise: 0.12 },
  eel: { v: 0.05, burst: 0.07, beat: [1.0, 2.0], turn: 1.3, idle: 0.05, dart: 0.03, deep: [0.6, 0.9], run: 0.5 },
  pike: { v: 0.04, burst: 0.38, beat: [1.0, 2.0], turn: 1.0, idle: 0.3, dart: 0.18, deep: [0.3, 0.6], lurk: true, run: 0.7 },
  sturgeon: { v: 0.05, burst: 0.07, beat: [1.2, 2.2], turn: 0.7, idle: 0.04, dart: 0, deep: [0.6, 0.95] },
  wels: { v: 0.045, burst: 0.07, beat: [1.2, 2.4], turn: 0.7, idle: 0.06, dart: 0, deep: [0.65, 0.95] },
};
const STILL: Temper = { v: 0, burst: 0, beat: [9, 9], turn: 0, idle: 0, dart: 0, deep: [0.85, 0.95] }; // los tesoros
/** Por dónde anda cada uno (lo hondo: 0 = en el borde · 1 = en medio del todo), en su nivel del fondo (world.ts →
 *  DEPTH: se ven en el agua), con un poco de margen hacia los de al lado */
const HOME: Record<Home, [number, number]> = { shore: [0.06, DEPTH[0] + 0.04], open: [DEPTH[0] - 0.03, DEPTH[1] + 0.03], deep: [DEPTH[1] - 0.04, 1] };

type Phase = 'idle' | 'lower' | 'wait' | 'bite' | 'run' | 'hooked' | 'raise' | 'catch' | 'show' | 'store';
/** Una sombra: lo que es, cómo es y qué hace (pasea, se acerca, mordisquea, sale corriendo, huye o está enganchada) */
type Swimmer = {
  id: CatchId; level: Level; treasure: boolean; shape: number; size: number; len: number; t: Temper; seed: number;
  x: number; z: number; ang: number; wan: number; turnT: number; v: number; kick: number; beatT: number; phase: number; amp: number;
  deep: number; deepTo: number; deepT: number; mode: 'cruise' | 'idle'; modeT: number; back: number;
  alpha: number; on: boolean; life: number; respawn: number;
  state: 'wander' | 'approach' | 'nibble' | 'run' | 'hooked' | 'flee';
  hes: number; hesAt: number; hesT: number; orbit: number; nib: number; last: boolean; windT: number;
  step: 'pause' | 'lunge' | 'back'; st: number; stT: number; dist: number; from: number; anchor: V2;
  runs: boolean; runAng: number; runT: number; runMax: number;
};

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const rndInt = ([a, b]: [number, number]) => Math.floor(rnd(a, b + 0.999));
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (k: number) => { const c = clamp(k, 0, 1); return c * c * (3 - 2 * c); };
const easeOutBack = (k: number) => { const c = 1.7; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };
/** La diferencia entre dos ángulos (−π → π) */
const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
/** Gira a hacia b, como mucho max */
const turnTo = (a: number, b: number, max: number) => a - clamp(angDiff(a, b), -max, max);

export function startRiver(o: Opts) {
  const { canvas, reduced } = o;
  const stage = canvas.parentElement ?? canvas;
  const narrow = matchMedia(NARROW);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: false });
  renderer.setPixelRatio(1);
  renderer.autoClear = false;

  // ── La escena, la mano con la caña y lo que sale del agua (3D, en px de pantalla: (x, y) → (x, -y)) ──
  const world = createWorld(renderer, reduced);
  const P = world.pond;
  const hand = createHand(o.handCanvas, reduced, world.camera);
  const scene = new THREE.Scene();
  addCatchLights(scene);
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, -2000, 2000);
  const cel = createCel(renderer);
  const fx = { sil: 0, dissolve: 0 };

  let W = 1, H = 1, PIX = 2;
  const edge = (x: number, z: number) => world.edge(x, z);
  const deepness = (x: number, z: number) => world.deep(x, z);
  /** El punto del agua más cercano (si está fuera, hacia el centro hasta que haya esto de agua) */
  const toWater = (x: number, z: number, m: number): V2 => {
    if (edge(x, z) >= m) return { x, z };
    let a = 0, b = 1;
    for (let i = 0; i < 16; i++) { const t = (a + b) / 2; if (edge(x * (1 - t), z * (1 - t)) >= m) b = t; else a = t; }
    return { x: x * (1 - b), z: z * (1 - b) };
  };
  /** Un sitio al azar en el agua: lejos del borde, por donde anda (home) y lejos del corcho si está en el agua */
  const spot = (margin: number, home: Home | null, away?: V2 | null): V2 => {
    const [d0, d1] = home ? HOME[home] : [0, 1];
    let best: V2 = { x: 0, z: 0 };
    for (let i = 0; i < 60; i++) {
      const a = rnd(0, Math.PI * 2), r = Math.sqrt(Math.random());
      const x = Math.cos(a) * P.rx * r, z = Math.sin(a) * P.rz * r, dn = deepness(x, z);
      if (edge(x, z) < margin || dn < d0 || dn > d1) continue;
      best = { x, z };
      if (!away || Math.hypot(x - away.x, z - away.z) > 0.6) break;
    }
    return best;
  };

  // ── El estado del juego ──
  const g = {
    phase: 'idle' as Phase, t: 0,
    F: { x: 0, z: 0 } as V2, Fy: 0, from: { x: 0, z: 0 } as V2, fromY: 0, air: true, sub: 0, fs: 0, still: 0, wake: 0, at: { x: 0, z: 0 } as V2,
    id: null as CatchId | null, size: 0.5, isNew: false, model: null as CatchModel | null, born: 0,
    sprite: null as Sprite | null, frame: null as HTMLCanvasElement | null,
    show: { x: 0, y: 0, size: 100, h: 100 }, flyFrom: { x: 0, y: 0 }, drag: 0,
  };
  let eng: Swimmer | null = null; // lo que se está acercando, picando, corriendo o enganchado
  let first = true, blockUntil = 0, time = 0, shinyT = 0, appear = Math.max(0.01, o.delay ?? 0.4), jumpT = rnd(10, 18);
  const said = new Map<LineKey, number>();
  /** Una frase, pero no la misma muy seguido (once: solo la primera vez) */
  const line = (k: LineKey, once = false) => {
    const last = said.get(k);
    if (last !== undefined && (once || performance.now() - last < 12000)) return;
    said.set(k, performance.now());
    o.line(k);
  };
  const go = (p: Phase) => { g.phase = p; g.t = 0; };

  // ── Ondas y gotas ──
  const ripples: (Ripple & { v: number; fade: number })[] = [];
  const ripple = (x: number, z: number, v = 0.1, fade = 1.1, r = 0.008) => {
    if (ripples.length >= MAX_RIP) ripples.shift();
    ripples.push({ x, z, r, a: 1, v, fade });
  };
  const drops: (Drop & { vx: number; vy: number; vz: number; life: number })[] = [];
  const splash = (x: number, z: number, n: number, power = 1) => {
    if (reduced) { ripple(x, z, 0.12, 1); return; }
    for (let i = 0; i < n; i++) {
      if (drops.length >= MAX_DROP) drops.shift();
      const a = rnd(0, Math.PI * 2), sp = rnd(0.15, 0.42) * power;
      drops.push({ x, y: WATER + 0.01, z, vx: Math.cos(a) * sp, vy: rnd(0.55, 1.05) * power, vz: Math.sin(a) * sp, s: PIX > 1 ? 2 : 3, life: 1 });
    }
  };
  /** Un destello en el agua (lo celebra) */
  let spark: { x: number; z: number; r: number; a: number } | null = null;
  let veilK = 0, glowK = 0; // el velo y el resplandor de detrás de lo pescado (0 → 1)
  // la rana se tira al agua (o sube a un nenúfar): ¡chof!
  world.onSplash = (x, z, big) => {
    ripple(x, z, big ? 0.12 : 0.08, big ? 1.1 : 0.8); if (big) ripple(x, z, 0.07, 0.9);
    splash(x, z, big ? 5 : 2, big ? 0.5 : 0.3);
    if (big) { sfx.plop(); scatter(x, z, 0.4); }
  };

  // ── Los alevines: un grupo que va y viene (no se pescan); se dispersan si algo cae cerca o pasa algo grande ──
  const school = { x: 0, z: 0, ang: 0, wan: 0, turnT: 0, v: 0.12, on: false, scatter: 0, sx: 0, sz: 0 };
  const minnows: (Minnow & { ox: number; oz: number; vx: number; vz: number; k: number })[] = [];
  const scatter = (x: number, z: number, r: number) => {
    if (!school.on || Math.hypot(school.x - x, school.z - z) > r) return;
    school.scatter = 1;
    for (const m of minnows) {
      const dx = m.x - x, dz = m.z - z, d = Math.max(0.02, Math.hypot(dx, dz));
      m.vx += (dx / d) * 0.9; m.vz += (dz / d) * 0.9;
    }
    school.wan = Math.atan2(school.z - z, school.x - x);
    school.ang = school.wan;
  };

  // ── Las sombras ──
  const swimmers: Swimmer[] = [];
  /** Hasta dónde llega lo que pica para morder el corcho (su cabeza; un tesoro, justo debajo) */
  const touchOf = (s: Swimmer) => (s.treasure ? 0 : s.len * 0.5) + 0.006;
  /** Una sombra nueva (o la misma, otra vez: otra cosa en otro sitio) */
  const spawn = (s?: Swimmer): Swimmer => {
    const nar = narrow.matches;
    const others = swimmers.filter((x) => x !== s && (x.on || x.alpha > 0));
    const nT = others.filter((x) => x.treasure).length;
    const id = pickCatch(o.got(), true, (k) => others.some((x) => x.id === k) || (CATCHES[k].kind === 'treasure' && nT >= TREASURES[nar ? 'narrow' : 'wide']));
    const def = CATCHES[id], treasure = def.kind === 'treasure', size = treasure ? 0.5 : rollSize();
    const len = BASE * LEVEL[def.level].size * (def.size ?? 1) * (treasure ? 0.85 : 0.82 + 0.36 * size);
    const t = treasure ? STILL : TEMPER[id] ?? TEMPER.perch!;
    const at = spot(len * 0.55 + 0.04, def.home, g.air ? null : g.F);
    const deep = rnd(t.deep[0], t.deep[1]);
    const n: Swimmer = s ?? ({} as Swimmer);
    Object.assign(n, {
      id, level: def.level, treasure, shape: SHAPES[def.shape], size, len, t, seed: Math.random(),
      x: at.x, z: at.z, ang: rnd(0, Math.PI * 2), wan: 0, turnT: 0, v: t.v, kick: 0, beatT: rnd(0, 1), phase: rnd(0, 9), amp: 0.05,
      deep, deepTo: deep, deepT: rnd(3, 8), mode: 'cruise', modeT: rnd(2, 5), back: 0,
      alpha: 0, on: true, life: rnd(26, 50), respawn: 0, state: 'wander',
      hes: 0, hesAt: 0, hesT: 0, orbit: 0, nib: 0, last: false, windT: 0, step: 'pause', st: 0, stT: 0, dist: 0, from: 0, anchor: { x: 0, z: 0 },
      runs: false, runAng: 0, runT: 0, runMax: 0,
    } satisfies Swimmer);
    n.wan = n.ang;
    return n;
  };
  /** Se va (y al rato sale otra cosa en otro sitio) */
  const leave = (s: Swimmer, flee: boolean, from?: V2) => {
    if (eng === s) eng = null;
    s.on = false; s.respawn = rnd(2.5, 5);
    if (flee && !s.treasure) {
      s.state = 'flee';
      const away = from ? Math.atan2(s.z - from.z, s.x - from.x) + rnd(-0.4, 0.4) : s.ang + Math.PI;
      if (s.t.walk) { s.back = 1; s.ang = s.wan = away + Math.PI; } // el cangrejo, hacia atrás
      else s.ang = s.wan = away;
      s.deepTo = 1;
      scatter(s.x, s.z, 0.5);
    } else s.state = 'wander';
  };

  // ── Lanzar, esperar, picar ──
  /** El corcho, a donde apuntas: si es agua, la caña baja; si no, "ahí no" */
  const cast = () => {
    const A = hand.air;
    if (edge(A.x, A.z) < 0.05) { hand.shake(); return; }
    g.at = { x: A.x, z: A.z };
    g.from = { x: A.x, z: A.z }; g.fromY = A.y;
    hand.lower(true);
    go('lower');
    if (!reduced) sfx.whoosh();
  };
  const land = () => {
    g.F = { ...g.at }; g.air = false; g.sub = 0.3; g.still = 0; g.wake = 0;
    ripple(g.F.x, g.F.z, 0.12, 1.2); ripple(g.F.x, g.F.z, 0.07, 0.9);
    splash(g.F.x, g.F.z, 4, 0.45);
    sfx.plop();
    scatter(g.F.x, g.F.z, 0.45);
    // si le cae encima a algo que nada, se asusta
    let spooked = false;
    for (const s of swimmers) {
      if (s.treasure || !s.on || s.alpha < 0.3) continue;
      if (Math.hypot(s.x - g.F.x, s.z - g.F.z) < s.len * 0.45 + 0.03) { leave(s, true, g.F); spooked = true; }
    }
    go('wait');
    if (first) { first = false; o.onFirstCast(); line('wait', true); }
    else if (spooked) line('spooked', true);
  };
  /** Recoge el sedal: el corcho vuelve a colgar de la punta */
  const reelIn = (quiet = false) => {
    if (eng) { if (eng.state === 'approach' || eng.treasure) eng.state = 'wander'; else leave(eng, true, g.F); eng = null; }
    hand.lower(false); hand.bend(0); hand.reel(false);
    o.bang.classList.remove('on');
    g.from = { ...g.F }; g.fromY = WATER;
    go('raise');
    if (!quiet) sfx.reel();
  };
  /** Cuánto falta para que pique de verdad (para dejar adelantarse un pelín); si aún faltan mordisquitos, nada */
  const toBite = (s: Swimmer) => {
    if (s.state !== 'nibble' || s.nib > 0) return Infinity;
    const lunge = 0.12;
    if (s.step === 'back') return s.stT - s.st + s.windT + lunge;
    if (s.step === 'pause') return s.last ? s.stT - s.st + lunge : Infinity;
    return s.last ? s.stT - s.st : Infinity;
  };
  const nibble = (s: Swimmer) => {
    s.nib--;
    g.sub = 0.62;
    ripple(g.F.x, g.F.z, 0.08, 0.9);
    if (s.treasure) sfx.tink(); else sfx.nibble();
    hand.bend(0.16); setTimeout(() => { if (g.phase === 'wait') hand.bend(0); }, 120);
  };
  const bite = (s: Swimmer) => {
    go('bite');
    g.sub = 1;
    ripple(g.F.x, g.F.z, 0.16, 1.2); ripple(g.F.x, g.F.z, 0.09, 1);
    splash(g.F.x, g.F.z, 6, 0.6);
    sfx.bite();
    hand.bend(0.45);
    // ¿sale corriendo? (los tesoros, no)
    s.runs = !s.treasure && Math.random() < (s.t.run ?? LEVEL[s.level].run);
  };
  /** ¡Sale corriendo con el corcho! (hay que hacer clic antes de que se suelte) */
  const run = (s: Swimmer) => {
    const L = LEVEL[s.level];
    s.state = 'run';
    s.runT = 0; s.runMax = rnd(L.runT[0], L.runT[1]) * (reduced ? CALM.run : 1);
    // hacia donde haya agua, lejos de la mano (que se vea el sedal tirante)
    const away = Math.atan2(g.F.z - hand.palm.z, g.F.x - hand.palm.x);
    let best = away, bestE = -1;
    for (let i = 0; i < 9; i++) {
      const a = away + rnd(-1.4, 1.4), e = edge(g.F.x + Math.cos(a) * 0.4, g.F.z + Math.sin(a) * 0.4);
      if (e > bestE) { bestE = e; best = a; }
    }
    s.runAng = best;
    s.deepTo = 0.2;
    hand.bend(0.9); hand.reel(true);
    go('run');
    line('run', true);
  };
  /** ¡Enganchado! Un tirón y a recogerlo */
  const hook = () => {
    const s = eng!;
    s.state = 'hooked';
    g.id = s.id; g.size = s.size; g.from = { ...g.F };
    hand.jerk(1); hand.reel(true); hand.bend(0.8);
    o.bang.classList.remove('on');
    splash(g.F.x, g.F.z, 7, 0.8); ripple(g.F.x, g.F.z, 0.14, 1);
    sfx.swish();
    go('hooked');
  };
  /** Antes de tiempo (aún mordisqueaba), tarde (se ha llevado el cebo) o ha corrido demasiado (se ha soltado): se escapa */
  const escape = (key: 'early' | 'late' | 'loose') => {
    const s = eng;
    if (!s) return;
    leave(s, true, g.F);
    if (key === 'early') hand.jerk(0.45);
    hand.bend(0); hand.reel(false);
    o.bang.classList.remove('on');
    g.sub = 0.2; g.still = 0;
    ripple(g.F.x, g.F.z, 0.12, 1);
    if (key === 'loose') { splash(g.F.x, g.F.z, 5, 0.5); sfx.splash(); } else sfx.swish();
    line(key);
    go('wait');
  };

  // ── Lo que sale del agua ──
  const pt = { x: 0, y: 0 };
  const landed = () => { // ¡fuera del agua!
    const s = eng, id = g.id!;
    world.toScreen(g.F.x, WATER, g.F.z, pt);
    const at = { ...pt };
    if (s) { s.alpha = 0; leave(s, false); }
    eng = null;
    g.isNew = o.onCatch(id, g.size);
    sfx.splash();
    splash(g.F.x, g.F.z, 12, 1); ripple(g.F.x, g.F.z, 0.18, 1.2); ripple(g.F.x, g.F.z, 0.1, 1);
    scatter(g.F.x, g.F.z, 0.7);
    clearCatch();
    // al centro de la pantalla: los peces, en 2D (con sus puntos, enteros); los tesoros, en 3D
    if (isFish(id)) {
      // lo largo, según la pantalla; y, si es alto (el carpín), que no pase de lo alto que cabe
      const len = Math.min(narrow.matches ? Math.min(W * 0.74, 300) : clamp(W * 0.27, 270, 420), (H * (narrow.matches ? 0.22 : 0.28)) / ASPECT(id));
      const sp = makeSprite(id, Math.round(len / PIX), PIX > 1 ? 1 : 2);
      g.sprite = sp; g.frame = null;
      o.art.width = sp.w; o.art.height = sp.h;
      o.art.style.width = `${sp.w * PIX}px`; o.art.style.height = `${sp.h * PIX}px`;
      o.art.classList.add('on');
      g.show.size = sp.w * PIX; g.show.h = sp.h * PIX;
    } else {
      g.model = buildCatch(id);
      g.born = time;
      scene.add(g.model.root);
      g.show.size = g.show.h = narrow.matches ? Math.min(W * 0.56, H * 0.3) : clamp(Math.min(W, H) * 0.34, 220, 320);
    }
    centre();
    g.flyFrom = at;
    hand.reel(false); hand.bend(0); hand.lower(false);
    g.air = true; g.sub = 0;
    go('catch');
  };
  /** Dónde se enseña lo pescado: en medio (en el móvil, algo más arriba: abajo está el bocadillo) */
  const centre = () => {
    g.show.x = W / 2; g.show.y = H * (narrow.matches ? 0.42 : 0.47);
    o.card.style.setProperty('--cx', `${Math.round(g.show.x)}px`);
    o.card.style.setProperty('--cy', `${Math.round(g.show.y)}px`);
    o.card.style.setProperty('--ah', `${Math.round(g.show.h / 2)}px`);
  };
  /** Quita lo pescado (el pez 2D o el modelo 3D) */
  const clearCatch = () => {
    if (g.model) { g.model.root.removeFromParent(); disposeCatch(g.model); g.model = null; }
    g.sprite = null; g.frame = null;
    o.art.classList.remove('on');
  };
  /** Se acaba de enseñar: vuela a la pecera */
  const dismiss = () => { if (g.phase === 'show') { go('store'); g.flyFrom = { x: g.show.x, y: g.show.y }; o.card.classList.remove('on'); } };

  // ── Ratón, dedo y teclado: la mano va con el puntero (con el dedo, arrastrando); un clic (o Espacio) baja la caña,
  //    engancha o la recoge ──
  const ptr = { x: 0, y: 0, has: false, over: false, out: false, touch: false, mouse: false };
  const aimAt: V2 = { x: 0, z: 0 };
  let inZone = true;
  const isUi = (el: EventTarget | null) => !!(el as Element | null)?.closest?.('a, button, dialog, [data-river-ui]');
  /** Del puntero al agua (dentro de lo razonable: la mano no se va muy lejos del laguito) */
  const aim = (x: number, y: number) => {
    if (!world.toWater(x, y, aimAt)) return false;
    aimAt.x = clamp(aimAt.x, -P.rx * 1.3, P.rx * 1.3); aimAt.z = clamp(aimAt.z, -P.rz * 1.35, P.rz * 1.45);
    return true;
  };
  const press = () => {
    if (performance.now() < blockUntil) return;
    switch (g.phase) {
      case 'idle': cast(); break;
      case 'wait': {
        const s = eng;
        if (s && s.state === 'nibble') {
          if (toBite(s) <= LEVEL[s.level].early * (reduced ? CALM.early : 1)) { bite(s); s.runs = false; hook(); } // ¡lo has visto venir!
          else escape('early');
        } else reelIn();
        break;
      }
      case 'bite': case 'run': hook(); break;
      case 'show': dismiss(); break;
    }
  };
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    ptr.mouse = e.pointerType === 'mouse';
    // señalando (encima de un botón o lejos del laguito): el dedo hace clic (y el botón, lo suyo)
    const ui = isUi(e.target);
    if (ui || (ptr.mouse && hand.mode === 'point')) { if (ptr.mouse) hand.tap(); if (!ui) e.preventDefault(); return; }
    e.preventDefault();
    appear = 0; // aún no había salido: sale ya
    if (e.pointerType !== 'mouse') {
      ptr.touch = true;
      // con el dedo: sin nada en el agua, la mano va a donde tocas (y ahí lanza)
      if (g.phase === 'idle' && aim(e.clientX, e.clientY)) { ptr.x = e.clientX; ptr.y = e.clientY; ptr.has = true; ptr.over = false; hand.to(aimAt.x, aimAt.z, true); hand.step(0); }
    } else { ptr.x = e.clientX; ptr.y = e.clientY; ptr.has = true; ptr.over = false; }
    press();
  };
  const onUp = () => { ptr.touch = false; };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' && !ptr.touch) return;
    ptr.mouse = e.pointerType === 'mouse';
    ptr.over = isUi(e.target);
    ptr.out = false;
    if (ptr.over && !ptr.mouse) return; // con el dedo, encima de un botón: la mano se queda donde estaba
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.has = true;
  };
  const onOut = (e: MouseEvent) => { if (!e.relatedTarget) ptr.out = true; }; // el ratón sale de la ventana: la mano se va
  const typing = (e: KeyboardEvent) => { const t = e.target as Element | null; return !!t?.closest('a, button, input, textarea, dialog'); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== ' ' || typing(e)) return;
    e.preventDefault();
    if (!e.repeat) press();
  };
  addEventListener('pointerdown', onDown);
  addEventListener('pointerup', onUp);
  addEventListener('pointercancel', onUp);
  addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('mouseout', onOut);
  addEventListener('keydown', onKey);

  const resize = () => {
    const nar = narrow.matches;
    PIX = nar ? 1 : 2;
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    const w = Math.max(2, Math.ceil(W / PIX)), h = Math.max(2, Math.ceil(H / PIX));
    renderer.setSize(w, h, false);
    cel.setSize(w, h);
    world.resize(W, H, PIX, nar);
    hand.setSize(w, h, W, H, P.rz, nar);
    camera.right = W; camera.bottom = -H; camera.updateProjectionMatrix();
    // lo que nadaba, de vuelta al agua (si se ha quedado fuera)
    for (const s of swimmers) { const p = toWater(s.x, s.z, s.len * 0.55 + 0.03); s.x = p.x; s.z = p.z; }
    if (!ptr.has) hand.to(-P.rx * 0.18, -P.rz * 0.25, true); // hasta que muevas el ratón: en medio del laguito
    else if (aim(ptr.x, ptr.y)) hand.to(aimAt.x, aimAt.z, true);
    if (g.phase === 'catch' || g.phase === 'show') centre(); // lo pescado, en medio de la pantalla nueva
    else if (g.phase !== 'idle' && g.phase !== 'store') reelIn(true); // al cambiar de tamaño, se recoge
  };

  // ── Un fotograma ──
  const fishOut: Fish[] = [], minOut: Minnow[] = [];
  const linePts = Array.from({ length: 18 }, () => new THREE.Vector3());
  const lineUse: THREE.Vector3[] = [];
  const step = (dt: number) => {
    time += dt;
    g.t += dt;
    const spd = reduced ? CALM.speed : 1;

    // 1. La mano: aparece al llegar y sigue al puntero; con algo en la ficha (o el ratón fuera de la ventana), se
    //    esconde. Encima del laguito, con la caña; lejos de él o encima de un botón (con el ratón), deja la caña y
    //    señala (si había algo en el agua, lo recoge; mientras pica algo, no). Mientras algo sale corriendo, tira de la
    //    caña hacia él
    if (appear > 0) appear -= dt;
    hand.show(appear <= 0 && !ptr.out && g.phase !== 'show' && g.phase !== 'catch');
    if (ptr.has && ptr.mouse && (g.phase === 'idle' || g.phase === 'wait' || g.phase === 'raise')) {
      let point = ptr.over || !world.toWater(ptr.x, ptr.y, aimAt);
      if (!point) { const e = edge(aimAt.x, aimAt.z); inZone = inZone ? e > -ZONE : e > -ZONE * 0.7; point = !inZone; }
      if (point && g.phase === 'wait') reelIn();
      hand.setMode(point ? 'point' : 'rod');
    } else if (!ptr.mouse) hand.setMode('rod');
    if (hand.mode === 'point') hand.point(ptr.x, ptr.y);
    else if (ptr.has && !(ptr.over && !ptr.mouse) && g.phase !== 'hooked' && aim(ptr.x, ptr.y)) {
      if (g.phase === 'run') { aimAt.x = lerp(aimAt.x, g.F.x, 0.18); aimAt.z = lerp(aimAt.z, g.F.z, 0.18); }
      hand.to(aimAt.x, aimAt.z);
    }
    hand.step(dt);
    const aimC = ptr.mouse && !ptr.out; // con el ratón, la mano es el cursor (sin la flecha: en toda la pantalla)
    if (aimC !== stage.classList.contains('aim')) stage.classList.toggle('aim', aimC);

    // 2. El corcho y el juego
    const A = hand.air;
    switch (g.phase) {
      case 'idle': g.F = { x: A.x, z: A.z }; g.Fy = A.y; g.air = true; g.sub = 0; break;
      case 'lower': { // la caña baja: el corcho, de donde colgaba al agua
        const k = Math.min(1, g.t / (reduced ? 0.15 : LOWER));
        g.F = { x: lerp(g.from.x, g.at.x, ease(k)), z: lerp(g.from.z, g.at.z, ease(k)) };
        g.Fy = lerp(g.fromY, WATER, k * k);
        if (k >= 1) land();
        break;
      }
      case 'raise': { // lo recoge: del agua a la punta, dando un saltito
        const k = Math.min(1, g.t / RAISE);
        g.F = { x: lerp(g.from.x, A.x, ease(k)), z: lerp(g.from.z, A.z, ease(k)) };
        g.Fy = lerp(WATER, A.y, ease(k)) + (reduced ? 0 : Math.sin(k * Math.PI) * 0.06);
        g.air = k > 0.35; g.sub = 0;
        if (k >= 1) go('idle');
        break;
      }
      case 'wait': case 'bite': {
        // el corcho va detrás de la caña, con el sedal flojo (no se mueve hasta que la punta se aleja); al picar, lo sujeta
        // lo que ha picado. Nunca sale del agua
        const G = { x: A.x, z: A.z }, before = { ...g.F };
        if (g.phase === 'wait') {
          const dx = G.x - g.F.x, dz = G.z - g.F.z, dd = Math.hypot(dx, dz);
          if (dd > SLACK) {
            const m = (dd - SLACK) * Math.min(1, dt * DRAG);
            g.F = toWater(g.F.x + (dx / dd) * m, g.F.z + (dz / dd) * m, 0.03);
          }
        }
        g.Fy = WATER;
        const moved = Math.hypot(g.F.x - before.x, g.F.z - before.z);
        g.fs = lerp(g.fs, dt > 0 ? moved / dt : 0, Math.min(1, dt * 8));
        g.still = g.fs < 0.07 ? g.still + dt : 0;
        g.wake += moved;
        if (g.wake > 0.1) { g.wake = 0; ripple(g.F.x, g.F.z, 0.07, 0.8, 0.01); } // arrastrándolo, deja estela
        if (g.phase === 'wait') {
          g.sub = Math.max(0, g.sub - dt * 2.2);
          if (Math.random() < dt * 0.5) ripple(g.F.x, g.F.z, 0.045, 1.4, 0.012); // flotando: una onda suave de vez en cuando
        } else {
          g.sub = 1;
          const s = eng;
          if (s?.runs && g.t > 0.22) run(s);
          else if (g.t > LEVEL[s?.level ?? 'normal'].window * (reduced ? CALM.window : 1)) escape('late');
        }
        break;
      }
      case 'run': { // ¡corre con el corcho! (debajo del agua: se ve dónde entra el sedal y la estela)
        const s = eng;
        g.sub = 1; g.Fy = WATER;
        if (!s) { go('wait'); break; }
        s.runT += dt;
        if ((g.drag -= dt) <= 0) { g.drag = 0.085; sfx.drag(); }
        if (Math.random() < dt * 6) ripple(g.F.x, g.F.z, 0.06, 0.6, 0.01);
        if (s.runT > s.runMax) { escape('loose'); break; }
        break;
      }
      case 'hooked': { // ¡enganchado! Lo recoge un poco (el corcho va hacia la mano, salpicando) y sale del agua
        const k = Math.min(1, g.t / HOOKED), to = hand.palm;
        const shake = reduced ? 0 : Math.sin(g.t * 38) * 0.012 * (1 - k);
        g.F = { x: lerp(g.from.x, lerp(g.from.x, to.x, 0.3), ease(k)) + shake, z: lerp(g.from.z, lerp(g.from.z, to.z, 0.3), ease(k)) };
        g.Fy = WATER; g.sub = 0.9;
        if (Math.random() < dt * 9) { splash(g.F.x, g.F.z, 2, 0.5); ripple(g.F.x, g.F.z, 0.08, 0.7); }
        if (k >= 1) landed();
        break;
      }
      case 'catch': { // salta del agua y vuela, creciendo, hasta el centro de la pantalla
        g.F = { x: A.x, z: A.z }; g.Fy = A.y;
        if (g.t >= (reduced ? 0.25 : JUMP)) {
          go('show');
          o.card.classList.add('on');
          if (g.isNew) sfx.fanfare(); else sfx.tada();
          o.onShow?.(g.id!, g.isNew);
        }
        break;
      }
      case 'show': // se queda un rato (con un clic, se va antes)
        g.F = { x: A.x, z: A.z }; g.Fy = A.y;
        if (g.t >= (g.isNew ? SHOW.fresh : SHOW.again) * (reduced ? 1.25 : 1)) dismiss();
        break;
      case 'store': {
        g.F = { x: A.x, z: A.z }; g.Fy = A.y;
        if (g.t >= (reduced ? 0.35 : STORE)) {
          const id = g.id!, isNew = g.isNew;
          clearCatch();
          go('idle');
          sfx.pop();
          o.onStored(id, isNew);
        }
        break;
      }
    }

    // 3. Las sombras: nadan; si ven el corcho (quieto, en el agua, delante), se acercan, lo mordisquean y pican.
    //    Los tesoros, quietos: pican si el corcho se queda justo encima
    const want = narrow.matches ? SWIMMERS.narrow : SWIMMERS.wide;
    while (swimmers.length < want) { const s = spawn(); s.alpha = 0; swimmers.push(s); s.respawn = swimmers.length * 0.35; s.on = false; }
    for (let i = swimmers.length - 1; i >= 0 && swimmers.length > want; i--) if (swimmers[i] !== eng) swimmers.splice(i, 1); // la pantalla se ha estrechado
    const inWater = g.phase === 'wait' && !g.air;
    const lure = inWater && !eng && g.still > 1.2; // el corcho lleva un rato quieto: lo de cerca se acerca a curiosear
    for (const s of swimmers) {
      // aparecer y desaparecer
      if (!s.on && s.alpha <= 0 && s.state !== 'hooked' && s.state !== 'run') {
        if ((s.respawn -= dt) <= 0) spawn(s);
        continue;
      }
      s.alpha = clamp(s.alpha + (s.on ? dt / 0.9 : -dt / (s.state === 'flee' ? 0.7 : 1.2)), 0, 1);
      const L = LEVEL[s.level], T = s.t;
      // lo hondo: sube y baja despacio (al acercarse al corcho, sube; huyendo, al fondo)
      if (!s.treasure && (s.deepT -= dt) <= 0 && s.state === 'wander') {
        s.deepT = rnd(3, 8);
        s.deepTo = T.rise && Math.random() < T.rise * 8 ? 0.04 : rnd(T.deep[0], T.deep[1]);
      }
      s.deep = lerp(s.deep, s.deepTo, Math.min(1, dt * 0.8));
      if (T.rise && s.deep < 0.1 && Math.random() < dt * 0.9) ripple(s.x + Math.cos(s.ang) * s.len * 0.45, s.z + Math.sin(s.ang) * s.len * 0.45, 0.05, 0.9, 0.006); // boquea
      // la cola: más deprisa y más fuerte con cada coletazo
      s.kick = Math.max(0, s.kick - dt * 1.6);
      s.phase += dt * (reduced ? 0.6 : 1) * (s.treasure ? 0 : 4 + 22 * s.kick + 40 * s.v);
      s.amp = s.treasure ? 0 : 0.035 + 0.11 * s.kick + 0.25 * Math.min(0.3, s.v);
      switch (s.state) {
        case 'wander': {
          if (s.on && s !== eng && (s.life -= dt) <= 0) { leave(s, false); break; }
          if (s.treasure) break;
          // a ratos se para (el lucio, al acecho, mucho más), a ratos sale disparado
          if ((s.modeT -= dt) <= 0) {
            if (s.mode === 'idle') { s.mode = 'cruise'; s.modeT = rnd(2, 6); if (T.lurk) { s.v += T.burst; s.kick = 1; s.wan = s.ang + rnd(-0.6, 0.6); scatter(s.x, s.z, 0.6); } }
            else if (Math.random() < T.idle * 4) { s.mode = 'idle'; s.modeT = T.lurk ? rnd(3, 7) : rnd(0.8, 2.6); }
            else s.modeT = rnd(1.5, 4);
          }
          if (s.mode === 'cruise' && Math.random() < T.dart * dt) { s.v += T.burst * 1.8; s.kick = 1; s.wan = s.ang + rnd(-2, 2); }
          // a dónde va: cambia de idea de vez en cuando, se aparta del borde y se queda por su zona
          if ((s.turnT -= dt) <= 0) { s.wan = s.ang + rnd(-1.2, 1.2); s.turnT = rnd(1.4, 4); }
          const ahead = s.len * 0.7 + 0.12;
          const ax = s.x + Math.cos(s.ang) * ahead, az = s.z + Math.sin(s.ang) * ahead;
          if (edge(ax, az) < s.len * 0.45 + 0.05) s.wan = turnTo(s.wan, Math.atan2(-s.z, -s.x) + rnd(-0.5, 0.5), dt * 4);
          const [h0, h1] = HOME[CATCHES[s.id].home], dn = deepness(s.x, s.z);
          if (dn > h1 + 0.05) s.wan = turnTo(s.wan, Math.atan2(s.z, s.x), dt * 1.2);     // demasiado en medio: hacia fuera
          else if (dn < h0 - 0.03) s.wan = turnTo(s.wan, Math.atan2(-s.z, -s.x), dt * 1.2); // demasiado al borde: hacia dentro
          // que no se pisen: se apartan de los de al lado
          for (const b of swimmers) {
            if (b === s || !b.on || b.treasure) continue;
            const dx = s.x - b.x, dz = s.z - b.z, d = Math.hypot(dx, dz);
            if (d < (s.len + b.len) * 0.5 && d > 1e-4) s.wan = turnTo(s.wan, Math.atan2(dz, dx), dt * 1.5);
          }
          if (lure && Math.hypot(g.F.x - s.x, g.F.z - s.z) < LURE) { s.wan = turnTo(s.wan, Math.atan2(g.F.z - s.z, g.F.x - s.x), dt * 0.6); s.mode = 'cruise'; }
          // a coletazos: cada poco, un impulso; entre uno y otro se deja llevar (y, parado, casi no se mueve)
          if ((s.beatT -= dt) <= 0) {
            s.beatT = rnd(T.beat[0], T.beat[1]);
            if (s.mode === 'cruise') { s.v += T.burst * rnd(0.5, 1.1); s.kick = Math.max(s.kick, 0.7); }
            else s.kick = Math.max(s.kick, 0.15);
          }
          const vMin = s.mode === 'cruise' ? T.v : 0.004;
          s.v = Math.max(vMin, s.v * Math.exp(-dt * 1.7));
          if (T.walk && s.mode === 'cruise') s.v = Math.min(s.v, T.v * (0.4 + 0.6 * Math.abs(Math.sin(time * 2.2 + s.seed * 9)))); // anda a pasitos
          s.ang = turnTo(s.ang, s.wan, dt * T.turn * (0.35 + Math.min(1, s.v / (T.v + 0.02))));
          s.x += Math.cos(s.ang) * s.v * spd * dt; s.z += Math.sin(s.ang) * s.v * spd * dt;
          if (edge(s.x, s.z) < s.len * 0.3) { const p = toWater(s.x, s.z, s.len * 0.3); s.x = p.x; s.z = p.z; }
          break;
        }
        case 'flee': {
          s.v = lerp(s.v, 0.75, Math.min(1, dt * 6)); s.kick = 1;
          const dir = s.back ? -1 : 1;
          s.x += Math.cos(s.ang) * s.v * dir * spd * dt; s.z += Math.sin(s.ang) * s.v * dir * spd * dt;
          if (edge(s.x, s.z) < s.len * 0.4) s.on = false;
          if (!s.on && s.alpha <= 0) s.back = 0;
          break;
        }
        case 'approach': { // se acerca al corcho (y se para a pensárselo, o le da una vuelta)
          const dx = g.F.x - s.x, dz = g.F.z - s.z, dd = Math.hypot(dx, dz);
          const rest = touchOf(s) + 0.03, left = dd - rest;
          if (g.fs > 1.1) { leave(s, true, g.F); line('scared'); break; } // lo has arrastrado deprisa: ¡huye!
          if (s.orbit > 0 && left < 0.12) { // le da una vuelta alrededor (se lo piensa)
            const a = Math.atan2(s.z - g.F.z, s.x - g.F.x) + dt * 1.6, r = rest + 0.1;
            const nx = g.F.x + Math.cos(a) * r, nz = g.F.z + Math.sin(a) * r;
            s.ang = Math.atan2(nz - s.z, nx - s.x); s.x = nx; s.z = nz; s.orbit -= dt * 1.6; s.kick = Math.max(s.kick, 0.4); s.v = 0.06;
            break;
          }
          s.ang = turnTo(s.ang, Math.atan2(dz, dx), dt * (s.hesT > 0 ? 0.8 : 3.5));
          if (s.hesT > 0) { s.hesT -= dt; s.v = lerp(s.v, 0.005, Math.min(1, dt * 4)); break; }
          if (g.fs > 0.35) { s.hesT = 0.5; break; } // se mueve el corcho: se para
          if (s.hes > 0 && left < s.hesAt) { s.hes--; s.hesT = rnd(L.hesT[0], L.hesT[1]) * (reduced ? 1.2 : 1); s.hesAt = left * rnd(0.35, 0.7); s.ang += rnd(-0.6, 0.6); break; }
          const v = Math.min(L.speed * spd, Math.max(left, 0) * 3 + 0.02);
          s.v = v; s.kick = Math.max(s.kick, 0.3);
          s.x += (dx / dd) * v * dt; s.z += (dz / dd) * v * dt;
          if (left < 0.005) { // ¡ya está! Empieza a mordisquear
            s.state = 'nibble'; s.anchor = { ...g.F }; s.dist = rest; s.step = 'pause'; s.st = 0;
            s.nib = rndInt(L.nib); s.last = s.nib === 0;
            s.stT = s.last ? rnd(L.windup[0], L.windup[1]) : rnd(0.2, 0.6);
          }
          break;
        }
        case 'nibble': { // pim… pim… (el corcho cabecea) y, cuando toca, ¡pica!
          s.v = 0.01;
          if (Math.hypot(g.F.x - s.anchor.x, g.F.z - s.anchor.z) > STIR) { // lo has movido: se asusta (el tesoro se suelta)
            if (s.treasure) { s.state = 'wander'; eng = null; } else { leave(s, true, g.F); line('scared'); }
            break;
          }
          if (g.phase === 'bite') { s.dist = touchOf(s); s.kick = 1; }
          else {
            const touch = touchOf(s), rest = touch + 0.03, wind = touch + 0.055;
            s.st += dt;
            const gapK = reduced ? 1.2 : 1;
            if (s.step === 'pause') {
              if (s.st >= s.stT) { s.step = 'lunge'; s.st = 0; s.stT = s.last ? 0.12 : 0.1; s.from = s.dist; }
            } else if (s.step === 'lunge') {
              const k = Math.min(1, s.st / s.stT);
              s.dist = lerp(s.from, touch, k * k);
              if (k >= 1) {
                if (s.last) bite(s);
                else {
                  nibble(s);
                  s.step = 'back'; s.st = 0; s.stT = 0.22; s.from = touch;
                  if (s.nib <= 0) s.windT = rnd(L.windup[0], L.windup[1]) * gapK;
                }
              }
            } else {
              const k = Math.min(1, s.st / s.stT);
              s.dist = lerp(s.from, s.nib > 0 ? rest : wind, ease(k));
              if (k >= 1) {
                s.step = 'pause'; s.st = 0;
                if (s.nib > 0) s.stT = rnd(L.gap[0], L.gap[1]) * gapK;
                else { s.last = true; s.stT = s.windT; }
              }
            }
          }
          if (!s.treasure) { s.x = g.F.x - Math.cos(s.ang) * s.dist; s.z = g.F.z - Math.sin(s.ang) * s.dist; }
          break;
        }
        case 'run': { // sale corriendo con el corcho: lo lleva en la boca, apartándose del borde
          const ahead = 0.25 + s.len * 0.5;
          if (edge(s.x + Math.cos(s.runAng) * ahead, s.z + Math.sin(s.runAng) * ahead) < 0.08) s.runAng = turnTo(s.runAng, Math.atan2(-s.z, -s.x), dt * 3.2);
          else s.runAng += Math.sin(time * 2.3 + s.seed * 7) * dt * 0.9; // zigzag
          s.ang = turnTo(s.ang, s.runAng, dt * 5);
          s.v = RUN_V * spd * (s.level === 'hard' ? 1.1 : 1); s.kick = 1;
          s.x += Math.cos(s.ang) * s.v * dt; s.z += Math.sin(s.ang) * s.v * dt;
          const p = toWater(s.x, s.z, s.len * 0.35); s.x = p.x; s.z = p.z;
          g.F = { x: s.x + Math.cos(s.ang) * touchOf(s), z: s.z + Math.sin(s.ang) * touchOf(s) };
          scatter(s.x, s.z, 0.35);
          break;
        }
        case 'hooked': { // enganchado: debajo del corcho, dando coletazos
          s.kick = 1;
          if (!s.treasure) {
            s.ang += Math.sin(time * 17) * dt * 6 * (reduced ? 0 : 1);
            s.x = g.F.x - Math.cos(s.ang) * touchOf(s); s.z = g.F.z - Math.sin(s.ang) * touchOf(s);
          } else { s.x = g.F.x; s.z = g.F.z; }
          break;
        }
      }
    }
    // ¿alguien ve el corcho? (quieto, en el agua y sin nada picando). Los tesoros: si se queda encima
    if (inWater && !eng) {
      for (const s of swimmers) {
        if (s.state !== 'wander' || !s.on || s.alpha < 0.7) continue;
        const dx = g.F.x - s.x, dz = g.F.z - s.z, dd = Math.hypot(dx, dz), L = LEVEL[s.level];
        if (s.treasure) {
          if (dd < s.len * 0.45 + 0.04 && g.still > 0.4) {
            s.state = 'nibble'; s.anchor = { ...g.F }; s.step = 'pause'; s.st = 0; s.dist = 0;
            s.nib = rndInt(L.nib); s.last = s.nib === 0; s.stT = s.last ? rnd(L.windup[0], L.windup[1]) : rnd(0.5, 1.1);
            eng = s;
            break;
          }
          continue;
        }
        const front = Math.abs(angDiff(Math.atan2(dz, dx), s.ang)) < 1.9;
        if (dd < L.range && (front || dd < L.range * 0.45) && g.still > 0.2 && Math.random() < L.notice * dt * (reduced ? 1.3 : 1)) {
          s.state = 'approach'; s.hes = rndInt(L.hes); s.hesAt = (dd - touchOf(s)) * rnd(0.4, 0.75); s.hesT = 0;
          s.orbit = s.level === 'hard' && !reduced && Math.random() < 0.5 ? rnd(2.5, 5) : 0;
          s.mode = 'cruise'; s.deepTo = 0.18;
          eng = s;
          if (s.level === 'hard') line('big', true);
          break;
        }
      }
    }
    // de vez en cuando, algo salta (¡chof!) y vuelve abajo
    if (!reduced && (jumpT -= dt) <= 0) {
      jumpT = rnd(12, 26);
      const s = swimmers.find((x) => x.on && x.alpha > 0.9 && x.state === 'wander' && !x.treasure && !x.t.walk && x !== eng);
      if (s) {
        const hx = s.x + Math.cos(s.ang) * s.len * 0.3, hz = s.z + Math.sin(s.ang) * s.len * 0.3;
        splash(hx, hz, 7, 0.75); ripple(hx, hz, 0.13, 1.2); ripple(hx, hz, 0.07, 1);
        sfx.plop();
        s.v += s.t.burst * 2; s.kick = 1; s.deep = 0.9; s.deepTo = rnd(s.t.deep[0], s.t.deep[1]);
        scatter(hx, hz, 0.5);
      }
    }
    // ¿algo que brilla y aún no tienes ningún tesoro? Una pista (una vez)
    if (swimmers.some((s) => s.treasure && s.on && s.alpha > 0.8)) shinyT += dt;
    if (shinyT > 22 && (g.phase === 'idle' || g.phase === 'wait') && !eng) {
      const got = o.got();
      if (!Object.keys(got).some((id) => CATCHES[id as CatchId].kind === 'treasure')) line('shiny', true);
      shinyT = -1e9;
    }

    // 4. Los alevines: el grupo pasea (rápido, a ratos) y cada uno va detrás de su sitio en el grupo
    const wantM = narrow.matches ? MINNOWS.narrow : MINNOWS.wide;
    if (!school.on) {
      const at = spot(0.15, 'open');
      Object.assign(school, { x: at.x, z: at.z, ang: rnd(0, 7), on: true, scatter: 0 });
      school.wan = school.ang;
      minnows.length = 0;
      for (let i = 0; i < wantM; i++) {
        const a = (i / wantM) * Math.PI * 2, r = 0.03 + 0.05 * Math.random();
        minnows.push({ x: at.x + Math.cos(a) * r, z: at.z + Math.sin(a) * r, ang: school.ang, alpha: 0, ox: Math.cos(a) * r, oz: Math.sin(a) * r * 0.7, vx: 0, vz: 0, k: Math.random() });
      }
    }
    if ((school.turnT -= dt) <= 0) { school.wan = school.ang + rnd(-1.6, 1.6); school.turnT = rnd(0.8, 2.4); school.v = Math.random() < 0.3 ? 0.03 : rnd(0.09, 0.2); }
    {
      const ax = school.x + Math.cos(school.ang) * 0.25, az = school.z + Math.sin(school.ang) * 0.25;
      if (edge(ax, az) < 0.1) school.wan = turnTo(school.wan, Math.atan2(-school.z, -school.x), dt * 5);
      if (!g.air && Math.hypot(g.F.x - school.x, g.F.z - school.z) < 0.25) school.wan = turnTo(school.wan, Math.atan2(school.z - g.F.z, school.x - g.F.x), dt * 3);
      school.ang = turnTo(school.ang, school.wan, dt * 2.4);
      const v = (school.v + school.scatter * 0.3) * spd;
      school.x += Math.cos(school.ang) * v * dt; school.z += Math.sin(school.ang) * v * dt;
      school.scatter = Math.max(0, school.scatter - dt * 0.8);
      const ca = Math.cos(school.ang), sa = Math.sin(school.ang);
      minOut.length = 0;
      minnows.forEach((m, i) => {
        if (i >= wantM) return;
        const tx = school.x + m.ox * ca - m.oz * sa, tz = school.z + m.ox * sa + m.oz * ca;
        const pull = school.scatter > 0.3 ? 0.6 : 4;
        m.vx += ((tx - m.x) * pull - m.vx * 1.6) * dt * 3; m.vz += ((tz - m.z) * pull - m.vz * 1.6) * dt * 3;
        m.vx += Math.sin(time * 5 + m.k * 20) * dt * 0.05; m.vz += Math.cos(time * 4.3 + m.k * 17) * dt * 0.05;
        m.x += m.vx * dt * spd; m.z += m.vz * dt * spd;
        if (edge(m.x, m.z) < 0.03) { const p = toWater(m.x, m.z, 0.03); m.x = p.x; m.z = p.z; m.vx *= -0.3; m.vz *= -0.3; }
        if (Math.hypot(m.vx, m.vz) > 0.02) m.ang = turnTo(m.ang, Math.atan2(m.vz, m.vx), dt * 10);
        m.alpha = Math.min(1, m.alpha + dt);
        minOut.push(m);
      });
    }

    // 5. Ondas y gotas
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.r += r.v * dt * (reduced ? 0.7 : 1); r.a -= dt / r.fade;
      if (r.a <= 0) ripples.splice(i, 1);
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const p = drops[i];
      p.vy -= 2.6 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < WATER) drops.splice(i, 1);
    }
    if (spark && (spark.a -= dt * 0.5) <= 0) spark = null;

    // 6. El sedal: de la punta al corcho (colgando, recto; en el agua, flojo; si pica o corre, tenso)
    const tp = hand.tip, lineOn = hand.rodShown > 0.05;
    lineUse.length = 0;
    if (lineOn) {
      const taut = g.phase === 'bite' || g.phase === 'run' || g.phase === 'hooked';
      const topY = g.air ? g.Fy + world.BOB * 2 : g.Fy + world.BOB * (g.sub > 0.9 ? 0 : 1.8 - 2.4 * g.sub);
      const ex = g.F.x, ez = g.F.z;
      const dd = Math.hypot(ex - tp.x, ez - tp.z);
      const sag = g.air || taut ? 0.004 : Math.min(0.12, dd * 0.22);
      for (let i = 0; i < linePts.length; i++) {
        const k = i / (linePts.length - 1);
        linePts[i].set(lerp(tp.x, ex, k), lerp(tp.y, topY, k) - sag * 4 * k * (1 - k), lerp(tp.z, ez, k));
        lineUse.push(linePts[i]);
      }
    }

    // 7. A la escena: el corcho, las sombras, los alevines, las ondas, las gotas… y, detrás de lo pescado, el velo (el
    //    laguito, más pálido) y el resplandor
    const showing = g.phase === 'show' || (g.phase === 'catch' && g.t > (reduced ? 0 : JUMP * 0.55));
    const veilTo = showing ? 0.42 : 0;
    veilK += (veilTo - veilK) * Math.min(1, dt * (veilTo > veilK ? 5 : 7));
    glowK += ((showing ? 1 : 0) - glowK) * Math.min(1, dt * (showing ? 6 : 9));
    fishOut.length = 0;
    for (const s of swimmers) {
      if (fishOut.length >= MAX_FISH) break;
      fishOut.push({ x: s.x, z: s.z, ang: s.ang, len: s.len, alpha: s.alpha * (g.phase === 'show' ? 0.4 : 1), deep: s.treasure ? 0.85 : s.deep, shape: s.shape, phase: s.phase, amp: s.amp });
    }
    const showBob = lineOn ? 0.4 + 0.6 * Math.min(1, hand.rodShown) : 0;
    const bobY = g.air ? g.Fy : WATER + world.BOB * (0.25 - 2.6 * g.sub);
    world.set({
      time: time * (reduced ? 0.4 : 1), dt, fish: fishOut, minnows: minOut, ripples, drops: drops.slice(0, MAX_DROP),
      cursor: g.air && hand.rodShown > 0.5 && (g.phase === 'idle' || g.phase === 'lower' || g.phase === 'raise') ? { x: g.F.x, z: g.F.z, r: world.BOB * 2.1, a: g.phase === 'idle' ? 1 : 0.5 } : null,
      bob: { x: g.F.x, y: bobY, z: g.F.z, show: showBob, inWater: !g.air, sunk: g.sub, hook: g.air },
      line: lineUse.length ? lineUse : null,
      wake: g.phase === 'run' && eng ? { x: g.F.x, z: g.F.z, ang: eng.ang, k: 1 } : null,
      spark,
      veil: veilK,
      glow: glowK > 0.002 ? { x: g.show.x, y: g.show.y, r: Math.max(g.show.size, g.show.h) * 0.85 + 40, a: glowK } : null,
    });

    // 8. Lo que sale del agua: salta del corcho al centro creciendo (y dando una vuelta), se queda coleteando (el pez) o
    //    girando (el tesoro) y vuela al botón de la pecera encogiéndose. En calma, aparece y se va con un fundido
    const m = g.model, sp = g.sprite;
    let ax = g.show.x, ay = g.show.y, k = 1, rot = 0, op = 1, spin = time * 1.1;
    if (g.phase === 'catch') {
      const q = reduced ? 1 : Math.min(1, g.t / JUMP);
      ax = lerp(g.flyFrom.x, g.show.x, ease(q));
      ay = lerp(g.flyFrom.y, g.show.y, ease(q)) - (reduced ? 0 : Math.sin(q * Math.PI) * Math.min(170, H * 0.2));
      k = reduced ? 1 : Math.max(0.05, lerp(0.2, 1, easeOutBack(q)));
      rot = reduced ? 0 : (1 - ease(q)) * -Math.PI * 2;
      spin = time * 1.1 + (1 - q) * 6;
      op = reduced ? Math.min(1, g.t / 0.25) : 1;
    } else if (g.phase === 'show') {
      if (!reduced) { rot = Math.sin(g.t * 9) * 0.16 * Math.exp(-g.t * 1.6) + Math.sin(time * 2.1) * 0.035; ay += Math.sin(time * 2.6) * 4; }
    } else if (g.phase === 'store') {
      const q = Math.min(1, g.t / (reduced ? 0.35 : STORE)), b = o.book();
      const to = b ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : { x: W - 60, y: 40 };
      if (reduced) op = 1 - q;
      else { ax = lerp(g.flyFrom.x, to.x, ease(q)); ay = lerp(g.flyFrom.y, to.y, ease(q)) - Math.sin(q * Math.PI) * 60; k = lerp(1, 0.1, ease(q)); rot = ease(q) * 1.4; }
    }
    if (sp) { // el pez 2D: su fotograma (la cola, rápido mientras salta) y dónde va
      const f = reduced ? sp.frames[0] : frameAt(sp, time, g.phase === 'catch' ? 4.2 : 2.6);
      if (f !== g.frame) { const c = o.art.getContext('2d')!; c.clearRect(0, 0, sp.w, sp.h); c.drawImage(f, 0, 0); g.frame = f; }
      o.art.style.transform = `translate(${(ax - g.show.size / 2).toFixed(1)}px, ${(ay - g.show.h / 2).toFixed(1)}px) rotate(${rot.toFixed(3)}rad) scale(${k.toFixed(3)})`;
      o.art.style.opacity = String(op);
    }
    if (m) { // el tesoro 3D
      fx.dissolve = 1 - op;
      m.root.position.set(ax, -ay, 0);
      m.root.scale.setScalar(g.show.size * k);
      // lo que tiene cara, de frente (se balancea); lo demás da vueltas
      const yaw = reduced ? (m.face ? -0.3 : -0.6) : m.face ? Math.sin(spin * 0.8) * 0.6 - 0.15 : spin;
      m.root.rotation.set(m.face ? 0.12 : 0.25, yaw, reduced ? 0 : rot * 0.15);
      m.anim?.(reduced ? (m.pose ?? 0) : time - g.born);
    }

    // 9. El "!" cuando pica (HTML): encima de donde está el corcho (o de donde entra el sedal, si corre)
    const bangOn = g.phase === 'bite' || g.phase === 'run';
    if (bangOn !== o.bang.classList.contains('on')) o.bang.classList.toggle('on', bangOn);
    if (bangOn) {
      world.toScreen(g.F.x, WATER, g.F.z, pt);
      o.bang.style.transform = `translate(${Math.round(pt.x)}px, ${Math.round(pt.y - (narrow.matches ? 12 : 18))}px)`;
    }

    // 10. Pintar: la escena, la mano con la caña y, encima, lo que sale del agua
    world.render();
    hand.render();
    if (m) cel.render(scene, camera, fx, false);
  };

  const ro = new ResizeObserver(() => resize());
  ro.observe(canvas);
  resize();

  // ── Bucle (en pausa con la pestaña oculta o con la pecera abierta: hold) ──
  let raf = 0, last = performance.now(), held = false;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    if (document.hidden || held) return;
    step(dt);
  };
  raf = requestAnimationFrame(loop);
  const onVisible = () => { last = performance.now(); };
  document.addEventListener('visibilitychange', onVisible);
  step(0.016);

  return {
    /** Lo pescado deja el centro de la pantalla (vuela a la pecera) */
    dismiss,
    /** Dónde está el laguito en la pantalla (px): el centro y los radios (el agua de la llegada se queda ahí: dive.ts) */
    pond() {
      const a = { x: 0, y: 0 }, b = { x: 0, y: 0 }, c = { x: 0, y: 0 }, d = { x: 0, y: 0 };
      world.toScreen(-P.rx, WATER, 0, a); world.toScreen(P.rx, WATER, 0, b);
      world.toScreen(0, WATER, -P.rz, c); world.toScreen(0, WATER, P.rz, d);
      return { cx: (a.x + b.x) / 2, cy: (c.y + d.y) / 2, rx: Math.abs(b.x - a.x) / 2, ry: Math.abs(d.y - c.y) / 2 };
    },
    /** ¿Está enseñando lo pescado? */
    showing: () => g.phase === 'show',
    /** En pausa (la pecera abierta: que no pique nada mientras miras) */
    hold(on: boolean) { held = on; ptr.touch = false; o.handCanvas.style.visibility = on ? 'hidden' : ''; },
    /** No hace caso a los clics un rato (mientras lo celebra) */
    block(sec: number) { blockUntil = performance.now() + sec * 1000; },
    /** ¡Bestiario completo! La mano lo celebra (y el agua brilla) */
    cheer() {
      hand.cheer(); sfx.tada();
      const A = hand.air;
      spark = { x: A.x, z: A.z, r: 0.5, a: 1 };
      for (let i = 0; i < 3; i++) setTimeout(() => ripple(A.x, A.z, 0.2, 1.4, 0.02), i * 260);
    },
    stop() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      removeEventListener('pointerdown', onDown);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
      removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseout', onOut);
      removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisible);
      hand.dispose(); world.dispose(); renderer.dispose(); cel.dispose();
    },
  };
}
