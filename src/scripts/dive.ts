// ─────────────────────────────────────────────────────────────
//  El agua entre el contacto y el laguito (v3, la zona personal):
//  · dive(): el corcho escondido del contacto. ¡Pican! (el corcho se hunde), la
//    mascota se pone las gafas de buceo y se tira (evento 'guide-move' → 'dive'),
//    "¡chof!": salpica y el agua sube desde abajo con olas. Cuando tapa la
//    pantalla, pasa a la página del laguito (allí ya solo está su mano, con la caña).
//  · arrive(): ya en el laguito, el agua que tapaba la pantalla baja (como al salir
//    a la superficie: primero se ve el cielo, luego los árboles), se aclara y se
//    queda en el laguito, donde se deshace en puntos la última (Alex: pasar del agua
//    al laguito blanco de golpe era un cambio demasiado brusco).
//  · drain(): de vuelta en el contacto ("Volver al portfolio"), el agua baja.
//  Lo pinta un lienzo encima de todo con los colores del agua (global.css → --river-*)
//  y dithering de Bayer, con puntos de 2 px (1 px en móvil), como la mascota.
//  Layout.astro tapa la pantalla desde el primer pintado (html.water) para que no
//  se vea ni un fotograma sin agua; el aviso va en sessionStorage (alex-water).
//  En modo calma: solo fundidos, sin olas ni salto.
// ─────────────────────────────────────────────────────────────
import { sfx } from '../lib/sound';
import { calm } from '../lib/motion';

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const root = document.documentElement;

/** Un color de global.css en el formato del lienzo (RGBA en un entero, como lo guarda el navegador) */
function rgba(name: string, fallback: string) {
  const hex = (getComputedStyle(root).getPropertyValue(name).trim() || fallback).replace('#', '');
  const n = parseInt(hex.length === 3 ? hex.replace(/./g, '$&$&') : hex, 16);
  return (255 << 24) | ((n & 0xff) << 16) | (n & 0xff00) | ((n >> 16) & 0xff);
}

type Drop = { x: number; y: number; vx: number; vy: number };
/** El laguito en la pantalla (px): el centro y los radios */
export type Pond = { cx: number; cy: number; rx: number; ry: number };

/** El lienzo del agua, encima de todo (no deja hacer clic mientras está) */
function water() {
  const PIX = matchMedia('(max-width: 720px)').matches ? 1 : 2;
  const c = document.createElement('canvas');
  c.className = 'water-fx';
  c.setAttribute('aria-hidden', 'true');
  Object.assign(c.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', zIndex: '200', imageRendering: 'pixelated' });
  const w = Math.ceil(innerWidth / PIX), h = Math.ceil(innerHeight / PIX);
  c.width = w; c.height = h;
  document.body.append(c);
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, h), buf = new Uint32Array(img.data.buffer);
  const light = rgba('--river-light', '#2fb5b0'), deep = rgba('--river-deep', '#1b4f9a'), foam = rgba('--paper', '#fbfaf7');
  const noise = new Float32Array(w * h).map(() => Math.random()); // para deshacerse en puntos al azar
  return {
    c,
    /** level: hasta dónde llega el agua (0 = nada · 1 = toda la pantalla; con algo más, las olas no asoman) ·
     *  t = segundos (las olas se mueven) · gone: 0 → 1, se deshace en puntos · drops: salpicaduras (px de pantalla) ·
     *  settle: llegando al laguito (k: 0 → 1, lo que se aclara; pond: el laguito, donde se deshace lo último) */
    draw(level: number, t: number, gone = 0, drops: Drop[] = [], settle?: { k: number; pond: Pond }) {
      buf.fill(0);
      const amp = 9 / PIX;
      const lift = settle ? settle.k * 0.45 : 0, P = settle?.pond;
      for (let x = 0; x < w; x++) {
        const ys = h * (1 - level) + amp * (Math.sin(x * 0.045 * PIX + t * 7) * 0.6 + Math.sin(x * 0.11 * PIX - t * 5) * 0.4);
        const qx = P ? (x * PIX - P.cx) / P.rx : 0;
        for (let y = Math.max(0, Math.floor(ys)); y < h; y++) {
          const i = y * w + x;
          if (gone > 0) {
            // fuera del laguito se va antes; dentro, lo último
            let g = gone;
            if (P) { const qy = (y * PIX - P.cy) / P.ry; g = qx * qx + qy * qy < 1 ? gone * gone : Math.min(1, gone * 1.8); }
            if (noise[i] < g) continue;
          }
          const d = y - ys;
          if (d < 2.5 / PIX + 0.5) { buf[i] = foam; continue; } // la espuma de la ola
          const v = (1 - d / (h * 0.95)) * 0.8 + lift; // más luz cerca de la superficie (y al llegar, toda más clara)
          const th = BAYER[(y & 3) * 4 + (x & 3)];
          buf[i] = settle && v > th + 0.75 ? foam : v > th ? light : deep;
        }
      }
      for (const p of drops) { // gotas: cuadraditos de espuma
        const x = Math.round(p.x / PIX), y = Math.round(p.y / PIX), s = PIX > 1 ? 2 : 3;
        for (let j = 0; j < s; j++) for (let k = 0; k < s; k++) {
          const xx = x + k, yy = y + j;
          if (xx >= 0 && xx < w && yy >= 0 && yy < h) buf[yy * w + xx] = foam;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
  };
}

const ease = (k: number) => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c); };
let busy = false;

/** El corcho: se hunde, la mascota se tira al agua, sube el agua y pasa al laguito (href) */
export function dive(href: string, hook: HTMLElement) {
  if (busy) return;
  busy = true;
  const reduced = calm();
  hook.classList.add('pulled');
  sfx.bite();
  const go = () => { try { sessionStorage.setItem('alex-water', 'dive'); } catch { /* sin almacenamiento */ } location.href = href; };
  const o = water();
  // si vuelves con "atrás" y el navegador guardaba la página tal cual: fuera el agua y el corcho vuelve a su sitio
  addEventListener('pageshow', (e) => { if (e.persisted) { o.c.remove(); hook.classList.remove('pulled'); busy = false; } }, { once: true });
  if (reduced) { // calma: el agua aparece con un fundido
    o.draw(1.2, 0);
    o.c.style.opacity = '0';
    o.c.style.transition = 'opacity .45s ease';
    requestAnimationFrame(() => requestAnimationFrame(() => { o.c.style.opacity = '1'; }));
    setTimeout(go, 500);
    return;
  }
  dispatchEvent(new CustomEvent('guide-move', { detail: 'dive' }));
  const fig = document.querySelector('.g-figure')?.getBoundingClientRect();
  const sx = fig?.width ? fig.left + fig.width / 2 : innerWidth * 0.75;
  const drops: Drop[] = [];
  let splashed = false;
  const t0 = performance.now();
  let last = t0;
  const frame = (now: number) => {
    const s = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (s > 0.88 && !splashed) { // ¡chof! justo cuando la mascota se mete por debajo de la pantalla
      splashed = true;
      sfx.splash();
      for (let i = 0; i < 34; i++) drops.push({ x: sx + (Math.random() - 0.5) * 90, y: innerHeight, vx: (Math.random() - 0.5) * 420, vy: -(380 + Math.random() * 520) });
    }
    for (const p of drops) { p.vy += 1700 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    o.draw(ease((s - 0.8) / 0.8) * 1.18, s, 0, drops);
    if (s > 1.65) { go(); return; }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** Ya en el laguito: el agua que tapaba la pantalla (html.water) se deshace en puntos */
/** Lo que tarda el agua en bajar hasta el laguito y en deshacerse allí */
const ARRIVE = { down: 1.15, gone: 0.75 };
/** pond: dónde está el laguito en la pantalla (cuando ya se sabe; si no, más o menos) */
export function arrive(pond?: () => Pond | null) {
  const o = water();
  o.draw(1.2, 0);
  root.classList.remove('water');
  if (calm()) {
    o.c.style.transition = 'opacity .8s ease';
    requestAnimationFrame(() => requestAnimationFrame(() => { o.c.style.opacity = '0'; }));
    setTimeout(() => o.c.remove(), 900);
    return;
  }
  const t0 = performance.now();
  const guess = (): Pond => ({ cx: innerWidth / 2, cy: innerHeight * 0.6, rx: innerWidth * 0.36, ry: innerHeight * 0.22 });
  let at = guess();
  const frame = (now: number) => {
    const s = (now - t0) / 1000;
    // el laguito (en cuanto el juego lo sabe; si cambia, el agua va hacia él poco a poco)
    const p = pond?.() ?? null;
    if (p) for (const k of ['cx', 'cy', 'rx', 'ry'] as const) at[k] += (p[k] - at[k]) * 0.25;
    const k = ease(s / ARRIVE.down);
    const to = 1 - (at.cy - at.ry * 0.55) / innerHeight; // la superficie acaba un poco por dentro del borde de arriba del laguito
    const gone = Math.min(1, Math.max(0, (s - ARRIVE.down * 0.7) / ARRIVE.gone));
    o.draw(1.2 + (to - 1.2) * k, s, ease(gone), [], { k, pond: at });
    if (gone >= 1) { o.c.remove(); return; }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** De vuelta en el contacto: el agua que tapaba la pantalla baja y se va por abajo */
export function drain() {
  const o = water();
  o.draw(1.2, 0);
  root.classList.remove('water');
  if (calm()) {
    o.c.style.transition = 'opacity .5s ease';
    requestAnimationFrame(() => requestAnimationFrame(() => { o.c.style.opacity = '0'; }));
    setTimeout(() => o.c.remove(), 600);
    return;
  }
  const t0 = performance.now();
  const frame = (now: number) => {
    const s = (now - t0) / 1000;
    o.draw(1.2 * (1 - ease(s / 1.0)), s);
    if (s > 1.05) { o.c.remove(); return; }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
