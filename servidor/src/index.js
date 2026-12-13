import { defineServer, defineRoom, listen } from 'colyseus';
import { SalaMundo } from './sala.js';
import { mundoPorCodigo } from './guardado.js';

const puerto = Number(process.env.PORT) || 2567;

// Buscar un mundo privado por su código, con freno para que no se puedan probar códigos al azar.
const intentos = new Map();   // ip -> [inicio del minuto, cuántos]
function permitido(ip) {
  const ahora = Date.now(), r = intentos.get(ip);
  if (!r || ahora - r[0] > 60000) { intentos.set(ip, [ahora, 1]); return true; }
  return ++r[1] <= 20;
}
setInterval(() => { const ahora = Date.now(); for (const [ip, r] of intentos) if (ahora - r[0] > 60000) intentos.delete(ip); }, 60000).unref();

const servidor = defineServer({
  rooms: {
    mundo: defineRoom(SalaMundo),                       // el mundo global
    privado: defineRoom(SalaMundo).filterBy(['mundo']), // una sala por cada mundo privado
  },
  express: (app) => {
    app.get('/mundo/:codigo', (req, res) => {
      res.set('Access-Control-Allow-Origin', '*');
      const ip = String(req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? '').split(',').pop().trim();   // la última la pone el proxy (Caddy o nginx)
      if (!permitido(ip)) return res.status(429).json({ error: 'espera' });
      const w = mundoPorCodigo(req.params.codigo);
      if (!w) return res.status(404).json({ error: 'no-existe' });
      res.json({ id: w.id, nombre: w.nombre, dueno: w.dueno_nombre });
    });
  },
});

listen(servidor, puerto).then(() => {
  console.log(`Chibiverso: servidor escuchando en el puerto ${puerto}`);
});
