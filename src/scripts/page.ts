// ─────────────────────────────────────────────────────────────
//  Efectos de la página (los carga Layout.astro). La mascota y sus
//  bocadillos van aparte, en components/guide.
// ─────────────────────────────────────────────────────────────
import { sfx } from '../lib/sound';
import { THROW } from '../components/mascot/deal';
import { calm } from '../lib/motion';

const root = document.documentElement;
const reduced = calm(); // reducir movimiento (modo calma): sin vuelos ni saltos; los fundidos se quedan

/** Si te vas a otra pestaña, la nuestra dice "Te espero aquí" (en su idioma) y su icono se duerme: cada favicon
 *  pasa a su versión "-zz" (los mismos píxeles con los ojos cerrados). Al volver, los abre */
function awayTitle() {
  const title = document.title;
  const icons = [...document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]')];
  const awake = icons.map((l) => l.getAttribute('href')!);
  // /favicon-16.png?v=1a2b → /favicon-16-zz.png?v=1a2b (la huella ?v= la pone Favicons.astro)
  const asleep = awake.map((h) => h.replace(/(\.\w+)(?=\?|$)/, '-zz$1'));
  // que ya estén en la caché cuando te vayas: así cierra los ojos al momento
  addEventListener('load', () => asleep.forEach((h) => { new Image().src = h; }), { once: true });
  document.addEventListener('visibilitychange', () => {
    document.title = document.hidden ? root.dataset.away! : title;
    icons.forEach((l, i) => l.setAttribute('href', document.hidden ? asleep[i] : awake[i]));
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
    if (narrow.matches) { // de cuando asoma por encima de la mascota (85 % de la pantalla) a cuando acaba al 55 %
      const r = f.el.getBoundingClientRect(), vh = innerHeight;
      return Math.round(Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.3))) * f.words.length);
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
      const r = f.sec.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) { // fuera de la pantalla (p. ej. tras un salto): al momento y sin sonido
        f.words.forEach((w, i) => w.classList.toggle('on', i < to));
        f.shown = to;
        continue;
      }
      f.acc += dt * RATE;
      const step = Math.min(Math.abs(to - f.shown), Math.floor(f.acc));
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

/** Trayectoria: cartas de presentación (Path.astro). Van al ritmo de los bocadillos de la mascota (mismas cuentas
 *  que guide/useTour.ts: la frase n sale cuando has bajado n tramos). Todo sale de UN número, q (la carta de
 *  arriba): durante la frase 0 la mascota lanza la primera, que cae cuando sale la frase 1; luego, al final de
 *  cada tramo, lanza la siguiente, que cae justo con su frase. q sigue al scroll con un muelle.
 *  La mascota tiene las cartas en la mano (el abanico en una y la siguiente en la otra) y el lanzamiento también va
 *  con el scroll: cada fotograma el script le pasa q (evento 'guide-cards') y ella coloca el brazo y las cartas
 *  (mascot/deal.ts: coge impulso, estira el brazo y la SUELTA en p = RELEASE). Justo al soltarla, la mascota
 *  contesta dónde tenía la carta (centro, ancho y giro en la pantalla) y la de la página sale de ahí: la misma
 *  carta (con los mismos puntos), del mismo tamaño y con el mismo giro.
 *  Cada carta k: con su avance f = q - k + 1, desde RELEASE vuela en arco desde la mano, creciendo, girando y boca
 *  abajo; a medio camino se da la vuelta y cae un pelín torcida en f = 1. Cuando llega otra encima (d = q - k)
 *  "pasa": gira hacia la mascota alrededor de un punto por debajo (--fan grados por carta, --pivot) y forman un
 *  abanico (con --shift, centrado: se abre a los dos lados). Al subir, todo se deshace y vuelven a la mano.
 *  El dithering: el filtro de puntos (DitherDefs) va en .dith, que solo se traslada (en píxeles enteros): el giro y
 *  el tamaño van por dentro (.turn), así los puntos siempre quedan alineados con la pantalla, como los de la
 *  mascota. La sombra de puntos (.shade) cae siempre abajo a la derecha y se separa de la carta mientras vuela.
 *  Al soltarla suena un "fsh" y al caer un "tac" (solo hacia delante). Con "reducir movimiento", aparecen en su sitio. */
function cards() {
  const stage = document.querySelector<HTMLElement>('[data-cards]');
  const sec = stage?.closest<HTMLElement>('.screen');
  if (!stage || !sec) return;
  const lines = Number(stage.dataset.lines) || 1;
  type From = { x: number; y: number; s: number; a: number }; // de dónde sale (en el cuadrado): centro, escala y giro
  const els = [...stage.querySelectorAll<HTMLElement>('.card')].map((el) => ({
    el, turns: [...el.querySelectorAll<HTMLElement>('.turn')], shade: el.querySelector<HTMLElement>('.shade'),
    tilt: parseFloat(el.style.getPropertyValue('--t0')) || 0,
    x: 0, y: 0, w: 0, h: 0, // centro y medidas de la carta en reposo (dentro del cuadrado)
    from: null as From | null, // dónde la tenía la mascota al soltarla
  }));
  const total = els.length, last = total - 1;
  const R = THROW.RELEASE;
  const clamp = (k: number) => Math.min(1, Math.max(0, k));
  const smooth = (k: number) => { const c = clamp(k); return c * c * (3 - 2 * c); };
  const px = (v: number) => Math.round(v * devicePixelRatio) / devicePixelRatio; // en píxeles enteros: puntos nítidos
  const W = 6.5;    // muelle de q (más bajo = más lento)
  const SPIN = 300; // grados que gira en el aire (si no se sabe cómo la tenía en la mano)
  let fan = 8, pivot = 0.95, shift = 0, shade = 6;

  // q según el scroll (u = tramos bajados en la sección)
  const goal = () => {
    const r = sec.getBoundingClientRect(), mid = innerHeight * 0.5;
    const seg = Math.max(1, r.height - mid) / lines;
    const u = (mid - r.top) / seg;
    if (reduced) {
      if (u < 0.8) return -1;
      const k = Math.floor(u - 1), f = u - 1 - k;
      return Math.min(last, Math.max(0, k + (f >= 0.8 ? 1 : 0)));
    }
    if (u < 1) return -1 + smooth((u - 0.4) / 0.6); // la primera cae cuando sale la frase 1
    const k = Math.floor(u - 1), f = u - 1 - k;
    return Math.min(last, k + smooth((f - 0.55) / 0.45));
  };
  const measure = () => {
    const cs = getComputedStyle(stage);
    fan = parseFloat(cs.getPropertyValue('--fan')) || 8;
    pivot = parseFloat(cs.getPropertyValue('--pivot')) || 0.95;
    shift = parseFloat(cs.getPropertyValue('--shift')) || 0;
    shade = parseFloat(cs.getPropertyValue('--shade')) || 6;
    els.forEach((c) => { c.w = c.el.offsetWidth; c.h = c.el.offsetHeight; c.x = c.el.offsetLeft + c.w / 2; c.y = c.el.offsetTop + c.h / 2; });
  };
  /** Le dice a la mascota por dónde va el reparto; con want, contesta dónde tiene la carta en la mano (o dónde la
   *  tendría al soltarla) */
  const tell = (want: boolean) => {
    const detail: { q: number; total: number; want: boolean; at?: { x: number; y: number; w: number; angle: number } | null } = { q, total, want };
    dispatchEvent(new CustomEvent('guide-cards', { detail }));
    return detail.at ?? null;
  };

  let q = NaN, v = 0, raf = 0, prev = 0, out = -1, landed = -1;
  const frame = (now: number) => {
    raf = 0;
    const dt = prev ? Math.min(0.05, (now - prev) / 1000) : 0;
    prev = now;
    const to = goal();
    const jump = Number.isNaN(q) || reduced || Math.abs(to - q) > 1.5; // al cargar o tras un salto: sin vuelo ni sonido
    if (jump) { q = to; v = 0; }
    else {
      v += (W * W * (to - q) - 2 * W * v) * dt; q += v * dt;
      if (Math.abs(to - q) < 0.0005 && Math.abs(v) < 0.002) { q = to; v = 0; }
    }
    const st = stage.getBoundingClientRect();
    // cartas que ya ha soltado; al soltar una (hacia delante), la de la página sale de donde la tenía en la mano
    const gone = Math.max(0, Math.min(total, Math.floor(q + 1 - R + 1e-6) + 1));
    const thrown = gone === out + 1 && out >= 0 && !jump && dt > 0;
    const lost = els.some((c, k) => !c.from && q - k + 1 >= R && q - k + 1 < 1); // vuela sin saber de dónde salió
    const at = tell(thrown || lost);
    const conv = (a: NonNullable<typeof at>, c: (typeof els)[number]): From => ({ x: a.x - st.left, y: a.y - st.top, s: a.w / c.w, a: a.angle });
    if (thrown) { const c = els[gone - 1]; c.from = at && c.w ? conv(at, c) : null; sfx.flick(); }
    out = gone;
    // si no se sabe dónde la tenía: más o menos donde está su mano (al lado de la figura, a la altura del pecho)
    const fig = document.querySelector('.g-figure')?.getBoundingClientRect();
    const right = !fig || fig.left + fig.width / 2 < innerWidth / 2; // la mascota está a la izquierda: lanza hacia la derecha
    const guess: From = {
      x: fig ? fig.left + fig.width * (right ? 1.05 : -0.05) - st.left : -80,
      y: fig ? Math.min(innerHeight * 0.95, fig.top + fig.height * 0.5) - st.top : innerHeight * 0.7,
      s: 0.15, a: 0,
    };
    els.forEach((c, k) => {
      const f = clamp(q - k + 1);   // su lanzamiento: hasta RELEASE, en la mano · 1 = en el tapete
      const d = Math.max(0, q - k); // cartas que tiene encima (continuo): el abanico
      if (f < R) { c.el.style.opacity = '0'; c.from = null; return; } // (otra vez) en la mano de la mascota
      if (!c.from && at && c.w && f < 1) c.from = conv(at, c);
      c.el.style.opacity = '';
      // grados (negativo = hacia la mascota); con --shift, todo el abanico gira hacia el otro lado y queda centrado
      const th = c.tilt * (1 - Math.min(1, d)) - fan * Math.min(d, last) + fan * shift * Math.min(last, Math.max(0, q));
      const r = (th * Math.PI) / 180, hp = pivot * c.h;
      let x = hp * Math.sin(r), y = hp * (1 - Math.cos(r)), s = 1, rot = th, sx = 1, back = false, e = 1;
      if (f < 1) { // en el aire: arco desde la mano, creciendo, girando y dándose la vuelta a medio camino
        const fl = (f - R) / (1 - R);
        const F = c.from ?? { ...guess, a: th - (right ? SPIN : -SPIN) };
        e = 1 - (1 - fl) ** 2; // sale rápida (la acaba de lanzar) y frena al caer
        const ax = F.x - c.x, ay = F.y - c.y;
        // el punto alto del arco: poco más alto que el destino (sale hacia arriba y hacia las cartas, como el brazo)
        const bx = (ax + x) / 2, by = Math.min(ay, y) - Math.hypot(ax - x, ay - y) * 0.12;
        x = (1 - e) ** 2 * ax + 2 * (1 - e) * e * bx + e * e * x;
        y = (1 - e) ** 2 * ay + 2 * (1 - e) * e * by + e * e * y;
        s = F.s + (1 - F.s) * e;
        // desde la mano: con el giro que tenía, más una vuelta entera en el aire
        const a0 = c.from ? F.a - (right ? 360 : -360) : F.a;
        rot = a0 + (th - a0) * e;
        const flip = smooth((fl - 0.15) / 0.6); // 0 = boca abajo (como en la mano) · 1 = boca arriba
        sx = Math.max(0.03, Math.abs(Math.cos(Math.PI * (1 - flip))));
        back = flip < 0.5;
      }
      c.el.style.transform = `translate(${px(x)}px, ${px(y)}px)`;
      const tf = `rotate(${rot.toFixed(2)}deg) scale(${(s * sx).toFixed(4)}, ${s.toFixed(4)})`;
      c.turns.forEach((t) => { t.style.transform = tf; });
      if (c.shade) { // la sombra, en la pantalla siempre abajo a la derecha (por dentro del giro: se deshace)
        const D = shade * e, a = (rot * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
        c.shade.style.translate = `${((D * ca + D * sa) / (s * sx)).toFixed(2)}px ${((D * ca - D * sa) / s).toFixed(2)}px`;
      }
      c.el.toggleAttribute('data-back', back);
    });
    // cae una carta (llega al tapete): "tac", solo hacia delante
    const down = Math.floor(q + 0.02);
    if (down > landed && !jump && dt && down >= 0) sfx.card();
    landed = down;
    if (q !== to) raf = requestAnimationFrame(frame); else prev = 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', () => { measure(); kick(); });
  addEventListener('guide-ready', () => { out = -1; kick(); }); // la mascota acaba de cargar: que sepa por dónde va
  document.fonts?.ready.then(() => { measure(); kick(); });
  measure();
  kick();
}

/** Ajusta el contenido a su cuadrado. En móvil, lo que no cabe se encoge (zoom) en vez de cortarse ([data-fit]: Stack y
 *  Contacto); en escritorio, las tarjetas de Stack crecen para llenar el hueco ([data-grow]).
 *  El hueco: la pantalla (la más pequeña, con las barras del navegador) menos el relleno del cuadrado */
function fitContent() {
  const els = [...document.querySelectorAll<HTMLElement>('[data-fit]')];
  const narrow = matchMedia('(max-width: 720px)');
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:100svh;visibility:hidden;pointer-events:none';
  document.body.append(probe);
  const fit = () => els.forEach((el) => {
    el.style.zoom = '';
    if (!narrow.matches) return;
    const st = el.closest<HTMLElement>('.stage') ?? el.parentElement!;
    const cs = getComputedStyle(st);
    const room = probe.offsetHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (el.offsetHeight > room) el.style.zoom = String(Math.max(0.6, room / el.offsetHeight).toFixed(3));
  });
  // En escritorio, al revés ([data-grow]: las tarjetas de Stack): en pantallas muy anchas los tamaños (en vw) llegan a
  // su tope y sobraba media pantalla. Crecen (zoom) hasta llenar el hueco que queda bajo el título, sin pasar de
  // GROW_MAX ni quedarse más estrechas que GROW_W px (con menos, "Raspberry Pi" ya salta de línea). En 1440 no
  // crecen (ahí ya se ven bien). Si al crecer algún texto salta de línea y no cabe, se mide y se corrige
  const GROW_MAX = 1.6, GROW_W = 1550;
  const grow = () => document.querySelectorAll<HTMLElement>('[data-grow]').forEach((el) => {
    el.style.zoom = '';
    if (narrow.matches) return;
    const st = el.closest<HTMLElement>('.stage') ?? el.parentElement!;
    const top = el.getBoundingClientRect().top - st.getBoundingClientRect().top;
    const room = probe.offsetHeight - parseFloat(getComputedStyle(st).paddingBottom) - top;
    let z = Math.min(GROW_MAX, room / el.offsetHeight, el.offsetWidth / GROW_W);
    for (let i = 0; i < 4 && z > 1.02; i++) {
      el.style.zoom = z.toFixed(3);
      const h = el.getBoundingClientRect().height;
      if (h <= room + 1) return;
      z *= room / h;
    }
    el.style.zoom = '';
  });
  const all = () => { fit(); grow(); };
  addEventListener('resize', all);
  document.fonts?.ready.then(all);
  all();
}

/** "Hablemos ↓" (enlaces a #contact): el contacto es la última pantalla y su última frase ("Si te gusta lo que hago,
 *  escríbeme…") sale al final de su pista. El ancla normal deja arriba de la sección, con la mascota en la primera
 *  ("Hasta aquí el recorrido"), como a medias: se salta al final de la página. Sin scroll suave (decidido por Alex);
 *  useTour lo ve como un salto y coloca la mascota y el bocadillo al momento */
function toEnd() {
  const end = () => scrollTo(0, document.documentElement.scrollHeight);
  document.querySelectorAll<HTMLAnchorElement>('a[href="#contact"]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    if (location.hash !== '#contact') history.pushState(null, '', '#contact');
    end();
  }));
  // entrando con el enlace ya puesto (…/es/#contact), cuando la página ya tiene su alto, o cambiándolo a mano en la barra
  if (location.hash === '#contact') addEventListener('load', () => requestAnimationFrame(end), { once: true });
  addEventListener('hashchange', () => { if (location.hash === '#contact') end(); });
}

/** El corcho escondido del contacto: al tocarlo, se hunde, la mascota se tira al agua y se pasa al laguito (la zona
 *  personal, dive.ts). Con Ctrl, Mayús… (abrir en otra pestaña) va como un enlace normal. De vuelta del laguito
 *  (html.water = 'surface'), el agua que tapa la pantalla baja. Va en el hueco entre "© … Alex Correa" y "Vísteme":
 *  aquí se mide (--float-x y, para el móvil, --float-y: el borde de abajo de esa fila) */
function hook() {
  const a = document.querySelector<HTMLAnchorElement>('[data-hook]');
  const copy = document.querySelector<HTMLElement>('#contact .bottom .small'), dress = copy?.nextElementSibling;
  const stage = a?.parentElement;
  const place = () => {
    if (!a || !copy || !dress || !stage) return;
    const s = stage.getBoundingClientRect(), l = copy.getBoundingClientRect(), r = dress.getBoundingClientRect();
    a.style.setProperty('--float-x', `${Math.round((l.right + r.left) / 2 - s.left)}px`);
    a.style.setProperty('--float-y', `${Math.round(l.bottom - s.top)}px`);
  };
  place();
  addEventListener('resize', place);
  addEventListener('load', () => requestAnimationFrame(place));
  addEventListener('guide-reach', place);
  document.fonts?.ready.then(place);
  let plop = 0;
  a?.addEventListener('pointerenter', () => { if (performance.now() - plop > 1500) { plop = performance.now(); sfx.plop(); } });
  a?.addEventListener('click', (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    import('./dive').then(({ dive }) => dive(a.href, a));
  });
  if (root.dataset.water === 'surface') import('./dive').then(({ drain }) => drain());
}

awayTitle();
trickButtons();
toEnd();
hook();
riseIn();
reveals();
fitStages();
fillWords();
cards();
fitContent();
