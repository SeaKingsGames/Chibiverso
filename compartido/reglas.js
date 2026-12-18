// Reglas del juego que usan igual el servidor y el cliente.

export const TILE = 32;          // px por casilla
export const CHUNK = 16;         // casillas por lado de cada chunk
export const MUNDO = 256;        // casillas por lado del mundo (isla)
// Mundos de los jugadores: infinitos. El mapa se reparte en regiones (cada una puede tener una
// cueva y una mancha de buceo): 256 × 256 regiones de 64 casillas, con la isla de inicio en medio.
// De punta a punta es más de una hora caminando.
// mazmorras: probabilidad de que una región tenga mazmorra en vez de cueva; sitios: de que tenga un
// lugar especial (aldea, pueblo del mar, ruinas, runas o pueblo olvidado), que se funda al acercarse.
export const INFINITO = { region: 64, regiones: 256, cuevas: 0.6, buceos: 0.5, mazmorras: 0.07, sitios: 0.38, isla: 150 };
export const VELOCIDAD = 140;    // px por segundo caminando
export const RADIO_JUGADOR = 9;  // colisión en los pies
export const ALCANCE = 50;       // px para golpear o beber
export const ALCANCE_RECOGER = 26;
export const ESPERA_GOLPE = 350; // ms entre golpes
export const CASILLAS_INVENTARIO = 10;   // la barra de abajo
export const CASILLAS_MOCHILA = 30;
export const CASILLAS_TOTALES = CASILLAS_INVENTARIO + CASILLAS_MOCHILA;   // 0–9 barra, 10–39 mochila
// En la barra solo va lo que se usa: herramientas, comida, pociones, botellas y lo que se coloca.
// Los materiales van a la mochila.
export const vaEnBarra = (item) => {
  const d = ITEMS[item];
  return !!(d && (d.herramienta || d.comida || d.cura || d.efecto || d.coloca || d.llenar || d.vacia || d.planta || d.barca || d.abono));
};
// Puntos de referencia del mapa.
export const COLORES_PUNTO = ['#4aa3ff', '#ff5a5a', '#ffc23a', '#7be36b', '#c58cff', '#ff8fd1', '#ff9a3c', '#ffffff'];
export const MAX_PUNTOS = 20;

export const TERRENO = { HONDA: 0, BAJA: 1, ARENA: 2, PASTO: 3, BOSQUE: 4, TIERRA: 5, ROCA: 6, NIEVE: 7, CENIZA: 8, LAVA: 9, SELVA: 10, MUSGO: 11, PENASCO: 12 };
// suelo de pasto (el de la selva y el musgo del bosque encantado también cuentan)
export const esPastoso = (t) => t === TERRENO.PASTO || t === TERRENO.BOSQUE || t === TERRENO.SELVA || t === TERRENO.MUSGO;

// Biomas (solo en los mundos que crean los jugadores). Cada uno tiene su regla:
// desierto: de día la sed baja ×calor · tundra: sin abrigo ni fuego cerca, el frío quita vida
// muerto: los lagos son lava y quema estar junto a ella. La pradera es la isla de siempre.
export const BIOMAS = {
  pradera: { nombre: 'Pradera' },
  desierto: { nombre: 'Desierto', calor: 2 },
  tundra: { nombre: 'Tundra', frio: 0.6, hambre: 1.4 },
  muerto: { nombre: 'Bioma muerto', lava: 3 },
  // selva: tanta humedad que la sed baja a la mitad · encantado: de día el bosque te cura (de noche salen
  // espectros) · montañas: en las cumbres nevadas hace frío; los peñascos no se pueden cruzar
  selva: { nombre: 'Selva', humedo: 0.5 },
  encantado: { nombre: 'Bosque encantado', cura: 0.4 },
  montanas: { nombre: 'Montañas', frio: 0.45, frioEnNieve: true, hambre: 1.2 },
};
export const CALOR_FOGATA = 3;   // casillas de calor alrededor de una fogata

// Cada clase pelea con lo que trae en el dibujo.
// ataque.tipo: 'cerca' (golpe) o 'lejos' (lanza algo) · dano: vida que quita · alcance en px
// espera: ms entre ataques · area: radio que también recibe el daño (lejos)
// defensa: multiplica el daño que recibe · cura: multiplica lo que curan sus pociones
export const CLASES = {
  guerrero:   { nombre: 'Guerrero',   fuerte: 'Defensa y cuerpo a cuerpo', defensa: 0.6, ataque: { tipo: 'cerca', dano: 3, alcance: 56, espera: 420 } },
  sanadora:   { nombre: 'Sanadora',   fuerte: 'Curar', cura: 2, ataque: { tipo: 'cerca', dano: 1, alcance: 52, espera: 450 } },
  mago:       { nombre: 'Mago',       fuerte: 'Magia', ataque: { tipo: 'lejos', dano: 3, alcance: 170, espera: 800, proyectil: 'magia', area: 36 } },
  arquero:    { nombre: 'Arquero',    fuerte: 'Daño a distancia', ataque: { tipo: 'lejos', dano: 2, alcance: 230, espera: 500, proyectil: 'flecha' } },
  cientifica: { nombre: 'Científica', fuerte: 'Crafteo y naves', ataque: { tipo: 'lejos', dano: 2, alcance: 150, espera: 700, proyectil: 'frasco', area: 46 } },
};
export const VELOCIDAD_PROYECTIL = 560;   // px por segundo

// herramienta: tipo de recurso donde sirve · dano: golpes que quita · extra: material de más
// usos: golpes antes de romperse
export const ITEMS = {
  madera: { nombre: 'Madera', pila: 64 },
  piedra: { nombre: 'Piedra', pila: 64 },
  baya:   { nombre: 'Baya',   pila: 64, comida: 8, agua: 2 },
  jugo:   { nombre: 'Jugo de bayas', pila: 16, comida: 6, agua: 18 },
  arena:  { nombre: 'Arena', pila: 64 },
  tierra: { nombre: 'Tierra', pila: 64 },
  carbon: { nombre: 'Carbón', pila: 64 },
  hierro: { nombre: 'Hierro', pila: 64 },
  lingote: { nombre: 'Lingote de hierro', pila: 32 },
  vidrio: { nombre: 'Vidrio', pila: 32 },
  botella: { nombre: 'Botella vacía', pila: 10, llenar: true },
  'botella-agua': { nombre: 'Botella de agua', pila: 10, agua: 30, vacia: 'botella' },
  'botella-salada': { nombre: 'Agua de mar', pila: 10, salada: true },
  cloro:  { nombre: 'Cloro', pila: 20 },
  'carne-asada': { nombre: 'Carne asada', pila: 32, comida: 36 },
  antorcha: { nombre: 'Antorcha', pila: 32, coloca: 'antorcha', luz: 1 },   // se coloca; si llevas en la barra, ves más lejos en lo oscuro
  pala:   { nombre: 'Pala de piedra', pila: 1, herramienta: 'suelo', dano: 2, extra: 1, usos: 50 },
  'pico-hierro': { nombre: 'Pico de hierro', pila: 1, herramienta: 'roca', dano: 3, extra: 1, usos: 120 },
  'hacha-hierro': { nombre: 'Hacha de hierro', pila: 1, herramienta: 'arbol', dano: 3, extra: 1, usos: 120 },
  horno:  { nombre: 'Horno', pila: 2, coloca: 'horno' },
  lana:   { nombre: 'Lana', pila: 64 },
  tijeras: { nombre: 'Tijeras', pila: 1, herramienta: 'lana', usos: 60 },
  cama:   { nombre: 'Cama', pila: 2, coloca: 'cama' },
  semillas: { nombre: 'Semillas', pila: 64, planta: 'trigo' },
  brote:  { nombre: 'Brote de árbol', pila: 16, planta: 'arbolito' },
  trigo:  { nombre: 'Trigo', pila: 64 },
  pan:    { nombre: 'Pan', pila: 32, comida: 30 },
  cana:   { nombre: 'Caña de pescar', pila: 1, herramienta: 'pesca', usos: 80 },
  pez:    { nombre: 'Pez de lago', pila: 32, comida: 10, agua: 2 },
  'pez-mar': { nombre: 'Pez de mar', pila: 32, comida: 12 },
  'pez-asado': { nombre: 'Pescado asado', pila: 32, comida: 32 },
  barca:  { nombre: 'Barca', pila: 1, barca: true },
  escafandra: { nombre: 'Escafandra', pila: 1 },
  hueso:  { nombre: 'Hueso', pila: 32, abono: true },
  // construcción libre
  'muro-madera': { nombre: 'Muro de madera', pila: 64, coloca: 'muro-madera' },
  'muro-piedra': { nombre: 'Muro de piedra', pila: 64, coloca: 'muro-piedra' },
  cerca:  { nombre: 'Cerca', pila: 64, coloca: 'cerca' },
  camino: { nombre: 'Camino de piedra', pila: 64, coloca: 'camino' },
  maceta: { nombre: 'Maceta con flores', pila: 16, coloca: 'maceta' },
  mesa:   { nombre: 'Mesa', pila: 8, coloca: 'mesa' },
  banca:  { nombre: 'Banca', pila: 8, coloca: 'banca' },
  // de las profundidades
  oro:    { nombre: 'Oro', pila: 64 },
  'lingote-oro': { nombre: 'Lingote de oro', pila: 32 },
  cristal: { nombre: 'Cristal', pila: 64 },
  fragmento: { nombre: 'Fragmento de cristal', pila: 16 },
  'corazon-cristal': { nombre: 'Corazón de cristal', pila: 1 },
  'gema-rey': { nombre: 'Gema del Rey', pila: 4 },
  amuleto: { nombre: 'Amuleto del Rey', pila: 1 },
  'pico-oro': { nombre: 'Pico de oro', pila: 1, herramienta: 'roca', dano: 4, extra: 2, usos: 200 },
  carne:  { nombre: 'Carne', pila: 32, comida: 12 },
  pluma:  { nombre: 'Pluma', pila: 64 },
  cactus: { nombre: 'Pulpa de cactus', pila: 32, comida: 3, agua: 9 },
  aguijon: { nombre: 'Aguijón', pila: 64 },
  abrigo: { nombre: 'Abrigo', pila: 1, abrigo: true },
  fogata: { nombre: 'Fogata', pila: 4, coloca: 'fogata' },
  seta:   { nombre: 'Seta', pila: 32, comida: 9, agua: 4 },
  gel:    { nombre: 'Gel', pila: 64 },
  pocion: { nombre: 'Poción de vida', pila: 10, cura: 30 },
  // pociones de la mesa de pociones: efecto que dura (efecto.seg); al tomarla queda la botella
  'pocion-regeneracion': { nombre: 'Poción de regeneración', pila: 5, efecto: { tipo: 'regeneracion', seg: 40, porSeg: 2.5 } },
  'mesa-pociones': { nombre: 'Mesa de pociones', pila: 1, coloca: 'mesa-pociones' },
  'pocion-vision': { nombre: 'Poción de visión nocturna', pila: 5, efecto: { tipo: 'vision', seg: 120 } },
  'pocion-fuerza': { nombre: 'Poción de fuerza', pila: 5, efecto: { tipo: 'fuerza', seg: 60, mult: 1.6 } },
  'pocion-piedra': { nombre: 'Poción de piel de piedra', pila: 5, efecto: { tipo: 'piedra', seg: 60, mult: 0.55 } },
  linterna: { nombre: 'Linterna mágica', pila: 8, coloca: 'linterna', luz: 2 },   // alumbra más que la antorcha
  // de los biomas nuevos
  platano: { nombre: 'Plátano', pila: 32, comida: 14, agua: 3 },
  cacao:  { nombre: 'Cacao', pila: 32 },
  bambu:  { nombre: 'Bambú', pila: 64 },
  'polvo-hada': { nombre: 'Polvo de hada', pila: 32 },
  'petalo-luna': { nombre: 'Pétalo de luna', pila: 32 },
  colmillo: { nombre: 'Colmillo de serpiente', pila: 32 },
  chocolate: { nombre: 'Chocolate', pila: 16, comida: 20, cura: 10 },
  'cerca-bambu': { nombre: 'Cerca de bambú', pila: 64, coloca: 'cerca-bambu' },
  // solo se consiguen con los aldeanos
  estofado: { nombre: 'Estofado', pila: 10, comida: 45, agua: 10 },
  miel:   { nombre: 'Miel', pila: 16, comida: 18, agua: 4 },
  pastel: { nombre: 'Pastel de bayas', pila: 10, comida: 38, agua: 6 },
  hacha:  { nombre: 'Hacha de piedra', pila: 1, herramienta: 'arbol', dano: 2, extra: 1, usos: 40 },
  pico:   { nombre: 'Pico de piedra',  pila: 1, herramienta: 'roca',  dano: 2, extra: 1, usos: 40 },
  casa:   { nombre: 'Casa de madera', pila: 1, coloca: 'casa' },
  cofre:  { nombre: 'Cofre', pila: 5, coloca: 'cofre' },
  // armas de los jefes de las fortalezas: en la mano, tus golpes pegan más fuerte (arma: multiplica el daño)
  'espada-real': { nombre: 'Espada del Rey Caído', pila: 1, herramienta: 'arma', arma: 1.6 },
  'cetro-sol': { nombre: 'Cetro del Faraón', pila: 1, herramienta: 'arma', arma: 1.6 },
  'hacha-hielo': { nombre: 'Hacha del Yeti', pila: 1, herramienta: 'arma', arma: 1.7 },
  'colmillo-dragon': { nombre: 'Colmillo de Dragón', pila: 1, herramienta: 'arma', arma: 1.9 },
  'daga-bandido': { nombre: 'Daga del Tuerto', pila: 1, herramienta: 'arma', arma: 1.5 },
  'sable-pirata': { nombre: 'Sable del Capitán', pila: 1, herramienta: 'arma', arma: 1.7 },
  'baculo-oscuro': { nombre: 'Báculo Oscuro', pila: 1, herramienta: 'arma', arma: 1.8 },
  // solo en el modo creativo (no se craftean): para armar eventos y decorar
  generador: { nombre: 'Generador de criaturas', pila: 16, coloca: 'generador', creativo: true },
  'cofre-premio': { nombre: 'Cofre de premio', pila: 16, coloca: 'cofre-premio', creativo: true },
  cartel: { nombre: 'Letrero', pila: 32, coloca: 'cartel', creativo: true },
  guia:   { nombre: 'Aldeano con misión', pila: 8, coloca: 'guia', creativo: true },
  pozo:   { nombre: 'Pozo', pila: 8, coloca: 'pozo', creativo: true },
  farol:  { nombre: 'Farol viejo', pila: 32, coloca: 'farol', creativo: true },
  'farol-calido': { nombre: 'Farol', pila: 32, coloca: 'farol-calido', creativo: true },
  barril: { nombre: 'Barril', pila: 32, coloca: 'barril', creativo: true },
  heno:   { nombre: 'Paca de heno', pila: 32, coloca: 'heno', creativo: true },
  'red-pesca': { nombre: 'Red de pesca', pila: 32, coloca: 'red-pesca', creativo: true },
  lapida: { nombre: 'Lápida', pila: 32, coloca: 'lapida', creativo: true },
  'cerca-rota': { nombre: 'Cerca rota', pila: 64, coloca: 'cerca-rota', creativo: true },
  columna: { nombre: 'Columna rota', pila: 32, coloca: 'columna', creativo: true },
  'muro-ruina': { nombre: 'Muro en ruinas', pila: 64, coloca: 'muro-ruina', creativo: true },
  'piedra-runa': { nombre: 'Piedra rúnica', pila: 32, coloca: 'piedra-runa', creativo: true },
  'altar-runa': { nombre: 'Altar de runas', pila: 8, coloca: 'altar-runa', creativo: true },
  muelle: { nombre: 'Muelle', pila: 64, coloca: 'muelle', creativo: true },
};

// Lo que se construye sobre la grilla. ancho/alto en casillas.
// La casa tiene la puerta en la casilla del centro de abajo y un interior propio.
export const ESTRUCTURAS = {
  casa:  { nombre: 'Casa de madera', ancho: 3, alto: 2, puerta: 1, maximoPorJugador: 1, casa: true },
  cofre: { nombre: 'Cofre', ancho: 1, alto: 1, casillas: 15, interior: true },
  horno: { nombre: 'Horno', ancho: 1, alto: 1, interior: true },
  cama:  { nombre: 'Cama', ancho: 1, alto: 2, interior: true },
  // piezas 1×1: seguido = el modo colocar sigue abierto · pasable = se camina encima
  'muro-madera': { nombre: 'Muro de madera', ancho: 1, alto: 1, seguido: true, pieza: true },
  'muro-piedra': { nombre: 'Muro de piedra', ancho: 1, alto: 1, seguido: true, pieza: true },
  cerca:  { nombre: 'Cerca', ancho: 1, alto: 1, seguido: true, pieza: true },
  camino: { nombre: 'Camino', ancho: 1, alto: 1, seguido: true, pieza: true, pasable: true },
  maceta: { nombre: 'Maceta', ancho: 1, alto: 1, interior: true, pieza: true },
  mesa:   { nombre: 'Mesa', ancho: 1, alto: 1, interior: true, pieza: true },
  banca:  { nombre: 'Banca', ancho: 1, alto: 1, interior: true, pieza: true },
  fogata: { nombre: 'Fogata', ancho: 1, alto: 1, pieza: true, calor: true },   // calienta y alumbra
  // del Pueblo olvidado (las pone el servidor; nadie las puede quitar)
  'casa-vieja': { nombre: 'Casa abandonada', ancho: 3, alto: 2, puerta: 1, casa: true, pueblo: true },
  pozo:   { nombre: 'Pozo', ancho: 2, alto: 1, pueblo: true, agua: true },   // agua dulce
  'cerca-rota': { nombre: 'Cerca rota', ancho: 1, alto: 1, pueblo: true },
  lapida: { nombre: 'Lápida', ancho: 1, alto: 1, pueblo: true },
  farol:  { nombre: 'Farol', ancho: 1, alto: 1, pueblo: true },   // de noche alumbra (poquito)
  letrero: { nombre: 'Letrero', ancho: 1, alto: 1, pueblo: true },
  'cofre-olvidado': { tesoro: true, nombre: 'Cofre olvidado', ancho: 1, alto: 1, interior: true, pueblo: true },   // cada quien lo vacía una vez
  // de los demás sitios (los pone el servidor; tampoco se quitan)
  'casa-aldea': { nombre: 'Casa de la aldea', ancho: 3, alto: 2, puerta: 1, casa: true, pueblo: true },
  'casa-adobe': { nombre: 'Casa de adobe', ancho: 3, alto: 2, puerta: 1, casa: true, pueblo: true },
  iglu: { nombre: 'Iglú', ancho: 3, alto: 2, puerta: 1, casa: true, pueblo: true },
  'choza-bambu': { nombre: 'Choza de bambú', ancho: 3, alto: 2, puerta: 1, casa: true, pueblo: true },
  'casa-hongo': { nombre: 'Casa hongo', ancho: 3, alto: 2, puerta: 1, casa: true, pueblo: true },
  'casa-piedra': { nombre: 'Casa de piedra', ancho: 3, alto: 2, puerta: 1, casa: true, pueblo: true },
  'casa-palafito': { nombre: 'Casa sobre el agua', ancho: 3, alto: 2, puerta: 1, casa: true, pueblo: true, sobreAgua: true },
  muelle: { nombre: 'Muelle', ancho: 1, alto: 1, pasable: true, pueblo: true, sobreAgua: true, pasarela: true },   // se camina sobre el agua
  barril: { nombre: 'Barril', ancho: 1, alto: 1, pueblo: true },
  'red-pesca': { nombre: 'Red de pesca', ancho: 1, alto: 1, pueblo: true },
  'farol-calido': { nombre: 'Farol', ancho: 1, alto: 1, pueblo: true },
  heno:   { nombre: 'Paca de heno', ancho: 1, alto: 1, pueblo: true },
  'muro-ruina': { nombre: 'Muro en ruinas', ancho: 1, alto: 1, pueblo: true },
  columna: { nombre: 'Columna rota', ancho: 1, alto: 1, pueblo: true },
  'piedra-runa': { nombre: 'Piedra rúnica', ancho: 1, alto: 1, pueblo: true },
  'altar-runa': { nombre: 'Altar de runas', ancho: 1, alto: 1, pueblo: true, runa: true },   // tócalo: te llena de energía
  antorcha: { nombre: 'Antorcha', ancho: 1, alto: 1, pasable: true, erguido: true, interior: true, pieza: true, seguido: true },
  'mesa-pociones': { nombre: 'Mesa de pociones', ancho: 1, alto: 1, interior: true, pieza: true },
  linterna: { nombre: 'Linterna mágica', ancho: 1, alto: 1, pasable: true, erguido: true, interior: true, pieza: true, seguido: true },
  'cerca-bambu': { nombre: 'Cerca de bambú', ancho: 1, alto: 1, seguido: true, pieza: true },
  // fortalezas (castillo, pirámide, fortaleza de hielo, templo de lava, campamento, barco fantasma, torre)
  'muro-castillo': { nombre: 'Muralla', ancho: 1, alto: 1, pueblo: true },
  'torre-castillo': { nombre: 'Torre', ancho: 1, alto: 1, pueblo: true },
  estandarte: { nombre: 'Estandarte', ancho: 1, alto: 1, pueblo: true },
  trono:  { nombre: 'Trono', ancho: 1, alto: 1, pueblo: true },
  alfombra: { nombre: 'Alfombra', ancho: 1, alto: 1, pasable: true, pueblo: true },
  brasero: { nombre: 'Brasero', ancho: 1, alto: 1, pueblo: true },
  piramide: { nombre: 'Pirámide', ancho: 7, alto: 4, pueblo: true },
  obelisco: { nombre: 'Obelisco', ancho: 1, alto: 1, pueblo: true },
  sarcofago: { nombre: 'Sarcófago', ancho: 1, alto: 1, pueblo: true },
  jarron: { nombre: 'Jarrón', ancho: 1, alto: 1, pueblo: true },
  'piso-arenisca': { nombre: 'Piso de arenisca', ancho: 1, alto: 1, pasable: true, pueblo: true },
  'muro-hielo': { nombre: 'Muro de hielo', ancho: 1, alto: 1, pueblo: true },
  'torre-hielo': { nombre: 'Torre de hielo', ancho: 1, alto: 1, pueblo: true },
  'trono-hielo': { nombre: 'Trono de hielo', ancho: 1, alto: 1, pueblo: true },
  'piso-hielo': { nombre: 'Piso de hielo', ancho: 1, alto: 1, pasable: true, pueblo: true },
  'columna-obsidiana': { nombre: 'Columna de obsidiana', ancho: 1, alto: 1, pueblo: true },
  'altar-fuego': { nombre: 'Altar de fuego', ancho: 1, alto: 1, pueblo: true },
  'piso-obsidiana': { nombre: 'Piso de obsidiana', ancho: 1, alto: 1, pasable: true, pueblo: true },
  tienda: { nombre: 'Tienda', ancho: 2, alto: 2, pueblo: true },
  empalizada: { nombre: 'Empalizada', ancho: 1, alto: 1, pueblo: true },
  carreta: { nombre: 'Carreta', ancho: 2, alto: 1, pueblo: true },
  cubierta: { nombre: 'Cubierta', ancho: 1, alto: 1, pasable: true, pueblo: true, sobreAgua: true, pasarela: true },
  mastil: { nombre: 'Mástil', ancho: 1, alto: 1, pueblo: true, sobreAgua: true },
  timon:  { nombre: 'Timón', ancho: 1, alto: 1, pueblo: true, sobreAgua: true },
  canon:  { nombre: 'Cañón', ancho: 1, alto: 1, pueblo: true, sobreAgua: true },
  'cofre-pirata': { nombre: 'Cofre del capitán', ancho: 1, alto: 1, pueblo: true, sobreAgua: true, tesoro: true },
  'torre-mago': { nombre: 'Torre del mago', ancho: 3, alto: 3, pueblo: true },
  'circulo-magico': { nombre: 'Círculo mágico', ancho: 5, alto: 5, pasable: true, pueblo: true },
  'cristal-flotante': { nombre: 'Cristal flotante', ancho: 1, alto: 1, pueblo: true },
  // del modo creativo, para armar eventos (evento: qué se configura)
  generador: { nombre: 'Generador de criaturas', ancho: 1, alto: 1, pieza: true, pasable: true, oculto: true, evento: 'generador' },   // solo se ve en creativo
  'cofre-premio': { nombre: 'Cofre de premio', ancho: 1, alto: 1, pieza: true, interior: true, casillas: 10, evento: 'premio' },   // cada quien se lleva una copia
  cartel: { nombre: 'Letrero', ancho: 1, alto: 1, pieza: true, interior: true, evento: 'cartel' },
  guia:   { nombre: 'Aldeano con misión', ancho: 1, alto: 1, pieza: true, interior: true, evento: 'guia' },
};
// Para el modo creativo cuentan como piezas sueltas (se mueven y se quitan una por una).
for (const t of ['muelle', 'muro-ruina', 'cerca-rota']) ESTRUCTURAS[t].seguido = true;

// Modo creativo: lo usa el dueño del mundo y a quien él deje. Generadores: cuántas criaturas como máximo
// y cada cuántos segundos vuelve una; texto: largo máximo de letreros y misiones.
export const CREATIVO = {
  cuantos: [1, 8], cada: [5, 900], texto: 140, nombre: 40,
  // criaturas que puede soltar un generador (las del agua no: aparecen en tierra)
  criaturas: () => Object.keys(CRIATURAS).filter((c) => !CRIATURAS[c].acuatico && !['pececito', 'medusa', 'oveja-pelada'].includes(c)),
};
// El Pueblo olvidado del mundo global: casas abandonadas con un cofre adentro, un pozo, un panteón
// y faroles. De noche salen zombis y esqueletos a menos de `radio` casillas del pozo.
export const PUEBLO = {
  nombre: 'Pueblo olvidado', radio: 20,
  botin: [['pan', 1, 2, 0.5], ['semillas', 2, 4, 0.5], ['antorcha', 1, 3, 0.6], ['botella-agua', 1, 2, 0.5], ['lingote', 1, 2, 0.35],
    ['pocion', 1, 1, 0.4], ['lana', 1, 3, 0.4], ['hueso', 1, 3, 0.5], ['tijeras', 1, 1, 0.12]],
};

// Sitios especiales. En la isla global: el Pueblo olvidado, una aldea, un pueblo del mar y un círculo
// de runas. En los mundos infinitos salen al azar por regiones (INFINITO.sitios), con estos pesos.
// aviso: lo que dice al llegar; seguro: ahí no entran ni salen bichos peligrosos.
export const SITIOS = {
  olvidado: { peso: 0.18, nombre: 'Pueblo olvidado', aviso: 'Aquí nadie vive desde hace mucho' },
  aldea:    { peso: 0.30, nombre: 'Aldea', aviso: 'Los aldeanos truecan cosas por otras', seguro: true },
  // un pueblo por bioma, con sus casas y sus trueques (trueques: lista de TRUEQUES)
  'pueblo-desierto': { peso: 0.34, nombre: 'Pueblo del oasis', aviso: 'Los mercaderes del desierto truecan sus cosas', seguro: true, biomas: ['desierto'], trueques: 'desierto',
    nombres: ['Oasis Dorado', 'Oasis Palma', 'Duna Alta', 'Pozo del Sol', 'Arena Roja', 'Oasis Luna'] },
  'aldea-iglu': { peso: 0.34, nombre: 'Aldea de iglús', aviso: 'Junto a los braseros no hace frío', seguro: true, biomas: ['tundra'], trueques: 'nieve',
    nombres: ['Aldea Ventisca', 'Aldea Escarcha', 'Copo Azul', 'Aldea Témpano', 'Pico Helado', 'Aldea Aurora'] },
  'aldea-selva': { peso: 0.34, nombre: 'Aldea de la selva', aviso: 'Truecan cacao, plátanos y bambú', seguro: true, biomas: ['selva'], trueques: 'selva',
    nombres: ['Aldea Liana', 'Aldea Tucán', 'Aldea Cacao', 'Aldea Mango', 'Aldea Bambú', 'Aldea Cascada'] },
  'aldea-hongos': { peso: 0.34, nombre: 'Aldea de los hongos', aviso: 'Aquí truecan polvo de hada y pociones', seguro: true, biomas: ['encantado'], trueques: 'hongos',
    nombres: ['Aldea Seta', 'Aldea Luciérnaga', 'Aldea Rocío', 'Aldea Musgo', 'Aldea Lucero', 'Aldea Bruma'] },
  'pueblo-minero': { peso: 0.34, nombre: 'Pueblo minero', aviso: 'Los mineros truecan hierro, carbón y oro', seguro: true, biomas: ['montanas'], trueques: 'minero',
    nombres: ['Pueblo Veta', 'Pueblo Hierro', 'Pueblo Carbón', 'Pueblo Peña', 'Pueblo Cumbre', 'Pueblo Socavón'] },
  muelle:   { peso: 0.24, nombre: 'Puerto', aviso: 'Un pueblo sobre el mar', seguro: true },   // si no hay orilla, sale una aldea
  ruinas:   { peso: 0.22, nombre: 'Ruinas antiguas', aviso: 'Algo quedó enterrado aquí' },
  runas:    { peso: 0.16, nombre: 'Círculo de runas', aviso: 'Toca el altar: las runas te llenan de energía', seguro: true },
  // fortalezas: cada una con sus bichos, su jefe (jefe) y un tesoro que se abre cuando lo derrotas
  castillo: { peso: 0.22, nombre: 'Castillo del Rey Caído', aviso: 'Algo se mueve tras las murallas', biomas: ['pradera'], jefe: 'rey-caido' },
  piramide: { peso: 0.34, nombre: 'Pirámide del Faraón', aviso: 'El faraón no quiere visitas', biomas: ['desierto'], jefe: 'faraon' },
  'fortaleza-hielo': { peso: 0.34, nombre: 'Fortaleza de hielo', aviso: 'Huele a yeti', biomas: ['tundra'], jefe: 'yeti' },
  'templo-lava': { peso: 0.34, nombre: 'Templo de lava', aviso: 'Algo enorme respira entre el humo', biomas: ['muerto'], jefe: 'dragon-ceniza' },
  campamento: { peso: 0.18, nombre: 'Campamento de bandidos', aviso: 'Los bandidos de El Tuerto vigilan', biomas: ['pradera'], jefe: 'jefe-bandido' },
  'barco-fantasma': { peso: 0.2, nombre: 'Barco fantasma', aviso: 'Un barco sin rumbo… y con tripulación', mar: true, jefe: 'capitan-pirata' },
  'torre-mago': { peso: 0.1, nombre: 'Torre del Mago Oscuro', aviso: 'La magia oscura te eriza la piel', jefe: 'mago-oscuro' },
};
// Tesoro de cada fortaleza (cada quien se lleva lo suyo una vez, cuando ya no está el jefe):
// [cosa, mínimo, máximo, probabilidad]. jefeVuelve: segundos para que el jefe regrese.
export const FORTALEZAS = {
  jefeVuelve: 20 * 60, bichosVuelven: 150,
  botin: {
    castillo: [['lingote-oro', 1, 3, 0.7], ['oro', 3, 6, 0.8], ['pocion', 1, 2, 0.6], ['amuleto', 1, 1, 0.2], ['estofado', 1, 2, 0.5], ['lingote', 2, 4, 0.6]],
    piramide: [['oro', 4, 8, 0.9], ['lingote-oro', 1, 3, 0.6], ['cristal', 1, 3, 0.5], ['pocion', 1, 2, 0.5], ['aguijon', 1, 3, 0.5], ['corazon-cristal', 1, 1, 0.12]],
    'fortaleza-hielo': [['abrigo', 1, 1, 0.5], ['cristal', 2, 4, 0.7], ['lingote', 2, 4, 0.6], ['pocion', 1, 2, 0.6], ['estofado', 1, 2, 0.5], ['lingote-oro', 1, 2, 0.4]],
    'templo-lava': [['cristal', 2, 5, 0.8], ['lingote-oro', 2, 3, 0.6], ['corazon-cristal', 1, 1, 0.25], ['carbon', 4, 8, 0.7], ['pocion', 1, 2, 0.6], ['amuleto', 1, 1, 0.15]],
    campamento: [['oro', 3, 6, 0.8], ['pan', 2, 4, 0.7], ['carne-asada', 2, 3, 0.6], ['lingote', 1, 3, 0.5], ['tijeras', 1, 1, 0.2], ['pocion', 1, 1, 0.4]],
    'barco-fantasma': [['oro', 5, 10, 0.9], ['lingote-oro', 1, 3, 0.6], ['pez-mar', 3, 5, 0.6], ['escafandra', 1, 1, 0.15], ['pocion', 1, 2, 0.5], ['cristal', 1, 2, 0.4]],
    'torre-mago': [['pocion', 2, 3, 0.9], ['cristal', 2, 4, 0.7], ['corazon-cristal', 1, 1, 0.2], ['amuleto', 1, 1, 0.2], ['oro', 2, 5, 0.6], ['gel', 2, 4, 0.5]],
  },
};
export const NOMBRES_ALDEA = ['Trigal', 'Piedrabuena', 'Valle Miel', 'Los Sauces', 'Arroyo Claro', 'Monte Verde', 'Las Moras', 'Campanario', 'La Colmena', 'Robledal'];
export const NOMBRES_PUERTO = ['Puerto Ancla', 'Puerto Coral', 'Caleta Azul', 'Puerto Gaviota', 'Muelle Viejo', 'Bahía Sal', 'Puerto Brisa', 'Caleta Perla'];
// Ruinas: su cofre da otras cosas. Altar de runas: cada cuánto se puede volver a tocar.
export const RUINAS = { botin: [['oro', 1, 3, 0.6], ['lingote', 1, 2, 0.5], ['cristal', 1, 2, 0.4], ['pocion', 1, 2, 0.4], ['hueso', 2, 4, 0.5], ['amuleto', 1, 1, 0.08], ['lingote-oro', 1, 1, 0.2]] };
export const RUNAS = { espera: 20 * 60, comida: 25, agua: 25 };
// Mazmorras (en los mundos infinitos): cuartos y pasillos de piedra con esqueletos, zombis y gólems,
// y el tesoro en el cuarto más lejano.
export const MAZMORRA = {
  cuartos: [7, 10], bichos: 6,
  botin: [['oro', 2, 5, 0.7], ['lingote-oro', 1, 2, 0.45], ['cristal', 1, 3, 0.6], ['pocion', 1, 2, 0.6], ['lingote', 2, 3, 0.5], ['amuleto', 1, 1, 0.15],
    ['corazon-cristal', 1, 1, 0.06], ['estofado', 1, 2, 0.4]],
};
// Trueques de los aldeanos: [lo que das, lo que te dan]. Cada aldeano ofrece 3 de su lista y cambian
// cada hora.
export const TRUEQUES = {
  aldeano: [
    [['piedra', 4], ['jugo', 1]], [['madera', 6], ['pan', 1]], [['baya', 5], ['pastel', 1]], [['carne', 2], ['estofado', 1]],
    [['lana', 2], ['semillas', 4]], [['trigo', 3], ['miel', 1]], [['hueso', 3], ['antorcha', 2]], [['hierro', 2], ['lingote', 1]],
    [['carbon', 3], ['vidrio', 1]], [['cristal', 1], ['pocion', 1]], [['pluma', 4], ['lana', 2]], [['madera', 10], ['cerca', 4]],
    [['oro', 2], ['estofado', 2]], [['arena', 8], ['botella', 2]],
  ],
  desierto: [
    [['arena', 8], ['vidrio', 2]], [['cactus', 3], ['jugo', 2]], [['aguijon', 2], ['pocion', 1]], [['hueso', 3], ['antorcha', 3]],
    [['baya', 4], ['botella-agua', 1]], [['piedra', 6], ['botella', 2]], [['carne', 2], ['carne-asada', 2]], [['lana', 2], ['cloro', 1]],
    [['oro', 3], ['lingote-oro', 1]], [['madera', 6], ['pan', 1]],
  ],
  nieve: [
    [['pez', 3], ['pez-asado', 2]], [['lana', 3], ['abrigo', 1]], [['carne', 3], ['estofado', 1]], [['madera', 8], ['fogata', 2]],
    [['hueso', 3], ['antorcha', 3]], [['cristal', 1], ['pocion', 1]], [['piedra', 5], ['carbon', 2]], [['baya', 5], ['jugo', 2]],
    [['pluma', 4], ['lana', 2]],
  ],
  selva: [
    [['madera', 6], ['bambu', 6]], [['baya', 4], ['platano', 3]], [['piedra', 6], ['cacao', 3]], [['cacao', 4], ['chocolate', 1]],
    [['hueso', 3], ['colmillo', 1]], [['bambu', 8], ['cerca-bambu', 6]], [['carne', 2], ['estofado', 1]], [['oro', 1], ['pocion-fuerza', 1]],
    [['pluma', 3], ['platano', 2]],
  ],
  hongos: [
    [['seta', 3], ['polvo-hada', 1]], [['baya', 5], ['petalo-luna', 1]], [['vidrio', 2], ['linterna', 1]], [['polvo-hada', 2], ['pocion-vision', 1]],
    [['miel', 2], ['pocion-regeneracion', 1]], [['cristal', 1], ['pocion', 2]], [['trigo', 3], ['pan', 2]], [['lingote-oro', 2], ['amuleto', 1]],
  ],
  minero: [
    [['carbon', 4], ['hierro', 1]], [['piedra', 10], ['carbon', 3]], [['hierro', 3], ['lingote', 1]], [['lingote', 3], ['pico-hierro', 1]],
    [['oro', 3], ['lingote-oro', 1]], [['pan', 2], ['hierro', 2]], [['madera', 10], ['antorcha', 4]], [['cristal', 2], ['pocion-piedra', 1]],
    [['carne-asada', 2], ['carbon', 4]],
  ],
  pescador: [
    [['pez', 3], ['pez-asado', 2]], [['madera', 8], ['cana', 1]], [['pez-mar', 2], ['estofado', 1]], [['lana', 3], ['botella', 2]],
    [['arena', 6], ['vidrio', 2]], [['cristal', 2], ['escafandra', 1]], [['hueso', 4], ['pez-mar', 2]], [['baya', 4], ['jugo', 2]],
    [['piedra', 6], ['pez', 2]], [['oro', 1], ['miel', 2]],
  ],
};
export const INTERIOR = { ancho: 9, alto: 7, puerta: 4 };   // casillas; la puerta va en la pared de abajo
export const ZONA_SIN_CONSTRUIR = 4;                       // casillas alrededor del punto de aparición

export const RECETAS = [
  { id: 'hacha', da: 'hacha', n: 1, pide: { madera: 3, piedra: 2 }, cat: 'herramientas' },
  { id: 'pico',  da: 'pico',  n: 1, pide: { madera: 3, piedra: 3 }, cat: 'herramientas' },
  { id: 'jugo',  da: 'jugo',  n: 1, pide: { baya: 4 }, cat: 'comida' },
  { id: 'abrigo', da: 'abrigo', n: 1, pide: { lana: 3, pluma: 3 }, cat: 'herramientas' },
  { id: 'fogata', da: 'fogata', n: 1, pide: { madera: 3, piedra: 2 }, cat: 'construccion' },
  { id: 'pocion', da: 'pocion', n: 1, pide: { gel: 2, baya: 2 }, cat: 'comida' },
  { id: 'mesa-pociones', da: 'mesa-pociones', n: 1, pide: { madera: 4, vidrio: 2, piedra: 2 }, cat: 'construccion' },
  // junto: solo se hace con esa construcción cerca
  { id: 'pocion-regeneracion', da: 'pocion-regeneracion', n: 1, pide: { 'botella-agua': 1, miel: 1, baya: 3 }, cat: 'pociones', junto: 'mesa-pociones' },
  { id: 'pala',  da: 'pala',  n: 1, pide: { madera: 3, piedra: 2 }, cat: 'herramientas' },
  { id: 'horno', da: 'horno', n: 1, pide: { piedra: 12, tierra: 6 }, cat: 'construccion' },
  { id: 'botella', da: 'botella', n: 1, pide: { vidrio: 1 }, cat: 'comida' },
  { id: 'cloro', da: 'cloro', n: 2, pide: { gel: 1, arena: 2 }, cat: 'comida' },
  { id: 'potable', da: 'botella-agua', n: 1, pide: { 'botella-salada': 1, cloro: 1 }, cat: 'comida' },
  { id: 'antorcha', da: 'antorcha', n: 3, pide: { madera: 1, carbon: 1 }, cat: 'herramientas' },
  { id: 'antorcha-gel', da: 'antorcha', n: 2, pide: { madera: 1, gel: 1 }, cat: 'herramientas' },
  { id: 'pico-hierro', da: 'pico-hierro', n: 1, pide: { madera: 2, lingote: 3 }, cat: 'herramientas' },
  { id: 'hacha-hierro', da: 'hacha-hierro', n: 1, pide: { madera: 2, lingote: 3 }, cat: 'herramientas' },
  { id: 'tijeras', da: 'tijeras', n: 1, pide: { piedra: 2, madera: 1 }, cat: 'herramientas' },
  { id: 'cana', da: 'cana', n: 1, pide: { madera: 3, lana: 1 }, cat: 'herramientas' },
  { id: 'cama', da: 'cama', n: 1, pide: { madera: 6, lana: 3 }, cat: 'construccion' },
  { id: 'barca', da: 'barca', n: 1, pide: { madera: 12, lana: 2 }, cat: 'herramientas' },
  { id: 'escafandra', da: 'escafandra', n: 1, pide: { vidrio: 2, lingote: 2, lana: 1 }, cat: 'herramientas' },
  { id: 'muro-madera', da: 'muro-madera', n: 4, pide: { madera: 2 }, cat: 'construccion' },
  { id: 'muro-piedra', da: 'muro-piedra', n: 4, pide: { piedra: 2 }, cat: 'construccion' },
  { id: 'cerca', da: 'cerca', n: 4, pide: { madera: 2 }, cat: 'construccion' },
  { id: 'camino', da: 'camino', n: 4, pide: { piedra: 1, arena: 1 }, cat: 'construccion' },
  { id: 'maceta', da: 'maceta', n: 2, pide: { tierra: 1, piedra: 1, semillas: 1 }, cat: 'construccion' },
  { id: 'mesa', da: 'mesa', n: 1, pide: { madera: 4 }, cat: 'construccion' },
  { id: 'banca', da: 'banca', n: 1, pide: { madera: 3 }, cat: 'construccion' },
  { id: 'pico-oro', da: 'pico-oro', n: 1, pide: { madera: 2, 'lingote-oro': 3 }, cat: 'herramientas' },
  { id: 'corazon-cristal', da: 'corazon-cristal', n: 1, pide: { fragmento: 3, 'lingote-oro': 2 }, cat: 'materiales' },
  { id: 'amuleto', da: 'amuleto', n: 1, pide: { 'gema-rey': 1, cristal: 3 }, cat: 'materiales' },
  { id: 'cofre', da: 'cofre', n: 1, pide: { madera: 8, piedra: 2 }, cat: 'construccion' },
  { id: 'linterna', da: 'linterna', n: 2, pide: { vidrio: 2, lingote: 1, 'polvo-hada': 1 }, cat: 'construccion' },
  { id: 'cerca-bambu', da: 'cerca-bambu', n: 4, pide: { bambu: 3 }, cat: 'construccion' },
  { id: 'pocion-vision', da: 'pocion-vision', n: 1, pide: { 'botella-agua': 1, 'petalo-luna': 2, 'polvo-hada': 1 }, cat: 'pociones', junto: 'mesa-pociones' },
  { id: 'pocion-fuerza', da: 'pocion-fuerza', n: 1, pide: { 'botella-agua': 1, colmillo: 1, cacao: 2 }, cat: 'pociones', junto: 'mesa-pociones' },
  { id: 'pocion-piedra', da: 'pocion-piedra', n: 1, pide: { 'botella-agua': 1, hierro: 2, seta: 1 }, cat: 'pociones', junto: 'mesa-pociones' },
  { id: 'casa',  da: 'casa',  n: 1, pide: { madera: 20, piedra: 10 }, cat: 'construccion' },
];

// Recursos del mundo: vida = golpes, radio = colisión en la base,
// reaparece = segundos para volver a salir.
export const RECURSOS = {
  arbol:   { vida: 4, radio: 13, suelta: ['madera', 2, 3], reaparece: 60, herramienta: 'arbol', extra: [['brote', 0.25]] },
  roca:    { vida: 6, radio: 14, suelta: ['piedra', 2, 3], reaparece: 90, herramienta: 'roca' },
  'veta-carbon': { vida: 6, radio: 13, suelta: ['carbon', 2, 3], reaparece: 240, herramienta: 'roca' },
  'veta-hierro': { vida: 8, radio: 13, suelta: ['hierro', 1, 2], reaparece: 300, herramienta: 'roca' },
  'veta-oro':    { vida: 10, radio: 13, suelta: ['oro', 1, 2], reaparece: 420, herramienta: 'roca' },
  'veta-cristal': { vida: 12, radio: 13, suelta: ['cristal', 1, 2], reaparece: 480, herramienta: 'roca' },
  arbusto: { vida: 1, radio: 11, suelta: ['baya', 1, 3], reaparece: 90 },
  // biomas
  cactus: { vida: 2, radio: 11, suelta: ['cactus', 1, 2], reaparece: 150, espinas: 2 },   // con la mano, pica
  'arbusto-seco': { vida: 1, radio: 10, suelta: ['madera', 1, 1], reaparece: 150 },
  'pino-nevado': { vida: 5, radio: 13, suelta: ['madera', 2, 3], reaparece: 90, herramienta: 'arbol' },
  'roca-nevada': { vida: 6, radio: 14, suelta: ['piedra', 2, 3], reaparece: 90, herramienta: 'roca', extra: [['hierro', 0.08]] },
  'arbol-muerto': { vida: 3, radio: 12, suelta: ['madera', 1, 2], reaparece: 150, herramienta: 'arbol', extra: [['carbon', 0.35]] },
  'roca-volcanica': { vida: 8, radio: 14, suelta: ['piedra', 2, 3], reaparece: 150, herramienta: 'roca', extra: [['carbon', 0.3], ['hierro', 0.15]] },
  // selva, bosque encantado y montañas. brilla: radio de la luz que dan de noche
  'arbol-selva': { vida: 5, radio: 14, suelta: ['madera', 2, 4], reaparece: 90, herramienta: 'arbol', extra: [['platano', 0.4], ['brote', 0.15]] },
  bambu: { vida: 2, radio: 10, suelta: ['bambu', 1, 3], reaparece: 70 },
  'arbusto-cacao': { vida: 1, radio: 11, suelta: ['cacao', 1, 2], reaparece: 120 },
  'arbol-encantado': { vida: 5, radio: 13, suelta: ['madera', 2, 3], reaparece: 90, herramienta: 'arbol', extra: [['polvo-hada', 0.3]], brilla: 75 },
  'hongo-gigante': { vida: 3, radio: 12, suelta: ['seta', 1, 3], reaparece: 120, extra: [['polvo-hada', 0.2]], brilla: 55 },
  'flor-luna': { vida: 1, radio: 9, suelta: ['petalo-luna', 1, 2], reaparece: 150, brilla: 45 },
  pino: { vida: 5, radio: 13, suelta: ['madera', 2, 3], reaparece: 90, herramienta: 'arbol' },
};

// Stats: cuánto bajan por segundo y cuánto recupera cada acción.
export const STATS = {
  max: 100,
  bajaComida: 0.25,   // ~6.5 min de llena a vacía
  bajaAgua: 0.38,     // ~4.5 min
  danoHambre: 1,      // vida por segundo con comida o agua en 0
  regenera: 0.3,      // vida por segundo si comida y agua > 60
  beber: 15,
  bajaOxigeno: 1.6,   // bajo el agua: ~1 min de aire
  subeOxigeno: 30,    // afuera se recupera rápido
  danoAhogo: 6,       // vida por segundo sin aire
};
// En barca se va más rápido que caminando.
export const VELOCIDAD_BARCA = 190;

// Criaturas. vida: daño que aguantan · velocidad en px/s · agresivo: 'siempre', 'noche' o nada (solo si la atacas)
// huye: escapa de los jugadores · vision: px a los que te ve · dano/alcance/espera: su ataque
// suelta: [item, mínimo, máximo] · escala: tamaño del dibujo · solo de noche: murciélago
export const CRIATURAS = {
  // crias: [mín, máx] de crías con las que aparece · protege: ataca a quien lastime a sus crías
  // mascota: matarla hace que los perros te gruñan · plural: para los avisos
  conejo:     { nombre: 'Conejito', plural: 'conejos', vida: 3, velocidad: 75, huye: true, crias: [1, 3], suelta: [['carne', 1, 2]], escala: 0.85, alto: 30 },
  gelatina:   { nombre: 'Gelatina', vida: 6, velocidad: 42, agresivo: 'noche', vision: 150, dano: 7, alcance: 24, espera: 1100, suelta: [['gel', 1, 2]], escala: 0.9, alto: 34 },
  hongo:      { nombre: 'Hongo gruñón', vida: 9, velocidad: 52, agresivo: 'siempre', vision: 125, dano: 10, alcance: 26, espera: 1250, suelta: [['seta', 1, 2], ['gel', 0, 1]], escala: 1, alto: 46 },
  oveja:      { nombre: 'Oveja', plural: 'ovejas', vida: 4, velocidad: 46, manso: true, crias: [1, 2], suelta: [['carne', 1, 2], ['lana', 1, 1]], escala: 0.95, alto: 40 },
  'oveja-pelada': { nombre: 'Oveja', plural: 'ovejas', vida: 4, velocidad: 52, manso: true, suelta: [['carne', 1, 2]], escala: 0.9, alto: 34 },
  // mascotas: no dan nada; tú decides. Si le hacen daño a sus crías, defienden.
  perro:      { nombre: 'Perrito', plural: 'perros', vida: 5, velocidad: 72, manso: true, mascota: true, sigue: true, protege: true, crias: [1, 2],
    vision: 170, dano: 4, alcance: 24, espera: 1100, suelta: [], escala: 0.9, alto: 36 },
  gato:       { nombre: 'Gatito', plural: 'gatos', vida: 5, velocidad: 60, manso: true, mascota: true, crias: [1, 2], suelta: [], escala: 0.85, alto: 32 },
  pajaro:     { nombre: 'Pajarito', plural: 'pájaros', vida: 2, velocidad: 130, huye: true, suelta: [['pluma', 1, 2]], escala: 0.7, alto: 26 },
  pececito:   { nombre: 'Pececito', plural: 'pececitos', vida: 2, velocidad: 50, manso: true, suelta: [['pez-mar', 0, 1]], escala: 0.7, alto: 30 },
  // los lobos cazan ovejas y conejos; de noche también a ti
  lobo:       { nombre: 'Lobo', plural: 'lobos', vida: 8, velocidad: 84, agresivo: 'noche', vision: 170, dano: 8, alcance: 26, espera: 1000, caza: ['oveja', 'oveja-pelada', 'conejo'], danoPresa: 3,
    protege: true, crias: [1, 2], suelta: [['carne', 1, 2]], escala: 1, alto: 40 },
  // embestida: se prepara (tiembla y brilla) y se lanza hacia donde estás; esquívala con dash
  esqueleto:  { nombre: 'Esqueleto', vida: 16, velocidad: 60, agresivo: 'siempre', vision: 200, dano: 12, alcance: 30, espera: 1100, suelta: [['hueso', 1, 2]], escala: 1.35, alto: 74,
    embestida: { distancia: 150, carga: 520, cada: 3600, vel: 390, dano: 15 } },
  // del mar
  tiburon:    { nombre: 'Tiburón', vida: 10, velocidad: 96, agresivo: 'siempre', vision: 230, dano: 8, alcance: 30, espera: 1600, acuatico: true, suelta: [['pez-mar', 2, 3]], escala: 1, alto: 30 },
  cangrejo:   { nombre: 'Cangrejo', vida: 5, velocidad: 58, agresivo: 'noche', vision: 140, dano: 5, alcance: 24, espera: 1000, suelta: [['carne', 1, 1]], escala: 0.85, alto: 28, delMar: true },
  medusa:     { nombre: 'Medusa', vida: 4, velocidad: 34, agresivo: 'siempre', vision: 150, dano: 6, alcance: 24, espera: 1200, suelta: [['gel', 1, 2]], escala: 0.9, alto: 44 },
  // en lo hondo de las cuevas
  // pisotón: golpe en área avisado con un círculo rojo
  golem:      { nombre: 'Gólem de cristal', vida: 30, velocidad: 34, agresivo: 'siempre', vision: 180, dano: 15, alcance: 42, espera: 1500, suelta: [['fragmento', 1, 1], ['cristal', 0, 1]], escala: 1.75, alto: 104,
    pisoton: { radio: 74, aviso: 900, cada: 5200, dano: 18 } },
  'rey-cristal': { nombre: 'Rey de Cristal', vida: 140, velocidad: 52, agresivo: 'siempre', vision: 420, dano: 16, alcance: 44, espera: 1500, jefe: true,
    suelta: [['gema-rey', 1, 1], ['lingote-oro', 2, 4], ['cristal', 2, 4]], escala: 2.6, alto: 156 },
  // escupe ácido desde lejos: se queda a distancia; el ácido deja un charco que quema
  sapo:       { nombre: 'Sapo ácido', plural: 'sapos', vida: 7, velocidad: 46, agresivo: 'siempre', vision: 260, dano: 3, alcance: 24, espera: 1200,
    distancia: [110, 190], escupe: { dano: 9, cada: 2400, vel: 240, radio: 22 }, charco: { dura: 4500, dano: 2, cada: 600, radio: 26 },
    suelta: [['gel', 1, 2]], escala: 0.95, alto: 40 },
  // desierto (veneno: vida por segundo durante seg)
  alacran:    { nombre: 'Alacrán', plural: 'alacranes', vida: 6, velocidad: 72, agresivo: 'siempre', vision: 150, dano: 4, alcance: 24, espera: 950,
    veneno: { dano: 1, seg: 5 }, suelta: [['aguijon', 0, 1]], escala: 0.9, alto: 34 },
  'alacran-mutado': { nombre: 'Alacrán mutado', plural: 'alacranes', vida: 18, velocidad: 62, agresivo: 'siempre', vision: 180, dano: 8, alcance: 32, espera: 1100,
    veneno: { dano: 2, seg: 6 }, suelta: [['aguijon', 1, 2], ['gel', 0, 1]], escala: 1.35, alto: 46 },
  lagartija:  { nombre: 'Lagartija', plural: 'lagartijas', vida: 2, velocidad: 115, huye: true, suelta: [['carne', 0, 1]], escala: 0.75, alto: 24 },
  // tundra
  'oso-polar': { nombre: 'Oso polar', plural: 'osos', vida: 24, velocidad: 56, agresivo: 'siempre', vision: 105, dano: 12, alcance: 32, espera: 1500,
    protege: true, crias: [1, 1], suelta: [['carne', 2, 4]], escala: 1.3, alto: 56 },
  'lobo-blanco': { nombre: 'Lobo blanco', plural: 'lobos', vida: 9, velocidad: 86, agresivo: 'siempre', vision: 180, dano: 8, alcance: 26, espera: 1000,
    caza: ['pinguino'], danoPresa: 3, protege: true, crias: [1, 2], suelta: [['carne', 1, 2]], escala: 1, alto: 40 },
  pinguino:   { nombre: 'Pingüino', plural: 'pingüinos', vida: 3, velocidad: 46, manso: true, crias: [1, 2], suelta: [['carne', 1, 1], ['pluma', 0, 1]], escala: 0.85, alto: 36 },
  // bioma muerto
  zombi:      { nombre: 'Zombi', plural: 'zombis', vida: 16, velocidad: 36, agresivo: 'siempre', vision: 170, dano: 10, alcance: 28, espera: 1300, suelta: [['hueso', 0, 1], ['carne', 0, 1]], escala: 1.18, alto: 66 },
  'esqueleto-fuego': { nombre: 'Esqueleto de fuego', plural: 'esqueletos', vida: 16, velocidad: 64, agresivo: 'siempre', vision: 210, dano: 11, alcance: 30, espera: 1100, suelta: [['hueso', 1, 2], ['carbon', 0, 1]], escala: 1.35, alto: 74,
    embestida: { distancia: 150, carga: 480, cada: 3400, vel: 400, dano: 14 } },
  'gelatina-lava': { nombre: 'Gelatina de lava', plural: 'gelatinas', vida: 8, velocidad: 40, agresivo: 'siempre', vision: 150, dano: 8, alcance: 24, espera: 1100, suelta: [['gel', 1, 2], ['carbon', 0, 1]], escala: 0.95, alto: 34 },
  murcielago: { nombre: 'Murciélago', vida: 4, velocidad: 92, agresivo: 'siempre', vision: 210, dano: 5, alcance: 26, espera: 900, suelta: [['gel', 0, 1]], escala: 0.9, alto: 60, noche: true },
  // selva
  jaguar:     { nombre: 'Jaguar', plural: 'jaguares', vida: 12, velocidad: 92, agresivo: 'noche', vision: 190, dano: 9, alcance: 28, espera: 1000, protege: true, crias: [1, 1],
    embestida: { distancia: 140, carga: 420, cada: 4200, vel: 460, dano: 11 }, suelta: [['carne', 1, 3]], escala: 1.05, alto: 42 },
  serpiente:  { nombre: 'Serpiente', plural: 'serpientes', vida: 5, velocidad: 54, agresivo: 'siempre', vision: 120, dano: 4, alcance: 24, espera: 1000,
    veneno: { dano: 1, seg: 6 }, suelta: [['colmillo', 0, 1]], escala: 0.9, alto: 26 },
  mono:       { nombre: 'Monito', plural: 'monos', vida: 4, velocidad: 88, huye: true, crias: [1, 2], suelta: [['platano', 0, 1]], escala: 0.9, alto: 40 },
  tucan:      { nombre: 'Tucán', plural: 'tucanes', vida: 2, velocidad: 125, huye: true, suelta: [['pluma', 1, 2]], escala: 0.75, alto: 30 },
  // bosque encantado
  ciervo:     { nombre: 'Ciervo de luna', plural: 'ciervos', vida: 6, velocidad: 80, huye: true, crias: [1, 2], suelta: [['carne', 1, 2], ['polvo-hada', 0, 1]], escala: 1.05, alto: 50 },
  hada:       { nombre: 'Hadita', plural: 'hadas', vida: 2, velocidad: 105, huye: true, suelta: [['polvo-hada', 1, 2]], escala: 0.7, alto: 44 },
  duende:     { nombre: 'Duende travieso', plural: 'duendes', vida: 8, velocidad: 74, agresivo: 'noche', vision: 220, dano: 5, alcance: 24, espera: 1100,
    distancia: [110, 190], escupe: { dano: 7, cada: 2300, vel: 300, radio: 22, proyectil: 'magia' }, suelta: [['polvo-hada', 0, 1], ['oro', 0, 1]], escala: 0.9, alto: 44 },
  espectro:   { nombre: 'Espectro', plural: 'espectros', vida: 12, velocidad: 58, agresivo: 'siempre', vision: 230, dano: 9, alcance: 28, espera: 1100,
    suelta: [['polvo-hada', 0, 1], ['gel', 0, 1]], escala: 1.15, alto: 64, noche: true },
  // montañas
  cabra:      { nombre: 'Cabra', plural: 'cabras', vida: 5, velocidad: 70, manso: true, crias: [1, 2], suelta: [['carne', 1, 2], ['lana', 0, 1]], escala: 0.95, alto: 40 },
  aguila:     { nombre: 'Águila', plural: 'águilas', vida: 6, velocidad: 118, agresivo: 'siempre', vision: 240, dano: 6, alcance: 26, espera: 1100, suelta: [['pluma', 1, 3], ['carne', 0, 1]], escala: 1, alto: 58 },
  troll:      { nombre: 'Trol de montaña', plural: 'troles', vida: 40, velocidad: 38, agresivo: 'siempre', vision: 170, dano: 16, alcance: 44, espera: 1500,
    pisoton: { radio: 80, aviso: 1000, cada: 5600, dano: 18 }, suelta: [['piedra', 2, 4], ['hierro', 1, 2], ['oro', 0, 2]], escala: 1.7, alto: 100 },
  // ---------- de las fortalezas ----------
  // escupe.proyectil: cómo se ve lo que lanza (flecha, nieve, fuego, magia, arena, bala); escudo: parte del
  // daño que para si le pegas de frente; lanza: los jefes, además de pegar, lanzan cosas desde lejos;
  // invoca: a media vida llama ayuda; teletransporte: desaparece y sale en otro lado.
  'esqueleto-arquero': { nombre: 'Esqueleto arquero', plural: 'esqueletos', vida: 12, velocidad: 52, agresivo: 'siempre', vision: 290, dano: 6, alcance: 28, espera: 1200,
    distancia: [130, 230], escupe: { dano: 9, cada: 2200, vel: 430, radio: 18, proyectil: 'flecha' }, suelta: [['hueso', 1, 2], ['pluma', 0, 2]], escala: 1.3, alto: 72 },
  caballero:  { nombre: 'Caballero esqueleto', plural: 'caballeros', vida: 30, velocidad: 46, agresivo: 'siempre', vision: 220, dano: 14, alcance: 34, espera: 1400, escudo: 0.5,
    embestida: { distancia: 160, carga: 600, cada: 4200, vel: 380, dano: 16 }, suelta: [['hueso', 1, 2], ['lingote', 0, 1]], escala: 1.45, alto: 80 },
  'rey-caido': { nombre: 'Rey Caído', vida: 240, velocidad: 50, agresivo: 'siempre', vision: 380, dano: 18, alcance: 48, espera: 1500, jefe: true, escudo: 0.25,
    invoca: { tipo: 'caballero', n: 2 }, embestida: { distancia: 200, carga: 700, cada: 5200, vel: 420, dano: 20 },
    suelta: [['espada-real', 1, 1], ['lingote-oro', 2, 4], ['oro', 3, 6]], escala: 2.3, alto: 130 },
  momia:      { nombre: 'Momia', plural: 'momias', vida: 20, velocidad: 34, agresivo: 'siempre', vision: 190, dano: 10, alcance: 30, espera: 1300, veneno: { dano: 1, seg: 4 },
    suelta: [['lana', 1, 2], ['hueso', 0, 1]], escala: 1.2, alto: 66 },
  faraon:     { nombre: 'Faraón', vida: 230, velocidad: 44, agresivo: 'siempre', vision: 380, dano: 16, alcance: 44, espera: 1500, jefe: true, veneno: { dano: 2, seg: 5 },
    invoca: { tipo: 'momia', n: 3 }, lanza: { dano: 12, cada: 3200, vel: 260, radio: 34, proyectil: 'arena' },
    suelta: [['cetro-sol', 1, 1], ['oro', 4, 8], ['lingote-oro', 1, 3]], escala: 2, alto: 116 },
  'muneco-nieve': { nombre: 'Muñeco de nieve', plural: 'muñecos', vida: 10, velocidad: 40, agresivo: 'siempre', vision: 270, dano: 5, alcance: 26, espera: 1200,
    distancia: [120, 210], escupe: { dano: 8, cada: 2000, vel: 300, radio: 22, proyectil: 'nieve' }, suelta: [['carbon', 0, 2]], escala: 1.1, alto: 60 },
  yeti:       { nombre: 'Yeti', vida: 280, velocidad: 58, agresivo: 'siempre', vision: 380, dano: 20, alcance: 50, espera: 1500, jefe: true,
    invoca: { tipo: 'lobo-blanco', n: 2 }, pisoton: { radio: 92, aviso: 900, cada: 4800, dano: 20 }, embestida: { distancia: 200, carga: 650, cada: 6000, vel: 430, dano: 18 },
    suelta: [['hacha-hielo', 1, 1], ['abrigo', 1, 1], ['carne', 3, 5]], escala: 2.4, alto: 136 },
  'demonio-fuego': { nombre: 'Demonio de fuego', plural: 'demonios', vida: 14, velocidad: 78, agresivo: 'siempre', vision: 220, dano: 9, alcance: 26, espera: 900,
    veneno: { dano: 1, seg: 3 }, suelta: [['carbon', 1, 2]], escala: 1, alto: 52 },
  'dragon-ceniza': { nombre: 'Dragón de ceniza', vida: 300, velocidad: 46, agresivo: 'siempre', vision: 400, dano: 20, alcance: 54, espera: 1500, jefe: true,
    lanza: { dano: 14, cada: 2600, vel: 300, radio: 34, proyectil: 'fuego', charco: { dura: 4000, dano: 3, cada: 600, radio: 30 } },
    pisoton: { radio: 96, aviso: 1000, cada: 5600, dano: 20 }, suelta: [['colmillo-dragon', 1, 1], ['cristal', 2, 4], ['carbon', 3, 6]], escala: 2.6, alto: 150 },
  bandido:    { nombre: 'Bandido', plural: 'bandidos', vida: 14, velocidad: 70, agresivo: 'siempre', vision: 200, dano: 9, alcance: 28, espera: 1000,
    suelta: [['oro', 0, 2], ['pan', 0, 1]], escala: 1, alto: 58 },
  'bandido-arquero': { nombre: 'Bandido arquero', plural: 'bandidos', vida: 10, velocidad: 62, agresivo: 'siempre', vision: 280, dano: 5, alcance: 26, espera: 1100,
    distancia: [130, 220], escupe: { dano: 8, cada: 2100, vel: 430, radio: 18, proyectil: 'flecha' }, suelta: [['oro', 0, 1], ['pluma', 0, 2]], escala: 1, alto: 58 },
  'jefe-bandido': { nombre: 'El Tuerto', vida: 190, velocidad: 66, agresivo: 'siempre', vision: 360, dano: 16, alcance: 42, espera: 1200, jefe: true,
    invoca: { tipo: 'bandido', n: 2 }, embestida: { distancia: 180, carga: 500, cada: 4000, vel: 460, dano: 16 },
    suelta: [['daga-bandido', 1, 1], ['oro', 5, 9], ['pan', 1, 3]], escala: 1.6, alto: 92 },
  pirata:     { nombre: 'Pirata esqueleto', plural: 'piratas', vida: 16, velocidad: 62, agresivo: 'siempre', vision: 220, dano: 11, alcance: 30, espera: 1100,
    suelta: [['hueso', 0, 1], ['oro', 0, 2]], escala: 1.3, alto: 72 },
  'capitan-pirata': { nombre: 'Capitán Fantasma', vida: 230, velocidad: 56, agresivo: 'siempre', vision: 380, dano: 17, alcance: 46, espera: 1400, jefe: true,
    invoca: { tipo: 'pirata', n: 2 }, lanza: { dano: 13, cada: 3000, vel: 330, radio: 32, proyectil: 'bala' },
    suelta: [['sable-pirata', 1, 1], ['oro', 5, 9], ['pez-mar', 2, 4]], escala: 2.1, alto: 120 },
  'mago-oscuro': { nombre: 'Mago Oscuro', vida: 200, velocidad: 44, agresivo: 'siempre', vision: 400, dano: 12, alcance: 40, espera: 1500, jefe: true,
    invoca: { tipo: 'esqueleto', n: 3 }, lanza: { dano: 12, cada: 1800, vel: 340, radio: 28, proyectil: 'magia' }, teletransporte: { cada: 5500 },
    suelta: [['baculo-oscuro', 1, 1], ['cristal', 2, 4], ['pocion', 1, 2]], escala: 1.7, alto: 96 },
  // de los pueblos: no pelean (no se les puede hacer daño) y truecan cosas por otras
  aldeano:    { nombre: 'Aldeano', plural: 'aldeanos', vida: 20, velocidad: 38, manso: true, aldeano: 'aldeano', suelta: [], escala: 1, alto: 58 },
  pescador:   { nombre: 'Pescador', plural: 'pescadores', vida: 20, velocidad: 36, manso: true, aldeano: 'pescador', suelta: [], escala: 1, alto: 58 },
  // ganado de las aldeas
  vaca:       { nombre: 'Vaca', plural: 'vacas', vida: 8, velocidad: 32, manso: true, crias: [1, 1], suelta: [['carne', 2, 3]], escala: 1.15, alto: 46 },
  gallina:    { nombre: 'Gallina', plural: 'gallinas', vida: 3, velocidad: 52, manso: true, crias: [1, 3], suelta: [['pluma', 1, 2], ['carne', 0, 1]], escala: 0.75, alto: 32 },
};
// Crías: siguen a su mamá y a los `crece` segundos son adultas. vida: parte de la vida del adulto.
// Si alguien mata a una cría o a una mascota, esa especie le tiene miedo `miedo` segundos.
export const CRIAS = { probabilidad: 0.7, escala: 0.6, vida: 0.4, crece: 360, llora: 6, miedo: 300 };

// Dash: distancia en px, duración en ms, espera entre dashes y tiempo sin recibir daño.
export const DASH = { distancia: 100, duracion: 150, espera: 900, invulnerable: 230 };
// Combo de 3: el 2.º y 3.º golpe salen más rápido (rapido × espera) si llegan a tiempo (ventana ms);
// el 3.º pega más (dano ×), empuja (px) y aturde (ms); después hay que esperar un poco más (descanso ×).
export const COMBO = { ventana: 500, rapido: 0.7, dano: 1.6, empuje: 38, aturde: 450, descanso: 1.3 };

// Aparecen alrededor de cada jugador, fuera de la pantalla, y se van cuando nadie está cerca.
// En casillas. zonaSegura: alrededor del punto de aparición no entran las agresivas.
export const POBLACION = { radio: 24, cercaMin: 15, cercaMax: 22, lejos: 38, dia: 7, noche: 13, zonaSegura: 10, maximo: 160, cueva: 5, fondo: 7, tiburones: 2 };

// Excavar el piso donde estás parado. vida: golpes con la mano · suelta: [item, mín, máx]
// extra: minerales que a veces salen. Al acabarse, la casilla se vuelve del tipo que más
// abunde alrededor (tierra, roca o arena), nunca agua.
export const EXCAVAR = {
  [TERRENO.ARENA]:  { vida: 3, suelta: ['arena', 1, 2] },
  [TERRENO.PASTO]:  { vida: 3, suelta: ['tierra', 1, 2], extra: [['semillas', 0.22]] },
  [TERRENO.BOSQUE]: { vida: 3, suelta: ['tierra', 1, 2], extra: [['semillas', 0.15], ['brote', 0.08]] },
  [TERRENO.TIERRA]: { vida: 3, suelta: ['tierra', 1, 2] },
  [TERRENO.SELVA]:  { vida: 3, suelta: ['tierra', 1, 2], extra: [['semillas', 0.12], ['cacao', 0.06]] },
  [TERRENO.MUSGO]:  { vida: 3, suelta: ['tierra', 1, 2], extra: [['semillas', 0.12], ['polvo-hada', 0.04]] },
  [TERRENO.ROCA]:   { vida: 5, suelta: ['piedra', 1, 2], extra: [['carbon', 0.18], ['hierro', 0.08]] },
};

// Horno: cada horneada usa 1 de fuego (la madera da 1, el carbón da 2). segundos: lo que tarda.
export const HORNO = {
  vidrio:  { da: 'vidrio', n: 1, pide: { arena: 2 }, segundos: 4, cat: 'materiales' },
  lingote: { da: 'lingote', n: 1, pide: { hierro: 2 }, segundos: 6, cat: 'materiales' },
  'lingote-oro': { da: 'lingote-oro', n: 1, pide: { oro: 2 }, segundos: 8, cat: 'materiales' },
  carne:   { da: 'carne-asada', n: 1, pide: { carne: 1 }, segundos: 3, cat: 'comida' },
  pan:     { da: 'pan', n: 1, pide: { trigo: 3 }, segundos: 5, cat: 'comida' },
  pez:     { da: 'pez-asado', n: 1, pide: { pez: 1 }, segundos: 3, cat: 'comida' },
  'pez-mar': { da: 'pez-asado', n: 1, pide: { 'pez-mar': 1 }, segundos: 3, cat: 'comida' },
  chocolate: { da: 'chocolate', n: 2, pide: { cacao: 3, miel: 1 }, segundos: 5, cat: 'comida' },
};
// Secciones de los menús de Craftear y del horno.
export const CATEGORIAS = [['herramientas', 'Herramientas'], ['comida', 'Comida y salud'], ['pociones', 'Pociones'], ['construccion', 'Construcción'], ['materiales', 'Materiales']];

// Plantas: etapas de crecimiento (la última es la planta madura) y segundos por etapa.
// suelo: dónde se puede plantar. El trigo se cosecha; el árbol se tala como cualquier árbol.
export const PLANTAS = {
  trigo:    { etapas: 3, segundos: 80, suelo: [TERRENO.TIERRA, TERRENO.PASTO, TERRENO.BOSQUE, TERRENO.SELVA, TERRENO.MUSGO], cosecha: [['trigo', 1, 3], ['semillas', 1, 2]] },
  arbolito: { etapas: 3, segundos: 100, suelo: [TERRENO.TIERRA, TERRENO.PASTO, TERRENO.BOSQUE, TERRENO.SELVA, TERRENO.MUSGO], vida: 4, suelta: [['madera', 2, 3], ['brote', 0, 1]] },
};

// Ovejas: con tijeras sueltan lana y les vuelve a crecer.
export const TRASQUILAR = { lana: [1, 3], vuelve: 180 };

// Pesca: el pez pica entre min y max ms después de lanzar; hay que jalar dentro de la ventana.
export const PESCA = { min: 2000, max: 6000, ventana: 1300 };
export const COMBUSTIBLE = { carbon: 2, madera: 1 };
export const COLA_HORNO = 8;

// Cuevas: entradas fijas en la isla y el interior generado al azar (igual para todos).
// botin: [item, mínimo, máximo, probabilidad] · cada jugador vacía cada cofre una vez.
// Buceo: manchas de agua honda en el mar; abajo hay un fondo generado al azar (como las cuevas)
// con un barco hundido que se entra como una casa.
export const BUCEO = { cantidad: 8 };
export const BARCOS = {
  ancho: 13, alto: 8, cofres: 3,
  botin: [['lingote', 1, 3, 0.7], ['pocion', 1, 2, 0.6], ['carbon', 2, 4, 0.5], ['vidrio', 1, 2, 0.4],
    ['antorcha', 2, 3, 0.5], ['botella-agua', 1, 2, 0.6], ['cloro', 1, 2, 0.4], ['pez-asado', 1, 3, 0.5]],
};

// Capas de las cuevas: cada cueva tiene una escalera a las Profundidades y de ahí otra al Abismo.
// vetas: [tipo, probabilidad] en el piso pegado a la pared.
export const CAPAS = {
  profundo: { nombre: 'Profundidades', vetas: [['veta-hierro', 0.05], ['veta-oro', 0.035], ['veta-carbon', 0.025]], cofres: 2, golem: 0.15 },
  abismo:   { nombre: 'Abismo', vetas: [['veta-oro', 0.03], ['veta-cristal', 0.04]], cofres: 0, golem: 0.35 },
};
// El golpe en área del jefe: radio en px, aviso antes del golpe (ms) y cada cuánto.
export const JEFE = { radio: 95, aviso: 1000, cada: 9000, cadaEnojado: 6000 };
// Misión: el paso en el que vas (se guarda) y lo que dice en pantalla.
export const MISION = {
  nombre: 'El Rey de Cristal',
  pasos: [
    'Baja a las Profundidades (busca la escalera dentro de una cueva)',
    'Derrota gólems de cristal y junta 3 fragmentos',
    'Craftea el Corazón de cristal (3 fragmentos + 2 lingotes de oro)',
    'Úsalo en el altar del Abismo',
    'Derrota al Rey de Cristal',
    '¡Misión cumplida! Craftea el Amuleto del Rey',
  ],
};
// Misiones de los mundos infinitos: cada quien las cumple en su mundo y recibe su premio al momento.
// tipo: visitar (llegar a un sitio), trocar, runa, mazmorra (abrir su tesoro), jefe o todas (los 7 jefes).
export const MISIONES = [
  { id: 'aldea', texto: 'Encuentra una aldea', tipo: 'visitar', sitio: 'aldea', premio: [['pan', 3], ['miel', 1]] },
  { id: 'trueque', texto: 'Haz un trueque con un aldeano', tipo: 'trocar', premio: [['miel', 2]] },
  { id: 'runas', texto: 'Toca el altar de un círculo de runas', tipo: 'runa', premio: [['pocion', 1]] },
  { id: 'puerto', texto: 'Llega a un pueblo del mar', tipo: 'visitar', sitio: 'muelle', premio: [['pez-asado', 3]] },
  { id: 'mazmorra', texto: 'Abre el tesoro de una mazmorra', tipo: 'mazmorra', premio: [['lingote-oro', 1], ['pocion', 1]] },
  { id: 'tuerto', texto: 'Vence a El Tuerto (campamento de bandidos, en la pradera)', tipo: 'jefe', jefe: 'jefe-bandido', premio: [['pocion-regeneracion', 1], ['oro', 3]] },
  { id: 'rey', texto: 'Vence al Rey Caído (castillo, en la pradera)', tipo: 'jefe', jefe: 'rey-caido', premio: [['pocion-regeneracion', 2], ['lingote-oro', 2]] },
  { id: 'faraon', texto: 'Vence al Faraón (pirámide, en el desierto)', tipo: 'jefe', jefe: 'faraon', premio: [['pocion-regeneracion', 2], ['oro', 5]] },
  { id: 'yeti', texto: 'Vence al Yeti (fortaleza de hielo, en la tundra)', tipo: 'jefe', jefe: 'yeti', premio: [['pocion-regeneracion', 2], ['estofado', 2]] },
  { id: 'capitan', texto: 'Vence al Capitán Fantasma (barco fantasma, en mar abierto)', tipo: 'jefe', jefe: 'capitan-pirata', premio: [['pocion-regeneracion', 2], ['oro', 6]] },
  { id: 'dragon', texto: 'Vence al Dragón de ceniza (templo de lava, en el bioma muerto)', tipo: 'jefe', jefe: 'dragon-ceniza', premio: [['pocion-regeneracion', 3], ['cristal', 3]] },
  { id: 'mago', texto: 'Vence al Mago Oscuro (torre del mago)', tipo: 'jefe', jefe: 'mago-oscuro', premio: [['pocion-regeneracion', 3], ['corazon-cristal', 1]] },
  { id: 'selva', texto: 'Entra a la selva', tipo: 'bioma', bioma: 'selva', premio: [['platano', 4], ['cacao', 3]] },
  { id: 'encantado', texto: 'Entra al bosque encantado', tipo: 'bioma', bioma: 'encantado', premio: [['polvo-hada', 2], ['pocion-vision', 1]] },
  { id: 'montanas', texto: 'Sube a las montañas', tipo: 'bioma', bioma: 'montanas', premio: [['lingote', 2], ['pocion-piedra', 1]] },
  { id: 'leyenda', texto: 'Vence a los 7 jefes', tipo: 'todas', premio: [['amuleto', 1], ['lingote-oro', 5]] },
];

// Con el amuleto pegas más fuerte y recibes menos daño.
export const AMULETO = { dano: 1.5, defensa: 0.8 };

export const CUEVAS = {
  cantidad: 10, ancho: 44, alto: 34, cofres: 3,
  botin: [['carbon', 2, 5, 1], ['hierro', 1, 3, 0.9], ['lingote', 1, 2, 0.45], ['pocion', 1, 2, 0.6],
    ['vidrio', 1, 3, 0.45], ['botella-agua', 1, 2, 0.5], ['antorcha', 2, 4, 0.6], ['cloro', 1, 3, 0.4]],
};

// Un día del juego dura 20 minutos reales. Horas del juego.
export const DIA = { minutosReales: 20, anochece: 19.5, amanece: 5.5 };
export const horaDelJuego = (ms = Date.now()) => Math.floor(ms / ((DIA.minutosReales * 60000) / 1440)) % 1440;   // minutos 0–1439
export const esDeNoche = (minutos) => { const h = minutos / 60; return h >= DIA.anochece || h < DIA.amanece; };
// 0 de día, 1 de noche cerrada; sube y baja suave al atardecer y al amanecer
export function oscuridad(minutos) {
  const h = minutos / 60;
  if (h >= DIA.amanece + 1 && h < DIA.anochece - 1) return 0;
  if (h >= DIA.anochece || h < DIA.amanece) return 1;
  if (h < DIA.amanece + 1) return 1 - (h - DIA.amanece);
  return h - (DIA.anochece - 1);
}

export const SEMILLA_POR_DEFECTO = 20261211;
