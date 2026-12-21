// Capa para rascar (como el "Scratch me" de sebg.ch): una capa plateada con dithering encima de una captura, que se
// descubre con una moneda (coin.ts) al pasar el ratón o arrastrar el dedo, soltando virutas (flakes.ts). Con casi
// todo rascado, lo que queda se deshace solo.
import { clamp, clamp01 } from '../lib/math';
import { calm } from '../lib/motion';
import { dotSize } from '../lib/screen';
import { sfx } from '../lib/sound';
import { mintCoin } from './coin';
import { bayerAt, colorOf, ditherCover, mix, noiseAt } from './dither';
import { flakeSpray } from './flakes';

export interface Coat {
  /** La capa está puesta y se puede rascar */
  readonly on: boolean;
  /** La quita con dithering (ms = 0: al momento) */
  clear(ms?: number): Promise<boolean>;
  /** La vuelve a poner, entera y al momento */
  arm(): void;
}

interface Options {
  /** Lo que pone la capa ("Rasca aquí") */
  label: string;
  /** Se ha rascado lo bastante a mano (no cuando se quita con clear) */
  onScratched?: () => void;
  /** Lo que tapa una parte de la capa (el móvil de la maqueta): ahí no se llega y no cuenta */
  over?: Element | null;
}

// ── Ajustes ──

const REVEAL = 0.6; // parte rascada a partir de la cual la capa se deshace sola
const COIN = { min: 44, max: 62, share: 0.08 }; // diámetro de la moneda (px): una parte del ancho de la captura
const REACH = 1.4; // lo que rasca: bastante más que el radio de la moneda, para que sea fácil
const SOFT = 0.14; // borde de lo rascado que sale a puntos (parte del alcance)
const LEAN = { per: 1.4, max: 18, back: 130 }; // grados que se ladea por px de movimiento y ms en enderezarse
const STEP = 0.3; // separación de las pasadas a lo largo del trazo, en radios
const SOUND_GAP = 110; // ms entre un rasguño y el siguiente

// ── La capa ──

/** Lámina plateada con brillos en bandas y la etiqueta en el centro, todo en puntos (1 bit por tono) */
function silver(host: HTMLElement, label: string) {
  const paper = colorOf(host, '--paper');
  const ink = colorOf(host, '--ink-dark');
  const light = mix(paper, ink, 0.1);
  const dark = mix(paper, ink, 0.27);
  const family = getComputedStyle(host).getPropertyValue('--display').trim();

  return (w: number, h: number) => {
    const px = new Uint32Array(w * h);

    for (let y = 0, i = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i++) {
        const u = x / w;
        const v = y / h;
        const bands = 0.5 + 0.5 * Math.sin((u + v * 1.7) * Math.PI * 4.5);
        const glow = Math.exp(-((u - v * 0.55 - 0.3) ** 2) / 0.02);
        px[i] = clamp01(0.34 + 0.2 * bands + 0.5 * glow) > bayerAt(x, y) ? light : dark;
      }
    }

    // la etiqueta, a la resolución de los puntos: se pinta en un lienzo del mismo tamaño y se pasa a tinta
    const text = document.createElement('canvas');
    text.width = w;
    text.height = h;
    const t = text.getContext('2d', { willReadFrequently: true })!;
    t.font = `700 ${Math.round(Math.min(h * 0.17, w * 0.115))}px ${family}`;
    t.textAlign = 'center';
    t.textBaseline = 'middle';
    t.fillText(label, w / 2, h / 2);
    const alpha = t.getImageData(0, 0, w, h).data;
    for (let i = 0; i < w * h; i++) if (alpha[i * 4 + 3] > 110) px[i] = ink;

    return px;
  };
}

export async function scratchCoat(shot: HTMLElement, { label, onScratched, over }: Options): Promise<Coat> {
  await document.fonts.load('700 40px "Funnel Display Variable"').catch(() => []);

  const cover = ditherCover(shot, { texture: silver(shot, label), sweep: 0.25, angle: Math.PI / 5 });
  const { canvas, size } = cover;
  canvas.classList.add('coat', 'live');

  // la moneda va en el aparato, no en la pantalla: así no se corta en los bordes
  const device = shot.parentElement!;
  const cursor = document.createElement('i');
  cursor.className = 'scratch-coin dots-shadow';
  cursor.setAttribute('aria-hidden', 'true');
  cursor.hidden = true;
  device.append(cursor);
  let face: HTMLCanvasElement | null = null;
  let minted = 0; // diámetro con el que está dibujada
  let lastX = 0;
  let straighten = 0;

  const spray = flakeSpray(device, dotSize());

  let armed = true;
  let limit = new Float32Array(0); // a partir de cuánto se descubre (irregular: el borde sale a puntos)
  let under = new Uint8Array(0); // puntos que quedan debajo de `over`
  let reachable = 0; // los que se pueden rascar
  let opened = 0; // y los que ya están
  let last: { x: number; y: number } | null = null;
  let lastSound = 0;

  // ── La pasada ──

  const coinSize = () => Math.round(clamp(shot.clientWidth * COIN.share, COIN.min, COIN.max));

  /** Los arrays siguen al tamaño del lienzo (si cambia, lo rascado se conserva en `holes`) */
  const fit = () => {
    const n = size.w * size.h;
    if (limit.length === n) return;
    limit = new Float32Array(n);
    under = new Uint8Array(n);
    reachable = opened = 0;

    const box = canvas.getBoundingClientRect();
    const top = over?.getBoundingClientRect();
    for (let y = 0, i = 0; y < size.h; y++) {
      for (let x = 0; x < size.w; x++, i++) {
        const px = box.left + (x + 0.5) * size.cell;
        const py = box.top + (y + 0.5) * size.cell;
        limit[i] = bayerAt(x, y) * 0.85 + noiseAt(x, y) * 0.15;
        under[i] = top && px > top.left && px < top.right && py > top.top && py < top.bottom ? 1 : 0;
        if (under[i]) continue;
        reachable++;
        opened += cover.holes[i];
      }
    }
  };

  /** Una pasada centrada en (cx, cy) con alcance r, en puntos: destapa todo y deja el borde a puntos. Devuelve el
   *  rectángulo tocado */
  const stamp = (cx: number, cy: number, r: number) => {
    const { w, h } = size;
    const x0 = Math.max(0, Math.floor(cx - r));
    const x1 = Math.min(w, Math.ceil(cx + r) + 1);
    const y0 = Math.max(0, Math.floor(cy - r));
    const y1 = Math.min(h, Math.ceil(cy + r) + 1);
    const { holes } = cover;

    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const inside = 1 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r; // 1 en el centro, 0 en el borde
        if (inside <= 0) continue;
        const i = y * w + x;
        if (!holes[i] && inside / SOFT > limit[i]) {
          holes[i] = 1;
          if (!under[i]) opened++;
        }
      }
    }
    return { x0, y0, x1, y1 };
  };

  /** Rasca de la última posición a (px, py): el centro de la moneda, en píxeles de pantalla */
  const scratch = (px: number, py: number) => {
    fit();
    const box = canvas.getBoundingClientRect();
    const k = box.width / (size.w * size.cell) || 1;
    const to = { x: (px - box.left) / (k * size.cell), y: (py - box.top) / (k * size.cell) };
    const r = (coinSize() / 2) * REACH / size.cell;
    const before = opened;
    const from = last ?? to;
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / (r * STEP)));
    let dirty = { x0: size.w, y0: size.h, x1: 0, y1: 0 };

    for (let s = 1; s <= steps; s++) {
      const b = stamp(from.x + ((to.x - from.x) * s) / steps, from.y + ((to.y - from.y) * s) / steps, r);
      dirty = { x0: Math.min(dirty.x0, b.x0), y0: Math.min(dirty.y0, b.y0), x1: Math.max(dirty.x1, b.x1), y1: Math.max(dirty.y1, b.y1) };
    }
    last = to;
    if (dirty.x1 > dirty.x0) cover.redraw(dirty.x0, dirty.y0, dirty.x1, dirty.y1);

    // virutas solo si ha quitado algo
    if (opened > before) {
      const host = device.getBoundingClientRect();
      spray(px - host.left, py - host.top, coinSize() / 2, to.x - from.x, to.y - from.y);
    }

    const now = performance.now();
    if (now - lastSound > SOUND_GAP) {
      lastSound = now;
      sfx.scratch();
    }
    if (opened / reachable >= REVEAL) {
      sfx.reveal();
      onScratched?.();
      void coat.clear(800);
    }
  };

  // ── Puntero ──

  /** Dónde va el centro de la moneda: en el puntero; con el dedo, un poco por encima, para que se vea */
  const spot = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY - (e.pointerType === 'mouse' ? 0 : coinSize() * 0.6) });

  /** La moneda sigue al puntero y se ladea hacia donde va */
  const moveCoin = (e: PointerEvent) => {
    const size = coinSize();
    if (size !== minted) {
      minted = size;
      face = mintCoin(shot, size, dotSize());
      cursor.replaceChildren(face);
    }
    const box = device.getBoundingClientRect();
    const at = spot(e);
    const x = Math.round(at.x - box.left - size / 2);
    const y = Math.round(at.y - box.top - size / 2);
    cursor.style.transform = `translate(${x}px, ${y}px)`;
    cursor.hidden = false;

    if (calm() || !face) return;
    face.style.rotate = `${clamp((e.clientX - lastX) * LEAN.per, -LEAN.max, LEAN.max)}deg`;
    lastX = e.clientX;
    clearTimeout(straighten);
    straighten = window.setTimeout(() => face && (face.style.rotate = '0deg'), LEAN.back);
  };

  /** Se acaba el trazo */
  const release = () => {
    last = null;
  };

  const hide = () => {
    cursor.hidden = true;
    release();
  };

  canvas.addEventListener('pointerenter', (e) => {
    lastX = e.clientX;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!armed) return;
    moveCoin(e);
    for (const c of e.getCoalescedEvents?.() ?? [e]) {
      const at = spot(c);
      scratch(at.x, at.y);
    }
  });
  canvas.addEventListener('pointerleave', hide);
  canvas.addEventListener('pointerdown', (e) => {
    last = null;
    if (!armed) return;
    lastX = e.clientX;
    moveCoin(e);
    const at = spot(e);
    scratch(at.x, at.y);
  });
  canvas.addEventListener('pointerup', (e) => (e.pointerType === 'mouse' ? release() : hide()));
  canvas.addEventListener('pointercancel', hide);

  // ── Estado ──

  const live = (on: boolean) => {
    armed = on;
    shot.dataset.coat = on ? 'on' : 'off';
    canvas.classList.toggle('live', on);
    hide();
  };

  const coat: Coat = {
    get on() {
      return armed;
    },
    async clear(ms = 0) {
      if (!armed) return false;
      live(false);
      if (ms <= 0) {
        cover.set(1);
        return true;
      }
      return cover.to(1, calm() ? 450 : ms);
    },
    arm() {
      fit();
      cover.holes.fill(0);
      opened = 0;
      cover.set(0);
      live(true);
    },
  };

  return coat;
}
