// Botón de sonido fijo abajo a la derecha. Empieza en silencio.
import { useState } from 'react';
import { setSound } from '../lib/sound';

export default function SoundToggle({ on: labelOn, off: labelOff }: { on: string; off: string }) {
  const [on, setOn] = useState(false);
  const toggle = () => { const next = !on; setOn(next); setSound(next); };
  return (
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
  );
}
