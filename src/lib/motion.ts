// ─────────────────────────────────────────────────────────────
//  "Reducir movimiento". Si el sistema lo pide (prefers-reduced-motion; en Windows, Accesibilidad → Efectos
//  visuales → "Efectos de animación" desactivado), la web va en modo CALMA: reduce, no quita. Fuera lo grande
//  (caminar, el vuelo de las cartas, los rebotes, los textos que suben) y se queda lo suave (respirar, parpadear,
//  mirar, los fundidos, los bocadillos que se escriben, el relleno de "Sobre mí").
//  El visitante puede pedir la web completa desde el saludo del inicio; se recuerda en este navegador
//  (localStorage MOTION_KEY). Layout.astro pone html.calm antes de pintar: en CSS, .calm; en TS, calm().
// ─────────────────────────────────────────────────────────────
export const MOTION_KEY = 'alex-motion';

/** El sistema pide reducir movimiento (aunque el visitante haya pedido la web completa) */
export const systemReduced = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Modo calma: el sistema lo pide y el visitante no ha pedido la web completa */
export const calm = () => typeof document !== 'undefined' && document.documentElement.classList.contains('calm');

/** Web completa (true) o vuelta a la calma (false): se guarda y se recarga la página */
export function setFullMotion(on: boolean) {
  try {
    if (on) localStorage.setItem(MOTION_KEY, 'on');
    else localStorage.removeItem(MOTION_KEY);
  } catch { /* sin almacenamiento: no se puede recordar */ }
  location.reload();
}
