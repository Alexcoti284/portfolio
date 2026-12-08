// ─────────────────────────────────────────────────────────────
//  Sonidos generados con Web Audio (sin archivos).
//  Empieza SIEMPRE en silencio: solo suena si el visitante lo activa
//  con el botón de sonido. Los componentes escuchan el evento
//  'sound-change' para enterarse.
// ─────────────────────────────────────────────────────────────

let ctx: AudioContext | null = null;
let enabled = false;
let lastTick = 0;
let lastWord = 0;

function audio() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export const isSoundOn = () => enabled;
/** Callado: sonido apagado o la pestaña escondida (en otra pestaña nunca suena nada, p. ej. el bostezo) */
const silent = () => !enabled || (typeof document !== 'undefined' && document.hidden);

// por si este módulo acaba en más de un trozo del build (scripts de la página e islas): todos se enteran
if (typeof window !== 'undefined') addEventListener('sound-change', (e) => { enabled = (e as CustomEvent<boolean>).detail; });

export function setSound(on: boolean) {
  enabled = on;
  if (on) {
    audio();
    blip(660, 0.08, 'sine', 0.06);
    setTimeout(() => blip(990, 0.1, 'sine', 0.06), 70);
  }
  window.dispatchEvent(new CustomEvent('sound-change', { detail: on }));
}

/** Nota corta con caída rápida (at = dentro de cuántos segundos: para tocar a compás, sin temporizadores) */
function blip(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, at = 0) {
  if (silent()) return;
  const a = audio();
  const t = a.currentTime + at;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** Ruido filtrado (para estornudos, soplidos…) */
function noise(dur: number, vol: number, from: number, to: number, at = 0) {
  if (silent()) return;
  const a = audio();
  const t = a.currentTime + at;
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  const filter = a.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + dur);
  const gain = a.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(a.destination);
  src.start(t);
}

export const sfx = {
  /** Tecleo suave al escribirse una letra del bocadillo */
  tick() {
    if (silent()) return;
    const now = performance.now();
    if (now - lastTick < 35) return; // como mucho ~28 tics por segundo
    lastTick = now;
    blip(1400 + Math.random() * 700, 0.025, 'square', 0.018);
  },
  /** "Bum" suave por cada palabra que se rellena (o se vacía, al subir) en "Sobre mí": nota grave y redonda, como mucho ~7 por segundo */
  word() {
    if (silent()) return;
    const now = performance.now();
    if (now - lastWord < 135) return;
    lastWord = now;
    const a = audio();
    const t = a.currentTime;
    const f = 500 + Math.random() * 120;
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.exponentialRampToValueAtTime(f - 30, t + 0.05);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.13, t + 0.005); // entra sin clic
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
    osc.connect(gain).connect(a.destination);
    osc.start(t);
    osc.stop(t + 0.09);
  },
  /** La mascota lanza una carta (trayectoria): un "fsh" corto de papel por el aire */
  flick() { noise(0.14, 0.12, 2200, 5200); },
  /** La carta cae en el tapete: un "tac" seco */
  card() { noise(0.05, 0.22, 1600, 600); blip(190, 0.05, 'triangle', 0.05, 140); },
  /** Aparece un bocadillo */
  pop() { blip(520, 0.09, 'sine', 0.07, 880); },
  /** Muelle al soltar a la mascota */
  boing() { blip(180, 0.35, 'triangle', 0.12, 520); },
  /** Estornudo: "a-a-achís" */
  sneeze() {
    blip(440, 0.12, 'sine', 0.05, 520);
    setTimeout(() => blip(500, 0.12, 'sine', 0.05, 620), 160);
    setTimeout(() => noise(0.28, 0.35, 4000, 900), 380);
  },
  /** Se queda dormida: bostezo largo ("aaa-uuum") y un soplido */
  yawn() {
    blip(300, 0.4, 'sine', 0.06, 430);
    setTimeout(() => blip(430, 1, 'sine', 0.06, 190), 380);
    setTimeout(() => noise(0.9, 0.05, 900, 300), 420);
  },
  /** Se despierta de golpe: "¡pim!" */
  pim() { blip(1568, 0.1, 'triangle', 0.08); setTimeout(() => blip(2349, 0.16, 'sine', 0.05), 55); },
  /** Sorpresa al pasar el ratón por encima */
  surprise() { blip(600, 0.14, 'sine', 0.06, 1100); },

  // ── Trucos de la mascota ──
  /** "Aa… aa…" antes de estornudar */
  ah() { blip(440, 0.16, 'sine', 0.05, 560); },
  /** El estornudo en sí */
  achoo() { noise(0.3, 0.35, 4000, 900); },
  /** Despegar / caer / desaparecer */
  whoosh() { noise(0.5, 0.22, 500, 3200); },
  /** Campana de inicio de asalto */
  ding() { blip(1320, 0.7, 'sine', 0.07); blip(1980, 0.4, 'sine', 0.03); },
  /** Puñetazo */
  punch() { blip(150, 0.12, 'square', 0.06, 60); noise(0.08, 0.18, 900, 300); },
  /** Hipo */
  hic() { blip(620, 0.09, 'triangle', 0.08, 1250); },
  /** Foto (truco de posar) */
  shutter() { noise(0.05, 0.25, 3200, 2200); setTimeout(() => noise(0.06, 0.2, 2600, 1600), 80); },
  /** Alarma del pánico */
  panic() { [0, 130, 260, 390].forEach((d, i) => setTimeout(() => blip(i % 2 ? 660 : 880, 0.1, 'square', 0.035), d)); },
  /** Música para bailar, a compás del baile (un tiempo = DANCE_BEAT de motion.ts, 0,55 s): 7 tiempos con un bajo en
   *  cada uno, un "chas" entre medias y una melodía corta encima (hasta la vuelta) */
  dance() {
    const B = 0.55;
    [131, 131, 98, 110, 131, 131, 98].forEach((f, i) => blip(f, 0.2, 'triangle', 0.09, f * 0.9, i * B));
    for (let i = 0; i < 7; i++) noise(0.04, 0.05, 7000, 9000, i * B + B / 2);
    [523, 659, 784, 659, 587, 698, 880, 784, 659, 523, 587, 659].forEach((f, i) => blip(f, 0.12, 'triangle', 0.04, undefined, B / 2 + i * (B / 2)));
  },
  /** "¡Tachán!" (final del baile) */
  tada() { blip(784, 0.12, 'triangle', 0.06); blip(1047, 0.3, 'triangle', 0.06, undefined, 0.12); },
  /** Mareo (va bajando) */
  dizzy() { blip(900, 0.9, 'sine', 0.04, 220); },
  /** Enfurruñarse */
  hmpf() { blip(220, 0.18, 'sawtooth', 0.03, 150); },
  /** Desaparece / vuelve */
  vanish() { blip(900, 0.3, 'sine', 0.06, 180); },
  appear() { blip(180, 0.3, 'sine', 0.06, 900); },
  // ── La playa (v3, la zona personal) ──
  /** Un carrete que gira rápido: el corcho vuelve a la caña */
  reel() { for (let i = 0; i < 7; i++) blip(1400 + i * 90, 0.025, 'square', 0.02, undefined, i * 0.035); },
  /** ¡Chof! Se tira al agua · algo sale del agua */
  splash() { noise(0.55, 0.3, 1800, 300); blip(140, 0.25, 'sine', 0.08, 60); },
  /** Se sacude el agua al salir (¡brrr!) · un tirón de la caña (la playa) */
  swish() { noise(0.18, 0.12, 900, 2600); },
  /** El corcho cae al agua: "plop" (también al pasar por el corcho del contacto) */
  plop() { blip(320, 0.12, 'sine', 0.07, 900); },
  /** Mordisquean el cebo: el corcho cabecea */
  nibble() { blip(520, 0.05, 'sine', 0.035, 760); },
  /** ¡Ha picado! El corcho se hunde */
  bite() { blip(300, 0.14, 'sine', 0.09, 110); blip(1175, 0.09, 'square', 0.025, undefined, 0.06); },
  /** Recogiendo: el clic del carrete */
  reelTick() { blip(2200, 0.012, 'square', 0.01); },
  /** La barra (el minijuego): lo enganchado tira fuerte (el siluro tira hacia el fondo, el pez espada coge carrerilla) */
  creak() { blip(95, 0.14, 'sawtooth', 0.025, 70); },
  /** El silbato pita (y pega un salto) */
  whistle() { blip(1900, 0.22, 'sine', 0.045, 2500); blip(2500, 0.12, 'sine', 0.03, 2300, 0.2); },
  /** El pulpo suelta tinta */
  squirt() { noise(0.22, 0.14, 700, 250); },
  /** La máscara amenaza: ゴゴゴ (un rumor grave) */
  rumble() { blip(62, 0.6, 'sawtooth', 0.02, 55); },
  /** El reloj de arena: vuelta a empezar (unas notas que bajan, como rebobinar) */
  rewind() { [1568, 1319, 1047, 784, 659].forEach((f, i) => blip(f, 0.07, 'triangle', 0.04, undefined, i * 0.05)); },
  /** Algo nuevo para el cuaderno: un arpegio que sube */
  fanfare() { [523, 659, 784, 1047].forEach((f, i) => blip(f, 0.16, 'triangle', 0.06, undefined, i * 0.09)); },
  /** ¡Cuaderno completo! Un arpegio más largo y su "¡tachán!" */
  reward() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => blip(f, 0.2, 'triangle', 0.06, undefined, i * 0.1));
    blip(1568, 0.5, 'triangle', 0.06, undefined, 0.55); blip(2093, 0.6, 'sine', 0.03, undefined, 0.62);
  },
  /** Se pasa una hoja del cuaderno */
  page() { noise(0.12, 0.1, 2600, 900); },
};
