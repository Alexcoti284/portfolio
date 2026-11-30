# Portfolio — Álex Correa

Web personal hecha con **Astro + React**, en 3 idiomas (es / ca / en).

## Trabajar en local

```bash
npm install
npm run dev        # http://localhost:4321/es/
npm run build      # genera la web en dist/
```

## Dónde se cambia cada cosa

| Qué | Archivo |
|---|---|
| Textos, experiencia, proyectos (3 idiomas) | `src/i18n/content.ts` |
| Email, LinkedIn, GitHub, CV | `profile` en `src/i18n/content.ts` |
| Tecnologías | `stack` en `src/i18n/content.ts` |
| Colores y tipografías | `src/styles/global.css` (`:root`) |
| Secciones | `src/components/*.astro` |

Busca `TODO` en el proyecto para ver lo que falta por rellenar.

## Publicar en el servidor (Coolify)

1. Sube el proyecto a un repo de GitHub (`git init`, `git add .`, `git commit`, `git push`).
2. En Coolify: **+ New Resource → Public/Private Repository** → elige el repo.
3. Build Pack: **Dockerfile** (ya está incluido). Puerto: **80**.
4. En **Domains** pon tu dominio (p. ej. `https://alexcorrea.is-a.dev`). Coolify saca el certificado HTTPS solo.
5. Deploy. Con el webhook de GitHub activado, cada `git push` vuelve a publicar la web.

Puertos en Oracle: abre **80 y 443/TCP** en la Security List (lo usa el proxy de Coolify).

## Hoja de ruta

- **v1** ✅ Web profesional, oscura, 3 idiomas.
- **v2** Fondo de puntos animado, degradado ASCII de inmersión, foto y capturas con puntillismo.
- **v3** Fondo del mar con peces interactivos, minijuego de pesca (cada pez descubre una faceta personal) y mascota 2D.
