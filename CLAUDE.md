# CLAUDE.md — Portfolio de Alex Correa

Contexto para Claude Code. Léelo entero antes de tocar nada. Responde siempre en **español**.

## Qué es

Portfolio web personal de **Alex Correa Tirado**. **Su nombre va SIEMPRE sin tilde: "Alex"** (decidido por él el 2 dic 2026, en todos los textos y los 3 idiomas; los nombres propios no se traducen). Título de la pestaña con un solo guion: "Alex Correa - Desarrollador Full Stack". Si cambias de pestaña dice "Te espero aquí" (`meta.away`). Favicon/logo = cara de la mascota en pixel art sobre azul (`public/favicon.svg`). Desarrollador full stack y técnico IT junior de Granollers (Barcelona). Está buscando trabajo y la web es su carta de presentación para LinkedIn y reclutadores: tiene que verse profesional **y** demostrar que sabe programar (animaciones, interacción, detalle).

Concepto: un **recorrido guiado por una mascota 3D de Alex** (con sombreado de dithering) a través de secciones a pantalla completa, **cada una de un color**. Lo profesional va arriba; abajo del todo, escondido, el **fondo del mar** (v3): su zona personal, con peces interactivos y un minijuego de pesca, para quien quiera conocerle.

**Referencia principal: [sebg.ch](https://www.sebg.ch/)** (decidido en diciembre de 2026). Tomamos su estructura y sus mecánicas, pero hechas por nosotros (ver "Reglas de trabajo"):
- Hero con saludo de la mascota que invita a bajar para "hacer el tour".
- Proyectos destacados uno a uno (con maqueta de móvil o pantalla) y debajo una lista de todo el trabajo.
- Contacto con frase directa y email que se copia al hacer clic.
- **Mascota** flotante que acompaña el scroll y cambia de pose y de bocadillo en cada sección. Se puede arrastrar, reacciona (cosquillas, modo móvil, vuelves a la página…) y tiene un menú de "trucos" (bailar, desaparecer, estornudar…).
- **Entrada al cargar** (siempre, también al recargar): cada línea de los textos con `data-rise` sube desde debajo de su propia línea, una tras otra (script en `Layout.astro`, estilos `.rl`/`.ri` en `global.css`); luego aparecen los botones (`.rise-fade`), sube la mascota y sale el bocadillo.
- **Entrada de sección**: `Layout.astro` pone `.in` en cada `.screen` cuando llega a ~65 % de la pantalla. En Tecnologías (título "Stack y trayectoria") el título sube desde su ranura (`.rise-slot`) y las tarjetas saltan una tras otra (`.pop` con `--k`).
- **Sin header**: la página empieza directamente con el hero. Solo hay un selector de idioma discreto arriba a la derecha (`LangSwitch`).
- **A todo el ancho** (sin `max-width`), como sebg.ch. **Pantallas de proyecto/experiencia (`Featured.astro`)**: solo kicker + título + botón arriba y la maqueta llenando el resto del cuadrado (container queries `cqw/cqh`); el texto explicativo lo dice la mascota. Si no hay botón (SetDevelopers, escrito así y no en mayúsculas: decidido el 4 dic 2026), el título va solo **arriba a la derecha**, en la esquina (`.head.solo`; en móvil, a la izquierda). En móvil: título arriba, UNA maqueta a todo el ancho que alterna navegador/móvil según la frase (`data-line` que pone `guide/useTour.ts` en la sección activa; servirá para cambiar capturas por frase). Mascota grande (20vw escritorio, 40vw móvil; la figura mide 1,38 × su ancho de alto para que la mascota quede alta y se vea bastante cuerpo: `--fh` en Guide.css a juego con `FRAME_BODY` en Mascot.ts) y bocadillo encima.
- **La mascota puede decir frases puntuales**: `dispatchEvent(new CustomEvent('guide-say', { detail: 'texto *resaltado*' }))`. Se usa al copiar el email ("¡Copiado! Ahora te toca a ti."). Otros eventos: `guide-trick` (un truco al azar que no repite el anterior: botón "Haz un truco" del contacto), `guide-tricks` (abre el menú), `guide-talk` (mueve la boca `detail` segundos, sin bocadillo).
- **"Sobre mí" (decidido el 4 dic 2026)**: párrafo breve que empieza por "Soy desarrollador full stack…" y **sin bocadillos** (`guide.about` vacío; el largo del scroll es fijo, `lines = 3` en `About.astro`): lo "dice" la mascota, con el índice levantado marcando el ritmo (pose `tell`, `TELL` en motion.ts) y moviendo la boca mientras se rellena. **El relleno no empieza hasta que la sección se queda fija y la mascota ya ha llegado a su sitio** (`useTour.ts` pone `data-guide-arrived` en las secciones a las que ya ha llegado y avisa con `guide-reach`; `scripts/page.ts` espera y, si bajas más rápido, pone las palabras al día de una en una, ~40 por segundo).
- **Sin footer**: la página termina en la sección de contacto ("¿Hablamos?"), sin la pista "Aún queda fondo" ni el texto "Clic para copiar" (el email cambia de color al pasar por encima y dice "¡Copiado!" al hacer clic). Abajo, dos columnas: LinkedIn ↗ | GitHub ↗ y debajo de cada uno "© año Alex Correa" | **"Haz un truco"** (hace un truco al azar; decidido el 4 dic 2026). En móvil el contenido deja libre el sitio de la mascota y su bocadillo para que no tapen los enlaces.
- **Cajas con reborde de dithering REAL** (no una rejilla de puntos): filtros SVG de dithering ordenado con matriz de Bayer 4×4 en `DitherDefs.astro`. `.dots-shadow` = sombra desplazada rellena con un tablero de ajedrez de cuadros de 2 px, nítida (en la sección negra, sombra negra) y sin degradado, como en sebg.ch. El corte entre secciones también es una franja de tablero de 6 px, salvo hero→sobre mí, pesca→tecnologías y tecnologías→contacto, que son lisos (clase `no-cut`). Rejilla de fondo: 13 líneas en escritorio, 5 en móvil. Sin "kickers" ni subtítulos encima de los títulos (`#ds-ink`, `#ds-ink-sm`, `#ds-soft` en fondo negro); `filter: url(#dither)` = dithering del alfa de cualquier degradado (cortes entre secciones, capturas provisionales).
- **Cada sección es un "cuadrado" fijo** (`.stage`, sticky) con una pista de scroll debajo (`.runway`, mide `--lines` × `--per-line`). **El bocadillo de la mascota avanza SOLO con el scroll** (decidido por Alex, nada de temporizadores): al bajar se escribe letra a letra, cada frase espera a que sigas bajando y al subir se desescribe. Bocadillo sin piquito, **salvo el saludo del hero**: una sola frase, ya fuera al cargar, con piquito hacia la cabeza; sigue a la mascota cuando empieza a cambiar de lado y desaparece a mitad de camino. Si el visitante ya había entrado (`localStorage` `alex-visto`) el saludo es `guideBack` ("Anda, has vuelto. ¿Repetimos el recorrido?"). Como en sebg.ch, **cada frase es su propio bocadillo** con una vida ligada al scroll: sale de DENTRO de la mascota (detrás de ella) subiendo y apareciendo, se queda en su sitio mientras se escribe y se va hacia arriba desvaneciéndose mientras sale la siguiente (puede haber dos a la vez). Según la velocidad de la rueda los bocadillos se **inclinan** (bajar → izquierda, subir → derecha) y un muelle los endereza. Variables `--o`/`--e`/`--y` en cada bocadillo y `--tilt` en `.guide` (`guide/useTour.ts`). La inclinación es suave (máx. 4,5°). **La mascota cambia de lado al ritmo del scroll** (`data-from`/`data-to` + `--m` en `.guide`): viaja mientras la siguiente sección sube desde abajo hasta la mitad de la pantalla, es decir, en el hueco entre la última frase de una sección y la primera de la siguiente; cuando sale esa primera frase ya está colocada.
- Las secciones donde sebg.ch enseña sus trabajos las usamos para **tecnologías, experiencia y lo que Alex quiera presentar**, porque tiene pocos proyectos.
- Descartado: la referencia de s0animation.com. No usar.

### Cómo funciona sebg.ch (analizado del vídeo de Alex, 1 dic 2026)
Vídeos en `F:\Proyectos\Recursoso\` y en la raíz del proyecto (`*.mp4`, ignorados en `.gitignore`: no se suben). Lo que hay que reproducir **con nuestro estilo**:
- **Secciones a pantalla completa, cada una con su color de fondo** (hero azul → sobre mí claro → un color por proyecto → "All work" claro → contacto negro). El corte entre colores es una **línea de puntos (dithering)**. Fondo con **líneas verticales finas** de rejilla.
- **La mascota es fija en pantalla** y acompaña todo el scroll: cambia de lado (derecha en el hero, izquierda en proyectos…), **cambia de accesorio según la sección** (pajarita, gafas, gorro) y **actúa lo que cuenta** (señala el texto, mira un reloj de pulsera, saluda). Parece un **modelo 3D tipo Mii con sombreado de dithering** (gira la cabeza, mueve brazos).
- **Bocadillos** blancos, redondeados, con **sombra desplazada hecha de puntos**. El texto se escribe solo (letras de gris claro a oscuro) y resalta palabras clave con el color de la sección.
- **"Sobre mí"**: párrafo grande que se va "rellenando" palabra a palabra con el scroll (de gris a negro).
- **Proyecto destacado**: título grande + botón "View project →", maqueta de navegador + móvil superpuesta. Las **imágenes aparecen con un fundido de ruido/dithering**. Dentro hay demos jugables (rascar para descubrir, comparador).
- **"All work"**: rejilla de tarjetas (filas de 3 y de 2 alternas), imágenes con fundido de dithering. Aquí **la mascota se encoge a un avatar redondo** en la esquina inferior izquierda.
- **Contacto** (fondo negro): título enorme, subtítulo, email grande subrayado, LinkedIn ↗ GitHub ↗ y una fila pequeña con © + "Dress me up" + "Do a trick". La mascota grande a la derecha saludando.
- **Menú de trucos**: bocadillo "¿Qué hago?" con 11 opciones en 3 columnas (la opción con hover se pone en píldora negra). Cada truco tiene su frase ("Nadie mira, ¿no?" al bailar, "Aaah, ¿quién ha roto producción?" en pánico…). Desaparecer = se deshace en puntos y vuelve.
- **Botón de sonido** fijo abajo a la derecha (efectos de sonido).
- **Móvil**: todo apilado, mascota más pequeña abajo con el bocadillo al lado; al estrechar la ventana dice "modo móvil".

## Stack y comandos

- **Astro 7 + React 19** (islas solo donde hace falta interacción) · TypeScript · CSS propio (sin Tailwind).
- Fuentes autoalojadas con `@fontsource`: **Funnel Display Variable** (títulos, `--display`) + **Space Grotesk Variable** (texto, `--font`) + JetBrains Mono (detalles, `--mono`). Son las mismas familias que usa sebg.ch; las dos primeras son libres (Google Fonts, OFL).
- i18n con rutas `/es/`, `/ca/`, `/en/`. La raíz `/` redirige según el idioma del navegador (por defecto `es`).

```bash
npm install
npm run dev      # http://localhost:4321/es/
npm run build    # genera dist/
```

En Windows/PowerShell ya se configuró `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

## Estructura

```
src/
  i18n/content.ts      ← TODO el contenido (textos es/ca/en, frases de la mascota en `guide`,
                         `sections` = orden, color y lado de la mascota de cada pantalla)
  layouts/Layout.astro ← <head>, mascota guía + botón de sonido (islas React)
  scripts/page.ts      ← efectos de la página: título "Te espero aquí", entrada de los textos
                         ([data-rise]), apariciones (.reveal/.in), cuadrados (.stage) y párrafos
                         que se rellenan con el scroll ([data-fill])
  pages/index.astro    ← redirección por idioma
  pages/[lang]/index.astro ← orden de las pantallas
  components/          ← Hero, About, Featured (experiencia/proyectos), Stack, Contact, DitherDefs,
                         LangSwitch, SoundToggle.tsx, CopyEmail.tsx
  components/guide/    ← el guía: Guide.tsx (+ Guide.css), useTour.ts (todo lo que va con el
                         scroll), carryIn.ts (entrada con la mano), Typed.tsx, PixelHand.tsx
  components/mascot/   ← la mascota 3D: look.ts (AJUSTES A MANO: cara, barba, pelo, cuerpo),
                         model.ts (la forma), motion.ts (poses, gestos y trucos), dither.ts
                         (filtro de puntos), Mascot.ts (control y animación), tricks.ts
  lib/sound.ts         ← sonidos generados con Web Audio (tick, pop, boing, sneeze…)
  styles/global.css    ← temas de color por sección (.t-white, .t-yellow…), rejilla,
                         sombra de puntos (.dots-shadow), botón píldora (.pill)
public/favicon.svg
Dockerfile + nginx.conf ← build con Node 22 y servido con nginx:alpine (puerto 80)
```

## Reglas de trabajo

- **Cualquier texto nuevo va en `content.ts` y en los 3 idiomas** (es, ca, en). Nunca texto fijo en los componentes.
- **Un color por sección** (decidido el 1 dic 2026; se descarta el degradado de "profundidad" blanco→negro y su script se quitará). Paleta propia (Alex descartó turquesa, gris claro y amarillo; verde salvia pendiente de su visto bueno):
  | Sección | Fondo | Texto |
  |---|---|---|
  | Hero | azul `#2261e9` (elegido por Alex) | claro |
  | Sobre mí | blanco cálido `#f6f4ef` | tinta `#0b1620` |
  | Experiencia (SetDevelopers) | azul marino `#0e2a47` | claro `#eef4f8` |
  | Consola DAM | lila `#b9a2f0` | tinta |
  | App de pesca | coral `#ff7a59` | tinta |
  | Tecnologías y resto de experiencia | verde salvia `#a3c9a8` | tinta |
  | ¿Hablamos? | negro `#0b0b0c` | claro |
  Cada sección define sus variables (`--bg`, `--text`, `--muted`, `--accent`…) y los componentes solo usan variables. **Nunca colores fijos en los componentes.** Corte entre secciones con línea de puntos y rejilla de líneas verticales finas de fondo.
- Respeta `prefers-reduced-motion` en todas las animaciones.
- Responsive obligatorio: comprobar en móvil (~390 px) y escritorio.
- Rendimiento: las animaciones pesadas en `<canvas>`, con `requestAnimationFrame`, pausadas cuando no están en pantalla (IntersectionObserver) o con la pestaña oculta.
- Las ideas, la estructura y las mecánicas se pueden tomar de otros portfolios (sebg.ch es la referencia principal), pero **nada de copiar su código, sus dibujos, su mascota, sus textos ni sus estilos** tal cual. El código, la mascota (basada en Alex), los textos y la paleta son nuestros.
- Tras cada cambio: `npm run build` sin errores antes de dar por terminado.

## Contenido: lo que SÍ y lo que NO

**Datos de contacto** (ya puestos en `profile`):
- Email: alexcorreatirado284@gmail.com
- LinkedIn: https://www.linkedin.com/in/alexcorreatirado/
- GitHub: https://github.com/Alexcoti284

**Experiencia**: Mailboxes (operaciones y soporte, incluida la imprenta digital) · SetDevelopers (Full Stack: .NET Core, C#, Node.js, TypeScript, Apache Kafka, MySQL, unos 6 meses) · CPU Informàtica Nord (soporte IT).
**Formación**: CFGS DAM (Técnico Superior) · CFGM SMR (Técnico). **Idiomas**: español y catalán nativos, inglés B2.

**NO poner**:
- **Fechas**: ni en experiencia ni en proyectos (los campos `period` están vacíos a propósito y el componente los oculta).
- **Descarga del CV**: `profile.cv` se queda vacío.
- **Nada del servidor de Minecraft ni de administración de servidores.**
- **Las certificaciones/cursos de Google** (Career Certificates, AI Essentials).
- **El proyecto de Angular** de los estudios.
- Que el portfolio está alojado en su propio servidor.

**Proyectos**:
1. *Consola de videojuegos propia*: proyecto final de DAM (juego en Godot + sistema operativo a medida sobre Raspberry Pi + web de compraventa). Alex lo está montando en GitHub; añadir el enlace (`link`) cuando lo pase.
2. *App de pesca*: en desarrollo (web + móvil: capturas, spots, sesiones, parte social).
Puede que añada otro proyecto más adelante.

**Frase de presentación** (provisional, propuesta por Claude): "Construyo aplicaciones de principio a fin y me aseguro de que funcionen en el mundo real." Alex puede cambiarla.

## Estado y hoja de ruta

### v1: HECHA ✅
Web profesional oscura en 3 idiomas: hero con título que se escribe solo (rota entre roles), Sobre mí, Experiencia, Proyectos, Tecnologías, Contacto (copiar email + LinkedIn + GitHub), aparición al hacer scroll, rejilla de puntos estática de fondo, degradado a azul al bajar, pista en el footer ("Aún queda fondo… sigue bajando"). Logo provisional: monograma "AC" con la C en forma de anzuelo.

### v2: REHACER AL ESTILO SEBG.CH (en curso)
Se rehace la web casi entera sobre la estructura de sebg.ch. Orden previsto:
1. ✅ Fuentes nuevas, header y footer eliminados. (El degradado blanco→negro hecho aquí se sustituye por colores por sección.)
1b. ✅ **Secciones con su color**, cortes de puntos, rejilla, bocadillos con sombra de puntos, texto que se escribe solo y párrafo de "Sobre mí" que se rellena con el scroll. Mascota provisional (silueta SVG de puntos en `Guide.tsx`).
1c. ✅ **Sonido** (Web Audio generado en código, sin archivos copiados): tecleo suave cuando se escriben los bocadillos y soniditos de la mascota (al tocarla, estornudo, trucos…). Botón de sonido fijo abajo a la derecha. **Empieza en silencio** (decidido): solo suena si el visitante lo activa.
2. 🟡 **Mascota 3D con dithering** — REHECHA DESDE CERO el 3 dic 2026 (tercera versión), pendiente del visto bueno de Alex. Réplica del estilo del personaje de sebg.ch (Alex pidió copiarlo tal cual salvo el pelo): cabeza tipo Mii **un poco ovalada** (superelipse; el 3 dic Alex la pidió primero más estrecha y larga y luego un pelín más redonda: punto medio), ojos ovalados con brillo a la altura de las orejas, cejas cortas y gruesas, sonrisa en D, nariz pequeña, orejas, **barba en 3D fina** (poco grosor) que sale de la cara (solo por delante de las orejas; cubre el bigote hasta debajo de la nariz y **deja piel alrededor de la boca**, no es barba completa; el bigote baja hasta casi tocar la boca: `barba.hueco` en look.ts) y **patillas que suben hasta el pelo**, un poco más claras y cortas arriba (degradado muy suave), cuello alto de sudadera corto, **cuerpo en óvalo** claro (como sebg.ch; es largo y siempre llega por debajo de la pantalla) y **brazos gruesos** a juego, con guante blanco grande y muñequera oscura (en reposo quedan dentro del cuerpo). **Pelo de Alex: "messy middle part"** (fotos de referencia de Alex): raya en medio, cortinillas a los lados de la frente, volumen arriba, tapa la parte de arriba de las orejas y por detrás baja hasta la nuca estrechándose; hecho con mechones en 3D sobre una base oscura, con puntas sueltas que salen del contorno. Los rasgos se colocan sobre la superficie real de la cabeza (rayo contra la malla). Dithering de 1 bit (Bayer 4×4, solo tinta y papel, puntos de 2 px). **Todo lo que se puede tocar a mano está en `src/components/mascot/look.ts` (`AJUSTES`)**. Hace: entrada con la mano al cargar como sebg.ch (`guide/carryIn.ts`: la trae agarrada por el pelo desde el borde derecho, levantada dentro de su lienzo para que nunca se vea dónde acaba el cuerpo, y la suelta), cursor de mano en pixel art al pasar por encima (`guide/PixelHand.tsx`, abierta / agarrando), respirar, parpadear, seguir el ratón, gestos de presentación por frase (mano abierta / señalar / mano levantada), hablar (boca), **caminar al cambiar de lado** (de perfil hacia donde se mueve; al subir con la rueda, hacia el otro lado), círculo de tecnologías (cabeza, cuello y hombros con aire alrededor, como el avatar de sebg.ch; disco claro con aro fino; mientras se encoge y camina hacia la esquina el cuerpo llega siempre hasta abajo y el círculo solo se cierra al final), más grande en inicio y contacto, clic → se ríe y salta, nariz → estornuda, arrastrar con inercia (los bocadillos lo siguen), dormirse a los 15 s sin ratón o sin foco (se despierta en cuanto el ratón se mueve por la página, sin hacer clic), menú de trucos (triple clic, clic derecho o Intro; se cierra al hacer scroll) con 11 trucos (`mascot/motion.ts`) y "Haz un truco" en el contacto (uno al azar). **Movimiento con el scroll sin tirones**: `guide/useTour.ts` lleva UNA posición continua del recorrido (sección + avance del cruce) que sigue al scroll con un muelle críticamente amortiguado (`GLIDE`: arranca despacio y frena sin pasarse; Alex lo pidió más lento y limpio); de ella salen el lado, el tamaño, el círculo y el caminar. Falta: accesorios por sección. **Logo/favicon**: cara de la mascota en pixel art 16×16 sobre el azul del hero (`public/favicon.svg`). Comportamiento decidido por Alex:
   - Si el ratón sale de la página (o la ventana pierde el foco) → a los 15 s se duerme; en cuanto el ratón vuelve a moverse por la página → se despierta, aunque no se haga clic.
   - Los ojos siguen al ratón. Al pasar el ratón por encima → se sorprende o se pone contento.
   - Se puede agarrar y arrastrar dentro de un **área pequeña** (`DRAG_AREA` en Mascot.ts, en unidades del muñeco: va con su tamaño), **sin estirarse**, como un Mii: cuelga de la cabeza, se balancea como un péndulo (`PEND`), **los brazos van tiesos** abiertos hacia arriba y pasa **por encima de todo** (también del botón de sonido). **Tiene inercia** (4 dic 2026, "más bouncy"): muelles `SPRING` en Mascot.ts; al soltarla (o lanzarla) se pasa de su sitio y rebota adelante y atrás varias veces hasta pararse (con "reducir movimiento", sin rebotes).
   - En el **círculo de tecnologías** se mueve menos y, mientras la llevas, **puede salirse un poco del círculo** por arriba y por los lados (la cabeza y los brazos tapan el aro; por abajo sigue cortada). El recorte del círculo lo pone Mascot.ts (`circleClip`, `clip-path` de la figura), no el CSS. El aro y el disco no se tocan.
   - Clic en la nariz → estornuda.
   - Triple clic → menú de trucos: bailar, volar un poco, peekaboo, estornudar, saco de boxeo, desaparecer y aparecer, posar (la V con la mano junto a la cara y luego con las dos; sin móvil, decidido por Alex), enfurruñarse (sulk), pánico, hipo, mareo (dizzy).
   - Respetar `prefers-reduced-motion`.
3. **Hero** con la mascota y el "tour".
4. **Pantallas destacadas** (decidido): Sobre mí → Experiencia principal (SetDevelopers) → Consola DAM (único proyecto terminado) → App de pesca (en desarrollo). Cada una con maqueta de navegador/móvil e imágenes que aparecen con dithering.
5. **Tecnologías y resto de experiencia** (Mailboxes, CPU Informàtica Nord, formación, idiomas) en la rejilla que en sebg.ch es "All work".
6. **Contacto** ("¿Hablamos?") como cierre de la página, con easter eggs.
7. **Textos con personalidad**: profesionales para reclutadores, pero que suenen a Alex (guiños a la pesca y a sumergirse).

Ideas de otras referencias, por confirmar si se mantienen:
- Fondo de puntos animado (ingrassiadaniel.it), en canvas.
- Transición con degradado ASCII o dithering de puntos hacia el fondo del mar (mauricemoynihan.com).
- Efecto puntillismo en las capturas de los proyectos.

### v3: DESPUÉS
- **Fondo del mar** al final de la página: zona personal escondida, separada de lo profesional, con peces interactivos (huyen o siguen al ratón). La mascota "se tira al agua" para llegar.
- **Minijuego de pesca**: lanzas la caña y pescas peces. **Cada pez muestra una faceta de Alex** (curiosidades, gustos). Debe incitar a jugar. Datos en `favorites` dentro de `content.ts`:
  - Videojuegos: Overwatch, Minecraft, The Binding of Isaac
  - Anime: JoJo's Bizarre Adventure, Made in Abyss, Re:Zero
  - Animales: gatos, ratas, pez gato / siluro
  - Afición: la pesca
  - (Minecraft aquí solo como videojuego favorito; nada de servidores.)
- **Logo definitivo** a juego con la mascota.
- Los textos de la zona personal también en es/ca/en.

## Despliegue (ya montado y funcionando)

Flujo: **cambios en local → `git push` a `main` → GitHub (`Alexcoti284/portfolio`) → Coolify despliega solo** con la GitHub App y el auto deploy.

- Servidor: Oracle Cloud Always Free, VM A1 ARM (4 OCPU / 24 GB, Ubuntu) con Coolify.
- Coolify: Build Pack **Dockerfile**, puerto expuesto **80**. Dominio actual: `http://portfolioalex.<IP>.sslip.io` (sslip.io necesita la IP dentro del nombre).
- Puertos 80/443 abiertos en la Security List de Oracle y en iptables.
- Pendiente: dominio bonito. Opción gratis recomendada: `alexcorrea.is-a.dev` (se pide con un PR en GitHub); o comprar uno (~10–15 €/año). Cuando exista, cambiarlo en Coolify → Domains y en `site` de `astro.config.mjs`.
- Si se cambia algo del build, comprobar que el `Dockerfile` sigue funcionando (la imagen se compila en ARM).

## Pendiente de Alex

- [ ] Selfie con fondo liso (para el puntillismo y la mascota).
- [ ] Enlace de GitHub del proyecto final de DAM.
- [ ] Revisar los textos de la experiencia y la frase de presentación.
- [ ] Decidir el dominio.
