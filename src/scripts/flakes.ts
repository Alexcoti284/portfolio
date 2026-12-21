// Las virutas que saltan al rascar: cuadraditos de la lámina que salen del canto de la moneda, caen y desaparecen.
// Sus colores, en global.css (.flake). En calma (lib/motion.ts) no saltan.
import { calm } from '../lib/motion';

const EVERY = 30; // ms entre un puñado y el siguiente
const MANY = 3; // virutas por puñado, una de cada tono
const ALIVE = 90; // como mucho, a la vez
const TONES = ['', 'dark', 'light'];

export function flakeSpray(host: HTMLElement, dot: number) {
  let alive = 0;
  let last = 0;

  /** Salta un puñado desde el canto de la moneda (centro x, y y radio r, en px de `host`), por detrás del trazo
   *  (dx, dy) */
  return (x: number, y: number, r: number, dx: number, dy: number) => {
    const now = performance.now();
    if (calm() || now - last < EVERY) return;
    last = now;
    const behind = dx || dy ? Math.atan2(-dy, -dx) : Math.PI / 2;

    for (let i = 0; i < MANY && alive < ALIVE; i++) {
      const angle = behind + (Math.random() - 0.5) * 2.4;
      const size = dot * (Math.random() < 0.35 ? 3 : 2);
      const flake = document.createElement('i');
      flake.className = `flake ${TONES[i % TONES.length]}`;
      flake.style.left = `${Math.round(x + Math.cos(angle) * r - size / 2)}px`;
      flake.style.top = `${Math.round(y + Math.sin(angle) * r - size / 2)}px`;
      flake.style.width = flake.style.height = `${size}px`;
      host.append(flake);
      alive++;

      // un saltito hacia fuera y caída
      const out = 10 + Math.random() * 22;
      const ox = Math.cos(angle) * out;
      const oy = Math.sin(angle) * out;
      const fall = flake.animate(
        [
          { translate: '0 0', opacity: 1 },
          { translate: `${ox}px ${oy - 8}px`, opacity: 1, offset: 0.35 },
          { translate: `${ox * 1.4}px ${oy + 36 + Math.random() * 40}px`, opacity: 0 },
        ],
        { duration: 450 + Math.random() * 350, easing: 'cubic-bezier(0.3, 0.1, 0.7, 1)' },
      );
      fall.onfinish = () => {
        flake.remove();
        alive--;
      };
    }
  };
}
