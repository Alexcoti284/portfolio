// Una frase del bocadillo: lo ya escrito en color y lo que falta en gris claro.
// Las palabras entre *asteriscos* van resaltadas con el color de la sección.
import { highlight } from '../../i18n/content';
import { clamp } from '../../lib/math';

/** Letras de una frase (sin contar los asteriscos del resaltado) */
export const length = (line: string) => line.replaceAll('*', '').length;

export function Typed({ text, typed = Infinity }: { text: string; typed?: number }) {
  let left = typed;
  return (
    <>
      {highlight(text).map((part, i) => {
        const shown = clamp(left, 0, part.text.length);
        left -= part.text.length;
        return (
          <span key={i} className={part.hl ? 'g-hl' : undefined}>
            <span className="g-on">{part.text.slice(0, shown)}</span>
            <span className="g-off">{part.text.slice(shown)}</span>
          </span>
        );
      })}
    </>
  );
}
