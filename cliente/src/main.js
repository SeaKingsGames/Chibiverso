import Phaser from 'phaser';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/800.css';
import './estilos.css';
import { CLASES, MISIONES } from '../../compartido/reglas.js';
import { entrar, buscarMundo, mundoElegido, elegirMundo, misMundos, crearMundo, borrarMundo } from './red.js';
import { crearCuenta } from './cuenta.js';
import { crearMenu } from './menu.js';
import { crearHud } from './hud.js';
import { crearMapa } from './mapa.js';
import { crearTrueque } from './trueque.js';
import { crearCreativo } from './creativo.js';
import { crearSonido } from './sonido.js';
import { aplicarPagina, resolucion } from './opciones.js';
import { crearPanelOpciones } from './panel-opciones.js';
import { crearCargando } from './cargando.js';
import { MAX_LUCES } from './graficos.js';
import { crearControles } from './controles.js';
import { Juego } from './escena.js';

const $ = (s) => document.querySelector(s);
const inicio = $('#inicio');
const estado = $('#estado');
const botonJugar = $('#jugar');
const inputNombre = $('#nombre');

// ---------- elegir clase ----------
let clase = localStorage.getItem('chibi-clase') || 'guerrero';
if (!CLASES[clase]) clase = 'guerrero';
inputNombre.value = localStorage.getItem('chibi-nombre') || '';
const contenedor = $('#clases');
for (const [id, c] of Object.entries(CLASES)) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'clase';
  b.dataset.clase = id;
  b.setAttribute('aria-pressed', String(id === clase));
  b.innerHTML = `<img src="/arte/personajes/${id}/completo.svg" alt=""><b>${c.nombre}</b><small>Fuerte en: ${c.fuerte.toLowerCase()}</small>`;
  b.addEventListener('click', () => {
    clase = id;
    contenedor.querySelectorAll('.clase').forEach((e) => e.setAttribute('aria-pressed', String(e.dataset.clase === id)));
  });
  contenedor.appendChild(b);
}

// ---------- juego ----------
let juego = null;
// Phaser crea la escena cuando termina de arrancar, así que se busca cada vez.
const escena = () => juego?.scene.getScene('juego');
let trueque = null;   // panel de trueque (se crea abajo; el HUD lo refresca al cambiar el inventario)
let creativo = null;  // panel del modo creativo, el editor de piezas y las misiones
const hud = crearHud({
  junto: (tipo) => !!escena()?.estructuraCerca?.(tipo),
  alUsar: (i) => escena()?.usar(i),
  alCraftear: (receta) => escena()?.craftear(receta),
  alGuardarCofre: (i) => escena()?.moverCofre('guardarCofre', i),
  alSacarCofre: (i) => escena()?.moverCofre('sacarCofre', i),
  alCerrarCofre: () => escena()?.cerrarCofre(),
  alHornear: (receta) => escena()?.hornear(receta),
  alSacarHorno: () => escena()?.sacarHorno(),
  alCerrarHorno: () => escena()?.cerrarHorno(),
  alRefrescarHorno: () => escena()?.refrescarHorno(),
  alMoverInv: (casilla) => escena()?.sala.send('moverInv', { casilla }),
  alJugadores: (n) => menu.jugadores(n),
  alInventario: () => { menu.inventarioCambio(); trueque?.refrescar(); creativo?.refrescar(); },
});
const sonido = crearSonido();
const panelOpciones = crearPanelOpciones({ sonido, webgl: !!window.WebGLRenderingContext });
aplicarPagina();
const cargando = crearCargando();
const menu = crearMenu({
  inventario: () => hud.inventarioActual,
  alViajar: (m) => { if (m?.codigo) invitacion = m.id; viajar(m); },
  alEnviar: (tipo, datos) => (salaActual ? salaActual.send(tipo, datos) : sinSala(tipo, datos)),
  alBuscarCodigo: (codigo) => buscarMundo(codigo),
  aviso: (texto, ms) => hud.aviso(texto, ms),
  alBorrar: async (w) => {
    try {
      await borrarMundo(w.id);
    } catch {
      menu.avisar('No se pudo borrar. Intenta de nuevo en un momento.');
      return;
    }
    menu.avisar(`Borraste «${w.nombre}»`);
    if (mundoElegido()?.id === w.id) { elegirMundo(null); pintarMundoInicio(); }   // si era donde estás, la sala te saca
    if (salaActual) salaActual.send('misMundos'); else sinSala('misMundos');
  },
});
document.getElementById('mover').addEventListener('click', () => escena()?.moverObjetivo());
document.getElementById('quitar').addEventListener('click', () => escena()?.quitarObjetivo());
// trueques con aldeanos: el panel vive todo el juego (las escenas cambian al viajar)
const contarItem = (item) => (hud.inventarioActual ?? []).reduce((n, c) => n + (c?.item === item ? c.n : 0), 0);
creativo = crearCreativo({
  enviar: (t, m) => salaActual?.send(t, m),
  cuantos: contarItem,
  aviso: (texto, ms) => hud.aviso(texto, ms),
  alCambiar: () => escena()?.alCambiarCreativo?.(),
});
document.getElementById('boton-creativo').addEventListener('click', () => { menu.cerrar(); creativo.abrir(); });
trueque = crearTrueque({
  alTrocar: (id, k) => salaActual?.send('trocar', { id, k }),
  cuantos: (item) => (hud.inventarioActual ?? []).reduce((n, c) => n + (c?.item === item ? c.n : 0), 0),
});
const mapa = crearMapa({
  alCrear: (punto) => escena()?.sala.send('crearPunto', punto),
  alBorrar: (id) => escena()?.sala.send('borrarPunto', { id }),
});
function alternarMapa(abrir = !mapa.abierto) {
  const e = escena();
  if (!abrir || !e?.local) { mapa.cerrar(); return; }
  hud.alternarCrafteo(false); hud.alternarMochila(false); menu.cerrar();
  mapa.abrir(e.datosMapa());
}
document.getElementById('minimapa').addEventListener('click', () => alternarMapa(true));
document.getElementById('cerrar-mapa').addEventListener('click', () => alternarMapa(false));
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || !juego) return;
  const k = e.key.toLowerCase();
  if (k === 'c' && !e.repeat) { mapa.cerrar(); menu.cerrar(); hud.alternarCrafteo(); }
  if (k === 'i' && !e.repeat) { mapa.cerrar(); menu.cerrar(); hud.alternarMochila(); }
  if (k === 'n' && !e.repeat) { mapa.cerrar(); hud.alternarCrafteo(false); hud.alternarMochila(false); menu.alternarMundos(); }
  if (e.key === 'Tab') { e.preventDefault(); if (!e.repeat) { mapa.cerrar(); hud.alternarCrafteo(false); hud.alternarMochila(false); menu.alternar(); } }
  if (k === 'm' && !e.repeat) alternarMapa();
  if (k === 'r' && !e.repeat) escena()?.moverObjetivo();
  if (k === 'q' && !e.repeat) escena()?.quitarObjetivo();
  if (e.key === 'Escape') { panelOpciones.cerrar(); creativo?.cerrar(); hud.alternarCrafteo(false); hud.alternarMochila(false); mapa.cerrar(); menu.cerrar(); escena()?.cancelarColocar(); escena()?.cerrarCofre(); escena()?.cerrarHorno(); }
});
const controles = crearControles({
  alAccion: () => escena()?.accion(),
  alNumero: (i) => escena()?.usar(i),
  alDash: () => escena()?.dash(),
});
let dpr = resolucion();   // se vuelve a leer al entrar al mundo (Opciones → Resolución)

// En celular: pantalla completa y horizontal (Android lo permite; en iPhone se
// muestra el aviso de girar). Tiene que llamarse justo al tocar Jugar.
function ponerHorizontal() {
  if (!controles.esTactil) return;
  const raiz = document.documentElement;
  const yaInstalada = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  const pedir = !yaInstalada && raiz.requestFullscreen && !document.fullscreenElement
    ? raiz.requestFullscreen({ navigationUI: 'hide' })
    : Promise.resolve();
  pedir.catch(() => {}).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
}

// solo: lo llama la reconexión (sin tocar nada). Devuelve 'ok', 'permiso', 'ocupado' o 'red'.
async function jugar({ solo = false } = {}) {
  if (!solo) {
    ponerHorizontal();
    sonido.iniciar();   // el navegador solo deja sonar después de un toque
  }
  const nombre = inputNombre.value.trim();
  localStorage.setItem('chibi-nombre', nombre);
  localStorage.setItem('chibi-clase', clase);
  botonJugar.disabled = true;
  estado.textContent = 'Conectando…';
  if (!solo) cargando.mostrar(mundoElegido()?.nombre);   // pantalla de carga hasta que ya se pueda jugar
  try {
    await document.fonts?.load('600 13px Fredoka').catch(() => {});
    if (!solo) await asegurarMundo(nombre);
    cargando.mostrar(mundoElegido()?.nombre);
    cargando.progreso(0.06, 'Conectando…');
    const { sala, callbacks } = await entrar(nombre, clase);
    salaActual = sala;
    cargando.progreso(0.12, 'Entrando al mundo…');
    // si se corta la conexión, la librería reintenta sola (el servidor guarda tu lugar 40 s)
    sala.reconnection.maxRetries = 12;
    sala.onDrop(() => mostrarConexion('Reconectando…'));
    sala.onReconnect(() => { ocultarConexion(); hud.aviso('¡De vuelta!'); });
    menu.lugar(mundoElegido());
    sala.onMessage('misMundos', (d) => menu.mundos(d));
    sala.onMessage('mundoCreado', (w) => viajar(w));
    sala.onMessage('inventario', (m) => (Array.isArray(m) ? hud.inventario(m, -1) : hud.inventario(m.inv, m.equipado)));
    sala.onMessage('identidad', ({ token, nuevo }) => {
      localStorage.setItem('chibi-token', token);
      if (!nuevo) setTimeout(() => hud.aviso('¡Bienvenido de vuelta! Tu progreso sigue aquí'), 600);
    });
    // los cofres de cueva que ya vaciaste llegan al entrar, antes de que exista la escena
    const saqueados = new Set();
    sala.onMessage('saqueados', (lista) => { for (const id of lista) saqueados.add(id); });
    sala.onMessage('puntos', (lista) => hud.ponerPuntos(lista));
    // los sitios (aldeas, puertos, ruinas...): llegan al entrar y cada vez que se funda uno
    const sitios = [];
    sala.onMessage('sitios', (lista) => sitios.splice(0, sitios.length, ...lista));
    sala.onMessage('creativo', (d) => creativo.estado(d));
    // misiones de los mundos infinitos
    sala.onMessage('misiones', (d) => {
      menu.misiones(d);
      if (d.nueva) { sonido.efecto('victoria'); hud.aviso(`✓ Misión cumplida: ${MISIONES.find((q) => q.id === d.nueva)?.texto ?? ''}`, 3600); }
    });
    sala.onMessage('mision', (m) => {
      menu.mision(m);
      if (m.avanzo) sonido.efecto(m.paso === 5 ? 'victoria' : 'tesoro');
    });
    if (!sala.state?.semilla) await new Promise((ok) => sala.onStateChange.once(ok));
    sala.onLeave((codigo) => {
      salaActual = null;
      trueque.cerrar();
      creativo.reiniciar();
      juego?.destroy(true);
      juego = null;
      document.body.classList.remove('jugando');
      document.getElementById('noche').style.opacity = '0';
      document.getElementById('guias').innerHTML = '';
      mapa.cerrar();
      menu.cerrar();
      hud.ocultar();
      document.getElementById('tactil').hidden = true;
      cargando.ocultar();
      inicio.hidden = false;
      botonJugar.disabled = false;
      if (viajando) { viajando = false; estado.textContent = `Viajando a ${mundoElegido()?.nombre ?? 'tu mundo'}…`; jugar(); return; }
      if (codigo === CODIGO_BORRADO) {   // borraron este mundo
        elegirMundo(null);
        pintarMundoInicio();
        menu.cerrar();
        estado.textContent = 'Ese mundo se borró. Toca Jugar para entrar a otro o crear uno nuevo.';
        return;
      }
      if (codigo === CODIGO_CAMBIADO) {   // el dueño cambió el código
        elegirMundo(null);
        pintarMundoInicio();
        estado.textContent = 'El dueño de ese mundo cambió el código. Pídele el nuevo para volver.';
        return;
      }
      // el servidor se reinició (al actualizarlo) o no se pudo reconectar: se vuelve a entrar solo
      volverAEntrar();
    });
    inicio.hidden = true;
    document.body.classList.add('jugando');
    hud.mostrar();
    if (controles.esTactil) document.getElementById('tactil').hidden = false;
    iniciarPhaser({ sala, callbacks, saqueados, mapa, sonido, sitios, trueque, creativo });
    estado.textContent = '';
    return 'ok';
  } catch (e) {
    console.error(e);
    cargando.ocultar();
    const msg = String(e?.message);
    botonJugar.disabled = false;
    if (msg.includes('sin-permiso') || msg.includes('no-existe')) {
      elegirMundo(null);
      pintarMundoInicio();
      estado.textContent = 'Ese mundo cambió su código o ya no existe. Pide una invitación nueva.';
      return 'permiso';
    }
    estado.textContent = msg.includes('ya-conectado')
      ? 'Ya estás jugando en otra pestaña o dispositivo. Ciérralo para entrar aquí.'
      : 'No se pudo conectar al servidor. Intenta de nuevo en un momento.';
    return msg.includes('ya-conectado') ? 'ocupado' : 'red';
  }
}

// ---------- conexión ----------
// Código con el que el servidor saca a quien ya no tiene el código nuevo del mundo.
const CODIGO_CAMBIADO = 4101;
const CODIGO_BORRADO = 4102;
const avisoConexion = document.getElementById('reconectando');
function mostrarConexion(texto) { avisoConexion.querySelector('b').textContent = texto; avisoConexion.hidden = false; }
function ocultarConexion() { avisoConexion.hidden = true; }
// Vuelve a entrar al mismo mundo, reintentando unos minutos (lo que tarda el servidor en volver).
let volviendo = false;
async function volverAEntrar() {
  if (volviendo) return;
  volviendo = true;
  inicio.hidden = true;   // no se ve el menú de inicio: solo el aviso, encima del juego que se va a cargar
  avisoConexion.classList.add('solido');
  mostrarConexion('Reconectando…');
  const hasta = Date.now() + 3 * 60000;
  let r = 'red';
  while (Date.now() < hasta) {
    r = await jugar({ solo: true });
    if (r === 'ok' || r === 'permiso') break;
    await new Promise((ok) => setTimeout(ok, 2500));
  }
  volviendo = false;
  ocultarConexion();
  avisoConexion.classList.remove('solido');
  if (r !== 'ok') inicio.hidden = false;
  if (r === 'ok') hud.aviso('¡De vuelta!');
  else if (r !== 'permiso') estado.textContent = 'No se pudo volver a conectar. Toca Jugar para intentar de nuevo.';
}

// ---------- mundos privados ----------
let salaActual = null, viajando = false;
// Sin mundo elegido (la primera vez, o si el que tenías ya no existe): entras al tuyo y, si
// todavía no tienes, se crea uno.
async function asegurarMundo(nombre) {
  if (mundoElegido()) return;
  if (localStorage.getItem('chibi-token')) {
    const { lista } = await misMundos();
    const w = lista.find((x) => x.tuyo) ?? lista[0];
    if (w) { elegirMundo({ id: w.id, nombre: w.nombre, codigo: w.codigo }); pintarMundoInicio(); return; }
  }
  estado.textContent = 'Creando tu mundo…';
  const w = await crearMundo(`Mundo de ${nombre || 'Viajero'}`, nombre);
  elegirMundo({ id: w.id, nombre: w.nombre, codigo: w.codigo });
  pintarMundoInicio();
}

// Ir a otro mundo: se sale de este y se entra al otro.
function viajar(m) {
  const actual = mundoElegido();
  menu.cerrar();
  if ((actual?.id ?? null) === (m?.id ?? null)) return;
  elegirMundo(m);
  pintarMundoInicio();
  if (!salaActual) { estado.textContent = m ? `Toca Jugar para entrar a ${m.nombre}` : ''; return; }
  viajando = true;
  hud.aviso(`Viajando a ${m?.nombre ?? 'tu mundo'}…`);
  salaActual.leave();
}
function pintarMundoInicio() {
  $('#mundo-inicio b').textContent = mundoElegido()?.nombre ?? 'Tu mundo (se crea al jugar)';
}
let invitacion = null;   // el mundo al que te invitaron en esta visita (por enlace o código)
// La cuenta SeaKings se abre desde el inicio (sin sala). Al entrar o salir cambia la partida de este
// dispositivo; si el mundo elegido no es de la partida nueva, se elige uno que sí.
crearCuenta({
  alCambiar: async (texto) => {
    estado.textContent = texto;
    const m = mundoElegido();
    if (m && m.id === invitacion) return;   // venías invitado a ese mundo: se respeta
    try {
      const { lista } = localStorage.getItem('chibi-token') ? await misMundos() : { lista: [] };
      if (!m || !lista.some((w) => w.id === m.id)) {
        const w = lista.find((x) => x.tuyo) ?? lista[0];
        elegirMundo(w ? { id: w.id, nombre: w.nombre, codigo: w.codigo } : null);
      }
    } catch { elegirMundo(null); }   // sin conexión: al tocar Jugar se busca
    pintarMundoInicio();
  },
});
$('#elegir-mundo').addEventListener('click', () => menu.alternarMundos(true));
// En la pantalla de inicio no hay sala: los mundos se piden directo al servidor.
async function sinSala(tipo, datos) {
  try {
    if (tipo === 'misMundos') {
      menu.mundos({ ...(await misMundos()), inicio: true, actual: mundoElegido() });
    } else if (tipo === 'crearMundo') {
      const w = await crearMundo(datos?.nombre, inputNombre.value.trim());
      viajar({ id: w.id, nombre: w.nombre, codigo: w.codigo });
      estado.textContent = `¡Listo! Creaste «${w.nombre}». Toca Jugar para entrar.`;
    }
  } catch (e) {
    menu.avisar(e?.message === 'maximo' ? 'Ya tienes el máximo de mundos' : 'No se pudo conectar. Intenta de nuevo en un momento.');
  }
}
// enlace de invitación: ...?unirse=CODIGO
(async () => {
  const params = new URLSearchParams(location.search);
  const codigo = params.get('unirse');
  pintarMundoInicio();
  if (!codigo) return;
  history.replaceState(null, '', location.pathname);
  try {
    const w = await buscarMundo(codigo);
    if (!w) { estado.textContent = 'Esa invitación ya no sirve: pide el código nuevo.'; return; }
    invitacion = w.id;
    elegirMundo({ id: w.id, nombre: w.nombre, codigo: codigo.toUpperCase() });
    pintarMundoInicio();
    estado.textContent = `¡${w.dueno} te invitó a su mundo!`;
  } catch {
    estado.textContent = 'No se pudo revisar la invitación. Intenta de nuevo en un momento.';
  }
})();

function iniciarPhaser(datos) {
  dpr = resolucion();
  juego = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'juego',
    backgroundColor: '#3d8fd8',
    scale: { mode: Phaser.Scale.NONE, width: innerWidth * dpr, height: innerHeight * dpr, zoom: 1 / dpr },
    render: { antialias: true, maxLights: MAX_LUCES },
    banner: false,
  });
  juego.scene.add('juego', Juego, true, { ...datos, hud, controles, dpr, cargando });
  if (import.meta.env.DEV) window.__chibi = { juego, escena, sala: datos.sala };
}

// Ajustar el juego al tamaño de la pantalla. Al volver a la app (o al entrar o salir de pantalla
// completa) el celular tarda en avisar su tamaño nuevo, así que se vuelve a medir varias veces.
let medida = '';
function reajustar() {
  if (!juego) return;
  const w = Math.round(innerWidth), h = Math.round(innerHeight);
  if (`${w}x${h}` === medida) return;
  medida = `${w}x${h}`;
  juego.scale.resize(w * dpr, h * dpr);
  escena()?.ajustarZoom?.();
}
function reajustarPronto() { for (const t of [0, 50, 120, 250, 500, 900, 1500]) setTimeout(reajustar, t); }
addEventListener('resize', reajustarPronto);
window.visualViewport?.addEventListener('resize', reajustarPronto);
addEventListener('pageshow', reajustarPronto);
addEventListener('focus', reajustarPronto);
document.addEventListener('fullscreenchange', reajustarPronto);
screen.orientation?.addEventListener?.('change', reajustarPronto);
document.addEventListener('visibilitychange', () => { if (!document.hidden) reajustarPronto(); });
// En el navegador del celular, al salir de la app se pierde la pantalla completa: el primer toque
// al volver la pide otra vez (el navegador solo deja pedirla al tocar).
document.addEventListener('pointerdown', () => {
  if (document.body.classList.contains('jugando') && controles.esTactil && !document.fullscreenElement && !estaInstalada()) ponerHorizontal();
}, { capture: true });

// ---------- instalar como app ----------
// Chrome solo avisa que se puede instalar después de que tocas la página un rato,
// y nunca si ya está instalada; por eso el botón se muestra siempre y, si Chrome
// todavía no está listo, explica cómo instalar desde su menú.
const botonInstalar = $('#instalar');
const ayudaInstalar = $('#instalar-ios');
const estaInstalada = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone;
const esIphone = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const esChromium = 'onbeforeinstallprompt' in window || /chrome|chromium|crios|edg|samsungbrowser/i.test(navigator.userAgent);
let avisoInstalar = null;
if (!estaInstalada()) {
  if (esIphone) ayudaInstalar.hidden = false;   // Safari no tiene botón: se explica cómo
  else if (esChromium) botonInstalar.hidden = false;
}
addEventListener('beforeinstallprompt', (e) => {   // Chrome, Edge y Android
  e.preventDefault();
  avisoInstalar = e;
  if (!estaInstalada()) { botonInstalar.hidden = false; ayudaInstalar.hidden = true; }
});
botonInstalar.addEventListener('click', async () => {
  if (avisoInstalar) {
    avisoInstalar.prompt();
    await avisoInstalar.userChoice.catch(() => {});
    avisoInstalar = null;
    return;
  }
  ayudaInstalar.innerHTML = controles.esTactil
    ? 'Abre el menú <b>⋮</b> de Chrome y toca <b>Instalar app</b> o <b>Agregar a la pantalla principal</b>. Si ya la instalaste, búscala en tus apps.'
    : 'En la barra de direcciones toca el ícono de <b>instalar</b>, o abre el menú <b>⋮</b> › <b>Transmitir, guardar y compartir</b> › <b>Instalar</b>. Si ya la instalaste, búscala en tus apps.';
  ayudaInstalar.hidden = false;
});
addEventListener('appinstalled', () => { botonInstalar.hidden = true; ayudaInstalar.hidden = true; });
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

document.getElementById('cancelar-colocar').addEventListener('click', () => escena()?.cancelarColocar());
botonJugar.addEventListener('click', jugar);
inputNombre.addEventListener('keydown', (e) => { if (e.key === 'Enter') jugar(); });
