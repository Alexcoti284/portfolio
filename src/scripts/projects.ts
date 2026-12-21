// Las pantallas de proyecto (consola y pesca): al acercarse la sección se ven en blanco y negro con dithering, al
// llegar pasan a color y al irte vuelven. Dentro, con cada frase de la mascota, pasan de captura sin perder el color
// (pageTurn.ts). En la consola, la primera captura lleva encima la capa de rascar (scratch.ts).
import { ditherCover, MONO, type Cover } from './dither';
import { pageTurn } from './pageTurn';
import { scratchCoat, type Coat } from './scratch';

// ── Tiempos (ms) ──

const OUT = 200; // de color a blanco y negro (al irte)
const IN = 340; // de blanco y negro a color
const ARRIVE = 240; // la pantalla aparece en blanco y negro al acercarse la sección
const STAGGER = 100; // entre un aparato y el siguiente al llegar
const FIRST = 40; // espera al llegar, para que la maqueta ya esté a la vista
const LAG = 140; // entre un aparato y el siguiente al pasar de captura
const COAT_LINES = 2; // la capa de rascar sigue puesta durante estas primeras frases (así da tiempo a verla y rascar)

interface Screen {
  shot: HTMLElement;
  images: HTMLImageElement[];
  map: number[]; // captura de cada frase
  cover: Cover;
  shown: number; // la que está puesta
  turn: number; // cada llegada o salida cancela la anterior
  busy: boolean; // pasando de captura
  coat?: Coat;
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Espera a que la captura esté lista para pintarse (sin colgarse si no llega) */
const ready = (img: HTMLImageElement) => Promise.race([img.decode().catch(() => {}), wait(1500)]);

function project(section: HTMLElement) {
  let active = false;

  const screens: Screen[] = [...section.querySelectorAll<HTMLElement>('.shot[data-map]')].map((shot) => {
    const images = [...shot.querySelectorAll('img')];
    const shown = Math.max(0, images.findIndex((i) => i.classList.contains('on')));
    const s = { shot, images, map: shot.dataset.map!.split(',').map(Number), shown, turn: 0, busy: false } as Screen;
    // con la capa de rascar puesta no se ve la captura, ni siquiera en blanco y negro
    s.cover = ditherCover(shot, { tint: shot.dataset.tint, mono: () => (s.coat?.on ? null : s.images[s.shown]) });
    return s;
  });

  const line = () => Number(section.dataset.line) || 0;
  const covered = () => line() < COAT_LINES;
  const want = (s: Screen) => s.map[Math.min(line(), s.map.length - 1)] ?? 0;

  const setImage = (s: Screen, i: number) => {
    s.images.forEach((img, k) => img.classList.toggle('on', k === i));
    s.shown = i;
  };

  // ── Cambiar de captura ──

  /** Al llegar: la captura que toca se pone sin que se note (aún en dos tonos) y sale a color */
  async function arrive(s: Screen, delay: number) {
    const turn = ++s.turn;
    await wait(delay);
    if (turn !== s.turn) return;

    if (s.cover.value < 1) {
      const next = want(s);
      setImage(s, next);
      await ready(s.images[next]);
      if (turn !== s.turn) return;
      s.cover.refresh();
      if (!(await s.cover.to(1, IN))) return;
    }
    void follow(s);
  }

  /** Con la pantalla a color, la lleva a la captura de la frase actual pasando de página (si la frase cambia mientras
   *  tanto, al acabar sigue con la nueva) */
  async function follow(s: Screen) {
    if (s.busy || s.cover.value < 1) return;
    s.busy = true;

    while (active) {
      if (s.coat?.on && !covered()) await s.coat.clear(700); // la capa se deshace antes de pasar de página

      const next = want(s);
      if (next === s.shown) break;
      const from = s.images[s.shown];
      const to = s.images[next];
      await ready(to);
      if (!active) break;

      await pageTurn({ from, to, swap: () => setImage(s, next), dir });
      s.cover.refresh(); // la versión en dos tonos, para cuando te vayas
    }
    s.busy = false;
  }

  // ── Acercarse, entrar y salir ──

  /** Ya se ve algo de la sección: las pantallas en blanco y negro (fuera de la vista, tapadas del todo) */
  function near(on: boolean) {
    screens.forEach((s) => {
      if (!on) return s.cover.set(0);
      s.cover.refresh();
      if (!active && s.cover.value < MONO) void s.cover.to(MONO, ARRIVE);
    });
  }

  function enter() {
    active = true;
    screens.forEach((s, i) => {
      if (s.coat) covered() ? s.coat.arm() : void s.coat.clear();
      void arrive(s, FIRST + i * STAGGER);
    });
  }

  function leave() {
    active = false;
    screens.forEach((s) => {
      s.turn++;
      s.cover.refresh();
      void s.cover.to(MONO, OUT);
    });
    // con todo tapado, la capa vuelve a su sitio para la próxima vez
    setTimeout(() => {
      if (!active) screens.forEach((s) => s.coat?.arm());
    }, OUT + 80);
  }

  const last = <T>(entries: T[]) => entries[entries.length - 1];

  new IntersectionObserver((entries) => near(last(entries).isIntersecting)).observe(section);
  new IntersectionObserver((entries) => (last(entries).isIntersecting ? enter() : leave()), {
    rootMargin: '-45% 0px -45% 0px',
  }).observe(section);

  // ── Con cada frase ──

  let seen = line();
  let dir = 1; // hacia dónde pasa la página: 1 al bajar, -1 al volver
  new MutationObserver(() => {
    if (line() === seen) return;
    dir = line() > seen ? 1 : -1;
    seen = line();
    if (active) screens.forEach((s, i) => setTimeout(() => void follow(s), i * LAG));
  }).observe(section, { attributes: true, attributeFilter: ['data-line'] });

  // ── Las capturas, a punto antes de llegar ──

  const soon = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return;
      soon.disconnect();
      screens.forEach((s) => {
        s.images.forEach((img) => (img.loading = 'eager'));
        void ready(s.images[s.shown]).then(() => s.cover.refresh());
      });
    },
    { rootMargin: '150% 0px 150% 0px' },
  );
  soon.observe(section);

  // ── La capa de rascar ──

  const scratch = screens.find((s) => s.shot.dataset.scratch);
  if (!scratch) return;

  const { scratch: label, done } = scratch.shot.dataset;
  const skip = section.querySelector<HTMLButtonElement>('[data-scratch-skip]');

  void scratchCoat(scratch.shot, {
    label: label!,
    over: section.querySelector('.phone'),
    onScratched: () => dispatchEvent(new CustomEvent('guide-say', { detail: done })),
  }).then((coat) => {
    scratch.coat = coat;
    skip?.addEventListener('click', () => void coat.clear(700));
    if (active) covered() ? coat.arm() : void coat.clear();
  });
}

export function projects() {
  document.querySelectorAll<HTMLElement>('[data-project]').forEach(project);
}
