import { ITEMS, RECETAS, CASILLAS_INVENTARIO } from '../../compartido/reglas.js';

const DESCRIPCION = {
  hacha: 'Tala árboles en la mitad de golpes y suelta 1 madera extra.',
  pico: 'Pica rocas en la mitad de golpes y suelta 1 piedra extra.',
  jugo: 'Quita mucha sed y un poco de hambre. Para cuando no hay agua cerca.',
};

const $ = (s) => document.querySelector(s);

export function crearHud({ alUsar, alCraftear }) {
  const hud = $('#hud');
  const inv = $('#inventario');
  const jugadores = $('#jugadores');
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
    ocultar() { hud.hidden = true; panel.hidden = true; },
    alternarCrafteo,
    get inventarioActual() { return ultimoInv; },
    stats(s) {
      for (const k of ['vida', 'comida', 'agua']) {
        const el = hud.querySelector(`[data-stat="${k}"]`);
        el.querySelector('i').style.width = `${s[k]}%`;
        el.querySelector('b').textContent = s[k];
        el.classList.toggle('bajo', s[k] <= 25);
      }
    },
    inventario(inv) {
      ultimoInv = inv;
      if (!panel.hidden) pintarRecetas();
      inv.forEach((c, i) => {
        const b = casillas[i];
        const k = `<span class="k">${(i + 1) % 10}</span>`;
        if (!c) { b.innerHTML = k; b.disabled = true; b.classList.remove('comible'); b.setAttribute('aria-label', `Casilla ${i + 1} vacía`); return; }
        const def = ITEMS[c.item];
        b.disabled = !def.comida;
        b.classList.toggle('comible', !!def.comida);
        if (def.usos) {
          const pct = Math.round((c.usos / def.usos) * 100);
          const color = pct > 50 ? '#4fb874' : pct > 20 ? '#e8b13f' : '#e2483d';
          b.innerHTML = `${k}<img src="/arte/items/${c.item}.svg" alt=""><span class="usos"><i style="width:${pct}%;background:${color}"></i></span>`;
          b.setAttribute('aria-label', `${def.nombre}: le quedan ${c.usos} usos`);
        } else {
          b.innerHTML = `${k}<img src="/arte/items/${c.item}.svg" alt=""><span class="n">${c.n}</span>`;
          b.setAttribute('aria-label', `${def.nombre}: ${c.n}${def.comida ? '. Toca para comer' : ''}`);
        }
      });
    },
    jugadores(n) { jugadores.textContent = n === 1 ? '1 jugador' : `${n} jugadores`; },
    aviso,
  };
}
