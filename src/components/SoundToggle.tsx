// Botón de sonido fijo abajo a la derecha. Empieza en silencio.
// Al lado, en modo calma (lib/motion.ts) y solo en el inicio: una píldora pequeña para activar las animaciones.
// Ahí no tapa nada (es la esquina del botón de sonido) y en cuanto bajas se va. Una vez activadas, no vuelve a salir.
import { useEffect, useState } from 'react';
import { setSound } from '../lib/sound';
import { calm, enableMotion } from '../lib/motion';

interface Props {
  on: string; off: string;
  /** textos de la píldora de las animaciones (sin ellos, no sale: p. ej. en la 404) */
  motion?: { note: string; btn: string; title: string };
}

export default function SoundToggle({ on: labelOn, off: labelOff, motion }: Props) {
  const [on, setOn] = useState(false);
  const toggle = () => { const next = !on; setOn(next); setSound(next); };

  const [offer, setOffer] = useState(false); // la píldora existe (modo calma)
  const [away, setAway] = useState(false);   // ya has bajado del inicio
  useEffect(() => {
    if (!motion || !calm()) return;
    setOffer(true);
    const onScroll = () => setAway(scrollY > innerHeight * 0.25);
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, [motion]);

  return (
    <>
      {offer && motion && (
        <button
          type="button"
          className={`motion-offer pill dots-shadow${away ? ' away' : ''}`}
          onClick={enableMotion}
          title={motion.title}
          tabIndex={away ? -1 : undefined}
        >
          <span className="m-note">{motion.note}</span>
          <span className="m-go">{motion.btn}</span>
        </button>
      )}
      <button
        type="button"
        className="sound-toggle pill dots-shadow"
        onClick={toggle}
        aria-pressed={on}
        aria-label={on ? labelOff : labelOn}
        title={on ? labelOff : labelOn}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
          {on ? (
            <>
              <path d="M15.5 9a4 4 0 0 1 0 6" />
              <path d="M18 6.5a7.5 7.5 0 0 1 0 11" />
            </>
          ) : (
            <path d="M16 9.5l5 5m0-5l-5 5" />
          )}
        </svg>
      </button>
    </>
  );
}
