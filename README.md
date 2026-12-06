<div align="center">

[![La mascota llega a la página colgada de una mano pixelada y saluda: "Hola, soy Alex. Baja con la rueda y te lo cuento todo."](.github/readme/hero.gif)][web]

<br>

# Alex Correa

**Desarrollador full stack · Barcelona**

<br>

Un portfolio que no se lee: se recorre.

Una versión 3D de mí, hecha en código y pintada a puntos, te acompaña pantalla a pantalla<br>
y te cuenta quién soy mientras bajas con la rueda.

<br>

[![Ver la web](https://img.shields.io/badge/Ver_la_web_%E2%86%97-2261e9?style=for-the-badge)][web]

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

---

<br>

## El recorrido

Siete pantallas a todo el ancho, cada una de un color. La mascota cambia de lado, de gesto y hasta de ropa según la sección, y lo que explica sale en bocadillos que se escriben letra a letra con el scroll (y se borran si vuelves a subir).

<br>

| | Pantalla | Qué pasa |
|:-:|---|---|
| ![](https://img.shields.io/badge/%20-2261e9?style=flat-square) | **Inicio** | Una mano pixelada trae a la mascota agarrada del pelo, la suelta y ella saluda. |
| ![](https://img.shields.io/badge/%20-f6f4ef?style=flat-square) | **Sobre mí** | El párrafo se rellena palabra a palabra, de gris a tinta, mientras ella lo cuenta. |
| ![](https://img.shields.io/badge/%20-0e2a47?style=flat-square) | **Trayectoria** | Se pone corbata y reparte mis *cartas de presentación*: una por cada etapa. |
| ![](https://img.shields.io/badge/%20-b9a2f0?style=flat-square) | **Consola propia** | Mi proyecto final de DAM: un juego en Godot, un sistema operativo a medida sobre Raspberry Pi y una web de compraventa. |
| ![](https://img.shields.io/badge/%20-ff7a59?style=flat-square) | **App de pesca** | Web y móvil para apuntar capturas, spots y sesiones, con parte social. Con gorro de pescador, claro. |
| ![](https://img.shields.io/badge/%20-a3c9a8?style=flat-square) | **Stack y formación** | Las tecnologías con las que trabajo, mis estudios y mis idiomas. La mascota se encoge a un avatar redondo. |
| ![](https://img.shields.io/badge/%20-0b0b0c?style=flat-square) | **Contacto** | El email (se copia con un clic), LinkedIn, GitHub… y un par de sorpresas. |

<br>

## La mascota

<img src=".github/readme/about.png" alt="La mascota cuenta el párrafo de Sobre mí mientras se rellena" width="100%">

<br>

- **Hecha en código.** No hay ningún modelo importado: es geometría de three.js con mis rasgos (el pelo, la barba, las cejas…), y todo lo que define su cara se ajusta desde un solo archivo.

- **Pintada a puntos.** La escena se renderiza a una textura y un shader la pasa a 1 bit con una matriz de Bayer 4×4: solo tinta y papel. La página usa filtros SVG con la misma matriz, así que las cartas y las sombras tienen exactamente los mismos puntos.

- **Viva.** Respira, parpadea, te sigue con los ojos y se sorprende si le pasas el ratón por encima. Si haces clic, se ríe; si le tocas la nariz, estornuda. Si dejas la página quieta un rato, bosteza y se duerme… y se despierta de un susto en cuanto mueves el ratón.

- **Se puede arrastrar.** Cuelga de la cabeza como un péndulo y, al soltarla, rebota hasta volver a su sitio.

- **11 trucos.** Con triple clic, clic derecho o Intro: bailar, volar, peekaboo, desaparecer en puntos, pánico, hipo… y el **saco de boxeo**, en el que el cursor se convierte en un guante de boxeo en 3D y ella hace de saco.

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

## En el móvil

<div align="center">
  <img src=".github/readme/mobile.png" alt="Tres pantallas en el móvil: inicio, trayectoria y app de pesca, con la mascota abajo" width="85%">
</div>

<br>

No es la versión de escritorio encogida. La mascota baja a una franja inferior y explica lo que hay encima, sin tapar nunca el contenido; los bocadillos salen a su lado, y lo que no cabe se escala entero en vez de cortarse.

Si estrechas la ventana del ordenador hasta el tamaño de móvil, te avisa: *"Modo móvil, activado."*

<br>

## Easter eggs

<img src=".github/readme/404.png" alt="Página 404: la ropa de la mascota flota por la pantalla y hay que lanzársela" width="100%">

<br>

- **"Vísteme", la página 404.** La mascota sale con toda la ropa, se asusta y todo sale volando por la pantalla. Hay que cogerlo y lanzárselo a la cabeza. Si la agitas o estornuda, vuelta a empezar.

- **Sonido sintetizado.** Cada efecto (las teclas de los bocadillos, el "fsh" de una carta, el "pum" del saco…) se genera con Web Audio en el código, sin un solo archivo de audio. Empieza en silencio.

- **Y detalles pequeños.** La pestaña te dice "Te espero aquí" cuando te vas, el cursor es una mano pixelada encima de la mascota y todo respeta `prefers-reduced-motion`.

<br>

## Cómo está hecho

| | |
|---|---|
| **Framework** | [Astro](https://astro.build/) 7, con islas de React 19 solo donde hay interacción (la mascota, el sonido y el email) |
| **3D** | three.js: la mascota, su ropa, las cartas que tiene en la mano y el guante de boxeo |
| **Dithering** | Shader propio de 1 bit (Bayer 4×4) para el 3D y filtros SVG con la misma matriz para la página |
| **Estilos** | CSS propio, sin frameworks: un tema de color por sección y tipografías autoalojadas |
| **Sonido** | Web Audio API, todo sintetizado |
| **Idiomas** | Español, catalán e inglés (`/es/`, `/ca/`, `/en/`), con todos los textos en un solo archivo |
| **Despliegue** | Imagen Docker: Node 22 compila la web y nginx la sirve |

<br>

<details>
<summary><b>Dónde está cada cosa</b></summary>

<br>

| Qué | Dónde |
|---|---|
| Textos en los 3 idiomas (y las frases de la mascota) | `src/i18n/content.ts` |
| Las pantallas | `src/components/*.astro` |
| La mascota: modelo, ropa, poses, trucos y dithering | `src/components/mascot/` |
| El guía: scroll, bocadillos y eventos | `src/components/guide/` |
| Efectos de la página: cartas, relleno de texto… | `src/scripts/page.ts` |
| Filtros de dithering de la página | `src/components/DitherDefs.astro` |
| Sonidos | `src/lib/sound.ts` |
| Colores y tipografías | `src/styles/global.css` |

</details>

<br>

## Próximamente

- Las capturas reales de los proyectos, que aparecerán con un fundido de puntos.

- **El fondo del mar.** Al final de la página, una zona personal escondida: la mascota se tira al agua y abajo hay peces que huyen del ratón y un minijuego de pesca en el que cada pez cuenta algo de mí.

<br>

---

<br>

<div align="center">

Hecho por **Alex Correa**.

Si buscas a alguien para tu equipo, [pásate por la web][web] y hablamos.

<br>

</div>

<!-- La dirección de la web: cámbiala solo aquí -->
[web]: https://alexcorrea.is-a.dev
