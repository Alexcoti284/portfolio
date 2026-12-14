// Las cartas en 3D que la mascota tiene en las manos (trayectoria): un abanico en una y la que va a lanzar en la
// otra. Su dorso es el mismo dibujo que el de la página (cardBack.ts).

import * as THREE from 'three';
import { ROPA } from './look';
import { BACK, lattice } from './cardBack';
import { profile } from '../../i18n/content';
import { easeOutBack } from '../../lib/math';

/** Medidas de una carta, en unidades del muñeco */
export const CARD = { w: 0.5, h: 0.5 * BACK.ratio, t: 0.012 };

const FAN_MAX = 6;       // cartas en el abanico, como mucho
const SPREAD = 0.3;      // radianes entre una y otra
const LIGHT = '#bdbdbd'; // tono sobre el dorso: compensa la luz de la escena (la carta de la página no tiene luz)

/** Las iniciales del sello */
const INITIALS = profile.name.split(' ').map((w) => w[0]).join('');

export interface HandCards {
  /** el abanico (en la mano de fuera) */
  fan: THREE.Group;
  /** la carta que va a lanzar (en la mano del lado del contenido) */
  card: THREE.Group;
  /** cuántas hay en el abanico; con decimales, la de delante está a medias (creciendo o encogiendo) */
  setFan(n: number): void;
}

// ── Textura del dorso ──

function drawBack(g: CanvasRenderingContext2D, w: number, h: number) {
  const roundRect = (x: number, y: number, ww: number, hh: number, r: number) => {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + ww, y, x + ww, y + hh, r);
    g.arcTo(x + ww, y + hh, x, y + hh, r);
    g.arcTo(x, y + hh, x, y, r);
    g.arcTo(x, y, x + ww, y, r);
    g.closePath();
  };
  const circle = (x: number, y: number, r: number) => {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
  };

  // papel
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#ffffff';
  roundRect(0, 0, w, h, BACK.r * w);
  g.fill();

  // campo oscuro con su enrejado
  const m = BACK.m * w;
  g.save();
  roundRect(m, m, w - 2 * m, h - 2 * m, BACK.rf * w);
  g.fillStyle = ROPA.dorso;
  g.fill();
  g.clip();
  g.strokeStyle = ROPA.rombos;
  g.lineWidth = BACK.line * w;
  for (const [x1, y1, x2, y2] of lattice(w, h)) {
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  }
  g.restore();

  // sello: círculo de papel con un aro de tinta y las iniciales
  const cx = w / 2, cy = h / 2, R = BACK.seal * w;
  g.fillStyle = '#ffffff';
  circle(cx, cy, R + BACK.rim * w);
  g.fill();
  g.strokeStyle = '#000000';
  g.lineWidth = BACK.ring * w;
  circle(cx, cy, R);
  g.stroke();
  g.fillStyle = '#000000';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${BACK.font * w}px "Funnel Display", system-ui, sans-serif`;
  g.fillText(INITIALS, cx, cy + 0.01 * w);
}

let backTex: THREE.CanvasTexture | null = null;

function texture() {
  if (backTex) return backTex;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = Math.round(256 * (CARD.h / CARD.w));
  const paint = () => drawBack(c.getContext('2d')!, c.width, c.height);
  paint();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  document.fonts?.ready.then(() => { paint(); tex.needsUpdate = true; }); // repinta con la fuente de la web
  backTex = tex;
  return tex;
}

// ── Las cartas ──

const mats = new Map<string, THREE.Material>();

function mat(key: string, make: () => THREE.Material) {
  if (!mats.has(key)) mats.set(key, make());
  return mats.get(key)!;
}

/** Una carta centrada: el canto de papel y el dorso por las dos caras */
function oneCard() {
  const edge = mat('edge', () => new THREE.MeshStandardMaterial({ color: ROPA.carta, roughness: 0.6 }));
  const face = mat('back', () => new THREE.MeshStandardMaterial({ map: texture(), color: LIGHT, roughness: 0.75, transparent: true, alphaTest: 0.5 }));

  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(CARD.w * 0.99, CARD.h * 0.99, CARD.t), edge));
  for (const s of [1, -1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(CARD.w, CARD.h), face);
    p.position.z = (s * CARD.t) / 2 + s * 0.001;
    if (s < 0) p.rotation.y = Math.PI;
    g.add(p);
  }
  return g;
}

/** Las cartas de una mano, con las puntas hacia donde apuntan los dedos */
export function buildCards(): HandCards {
  // el abanico: cada carta gira alrededor de un punto cerca de su borde de abajo, por donde la sujeta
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
  fan.rotation.z = Math.PI; // la mano apunta hacia abajo

  // la que va a lanzar, entre el pulgar y los dedos
  const card = new THREE.Group();
  card.add(oneCard());
  card.position.set(0, -0.3, 0.06);
  card.rotation.z = Math.PI;

  const setFan = (n: number) => {
    const v = Math.max(0, Math.min(FAN_MAX, n));
    const k = Math.ceil(v - 1e-3);
    const part = v - Math.floor(v); // la de delante puede estar a medias
    cards.forEach((p, i) => {
      p.visible = i < k;
      p.rotation.z = (i - (v - 1) / 2) * -SPREAD; // se cierran mientras encoge la de delante
      const s = i === k - 1 && part > 1e-3 ? easeOutBack(part) : 1;
      p.scale.setScalar(Math.max(0.001, s));
    });
  };

  return { fan, card, setFan };
}
