# Portfolio — Alex Correa

Portfolio personal de **Alex Correa**, desarrollador full stack. Es un recorrido guiado por una **mascota 3D** con sombreado de *dithering* (puntos de 1 bit, como en las pantallas antiguas) a través de pantallas a todo el ancho, cada una de un color. En español, catalán e inglés.

## Qué tiene

- **Una mascota 3D hecha a mano** con three.js: un modelo propio con mis rasgos (pelo, barba…), renderizado con un filtro de dithering Bayer 4×4 propio. Respira, parpadea, sigue el ratón con los ojos, se duerme si no haces nada y se puede arrastrar (cuelga y se balancea como un péndulo).
- **Todo va con el scroll**: la mascota cambia de lado, de gesto y de ropa en cada sección, y sus bocadillos se escriben letra a letra al bajar y se borran al subir.
- **Trayectoria en cartas**: la mascota reparte una carta por cada etapa (formación y trabajo). El lanzamiento va sincronizado con el scroll: la carta sale de su mano 3D y cae en la página con los mismos puntos.
- **"Sobre mí"** se rellena palabra a palabra mientras lo cuenta la mascota.
- **Easter eggs**: un menú de 11 trucos (bailar, volar, saco de boxeo con un guante 3D como cursor…) y una página 404 en la que hay que vestir a la mascota lanzándole la ropa.
- **Sonido** generado con Web Audio, sin archivos (empieza en silencio).
- **Responsive** (en móvil, la mascota va abajo y explica lo de encima) y con soporte de `prefers-reduced-motion`.

## Tecnologías

- [Astro](https://astro.build/) + React (islas solo donde hay interacción)
- TypeScript
- three.js (la mascota y el guante de boxeo)
- CSS propio, sin frameworks; filtros SVG para el dithering de la página
- Web Audio API
- Docker + nginx para servirlo

## En local

```bash
npm install
npm run dev        # http://localhost:4321/es/
npm run build      # genera la web en dist/
npm run preview    # sirve dist/
```

## Estructura

| Qué | Dónde |
|---|---|
| Textos en los 3 idiomas | `src/i18n/content.ts` |
| Secciones | `src/components/*.astro` |
| La mascota (modelo, poses, trucos, dithering) | `src/components/mascot/` |
| El guía (scroll, bocadillos, eventos) | `src/components/guide/` |
| Efectos de la página (cartas, relleno de texto…) | `src/scripts/page.ts` |
| Filtros de dithering | `src/components/DitherDefs.astro` |
| Sonidos | `src/lib/sound.ts` |
| Colores y tipografías | `src/styles/global.css` |

## Próximamente

Un fondo del mar escondido al final de la página, con peces interactivos y un minijuego de pesca.
