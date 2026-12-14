// Lo que el resto de la web puede pedirle a la mascota.

import type * as THREE from 'three';
import type { Gesture, Pose } from './motion';
import type { OutfitName } from './outfit';
import type { Trick } from './tricks';

export type { Gesture, Pose, OutfitName };

/** Dónde está: a un lado de la pantalla o en el círculo de la esquina */
export type Side = 'left' | 'right' | 'corner';

export interface MascotOpts {
  /** modo calma: sin caminar, rebotes ni vaivenes grandes (respira, parpadea y mira igual) */
  reduced: boolean;
  /** la entrada la hace Guide (una mano la trae colgando): sin la subida desde abajo */
  intro?: boolean;
  /** cuánto se desplaza la figura (px) al arrastrarla o saltar: los bocadillos la siguen */
  onMove?: (x: number, y: number) => void;
  onWake?: () => void;
  /** se queda dormida (true) o se despierta (false): para los "Zzz" */
  onSleep?: (asleep: boolean) => void;
  /** le han pasado el ratón por la nariz */
  onNose?: () => void;
}

export interface Mascot {
  // ── La sección ──
  set(o: { side?: Side; pose?: Pose }): void;
  /** Cambio de lado ligado al scroll: de "from" a "to", m de 0 a 1; dir = sentido del scroll */
  travel(from: Side, to: Side, m: number, dir: number): void;
  /** Encuadre 0 → 1: de cuerpo entero a cabeza y hombros (el círculo de tecnologías) */
  frame(v: number): void;
  /** Mueve la boca como hablando durante "sec" segundos */
  talk(sec: number): void;
  /** Empieza una frase: su gesto y los acentos de la cara */
  gesture(name: Gesture): void;
  /** Trayectoria: q = la carta de arriba del tapete (con decimales) y total = cuántas hay */
  cards(q: number, total: number): void;
  /** Dónde está en la pantalla la carta de la mano (centro, ancho en px y giro en grados), o null */
  handCard(): { x: number; y: number; w: number; angle: number } | null;

  // ── Interacción ──
  /** Clic en la figura: 'nose' (la nariz), 'body' (el resto) o 'drag' (la estabas arrastrando) */
  tap(x: number, y: number): 'nose' | 'body' | 'drag';
  trick(name: Trick): void;
  /** Menú de trucos abierto: mira hacia arriba, pensativa */
  thinking(on: boolean): void;
  poke(): void;
  /** Saco de boxeo: mientras está en marcha no se deja arrastrar */
  box(on: boolean): void;
  /** Un golpe en el punto (x, y) de la pantalla */
  punch(x: number, y: number): void;

  // ── Entrada ──
  /** La mano la lleva agarrada (true) o la suelta (false) */
  carry(on: boolean): void;
  /** La levanta "lift" unidades y la ladea "tilt" radianes dentro de su lienzo */
  hold(lift: number, tilt: number): void;
  /** Dónde está la coronilla en la pantalla: ahí agarra la mano */
  headTop(): { x: number; y: number };

  // ── Ropa (y la 404) ──
  /** La ropa que lleva. instant = sin animación */
  wear(list: OutfitName[], instant?: boolean): void;
  /** La prenda en 3D (la 404 la clona para que salga volando) */
  item(name: OutfitName): THREE.Group;
  startle(): void;
  /** Avisa cuando la agitan: dx, dy = hacia dónde iba la mano */
  onShake(cb: ((dx: number, dy: number) => void) | null): void;
  /** Dónde está en la pantalla una prenda o la cabeza: centro en px, px por unidad del muñeco y su giro */
  anchor(what: OutfitName | 'head'): { x: number; y: number; unit: number; q: THREE.Quaternion };

  destroy(): void;
}
