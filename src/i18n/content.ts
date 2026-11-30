// ─────────────────────────────────────────────────────────────
//  Todo el contenido de la web está aquí. Para cambiar un texto,
//  cámbialo en los 3 idiomas.
// ─────────────────────────────────────────────────────────────

export const languages = { es: 'ES', ca: 'CA', en: 'EN' } as const;
export type Lang = keyof typeof languages;

// Datos que no dependen del idioma
export const profile = {
  name: 'Álex Correa',
  fullName: 'Álex Correa Tirado',
  email: 'alexcorreatirado284@gmail.com',
  linkedin: 'https://www.linkedin.com/in/alexcorreatirado/',
  github: 'https://github.com/Alexcoti284',
  cv: '', // vacío = sin botón de descarga del CV
  location: 'Granollers, Barcelona',
};

// Zona secreta del fondo del mar (v3): cada pez del minijuego desbloquea uno de estos tops
export const favorites = {
  games: ['Overwatch', 'Minecraft', 'The Binding of Isaac'],
  anime: ["JoJo's Bizarre Adventure", 'Made in Abyss', 'Re:Zero'],
  animals: ['cat', 'rat', 'catfish'], // gatos, ratas, pez gato / siluro
};

export const stack = [
  { group: 'backend', items: ['C#', '.NET Core', 'Node.js', 'Apache Kafka'] },
  { group: 'frontend', items: ['TypeScript', 'JavaScript', 'React', 'Astro', 'HTML / CSS'] },
  { group: 'data', items: ['MySQL', 'SQL'] },
  { group: 'tools', items: ['Git', 'Docker', 'Linux', 'Python', 'Godot', 'Raspberry Pi'] },
];

type Job = { company: string; role: string; period: string; text: string; tags: string[] };
type Project = { title: string; period: string; text: string; tags: string[]; status?: string; link?: string };

type Dict = {
  meta: { title: string; description: string };
  nav: { about: string; experience: string; projects: string; stack: string; contact: string };
  hero: { hello: string; roles: string[]; tagline: string; cta: string; location: string };
  about: { title: string; paragraphs: string[]; languagesTitle: string; languages: string[]; education: string; degrees: { name: string; level: string }[] };
  experience: { title: string; jobs: Job[] };
  projects: { title: string; items: Project[]; view: string };
  stack: { title: string; groups: Record<string, string> };
  contact: { title: string; text: string; copy: string; copied: string; cv: string };
  footer: { made: string; dive: string };
};

export const t: Record<Lang, Dict> = {
  es: {
    meta: {
      title: 'Álex Correa — Desarrollador Full Stack',
      description: 'Portfolio de Álex Correa, desarrollador full stack y técnico IT en Granollers (Barcelona).',
    },
    nav: { about: 'Sobre mí', experience: 'Experiencia', projects: 'Proyectos', stack: 'Tecnologías', contact: 'Contacto' },
    hero: {
      hello: 'Hola, soy Álex',
      roles: ['Desarrollador Full Stack', '.NET · Node.js · TypeScript', 'Técnico IT', 'Pescador en mis ratos libres'],
      tagline: 'Construyo aplicaciones de principio a fin y me aseguro de que funcionen en el mundo real.',
      cta: 'Hablemos',
      location: 'Granollers, Barcelona',
    },
    about: {
      title: 'Sobre mí',
      paragraphs: [
        'Soy desarrollador full stack con formación en Desarrollo de Aplicaciones Multiplataforma y en Sistemas Microinformáticos y Redes. He trabajado tanto escribiendo código como dando soporte a usuarios, así que entiendo una aplicación desde los dos lados: cómo se construye y cómo se usa.',
        'Me gusta aprender haciendo: montar proyectos propios, romperlos y volver a montarlos mejor.',
      ],
      languagesTitle: 'Idiomas',
      languages: ['Español — nativo', 'Catalán — nativo', 'Inglés — B2'],
      education: 'Formación',
      degrees: [
        { name: 'Desarrollo de Aplicaciones Multiplataforma (DAM)', level: 'Técnico Superior' },
        { name: 'Sistemas Microinformáticos y Redes (SMR)', level: 'Técnico' },
      ],
    },
    experience: {
      title: 'Experiencia',
      jobs: [
        { company: 'Mailboxes', role: 'Operaciones y soporte', period: '', text: 'Soporte técnico y operaciones del día a día, incluida la gestión de la imprenta digital.', tags: ['Soporte', 'Impresión digital'] },
        { company: 'SETDEVELOPERS', role: 'Desarrollador Full Stack', period: '', text: 'Desarrollo de servicios backend y aplicaciones web en un equipo de producto, con arquitectura orientada a eventos.', tags: ['.NET Core', 'C#', 'Node.js', 'TypeScript', 'Kafka', 'MySQL'] },
        { company: 'CPU Informàtica Nord', role: 'Técnico de soporte IT', period: '', text: 'Diagnóstico y reparación de equipos, instalación de software y atención a clientes.', tags: ['Hardware', 'Windows', 'Redes'] },
      ],
    },
    projects: {
      title: 'Proyectos',
      view: 'Ver proyecto',
      items: [
        { title: 'Consola de videojuegos propia', period: '', text: 'Proyecto final de DAM: un videojuego hecho en Godot, un sistema operativo a medida sobre Raspberry Pi y una web de compraventa.', tags: ['Godot', 'Raspberry Pi', 'Web'] },
        { title: 'App de pesca', period: 'En desarrollo', status: 'wip', text: 'Aplicación web y móvil para registrar capturas, spots y sesiones de pesca, con un toque social.', tags: ['Web', 'Móvil'] },
      ],
    },
    stack: { title: 'Tecnologías', groups: { backend: 'Backend', frontend: 'Frontend', data: 'Bases de datos', tools: 'Herramientas' } },
    contact: {
      title: '¿Hablamos?',
      text: 'Estoy buscando mi próximo reto como desarrollador o técnico IT. Si crees que puedo encajar en tu equipo, escríbeme.',
      copy: 'Copiar email',
      copied: '¡Copiado!',
      cv: 'Descargar CV',
    },
    footer: { made: 'Diseñado y programado por Álex Correa', dive: 'Aún queda fondo… sigue bajando' },
  },

  ca: {
    meta: {
      title: 'Álex Correa — Desenvolupador Full Stack',
      description: "Portfolio de l'Álex Correa, desenvolupador full stack i tècnic IT a Granollers (Barcelona).",
    },
    nav: { about: 'Sobre mi', experience: 'Experiència', projects: 'Projectes', stack: 'Tecnologies', contact: 'Contacte' },
    hero: {
      hello: "Hola, sóc l'Álex",
      roles: ['Desenvolupador Full Stack', '.NET · Node.js · TypeScript', 'Tècnic IT', 'Pescador a les estones lliures'],
      tagline: 'Construeixo aplicacions de principi a fi i m’asseguro que funcionin al món real.',
      cta: 'Parlem',
      location: 'Granollers, Barcelona',
    },
    about: {
      title: 'Sobre mi',
      paragraphs: [
        "Sóc desenvolupador full stack amb formació en Desenvolupament d'Aplicacions Multiplataforma i en Sistemes Microinformàtics i Xarxes. He treballat tant escrivint codi com donant suport a usuaris, així que entenc una aplicació des dels dos costats: com es construeix i com es fa servir.",
        "M'agrada aprendre fent: muntar projectes propis, trencar-los i tornar-los a muntar millor.",
      ],
      languagesTitle: 'Idiomes',
      languages: ['Castellà — natiu', 'Català — natiu', 'Anglès — B2'],
      education: 'Formació',
      degrees: [
        { name: "Desenvolupament d'Aplicacions Multiplataforma (DAM)", level: 'Tècnic Superior' },
        { name: 'Sistemes Microinformàtics i Xarxes (SMX)', level: 'Tècnic' },
      ],
    },
    experience: {
      title: 'Experiència',
      jobs: [
        { company: 'Mailboxes', role: 'Operacions i suport', period: '', text: "Suport tècnic i operacions del dia a dia, inclosa la gestió de la impremta digital.", tags: ['Suport', 'Impressió digital'] },
        { company: 'SETDEVELOPERS', role: 'Desenvolupador Full Stack', period: '', text: "Desenvolupament de serveis backend i aplicacions web en un equip de producte, amb arquitectura orientada a esdeveniments.", tags: ['.NET Core', 'C#', 'Node.js', 'TypeScript', 'Kafka', 'MySQL'] },
        { company: 'CPU Informàtica Nord', role: 'Tècnic de suport IT', period: '', text: "Diagnosi i reparació d'equips, instal·lació de programari i atenció a clients.", tags: ['Maquinari', 'Windows', 'Xarxes'] },
      ],
    },
    projects: {
      title: 'Projectes',
      view: 'Veure projecte',
      items: [
        { title: 'Consola de videojocs pròpia', period: '', text: 'Projecte final de DAM: un videojoc fet amb Godot, un sistema operatiu a mida sobre Raspberry Pi i una web de compravenda.', tags: ['Godot', 'Raspberry Pi', 'Web'] },
        { title: 'App de pesca', period: 'En desenvolupament', status: 'wip', text: 'Aplicació web i mòbil per registrar captures, spots i sessions de pesca, amb un toc social.', tags: ['Web', 'Mòbil'] },
      ],
    },
    stack: { title: 'Tecnologies', groups: { backend: 'Backend', frontend: 'Frontend', data: 'Bases de dades', tools: 'Eines' } },
    contact: {
      title: 'Parlem?',
      text: "Busco el meu proper repte com a desenvolupador o tècnic IT. Si creus que puc encaixar al teu equip, escriu-me.",
      copy: "Copiar l'email",
      copied: 'Copiat!',
      cv: 'Descarregar CV',
    },
    footer: { made: "Dissenyat i programat per l'Álex Correa", dive: 'Encara queda fons… continua baixant' },
  },

  en: {
    meta: {
      title: 'Álex Correa — Full Stack Developer',
      description: 'Portfolio of Álex Correa, full stack developer and IT technician based near Barcelona, Spain.',
    },
    nav: { about: 'About', experience: 'Experience', projects: 'Projects', stack: 'Stack', contact: 'Contact' },
    hero: {
      hello: "Hi, I'm Álex",
      roles: ['Full Stack Developer', '.NET · Node.js · TypeScript', 'IT Technician', 'Weekend angler'],
      tagline: 'I build applications end to end — and make sure they hold up in the real world.',
      cta: "Let's talk",
      location: 'Granollers, Barcelona',
    },
    about: {
      title: 'About me',
      paragraphs: [
        "I'm a full stack developer with a background in multiplatform application development and in IT systems and networks. I've worked both writing code and supporting users, so I understand software from both sides: how it's built and how it's used.",
        'I learn by doing: building my own projects, breaking them and rebuilding them better.',
      ],
      languagesTitle: 'Languages',
      languages: ['Spanish — native', 'Catalan — native', 'English — B2'],
      education: 'Education',
      degrees: [
        { name: 'Multiplatform Application Development (DAM)', level: 'Higher Technical Diploma' },
        { name: 'IT Systems and Networks (SMR)', level: 'Technical Diploma' },
      ],
    },
    experience: {
      title: 'Experience',
      jobs: [
        { company: 'Mailboxes', role: 'Operations & support', period: '', text: 'Technical support and day-to-day operations, including running the digital print shop.', tags: ['Support', 'Digital print'] },
        { company: 'SETDEVELOPERS', role: 'Full Stack Developer', period: '', text: 'Built backend services and web applications in a product team using an event-driven architecture.', tags: ['.NET Core', 'C#', 'Node.js', 'TypeScript', 'Kafka', 'MySQL'] },
        { company: 'CPU Informàtica Nord', role: 'IT Support Technician', period: '', text: 'Hardware diagnosis and repair, software installation and customer support.', tags: ['Hardware', 'Windows', 'Networking'] },
      ],
    },
    projects: {
      title: 'Projects',
      view: 'View project',
      items: [
        { title: 'Custom game console', period: '', text: 'Final degree project: a game built in Godot, a custom operating system on Raspberry Pi and a buy-and-sell website.', tags: ['Godot', 'Raspberry Pi', 'Web'] },
        { title: 'Fishing app', period: 'In progress', status: 'wip', text: 'Web and mobile app to log catches, spots and fishing sessions, with a social touch.', tags: ['Web', 'Mobile'] },
      ],
    },
    stack: { title: 'Tech stack', groups: { backend: 'Backend', frontend: 'Frontend', data: 'Databases', tools: 'Tools' } },
    contact: {
      title: "Let's talk",
      text: "I'm looking for my next challenge as a developer or IT technician. If you think I could fit in your team, drop me a line.",
      copy: 'Copy email',
      copied: 'Copied!',
      cv: 'Download CV',
    },
    footer: { made: 'Designed and built by Álex Correa', dive: "There's more below… keep scrolling" },
  },
};
