// Guardado de jugadores en SQLite (viene incluido en Node 22.13+).
// Cada navegador recibe un identificador firmado con una llave que solo
// existe en el servidor, así que nadie puede inventarse el de otra persona.
import { DatabaseSync } from 'node:sqlite';
import { createHmac, randomUUID, randomBytes, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = process.env.DATOS_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'datos');
fs.mkdirSync(DIR, { recursive: true });

function leerSecreto() {
  if (process.env.SECRETO) return process.env.SECRETO;
  const archivo = path.join(DIR, 'secreto.txt');
  if (!fs.existsSync(archivo)) fs.writeFileSync(archivo, randomBytes(32).toString('hex'), { mode: 0o600 });
  return fs.readFileSync(archivo, 'utf8').trim();
}
const SECRETO = leerSecreto();

const db = new DatabaseSync(path.join(DIR, 'chibiverso.db'));
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS jugadores (
    id TEXT PRIMARY KEY,
    datos TEXT NOT NULL,
    actualizado INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS estructuras (
    id TEXT PRIMARY KEY,
    tipo TEXT NOT NULL,
    tx INTEGER NOT NULL,
    ty INTEGER NOT NULL,
    dueno_id TEXT NOT NULL,
    dueno_nombre TEXT NOT NULL,
    lugar INTEGER NOT NULL DEFAULT -1,
    datos TEXT NOT NULL DEFAULT '{}'
  );
  CREATE TABLE IF NOT EXISTS suelo (
    tx INTEGER NOT NULL,
    ty INTEGER NOT NULL,
    tipo INTEGER NOT NULL,
    PRIMARY KEY (tx, ty)
  );
`);
const todoSuelo = db.prepare('SELECT tx, ty, tipo FROM suelo');
db.exec(`CREATE TABLE IF NOT EXISTS plantas (
  tx INTEGER NOT NULL, ty INTEGER NOT NULL, tipo TEXT NOT NULL, plantada INTEGER NOT NULL,
  PRIMARY KEY (tx, ty)
)`);
const todasPlantas = db.prepare('SELECT tx, ty, tipo, plantada FROM plantas');
const escribirPlanta = db.prepare(`
  INSERT INTO plantas (tx, ty, tipo, plantada) VALUES (?, ?, ?, ?)
  ON CONFLICT(tx, ty) DO UPDATE SET tipo = excluded.tipo, plantada = excluded.plantada
`);
const borrarPlantaSql = db.prepare('DELETE FROM plantas WHERE tx = ? AND ty = ?');
export function cargarPlantas() { return todasPlantas.all(); }
export function guardarPlanta(pl) { escribirPlanta.run(pl.tx, pl.ty, pl.tipo, pl.plantada); }
export function borrarPlanta(tx, ty) { borrarPlantaSql.run(tx, ty); }
const escribirSuelo = db.prepare(`
  INSERT INTO suelo (tx, ty, tipo) VALUES (?, ?, ?)
  ON CONFLICT(tx, ty) DO UPDATE SET tipo = excluded.tipo
`);

// Casillas del piso que los jugadores han excavado.
export function cargarSuelo() { return todoSuelo.all(); }
export function guardarSuelo(tx, ty, tipo) { escribirSuelo.run(tx, ty, tipo); }
const leer = db.prepare('SELECT datos FROM jugadores WHERE id = ?');
const escribir = db.prepare(`
  INSERT INTO jugadores (id, datos, actualizado) VALUES (?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET datos = excluded.datos, actualizado = excluded.actualizado
`);

const firmar = (id) => createHmac('sha256', SECRETO).update(id).digest('base64url');

export function nuevaIdentidad() {
  const id = randomUUID();
  return { id, token: `${id}.${firmar(id)}` };
}

// Devuelve el id si la firma es válida; si no, null.
export function verificar(token) {
  if (typeof token !== 'string' || token.length > 200) return null;
  const [id, firma] = token.split('.');
  if (!id || !firma) return null;
  const a = Buffer.from(firma), b = Buffer.from(firmar(id));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return id;
}

export function cargar(id) {
  const fila = leer.get(id);
  if (!fila) return null;
  try { return JSON.parse(fila.datos); } catch { return null; }
}

export function guardar(id, datos) {
  escribir.run(id, JSON.stringify(datos), Date.now());
}

const todasEstructuras = db.prepare('SELECT * FROM estructuras');
const escribirEstructura = db.prepare(`
  INSERT INTO estructuras (id, tipo, tx, ty, dueno_id, dueno_nombre, lugar, datos) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET dueno_nombre = excluded.dueno_nombre, datos = excluded.datos
`);

export function cargarEstructuras() {
  return todasEstructuras.all().map((f) => {
    let datos = {};
    try { datos = JSON.parse(f.datos); } catch { /* datos dañados: se ignoran */ }
    return { id: f.id, tipo: f.tipo, tx: f.tx, ty: f.ty, duenoId: f.dueno_id, duenoNombre: f.dueno_nombre, lugar: f.lugar, datos };
  });
}

const borrarEstructuraSql = db.prepare('DELETE FROM estructuras WHERE id = ?');
export function borrarEstructuraGuardada(id) { borrarEstructuraSql.run(id); }

export function guardarEstructura(e) {
  escribirEstructura.run(e.id, e.tipo, e.tx, e.ty, e.duenoId, e.duenoNombre, e.lugar, JSON.stringify(e.datos ?? {}));
}
