import { ITEMS, RECETAS, CASILLAS_INVENTARIO, CASILLAS_TOTALES, HORNO, CATEGORIAS } from '../../compartido/reglas.js';

const DESCRIPCION = {
  cofre: 'Guarda 15 cosas. Solo tú lo puedes abrir. Ponlo afuera o dentro de tu casa.',
  casa: 'Tu casa con interior propio. Entra por la puerta y pon cofres adentro.',
  hacha: 'Tala árboles en la mitad de golpes y suelta 1 madera extra.',
  pico: 'Pica rocas en la mitad de golpes y suelta 1 piedra extra.',
  jugo: 'Quita mucha sed y un poco de hambre. Para cuando no hay agua cerca.',
  pocion: 'Cura 30 de vida. La sanadora cura el doble y también a quien esté cerca.',
  pala: 'Equípala para excavar el piso más rápido y sacar más.',
  horno: 'Para vidrio, lingotes y carne asada. Se coloca como el cofre.',
  botella: 'Llénala en un lago (agua dulce) o en el mar (salada).',
  cloro: 'Vuelve potable el agua de mar.',
  potable: 'Agua de mar + cloro = agua para tomar.',
  semillas: 'Tócalas en la barra para sembrar trigo donde estás parado (en tierra o pasto).',
  antorcha: 'Colócala para alumbrar (y calentar un poquito). Si llevas en la barra, ves más lejos en lo oscuro.',
  'mesa-pociones': 'Aquí se hacen las pociones con efecto.',
  'pocion-regeneracion': 'Te cura poco a poco durante 40 segundos: tómala antes de pelear con un jefe.',
  'pocion-vision': 'Durante 2 minutos ves en la oscuridad casi como de día.',
  'pocion-fuerza': 'Pegas mucho más fuerte durante 1 minuto.',
  'pocion-piedra': 'Recibes menos de la mitad del daño durante 1 minuto.',
  linterna: 'Alumbra más que la antorcha. Colócala, o llévala en la barra para ver más lejos.',
  'cerca-bambu': 'Cerca de bambú de la selva. Puedes poner una tras otra.',
  chocolate: 'Llena y cura un poco.',
  'antorcha-gel': 'Antorcha hecha con gel, por si no tienes carbón.',
  'pico-hierro': 'Pica más fuerte y dura mucho más.',
  'hacha-hierro': 'Tala más fuerte y dura mucho más.',
  tijeras: 'Equípalas para trasquilar ovejas: la lana les vuelve a crecer.',
  cana: 'Equípala junto al agua y toca Pescar; cuando pique, jala rápido.',
  cama: 'Duerme en ella para despertar ahí si te desmayas.',
  pluma: 'Pluma de pajarito.',
  cactus: 'Quita un poco la sed. Para sacarla sin espinarte, usa hacha.',
  aguijon: 'Aguijón de alacrán.',
  abrigo: 'Tenlo en la mochila: en la tundra no te da frío.',
  fogata: 'Calienta (adiós frío en la tundra) y alumbra de noche.',
  'muro-madera': 'Muro de 1 casilla. Al colocar puedes poner uno tras otro.',
  'muro-piedra': 'Muro de 1 casilla. Al colocar puedes poner uno tras otro.',
  cerca: 'Para corrales y jardines. Se pone una tras otra.',
  camino: 'Piso de piedra que se camina encima.',
  maceta: 'Decoración con flores. También va dentro de tu casa.',
  mesa: 'Decoración. También va dentro de tu casa.',
  banca: 'Decoración. También va dentro de tu casa.',
  'pico-oro': 'El pico más fuerte: rompe vetas raras muy rápido.',
  'corazon-cristal': 'Llévalo al altar del Abismo para invocar al Rey de Cristal.',
  amuleto: 'Tenlo en el inventario: pegas más fuerte y recibes menos daño.',
};

const $ = (s) => document.querySelector(s);

const DESCRIPCION_HORNO = {
  vidrio: 'Para hacer botellas.',
  lingote: 'Para herramientas de hierro.',
  carne: 'Llena mucho más que la cruda.',
  pan: 'Llena bastante.',
  pez: 'Pescado de lago, asado.',
  'pez-mar': 'Pescado de mar, asado.',
  chocolate: 'Cacao de la selva con miel: llena y cura un poco.',
};

// Pestañas arriba de una lista de recetas. Marca con un puntito las que tienen algo que ya puedes hacer.
function pestanas(lista, cats, actual, conAlgo, alElegir) {
  let barra = lista.previousElementSibling;
  if (!barra || !barra.classList.contains('pestanas')) {
    barra = document.createElement('div');
    barra.className = 'pestanas';
    barra.setAttribute('role', 'tablist');
    lista.before(barra);
  }
  barra.innerHTML = '';
  for (const [id, nombre] of cats) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(id === actual));
    b.textContent = nombre;
    b.classList.toggle('hay', conAlgo.has(id));
    b.addEventListener('click', () => alElegir(id));
    barra.appendChild(b);
  }
}

const avisoSiembra = {};
export function crearHud({ alUsar, alCraftear, alGuardarCofre, alSacarCofre, alCerrarCofre, alHornear, alSacarHorno, alCerrarHorno, alRefrescarHorno, alMoverInv, alJugadores, alInventario, junto }) {
  const hud = $('#hud');
  const inv = $('#inventario');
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
  let ultimoInv = Array(CASILLAS_TOTALES).fill(null);
  let puntos = [];
  const panel = $('#crafteo');
  const lista = $('#recetas');
  const contar = (item) => ultimoInv.reduce((t, c) => t + (c && c.item === item ? c.n : 0), 0);
  let pestanaCrafteo = CATEGORIAS[0][0];
  const alcanzaPara = (r) => Object.entries(r.pide).every(([item, n]) => contar(item) >= n);
  function pintarRecetas() {
    lista.innerHTML = '';
    const cats = CATEGORIAS.filter(([id]) => RECETAS.some((r) => r.cat === id));
    pestanas(lista, cats, pestanaCrafteo, new Set(RECETAS.filter(alcanzaPara).map((r) => r.cat)), (id) => { pestanaCrafteo = id; pintarRecetas(); });
    for (const r of RECETAS) {
      if (r.cat !== pestanaCrafteo) continue;
      const def = ITEMS[r.da];
      const lejos = r.junto && !junto?.(r.junto);   // ej.: las pociones necesitan la mesa cerca
      const alcanza = Object.entries(r.pide).every(([item, n]) => contar(item) >= n) && !lejos;
      const div = document.createElement('div');
      div.className = 'receta';
      div.innerHTML = `<img src="/arte/items/${r.da}.svg" alt="">
        <div><b>${def.nombre}</b><small>${DESCRIPCION[r.id] ?? ''}${r.junto ? ` <span class="${lejos ? 'falta' : 'listo'}">${lejos ? `Necesitas una ${ITEMS[r.junto].nombre.toLowerCase()} cerca` : `Junto a la ${ITEMS[r.junto].nombre.toLowerCase()}`}</span>` : ''}</small>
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
    if (abrir) { panelMochila.hidden = true; pintarRecetas(); }
  }
  // ---------- mochila ----------
  const panelMochila = $('#mochila');
  function pintarMochila() {
    pintarRejilla($('#mochila-casillas'), ultimoInv.slice(CASILLAS_INVENTARIO), (i) => alMoverInv(CASILLAS_INVENTARIO + i));
    pintarRejilla($('#mochila-barra'), ultimoInv.slice(0, CASILLAS_INVENTARIO), (i) => alMoverInv(i));
  }
  function alternarMochila(abrir = panelMochila.hidden) {
    panelMochila.hidden = !abrir;
    if (abrir) { panel.hidden = true; pintarMochila(); }
  }
  $('#boton-mochila').addEventListener('click', () => alternarMochila());
  $('#atajo-mochila').addEventListener('click', () => { $('#menu').hidden = true; alternarMochila(); });
  $('#cerrar-mochila').addEventListener('click', () => alternarMochila(false));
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

  // ---------- horno ----------
  const panelHorno = $('#horno');
  let horno = null, pidioRefresco = false, pestanaHorno = 'materiales';
  function pintarHorno() {
    if (!horno) return;
    $('#horno-fuego').textContent = horno.fuego > 0
      ? `Fuego para ${horno.fuego} horneada${horno.fuego === 1 ? '' : 's'} más.`
      : 'Cada horneada usa fuego: 1 madera rinde 1 y 1 carbón rinde 2.';
    const ahora = performance.now();
    // lo que se hornea seguido de la misma receta va en un solo recuadro: cuántos, cuánto falta para
    // que salgan todos y una barrita con el que se está cocinando ahorita
    const grupos = [];
    for (const c of horno.cola) {
      const g = grupos[grupos.length - 1];
      if (g && g.receta === c.receta) { g.n++; g.fin = c.falta; } else grupos.push({ receta: c.receta, n: 1, primero: c.falta, fin: c.falta });
    }
    const cola = grupos.map((g, k) => {
      const r = HORNO[g.receta];
      const barra = k === 0 ? `<i class="progreso" data-sale="${ahora + g.primero}" data-dura="${r.segundos * 1000}"></i>` : '';
      return `<span class="horneando"><img src="/arte/items/${r.da}.svg" alt="">${ITEMS[r.da].nombre}${g.n > 1 ? ` <em>×${g.n}</em>` : ''} · <b data-fin="${ahora + g.fin}">${Math.ceil(g.fin / 1000)} s</b>${barra}</span>`;
    }).join('');
    const listos = Object.entries(horno.listos);
    $('#horno-estado').innerHTML =
      (cola ? `<div class="fila-horno">${cola}</div>` : '<p class="vacio">No hay nada horneándose.</p>') +
      (listos.length ? `<div class="fila-horno listos"><span class="titulo">Listo:</span>${listos.map(([it, n]) => `<span><img src="/arte/items/${it}.svg" alt="">${n} ${ITEMS[it].nombre.toLowerCase()}</span>`).join('')}<button type="button" id="sacar-horno">Sacar</button></div>` : '');
    $('#sacar-horno')?.addEventListener('click', () => alSacarHorno());
    const lista = $('#horno-recetas');
    lista.innerHTML = '';
    const cats = CATEGORIAS.filter(([c]) => Object.values(HORNO).some((r) => r.cat === c));
    if (!cats.some(([c]) => c === pestanaHorno)) pestanaHorno = cats[0][0];
    pestanas(lista, cats, pestanaHorno, new Set(Object.values(HORNO).filter(alcanzaPara).map((r) => r.cat)), (c) => { pestanaHorno = c; pintarHorno(); });
    for (const [id, r] of Object.entries(HORNO)) {
      if (r.cat !== pestanaHorno) continue;
      const alcanza = Object.entries(r.pide).every(([item, n]) => contar(item) >= n);
      const div = document.createElement('div');
      div.className = 'receta';
      div.innerHTML = `<img src="/arte/items/${r.da}.svg" alt="">
        <div><b>${ITEMS[r.da].nombre}</b><small>${DESCRIPCION_HORNO[id] ?? ''} Tarda ${r.segundos} s.</small>
        <div class="pide">${Object.entries(r.pide).map(([item, n]) => {
          const hay = contar(item);
          return `<span class="${hay < n ? 'falta' : ''}" aria-label="${ITEMS[item].nombre}: tienes ${hay} de ${n}"><img src="/arte/items/${item}.svg" alt="">${Math.min(hay, n)}/${n}</span>`;
        }).join('')}</div></div>`;
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Hornear';
      b.disabled = !alcanza;
      b.addEventListener('click', () => alHornear(id));
      div.appendChild(b);
      lista.appendChild(div);
    }
  }
  // la cuenta regresiva corre aquí; cuando algo termina se le pregunta al servidor
  setInterval(() => {
    if (!horno || panelHorno.hidden) return;
    const ahora = performance.now();
    for (const s of panelHorno.querySelectorAll('[data-fin]')) s.textContent = `${Math.max(0, Math.ceil((Number(s.dataset.fin) - ahora) / 1000))} s`;
    // cuando sale uno, se le pregunta al servidor (para que se sume a "Listo")
    const barra = panelHorno.querySelector('[data-sale]');
    if (barra) {
      const falta = Number(barra.dataset.sale) - ahora;
      barra.style.width = `${Math.min(100, Math.max(0, 100 - (falta / Number(barra.dataset.dura)) * 100))}%`;
      if (falta <= 0 && !pidioRefresco) { pidioRefresco = true; alRefrescarHorno(); }
    }
  }, 250);
  $('#cerrar-horno').addEventListener('click', () => alCerrarHorno());

  $('#boton-craftear').addEventListener('click', () => alternarCrafteo());
  $('#atajo-craftear').addEventListener('click', () => { $('#menu').hidden = true; alternarCrafteo(); });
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
    ocultar() { hud.hidden = true; panel.hidden = true; panelCofre.hidden = true; panelHorno.hidden = true; panelMochila.hidden = true; horno = null; },
    alternarCrafteo,
    alternarMochila,
    get puntos() { return puntos; },
    ponerPuntos(lista) { puntos = lista; },
    get inventarioActual() { return ultimoInv; },
    get crafteoAbierto() { return !panel.hidden; },
    mostrarCofre(items) { itemsCofre = items; panel.hidden = true; panelHorno.hidden = true; panelCofre.hidden = false; pintarCofre(); },
    mostrarHorno(estado) { horno = estado; pidioRefresco = false; panel.hidden = true; panelCofre.hidden = true; panelHorno.hidden = false; pintarHorno(); },
    ocultarHorno() { horno = null; panelHorno.hidden = true; },
    get hornoAbierto() { return !panelHorno.hidden && horno ? horno.id : null; },
    ocultarCofre() { itemsCofre = null; panelCofre.hidden = true; },
    get cofreAbierto() { return !panelCofre.hidden; },
    stats(s) {
      // el oxígeno solo se ve cuando estás bajo el agua o te falta
      const ox = hud.querySelector('[data-stat="oxigeno"]');
      ox.hidden = !(s.abajo || s.oxigeno < 100);
      const NOMBRE = { vida: 'Vida', comida: 'Comida', agua: 'Agua', oxigeno: 'Oxígeno' };
      for (const k of ['vida', 'comida', 'agua', 'oxigeno']) {
        if (s[k] === undefined) continue;
        const el = hud.querySelector(`[data-stat="${k}"]`), b = el.querySelector('b');
        if (b.textContent === String(s[k])) continue;
        el.style.setProperty('--p', s[k]);
        b.textContent = s[k];
        el.setAttribute('aria-label', `${NOMBRE[k]} ${s[k]}`);
        el.classList.toggle('bajo', s[k] <= 25);
      }
    },
    get equipado() { return equipado; },
    inventario(inv, enMano = -1) {
      ultimoInv = inv;
      equipado = enMano;
      alInventario?.();
      if (!panel.hidden) pintarRecetas();
      if (!panelCofre.hidden) pintarCofre();
      if (!panelHorno.hidden) pintarHorno();
      if (!panelMochila.hidden) pintarMochila();
      for (const item of ['semillas', 'brote']) {   // la primera vez que traes semillas o brotes, se explica cómo sembrar
        if (!avisoSiembra[item] && inv.some((c) => c?.item === item)) {
          avisoSiembra[item] = true;
          let visto = false;
          try { visto = localStorage.getItem('chibi-aviso-' + item) === '1'; localStorage.setItem('chibi-aviso-' + item, '1'); } catch { /* sin almacenamiento */ }
          if (!visto) setTimeout(() => aviso(item === 'semillas' ? '🌱 Toca las semillas en la barra para sembrar trigo donde estás parado' : '🌳 Toca el brote en la barra para plantar un árbol donde estás parado', 4500), 800);
        }
      }
      inv.slice(0, CASILLAS_INVENTARIO).forEach((c, i) => {
        const b = casillas[i];
        const k = `<span class="k">${(i + 1) % 10}</span>`;
        if (!c) { b.innerHTML = k; b.disabled = true; b.classList.remove('comible', 'colocable', 'equipable', 'equipado'); b.setAttribute('aria-label', `Casilla ${i + 1} vacía`); return; }
        const def = ITEMS[c.item];
        b.disabled = !(def.comida || def.coloca || def.planta || def.herramienta || def.cura || def.efecto || def.llenar || def.vacia || def.salada);
        b.classList.toggle('comible', !!(def.comida || def.cura || def.efecto || def.vacia));
        b.classList.toggle('colocable', !!(def.coloca || def.planta));
        b.classList.toggle('equipable', !!def.herramienta && i !== enMano);
        b.classList.toggle('equipado', i === enMano);
        if (def.usos) {
          const pct = Math.round((c.usos / def.usos) * 100);
          const color = pct > 50 ? '#4fb874' : pct > 20 ? '#e8b13f' : '#e2483d';
          b.innerHTML = `${k}<img src="/arte/items/${c.item}.svg" alt=""><span class="usos"><i style="width:${pct}%;background:${color}"></i></span>`;
          b.setAttribute('aria-label', `${def.nombre}: le quedan ${c.usos} usos. ${i === enMano ? 'En la mano, toca para guardar' : 'Toca para equipar'}`);
        } else {
          b.innerHTML = `${k}<img src="/arte/items/${c.item}.svg" alt=""><span class="n">${c.n}</span>`;
          const accion = def.comida ? 'comer' : def.cura ? 'curarte' : def.vacia || def.efecto ? 'tomar' : def.llenar ? 'llenarla' : def.coloca ? 'colocar' : def.planta ? 'sembrar donde estás' : def.herramienta ? (i === enMano ? 'guardarla' : 'equipar') : '';
          b.setAttribute('aria-label', `${def.nombre}: ${c.n}${accion ? `. Toca para ${accion}` : ''}`);
        }
      });
    },
    reloj(minutos, noche) {
      const h = Math.floor(minutos / 60), m = Math.floor(minutos % 60 / 10) * 10;
      reloj.textContent = `${noche ? '🌙' : '☀️'} ${h}:${String(m).padStart(2, '0')}`;
      reloj.classList.toggle('noche', noche);
    },
    // calor, frío, lava, veneno: lo que te está pasando por el lugar
    efectos(lista) {
      const NOMBRES = { calor: '🔥 Calor', frio: '❄️ Frío', lava: '🌋 Te quemas', veneno: '☠️ Veneno', regeneracion: '💖 Regeneración', vision: '🌙 Visión nocturna', fuerza: '💪 Fuerza', piedra: '🪨 Piel de piedra', humedo: '💧 Humedad', encanto: '✨ El bosque te cura' };
      const caja = $('#efectos-hud');
      caja.replaceChildren(...lista.map((e) => { const s = document.createElement('span'); s.className = e; s.textContent = NOMBRES[e] ?? e; return s; }));
    },
    jefe(vida, max, nombre) {
      const el = $('#barra-jefe');
      el.hidden = vida === null;
      if (nombre) el.querySelector('b').textContent = `👑 ${nombre}`;
      if (vida !== null) el.querySelector('i').style.width = `${Math.max(0, (vida / max) * 100)}%`;
    },
    jugadores(n) { alJugadores?.(n); },
    aviso,
  };
}
