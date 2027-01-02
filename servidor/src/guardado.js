// Guardado en SQLite (viene incluido en Node 22.13+).
// Cada navegador recibe un identificador firmado con una llave que solo
// existe en el servidor, así que nadie puede inventarse el de otra persona.
// Cada mundo vive en datos/mundos/<id>.db, con su propio progreso. La lista de
// mundos (dueño, código para entrar, semilla) está en datos/chibiverso.db.
import { DatabaseSync } from 'node:sqlite';
import { createHmac, randomUUID, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INICIO_ZONAS } from '../../compartido/mundo.js';

const DIR = process.env.DATOS_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'datos');
fs.mkdirSync(path.join(DIR, 'mundos'), { recursive: true });

function leerSecreto() {
  if (process.env.SECRETO) return process.env.SECRETO;
  const archivo = path.join(DIR, 'secreto.txt');
  if (!fs.existsSync(archivo)) fs.writeFileSync(archivo, randomBytes(32).toString('hex'), { mode: 0o600 });
  return fs.readFileSync(archivo, 'utf8').trim();
}
const SECRETO = leerSecreto();

// ---------- identidad (la misma en todos los mundos) ----------
const firmar = (id) => createHmac('sha256', SECRETO).update(id).digest('base64url');

export const tokenDe = (id) => `${id}.${firmar(id)}`;
export function nuevaIdentidad() {
  const id = randomUUID();
  return { id, token: tokenDe(id) };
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

// ---------- datos de un mundo ----------
function abrirBase(archivo) {
  const db = new DatabaseSync(archivo);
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
    CREATE TABLE IF NOT EXISTS plantas (
      tx INTEGER NOT NULL, ty INTEGER NOT NULL, tipo TEXT NOT NULL, plantada INTEGER NOT NULL,
      PRIMARY KEY (tx, ty)
    );
    -- sitios especiales fundados (aldeas, pueblos del mar, ruinas, runas...) y regiones ya revisadas
    CREATE TABLE IF NOT EXISTS sitios (
      id TEXT PRIMARY KEY, tipo TEXT NOT NULL, nombre TEXT NOT NULL, x REAL NOT NULL, y REAL NOT NULL, datos TEXT NOT NULL DEFAULT '{}'
    );
    CREATE TABLE IF NOT EXISTS regiones (
      rx INTEGER NOT NULL, ry INTEGER NOT NULL, PRIMARY KEY (rx, ry)
    );
    -- cofres de botín compartidos (cuevas, barcos hundidos): lo que les queda adentro
    CREATE TABLE IF NOT EXISTS botines (
      id TEXT PRIMARY KEY, datos TEXT NOT NULL
    );
  `);
  return db;
}

function almacen(db) {
  const leer = db.prepare('SELECT datos FROM jugadores WHERE id = ?');
  const escribir = db.prepare(`
    INSERT INTO jugadores (id, datos, actualizado) VALUES (?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET datos = excluded.datos, actualizado = excluded.actualizado
  `);
  const pasarJugadorSql = db.prepare('UPDATE OR IGNORE jugadores SET id = ? WHERE id = ?');
  const pasarEstructurasSql = db.prepare('UPDATE estructuras SET dueno_id = ? WHERE dueno_id = ?');
  const todasEstructuras = db.prepare('SELECT * FROM estructuras');
  // al mover algo cambian tx, ty y lugar: también se actualizan
  const escribirEstructura = db.prepare(`
    INSERT INTO estructuras (id, tipo, tx, ty, dueno_id, dueno_nombre, lugar, datos) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET tx = excluded.tx, ty = excluded.ty, lugar = excluded.lugar,
      dueno_nombre = excluded.dueno_nombre, datos = excluded.datos
  `);
  const borrarEstructura = db.prepare('DELETE FROM estructuras WHERE id = ?');
  const todoSuelo = db.prepare('SELECT tx, ty, tipo FROM suelo');
  const escribirSuelo = db.prepare(`
    INSERT INTO suelo (tx, ty, tipo) VALUES (?, ?, ?)
    ON CONFLICT(tx, ty) DO UPDATE SET tipo = excluded.tipo
  `);
  const todasPlantas = db.prepare('SELECT tx, ty, tipo, plantada FROM plantas');
  const escribirPlanta = db.prepare(`
    INSERT INTO plantas (tx, ty, tipo, plantada) VALUES (?, ?, ?, ?)
    ON CONFLICT(tx, ty) DO UPDATE SET tipo = excluded.tipo, plantada = excluded.plantada
  `);
  const borrarPlantaSql = db.prepare('DELETE FROM plantas WHERE tx = ? AND ty = ?');
  const todosSitios = db.prepare('SELECT * FROM sitios');
  const escribirSitio = db.prepare('INSERT OR REPLACE INTO sitios (id, tipo, nombre, x, y, datos) VALUES (?, ?, ?, ?, ?, ?)');
  const todasRegiones = db.prepare('SELECT rx, ry FROM regiones');
  const escribirRegion = db.prepare('INSERT OR IGNORE INTO regiones (rx, ry) VALUES (?, ?)');
  const todosBotines = db.prepare('SELECT id, datos FROM botines');
  const escribirBotin = db.prepare('INSERT OR REPLACE INTO botines (id, datos) VALUES (?, ?)');

  return {
    cargar(id) {
      const fila = leer.get(id);
      if (!fila) return null;
      try { return JSON.parse(fila.datos); } catch { return null; }
    },
    guardar(id, datos) { escribir.run(id, JSON.stringify(datos), Date.now()); },
    // lo de un jugador pasa a otro; si el otro ya tenía avance en este mundo, se queda el suyo
    pasarJugador(de, a) { pasarJugadorSql.run(a, de); pasarEstructurasSql.run(a, de); },
    cargarEstructuras() {
      return todasEstructuras.all().map((f) => {
        let datos = {};
        try { datos = JSON.parse(f.datos); } catch { /* datos dañados: se ignoran */ }
        return { id: f.id, tipo: f.tipo, tx: f.tx, ty: f.ty, duenoId: f.dueno_id, duenoNombre: f.dueno_nombre, lugar: f.lugar, datos };
      });
    },
    guardarEstructura(e) {
      escribirEstructura.run(e.id, e.tipo, e.tx, e.ty, e.duenoId, e.duenoNombre, e.lugar, JSON.stringify(e.datos ?? {}));
    },
    borrarEstructuraGuardada(id) { borrarEstructura.run(id); },
    cerrar() { db.close(); },
    // casillas del piso que los jugadores han excavado
    cargarSuelo() { return todoSuelo.all(); },
    guardarSuelo(tx, ty, tipo) { escribirSuelo.run(tx, ty, tipo); },
    cargarPlantas() { return todasPlantas.all(); },
    guardarPlanta(pl) { escribirPlanta.run(pl.tx, pl.ty, pl.tipo, pl.plantada); },
    borrarPlanta(tx, ty) { borrarPlantaSql.run(tx, ty); },
    cargarSitios() {
      return todosSitios.all().map((f) => {
        let datos = {};
        try { datos = JSON.parse(f.datos); } catch { /* datos dañados: se ignoran */ }
        return { id: f.id, tipo: f.tipo, nombre: f.nombre, x: f.x, y: f.y, ...datos };
      });
    },
    guardarSitio({ id, tipo, nombre, x, y, ...datos }) { escribirSitio.run(id, tipo, nombre, x, y, JSON.stringify(datos)); },
    cargarRegiones() { return todasRegiones.all().map((f) => f.rx + ',' + f.ry); },
    marcarRegion(rx, ry) { escribirRegion.run(rx, ry); },
    cargarBotines() {
      const lista = [];
      for (const f of todosBotines.all()) { try { lista.push([f.id, JSON.parse(f.datos)]); } catch { /* dañado: se ignora */ } }
      return lista;
    },
    guardarBotin(id, b) { escribirBotin.run(id, JSON.stringify(b)); },
  };
}

// La lista de mundos. Aquí también vivía el mapa global; ya no existe y sus datos se borran (una vez).
const dbGlobal = new DatabaseSync(path.join(DIR, 'chibiverso.db'));
dbGlobal.exec('PRAGMA journal_mode = WAL;');
if (dbGlobal.prepare('PRAGMA user_version').get().user_version < 2) {
  for (const t of ['jugadores', 'estructuras', 'suelo', 'plantas', 'sitios', 'regiones']) dbGlobal.exec(`DROP TABLE IF EXISTS ${t}`);
  dbGlobal.exec('PRAGMA user_version = 2');
}
const abiertos = new Map();

// Los datos de un mundo (por su id).
export function datosDe(mundoId) {
  if (!abiertos.has(mundoId)) {
    if (!/^[0-9a-f-]{36}$/.test(String(mundoId))) throw new Error('mundo-invalido');
    const db = abrirBase(path.join(DIR, 'mundos', `${mundoId}.db`));
    // Versión 1: el mundo se volvió infinito y los interiores de las casas se movieron más allá del
    // borde, así que los muebles de adentro se recorren lo mismo (una sola vez).
    if (db.prepare('PRAGMA user_version').get().user_version < 1) {
      db.prepare('UPDATE estructuras SET tx = tx + ? WHERE tx >= ?').run(INICIO_ZONAS.infinito - INICIO_ZONAS.global, INICIO_ZONAS.global - 1);
      db.exec('PRAGMA user_version = 1');
    }
    abiertos.set(mundoId, almacen(db));
  }
  return abiertos.get(mundoId);
}

// ---------- lista de mundos ----------
dbGlobal.exec(`
  CREATE TABLE IF NOT EXISTS mundos (
    id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    dueno_id TEXT NOT NULL,
    dueno_nombre TEXT NOT NULL,
    codigo TEXT NOT NULL UNIQUE,
    semilla INTEGER NOT NULL,
    creado INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS miembros (
    mundo TEXT NOT NULL,
    jugador TEXT NOT NULL,
    PRIMARY KEY (mundo, jugador)
  );
  CREATE TABLE IF NOT EXISTS creadores (
    mundo TEXT NOT NULL,
    jugador TEXT NOT NULL,
    nombre TEXT NOT NULL,
    PRIMARY KEY (mundo, jugador)
  );
  -- cuenta SeaKings (su identificador, sin correo) -> partida
  CREATE TABLE IF NOT EXISTS cuentas (
    cuenta TEXT PRIMARY KEY,
    jugador TEXT NOT NULL UNIQUE,
    creada INTEGER NOT NULL
  );
`);
// opción de cada mundo: cofres y hornos de todos (1, lo normal) o cada quien los suyos (0)
if (!dbGlobal.prepare('PRAGMA table_info(mundos)').all().some((c) => c.name === 'compartir')) {
  dbGlobal.exec('ALTER TABLE mundos ADD COLUMN compartir INTEGER NOT NULL DEFAULT 1');
}
const ponerCompartirSql = dbGlobal.prepare('UPDATE mundos SET compartir = ? WHERE id = ?');
export function ponerCompartir(mundoId, si) { ponerCompartirSql.run(si ? 1 : 0, mundoId); }
export const MAX_MUNDOS = 3;
// sin letras que se confunden (O/0, I/1)
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const porCodigo = dbGlobal.prepare('SELECT * FROM mundos WHERE codigo = ?');
const porId = dbGlobal.prepare('SELECT * FROM mundos WHERE id = ?');
const cuantosDe = dbGlobal.prepare('SELECT COUNT(*) AS n FROM mundos WHERE dueno_id = ?');
const insertarMundo = dbGlobal.prepare('INSERT INTO mundos (id, nombre, dueno_id, dueno_nombre, codigo, semilla, creado) VALUES (?, ?, ?, ?, ?, ?, ?)');
const ponerCodigo = dbGlobal.prepare('UPDATE mundos SET codigo = ? WHERE id = ?');
const sacarMiembros = dbGlobal.prepare('DELETE FROM miembros WHERE mundo = ?');
const meterMiembro = dbGlobal.prepare('INSERT OR IGNORE INTO miembros (mundo, jugador) VALUES (?, ?)');
const esMiembroSql = dbGlobal.prepare('SELECT 1 FROM miembros WHERE mundo = ? AND jugador = ?');
const deJugador = dbGlobal.prepare(`
  SELECT m.* FROM mundos m WHERE m.dueno_id = ?
  UNION SELECT m.* FROM mundos m JOIN miembros x ON x.mundo = m.id WHERE x.jugador = ?
  ORDER BY creado
`);

function codigoLibre() {
  for (;;) {
    const c = Array.from({ length: 6 }, () => LETRAS[randomInt(LETRAS.length)]).join('');
    if (!porCodigo.get(c)) return c;
  }
}

export const limpiarCodigo = (c) => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export function mundoPorCodigo(codigo) { return porCodigo.get(limpiarCodigo(codigo)) ?? null; }
export function mundoPorId(id) { return porId.get(String(id ?? '')) ?? null; }
export function mundosDe(jugadorId) { return deJugador.all(jugadorId, jugadorId); }
export function esMiembro(mundoId, jugadorId) { return !!esMiembroSql.get(mundoId, jugadorId); }

// Borrar un mundo: primero sale de la lista (ya nadie puede entrar) y, cuando ya nadie lo usa, se
// borra su archivo para siempre.
const quitarMundoSql = dbGlobal.prepare('DELETE FROM mundos WHERE id = ?');
const quitarCreadoresSql = dbGlobal.prepare('DELETE FROM creadores WHERE mundo = ?');
export function quitarDeLista(mundoId) { quitarMundoSql.run(mundoId); sacarMiembros.run(mundoId); quitarCreadoresSql.run(mundoId); }
export function borrarArchivos(mundoId) {
  if (!/^[0-9a-f-]{36}$/.test(String(mundoId))) return;
  abiertos.get(mundoId)?.cerrar();
  abiertos.delete(mundoId);
  for (const fin of ['', '-wal', '-shm']) fs.rmSync(path.join(DIR, 'mundos', `${mundoId}.db${fin}`), { force: true });
}
export function agregarMiembro(mundoId, jugadorId) { meterMiembro.run(mundoId, jugadorId); }

// Devuelve el mundo nuevo, o null si ya tienes el máximo.
export function crearMundoPrivado(duenoId, duenoNombre, nombre) {
  if (cuantosDe.get(duenoId).n >= MAX_MUNDOS) return null;
  const m = { id: randomUUID(), nombre, dueno_id: duenoId, dueno_nombre: duenoNombre, codigo: codigoLibre(), semilla: randomInt(1, 2 ** 31 - 1), creado: Date.now() };
  insertarMundo.run(m.id, m.nombre, m.dueno_id, m.dueno_nombre, m.codigo, m.semilla, m.creado);
  return m;
}

// Quién más puede usar el modo creativo en un mundo (además del dueño): [[jugador, nombre], ...]
const creadoresSql = dbGlobal.prepare('SELECT jugador, nombre FROM creadores WHERE mundo = ?');
const ponerCreadorSql = dbGlobal.prepare('INSERT OR REPLACE INTO creadores (mundo, jugador, nombre) VALUES (?, ?, ?)');
const quitarCreadorSql = dbGlobal.prepare('DELETE FROM creadores WHERE mundo = ? AND jugador = ?');
export function creadoresDe(mundoId) { return creadoresSql.all(mundoId).map((f) => [f.jugador, f.nombre]); }
export function ponerCreador(mundoId, jugadorId, nombre) { ponerCreadorSql.run(mundoId, jugadorId, nombre); }
export function quitarCreador(mundoId, jugadorId) { quitarCreadorSql.run(mundoId, jugadorId); }

// Código nuevo: el viejo deja de servir y los que entraron con él ya no son miembros.
export function cambiarCodigo(mundoId) {
  const c = codigoLibre();
  ponerCodigo.run(c, mundoId);
  sacarMiembros.run(mundoId);
  return c;
}

// ---------- cuentas SeaKings ----------
const jugadorDeCuentaSql = dbGlobal.prepare('SELECT jugador FROM cuentas WHERE cuenta = ?');
const cuentaDeJugadorSql = dbGlobal.prepare('SELECT cuenta FROM cuentas WHERE jugador = ?');
const ligarCuentaSql = dbGlobal.prepare('INSERT INTO cuentas (cuenta, jugador, creada) VALUES (?, ?, ?)');
export function jugadorDeCuenta(cuenta) { return jugadorDeCuentaSql.get(cuenta)?.jugador ?? null; }
export function cuentaDeJugador(jugadorId) { return cuentaDeJugadorSql.get(jugadorId)?.cuenta ?? null; }
export function ligarCuenta(cuenta, jugadorId) { ligarCuentaSql.run(cuenta, jugadorId, Date.now()); }

// Los mundos, las invitaciones y los permisos de un jugador pasan a otro (puede quedar con más del
// máximo: no se pierde ninguno, solo no puede crear más).
const pasarMundosSql = dbGlobal.prepare('UPDATE mundos SET dueno_id = ? WHERE dueno_id = ?');
const pasarTablas = ['miembros', 'creadores'].map((t) => [
  dbGlobal.prepare(`UPDATE OR IGNORE ${t} SET jugador = ? WHERE jugador = ?`),
  dbGlobal.prepare(`DELETE FROM ${t} WHERE jugador = ?`),
]);
export function pasarEnLista(de, a) {
  dbGlobal.exec('BEGIN');
  try {
    pasarMundosSql.run(a, de);
    for (const [pasar, quitar] of pasarTablas) { pasar.run(a, de); quitar.run(de); }
    dbGlobal.exec('COMMIT');
  } catch (e) { dbGlobal.exec('ROLLBACK'); throw e; }
}
