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
import type { CatchId, Level } from '../components/river/catalog';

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

/** El laguito (/{idioma}/lago/, la zona personal; se llega con el corcho escondido del contacto): el minijuego de pesca
 *  (la mano de la mascota con su caña) y su cuaderno (un bestiario de lo que sacas, que se guarda en este navegador). La
 *  parte personal de Alex: sus videojuegos, animes y animales favoritos y la pesca, contados por lo que va saliendo del
 *  agua.
 *  · book = el botón del cuaderno · count = las veces que lo has pescado ({n}) · keep = el botón tras pescar algo nuevo
 *  · secret = el dato gracioso de Alex que sale al completarlo (PROVISIONAL: falta que Alex lo elija) · hint = la pista
 *    del siluro mientras no lo tienes (solo pica en lo más hondo) · help = para lectores de pantalla (cómo se juega)
 *  · title = el título de la pestaña (en la página no se ve: Alex quitó "Zona personal" y "Conóceme más")
 *  · levels = la dificultad de cada cosa (en el cuaderno) · notYet = en el cuaderno, lo que aún no has pescado · spin =
 *    el visor 3D del cuaderno se puede girar arrastrando
 *  · lines = lo que dice Alex (el bocadillo de abajo): hello = al llegar · wait = tras el primer lanzamiento · early =
 *    clic mientras aún lo mordisqueaba · late = no has hecho clic a tiempo (se ha llevado el cebo) · scared = has movido
 *    el corcho y se ha asustado · spooked = el corcho le ha caído encima · big = se acerca una sombra grande (lo
 *    difícil) · shiny = la pista de los tesoros (brillan en el fondo) · complete = al completar el cuaderno
 *  · catches = una ficha por cada cosa (river/catalog.ts): name, text (la ficha del cuaderno) y say (lo que dice Alex
 *    la primera vez que lo pesca) */
type River = {
  title: string; back: string; book: string; bookTitle: string; close: string;
  fish: string; treasure: string; kinds: { fish: string; treasure: string }; unknown: string; count: string; isNew: string; keep: string;
  levels: Record<Level, string>; notYet: string; spin: string;
  reset: string; resetSure: string; secretTitle: string; secretLocked: string; secret: string; complete: string; hint: string; help: string;
  lines: { hello: string; wait: string; early: string; late: string; scared: string; spooked: string; big: string; shiny: string; complete: string };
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
  contact: { title: string; text: string; copied: string; trick: string; dress: string; hook: string }; // trick = un truco al azar · dress = lleva a la 404 (easter egg) · hook = el corcho escondido (lleva al laguito)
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
      hook: 'Bajar al laguito (zona personal)',
    },
    river: {
      title: 'Conóceme más',
      back: 'Volver al portfolio',
      book: 'Cuaderno',
      bookTitle: 'Cuaderno de pesca',
      close: 'Cerrar',
      fish: 'Peces',
      treasure: 'Tesoros',
      kinds: { fish: 'Pez', treasure: 'Tesoro' },
      unknown: '???',
      count: 'Pescado: {n}',
      isNew: '¡Nuevo!',
      keep: 'Al cuaderno',
      levels: { easy: 'Fácil', normal: 'Normal', hard: 'Difícil' },
      notYet: 'Todavía no lo has pescado.',
      spin: 'Arrástralo para girarlo',
      reset: 'Borrar el cuaderno',
      resetSure: '¿Seguro? Pulsa otra vez',
      secretTitle: 'Dato secreto',
      secretLocked: 'Pesca todo lo del cuaderno para descubrirlo.',
      secret: 'Todavía estoy eligiendo cuál contarte… ¡Vuelve pronto!',
      complete: '¡Cuaderno completo!',
      hint: 'Dicen que en lo más hondo del laguito vive algo enorme…',
      help: 'Mueve la mano por encima del laguito y haz clic en el agua: la caña baja y el corcho cae. Déjalo quieto: los peces se acercan y lo mordisquean unas cuantas veces. Cuando el corcho se hunda del todo, haz clic enseguida. Los tesoros brillan en el fondo: deja el corcho justo encima. Con el teclado: Espacio.',
      lines: {
        hello: '¡Has llegado a mi *laguito*! Te presto mi mano y mi caña: apunta al agua y haz clic.',
        wait: 'Ahora, *paciencia*: no muevas el corcho. Cuando se hunda del todo, ¡clic!',
        early: '¡Muy pronto! Solo lo estaba *mordisqueando*.',
        late: 'Tarde… Se ha llevado *el cebo*.',
        scared: '¡Lo has *asustado*! Con el corcho quieto, pican más.',
        spooked: 'Si el corcho les cae *encima*, se asustan. Mejor un poco *por delante*.',
        big: 'Esa sombra es *enorme*… Los grandes se lo piensan más.',
        shiny: '¿Ves algo que *brilla* en el fondo? Deja el corcho *justo encima*.',
        complete: '¡Cuaderno completo! Te has ganado un *dato secreto*.',
      },
      catches: {
        swordfish: { name: 'Pez espada', text: 'El espadachín del mar: nada a casi 100 km/h y la espada no la lleva de adorno. De lo más difícil de sacar.', say: '¡Un *pez espada*! En guardia.' },
        hammerhead: { name: 'Tiburón martillo', text: 'Con los ojos en las puntas del martillo lo ve casi todo a su alrededor. Tranquilo: solo venía a por el cebo… aunque embiste con ganas.', say: '¡Un *tiburón martillo*! Que no cunda el pánico.' },
        puffer: { name: 'Pez globo', text: 'Cuando se asusta, se hincha como un balón lleno de pinchos. Muy mono… pero mejor no comérselo.', say: '¡Un *pez globo*! No lo asustes, que se hincha.' },
        angler: { name: 'Rape abisal', text: 'Vive a oscuras en el fondo y pesca con su propia lucecita colgando de la frente. Un pescador como yo, pero con linterna.', say: '¡Un *rape abisal*! Pesca con linterna, como yo… casi.' },
        ray: { name: 'Raya', text: 'Plana como una alfombra y escondida en la arena del fondo. Tiene pinchitos en el lomo: por eso la llaman raya de clavos.', say: '¡Una *raya*! Parece que vuela bajo el agua.' },
        octopus: { name: 'Pulpo', text: 'Ocho brazos, tres corazones y mucha maña: es capaz de abrir un bote. No es un pez, pero también pica.', say: '¡Un *pulpo*! Ocho brazos para un solo anzuelo.' },
        crab: { name: 'Cangrejo', text: 'Vive entre las rocas de la orilla y camina de lado. No es un pez, pero se agarra al cebo con las pinzas y no lo suelta.', say: '¡Un *cangrejo*! Cuidado con las pinzas.' },
        wels: { name: 'Siluro', text: 'Mi pez favorito: enorme, bigotudo y con cara de buena gente. Vive en lo más hondo y casi nunca se deja ver. Además es un pez gato, así que también cuenta como gato.', say: '¡Un *siluro*! ¡Mi pez *favorito*!' },
        tire: { name: 'La rueda de Junkrat', text: 'Overwatch es uno de mis juegos favoritos y Junkrat, el personaje con el que más he jugado. Esta es su habilidad definitiva: una rueda cargada de explosivos.', say: '¡La *rueda* de Junkrat! Mi main en *Overwatch*.' },
        pickaxe: { name: 'Pico de bloques', text: 'Hecho de cubos, como todo en Minecraft: otro de mis videojuegos favoritos.', say: '¡Un *pico* de cubos! Huele a *Minecraft*.' },
        d6: { name: 'El D6', text: 'Uno de los objetos más famosos de The Binding of Isaac: lo tiras y cambia lo que tienes delante por otra cosa al azar. Otro de mis videojuegos favoritos.', say: '¡El *D6*! A tirar y a ver qué sale. Muy *Isaac*.' },
        mask: { name: 'Máscara de piedra', text: "Antigua, agrietada y con muy mala cara… ゴゴゴゴ. Es de JoJo's Bizarre Adventure, uno de mis animes favoritos. Mi parte preferida: la 4, Diamond is Unbreakable.", say: "*ゴゴゴゴ*… ¡La *máscara de piedra*! Muy *JoJo's*." },
        whistle: { name: 'Silbato', text: 'Un silbato de explorador, para bajar al abismo y volver para contarlo. Made in Abyss es otro de mis animes favoritos.', say: '¡Un *silbato*! Como en *Made in Abyss*.' },
        hourglass: { name: 'Reloj de arena', text: 'Si algo sale mal, le das la vuelta y vuelta a empezar. Como en Re:Zero, otro de mis animes favoritos.', say: '¡Un *reloj de arena*! Vuelta a empezar, como en *Re:Zero*.' },
        yarn: { name: 'Ovillo de lana', text: 'Me encantan los gatos. Si le falta un trozo, yo no he sido.', say: '¡Un *ovillo*! Para los *gatos*, que me encantan.' },
        venom: { name: 'Veneno de Twitch', text: 'Un frasco del veneno de Twitch, la rata de League of Legends. Dos por uno: me encanta el LoL y me encantan las ratas, que me parecen adorables (y mucho más listas de lo que dicen).', say: '¡El *veneno* de Twitch! Ratas y *LoL*: un dos por uno.' },
        boot: { name: 'Bota vieja', text: 'El premio más clásico de la pesca. No sirve para nada, pero hace mucha ilusión.', say: 'Una *bota vieja*… ¡Todo un *clásico* de la pesca!' },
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
      hook: "Baixar a l'estany (zona personal)",
    },
    river: {
      title: 'Coneix-me més',
      back: 'Tornar al portfolio',
      book: 'Quadern',
      bookTitle: 'Quadern de pesca',
      close: 'Tancar',
      fish: 'Peixos',
      treasure: 'Tresors',
      kinds: { fish: 'Peix', treasure: 'Tresor' },
      unknown: '???',
      count: 'Pescat: {n}',
      isNew: 'Nou!',
      keep: 'Al quadern',
      levels: { easy: 'Fàcil', normal: 'Normal', hard: 'Difícil' },
      notYet: "Encara no l'has pescat.",
      spin: 'Arrossega per girar-lo',
      reset: 'Esborrar el quadern',
      resetSure: 'Segur? Prem una altra vegada',
      secretTitle: 'Dada secreta',
      secretLocked: 'Pesca tot el que hi ha al quadern per descobrir-la.',
      secret: 'Encara estic triant quina explicar-te… Torna aviat!',
      complete: 'Quadern complet!',
      hint: "Diuen que al més fons de l'estany hi viu alguna cosa enorme…",
      help: "Mou la mà per sobre de l'estany i fes clic a l'aigua: la canya baixa i el suro cau. Deixa'l quiet: els peixos s'hi acosten i el mosseguen unes quantes vegades. Quan el suro s'enfonsi del tot, fes clic de seguida. Els tresors brillen al fons: deixa el suro just a sobre. Amb el teclat: Espai.",
      lines: {
        hello: "Has arribat al meu *estany*! Et deixo la meva mà i la meva canya: apunta a l'aigua i fes clic.",
        wait: "Ara, *paciència*: no moguis el suro. Quan s'enfonsi del tot, clic!",
        early: "Massa aviat! Només l'estava *tastant*.",
        late: "Tard… S'ha endut *l'esquer*.",
        scared: "L'has *espantat*! Amb el suro quiet, piquen més.",
        spooked: "Si el suro els cau *a sobre*, s'espanten. Millor una mica *per davant*.",
        big: "Aquesta ombra és *enorme*… Els grossos s'ho pensen més.",
        shiny: 'Veus alguna cosa que *brilla* al fons? Deixa el suro *just a sobre*.',
        complete: "Quadern complet! T'has guanyat una *dada secreta*.",
      },
      catches: {
        swordfish: { name: 'Peix espasa', text: "L'espadatxí del mar: neda a gairebé 100 km/h i l'espasa no la porta de decoració. Dels més difícils de treure.", say: 'Un *peix espasa*! En guàrdia.' },
        hammerhead: { name: 'Tauró martell', text: "Amb els ulls a les puntes del martell ho veu gairebé tot al seu voltant. Tranquil: només venia per l'esquer… tot i que envesteix amb ganes.", say: 'Un *tauró martell*! Que no cundeixi el pànic.' },
        puffer: { name: 'Peix globus', text: "Quan s'espanta, s'infla com una pilota plena de punxes. Molt bonic… però millor no menjar-se'l.", say: "Un *peix globus*! No l'espantis, que s'infla." },
        angler: { name: 'Rap abissal', text: 'Viu a les fosques al fons i pesca amb el seu propi llumet penjant del front. Un pescador com jo, però amb llanterna.', say: 'Un *rap abissal*! Pesca amb llanterna, com jo… gairebé.' },
        ray: { name: 'Rajada', text: 'Plana com una catifa i amagada a la sorra del fons. Té punxetes al llom: per això en diuen rajada de claus.', say: "Una *rajada*! Sembla que voli sota l'aigua." },
        octopus: { name: 'Pop', text: "Vuit braços, tres cors i molta traça: és capaç d'obrir un pot. No és un peix, però també pica.", say: 'Un *pop*! Vuit braços per a un sol ham.' },
        crab: { name: 'Cranc', text: "Viu entre les roques de la vora i camina de costat. No és un peix, però s'agafa a l'esquer amb les pinces i no el deixa anar.", say: 'Un *cranc*! Compte amb les pinces.' },
        wels: { name: 'Silur', text: 'El meu peix preferit: enorme, bigotut i amb cara de bona persona. Viu al més fons i gairebé mai es deixa veure. A més és un peix gat, així que també compta com a gat.', say: 'Un *silur*! El meu peix *preferit*!' },
        tire: { name: "La roda d'en Junkrat", text: "L'Overwatch és un dels meus jocs preferits i en Junkrat, el personatge amb qui més he jugat. Aquesta és la seva habilitat definitiva: una roda carregada d'explosius.", say: "La *roda* d'en Junkrat! El meu main a l'*Overwatch*." },
        pickaxe: { name: 'Pic de blocs', text: 'Fet de cubs, com tot al Minecraft: un altre dels meus videojocs preferits.', say: 'Un *pic* de cubs! Fa olor de *Minecraft*.' },
        d6: { name: 'El D6', text: "Un dels objectes més famosos de The Binding of Isaac: el llences i canvia el que tens davant per una altra cosa a l'atzar. Un altre dels meus videojocs preferits.", say: 'El *D6*! A llençar i a veure què surt. Molt *Isaac*.' },
        mask: { name: 'Màscara de pedra', text: "Antiga, esquerdada i amb molt mala cara… ゴゴゴゴ. És de JoJo's Bizarre Adventure, un dels meus animes preferits. La meva part preferida: la 4, Diamond is Unbreakable.", say: "*ゴゴゴゴ*… La *màscara de pedra*! Molt *JoJo's*." },
        whistle: { name: 'Xiulet', text: "Un xiulet d'explorador, per baixar a l'abisme i tornar per explicar-ho. Made in Abyss és un altre dels meus animes preferits.", say: 'Un *xiulet*! Com a *Made in Abyss*.' },
        hourglass: { name: 'Rellotge de sorra', text: 'Si alguna cosa surt malament, li dones la volta i a començar de nou. Com a Re:Zero, un altre dels meus animes preferits.', say: 'Un *rellotge de sorra*! A començar de nou, com a *Re:Zero*.' },
        yarn: { name: 'Cabdell de llana', text: "M'encanten els gats. Si li falta un tros, no he estat jo.", say: "Un *cabdell*! Per als *gats*, que m'encanten." },
        venom: { name: "Verí d'en Twitch", text: "Un flascó del verí d'en Twitch, la rata del League of Legends. Dos per un: m'encanta el LoL i m'encanten les rates, que em semblen adorables (i molt més llestes del que diuen).", say: "El *verí* d'en Twitch! Rates i *LoL*: un dos per un." },
        boot: { name: 'Bota vella', text: 'El premi més clàssic de la pesca. No serveix per a res, però fa molta il·lusió.', say: 'Una *bota vella*… Tot un *clàssic* de la pesca!' },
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
      hook: 'Go down to the pond (personal zone)',
    },
    river: {
      title: 'Get to know me',
      back: 'Back to the portfolio',
      book: 'Journal',
      bookTitle: 'Fishing journal',
      close: 'Close',
      fish: 'Fish',
      treasure: 'Treasures',
      kinds: { fish: 'Fish', treasure: 'Treasure' },
      unknown: '???',
      count: 'Caught: {n}',
      isNew: 'New!',
      keep: 'To the journal',
      levels: { easy: 'Easy', normal: 'Normal', hard: 'Hard' },
      notYet: "You haven't caught it yet.",
      spin: 'Drag to spin it',
      reset: 'Clear the journal',
      resetSure: 'Sure? Press again',
      secretTitle: 'Secret fact',
      secretLocked: 'Catch everything in the journal to unlock it.',
      secret: "I'm still choosing which one to tell you… Come back soon!",
      complete: 'Journal complete!',
      hint: 'They say something huge lives in the deepest part of the pond…',
      help: 'Move the hand over the pond and click the water: the rod dips and the float drops. Keep it still: fish come over and nibble it a few times. When the float sinks all the way, click right away. Treasures shine on the bottom: leave the float right on top. Keyboard: Space.',
      lines: {
        hello: "You made it to my *pond*! I'll lend you my hand and my rod: aim at the water and click.",
        wait: "Now, *patience*: don't move the float. When it sinks all the way, click!",
        early: 'Too soon! It was only *nibbling*.',
        late: 'Too late… It made off with *the bait*.',
        scared: 'You *scared* it off! Keep the float still and they bite more.',
        spooked: 'Drop the float *right on* them and they panic. Try a little *in front*.',
        big: 'That shadow is *huge*… The big ones take their time.',
        shiny: 'See something *shining* on the bottom? Leave the float *right on top*.',
        complete: "Journal complete! You've earned a *secret fact*.",
      },
      catches: {
        swordfish: { name: 'Swordfish', text: "The swordsman of the sea: it swims at almost 100 km/h and the sword isn't just for show. One of the hardest to land.", say: 'A *swordfish*! En garde.' },
        hammerhead: { name: 'Hammerhead shark', text: 'With its eyes on the tips of the hammer, it sees almost everything around it. Relax: it only came for the bait… though it rams hard.', say: "A *hammerhead*! Don't panic." },
        puffer: { name: 'Pufferfish', text: 'When it gets scared, it puffs up like a spiky ball. Very cute… but better not to eat it.', say: "A *pufferfish*! Don't scare it, it'll puff up." },
        angler: { name: 'Anglerfish', text: 'It lives in the dark depths and fishes with its own little light dangling from its forehead. An angler like me, but with a torch.', say: 'An *anglerfish*! It fishes with a torch, like me… almost.' },
        ray: { name: 'Thornback ray', text: 'Flat as a rug and hidden in the sand on the bottom. It has little thorns on its back: hence the name.', say: "A *ray*! It looks like it's flying underwater." },
        octopus: { name: 'Octopus', text: "Eight arms, three hearts and plenty of skill: it can open a jar. It's not a fish, but it bites too.", say: 'An *octopus*! Eight arms for a single hook.' },
        crab: { name: 'Crab', text: "It lives among the rocks on the shore and walks sideways. It's not a fish, but it grabs the bait with its claws and won't let go.", say: 'A *crab*! Watch out for the claws.' },
        wels: { name: 'Wels catfish', text: "My favourite fish: huge, whiskery and with a friendly face. It lives in the deepest part and hardly ever shows itself. It's also a catfish, so it counts as a cat too.", say: 'A *wels catfish*! My *favourite* fish!' },
        tire: { name: 'RIP-Tire', text: "Overwatch is one of my favourite games and Junkrat is the hero I've played the most. This is his ultimate: a rolling tyre packed with explosives.", say: "The *RIP-Tire*! Junkrat is my *Overwatch* main." },
        pickaxe: { name: 'Block pickaxe', text: 'Made of cubes, like everything in Minecraft: another of my favourite video games.', say: 'A blocky *pickaxe*! Smells like *Minecraft*.' },
        d6: { name: 'The D6', text: "One of the most famous items in The Binding of Isaac: roll it and whatever's in front of you turns into something random. Another of my favourite video games.", say: 'The *D6*! Roll it and see what you get. Pure *Isaac*.' },
        mask: { name: 'Stone Mask', text: "Ancient, cracked and very grumpy-looking… ゴゴゴゴ. It's from JoJo's Bizarre Adventure, one of my favourite anime. My favourite part: Part 4, Diamond is Unbreakable.", say: "*ゴゴゴゴ*… The *Stone Mask*! Very *JoJo's*." },
        whistle: { name: 'Whistle', text: "An explorer's whistle, to go down into the abyss and live to tell the tale. Made in Abyss is another of my favourite anime.", say: 'A *whistle*! Like in *Made in Abyss*.' },
        hourglass: { name: 'Hourglass', text: 'If something goes wrong, flip it over and start again. Like in Re:Zero, another of my favourite anime.', say: 'An *hourglass*! Start over, like in *Re:Zero*.' },
        yarn: { name: 'Ball of yarn', text: "I love cats. If a piece is missing, it wasn't me.", say: 'A *ball of yarn*! For the *cats*, I love them.' },
        venom: { name: "Twitch's venom", text: 'A flask of venom from Twitch, the rat from League of Legends. A two-for-one: I love LoL and I love rats, which I find adorable (and much smarter than people think).', say: "Twitch's *venom*! Rats and *LoL*: a two-for-one." },
        boot: { name: 'Old boot', text: 'The most classic fishing prize. Totally useless, but so exciting.', say: 'An *old boot*… A fishing *classic*!' },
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
