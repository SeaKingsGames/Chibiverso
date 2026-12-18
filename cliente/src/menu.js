// El menú (botón pequeño en la esquina): mochila, craftear, mapa, mundos, la misión y los ajustes.
// También el panel de Mundos: el mundo donde estás, tus mundos, crear uno y entrar con código.
import { MISION, MISIONES, ITEMS } from '../../compartido/reglas.js';

const $ = (s) => document.querySelector(s);

export function crearMenu({ sonido, inventario, alViajar, alEnviar, alBuscarCodigo, aviso, alBorrar }) {
  const panel = $('#menu'), panelMundos = $('#mundos'), punto = $('#menu-punto');
  let mision = null, jugadores = 1, datosMundos = null, mundoActual = null;
  // con el panel de Mundos abierto, los avisos salen dentro de él (en la pantalla de inicio no hay HUD)
  let quitarAviso = 0;
  const avisar = (texto, ms = 2600) => {
    if (panelMundos.hidden) { aviso(texto, ms); return; }
    $('#mundos-aviso').textContent = texto;
    clearTimeout(quitarAviso);
    quitarAviso = setTimeout(() => { $('#mundos-aviso').textContent = ''; }, ms);
  };

  function abrir() {
    for (const id of ['crafteo', 'mochila', 'mapa', 'mundos']) $(`#${id}`).hidden = true;
    panel.hidden = false;
    punto.hidden = true;
    pintarMision();
  }
  const cerrar = () => { panel.hidden = true; };
  const alternar = (si = panel.hidden) => (si ? abrir() : cerrar());
  $('#boton-menu').addEventListener('click', () => alternar());
  $('#cerrar-menu').addEventListener('click', cerrar);
  // al abrir algo desde el menú, el menú se cierra (cada botón ya abre su panel por su lado)
  for (const id of ['boton-mochila', 'boton-craftear']) $(`#${id}`).addEventListener('click', cerrar);
  $('#boton-mundos').addEventListener('click', () => alternarMundos(true));

  // ---------- ajustes ----------
  for (const [id, prendido, alternarAjuste] of [
    ['ajuste-efectos', () => sonido.efectos, () => sonido.alternarEfectos()],
    ['ajuste-musica', () => sonido.musica, () => sonido.alternarMusica()],
  ]) {
    const caja = $(`#${id}`);
    caja.checked = prendido();
    caja.addEventListener('change', () => { if (alternarAjuste() !== caja.checked) caja.checked = prendido(); });
  }
  const cajaSangre = $('#ajuste-sangre');
  cajaSangre.checked = localStorage.getItem('chibi-sangre') !== '0';
  cajaSangre.addEventListener('change', () => localStorage.setItem('chibi-sangre', cajaSangre.checked ? '1' : '0'));
  function pintarLugar() {
    const donde = mundoActual ? mundoActual.nombre : 'Tu mundo';
    $('#menu-mundo').textContent = `🌍 ${donde} · ${jugadores === 1 ? '1 jugador' : `${jugadores} jugadores`} aquí`;
  }

  // ---------- misión ----------
  function pintarMision() {
    const ol = $('#mision-pasos');
    ol.replaceChildren();
    if (!mision) return;
    const ultimo = MISION.pasos.length - 1;
    const completa = mision.paso >= ultimo && inventario().some((c) => c?.item === 'amuleto');
    MISION.pasos.forEach((texto, i) => {
      if (i === ultimo && !completa && mision.paso < ultimo) return;   // el "¡cumplida!" no se adelanta
      const li = document.createElement('li');
      li.textContent = i === 1 && mision.paso === 1 ? `${texto} (${Math.min(3, mision.fragmentos)}/3)` : texto;
      li.className = i < mision.paso || completa ? 'hecho' : i === mision.paso ? 'ahora' : '';
      ol.appendChild(li);
    });
  }

  // ---------- misiones de este mundo ----------
  let hechas = new Set();
  function pintarMisiones() {
    const ol = $('#misiones-lista');
    ol.replaceChildren();
    for (const m of MISIONES) {
      const li = document.createElement('li');
      li.className = hechas.has(m.id) ? 'hecho' : '';
      const t = document.createElement('span');
      t.textContent = (hechas.has(m.id) ? '✓ ' : '') + m.texto;
      const premio = document.createElement('span');
      premio.className = 'premio';
      premio.setAttribute('aria-label', `Premio: ${m.premio.map(([it, n]) => `${n} ${ITEMS[it].nombre}`).join(', ')}`);
      premio.innerHTML = m.premio.map(([it, n]) => `<img src="/arte/items/${it}.svg" alt="">${n > 1 ? `<b>${n}</b>` : ''}`).join('');
      li.append(t, premio);
      ol.appendChild(li);
    }
    $('#misiones-cuenta').textContent = `${hechas.size}/${MISIONES.length}`;
  }

  // ---------- mundos ----------
  function alternarMundos(si = panelMundos.hidden) {
    panelMundos.hidden = !si;
    if (!si) return;
    for (const id of ['crafteo', 'mochila', 'mapa', 'menu']) $(`#${id}`).hidden = true;
    $('#mundos-aviso').textContent = '';
    pintarMundos();
    alEnviar('misMundos');
  }
  $('#cerrar-mundos').addEventListener('click', () => alternarMundos(false));

  function boton(texto, clase, accion) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `boton-crear ${clase}`;
    b.textContent = texto;
    b.addEventListener('click', accion);
    return b;
  }

  function invitacion(a) { return `${location.origin}/?unirse=${a.codigo}`; }

  function pintarMundos() {
    const inicio = !!datosMundos?.inicio;   // en la pantalla de inicio: se elige el mundo antes de jugar
    let a = datosMundos?.actual ?? null;
    if (a) a = { ...a, ...(datosMundos?.lista ?? []).find((w) => w.id === a.id) };
    const caja = $('#mundo-actual');
    caja.replaceChildren();
    const h = document.createElement('h3');
    h.textContent = inicio ? 'Vas a entrar a' : 'Estás en';
    const nombre = document.createElement('p');
    nombre.className = 'cofre-ayuda';
    caja.append(h, nombre);
    if (!a) {
      nombre.innerHTML = 'Todavía no tienes mundo: al tocar <b>Jugar</b> se crea el tuyo.';
    } else {
      const b = document.createElement('b');
      b.textContent = a.nombre;
      nombre.append(b, a.tuyo ? ' (tuyo)' : a.dueno ? ` (de ${a.dueno})` : '');
    }
    if (a?.codigo) {
      const ayuda = document.createElement('p');
      ayuda.className = 'cofre-ayuda';
      ayuda.textContent = 'Para invitar a tus amigos, mándales el enlace o el código:';
      const codigo = document.createElement('code');
      codigo.className = 'codigo-grande';
      codigo.textContent = a.codigo;
      const fila = document.createElement('div');
      fila.className = 'fila-botones';
      fila.append(boton('Compartir invitación', '', async () => {
        const texto = `¡Ven a jugar Chibiverso conmigo en «${a.nombre}»! Código: ${a.codigo}`;
        try {
          if (navigator.share) { await navigator.share({ title: 'Chibiverso', text: texto, url: invitacion(a) }); return; }
        } catch (e) { if (e?.name === 'AbortError') return; }
        await navigator.clipboard?.writeText(`${texto}\n${invitacion(a)}`).catch(() => {});
        avisar('Invitación copiada');
      }));
      fila.append(boton('Copiar código', 'boton-claro', async () => {
        await navigator.clipboard?.writeText(a.codigo).catch(() => {});
        avisar('Código copiado');
      }));
      caja.append(ayuda, codigo, fila);
      if (!inicio) {   // opción del mundo: cofres, hornos y tesoros compartidos o cada quien lo suyo
        const op = document.createElement('p');
        op.className = 'cofre-ayuda';
        op.textContent = a.compartir === false
          ? 'Cofres y hornos: cada quien usa los suyos, y cada quien saca su propio botín de los tesoros.'
          : 'Cofres y hornos: todos pueden usarlos, y los tesoros se comparten (lo que uno saca ya no está para los demás).';
        caja.append(op);
        if (a.tuyo) caja.append(boton(a.compartir === false ? 'Compartir cofres y hornos' : 'Que cada quien use los suyos', 'boton-claro',
          () => alEnviar('opcionMundo', { compartir: a.compartir === false })));
      }
      if (a.tuyo && !inicio) {
        const nota = document.createElement('p');
        nota.className = 'cofre-ayuda';
        nota.textContent = '¿Alguien que no quieres? Cambia el código: todos salen y solo entra quien tenga el nuevo.';
        caja.append(nota, boton('Cambiar código', 'boton-claro', () => {
          if (!confirmar.activo) { confirmar.activo = true; avisar('Toca otra vez para cambiar el código'); setTimeout(() => { confirmar.activo = false; }, 3000); return; }
          confirmar.activo = false;
          alEnviar('nuevoCodigo');
        }));
      }
    }

    const lista = $('#mundos-lista');
    lista.replaceChildren();
    const fila = (texto, sub, aqui, alEntrar) => {
      const li = document.createElement('li');
      if (aqui) li.className = 'aqui';
      const b = document.createElement('b');
      b.textContent = texto;
      const s = document.createElement('span');
      s.textContent = sub;
      li.append(b, s);
      if (aqui) {
        const s2 = document.createElement('span');
        s2.textContent = inicio ? 'elegido' : 'aquí estás';
        li.append(s2);
      } else {
        li.append(boton(inicio ? 'Elegir' : 'Entrar', '', alEntrar));
      }
      lista.appendChild(li);
      return li;
    };
    for (const w of datosMundos?.lista ?? []) {
      const li = fila(w.nombre, w.tuyo ? 'tuyo' : `de ${w.dueno}`, a?.id === w.id, () => alViajar({ id: w.id, nombre: w.nombre }));
      if (!w.tuyo || !alBorrar) continue;
      // borrar: se pide tocar dos veces (no se puede deshacer)
      const b = boton('Borrar', 'boton-claro boton-borrar', () => {
        if (confirmar.borrar !== w.id) {
          confirmar.borrar = w.id;
          b.textContent = '¿Seguro?';
          avisar(`Toca otra vez para borrar «${w.nombre}» para siempre (con todo lo construido)`);
          setTimeout(() => { if (confirmar.borrar === w.id) { confirmar.borrar = null; b.textContent = 'Borrar'; } }, 3500);
          return;
        }
        confirmar.borrar = null;
        b.disabled = true;
        alBorrar(w);
      });
      b.setAttribute('aria-label', `Borrar el mundo ${w.nombre}`);
      li.append(b);
    }
    const propios = (datosMundos?.lista ?? []).filter((w) => w.tuyo).length, max = datosMundos?.max ?? 3;
    $('#mundos-cuantos').textContent = `Cada mundo tiene su propia isla y su propio progreso. Tienes ${propios} de ${max}.`;
    $('#crear-mundo').disabled = propios >= max;
    $('#crear-mundo').textContent = inicio ? 'Crear' : 'Crear y entrar';
  }
  const confirmar = { activo: false };

  $('#crear-mundo').addEventListener('click', () => {
    alEnviar('crearMundo', { nombre: $('#mundo-nombre').value.trim() });
    $('#crear-mundo').disabled = true;
    setTimeout(() => { $('#crear-mundo').disabled = false; }, 5000);
  });
  const entrarConCodigo = async () => {
    const codigo = $('#mundo-codigo').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (codigo.length !== 6) { avisar('El código tiene 6 letras y números'); return; }
    try {
      const w = await alBuscarCodigo(codigo);
      if (!w) { avisar('No hay ningún mundo con ese código'); return; }
      alViajar({ id: w.id, nombre: w.nombre, codigo });
    } catch {
      avisar('Espera un momento y vuelve a intentar');
    }
  };
  $('#entrar-codigo').addEventListener('click', entrarConCodigo);
  $('#mundo-codigo').addEventListener('keydown', (e) => { if (e.key === 'Enter') entrarConCodigo(); });

  return {
    get abierto() { return !panel.hidden; },
    get mundosAbierto() { return !panelMundos.hidden; },
    alternar,
    cerrar() { cerrar(); alternarMundos(false); },
    alternarMundos,
    // la misión avanza: punto rojo en el botón del menú y un aviso
    misiones(d) {
      hechas = new Set(d.hechas);
      if (d.nueva && panel.hidden) punto.hidden = false;
      pintarMisiones();
    },
    mision(m) {
      const antes = mision?.paso;
      mision = { paso: m.paso, fragmentos: m.fragmentos };
      if (m.avanzo && antes !== undefined) {
        aviso(`📜 ${MISION.pasos[m.paso]}`, 3200);
        if (panel.hidden) punto.hidden = false;
      }
      pintarMision();
    },
    inventarioCambio() { if (!panel.hidden) pintarMision(); },
    jugadores(n) { jugadores = n; pintarLugar(); },
    lugar(m) { mundoActual = m; pintarLugar(); },
    mundos(datos) { datosMundos = datos; if (!panelMundos.hidden) pintarMundos(); },
    avisar,
  };
}
