// Cuentas de las animaciones, compartidas por la mascota, el guía y los efectos de la página.

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
export const clamp01 = (v: number) => clamp(v, 0, 1);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** 0 → 1 mientras t va de a a b */
export const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));

/** 0 → 1 → 0 mientras t va de a a b */
export const bell = (t: number, a: number, b: number) => Math.sin(seg(t, a, b) * Math.PI);

/** Arranca y frena con suavidad (k entre 0 y 1) */
export const easeIO = (k: number) => k * k * (3 - 2 * k);

/** Lo mismo, recortando antes k a 0…1 */
export const smooth = (k: number) => easeIO(clamp01(k));

/** Transición suave de 0 a 1 mientras v va de a a b */
export const smoothstep = (v: number, a: number, b: number) => easeIO(seg(v, a, b));

/** Llega pasándose un poco (cuanto mayor es c, más se pasa) */
export const easeOutBack = (k: number, c = 1.7) => 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2;

/** Suavizado independiente de los fps: parte del camino que se recorre en dt segundos */
export const damp = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);

/** Un nivel de 0 a 1 que sube hacia 1 (en `up` segundos) o baja hacia 0 (en `down`) según `on` */
export const ramp = (v: number, on: boolean, dt: number, up: number, down: number) =>
  clamp01(v + (on ? dt / up : -dt / down));
