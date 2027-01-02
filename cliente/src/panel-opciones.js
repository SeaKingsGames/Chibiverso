// Panel de Opciones (Menú → Opciones): gráficos, sonido, pantalla y controles, y juego.
import { opciones, ponerOpcion, NIVELES } from './opciones.js';
import { sangreActiva } from './sangre.js';

const $ = (s) => document.querySelector(s);

export function crearPanelOpciones({ sonido, webgl }) {
  const panel = $('#opciones'), cuerpo = $('#opciones-cuerpo');

  const seccion = (titulo) => {
    const s = document.createElement('section');
    s.className = 'opciones-seccion';
    s.innerHTML = `<h3>${titulo}</h3>`;
    cuerpo.append(s);
    return s;
  };
  const fila = (donde, texto, ayuda, control) => {
    const f = document.createElement('div');
    f.className = 'opcion-fila';
    const t = document.createElement('div');
    t.className = 'opcion-texto';
    t.innerHTML = `<b>${texto}</b>${ayuda ? `<small>${ayuda}</small>` : ''}`;
    f.append(t, control);
    donde.append(f);
    return f;
  };
  // interruptor sí/no
  const interruptor = (leer, cambiar, nombre) => {
    const l = document.createElement('label');
    l.className = 'interruptor solo';
    l.innerHTML = `<input type="checkbox" aria-label="${nombre}"><span></span>`;
    const c = l.querySelector('input');
    c.checked = leer();
    c.addEventListener('change', () => { cambiar(c.checked); c.checked = leer(); pintar(); });
    l.refrescar = () => { c.checked = leer(); };
    return l;
  };
  // botones de una sola opción (como pestañas)
  const botones = (valores, leer, cambiar, nombre) => {
    const g = document.createElement('div');
    g.className = 'opcion-botones';
    g.setAttribute('role', 'group');
    g.setAttribute('aria-label', nombre);
    for (const [valor, texto] of valores) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = texto;
      b.dataset.valor = valor;
      b.addEventListener('click', () => { cambiar(valor); pintar(); });
      g.append(b);
    }
    g.refrescar = () => { for (const b of g.children) b.setAttribute('aria-pressed', String(b.dataset.valor === String(leer()))); };
    return g;
  };
  const deslizador = (leer, cambiar, nombre) => {
    const r = document.createElement('input');
    r.type = 'range'; r.min = '0'; r.max = '100'; r.step = '5';
    r.className = 'opcion-rango';
    r.setAttribute('aria-label', nombre);
    r.value = String(leer());
    r.addEventListener('input', () => cambiar(Number(r.value)));
    r.refrescar = () => { r.value = String(leer()); };
    return r;
  };

  const controles = [];
  const poner = (c) => { controles.push(c); return c; };
  const op = (k) => () => opciones[k];
  const cambia = (k) => (v) => ponerOpcion(k, v);

  // ---------- gráficos ----------
  const g = seccion('🎨 Gráficos');
  fila(g, 'Calidad', 'Altos: luces con relieve y color por bioma. Si el juego va lento, bájala.',
    poner(botones([['altos', 'Altos'], ['medios', 'Medios'], ['bajos', 'Bajos']], op('graficos'), cambia('graficos'), 'Calidad de gráficos')));
  const sinWebgl = webgl ? '' : ' (este equipo no lo permite)';
  fila(g, 'Luces con relieve', `De noche y en cuevas, las antorchas y fogatas iluminan de verdad${sinWebgl}`, poner(interruptor(op('luces'), cambia('luces'), 'Luces con relieve')));
  fila(g, 'Color según el bioma', `Cada bioma con su color y la orilla de la pantalla más oscura${sinWebgl}`, poner(interruptor(op('color'), cambia('color'), 'Color según el bioma')));
  fila(g, 'Agua con brillos', '', poner(interruptor(op('agua'), cambia('agua'), 'Agua con brillos')));
  fila(g, 'Viento en los árboles', '', poner(interruptor(op('viento'), cambia('viento'), 'Viento en los árboles')));
  fila(g, 'Clima', 'Lluvia, nieve en la tundra y ceniza en el bioma muerto', poner(interruptor(op('clima'), cambia('clima'), 'Clima')));
  fila(g, 'Resolución', 'Ahorro va más fluido en celulares. Se aplica al volver a entrar al mundo.',
    poner(botones([['alta', 'Alta'], ['normal', 'Normal'], ['ahorro', 'Ahorro']], op('resolucion'), cambia('resolucion'), 'Resolución')));
  fila(g, 'Mostrar FPS', 'Cuadros por segundo, arriba', poner(interruptor(op('fps'), cambia('fps'), 'Mostrar FPS')));

  // ---------- sonido ----------
  const s = seccion('🔊 Sonido');
  fila(s, 'Efectos de sonido', '', poner(interruptor(() => sonido.efectos, (v) => { if (v !== sonido.efectos) sonido.alternarEfectos(); }, 'Efectos de sonido')));
  fila(s, 'Volumen de efectos', '', poner(deslizador(op('volEfectos'), (v) => { ponerOpcion('volEfectos', v); sonido.volumen(); }, 'Volumen de efectos')));
  fila(s, 'Música', '', poner(interruptor(() => sonido.musica, (v) => { if (v !== sonido.musica) sonido.alternarMusica(); }, 'Música')));
  fila(s, 'Volumen de música', '', poner(deslizador(op('volMusica'), (v) => { ponerOpcion('volMusica', v); sonido.volumen(); }, 'Volumen de música')));

  // ---------- pantalla y controles ----------
  const p = seccion('📱 Pantalla y controles');
  fila(p, 'Zoom', 'Qué tan cerca se ve el mundo', poner(botones([['cerca', 'Cerca'], ['normal', 'Normal'], ['lejos', 'Lejos']], op('zoom'), cambia('zoom'), 'Zoom')));
  fila(p, 'Tamaño de los controles', 'Joystick y botones en el celular', poner(botones([['chico', 'Chico'], ['normal', 'Normal'], ['grande', 'Grande']], op('controles'), cambia('controles'), 'Tamaño de los controles')));
  fila(p, 'Controles para zurdos', 'El joystick a la derecha y los botones a la izquierda', poner(interruptor(op('zurdo'), cambia('zurdo'), 'Controles para zurdos')));
  fila(p, 'Sacudir la pantalla', 'Con golpes y explosiones', poner(interruptor(op('sacudir'), cambia('sacudir'), 'Sacudir la pantalla')));
  fila(p, 'Vibración', 'Cuando te lastiman (en celulares que vibran)', poner(interruptor(op('vibrar'), cambia('vibrar'), 'Vibración')));
  fila(p, 'Nombres de los jugadores', '', poner(interruptor(op('nombres'), cambia('nombres'), 'Nombres de los jugadores')));

  // ---------- juego ----------
  const j = seccion('⚔️ Juego');
  fila(j, 'Sangre', 'Al pegarle a animales y bichos', poner(interruptor(sangreActiva, (v) => localStorage.setItem('chibi-sangre', v ? '1' : '0'), 'Sangre')));

  function pintar() { for (const c of controles) c.refrescar?.(); }
  pintar();

  const abrir = () => { for (const id of ['menu', 'crafteo', 'mochila', 'mapa', 'mundos']) { const el = $(`#${id}`); if (el) el.hidden = true; } pintar(); panel.hidden = false; };
  const cerrar = () => { panel.hidden = true; };
  $('#cerrar-opciones').addEventListener('click', cerrar);
  $('#abrir-opciones').addEventListener('click', abrir);
  return { abrir, cerrar, get abierto() { return !panel.hidden; } };
}

export { NIVELES };
