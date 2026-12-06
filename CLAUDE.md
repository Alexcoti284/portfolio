# CLAUDE.md — Portfolio de Alex Correa

Contexto para Claude Code. **Responde siempre en español.** Léelo entero antes de tocar nada: primero las reglas (§2 y §3), luego cómo funciona cada parte (§6).

## 1. Qué es

- Portfolio web de **Alex Correa Tirado**, desarrollador full stack y técnico IT junior de Granollers (Barcelona). **Busca trabajo** (no es freelance): la web es su carta de presentación para reclutadores y LinkedIn. Tiene que verse profesional **y** demostrar que sabe programar (animaciones, interacción, detalle).
- Su nombre se escribe **siempre "Alex", sin tilde**, en los 3 idiomas (los nombres propios no se traducen).
- Concepto: un **recorrido guiado por una mascota 3D de Alex** con sombreado de dithering, a través de secciones a pantalla completa, **cada una de un color**. Lo profesional va arriba; en la v3 habrá abajo una zona personal escondida (el fondo del mar).
- Referencia principal: **[sebg.ch](https://www.sebg.ch/)**. Tomamos su estructura y sus mecánicas, pero hechas por nosotros (§8).
- Pestaña: "Alex Correa - Desarrollador Full Stack" (un solo guion). Al irse a otra pestaña pone "Te espero aquí" (`meta.away`). Favicon (rehecho a petición de Alex, con la composición del de sebg.ch pero con NUESTRA mascota): un círculo azul del inicio con la cabeza, el cuello y los hombros de la mascota en dithering DENTRO, recortados por el círculo (el logo es un círculo; nada sale de la burbuja). Pelo sin raya (Alex no la quiere en el icono), cejas, ojos grandes y sonrisa con su aro de papel. Juego completo en `public/`: `favicon.ico` (16 + 32), `favicon-16.png` y `favicon-32.png` (dibujados a mano, píxel a píxel), `apple-touch-icon.png` (180, fondo cuadrado), `icon-192.png` / `icon-512.png` (render de la mascota en una rejilla de 64 × 64 puntos) y `site.webmanifest`.

## 2. Reglas

**Al trabajar**
- **Textos**: todos en `src/i18n/content.ts` y en los 3 idiomas (es, ca, en). Nunca texto fijo en un componente. Lo que va entre `*asteriscos*` se resalta con el color de la sección.
- **Colores**: un color por sección (§7). Los componentes solo usan las variables del tema (`--bg`, `--text`, `--muted`, `--accent`, `--paper`…), **nunca colores fijos**.
- **Animaciones**: respetan `prefers-reduced-motion`. Las pesadas van en `<canvas>` con `requestAnimationFrame` y se pausan fuera de pantalla o con la pestaña oculta.
- **Responsive**: el corte móvil/escritorio está en **720 px**. Comprueba siempre en móvil (390×844) y en escritorio (1440×900). **Nada se corta por la mitad ni queda tapado por la mascota**: si algo no cabe, se redimensiona.
- **Inspiración sí, copia no**: de sebg.ch (o de otros) se toman ideas, estructura y mecánicas, pero nunca su código, sus dibujos, su mascota, sus textos ni sus estilos tal cual.
- **Antes de dar algo por terminado**: `npm run build` sin errores (y, si tocas TypeScript, `npx -y -p typescript@5 tsc --noEmit -p .`).

**Git y privacidad**
- **Commit o push solo si Alex lo pide.** Un push a `main` se despliega solo (§9): es publicar la web.
- **No se suben al repo**: los vídeos de referencia (`*.mp4`), fotos o selfies de Alex y cualquier secreto. Tampoco el `favicon.ico` de sebg.ch que hay en la raíz del proyecto (es suyo: solo de referencia; el nuestro está en `public/`). `.gitignore` ya ignora los `*.mp4`; aun así, antes de un commit mira `git status`.
- Los datos personales de Alex (`profile` en content.ts) no se mandan a servicios externos.

## 3. Contenido: qué va y qué no

- **Contacto**: email, LinkedIn y GitHub ya están en `profile` (content.ts).
- **Experiencia**: SetDevelopers (full stack: .NET Core, C#, Node.js, TypeScript, Apache Kafka, MySQL; unos 6 meses) · Mailboxes (operaciones y soporte, imprenta digital incluida) · CPU Informàtica Nord (soporte IT).
- **Formación**: CFGS DAM (Técnico Superior) · CFGM SMR (Técnico). **Idiomas**: español y catalán nativos, inglés B2.
- **Proyectos**:
  1. *Consola propia* (proyecto final de DAM): juego en Godot + sistema operativo a medida sobre Raspberry Pi + web de compraventa. Cuando Alex pase el enlace de GitHub va en `console.link`, y el botón pasa de "Pronto en GitHub" a "Ver proyecto".
  2. *App de pesca* (en desarrollo): web + móvil para apuntar capturas, spots y sesiones, con parte social.
  - Puede que añada otro proyecto más adelante.
- **Frase del inicio** (`hero.title`, provisional): "Construyo apps de principio a fin."

**NO poner nunca:**
- Fechas (ni en la experiencia ni en los proyectos).
- Descarga del CV (`profile.cv` se queda vacío).
- Nada del servidor de Minecraft ni de administración de servidores (Minecraft solo sale como videojuego favorito, en la v3).
- Las certificaciones o cursos de Google.
- El proyecto de Angular de los estudios.
- Que el portfolio está alojado en su propio servidor.
- Nada que suene a freelance (tipo "¿tienes un proyecto en mente?"): Alex busca trabajo.

## 4. Stack y comandos

- **Astro 7 + React 19**, con islas solo donde hay interacción (la mascota, el botón de sonido, copiar el email) · TypeScript · CSS propio, sin Tailwind · **three.js** para la mascota · `simple-icons` para los logos.
- Fuentes autoalojadas (`@fontsource`): **Funnel Display** (títulos, `--display`), **Space Grotesk** (texto, `--font`), **JetBrains Mono** (detalles, `--mono`).
- Idiomas con rutas `/es/`, `/ca/` y `/en/`. La raíz `/` redirige según el idioma del navegador (por defecto, `es`).

```bash
npm install
npm run dev       # http://localhost:4321/es/
npm run build     # genera dist/ (tiene que pasar sin errores)
npm run preview   # sirve dist/
```

- Windows: PowerShell ya tiene `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- **Para ver un cambio**: `npm run build` + `npm run preview` y capturas con Chrome sin ventana (puppeteer-core con el Chrome instalado) en 390×844 y 1440×900, haciendo scroll hasta la sección. En las capturas recortadas usa `captureBeyondViewport: false`: si no, Chrome cambia un instante el tamaño de la ventana y la mascota reacciona como si pasaras a móvil.

## 5. Dónde está cada cosa

```
src/
  i18n/content.ts          ← TODO el contenido: textos es/ca/en, frases de la mascota (`guide`),
                             `sections` (orden, color y lado de la mascota), `stack`, `profile`, `favorites` (v3)
  layouts/Layout.astro     ← <head>, filtros de dithering, la mascota (Guide) y el botón de sonido
  scripts/page.ts          ← efectos de la página sin React: título "Te espero aquí", entrada de los textos
                             ([data-rise]), apariciones (.in), botones de truco ([data-trick]), párrafo que se
                             rellena ([data-fill], fillWords), las cartas de la trayectoria (cards: vuelo y abanico,
                             y le pasa a la mascota por dónde va el reparto, con el scroll) y,
                             en móvil, lo que no cabe se encoge ([data-fit], fitContent)
  pages/index.astro        ← redirección por idioma
  pages/[lang]/index.astro ← orden de las pantallas
  pages/[lang]/404.astro + pages/404.astro ← la 404 "Vísteme"
  components/
    Hero, About, Path (trayectoria), Featured (consola y pesca), Stack, Contact, NotFound   (.astro)
    DitherDefs.astro       ← filtros SVG de dithering (sombras de puntos, cortes entre secciones, cartas)
    LangSwitch.astro, SoundToggle.tsx, CopyEmail.tsx
    guide/                 ← el guía: Guide.tsx (+ Guide.css), useTour.ts (todo lo que va con el scroll),
                             Typed.tsx (texto que se escribe), carryIn.ts (entrada con la mano),
                             PixelHand.tsx (cursor de mano), dressUp.ts (juego de la 404),
                             boxGlove.ts (el puño en 3D del saco de boxeo)
    mascot/                ← la mascota 3D: look.ts (AJUSTES A MANO), model.ts (forma y luces),
                             outfit.ts (ropa), cards.ts (las cartas en la mano: abanico + la que lanza),
                             cardBack.ts (el dibujo del dorso: el mismo en la carta 3D y en la de la página),
                             deal.ts (los tiempos del lanzamiento, compartidos con page.ts),
                             motion.ts (poses, gestos y trucos), tricks.ts (lista y tiempos de los trucos),
                             dither.ts (filtro de puntos), Mascot.ts (control y animación)
  lib/sound.ts             ← sonidos generados con Web Audio (sfx.*)
  styles/global.css        ← temas de color (.t-blue, .t-white…), rejilla, cortes, .dots-shadow, .pill,
                             variables de la mascota en móvil
public/                   ← favicon.ico, favicon-16/32.png, apple-touch-icon.png, icon-192/512.png, site.webmanifest
Dockerfile + nginx.conf    ← build con Node 22 y servido con nginx:alpine (puerto 80)
README.md + .github/readme/ ← la presentación del repo (sin mencionar sebg.ch): capturas y el GIF de la entrada (sacados con puppeteer del
                             `npm run preview`). Si la web cambia mucho, se rehacen. El enlace "Ver la web" está en
                             UNA línea al final (`[web]: …`): cámbialo ahí cuando haya dominio
```

## 6. Cómo funciona

### 6.1 Página y secciones

| # | id (`sections`) | Componente | Color | Mascota |
|---|---|---|---|---|
| 1 | `top` | Hero | azul | derecha (en móvil, centro); saluda |
| 2 | `about` | About | blanco cálido | izquierda; lo "dice" ella |
| 3 | `experience` | Path | azul marino | izquierda; reparte las cartas |
| 4 | `console` | Featured | lila | derecha |
| 5 | `fishing` | Featured | coral | izquierda |
| 6 | `stack` | Stack | verde salvia | avatar redondo en la esquina |
| 7 | `contact` | Contact | negro | derecha (en móvil, centro) |
| — | `notfound` | NotFound (página aparte) | azul | derecha (en móvil, centro); saluda |

- Cada sección es un `.screen` con dos partes:
  - `.stage`: lo que se ve, fijo (sticky) a pantalla completa (el "cuadrado").
  - `.runway`: la pista de scroll de debajo. Mide `--lines` × `--per-line` (55vh en escritorio, 45vh en móvil): un tramo por cada frase de la mascota.
- Sin header ni footer: solo el selector de idioma arriba a la derecha (`LangSwitch`) y el botón de sonido abajo a la derecha. Todo a todo el ancho, sin `max-width`.
- Cortes entre secciones: una franja de tablero de dithering de 6 px. Son lisos donde la sección lleva `no-cut` (inicio→sobre mí, pesca→stack, stack→contacto).
- Fondo: rejilla de líneas verticales finas (13 en escritorio, 5 en móvil).
- Dithering de la página (`DitherDefs.astro`, filtros SVG con matriz de Bayer 4×4), nunca una rejilla de puntos falsa:
  - `.dots-shadow` = sombra desplazada de tablero de cuadros de 2 px, nítida (en fondo negro, `#ds-soft`).
  - `filter: url(#dither)` = dithering del alfa de un degradado (p. ej. la luz de las capturas provisionales).
  - `filter: url(#dith-card)` (y `#dith-card-sm`, de 1 px, en móvil) = dithering de la LUZ: cada píxel pasa a tinta o papel según lo claro que sea, con la tinta y el papel de la mascota (`COLORES` de look.ts), y el alfa pasa a puntos. Lo usan las cartas de la trayectoria. El filtro va en un elemento que solo se traslada (en píxeles enteros) y lo que gira va por dentro: así los puntos quedan alineados con la pantalla, como los de la mascota.
- Entradas:
  - Al cargar (siempre, también al recargar), cada línea con `data-rise` sube desde debajo de su línea, una tras otra (`.rl`/`.ri`). Luego aparecen los botones (`.rise-fade`), entra la mascota y sale el saludo.
  - Cada `.screen` recibe `.in` cuando llega a ~65 % de la pantalla (`.reveal`; en Stack, `.rise-slot` y `.pop` con `--k`).

### 6.2 La mascota guía y el scroll (`guide/`)

- `Guide.tsx` es una isla React fija encima de la página (`.guide`, z-index 40) con la mascota (`Mascot.ts`) y sus bocadillos. `useTour.ts` lo calcula todo a partir del scroll.
- **Todo va con el scroll, nada con temporizadores** (decidido por Alex). `useTour` lleva UNA posición continua del recorrido (sección + avance del cruce) que sigue al scroll con un muelle críticamente amortiguado (`GLIDE`: arranca despacio y frena sin pasarse). De ella salen el lado (`data-from`/`data-to` + `--m`), el tamaño, el círculo de Stack (`--cm`) y el caminar.
- La mascota cambia de lado **mientras la siguiente sección sube hasta la mitad de la pantalla**: en el hueco entre la última frase de una sección y la primera de la siguiente. Cuando sale esa primera frase, ya está colocada.
- **Saltos** (p. ej. el botón "Hablemos", que lleva directo al contacto): no hay scroll suave en la página (decidido por Alex, como sebg.ch). Si un scroll mueve más de 1,2 pantallas de golpe, `useTour` coloca la mascota al momento y los bocadillos salen ya en su sitio, sin recorrer todas las secciones.
- Ajustes por sección, al principio de `useTour.ts`:
  - `ACT` = la pose: `top` y `notfound` → `'wave'` (saluda), `about` → `'tell'`, `experience` → `'deal'` (reparte las cartas), `stack` → `'idle'`. El resto → `'point'` (gestos de explicar).
  - `SIZE` = el tamaño (1,22 en inicio, contacto y 404; en móvil, `SIZE_NARROW`: 1,4, porque ahí va en el centro).
- **Posición del recorrido**: es la suma de lo que ha subido cada sección (de abajo a la mitad de la pantalla). Con secciones altas da lo mismo que "sección + avance"; con una más baja que media pantalla (en móvil, "Sobre mí") los dos cruces se solapan y la mascota pasa de largo sin saltos.
  - `WEAR` = la ropa: `experience` corbata, `console` auriculares, `fishing` gorro.
- **Bocadillos**: las frases están en `content.ts → guide[id]`; cada frase es su propio bocadillo y tiene su tramo de scroll.
  - Al bajar, la frase sale de dentro de la mascota subiendo y apareciendo, se escribe letra a letra con el scroll y se va hacia arriba desvaneciéndose mientras sale la siguiente (puede haber dos a la vez). Al subir, se desescribe. Constantes: `EMERGE`, `TYPE_SHARE`, `LEAVE`, `RISE`, `AWAY` / `AWAY_NARROW`.
  - Se inclinan según la velocidad de la rueda (bajar → izquierda, subir → derecha; como mucho 4,5°) y un muelle los endereza (`--tilt`).
  - Son blancos, redondeados y con sombra de puntos. En escritorio van encima de la mascota y sin piquito. En móvil van al lado de la mascota, con piquito.
  - El saludo del inicio (`.hello`) ya está puesto al cargar, con piquito hacia la cabeza, y se desvanece en cuanto la mascota empieza a moverse. Si el visitante ya había entrado (`localStorage` `alex-visto`), dice `guideBack`.
- En la sección activa `useTour` pone `data-line` (la frase actual). En las secciones a las que la mascota ya ha llegado pone `data-guide-arrived` y avisa con `guide-reach`. En `.guide` pone `data-from`/`data-to` (lado) y `data-from-id`/`data-to-id` (sección).
- **Eventos** (en `window`) para hablar con la mascota desde cualquier sitio:

| Evento | `detail` | Qué hace |
|---|---|---|
| `guide-say` | `'texto *resaltado*'` o `{ text, sticky: true }` | Frase puntual (al copiar el email: "¡Copiado! Ahora te toca a ti."). Con `sticky` se queda puesta (la usa la 404). |
| `guide-trick` | — | Un truco al azar que no repite el anterior (botones `[data-trick]`, "Haz un truco"). |
| `guide-tricks` | — | Abre el menú de trucos. |
| `guide-talk` | segundos | Mueve la boca sin bocadillo ("Sobre mí"). |
| `guide-cards` | `{ q, total, want?, at? }` | Trayectoria (lo manda `cards()` de page.ts en cada fotograma): `q` = por dónde va el reparto (la carta de arriba del tapete, con decimales) y `total`. La mascota coloca con eso el brazo y las cartas (deal.ts). Con `want` (justo al soltar una) contesta en `at` dónde tiene la carta en la mano (centro, ancho y giro en pantalla; si ya no la tiene, dónde estaría al soltarla), para que la de la página salga justo de ahí. |
| `guide-ready` | — | Interno: la mascota ya ha cargado. |
| `guide-reach` | — | Interno: la mascota ha llegado a una sección (arranca el relleno de "Sobre mí"). |
| `guide-scroll-away` | — | Interno: has hecho scroll (cierra el menú y corta el truco). |

### 6.3 La mascota (`mascot/`)

- **Aspecto**: imita el estilo del personaje de sebg.ch (tipo Mii, con sombreado de dithering), pero es un modelo propio con los rasgos de Alex.
  - Cabeza casi redonda, ojos ovalados con brillo, cejas cortas y gruesas, sonrisa en D, nariz y orejas pequeñas, cuello alto de sudadera, cuerpo en cúpula de hombros redondos (siempre llega por debajo de la pantalla) y brazos gruesos.
  - **Brazos y manos** (pedido por Alex, mirando los de sebg.ch): brazo y antebrazo del mismo grosor, con los extremos redondos centrados en el codo, para que al doblarlo no se vea el corte. La mano es un guante blanco con su puño (blanco, con el borde enrollado; ya no hay muñequera oscura) y dedos de largos distintos: corazón > anular > índice > meñique, y el pulgar corto y gordo.
  - **Pelo de Alex** ("messy middle part": raya en medio, cortinillas, volumen arriba) y **barba de Alex** (bigote que baja hasta casi la boca y patillas que suben hasta el pelo). Alex prefirió esta barba a una de pocos días: no cambiarla.
  - **Todo lo que se ajusta a mano está en `look.ts` (`AJUSTES`)**: cabeza, ojos, cejas, nariz, boca, barba, orejas, pelo y cuerpo.
- **Dithering** (igual que el de sebg.ch; no tocar sin motivo): 1 bit, Bayer 4×4, puntos de 2 px en escritorio y de 1 px en móvil (con la mascota pequeña, los de 2 px se veían demasiado pixelados; `PIX_WIDE`/`PIX_NARROW` en Mascot.ts, también en dressUp.ts), solo tinta `#0b0b0c` y papel `#fbfbf8`. Luminancia de la luz lineal (Rec. 709) con gamma 1/2,2 contra el umbral, escena pintada en textura HalfFloat, `MeshStandardMaterial` con su aspereza (`ROUGH`) y la luz de `addLights` (model.ts).
- **Tamaño**: de ancho, `clamp(180px, 20vw, 470px)` en escritorio y `--guide-w` en móvil. La figura mide 1,38 × su ancho de alto (`--fh` en Guide.css, a juego con `FRAME_BODY` en Mascot.ts: si cambias uno, cambia el otro).
- **Qué hace**:
  - **Entrada**: al cargar la trae una mano en pixel art, agarrada del pelo desde la derecha, y la suelta (`carryIn.ts`). Al pasar por encima, el cursor es una mano en pixel art (`PixelHand.tsx`).
  - Respira, parpadea y sigue el ratón con los ojos. Si le pasas el ratón por encima, se sorprende o se pone contenta.
  - **Saluda solo en el inicio** (y en la 404, que es su propia página azul): brazo doblado con la mano abierta junto a la cara, la mano se mueve desde la muñeca, ojos felices y la cabeza ladeada. Mano izquierda o derecha al azar (`WAVE` en motion.ts). **En ninguna otra sección levanta la mano.**
  - En "Sobre mí" lo cuenta con el índice levantado marcando el ritmo (`'tell'`). En consola, pesca y contacto explica con gestos (`'point'`). En el círculo de Stack se queda quieta.
  - **En la trayectoria reparte las cartas** (`'deal'`, pedido por Alex; rehecho porque los brazos se veían encogidos y el lanzamiento, raro):
    - **Postura limpia, con los brazos abiertos**: en la mano de fuera, el abanico con las que le quedan, en alto junto a la cara y un poco inclinado hacia ella (`FAN_HOLD`; recogido para que en móvil no se salga por el borde); en la del lado del contenido, la siguiente, a la altura del hombro (`CARD_HOLD`). Las cartas miran de frente: se ve el dorso (`cards.ts`, el mismo dibujo que el de la página: `cardBack.ts`; `LIGHT` compensa la luz de la escena para que salga con los mismos puntos).
    - **El lanzamiento va con el scroll** (nada de tiempos): page.ts le pasa `q` en cada fotograma y de ahí sale el avance `p` del lanzamiento (`deal.ts` → `THROW`): coge impulso junto al hombro (`COCK`), estira el brazo de golpe hacia las cartas y la SUELTA (`RELEASE`: la de la mano desaparece y en ese mismo sitio aparece la de la página), acompaña el gesto hacia arriba con la mano abierta (`FOLLOW`) y vuelve. Mientras lanza, gira un poco la cabeza hacia las cartas. Al subir con la rueda, todo al revés.
    - **Cambio de carta como el guante de boxeo**: la de delante del abanico encoge hasta desaparecer (`TAKE`) y en la mano le crece la siguiente pasándose un pelín (`GROW`); nada aparece ni desaparece de golpe.
    - Tras la última, vuelve a explicar con gestos (y baja el brazo del abanico cuando se queda sin cartas). Las cartas se esconden al caminar, dormirse o hacer un truco.
  - En escritorio camina de perfil cuando cambia de lado (al subir, hacia el otro lado). En móvil no camina: solo se desliza (decidido por Alex).
  - Clic → se ríe y salta. Nariz → estornuda (con un clic o pasándole el ratón por encima de lado a lado: `noseSwipe`, como mucho una vez cada 4 s).
  - **Arrastrar**: dentro de un área pequeña (`DRAG_AREA`), sin estirarse. Cuelga de la cabeza como un Mii, se balancea como un péndulo (`PEND`) con los brazos tiesos hacia arriba y pasa por encima de todo. Tiene inercia: al soltarla (o lanzarla) se pasa de su sitio y rebota hasta pararse (`SPRING`). En el círculo de Stack se mueve menos y, mientras la llevas, puede salirse un poco por arriba y por los lados (recorte `circleClip`).
  - **Dormir**: a los 15 s sin el ratón en la página o sin foco **con la página a la vista** (p. ej. estás en otra aplicación), da un bostezo pequeño (`sfx.yawn`), cierra los ojos y baja un poco la cabeza (`NOD`), que se balancea despacio; le salen "Zzz". **No mueve los brazos ni se estira** (decidido por Alex). En cuanto el ratón se mueve se despierta de golpe, asustada, con un "pim" (`sfx.pim`). Con la pestaña escondida (estás en otra pestaña) no cuenta el tiempo ni se duerme (decidido por Alex), y en segundo plano nunca suena nada (`silent()` en sound.ts).
  - **Trucos**: con triple clic, clic derecho o Intro se abre el menú "¿Qué hago?" con 11 trucos: bailar, volar, peekaboo, estornudar, saco de boxeo, desaparecer (se deshace en puntos y vuelve), posar, enfurruñarse, pánico, hipo y mareo. Cada uno tiene sus frases (`tricks.lines`). El menú se cierra al hacer scroll.
    - **Bailar**: sin prisa, un brazo arriba y otro abajo en diagonal (sin levantarlos del todo), y al final da una vuelta entera sobre sí misma.
    - **Posar**: UNA sola foto, con la V junto a la cara, los ojos abiertos y sonriendo (sin guiño ni segunda foto; decidido por Alex).
  - **Saco de boxeo** (`box`/`punch` en Mascot.ts; en Guide.tsx, `html.boxing`): el cursor pasa a ser un **guante de boxeo en 3D** con el mismo dithering (`guide/boxGlove.ts`, en su propio lienzo). Alex lo quiere como el del vídeo de sebg.ch (`GuanteBoxeoReferencia.mp4`, no se sube): mismo comportamiento y aspecto, pero el modelo es nuestro (guante gris, puño de tela clara con dos franjas oscuras y el borde enrollado). Sus nudillos son la punta del cursor y **siempre apunta a la cabeza de la mascota**. Es 3D de verdad, con **cámara con perspectiva** (`FOV`): se orienta como si la cabeza estuviera un poco detrás de la pantalla (`DEPTH`), así que de lejos se ve de perfil y encima de la cara se mete hacia dentro y el puño queda delante, más grande; nunca se ve de frente (`SIDE`). Mide unos tres cuartos del ancho de la cabeza (`SIZE`). **Aparece creciendo** desde nada (pasándose un pelín, `GROW`) y **se va encogiendo** (`SHRINK`), también al salir y entrar el ratón de la ventana. Al moverlo se ladea con la inercia (`LEAN`) y al pegar avanza girando un poco (`TWIST`). Con el dedo aparece donde tocas. La mascota es el saco. **Solo pega el clic izquierdo** (el derecho no hace nada): cada golpe la balancea hacia el otro lado (muelle `bag`), cierra los ojos y sale un "pum" de puntos (`PixelBurst`). Cada 4 golpes se marea (ojos en espiral, `sfx.dizzy`) y luego sacude la cabeza para despertarse. Se le puede pegar sin fin; un clic izquierdo fuera de la mascota (o Esc, o hacer scroll) quita el guante y se acaba.
  - **Ropa** (`outfit.ts`, diseños propios):
    - Corbata pequeña con cuello de camisa en la trayectoria.
    - Auriculares al cuello en la consola.
    - Gorro de pescador en la pesca: ala caída, pespuntes, ojales y señuelos clavados. Que no parezca de safari.
    - Se la pone al llegar a la sección, con un pop y un saltito, y se la quita al irse.
    - El gorro le aplasta un poco el pelo (`HAT_FLAT`, `rig.hair`) y, al quitárselo, el pelo vuelve a subir con un rebote muy leve, casi ni se nota (pedido por Alex).
    - Las gafas redondas de montura fina solo salen en la 404.
  - **Avisos de modo**: al estrechar la ventana hasta móvil dice "*Modo móvil*, activado." y al volver a ensancharla "¡De vuelta a la *pantalla grande*!" (`tricks.mobile` / `tricks.desktop`).
  - Se pausa con la pestaña oculta y respeta "reducir movimiento".

### 6.4 Móvil (≤ 720 px), como sebg.ch

- **La mascota va siempre abajo y explica lo que hay encima: nunca tapa el contenido.** En `global.css`, `--guide-w: min(36vw, 26svh)` es su ancho y `--guide-zone` el alto de la franja que ocupa. El contenido de cada sección deja ese hueco libre abajo.
- Asoma por el borde de abajo (`--sink: .2`). Al cambiar de lado **solo se desliza** de un lado al otro: ni camina ni se hunde (decidido por Alex).
- El bocadillo va al lado de la mascota, con piquito y por encima del gorro. En el inicio, el contacto y la 404 la mascota va en el centro, un poco más grande (`SIZE_NARROW`), y el bocadillo encima de la cabeza (Guide.css, por `data-from-id`/`data-to-id`).
- "Sobre mí" es un recuadro corto (el párrafo en medio, con un poco de aire arriba, abajo y a los lados) que no se queda fija: el párrafo se rellena mientras pasa por encima de la mascota, justo cuando ésta baja del inicio encogiéndose (lo "dice" de camino).
- Lo que no cabe en su cuadrado se encoge entero en vez de cortarse: `data-fit` + `fitContent()` en page.ts (zoom, como mucho hasta 0,6). Lo llevan Stack y Contacto.
- Proyectos: título arriba y UNA maqueta que alterna navegador / móvil según la frase (`data-line`), encogida para caber entre el título y la mascota.
- El corte de 720 px también está en TypeScript (`matchMedia('(max-width: 720px)')` en useTour, Guide y page.ts). Si lo cambias, cámbialo en todos.

### 6.5 Sección por sección

- **Inicio** (`Hero.astro`): rol + título + botón "Hablemos ↓". La mascota saluda: "Hola, soy *Alex*. Baja con la rueda y te lo cuento todo."
- **Sobre mí** (`About.astro`): un párrafo breve y profesional ("Soy desarrollador full stack con base en Barcelona y trabajo tanto el backend como el frontend. Construyo webs y aplicaciones rápidas y accesibles, pensadas para *quien las va a usar*, y cuido que todo encaje…") que se rellena palabra a palabra con el scroll, de gris a tinta (`[data-fill]`, `fillWords` en page.ts). Sin "desde hace un año" ni nada que caduque (regla de no poner fechas).
  - **Sin bocadillos** (`guide.about` vacío; largo fijo, `lines = 3`): lo "dice" la mascota, con el índice levantado y moviendo la boca (`guide-talk`).
  - En escritorio, el relleno empieza cuando la sección se queda fija y la mascota ya ha llegado. Si bajas más rápido, se pone al día de palabra en palabra (~40 por segundo).
  - Con el sonido puesto, cada palabra hace "bum" (`sfx.word`, como mucho ~7 por segundo), también cuando se vacían al subir.
- **Trayectoria** (`Path.astro`) — **CARTAS DE PRESENTACIÓN** (idea de Alex; pendiente de su visto bueno; sustituyen a las acreditaciones, a la vagoneta y al tren):
  - Cada sitio por el que ha pasado Alex es una carta, entre carta de baraja y tarjeta de visita (diseño propio, pedido por Alex "más profesional"): número y palo en dos esquinas, la etiqueta ("Formación" / "Trabajo" / "Próximamente") arriba a la derecha, el emblema en medio y abajo a la izquierda el sitio y el papel, con una rayita encima. Los palos son iconos vectoriales dibujados en Path.astro (`ICONS`): birrete = formación (gris más oscuro), maletín = trabajo (más claro), destello = la que falta; en el emblema, sobre un círculo con aro y con su sombra de puntos.
  - **Todo con dithering** (pedido por Alex: "que la carta sea igual que la que tiene mi personaje, solo que más grande"). Cada carta tiene dos capas con el mismo giro: `.dith`, el dibujo en grises (papel, filete, palos, emblema, la sombra) que el filtro `#dith-card` pasa a tinta y papel con los puntos de la mascota; y `.txt`, encima, el número, la etiqueta, el sitio y el papel, nítidos. El dorso es el MISMO dibujo que el de la carta 3D de la mano (`cardBack.ts`): papel, un campo oscuro con un enrejado en rombos y un sello con las iniciales (ya no lleva el favicon).
  - **En el orden de Alex** (`path.stops`, cada una con su `kind`): grado medio SMR → CPU Informàtica Nord → grado superior DAM → SetDevelopers → Mailboxes → "¿Tu equipo?" (marco punteado, "Por descubrir"). Sin fechas.
  - Frases (`guide.experience`): 1 de entrada ("Te reparto mis *cartas de presentación*: una por cada etapa.") + 1 por carta; la última, "¿Y la siguiente carta? La de *tu equipo*, si me haces un hueco."
  - **La mascota las reparte con el scroll** (`cards()` en page.ts, con las mismas cuentas que los bocadillos): un solo número `q` (la carta de arriba) sigue al scroll con un muelle y se lo pasa a la mascota en cada fotograma (evento `guide-cards`). La mascota tiene las cartas en la mano (§6.3); al final de cada tramo lanza la siguiente y, justo cuando la suelta (`THROW.RELEASE` de deal.ts, el mismo número en los dos lados), la carta de la página sale de donde la tenía en 3D, del mismo tamaño y con el mismo giro, vuela en arco suave (sale hacia arriba y hacia las cartas, como el brazo) girando boca abajo (una vuelta entera), se da la vuelta a medio camino y cae justo con su frase. Cuando cae otra encima, la anterior "pasa": gira hacia la mascota alrededor de un punto por debajo (`--fan` grados, `--pivot`) y forman un abanico en el que se ve el número de cada una. Al subir, todo se deshace y vuelven a la mano.
  - Sonidos: "fsh" al lanzarla (`sfx.flick`) y "tac" al caer (`sfx.card`), solo hacia delante.
  - Medidas (pedido por Alex): título centrado arriba (ahí se queda); la carta (5:7) arriba a la derecha (`--c: 75vw`: un pelín más a la derecha, para que el abanico abierto no ocupe tanto), un poco por debajo del título (`--lift: .5` y un poco más de aire en `--band-top`), y con el tamaño justo para que el abanico abierto quepa entero (`--fan-h` × su alto; antes la última se cortaba por abajo en pantallas bajas). El abanico se abre hacia la mascota y llena la pantalla. En móvil, centrado y abierto a los dos lados (`--shift: .5`), en el hueco entre el título y la franja de la mascota, para que quepa y se lean los números.
  - La sombra de puntos (`.shade`, la silueta en gris al 50 %, dentro de la capa de puntos) siempre cae abajo a la derecha (`--shade` px; el script la coloca por dentro del giro) y se va separando de la carta mientras vuela: al salir de la mano no tiene sombra, como la carta 3D.
  - Con "reducir movimiento", las cartas aparecen en su sitio, sin vuelo. Sin JS, las cartas en fila, boca arriba.
  - Título: sigue siendo "Trayectoria" (alternativas por si Alex quiere cambiarlo: "Mi recorrido", "Experiencia y formación").
- **Consola propia** y **App de pesca** (`Featured.astro`): solo título + botón arriba y la maqueta (navegador + móvil) llenando el resto (container queries `cqw`/`cqh`). Lo que explica el proyecto lo dice la mascota.
  - Consola: navegador a la izquierda y móvil delante, a la derecha. Pesca: al revés, y su título un poco más a la derecha (`#fishing .titles`).
  - El móvil puede salirse del hueco hacia la mascota, pero nunca meterse debajo de ella.
  - Las capturas son provisionales ("Captura en camino", con una luz en dithering). Las de verdad aparecerán con un fundido de dithering y podrán cambiar según la frase (`data-line`).
- **Stack y formación** (`Stack.astro`; en sebg.ch, la rejilla "All work"):
  - Tecnologías con su logo (`simple-icons`, CC0, metidos en el HTML al compilar; C# y SQL son dibujos propios), en tinta y con el color de su marca al pasar el ratón. Debajo, formación e idiomas.
  - El título sube desde su ranura y las tarjetas saltan una tras otra.
  - La mascota se encoge a un avatar redondo en la esquina inferior izquierda (cabeza, cuello y hombros sobre un disco claro con aro fino). El círculo solo se cierra al final del viaje.
  - En móvil, versión compacta (tecnologías en filas: logo pequeño + nombre) y, si aun así no cabe, se encoge (`data-fit`).
- **Contacto** (`Contact.astro`), el final de la página:
  - "¿Hablamos?" + "Busco una nueva oportunidad como desarrollador o técnico IT." + el email grande. Al pasar por encima cambia de color; al hacer clic se copia, pone "¡Copiado!" y la mascota dice "¡Copiado! Ahora te toca a ti." (`CopyEmail.tsx`).
  - Debajo, tres columnas: LinkedIn ↗ | GitHub ↗ | (vacía). Y en la fila de abajo: "© año Alex Correa" | "Vísteme" (→ 404) | "Haz un truco". Sin subrayados.
  - Última frase de la mascota: "Si te gusta lo que hago, *escríbeme* y hablamos."
  - En móvil la mascota va en el centro (en escritorio, abajo a la derecha) con el bocadillo encima de la cabeza; el contenido deja libre ese hueco.
- **404 "Vísteme"** (`NotFound.astro` + `guide/dressUp.ts`), el easter egg (como el "Dress me up" de sebg.ch):
  - Rutas: `/{idioma}/404/` (el enlace "Vísteme") y la 404 de verdad (`src/pages/404.astro` → `dist/404.html`, con `error_page 404` en nginx; si la ruta era de /ca/ o /en/, pasa a ese idioma).
  - Fondo azul, "Página no encontrada", un 404 enorme y "Volver al inicio" (textos en `notfound`).
  - La mascota sale con toda la ropa (gorro, gafas, auriculares y corbata), se asusta y la ropa sale volando por la pantalla dando vueltas. Hay que cogerla y lanzársela a la cabeza: **solo se la pone si la has tocado tú**. Con todo puesto da las gracias y señala el botón.
  - La ropa nunca sale de la pantalla: rebota en los bordes, no se puede sacar arrastrándola y se suelta si se pierde el puntero (fuera de la ventana, `lostpointercapture`, `blur`). Funciona con el dedo.
  - Si agitas a la mascota (`onShake` en Mascot.ts), se le cae lo que lleve puesto, hacia donde la agitas.
  - Si estornuda vestida (clic en la nariz o el truco), con el "¡achís!" se le vuela todo y dice "¡Achís! …¡Ay, *mi ropa*! ¿Me la lanzas otra vez?" (`notfound.sneeze`; `sneeze()` de dressUp.ts, desde Guide.tsx).
  - La ropa sale volando con fuerza y frena poco (`SPEED`, `DRAG`): recorre la pantalla. En móvil vuela un poco más pequeña, sobre todo el gorro (`FLY_NARROW`).
  - Tiene su propio lienzo encima de todo, con el mismo dithering. Con "reducir movimiento", la ropa queda quieta en huecos fijos (`STILL_WIDE` / `STILL_NARROW`).

### 6.6 Sonido (`lib/sound.ts`)

- Todo se genera con Web Audio en el código, sin archivos. **Empieza en silencio** (decidido): solo suena si el visitante lo activa con el botón de abajo a la derecha.
- `sfx.tick` (bocadillos escribiéndose), `sfx.word` (el "bum" de cada palabra de "Sobre mí"), `sfx.flick` / `sfx.card` (lanza / cae una carta de la trayectoria) y los de la mascota (`pop`, `boing`, `sneeze`, `yawn`, `pim`, `punch`, `dizzy`, uno por truco…).

## 7. Paleta (un color por sección)

| Sección | Clase | Fondo | Texto |
|---|---|---|---|
| Inicio y 404 | `.t-blue` | azul `#2261e9` (elegido por Alex) | claro |
| Sobre mí | `.t-white` | blanco cálido `#f6f4ef` | tinta `#0b1620` |
| Trayectoria | `.t-navy` | azul marino `#0e2a47` | claro `#eef4f8` |
| Consola | `.t-lilac` | lila `#b9a2f0` | tinta |
| Pesca | `.t-coral` | coral `#ff7a59` | tinta |
| Stack y formación | `.t-sage` | verde salvia `#a3c9a8` (pendiente del visto bueno de Alex) | tinta |
| Contacto | `.t-black` | negro `#0b0b0c` | claro |

Descartados por Alex: turquesa, gris claro y amarillo.

## 8. Referencia: sebg.ch

Los vídeos de referencia están en `F:\Proyectos\Recursoso\` y en la raíz del proyecto (`*.mp4`; no se suben). Lo que tomamos de sebg.ch, hecho a nuestra manera:
- Secciones a pantalla completa, cada una de un color, con corte de puntos y rejilla de líneas verticales.
- Una mascota fija que acompaña el scroll: cambia de lado, de ropa y de gesto según la sección y "actúa" lo que cuenta.
- Bocadillos blancos con sombra de puntos que se escriben solos y resaltan palabras con el color de la sección.
- "Sobre mí" que se rellena palabra a palabra, proyectos con maqueta de navegador + móvil y la rejilla "All work" con la mascota en un círculo (en nuestra web, Stack y formación).
- Contacto negro con easter eggs ("Dress me up", "Do a trick"), menú de trucos y botón de sonido.
- En móvil: la mascota abajo explicando lo de arriba, todo apilado y "Sobre mí" pasa rápido. Avisos de "modo móvil" / "back to the big screen".

Descartada como referencia: s0animation.com.

## 9. Despliegue (ya funciona)

- Flujo: cambios en local → `git push` a `main` → GitHub (`Alexcoti284/portfolio`) → **Coolify despliega solo** (GitHub App + auto deploy).
- Servidor: Oracle Cloud Always Free, VM A1 **ARM** (Ubuntu) con Coolify. Build Pack **Dockerfile** (Node 22 compila, nginx:alpine sirve) y puerto **80**. Si cambias algo del build, comprueba que el `Dockerfile` sigue funcionando (la imagen se compila en ARM).
- Puertos 80/443 abiertos en la Security List de Oracle y en iptables.
- Dominio actual: `http://portfolioalex.<IP>.sslip.io`. Falta un dominio bonito: gratis, `alexcorrea.is-a.dev` (se pide con un PR en GitHub), o comprar uno (~10–15 €/año). `site` de `astro.config.mjs` ya apunta a `https://alexcorrea.is-a.dev`; si se elige otro, cámbialo ahí y en Coolify → Domains.

## 10. Hoja de ruta

- **v1** (web oscura sencilla): hecha y sustituida por la v2.
- **v2, al estilo de sebg.ch (en curso)**: está hecho todo lo de §6. Falta:
  - El visto bueno de Alex a la mascota, a las cartas de la trayectoria (con dithering y el lanzamiento nuevo) y al favicon (rehecho).
  - Las capturas reales de los proyectos (aparecerán con un fundido de dithering). Cuando estén, rehacer también las imágenes del README (`.github/readme/`: consola, pesca y la tira del móvil).
  - Textos con personalidad: profesionales para reclutadores, pero que suenen a Alex (guiños a la pesca y a sumergirse).
- **v3, después**:
  - **Fondo del mar** al final de la página: una zona personal escondida, separada de lo profesional, con peces interactivos (huyen o siguen al ratón). La mascota "se tira al agua" para llegar.
  - **Minijuego de pesca**: lanzas la caña y cada pez muestra una faceta de Alex (`favorites` en content.ts). Tiene que incitar a jugar:
    - Videojuegos: Overwatch, Minecraft y The Binding of Isaac.
    - Anime: JoJo's Bizarre Adventure, Made in Abyss y Re:Zero.
    - Animales: gatos, ratas y el pez gato / siluro.
    - Afición: la pesca.
  - Logo definitivo a juego con la mascota.
  - Textos de la zona personal también en es/ca/en.
- Ideas por confirmar: fondo de puntos animado en canvas (ingrassiadaniel.it), transición con dithering hacia el fondo del mar (mauricemoynihan.com), efecto puntillismo en las capturas.

## 11. Pendiente de Alex

- [ ] Dar el visto bueno a las cartas con dithering, a la postura y el lanzamiento nuevos de la mascota y al favicon rehecho (círculo con la cara y los hombros, sin raya).
- [ ] Dar el visto bueno a la mascota (cara, saludo y dormir) y al verde salvia de Stack.
- [ ] Pasar el enlace de GitHub del proyecto final de DAM (→ `console.link`).
- [ ] Selfie con fondo liso (para el puntillismo y la mascota; no se sube al repo).
- [ ] Revisar los textos de la experiencia y la frase del inicio.
- [ ] Decidir el dominio.
