// ─────────────────────────────────────────────────────────────
//  El cuaderno de pesca de la playa (un bestiario, como el de Monster Hunter):
//  lo que llevas pescado, en este navegador (localStorage 'alex-rio': sin
//  cuentas ni cookies de terceros; se puede seguir otro día). Se abre como un
//  librito: a la izquierda, una casilla por cosa (su icono en puntos sobre
//  pergamino o, si aún no la tienes, su silueta) y el dato secreto; a la
//  derecha, la que elijas en 3D (viewer.ts: se gira arrastrando), su
//  dificultad, lo que cuenta de Alex y cuántas veces la has pescado. Todo en
//  una pantalla, sin scroll.
// ─────────────────────────────────────────────────────────────
import { CATCH_IDS, CATCHES, type CatchId, type Level } from './catalog';
import type { Thumbs } from './thumbs';
import type { Viewer } from './viewer';
import { sfx } from '../../lib/sound';

const KEY = 'alex-rio';
const NARROW = '(max-width: 720px)';
export type Got = Partial<Record<CatchId, number>>;
export interface Save { got: Got; done: boolean }
export const TOTAL = CATCH_IDS.length;
/** Cuántas cosas distintas tienes */
export const have = (got: Got) => CATCH_IDS.filter((id) => (got[id] ?? 0) > 0).length;

export function load(): Save {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (s && typeof s === 'object' && s.got && typeof s.got === 'object') {
      const got: Got = {};
      for (const id of CATCH_IDS) { const n = Number(s.got[id]); if (n > 0) got[id] = Math.floor(n); }
      // completo, solo si lo está con lo que se pesca ahora (antes había otros peces: al completarlo de nuevo, fiesta)
      return { got, done: !!s.done && have(got) === TOTAL };
    }
  } catch { /* sin almacenamiento o estropeado: cuaderno nuevo */ }
  return { got: {}, done: false };
}
export function persist(s: Save) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* sin almacenamiento: solo dura esta visita */ }
}

export interface JournalTexts {
  count: string; unknown: string; hint: string; secret: string; secretTitle: string; secretLocked: string; reset: string; resetSure: string;
  kinds: { fish: string; treasure: string }; notYet: string; levels: Record<Level, string>;
  catches: Record<CatchId, { name: string; text: string }>;
}
type Pick = CatchId | 'secret';

export function journal(o: { dialog: HTMLDialogElement; texts: JournalTexts; save: () => Save; onReset: () => void; reduced: boolean }) {
  const { dialog, texts } = o;
  const slots = [...dialog.querySelectorAll<HTMLButtonElement>('[data-slot]')];
  const page = dialog.querySelector<HTMLElement>('[data-page]')!;
  const view = dialog.querySelector<HTMLCanvasElement>('[data-view]')!;
  const reset = dialog.querySelector<HTMLButtonElement>('[data-reset]');
  let thumbs: Thumbs | null = null, thumbDots = 0, making = false;
  let viewer: Viewer | null = null, viewerLoading = false;
  let sel: Pick = CATCH_IDS[0];

  /** Las casillas (tardan un momento: mientras, van sin dibujo). Con los puntos de la pantalla de ahora (si cambia de
   *  escritorio a móvil, se vuelven a pintar: nunca puntos a medias) */
  const loadThumbs = () => {
    if (making) return;
    import('./thumbs').then(({ makeThumbs, THUMB }) => {
      const dots = matchMedia(NARROW).matches ? THUMB.narrow : THUMB.wide;
      if (thumbs && thumbDots === dots) return;
      making = true;
      try { thumbs = makeThumbs(dots); thumbDots = dots; } catch { /* sin WebGL: sin dibujos */ }
      making = false;
      render();
    });
  };
  /** El visor 3D, la primera vez que se abre */
  const loadViewer = () => {
    if (viewer || viewerLoading) return;
    viewerLoading = true;
    import('./viewer').then(({ createViewer }) => {
      try { viewer = createViewer(view, o.reduced); if (dialog.open) viewer.start(); } catch { /* sin WebGL: sin visor */ }
      render();
    });
  };

  const render = () => {
    const s = o.save(), n = have(s.got), complete = n === TOTAL;
    for (const b of slots) {
      const id = b.dataset.slot as Pick;
      b.classList.toggle('sel', id === sel);
      b.setAttribute('aria-pressed', String(id === sel));
      if (id === 'secret') { b.classList.toggle('got', complete); continue; }
      const got = (s.got[id] ?? 0) > 0;
      b.classList.toggle('got', got);
      const img = b.querySelector('img');
      if (img && thumbs) img.src = got ? thumbs[id].img : thumbs[id].sil;
      const nm = b.querySelector('.nm');
      if (nm) nm.textContent = got ? texts.catches[id].name : texts.unknown;
    }
    dialog.querySelector('[data-have]')!.textContent = `${n}/${TOTAL}`;
    // la página de la derecha: la casilla elegida
    const name = page.querySelector('.name')!, text = page.querySelector('.text')!, count = page.querySelector('.count')!;
    const kind = page.querySelector('[data-kind]')!, level = page.querySelector<HTMLElement>('[data-level]')!;
    page.classList.toggle('secret', sel === 'secret');
    if (sel === 'secret') {
      page.classList.toggle('got', complete);
      viewer?.show(null, false);
      kind.textContent = ''; level.textContent = ''; level.removeAttribute('data-l');
      name.textContent = texts.secretTitle;
      text.innerHTML = complete ? mark(texts.secret) : mark(texts.secretLocked);
      count.textContent = complete ? '' : `${n}/${TOTAL}`;
      return;
    }
    const k = s.got[sel] ?? 0, def = CATCHES[sel];
    page.classList.toggle('got', k > 0);
    viewer?.show(sel, k > 0);
    kind.textContent = texts.kinds[def.kind];
    level.textContent = texts.levels[def.level]; level.dataset.l = def.level;
    name.textContent = k > 0 ? texts.catches[sel].name : texts.unknown;
    text.innerHTML = k > 0 ? mark(texts.catches[sel].text) : sel === 'wels' ? mark(texts.hint) : mark(texts.notYet);
    count.textContent = k > 0 ? texts.count.replace('{n}', String(k)) : '';
  };
  /** Los *asteriscos* resaltan (como en los bocadillos) */
  const mark = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!)).replace(/\*(.+?)\*/g, '<em>$1</em>');

  for (const b of slots) b.addEventListener('click', () => {
    const id = b.dataset.slot as Pick;
    if (id === sel) return;
    sel = id; sfx.page(); render();
  });
  // borrar el cuaderno: hay que pulsar dos veces
  let sure = 0;
  reset?.addEventListener('click', () => {
    if (!sure) {
      reset.textContent = texts.resetSure; reset.classList.add('sure');
      sure = window.setTimeout(() => { sure = 0; reset.textContent = texts.reset; reset.classList.remove('sure'); }, 3500);
      return;
    }
    clearTimeout(sure); sure = 0;
    reset.textContent = texts.reset; reset.classList.remove('sure');
    o.onReset(); sel = CATCH_IDS[0]; render();
  });
  // un clic fuera del libro (en el fondo oscuro) lo cierra
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => viewer?.stop());

  return {
    /** Lo abre (por la casilla "id", si se pide) */
    open(id?: Pick) {
      if (id) sel = id;
      render();
      if (!dialog.open) {
        dialog.showModal();
        // se abre como un libro: la tapa gira hacia la izquierda (en calma, un fundido)
        dialog.classList.remove('opening'); void dialog.offsetWidth; dialog.classList.add('opening');
      }
      sfx.page();
      if (viewer) viewer.start();
      // lo que aún falta (pintar las casillas, crear el visor) tarda un momento y pararía la tapa a medio girar: cuando
      // ya ha girado
      window.setTimeout(() => { loadThumbs(); loadViewer(); }, viewer || o.reduced ? 0 : 480);
    },
    render,
    /** Las casillas y el visor, antes de abrirlo (cuando no haya nada que hacer): así se abre al momento */
    preload() { loadThumbs(); window.setTimeout(loadViewer, 800); },
  };
}
