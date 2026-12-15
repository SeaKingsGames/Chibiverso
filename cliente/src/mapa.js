// Mapa de la isla con tus puntos de referencia. Se pinta en un canvas al abrirlo:
// el terreno (con lo excavado), las cuevas, las casas, tus puntos y dónde estás.
import { MUNDO, TILE, TERRENO, COLORES_PUNTO } from '../../compartido/reglas.js';

const $ = (s) => document.querySelector(s);
const ESCALA = 3;   // px del lienzo por casilla
const COLOR = {
  [TERRENO.HONDA]: [61, 143, 216], [TERRENO.BAJA]: [99, 181, 234], [TERRENO.ARENA]: [241, 216, 153],
  [TERRENO.PASTO]: [124, 203, 105], [TERRENO.BOSQUE]: [88, 166, 76], [TERRENO.TIERRA]: [201, 146, 94], [TERRENO.ROCA]: [180, 172, 164],
  [TERRENO.NIEVE]: [236, 243, 248], [TERRENO.CENIZA]: [96, 84, 98], [TERRENO.LAVA]: [255, 112, 46],
};
const LAGO = [92, 203, 214], LAGO_HONDO = [58, 169, 198];
const NOMBRE_COLOR = ['Azul', 'Rojo', 'Amarillo', 'Verde', 'Morado', 'Rosa', 'Naranja', 'Blanco'];

export function crearMapa({ alCrear, alBorrar }) {
  const panel = $('#mapa'), lienzo = $('#mapa-lienzo'), ctx = lienzo.getContext('2d');
  lienzo.width = lienzo.height = MUNDO * ESCALA;
  const fondo = Object.assign(document.createElement('canvas'), { width: MUNDO, height: MUNDO });
  let datos = null, nuevo = null, color = COLORES_PUNTO[0], listaVista = null;

  // colores para elegir
  const muestras = $('#mapa-colores');
  COLORES_PUNTO.forEach((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'muestra';
    b.style.background = c;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', NOMBRE_COLOR[i]);
    b.setAttribute('aria-checked', String(i === 0));
    b.addEventListener('click', () => {
      color = c;
      for (const o of muestras.children) o.setAttribute('aria-checked', String(o === b));
      pintar();
    });
    muestras.appendChild(b);
  });

  function pintarFondo(mundo) {
    const fctx = fondo.getContext('2d');
    const img = fctx.createImageData(MUNDO, MUNDO);
    for (let y = 0; y < MUNDO; y++) {
      for (let x = 0; x < MUNDO; x++) {
        const t = mundo.tile(x, y);
        const c = mundo.esAgua(t) && !mundo.esMar(x, y) ? (t === TERRENO.HONDA ? LAGO_HONDO : LAGO) : COLOR[t];
        const k = (y * MUNDO + x) * 4;
        img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2]; img.data[k + 3] = 255;
      }
    }
    fctx.putImageData(img, 0, 0);
  }

  const aLienzo = (x, y) => [(x / TILE) * ESCALA, (y / TILE) * ESCALA];
  function rombo(x, y, r, relleno, alfa = 1) {
    ctx.globalAlpha = alfa;
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath();
    ctx.fillStyle = relleno; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#2b1d2e'; ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function pintar() {
    if (!datos) return;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(fondo, 0, 0, lienzo.width, lienzo.height);
    ctx.lineJoin = 'round';
    for (const c of datos.cuevas) {   // cuevas: arco oscuro
      const [x, y] = aLienzo(c.puerta.x, c.puerta.y - 20);
      ctx.beginPath(); ctx.arc(x, y + 3, 9, Math.PI, 0); ctx.lineTo(x + 9, y + 6); ctx.lineTo(x - 9, y + 6); ctx.closePath();
      ctx.fillStyle = '#2b1d2e'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff8ec'; ctx.stroke();
    }
    for (const b of datos.buceos ?? []) {   // manchas de buceo
      const [x, y] = aLienzo(b.x, b.y);
      ctx.beginPath(); ctx.ellipse(x, y, 9, 6, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#15467e'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    }
    for (const h of datos.casas) {   // casas: cuadrito con techo
      const [x, y] = aLienzo(h.x, h.y);
      ctx.fillStyle = h.mia ? '#ffd34d' : '#c98a4b'; ctx.strokeStyle = '#2b1d2e'; ctx.lineWidth = 2.5;
      ctx.fillRect(x - 6, y - 6, 12, 9); ctx.strokeRect(x - 6, y - 6, 12, 9);
      ctx.beginPath(); ctx.moveTo(x - 9, y - 5); ctx.lineTo(x, y - 13); ctx.lineTo(x + 9, y - 5); ctx.closePath();
      ctx.fillStyle = '#e2563f'; ctx.fill(); ctx.stroke();
    }
    for (const p of datos.puntos) { const [x, y] = aLienzo(p.x, p.y); rombo(x, y, 10, p.color); }
    if (nuevo) { const [x, y] = aLienzo(nuevo.x, nuevo.y); rombo(x, y, 10, color, 0.75); }
    const [x, y] = aLienzo(datos.yo.x, datos.yo.y);   // tú
    ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#fff8ec'; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = '#2b1d2e'; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fillStyle = '#ef4b5a'; ctx.fill();
  }

  const distancia = (p) => Math.round(Math.hypot(p.x - datos.yo.x, p.y - datos.yo.y) / TILE);
  function pintarLista() {
    const ul = $('#puntos-lista');
    if (listaVista !== datos.puntos) {
      listaVista = datos.puntos;
      ul.innerHTML = '';
      if (!datos.puntos.length) ul.innerHTML = '<li class="vacio">Todavía no tienes puntos.</li>';
      for (const p of datos.puntos) {
        const li = document.createElement('li');
        li.innerHTML = `<i class="rombo" style="background:${p.color}"></i><b></b><span data-id="${p.id}"></span>`;
        li.querySelector('b').textContent = p.nombre;
        const borrar = document.createElement('button');
        borrar.type = 'button';
        borrar.className = 'cerrar';
        borrar.textContent = '×';
        borrar.setAttribute('aria-label', `Borrar ${p.nombre}`);
        borrar.addEventListener('click', () => alBorrar(p.id));
        li.appendChild(borrar);
        ul.appendChild(li);
      }
    }
    for (const p of datos.puntos) {
      const s = ul.querySelector(`[data-id="${p.id}"]`);
      if (s) s.textContent = `${distancia(p)} m`;
    }
  }

  function donde() {
    $('#mapa-donde').textContent = nuevo
      ? 'Se crea donde tocaste el mapa.'
      : 'Se crea donde estás. Toca el mapa para ponerlo en otro lugar.';
  }

  lienzo.addEventListener('click', (e) => {
    const r = lienzo.getBoundingClientRect();
    nuevo = { x: ((e.clientX - r.left) / r.width) * MUNDO * TILE, y: ((e.clientY - r.top) / r.height) * MUNDO * TILE };
    donde();
    pintar();
  });
  $('#crear-punto').addEventListener('click', () => {
    if (!datos) return;
    const entrada = $('#punto-nombre');
    const pos = nuevo ?? datos.yo;
    alCrear({ nombre: entrada.value.trim() || 'Punto', color, x: pos.x, y: pos.y });
    entrada.value = '';
    nuevo = null;
    donde();
  });

  return {
    get abierto() { return !panel.hidden; },
    abrir(d) {
      datos = d;
      nuevo = null;
      listaVista = null;
      donde();
      pintarFondo(d.mundo);
      panel.hidden = false;
      pintar();
      pintarLista();
    },
    actualizar(d) {
      if (panel.hidden) return;
      datos = d;
      pintar();
      pintarLista();
    },
    cerrar() { panel.hidden = true; nuevo = null; },
  };
}
