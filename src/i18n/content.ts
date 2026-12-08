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
import type { CatchId } from '../components/river/catalog';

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

// Tecnologías por grupo. `icon` = logo: nombre de simple-icons (ver ICONS en Stack.astro) o uno propio ('csharp', 'sql')
export const stack = [
  { group: 'backend', items: [
    { name: 'C#', icon: 'csharp' }, { name: '.NET Core', icon: 'dotnet' }, { name: 'Node.js', icon: 'nodedotjs' }, { name: 'Kafka', icon: 'apachekafka' },
  ] },
  { group: 'frontend', items: [
    { name: 'TypeScript', icon: 'typescript' }, { name: 'JavaScript', icon: 'javascript' }, { name: 'React', icon: 'react' },
    { name: 'Astro', icon: 'astro' }, { name: 'HTML', icon: 'html5' }, { name: 'CSS', icon: 'css' },
  ] },
  { group: 'data', items: [
    { name: 'MySQL', icon: 'mysql' }, { name: 'MariaDB', icon: 'mariadb' }, { name: 'MongoDB', icon: 'mongodb' }, { name: 'SQL', icon: 'sql' },
  ] },
  { group: 'tools', items: [
    { name: 'Git', icon: 'git' }, { name: 'Docker', icon: 'docker' }, { name: 'Linux', icon: 'linux' },
    { name: 'Python', icon: 'python' }, { name: 'Godot', icon: 'godotengine' }, { name: 'Raspberry Pi', icon: 'raspberrypi' },
  ] },
];

// Secciones del recorrido. `theme` = color de fondo (ver global.css) · `side` = lado de la mascota
export type Theme = 'blue' | 'white' | 'navy' | 'lilac' | 'coral' | 'sage' | 'black' | 'river';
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
// Trayectoria: una carta de presentación por cada sitio, en orden (la mascota las reparte). kind = formación,
// trabajo o la última, la que falta ("¿Tu equipo?")
export type StopKind = 'study' | 'work' | 'next';
type Stop = { name: string; role: string; kind: StopKind };

/** El río (/{idioma}/rio/, la zona personal; se llega con el corcho escondido del contacto): el minijuego de pesca y
 *  su cuaderno (un bestiario de lo que sacas, que se guarda en este navegador). La parte personal de Alex: sus
 *  videojuegos, animes y animales favoritos y la pesca, contados por lo que va saliendo del agua.
 *  · book = el botón del cuaderno · count = las veces que lo has pescado ({n}) · keep = el botón tras pescar algo nuevo
 *  · secret = el dato gracioso de Alex que sale al completarlo (PROVISIONAL: falta que Alex lo elija) · hint = la pista
 *    del siluro mientras no lo tienes (solo pica en lo más hondo) · help = para lectores de pantalla (cómo se juega)
 *  · lines = lo que dice la mascota: hello = al llegar · wait = tras el primer lanzamiento · reel = la primera vez que
 *    pica · early = clic antes de que se hunda el corcho · missed = no has hecho clic a tiempo · snap = se rompe el sedal
 *    · escaped = no has recogido y se ha ido · complete = al completar el cuaderno
 *  · catches = una ficha por cada cosa (river/catalog.ts): name, text (la ficha del cuaderno) y say (lo que dice ella
 *    la primera vez que lo pesca) */
type River = {
  kicker: string; title: string; back: string; book: string; bookTitle: string; close: string;
  fish: string; treasure: string; unknown: string; count: string; isNew: string; keep: string; tension: string;
  reset: string; resetSure: string; secretTitle: string; secretLocked: string; secret: string; complete: string; hint: string; help: string;
  lines: { hello: string; wait: string; reel: string; early: string; missed: string; snap: string; escaped: string; complete: string };
  catches: Record<CatchId, { name: string; text: string; say: string }>;
};

type Dict = {
  // away = título de la pestaña cuando te vas a otra · ogAlt = descripción de la imagen al compartir (SocialMeta.astro)
  meta: { title: string; description: string; away: string; ogAlt: string };
  hero: { role: string; title: string; cta: string };
  about: { title: string; paragraph: string };
  path: { title: string; stops: Stop[]; kinds: Record<StopKind, string> }; // kinds = etiqueta de cada tipo de carta
  console: Featured;
  fishing: Featured;
  featured: { view: string; soon: string; screenshot: string };
  stack: {
    title: string; groups: Record<string, string>;
    educationTitle: string; degrees: { name: string; level: string }[];
    languagesTitle: string; languages: string[];
  };
  contact: { title: string; text: string; copied: string; trick: string; dress: string; hook: string }; // trick = un truco al azar · dress = lleva a la 404 (easter egg) · hook = el corcho escondido (lleva al río)
  river: River;
  notfound: { title: string; home: string; lost: string; thanks: string; sneeze: string }; // página 404: se le cae la ropa y hay que lanzársela (sneeze = si estornuda vestida)
  guide: Record<string, string[]>; // frases de la mascota por sección (id de `sections`)
  guideBack: string; // saludo del hero si el visitante ya había entrado antes
  // Menú de trucos de la mascota (triple clic). lines: frases de cada truco (cuántas y cuándo: mascot/tricks.ts)
  // mobile / desktop: lo que dice al estrechar la ventana hasta el modo móvil y al volver a ensancharla
  tricks: { title: string; open: string; hint: string; wake: string; mobile: string; desktop: string; names: Record<Trick, string>; lines: Record<Trick, string[]> };
  sound: { on: string; off: string };
  /** reducir movimiento (lib/motion.ts): la píldora del inicio junto al botón de sonido (note + btn) y su explicación
   *  al pasar el ratón (title) */
  motion: { note: string; btn: string; title: string };
};

export const t: Record<Lang, Dict> = {
  es: {
    meta: {
      title: 'Alex Correa - Desarrollador Full Stack',
      away: 'Te espero aquí',
      description: 'Portfolio de Alex Correa, desarrollador full stack y técnico IT en Granollers (Barcelona).',
      ogAlt: 'Alex Correa, desarrollador full stack: «Construyo apps de principio a fin.», junto a su mascota de puntos saludando.',
    },
    hero: {
      role: 'Desarrollador Full Stack',
      title: 'Construyo apps de principio a fin.',
      cta: 'Hablemos',
    },
    about: {
      title: 'Sobre mí',
      paragraph:
        'Soy desarrollador full stack con base en Barcelona y trabajo tanto el backend como el frontend. Construyo webs y aplicaciones rápidas y accesibles, pensadas para *quien las va a usar*, y cuido que todo encaje: el código por dentro, el diseño por fuera y cada detalle entre medias.',
    },
    path: {
      title: 'Trayectoria',
      stops: [
        { name: 'Grado medio SMR', role: 'Sistemas y redes', kind: 'study' },
        { name: 'CPU Informàtica Nord', role: 'Soporte IT', kind: 'work' },
        { name: 'Grado superior DAM', role: 'Desarrollo de apps', kind: 'study' },
        { name: 'SetDevelopers', role: 'Full stack', kind: 'work' },
        { name: 'Mailboxes', role: 'Operaciones y soporte', kind: 'work' },
        { name: '¿Tu equipo?', role: 'Por descubrir', kind: 'next' },
      ],
      kinds: { study: 'Formación', work: 'Trabajo', next: 'Próximamente' },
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
      text: 'Busco una nueva oportunidad como desarrollador o técnico IT.',
      copied: '*¡Copiado!* Ahora te toca a ti.',
      trick: 'Haz un truco',
      dress: 'Vísteme',
      hook: 'Bajar al río (zona personal)',
    },
    river: {
      kicker: 'Zona personal',
      title: 'Conóceme más',
      back: 'Volver al portfolio',
      book: 'Cuaderno',
      bookTitle: 'Cuaderno de pesca',
      close: 'Cerrar',
      fish: 'Peces',
      treasure: 'Tesoros',
      unknown: '???',
      count: 'Pescado: {n}',
      isNew: '¡Nuevo!',
      keep: 'Al cuaderno',
      tension: 'Tensión',
      reset: 'Borrar el cuaderno',
      resetSure: '¿Seguro? Pulsa otra vez',
      secretTitle: 'Dato secreto',
      secretLocked: 'Pesca todo lo del cuaderno para descubrirlo.',
      secret: 'Todavía estoy eligiendo cuál contarte… ¡Vuelve pronto!',
      complete: '¡Cuaderno completo!',
      hint: 'Dicen que vive en lo más hondo del río…',
      help: 'Haz clic en el agua para lanzar. Cuando se hunda el corcho, haz clic otra vez. Mantén pulsado para recoger y suelta si tira fuerte. Con el teclado: Espacio.',
      lines: {
        hello: '¡Has llegado a mi *río*! Haz clic en el agua y lanzo.',
        wait: 'Ahora, *paciencia*… Cuando se hunda el corcho, ¡clic!',
        reel: '*Mantén pulsado* para recoger. Si tira fuerte, *suelta*.',
        early: '¡Muy pronto! Espera a que *se hunda*.',
        missed: 'Se ha escapado… Hay que ser *rápido*.',
        snap: '¡Se ha roto el sedal! Cuando tire fuerte, *suelta*.',
        escaped: 'Se ha ido… Hay que *recoger* sin parar.',
        complete: '¡Cuaderno completo! Te has ganado un *dato secreto*.',
      },
      catches: {
        carp: { name: 'Carpa', text: 'Grande, tranquila y muy desconfiada: se lo piensa mucho antes de picar. La pesca es mi gran afición, y la carpa, una clásica del río.', say: '¡Una *carpa*! La clásica del río.' },
        barbel: { name: 'Barbo', text: 'Vive pegado al fondo y busca comida con sus cuatro bigotillos. Le encanta la corriente y tira con ganas.', say: '¡Un *barbo*! Fíjate en los bigotes.' },
        trout: { name: 'Trucha', text: 'Rápida y nerviosa, de agua fría y limpia. Da tirones cortos y seguidos: hay que tener reflejos.', say: '¡Una *trucha*! Rapidísima.' },
        bass: { name: 'Black bass', text: 'Boca enorme y mucho carácter: ataca a todo lo que se mueve. Cuando tira, tira de verdad.', say: '¡Un *black bass*! Menudo carácter.' },
        pike: { name: 'Lucio', text: 'El depredador del río: alargado, con morro de pato y la boca llena de dientes. Espera escondido y ataca por sorpresa.', say: '¡Un *lucio*! Mira qué dientes.' },
        crayfish: { name: 'Cangrejo de río', text: 'No es un pez, pero vive en el río y pellizca con ganas. Parece una langosta en miniatura.', say: '¡Un *cangrejo de río*! Cuidado con las pinzas.' },
        wels: { name: 'Siluro', text: 'Mi pez favorito: enorme, bigotudo y con cara de buena gente. Además es un pez gato, así que también cuenta como gato.', say: '¡Un *siluro*! ¡Mi pez *favorito*!' },
        tire: { name: 'La rueda de Junkrat', text: 'Overwatch es uno de mis juegos favoritos y Junkrat, el personaje con el que más he jugado. Esta es su habilidad definitiva: una rueda cargada de explosivos.', say: '¡La *rueda* de Junkrat! Mi main en *Overwatch*.' },
        pickaxe: { name: 'Pico de bloques', text: 'Hecho de cubos, como todo en Minecraft: otro de mis videojuegos favoritos.', say: '¡Un *pico* de cubos! Huele a *Minecraft*.' },
        brimstone: { name: 'Brimstone', text: 'Uno de los mejores objetos de The Binding of Isaac: cambia tus lágrimas por un rayo enorme. Otro de mis videojuegos favoritos.', say: '¡*Brimstone*! Si te sale en *Isaac*, ya has ganado.' },
        mask: { name: 'Máscara de piedra', text: "Antigua, agrietada y con muy mala cara… ゴゴゴゴ. Es de JoJo's Bizarre Adventure, uno de mis animes favoritos. Mi parte preferida: la 4, Diamond is Unbreakable.", say: "*ゴゴゴゴ*… ¡La *máscara de piedra*! Muy *JoJo's*." },
        whistle: { name: 'Silbato', text: 'Un silbato de explorador, para bajar al abismo y volver para contarlo. Made in Abyss es otro de mis animes favoritos.', say: '¡Un *silbato*! Como en *Made in Abyss*.' },
        hourglass: { name: 'Reloj de arena', text: 'Si algo sale mal, le das la vuelta y vuelta a empezar. Como en Re:Zero, otro de mis animes favoritos.', say: '¡Un *reloj de arena*! Vuelta a empezar, como en *Re:Zero*.' },
        yarn: { name: 'Ovillo de lana', text: 'Me encantan los gatos. Si le falta un trozo, yo no he sido.', say: '¡Un *ovillo*! Para los *gatos*, que me encantan.' },
        cheese: { name: 'Queso', text: 'Para las ratas, que me caen genial: listas, curiosas y mucho más limpias de lo que dicen.', say: '¡Queso! Para las *ratas*, que también me encantan.' },
        boot: { name: 'Bota vieja', text: 'El trofeo más clásico de la pesca. No sirve para nada, pero hace mucha ilusión.', say: 'Una *bota vieja*… ¡Todo un *clásico* de la pesca!' },
      },
    },
    notfound: {
      title: 'Página no encontrada',
      home: 'Volver al inicio',
      lost: 'Aquí no hay nada… y encima *se me ha volado la ropa*. ¿Me la lanzas?',
      thanks: '*¡Gracias!* Ahora sí. El inicio está por aquí.',
      sneeze: '*¡Achís!* …¡Ay, *mi ropa*! ¿Me la lanzas otra vez?',
    },
    guide: {
      top: ['Hola, soy *Alex*. Baja con la rueda y te lo cuento todo.'],
      about: [], // sin bocadillos: el párrafo de la sección lo dice él
      // una frase de entrada y una por carta (path.stops): con cada frase reparte la carta de la que habla
      experience: ['Te reparto mis *cartas de presentación*: una por cada etapa.', 'La primera: el *grado medio de sistemas y redes*.', 'En *CPU Informàtica Nord* reparaba equipos y atendía a clientes.', 'Luego, el *grado superior de DAM*: ahí me enganché a programar.', 'En *SetDevelopers*, full stack con *.NET*, *Node.js* y *Kafka*.', 'Y en *Mailboxes*, operaciones y soporte (imprenta digital incluida).', '¿Y la siguiente carta? La de *tu equipo*, si me haces un hueco.'],
      console: ['Mi siguiente proyecto: *mi proyecto final de DAM*.', 'Una *consola de videojuegos* montada desde cero.', 'El juego en *Godot* y el sistema sobre una *Raspberry Pi*…', '…y hasta una web para comprarla y venderla.', 'El botón de arriba te llevará al código *cuando esté en GitHub*.'],
      fishing: ['Y esto es lo que estoy *cocinando ahora*.', 'Una app para apuntar *capturas*, *spots* y sesiones de pesca.', 'Web y móvil, con una parte social para compartir lo pescado.', 'Sí, mezclo mis dos aficiones. *¿Se nota?*'],
      stack: ['Estas son *mis herramientas*.', 'Y debajo, lo que he estudiado y los idiomas que hablo.'],
      contact: ['Hasta aquí el recorrido.', 'Si te gusta lo que hago, *escríbeme* y hablamos.'],
    },
    guideBack: 'Anda, *has vuelto*. ¿Repetimos el recorrido?',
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
      ogAlt: "L'Alex Correa, desenvolupador full stack: «Construeixo apps de principi a fi.», al costat de la seva mascota de punts saludant.",
    },
    hero: {
      role: 'Desenvolupador Full Stack',
      title: 'Construeixo apps de principi a fi.',
      cta: 'Parlem',
    },
    about: {
      title: 'Sobre mi',
      paragraph:
        'Soc desenvolupador full stack amb base a Barcelona i treballo tant el backend com el frontend. Construeixo webs i aplicacions ràpides i accessibles, pensades per a *qui les farà servir*, i cuido que tot encaixi: el codi per dins, el disseny per fora i cada detall entremig.',
    },
    path: {
      title: 'Trajectòria',
      stops: [
        { name: 'Grau mitjà SMX', role: 'Sistemes i xarxes', kind: 'study' },
        { name: 'CPU Informàtica Nord', role: 'Suport IT', kind: 'work' },
        { name: 'Grau superior DAM', role: "Desenvolupament d'apps", kind: 'study' },
        { name: 'SetDevelopers', role: 'Full stack', kind: 'work' },
        { name: 'Mailboxes', role: 'Operacions i suport', kind: 'work' },
        { name: 'El teu equip?', role: 'Per descobrir', kind: 'next' },
      ],
      kinds: { study: 'Formació', work: 'Feina', next: 'Properament' },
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
      text: 'Busco una nova oportunitat com a desenvolupador o tècnic IT.',
      copied: '*Copiat!* Ara et toca a tu.',
      trick: 'Fes un truc',
      dress: 'Vesteix-me',
      hook: 'Baixar al riu (zona personal)',
    },
    river: {
      kicker: 'Zona personal',
      title: 'Coneix-me més',
      back: 'Tornar al portfolio',
      book: 'Quadern',
      bookTitle: 'Quadern de pesca',
      close: 'Tancar',
      fish: 'Peixos',
      treasure: 'Tresors',
      unknown: '???',
      count: 'Pescat: {n}',
      isNew: 'Nou!',
      keep: 'Al quadern',
      tension: 'Tensió',
      reset: 'Esborrar el quadern',
      resetSure: 'Segur? Prem una altra vegada',
      secretTitle: 'Dada secreta',
      secretLocked: 'Pesca tot el que hi ha al quadern per descobrir-la.',
      secret: 'Encara estic triant quina explicar-te… Torna aviat!',
      complete: 'Quadern complet!',
      hint: 'Diuen que viu al més fondo del riu…',
      help: "Fes clic a l'aigua per llançar. Quan s'enfonsi el suro, torna a fer clic. Mantén premut per recollir i deixa anar si estira fort. Amb el teclat: Espai.",
      lines: {
        hello: "Has arribat al meu *riu*! Fes clic a l'aigua i llanço.",
        wait: "Ara, *paciència*… Quan s'enfonsi el suro, clic!",
        reel: '*Mantén premut* per recollir. Si estira fort, *deixa anar*.',
        early: "Massa aviat! Espera que *s'enfonsi*.",
        missed: "S'ha escapat… Cal ser *ràpid*.",
        snap: "S'ha trencat el fil! Quan estiri fort, *deixa anar*.",
        escaped: "Se n'ha anat… Cal *recollir* sense parar.",
        complete: "Quadern complet! T'has guanyat una *dada secreta*.",
      },
      catches: {
        carp: { name: 'Carpa', text: "Grossa, tranquil·la i molt desconfiada: s'ho pensa molt abans de picar. La pesca és la meva gran afició, i la carpa, una clàssica del riu.", say: 'Una *carpa*! La clàssica del riu.' },
        barbel: { name: 'Barb', text: 'Viu enganxat al fons i busca menjar amb els seus quatre bigotets. Li encanta el corrent i estira amb ganes.', say: "Un *barb*! Fixa't en els bigotis." },
        trout: { name: 'Truita', text: "Ràpida i nerviosa, d'aigua freda i neta. Fa estrebades curtes i seguides: cal tenir reflexos.", say: 'Una *truita*! Rapidíssima.' },
        bass: { name: 'Black bass', text: 'Boca enorme i molt de caràcter: ataca tot el que es mou. Quan estira, estira de debò.', say: 'Un *black bass*! Quin caràcter.' },
        pike: { name: 'Lluç de riu', text: "El depredador del riu: allargat, amb morro d'ànec i la boca plena de dents. Espera amagat i ataca per sorpresa.", say: 'Un *lluç de riu*! Mira quines dents.' },
        crayfish: { name: 'Cranc de riu', text: 'No és un peix, però viu al riu i pessiga amb ganes. Sembla una llagosta en miniatura.', say: 'Un *cranc de riu*! Compte amb les pinces.' },
        wels: { name: 'Silur', text: 'El meu peix preferit: enorme, bigotut i amb cara de bona persona. A més és un peix gat, així que també compta com a gat.', say: 'Un *silur*! El meu peix *preferit*!' },
        tire: { name: "La roda d'en Junkrat", text: "L'Overwatch és un dels meus jocs preferits i en Junkrat, el personatge amb qui més he jugat. Aquesta és la seva habilitat definitiva: una roda carregada d'explosius.", say: "La *roda* d'en Junkrat! El meu main a l'*Overwatch*." },
        pickaxe: { name: 'Pic de blocs', text: 'Fet de cubs, com tot al Minecraft: un altre dels meus videojocs preferits.', say: 'Un *pic* de cubs! Fa olor de *Minecraft*.' },
        brimstone: { name: 'Brimstone', text: 'Un dels millors objectes de The Binding of Isaac: canvia les teves llàgrimes per un raig enorme. Un altre dels meus videojocs preferits.', say: "*Brimstone*! Si et surt a l'*Isaac*, ja has guanyat." },
        mask: { name: 'Màscara de pedra', text: "Antiga, esquerdada i amb molt mala cara… ゴゴゴゴ. És de JoJo's Bizarre Adventure, un dels meus animes preferits. La meva part preferida: la 4, Diamond is Unbreakable.", say: "*ゴゴゴゴ*… La *màscara de pedra*! Molt *JoJo's*." },
        whistle: { name: 'Xiulet', text: "Un xiulet d'explorador, per baixar a l'abisme i tornar per explicar-ho. Made in Abyss és un altre dels meus animes preferits.", say: 'Un *xiulet*! Com a *Made in Abyss*.' },
        hourglass: { name: 'Rellotge de sorra', text: 'Si alguna cosa surt malament, li dones la volta i a començar de nou. Com a Re:Zero, un altre dels meus animes preferits.', say: 'Un *rellotge de sorra*! A començar de nou, com a *Re:Zero*.' },
        yarn: { name: 'Cabdell de llana', text: "M'encanten els gats. Si li falta un tros, no he estat jo.", say: "Un *cabdell*! Per als *gats*, que m'encanten." },
        cheese: { name: 'Formatge', text: 'Per a les rates, que em cauen genial: llestes, curioses i molt més netes del que diuen.', say: "Formatge! Per a les *rates*, que també m'encanten." },
        boot: { name: 'Bota vella', text: 'El trofeu més clàssic de la pesca. No serveix per a res, però fa molta il·lusió.', say: 'Una *bota vella*… Tot un *clàssic* de la pesca!' },
      },
    },
    notfound: {
      title: 'Pàgina no trobada',
      home: "Tornar a l'inici",
      lost: "Aquí no hi ha res… i a sobre *se m'ha volat la roba*. Me la llances?",
      thanks: "*Gràcies!* Ara sí. L'inici és per aquí.",
      sneeze: '*Atxim!* …Ai, *la meva roba*! Me la tornes a llançar?',
    },
    guide: {
      top: ["Hola, sóc l'*Alex*. Baixa amb la roda i t'ho explico tot."],
      about: [],
      experience: ['Et reparteixo les meves *cartes de presentació*: una per etapa.', 'La primera: el *grau mitjà de sistemes i xarxes*.', 'A *CPU Informàtica Nord* reparava equips i atenia clients.', "Després, el *grau superior de DAM*: aquí em vaig enganxar a programar.", 'A *SetDevelopers*, full stack amb *.NET*, *Node.js* i *Kafka*.', 'I a *Mailboxes*, operacions i suport (impremta digital inclosa).', 'I la següent carta? La del *teu equip*, si em fas un lloc.'],
      console: ['El meu següent projecte: *el projecte final de DAM*.', 'Una *consola de videojocs* muntada des de zero.', 'El joc amb *Godot* i el sistema sobre una *Raspberry Pi*…', '…i fins i tot una web per comprar-la i vendre-la.', "El botó de dalt et portarà al codi *quan sigui a GitHub*."],
      fishing: ['I això és el que estic *cuinant ara*.', 'Una app per apuntar *captures*, *spots* i sessions de pesca.', 'Web i mòbil, amb una part social per compartir el que has pescat.', 'Sí, barrejo les meves dues aficions. *Es nota?*'],
      stack: ['Aquestes són *les meves eines*.', 'I a sota, el que he estudiat i els idiomes que parlo.'],
      contact: ["Fins aquí el recorregut.", "Si t'agrada el que faig, *escriu-me* i en parlem."],
    },
    guideBack: 'Ei, *has tornat*. Repetim el recorregut?',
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
      ogAlt: 'Alex Correa, full stack developer: “I build apps from end to end.”, next to a waving dotted mascot.',
    },
    hero: {
      role: 'Full Stack Developer',
      title: 'I build apps from end to end.',
      cta: "Let's talk",
    },
    about: {
      title: 'About me',
      paragraph:
        "I'm a full stack developer based in Barcelona, working on both the backend and the frontend. I build fast, accessible websites and apps designed for *the people who use them*, and I make sure everything fits together: the code inside, the design outside and every detail in between.",
    },
    path: {
      title: 'Career path',
      stops: [
        { name: 'SMR diploma', role: 'Systems & networks', kind: 'study' },
        { name: 'CPU Informàtica Nord', role: 'IT support', kind: 'work' },
        { name: 'DAM higher diploma', role: 'App development', kind: 'study' },
        { name: 'SetDevelopers', role: 'Full stack', kind: 'work' },
        { name: 'Mailboxes', role: 'Operations & support', kind: 'work' },
        { name: 'Your team?', role: 'Yet to be revealed', kind: 'next' },
      ],
      kinds: { study: 'Education', work: 'Work', next: 'Coming soon' },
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
      text: "I'm looking for a new opportunity as a developer or IT technician.",
      copied: '*Copied!* Your move now.',
      trick: 'Do a trick',
      dress: 'Dress me up',
      hook: 'Go down to the river (personal zone)',
    },
    river: {
      kicker: 'Personal zone',
      title: 'Get to know me',
      back: 'Back to the portfolio',
      book: 'Journal',
      bookTitle: 'Fishing journal',
      close: 'Close',
      fish: 'Fish',
      treasure: 'Treasures',
      unknown: '???',
      count: 'Caught: {n}',
      isNew: 'New!',
      keep: 'To the journal',
      tension: 'Tension',
      reset: 'Clear the journal',
      resetSure: 'Sure? Press again',
      secretTitle: 'Secret fact',
      secretLocked: 'Catch everything in the journal to unlock it.',
      secret: "I'm still choosing which one to tell you… Come back soon!",
      complete: 'Journal complete!',
      hint: 'They say it lives in the deepest part of the river…',
      help: 'Click the water to cast. When the float sinks, click again. Hold to reel in, and let go when it pulls hard. Keyboard: Space.',
      lines: {
        hello: "You made it to my *river*! Click the water and I'll cast.",
        wait: 'Now, *patience*… When the float sinks, click!',
        reel: '*Hold* to reel in. If it pulls hard, *let go*.',
        early: 'Too soon! Wait for it to *sink*.',
        missed: 'It got away… You have to be *quick*.',
        snap: 'The line snapped! When it pulls hard, *let go*.',
        escaped: "It's gone… Keep *reeling* it in.",
        complete: "Journal complete! You've earned a *secret fact*.",
      },
      catches: {
        carp: { name: 'Carp', text: 'Big, calm and very wary: it thinks twice before biting. Fishing is my big hobby, and the carp is a river classic.', say: 'A *carp*! A river classic.' },
        barbel: { name: 'Barbel', text: 'Lives close to the bottom and looks for food with its four little whiskers. It loves the current and pulls hard.', say: 'A *barbel*! Check out the whiskers.' },
        trout: { name: 'Trout', text: 'Fast and jumpy, from cold, clean water. Short, quick tugs: you need good reflexes.', say: 'A *trout*! So fast.' },
        bass: { name: 'Black bass', text: 'Huge mouth and a big temper: it attacks anything that moves. When it pulls, it really pulls.', say: 'A *black bass*! What a temper.' },
        pike: { name: 'Pike', text: "The river's predator: long, with a duck-bill snout and a mouth full of teeth. It waits in hiding and strikes by surprise.", say: 'A *pike*! Look at those teeth.' },
        crayfish: { name: 'Crayfish', text: "It's not a fish, but it lives in the river and pinches hard. It looks like a tiny lobster.", say: 'A *crayfish*! Watch out for the claws.' },
        wels: { name: 'Wels catfish', text: "My favourite fish: huge, whiskery and with a friendly face. It's also a catfish, so it counts as a cat too.", say: 'A *wels catfish*! My *favourite* fish!' },
        tire: { name: 'RIP-Tire', text: "Overwatch is one of my favourite games and Junkrat is the hero I've played the most. This is his ultimate: a rolling tyre packed with explosives.", say: "The *RIP-Tire*! Junkrat is my *Overwatch* main." },
        pickaxe: { name: 'Block pickaxe', text: 'Made of cubes, like everything in Minecraft: another of my favourite video games.', say: 'A blocky *pickaxe*! Smells like *Minecraft*.' },
        brimstone: { name: 'Brimstone', text: 'One of the best items in The Binding of Isaac: it turns your tears into a huge beam. Another of my favourite video games.', say: "*Brimstone*! Get it in *Isaac* and you've already won." },
        mask: { name: 'Stone Mask', text: "Ancient, cracked and very grumpy-looking… ゴゴゴゴ. It's from JoJo's Bizarre Adventure, one of my favourite anime. My favourite part: Part 4, Diamond is Unbreakable.", say: "*ゴゴゴゴ*… The *Stone Mask*! Very *JoJo's*." },
        whistle: { name: 'Whistle', text: "An explorer's whistle, to go down into the abyss and live to tell the tale. Made in Abyss is another of my favourite anime.", say: 'A *whistle*! Like in *Made in Abyss*.' },
        hourglass: { name: 'Hourglass', text: 'If something goes wrong, flip it over and start again. Like in Re:Zero, another of my favourite anime.', say: 'An *hourglass*! Start over, like in *Re:Zero*.' },
        yarn: { name: 'Ball of yarn', text: "I love cats. If a piece is missing, it wasn't me.", say: 'A *ball of yarn*! For the *cats*, I love them.' },
        cheese: { name: 'Cheese', text: 'For the rats, which I think are great: smart, curious and much cleaner than people say.', say: 'Cheese! For the *rats*, I love them too.' },
        boot: { name: 'Old boot', text: 'The most classic fishing trophy. Totally useless, but so exciting.', say: 'An *old boot*… A fishing *classic*!' },
      },
    },
    notfound: {
      title: 'Page not found',
      home: 'Back to the start',
      lost: 'Nothing here… and *my clothes went flying*. Can you throw them back?',
      thanks: '*Thanks!* Much better. The way back is over here.',
      sneeze: '*Atchoo!* …Oh no, *my clothes*! Throw them back?',
    },
    guide: {
      top: ["Hi, I'm *Alex*. Scroll down and I'll tell you everything."],
      about: [],
      experience: ["Let me deal you my *calling cards*: one for each step.", 'The first one: a *diploma in systems and networks*.', 'At *CPU Informàtica Nord* I repaired computers and helped customers.', "Then the *DAM higher diploma*: that's where I got hooked on coding.", 'At *SetDevelopers*, full stack with *.NET*, *Node.js* and *Kafka*.', 'And at *Mailboxes*, operations and support (digital print shop included).', "And the next card? *Your team's*, if you'll have me."],
      console: ['My next project: *my final degree project*.', 'A *video game console* built from scratch.', 'The game in *Godot*, the system on a *Raspberry Pi*…', '…and even a website to buy and sell it.', "The button up there will take you to the code *once it's on GitHub*."],
      fishing: ["And this is what I'm *cooking right now*.", 'An app to log *catches*, *spots* and fishing sessions.', 'Web and mobile, with a social side to share your catch.', "Yes, I'm mixing my two hobbies. *Can you tell?*"],
      stack: ['These are *my tools*.', 'And below, what I studied and the languages I speak.'],
      contact: ["That's the end of the tour.", "If you like what I do, *drop me a line* and let's talk."],
    },
    guideBack: "Oh, *you're back*. Fancy the tour again?",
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

// Convierte "texto con *resaltado*" en trozos [{ text, hl }]
export function highlight(s: string) {
  return s.split('*').map((text, i) => ({ text, hl: i % 2 === 1 })).filter((p) => p.text);
}
