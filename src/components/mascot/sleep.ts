// Dormirse: a los 15 s sin hacerle caso (con la página a la vista) da un bostezo pequeño, cierra los ojos y
// agacha un poquito la cabeza, de cara al frente. Los brazos no se mueven. En cuanto el ratón vuelve, se despierta de golpe con un "pim".

import { sfx } from '../../lib/sound';
import { damp, easeIO, lerp, seg } from '../../lib/math';
import type { Target } from './motion';

const SLEEP_AFTER = 15000; // ms
const YAWN = 2.4;          // segundos que tarda en dormirse
const NOD = 0.07;          // cuánto se agacha la cabeza (radianes): muy poco

interface Hooks {
  /** se queda dormida (true) o se despierta (false) */
  onSleep?: (asleep: boolean) => void;
  /** se ha despertado de un susto */
  onStartle: () => void;
}

export function createSleep({ onSleep, onStartle }: Hooks) {
  let target = 0; // 1 = dormirse
  let level = 0;  // 0 despierta → 1 dormida
  let yawn = 0;   // cuenta atrás del bostezo
  let timer = 0;

  /** Empieza a contar. Con la pestaña escondida no cuenta (ni suena el bostezo) */
  const countdown = () => {
    clearTimeout(timer);
    if (document.hidden) return;
    timer = window.setTimeout(() => {
      if (target || document.hidden) return;
      target = 1;
      yawn = YAWN;
      sfx.yawn();
      onSleep?.(true);
    }, SLEEP_AFTER);
  };

  const wake = () => {
    clearTimeout(timer);
    if (!target) return;
    if (level > 0.5) { // ¡ay! abre los ojos de golpe
      level = 0;
      onStartle();
      sfx.pim();
    }
    target = 0;
    yawn = 0;
    onSleep?.(false);
  };

  /** La postura mientras se duerme o está dormida */
  const apply = (P: Target, t: number) => {
    if (yawn > 0) { // los párpados pesan, se cierran y la cabeza cae despacio
      const s = YAWN - yawn;
      P.look = 0;
      P.browY = -0.02 * seg(s, 0, YAWN);
      P.mouth = s > 0.35 && s < 1.3 ? 'o' : 'closed';
      P.mouthS = 0.75;
      if (s < 1.5) P.open = lerp(1, 0.3, easeIO(seg(s, 0.2, 1.5)));
      else P.eyes = 'closed';
      P.hx = NOD * easeIO(seg(s, 0.5, YAWN));
    } else if (level > 0.5) { // dormida: la cabeza se balancea y respira hondo
      const breath = Math.sin(t * 1.3);
      P.eyes = 'closed';
      P.look = 0;
      P.mouth = 'closed';
      P.browY = -0.02;
      P.hx = NOD + breath * 0.02;
      P.hz = Math.sin(t * 0.55) * 0.09;
      P.sy = 1 + breath * 0.02;
    }
  };

  const update = (dt: number) => {
    level = lerp(level, target, damp(dt, 2));
    yawn = Math.max(0, yawn - dt);
  };

  return {
    countdown,
    wake,
    apply,
    update,
    stop: () => clearTimeout(timer),
    get level() { return level; },
    get yawning() { return yawn > 0; },
  };
}
