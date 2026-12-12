import { ITEMS, RECETAS, CASILLAS_INVENTARIO } from '../../compartido/reglas.js';

const DESCRIPCION = {
  cofre: 'Guarda 15 cosas. Solo tú lo puedes abrir. Ponlo afuera o dentro de tu casa.',
  casa: 'Tu casa con interior propio. Entra por la puerta y pon cofres adentro.',
  hacha: 'Tala árboles en la mitad de golpes y suelta 1 madera extra.',
  pico: 'Pica rocas en la mitad de golpes y suelta 1 piedra extra.',
  jugo: 'Quita mucha sed y un poco de hambre. Para cuando no hay agua cerca.',
  pocion: 'Cura 30 de vida. La sanadora cura el doble y también a quien esté cerca.',
};

const $ = (s) => document.querySelector(s);

export function crearHud({ alUsar, alCraftear, alGuardarCofre, alSacarCofre, alCerrarCofre }) {
  const hud = $('#hud');
  const inv = $('#inventario');
  const jugadores = $('#jugadores');
  const reloj = $('#reloj');
  let equipado = -1;
  const casillas = [];
  for (let i = 0; i < CASILLAS_INVENTARIO; i++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'casilla';
    b.innerHTML = `<span class="k">${(i + 1) % 10}</span>`;
    b.addEventListener('click', () => alUsar(i));
    inv.appendChild(b);
    casillas.push(b);
  }

  // ---------- crafteo ----------
  let ultimoInv = Array(CASILLAS_INVENTARIO).fill(null);
  const panel = $('#crafteo');
  const lista = $('#recetas');
  const contar = (item) => ultimoInv.reduce((t, c) => t + (c && c.item === item ? c.n : 0), 0);
  function pintarRecetas() {
    lista.innerHTML = '';
    for (const r of RECETAS) {
      const def = ITEMS[r.da];
      const alcanza = Object.entries(r.pide).every(([item, n]) => contar(item) >= n);
      const div = document.createElement('div');
      div.className = 'receta';
      div.innerHTML = `<img src="/arte/items/${r.da}.svg" alt="">
        <div><b>${def.nombre}</b><small>${DESCRIPCION[r.id] ?? ''}</small>
        <div class="pide">${Object.entries(r.pide).map(([item, n]) => {
          const hay = contar(item);
          return `<span class="${hay < n ? 'falta' : ''}" aria-label="${ITEMS[item].nombre}: tienes ${hay} de ${n}"><img src="/arte/items/${item}.svg" alt="">${Math.min(hay, n)}/${n}</span>`;
        }).join('')}</div></div>`;
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Hacer';
      b.disabled = !alcanza;
      b.addEventListener('click', () => alCraftear(r.id));
      div.appendChild(b);
      lista.appendChild(div);
    }
  }
  function alternarCrafteo(abrir = panel.hidden) {
    panel.hidden = !abrir;
    if (abrir) pintarRecetas();
  }
  // ---------- cofre ----------
  const panelCofre = $('#cofre');
  let itemsCofre = null;
  function casillaHtml(c) {
    if (!c) return '';
    const def = ITEMS[c.item];
    if (def.usos) {
      const pct = Math.round((c.usos / def.usos) * 100);
      return `<img src="/arte/items/${c.item}.svg" alt=""><span class="usos"><i style="width:${pct}%;background:${pct > 50 ? '#4fb874' : pct > 20 ? '#e8b13f' : '#e2483d'}"></i></span>`;
    }
    return `<img src="/arte/items/${c.item}.svg" alt=""><span class="n">${c.n}</span>`;
  }
  function pintarRejilla(contenedor, lista, alTocar) {
    contenedor.innerHTML = '';
    lista.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'casilla';
      b.innerHTML = casillaHtml(c);
      b.disabled = !c;
      b.setAttribute('aria-label', c ? `${ITEMS[c.item].nombre}${ITEMS[c.item].usos ? '' : ': ' + c.n}` : 'Vacía');
      b.addEventListener('click', () => alTocar(i));
      contenedor.appendChild(b);
    });
  }
  function pintarCofre() {
    if (!itemsCofre) return;
    pintarRejilla($('#cofre-casillas'), itemsCofre, alSacarCofre);
    pintarRejilla($('#cofre-inventario'), ultimoInv, alGuardarCofre);
  }
  $('#cerrar-cofre').addEventListener('click', () => alCerrarCofre());

  $('#boton-craftear').addEventListener('click', () => alternarCrafteo());
  $('#cerrar-crafteo').addEventListener('click', () => alternarCrafteo(false));

  let avisoT;
  function aviso(texto, ms = 2200) {
    const a = $('#aviso');
    a.textContent = texto;
    a.classList.add('ver');
    clearTimeout(avisoT);
    avisoT = setTimeout(() => a.classList.remove('ver'), ms);
  }

  return {
    mostrar() { hud.hidden = false; },
    ocultar() { hud.hidden = true; panel.hidden = true; panelCofre.hidden = true; },
    alternarCrafteo,
    get inventarioActual() { return ultimoInv; },
    get crafteoAbierto() { return !panel.hidden; },
    mostrarCofre(items) { itemsCofre = items; panel.hidden = true; panelCofre.hidden = false; pintarCofre(); },
    ocultarCofre() { itemsCofre = null; panelCofre.hidden = true; },
    get cofreAbierto() { return !panelCofre.hidden; },
    stats(s) {
      for (const k of ['vida', 'comida', 'agua']) {
        const el = hud.querySelector(`[data-stat="${k}"]`);
        el.querySelector('i').style.width = `${s[k]}%`;
        el.querySelector('b').textContent = s[k];
        el.classList.toggle('bajo', s[k] <= 25);
      }
    },
    get equipado() { return equipado; },
    inventario(inv, enMano = -1) {
      ultimoInv = inv;
      equipado = enMano;
      if (!panel.hidden) pintarRecetas();
      if (!panelCofre.hidden) pintarCofre();
      inv.forEach((c, i) => {
        const b = casillas[i];
        const k = `<span class="k">${(i + 1) % 10}</span>`;
        if (!c) { b.innerHTML = k; b.disabled = true; b.classList.remove('comible', 'colocable', 'equipable', 'equipado'); b.setAttribute('aria-label', `Casilla ${i + 1} vacía`); return; }
        const def = ITEMS[c.item];
        b.disabled = !(def.comida || def.coloca || def.herramienta || def.cura);
        b.classList.toggle('comible', !!(def.comida || def.cura));
        b.classList.toggle('colocable', !!def.coloca);
        b.classList.toggle('equipable', !!def.herramienta && i !== enMano);
        b.classList.toggle('equipado', i === enMano);
        if (def.usos) {
          const pct = Math.round((c.usos / def.usos) * 100);
          const color = pct > 50 ? '#4fb874' : pct > 20 ? '#e8b13f' : '#e2483d';
          b.innerHTML = `${k}<img src="/arte/items/${c.item}.svg" alt=""><span class="usos"><i style="width:${pct}%;background:${color}"></i></span>`;
          b.setAttribute('aria-label', `${def.nombre}: le quedan ${c.usos} usos. ${i === enMano ? 'En la mano, toca para guardar' : 'Toca para equipar'}`);
        } else {
          b.innerHTML = `${k}<img src="/arte/items/${c.item}.svg" alt=""><span class="n">${c.n}</span>`;
          b.setAttribute('aria-label', `${def.nombre}: ${c.n}${def.comida ? '. Toca para comer' : def.cura ? '. Toca para curarte' : def.coloca ? '. Toca para colocar' : ''}`);
        }
      });
    },
    reloj(minutos, noche) {
      const h = Math.floor(minutos / 60), m = Math.floor(minutos % 60 / 10) * 10;
      reloj.textContent = `${noche ? '🌙' : '☀️'} ${h}:${String(m).padStart(2, '0')}`;
      reloj.classList.toggle('noche', noche);
    },
    jugadores(n) { jugadores.textContent = n === 1 ? '1 jugador' : `${n} jugadores`; },
    aviso,
  };
}
