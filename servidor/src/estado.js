// Lo que se sincroniza solo con todos los jugadores (Colyseus manda los cambios).
import { schema, t } from '@colyseus/schema';

export const Jugador = schema({
  nombre: t.string(),
  clase: t.string(),
  x: t.number(),
  y: t.number(),
  dir: t.int8(),      // -1 izquierda, 1 derecha
  mov: t.boolean(),   // caminando
  vida: t.uint8(),
  comida: t.uint8(),
  agua: t.uint8(),
  equipo: t.string(),   // herramienta en la mano ('' si nada)
  barca: t.boolean(),   // va en barca
  oxigeno: t.uint8(),
  ausente: t.boolean(),   // se le cortó la conexión: su lugar se guarda un rato
  creativo: t.boolean(),  // en modo creativo (no le hacen daño ni le da hambre)
}, 'Jugador');

export const Planta = schema({
  tipo: t.string(),
  tx: t.int32(),
  ty: t.int32(),
  etapa: t.uint8(),
}, 'Planta');

export const Criatura = schema({
  tipo: t.string(),
  x: t.number(),
  y: t.number(),
  dir: t.int8(),
  vida: t.uint8(),
  cria: t.boolean(),   // es una cría (más chiquita, sigue a su mamá)
  animo: t.uint8(),    // 0 normal · 1 llora · 2 asustada · 3 gruñe o defiende
}, 'Criatura');

export const Drop = schema({
  item: t.string(),
  n: t.uint8(),
  x: t.number(),
  y: t.number(),
}, 'Drop');

export const Estructura = schema({
  tipo: t.string(),
  tx: t.int32(),
  ty: t.int32(),
  dueno: t.string(),   // nombre del dueño, para mostrarlo
  lugar: t.int16(),    // casa: qué interior le toca
  texto: t.string(),   // letrero o aldeano con misión: lo que escribió quien lo puso
}, 'Estructura');

export const EstadoMundo = schema({
  semilla: t.uint32(),
  biomas: t.boolean(),        // los mundos de los jugadores tienen biomas
  jugadores: t.map(Jugador),
  drops: t.map(Drop),
  agotados: t.map('uint8'),   // id del recurso -> 1 mientras no reaparece
  estructuras: t.map(Estructura),
  criaturas: t.map(Criatura),
  suelo: t.map('uint8'),
  plantas: t.map(Planta),     // "tx,ty" -> lo sembrado      // casillas excavadas "tx,ty" -> tipo de terreno
  hora: t.uint16(),           // minutos del día del juego (0–1439)
}, 'EstadoMundo');
