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

export const ITEMS = {
  madera: { nombre: 'Madera', pila: 64 },
  piedra: { nombre: 'Piedra', pila: 64 },
  baya:   { nombre: 'Baya',   pila: 64, comida: 12, agua: 3 },
};

// Recursos del mundo: vida = golpes, radio = colisión en la base,
// reaparece = segundos para volver a salir.
export const RECURSOS = {
  arbol:   { vida: 3, radio: 13, suelta: ['madera', 2, 3], reaparece: 60 },
  roca:    { vida: 4, radio: 14, suelta: ['piedra', 2, 3], reaparece: 90 },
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
