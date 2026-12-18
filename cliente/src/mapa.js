// Mapa con tus puntos de referencia. Se pinta en un canvas al abrirlo: el terreno (con lo
// excavado), las cuevas, las casas, tus puntos y dónde estás. En la isla global se ve completa;
// en los mundos infinitos, la ventana de 256 casillas alrededor de ti (datos.ventana).
import { TILE, TERRENO, COLORES_PUNTO } from '../../compartido/reglas.js';

const $ = (s) => document.querySelector(s);
const ESCALA = 3;   // px del lienzo por casilla
// Color de cada sitio en los mapas.
export const COLOR_SITIO = { aldea: '#6fbf5f', muelle: '#3f8fd8', ruinas: '#a3a8b0', runas: '#c58cff', olvidado: '#7d6f86',
  'pueblo-desierto': '#e8b07a', 'aldea-iglu': '#bfe6ff', 'aldea-selva': '#3f9a45', 'aldea-hongos': '#a796e6', 'pueblo-minero': '#8e877d' };
export function estrella(ctx, x, y, r, color) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.48 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#2b1d2e'; ctx.stroke();
}

export const COLOR = {
  [TERRENO.HONDA]: [61, 143, 216], [TERRENO.BAJA]: [99, 181, 234], [TERRENO.ARENA]: [241, 216, 153],
  [TERRENO.PASTO]: [124, 203, 105], [TERRENO.BOSQUE]: [88, 166, 76], [TERRENO.TIERRA]: [201, 146, 94], [TERRENO.ROCA]: [180, 172, 164],
  [TERRENO.NIEVE]: [236, 243, 248], [TERRENO.CENIZA]: [96, 84, 98], [TERRENO.LAVA]: [255, 112, 46],
  [TERRENO.SELVA]: [69, 154, 69], [TERRENO.MUSGO]: [167, 150, 230], [TERRENO.PENASCO]: [110, 102, 128],
};
export const LAGO = [92, 203, 214], LAGO_HONDO = [58, 169, 198];
const NOMBRE_COLOR = ['Azul', 'Rojo', 'Amarillo', 'Verde', 'Morado', 'Rosa', 'Naranja', 'Blanco'];

export function crearMapa({ alCrear, alBorrar }) {
  const panel = $('#mapa'), lienzo = $('#mapa-lienzo'), ctx = lienzo.getContext('2d');
  const LADO = 256;
  lienzo.width = lienzo.height = LADO * ESCALA;
  const fondo = Object.assign(document.createElement('canvas'), { width: LADO, height: LADO });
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

  function pintarFondo(mundo, { x0, y0 }) {
    const fctx = fondo.getContext('2d');
    const img = fctx.createImageData(LADO, LADO);
    for (let j = 0; j < LADO; j++) {
      for (let i = 0; i < LADO; i++) {
        const x = x0 + i, y = y0 + j, t = mundo.tile(x, y);
        const c = mundo.esAgua(t) && !mundo.esMar(x, y) ? (t === TERRENO.HONDA ? LAGO_HONDO : LAGO) : COLOR[t];
        const k = (j * LADO + i) * 4;
        img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2]; img.data[k + 3] = 255;
      }
    }
    fctx.putImageData(img, 0, 0);
  }

  const aLienzo = (x, y) => [(x / TILE - datos.ventana.x0) * (lienzo.width / LADO), (y / TILE - datos.ventana.y0) * (lienzo.height / LADO)];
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
    for (const c of datos.cuevas) {   // cuevas: arco oscuro (las mazmorras, con borde rojo)
      const [x, y] = aLienzo(c.puerta.x, c.puerta.y - 20);
      ctx.beginPath(); ctx.arc(x, y + 3, 9, Math.PI, 0); ctx.lineTo(x + 9, y + 6); ctx.lineTo(x - 9, y + 6); ctx.closePath();
      ctx.fillStyle = '#2b1d2e'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = c.mazmorra ? '#ff6b6b' : '#fff8ec'; ctx.stroke();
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
    // sitios: estrella de color con su nombre (encima de todo, para que se lea)
    ctx.font = '600 15px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    for (const st of datos.sitios ?? []) {
      const [x, y] = aLienzo(st.x, st.y);
      if (x < -40 || y < -40 || x > lienzo.width + 40 || y > lienzo.height + 40) continue;
      estrella(ctx, x, y, 12, COLOR_SITIO[st.tipo]);
      ctx.lineWidth = 5; ctx.strokeStyle = '#fff8ec'; ctx.strokeText(st.nombre, x, y - 17);
      ctx.fillStyle = '#2b1d2e'; ctx.fillText(st.nombre, x, y - 17);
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
    const v = datos.ventana;
    nuevo = { x: (v.x0 + ((e.clientX - r.left) / r.width) * LADO) * TILE, y: (v.y0 + ((e.clientY - r.top) / r.height) * LADO) * TILE };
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
      pintarFondo(d.mundo, d.ventana);
      panel.hidden = false;
      pintar();
      pintarLista();
    },
    actualizar(d) {
      if (panel.hidden) return;
      const movida = d.ventana.x0 !== datos.ventana.x0 || d.ventana.y0 !== datos.ventana.y0;
      datos = d;
      if (movida) pintarFondo(d.mundo, d.ventana);   // te alejaste: se recorre la ventana
      pintar();
      pintarLista();
    },
    cerrar() { panel.hidden = true; nuevo = null; },
  };
}
