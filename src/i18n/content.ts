// Todo el contenido de la web. Cada texto va en los 3 idiomas.
// En las frases de la mascota y en algunos párrafos, lo que va entre *asteriscos* se resalta con el color de la sección.
import type { Trick } from '../components/mascot/tricks';

export const languages = { es: 'ES', ca: 'CA', en: 'EN' } as const;
export type Lang = keyof typeof languages;

// ── Datos que no dependen del idioma ──

export const profile = {
  name: 'Alex Correa',
  email: 'alexcorreatirado284@gmail.com',
  linkedin: 'https://www.linkedin.com/in/alexcorreatirado/',
  github: 'https://github.com/Alexcoti284',
};

/** Tecnologías por grupo. `icon`: nombre de simple-icons (ICONS en Stack.astro) o un dibujo propio (csharp, sql) */
export const stack = [
  {
    group: 'backend',
    items: [
      { name: 'C#', icon: 'csharp' },
      { name: '.NET Core', icon: 'dotnet' },
      { name: 'Node.js', icon: 'nodedotjs' },
      { name: 'Kafka', icon: 'apachekafka' },
    ],
  },
  {
    group: 'frontend',
    items: [
      { name: 'TypeScript', icon: 'typescript' },
      { name: 'JavaScript', icon: 'javascript' },
      { name: 'React', icon: 'react' },
      { name: 'Astro', icon: 'astro' },
      { name: 'HTML', icon: 'html5' },
      { name: 'CSS', icon: 'css' },
    ],
  },
  {
    group: 'data',
    items: [
      { name: 'MySQL', icon: 'mysql' },
      { name: 'MariaDB', icon: 'mariadb' },
      { name: 'MongoDB', icon: 'mongodb' },
      { name: 'SQL', icon: 'sql' },
    ],
  },
  {
    group: 'tools',
    items: [
      { name: 'Git', icon: 'git' },
      { name: 'Docker', icon: 'docker' },
      { name: 'Linux', icon: 'linux' },
      { name: 'Python', icon: 'python' },
      { name: 'Godot', icon: 'godotengine' },
      { name: 'Raspberry Pi', icon: 'raspberrypi' },
    ],
  },
];

// ── Secciones del recorrido ──

export type Theme = 'blue' | 'white' | 'navy' | 'lilac' | 'coral' | 'sage' | 'black';
export type GuideSide = 'left' | 'right' | 'corner';

/** En orden: `theme` = color de fondo (global.css) y `side` = lado de la mascota */
export const sections: { id: string; theme: Theme; side: GuideSide }[] = [
  { id: 'top', theme: 'blue', side: 'right' },
  { id: 'about', theme: 'white', side: 'left' },
  { id: 'experience', theme: 'navy', side: 'left' },
  { id: 'console', theme: 'lilac', side: 'right' },
  { id: 'fishing', theme: 'coral', side: 'left' },
  { id: 'stack', theme: 'sage', side: 'corner' },
  { id: 'work', theme: 'white', side: 'corner' },
  { id: 'contact', theme: 'black', side: 'right' },
];

// ── Capturas de los proyectos ──

/** Las capturas de una maqueta (public/projects/<nombre>.webp) y cuál sale con cada frase de la mascota (guide[id]).
 *  Con `scratch`, la primera lleva encima la capa de rascar durante las `COAT_LINES` primeras frases (projects.ts), y
 *  por eso esas frases llevan la misma captura. Son provisionales, hasta tener las de verdad */
type Shots = { images: string[]; map: number[]; scratch?: boolean };

export const shots: Record<'console' | 'fishing', { browser: Shots; phone: Shots }> = {
  console: {
    browser: { images: ['console-web-home', 'console-os', 'console-game', 'console-web-game'], map: [0, 0, 1, 2, 3, 0], scratch: true },
    phone: { images: ['console-m-store', 'console-m-library', 'console-m-checkout'], map: [0, 0, 1, 1, 2, 0] },
  },
  fishing: {
    browser: { images: ['fishing-web-dash', 'fishing-web-log', 'fishing-web-feed'], map: [0, 1, 2, 0] },
    phone: { images: ['fishing-m-catch', 'fishing-m-map', 'fishing-m-feed'], map: [0, 1, 2, 0] },
  },
};

// ── "Todo mi trabajo" ──

/** Los proyectos con sección propia en esta página */
export type WorkId = 'console' | 'fishing';

/** La rejilla sale sola de los repositorios fijados en GitHub (npm run projects → src/data/pinned.json). Detrás van
 *  estos, que llevan a su sección; con `repo`, solo mientras ese repositorio no esté fijado (si no, saldría dos veces) */
export const workOwn: { id: WorkId; repo?: string }[] = [{ id: 'console' }, { id: 'fishing', repo: 'Gobul' }];

/** Las portadas de los de arriba */
export const covers: Record<WorkId, string> = { console: 'cover-console', fishing: 'cover-fishing' };

// ── Tipos de los textos ──

type Project = { title: string; link?: string }; // con `link`, el botón lleva al proyecto

/** Carta de la trayectoria: formación, trabajo o la que falta ("¿Tu equipo?") */
export type StopKind = 'study' | 'work' | 'next';
type Stop = { name: string; role: string; kind: StopKind };

type Dict = {
  meta: {
    title: string;
    description: string;
    away: string; // título de la pestaña cuando te vas a otra
    ogAlt: string; // descripción de la imagen al compartir
  };
  hero: { role: string; title: string; cta: string };
  about: { title: string; paragraph: string };
  path: {
    title: string;
    stops: Stop[]; // en orden
    kinds: Record<StopKind, string>;
    deal: number[]; // en qué frase de guide.experience (su índice) cae cada carta
  };
  console: Project;
  fishing: Project;
  featured: {
    view: string;
    soon: string;
    scratch: { label: string; skip: string; done: string }; // la capa de rascar de la consola y la frase al descubrirla
  };
  work: {
    title: string;
    count: string; // "{n} proyectos"
    tags: Record<WorkId, string>; // en los de GitHub, la etiqueta es su lenguaje y a dónde llevan
    next: string; // lo que pone el hueco de un proyecto que aún no está
    nextTitle: string; // y su nombre, debajo
  };
  stack: {
    title: string;
    groups: Record<string, string>;
    educationTitle: string;
    degrees: { name: string; level: string }[];
    languagesTitle: string;
    languages: string[];
  };
  contact: { title: string; text: string; copied: string; trick: string; dress: string };
  notfound: {
    title: string;
    home: string;
    lost: string;
    thanks: string;
    sneeze: string; // si estornuda vestida y se le vuela la ropa
  };

  /** Frases de la mascota por sección (id de `sections`). Cada una es un bocadillo: 3 líneas como mucho y
   *  siempre enteras, sin cortarlas con "…" */
  guide: Record<string, string[]>;
  guideBack: string; // saludo del inicio si ya habías entrado antes

  tricks: {
    title: string;
    open: string;
    hint: string;
    wake: string;
    mobile: string; // al estrechar la ventana hasta el modo móvil
    desktop: string; // y al volver a ensancharla
    names: Record<Trick, string>;
    lines: Record<Trick, string[]>; // cuántas y cuándo salen: mascot/tricks.ts
  };

  sound: { on: string; off: string };
  motion: { note: string; btn: string; title: string }; // píldora para activar las animaciones (modo calma)
};

// ── Textos ──

export const t: Record<Lang, Dict> = {
  es: {
    meta: {
      title: 'Alex Correa - Desarrollador Full Stack',
      away: 'Te espero aquí',
      description: 'Portfolio de Alex Correa, desarrollador full stack y técnico IT en Granollers (Barcelona).',
      ogAlt: 'Alex Correa, desarrollador full stack: «Desarrollo aplicaciones de principio a fin.», junto a su mascota de puntos saludando.',
    },

    hero: {
      role: 'Desarrollador Full Stack',
      title: 'Desarrollo aplicaciones de *principio a fin.*',
      cta: 'Hablemos',
    },

    about: {
      title: 'Sobre mí',
      paragraph:
        "Soy desarrollador full stack con residencia en Barcelona y formación en DAM. Construyo webs, aplicaciones rápidas y accesibles, lo que más cuido es *la experiencia de quien las usa*: interfaces claras, fluidas y bien pensadas.",
    },

    path: {
      title: 'Trayectoria',
      stops: [
        { name: 'Grado medio SMR', role: 'Sistemas y redes', kind: 'study' },
        { name: 'CPU Informàtica Nord', role: 'Soporte IT', kind: 'work' },
        { name: 'Grado superior DAM', role: 'Desarrollo de aplicaciones', kind: 'study' },
        { name: 'SetDevelopers', role: 'Full stack', kind: 'work' },
        { name: 'Mailboxes', role: 'Operaciones y soporte', kind: 'work' },
        { name: '¿Tu equipo?', role: 'Por descubrir', kind: 'next' },
      ],
      kinds: { study: 'Formación', work: 'Trabajo', next: 'Próximamente' },
      deal: [2, 3, 5, 7, 8, 9],
    },

    console: { title: 'Consola propia' },

    fishing: { title: 'App de pesca' },

    featured: {
      view: 'Ver proyecto',
      soon: 'Pronto en GitHub',
      scratch: { label: 'Rasca aquí', skip: 'Descubrir la captura', done: '¡Bien rascado! Aquí tienes *el proyecto*.' },
    },

    work: {
      title: 'Todo mi trabajo',
      count: '{n} proyectos',
      tags: { console: 'Proyecto final de DAM', fishing: 'En desarrollo' },
      next: 'Próximamente',
      nextTitle: 'Próximo proyecto',
    },

    stack: {
      title: 'Stack y formación',
      groups: { backend: 'Backend', frontend: 'Frontend', data: 'Bases de datos', tools: 'Herramientas' },
      educationTitle: 'Formación',
      degrees: [
        { name: 'Desarrollo de Aplicaciones Multiplataforma (DAM)', level: 'Técnico Superior' },
        { name: 'Sistemas Microinformáticos y Redes (SMR)', level: 'Técnico' },
      ],
      languagesTitle: 'Idiomas',
      languages: ['Español — nativo', 'Catalán — nativo', 'Inglés — B2'],
    },

    contact: {
      title: '¿Hablamos?',
      text: 'Busco una nueva oportunidad profesional como desarrollador o técnico IT.',
      copied: '*¡Copiado!* Quedo a la espera de tu mensaje.',
      trick: 'Haz un truco',
      dress: 'Vísteme',
    },

    notfound: {
      title: 'Página no encontrada',
      home: 'Volver al inicio',
      lost: 'Aquí no hay nada… y encima *se me ha volado la ropa*. ¿Me la lanzas?',
      thanks: '*¡Gracias!* Ahora sí. El inicio está por aquí.',
      sneeze: '*¡Achís!* …¡Ay, *mi ropa*! ¿Me la lanzas otra vez?',
    },

    guide: {
      top: ["Hola, soy *Alex*. Desplázate para conocer mi trabajo."],
      about: [], // sin bocadillos: el párrafo de la sección lo dice él
      experience: [
        "Estas son mis *cartas de presentación*.",
        "Una por cada etapa de mi trayectoria.",
        "Comencé con el *grado medio en Sistemas y Redes*.",
        "Después trabajé en *CPU Informàtica Nord*.",
        "Allí me ocupé del *mantenimiento de equipos* y de la atención al cliente.",
        "Luego cursé el *grado superior de DAM*.",
        "Allí descubrí mi *vocación por el desarrollo*.",
        "En *SetDevelopers* trabajé como *full stack*, en backend y frontend.",
        "En *Mailboxes* gestioné operaciones, soporte e imprenta digital.",
        "Me gustaría que la siguiente carta fuera la de *tu equipo*.",
      ],
      console: [
        "Este es mi *proyecto final de DAM*.",
        "Una *consola de videojuegos* construida desde cero.",
        "Incluye un juego desarrollado en *Godot*.",
        "Y un sistema operativo a medida sobre *Raspberry Pi*.",
        "Además, cuenta con una *plataforma web* de compraventa.",
        "El código estará disponible *en GitHub* desde el botón de arriba.",
      ],
      fishing: [
        "Este es mi *proyecto actual*.",
        "Una aplicación para registrar *capturas*, *puntos de pesca* y sesiones.",
        "Funciona en *web* y *móvil*, con una parte social para compartir.",
        "Une *dos de mis pasiones*: el desarrollo y la pesca.",
      ],
      stack: [
        "Estas son las *tecnologías* con las que trabajo.",
        "Debajo, mi formación y los idiomas que domino.",
        "Siempre estoy *abierto a aprender* nuevas tecnologías.",
      ],
      work: [], // sin bocadillos: la mascota queda de avatar mientras se recorre la rejilla
      contact: ["Aquí concluye el recorrido.", "Si buscas un perfil como el mío, *escríbeme* y lo hablamos."],
    },

    guideBack: 'Me alegra *verte de nuevo*. ¿Repasamos el recorrido?',

    tricks: {
      title: '¿Qué *hago*?',
      open: 'Pídeme un truco',
      hint: '*Psst*: puedes arrastrarme. Y con triple clic, hago trucos.',
      wake: '*¡Ah!* Solo estaba descansando los ojos.',
      mobile: '*Modo móvil*, activado.',
      desktop: '¡De vuelta a la *pantalla grande*!',
      names: {
        dance: 'Bailar', fly: 'Volar', peekaboo: 'Cucú', sneeze: 'Estornudar',
        punch: 'Saco de boxeo', vanish: 'Desaparecer', pose: 'Posar', sulk: 'Enfurruñarse',
        panic: 'Pánico', hiccup: 'Hipo', dizzy: 'Mareo',
      },
      lines: {
        dance: ['Modo *fiesta* activado.'],
        fly: ['*¡Despegando!* Agárrate.'],
        peekaboo: ['*¡Cucú!*'],
        sneeze: ['Aa… *aa…*', '*¡Achís!* Perdón.'],
        punch: ['*¡Ding!* Primer asalto. Dale, que aguanto.'],
        vanish: ['*¡Abracadabra!*'],
        pose: ['Sonríe, que es para *LinkedIn*.'],
        sulk: ['*Hmpf.* Ya no te hablo.', '…Bueno, *vale*. Un poquito.'],
        panic: ['*¡Aaah!* ¡Hay un *bug* en producción!'],
        hiccup: ['*¡Hip!* Uy, perdona.'],
        dizzy: ['Todo me *da vueltas*…'],
      },
    },

    sound: { on: 'Activar sonido', off: 'Silenciar' },

    motion: { note: 'Animaciones reducidas', btn: 'Activar', title: 'Tu sistema pide reducir las animaciones. Actívalas solo en esta web.' },
  },

  ca: {
    meta: {
      title: 'Alex Correa - Desenvolupador Full Stack',
      away: "T'espero aquí",
      description: "Portfolio de l'Alex Correa, desenvolupador full stack i tècnic IT a Granollers (Barcelona).",
      ogAlt: "L'Alex Correa, desenvolupador full stack: «Desenvolupo aplicacions de principi a fi.», al costat de la seva mascota de punts saludant.",
    },

    hero: {
      role: 'Desenvolupador Full Stack',
      title: 'Desenvolupo aplicacions de *principi a fi.*',
      cta: 'Parlem',
    },

    about: {
      title: 'Sobre mi',
      paragraph:
        "Soc desenvolupador full stack amb residència a Barcelona i formació en DAM. Desenvolupo webs i aplicacions ràpides i accessibles, i el que més cuido és *l'experiència de qui les fa servir*: interfícies clares, fluides i ben pensades.",
    },

    path: {
      title: 'Trajectòria',
      stops: [
        { name: 'Grau mitjà SMX', role: 'Sistemes i xarxes', kind: 'study' },
        { name: 'CPU Informàtica Nord', role: 'Suport IT', kind: 'work' },
        { name: 'Grau superior DAM', role: "Desenvolupament d'aplicacions", kind: 'study' },
        { name: 'SetDevelopers', role: 'Full stack', kind: 'work' },
        { name: 'Mailboxes', role: 'Operacions i suport', kind: 'work' },
        { name: 'El teu equip?', role: 'Per descobrir', kind: 'next' },
      ],
      kinds: { study: 'Formació', work: 'Feina', next: 'Properament' },
      deal: [2, 3, 5, 7, 8, 9],
    },

    console: { title: 'Consola pròpia' },

    fishing: { title: 'App de pesca' },

    featured: {
      view: 'Veure projecte',
      soon: 'Aviat a GitHub',
      scratch: { label: 'Rasca aquí', skip: 'Descobrir la captura', done: 'Ben rascat! Aquí tens *el projecte*.' },
    },

    work: {
      title: 'Tot el meu treball',
      count: '{n} projectes',
      tags: { console: 'Projecte final de DAM', fishing: 'En desenvolupament' },
      next: 'Properament',
      nextTitle: 'Proper projecte',
    },

    stack: {
      title: 'Stack i formació',
      groups: { backend: 'Backend', frontend: 'Frontend', data: 'Bases de dades', tools: 'Eines' },
      educationTitle: 'Formació',
      degrees: [
        { name: "Desenvolupament d'Aplicacions Multiplataforma (DAM)", level: 'Tècnic Superior' },
        { name: 'Sistemes Microinformàtics i Xarxes (SMX)', level: 'Tècnic' },
      ],
      languagesTitle: 'Idiomes',
      languages: ['Castellà — natiu', 'Català — natiu', 'Anglès — B2'],
    },

    contact: {
      title: 'Parlem?',
      text: 'Busco una nova oportunitat professional com a desenvolupador o tècnic IT.',
      copied: '*Copiat!* Espero el teu missatge.',
      trick: 'Fes un truc',
      dress: 'Vesteix-me',
    },

    notfound: {
      title: 'Pàgina no trobada',
      home: "Tornar a l'inici",
      lost: "Aquí no hi ha res… i a sobre *se m'ha volat la roba*. Me la llances?",
      thanks: "*Gràcies!* Ara sí. L'inici és per aquí.",
      sneeze: '*Atxim!* …Ai, *la meva roba*! Me la tornes a llançar?',
    },

    guide: {
      top: ["Hola, soc l'*Alex*. Desplaça't per conèixer la meva feina."],
      about: [],
      experience: [
        "Aquestes són les meves *cartes de presentació*.",
        "Una per cada etapa de la meva trajectòria.",
        "Vaig començar amb el *grau mitjà en Sistemes i Xarxes*.",
        "Després vaig treballar a *CPU Informàtica Nord*.",
        "Allà em vaig ocupar del *manteniment d'equips* i de l'atenció al client.",
        "Més tard vaig cursar el *grau superior de DAM*.",
        "Allà vaig descobrir la meva *vocació pel desenvolupament*.",
        "A *SetDevelopers* vaig treballar com a *full stack*, al backend i al frontend.",
        "A *Mailboxes* vaig gestionar operacions, suport i impremta digital.",
        "M'agradaria que la següent carta fos la del *teu equip*.",
      ],
      console: [
        "Aquest és el meu *projecte final de DAM*.",
        "Una *consola de videojocs* construïda des de zero.",
        "Inclou un joc desenvolupat amb *Godot*.",
        "I un sistema operatiu a mida sobre *Raspberry Pi*.",
        "A més, té una *plataforma web* de compravenda.",
        "El codi estarà disponible *a GitHub* des del botó de dalt.",
      ],
      fishing: [
        "Aquest és el meu *projecte actual*.",
        "Una aplicació per registrar *captures*, *punts de pesca* i sessions.",
        "Funciona en *web* i *mòbil*, amb una part social per compartir.",
        "Uneix *dues passions meves*: el desenvolupament i la pesca.",
      ],
      stack: [
        "Aquestes són les *tecnologies* amb què treballo.",
        "A sota, la meva formació i els idiomes que domino.",
        "Sempre estic *obert a aprendre* noves tecnologies.",
      ],
      work: [], // sin bocadillos: la mascota queda de avatar mientras se recorre la rejilla
      contact: ["Aquí conclou el recorregut.", "Si busques un perfil com el meu, *escriu-me* i en parlem."],
    },

    guideBack: "M'alegra *tornar-te a veure*. Repassem el recorregut?",

    tricks: {
      title: 'Què *faig*?',
      open: "Demana'm un truc",
      hint: '*Psst*: em pots arrossegar. I amb triple clic, faig trucs.',
      wake: '*Ah!* Només descansava els ulls.',
      mobile: '*Mode mòbil*, activat.',
      desktop: 'Tornem a la *pantalla gran*!',
      names: {
        dance: 'Ballar', fly: 'Volar', peekaboo: 'Cucut', sneeze: 'Esternudar',
        punch: 'Sac de boxa', vanish: 'Desaparèixer', pose: 'Posar', sulk: 'Fer morros',
        panic: 'Pànic', hiccup: 'Singlot', dizzy: 'Mareig',
      },
      lines: {
        dance: ['Mode *festa* activat.'],
        fly: ["*Enlairant-me!* Agafa't."],
        peekaboo: ['*Cucut!*'],
        sneeze: ['Aa… *aa…*', '*Atxim!* Perdó.'],
        punch: ['*Ding!* Primer assalt. Som-hi, que aguanto.'],
        vanish: ['*Abracadabra!*'],
        pose: ['Somriu, que és per a *LinkedIn*.'],
        sulk: ['*Hmpf.* Ja no et parlo.', '…Bé, *va*. Una mica.'],
        panic: ['*Aaah!* Hi ha un *bug* a producció!'],
        hiccup: ['*Hip!* Ui, perdona.'],
        dizzy: ['Tot em *dona voltes*…'],
      },
    },

    sound: { on: 'Activar el so', off: 'Silenciar' },

    motion: { note: 'Animacions reduïdes', btn: 'Activa-les', title: 'El teu sistema demana reduir les animacions. Activa-les només en aquesta web.' },
  },

  en: {
    meta: {
      title: 'Alex Correa - Full Stack Developer',
      away: "I'll wait here",
      description: 'Portfolio of Alex Correa, full stack developer and IT technician based in Granollers (Barcelona).',
      ogAlt: 'Alex Correa, full stack developer: “I develop applications from start to finish.”, next to a waving dotted mascot.',
    },

    hero: {
      role: 'Full Stack Developer',
      title: 'I develop applications *from start to finish.*',
      cta: "Let's talk",
    },

    about: {
      title: 'About me',
      paragraph:
        "I'm a full stack developer based in Barcelona, trained in multiplatform app development. I develop fast, accessible websites and applications, and what I care about most is *the experience of the people who use them*: clear, smooth, well-crafted interfaces.",
    },

    path: {
      title: 'Career path',
      stops: [
        { name: 'SMR diploma', role: 'Systems & networks', kind: 'study' },
        { name: 'CPU Informàtica Nord', role: 'IT support', kind: 'work' },
        { name: 'DAM higher diploma', role: 'Application development', kind: 'study' },
        { name: 'SetDevelopers', role: 'Full stack', kind: 'work' },
        { name: 'Mailboxes', role: 'Operations & support', kind: 'work' },
        { name: 'Your team?', role: 'Yet to be revealed', kind: 'next' },
      ],
      kinds: { study: 'Education', work: 'Work', next: 'Coming soon' },
      deal: [2, 3, 5, 7, 8, 9],
    },

    console: { title: 'My own console' },

    fishing: { title: 'Fishing app' },

    featured: {
      view: 'View project',
      soon: 'Coming to GitHub',
      scratch: { label: 'Scratch here', skip: 'Reveal the screenshot', done: 'Nicely scratched! Here is *the project*.' },
    },

    work: {
      title: 'All my work',
      count: '{n} projects',
      tags: { console: 'Final DAM project', fishing: 'In development' },
      next: 'Coming soon',
      nextTitle: 'Next project',
    },

    stack: {
      title: 'Stack & education',
      groups: { backend: 'Backend', frontend: 'Frontend', data: 'Databases', tools: 'Tools' },
      educationTitle: 'Education',
      degrees: [
        { name: 'Multiplatform Application Development (DAM)', level: 'Higher VET diploma' },
        { name: 'Microcomputer Systems and Networks (SMR)', level: 'VET diploma' },
      ],
      languagesTitle: 'Languages',
      languages: ['Spanish — native', 'Catalan — native', 'English — B2'],
    },

    contact: {
      title: 'Shall we talk?',
      text: "I'm looking for a new professional opportunity as a developer or IT technician.",
      copied: '*Copied!* I look forward to your message.',
      trick: 'Do a trick',
      dress: 'Dress me up',
    },

    notfound: {
      title: 'Page not found',
      home: 'Back to the start',
      lost: 'Nothing here… and *my clothes went flying*. Can you throw them back?',
      thanks: '*Thanks!* Much better. The way back is over here.',
      sneeze: '*Atchoo!* …Oh no, *my clothes*! Throw them back?',
    },

    guide: {
      top: ["Hi, I'm *Alex*. Scroll down to discover my work."],
      about: [],
      experience: [
        "These are my *calling cards*.",
        "One for each stage of my career.",
        "I started with a *diploma in Systems and Networks*.",
        "Then I worked at *CPU Informàtica Nord*.",
        "There I handled *hardware maintenance* and customer service.",
        "Next, I completed the *DAM higher diploma*.",
        "That's where I found my *vocation for development*.",
        "At *SetDevelopers* I worked as a *full stack* developer.",
        "At *Mailboxes* I handled operations, support and digital printing.",
        "I'd like the next card to be *your team's*.",
      ],
      console: [
        "This is my *final DAM project*.",
        "A *video game console* built from scratch.",
        "It includes a game developed in *Godot*.",
        "And a custom operating system on a *Raspberry Pi*.",
        "It also has a *web marketplace* platform.",
        "The code will be available *on GitHub* through the button above.",
      ],
      fishing: [
        "This is my *current project*.",
        "An application to log *catches*, *fishing spots* and sessions.",
        "It works on *web* and *mobile*, with a social side for sharing.",
        "It combines *two of my passions*: development and fishing.",
      ],
      stack: [
        "These are the *technologies* I work with.",
        "Below, my education and the languages I speak.",
        "I'm always *open to learning* new technologies.",
      ],
      work: [], // sin bocadillos: la mascota queda de avatar mientras se recorre la rejilla
      contact: [
        "This concludes the tour.",
        "If you're looking for a profile like mine, *write to me* and let's talk.",
      ],
    },

    guideBack: 'Good to *see you again*. Shall we go over the tour once more?',

    tricks: {
      title: 'Pick a *trick*',
      open: 'Ask me for a trick',
      hint: "*Psst*: you can drag me. Triple-click and I'll do tricks.",
      wake: '*Oh!* I was just resting my eyes.',
      mobile: '*Mobile mode*, on.',
      desktop: 'Back to the *big screen*!',
      names: {
        dance: 'Dance', fly: 'Fly', peekaboo: 'Peekaboo', sneeze: 'Sneeze',
        punch: 'Punching bag', vanish: 'Vanish', pose: 'Pose', sulk: 'Sulk',
        panic: 'Panic', hiccup: 'Hiccup', dizzy: 'Dizzy',
      },
      lines: {
        dance: ['*Party mode* on.'],
        fly: ['*Lift-off!* Hold tight.'],
        peekaboo: ['*Peekaboo!*'],
        sneeze: ['Ah… *ah…*', '*Atchoo!* Pardon me.'],
        punch: ['*Ding!* Round one. Go on, I can take it.'],
        vanish: ['*Abracadabra!*'],
        pose: ["Smile, it's for *LinkedIn*."],
        sulk: ["*Hmpf.* I'm not talking to you.", '…Okay, *fine*. Just a little.'],
        panic: ["*Aaah!* There's a *bug* in production!"],
        hiccup: ['*Hic!* Oops, sorry.'],
        dizzy: ["Everything's *spinning*…"],
      },
    },

    sound: { on: 'Turn sound on', off: 'Mute' },

    motion: { note: 'Animations reduced', btn: 'Turn on', title: 'Your system asks for fewer animations. Turn them on for this site only.' },
  },
};

// ── Utilidades ──

/** "texto con *resaltado*" → trozos [{ text, hl }] */
export function highlight(s: string) {
  return s.split('*').map((text, i) => ({ text, hl: i % 2 === 1 })).filter((p) => p.text);
}
