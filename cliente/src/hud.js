import { ITEMS, CASILLAS_INVENTARIO } from '../../compartido/reglas.js';

const $ = (s) => document.querySelector(s);

export function crearHud({ alUsar }) {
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
    ocultar() { hud.hidden = true; },
    stats(s) {
      for (const k of ['vida', 'comida', 'agua']) {
        const el = hud.querySelector(`[data-stat="${k}"]`);
        el.querySelector('i').style.width = `${s[k]}%`;
        el.querySelector('b').textContent = s[k];
        el.classList.toggle('bajo', s[k] <= 25);
      }
    },
    inventario(lista) {
      lista.forEach((c, i) => {
        const b = casillas[i];
        const k = `<span class="k">${(i + 1) % 10}</span>`;
        if (!c) { b.innerHTML = k; b.disabled = true; b.classList.remove('comible'); b.setAttribute('aria-label', `Casilla ${i + 1} vacía`); return; }
        const def = ITEMS[c.item];
        b.disabled = !def.comida;
        b.classList.toggle('comible', !!def.comida);
        b.innerHTML = `${k}<img src="/arte/items/${c.item}.svg" alt=""><span class="n">${c.n}</span>`;
        b.setAttribute('aria-label', `${def.nombre}: ${c.n}${def.comida ? '. Toca para comer' : ''}`);
      });
    },
    jugadores(n) { jugadores.textContent = n === 1 ? '1 jugador' : `${n} jugadores`; },
    aviso,
  };
}
