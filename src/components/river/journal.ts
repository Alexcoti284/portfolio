// ─────────────────────────────────────────────────────────────
//  El cuaderno de pesca de la playa (un bestiario): lo que llevas pescado, en este
//  navegador (localStorage 'alex-rio': sin cuentas ni cookies de terceros; se
//  puede seguir otro día). Una casilla por cosa (con su miniatura en puntos o,
//  si aún no la tienes, su silueta y "???") y, al lado, su ficha: lo que
//  cuenta de Alex y cuántas veces la has pescado. La última casilla es el dato
//  secreto: se abre al completarlo todo.
// ─────────────────────────────────────────────────────────────
import { CATCH_IDS, type CatchId } from './catalog';
import type { Thumbs } from './thumbs';
import { sfx } from '../../lib/sound';

const KEY = 'alex-rio';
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
      // completo, solo si lo está con lo que se pesca ahora (el del río tenía otros peces: al completar la playa, fiesta)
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
  catches: Record<CatchId, { name: string; text: string }>;
}
type Pick = CatchId | 'secret';

export function journal(o: { dialog: HTMLDialogElement; texts: JournalTexts; save: () => Save; onReset: () => void }) {
  const { dialog, texts } = o;
  const slots = [...dialog.querySelectorAll<HTMLButtonElement>('[data-slot]')];
  const page = dialog.querySelector<HTMLElement>('[data-page]')!;
  const reset = dialog.querySelector<HTMLButtonElement>('[data-reset]');
  let thumbs: Thumbs | null = null, making = false;
  let sel: Pick = CATCH_IDS[0];

  /** Las miniaturas, la primera vez que se abre (tardan un momento: mientras, las casillas van sin dibujo) */
  const loadThumbs = () => {
    if (thumbs || making) return;
    making = true;
    import('./thumbs').then(({ makeThumbs }) => {
      try { thumbs = makeThumbs(); } catch { /* sin WebGL: sin dibujos */ }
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
      if (img && thumbs) img.src = got ? thumbs[id].small.img : thumbs[id].small.sil;
      const nm = b.querySelector('.nm');
      if (nm) nm.textContent = got ? texts.catches[id].name : texts.unknown;
    }
    dialog.querySelector('[data-have]')!.textContent = `${n}/${TOTAL}`;
    // la ficha de la casilla elegida
    const pic = page.querySelector<HTMLImageElement>('.pic img')!, name = page.querySelector('.name')!, text = page.querySelector('.text')!, count = page.querySelector('.count')!;
    page.classList.toggle('secret', sel === 'secret');
    if (sel === 'secret') {
      page.classList.toggle('got', complete);
      pic.removeAttribute('src');
      name.textContent = texts.secretTitle;
      text.innerHTML = complete ? mark(texts.secret) : mark(texts.secretLocked);
      count.textContent = complete ? '' : `${n}/${TOTAL}`;
      return;
    }
    const k = s.got[sel] ?? 0;
    page.classList.toggle('got', k > 0);
    if (thumbs) pic.src = k > 0 ? thumbs[sel].big.img : thumbs[sel].big.sil; else pic.removeAttribute('src');
    name.textContent = k > 0 ? texts.catches[sel].name : texts.unknown;
    text.innerHTML = k > 0 ? mark(texts.catches[sel].text) : sel === 'wels' ? mark(texts.hint) : '';
    count.textContent = k > 0 ? texts.count.replace('{n}', String(k)) : '';
  };
  /** Los *asteriscos* resaltan (como en los bocadillos) */
  const mark = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!)).replace(/\*(.+?)\*/g, '<em>$1</em>');

  for (const b of slots) b.addEventListener('click', () => {
    const id = b.dataset.slot as Pick;
    if (id === sel) return;
    sel = id; sfx.page(); render();
    if (matchMedia('(max-width: 720px)').matches) page.scrollIntoView({ block: 'nearest' });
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
  // un clic fuera de la hoja (en el fondo oscuro) lo cierra
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });

  return {
    /** Lo abre (por la casilla "id", si se pide) */
    open(id?: Pick) {
      if (id) sel = id;
      render();
      if (!dialog.open) dialog.showModal();
      sfx.page();
      loadThumbs();
    },
    render,
    preload: loadThumbs,
  };
}
