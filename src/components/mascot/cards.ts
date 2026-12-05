// ─────────────────────────────────────────────────────────────
//  Las cartas de presentación en la mano (trayectoria, pose 'deal'):
//  en una mano el abanico con las que le quedan y en la otra la que va a
//  lanzar. Son el MISMO diseño que el dorso de las cartas de la página
//  (Path.astro): papel con un marco, un campo oscuro con un enrejado en
//  rombos y un sello redondo con las iniciales. Se pinta en grises en un
//  lienzo y el dithering de la mascota lo convierte en puntos, igual que el
//  filtro de puntos convierte el de la página: así, cuando la carta sale de la
//  mano, la de la página es la misma, solo que más grande.
//  El dorso va por las dos caras (se vea como se vea la mano, se ve el dorso).
//  Mascot.ts decide cuántas se ven, en qué mano y con qué tamaño (aparecen y
//  desaparecen creciendo y encogiendo, como el guante de boxeo).
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { ROPA } from './look';
import { profile } from '../../i18n/content';
import { BACK, lattice } from './cardBack';

/** Medidas de una carta (unidades del muñeco; 5:7, como las de la página) */
export const CARD = { w: 0.5, h: 0.5 * BACK.ratio, t: 0.012 };
/** Las iniciales del sello (como las de la página, de profile.name) */
const INITIALS = profile.name.split(' ').map((w) => w[0]).join('');
/** Máximo de cartas en el abanico */
export const FAN_MAX = 6;
/** Radianes entre carta y carta del abanico */
const SPREAD = 0.3;
/** Tono por encima del dibujo del dorso (compensa la luz de la escena: ver oneCard) */
const LIGHT = '#bdbdbd';
/** 0 → 1 pasándose un pelín (como easeOutBack de motion.ts) */
const popIn = (k: number) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;

export interface HandCards {
  /** el abanico (en la mano de fuera) */
  fan: THREE.Group;
  /** la carta que va a lanzar (en la mano del lado del contenido) */
  card: THREE.Group;
  /** cuántas cartas hay en el abanico: con decimales, la de delante está a medias (crece o encoge) */
  setFan(n: number): void;
}

/** El dorso en grises (cardBack.ts: el mismo dibujo que el de la página, Path.astro) */
function drawBack(g: CanvasRenderingContext2D, w: number, h: number, initials: string) {
  const rr = (x: number, y: number, ww: number, hh: number, r: number) => {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + ww, y, x + ww, y + hh, r); g.arcTo(x + ww, y + hh, x, y + hh, r);
    g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + ww, y, r); g.closePath();
  };
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#ffffff'; rr(0, 0, w, h, BACK.r * w); g.fill();
  const m = BACK.m * w;
  g.save();
  rr(m, m, w - 2 * m, h - 2 * m, BACK.rf * w); g.fillStyle = ROPA.dorso; g.fill(); g.clip();
  // enrejado en rombos, un poco más claro
  g.strokeStyle = ROPA.rombos; g.lineWidth = BACK.line * w;
  for (const [x1, y1, x2, y2] of lattice(w, h)) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  g.restore();
  // sello: círculo de papel con un aro de tinta y las iniciales
  const cx = w / 2, cy = h / 2, R = BACK.seal * w;
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, cy, R + BACK.rim * w, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#000000'; g.lineWidth = BACK.ring * w; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#000000'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${BACK.font * w}px "Funnel Display", system-ui, sans-serif`;
  g.fillText(initials, cx, cy + 0.01 * w);
}

let backTex: THREE.CanvasTexture | null = null;
const texture = () => {
  if (backTex) return backTex;
  const c = document.createElement('canvas');
  c.width = 256; c.height = Math.round(256 * (CARD.h / CARD.w));
  const paint = () => drawBack(c.getContext('2d')!, c.width, c.height, INITIALS);
  paint();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  document.fonts?.ready.then(() => { paint(); tex.needsUpdate = true; }); // las iniciales, con la fuente de la web
  backTex = tex;
  return tex;
};
const mats = new Map<string, THREE.Material>();
const mat = (key: string, make: () => THREE.Material) => {
  if (!mats.has(key)) mats.set(key, make());
  return mats.get(key)!;
};

/** Una carta con el centro en el medio: el canto de papel y el dorso por las dos caras */
function oneCard() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(CARD.w * 0.99, CARD.h * 0.99, CARD.t), mat('edge', () => new THREE.MeshStandardMaterial({ color: ROPA.carta, roughness: 0.6 }))));
  // LIGHT: la luz de la escena aclara el dorso; con este tono encima sale con los mismos puntos que la carta de la
  // página (que no tiene luz): el campo oscuro, el enrejado y el sello iguales
  const face = mat('back', () => new THREE.MeshStandardMaterial({ map: texture(), color: LIGHT, roughness: 0.75, transparent: true, alphaTest: 0.5 }));
  for (const s of [1, -1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(CARD.w, CARD.h), face);
    p.position.z = (s * CARD.t) / 2 + s * 0.001;
    if (s < 0) p.rotation.y = Math.PI;
    g.add(p);
  }
  return g;
}

/** Las cartas de UNA mano. Van pegadas a la mano (ArmRig.hand): las puntas hacia donde apuntan los dedos */
export function buildCards(): HandCards {
  // el abanico: cada carta gira alrededor de un punto cerca de su borde de abajo (donde la sujeta)
  const fan = new THREE.Group();
  const cards: THREE.Group[] = [];
  for (let i = 0; i < FAN_MAX; i++) {
    const pivot = new THREE.Group();
    const c = oneCard();
    c.position.y = CARD.h * 0.4;
    pivot.add(c);
    pivot.position.z = i * 0.014; // una encima de otra, sin parpadeo
    fan.add(pivot);
    cards.push(pivot);
  }
  fan.position.set(0, -0.2, 0.05);
  fan.rotation.z = Math.PI; // la mano apunta hacia abajo (-y): las cartas, hacia los dedos

  // la que va a lanzar: entre el pulgar y los dedos
  const card = new THREE.Group();
  card.add(oneCard());
  card.position.set(0, -0.3, 0.06);
  card.rotation.z = Math.PI;

  return {
    fan,
    card,
    setFan(n) {
      const v = Math.max(0, Math.min(FAN_MAX, n));
      const k = Math.ceil(v - 1e-3), part = v - Math.floor(v); // la de delante (la última) puede estar a medias
      cards.forEach((p, i) => {
        p.visible = i < k;
        // se abren según cuántas hay (con decimales: se van cerrando mientras encoge la de delante)
        p.rotation.z = (i - (v - 1) / 2) * -SPREAD;
        const s = i === k - 1 && part > 1e-3 ? popIn(part) : 1; // encoge (o crece) pasándose un pelín, como el guante de boxeo
        p.scale.setScalar(Math.max(0.001, s));
      });
    },
  };
}
