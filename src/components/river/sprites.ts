// ─────────────────────────────────────────────────────────────
//  Los peces del laguito EN 2D (pedido por Alex: los de 3D le parecían
//  cutres; como los de la pesca de Wii Play, dibujos planos y gorditos, con
//  contorno de tinta). Cada uno se dibuja aquí en vectorial (canvas 2D:
//  cuerpo, aletas, ojo grande, sus rayas, manchas o escamas) mirando a la
//  derecha, y luego se pasa a PUNTOS como todo lo demás: el brillo de cada punto
//  se reparte en unos pocos tonos con la matriz de Bayer 4×4 de la mascota
//  (como cel.ts) y alrededor lleva un contorno de tinta.
//  · makeSprite(id, ancho en puntos) → sus fotogramas: la cola se mueve (las
//    columnas de atrás se desplazan con una onda; la anguila, entera) y el
//    cangrejo abre y cierra las pinzas. Se guardan: cada tamaño se pinta una vez.
//  Lo usan lo que sale del agua (river.ts: salta y se enseña en medio de la
//  pantalla) y la pecera (tank.ts y journal.ts: donde nadan y sus fichas).
// ─────────────────────────────────────────────────────────────
import type { FishId } from './catalog';

export const FISH_IDS: FishId[] = ['goldfish', 'perch', 'crayfish', 'trout', 'koi', 'eel', 'pike', 'sturgeon', 'wels'];

const INK = '#0b0b0c';
const LEVELS = 4;     // los tonos del brillo (como cel.ts → DITHER_LEVELS)
const FRAMES = 8;     // los fotogramas de cada vuelta de la cola
const SS = 4;         // se dibuja 4 veces más grande y se reduce (bordes limpios)
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

type C2 = CanvasRenderingContext2D;
/** Cómo es cada uno: lo alto respecto a lo largo (aspect), cómo se mueve (wave: la cola · eel: entero · claws: las
 *  pinzas) y su dibujo (en una caja de 1 de largo: x de -0.5, la cola, a 0.5, el morro; y hacia abajo; t = 0 → 1, la
 *  vuelta de la animación) */
interface Art { aspect: number; move: 'tail' | 'eel' | 'claws'; draw(c: C2, t: number): void }

// ── Piezas ──
const LW = 0.016; // el grosor de las líneas (en partes del largo)
function stroke(c: C2, p: Path2D, w = LW, col = INK) { c.lineWidth = w; c.strokeStyle = col; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(p); }
function fill(c: C2, p: Path2D, col: string | CanvasGradient) { c.fillStyle = col; c.fill(p); }
/** Un degradado de arriba (lomo) a abajo (tripa) */
function grad(c: C2, y0: number, y1: number, stops: [number, string][]) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  for (const [k, col] of stops) g.addColorStop(k, col);
  return g;
}
/** El ojo: grande y redondo (como los de Wii Play), con la pupila hacia delante y su brillo */
function eye(c: C2, x: number, y: number, r: number, look = 0.28) {
  const p = new Path2D(); p.arc(x, y, r, 0, Math.PI * 2);
  fill(c, p, '#ffffff'); stroke(c, p, LW * 0.85);
  const q = new Path2D(); q.arc(x + r * look, y, r * 0.56, 0, Math.PI * 2);
  fill(c, q, INK);
  const h = new Path2D(); h.arc(x + r * look - r * 0.18, y - r * 0.2, r * 0.17, 0, Math.PI * 2);
  fill(c, h, '#ffffff');
}
/** Un cuerpo de pez: del morro (x0, ny) a la cola (x1), lo alto arriba (h) y abajo (hb), dónde está lo más alto (px) y
 *  lo alto del pedúnculo (tw) */
function bodyPath(o: { x0: number; x1: number; h: number; hb: number; px: number; tw: number; ny?: number; snout?: number }) {
  const { x0, x1, h, hb, px, tw } = o, ny = o.ny ?? 0, sn = o.snout ?? 0.7;
  const p = new Path2D();
  p.moveTo(x0, ny);
  p.bezierCurveTo(x0 - 0.01, ny - h * sn, px + (x0 - px) * 0.5, -h, px, -h);
  p.bezierCurveTo(px - (px - x1) * 0.5, -h, x1 + 0.06, -tw, x1, -tw);
  p.lineTo(x1, tw);
  p.bezierCurveTo(x1 + 0.06, tw, px - (px - x1) * 0.45, hb, px, hb);
  p.bezierCurveTo(px + (x0 - px) * 0.55, hb, x0 - 0.01, ny + hb * sn * 0.8, x0, ny);
  p.closePath();
  return p;
}
/** La cola: de la base (x1, ±tw) al final (xe), abierta (sp) y con la muesca (fork: hacia dentro; negativo = redonda) */
function tailPath(x1: number, tw: number, xe: number, sp: number, fork: number) {
  const p = new Path2D();
  p.moveTo(x1 + 0.03, -tw * 0.9);
  p.quadraticCurveTo(x1 - (x1 - xe) * 0.4, -sp * 0.75, xe, -sp);
  p.quadraticCurveTo(xe + fork, 0, xe, sp);
  p.quadraticCurveTo(x1 - (x1 - xe) * 0.4, sp * 0.75, x1 + 0.03, tw * 0.9);
  p.closePath();
  return p;
}
/** Una aleta (un abanico de puntos: base, punta(s)) con sus radios */
function finPath(pts: [number, number][]) {
  const p = new Path2D();
  p.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) p.lineTo(...pts[i]);
  p.closePath();
  return p;
}
function smoothFin(base0: [number, number], tip: [number, number], base1: [number, number], bulge = 0.4) {
  const p = new Path2D();
  p.moveTo(...base0);
  p.quadraticCurveTo(base0[0] + (tip[0] - base0[0]) * bulge, tip[1], tip[0], tip[1]);
  p.quadraticCurveTo(tip[0] + (base1[0] - tip[0]) * 0.3, base1[1] + (tip[1] - base1[1]) * 0.3, base1[0], base1[1]);
  p.closePath();
  return p;
}
/** Los radios de una aleta: rayitas de la base hacia fuera */
function rays(c: C2, from: [number, number], tos: [number, number][], col: string, w = LW * 0.55) {
  const p = new Path2D();
  for (const t of tos) { p.moveTo(...from); p.lineTo(from[0] + (t[0] - from[0]) * 0.85, from[1] + (t[1] - from[1]) * 0.85); }
  stroke(c, p, w, col);
}
function gill(c: C2, x: number, y0: number, y1: number, bow = 0.04) {
  const p = new Path2D(); p.moveTo(x, y0); p.quadraticCurveTo(x + bow, (y0 + y1) / 2, x, y1);
  stroke(c, p, LW * 0.8);
}
function line(c: C2, pts: [number, number][], w = LW * 0.8, col = INK) {
  const p = new Path2D(); p.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) p.lineTo(...pts[i]);
  stroke(c, p, w, col);
}
function curve(c: C2, a: [number, number], ctl: [number, number], b: [number, number], w = LW * 0.8, col = INK) {
  const p = new Path2D(); p.moveTo(...a); p.quadraticCurveTo(...ctl, ...b); stroke(c, p, w, col);
}
function dot(c: C2, x: number, y: number, r: number, col: string) { const p = new Path2D(); p.ellipse(x, y, r, r * 0.85, 0, 0, Math.PI * 2); fill(c, p, col); }
/** Lo que se dibuja dentro del cuerpo (rayas, manchas, escamas) */
function inside(c: C2, body: Path2D, f: () => void) { c.save(); c.clip(body); f(); c.restore(); }
/** El brillo del lomo (como los peces de Wii Play: un reflejo blanco, alargado, arriba y hacia delante) */
function shine(c: C2, body: Path2D, x: number, y: number, rx: number, ry: number, a = 0.45) {
  inside(c, body, () => { const p = new Path2D(); p.ellipse(x, y, rx, ry, -0.12, 0, Math.PI * 2); fill(c, p, `rgba(255,255,255,${a})`); });
}
/** Un poco de vaivén para las aletas pequeñas (t: 0 → 1) */
const flap = (t: number, k = 1) => Math.sin(t * Math.PI * 2) * 0.012 * k;

// ── Los peces ──
const ART: Record<FishId, Art> = {
  // el carpín dorado: rechoncho, naranja y con la cola grande, de velo
  goldfish: {
    aspect: 0.78, move: 'tail',
    draw(c, t) {
      const tail = new Path2D();
      tail.moveTo(-0.16, -0.06);
      tail.bezierCurveTo(-0.3, -0.3, -0.46, -0.36, -0.49, -0.27);
      tail.bezierCurveTo(-0.44, -0.14, -0.42, -0.04, -0.33, 0.0);
      tail.bezierCurveTo(-0.42, 0.06, -0.46, 0.18, -0.49, 0.3);
      tail.bezierCurveTo(-0.44, 0.38, -0.3, 0.32, -0.16, 0.07);
      tail.closePath();
      fill(c, tail, grad(c, -0.35, 0.35, [[0, '#ffb24d'], [0.5, '#ffd88f'], [1, '#ffb24d']]));
      rays(c, [-0.17, 0], [[-0.46, -0.28], [-0.47, -0.16], [-0.42, -0.06], [-0.42, 0.08], [-0.47, 0.2], [-0.46, 0.3]], '#e07a1c');
      stroke(c, tail);
      const dorsal = smoothFin([0.02, -0.2], [-0.12, -0.36 + flap(t)], [-0.16, -0.12], 0.5);
      fill(c, dorsal, '#ff9a3a'); rays(c, [-0.04, -0.17], [[-0.1, -0.33], [-0.13, -0.26], [-0.15, -0.18]], '#d9691a'); stroke(c, dorsal);
      const anal = smoothFin([-0.02, 0.18], [-0.12, 0.3], [-0.14, 0.12], 0.4);
      fill(c, anal, '#ff9a3a'); stroke(c, anal);
      const body = bodyPath({ x0: 0.34, x1: -0.17, h: 0.24, hb: 0.23, px: 0.06, tw: 0.08, ny: 0.03 });
      fill(c, body, grad(c, -0.24, 0.24, [[0, '#f0711c'], [0.55, '#ff9c3a'], [1, '#ffd890']]));
      inside(c, body, () => { // escamas: arquitos más claros, al tresbolillo
        for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) {
          const x = 0.1 - k * 0.075 + (r % 2) * 0.037, y = -0.1 + r * 0.07;
          curve(c, [x, y - 0.03], [x - 0.03, y], [x, y + 0.03], LW * 0.5, '#ffbf6a');
        }
      });
      shine(c, body, 0.1, -0.15, 0.13, 0.035);
      stroke(c, body);
      const pect = smoothFin([0.15, 0.06], [0.06, 0.18 + flap(t, 2)], [0.1, 0.04], 0.5);
      fill(c, pect, '#ffc06a'); stroke(c, pect, LW * 0.8);
      gill(c, 0.2, -0.13, 0.15);
      eye(c, 0.24, -0.04, 0.058);
      curve(c, [0.33, 0.06], [0.305, 0.075], [0.29, 0.055]); // la boca
    },
  },
  // la perca: verde con rayas oscuras, la aleta de arriba llena de pinchos y las de abajo naranjas
  perch: {
    aspect: 0.6, move: 'tail',
    draw(c, t) {
      const tail = tailPath(-0.32, 0.06, -0.5, 0.17, 0.06);
      fill(c, tail, '#e8823a'); rays(c, [-0.33, 0], [[-0.49, -0.15], [-0.47, -0.07], [-0.45, 0], [-0.47, 0.07], [-0.49, 0.15]], '#b8571c'); stroke(c, tail);
      // la aleta de los pinchos (delante) y la blanda (detrás)
      const spiny = new Path2D();
      spiny.moveTo(0.14, -0.16);
      const sp: [number, number][] = [[0.12, -0.3], [0.08, -0.22], [0.05, -0.33], [0.01, -0.23], [-0.02, -0.34], [-0.06, -0.23], [-0.09, -0.31], [-0.12, -0.2]];
      for (const p of sp) spiny.lineTo(p[0], p[1] + flap(t) * 0.5);
      spiny.lineTo(-0.13, -0.17); spiny.closePath();
      fill(c, spiny, '#7f8d3a'); stroke(c, spiny, LW * 0.85);
      dot(c, -0.08, -0.23, 0.022, INK);
      const soft = smoothFin([-0.13, -0.17], [-0.2, -0.28], [-0.27, -0.1], 0.5);
      fill(c, soft, '#9aa647'); stroke(c, soft, LW * 0.85);
      const anal = smoothFin([-0.12, 0.15], [-0.2, 0.25], [-0.25, 0.09], 0.4);
      fill(c, anal, '#f07a35'); stroke(c, anal, LW * 0.85);
      const body = bodyPath({ x0: 0.44, x1: -0.33, h: 0.19, hb: 0.17, px: 0.02, tw: 0.06, ny: 0.02 });
      fill(c, body, grad(c, -0.19, 0.18, [[0, '#6f7f2c'], [0.5, '#b4bf55'], [1, '#f0e2a0']]));
      inside(c, body, () => { // las rayas, como un tigre
        for (const x of [0.17, 0.07, -0.03, -0.13, -0.22]) {
          const p = new Path2D(); p.moveTo(x + 0.03, -0.22); p.quadraticCurveTo(x - 0.03, -0.05, x + 0.01, 0.07); p.lineTo(x - 0.035, 0.07); p.quadraticCurveTo(x - 0.07, -0.05, x - 0.02, -0.22); p.closePath();
          fill(c, p, '#3f4a1c');
        }
      });
      shine(c, body, 0.12, -0.13, 0.16, 0.03, 0.35);
      stroke(c, body);
      const pelvic = smoothFin([0.16, 0.13], [0.08, 0.27 + flap(t, 2)], [0.06, 0.15], 0.4);
      fill(c, pelvic, '#f06c2e'); stroke(c, pelvic, LW * 0.85);
      const pect = smoothFin([0.2, 0.04], [0.1, 0.13 + flap(t, 2)], [0.13, 0.02], 0.5);
      fill(c, pect, '#f0a056'); stroke(c, pect, LW * 0.8);
      gill(c, 0.25, -0.13, 0.13);
      eye(c, 0.33, -0.04, 0.052);
      curve(c, [0.44, 0.03], [0.4, 0.06], [0.37, 0.045]);
    },
  },
  // el cangrejo de río, visto desde arriba: el caparazón, la cola en abanico, las patas, las pinzas y las antenas
  crayfish: {
    aspect: 0.62, move: 'claws',
    draw(c, t) {
      const open = 0.2 + 0.25 * (0.5 - 0.5 * Math.cos(t * Math.PI * 2));
      const red = '#c4452a', dark = '#8a2a18', light = '#e57a52';
      // las antenas (largas, hacia delante)
      for (const sd of [-1, 1]) curve(c, [0.3, sd * 0.03], [0.48, sd * 0.06], [0.5, sd * 0.26], LW * 0.7);
      // las patas (cuatro por lado)
      for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) {
        const x = 0.13 - i * 0.065;
        line(c, [[x, sd * 0.07], [x - 0.02, sd * 0.16], [x - 0.05, sd * 0.2]], LW * 0.9);
      }
      // las pinzas (con su brazo)
      for (const sd of [-1, 1]) {
        line(c, [[0.22, sd * 0.06], [0.28, sd * 0.13], [0.33, sd * 0.15]], LW * 2.2, INK);
        line(c, [[0.22, sd * 0.06], [0.28, sd * 0.13], [0.33, sd * 0.15]], LW * 1.2, red);
        c.save(); c.translate(0.36, sd * 0.16);
        const fixed = new Path2D(); fixed.moveTo(-0.04, -0.035 * sd); fixed.quadraticCurveTo(0.08, -0.06 * sd, 0.13, -0.01 * sd); fixed.quadraticCurveTo(0.06, 0.0, -0.01, 0.03 * sd); fixed.closePath();
        c.save(); c.rotate(-sd * open * 0.5);
        fill(c, fixed, red); stroke(c, fixed, LW * 0.85); c.restore();
        const moving = new Path2D(); moving.moveTo(-0.02, 0.01 * sd); moving.quadraticCurveTo(0.06, 0.07 * sd, 0.11, 0.04 * sd); moving.quadraticCurveTo(0.05, 0.02 * sd, -0.02, 0.035 * sd); moving.closePath();
        c.save(); c.rotate(sd * open * 0.5);
        fill(c, moving, light); stroke(c, moving, LW * 0.85); c.restore();
        const palm = new Path2D(); palm.ellipse(-0.01, 0, 0.05, 0.04, 0, 0, Math.PI * 2);
        fill(c, palm, red); stroke(c, palm, LW * 0.85);
        c.restore();
      }
      // la cola: segmentos que se estrechan y el abanico al final
      const fan = new Path2D(); fan.moveTo(-0.33, -0.03); fan.quadraticCurveTo(-0.5, -0.12, -0.48, 0); fan.quadraticCurveTo(-0.5, 0.12, -0.33, 0.03); fan.closePath();
      fill(c, fan, light); stroke(c, fan);
      line(c, [[-0.36, 0], [-0.47, 0]], LW * 0.6, dark); line(c, [[-0.36, -0.02], [-0.46, -0.08]], LW * 0.6, dark); line(c, [[-0.36, 0.02], [-0.46, 0.08]], LW * 0.6, dark);
      for (let i = 0; i < 4; i++) {
        const x = -0.04 - i * 0.075, w = 0.085 - i * 0.012;
        const seg = new Path2D(); seg.roundRect(x - 0.075, -w, 0.085, w * 2, 0.025);
        fill(c, seg, i % 2 ? red : '#d15434'); stroke(c, seg, LW * 0.85);
      }
      // el caparazón (con el surco) y la cabeza en punta
      const shell = new Path2D(); shell.moveTo(0.33, 0); shell.quadraticCurveTo(0.26, -0.1, 0.12, -0.1); shell.quadraticCurveTo(-0.02, -0.1, -0.04, 0); shell.quadraticCurveTo(-0.02, 0.1, 0.12, 0.1); shell.quadraticCurveTo(0.26, 0.1, 0.33, 0); shell.closePath();
      fill(c, shell, grad(c, -0.1, 0.1, [[0, '#a6361f'], [0.45, '#e06a45'], [1, '#a6361f']]));
      stroke(c, shell);
      curve(c, [0.1, -0.08], [0.06, 0], [0.1, 0.08], LW * 0.6, dark);
      for (const sd of [-1, 1]) { dot(c, 0.27, sd * 0.045, 0.02, INK); dot(c, 0.265, sd * 0.05, 0.007, '#ffffff'); }
    },
  },
  // la trucha arcoíris: alargada, verde por arriba y plateada por abajo, con su franja rosa y puntitos negros
  trout: {
    aspect: 0.42, move: 'tail',
    draw(c, t) {
      const tail = tailPath(-0.34, 0.05, -0.5, 0.14, 0.04);
      fill(c, tail, '#7f9a6a'); inside(c, tail, () => { for (const [x, y] of [[-0.43, -0.07], [-0.46, 0.06], [-0.4, 0.02], [-0.47, -0.02]]) dot(c, x, y, 0.009, INK); }); stroke(c, tail);
      const dorsal = smoothFin([0.04, -0.12], [-0.06, -0.22 + flap(t)], [-0.12, -0.11], 0.5);
      fill(c, dorsal, '#86a06e'); inside(c, dorsal, () => { dot(c, -0.04, -0.15, 0.008, INK); dot(c, -0.08, -0.13, 0.008, INK); }); stroke(c, dorsal, LW * 0.85);
      const adipose = smoothFin([-0.22, -0.085], [-0.26, -0.13], [-0.28, -0.075], 0.5);
      fill(c, adipose, '#86a06e'); stroke(c, adipose, LW * 0.8);
      const anal = smoothFin([-0.17, 0.09], [-0.25, 0.17], [-0.27, 0.07], 0.4);
      fill(c, anal, '#e8d8d0'); stroke(c, anal, LW * 0.8);
      const body = bodyPath({ x0: 0.47, x1: -0.35, h: 0.13, hb: 0.12, px: 0.04, tw: 0.05, ny: 0.015, snout: 0.8 });
      fill(c, body, grad(c, -0.13, 0.12, [[0, '#4f6e3e'], [0.38, '#93ad78'], [0.55, '#dfe6e3'], [1, '#f5f6f2']]));
      inside(c, body, () => {
        const band = new Path2D(); band.moveTo(0.36, -0.01); band.quadraticCurveTo(0.0, -0.06, -0.36, -0.02); band.lineTo(-0.36, 0.03); band.quadraticCurveTo(0.0, 0.03, 0.36, 0.035); band.closePath();
        fill(c, band, '#ef6f98');
        const band2 = new Path2D(); band2.moveTo(0.3, 0.0); band2.quadraticCurveTo(0.0, -0.035, -0.34, 0.0); band2.lineTo(-0.34, 0.012); band2.quadraticCurveTo(0, -0.01, 0.3, 0.015); band2.closePath();
        fill(c, band2, '#ff9fbd');
        let s = 7;
        for (let i = 0; i < 26; i++) { s = (s * 9301 + 49297) % 233280; const u = s / 233280; s = (s * 9301 + 49297) % 233280; const v = s / 233280; dot(c, 0.3 - u * 0.62, -0.11 + v * 0.07, 0.008, '#1d2614'); }
      });
      shine(c, body, 0.14, -0.085, 0.18, 0.022, 0.35);
      stroke(c, body);
      const pect = smoothFin([0.24, 0.05], [0.14, 0.12 + flap(t, 2)], [0.17, 0.03], 0.5);
      fill(c, pect, '#f0d0c6'); stroke(c, pect, LW * 0.8);
      gill(c, 0.3, -0.09, 0.09, 0.03);
      eye(c, 0.38, -0.03, 0.04);
      curve(c, [0.47, 0.025], [0.43, 0.05], [0.4, 0.04]);
    },
  },
  // la carpa koi: blanca con manchas rojas (y alguna negra), los bigotes y las aletas largas
  koi: {
    aspect: 0.52, move: 'tail',
    draw(c, t) {
      const tail = new Path2D();
      tail.moveTo(-0.3, -0.05); tail.bezierCurveTo(-0.38, -0.12, -0.46, -0.24, -0.5, -0.22);
      tail.bezierCurveTo(-0.46, -0.1, -0.44, -0.02, -0.4, 0); tail.bezierCurveTo(-0.44, 0.03, -0.46, 0.12, -0.5, 0.22);
      tail.bezierCurveTo(-0.46, 0.24, -0.38, 0.12, -0.3, 0.05); tail.closePath();
      fill(c, tail, grad(c, -0.22, 0.22, [[0, '#ffffff'], [0.5, '#f4efe4'], [1, '#ffffff']])); rays(c, [-0.31, 0], [[-0.48, -0.2], [-0.46, -0.1], [-0.43, 0], [-0.46, 0.1], [-0.48, 0.2]], '#d8cfbf'); stroke(c, tail);
      const dorsal = smoothFin([0.1, -0.16], [-0.12, -0.26 + flap(t)], [-0.2, -0.1], 0.6);
      fill(c, dorsal, '#f7f2ea'); rays(c, [0.0, -0.15], [[-0.08, -0.24], [-0.13, -0.2], [-0.17, -0.13]], '#d8cfbf'); stroke(c, dorsal, LW * 0.85);
      const body = bodyPath({ x0: 0.44, x1: -0.31, h: 0.17, hb: 0.15, px: 0.06, tw: 0.055, ny: 0.03 });
      fill(c, body, grad(c, -0.17, 0.15, [[0, '#f2ede4'], [0.6, '#ffffff'], [1, '#f6f1e6']]));
      inside(c, body, () => { // las manchas rojas (kohaku) y alguna negra
        const blob = (x: number, y: number, rx: number, ry: number, a: number, col: string) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); fill(c, p, col); };
        blob(0.3, -0.1, 0.11, 0.08, 0.3, '#e9472a');
        blob(0.08, -0.13, 0.12, 0.09, -0.2, '#e9472a');
        blob(-0.16, -0.08, 0.09, 0.07, 0.4, '#e9472a');
        blob(0.13, 0.02, 0.05, 0.035, 0, '#e9472a');
        blob(-0.04, -0.06, 0.03, 0.025, 0, INK);
        blob(-0.22, 0.0, 0.025, 0.02, 0, INK);
      });
      shine(c, body, 0.12, -0.12, 0.16, 0.03, 0.4);
      stroke(c, body);
      const pect = smoothFin([0.2, 0.07], [0.08, 0.22 + flap(t, 2)], [0.12, 0.05], 0.5);
      fill(c, pect, '#fbf7f0'); rays(c, [0.18, 0.07], [[0.1, 0.2], [0.13, 0.16]], '#d8cfbf'); stroke(c, pect, LW * 0.8);
      gill(c, 0.27, -0.11, 0.13);
      eye(c, 0.34, -0.03, 0.045);
      // la boca y los bigotes
      curve(c, [0.44, 0.04], [0.41, 0.07], [0.38, 0.055]);
      curve(c, [0.42, 0.05], [0.45, 0.1], [0.41, 0.12], LW * 0.6);
    },
  },
  // la anguila: larga como una serpiente, con la aleta que le corre por el lomo y la tripa hasta la cola
  eel: {
    aspect: 0.34, move: 'eel',
    draw(c, t) {
      const body = new Path2D();
      body.moveTo(0.5, 0.0);
      body.bezierCurveTo(0.48, -0.075, 0.4, -0.085, 0.32, -0.08);
      body.bezierCurveTo(0.1, -0.075, -0.2, -0.05, -0.48, -0.014);
      body.quadraticCurveTo(-0.5, 0, -0.48, 0.014);
      body.bezierCurveTo(-0.2, 0.05, 0.1, 0.072, 0.32, 0.072);
      body.bezierCurveTo(0.42, 0.072, 0.49, 0.05, 0.5, 0.0);
      body.closePath();
      // la aleta: una franja que rodea el cuerpo desde la mitad hasta la cola
      const fin = new Path2D();
      fin.moveTo(0.1, -0.065); fin.bezierCurveTo(-0.1, -0.12, -0.35, -0.085, -0.5, -0.022); fin.lineTo(-0.5, 0.022);
      fin.bezierCurveTo(-0.35, 0.085, -0.1, 0.11, 0.04, 0.065); fin.closePath();
      fill(c, fin, '#a39a62'); stroke(c, fin, LW * 0.8);
      fill(c, body, grad(c, -0.08, 0.07, [[0, '#4b4a2c'], [0.5, '#7d7a45'], [1, '#d8cf8a']]));
      shine(c, body, 0.2, -0.05, 0.18, 0.012, 0.35);
      stroke(c, body);
      const pect = smoothFin([0.3, 0.0], [0.24, 0.06 + flap(t, 2)], [0.27, -0.01], 0.5);
      fill(c, pect, '#bfb57a'); stroke(c, pect, LW * 0.75);
      gill(c, 0.33, -0.05, 0.045, 0.015);
      eye(c, 0.42, -0.024, 0.026, 0.2);
      curve(c, [0.5, 0.01], [0.47, 0.03], [0.44, 0.025], LW * 0.7);
    },
  },
  // el lucio: un torpedo verde con manchas claras, el morro de pato con dientes y las aletas de arriba y abajo, atrás
  pike: {
    aspect: 0.36, move: 'tail',
    draw(c, t) {
      const tail = tailPath(-0.36, 0.045, -0.5, 0.13, 0.035);
      fill(c, tail, '#c08a3a'); inside(c, tail, () => { for (const [x, y] of [[-0.44, -0.06], [-0.46, 0.05], [-0.41, 0.0]]) dot(c, x, y, 0.012, '#6a4a1c'); }); stroke(c, tail);
      const dorsal = smoothFin([-0.17, -0.085], [-0.27, -0.17 + flap(t)], [-0.34, -0.05], 0.4);
      fill(c, dorsal, '#b8893c'); stroke(c, dorsal, LW * 0.85);
      const anal = smoothFin([-0.17, 0.08], [-0.27, 0.16], [-0.33, 0.05], 0.4);
      fill(c, anal, '#c98f3e'); stroke(c, anal, LW * 0.85);
      // el cuerpo, con el morro largo y aplastado
      const body = new Path2D();
      body.moveTo(0.5, 0.01);
      body.bezierCurveTo(0.47, -0.035, 0.36, -0.05, 0.28, -0.07);
      body.bezierCurveTo(0.15, -0.1, -0.05, -0.1, -0.2, -0.08);
      body.bezierCurveTo(-0.3, -0.07, -0.34, -0.05, -0.37, -0.045);
      body.lineTo(-0.37, 0.045);
      body.bezierCurveTo(-0.3, 0.06, -0.15, 0.09, 0.05, 0.09);
      body.bezierCurveTo(0.2, 0.09, 0.32, 0.07, 0.38, 0.05);
      body.bezierCurveTo(0.44, 0.04, 0.49, 0.035, 0.5, 0.01);
      body.closePath();
      fill(c, body, grad(c, -0.1, 0.09, [[0, '#3f5f2a'], [0.45, '#6f9446'], [0.75, '#c8cf8a'], [1, '#f1ecc8']]));
      inside(c, body, () => { // las manchas claras, como judías
        let s = 3;
        for (let i = 0; i < 22; i++) { s = (s * 9301 + 49297) % 233280; const u = s / 233280; s = (s * 9301 + 49297) % 233280; const v = s / 233280; const p = new Path2D(); p.ellipse(0.22 - u * 0.56, -0.07 + v * 0.1, 0.018, 0.009, 0.3, 0, Math.PI * 2); fill(c, p, '#d8dc8a'); }
      });
      shine(c, body, 0.12, -0.075, 0.2, 0.016, 0.3);
      stroke(c, body);
      // la boca, con los dientes
      line(c, [[0.5, 0.012], [0.31, 0.03]], LW * 0.8);
      for (let i = 0; i < 5; i++) { const x = 0.47 - i * 0.035; line(c, [[x, 0.016 + i * 0.0035], [x - 0.008, 0.032 + i * 0.0035]], LW * 0.5, '#ffffff'); }
      const pelvic = smoothFin([0.02, 0.085], [-0.05, 0.15 + flap(t, 2)], [-0.06, 0.08], 0.4);
      fill(c, pelvic, '#c98f3e'); stroke(c, pelvic, LW * 0.8);
      const pect = smoothFin([0.22, 0.04], [0.14, 0.1 + flap(t, 2)], [0.17, 0.03], 0.5);
      fill(c, pect, '#d4a050'); stroke(c, pect, LW * 0.8);
      gill(c, 0.26, -0.06, 0.07, 0.03);
      eye(c, 0.34, -0.035, 0.032, 0.2);
    },
  },
  // el esturión: largo y gris, con filas de escudos claros, el morro en punta hacia arriba, sus bigotes y la cola
  // con la punta de arriba más larga
  sturgeon: {
    aspect: 0.36, move: 'tail',
    draw(c, t) {
      const tail = new Path2D();
      tail.moveTo(-0.33, -0.04); tail.quadraticCurveTo(-0.42, -0.1, -0.5, -0.17); tail.quadraticCurveTo(-0.46, -0.05, -0.43, 0.0);
      tail.quadraticCurveTo(-0.42, 0.06, -0.44, 0.08); tail.quadraticCurveTo(-0.38, 0.06, -0.33, 0.04); tail.closePath();
      fill(c, tail, '#6d6b60'); stroke(c, tail);
      const dorsal = smoothFin([-0.17, -0.07], [-0.25, -0.15 + flap(t)], [-0.29, -0.05], 0.4);
      fill(c, dorsal, '#6d6b60'); stroke(c, dorsal, LW * 0.85);
      const body = new Path2D();
      body.moveTo(0.5, -0.045);
      body.quadraticCurveTo(0.42, -0.06, 0.3, -0.08);
      body.bezierCurveTo(0.15, -0.11, -0.1, -0.1, -0.34, -0.045);
      body.lineTo(-0.34, 0.04);
      body.bezierCurveTo(-0.1, 0.085, 0.15, 0.09, 0.28, 0.07);
      body.quadraticCurveTo(0.38, 0.05, 0.42, 0.02);
      body.quadraticCurveTo(0.47, -0.01, 0.5, -0.045);
      body.closePath();
      fill(c, body, grad(c, -0.1, 0.09, [[0, '#4e4c44'], [0.5, '#8a877a'], [1, '#e6e1d2']]));
      inside(c, body, () => { // los escudos: rombitos claros en filas
        for (const [y0, y1, n] of [[-0.085, -0.04, 9], [-0.02, -0.01, 10], [0.055, 0.06, 9]] as const) for (let i = 0; i < n; i++) {
          const x = 0.24 - i * 0.065, y = y0 + (y1 - y0) * (i / n);
          const d = new Path2D(); d.moveTo(x + 0.018, y); d.lineTo(x, y - 0.012); d.lineTo(x - 0.018, y); d.lineTo(x, y + 0.012); d.closePath();
          fill(c, d, '#f1ede2'); stroke(c, d, LW * 0.45);
        }
      });
      shine(c, body, 0.18, -0.075, 0.16, 0.014, 0.3);
      stroke(c, body);
      // los bigotes, debajo del morro
      for (let i = 0; i < 4; i++) line(c, [[0.37 + i * 0.022, 0.03 - i * 0.008], [0.36 + i * 0.022, 0.07 - i * 0.008]], LW * 0.55);
      const pect = smoothFin([0.2, 0.05], [0.08, 0.13 + flap(t, 2)], [0.12, 0.04], 0.5);
      fill(c, pect, '#8a877a'); stroke(c, pect, LW * 0.8);
      gill(c, 0.25, -0.07, 0.06, 0.03);
      eye(c, 0.32, -0.04, 0.024, 0.2);
    },
  },
  // el siluro (el favorito de Alex): la cabeza enorme y aplastada, la boca de oreja a oreja, los bigotes largos, el
  // cuerpo moteado que se estrecha y la aleta de abajo larguísima
  wels: {
    aspect: 0.44, move: 'tail',
    draw(c, t) {
      const anal = new Path2D();
      anal.moveTo(0.05, 0.1); anal.bezierCurveTo(-0.1, 0.17, -0.3, 0.12, -0.46, 0.03); anal.lineTo(-0.4, 0.0); anal.bezierCurveTo(-0.25, 0.05, -0.1, 0.07, 0.05, 0.06); anal.closePath();
      fill(c, anal, '#6b6a55'); stroke(c, anal, LW * 0.85);
      const tail = new Path2D(); tail.moveTo(-0.38, -0.03); tail.quadraticCurveTo(-0.5, -0.1, -0.5, 0.0); tail.quadraticCurveTo(-0.5, 0.07, -0.4, 0.04); tail.closePath();
      fill(c, tail, '#5c5b48'); stroke(c, tail);
      const dorsal = smoothFin([0.12, -0.12], [0.06, -0.19 + flap(t)], [0.02, -0.11], 0.4);
      fill(c, dorsal, '#5c5b48'); stroke(c, dorsal, LW * 0.85);
      const body = new Path2D();
      body.moveTo(0.49, 0.02);
      body.bezierCurveTo(0.49, -0.07, 0.4, -0.13, 0.26, -0.13);
      body.bezierCurveTo(0.05, -0.13, -0.2, -0.06, -0.4, -0.035);
      body.lineTo(-0.4, 0.035);
      body.bezierCurveTo(-0.2, 0.06, 0.05, 0.12, 0.24, 0.12);
      body.bezierCurveTo(0.38, 0.12, 0.48, 0.09, 0.49, 0.02);
      body.closePath();
      fill(c, body, grad(c, -0.13, 0.12, [[0, '#353a2c'], [0.45, '#5d6248'], [0.75, '#a9a785'], [1, '#e9e3c6']]));
      inside(c, body, () => { // moteado
        let s = 11;
        for (let i = 0; i < 30; i++) { s = (s * 9301 + 49297) % 233280; const u = s / 233280; s = (s * 9301 + 49297) % 233280; const v = s / 233280; const p = new Path2D(); p.ellipse(0.38 - u * 0.76, -0.11 + v * 0.13, 0.03, 0.016, u * 3, 0, Math.PI * 2); fill(c, p, i % 3 ? '#2a2e22' : '#7a7d5e'); }
      });
      shine(c, body, 0.22, -0.1, 0.16, 0.02, 0.3);
      stroke(c, body);
      // la boca, de oreja a oreja
      curve(c, [0.49, 0.03], [0.42, 0.075], [0.33, 0.055], LW * 0.9);
      const pect = smoothFin([0.27, 0.07], [0.16, 0.17 + flap(t, 2)], [0.2, 0.06], 0.5);
      fill(c, pect, '#6b6a55'); stroke(c, pect, LW * 0.8);
      eye(c, 0.38, -0.055, 0.024, 0.2);
      // los bigotes: dos larguísimos que salen de la boca y cuelgan hacia atrás, y cuatro cortos debajo
      for (const [x, y, ex, ey] of [[0.46, 0.02, 0.2, 0.21], [0.44, 0.03, 0.27, 0.2]] as const) {
        curve(c, [x, y], [0.56, 0.12], [ex, ey], LW * 0.8);
      }
      for (let i = 0; i < 2; i++) curve(c, [0.42 - i * 0.03, 0.07], [0.42 - i * 0.04, 0.12], [0.37 - i * 0.04, 0.15], LW * 0.55);
    },
  },
};

export const ASPECT = (id: FishId) => ART[id].aspect;

/** Un pez en puntos: sus fotogramas (canvas de w × h puntos) */
export interface Sprite { w: number; h: number; frames: HTMLCanvasElement[]; sil: HTMLCanvasElement }

const cache = new Map<string, Sprite>();
/** El pez id, de dots puntos de largo (con su contorno: outline = 1 o 2 puntos). Se pinta una vez y se guarda */
export function makeSprite(id: FishId, dots: number, outline: 1 | 2 = 1): Sprite {
  const key = `${id}:${dots}:${outline}`;
  const had = cache.get(key);
  if (had) return had;
  const art = ART[id];
  const amp = art.move === 'claws' ? 0 : Math.round(dots * (art.move === 'eel' ? 0.05 : 0.04));
  const pad = outline + 1;
  const bw = Math.round(dots), bh = Math.round(dots * art.aspect);
  const w = bw + pad * 2, h = bh + pad * 2 + amp * 2;
  // dibujar a lo grande y reducir (bordes limpios); luego, a puntos
  const big = document.createElement('canvas');
  big.width = bw * SS; big.height = bh * SS;
  const bc = big.getContext('2d')!;
  const small = document.createElement('canvas');
  small.width = bw; small.height = bh;
  const sc = small.getContext('2d', { willReadFrequently: true })!;
  const frames: HTMLCanvasElement[] = [];
  let sil: HTMLCanvasElement | null = null;
  for (let f = 0; f < FRAMES; f++) {
    const t = f / FRAMES;
    bc.setTransform(1, 0, 0, 1, 0, 0);
    bc.clearRect(0, 0, big.width, big.height);
    bc.setTransform(big.width, 0, 0, big.width, big.width / 2, big.height / 2); // 1 = el largo; (0, 0) en medio
    art.draw(bc, art.move === 'claws' ? t : 0);
    sc.clearRect(0, 0, bw, bh);
    sc.imageSmoothingEnabled = true; sc.imageSmoothingQuality = 'high';
    sc.drawImage(big, 0, 0, bw, bh);
    const src = sc.getImageData(0, 0, bw, bh).data;
    // a puntos: el brillo, en LEVELS tonos con la matriz de Bayer; lo transparente, fuera
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const oc = out.getContext('2d')!;
    const img = oc.createImageData(w, h), d = img.data;
    const solid = new Uint8Array(w * h);
    // la onda: cuánto baja cada columna (la cola, más; la anguila, entera)
    const ph = t * Math.PI * 2;
    for (let x = 0; x < bw; x++) {
      const u = x / bw; // 0 = la cola · 1 = el morro
      let dy = 0;
      if (art.move === 'tail') dy = amp * Math.sin(ph - u * 3) * Math.pow(Math.max(0, (0.55 - u) / 0.55), 1.5);
      else if (art.move === 'eel') dy = amp * Math.sin(ph - u * 9) * (0.25 + 0.75 * (1 - u));
      const oy = Math.round(dy) + pad + amp, ox = x + pad;
      for (let y = 0; y < bh; y++) {
        const i = (y * bw + x) * 4;
        if (src[i + 3] < 128) continue;
        const yy = y + oy, j = (yy * w + ox) * 4;
        if (yy < 0 || yy >= h) continue;
        const r = src[i] / 255, g = src[i + 1] / 255, b = src[i + 2] / 255, a = src[i + 3] / 255;
        const rr = r / a, gg = g / a, bb = b / a; // (ya viene sin premultiplicar, pero los bordes, a medias)
        const v = Math.min(1, Math.max(rr, gg, bb));
        const q = Math.min(1, Math.floor(v * LEVELS + BAYER[(yy & 3) * 4 + (ox & 3)]) / LEVELS);
        if (q <= 0) { d[j] = 11; d[j + 1] = 11; d[j + 2] = 12; }
        else { const k = q / Math.max(v, 1e-4); d[j] = Math.min(255, rr * k * 255); d[j + 1] = Math.min(255, gg * k * 255); d[j + 2] = Math.min(255, bb * k * 255); }
        d[j + 3] = 255;
        solid[yy * w + ox] = 1;
      }
    }
    // el contorno: lo de fuera que toca algo de dentro, en tinta
    const edge = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (solid[y * w + x]) continue;
      let n = false;
      for (let dy2 = -outline; dy2 <= outline && !n; dy2++) for (let dx = -outline; dx <= outline && !n; dx++) {
        if (Math.abs(dx) + Math.abs(dy2) > outline + (outline > 1 ? 1 : 0) || (!dx && !dy2)) continue;
        const xx = x + dx, yy = y + dy2;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h && solid[yy * w + xx]) n = true;
      }
      if (n) edge[y * w + x] = 1;
    }
    for (let i = 0; i < w * h; i++) if (edge[i]) { const j = i * 4; d[j] = 11; d[j + 1] = 11; d[j + 2] = 12; d[j + 3] = 255; }
    oc.putImageData(img, 0, 0);
    frames.push(out);
    // la silueta (lo que aún no tienes): todo en tinta, del primer fotograma
    if (!sil) {
      sil = document.createElement('canvas');
      sil.width = w; sil.height = h;
      const s2 = sil.getContext('2d')!, im2 = s2.createImageData(w, h);
      for (let i = 0; i < w * h; i++) if (solid[i] || edge[i]) { const j = i * 4; im2.data[j] = 11; im2.data[j + 1] = 11; im2.data[j + 2] = 12; im2.data[j + 3] = 255; }
      s2.putImageData(im2, 0, 0);
    }
    if (art.move !== 'claws' && amp === 0) break; // sin animación: un fotograma
  }
  const sp: Sprite = { w, h, frames, sil: sil! };
  cache.set(key, sp);
  return sp;
}

/** El fotograma de ahora (t en segundos; speed = vueltas por segundo) */
export const frameAt = (sp: Sprite, t: number, speed = 1.6) => sp.frames[Math.floor(((t * speed) % 1 + 1) % 1 * sp.frames.length) % sp.frames.length];
