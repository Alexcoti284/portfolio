// El dibujo de las cartas de la trayectoria (Path.astro), en HTML: la cara, con el emblema, y el dorso, que es
// el mismo que el de la carta 3D de la mano de la mascota (mascot/cardBack.ts). Diseño propio.
import type { StopKind } from '../i18n/content';
import { BACK, lattice } from './mascot/cardBack';
import { ROPA } from './mascot/look';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ── Palos (48 × 48) ──
// clases: f = relleno con borde · s = solo trazo · k = macizo en tinta

const ICONS: Record<StopKind, string> = {
  // formación: birrete (el tablero en rombo, la copa debajo y la borla colgando)
  study:
    `<path class="f" d="M13 23v8c0 3.2 5 6.2 11 6.2s11-3 11-6.2v-8"/>` +
    `<path class="f" d="M24 10.5 43.5 19.5 24 28.5 4.5 19.5Z"/>` +
    `<path class="s" d="M24 19.5 37.5 24v8.5"/><path class="k" d="M35.6 32.5h3.8l1 5.5h-5.8z"/><circle class="k" cx="24" cy="19.5" r="2"/>`,
  // trabajo: maletín (el asa, el cuerpo con la tapa y el cierre)
  work:
    `<path class="s" d="M18 14.5v-3.5a2.5 2.5 0 0 1 2.5-2.5h7a2.5 2.5 0 0 1 2.5 2.5v3.5"/>` +
    `<rect class="f" x="6" y="14.5" width="36" height="24.5" rx="4"/>` +
    `<path class="s" d="M6 25h36"/><rect class="k" x="20.5" y="21.5" width="7" height="7" rx="1.6"/>`,
  // lo que viene: destello
  next:
    `<path class="f" d="M24 7.5C25.4 18.4 29.6 22.6 40.5 24 29.6 25.4 25.4 29.6 24 40.5 22.6 29.6 18.4 25.4 7.5 24 18.4 22.6 22.6 18.4 24 7.5Z"/>` +
    `<path class="f" d="M38 5.5c.5 3.4 1.6 4.5 5 5-3.4.5-4.5 1.6-5 5-.5-3.4-1.6-4.5-5-5 3.4-.5 4.5-1.6 5-5Z"/>`,
};

/** El palo pequeño de las esquinas */
const suit = (kind: StopKind) => `<svg class="ico" viewBox="0 0 48 48" aria-hidden="true">${ICONS[kind]}</svg>`;

/** El emblema del centro: el palo con su sombra (un gris al 50 %, que con los puntos sale como un tablero) */
function emblem(kind: StopKind) {
  const shadow = ICONS[kind].replace(/class="(f|k)"/g, 'class="sh"').replace(/class="s"/g, 'class="sh-s"');
  return (
    `<svg class="ico" viewBox="0 0 48 48" aria-hidden="true">` +
    `<g transform="translate(24 24) scale(.66) translate(-24 -24)"><g transform="translate(2.6 2.6)">${shadow}</g>${ICONS[kind]}</g></svg>`
  );
}

// ── Cara y dorso ──

interface Stop {
  name: string;
  role: string;
  kind: StopKind;
}

/** La cara. Es igual en las dos capas: en la de puntos se ve el dibujo y en la de encima, los textos */
export function frontHTML(stop: Stop, num: string, label: string) {
  const index = `<b>${num}</b>${suit(stop.kind)}`;
  return (
    `<span class="idx">${index}</span><span class="idx flip">${index}</span>` +
    `<span class="tag">${esc(label)}</span>` +
    `<span class="emblem">${emblem(stop.kind)}</span>` +
    `<span class="body"><strong class="name">${esc(stop.name)}</strong><span class="role">${esc(stop.role)}</span></span>`
  );
}

// El dorso, en una carta de 100 de ancho
const W = 100;
const H = W * BACK.ratio;
const u = (v: number) => +(v * W).toFixed(2);
const LATTICE = lattice(W, H)
  .map(([a, b, c, d]) => `M${a.toFixed(1)} ${b.toFixed(1)}L${c.toFixed(1)} ${d.toFixed(1)}`)
  .join('');

/** El dorso; `k` distingue el recorte de cada carta */
export function backHTML(k: number, initials: string) {
  const m = u(BACK.m);
  const clip = `<clipPath id="cb-${k}"><rect x="${m}" y="${m}" width="${W - 2 * m}" height="${H - 2 * m}" rx="${u(BACK.rf)}"/></clipPath>`;
  const field =
    `<rect width="${W}" height="${H}" fill="${ROPA.dorso}"/>` +
    `<path d="${LATTICE}" fill="none" stroke="${ROPA.rombos}" stroke-width="${u(BACK.line)}"/>`;
  return (
    `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">` +
    `<defs>${clip}</defs>` +
    `<rect class="lt" width="${W}" height="${H}" rx="${u(BACK.r)}"/>` +
    `<g clip-path="url(#cb-${k})">${field}</g>` +
    `<circle class="lt" cx="${W / 2}" cy="${H / 2}" r="${u(BACK.seal + BACK.rim)}"/>` +
    `<circle class="dk-s" cx="${W / 2}" cy="${H / 2}" r="${u(BACK.seal)}" fill="none" stroke-width="${u(BACK.ring)}"/>` +
    `<text class="dk" x="${W / 2}" y="${H / 2 + 1}" text-anchor="middle" dominant-baseline="central" font-size="${u(BACK.font)}">${esc(initials)}</text></svg>`
  );
}
