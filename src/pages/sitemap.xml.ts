// sitemap.xml: el inicio en cada idioma, cada uno con sus versiones en los otros (hreflang) y x-default = la raíz
// (redirige según el idioma del navegador). Ni la raíz (es una redirección) ni la 404 (noindex). Sin fechas
import type { APIRoute } from 'astro';
import { languages } from '../i18n/content';

export const GET: APIRoute = ({ site }) => {
  const abs = (p: string) => new URL(p, site).href;
  const langs = Object.keys(languages);
  const alt = [...langs.map((l) => [l, abs(`/${l}/`)]), ['x-default', abs('/')]]
    .map(([l, href]) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${href}"/>`).join('\n');
  const urls = langs.map((l) => `  <url>\n    <loc>${abs(`/${l}/`)}</loc>\n${alt}\n  </url>`).join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
