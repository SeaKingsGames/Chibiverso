// Reglas del juego que usan igual el servidor y el cliente.

export const TILE = 32;          // px por casilla
export const CHUNK = 16;         // casillas por lado de cada chunk
export const MUNDO = 256;        // casillas por lado del mundo (isla)
export const VELOCIDAD = 140;    // px por segundo caminando
export const RADIO_JUGADOR = 9;  // colisión en los pies
export const ALCANCE = 50;       // px para golpear o beber
export const ALCANCE_RECOGER = 26;
export const ESPERA_GOLPE = 350; // ms entre golpes
export const CASILLAS_INVENTARIO = 10;

export const TERRENO = { HONDA: 0, BAJA: 1, ARENA: 2, PASTO: 3, BOSQUE: 4 };

export const CLASES = {
  guerrero:   { nombre: 'Guerrero',   fuerte: 'Defensa y cuerpo a cuerpo' },
  sanadora:   { nombre: 'Sanadora',   fuerte: 'Curar' },
  mago:       { nombre: 'Mago',       fuerte: 'Magia' },
  arquero:    { nombre: 'Arquero',    fuerte: 'Daño a distancia' },
  cientifica: { nombre: 'Científica', fuerte: 'Crafteo y naves' },
};

// herramienta: tipo de recurso donde sirve · dano: golpes que quita · extra: material de más
// usos: golpes antes de romperse
export const ITEMS = {
  madera: { nombre: 'Madera', pila: 64 },
  piedra: { nombre: 'Piedra', pila: 64 },
  baya:   { nombre: 'Baya',   pila: 64, comida: 12, agua: 3 },
  jugo:   { nombre: 'Jugo de bayas', pila: 16, comida: 6, agua: 18 },
  hacha:  { nombre: 'Hacha de piedra', pila: 1, herramienta: 'arbol', dano: 2, extra: 1, usos: 40 },
  pico:   { nombre: 'Pico de piedra',  pila: 1, herramienta: 'roca',  dano: 2, extra: 1, usos: 40 },
  casa:   { nombre: 'Casa de madera', pila: 1, coloca: 'casa' },
  cofre:  { nombre: 'Cofre', pila: 5, coloca: 'cofre' },
};

// Lo que se construye sobre la grilla. ancho/alto en casillas.
// La casa tiene la puerta en la casilla del centro de abajo y un interior propio.
export const ESTRUCTURAS = {
  casa:  { nombre: 'Casa de madera', ancho: 3, alto: 2, puerta: 1, maximoPorJugador: 1 },
  cofre: { nombre: 'Cofre', ancho: 1, alto: 1, casillas: 15 },
};
export const INTERIOR = { ancho: 9, alto: 7, puerta: 4 };   // casillas; la puerta va en la pared de abajo
export const ZONA_SIN_CONSTRUIR = 4;                       // casillas alrededor del punto de aparición

export const RECETAS = [
  { id: 'hacha', da: 'hacha', n: 1, pide: { madera: 3, piedra: 2 } },
  { id: 'pico',  da: 'pico',  n: 1, pide: { madera: 3, piedra: 3 } },
  { id: 'jugo',  da: 'jugo',  n: 1, pide: { baya: 4 } },
  { id: 'cofre', da: 'cofre', n: 1, pide: { madera: 8, piedra: 2 } },
  { id: 'casa',  da: 'casa',  n: 1, pide: { madera: 20, piedra: 10 } },
];

// Recursos del mundo: vida = golpes, radio = colisión en la base,
// reaparece = segundos para volver a salir.
export const RECURSOS = {
  arbol:   { vida: 4, radio: 13, suelta: ['madera', 2, 3], reaparece: 60 },
  roca:    { vida: 6, radio: 14, suelta: ['piedra', 2, 3], reaparece: 90 },
  arbusto: { vida: 1, radio: 11, suelta: ['baya', 2, 4], reaparece: 45 },
};

// Stats: cuánto bajan por segundo y cuánto recupera cada acción.
export const STATS = {
  max: 100,
  bajaComida: 0.18,   // ~9 min de llena a vacía
  bajaAgua: 0.28,     // ~6 min
  danoHambre: 1,      // vida por segundo con comida o agua en 0
  regenera: 0.5,      // vida por segundo si comida y agua > 60
  beber: 20,
};

export const SEMILLA_POR_DEFECTO = 20261211;
