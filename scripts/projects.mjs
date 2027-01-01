// Trae los repositorios fijados en el perfil de GitHub a "Todo mi trabajo": npm run projects
// Escribe src/data/pinned.json (en el orden del perfil) y una portada por proyecto en public/projects/pinned/.
// No hace falta ninguna clave: todo es público. Si algo falla, no toca lo que ya había. (sharp viene con Astro)
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import astro from '../astro.config.mjs';

// ── Ajustes ──

const USER = 'Alexcoti284';
const SITE = new URL(astro.site); // las webs de Alex cuelgan de este dominio

const DATA = 'src/data/pinned.json';
const OUT = 'public/projects/pinned';
const SELF = { name: 'portfolio', cover: 'public/og/og-es.png' }; // esta misma web: ya estás en ella, así que lleva a GitHub
const SIZE = { width: 1200, height: 630 }; // la proporción de las imágenes de vista previa
const SHAPE = { min: 1.3, max: 2, width: 600 }; // qué imágenes del README valen de portada: proporción y ancho mínimo

/** Tono (grados) de los temas de color de la web: cada proyecto lleva el más parecido a su portada */
const THEMES = { coral: 12, sage: 128, blue: 219, lilac: 258 };

// ── GitHub ──

const get = async (url) => {
  const res = await fetch(url, { headers: { 'User-Agent': 'portfolio' }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${url} → ${res.status}`);
  return res;
};

/** Los repositorios fijados ("dueño/nombre"), en el orden del perfil */
async function pinned() {
  const html = await (await get(`https://github.com/${USER}`)).text();
  const items = html.split('pinned-item-list-item-content').slice(1);
  return items.map((item) => item.match(/href="\/([\w.-]+\/[\w.-]+)"/)?.[1]).filter(Boolean);
}

/** El README en texto y la dirección de la que cuelgan sus imágenes ('' si no tiene) */
async function readme(repo) {
  const info = await get(`https://api.github.com/repos/${repo}/readme`).catch(() => null);
  if (!info) return { text: '', base: '' };
  const { download_url: url } = await info.json();
  return { text: await (await get(url)).text(), base: url };
}

// ── Lo que se enseña de cada uno ──

/** "TheXQuest" → "The X Quest" · "portfolio" → "Portfolio" */
const titleOf = (name) => {
  const words = name
    .replace(/[-_.]+/g, ' ')
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2');
  return words[0].toUpperCase() + words.slice(1);
};

/** Su web y su HTML: la del apartado "Website" del repositorio o, si no hay, el enlace del README a una web de Alex.
 *  Solo si responde */
async function webOf(homepage, text) {
  const links = text.match(/https?:\/\/[^\s)"'<>\]]+/g) ?? [];
  const own = links.find((l) => URL.canParse(l) && new URL(l).host === SITE.host && new URL(l).pathname !== '/');
  const url = homepage ? homepage.replace(/^(?!https?:\/\/)/, 'https://') : own;
  if (!url || !URL.canParse(url)) return null;
  const html = await get(url).then((r) => r.text(), () => null);
  return html === null ? null : { url, html };
}

/** Una imagen, o null si no se puede bajar */
const download = (url) => get(url).then((r) => r.arrayBuffer(), () => null);

/** La imagen que sale al compartir una página (og:image) */
function previewOf(html, url) {
  const tag = html.match(/<meta[^>]+property=["']og:image["'][^>]*>/i)?.[0];
  const src = tag?.match(/content=["']([^"']+)["']/i)?.[1].replaceAll('&amp;', '&');
  return src ? new URL(src, url).href : null;
}

/** La portada: la vista previa de su web; si no, la que se haya subido al repositorio ("Social preview"); si no, la
 *  primera imagen del README con forma de captura */
async function coverOf(repo, web, { text, base }) {
  const ofWeb = web && previewOf(web.html, web.url);
  const ofRepo = previewOf(await (await get(`https://github.com/${repo}`)).text(), 'https://github.com');
  // la que GitHub dibuja sola (nombre del repositorio sobre blanco) no vale
  for (const url of [ofWeb, ofRepo?.includes('repository-images') && ofRepo].filter(Boolean)) {
    const image = await download(url);
    if (image) return image;
  }

  const found = [...text.matchAll(/!\[[^\]]*\]\(([^)\s]+)|<img[^>]+src="([^"]+)"/g)].map((m) => m[1] ?? m[2]);
  for (const src of found.filter((s) => /\.(png|jpe?g|webp)$/i.test(s))) {
    const image = await download(new URL(src, base));
    if (!image) continue;
    const { width, height } = await sharp(image).metadata();
    const shape = width / height;
    if (width >= SHAPE.width && shape >= SHAPE.min && shape <= SHAPE.max) return image;
  }
  return null;
}

/** El tema cuyo color se parece más al de la portada (pesan más los píxeles con más color) */
async function themeOf(image) {
  const { data } = await sharp(image).resize(24, 16, { fit: 'cover' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let x = 0;
  let y = 0;
  for (let i = 0; i < data.length; i += 3) {
    const [r, g, b] = data.subarray(i, i + 3);
    x += r - (g + b) / 2;
    y += (Math.sqrt(3) / 2) * (g - b);
  }
  const hue = (Math.atan2(y, x) * 180) / Math.PI;
  const far = (theme) => Math.abs(((THEMES[theme] - hue + 540) % 360) - 180);
  return Object.keys(THEMES).reduce((a, b) => (far(b) < far(a) ? b : a));
}

async function project(repo) {
  const info = await (await get(`https://api.github.com/repos/${repo}`)).json();
  const doc = await readme(repo);
  const self = info.name === SELF.name;
  const web = self ? null : await webOf(info.homepage, doc.text);
  const image = self ? await readFile(SELF.cover) : await coverOf(repo, web, doc);
  return {
    image,
    data: {
      name: info.name,
      title: titleOf(info.name),
      language: info.language,
      url: web?.url ?? info.html_url,
      web: !!web,
      cover: !!image,
      theme: image ? await themeOf(image) : 'blue',
    },
  };
}

// ── Guardar ──

const repos = await pinned();
if (!repos.length) throw new Error('No encuentro los repositorios fijados: ¿ha cambiado la página de GitHub?');
const list = await Promise.all(repos.map(project));

await mkdir(OUT, { recursive: true });
await mkdir('src/data', { recursive: true });
for (const { image, data } of list) {
  if (image) await sharp(image).resize({ ...SIZE, fit: 'cover' }).webp({ quality: 84 }).toFile(`${OUT}/${data.name}.webp`);
}
await writeFile(DATA, `${JSON.stringify(list.map((p) => p.data), null, 2)}\n`);

// las portadas de los que ya no están fijados
const used = list.filter((p) => p.image).map((p) => `${p.data.name}.webp`);
for (const file of await readdir(OUT)) if (!used.includes(file)) await rm(`${OUT}/${file}`);

for (const { data } of list) {
  console.log(`${data.title} → ${data.url}${data.cover ? '' : '   ⚠ sin portada: su web no tiene og:image ni su README una captura'}`);
}
