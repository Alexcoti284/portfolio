// ─────────────────────────────────────────────────────────────
//  "Reducir movimiento". Si el sistema lo pide (prefers-reduced-motion; en Windows, Accesibilidad → Efectos
//  visuales → "Efectos de animación" desactivado), la web va en modo CALMA: reduce, no quita. Fuera lo grande
//  (caminar, el vuelo de las cartas, los rebotes, los textos que suben) y se queda lo suave (respirar, parpadear,
//  mirar, los fundidos, los bocadillos que se escriben, el relleno de "Sobre mí").
//  En el inicio, junto al botón de sonido, una píldora pequeña ofrece activar las animaciones (SoundToggle.tsx).
//  Se recuerda solo para esta web y en este navegador (localStorage MOTION_KEY); no toca nada del sistema.
//  Layout.astro pone html.calm antes de pintar: en CSS, .calm; en TS, calm().
// ─────────────────────────────────────────────────────────────
export const MOTION_KEY = 'alex-motion';

/** Modo calma: el sistema pide reducir movimiento y el visitante no ha activado las animaciones */
export const calm = () => typeof document !== 'undefined' && document.documentElement.classList.contains('calm');

/** Activa las animaciones en esta web (se guarda y se recarga la página) */
export function enableMotion() {
  try { localStorage.setItem(MOTION_KEY, 'on'); } catch { return; /* sin almacenamiento no se puede recordar */ }
  location.reload();
}
