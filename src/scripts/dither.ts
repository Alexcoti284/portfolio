// Cubierta con dithering: un lienzo encima de un elemento que lo tapa y lo descubre con puntos, como las imágenes de
// sebg.ch al aparecer y desaparecer. Con `mono`, antes de verse a color la imagen pasa por su versión en dos tonos
// (1 bit, con la tinta y el papel del tema). En calma (lib/motion.ts) es un simple fundido.
import { calm } from '../lib/motion';
import { clamp01, easeIO, lerp } from '../lib/math';
import { dotSize, isNarrow } from '../lib/screen';

// ── Umbrales: Bayer 8×8 (el orden de los puntos del dithering) y ruido (los puntos que van saliendo sin orden) ──

const BAYER = (() => {
  let m = [[0, 2], [3, 1]];
  while (m.length < 8) {
    const s = m.length;
    const next = Array.from({ length: s * 2 }, () => new Array<number>(s * 2));
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const v = m[y][x] * 4;
        next[y][x] = v;
        next[y][x + s] = v + 2;
        next[y + s][x] = v + 3;
        next[y + s][x + s] = v + 1;
      }
    }
    m = next;
  }
  return Float32Array.from(m.flat(), (v) => (v + 0.5) / 64);
})();

/** Umbral de Bayer (0…1) del punto (x, y) */
export const bayerAt = (x: number, y: number) => BAYER[(y & 7) * 8 + (x & 7)];

/** Ruido fijo (0…1) del punto (x, y) */
export function noiseAt(x: number, y: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Ruido suave (0…1): manchas de unos `s` puntos */
function patchAt(x: number, y: number, s: number) {
  const gx = Math.floor(x / s);
  const gy = Math.floor(y / s);
  const fx = easeIO(x / s - gx);
  const top = lerp(noiseAt(gx, gy), noiseAt(gx + 1, gy), fx);
  const bottom = lerp(noiseAt(gx, gy + 1), noiseAt(gx + 1, gy + 1), fx);
  return lerp(top, bottom, easeIO(y / s - gy));
}

// ── Colores ──

const probe = document.createElement('canvas');
probe.width = probe.height = 1;
const probeCtx = probe.getContext('2d', { willReadFrequently: true })!;

/** Un color CSS como píxel de un Uint32Array (R, G, B y alfa opaco) */
export function pack(css: string): number {
  probeCtx.clearRect(0, 0, 1, 1);
  probeCtx.fillStyle = '#000';
  probeCtx.fillStyle = css;
  probeCtx.fillRect(0, 0, 1, 1);
  const [r, g, b] = probeCtx.getImageData(0, 0, 1, 1).data;
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

/** Mezcla dos píxeles empaquetados (k = 0 → a, k = 1 → b) */
export function mix(a: number, b: number, k: number): number {
  const ch = (shift: number) => Math.round(lerp((a >>> shift) & 255, (b >>> shift) & 255, k));
  return ((255 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)) >>> 0;
}

/** El valor de una variable CSS (o el color tal cual si no empieza por --) en un elemento, ya como píxel */
export const colorOf = (el: Element, v: string) => pack(v.startsWith('--') ? getComputedStyle(el).getPropertyValue(v).trim() : v);

// ── La imagen en dos tonos ──

const grab = document.createElement('canvas');
const grabCtx = grab.getContext('2d', { willReadFrequently: true })!;

/** La imagen como cuadrícula de w × h puntos de tinta o papel: se recorta como `object-fit: cover` en un cuadro de
 *  (w × cell) × (h × cell) px y cada punto sale de su luz, comparada con la matriz de Bayer */
function twoTone(img: HTMLImageElement, w: number, h: number, cell: number, ink: number, paper: number) {
  grab.width = w;
  grab.height = h;
  grabCtx.imageSmoothingQuality = 'high';

  const [fx, fy] = getComputedStyle(img).objectPosition.split(' ').map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5));
  const k = Math.max((w * cell) / img.naturalWidth, (h * cell) / img.naturalHeight);
  const sw = (w * cell) / k;
  const sh = (h * cell) / k;
  grabCtx.drawImage(img, (img.naturalWidth - sw) * fx, (img.naturalHeight - sh) * fy, sw, sh, 0, 0, w, h);

  const rgba = grabCtx.getImageData(0, 0, w, h).data;
  const out = new Uint32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      const light = (rgba[i * 4] * 0.2126 + rgba[i * 4 + 1] * 0.7152 + rgba[i * 4 + 2] * 0.0722) / 255;
      out[i] = clamp01((light - 0.5) * 1.2 + 0.5) > bayerAt(x, y) ? paper : ink; // un poco de contraste: más puntos limpios
    }
  }
  return out;
}

// ── Cubierta ──

const PATCH = 7; // tamaño de las manchas de la trama irregular (puntos)

/** Nivel de una cubierta con `mono`: 0 = tapada · MONO = la imagen en dos tonos · 1 = a color */
export const MONO = 0.5;

export interface CoverOptions {
  /** Color liso de la cubierta (CSS, o una variable --x del tema) */
  tint?: string;
  /** En vez de un color liso, la imagen de la cubierta: un píxel por celda, w × h */
  texture?: (w: number, h: number, cell: number) => Uint32Array;
  /** La imagen que hay debajo (la que se ve ahora): la cubierta la enseña en dos tonos antes de dejarla a color.
   *  Si no devuelve ninguna, ese paso se ve tapado. `refresh()` la vuelve a leer */
  mono?: () => HTMLImageElement | null | undefined;
  /** Los dos tonos de `mono` (píxeles de `colorOf` / `mix`); por defecto, la tinta y el papel del tema */
  tones?: [ink: number, paper: number];
  /** Lado de cada punto en px, o una función si depende de la pantalla (por defecto 3 en escritorio y 2 en móvil;
   *  con `mono`, el de la mascota: 2 y 1) */
  cell?: number | (() => number);
  /** El degradado en trama irregular, a manchas, distinta según este número (por defecto, punto a punto) */
  grain?: number;
  /** 0 = puro dithering (todo el lienzo a la vez) … 1 = un barrido limpio en la dirección `angle` */
  sweep?: number;
  /** Dirección del barrido, en radianes (0 = de izquierda a derecha) */
  angle?: number;
}

export interface Cover {
  readonly canvas: HTMLCanvasElement;
  /** Puntos descubiertos a mano (el rascado): 1 = descubierto. Mide size.w × size.h */
  readonly holes: Uint8Array;
  readonly size: { w: number; h: number; cell: number };
  /** Cuánto está descubierto: 0 = tapado del todo, 1 = a la vista (con `mono`, ver MONO) */
  readonly value: number;
  set(p: number): void;
  /** Anima hasta `p`; dice si llegó (false: otra orden la interrumpió) */
  to(p: number, ms?: number): Promise<boolean>;
  /** Con `mono`: vuelve a leer la imagen (porque ha cambiado o acaba de cargar) y repinta */
  refresh(): void;
  /** El nivel de cada fila de puntos (y = 0 arriba), si depende de dónde está (el scroll); null = igual en todas */
  rows(level: ((y: number) => number) | null): void;
  /** Vuelve a pintar (todo, o solo un rectángulo de celdas) */
  redraw(x0?: number, y0?: number, x1?: number, y1?: number): void;
  /** Vuelve a tapar lo descubierto a mano */
  clearHoles(): void;
  destroy(): void;
}

export function ditherCover(host: HTMLElement, opts: CoverOptions = {}): Cover {
  const { sweep = 0.3, angle = Math.PI / 4, mono } = opts;
  const canvas = document.createElement('canvas');
  canvas.className = 'dither-cover';
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  const ctx = canvas.getContext('2d')!;

  const size = { w: 0, h: 0, cell: 3 };
  const tint = colorOf(host, opts.tint ?? '#fff');
  const [ink, paper] = opts.tones ?? [colorOf(host, '--ink-dark'), colorOf(host, '--paper')];
  let level = 0;
  let field: ((y: number) => number) | null = null;
  let order = new Float32Array(0); // cuándo se descubre cada punto (0…1)
  let holes = new Uint8Array(0);
  let skin: Uint32Array | null = null; // la imagen de la cubierta, si no es lisa
  let bw: Uint32Array | null = null; // la imagen de debajo en dos tonos (con `mono`)
  let image: ImageData;
  let pixels: Uint32Array;
  let run = 0;
  let pending: ((done: boolean) => void) | null = null;

  // ── Medidas ──

  const layout = () => {
    const dpr = devicePixelRatio || 1;
    const own = typeof opts.cell === 'function' ? opts.cell() : opts.cell;
    const base = own ?? (mono ? dotSize() : isNarrow() ? 2 : 3);
    const cell = Math.max(1, Math.round(base * dpr)) / dpr; // siempre píxeles de pantalla enteros
    const w = Math.max(1, Math.ceil(host.clientWidth / cell));
    const h = Math.max(1, Math.ceil(host.clientHeight / cell));
    if (w === size.w && h === size.h && cell === size.cell) return;

    // lo rascado se conserva al cambiar de tamaño
    const old = { ...size, holes };
    size.w = w;
    size.h = h;
    size.cell = cell;
    holes = new Uint8Array(w * h);
    for (let y = 0; y < h && old.w; y++) {
      const oy = Math.min(old.h - 1, Math.floor((y / h) * old.h));
      for (let x = 0; x < w; x++) holes[y * w + x] = old.holes[oy * old.w + Math.min(old.w - 1, Math.floor((x / w) * old.w))];
    }

    canvas.width = w;
    canvas.height = h;
    canvas.style.width = `${w * cell}px`;
    canvas.style.height = `${h * cell}px`;
    image = ctx.createImageData(w, h);
    pixels = new Uint32Array(image.data.buffer);
    skin = opts.texture ? opts.texture(w, h, cell) : null;

    // orden de aparición: dithering de Bayer (o ruido, con `mono`) mezclado con un barrido en `angle`. Con `grain`,
    // la matriz (desplazada para no coincidir con la de la propia imagen) más ruido suelto y a manchas
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const reach = [0, w * dx, h * dy, w * dx + h * dy];
    const lo = Math.min(...reach);
    const span = Math.max(...reach) - lo || 1;
    const g = opts.grain;
    const uneven = (x: number, y: number) =>
      bayerAt(x + 1 + g!, y + 2 + g! * 3) * 0.5 + noiseAt(x + g! * 101, y) * 0.15 + patchAt(x, y + g! * 977, PATCH) * 0.35;
    const scatter = g !== undefined ? uneven : mono ? noiseAt : bayerAt;
    order = new Float32Array(w * h);
    for (let y = 0, i = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i++) order[i] = scatter(x, y) * (1 - sweep) + ((x * dx + y * dy - lo) / span) * sweep;
    }
    read();
  };

  /** La imagen de debajo en dos tonos (tapada si todavía no está lista) */
  const read = () => {
    if (mono) {
      const img = mono();
      bw = img?.complete && img.naturalWidth ? twoTone(img, size.w, size.h, size.cell, ink, paper) : new Uint32Array(size.w * size.h).fill(tint);
    }
    draw();
  };

  // ── Pintado ──

  const levelAt = (y: number) => (field ? clamp01(field(y)) : level);

  const lowest = () => {
    let min = levelAt(0);
    for (let y = 1; y < size.h && field; y++) min = Math.min(min, levelAt(y));
    return min;
  };

  const draw = (x0 = 0, y0 = 0, x1 = size.w, y1 = size.h) => {
    if (!size.w) return;
    const fade = calm(); // en calma, la cubierta entera se funde en vez de deshacerse en puntos
    const mid = levelAt(size.h >> 1);

    for (let y = y0; y < y1; y++) {
      const p = levelAt(y);
      for (let x = x0, i = y * size.w + x0; x < x1; x++, i++) {
        const blank = skin ? skin[i] : tint;
        if (holes[i] === 1) pixels[i] = 0;
        else if (fade) pixels[i] = bw && p >= MONO ? bw[i] : blank;
        else if (!bw) pixels[i] = order[i] < p ? 0 : blank;
        else if (p < MONO) pixels[i] = order[i] < p / MONO ? bw[i] : blank;
        else pixels[i] = order[i] < (p - MONO) / (1 - MONO) ? 0 : bw[i];
      }
    }
    ctx.putImageData(image, 0, 0, x0, y0, x1 - x0, y1 - y0);
    canvas.style.opacity = fade ? String(bw ? 1 - clamp01((mid - MONO) / (1 - MONO)) : 1 - mid) : '';
    canvas.style.visibility = (fade ? mid : lowest()) >= 1 ? 'hidden' : '';
  };

  const render = (p: number) => {
    level = clamp01(p);
    draw();
  };

  // ── Animación ──

  const stop = (done: boolean) => {
    run++;
    pending?.(done);
    pending = null;
  };

  const handle: Cover = {
    canvas,
    get holes() {
      return holes;
    },
    size,
    get value() {
      return level;
    },
    set(p) {
      stop(false);
      render(p);
    },
    to(goal, ms = 600) {
      stop(false);
      const from = level;
      if (from === goal || ms <= 0) {
        render(goal);
        return Promise.resolve(true);
      }
      const token = run;
      const t0 = performance.now();
      return new Promise<boolean>((resolve) => {
        pending = resolve;
        const step = (now: number) => {
          if (token !== run) return;
          const k = clamp01((now - t0) / ms);
          render(lerp(from, goal, easeIO(k)));
          if (k < 1) return void requestAnimationFrame(step);
          pending = null;
          resolve(true);
        };
        requestAnimationFrame(step);
      });
    },
    refresh: read,
    rows(level) {
      field = level;
      draw();
    },
    redraw: draw,
    clearHoles() {
      holes.fill(0);
      draw();
    },
    destroy() {
      stop(false);
      ro.disconnect();
      canvas.remove();
    },
  };

  const ro = new ResizeObserver(layout);
  ro.observe(host);
  layout();
  return handle;
}
