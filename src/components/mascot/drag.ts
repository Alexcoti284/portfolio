// Arrastrarla, como un Mii: dentro de un área pequeña y sin estirarse. Cuelga de la cabeza, se balancea como un
// péndulo con los brazos tiesos y tiene inercia (al soltarla se pasa de su sitio y rebota). Agitarla avisa (404).

import { sfx } from '../../lib/sound';
import { damp, lerp } from '../../lib/math';
import { mixArm, type Arm } from './motion';

// hasta dónde se deja llevar: un óvalo alrededor de su sitio, en unidades del muñeco (así va con su tamaño)
const AREA = { x: 0.75, y: 0.52 };
// muelles (k = fuerza, c = freno): cogida sigue a la mano con un pelín de retraso; suelta, rebota
const SPRING = { held: { k: 260, c: 16 }, free: { k: 120, c: 3.6 } };
// péndulo: g = gravedad · damp = lo que tarda en pararse · len = largo (más = se balancea menos) · max = ángulo (rad)
const PEND = { g: 30, damp: 2, len: 3.6, max: 0.7 };

type ShakeCb = (dx: number, dy: number) => void;

interface Hooks {
  reduced: boolean;
  /** px de pantalla por unidad del muñeco */
  unit: () => number;
  /** la han agitado: se asusta */
  onStartle: () => void;
}

export function createDrag(hit: HTMLElement, { reduced, unit, onStartle }: Hooks) {
  // en px: posición y velocidad, a dónde la lleva la mano (tx, ty), dónde se cogió (bx, by; sx, sy = el puntero)
  const d = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, bx: 0, by: 0, sx: 0, sy: 0, on: false, moved: false };
  // el camino de la mano en el último medio segundo (mucho camino y poco desplazamiento = adelante y atrás)
  const shake = { pts: [] as { t: number; x: number; y: number }[], last: 0, cb: null as ShakeCb | null };
  const pend = { a: 0, v: 0 }; // ángulo y velocidad
  let grab = 0; // 0 → 1 mientras la tienes cogida
  let open = 0; // 0 → 1: el círculo de tecnologías se abre por arriba

  const area = () => ({ x: AREA.x * unit(), y: AREA.y * unit() });

  // ── Puntero ──

  const trackShake = (e: PointerEvent) => {
    const now = performance.now(), pts = shake.pts;
    pts.push({ t: now, x: e.clientX, y: e.clientY });
    while (pts.length && now - pts[0].t > 500) pts.shift();

    let path = 0;
    for (let i = 1; i < pts.length; i++) path += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    const net = pts.length ? Math.hypot(pts[pts.length - 1].x - pts[0].x, pts[pts.length - 1].y - pts[0].y) : 0;
    if (!(path > 520 && path > 2.4 * net && now - shake.last > 1200)) return;

    const a = pts[Math.max(0, pts.length - 3)]; // hacia dónde iba la mano justo ahora
    shake.last = now;
    pts.length = 0;
    onStartle();
    sfx.surprise();
    shake.cb?.(e.clientX - a.x, e.clientY - a.y);
  };

  const down = (e: PointerEvent) => {
    shake.pts.length = 0;
    // si la coges mientras aún rebota, sigue desde donde está (se deshace el freno del borde)
    const A = area();
    const r = Math.min(0.95, Math.hypot(d.x / A.x, d.y / A.y)), k = r > 0 ? Math.atanh(r) / r : 1;
    Object.assign(d, { on: true, moved: false, sx: e.clientX, sy: e.clientY, bx: d.x * k, by: d.y * k, tx: d.x, ty: d.y });
    hit.setPointerCapture(e.pointerId);
  };

  const move = (e: PointerEvent) => {
    if (!d.on) return;
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    if (Math.hypot(dx, dy) > 4) d.moved = true;
    if (shake.cb) trackShake(e);

    // va hacia la mano, pero frenando al llegar al borde del óvalo
    const A = area(), x = d.bx + dx, y = d.by + dy;
    const r = Math.hypot(x / A.x, y / A.y), k = r > 0 ? Math.tanh(r) / r : 1;
    d.tx = x * k;
    d.ty = y * k;
  };

  const up = () => {
    if (!d.on) return;
    d.on = false;
    if (!d.moved) return;
    sfx.boing();
    // sale con la velocidad que llevaba, con un tope para que no salga volando
    const A = area(), w = Math.sqrt(SPRING.free.k);
    d.vx = Math.max(-w * A.x, Math.min(w * A.x, d.vx));
    d.vy = Math.max(-w * A.y, Math.min(w * A.y, d.vy));
  };

  // ── Cada fotograma ──

  const step = (dt: number) => {
    // en pasos cortos: igual a cualquier fps
    const sub = Math.ceil(dt * 240), hs = dt / Math.max(1, sub);
    for (let i = 0; i < sub; i++) {
      const s = d.on ? SPRING.held : SPRING.free;
      const c = reduced && !d.on ? 2 * Math.sqrt(s.k) : s.c; // en calma vuelve sin rebotes
      const ax = -s.k * (d.x - (d.on ? d.tx : 0)) - c * d.vx;
      const ay = -s.k * (d.y - (d.on ? d.ty : 0)) - c * d.vy;
      d.vx += ax * hs;
      d.vy += ay * hs;
      d.x += d.vx * hs;
      d.y += d.vy * hs;

      // péndulo: la gravedad lo endereza; al acelerar, el cuerpo se queda atrás
      if (reduced) {
        pend.a = pend.v = 0;
        continue;
      }
      pend.v += (-PEND.g * Math.sin(pend.a) - PEND.damp * pend.v - (ax / (PEND.len * unit())) * Math.cos(pend.a)) * hs;
      pend.a += pend.v * hs;
      if (Math.abs(pend.a) > PEND.max) {
        pend.a = Math.sign(pend.a) * PEND.max;
        pend.v = 0;
      }
    }
    if (!d.on && Math.abs(d.x) + Math.abs(d.y) < 0.05 && Math.abs(d.vx) + Math.abs(d.vy) < 1) d.x = d.y = d.vx = d.vy = 0;

    const away = Math.abs(d.x) + Math.abs(d.y);
    grab = lerp(grab, d.on && d.moved ? 1 : 0, damp(dt, d.on ? 14 : 4));
    // el círculo se abre mientras la mueves y no se cierra hasta que ha vuelto a su sitio
    open = lerp(open, (d.on && d.moved) || away > 3 ? 1 : 0, damp(dt, d.on ? 12 : 5));
    hit.classList.toggle('held', grab > 0.02 || open > 0.02 || away > 1);
  };

  /** Cogida, los brazos van tiesos y abiertos hacia arriba. Devuelve null si no toca */
  const stiffArms = (R: Arm, L: Arm, t: number) => {
    if (!(grab > 0.01) || reduced) return null;
    // al moverla se quedan un poco atrás y tiemblan apenas
    const u = unit();
    const lx = Math.max(-0.5, Math.min(0.5, d.vx / u / 10)), ly = Math.max(-0.4, Math.min(0.4, d.vy / u / 10));
    const stiff = (ph: number): Arm => ({ x: -0.1, y: 0, z: 2.05 + ly + Math.sin(t * 16 + ph) * 0.05, ex: 0, ez: 0 });
    const aR = stiff(0), aL = stiff(1.3);
    aR.z -= lx;
    aL.z += lx;
    return { R: mixArm(R, aR, grab), L: mixArm(L, aL, grab) };
  };

  return {
    down,
    move,
    up,
    step,
    stiffArms,
    onShake(cb: ShakeCb | null) { shake.cb = cb; },
    /** true si el clic que llega es el final de un arrastre */
    consumeMoved() {
      const moved = d.moved;
      d.moved = false;
      return moved;
    },
    get x() { return d.x; },
    get y() { return d.y; },
    get on() { return d.on; },
    /** cogida y movida */
    get dragging() { return d.on && d.moved; },
    /** inclinación del péndulo */
    get angle() { return pend.a; },
    get open() { return open; },
  };
}
