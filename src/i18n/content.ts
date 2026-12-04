// ─────────────────────────────────────────────────────────────
//  Todo el contenido de la web está aquí. Para cambiar un texto,
//  cámbialo en los 3 idiomas.
//
//  En los textos de la mascota y en algunos párrafos, lo que va
//  entre *asteriscos* se resalta con el color de la sección.
// ─────────────────────────────────────────────────────────────

export const languages = { es: 'ES', ca: 'CA', en: 'EN' } as const;
export type Lang = keyof typeof languages;
import type { Trick } from '../components/mascot/tricks';

// Datos que no dependen del idioma
export const profile = {
  name: 'Alex Correa',
  fullName: 'Alex Correa Tirado',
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
  { group: 'data', items: ['MySQL', 'MariaDB', 'MongoDB', 'SQL'] },
  { group: 'tools', items: ['Git', 'Docker', 'Linux', 'Python', 'Godot', 'Raspberry Pi'] },
];

// Trocito de código decorativo de la pantalla de Experiencia (es código: no se traduce)
export const codeSnippet = [
  'consumer.Subscribe("orders");',
  '',
  'while (!token.IsCancellationRequested)',
  '{',
  '    var msg = consumer.Consume(token);',
  '    await handler.ProcessAsync(msg.Message.Value);',
  '    consumer.Commit(msg);',
  '}',
];

// Secciones del recorrido. `theme` = color de fondo (ver global.css) · `side` = lado de la mascota
export type Theme = 'blue' | 'white' | 'navy' | 'lilac' | 'coral' | 'sage' | 'black';
export type GuideSide = 'left' | 'right' | 'corner';
export const sections: { id: string; theme: Theme; side: GuideSide }[] = [
  { id: 'top', theme: 'blue', side: 'right' },
  { id: 'about', theme: 'white', side: 'left' },
  { id: 'experience', theme: 'navy', side: 'left' },
  { id: 'console', theme: 'lilac', side: 'right' },
  { id: 'fishing', theme: 'coral', side: 'left' },
  { id: 'stack', theme: 'sage', side: 'corner' },
  { id: 'contact', theme: 'black', side: 'right' },
];

type Featured = { title: string; text: string; tags: string[]; link?: string };

type Dict = {
  meta: { title: string; description: string; away: string }; // away = título de la pestaña cuando te vas a otra
  hero: { role: string; title: string; cta: string };
  about: { title: string; paragraph: string };
  experience: Featured;
  console: Featured;
  fishing: Featured;
  featured: { view: string; soon: string; screenshot: string };
  stack: {
    title: string; groups: Record<string, string>;
    jobsTitle: string; jobs: { company: string; role: string; text: string }[];
    educationTitle: string; degrees: { name: string; level: string }[];
    languagesTitle: string; languages: string[];
  };
  contact: { title: string; text: string; copied: string; trick: string }; // trick = botón que hace un truco al azar
  guide: Record<string, string[]>; // frases de la mascota por sección (id de `sections`)
  guideBack: string; // saludo del hero si el visitante ya había entrado antes
  // Menú de trucos de la mascota (triple clic). lines: frases de cada truco (cuántas y cuándo: mascot/tricks.ts)
  tricks: { title: string; open: string; hint: string; wake: string; names: Record<Trick, string>; lines: Record<Trick, string[]> };
  sound: { on: string; off: string };
};

export const t: Record<Lang, Dict> = {
  es: {
    meta: {
      title: 'Alex Correa - Desarrollador Full Stack',
      away: 'Te espero aquí',
      description: 'Portfolio de Alex Correa, desarrollador full stack y técnico IT en Granollers (Barcelona).',
    },
    hero: {
      role: 'Desarrollador Full Stack',
      title: 'Construyo apps de principio a fin.',
      cta: 'Hablemos',
    },
    about: {
      title: 'Sobre mí',
      paragraph:
        'Soy desarrollador full stack. Empecé arreglando ordenadores y ahora hago apps enteras, del servidor a la pantalla, pensando siempre en *quien las va a usar*.',
    },
    experience: {
      title: 'SetDevelopers',
      text: 'Servicios backend y aplicaciones web en un equipo de producto, con arquitectura orientada a eventos.',
      tags: ['.NET Core', 'C#', 'Node.js', 'TypeScript', 'Kafka', 'MySQL'],
    },
    console: {
      title: 'Consola propia',
      text: 'Un videojuego hecho en Godot, un sistema operativo a medida sobre Raspberry Pi y una web de compraventa para cerrar el círculo.',
      tags: ['Godot', 'Raspberry Pi', 'Linux', 'Web'],
    },
    fishing: {
      title: 'App de pesca',
      text: 'Web y móvil para apuntar capturas, guardar spots y registrar sesiones de pesca, con un toque social.',
      tags: ['Web', 'Móvil', 'TypeScript'],
    },
    featured: { view: 'Ver proyecto', soon: 'Pronto en GitHub', screenshot: 'Captura en camino' },
    stack: {
      title: 'Stack y trayectoria',
      groups: { backend: 'Backend', frontend: 'Frontend', data: 'Bases de datos', tools: 'Herramientas' },
      jobsTitle: 'También he pasado por',
      jobs: [
        { company: 'Mailboxes', role: 'Operaciones y soporte', text: 'Soporte técnico y operaciones del día a día, incluida la imprenta digital.' },
        { company: 'CPU Informàtica Nord', role: 'Técnico de soporte IT', text: 'Diagnóstico y reparación de equipos, instalación de software y atención a clientes.' },
      ],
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
      text: 'Busco mi próximo reto como desarrollador o técnico IT.',
      copied: '*¡Copiado!* Ahora te toca a ti.',
      trick: 'Haz un truco',
    },
    guide: {
      top: ['Hola, soy *Alex*. Baja con la rueda y te lo cuento todo.'],
      about: [], // sin bocadillos: el párrafo de la sección lo dice él
      experience: ['Aquí es donde escribí código *en un equipo de verdad*.', 'Trabajaba en el backend con *.NET* y *Node.js*…', '…con mensajes que viajan entre servicios por *Kafka*.', 'Lo que aprendí: un sistema por eventos *no perdona los despistes*.'],
      console: ['Mi siguiente proyecto: *mi proyecto final de DAM*.', 'Una *consola de videojuegos* montada desde cero.', 'El juego en *Godot* y el sistema sobre una *Raspberry Pi*…', '…y hasta una web para comprarla y venderla.', 'El botón de arriba te llevará al código *cuando esté en GitHub*.'],
      fishing: ['Y esto es lo que estoy *cocinando ahora*.', 'Una app para apuntar *capturas*, *spots* y sesiones de pesca.', 'Web y móvil, con una parte social para compartir lo pescado.', 'Sí, mezclo mis dos aficiones. *¿Se nota?*'],
      stack: ['Estas son *mis herramientas*.', 'Y aquí, el resto de sitios por los que he pasado.'],
      contact: ['Hasta aquí el recorrido.', '¿Tienes un proyecto o un puesto en mente? *Escríbeme* y lo hablamos.'],
    },
    guideBack: 'Anda, *has vuelto*. ¿Repetimos el recorrido?',
    tricks: {
      title: '¿Qué *hago*?',
      open: 'Pídeme un truco',
      hint: '*Psst*: puedes arrastrarme. Y con triple clic, hago trucos.',
      wake: '*¡Ah!* Solo estaba descansando los ojos.',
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
        punch: ['*¡Ding!* Primer asalto.'],
        vanish: ['*¡Abracadabra!*'],
        pose: ['Sonríe, que es para *LinkedIn*.'],
        sulk: ['*Hmpf.* Hoy no hago code review.'],
        panic: ['*¡Aaah!* ¿Quién ha hecho push a main?'],
        hiccup: ['*¡Hip!* Uy, perdona.'],
        dizzy: ['Todo me *da vueltas*…'],
      },
    },
    sound: { on: 'Activar sonido', off: 'Silenciar' },
  },

  ca: {
    meta: {
      title: 'Alex Correa - Desenvolupador Full Stack',
      away: "T'espero aquí",
      description: "Portfolio de l'Alex Correa, desenvolupador full stack i tècnic IT a Granollers (Barcelona).",
    },
    hero: {
      role: 'Desenvolupador Full Stack',
      title: 'Construeixo apps de principi a fi.',
      cta: 'Parlem',
    },
    about: {
      title: 'Sobre mi',
      paragraph:
        "Soc desenvolupador full stack. Vaig començar arreglant ordinadors i ara faig apps senceres, del servidor a la pantalla, pensant sempre en *qui les farà servir*.",
    },
    experience: {
      title: 'SetDevelopers',
      text: "Serveis backend i aplicacions web en un equip de producte, amb arquitectura orientada a esdeveniments.",
      tags: ['.NET Core', 'C#', 'Node.js', 'TypeScript', 'Kafka', 'MySQL'],
    },
    console: {
      title: 'Consola pròpia',
      text: 'Un videojoc fet amb Godot, un sistema operatiu a mida sobre Raspberry Pi i una web de compravenda per tancar el cercle.',
      tags: ['Godot', 'Raspberry Pi', 'Linux', 'Web'],
    },
    fishing: {
      title: 'App de pesca',
      text: 'Web i mòbil per apuntar captures, desar spots i registrar sessions de pesca, amb un toc social.',
      tags: ['Web', 'Mòbil', 'TypeScript'],
    },
    featured: { view: 'Veure projecte', soon: 'Aviat a GitHub', screenshot: 'Captura en camí' },
    stack: {
      title: 'Stack i trajectòria',
      groups: { backend: 'Backend', frontend: 'Frontend', data: 'Bases de dades', tools: 'Eines' },
      jobsTitle: 'També he passat per',
      jobs: [
        { company: 'Mailboxes', role: 'Operacions i suport', text: "Suport tècnic i operacions del dia a dia, inclosa la impremta digital." },
        { company: 'CPU Informàtica Nord', role: 'Tècnic de suport IT', text: "Diagnosi i reparació d'equips, instal·lació de programari i atenció a clients." },
      ],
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
      text: 'Busco el meu proper repte com a desenvolupador o tècnic IT.',
      copied: '*Copiat!* Ara et toca a tu.',
      trick: 'Fes un truc',
    },
    guide: {
      top: ["Hola, sóc l'*Alex*. Baixa amb la roda i t'ho explico tot."],
      about: [],
      experience: ['Aquí és on vaig escriure codi *en un equip de veritat*.', 'Treballava al backend amb *.NET* i *Node.js*…', '…amb missatges que viatgen entre serveis per *Kafka*.', "El que vaig aprendre: un sistema per esdeveniments *no perdona els despistats*."],
      console: ['El meu següent projecte: *el projecte final de DAM*.', 'Una *consola de videojocs* muntada des de zero.', 'El joc amb *Godot* i el sistema sobre una *Raspberry Pi*…', '…i fins i tot una web per comprar-la i vendre-la.', "El botó de dalt et portarà al codi *quan sigui a GitHub*."],
      fishing: ['I això és el que estic *cuinant ara*.', 'Una app per apuntar *captures*, *spots* i sessions de pesca.', 'Web i mòbil, amb una part social per compartir el que has pescat.', 'Sí, barrejo les meves dues aficions. *Es nota?*'],
      stack: ['Aquestes són *les meves eines*.', "I aquí, la resta de llocs per on he passat."],
      contact: ["Fins aquí el recorregut.", "Tens un projecte o una feina en ment? *Escriu-me* i en parlem."],
    },
    guideBack: 'Ei, *has tornat*. Repetim el recorregut?',
    tricks: {
      title: 'Què *faig*?',
      open: "Demana'm un truc",
      hint: '*Psst*: em pots arrossegar. I amb triple clic, faig trucs.',
      wake: '*Ah!* Només descansava els ulls.',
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
        punch: ['*Ding!* Primer assalt.'],
        vanish: ['*Abracadabra!*'],
        pose: ['Somriu, que és per a *LinkedIn*.'],
        sulk: ['*Hmpf.* Avui no faig code review.'],
        panic: ['*Aaah!* Qui ha fet push a main?'],
        hiccup: ['*Hip!* Ui, perdona.'],
        dizzy: ['Tot em *dona voltes*…'],
      },
    },
    sound: { on: 'Activar el so', off: 'Silenciar' },
  },

  en: {
    meta: {
      title: 'Alex Correa - Full Stack Developer',
      away: "I'll wait here",
      description: 'Portfolio of Alex Correa, full stack developer and IT technician based in Granollers (Barcelona).',
    },
    hero: {
      role: 'Full Stack Developer',
      title: 'I build apps from end to end.',
      cta: "Let's talk",
    },
    about: {
      title: 'About me',
      paragraph:
        "I'm a full stack developer. I started out fixing computers and now I build whole apps, from the server to the screen, always thinking about *who will use them*.",
    },
    experience: {
      title: 'SetDevelopers',
      text: 'Backend services and web apps in a product team, built on an event-driven architecture.',
      tags: ['.NET Core', 'C#', 'Node.js', 'TypeScript', 'Kafka', 'MySQL'],
    },
    console: {
      title: 'My own console',
      text: 'A video game made in Godot, a custom operating system on a Raspberry Pi and a marketplace website to close the loop.',
      tags: ['Godot', 'Raspberry Pi', 'Linux', 'Web'],
    },
    fishing: {
      title: 'Fishing app',
      text: 'Web and mobile app to log catches, save spots and track fishing sessions, with a social twist.',
      tags: ['Web', 'Mobile', 'TypeScript'],
    },
    featured: { view: 'View project', soon: 'Coming to GitHub', screenshot: 'Screenshot on its way' },
    stack: {
      title: 'Stack & background',
      groups: { backend: 'Backend', frontend: 'Frontend', data: 'Databases', tools: 'Tools' },
      jobsTitle: "I've also worked at",
      jobs: [
        { company: 'Mailboxes', role: 'Operations & support', text: 'Technical support and day-to-day operations, including the digital print shop.' },
        { company: 'CPU Informàtica Nord', role: 'IT support technician', text: 'Hardware diagnosis and repair, software installation and customer service.' },
      ],
      educationTitle: 'Education',
      degrees: [
        { name: 'Multiplatform Application Development (DAM)', level: 'Higher VET diploma' },
        { name: 'Microcomputer Systems and Networks (SMR)', level: 'VET diploma' },
      ],
      languagesTitle: 'Languages',
      languages: ['Spanish — native', 'Catalan — native', 'English — B2'],
    },
    contact: {
      title: "Let's talk?",
      text: "I'm looking for my next challenge as a developer or IT technician.",
      copied: '*Copied!* Your move now.',
      trick: 'Do a trick',
    },
    guide: {
      top: ["Hi, I'm *Alex*. Scroll down and I'll tell you everything."],
      about: [],
      experience: ['This is where I wrote code *in a real team*.', 'I worked on the backend with *.NET* and *Node.js*…', '…with messages travelling between services through *Kafka*.', 'Lesson learned: event-driven systems *forgive nothing*.'],
      console: ['My next project: *my final degree project*.', 'A *video game console* built from scratch.', 'The game in *Godot*, the system on a *Raspberry Pi*…', '…and even a website to buy and sell it.', "The button up there will take you to the code *once it's on GitHub*."],
      fishing: ["And this is what I'm *cooking right now*.", 'An app to log *catches*, *spots* and fishing sessions.', 'Web and mobile, with a social side to share your catch.', 'Yes, I mixed my two hobbies. *Can you tell?*'],
      stack: ['These are *my tools*.', "And here's everywhere else I've worked."],
      contact: ["That's the end of the tour.", "Got a project or a role in mind? *Drop me a line* and let's talk."],
    },
    guideBack: "Oh, *you're back*. Fancy the tour again?",
    tricks: {
      title: 'Pick a *trick*',
      open: 'Ask me for a trick',
      hint: "*Psst*: you can drag me. Triple-click and I'll do tricks.",
      wake: '*Oh!* I was just resting my eyes.',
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
        punch: ['*Ding!* Round one.'],
        vanish: ['*Abracadabra!*'],
        pose: ["Smile, it's for *LinkedIn*."],
        sulk: ['*Hmpf.* No code review today.'],
        panic: ['*Aaah!* Who pushed to main?'],
        hiccup: ['*Hic!* Oops, sorry.'],
        dizzy: ["Everything's *spinning*…"],
      },
    },
    sound: { on: 'Turn sound on', off: 'Mute' },
  },
};

// Convierte "texto con *resaltado*" en trozos [{ text, hl }]
export function highlight(s: string) {
  return s.split('*').map((text, i) => ({ text, hl: i % 2 === 1 })).filter((p) => p.text);
}
