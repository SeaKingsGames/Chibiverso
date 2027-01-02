// Opciones del jugador (se guardan en este navegador): gráficos, sonido, pantalla y controles.
// Los módulos leen `opciones` cuando lo necesitan; quien quiera enterarse de un cambio usa alCambiarOpcion.
const LLAVE = 'chibi-opciones';

// Lo que prende cada nivel de gráficos. Cada efecto también se puede cambiar por separado.
export const NIVELES = {
  altos: { luces: true, agua: true, viento: true, clima: true, color: true, resolucion: 'alta' },
  medios: { luces: false, agua: true, viento: true, clima: true, color: false, resolucion: 'alta' },
  bajos: { luces: false, agua: false, viento: false, clima: false, color: false, resolucion: 'ahorro' },
};
const EFECTOS = Object.keys(NIVELES.altos);

const POR_DEFECTO = {
  graficos: 'altos', ...NIVELES.altos,
  fps: false, sacudir: true, vibrar: true, controles: 'normal', zurdo: false, zoom: 'normal', nombres: true,
  volEfectos: 100, volMusica: 100,
};

function cargar() {
  try { return { ...POR_DEFECTO, ...JSON.parse(localStorage.getItem(LLAVE) || '{}') }; } catch { return { ...POR_DEFECTO }; }
}

export const opciones = cargar();
const oyentes = new Set();

export function alCambiarOpcion(fn) { oyentes.add(fn); return () => oyentes.delete(fn); }

export function ponerOpcion(llave, valor) {
  if (opciones[llave] === valor) return;
  opciones[llave] = valor;
  if (llave === 'graficos' && NIVELES[valor]) Object.assign(opciones, NIVELES[valor]);
  // si cambias un efecto suelto, el nivel queda como "personalizado" salvo que coincida con uno
  else if (EFECTOS.includes(llave)) opciones.graficos = Object.keys(NIVELES).find((n) => EFECTOS.every((k) => NIVELES[n][k] === opciones[k])) ?? 'personal';
  try { localStorage.setItem(LLAVE, JSON.stringify(opciones)); } catch { /* sin almacenamiento */ }
  aplicarPagina();
  for (const fn of oyentes) fn(llave, valor);
}

// Resolución del juego: cuántos píxeles reales por píxel de pantalla (se aplica al entrar al mundo).
export function resolucion() {
  const real = window.devicePixelRatio || 1;
  return opciones.resolucion === 'ahorro' ? 1 : opciones.resolucion === 'normal' ? Math.min(1.5, real) : Math.min(2, real);
}

export const ZOOM = { cerca: 1.2, normal: 1, lejos: 0.82 };

// Lo que se aplica con CSS: tamaño de los controles, controles para zurdos y el contador de FPS.
export function aplicarPagina() {
  const raiz = document.documentElement;
  raiz.style.setProperty('--ctl', { chico: 0.82, normal: 1, grande: 1.22 }[opciones.controles] ?? 1);
  document.getElementById('tactil')?.classList.toggle('zurdo', !!opciones.zurdo);
  const fps = document.getElementById('fps');
  if (fps) fps.hidden = !opciones.fps;
}
