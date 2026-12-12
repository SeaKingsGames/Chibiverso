import { defineServer, defineRoom, listen } from 'colyseus';
import { SalaMundo } from './sala.js';

const puerto = Number(process.env.PORT) || 2567;

const servidor = defineServer({
  rooms: {
    mundo: defineRoom(SalaMundo),
  },
});

listen(servidor, puerto).then(() => {
  console.log(`Chibiverso: servidor escuchando en el puerto ${puerto}`);
});
