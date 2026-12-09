// ─────────────────────────────────────────────────────────────
//  LA PECERA del laguito (antes, el bestiario; Alex quería "otra cosa"): lo
//  que llevas pescado, en este navegador (localStorage 'alex-rio': sin cuentas
//  ni cookies de terceros; se puede seguir otro día). Un <dialog> con:
//  · la pecera (tank.ts): lo que has pescado, vivo: los peces nadan y los
//    tesoros descansan en la arena. Con un clic en algo, su ficha;
//  · debajo, una casilla numerada por cosa (lo que aún no tienes, en silueta;
//    con su corona si tienes un récord gigante o en miniatura) y el dato
//    secreto: así también se ve lo que falta;
//  · a un lado (en el móvil, debajo), la ficha de lo elegido: su número (y
//    flechas para pasar de una a otra), el pez en 2D coleteando (sprites.ts) o
//    el tesoro en 3D (viewer.ts: se gira arrastrando), su dificultad, el nombre
//    (y el latino), dónde anda, lo que mide, tus récords, cuántas veces lo has
//    pescado y lo que cuenta de Alex.
//  Todo en una pantalla, sin scroll.
// ─────────────────────────────────────────────────────────────
import { CATCH_IDS, CATCHES, CROWN, isFish, toCm, type CatchId, type FishId, type Home, type Level } from './catalog';
import type { Thumbs } from './thumbs';
import type { Viewer } from './viewer';
import type { Tank } from './tank';
import { makeSprite, frameAt } from './sprites';
import { sfx } from '../../lib/sound';

const KEY = 'alex-rio';
const NARROW = '(max-width: 720px)';
export type Got = Partial<Record<CatchId, number>>;
/** Lo más grande y lo más pequeño que has sacado de cada uno (0 → 1: catalog.ts → rollSize) */
export type Sizes = Partial<Record<CatchId, number>>;
export interface Save { got: Got; done: boolean; big: Sizes; small: Sizes }
export const TOTAL = CATCH_IDS.length;
/** Cuántas cosas distintas tienes */
export const have = (got: Got) => CATCH_IDS.filter((id) => (got[id] ?? 0) > 0).length;
/** Cuántas has sacado del agua, en total (el contador de arriba) */
export const caught = (got: Got) => CATCH_IDS.reduce((n, id) => n + (got[id] ?? 0), 0);
/** La corona de un tamaño (como en Monster Hunter): gigante o en miniatura */
export const crownOf = (size: number | undefined) => size === undefined ? null : size >= CROWN.big ? 'big' as const : size <= CROWN.small ? 'small' as const : null;
export const fresh = (): Save => ({ got: {}, done: false, big: {}, small: {} });

export function load(): Save {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (s && typeof s === 'object' && s.got && typeof s.got === 'object') {
      const out = fresh();
      for (const id of CATCH_IDS) {
        const n = Number(s.got[id]);
        if (!(n > 0)) continue;
        out.got[id] = Math.floor(n);
        // los récords (los cuadernos de antes no los tenían)
        for (const k of ['big', 'small'] as const) { const v = Number(s[k]?.[id]); if (Number.isFinite(v) && v >= 0 && v <= 1) out[k][id] = v; }
      }
      // completo, solo si lo está con lo que se pesca ahora (antes había otros peces: al completarlo de nuevo, fiesta)
      out.done = !!s.done && have(out.got) === TOTAL;
      return out;
    }
  } catch { /* sin almacenamiento o estropeado: bestiario nuevo */ }
  return fresh();
}
export function persist(s: Save) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* sin almacenamiento: solo dura esta visita */ }
}
/** Apunta lo que acabas de sacar (y lo que mide: los récords). Contesta si es nuevo y si es un récord (más grande que
 *  el más grande que tenías) */
export function note(s: Save, id: CatchId, size: number) {
  const isNew = !(s.got[id] ?? 0);
  s.got[id] = (s.got[id] ?? 0) + 1;
  let record = false;
  if (CATCHES[id].cm) {
    if (isNew || size > (s.big[id] ?? -1)) { record = !isNew; s.big[id] = size; }
    if (isNew || size < (s.small[id] ?? 2)) s.small[id] = size;
  }
  return { isNew, record };
}

export interface JournalTexts {
  unknown: string; hint: string; secret: string; secretTitle: string; secretLocked: string; reset: string; resetSure: string;
  kinds: { fish: string; treasure: string }; notYet: string; levels: Record<Level, string>; entry: string; cm: string;
  stats: { home: string; size: string; record: string; count: string }; homes: Record<Home, string>; crowns: { big: string; small: string };
  catches: Record<CatchId, { name: string; text: string }>;
}
type Pick = CatchId | 'secret';
const ORDER: Pick[] = [...CATCH_IDS, 'secret'];
/** La corona, en pixel art (la misma que en el cartel de lo que sacas) */
export const CROWN_SVG = '<svg viewBox="0 0 7 5" aria-hidden="true" shape-rendering="crispEdges"><path d="M0 0h1v5H0zM1 1h1v4H1zM2 2h1v3H2zM3 0h1v5H3zM4 2h1v3H4zM5 1h1v4H5zM6 0h1v5H6z"/></svg>';
const LEVEL_N: Record<Level, number> = { easy: 1, normal: 2, hard: 3 };
const pad = (n: number) => String(n).padStart(2, '0');

/** Las casillas: cuántos puntos mide su dibujo (2 px por punto en escritorio; 1 px en el móvil) */
const TILE = { wide: 24, narrow: 28 };
/** Los tesoros en la arena de la pecera (los mismos que tank.ts → TREASURE) */
const SAND_T = { wide: 30, narrow: 34 };

export function journal(o: { dialog: HTMLDialogElement; texts: JournalTexts; save: () => Save; onReset: () => void; reduced: boolean }) {
  const { dialog, texts } = o;
  const slots = [...dialog.querySelectorAll<HTMLButtonElement>('[data-slot]')];
  const page = dialog.querySelector<HTMLElement>('[data-page]')!;
  const view = dialog.querySelector<HTMLCanvasElement>('[data-view]')!;
  const art = dialog.querySelector<HTMLCanvasElement>('[data-art]')!;
  const tankCanvas = dialog.querySelector<HTMLCanvasElement>('[data-tank]')!;
  const empty = dialog.querySelector<HTMLElement>('[data-empty]');
  const reset = dialog.querySelector<HTMLButtonElement>('[data-reset]');
  const $ = <T extends Element = HTMLElement>(sel: string) => page.querySelector<T>(sel)!;
  const narrow = () => matchMedia(NARROW).matches;
  let viewer: Viewer | null = null, viewerLoading = false;
  let tank: Tank | null = null;
  let sel: Pick = CATCH_IDS[0];

  // ── Los dibujos de las casillas: los peces, de sus dibujos 2D (al momento); los tesoros, de sus modelos 3D (tardan un
  //    poco: thumbs.ts, cuando ya está abierta). Con los puntos de la pantalla de ahora ──
  let tiles: Partial<Record<CatchId, { img: string; sil: string }>> = {}, tileDots = 0, treasuresAt = 0, making = false;
  const fishTiles = (dots: number) => {
    for (const id of CATCH_IDS) {
      if (!isFish(id)) continue;
      const sp = makeSprite(id, dots - 2, 1);
      const pic = (src: HTMLCanvasElement) => {
        const c = document.createElement('canvas'); c.width = c.height = dots;
        c.getContext('2d')!.drawImage(src, Math.round((dots - sp.w) / 2), Math.round((dots - sp.h) / 2));
        return c.toDataURL();
      };
      tiles[id] = { img: pic(sp.frames[0]), sil: pic(sp.sil) };
    }
  };
  const loadTiles = (withTreasures: boolean) => {
    const dots = narrow() ? TILE.narrow : TILE.wide;
    if (dots !== tileDots) { tiles = {}; tileDots = dots; treasuresAt = 0; fishTiles(dots); }
    if (!withTreasures || treasuresAt === dots || making) return;
    making = true;
    import('./thumbs').then(({ makeThumbs }) => {
      try {
        const t: Thumbs = makeThumbs(dots, 1);
        for (const [id, v] of Object.entries(t)) tiles[id as CatchId] = v;
        // y los de la arena de la pecera, algo más grandes
        const sand = makeThumbs(narrow() ? SAND_T.narrow : SAND_T.wide, 1);
        tank?.setThumbs(Object.fromEntries(Object.entries(sand).map(([id, v]) => [id, v.img])));
        treasuresAt = dots;
      } catch { /* sin WebGL: sin dibujos */ }
      making = false;
      render();
    });
  };
  /** La pecera, la primera vez que se abre */
  const loadTank = () => {
    if (tank) return;
    import('./tank').then(({ createTank }) => {
      const names = Object.fromEntries(CATCH_IDS.map((id) => [id, texts.catches[id].name])) as Record<CatchId, string>;
      tank = createTank(tankCanvas, { reduced: o.reduced, names, tip: dialog.querySelector<HTMLElement>('[data-tip]')!, onPick: (id) => go(id, CATCH_IDS.indexOf(id) - ORDER.indexOf(sel)) });
      tank.set(o.save().got); tank.select(sel);
      if (dialog.open) tank.start();
      treasuresAt = 0; loadTiles(true);
    });
  };
  /** El visor 3D (los tesoros), la primera vez que hace falta */
  const loadViewer = () => {
    if (viewer || viewerLoading) return;
    viewerLoading = true;
    import('./viewer').then(({ createViewer }) => {
      try { viewer = createViewer(view, o.reduced); if (dialog.open) viewer.start(); } catch { /* sin WebGL: sin visor */ }
      render();
    });
  };

  // ── El pez de la ficha, en 2D: coleteando (en calma, quieto); lo que no tienes, en silueta ──
  let artRaf = 0, artT = 0, artLast = 0, artKey = '';
  let artSp: ReturnType<typeof makeSprite> | null = null;
  const fitArt = () => {
    if (sel === 'secret' || !isFish(sel)) { artSp = null; artKey = ''; return; }
    const pix = narrow() ? 1 : 2, box = art.parentElement!;
    const bw = box.clientWidth / pix, bh = box.clientHeight / pix;
    const dots = Math.max(30, Math.floor(Math.min(bw * 0.84, (bh * 0.8) / 0.78, 230)));
    const key = `${sel}:${dots}:${pix}`;
    if (key === artKey) return;
    artKey = key;
    artSp = makeSprite(sel as FishId, dots, 1);
    art.width = artSp.w; art.height = artSp.h;
    art.style.width = `${artSp.w * pix}px`; art.style.height = `${artSp.h * pix}px`;
  };
  const drawArt = () => {
    if (!artSp) return;
    const c = art.getContext('2d')!, got = (o.save().got[sel as CatchId] ?? 0) > 0;
    c.clearRect(0, 0, art.width, art.height);
    c.drawImage(got ? (o.reduced ? artSp.frames[0] : frameAt(artSp, artT, 1.4)) : artSp.sil, 0, 0);
  };
  const artLoop = (now: number) => {
    artRaf = requestAnimationFrame(artLoop);
    artT += Math.min(0.05, Math.max(0, now - artLast) / 1000); artLast = now;
    if (!document.hidden) drawArt();
  };

  /** Una medida con su corona (si la tiene) */
  const sizeHtml = (id: CatchId, size: number | undefined, dir: '▲' | '▼') => {
    if (size === undefined) return '';
    const c = crownOf(size), cm = toCm(id, size);
    const crown = c && (dir === '▲') === (c === 'big') ? ` <span class="crown ${c}" title="${texts.crowns[c]}">${CROWN_SVG}<span class="sr-only">${texts.crowns[c]}</span></span>` : '';
    return `<span class="rec"><span aria-hidden="true">${dir}</span> ${texts.cm.replace('{n}', String(cm))}${crown}</span>`;
  };

  const render = () => {
    const s = o.save(), n = have(s.got), complete = n === TOTAL;
    tank?.set(s.got); tank?.select(sel);
    if (empty) empty.hidden = n > 0;
    for (const b of slots) {
      const id = b.dataset.slot as Pick;
      b.classList.toggle('sel', id === sel);
      b.setAttribute('aria-pressed', String(id === sel));
      if (id === 'secret') { b.classList.toggle('got', complete); continue; }
      const got = (s.got[id] ?? 0) > 0;
      b.classList.toggle('got', got);
      const img = b.querySelector('img'), tile = tiles[id];
      if (img && tile) { const src = got ? tile.img : tile.sil; if (img.getAttribute('src') !== src) img.src = src; }
      const nm = b.querySelector('.nm');
      if (nm) nm.textContent = got ? texts.catches[id].name : texts.unknown;
      // la corona de la casilla: la de oro (gigante) manda sobre la de plata (miniatura)
      const crown = crownOf(s.big[id]) === 'big' ? 'big' : crownOf(s.small[id]) === 'small' ? 'small' : '';
      if (crown) b.dataset.crown = crown; else delete b.dataset.crown;
    }
    dialog.querySelector('[data-have]')!.textContent = `${n}/${TOTAL}`;
    // la ficha
    const name = $('.name'), latin = $('.latin'), text = $('.text');
    const kind = $('[data-kind]'), level = $('[data-level]'), no = $('[data-no]');
    const home = $('[data-home]'), size = $('[data-size]'), record = $('[data-record]'), count = $('[data-count]');
    page.classList.toggle('secret', sel === 'secret');
    page.classList.toggle('fishy', sel !== 'secret' && isFish(sel));
    if (sel === 'secret') {
      page.classList.toggle('got', complete);
      viewer?.show(null, false); fitArt();
      no.textContent = `${texts.entry} ★`;
      kind.textContent = ''; level.textContent = ''; level.removeAttribute('data-l');
      name.textContent = texts.secretTitle; latin.textContent = '';
      text.innerHTML = complete ? mark(texts.secret) : mark(texts.secretLocked) + ` <span class="of">${n}/${TOTAL}</span>`;
      return;
    }
    const k = s.got[sel] ?? 0, def = CATCHES[sel], got = k > 0;
    page.classList.toggle('got', got);
    if (isFish(sel)) { viewer?.show(null, false); fitArt(); drawArt(); }
    else { fitArt(); viewer?.show(sel, got); if (!viewer) loadViewer(); }
    no.textContent = `${texts.entry} ${pad(CATCH_IDS.indexOf(sel) + 1)}`;
    kind.textContent = texts.kinds[def.kind];
    const lv = LEVEL_N[def.level];
    level.innerHTML = `<span aria-hidden="true">${'★'.repeat(lv)}${'☆'.repeat(3 - lv)}</span> ${texts.levels[def.level]}`;
    level.dataset.l = def.level;
    name.textContent = got ? texts.catches[sel].name : texts.unknown;
    latin.textContent = got ? def.latin ?? '' : '';
    // los datos: dónde anda (siempre: así sabes dónde echar el corcho), lo que mide, tus récords y cuántas veces
    home.textContent = texts.homes[def.home];
    size.parentElement!.hidden = record.parentElement!.hidden = !def.cm;
    if (def.cm) {
      size.textContent = got ? `${def.cm[0]}–${texts.cm.replace('{n}', String(def.cm[1]))}` : '?';
      record.innerHTML = got ? sizeHtml(sel, s.big[sel], '▲') + sizeHtml(sel, s.small[sel], '▼') || '—' : '—';
    }
    count.textContent = String(k);
    text.innerHTML = got ? mark(texts.catches[sel].text) : sel === 'wels' ? mark(texts.hint) : mark(texts.notYet);
  };
  /** Los *asteriscos* resaltan (como en los bocadillos) */
  const mark = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!)).replace(/\*(.+?)\*/g, '<em>$1</em>');

  /** Pasar a otra ficha: suena la hoja y la ficha se mueve un poco hacia el lado al que vas (en calma, un fundido) */
  const go = (id: Pick, dir = 0) => {
    if (id === sel) return;
    sel = id; sfx.page(); render();
    page.classList.remove('turn', 'turn-back'); void page.offsetWidth;
    page.classList.add(dir < 0 ? 'turn-back' : 'turn');
  };
  const step = (d: number) => go(ORDER[(ORDER.indexOf(sel) + d + ORDER.length) % ORDER.length], d);
  for (const b of slots) b.addEventListener('click', () => go(b.dataset.slot as Pick, ORDER.indexOf(b.dataset.slot as Pick) - ORDER.indexOf(sel)));
  dialog.querySelector('[data-prev]')?.addEventListener('click', () => step(-1));
  dialog.querySelector('[data-next]')?.addEventListener('click', () => step(1));
  // con las flechas del teclado, también
  dialog.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    step(e.key === 'ArrowLeft' ? -1 : 1);
  });
  // vaciar la pecera: hay que pulsar dos veces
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
  // un clic fuera (en el fondo oscuro) la cierra
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { viewer?.stop(); tank?.stop(); cancelAnimationFrame(artRaf); });
  // al cambiar de tamaño (o de escritorio a móvil): el pez de la ficha y las casillas, con sus puntos
  new ResizeObserver(() => { if (!dialog.open) return; artKey = ''; fitArt(); drawArt(); loadTiles(!!tank); render(); }).observe(art.parentElement!);

  return {
    /** La abre (por la ficha "id", si se pide) */
    open(id?: Pick) {
      if (id) sel = id;
      loadTiles(false);
      render();
      if (!dialog.open) {
        dialog.showModal();
        // se abre con un saltito (en calma, un fundido)
        dialog.classList.remove('opening'); void dialog.offsetWidth; dialog.classList.add('opening');
      }
      sfx.plop();
      tank?.start(); viewer?.start();
      artKey = ''; fitArt(); drawArt();
      cancelAnimationFrame(artRaf); artLast = performance.now(); artRaf = requestAnimationFrame(artLoop);
      // lo que aún falta (la pecera, los dibujos de los tesoros) tarda un momento: cuando ya se ha abierto
      window.setTimeout(() => { loadTank(); loadTiles(true); }, tank || o.reduced ? 0 : 320);
    },
    render,
    /** La pecera y los dibujos, antes de abrirla (cuando no haya nada que hacer): así se abre al momento */
    preload() { loadTiles(false); loadTank(); },
  };
}
