// Cuenta SeaKings (opcional): une una cuenta con una partida para no perderla al cambiar de
// dispositivo. Del correo y la contraseña no se entera este servidor: solo recibe el pase que da
// Supabase, le pregunta de quién es y guarda el identificador de la cuenta.
import { CUENTAS } from '../../compartido/cuenta.js';
import { verificar, nuevaIdentidad, tokenDe, jugadorDeCuenta, cuentaDeJugador, ligarCuenta, mundosDe } from './guardado.js';
import { jugando, pasarPartida } from './sala.js';

const URL_CUENTAS = process.env.CUENTAS_URL || CUENTAS.url;
const LLAVE = process.env.CUENTAS_LLAVE || CUENTAS.llave;

// El id de la cuenta, null si el pase no vale; lanza un error si Supabase no contesta.
async function duenoDelPase(acceso) {
  if (typeof acceso !== 'string' || !acceso || acceso.length > 6000 || /\s/.test(acceso)) return null;
  const r = await fetch(`${URL_CUENTAS}/auth/v1/user`, { headers: { apikey: LLAVE, authorization: `Bearer ${acceso}` }, signal: AbortSignal.timeout(8000) });
  if (r.status === 401 || r.status === 403) return null;
  if (!r.ok) throw new Error(`cuentas ${r.status}`);
  const u = await r.json();
  return u?.id && u.email && !u.is_anonymous ? String(u.id) : null;   // los invitados de Arte o Cringe no cuentan
}

// Devuelve [estado http, respuesta].
// pasar: qué hacer con la partida de invitado del dispositivo si la cuenta ya tiene otra
// (true: sus mundos pasan a la cuenta; false: se queda aparte; sin decir: se pregunta).
export async function entrarConCuenta({ acceso, token, pasar }) {
  let cuenta;
  try { cuenta = await duenoDelPase(acceso); } catch (e) { console.error('Cuenta SeaKings:', e.message); return [503, { error: 'sin-cuentas' }]; }
  if (!cuenta) return [401, { error: 'pase' }];

  const aqui = verificar(token);
  const invitado = aqui && !cuentaDeJugador(aqui) ? aqui : null;   // la de otra cuenta no se toca
  const suya = jugadorDeCuenta(cuenta);
  if (!suya) {   // primera vez: la partida de este dispositivo queda en la cuenta
    const id = invitado ?? nuevaIdentidad().id;
    ligarCuenta(cuenta, id);
    return [200, { token: tokenDe(id), nueva: true }];
  }
  if (invitado) {
    const mundos = mundosDe(invitado);
    if (mundos.length && typeof pasar !== 'boolean') return [200, { preguntar: true, mundos: mundos.map((w) => w.nombre) }];
    if (mundos.length && pasar) {
      if (jugando(invitado)) return [409, { error: 'jugando' }];
      pasarPartida(invitado, suya);
      return [200, { token: tokenDe(suya), pasada: true }];
    }
    if (mundos.length) return [200, { token: tokenDe(suya), aparte: true }];
  }
  return [200, { token: tokenDe(suya) }];
}
