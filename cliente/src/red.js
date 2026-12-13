import { Client, Callbacks } from '@colyseus/sdk';

// En producción se pone VITE_SERVIDOR (por ejemplo wss://juego.seakingsstudios.com).
// En desarrollo usa el mismo equipo en el puerto 2567.
const URL_SERVIDOR = import.meta.env.VITE_SERVIDOR
  || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.hostname}:2567`;
const URL_HTTP = URL_SERVIDOR.replace(/^ws/, 'http');

// El mundo al que vas: null = el global; si no, { id, nombre, codigo? }.
export function mundoElegido() {
  try { return JSON.parse(localStorage.getItem('chibi-mundo')) || null; } catch { return null; }
}
export function elegirMundo(m) {
  if (m) localStorage.setItem('chibi-mundo', JSON.stringify({ id: m.id, nombre: m.nombre, codigo: m.codigo }));
  else localStorage.removeItem('chibi-mundo');
}

// Busca un mundo privado por su código: { id, nombre, dueno } o null si no existe.
export async function buscarMundo(codigo) {
  const limpio = String(codigo).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const r = await fetch(`${URL_HTTP}/mundo/${limpio}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('espera');
  return r.json();
}

export async function entrar(nombre, clase) {
  const client = new Client(URL_SERVIDOR);
  // El token identifica tu partida guardada en el servidor (no es contraseña).
  const token = localStorage.getItem('chibi-token') || undefined;
  const m = mundoElegido();
  const sala = m
    ? await client.joinOrCreate('privado', { mundo: m.id, codigo: m.codigo, nombre, clase, token })
    : await client.joinOrCreate('mundo', { nombre, clase, token });
  return { sala, callbacks: Callbacks.get(sala) };
}
