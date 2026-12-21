// Sonidos generados con Web Audio, sin archivos. Empieza en silencio: solo suena si el visitante activa el botón.

let ctx: AudioContext | null = null;
let enabled = false;

// cuándo sonó por última vez lo que se repite mucho
let lastTick = 0;
let lastWord = 0;

/** Apagado, o la pestaña escondida (en otra pestaña nunca suena nada) */
const silent = () => !enabled || (typeof document !== 'undefined' && document.hidden);

// este módulo puede acabar repetido en varios trozos del build: el evento los mantiene de acuerdo
if (typeof window !== 'undefined') {
  addEventListener('sound-change', (e) => { enabled = (e as CustomEvent<boolean>).detail; });
}

function audio() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setSound(on: boolean) {
  enabled = on;
  if (on) {
    audio();
    blip(660, 0.08, 'sine', 0.06);
    setTimeout(() => blip(990, 0.1, 'sine', 0.06), 70);
  }
  window.dispatchEvent(new CustomEvent('sound-change', { detail: on }));
}

// ── Las dos piezas de todos los sonidos ──

/** Nota corta con caída rápida. at = dentro de cuántos segundos (para tocar a compás) */
function blip(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, at = 0) {
  if (silent()) return;
  const a = audio();
  const t = a.currentTime + at;

  const osc = a.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);

  const gain = a.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** Ruido filtrado: estornudos, soplidos… */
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
  // ── Página y bocadillos ──

  /** Tecleo al escribirse una letra del bocadillo */
  tick() {
    if (silent()) return;
    const now = performance.now();
    if (now - lastTick < 35) return;
    lastTick = now;
    blip(1400 + Math.random() * 700, 0.025, 'square', 0.018);
  },

  /** "Bum" grave por cada palabra que se rellena en "Sobre mí" (como mucho ~7 por segundo) */
  word() {
    if (silent()) return;
    const now = performance.now();
    if (now - lastWord < 135) return;
    lastWord = now;

    const a = audio();
    const t = a.currentTime;
    const f = 500 + Math.random() * 120;

    const osc = a.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.exponentialRampToValueAtTime(f - 30, t + 0.05);

    const gain = a.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.13, t + 0.005); // entra sin chasquido
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);

    osc.connect(gain).connect(a.destination);
    osc.start(t);
    osc.stop(t + 0.09);
  },

  /** Aparece un bocadillo */
  pop() { blip(520, 0.09, 'sine', 0.07, 880); },

  // ── Cartas de la trayectoria ──

  /** La mascota lanza una: "fsh" */
  flick() { noise(0.14, 0.12, 2200, 5200); },

  /** Cae en el tapete: "tac" */
  card() {
    noise(0.05, 0.22, 1600, 600);
    blip(190, 0.05, 'triangle', 0.05, 140);
  },

  // ── Rascar la captura de la consola ──

  /** Un rasguño del pincel (scratch.ts lo espacia) */
  scratch() { noise(0.07, 0.07, 3800, 1800); },

  /** La capa se deshace: dos notas que suben */
  reveal() {
    blip(660, 0.09, 'triangle', 0.06);
    blip(990, 0.16, 'triangle', 0.06, undefined, 0.07);
  },

  // ── Reacciones de la mascota ──

  /** Muelle al soltarla */
  boing() { blip(180, 0.35, 'triangle', 0.12, 520); },

  /** Sorpresa al pasar el ratón por encima */
  surprise() { blip(600, 0.14, 'sine', 0.06, 1100); },

  /** Bostezo antes de dormirse y un soplido */
  yawn() {
    blip(300, 0.4, 'sine', 0.06, 430);
    setTimeout(() => blip(430, 1, 'sine', 0.06, 190), 380);
    setTimeout(() => noise(0.9, 0.05, 900, 300), 420);
  },

  /** Se despierta de golpe: "¡pim!" */
  pim() {
    blip(1568, 0.1, 'triangle', 0.08);
    setTimeout(() => blip(2349, 0.16, 'sine', 0.05), 55);
  },

  // ── Trucos ──

  /** "Aa… aa…" y el estornudo */
  ah() { blip(440, 0.16, 'sine', 0.05, 560); },
  achoo() { noise(0.3, 0.35, 4000, 900); },

  /** Despegar, caer, salir volando */
  whoosh() { noise(0.5, 0.22, 500, 3200); },

  /** Saco de boxeo: campana y puñetazo */
  ding() {
    blip(1320, 0.7, 'sine', 0.07);
    blip(1980, 0.4, 'sine', 0.03);
  },
  punch() {
    blip(150, 0.12, 'square', 0.06, 60);
    noise(0.08, 0.18, 900, 300);
  },

  hic() { blip(620, 0.09, 'triangle', 0.08, 1250); },

  /** La foto (posar) */
  shutter() {
    noise(0.05, 0.25, 3200, 2200);
    setTimeout(() => noise(0.06, 0.2, 2600, 1600), 80);
  },

  panic() {
    [0, 130, 260, 390].forEach((d, i) => setTimeout(() => blip(i % 2 ? 660 : 880, 0.1, 'square', 0.035), d));
  },

  /** La música del baile, a su compás (B = DANCE_BEAT de mascot/choreograph.ts): bajo, "chas" y melodía */
  dance() {
    const B = 0.55;
    const bass = [131, 131, 98, 110, 131, 131, 98];
    const melody = [523, 659, 784, 659, 587, 698, 880, 784, 659, 523, 587, 659];

    bass.forEach((f, i) => blip(f, 0.2, 'triangle', 0.09, f * 0.9, i * B));
    for (let i = 0; i < 7; i++) noise(0.04, 0.05, 7000, 9000, i * B + B / 2);
    melody.forEach((f, i) => blip(f, 0.12, 'triangle', 0.04, undefined, B / 2 + i * (B / 2)));
  },

  /** "¡Tachán!" del final del baile */
  tada() {
    blip(784, 0.12, 'triangle', 0.06);
    blip(1047, 0.3, 'triangle', 0.06, undefined, 0.12);
  },

  dizzy() { blip(900, 0.9, 'sine', 0.04, 220); },
  hmpf() { blip(220, 0.18, 'sawtooth', 0.03, 150); },

  /** Desaparece y vuelve */
  vanish() { blip(900, 0.3, 'sine', 0.06, 180); },
  appear() { blip(180, 0.3, 'sine', 0.06, 900); },
};
