// ═════════════════════════════════════════════════════════════
//  AJUSTES DEL PERSONAJE — este es el archivo para tocar a mano.
//
//  Con `npm run dev` abierto, al guardar se recarga la página y se ve el cambio.
//  Medidas en "unidades de cabeza": la cabeza mide 1 de radio (2 de ancho).
//  En vertical: 0 = altura de las orejas, 1 = coronilla, -0.86 = barbilla.
//  Colores: con el dithering de 1 bit solo cuenta lo claro u oscuro que es cada uno
//  (más oscuro = más puntos de tinta).
// ═════════════════════════════════════════════════════════════
export const AJUSTES = {
  cabeza: {
    ancho: 0.88,       // 1 = ancha · 0.85 = más estrecha (cara en óvalo)
    alto: 1.06,        // 1 = redonda · 1.1 = más larga
    cuadrada: 2.25,    // 2 = óvalo (barbilla redondeada) · 2.5 = mandíbula más ancha · 3 = cuadrada
    piel: '#fbf9f7',
  },
  ojos: {
    separacion: 0.32,  // distancia del centro de la cara a cada ojo
    altura: 0.12,      // casi a la altura de las orejas, como en sebg.ch
    ancho: 0.12,
    alto: 0.2,
  },
  cejas: {
    altura: 0.52,
    largo: 0.3,
    grosor: 0.052,
  },
  nariz: { altura: -0.1 },
  boca: { altura: -0.4, ancho: 1.3 }, // ancho: 1 = sonrisa pequeña · 1.4 = grande
  barba: {
    color: '#77706b',  // más oscuro = barba más marcada (#ffffff = sin barba)
    inicio: -0.2,      // dónde empieza por arriba en el centro de la cara (más alto = más bigote)
    patillas: -0.02,   // hasta dónde sube por las mejillas, junto a las orejas
    final: 0.05,       // dónde acaba hacia atrás: 0 = en las orejas · más alto = acaba antes
    volumen: 0.018,    // grosor: cuánto sobresale de la cara (barba en 3D) · 0 = pintada plana
    suave: 0.08,       // lo gradual que es el borde con la mejilla · 0 = borde duro
    // piel alrededor de la boca (ancho 0 = barba completa). Su borde de arriba (y + alto) es donde acaba
    // el bigote: justo encima de la boca (la boca empieza en boca.altura)
    hueco: { ancho: 0.36, alto: 0.15, y: -0.54 },
    conectar: true,    // las patillas suben por delante de la oreja hasta el pelo
    degradado: 0.15,   // lo que se aclara la patilla al subir hacia el pelo (0 = nada · 1 = hasta la piel)
  },
  pelo: {
    color: '#707070',
    raya: 0,           // dónde va la raya: 0 = en medio · 0.1 = un poco a la derecha · -0.1 = a la izquierda
    frente: 0.9,       // altura de la frente en la raya (la V del centro)
    flequillo: 0.6,    // hasta dónde bajan los mechones a los lados de la frente (más bajo = más flequillo)
    volumen: 1,        // 1 = normal · 1.3 = más abultado · 0.7 = más pegado a la cabeza
    despeinado: 1,     // 0 = peinado · 1 = despeinado (mechones sueltos y puntas levantadas)
  },
  cuerpo: {
    ancho: 1,          // 1 = normal · 0.9 = más estrecho (el cuerpo es un óvalo, como en sebg.ch)
    brazo: 1,          // grosor de los brazos y tamaño de las manos (1 = a juego con el cuerpo)
    cuello: 0.28,      // lo que se ve de cuello entre la barbilla y los hombros
    sudadera: '#c2c2c2',
    colorCuello: '#aaaaaa', // cuello alto de la sudadera
  },
};

// Piezas que no hace falta tocar
export const COLORES = {
  guante: '#fcfcfc',
  muñequera: '#3a3a3a',
  orejaDentro: '#ddd2c8',
  lengua: '#a3a3a3',
  boxeo: '#626262',
  raya: '#1e1e1e',
  tinta: '#0b1620',
  papel: '#fbfaf7',
};
