// "Reducir movimiento" (modo CALMA): si el sistema lo pide, la web reduce las animaciones grandes y deja las suaves.
// Layout.astro pone html.calm antes de pintar: en CSS se usa .calm y en TypeScript, calm().
// El visitante puede activar la versión completa desde el inicio (SoundToggle.tsx); solo vale para esta web.

export const MOTION_KEY = 'alex-motion';

/** El sistema pide reducir movimiento y el visitante no ha activado las animaciones */
export const calm = () => typeof document !== 'undefined' && document.documentElement.classList.contains('calm');

/** Activa las animaciones en esta web: se guarda y se recarga la página */
export function enableMotion() {
  try {
    localStorage.setItem(MOTION_KEY, 'on');
  } catch {
    return; // sin almacenamiento no se puede recordar
  }
  location.reload();
}
