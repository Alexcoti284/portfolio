<div align="center">

[![La mascota llega a la página colgada de una mano pixelada y saluda: "Hola, soy Alex. Desplázate para conocer mi trabajo."](.github/readme/hero.gif)][web]

<br>

# Un portfolio que no se lee: se recorre.

<br>

[![Ver la web](.github/readme/ver-la-web.svg)][web]

<br>

![Astro](https://img.shields.io/badge/Astro-0b0b0c?style=flat-square&logo=astro&logoColor=white)
![React](https://img.shields.io/badge/React-0b0b0c?style=flat-square&logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-0b0b0c?style=flat-square&logo=typescript&logoColor=3178c6)
![three.js](https://img.shields.io/badge/three.js-0b0b0c?style=flat-square&logo=threedotjs&logoColor=white)
![CSS](https://img.shields.io/badge/CSS_propio-0b0b0c?style=flat-square&logo=css&logoColor=white)
![Web Audio](https://img.shields.io/badge/Web_Audio-0b0b0c?style=flat-square)
![Idiomas](https://img.shields.io/badge/es_·_ca_·_en-0b0b0c?style=flat-square)

</div>

<br>

## El recorrido

Ocho pantallas a todo el ancho, cada una de un color. La mascota cambia de lado, de gesto y hasta de ropa según la sección, y lo que explica sale en bocadillos que se escriben letra a letra con el scroll (y se borran si vuelves a subir).

<br>

<div align="center">
  <img src=".github/readme/recorrido.gif" alt="Las ocho pantallas como columnas de colores: se abren una a una y en cada una la mascota hace lo suyo" width="100%">
</div>

<br>

- **Inicio.** Una mano pixelada trae a la mascota agarrada del pelo, la suelta y ella saluda.
- **Sobre mí.** El párrafo se rellena palabra a palabra, de gris a tinta, mientras ella lo cuenta.
- **Trayectoria.** Se pone corbata y reparte mis *cartas de presentación*: una por cada etapa.
- **Consola propia.** Mi proyecto final de DAM: un juego en Godot, un sistema operativo a medida sobre Raspberry Pi y una web de compraventa. La captura llega tapada por una lámina plateada que se rasca con el ratón (o el dedo).
- **App de pesca.** Web y móvil para apuntar capturas, spots y sesiones, con parte social. Con gorro de pescador, claro.
- **Stack y formación.** Las tecnologías con las que trabajo, mis estudios y mis idiomas. La mascota se encoge a un avatar redondo.
- **Todo mi trabajo.** Los proyectos que tengo fijados en GitHub, cada uno con su portada. Cerca de los bordes de la pantalla se deshacen en píxeles, y cada uno lleva a su web o a su repositorio.
- **Contacto.** El email (se copia con un clic), LinkedIn, GitHub… y un par de sorpresas.

<br>

## La mascota

<div align="center">
  <img src=".github/readme/mascota.gif" alt="Seis escenas de la mascota en movimiento: saluda, reparte cartas con corbata, baila con auriculares, estornuda con gorro de pescador, duerme y levanta el pulgar" width="100%">
</div>

<br>

- **Hecha en código.** No hay ningún modelo importado: es geometría de three.js con mis rasgos (el pelo, la barba, las cejas…), y todo lo que define su cara se ajusta desde un solo archivo.

- **Pintada a puntos.** La escena se renderiza a una textura y un shader la pasa a 1 bit con una matriz de Bayer 4×4: solo tinta y papel. La página usa filtros SVG con la misma matriz, así que las cartas y las sombras tienen exactamente los mismos puntos.

- **Viva e interactiva.** No está ahí solo de adorno: reacciona al ratón, al teclado, a los clics y hasta a lo que no haces. Tiene más gestos, reacciones y trucos de los que parece. Juega con ella y descúbrelos.

- **Todo va con el scroll, nada con temporizadores.** Una única posición del recorrido, que sigue a la rueda con un muelle amortiguado, decide el lado, el tamaño, la ropa, el gesto y cada bocadillo. Si saltas de golpe (por ejemplo, con "Hablemos ↓"), se coloca al momento.

<br>

## Más pantallas

<table>
  <tr>
    <td width="50%"><img src=".github/readme/console.png" alt="Consola propia: maqueta de navegador y móvil, con la mascota con auriculares"></td>
    <td width="50%"><img src=".github/readme/fishing.png" alt="App de pesca: maqueta de navegador y móvil, con la mascota con gorro de pescador"></td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/readme/stack.png" alt="Stack y formación: tecnologías con su logo, estudios e idiomas, con la mascota en un círculo"></td>
    <td width="50%"><img src=".github/readme/contact.png" alt="Contacto: fondo negro, email grande y enlaces a LinkedIn y GitHub"></td>
  </tr>
</table>

<br>

## En cualquier pantalla

<div align="center">
  <img src=".github/readme/devices.png" alt="La trayectoria en un monitor, una tablet y un móvil" width="100%">
</div>

<br>

Ordenador, tablet o móvil: la web se adapta a todos los formatos. Y en el móvil no es la versión de escritorio encogida: la mascota baja a una franja inferior y explica lo que hay encima sin tapar nunca el contenido, y lo que no cabe se escala entero en vez de cortarse.

<br>

<div align="center">
  <img src=".github/readme/mobile.png" alt="Tres pantallas en el móvil: inicio, trayectoria y app de pesca, con la mascota abajo" width="85%">
</div>

<br>

## Easter eggs

<img src=".github/readme/404.png" alt="Página 404: la ropa de la mascota flota por la pantalla y hay que lanzársela" width="100%">

<br>

- **"Vísteme", la página 404.** La mascota ha perdido la ropa y te toca a ti devolvérsela: cógela y lánzasela a la cabeza.

- **Sonido sintetizado.** Todos los efectos se generan con Web Audio en el código, sin un solo archivo de audio. Empieza en silencio: actívalo y escucha.

- **Y el resto, búscalo tú.** La mascota reacciona a más cosas de las que parece, la web se da cuenta de algunas cosas que haces y hay detalles escondidos por todas partes. No te digo dónde: si los encuentras, sabrás cuánto tiempo le he dedicado.

<br>

## Cómo está hecho

- **[Astro](https://astro.build/) 7**, con islas de React 19 solo donde hay interacción: la mascota, el sonido y el email.
- **three.js** para la mascota, su ropa y las cartas que tiene en la mano.
- **Dithering propio**: un shader de 1 bit para el 3D y filtros SVG con la misma matriz para la página.
- **CSS propio**, sin frameworks: un tema de color por sección y tipografías autoalojadas.
- **Web Audio** para el sonido, todo sintetizado.
- **Tres idiomas** (español, catalán e inglés), con todos los textos en un solo archivo.
- **Accesible**: con `prefers-reduced-motion` entra en un modo calma, sin lo que se mueve mucho.
- **Docker**: Node 22 compila la web y nginx la sirve.

<br>

<details>
<summary><b>Dónde está cada cosa</b></summary>

<br>

| Qué | Dónde |
|---|---|
| Textos en los 3 idiomas (y las frases de la mascota) | `src/i18n/content.ts` |
| Las pantallas | `src/components/*.astro` |
| Los proyectos fijados en GitHub (se traen con `npm run projects`) | `src/data/pinned.json` |
| La mascota: modelo, ropa, poses, trucos y dithering | `src/components/mascot/` |
| El guía: scroll, bocadillos y eventos | `src/components/guide/` |
| Efectos de la página: cartas, relleno de texto, capa de rascar… | `src/scripts/` |
| Filtros de dithering de la página | `src/components/DitherDefs.astro` |
| Sonidos | `src/lib/sound.ts` |
| Colores y tipografías | `src/styles/global.css` |

</details>

<br>

## Próximamente

- Las capturas reales de los proyectos: ahora hay unas provisionales que ya aparecen con un fundido de puntos.

<!-- La dirección de la web: cámbiala solo aquí -->
[web]: https://alexcorrea.is-a.dev
