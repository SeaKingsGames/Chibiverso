// Panel de trueque con un aldeano o pescador: tres ofertas de "das esto → te dan esto".
// El botón Cambiar se apaga si no te alcanza; el servidor revisa todo de nuevo.
import { ITEMS, CRIATURAS } from '../../compartido/reglas.js';

export function crearTrueque({ alTrocar, cuantos }) {
  const panel = document.getElementById('trueque'), lista = document.getElementById('trueque-ofertas');
  const titulo = document.getElementById('titulo-trueque');
  let actual = null;
  const cosa = ([item, n], tienes) => `<span class="lado"><img src="/arte/items/${item}.svg" alt=""><b>${n}</b> ${ITEMS[item].nombre}` +
    (tienes !== undefined ? `<small class="${tienes >= n ? '' : 'falta'}">tienes ${tienes}</small>` : '') + '</span>';
  function pintar() {
    titulo.textContent = `${CRIATURAS[actual.tipo].nombre}: trueque`;
    lista.innerHTML = actual.ofertas.map((o, k) => {
      const tienes = cuantos(o.da[0]);
      return `<div class="oferta">${cosa(o.da, tienes)}<span class="flecha" aria-hidden="true">→</span>${cosa(o.recibe)}` +
        `<button class="boton-chico" type="button" data-k="${k}" ${tienes >= o.da[1] ? '' : 'disabled'} aria-label="Cambiar ${o.da[1]} ${ITEMS[o.da[0]].nombre} por ${o.recibe[1]} ${ITEMS[o.recibe[0]].nombre}">Cambiar</button></div>`;
    }).join('');
  }
  function cerrar() { panel.hidden = true; actual = null; }
  lista.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-k]');
    if (b && !b.disabled && actual) alTrocar(actual.id, Number(b.dataset.k));
  });
  document.getElementById('cerrar-trueque').addEventListener('click', cerrar);
  return {
    mostrar(d) { actual = d; panel.hidden = false; pintar(); },
    refrescar() { if (actual && !panel.hidden) pintar(); },
    cerrar,
    get id() { return panel.hidden ? null : actual?.id; },
  };
}
