import { defineServer, defineRoom, listen } from 'colyseus';
import { SalaMundo, borrarMundo } from './sala.js';
import { entrarConCuenta } from './cuenta.js';
import { mundoPorCodigo, mundoPorId, mundosDe, crearMundoPrivado, verificar, nuevaIdentidad, MAX_MUNDOS } from './guardado.js';

const puerto = Number(process.env.PORT) || 2567;

// Buscar un mundo privado por su código, con freno para que no se puedan probar códigos al azar.
const intentos = new Map();   // ip -> [inicio del minuto, cuántos]
function permitido(ip) {
  const ahora = Date.now(), r = intentos.get(ip);
  if (!r || ahora - r[0] > 60000) { intentos.set(ip, [ahora, 1]); return true; }
  return ++r[1] <= 20;
}
setInterval(() => { const ahora = Date.now(); for (const [ip, r] of intentos) if (ahora - r[0] > 60000) intentos.delete(ip); }, 60000).unref();

// Desde la pantalla de inicio (sin sala todavía) también se ven y se crean mundos.
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const limpiar = (t, max) => String(t ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);
function leerCuerpo(req) {
  return new Promise((resolver) => {
    let texto = '';
    req.on('data', (d) => { texto += d; if (texto.length > 8000) req.destroy(); });
    req.on('end', () => { try { resolver(JSON.parse(texto)); } catch { resolver({}); } });
    req.on('error', () => resolver({}));
  });
}
const ipDe = (req) => String(req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? '').split(',').pop().trim();   // la última la pone el proxy (Caddy o nginx)

const servidor = defineServer({
  rooms: {
    privado: defineRoom(SalaMundo).filterBy(['mundo']), // una sala por cada mundo (ya no hay mapa global)
  },
  express: (app) => {
    app.get('/mundo/:codigo', (req, res) => {
      res.set('Access-Control-Allow-Origin', '*');
      if (!permitido(ipDe(req))) return res.status(429).json({ error: 'espera' });
      const w = mundoPorCodigo(req.params.codigo);
      if (!w) return res.status(404).json({ error: 'no-existe' });
      res.json({ id: w.id, nombre: w.nombre, dueno: w.dueno_nombre });
    });
    app.options('/mundos/:accion', (req, res) => { res.set(CORS); res.sendStatus(204); });
    // entrar con la cuenta SeaKings: recibe el pase de Supabase y devuelve el identificador de tu partida
    app.options('/cuenta/entrar', (req, res) => { res.set(CORS); res.sendStatus(204); });
    app.post('/cuenta/entrar', async (req, res) => {
      res.set(CORS);
      if (!permitido(ipDe(req))) return res.status(429).json({ error: 'espera' });
      try {
        const [estado, respuesta] = await entrarConCuenta(await leerCuerpo(req));
        res.status(estado).json(respuesta);
      } catch (e) {
        console.error('No se pudo entrar con la cuenta', e);
        res.status(500).json({ error: 'espera' });
      }
    });
    // tus mundos (los tuyos y a los que ya entraste)
    app.post('/mundos/mios', async (req, res) => {
      res.set(CORS);
      if (!permitido(ipDe(req))) return res.status(429).json({ error: 'espera' });
      const id = verificar((await leerCuerpo(req)).token);
      const lista = id ? mundosDe(id).map((w) => ({ id: w.id, nombre: w.nombre, dueno: w.dueno_nombre, tuyo: w.dueno_id === id, codigo: w.codigo })) : [];
      res.json({ lista, max: MAX_MUNDOS });
    });
    // crear un mundo; si aún no tienes partida, aquí recibes tu identificador
    app.post('/mundos/crear', async (req, res) => {
      res.set(CORS);
      if (!permitido(ipDe(req))) return res.status(429).json({ error: 'espera' });
      const b = await leerCuerpo(req);
      let id = verificar(b.token), token = null;
      if (!id) ({ id, token } = nuevaIdentidad());
      const dueno = limpiar(b.dueno, 16) || 'Viajero';
      const w = crearMundoPrivado(id, dueno, limpiar(b.nombre, 24) || `Mundo de ${dueno}`);
      if (!w) return res.status(409).json({ error: 'maximo' });
      res.json({ id: w.id, nombre: w.nombre, codigo: w.codigo, token });
    });
    // borrar un mundo tuyo para siempre (los que estén adentro salen)
    app.post('/mundos/borrar', async (req, res) => {
      res.set(CORS);
      if (!permitido(ipDe(req))) return res.status(429).json({ error: 'espera' });
      const b = await leerCuerpo(req);
      const id = verificar(b.token), w = id && mundoPorId(b.id);
      if (!w || w.dueno_id !== id) return res.status(403).json({ error: 'no-es-tuyo' });
      borrarMundo(w.id);
      res.json({ ok: true });
    });
  },
});

listen(servidor, puerto).then(() => {
  console.log(`Chibiverso: servidor escuchando en el puerto ${puerto}`);
});
