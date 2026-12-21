// En móvil la mascota del inicio, el contacto y la 404 es grande (SIZE_NARROW), pero nunca tapa el contenido: crece
// hasta donde deja el último elemento marcado con data-clear de su sección, dejando sitio para su bocadillo.
// data-clear="rise" avisa de que el bocadillo es del recorrido y sube mientras está en su sitio (RISE).

import { RISE } from './bubbleLife';

const BUBBLE = 76;    // el bocadillo (hasta 3 líneas) y un poco de aire entre él y lo de arriba
const GAP = 16;       // entre el bocadillo y la cabeza (Guide.css)
const REACH = 1.0212; // hasta dónde sube el bocadillo desde el borde de abajo, en anchos de figura (1,38 × 0,74)
export const MIN_SCALE = 0.8;

/** Escala máxima (veces --guide-w) de cada sección con data-clear. Solo vale en móvil: fuera de él, vacío */
export function roomFor(ids: string[]) {
  const room = new Map<string, number>();

  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;width:var(--guide-w)';
  document.body.append(probe);
  const unit = probe.getBoundingClientRect().width;
  probe.remove();
  if (!unit) return room;

  for (const id of ids) {
    const clear = document.querySelector<HTMLElement>(`#${id} [data-clear]`);
    const stage = clear?.closest('.stage');
    if (!clear || !stage) continue;

    const bottom = clear.getBoundingClientRect().bottom - stage.getBoundingClientRect().top;
    const lift = clear.dataset.clear === 'rise' ? RISE : 0;
    const width = (innerHeight - bottom - GAP - BUBBLE - lift) / REACH;
    room.set(id, Math.max(MIN_SCALE, width / unit));
  }

  return room;
}
