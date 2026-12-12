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
  baya:   { nombre: 'Baya',   pila: 64, comida: 12, agua: 3 },
  jugo:   { nombre: 'Jugo de bayas', pila: 16, comida: 6, agua: 18 },
  carne:  { nombre: 'Carne', pila: 32, comida: 22 },
  seta:   { nombre: 'Seta', pila: 32, comida: 9, agua: 4 },
  gel:    { nombre: 'Gel', pila: 64 },
  pocion: { nombre: 'Poción de vida', pila: 10, cura: 30 },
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
  { id: 'pocion', da: 'pocion', n: 1, pide: { gel: 2, baya: 2 } },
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

// Criaturas. vida: daño que aguantan · velocidad en px/s · agresivo: 'siempre', 'noche' o nada (solo si la atacas)
// huye: escapa de los jugadores · vision: px a los que te ve · dano/alcance/espera: su ataque
// suelta: [item, mínimo, máximo] · escala: tamaño del dibujo · solo de noche: murciélago
export const CRIATURAS = {
  conejo:     { nombre: 'Conejito', vida: 3, velocidad: 75, huye: true, suelta: [['carne', 1, 2]], escala: 0.85, alto: 30 },
  gelatina:   { nombre: 'Gelatina', vida: 6, velocidad: 42, agresivo: 'noche', vision: 150, dano: 6, alcance: 24, espera: 1100, suelta: [['gel', 1, 2]], escala: 0.9, alto: 34 },
  hongo:      { nombre: 'Hongo gruñón', vida: 9, velocidad: 52, agresivo: 'siempre', vision: 125, dano: 9, alcance: 26, espera: 1250, suelta: [['seta', 1, 2], ['gel', 0, 1]], escala: 1, alto: 46 },
  murcielago: { nombre: 'Murciélago', vida: 4, velocidad: 92, agresivo: 'siempre', vision: 210, dano: 5, alcance: 26, espera: 900, suelta: [['gel', 0, 1]], escala: 0.9, alto: 60, noche: true },
};
// Aparecen alrededor de cada jugador, fuera de la pantalla, y se van cuando nadie está cerca.
// En casillas. zonaSegura: alrededor del punto de aparición no entran las agresivas.
export const POBLACION = { radio: 24, cercaMin: 15, cercaMax: 22, lejos: 38, dia: 6, noche: 10, zonaSegura: 10, maximo: 140 };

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
