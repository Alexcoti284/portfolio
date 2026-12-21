// "Todo mi trabajo": cada portada cambia según dónde esté en la pantalla, como en sebg.ch: a color por el centro y,
// hacia el borde de arriba y el de abajo, le salen píxeles en dos tonos (tinta suave y el color claro de su proyecto),
// cada una con su grano. Nunca se tapa. Su nombre y su etiqueta se atenúan con ella (--v).
import { smooth } from '../lib/math';
import { isNarrow } from '../lib/screen';
import { colorOf, ditherCover, mix, MONO, type Cover } from './dither';

// Cada portada con su grano (pedido por Alex: que no sean todas iguales). cell: lado del píxel en escritorio y en
// móvil (px) · edge: lo que ocupa el paso junto a cada borde de la pantalla (fracción del alto) · keep: lo que se
// sigue viendo a color justo en el borde
const GRAINS = [
  { cell: [6, 4], edge: 0.28, keep: 0.5 },
  { cell: [4, 3], edge: 0.22, keep: 0.53 },
  { cell: [5, 3], edge: 0.25, keep: 0.51 },
];
const LIGHT = 0.2; // tono claro: del color del proyecto (0) al papel (1)
const SOFTEN = 0.42; // tono oscuro: de la tinta (0) al color del proyecto (1)

/** Lo que está a `y` px del borde de arriba de la pantalla: 0 = en un borde · 1 = lejos de los dos */
const inside = (y: number, edge: number) => smooth(Math.min(y, innerHeight - y) / (innerHeight * edge));

/** Nivel de una cubierta: de `floor` (lo más pixelada que llega a estar) a 1 (a color) */
const level = (floor: number, k: number) => MONO + (1 - MONO) * (floor + (1 - floor) * k);

interface Card {
  el: HTMLElement;
  thumb: HTMLElement;
  grain: (typeof GRAINS)[number];
  cover?: Cover;
  top: number; // dónde está la portada (px desde arriba de la pantalla)
  key: string; // cómo se pintó por última vez (para no repintar lo que no ha cambiado)
}

export function work() {
  const section = document.querySelector<HTMLElement>('[data-work]');
  if (!section) return;

  // ── Las portadas ──

  const cards = [...section.querySelectorAll<HTMLElement>('[data-card]')].map((el, i) => {
    const thumb = el.querySelector<HTMLElement>('.thumb')!;
    const img = thumb.querySelector('img');
    const grain = GRAINS[i % GRAINS.length];
    const card: Card = { el, thumb, grain, top: -1e6, key: '' };
    if (!img) return card;

    // la portada lleva el tema de su proyecto: de él salen los tonos
    const bg = colorOf(thumb, '--bg');
    const tones: [number, number] = [mix(colorOf(thumb, '--ink-dark'), bg, SOFTEN), mix(bg, colorOf(thumb, '--paper'), LIGHT)];
    const cell = () => grain.cell[isNarrow() ? 1 : 0];
    const cover = ditherCover(thumb, { tint: '--bg', mono: () => img, tones, sweep: 0, cell, grain: i });
    cover.rows((y) => level(grain.keep, inside(card.top + y * cover.size.cell, grain.edge)));
    img.addEventListener('load', () => cover.refresh());
    card.cover = cover;
    return card;
  });

  // ── Seguir el scroll ──

  const update = () => {
    for (const c of cards) {
      const r = c.thumb.getBoundingClientRect();
      c.el.style.setProperty('--v', level(0, inside(r.bottom + 24, c.grain.edge)).toFixed(3));
      if (!c.cover) continue;

      const off = r.bottom <= 0 || r.top >= innerHeight;
      const whole = r.top >= c.grain.edge * innerHeight && r.bottom <= (1 - c.grain.edge) * innerHeight; // todo a color
      const key = off ? 'off' : whole ? 'whole' : String(Math.round(r.top));
      if (key === c.key) continue;
      c.key = key;
      c.top = r.top;
      c.cover.redraw();
    }
  };

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      update();
    });
  };

  const reset = () => {
    cards.forEach((c) => (c.key = ''));
    onScroll();
  };

  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', reset);
  new ResizeObserver(reset).observe(section);
  update();

  // ── Las imágenes, a punto antes de llegar ──

  const soon = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return;
      soon.disconnect();
      section.querySelectorAll('img').forEach((img) => (img.loading = 'eager'));
    },
    { rootMargin: '150% 0px 150% 0px' },
  );
  soon.observe(section);
}
