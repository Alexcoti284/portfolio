// ─────────────────────────────────────────────────────────────
//  Efectos de la página (los carga Layout.astro). La mascota y sus
//  bocadillos van aparte, en components/guide.
// ─────────────────────────────────────────────────────────────
import { sfx } from '../lib/sound';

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
 *  Escritorio: empieza cuando la sección se queda fija y la mascota ya ha llegado a su sitio
 *  (data-guide-arrived, lo pone guide/useTour.ts); si vas más rápido que eso, las palabras se ponen al día
 *  de una en una. Móvil: la sección no se queda fija (como sebg.ch, lo cuenta rápido y sin pararse): se
 *  rellena mientras el párrafo cruza la pantalla.
 *  Mientras se rellena, la mascota "lo dice" (evento 'guide-talk': mueve la boca y el dedo) y, con el
 *  sonido puesto, cada palabra que sale suena con un "bum" suave. */
function fillWords() {
  const fills = [...document.querySelectorAll<HTMLElement>('[data-fill]')].map((el) => ({
    el, sec: el.closest<HTMLElement>('.screen')!, words: [...el.querySelectorAll<HTMLElement>('.w')], shown: 0, acc: 1,
  }));
  const RATE = 40; // palabras por segundo como mucho
  const narrow = matchMedia('(max-width: 720px)');
  let tour = false; // el guía está en marcha (si no llega a cargar, el párrafo va solo con el scroll)
  let raf = 0, last = 0, talked = 0;
  const goal = (f: (typeof fills)[number]) => {
    if (reduced) return f.words.length;
    if (narrow.matches) { // de cuando su primera línea asoma (90 % de la pantalla) a cuando acaba al 70 %
      const r = f.el.getBoundingClientRect(), vh = innerHeight;
      return Math.round(Math.min(1, Math.max(0, (vh * 0.9 - r.top) / (r.height + vh * 0.2))) * f.words.length);
    }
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
      if (n !== f.shown) { // suena al rellenar y también al vaciar (subiendo)
        sfx.word();
        if (now - talked > 150) { talked = now; dispatchEvent(new CustomEvent('guide-talk', { detail: 0.35 })); }
      }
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

/** Trayectoria en vagoneta (Metro.astro). Va al ritmo de los bocadillos de la mascota (mismas cuentas que
 *  guide/useTour.ts: la frase n sale cuando has bajado n tramos). Todo sale de UN número, q:
 *    -1 → 0  la vagoneta entra rodando por la izquierda y frena debajo de la mascota (frase 0);
 *     0 → last  va de parada en parada: arranca al final de cada tramo y llega justo cuando sale la frase
 *              (la vagoneta se queda quieta en pantalla; lo que se mueve son los letreros y la vía);
 *    last → last + 1  con la última frase se va por la derecha y la mascota se queda.
 *  Suena un "ding-dong" al llegar a cada parada (solo hacia delante) y la mascota da un saltito al subir y al
 *  bajar (evento 'guide-hop'). Con "reducir movimiento" salta de una parada a otra. */
function ride() {
  const stage = document.querySelector<HTMLElement>('[data-ride]');
  const sec = stage?.closest<HTMLElement>('.screen');
  const cart = sec?.querySelector<HTMLElement>('.cart');
  if (!stage || !sec || !cart) return;
  const lines = Number(stage.dataset.lines) || 1;
  const signs = [...stage.querySelectorAll<HTMLElement>('.sign')];
  const last = signs.length - 1;
  const pats = [...cart.querySelectorAll<SVGPatternElement>('pattern')];
  const clamp = (k: number) => Math.min(1, Math.max(0, k));
  const smooth = (k: number) => { const c = clamp(k); return c * c * (3 - 2 * c); };
  const easeOut = (k: number) => 1 - (1 - clamp(k)) ** 3;
  const easeIn = (k: number) => clamp(k) ** 3;

  // en píxeles: cuánto se desplaza la vagoneta para entrar entera por la izquierda y para irse por la derecha
  let txIn = -3000, txOut = 3000, unit = 1, span = innerWidth;
  const layout = () => {
    const left = cart.offsetLeft, width = cart.offsetWidth;
    txIn = -(left + width) - 20;
    txOut = innerWidth - left + 20;
    unit = width / 132; // px por unidad del dibujo (viewBox de 132)
    span = stage.clientWidth; // --s: 100vw
    // los puntos de la chapa, de 2 px de verdad (el dibujo está escalado), como los de la mascota
    pats.forEach((pt) => pt.setAttribute('patternTransform', `scale(${(1 / unit).toFixed(4)})`));
  };

  // q según el scroll (u = tramos bajados en la sección)
  const goal = () => {
    const r = sec.getBoundingClientRect(), mid = innerHeight * 0.5;
    const seg = Math.max(1, r.height - mid) / lines;
    const u = (mid - r.top) / seg;
    if (reduced) {
      if (u < 0.8) return -1;
      if (u >= lines - 0.2) return last + 1;
      const k = Math.floor(u - 1), f = u - 1 - k;
      return Math.min(last, Math.max(0, k + (f >= 0.8 ? 1 : 0)));
    }
    if (u < 1) return -1 + easeOut((u - 0.35) / 0.65); // llega (frenando) cuando sale la frase 1
    if (u >= last + 1) return last + easeIn((u - last - 1.3) / 0.6); // se va con la última frase
    const k = Math.floor(u - 1), f = u - 1 - k;
    return Math.min(last, k + smooth((f - 0.6) / 0.4));
  };

  let cur = NaN, arrived = -2, aboard = false, raf = 0, prev = 0, t = 0;
  const place = (q: number, speed: number) => {
    const pos = Math.min(last, Math.max(0, q)); // parada (los letreros)
    const tx = q < 0 ? txIn * -q : q > last ? txOut * (q - last) : 0;
    const dist = pos * span + tx; // lo que ha rodado (para girar las ruedas y pasar las traviesas)
    sec.style.setProperty('--tx', `${tx.toFixed(1)}px`);
    sec.style.setProperty('--wx', pos.toFixed(4));
    sec.style.setProperty('--wheel', `${((dist / (unit * 6.6)) * 57.2958).toFixed(1)}deg`);
    sec.style.setProperty('--run', `${(-pos * span).toFixed(1)}px`);
    // traqueteo mientras va rápido
    const bob = reduced ? 0 : Math.sin(t * 34) * Math.min(1, speed * 0.9) * 1.2;
    sec.style.setProperty('--bob', `${bob.toFixed(2)}px`);
    const stopped = q >= -0.02 && q <= last + 0.02;
    signs.forEach((s, n) => s.classList.toggle('here', stopped && Math.abs(pos - n) < 0.2));
    // "ding-dong" al llegar a una parada nueva (solo hacia delante)
    const near = Math.round(q);
    if (near >= 0 && near <= last && Math.abs(q - near) < 0.02 && near !== arrived) { if (near > arrived) sfx.chime(); arrived = near; }
    if (q < -0.5) arrived = -2;
    // saltito de la mascota al subirse (la vagoneta llega debajo) y al bajarse (se va)
    const on = q > -0.12 && q < last + 0.12;
    if (on !== aboard) { aboard = on; if (!Number.isNaN(cur) && !reduced) dispatchEvent(new Event('guide-hop')); }
  };
  const frame = (now: number) => {
    raf = 0;
    const dt = prev ? Math.min(0.1, (now - prev) / 1000) : 0;
    prev = now;
    t += dt;
    const to = goal();
    const was = cur;
    cur = Number.isNaN(cur) || reduced ? to : cur + (to - cur) * (1 - Math.exp(-dt * 7));
    if (Math.abs(to - cur) < 0.0005) cur = to;
    const speed = dt && !Number.isNaN(was) ? Math.abs(cur - was) / dt : 0;
    place(cur, speed);
    if (cur !== to || speed > 0.01) raf = requestAnimationFrame(frame); else prev = 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const relayout = () => { layout(); const q = Number.isNaN(cur) ? goal() : cur; aboard = q > -0.12 && q < last + 0.12; place(q, 0); kick(); };
  addEventListener('scroll', kick, { passive: true });
  new ResizeObserver(relayout).observe(stage);
  new ResizeObserver(relayout).observe(cart);
  relayout();
}

awayTitle();
trickButtons();
riseIn();
reveals();
fitStages();
fillWords();
ride();
