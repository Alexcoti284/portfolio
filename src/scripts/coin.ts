// La moneda con la que se rasca: dibujada punto a punto en 1 bit, como el resto, con el canto estriado, el reborde y
// las iniciales en relieve. scratch.ts la mueve como si fuera el cursor.
import { bayerAt, colorOf } from './dither';

const TEETH = 44; // estrías del canto
const INITIALS = 'AC';

/** Las iniciales como máscara de n × n puntos (true = letra) */
function initials(n: number, family: string) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const t = canvas.getContext('2d', { willReadFrequently: true })!;
  t.font = `800 ${Math.round(n * 0.4)}px ${family}`;
  t.textAlign = 'center';
  t.textBaseline = 'middle';
  t.fillText(INITIALS, n / 2, n * 0.52);
  const alpha = t.getImageData(0, 0, n, n).data;
  return (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && alpha[(y * n + x) * 4 + 3] > 110;
}

/** Una moneda de `size` px de diámetro con puntos de `cell` px. La luz le llega de arriba a la izquierda */
export function mintCoin(host: HTMLElement, size: number, cell: number) {
  const n = Math.round(size / cell);
  const ink = colorOf(host, '--ink-dark');
  const paper = colorOf(host, '--paper');
  const letter = initials(n, getComputedStyle(host).getPropertyValue('--display').trim());

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  canvas.style.width = canvas.style.height = `${n * cell}px`;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(n, n);
  const pixels = new Uint32Array(image.data.buffer);

  const r = n / 2;
  const outline = 1 - 1.3 / r;

  for (let y = 0, i = 0; y < n; y++) {
    for (let x = 0; x < n; x++, i++) {
      const dx = (x + 0.5 - r) / r;
      const dy = (y + 0.5 - r) / r;
      const d = Math.hypot(dx, dy);
      if (d > 1) continue; // fuera: transparente

      const lit = d ? -(dx + dy) / (d * Math.SQRT2) : 0; // 1 = mirando a la luz, -1 = en sombra
      let tone: number; // 0 = tinta, 1 = papel

      if (d > outline) tone = 0;
      else if (d > 0.82) tone = Math.floor((Math.atan2(dy, dx) / (Math.PI * 2) + 0.5) * TEETH) % 2 ? 0.8 : 0.22;
      else if (d > 0.73) tone = 0.72 + 0.34 * lit; // reborde
      else if (d > 0.66) tone = 0.5 - 0.42 * lit; // surco: la luz, al revés
      else {
        const shine = Math.exp(-((dx + dy * 0.6 + 0.3) ** 2) / 0.015);
        tone = 0.68 - 0.2 * (dx + dy) + 0.4 * shine;
        if (letter(x, y)) tone = 0.06;
        else if (letter(x + 1, y + 1)) tone = 1; // el canto de la letra que coge la luz
      }

      pixels[i] = tone > bayerAt(x, y) ? paper : ink;
    }
  }

  ctx.putImageData(image, 0, 0);
  return canvas;
}
