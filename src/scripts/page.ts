// Efectos de la página (los carga Layout.astro). La mascota y sus bocadillos van aparte, en components/guide.
import { cards } from './cards';
import { fillWords } from './fillWords';
import { fitContent, fitStages } from './fit';
import { projects } from './projects';
import { work } from './work';

const root = document.documentElement;

// ── Pestaña ──

/** En otra pestaña, el título dice "Te espero aquí" y el icono se duerme (versión "-zz", con los ojos cerrados) */
function awayTitle() {
  const title = document.title;
  const icons = [...document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]')];
  const awake = icons.map((l) => l.getAttribute('href')!);
  // /favicon-16.png?v=1a2b → /favicon-16-zz.png?v=1a2b (la huella la pone Favicons.astro)
  const asleep = awake.map((h) => h.replace(/(\.\w+)(?=\?|$)/, '-zz$1'));

  // ya en la caché cuando te vayas: así cierra los ojos al momento
  addEventListener('load', () => asleep.forEach((h) => { new Image().src = h; }), { once: true });

  document.addEventListener('visibilitychange', () => {
    document.title = document.hidden ? root.dataset.away! : title;
    icons.forEach((l, i) => l.setAttribute('href', document.hidden ? asleep[i] : awake[i]));
  });
}

// ── Botones ──

/** "Haz un truco" */
function trickButtons() {
  document.querySelectorAll('[data-trick]').forEach((b) => {
    b.addEventListener('click', () => dispatchEvent(new Event('guide-trick')));
  });
}

/** "Hablemos ↓" lleva al final de la página, donde la mascota ya dice la última frase del contacto (el ancla
 *  normal dejaría al principio de la sección). Sin scroll suave: useTour lo ve como un salto */
function toEnd() {
  const end = () => scrollTo(0, document.documentElement.scrollHeight);

  document.querySelectorAll<HTMLAnchorElement>('a[href="#contact"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      if (location.hash !== '#contact') history.pushState(null, '', '#contact');
      end();
    });
  });

  // entrando con …/#contact (cuando la página ya tiene su alto) o escribiéndolo en la barra
  if (location.hash === '#contact') addEventListener('load', () => requestAnimationFrame(end), { once: true });
  addEventListener('hashchange', () => {
    if (location.hash === '#contact') end();
  });
}

// ── Entradas ──

/** Envuelve cada palabra de [data-rise] para que cada línea suba desde su ranura, una tras otra (las etiquetas que
 *  haya dentro se quedan como están) */
function splitLines() {
  let line = 0;

  document.querySelectorAll<HTMLElement>('[data-rise]').forEach((el) => {
    const spans: HTMLElement[] = [];

    /** La palabra, dentro de la ranura que la recorta */
    const slotted = (word: string) => {
      const slot = document.createElement('span');
      slot.className = 'rl';
      const inner = document.createElement('span');
      inner.className = 'ri';
      inner.textContent = word;
      slot.append(inner);
      spans.push(inner);
      return slot;
    };

    const wrap = (node: ChildNode) => {
      if (node instanceof Element) return [...node.childNodes].forEach(wrap);
      const pieces = (node.textContent ?? '').split(/(\s+)/).filter(Boolean);
      node.replaceWith(...pieces.map((p) => (p.trim() ? slotted(p) : ' ')));
    };
    [...el.childNodes].forEach(wrap);

    // número de línea de cada palabra (para el retardo)
    let top = NaN;
    for (const s of spans) {
      const y = s.parentElement!.offsetTop;
      if (y !== top) {
        if (!Number.isNaN(top)) line++;
        top = y;
      }
      s.style.setProperty('--i', String(line));
    }
    line++;
    el.classList.add('split');
  });
}

/** Entrada al cargar (.risen) */
function riseIn() {
  splitLines();

  const rise = () => requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('risen')));
  rise();
  setTimeout(() => root.classList.remove('intro'), 2000);
  setTimeout(() => root.classList.remove('carry'), 5000); // por si la mascota no llega a cargar

  // al volver con "atrás", otra vez
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    root.classList.remove('risen');
    rise();
  });
}

/** Añade `cls` a cada elemento la primera vez que asoma */
function onceVisible(selector: string, cls: string, options: IntersectionObserverInit) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add(cls);
      io.unobserve(e.target);
    });
  }, options);
  document.querySelectorAll(selector).forEach((el) => io.observe(el));
}

/** Aparición al hacer scroll: .reveal, y las secciones (.in) al llegar a ~65 % de la pantalla */
function reveals() {
  onceVisible('.reveal', 'visible', { threshold: 0.12 });
  onceVisible('.screen', 'in', { rootMargin: '0px 0px -35% 0px' });
}

// ── Arranque ──

awayTitle();
trickButtons();
toEnd();
riseIn();
reveals();
fitStages();
fillWords();
cards();
projects();
work();
fitContent();
