// Modo creativo: el panel (interruptor, catálogo con todo y quién puede crear), el editor de las
// piezas de eventos (generador, letrero, aldeano con misión) y la ventana de la misión para quien juega.
import { ITEMS, CRIATURAS, CREATIVO, ESTRUCTURAS } from '../../compartido/reglas.js';

const $ = (s) => document.querySelector(s);
const nombreItem = (it) => ITEMS[it]?.nombre ?? it;

// Grupos del catálogo, en orden.
function grupoDe(it) {
  const d = ITEMS[it];
  if (d.creativo) return ESTRUCTURAS[d.coloca]?.evento ? 'Eventos' : 'Decoración';
  if (d.coloca) return 'Construcción';
  if (d.herramienta || d.usos || d.barca || it === 'escafandra' || it === 'abrigo' || it === 'amuleto') return 'Herramientas';
  if (d.comida || d.cura || d.agua) return 'Comida y salud';
  return 'Materiales';
}
const GRUPOS = ['Eventos', 'Decoración', 'Construcción', 'Herramientas', 'Comida y salud', 'Materiales'];
const AYUDA_EVENTOS = 'Generador: suelta criaturas o jefes. Cofre de premio: cada jugador se lleva una copia de lo que pongas. Letrero: escribe lo que quieras. Aldeano con misión: pide algo y da un premio.';

export function crearCreativo({ enviar, cuantos, aviso, alCambiar }) {
  const panel = $('#creativo'), editor = $('#editor'), ventanaGuia = $('#mision-guia');
  let estado = { puede: false, activo: false, dueno: false }, editando = null, guia = null;

  // ---------- panel ----------
  function pintarCatalogo() {
    const caja = $('#creativo-catalogo');
    caja.replaceChildren();
    if (!estado.activo) return;
    const porGrupo = new Map(GRUPOS.map((g) => [g, []]));
    for (const it of Object.keys(ITEMS)) porGrupo.get(grupoDe(it)).push(it);
    for (const [g, lista] of porGrupo) {
      if (!lista.length) continue;
      const h = document.createElement('h3');
      h.className = 'cofre-sub';
      h.textContent = g;
      const rejilla = document.createElement('div');
      rejilla.className = 'rejilla catalogo';
      for (const it of lista) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'casilla';
        b.title = nombreItem(it);
        b.setAttribute('aria-label', `Tomar ${nombreItem(it)}`);
        b.innerHTML = `<img src="/arte/items/${it}.svg" alt="">`;
        b.addEventListener('click', () => { enviar('tomarCreativo', { item: it }); aviso(`+ ${nombreItem(it)}`, 1200); });
        rejilla.appendChild(b);
      }
      caja.append(h, rejilla);
      if (g === 'Eventos') { const p = document.createElement('p'); p.className = 'cofre-ayuda'; p.textContent = AYUDA_EVENTOS; caja.appendChild(p); }
    }
  }
  function pintarPermisos() {
    const sec = $('#creativo-permisos'), ul = $('#creativo-lista');
    sec.hidden = !estado.dueno;
    if (!estado.dueno) return;
    ul.replaceChildren();
    const fila = (nombre, sub, texto, accion, claro) => {
      const li = document.createElement('li');
      const b = document.createElement('b'); b.textContent = nombre;
      const s = document.createElement('span'); s.textContent = sub;
      const bt = document.createElement('button');
      bt.type = 'button'; bt.className = `boton-crear ${claro ? 'boton-claro' : ''}`; bt.textContent = texto;
      bt.addEventListener('click', accion);
      li.append(b, s, bt);
      ul.appendChild(li);
    };
    for (const c of estado.creadores ?? []) fila(c.nombre, c.aqui ? 'puede crear · aquí' : 'puede crear', 'Quitar', () => enviar('permisoCreativo', { si: false, clave: c.clave }), true);
    for (const j of estado.jugadores ?? []) fila(j.nombre, 'jugando aquí', 'Dejar crear', () => enviar('permisoCreativo', { si: true, sid: j.sid }));
    if (!ul.children.length) {
      const li = document.createElement('li');
      li.textContent = 'Cuando entren tus amigos, aquí les puedes dar permiso de crear.';
      ul.appendChild(li);
    }
  }
  function pintar() {
    $('#ajuste-creativo').checked = estado.activo;
    $('#creativo-ayuda').textContent = estado.activo
      ? 'Tienes todo infinito, rompes de un golpe y nada te hace daño. Toca algo para llevarte una pila. Lo que tomas aquí se queda en creativo.'
      : 'Arma tu propio evento: construye sin límites, pon criaturas y jefes, cofres con premio, letreros y misiones. Al salir recuperas tu inventario normal.';
    pintarCatalogo();
    pintarPermisos();
  }
  $('#ajuste-creativo').addEventListener('change', (e) => { enviar('modoCreativo', { si: e.target.checked }); e.target.checked = estado.activo; });
  function abrir() {
    for (const id of ['crafteo', 'mochila', 'mapa', 'mundos', 'menu', 'editor', 'mision-guia']) $(`#${id}`).hidden = true;
    panel.hidden = false;
    pintar();
  }
  const cerrar = () => { panel.hidden = true; editor.hidden = true; ventanaGuia.hidden = true; };
  $('#cerrar-creativo').addEventListener('click', () => { panel.hidden = true; });
  $('#boton-creativo-hud').addEventListener('click', () => (panel.hidden ? abrir() : (panel.hidden = true)));

  // ---------- editor de piezas ----------
  const opcionesItem = (sel) => Object.keys(ITEMS).sort((a, b) => nombreItem(a).localeCompare(nombreItem(b), 'es'))
    .map((it) => `<option value="${it}"${it === sel ? ' selected' : ''}>${nombreItem(it)}</option>`).join('');
  const escapar = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function mostrarEditor({ id, tipo, datos }) {
    editando = { id, tipo };
    const c = $('#editor-campos');
    $('#titulo-editor').textContent = ESTRUCTURAS[tipo].nombre;
    if (tipo === 'generador') {
      const crs = CREATIVO.criaturas().sort((a, b) => CRIATURAS[a].nombre.localeCompare(CRIATURAS[b].nombre, 'es'));
      c.innerHTML = `<label class="etiqueta">Criatura<select id="ed-criatura" class="campo">${crs.map((k) => `<option value="${k}"${k === datos.criatura ? ' selected' : ''}>${CRIATURAS[k].nombre}${CRIATURAS[k].jefe ? ' (jefe)' : ''}</option>`).join('')}</select></label>
        <div class="fila-campo"><label class="etiqueta">¿Cuántas a la vez?<input id="ed-cuantos" class="campo" type="number" min="${CREATIVO.cuantos[0]}" max="${CREATIVO.cuantos[1]}" value="${datos.cuantos}"></label>
        <label class="etiqueta">Vuelve cada (segundos)<input id="ed-cada" class="campo" type="number" min="${CREATIVO.cada[0]}" max="${CREATIVO.cada[1]}" value="${datos.cada}"></label></div>
        <p class="cofre-ayuda">Suelta criaturas aquí cuando alguien anda cerca. Si matan una, vuelve después de ese tiempo. Solo se ve en creativo.</p>`;
    } else if (tipo === 'cartel') {
      c.innerHTML = `<label class="etiqueta">Lo que dice<textarea id="ed-texto" class="campo" rows="3" maxlength="${CREATIVO.texto}" placeholder="¡Bienvenidos al evento!">${escapar(datos.texto)}</textarea></label>`;
    } else {
      c.innerHTML = `<label class="etiqueta">Nombre<input id="ed-nombre" class="campo" maxlength="20" value="${escapar(datos.nombre)}"></label>
        <label class="etiqueta">Lo que dice<textarea id="ed-texto" class="campo" rows="3" maxlength="${CREATIVO.texto}">${escapar(datos.texto)}</textarea></label>
        <div class="fila-campo"><label class="etiqueta">Pide<select id="ed-pide" class="campo">${opcionesItem(datos.pide[0])}</select></label>
        <label class="etiqueta corto">Cuántos<input id="ed-pide-n" class="campo" type="number" min="1" max="64" value="${datos.pide[1]}"></label></div>
        <div class="fila-campo"><label class="etiqueta">Da de premio<select id="ed-premio" class="campo">${opcionesItem(datos.premio[0])}</select></label>
        <label class="etiqueta corto">Cuántos<input id="ed-premio-n" class="campo" type="number" min="1" max="64" value="${datos.premio[1]}"></label></div>
        <p class="cofre-ayuda">Cada jugador la puede cumplir una vez.</p>`;
    }
    for (const id2 of ['creativo', 'mision-guia']) $(`#${id2}`).hidden = true;
    editor.hidden = false;
  }
  const num = (sel) => Math.round(Number($(sel).value));
  $('#guardar-editor').addEventListener('click', () => {
    if (!editando) return;
    const { id, tipo } = editando;
    const datos = tipo === 'generador' ? { criatura: $('#ed-criatura').value, cuantos: num('#ed-cuantos'), cada: num('#ed-cada') }
      : tipo === 'cartel' ? { texto: $('#ed-texto').value }
      : { nombre: $('#ed-nombre').value, texto: $('#ed-texto').value, pide: [$('#ed-pide').value, num('#ed-pide-n')], premio: [$('#ed-premio').value, num('#ed-premio-n')] };
    enviar('configurar', { id, datos });
    editor.hidden = true;
  });
  $('#cerrar-editor').addEventListener('click', () => { editor.hidden = true; });

  // ---------- misión del aldeano ----------
  function pintarGuia() {
    if (!guia) return;
    $('#titulo-guia').textContent = guia.nombre || 'Aldeano';
    $('#guia-texto').textContent = guia.texto || '…';
    const [pide, n] = guia.pide, [premio, r] = guia.premio, tienes = cuantos(pide);
    const lado = (it, k, extra = '') => `<span class="lado"><img src="/arte/items/${it}.svg" alt=""><b>${k}</b> ${escapar(nombreItem(it))}${extra}</span>`;
    $('#guia-trato').innerHTML = guia.hecha
      ? '<p class="cofre-ayuda">✓ Ya cumpliste esta misión.</p>'
      : lado(pide, n, `<small class="${tienes >= n ? '' : 'falta'}">tienes ${tienes}</small>`) + '<span class="flecha" aria-hidden="true">→</span>' + lado(premio, r) +
        `<button class="boton-chico" id="entregar-guia" type="button" ${tienes >= n ? '' : 'disabled'}>Entregar</button>`;
    $('#entregar-guia')?.addEventListener('click', () => enviar('entregarGuia', { id: guia.id }));
    $('#guia-nota').hidden = !guia.creativo;
  }
  $('#cerrar-guia').addEventListener('click', () => { ventanaGuia.hidden = true; guia = null; });

  return {
    get activo() { return estado.activo; },
    get puede() { return estado.puede; },
    estado(d) {
      const cambio = d.activo !== estado.activo;
      estado = d;
      $('#boton-creativo').hidden = !d.puede;
      $('#boton-creativo-hud').hidden = !d.activo;
      document.body.classList.toggle('creativo', !!d.activo);
      if (!panel.hidden) pintar();
      if (cambio) { aviso(d.activo ? '✦ Modo creativo' : 'Modo normal', 1800); alCambiar?.(); }
    },
    abrir, cerrar,
    editar(id, tipo) { enviar('pedirConfiguracion', { id, tipo }); },
    mostrarEditor,
    mostrarGuia(d) { guia = d; for (const id of ['creativo', 'editor']) $(`#${id}`).hidden = true; ventanaGuia.hidden = false; pintarGuia(); },
    cerrarGuia() { ventanaGuia.hidden = true; guia = null; },
    refrescar() { if (guia && !ventanaGuia.hidden) pintarGuia(); },
    reiniciar() { estado = { puede: false, activo: false, dueno: false }; $('#boton-creativo').hidden = true; $('#boton-creativo-hud').hidden = true; document.body.classList.remove('creativo'); cerrar(); },
    get abierto() { return !panel.hidden || !editor.hidden || !ventanaGuia.hidden; },
  };
}
