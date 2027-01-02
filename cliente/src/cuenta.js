// Cuenta SeaKings (opcional), en la pantalla de inicio. Se entra con un código que llega al correo;
// con el pase que da Supabase el servidor devuelve el identificador de tu partida y el pase ya no se
// usa ni se guarda. Lo que mantiene la sesión es 'chibi-token', como con los invitados.
import { CUENTAS } from '../../compartido/cuenta.js';
import { entrarCuenta } from './red.js';

const $ = (s) => document.querySelector(s);
const URL_CUENTAS = import.meta.env.VITE_CUENTAS || CUENTAS.url;
const PASOS = ['correo-paso', 'codigo-paso', 'pregunta', 'dentro'];

async function supabase(ruta, datos, pase) {
  const r = await fetch(`${URL_CUENTAS}/auth/v1/${ruta}`, {
    method: 'POST',
    headers: { apikey: CUENTAS.llave, 'content-type': 'application/json', ...(pase ? { authorization: `Bearer ${pase}` } : {}) },
    body: JSON.stringify(datos ?? {}),
  });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(json.msg || json.error_description || 'cuentas'), { estado: r.status });
  return json;
}

export function crearCuenta({ alCambiar }) {
  const panel = $('#cuenta'), aviso = $('#cuenta-aviso');
  const cuenta = () => localStorage.getItem('chibi-cuenta');
  let correo = '', pase = null, ocupado = false;

  function paso(cual, texto = '') {
    for (const p of PASOS) $(`#cuenta-${p}`).hidden = p !== cual;
    aviso.textContent = texto;
  }
  function pintar() {
    $('#cuenta-quien').textContent = cuenta() ?? 'Juegas como invitado';
    $('#cuenta-quien').toggleAttribute('data-sin-traducir', !!cuenta());
    $('#abrir-cuenta').textContent = cuenta() ? 'Mi cuenta' : 'Entrar con tu cuenta SeaKings';
    $('#cuenta-cual').textContent = cuenta() ?? '';
  }
  const cerrar = () => { panel.hidden = true; olvidarPase(); };
  // el pase solo sirve para decirle al servidor quién eres: al terminar se anula
  function olvidarPase() {
    if (pase) supabase('logout?scope=local', {}, pase).catch(() => {});
    pase = null;
  }
  // un toque a la vez: mientras se espera al servidor los botones no responden
  async function esperar(fn) {
    if (ocupado) return;
    ocupado = true;
    aviso.textContent = '';
    panel.querySelectorAll('button:not(.cerrar)').forEach((b) => { b.disabled = true; });
    try { await fn(); } finally {
      ocupado = false;
      panel.querySelectorAll('button').forEach((b) => { b.disabled = false; });
    }
  }

  $('#abrir-cuenta').addEventListener('click', () => {
    paso(cuenta() ? 'dentro' : 'correo-paso');
    $('#mundos').hidden = true;
    panel.hidden = false;
    if (!cuenta()) $('#cuenta-correo').focus();
  });
  $('#cerrar-cuenta').addEventListener('click', cerrar);
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrar(); });

  $('#cuenta-correo-paso').addEventListener('submit', (e) => {
    e.preventDefault();
    correo = $('#cuenta-correo').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) { aviso.textContent = 'Escribe tu correo completo'; return; }
    esperar(async () => {
      try {
        await supabase(`otp?redirect_to=${encodeURIComponent(location.origin + '/')}`, { email: correo, create_user: true });
        paso('codigo-paso');
        $('#cuenta-codigo').value = '';
        $('#cuenta-codigo').focus();
      } catch (x) {
        aviso.textContent = x.estado === 429 ? 'Espera un minuto antes de pedir otro código' : 'No se pudo mandar el correo. Revisa que esté bien escrito.';
      }
    });
  });
  $('#cuenta-otro').addEventListener('click', () => { paso('correo-paso'); $('#cuenta-correo').focus(); });

  $('#cuenta-codigo-paso').addEventListener('submit', (e) => {
    e.preventDefault();
    const codigo = $('#cuenta-codigo').value.replace(/\s/g, '');
    if (!codigo && !pase) { aviso.textContent = 'Escribe el código que te llegó al correo'; return; }
    esperar(async () => {
      if (!pase) {   // si el código ya pasó pero falló el servidor del juego, no se pide otro
        try {
          pase = (await supabase('verify', { email: correo, token: codigo, type: 'email' })).access_token;
        } catch (x) {
          aviso.textContent = x.estado ? 'Ese código no funcionó. Revisa que sea el último que te llegó.' : 'No se pudo conectar. Intenta de nuevo en un momento.';
          return;
        }
      }
      await ligar();
    });
  });
  $('#cuenta-pasar').addEventListener('click', () => esperar(() => ligar(true)));
  $('#cuenta-aparte').addEventListener('click', () => esperar(() => ligar(false)));

  async function ligar(pasar) {
    let r;
    try { r = await entrarCuenta(pase, pasar); } catch (x) {
      if (x.message === 'pase') { pase = null; paso('correo-paso', 'El código venció. Pide otro.'); return; }
      aviso.textContent = x.message === 'jugando'
        ? 'Esa partida está abierta en otra pestaña. Ciérrala, espera un minuto y vuelve a intentar.'
        : 'No se pudo conectar. Intenta de nuevo en un momento.';
      return;
    }
    if (r.preguntar) {
      $('#cuenta-mundos').textContent = r.mundos.join(', ');
      paso('pregunta');
      return;
    }
    // la partida de invitado que se queda aparte vuelve al cerrar sesión
    if (r.aparte) localStorage.setItem('chibi-invitado', localStorage.getItem('chibi-token'));
    localStorage.setItem('chibi-token', r.token);
    localStorage.setItem('chibi-cuenta', correo);
    cerrar();
    pintar();
    await alCambiar(r.nueva ? '¡Listo! Tu partida quedó guardada en tu cuenta.' : '¡Bienvenido de vuelta! Estos son los mundos de tu cuenta.');
  }

  $('#cuenta-salir').addEventListener('click', () => {
    const invitado = localStorage.getItem('chibi-invitado');
    for (const k of ['chibi-token', 'chibi-cuenta', 'chibi-invitado', 'chibi-mundo']) localStorage.removeItem(k);
    if (invitado) localStorage.setItem('chibi-token', invitado);
    cerrar();
    pintar();
    alCambiar('Cerraste sesión. Tus mundos siguen en tu cuenta.');
  });
  pintar();
}
