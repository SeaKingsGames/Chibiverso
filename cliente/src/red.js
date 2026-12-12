import { Client, Callbacks } from '@colyseus/sdk';

// En producción se pone VITE_SERVIDOR (por ejemplo wss://juego.seakingsstudios.com).
// En desarrollo usa el mismo equipo en el puerto 2567.
const URL_SERVIDOR = import.meta.env.VITE_SERVIDOR
  || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.hostname}:2567`;

export async function entrar(nombre, clase) {
  const client = new Client(URL_SERVIDOR);
  // El token identifica tu partida guardada en el servidor (no es contraseña).
  const token = localStorage.getItem('chibi-token') || undefined;
  const sala = await client.joinOrCreate('mundo', { nombre, clase, token });
  return { sala, callbacks: Callbacks.get(sala) };
}
