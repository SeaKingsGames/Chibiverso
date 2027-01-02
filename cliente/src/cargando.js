// Pantalla de carga al entrar a un mundo: tapa el juego mientras se conecta, se cargan los dibujos y se
// arma el terreno que se ve. Se quita sola cuando ya se puede jugar.
const $ = (s) => document.querySelector(s);

const CONSEJOS = [
  'Toca las semillas en la barra para sembrar trigo donde estás parado',
  'Las antorchas se colocan en el suelo y alumbran de noche',
  'Cerca del inicio hay una aldea: sus aldeanos truecan cosas',
  'En Menú → Mundos puedes invitar a tus amigos con un código',
  'La poción de regeneración ayuda mucho contra los jefes',
  'En la tundra hace frío: lleva abrigo o haz una fogata',
  'El bosque encantado brilla de noche, pero salen espectros',
  'Los cofres de las cuevas guardan botín para compartir',
  'Si el juego va lento, baja los gráficos en Menú → Opciones',
  'Con el dash (») esquivas ataques y llegas más rápido',
];

export function crearCargando() {
  const caja = $('#cargando'), barra = $('#cargando-barra'), paso = $('#cargando-paso'), consejo = $('#cargando-consejo'), titulo = $('#cargando-mundo');
  let valor = 0, desde = 0, reloj = 0, quitar = 0, n = Math.floor(Math.random() * CONSEJOS.length);
  const pintarConsejo = () => { consejo.textContent = `💡 ${CONSEJOS[n % CONSEJOS.length]}`; n++; };
  const poner = (v) => { valor = Math.max(valor, Math.min(1, v)); barra.style.width = `${Math.round(valor * 100)}%`; };

  return {
    get visible() { return !caja.hidden; },
    mostrar(mundo) {
      clearTimeout(quitar);
      caja.classList.remove('saliendo');
      if (caja.hidden) {
        valor = 0; poner(0); desde = performance.now();
        paso.textContent = 'Conectando…';
        pintarConsejo();
        clearInterval(reloj);
        reloj = setInterval(pintarConsejo, 3800);
      }
      titulo.textContent = mundo ? `Entrando a ${mundo}` : 'Entrando a tu mundo';
      caja.hidden = false;
    },
    progreso(v, texto) {
      if (caja.hidden) return;
      poner(v);
      if (texto && paso.textContent !== texto) paso.textContent = texto;
    },
    // ya se puede jugar: se llena la barra y se desvanece (no antes de un ratito, para que no parpadee)
    listo() {
      if (caja.hidden) return;
      poner(1);
      paso.textContent = '¡Listo!';
      const falta = Math.max(250, 900 - (performance.now() - desde));
      clearTimeout(quitar);
      quitar = setTimeout(() => {
        caja.classList.add('saliendo');
        quitar = setTimeout(() => { caja.hidden = true; caja.classList.remove('saliendo'); clearInterval(reloj); }, 350);
      }, falta);
    },
    ocultar() { clearTimeout(quitar); clearInterval(reloj); caja.hidden = true; caja.classList.remove('saliendo'); },
  };
}
