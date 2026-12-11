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
import type { CatchId, Home, Level } from '../components/river/catalog';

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
 *  (la mano de la mascota con su caña) y su pecera (antes, el bestiario: lo que sacas del agua, que se guarda en este
 *  navegador). La parte personal de Alex: sus videojuegos, animes y animales favoritos y la pesca, contados por lo que
 *  va saliendo del agua.
 *  · book = el botón de la pecera (arriba a la derecha) · bookTitle = su título · counter = el contador de capturas
 *    (arriba a la izquierda: lo que has sacado del agua, en total) · isNew = en el cartel de lo que sacas, si es nuevo ·
 *    empty = la pecera, aún vacía · pick = debajo de la pecera: cómo se ve una ficha · entry = "Nº" de cada ficha
 *    · prev / next = pasar de ficha · stats = las etiquetas de los datos de la ficha · homes = por dónde anda cada uno ·
 *    crowns = los récords (gigante / miniatura, como las coronas de Monster Hunter) · record = un récord nuevo · cm = lo
 *    que mide ({n})
 *  · secret = el dato gracioso de Alex que sale al completarlo (PROVISIONAL: falta que Alex lo elija) · hint = la pista
 *    del siluro mientras no lo tienes (solo pica en lo más hondo) · help = para lectores de pantalla (cómo se juega)
 *  · title = el título de la pestaña (en la página no se ve: Alex quitó "Zona personal" y "Conóceme más")
 *  · levels = la dificultad de cada cosa (en su ficha) · notYet = en su ficha, lo que aún no has pescado · spin = los
 *    tesoros de la ficha (en 3D) se pueden girar arrastrando
 *  · lines = lo que dice Alex (el bocadillo de abajo): hello = al llegar · wait = tras el primer lanzamiento · early =
 *    clic mientras aún lo mordisqueaba · late = no has hecho clic a tiempo (se ha llevado el cebo) · scared = has movido
 *    el corcho y se ha asustado · spooked = el corcho le ha caído encima · big = se acerca una sombra grande (lo
 *    difícil) · shiny = la pista de los tesoros (brillan en el fondo) · run = ha picado y sale corriendo con el corcho ·
 *    loose = ha corrido tanto que se ha soltado · complete = al completar la pecera
 *  · catches = una ficha por cada cosa (river/catalog.ts): name, text (su ficha de la pecera) y say (lo que dice Alex
 *    la primera vez que lo pesca) */
type River = {
  title: string; back: string; book: string; bookTitle: string; close: string; counter: string;
  kinds: { fish: string; treasure: string }; unknown: string; isNew: string; empty: string; pick: string;
  levels: Record<Level, string>; notYet: string; spin: string; entry: string; prev: string; next: string;
  stats: { home: string; size: string; record: string; count: string };
  homes: Record<Home, string>; crowns: { big: string; small: string }; record: string; cm: string;
  reset: string; resetSure: string; secretTitle: string; secretLocked: string; secret: string; complete: string; hint: string; help: string;
  lines: { hello: string; wait: string; early: string; late: string; scared: string; spooked: string; big: string; shiny: string; run: string; loose: string; complete: string };
  catches: Record<CatchId, { name: string; text: string; say: string }>;
};

type Dict = {
  // away = título de la pestaña cuando te vas a otra · ogAlt = descripción de la imagen al compartir (SocialMeta.astro)
  meta: { title: string; description: string; away: string; ogAlt: string };
  hero: { role: string; title: string; cta: string };
  about: { title: string; paragraph: string };
  // kinds = etiqueta de cada tipo de carta · deal = en qué frase de guide.experience (su índice) cae cada carta: así
  // una carta puede llevar varias frases cortas (Alex prefiere más bocadillos cortos que uno largo)
  path: { title: string; stops: Stop[]; kinds: Record<StopKind, string>; deal: number[] };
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
      ogAlt: 'Alex Correa, desarrollador full stack: «Desarrollo aplicaciones de principio a fin.», junto a su mascota de puntos saludando.',
    },
    hero: {
      role: 'Desarrollador Full Stack',
      title: 'Desarrollo aplicaciones de principio a fin.',
      cta: 'Hablemos',
    },
    about: {
      title: 'Sobre mí',
      paragraph:
        "Soy desarrollador full stack con residencia en Barcelona y formación en DAM. Construyo webs y aplicaciones rápidas y accesibles, y lo que más cuido es *la experiencia de quien las usa*: interfaces claras, fluidas y bien pensadas.",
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
      deal: [2, 3, 5, 7, 8, 9], // en qué frase de guide.experience cae cada carta
    },
    console: {
      title: 'Consola propia',
      text: 'Un videojuego desarrollado en Godot, un sistema operativo a medida sobre Raspberry Pi y una plataforma web de compraventa.',
      tags: ['Godot', 'Raspberry Pi', 'Linux', 'Web'],
    },
    fishing: {
      title: 'App de pesca',
      text: 'Aplicación web y móvil para registrar capturas, puntos de pesca y sesiones, con una vertiente social.',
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
      text: 'Busco una nueva oportunidad profesional como desarrollador o técnico IT.',
      copied: '*¡Copiado!* Quedo a la espera de tu mensaje.',
      trick: 'Haz un truco',
      dress: 'Vísteme',
      hook: 'Bajar al laguito (zona personal)',
    },
    river: {
      title: 'Conóceme más',
      back: 'Volver al portfolio',
      book: 'Pecera',
      bookTitle: 'Tu pecera',
      close: 'Cerrar',
      counter: 'Capturas',
      kinds: { fish: 'Pez', treasure: 'Tesoro' },
      unknown: '???',
      isNew: '¡Nuevo!',
      empty: 'Todavía está vacía: ¡ve a pescar!',
      pick: 'Haz clic en lo que nada (o en una casilla) para ver su ficha.',
      levels: { easy: 'Fácil', normal: 'Normal', hard: 'Difícil' },
      notYet: 'Todavía no lo has pescado.',
      spin: 'Arrástralo para girarlo',
      entry: 'Nº',
      prev: 'Anterior',
      next: 'Siguiente',
      stats: { home: 'Hábitat', size: 'Tamaño', record: 'Récord', count: 'Capturas' },
      homes: { shore: 'La orilla', open: 'En medio', deep: 'Lo más hondo' },
      crowns: { big: 'Gigante', small: 'Miniatura' },
      record: '¡Récord!',
      cm: '{n} cm',
      reset: 'Vaciar la pecera',
      resetSure: '¿Seguro? Pulsa otra vez',
      secretTitle: 'Dato secreto',
      secretLocked: 'Llena la pecera para descubrirlo.',
      secret: 'Todavía estoy eligiendo cuál contarte… ¡Vuelve pronto!',
      complete: '¡Pecera completa!',
      hint: 'Dicen que en lo más hondo del laguito vive algo enorme…',
      help: 'Mueve la mano por encima del laguito y haz clic en el agua: la caña baja y el corcho cae. Déjalo quieto: los peces se acercan y lo mordisquean unas cuantas veces. Cuando el corcho se hunda del todo, haz clic enseguida. Si sale corriendo con el corcho, haz clic rápido, antes de que se suelte. Los tesoros brillan en el fondo: deja el corcho justo encima. Con el teclado: Espacio.',
      lines: {
        hello: '¡Has llegado a mi *laguito*! Te presto mi mano y mi caña: apunta al agua y haz clic.',
        wait: 'Ahora, *paciencia*: no muevas el corcho. Cuando se hunda del todo, ¡clic!',
        early: '¡Muy pronto! Solo lo estaba *mordisqueando*.',
        late: 'Tarde… Se ha llevado *el cebo*.',
        scared: '¡Lo has *asustado*! Con el corcho quieto, pican más.',
        spooked: 'Si el corcho les cae *encima*, se asustan. Mejor un poco *por delante*.',
        big: 'Esa sombra es *enorme*… Los grandes se lo piensan más.',
        shiny: '¿Ves algo que *brilla* en el fondo? Deja el corcho *justo encima*.',
        run: '¡Sale *corriendo*! Clic, rápido, ¡antes de que se suelte!',
        loose: 'Se ha *soltado*… Tiraba con muchas ganas.',
        complete: '¡Pecera completa! Te has ganado un *dato secreto*.',
      },
      catches: {
        goldfish: { name: 'Carpín dorado', text: 'El pez de las ferias y de las peceras… y de los laguitos, cuando alguien lo suelta. Pequeño, naranja y siempre con hambre: el primero que suele picar.', say: '¡Un *carpín dorado*! Pequeñito, pero cuenta.' },
        perch: { name: 'Perca', text: 'Rayada como un tigre y con la aleta de arriba llena de pinchos: cógela con cuidado. Va en grupo y se lanza a por todo lo que se mueve.', say: '¡Una *perca*! Ojo con los pinchos.' },
        crayfish: { name: 'Cangrejo de río', text: 'Anda por el fondo, cerca de la orilla, y si se asusta sale disparado hacia atrás de un coletazo. No es un pez, pero el cebo no lo perdona.', say: '¡Un *cangrejo de río*! Hacia atrás y con las pinzas por delante.' },
        trout: { name: 'Trucha arcoíris', text: 'La de la franja rosa en el costado. Rápida y peleona: cuando pica, sale corriendo. Si se escapa, no es culpa tuya… del todo.', say: '¡Una *trucha arcoíris*! Qué colores.' },
        koi: { name: 'Carpa koi', text: 'Blanca con manchas rojas, como un cuadro. Sube a la superficie a boquear y nunca tiene prisa. Dicen que trae buena suerte.', say: '¡Una *carpa koi*! Esto da buena suerte.' },
        eel: { name: 'Anguila', text: 'Larga como una serpiente y escurridiza como ella sola: si te descuidas, se suelta. Se esconde por la orilla y sale de noche… o cuando le apetece.', say: '¡Una *anguila*! Que no se escurra.' },
        pike: { name: 'Lucio', text: 'El tiburón del laguito: espera quieto entre las plantas y ataca de golpe. Tiene la boca llena de dientes, así que mejor no meter la mano.', say: '¡Un *lucio*! El terror del laguito.' },
        sturgeon: { name: 'Esturión', text: 'Un fósil viviente: ya nadaba en tiempos de los dinosaurios. En vez de escamas tiene escudos de hueso, y busca la comida por el fondo con los bigotes.', say: '¡Un *esturión*! Más antiguo que los dinosaurios.' },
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
      top: ["Hola, soy *Alex*. Desplázate y te presento mi trabajo."],
      about: [], // sin bocadillos: el párrafo de la sección lo dice él
      // frases de 3 líneas como mucho y siempre enteras, sin cortarlas con "…" (pedido por Alex): dos de entrada y una o
      // dos por carta; cada carta cae con la frase que dice path.deal
      experience: ["Estas son mis *cartas de presentación*.", "Una por cada etapa de mi trayectoria.", "Comencé con el *grado medio en Sistemas y Redes*.", "Después trabajé en *CPU Informàtica Nord*.", "Allí me ocupé del *mantenimiento de equipos* y de la atención al cliente.", "Luego cursé el *grado superior de DAM*.", "Allí descubrí mi *vocación por el desarrollo*.", "En *SetDevelopers* trabajé como *full stack*, en backend y frontend.", "En *Mailboxes* gestioné operaciones, soporte e imprenta digital.", "Me gustaría que la siguiente carta fuera la de *tu equipo*."],
      console: ["Este es mi *proyecto final de DAM*.", "Una *consola de videojuegos* construida desde cero.", "Incluye un juego desarrollado en *Godot*.", "Y un sistema operativo a medida sobre *Raspberry Pi*.", "Además, cuenta con una *plataforma web* de compraventa.", "El código estará disponible *en GitHub* desde el botón de arriba."],
      fishing: ["Este es mi *proyecto actual*.", "Una aplicación para registrar *capturas*, *puntos de pesca* y sesiones.", "Funciona en *web* y *móvil*, con una parte social para compartir.", "Une *dos de mis pasiones*: el desarrollo y la pesca."],
      stack: ["Estas son las *tecnologías* con las que trabajo.", "Debajo, mi formación y los idiomas que domino."],
      contact: ["Aquí concluye el recorrido.", "Si mi perfil encaja con lo que buscas, *escríbeme* y lo hablamos."],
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
      title: 'Desenvolupo aplicacions de principi a fi.',
      cta: 'Parlem',
    },
    about: {
      title: 'Sobre mi',
      paragraph:
        "Soc desenvolupador full stack amb residència a Barcelona i formació en DAM. Construeixo webs i aplicacions ràpides i accessibles, i el que més cuido és *l'experiència de qui les fa servir*: interfícies clares, fluides i ben pensades.",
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
      deal: [2, 3, 5, 7, 8, 9], // en qué frase de guide.experience cae cada carta
    },
    console: {
      title: 'Consola pròpia',
      text: 'Un videojoc desenvolupat amb Godot, un sistema operatiu a mida sobre Raspberry Pi i una plataforma web de compravenda.',
      tags: ['Godot', 'Raspberry Pi', 'Linux', 'Web'],
    },
    fishing: {
      title: 'App de pesca',
      text: 'Aplicació web i mòbil per registrar captures, punts de pesca i sessions, amb una vessant social.',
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
      text: 'Busco una nova oportunitat professional com a desenvolupador o tècnic IT.',
      copied: '*Copiat!* Espero el teu missatge.',
      trick: 'Fes un truc',
      dress: 'Vesteix-me',
      hook: "Baixar a l'estany (zona personal)",
    },
    river: {
      title: 'Coneix-me més',
      back: 'Tornar al portfolio',
      book: 'Peixera',
      bookTitle: 'La teva peixera',
      close: 'Tancar',
      counter: 'Captures',
      kinds: { fish: 'Peix', treasure: 'Tresor' },
      unknown: '???',
      isNew: 'Nou!',
      empty: 'Encara és buida: vés a pescar!',
      pick: 'Fes clic en el que neda (o en una casella) per veure’n la fitxa.',
      levels: { easy: 'Fàcil', normal: 'Normal', hard: 'Difícil' },
      notYet: "Encara no l'has pescat.",
      spin: 'Arrossega per girar-lo',
      entry: 'Núm.',
      prev: 'Anterior',
      next: 'Següent',
      stats: { home: 'Hàbitat', size: 'Mida', record: 'Rècord', count: 'Captures' },
      homes: { shore: 'La vora', open: 'Al mig', deep: 'El més fons' },
      crowns: { big: 'Gegant', small: 'Miniatura' },
      record: 'Rècord!',
      cm: '{n} cm',
      reset: 'Buidar la peixera',
      resetSure: 'Segur? Prem una altra vegada',
      secretTitle: 'Dada secreta',
      secretLocked: 'Omple la peixera per descobrir-la.',
      secret: 'Encara estic triant quina explicar-te… Torna aviat!',
      complete: 'Peixera completa!',
      hint: "Diuen que al més fons de l'estany hi viu alguna cosa enorme…",
      help: "Mou la mà per sobre de l'estany i fes clic a l'aigua: la canya baixa i el suro cau. Deixa'l quiet: els peixos s'hi acosten i el mosseguen unes quantes vegades. Quan el suro s'enfonsi del tot, fes clic de seguida. Si surt corrent amb el suro, fes clic ràpid, abans que s'escapi. Els tresors brillen al fons: deixa el suro just a sobre. Amb el teclat: Espai.",
      lines: {
        hello: "Has arribat al meu *estany*! Et deixo la meva mà i la meva canya: apunta a l'aigua i fes clic.",
        wait: "Ara, *paciència*: no moguis el suro. Quan s'enfonsi del tot, clic!",
        early: "Massa aviat! Només l'estava *tastant*.",
        late: "Tard… S'ha endut *l'esquer*.",
        scared: "L'has *espantat*! Amb el suro quiet, piquen més.",
        spooked: "Si el suro els cau *a sobre*, s'espanten. Millor una mica *per davant*.",
        big: "Aquesta ombra és *enorme*… Els grossos s'ho pensen més.",
        shiny: 'Veus alguna cosa que *brilla* al fons? Deixa el suro *just a sobre*.',
        run: "Surt *corrent*! Clic, ràpid, abans que s'escapi!",
        loose: "S'ha *deixat anar*… Estirava amb moltes ganes.",
        complete: "Peixera completa! T'has guanyat una *dada secreta*.",
      },
      catches: {
        goldfish: { name: 'Carpí daurat', text: "El peix de les fires i de les peixeres… i dels estanys, quan algú el deixa anar. Petit, taronja i sempre amb gana: el primer que sol picar.", say: 'Un *carpí daurat*! Petitó, però compta.' },
        perch: { name: 'Perca', text: "Ratllada com un tigre i amb l'aleta de dalt plena de punxes: agafa-la amb compte. Va en grup i es llança a per tot el que es mou.", say: 'Una *perca*! Compte amb les punxes.' },
        crayfish: { name: 'Cranc de riu', text: "Camina pel fons, a prop de la vora, i si s'espanta surt disparat cap enrere d'un cop de cua. No és un peix, però l'esquer no el perdona.", say: 'Un *cranc de riu*! Cap enrere i amb les pinces per davant.' },
        trout: { name: 'Truita irisada', text: "La de la franja rosa al costat. Ràpida i guerrera: quan pica, surt corrent. Si s'escapa, no és culpa teva… del tot.", say: 'Una *truita irisada*! Quins colors.' },
        koi: { name: 'Carpa koi', text: 'Blanca amb taques vermelles, com un quadre. Puja a la superfície a treure el morro i mai té pressa. Diuen que porta bona sort.', say: 'Una *carpa koi*! Això porta bona sort.' },
        eel: { name: 'Anguila', text: "Llarga com una serp i esmunyedissa com ella sola: si et despistes, s'escapa. S'amaga per la vora i surt de nit… o quan li ve de gust.", say: "Una *anguila*! Que no s'esmunyi." },
        pike: { name: 'Lluç de riu', text: "El tauró de l'estany: espera quiet entre les plantes i ataca de cop. Té la boca plena de dents, així que millor no posar-hi la mà.", say: "Un *lluç de riu*! El terror de l'estany." },
        sturgeon: { name: 'Esturió', text: "Un fòssil vivent: ja nedava en temps dels dinosaures. En lloc d'escates té escuts d'os, i busca el menjar pel fons amb els bigotis.", say: 'Un *esturió*! Més antic que els dinosaures.' },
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
      top: ["Hola, soc l'*Alex*. Desplaça't i et presento la meva feina."],
      about: [],
      experience: ["Aquestes són les meves *cartes de presentació*.", "Una per cada etapa de la meva trajectòria.", "Vaig començar amb el *grau mitjà en Sistemes i Xarxes*.", "Després vaig treballar a *CPU Informàtica Nord*.", "Allà em vaig ocupar del *manteniment d'equips* i de l'atenció al client.", "Més tard vaig cursar el *grau superior de DAM*.", "Allà vaig descobrir la meva *vocació pel desenvolupament*.", "A *SetDevelopers* vaig treballar com a *full stack*, al backend i al frontend.", "A *Mailboxes* vaig gestionar operacions, suport i impremta digital.", "M'agradaria que la següent carta fos la del *teu equip*."],
      console: ["Aquest és el meu *projecte final de DAM*.", "Una *consola de videojocs* construïda des de zero.", "Inclou un joc desenvolupat amb *Godot*.", "I un sistema operatiu a mida sobre *Raspberry Pi*.", "A més, té una *plataforma web* de compravenda.", "El codi estarà disponible *a GitHub* des del botó de dalt."],
      fishing: ["Aquest és el meu *projecte actual*.", "Una aplicació per registrar *captures*, *punts de pesca* i sessions.", "Funciona en *web* i *mòbil*, amb una part social per compartir.", "Uneix *dues passions meves*: el desenvolupament i la pesca."],
      stack: ["Aquestes són les *tecnologies* amb què treballo.", "A sota, la meva formació i els idiomes que domino."],
      contact: ["Aquí conclou el recorregut.", "Si el meu perfil encaixa amb el que busques, *escriu-me* i en parlem."],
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
      title: 'I develop applications from start to finish.',
      cta: "Let's talk",
    },
    about: {
      title: 'About me',
      paragraph:
        "I'm a full stack developer based in Barcelona, trained in multiplatform app development. I build fast, accessible websites and applications, and what I care about most is *the experience of the people who use them*: clear, smooth, well-crafted interfaces.",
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
      deal: [2, 3, 5, 7, 8, 9], // en qué frase de guide.experience cae cada carta
    },
    console: {
      title: 'My own console',
      text: 'A video game developed in Godot, a custom operating system on a Raspberry Pi and a web marketplace platform.',
      tags: ['Godot', 'Raspberry Pi', 'Linux', 'Web'],
    },
    fishing: {
      title: 'Fishing app',
      text: 'Web and mobile application to log catches, fishing spots and sessions, with a social side.',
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
      text: "I'm looking for a new professional opportunity as a developer or IT technician.",
      copied: '*Copied!* I look forward to your message.',
      trick: 'Do a trick',
      dress: 'Dress me up',
      hook: 'Go down to the pond (personal zone)',
    },
    river: {
      title: 'Get to know me',
      back: 'Back to the portfolio',
      book: 'Fish tank',
      bookTitle: 'Your fish tank',
      close: 'Close',
      counter: 'Catches',
      kinds: { fish: 'Fish', treasure: 'Treasure' },
      unknown: '???',
      isNew: 'New!',
      empty: "It's still empty: go fishing!",
      pick: 'Click on anything in the tank (or on a tile) to see its card.',
      levels: { easy: 'Easy', normal: 'Normal', hard: 'Hard' },
      notYet: "You haven't caught it yet.",
      spin: 'Drag to spin it',
      entry: 'No.',
      prev: 'Previous',
      next: 'Next',
      stats: { home: 'Habitat', size: 'Size', record: 'Record', count: 'Catches' },
      homes: { shore: 'The shore', open: 'Open water', deep: 'The deep end' },
      crowns: { big: 'Giant', small: 'Miniature' },
      record: 'New record!',
      cm: '{n} cm',
      reset: 'Empty the tank',
      resetSure: 'Sure? Press again',
      secretTitle: 'Secret fact',
      secretLocked: 'Fill the tank to unlock it.',
      secret: "I'm still choosing which one to tell you… Come back soon!",
      complete: 'Fish tank complete!',
      hint: 'They say something huge lives in the deepest part of the pond…',
      help: 'Move the hand over the pond and click the water: the rod dips and the float drops. Keep it still: fish come over and nibble it a few times. When the float sinks all the way, click right away. If it runs off with the float, click fast, before it gets loose. Treasures shine on the bottom: leave the float right on top. Keyboard: Space.',
      lines: {
        hello: "You made it to my *pond*! I'll lend you my hand and my rod: aim at the water and click.",
        wait: "Now, *patience*: don't move the float. When it sinks all the way, click!",
        early: 'Too soon! It was only *nibbling*.',
        late: 'Too late… It made off with *the bait*.',
        scared: 'You *scared* it off! Keep the float still and they bite more.',
        spooked: 'Drop the float *right on* them and they panic. Try a little *in front*.',
        big: 'That shadow is *huge*… The big ones take their time.',
        shiny: 'See something *shining* on the bottom? Leave the float *right on top*.',
        run: "It's *running*! Click, quick, before it gets loose!",
        loose: 'It got *loose*… It was pulling hard.',
        complete: "Fish tank complete! You've earned a *secret fact*.",
      },
      catches: {
        goldfish: { name: 'Goldfish', text: 'The fish from fairs and fishbowls… and ponds, when someone lets one go. Small, orange and always hungry: usually the first to bite.', say: 'A *goldfish*! Tiny, but it counts.' },
        perch: { name: 'Perch', text: 'Striped like a tiger, with a spiky fin on top: handle with care. It hunts in groups and goes for anything that moves.', say: 'A *perch*! Mind the spikes.' },
        crayfish: { name: 'Crayfish', text: "It walks along the bottom near the shore and, if startled, shoots off backwards with a flick of its tail. Not a fish, but it never says no to bait.", say: 'A *crayfish*! Backwards, claws first.' },
        trout: { name: 'Rainbow trout', text: "The one with the pink stripe down its side. Fast and feisty: when it bites, it runs. If it gets away, it's not your fault… entirely.", say: 'A *rainbow trout*! Look at those colours.' },
        koi: { name: 'Koi carp', text: 'White with red patches, like a painting. It comes up to the surface to gulp air and is never in a hurry. They say it brings good luck.', say: "A *koi carp*! That's good luck." },
        eel: { name: 'Eel', text: "Long as a snake and twice as slippery: look away and it's gone. It hides along the shore and comes out at night… or whenever it feels like it.", say: "An *eel*! Don't let it slip away." },
        pike: { name: 'Pike', text: 'The shark of the pond: it waits perfectly still among the weeds and strikes all at once. Its mouth is full of teeth, so keep your hand out.', say: 'A *pike*! The terror of the pond.' },
        sturgeon: { name: 'Sturgeon', text: 'A living fossil: it was already swimming around in the age of the dinosaurs. Instead of scales it has bony plates, and it feels for food on the bottom with its whiskers.', say: 'A *sturgeon*! Older than the dinosaurs.' },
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
      top: ["Hi, I'm *Alex*. Scroll down and I'll show you my work."],
      about: [],
      experience: ["These are my *calling cards*.", "One for each stage of my career.", "I started with a *diploma in Systems and Networks*.", "Then I worked at *CPU Informàtica Nord*.", "There I handled *hardware maintenance* and customer service.", "Next, I completed the *DAM higher diploma*.", "That's where I found my *vocation for development*.", "At *SetDevelopers* I worked as a *full stack* developer.", "At *Mailboxes* I handled operations, support and digital printing.", "I'd like the next card to be *your team's*."],
      console: ["This is my *final DAM project*.", "A *video game console* built from scratch.", "It includes a game developed in *Godot*.", "And a custom operating system on a *Raspberry Pi*.", "It also has a *web marketplace* platform.", "The code will be available *on GitHub* through the button above."],
      fishing: ["This is my *current project*.", "An application to log *catches*, *fishing spots* and sessions.", "It works on *web* and *mobile*, with a social side for sharing.", "It combines *two of my passions*: development and fishing."],
      stack: ["These are the *technologies* I work with.", "Below, my education and the languages I speak."],
      contact: ["This concludes the tour.", "If my profile fits what you're looking for, *write to me* and let's talk."],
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

// Convierte "texto con *resaltado*" en trozos [{ text, hl }]
export function highlight(s: string) {
  return s.split('*').map((text, i) => ({ text, hl: i % 2 === 1 })).filter((p) => p.text);
}
