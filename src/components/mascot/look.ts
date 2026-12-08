// ═════════════════════════════════════════════════════════════
//  AJUSTES DEL PERSONAJE — este es el archivo para tocar a mano.
//
//  Con `npm run dev` abierto, al guardar se recarga la página y se ve el cambio.
//  Medidas en "unidades de cabeza": la cabeza mide 1 de radio (2 de ancho).
//  En vertical: 0 = centro de la cabeza (a la altura de los ojos), 1 = coronilla, -1 = barbilla.
//  Colores: con el dithering de 1 bit solo cuenta lo claro u oscuro que es cada uno
//  (más oscuro = más puntos de tinta).
// ═════════════════════════════════════════════════════════════
export const AJUSTES = {
  cabeza: {
    ancho: 0.95,       // casi una bola, como el personaje de sebg.ch (1 = esfera)
    alto: 1.04,        // 1 = redonda · 1.1 = más larga
    fondo: 0.96,       // de delante a atrás
    cuadrada: 2,       // 2 = redonda · 2.5 = mandíbula más ancha · 3 = cuadrada
    barbilla: 1,       // la mitad de abajo: 1 = redonda · 0.86 = barbilla más corta
    piel: '#e4dfd7',   // un pelín gris: la cara se sombrea en puntos poco a poco, como sebg.ch (sin manchas blancas)
  },
  ojos: {
    separacion: 0.31,  // distancia del centro de la cara a cada ojo
    altura: -0.03,     // un pelín por debajo del centro de la cabeza, como en sebg.ch
    ancho: 0.118,
    alto: 0.18,
  },
  cejas: {
    altura: 0.32,
    largo: 0.3,
    grosor: 0.05,
  },
  nariz: { altura: -0.24, tamaño: 0.095 },
  boca: { altura: -0.48, ancho: 1.3 }, // ancho: 1 = sonrisa pequeña · 1.4 = grande
  barba: {
    // la de Alex (decidido el 4 dic 2026, mejor que la de pocos días): bigote que baja hasta casi la boca,
    // piel alrededor de la boca y patillas hasta el pelo
    color: '#77706b',  // más oscuro = barba más marcada (#ffffff = sin barba)
    inicio: -0.34,     // dónde empieza por arriba en el centro de la cara (más alto = más bigote)
    patillas: -0.12,   // hasta dónde sube por las mejillas, junto a las orejas
    final: 0.05,       // dónde acaba hacia atrás: 0 = en las orejas · más alto = acaba antes
    volumen: 0.018,    // grosor: cuánto sobresale de la cara (barba en 3D) · 0 = pintada plana
    suave: 0.08,       // lo gradual que es el borde con la mejilla · 0 = borde duro
    // piel alrededor de la boca (ancho 0 = barba completa). Su borde de arriba (y + alto) es donde acaba
    // el bigote: justo encima de la boca (la boca empieza en boca.altura)
    hueco: { ancho: 0.36, alto: 0.15, y: -0.62 },
    conectar: true,    // las patillas suben por delante de la oreja hasta el pelo
    degradado: 0.15,   // lo que se aclara la patilla al subir hacia el pelo (0 = nada · 1 = hasta la piel)
    // pelillos que salen de la barba, como césped muy corto (pedido por Alex: "un poquito, muy leve")
    cesped: 0.06,      // largo de cada pelillo · 0 = barba lisa, pegada a la cara
    densidad: 520,     // cuántos pelillos por unidad de superficie (más = barba más tupida)
  },
  orejas: { altura: -0.08, tamaño: 0.8 }, // tamaño: 1 = grandes · 0.8 = pequeñas, como las de sebg.ch
  pelo: {
    color: '#707070',
    raya: 0,           // dónde va la raya: 0 = en medio · 0.1 = un poco a la derecha · -0.1 = a la izquierda
    frente: 0.82,      // altura de la frente en la raya (la V del centro)
    flequillo: 0.52,   // hasta dónde bajan los mechones a los lados de la frente (más bajo = más flequillo)
    lados: 0.22,       // hasta dónde baja el pelo por los lados, encima de las orejas
    volumen: 1,        // 1 = normal · 1.3 = más abultado · 0.7 = más pegado a la cabeza
    despeinado: 1,     // 0 = peinado · 1 = despeinado (mechones sueltos y puntas levantadas)
  },
  cuerpo: {
    ancho: 1.43,       // medio ancho del cuerpo (una cúpula de hombros redondos, como en sebg.ch)
    alto: 2.05,        // de los hombros (lo más ancho) hasta arriba, junto al cuello
    redondo: 0.85,     // 1 = elipse · menos = hombros más llenos y redondos
    brazo: 1,          // grosor de los brazos y tamaño de las manos (1 = a juego con el cuerpo)
    mano: 1.2,         // las manos, algo más grandes que el brazo: que se lean los gestos con los puntos (1 = a juego)
    cuello: 0.26,      // lo que se ve de cuello entre la barbilla y los hombros
    grosorCuello: 0.34, // radio del cuello alto (arriba; abajo, un poco más ancho)
    // el borde del jersey (como sebg.ch): un aro apoyado en los hombros, algo más ancho que el cuello. De ahí sube
    // el cuello alto. radio = del centro del cuello al centro del aro · grosor = del aro · y = altura (0 = hombros)
    borde: { radio: 0.41, grosor: 0.085, y: 0.01 },
    sudadera: '#aaaaaa',
    colorCuello: '#959595', // cuello alto de la sudadera
    colorBorde: '#b2b2b2',  // el borde del jersey: un pelín más claro que la sudadera, para que se lea
  },
};

// Piezas que no hace falta tocar
export const COLORES = {
  guante: '#f4f4f2',
  muñequera: '#3a3a3a',
  orejaDentro: '#ddd2c8',
  lengua: '#a3a3a3',
  boxeo: '#7a7a7a',
  raya: '#1e1e1e',
  tinta: '#0b0b0c',   // los puntos: negro neutro (como sebg.ch)
  papel: '#fbfbf8',
};

// Ropa (outfit.ts): corbata en la trayectoria, auriculares en la consola, gorro de pescador en la pesca y gafas redondas (solo 404)
export const ROPA = {
  gafas: '#151515',
  gorro: '#7a7a66',
  cinta: '#3d3d34',
  señuelo: '#e8e8e4',
  auriculares: '#262626',
  corbata: '#2e2e2e',
  rayaCorbata: '#5a5a5a',
  camisa: '#f2f2ef',
  ojales: '#2a2a24',
  almohadillas: '#5c5c5c',
  mascara: '#2a2a2a',  // gafas de buceo (el fondo del mar): el marco…
  goma: '#7a7a7a',     // …la goma que lo separa de la cara y la cinta…
  tubo: '#4a4a4a',     // …y el tubo de respirar, con la punta clara
  tuboPunta: '#e2e2de',
  corcho: '#8f7d5a',  // la caña de pescar (la playa, rod.ts): el mango de corcho (más oscuro que la caña: se ve dónde la coge)…
  caña: '#d4d4cf',    // …la caña, clara: con los puntos se ve sobre el agua oscura…
  anillas: '#6e6e6e', // …las anillas y el pie del carrete…
  carrete: '#8a8a8a', // …y la bobina
  carta: '#f4f4f2',   // las cartas de la trayectoria (cards.ts): el canto de papel…
  dorso: '#5c5c5c',   // …el campo del dorso, que con los puntos sale como un tablero (el de la página: Path.astro)…
  rombos: '#9a9a9a',  // …y su enrejado en rombos, más claro
};
