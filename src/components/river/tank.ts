// ─────────────────────────────────────────────────────────────
//  LA PECERA (lo que antes era el bestiario; Alex quería "otra cosa"): lo que
//  has pescado, VIVO, como el acuario del museo de Animal Crossing. Un
//  acuario de puntos, como todo el laguito (2 px en escritorio y 1 px en
//  móvil, con la matriz de Bayer 4×4 de la mascota): el agua en degradado con
//  rayos de luz, la superficie arriba, la arena del fondo con sus piedrecitas,
//  unas algas que se mecen y burbujas que suben.
//  · Cada pez que tienes nada por ella, en 2D (sprites.ts), más grande cuanto
//    más grande es de verdad: va y viene, se para, se da la vuelta (se ve cómo
//    gira: se estrecha y se abre hacia el otro lado) y coletea más cuanto más
//    deprisa va. Los grandes y la anguila, por abajo; el cangrejo, por la arena.
//  · Los tesoros descansan en la arena, cada uno en su sitio (sus dibujos 3D,
//    hechos imagen: thumbs.ts).
//  · Al pasar por encima, su nombre; con un clic, su ficha (journal.ts). Lo
//    elegido lleva una flechita encima, que bota.
//  Solo se mueve con la pecera abierta (start/stop). En calma, más despacio y
//  sin girar (se da la vuelta de golpe).
// ─────────────────────────────────────────────────────────────
import { CATCH_IDS, CATCHES, TREASURE_IDS, isFish, type CatchId, type FishId } from './catalog';
import { makeSprite, frameAt, type Sprite } from './sprites';

const NARROW = '(max-width: 720px)';
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const bayer = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];
const css = (name: string, fallback: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
const rgb = (hex: string): [number, number, number] => { const n = parseInt(hex.replace('#', '').slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a: [number, number, number], b: [number, number, number], k: number): [number, number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const hex = (c: [number, number, number]) => `rgb(${c.map((v) => Math.round(v)).join(',')})`;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

// ── Ajustes (en puntos; el tiempo, en segundos) ──
const FISH_LEN = [0.075, 0.2];   // lo largo de un pez: del más pequeño (el cangrejo) al más grande (el siluro), en partes del ancho
const SPEED = [20, 9];          // lo deprisa que nada (puntos/s): el más pequeño… y el más grande
const WAIT = [0.4, 2.4];        // lo que se para al llegar a donde iba
const SAND = 0.2;               // lo alto de la arena (en partes del alto)
const SURFACE = 5;              // la superficie del agua, arriba
const BUBBLES = 0.22;           // cada cuánto sale una burbuja
const TREASURE = { wide: 30, narrow: 34 }; // lo que miden los tesoros en la arena

type Got = Partial<Record<CatchId, number>>;
interface Swimmer {
  id: FishId; sp: Sprite; x: number; y: number; vx: number; vy: number; tx: number; ty: number;
  wait: number; face: number; flip: number; ph: number; v: number; low: boolean; walk: boolean;
}
interface Bubble { x: number; y: number; v: number; r: number; ph: number }
interface Plant { x: number; h: number; ph: number; amp: number; dark: boolean }

export function createTank(canvas: HTMLCanvasElement, o: {
  reduced: boolean;
  /** los nombres (para el letrero que sale al pasar por encima) */
  names: Record<CatchId, string>;
  /** el letrero (HTML, encima del lienzo: aquí solo se coloca) */
  tip: HTMLElement;
  /** has hecho clic en algo: su ficha */
  onPick: (id: CatchId) => void;
}) {
  const ctx = canvas.getContext('2d')!;
  const box = canvas.parentElement ?? canvas;
  const C = {
    paper: rgb(css('--paper', '#fbfaf7')), ink: rgb(css('--river-ink', '#0b0b0c')),
    shallow: rgb(css('--river-shallow', '#6cc3cf')), water: rgb(css('--river-water', '#2f78c4')), abyss: rgb(css('--river-abyss', '#1c4a8e')),
    sand: rgb(css('--river-parch', '#f1e4c3')), sand2: rgb(css('--river-parch2', '#d6bf8e')), stone: rgb(css('--river-stone', '#a3a8ad')),
    leaf: rgb(css('--river-leaf', '#2f8a46')), pad: rgb(css('--river-pad', '#4f9a3c')),
  };
  let PIX = 2, w = 2, h = 2, sandTop = 1;
  const bg = document.createElement('canvas');
  let swimmers: Swimmer[] = [];
  let rests: { id: CatchId; x: number; y: number }[] = [];
  const bubbles: Bubble[] = [];
  let plants: Plant[] = [];
  let got: Got = {};
  let sel: CatchId | 'secret' | null = null, hover: CatchId | null = null;
  let thumbs: Partial<Record<CatchId, HTMLImageElement>> = {};
  let raf = 0, last = 0, t = 0, running = false, bubbleT = 0;
  const slow = o.reduced ? 0.45 : 1;

  /** Lo largo de cada pez en la pecera (según lo que mide de verdad: en escala logarítmica, que el siluro no lo tape todo) */
  const lenOf = (id: FishId) => {
    const c = CATCHES[id].cm!, m = (c[0] + c[1]) / 2;
    const k = clamp((Math.log(m) - Math.log(11)) / (Math.log(175) - Math.log(11)), 0, 1);
    return { len: Math.max(22, Math.round(lerp(FISH_LEN[0], FISH_LEN[1], k) * w)), k };
  };
  const zone = (f: Swimmer) => {
    const top = SURFACE + 4 + f.sp.h / 2, bot = sandTop - f.sp.h / 2 + (f.walk ? f.sp.h * 0.35 : -2);
    return { x0: f.sp.w / 2 + 2, x1: w - f.sp.w / 2 - 2, y0: f.walk ? bot : f.low ? lerp(top, bot, 0.45) : top, y1: bot };
  };
  const target = (f: Swimmer) => {
    const z = zone(f);
    f.tx = rnd(z.x0, Math.max(z.x0 + 1, z.x1));
    f.ty = f.walk ? z.y1 : clamp(f.y + rnd(-1, 1) * (z.y1 - z.y0) * 0.45, z.y0, z.y1);
  };
  /** Un pez nuevo en la pecera (u: dónde, a lo ancho, de 0 a 1; si no, al azar) */
  const spawn = (id: FishId, u = Math.random()): Swimmer => {
    const { len, k } = lenOf(id);
    const sp = makeSprite(id, len, 1);
    const f: Swimmer = {
      id, sp, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, wait: rnd(0, 0.6), face: Math.random() < 0.5 ? 1 : -1, flip: 1, ph: rnd(0, 10),
      v: lerp(SPEED[0], SPEED[1], k) * (id === 'crayfish' ? 0.45 : 1), low: id === 'eel' || id === 'sturgeon' || id === 'wels', walk: id === 'crayfish',
    };
    f.flip = f.face;
    const z = zone(f);
    f.x = lerp(z.x0, Math.max(z.x0 + 1, z.x1), clamp(u, 0, 1)); f.y = f.walk ? z.y1 : rnd(z.y0, z.y1);
    target(f);
    return f;
  };

  // ── El fondo (se pinta una vez por tamaño): el agua en degradado, a puntos, con rayos de luz; la superficie; la
  //    arena con su borde ondulado y piedrecitas ──
  const paintBg = () => {
    bg.width = w; bg.height = h;
    const b = bg.getContext('2d')!, img = b.createImageData(w, h), d = img.data;
    const tones = [mix(C.paper, C.shallow, 0.55), C.shallow, C.water, C.abyss];
    const sandAt = (x: number) => sandTop + Math.round(Math.sin(x * 0.06) * 1.6 + Math.sin(x * 0.17 + 1) * 0.8);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const th = bayer(x, y), i = (y * w + x) * 4;
      let c: [number, number, number];
      const st = sandAt(x);
      if (y >= st) { // la arena: más oscura hacia abajo y en el borde; piedrecitas
        const v = (y - st) / Math.max(1, h - st);
        const pebble = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453 % 1;
        c = y === st ? C.sand2 : Math.abs(pebble) < 0.025 ? C.stone : th < 0.25 + v * 0.45 ? C.sand2 : C.sand;
      } else if (y < SURFACE) { // la superficie: una franja clara, a puntos
        c = th < 0.75 - y * 0.12 ? C.paper : tones[0];
      } else {
        // el agua: del claro de arriba al hondo de abajo, entre dos tonos vecinos según el umbral; los rayos de luz, más claros
        const v = (y - SURFACE) / Math.max(1, st - SURFACE);
        const ray = Math.max(0, Math.sin((x + y * 0.42) * 0.045) * Math.sin((x + y * 0.42) * 0.013 + 1.3)) * (1 - v) * 0.9;
        const f = clamp(v * 2.35 - ray, 0, 2.999);
        c = tones[Math.min(3, Math.floor(f) + (th < f % 1 ? 1 : 0))];
      }
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    }
    b.putImageData(img, 0, 0);
  };

  const layout = () => {
    const nar = matchMedia(NARROW).matches;
    PIX = nar ? 1 : 2;
    const nw = Math.max(40, Math.floor(box.clientWidth / PIX)), nh = Math.max(30, Math.floor(box.clientHeight / PIX));
    const changed = nw !== w || nh !== h;
    w = nw; h = nh;
    canvas.width = w; canvas.height = h;
    canvas.style.width = `${w * PIX}px`; canvas.style.height = `${h * PIX}px`;
    sandTop = Math.round(h * (1 - SAND));
    if (!changed && plants.length) return;
    paintBg();
    // las algas: unas pocas, repartidas (no delante de todo)
    plants = [];
    const n = Math.max(4, Math.round(w / 55));
    for (let i = 0; i < n; i++) plants.push({ x: Math.round((i + 0.3 + Math.random() * 0.4) / n * w), h: Math.round(rnd(0.22, 0.48) * h), ph: rnd(0, 6), amp: rnd(2, 4.5), dark: i % 2 === 0 });
    // los tesoros, cada uno en su sitio de la arena (así no se mueven al pescar más)
    rests = TREASURE_IDS.map((id, i) => ({ id, x: Math.round((i + 0.5) / TREASURE_IDS.length * w), y: Math.round(sandTop + (h - sandTop) * 0.22 - (i % 2) * 3) }));
    // los peces, con su tamaño nuevo (repartidos a lo ancho)
    const order = swimmers.map((_, i) => i).sort(() => Math.random() - 0.5);
    swimmers = swimmers.map((f, i) => spawn(f.id, (order[i] + rnd(0.2, 0.8)) / swimmers.length));
  };

  /** Lo que hay en la pecera: lo que tienes (los peces nadan; los tesoros, en la arena) */
  const set = (g: Got) => {
    got = { ...g };
    const want = CATCH_IDS.filter((id): id is FishId => isFish(id) && (got[id] ?? 0) > 0);
    swimmers = swimmers.filter((f) => want.includes(f.id));
    for (const id of want) if (!swimmers.some((f) => f.id === id)) swimmers.push(spawn(id));
    // los grandes, detrás
    swimmers.sort((a, b) => b.sp.w - a.sp.w);
  };

  // ── Un fotograma ──
  const bubble = (x: number, y: number) => { if (bubbles.length < 40) bubbles.push({ x, y, v: rnd(10, 22), r: Math.random() < 0.35 ? 2 : 1, ph: rnd(0, 6) }); };
  const step = (dt: number) => {
    t += dt * slow;
    for (const f of swimmers) {
      const z = zone(f);
      if (f.wait > 0) {
        f.wait -= dt * slow;
        f.vx *= Math.pow(0.15, dt); f.vy *= Math.pow(0.15, dt);
        if (f.wait <= 0) target(f);
      } else {
        const dx = f.tx - f.x, dy = f.ty - f.y, dd = Math.hypot(dx, dy);
        if (dd < 2.5) { f.wait = rnd(WAIT[0], WAIT[1]); if (Math.random() < 0.3 && !o.reduced) bubble(f.x + f.face * f.sp.w * 0.45, f.y - 2); }
        else {
          const sp = f.v * slow * (dd < 14 ? 0.4 + 0.6 * dd / 14 : 1);
          f.vx += (dx / dd * sp - f.vx) * Math.min(1, dt * 2.2);
          f.vy += (dy / dd * sp * 0.6 - f.vy) * Math.min(1, dt * 2.2);
        }
      }
      f.x = clamp(f.x + f.vx * dt, z.x0, z.x1); f.y = clamp(f.y + f.vy * dt, z.y0, z.y1);
      // hacia dónde mira: al cambiar, se da la vuelta (en calma, de golpe)
      const want = f.vx > 1.2 ? 1 : f.vx < -1.2 ? -1 : f.face;
      f.face = want;
      f.flip = o.reduced ? f.face : f.flip + (f.face - f.flip) * Math.min(1, dt * 7);
    }
    // las burbujas: de las algas, de vez en cuando
    if (!o.reduced || Math.random() < 0.4) {
      bubbleT -= dt;
      if (bubbleT <= 0 && plants.length) { bubbleT = BUBBLES * rnd(0.6, 1.8); const p = plants[Math.floor(Math.random() * plants.length)]; bubble(p.x + rnd(-2, 2), sandTop - p.h * rnd(0.3, 1)); }
    }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.y -= b.v * dt * slow;
      b.x += Math.sin(t * 3 + b.ph) * dt * 4;
      if (b.y < SURFACE + 1) bubbles.splice(i, 1);
    }
  };
  const px = (x: number, y: number, ww: number, hh: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), ww, hh); };
  const draw = () => {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bg, 0, 0);
    // las algas: una cinta que se mece (más por arriba), con su lado oscuro
    const leaf = hex(C.leaf), pad = hex(C.pad), ink = hex(C.ink), paper = hex(C.paper);
    for (const p of plants) {
      for (let j = 0; j < p.h; j++) {
        const k = j / p.h, x = p.x + Math.sin(j * 0.12 + t * 1.3 + p.ph) * p.amp * k;
        const wd = j > p.h - 3 ? 2 : 3;
        px(x - 2, sandTop - j, 1, 1, ink);
        px(x - 1, sandTop - j, wd, 1, p.dark ? leaf : pad);
        px(x - 1 + wd, sandTop - j, 1, 1, ink);
      }
    }
    // los tesoros en la arena
    const T = matchMedia(NARROW).matches ? TREASURE.narrow : TREASURE.wide;
    for (const r of rests) {
      if (!((got[r.id] ?? 0) > 0)) continue;
      const im = thumbs[r.id];
      if (im?.complete && im.naturalWidth) ctx.drawImage(im, Math.round(r.x - T / 2), Math.round(r.y - T * 0.72), T, T);
    }
    // los peces
    for (const f of swimmers) {
      const speed = Math.hypot(f.vx, f.vy) / f.v;
      const fr = o.reduced ? f.sp.frames[0] : frameAt(f.sp, t + f.ph, 0.6 + speed * 2.2);
      const bob = f.walk ? 0 : Math.sin(t * 1.6 + f.ph) * 1.2;
      const sx = Math.sign(f.flip || 1) * Math.max(0.14, Math.abs(f.flip));
      ctx.save();
      ctx.translate(Math.round(f.x), Math.round(f.y + bob));
      ctx.scale(sx, 1);
      ctx.drawImage(fr, -Math.round(f.sp.w / 2), -Math.round(f.sp.h / 2));
      ctx.restore();
    }
    // las burbujas: un aro claro
    for (const b of bubbles) {
      const x = Math.round(b.x), y = Math.round(b.y);
      if (b.r === 1) { px(x, y - 1, 1, 1, paper); px(x - 1, y, 1, 1, paper); px(x + 1, y, 1, 1, paper); px(x, y + 1, 1, 1, paper); }
      else { px(x - 1, y - 2, 3, 1, paper); px(x - 1, y + 2, 3, 1, paper); px(x - 2, y - 1, 1, 3, paper); px(x + 2, y - 1, 1, 3, paper); px(x - 1, y - 1, 1, 1, paper); }
    }
    // la flechita encima de lo elegido (bota)
    const at = sel && sel !== 'secret' ? where(sel) : null;
    if (at) {
      const y0 = Math.round(at.y - at.h / 2 - 9 + (o.reduced ? 0 : Math.abs(Math.sin(t * 4)) * -3)), x0 = Math.round(at.x);
      for (let r = 0; r < 5; r++) px(x0 - (5 - r), y0 + r, (5 - r) * 2 + 1, 1, ink);
      for (let r = 1; r < 4; r++) px(x0 - (4 - r), y0 + r - 1 + 1, (4 - r) * 2 + 1, 1, hex(rgb(css('--bubble-hl', '#c0472e'))));
    }
  };
  /** Dónde está algo de la pecera (centro, ancho y alto, en puntos) */
  const where = (id: CatchId) => {
    const f = swimmers.find((s) => s.id === id);
    if (f) return { x: f.x, y: f.y, w: f.sp.w * Math.max(0.14, Math.abs(f.flip)), h: f.sp.h };
    const r = rests.find((q) => q.id === id);
    const T = PIX > 1 ? TREASURE.wide : TREASURE.narrow;
    if (r && (got[id] ?? 0) > 0) return { x: r.x, y: r.y - T * 0.22, w: T, h: T };
    return null;
  };
  const hit = (x: number, y: number): CatchId | null => {
    for (let i = swimmers.length - 1; i >= 0; i--) {
      const f = swimmers[i], a = where(f.id)!;
      if (Math.abs(x - a.x) < a.w / 2 && Math.abs(y - a.y) < a.h / 2) return f.id;
    }
    for (const r of rests) { const a = where(r.id); if (a && Math.abs(x - a.x) < a.w / 2 && Math.abs(y - a.y) < a.h / 2) return r.id; }
    return null;
  };

  // ── Ratón y dedo: el letrero con el nombre; con un clic, su ficha ──
  const local = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); return { x: (e.clientX - b.left) / PIX, y: (e.clientY - b.top) / PIX }; };
  const tip = (id: CatchId | null) => {
    hover = id;
    canvas.style.cursor = id ? 'pointer' : '';
    o.tip.classList.toggle('on', !!id);
    if (id) o.tip.textContent = o.names[id];
  };
  const placeTip = () => {
    const a = hover ? where(hover) : null;
    if (!a) { if (hover) tip(null); return; }
    o.tip.style.transform = `translate(${Math.round(a.x * PIX)}px, ${Math.round((a.y - a.h / 2) * PIX - 6)}px)`;
  };
  canvas.addEventListener('pointermove', (e) => { const p = local(e); const id = hit(p.x, p.y); if (id !== hover) tip(id); });
  canvas.addEventListener('pointerleave', () => tip(null));
  // (si se ha movido justo al hacer clic, vale lo que tenías debajo)
  canvas.addEventListener('click', (e) => { const p = local(e as PointerEvent); const id = hit(p.x, p.y) ?? hover; if (id) o.onPick(id); });

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    if (document.hidden) return;
    step(dt); draw(); placeTip();
  };
  const ro = new ResizeObserver(() => { layout(); if (!running) draw(); });
  ro.observe(box);

  return {
    set,
    /** Lo elegido (lleva la flechita) */
    select(id: CatchId | 'secret') { sel = id; },
    /** Los dibujos de los tesoros (imágenes con fondo transparente: thumbs.ts) */
    setThumbs(urls: Partial<Record<CatchId, string>>) {
      thumbs = {};
      for (const [id, url] of Object.entries(urls)) { const im = new Image(); im.src = url!; thumbs[id as CatchId] = im; }
    },
    start() { if (running) return; running = true; layout(); last = performance.now(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); tip(null); },
  };
}
export type Tank = ReturnType<typeof createTank>;
