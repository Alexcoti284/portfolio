// robots.txt: se puede rastrear todo (la 404 ya lleva noindex) y dónde está el sitemap. La dirección sale de `site`
// (astro.config.mjs): si cambia el dominio, no hay que tocar nada aquí
import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) =>
  new Response(`User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap.xml', site).href}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
