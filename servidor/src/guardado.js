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
`);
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
