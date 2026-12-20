// Encuadre: qué parte del muñeco cabe en la figura, y el recorte en círculo de la sección de tecnologías.

import type * as THREE from 'three';
import { clamp01, easeIO, lerp } from '../../lib/math';
import { HEAD_Y } from './model';

// de abajo a arriba, en unidades del muñeco: medio cuerpo, o cabeza y hombros (en el círculo)
// (BODY va a juego con el alto de la figura, --fh en Guide.css: 1.38 × el ancho)
const BODY = [HEAD_Y - 2.85, HEAD_Y + 1.4];
const HEAD = [HEAD_Y - 2.25, HEAD_Y + 1.7];

/** v = 0 cuerpo entero → 1 cabeza y hombros */
export function frameBounds(v: number) {
  const bottom = lerp(BODY[0], HEAD[0], v);
  return { bottom, span: lerp(BODY[1], HEAD[1], v) - bottom };
}

/** De un punto del mundo a la pantalla (px). `r` = el rectángulo del lienzo. Proyecta `p`, que queda modificado */
export function toScreen(p: THREE.Vector3, camera: THREE.Camera, r: DOMRect) {
  p.project(camera);
  return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
}

/** El recorte de la figura. El círculo solo se cierra al final de la transición (el último 20 %). Mientras la
 *  mueves (open) se abre por arriba y por los lados: la cabeza y los brazos pueden salirse un poco */
export function circleClip(frame: number, open: number, figW: number, figH: number) {
  if (!figW || !figH) return 'none';
  const k = Math.min(1, (1 - frame) * 5);
  const R = (0.5 + k * k * 2.6) * Math.hypot(figW, figH) / Math.SQRT2; // como circle(): % de la diagonal / √2
  if (R > Math.hypot(1.45 * figW, 1.1 * figH)) return 'none'; // ya no corta nada
  if (open < 0.01) return `circle(${R.toFixed(1)}px at 50% 50%)`;

  const pts: string[] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2, s = Math.sin(a); // s < 0 = mitad de arriba
    const u = open * easeIO(clamp01((0.3 - s) / 0.5)); // 0 abajo → 1 desde un poco por debajo del centro
    pts.push(`${(figW / 2 + Math.cos(a) * R * (1 + 0.5 * u)).toFixed(1)}px ${(figH / 2 + s * R * (1 + 1.6 * u)).toFixed(1)}px`);
  }
  return `polygon(${pts.join(',')})`;
}
