// ─────────────────────────────────────────────────────────────
//  Efectos de la página (los carga Layout.astro). La mascota y sus
//  bocadillos van aparte, en components/guide.
// ─────────────────────────────────────────────────────────────
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Si te vas a otra pestaña, la nuestra dice "Te espero aquí" (en su idioma) */
function awayTitle() {
  const title = document.title;
  document.addEventListener('visibilitychange', () => {
    document.title = document.hidden ? root.dataset.away! : title;
  });
}

/** Botones que hacen que la mascota haga un truco al azar ("Haz un truco" del contacto) */
function trickButtons() {
  document.querySelectorAll('[data-trick]').forEach((b) => b.addEventListener('click', () => dispatchEvent(new Event('guide-trick'))));
}

/** Entrada al cargar: cada línea de [data-rise] sube desde debajo de su propia línea, una tras otra */
function riseIn() {
  let line = 0;
  document.querySelectorAll<HTMLElement>('[data-rise]').forEach((el) => {
    const words = (el.textContent ?? '').trim().split(/\s+/);
    el.textContent = '';
    const spans = words.map((w, i) => {
      const slot = document.createElement('span'); // la "ranura" que recorta
      slot.className = 'rl';
      const inner = document.createElement('span');
      inner.className = 'ri';
      inner.textContent = w;
      slot.append(inner);
      el.append(slot, i < words.length - 1 ? ' ' : '');
      return inner;
    });
    let top = NaN;
    for (const s of spans) { // número de línea de cada palabra (para el retardo)
      const y = s.parentElement!.offsetTop;
      if (y !== top) { if (!Number.isNaN(top)) line++; top = y; }
      s.style.setProperty('--i', String(line));
    }
    line++;
    el.classList.add('split');
  });
  const rise = () => requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('risen')));
  rise();
  setTimeout(() => root.classList.remove('intro'), 2000);
  setTimeout(() => root.classList.remove('carry'), 5000); // por si la mascota no llega a cargar
  addEventListener('pageshow', (e) => { if (e.persisted) { root.classList.remove('risen'); rise(); } }); // volver con "atrás"
}

/** Aparición al hacer scroll (.reveal) y secciones con entrada propia (.in al llegar a ~65 % de la pantalla) */
function reveals() {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); } });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
  const ioSec = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); ioSec.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -35% 0px' });
  document.querySelectorAll('.screen').forEach((el) => ioSec.observe(el));
}

/** Cuadrados más altos que la pantalla (p. ej. en móvil): se pegan por abajo en vez de por arriba */
function fitStages() {
  const stages = [...document.querySelectorAll<HTMLElement>('.stage')];
  const fit = () => stages.forEach((st) => st.style.setProperty('--stick', `${Math.min(0, innerHeight - st.offsetHeight)}px`));
  new ResizeObserver(fit).observe(document.body);
  addEventListener('resize', fit);
  fit();
}

/** Párrafos que se "rellenan" palabra a palabra según lo que has bajado en su sección ([data-fill]).
 *  Empieza cuando la sección se queda fija y la mascota ya ha llegado a su sitio (data-guide-arrived,
 *  lo pone guide/useTour.ts); si vas más rápido que eso, las palabras se ponen al día de una en una.
 *  Mientras se rellena, la mascota "lo dice" (evento 'guide-talk': mueve la boca y el dedo). */
function fillWords() {
  const fills = [...document.querySelectorAll<HTMLElement>('[data-fill]')].map((el) => ({
    sec: el.closest<HTMLElement>('.screen')!, words: [...el.querySelectorAll<HTMLElement>('.w')], shown: 0, acc: 1,
  }));
  const RATE = 40; // palabras por segundo como mucho
  let tour = false; // el guía está en marcha (si no llega a cargar, el párrafo va solo con el scroll)
  let raf = 0, last = 0, talked = 0;
  const goal = (f: (typeof fills)[number]) => {
    if (reduced) return f.words.length;
    if (tour && !f.sec.hasAttribute('data-guide-arrived')) return 0;
    const r = f.sec.getBoundingClientRect();
    const span = Math.max(1, r.height - innerHeight); // lo que dura fija la sección
    return Math.round(Math.min(1, Math.max(0, -r.top / (span * 0.8))) * f.words.length);
  };
  const paint = (now: number) => {
    raf = 0;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    let busy = false;
    for (const f of fills) {
      const to = goal(f);
      if (to === f.shown) { f.acc = 1; continue; } // en reposo: la próxima palabra sale en el acto
      f.acc += dt * RATE;
      const step = reduced ? Math.abs(to - f.shown) : Math.min(Math.abs(to - f.shown), Math.floor(f.acc));
      busy = true;
      if (step < 1) continue;
      f.acc -= step;
      const n = f.shown + Math.sign(to - f.shown) * step;
      f.words.forEach((w, i) => w.classList.toggle('on', i < n));
      if (n > f.shown && now - talked > 150) { talked = now; dispatchEvent(new CustomEvent('guide-talk', { detail: 0.35 })); }
      f.shown = n;
    }
    if (busy) kick(); else last = 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(paint); };
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', kick);
  addEventListener('guide-reach', () => { tour = true; kick(); });
  kick();
}

awayTitle();
trickButtons();
riseIn();
reveals();
fitStages();
fillWords();
