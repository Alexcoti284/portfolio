# CLAUDE.md — Portfolio de Álex Correa

Contexto para Claude Code. Léelo entero antes de tocar nada. Responde siempre en **español**.

## Qué es

Portfolio web personal de **Álex Correa Tirado** (se escribe "Álex", también en catalán e inglés; los nombres propios no se traducen). Desarrollador full stack y técnico IT junior de Granollers (Barcelona). Está buscando trabajo y la web es su carta de presentación para LinkedIn y reclutadores: tiene que verse profesional **y** demostrar que sabe programar (animaciones, interacción, detalle).

Concepto: **"la inmersión"**. Arriba, la superficie: lo profesional, limpio y oscuro. Al hacer scroll el fondo se oscurece hacia el azul profundo y te "sumerges". Abajo del todo, escondido, el **fondo del mar**: su zona personal, con peces interactivos y un minijuego de pesca. Lo profesional va primero; lo personal es para quien quiera conocerle.

## Stack y comandos

- **Astro 7 + React 19** (islas solo donde hace falta interacción) · TypeScript · CSS propio (sin Tailwind).
- Fuentes autoalojadas con `@fontsource`: Space Grotesk Variable (texto) + JetBrains Mono (detalles).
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
  i18n/content.ts      ← TODO el contenido (textos en es/ca/en, perfil, stack, favoritos)
  layouts/Layout.astro ← <head>, header, footer, script de aparición al hacer scroll (.reveal)
  pages/index.astro    ← redirección por idioma
  pages/[lang]/index.astro ← página principal (getStaticPaths con los 3 idiomas)
  components/          ← Header, Logo, Hero, RotatingTitle.tsx, About, Experience,
                         Projects, Stack, Contact, CopyEmail.tsx, Footer
  styles/global.css    ← variables de color/tipografía en :root
public/favicon.svg
Dockerfile + nginx.conf ← build con Node 22 y servido con nginx:alpine (puerto 80)
```

## Reglas de trabajo

- **Cualquier texto nuevo va en `content.ts` y en los 3 idiomas** (es, ca, en). Nunca texto fijo en los componentes.
- Diseño **oscuro**. Variables en `:root`: `--bg #07090c`, `--bg-deep #03111c`, `--surface`, `--line`, `--text`, `--muted`, `--accent #3cc8e1` (azul océano), `--accent-2 #1d6fa5`.
- Respeta `prefers-reduced-motion` en todas las animaciones.
- Responsive obligatorio: comprobar en móvil (~390 px) y escritorio.
- Rendimiento: las animaciones pesadas en `<canvas>`, con `requestAnimationFrame`, pausadas cuando no están en pantalla (IntersectionObserver) o con la pestaña oculta.
- Las ideas se pueden inspirar en otros portfolios, pero **nada de copiar código, imágenes, textos ni diseños** tal cual. Todo original.
- Tras cada cambio: `npm run build` sin errores antes de dar por terminado.

## Contenido: lo que SÍ y lo que NO

**Datos de contacto** (ya puestos en `profile`):
- Email: alexcorreatirado284@gmail.com
- LinkedIn: https://www.linkedin.com/in/alexcorreatirado/
- GitHub: https://github.com/Alexcoti284

**Experiencia**: Mailboxes (operaciones y soporte, incluida la imprenta digital) · SETDEVELOPERS (Full Stack: .NET Core, C#, Node.js, TypeScript, Apache Kafka, MySQL, unos 6 meses) · CPU Informàtica Nord (soporte IT).
**Formación**: CFGS DAM (Técnico Superior) · CFGM SMR (Técnico). **Idiomas**: español y catalán nativos, inglés B2.

**NO poner**:
- **Fechas**: ni en experiencia ni en proyectos (los campos `period` están vacíos a propósito y el componente los oculta).
- **Descarga del CV**: `profile.cv` se queda vacío.
- **Nada del servidor de Minecraft ni de administración de servidores.**
- **Las certificaciones/cursos de Google** (Career Certificates, AI Essentials).
- **El proyecto de Angular** de los estudios.
- Que el portfolio está alojado en su propio servidor.

**Proyectos**:
1. *Consola de videojuegos propia*: proyecto final de DAM (juego en Godot + sistema operativo a medida sobre Raspberry Pi + web de compraventa). Álex lo está montando en GitHub; añadir el enlace (`link`) cuando lo pase.
2. *App de pesca*: en desarrollo (web + móvil: capturas, spots, sesiones, parte social).
Puede que añada otro proyecto más adelante.

**Frase de presentación** (provisional, propuesta por Claude): "Construyo aplicaciones de principio a fin y me aseguro de que funcionen en el mundo real." Álex puede cambiarla.

## Estado y hoja de ruta

### v1: HECHA ✅
Web profesional oscura en 3 idiomas: hero con título que se escribe solo (rota entre roles), Sobre mí, Experiencia, Proyectos, Tecnologías, Contacto (copiar email + LinkedIn + GitHub), aparición al hacer scroll, rejilla de puntos estática de fondo, degradado a azul al bajar, pista en el footer ("Aún queda fondo… sigue bajando"). Logo provisional: monograma "AC" con la C en forma de anzuelo.

### v2: SIGUIENTE
- **Fondo de puntos animado** (inspiración: ingrassiadaniel.it). Canvas con puntos que reaccionan sutilmente al ratón o al scroll.
- **Degradado ASCII de inmersión** (inspiración: mauricemoynihan.com). Al bajar, transición del negro al azul profundo dibujada con caracteres ASCII por densidad (`. : - = + * # % @`).
- **Efecto puntillismo / dithering** (inspiración: sebg.ch) en la foto de Álex del hero y en las capturas de los proyectos: la imagen se ve hecha de puntos, con fundido al aparecer. Mejor procesarlo en canvas a partir de la imagen original.
- **Foto**: Álex pasará un selfie con fondo liso → avatar con puntillismo en el hero (sustituye al círculo "AC" provisional).
- Transiciones suaves entre secciones (Astro view transitions si encaja).

### v3: DESPUÉS
- **Fondo del mar** al final de la página: zona personal escondida, separada de lo profesional, con peces interactivos (huyen o siguen al ratón).
- **Minijuego de pesca**: lanzas la caña y pescas peces. **Cada pez muestra una faceta de Álex** (curiosidades, gustos). Debe incitar a jugar. Datos en `favorites` dentro de `content.ts`:
  - Videojuegos: Overwatch, Minecraft, The Binding of Isaac
  - Anime: JoJo's Bizarre Adventure, Made in Abyss, Re:Zero
  - Animales: gatos, ratas, pez gato / siluro
  - Afición: la pesca
  - (Minecraft aquí solo como videojuego favorito; nada de servidores.)
- **Mascota 2D** que representa a Álex (pixel art o puntillismo; se inspirará en su selfie) y aparece en algunos puntos del scroll con bocadillos de texto, explicando el portfolio. Inspiración: la mascota de sebg.ch, pero en 2D y original.
- **Logo definitivo** a juego con la mascota.
- Los textos de la zona personal también en es/ca/en.

## Despliegue (ya montado y funcionando)

Flujo: **cambios en local → `git push` a `main` → GitHub (`Alexcoti284/portfolio`) → Coolify despliega solo** con la GitHub App y el auto deploy.

- Servidor: Oracle Cloud Always Free, VM A1 ARM (4 OCPU / 24 GB, Ubuntu) con Coolify.
- Coolify: Build Pack **Dockerfile**, puerto expuesto **80**. Dominio actual: `http://portfolioalex.<IP>.sslip.io` (sslip.io necesita la IP dentro del nombre).
- Puertos 80/443 abiertos en la Security List de Oracle y en iptables.
- Pendiente: dominio bonito. Opción gratis recomendada: `alexcorrea.is-a.dev` (se pide con un PR en GitHub); o comprar uno (~10–15 €/año). Cuando exista, cambiarlo en Coolify → Domains y en `site` de `astro.config.mjs`.
- Si se cambia algo del build, comprobar que el `Dockerfile` sigue funcionando (la imagen se compila en ARM).

## Pendiente de Álex

- [ ] Selfie con fondo liso (para el puntillismo y la mascota).
- [ ] Enlace de GitHub del proyecto final de DAM.
- [ ] Revisar los textos de la experiencia y la frase de presentación.
- [ ] Decidir el dominio.
