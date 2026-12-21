// Que todo quepa en su pantalla: nada se corta.
import { NARROW } from '../lib/screen';

/** Cuadrados más altos que la pantalla (p. ej. en móvil): se pegan por abajo en vez de por arriba */
export function fitStages() {
  const stages = [...document.querySelectorAll<HTMLElement>('.stage')];
  const fit = () =>
    stages.forEach((st) => st.style.setProperty('--stick', `${Math.min(0, innerHeight - st.offsetHeight)}px`));

  new ResizeObserver(fit).observe(document.body);
  addEventListener('resize', fit);
  fit();
}

// límites al agrandar las tarjetas: con menos de GROW_W de ancho, "Raspberry Pi" salta de línea
const GROW_MAX = 1.6;
const GROW_W = 1550;
const SHRINK_MIN = 0.45;

/** Lo que no cabe en su cuadrado se encoge ([data-fit]; en móvil o en una ventana baja); en escritorio, en pantallas
 *  muy grandes, las tarjetas crecen para llenar el hueco bajo el título ([data-grow]) */
export function fitContent() {
  const fitted = [...document.querySelectorAll<HTMLElement>('[data-fit]')];
  const narrow = matchMedia(NARROW);

  // la pantalla más pequeña (con las barras del navegador)
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:100svh;visibility:hidden;pointer-events:none';
  document.body.append(probe);

  const stageOf = (el: HTMLElement) => el.closest<HTMLElement>('.stage') ?? el.parentElement!;

  const shrink = () =>
    fitted.forEach((el) => {
      el.style.zoom = '';
      const cs = getComputedStyle(stageOf(el));
      const room = probe.offsetHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      if (el.offsetHeight <= room) return;

      // lo que depende de su ancho (las portadas) cambia de alto al encoger: se mide y se corrige
      let z = Math.max(SHRINK_MIN, room / el.offsetHeight);
      for (let i = 0; i < 4; i++) {
        el.style.zoom = z.toFixed(3);
        const h = el.getBoundingClientRect().height;
        if (h <= room + 1 || z <= SHRINK_MIN) break;
        z = Math.max(SHRINK_MIN, (z * room) / h);
      }
    });

  const grow = () =>
    document.querySelectorAll<HTMLElement>('[data-grow]').forEach((el) => {
      if (narrow.matches || el.closest<HTMLElement>('[data-fit]')?.style.zoom) return;
      const st = stageOf(el);
      const top = el.getBoundingClientRect().top - st.getBoundingClientRect().top;
      const room = probe.offsetHeight - parseFloat(getComputedStyle(st).paddingBottom) - top;

      let z = Math.min(GROW_MAX, room / el.offsetHeight, el.offsetWidth / GROW_W);
      // al crecer algún texto puede saltar de línea: se mide y se corrige
      for (let i = 0; i < 4 && z > 1.02; i++) {
        el.style.zoom = z.toFixed(3);
        const h = el.getBoundingClientRect().height;
        if (h <= room + 1) return;
        z *= room / h;
      }
      el.style.zoom = '';
    });

  // se mide siempre sin zoom (lo de crecer también se quita antes de encoger)
  const all = () => {
    document.querySelectorAll<HTMLElement>('[data-grow]').forEach((el) => (el.style.zoom = ''));
    shrink();
    grow();
  };
  addEventListener('resize', all);
  document.fonts?.ready.then(all);
  all();
}
