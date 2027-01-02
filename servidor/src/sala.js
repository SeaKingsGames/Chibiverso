// Una sala = un mundo. El servidor decide todo lo importante:
// qué se puede golpear, qué cae, quién lo recoge y cómo van los stats.
import { Room } from 'colyseus';
import { randomUUID, createHash } from 'node:crypto';
import { EstadoMundo, Jugador, Drop, Estructura, Planta } from './estado.js';
import { Fauna } from './criaturas.js';
import { planear, sitioDeRegion, enRegion, mueblesDeCasa, mueblesDeAldea } from './sitios.js';

// Segundos que se guarda el lugar de quien perdió la conexión.
const RECONEXION = 40;
// Código de salida cuando el dueño cambió el código del mundo (los de Colyseus van de 4000 a 4010).
const CODIGO_CAMBIADO = 4101;
import { crearMundo, casillasDe, puertaCasa, puertaCapa, xDeCasaVieja, INICIO_ZONAS, hash2 } from '../../compartido/mundo.js';
import {
  nuevaIdentidad, verificar, datosDe, mundoPorId, mundosDe, esMiembro, agregarMiembro, crearMundoPrivado, cambiarCodigo, limpiarCodigo, MAX_MUNDOS,
  creadoresDe, ponerCreador, quitarCreador, quitarDeLista, borrarArchivos, ponerCompartir, pasarEnLista } from './guardado.js';
import {
  TILE, VELOCIDAD, ALCANCE, ALCANCE_RECOGER, ESPERA_GOLPE, CASILLAS_INVENTARIO, CASILLAS_TOTALES, vaEnBarra,
  COLORES_PUNTO, MAX_PUNTOS, PLANTAS, TRASQUILAR, PESCA, ZONA_SIN_CONSTRUIR, VELOCIDAD_BARCA, BARCOS, CRIATURAS, JEFE, MISION, AMULETO,
  CLASES, ITEMS, RECURSOS, RECETAS, STATS, ESTRUCTURAS, RADIO_JUGADOR,
  VELOCIDAD_PROYECTIL, horaDelJuego, EXCAVAR, HORNO, COMBUSTIBLE, COLA_HORNO, CUEVAS, DASH, COMBO, CRIAS, BIOMAS, CALOR_FOGATA, TERRENO, esDeNoche, PUEBLO,
  SITIOS, NOMBRES_ALDEA, NOMBRES_PUERTO, TRUEQUES, RUNAS, INFINITO, MAZMORRA, RUINAS, CREATIVO, FORTALEZAS, MISIONES,
} from '../../compartido/reglas.js';

const CODIGO_BORRADO = 4102;    // el dueño borró el mundo
const ALDEA_INICIAL = '-999999,-999999';   // marca en la tabla de regiones: ya se fundó (o se intentó) la aldea del inicio

// Mundos con la sala abierta (para cerrarla si el dueño lo borra).
const salasAbiertas = new Map();
// Borra un mundo para siempre: sale de la lista ya; el archivo, cuando la sala se cierre.
export function borrarMundo(mundoId) {
  quitarDeLista(mundoId);
  const sala = salasAbiertas.get(mundoId);
  if (sala) sala.cerrarPorBorrado();
  else borrarArchivos(mundoId);
}

// ¿Está dentro de algún mundo (o se le guarda el lugar porque se le cortó la conexión)?
export function jugando(jugadorId) {
  return [...salasAbiertas.values()].some((s) => [...s.privado.values()].some((p) => p.id === jugadorId));
}
// Una partida de invitado pasa a la de una cuenta: lo que tenía en cada mundo y los mundos mismos.
export function pasarPartida(de, a) {
  for (const w of mundosDe(de)) {
    datosDe(w.id).pasarJugador(de, a);
    salasAbiertas.get(w.id)?.pasarJugador(de, a);   // hay gente jugando ahí: también lo que está en memoria
  }
  pasarEnLista(de, a);
}

const limpiarNombre = (n) => String(n ?? '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 16) || 'Viajero';
const limpiarPunto = (n) => String(n ?? '').replace(/[^\p{L}\p{N} _.,!¡¿?-]/gu, '').trim().slice(0, 16) || 'Punto';
const limitar = (v, min, max) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : max);
const limpiarTexto = (t, max) => String(t ?? '').replace(/[\u0000-\u0009\u000b-\u001f<>]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
const entero = (v, min, max, def) => (Number.isInteger(v) ? Math.min(max, Math.max(min, v)) : def);
// Para que el dueño quite permisos sin que el cliente vea los identificadores de nadie.
const claveDe = (id) => createHash('sha256').update(id).digest('base64url').slice(0, 12);

// Lo que se ve escrito sobre un letrero o un aldeano con misión (su nombre).
const textoVisible = (e) => (e.tipo === 'cartel' ? e.datos?.texto ?? '' : e.tipo === 'guia' ? e.datos?.nombre ?? '' : '');

// Revisa un inventario guardado antes de usarlo.
function inventarioValido(inv) {
  const limpio = Array(CASILLAS_TOTALES).fill(null);
  if (!Array.isArray(inv)) return limpio;
  for (let i = 0; i < Math.min(inv.length, CASILLAS_TOTALES); i++) {
    const c = inv[i];
    const def = c && ITEMS[c.item];
    if (!def || !Number.isInteger(c.n) || c.n <= 0) continue;
    limpio[i] = { item: c.item, n: Math.min(c.n, def.pila) };
    if (def.usos) limpio[i].usos = Number.isInteger(c.usos) && c.usos > 0 ? Math.min(c.usos, def.usos) : def.usos;
  }
  // guardados de antes de la mochila: los materiales que estaban en la barra se pasan a la mochila
  for (let i = 0; i < CASILLAS_INVENTARIO; i++) {
    const c = limpio[i];
    if (!c || vaEnBarra(c.item)) continue;
    const libre = limpio.findIndex((x, k) => k >= CASILLAS_INVENTARIO && !x);
    if (libre < 0) break;
    limpio[libre] = c; limpio[i] = null;
  }
  return limpio;
}

// especie -> hasta cuándo te teme; solo lo que sigue vigente
function miedoValido(m) {
  const r = {}, ahora = Date.now();
  if (m && typeof m === 'object') for (const [k, v] of Object.entries(m)) if (CRIATURAS[k] && Number.isFinite(v) && v > ahora) r[k] = Math.min(v, ahora + 3600000);
  return r;
}

function puntosValidos(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.filter((p) => p && typeof p.id === 'string' && COLORES_PUNTO.includes(p.color) && Number.isFinite(p.x) && Number.isFinite(p.y))
    .slice(0, MAX_PUNTOS).map((p) => ({ id: p.id, nombre: limpiarPunto(p.nombre), color: p.color, x: p.x, y: p.y }));
}

export class SalaMundo extends Room {
  maxClients = 30;
  maxMessagesPerSecond = 60;

  onCreate(opciones = {}) {
    // Cada sala es un mundo de algún jugador (infinito, con su propia isla y su propio guardado).
    this.registro = mundoPorId(opciones.mundo);
    if (!this.registro) throw new Error('no-existe');
    salasAbiertas.set(this.registro.id, this);
    const semilla = this.registro.semilla;
    this.maxClients = 12;
    this.creadores = new Map(creadoresDe(this.registro.id));   // quién más usa el modo creativo: id -> nombre
    this.datos = datosDe(this.registro.id);
    // cofres, hornos y botín de todos (lo normal) o cada quien lo suyo: el dueño lo cambia en Mundos
    this.compartir = this.registro.compartir !== 0;
    this.botines = new Map(this.datos.cargarBotines());   // cofres de cueva y barco ya abiertos: id -> { x, y, items }
    this.mundo = crearMundo(semilla, { biomas: true });
    this.setState(new EstadoMundo());
    this.state.semilla = semilla;
    this.state.biomas = true;
    this.state.hora = horaDelJuego();
    this.fauna = new Fauna(this);

    this.privado = new Map();     // sessionId -> datos que solo ve el servidor
    this.golpes = new Map();      // id recurso -> golpes que le faltan
    this.reaparecen = new Map();  // id recurso -> timestamp
    this.caducan = new Map();     // id drop -> timestamp (se borran a los 3 min)
    this.siguienteDrop = 1;

    // construcciones guardadas
    this.estructuras = new Map();   // id -> { id, tipo, tx, ty, duenoId, duenoNombre, lugar, datos }
    this.bloqueadas = new Set();    // casillas ocupadas "tx,ty"
    this.pisables = new Set();      // casillas con caminos: se caminan, pero ahí no se construye
    this.ocupado = { has: (k) => this.bloqueadas.has(k) || this.pisables.has(k) };
    this.siguienteLugar = 0;
    for (const e of this.datos.cargarEstructuras()) {
      if (!ESTRUCTURAS[e.tipo]) continue;
      this.agregarEstructura(e);
      if (e.lugar >= this.siguienteLugar) this.siguienteLugar = e.lugar + 1;
    }

    // piso que los jugadores han excavado
    for (const f of this.datos.cargarSuelo()) { this.mundo.cambiarSuelo(f.tx, f.ty, f.tipo); this.state.suelo.set(f.tx + ',' + f.ty, f.tipo); }
    this.golpesSuelo = new Map();   // "tx,ty" -> { vida, tipo, t }
    // lo sembrado
    this.plantas = new Map();       // "tx,ty" -> { tipo, tx, ty, plantada, vida, s }
    this.proximoCrecer = 0;
    for (const f of this.datos.cargarPlantas()) if (PLANTAS[f.tipo]) this.agregarPlanta(f);
    // sitios especiales: se fundan al explorar, por regiones
    this.sitios = this.datos.cargarSitios();
    this.regiones = new Set(this.datos.cargarRegiones());
    this.proximaRegion = 0;

    this.setPatchRate(50);
    this.setSimulationInterval((dt) => this.tick(dt), 100);

    this.onMessage('mover', (client, m) => this.alMover(client, m));
    this.onMessage('golpear', (client, m) => this.alGolpear(client, m));
    this.onMessage('atacar', (client, m) => this.alAtacar(client, m));
    this.onMessage('dash', (client) => this.alDash(client));
    this.onMessage('excavar', (client) => this.alExcavar(client));
    this.onMessage('abrirHorno', (client, m) => this.alAbrirHorno(client, m));
    this.onMessage('hornear', (client, m) => this.alHornear(client, m));
    this.onMessage('trueques', (client, m) => this.alPedirTrueques(client, m));
    this.onMessage('trocar', (client, m) => this.alTrocar(client, m));
    this.onMessage('tocarRuna', (client, m) => this.alTocarRuna(client, m));
    this.onMessage('sacarHorno', (client) => this.alSacarHorno(client));
    // modo creativo y eventos
    this.onMessage('modoCreativo', (client, m) => this.alModoCreativo(client, m));
    this.onMessage('permisoCreativo', (client, m) => this.alPermisoCreativo(client, m));
    this.onMessage('tomarCreativo', (client, m) => this.alTomarCreativo(client, m));
    this.onMessage('configurar', (client, m) => this.alConfigurar(client, m));
    this.onMessage('pedirConfiguracion', (client, m) => this.alPedirConfiguracion(client, m));
    this.onMessage('hablarGuia', (client, m) => this.alHablarGuia(client, m));
    this.onMessage('entregarGuia', (client, m) => this.alEntregarGuia(client, m));
    this.onMessage('cerrarHorno', (client) => { const p = this.privado.get(client.sessionId); if (p) p.horno = null; });
    this.onMessage('abrirOlvidado', (client, m) => this.alAbrirOlvidado(client, m));
    this.onMessage('moverInv', (client, m) => this.alMoverInv(client, m));
    this.onMessage('moverEstructura', (client, m) => this.alMoverEstructura(client, m));
    this.onMessage('dormir', (client, m) => this.alDormir(client, m));
    this.onMessage('trasquilar', (client, m) => this.alTrasquilar(client, m));
    this.onMessage('cosechar', (client, m) => this.alCosechar(client, m));
    this.onMessage('golpearPlanta', (client, m) => this.alGolpearPlanta(client, m));
    this.onMessage('pescar', (client) => this.alPescar(client));
    this.onMessage('navegar', (client) => this.alNavegar(client));
    this.onMessage('bucear', (client, m) => this.alBucear(client, m));
    this.onMessage('quitar', (client, m) => this.alQuitar(client, m));
    this.onMessage('invocar', (client) => this.alInvocar(client));
    this.onMessage('misMundos', (client) => this.enviarMundos(client));
    this.onMessage('crearMundo', (client, m) => this.alCrearMundo(client, m));
    this.onMessage('nuevoCodigo', (client) => this.alNuevoCodigo(client));
    this.onMessage('opcionMundo', (client, m) => this.alOpcionMundo(client, m));
    this.onMessage('crearPunto', (client, m) => this.alCrearPunto(client, m));
    this.onMessage('borrarPunto', (client, m) => this.alBorrarPunto(client, m));
    this.onMessage('beber', (client) => this.alBeber(client));
    this.onMessage('usar', (client, m) => this.alUsar(client, m));
    this.onMessage('craftear', (client, m) => this.alCraftear(client, m));
    this.onMessage('colocar', (client, m) => this.alColocar(client, m));
    this.onMessage('entrar', (client, m) => this.alEntrar(client, m));
    this.onMessage('salir', (client) => this.alSalir(client));
    this.onMessage('abrirCofre', (client, m) => this.alAbrirCofre(client, m));
    this.onMessage('cerrarCofre', (client) => { const p = this.privado.get(client.sessionId); if (p) p.cofre = null; });
    this.onMessage('guardarCofre', (client, m) => this.alMoverCofre(client, m, true));
    this.onMessage('sacarCofre', (client, m) => this.alMoverCofre(client, m, false));

    this.clock.setInterval(() => this.guardarTodos(), 30000);

    // Solo para las pruebas automáticas (CHIBI_PRUEBAS=1): aparecer criaturas y fijar la hora.
    if (process.env.CHIBI_PRUEBAS === '1') {
      this.onMessage('prueba', (client, m) => {
        const j = this.state.jugadores.get(client.sessionId);
        if (Number.isInteger(m?.hora)) this.horaFija = m.hora;
        if (j && m?.tipo) { const id = this.fauna.crear(m.tipo, j.x + (m.dx ?? 50), j.y + (m.dy ?? 0)); if (m.familia) this.fauna.agregarCrias(id, true); }
        if (j && Number.isFinite(m?.vida)) { const p = this.privado.get(client.sessionId); p.vida = m.vida; j.vida = Math.ceil(m.vida); }
        if (j && Number.isFinite(m?.agua)) { const p = this.privado.get(client.sessionId); p.agua = m.agua; j.agua = Math.round(m.agua); }
        if (j && m?.matar) {   // { tipo, cria }: el más cercano de ese tipo
          let mejor = null, md = Infinity;
          for (const b of this.fauna.bichos.values()) if (b.tipo === m.matar.tipo && !!b.cria === !!m.matar.cria) { const d = Math.hypot(b.x - j.x, b.y - j.y); if (d < md) { md = d; mejor = b; } }
          if (mejor) this.fauna.danar(mejor.id, 999, client.sessionId);
        }
        if (j && m?.dar && ITEMS[m.dar.item]) { const p = this.privado.get(client.sessionId); this.agregar(p.inv, m.dar.item, m.dar.n ?? 1); this.enviarInventario(client); }
        if (m?.crecerCrias) for (const b of this.fauna.bichos.values()) if (b.cria) b.creceAdulto = 0;
        if (m?.sinFauna) this.fauna.revisarPoblacion = () => {};
        if (m?.sinFauna === false) delete this.fauna.revisarPoblacion;   // vuelven a aparecer
        if (Number.isFinite(m?.ir?.x) && Number.isFinite(m?.ir?.y)) this.teletransportar(client, m.ir.x, m.ir.y);
        if (m?.crecer) { for (const pl of this.plantas.values()) pl.plantada -= 3600000; this.proximoCrecer = 0; }
        if (m?.desmayar) { const p = this.privado.get(client.sessionId); if (p) p.vida = -1000; }
        if (j && m?.danarCerca) for (const b of [...this.fauna.bichos.values()]) if (Math.hypot(b.x - j.x, b.y - j.y) < 260) this.fauna.danar(b.id, m.danarCerca, client.sessionId);
      });
    }
  }

  pasarJugador(de, a) {
    if (this.registro.dueno_id === de) this.registro.dueno_id = a;
    for (const e of this.estructuras.values()) if (e.duenoId === de) e.duenoId = a;
    if (this.creadores.has(de)) { this.creadores.set(a, this.creadores.get(de)); this.creadores.delete(de); }
  }

  onJoin(client, opciones = {}) {
    // ¿Ya jugó antes? El token firmado dice quién es.
    let id = verificar(opciones.token);
    const previo = id && [...this.privado.values()].find((p) => p.id === id);
    if (previo) {
      if (!previo.ausente) throw new Error('ya-conectado');
      previo.reconexion?.reject();   // volvió a entrar por su cuenta: se suelta el lugar que tenía guardado
    }
    let token = opciones.token;
    if (!id) ({ id, token } = nuevaIdentidad());
    {   // entra el dueño, quien ya entró antes o quien trae el código de hoy
      const w = mundoPorId(this.registro.id);
      const dueno = w && id === w.dueno_id;
      if (!w || (!dueno && !esMiembro(w.id, id) && limpiarCodigo(opciones.codigo) !== w.codigo)) throw new Error('sin-permiso');
      if (!dueno) agregarMiembro(w.id, id);
    }
    const g = this.datos.cargar(id);
    // Mundo privado de antes de ser infinito: si estabas en una casa, sigues ahí (su interior se movió
    // más allá del borde); si estabas en una cueva o en el fondo del mar, vuelves al inicio.
    if (g && (g.v ?? 0) < 2 && Number.isFinite(g.x) && g.x >= (INICIO_ZONAS.global - 1) * TILE) {
      const x = xDeCasaVieja(g.x);
      if (x === null) g.x = g.y = NaN; else g.x = x;
    }

    const j = new Jugador();
    j.nombre = limpiarNombre(opciones.nombre);
    j.clase = CLASES[opciones.clase] ? opciones.clase : 'guerrero';
    j.dir = 1; j.mov = false;
    const interiorGuardado = g && Number.isFinite(g.x) ? this.mundo.enInterior(g.x, g.y) : null;
    const interiorExiste = !interiorGuardado || [...this.estructuras.values()].some((e) => ESTRUCTURAS[e.tipo].casa && e.lugar === interiorGuardado.lugar);
    const enBarcaGuardado = !!g?.barca && Number.isFinite(g.x) && this.mundo.posicionAgua(g.x, g.y);
    if (enBarcaGuardado) {
      j.x = g.x; j.y = g.y; j.barca = true;
    } else if (g && Number.isFinite(g.x) && Number.isFinite(g.y) && interiorExiste && this.mundo.posicionLibre(g.x, g.y, this.state.agotados, this.bloqueadas)) {
      j.x = g.x; j.y = g.y;
    } else {
      const s = this.puntoDeAparicion();
      j.x = s.x; j.y = s.y;
    }
    const p = {
      id,
      inv: inventarioValido(g?.inv),
      presupuesto: VELOCIDAD * 0.5,   // px que puede avanzar (anti velocidad)
      ultimoGolpe: 0, ultimoBeber: 0, ultimoAtaque: 0, combo: 0,
      ultimoDash: 0, dashHasta: 0, dashExtra: 0, invulnerable: 0,
      miedo: miedoValido(g?.miedo),   // especie -> hasta cuándo te teme (mataste crías o mascotas)
      equipado: Number.isInteger(g?.equipado) ? g.equipado : -1,   // casilla de la herramienta en la mano
      puntos: puntosValidos(g?.puntos),   // puntos de referencia del mapa
      cama: typeof g?.cama === 'string' ? g.cama : null,   // cama donde reapareces
      pesca: null,
      oxigeno: 100,
      mision: Number.isInteger(g?.mision) ? Math.max(0, Math.min(MISION.pasos.length - 1, g.mision)) : 0,
      saqueados: new Set(Array.isArray(g?.saqueados) ? g.saqueados.filter((x) => typeof x === 'string') : []),   // cofres de cueva ya vaciados
      misiones: new Set(Array.isArray(g?.misiones) ? g.misiones.filter((x) => MISIONES.some((q) => q.id === x)) : []),   // misiones cumplidas
      vida: limitar(g?.vida, 1, STATS.max), comida: limitar(g?.comida, 0, STATS.max), agua: limitar(g?.agua, 0, STATS.max),
    };
    // modo creativo: tiene su propio inventario (el otro se guarda aparte); si te quitaron el permiso, sales
    p.invOtro = inventarioValido(g?.invOtro);
    p.creativo = !!g?.creativo;
    if (p.creativo && !this.puedeCrear(id)) this.cambiarModo(p, false);
    j.creativo = p.creativo;
    j.vida = Math.ceil(p.vida); j.comida = Math.ceil(p.comida); j.agua = Math.ceil(p.agua);
    this.state.jugadores.set(client.sessionId, j);
    this.privado.set(client.sessionId, p);
    client.send('identidad', { token, nuevo: !g });
    this.enviarInventario(client);
    client.send('saqueados', [...p.saqueados]);
    client.send('puntos', p.puntos);
    client.send('sitios', this.listaSitios());
    this.enviarCreativo(client);
    this.avisarAlDueno();
    client.send('misiones', { hechas: [...p.misiones] });
    client.send('opcionesMundo', { compartir: this.compartir });
    if (this.mundo.enProfundo(j.x, j.y) && p.mision === 0) p.mision = 1;
    this.actualizarMision(client, true);
    if (!g) this.guardarJugador(client.sessionId);
  }

  // Se cortó la conexión sin querer (cambio de red, pantalla bloqueada, señal débil): el jugador se
  // queda quieto, nadie le hace daño y su lugar se guarda RECONEXION segundos para que vuelva solo.
  onDrop(client) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    if (!j || !p || this.borrado) return;   // si borraron el mundo no se guarda el lugar
    p.ausente = true; j.ausente = true; j.mov = false;
    p.pesca = null;
    this.guardarJugador(client.sessionId);
    p.reconexion = this.allowReconnection(client, RECONEXION);
  }

  // Volvió: se le manda de nuevo lo suyo (por si cambió algo mientras no estaba).
  onReconnect(client) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    if (!j || !p) return;
    p.ausente = false; j.ausente = false; p.reconexion = null;
    p.presupuesto = 0;
    this.enviarInventario(client);
    client.send('saqueados', [...p.saqueados]);
    client.send('puntos', p.puntos);
    this.actualizarMision(client, true);
  }

  onLeave(client) {
    this.guardarJugador(client.sessionId);
    this.state.jugadores.delete(client.sessionId);
    this.privado.delete(client.sessionId);
    this.avisarAlDueno();
  }

  onDispose() {
    if (salasAbiertas.get(this.registro.id) === this) salasAbiertas.delete(this.registro.id);
    if (this.borrado) return borrarArchivos(this.registro.id);   // lo borraron: ya no se guarda nada
    this.guardarTodos();
  }

  // El dueño borró este mundo: todos salen y, al cerrarse la sala, se borra su archivo.
  cerrarPorBorrado() {
    this.borrado = true;
    for (const c of [...this.clients]) c.leave(CODIGO_BORRADO);
  }

  guardarJugador(sid) {
    const j = this.state.jugadores.get(sid), p = this.privado.get(sid);
    if (!j || !p || this.borrado) return;
    try {
      this.datos.guardar(p.id, {
        v: 2, nombre: j.nombre, clase: j.clase, x: j.x, y: j.y,
        vida: Math.max(1, p.vida), comida: p.comida, agua: p.agua, inv: p.inv, equipado: p.equipado, saqueados: [...p.saqueados], puntos: p.puntos, cama: p.cama, barca: !!j.barca, mision: p.mision, miedo: p.miedo,
        creativo: !!p.creativo, invOtro: p.invOtro, misiones: [...p.misiones],
      });
    } catch (e) {
      console.error('No se pudo guardar', p.id, e);
    }
  }

  // La casilla equipada debe tener una herramienta; si no, la mano queda libre.
  revisarEquipo(sid) {
    const j = this.state.jugadores.get(sid), p = this.privado.get(sid);
    if (!j || !p) return;
    const c = p.equipado >= 0 ? p.inv[p.equipado] : null;
    if (!c || !ITEMS[c.item].herramienta) p.equipado = -1;
    const item = p.equipado >= 0 ? p.inv[p.equipado].item : '';
    if (j.equipo !== item) j.equipo = item;
  }

  enviarInventario(client) {
    const p = this.privado.get(client.sessionId);
    if (!p) return;
    this.revisarEquipo(client.sessionId);
    client.send('inventario', { inv: p.inv, equipado: p.equipado });
    this.actualizarMision(client);
  }

  guardarTodos() {
    for (const sid of this.privado.keys()) this.guardarJugador(sid);
  }

  puntoDeAparicion() {
    const { spawn } = this.mundo;
    for (let i = 0; i < 20; i++) {
      const x = spawn.x + (Math.random() - 0.5) * 48, y = spawn.y + (Math.random() - 0.5) * 48;
      if (this.mundo.posicionLibre(x, y, this.state.agotados, this.bloqueadas)) return { x, y };
    }
    return { x: spawn.x, y: spawn.y };
  }

  // El cliente mueve a su personaje al instante y avisa dónde quedó.
  // Aquí se revisa que no vaya más rápido de lo permitido ni atraviese cosas.
  alMover(client, m) {
    const j = this.state.jugadores.get(client.sessionId);
    const p = this.privado.get(client.sessionId);
    if (!j || !p || !m || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return;
    const dist = Math.hypot(m.x - j.x, m.y - j.y);
    const libre = j.barca ? this.mundo.posicionAgua(m.x, m.y) : this.mundo.posicionLibre(m.x, m.y, this.state.agotados, this.bloqueadas);
    const extra = Date.now() < p.dashHasta ? p.dashExtra : 0;   // lo que el dash deja avanzar de más
    if (dist <= p.presupuesto + extra + 2 && libre) {
      const usa = Math.min(dist, p.presupuesto);
      p.presupuesto -= usa;
      if (dist > usa) p.dashExtra = Math.max(0, p.dashExtra - (dist - usa));
      j.x = m.x; j.y = m.y;
    } else if (dist > 0.5) {
      client.send('corregir', { x: j.x, y: j.y });
    }
    if (m.dir === -1 || m.dir === 1) j.dir = m.dir;
    j.mov = !!m.mov;
    if (p.pesca && Math.hypot(j.x - p.pesca.x, j.y - p.pesca.y) > 24) {   // al caminar se recoge el anzuelo
      p.pesca = null;
      client.send('pesca', { estado: 'cancelado' });
    }
  }

  alGolpear(client, m) {
    const j = this.state.jugadores.get(client.sessionId);
    const p = this.privado.get(client.sessionId);
    if (!j || !p || !m || typeof m.id !== 'string') return;
    const ahora = Date.now();
    if (ahora - p.ultimoGolpe < ESPERA_GOLPE) return;
    const [tx, ty] = m.id.split(',').map(Number);
    const rec = this.mundo.recurso(tx, ty);
    if (!rec || this.state.agotados.has(rec.id)) return;
    if (Math.hypot(rec.x - j.x, rec.y - j.y) > ALCANCE + rec.radio) return;
    p.ultimoGolpe = ahora;
    if (p.creativo) {   // en creativo se quita de un golpe y no suelta nada
      const d0 = RECURSOS[rec.tipo];
      this.broadcast('golpe', { id: rec.id, quien: client.sessionId, vida: 0, max: d0.vida, herramienta: null });
      this.golpes.delete(rec.id);
      this.state.agotados.set(rec.id, 1);
      this.reaparecen.set(rec.id, ahora + d0.reaparece * 1000);
      return;
    }

    // sirve la herramienta que traes en la mano, si es para este recurso
    const casilla = p.equipado;
    const enMano = casilla >= 0 ? p.inv[casilla] : null;
    const herr = enMano && ITEMS[enMano.item].herramienta === RECURSOS[rec.tipo].herramienta ? enMano : null;
    const hdef = herr ? ITEMS[herr.item] : null;
    if (herr) {
      herr.usos -= 1;
      if (herr.usos <= 0) { p.inv[casilla] = null; client.send('roto', { item: herr.item }); }
      this.enviarInventario(client);
    }

    const def = RECURSOS[rec.tipo];
    if (def.espinas && !herr) { this.herirJugador(client.sessionId, def.espinas, null); client.send('aviso', { texto: '¡Auch! Espinas' }); }
    const faltan = Math.max(0, (this.golpes.get(rec.id) ?? def.vida) - (hdef?.dano ?? 1));
    this.broadcast('golpe', { id: rec.id, quien: client.sessionId, vida: faltan, max: def.vida, herramienta: herr?.item ?? null });
    if (faltan > 0) { this.golpes.set(rec.id, faltan); return; }

    this.golpes.delete(rec.id);
    this.state.agotados.set(rec.id, 1);
    this.reaparecen.set(rec.id, ahora + def.reaparece * 1000);
    const [item, min, max] = def.suelta;
    const total = min + Math.floor(Math.random() * (max - min + 1)) + (hdef?.extra ?? 0);
    for (let i = 0; i < total; i++) this.soltarCerca(item, rec.x, rec.y);
    for (const [extra, prob] of def.extra ?? []) if (Math.random() < prob) this.soltarCerca(extra, rec.x, rec.y);
  }

  // Suelta 1 cosa alrededor de un punto, sin que caiga en el agua.
  soltarCerca(item, cx, cy) {
    let x = cx, y = cy + 6;
    for (let intento = 0; intento < 6; intento++) {
      const ang = Math.random() * Math.PI * 2, r = 10 + Math.random() * 18;
      const px = cx + Math.cos(ang) * r, py = cy + Math.sin(ang) * r * 0.7;
      if (!this.mundo.esAgua(this.mundo.tile(Math.floor(px / TILE), Math.floor(py / TILE)))) { x = px; y = py; break; }
    }
    this.soltar(item, 1, x, y);
  }

  // ---------- combate ----------
  // Combo de 3: el 2.º y el 3.º salen más rápido si llegan a tiempo; el 3.º pega más y empuja.
  alAtacar(client, m) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    if (!j || !p || typeof m?.id !== 'string' || p.vida <= 0) return;
    const b = this.fauna.bichos.get(m.id);
    if (!b || this.mundo.enInterior(j.x, j.y)) return;
    const at = CLASES[j.clase].ataque;
    const ahora = Date.now(), desde = ahora - p.ultimoAtaque;
    const espera = at.espera * (p.combo === 3 ? COMBO.descanso : p.combo >= 1 ? COMBO.rapido : 1);
    if (desde < espera - 60) return;   // un poco de margen por la red
    const d = Math.hypot(b.x - j.x, b.y - j.y);
    if (d > at.alcance + 24) return;
    p.combo = p.combo >= 1 && p.combo < 3 && desde <= at.espera + COMBO.ventana ? p.combo + 1 : 1;
    p.ultimoAtaque = ahora;
    j.dir = b.x >= j.x ? 1 : -1;
    const sid = client.sessionId, fuerte = p.combo === 3;
    let dano = this.contar(p.inv, 'amuleto') ? Math.round(at.dano * AMULETO.dano) : at.dano;
    const arma = p.equipado >= 0 && ITEMS[p.inv[p.equipado]?.item]?.arma;   // arma de un jefe en la mano
    if (arma) dano = Math.round(dano * arma);
    if (p.pociones?.fuerza?.hasta > Date.now()) dano = Math.round(dano * p.pociones.fuerza.mult);   // poción de fuerza
    if (fuerte) dano = Math.round(dano * COMBO.dano);
    const golpe = { x: j.x, y: j.y, fuerte };
    if (at.tipo === 'cerca') {
      this.broadcast('ataco', { quien: sid, id: m.id, combo: p.combo }, { except: client });
      this.fauna.danar(m.id, dano, sid, golpe);
      return;
    }
    // lo lanzado tarda en llegar; el daño cae donde está la criatura al llegar
    this.broadcast('disparo', { quien: sid, id: m.id, proyectil: at.proyectil, combo: p.combo }, { except: client });
    const x0 = b.x, y0 = b.y;
    this.clock.setTimeout(() => {
      const blanco = this.fauna.bichos.get(m.id);
      const x = blanco ? blanco.x : x0, y = blanco ? blanco.y : y0;
      if (at.area) for (const id of this.fauna.enCirculo(x, y, at.area)) this.fauna.danar(id, dano, sid, golpe);
      else if (blanco) this.fauna.danar(m.id, dano, sid, golpe);
    }, (d / VELOCIDAD_PROYECTIL) * 1000);
  }

  // Dash: avanza de golpe y por un instante no te pueden herir.
  alDash(client) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    if (!j || !p || p.vida <= 0 || j.barca) return;
    const ahora = Date.now();
    if (ahora - p.ultimoDash < DASH.espera - 80) return;
    p.ultimoDash = ahora;
    p.dashHasta = ahora + DASH.duracion + 450;
    p.dashExtra = DASH.distancia + 8;
    p.invulnerable = ahora + DASH.invulnerable + 80;
    this.broadcast('dash', { quien: client.sessionId }, { except: client });
  }

  // Mataste crías o mascotas: esa especie te teme un rato (y los perros te gruñen).
  alTemer(sid, esp, mascota) {
    const p = this.privado.get(sid), c = this.clients.getById(sid);
    if (!p) return;
    const ahora = Date.now(), hasta = ahora + CRIAS.miedo * 1000;
    const nuevo = !(p.miedo[esp] > ahora) || (mascota && !(p.miedo.perro > ahora));
    p.miedo[esp] = hasta;
    if (mascota) p.miedo.perro = hasta;
    if (!nuevo || !c) return;
    const plural = CRIATURAS[esp]?.plural ?? esp;
    c.send('miedo', { texto: mascota ? (esp === 'perro' ? 'Los perros te gruñen…' : `Los ${plural} te temen y los perros te gruñen…`) : `Los ${plural} ahora te tienen miedo…` });
  }

  herirJugador(sid, dano, quien) {
    const j = this.state.jugadores.get(sid), p = this.privado.get(sid);
    if (!j || !p || p.vida <= 0 || p.ausente || p.creativo) return false;   // en creativo nada te hace daño
    if (Date.now() < p.invulnerable) { this.broadcast('esquivo', { a: sid }); return false; }   // lo esquivaste con el dash
    const piedra = p.pociones?.piedra?.hasta > Date.now() ? p.pociones.piedra.mult : 1;   // poción de piel de piedra
    const real = Math.max(1, Math.round(dano * (CLASES[j.clase].defensa ?? 1) * (this.contar(p.inv, 'amuleto') ? AMULETO.defensa : 1) * piedra));
    p.vida -= real;
    j.vida = Math.max(0, Math.ceil(p.vida));
    this.broadcast('mordida', { a: sid, id: quien, dano: real });
    return true;
  }

  // Veneno de alacrán: quita vida unos segundos.
  envenenar(sid, veneno) {
    const p = this.privado.get(sid);
    if (!p) return;
    p.veneno = { hasta: Date.now() + veneno.seg * 1000, dano: Math.max(veneno.dano, p.veneno?.hasta > Date.now() ? p.veneno.dano : 0) };
  }

  // Lo que te hace el lugar donde estás: calor, frío, lava y veneno. Devuelve la lista para el HUD.
  efectosDelLugar(j, p, seg, ahora) {
    const efectos = [];
    if (p.veneno?.hasta > ahora) { p.vida -= p.veneno.dano * seg; efectos.push('veneno'); }
    if (!this.mundo.biomas || j.barca || !this.mundo.enMapa(j.x, j.y)) return efectos;   // en casas, cuevas y el mar no cuenta
    const tx = Math.floor(j.x / TILE), ty = Math.floor(j.y / TILE);
    const b = BIOMAS[this.mundo.bioma(tx, ty)];
    if (b.calor && !esDeNoche(this.state.hora)) { p.agua = Math.max(0, p.agua - STATS.bajaAgua * (b.calor - 1) * seg); efectos.push('calor'); }
    if (b.humedo) { p.agua = Math.min(STATS.max, p.agua + STATS.bajaAgua * (1 - b.humedo) * seg); efectos.push('humedo'); }   // selva: da menos sed
    if (b.cura && !esDeNoche(this.state.hora)) { p.vida = Math.min(STATS.max, p.vida + b.cura * seg); efectos.push('encanto'); }   // bosque encantado, de día
    if (b.frio && (!b.frioEnNieve || this.mundo.tile(tx, ty) === TERRENO.NIEVE)) {   // tundra; en las montañas, solo en las cumbres nevadas
      p.comida = Math.max(0, p.comida - STATS.bajaComida * ((b.hambre ?? 1) - 1) * seg);
      const abrigo = this.contar(p.inv, 'abrigo') > 0;
      const fuego = this.fogataCerca(j.x, j.y);
      if (!abrigo && !fuego) { p.vida -= b.frio * seg; efectos.push('frio'); }
    }
    if (this.mundo.lavaCerca(j.x, j.y)) { p.vida -= BIOMAS.muerto.lava * seg; efectos.push('lava'); }
    return efectos;
  }

  fogataCerca(x, y) {
    const r = CALOR_FOGATA * TILE;
    for (const e of this.estructuras.values()) {   // la fogata calienta; una antorcha puesta, de cerquita
      if (e.tipo !== 'fogata' && e.tipo !== 'antorcha' && e.tipo !== 'brasero') continue;
      if (Math.hypot((e.tx + 0.5) * TILE - x, (e.ty + 0.5) * TILE - y) <= (e.tipo === 'antorcha' ? 2 * TILE : r)) return true;
    }
    return false;
  }

  curar(sid, n) {
    const j = this.state.jugadores.get(sid), p = this.privado.get(sid);
    if (!j || !p) return;
    const antes = p.vida;
    p.vida = Math.min(STATS.max, p.vida + n);
    j.vida = Math.ceil(p.vida);
    this.broadcast('curado', { a: sid, n: Math.round(p.vida - antes) });
  }

  soltar(item, n, x, y) {
    const d = new Drop();
    d.item = item; d.n = n; d.x = x; d.y = y;
    const id = String(this.siguienteDrop++);
    this.state.drops.set(id, d);
    this.caducan.set(id, Date.now() + 180000);
  }

  // Agua que hay cerca: la del terreno o la de un pozo (dulce).
  aguaAqui(x, y, distancia) {
    const a = this.mundo.aguaDe(x, y, distancia);
    if (a === 'dulce') return a;
    for (const e of this.estructuras.values()) if (e.tipo === 'pozo' && Math.hypot((e.tx + 1) * TILE - x, (e.ty + 0.5) * TILE - y) < distancia + 30) return 'dulce';
    return a;
  }

  // ---------- sitios especiales (aldeas, pueblos del mar, ruinas, runas, pueblo olvidado) ----------
  // libre: cabe en tierra sin pisar lo de nadie ni a nadie; libreAgua: casilla de mar libre (muelles).
  reglasDeSitio(semilla) {
    const cercaDeAlguien = (tx, ty) => [...this.state.jugadores.values()].some((j) => Math.abs(j.x / TILE - tx - 0.5) < 2.5 && Math.abs(j.y / TILE - ty - 0.5) < 2.5);
    const libre = (tipo, tx, ty, extra) =>
      this.mundo.sePuedeConstruir(tipo, tx, ty, { has: (k) => this.ocupado.has(k) || extra.has(k) }) &&
      !casillasDe(tipo, tx, ty).some(([x, y]) => this.plantas.has(x + ',' + y) || this.state.suelo.has(x + ',' + y) || cercaDeAlguien(x, y));
    const libreAgua = (tx, ty) => this.mundo.dentro(tx, ty) && this.mundo.esAgua(this.mundo.tile(tx, ty)) && this.mundo.esMar(tx, ty) &&
      !this.ocupado.has(tx + ',' + ty) && !this.mundo.esFija(tx, ty) && !cercaDeAlguien(tx, ty);
    const zonaLibre = (cx, cy, r) => {
      for (const e of this.estructuras.values()) if (Math.abs(e.tx - cx) < r && Math.abs(e.ty - cy) < r) return false;
      return true;
    };
    return { libre, libreAgua, zonaLibre, semilla };
  }

  // Crea las piezas del plan como construcciones del dueño `pueblo` (nadie las puede quitar), los
  // caminos y el huerto, y guarda el sitio con quiénes viven ahí (aldeanos, pescadores, ganado).
  fundarSitio(plan, semilla) {
    const { tipo, centro } = plan;
    const h = hash2(semilla + 410, centro.tx, centro.ty);
    // nombre al azar de su lista, sin repetir uno que ya exista (mientras queden)
    const lista = tipo === 'aldea' ? NOMBRES_ALDEA.map((n) => `Aldea ${n}`) : tipo === 'muelle' ? NOMBRES_PUERTO : SITIOS[tipo].nombres ?? null;
    let nombre = SITIOS[tipo].nombre;
    if (lista) {
      const usados = new Set(this.sitios.map((q) => q.nombre)), k0 = Math.floor(h * lista.length);
      nombre = lista[k0];
      for (let k = 0; k < lista.length; k++) { const c = lista[(k0 + k) % lista.length]; if (!usados.has(c)) { nombre = c; break; } }
    }
    const id = `${tipo}-${centro.tx}_${centro.ty}`;
    let n = 0;
    const nueva = (t, tx, ty, lugar = -1, datos = {}) => {
      const e = { id: `${id}-${n++}`, tipo: t, tx, ty, duenoId: 'pueblo', duenoNombre: nombre, lugar, datos };
      this.agregarEstructura(e);
      this.datos.guardarEstructura(e);
      return e;
    };
    for (const pz of plan.piezas) {
      const ed = ESTRUCTURAS[pz.tipo];
      const e = nueva(pz.tipo, pz.tx, pz.ty, ed.casa ? this.siguienteLugar++ : -1, pz.datos);
      if (!ed.casa) continue;
      const o = this.mundo.origenInterior(e.lugar), otx = o.x / TILE, oty = o.y / TILE;
      const muebles = pz.tipo === 'casa-vieja' ? mueblesDeCasa(semilla, e.lugar) : mueblesDeAldea(semilla, e.lugar);
      for (const mu of muebles) nueva(mu.tipo, otx + mu.lx, oty + mu.ly);
    }
    for (const [tx, ty] of [...plan.camino, ...(plan.huerto ?? [])]) {
      this.mundo.cambiarSuelo(tx, ty, TERRENO.TIERRA);
      this.state.suelo.set(tx + ',' + ty, TERRENO.TIERRA);
      this.datos.guardarSuelo(tx, ty, TERRENO.TIERRA);
    }
    for (const [tx, ty] of plan.cultivos ?? []) {   // trigo ya crecido
      const pl = { tipo: 'trigo', tx, ty, plantada: Date.now() - 3600000 };
      this.agregarPlanta(pl);
      this.datos.guardarPlanta(pl);
    }
    const sitio = { id, tipo, nombre, x: plan.x, y: plan.y, radio: plan.radio, habitantes: plan.habitantes ?? [] };
    this.sitios.push(sitio);
    this.datos.guardarSitio(sitio);
    this.broadcast('sitios', this.listaSitios());
    console.log(`${nombre} fundado en ${centro.tx},${centro.ty}`);
    return sitio;
  }

  listaSitios() { return this.sitios.map(({ id, tipo, nombre, x, y, radio }) => ({ id, tipo, nombre, x, y, radio })); }



  // Mundos infinitos: al acercarse alguien, cada región de alrededor se revisa una sola vez y, si le
  // toca, se funda su sitio.
  revisarRegiones() {
    if (!this.mundo.infinito) return;
    this.revisarVisitas();
    if (!this.regiones.has(ALDEA_INICIAL)) {   // un pueblo cerca del inicio: una vez por mundo (también en los que ya existían)
      this.regiones.add(ALDEA_INICIAL);
      this.datos.marcarRegion(...ALDEA_INICIAL.split(',').map(Number));
      this.aldeaInicial();
    }
    const R = INFINITO.region, vistas = new Set();
    this.state.jugadores.forEach((j) => {
      if (!this.mundo.enMapa(j.x, j.y)) return;
      const rx = Math.floor(j.x / TILE / R), ry = Math.floor(j.y / TILE / R);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) vistas.add((rx + dx) + ',' + (ry + dy));
    });
    for (const k of vistas) {
      if (this.regiones.has(k)) continue;
      this.regiones.add(k);
      const [rx, ry] = k.split(',').map(Number);
      this.datos.marcarRegion(rx, ry);
      const tipo = sitioDeRegion(this.mundo, this.state.semilla, rx, ry);
      if (!tipo) continue;
      // si al pueblo del mar no le tocó orilla, en esa región va una aldea en tierra
      for (const t of tipo === 'muelle' ? ['muelle', 'aldea'] : FORTALEZAS.botin[tipo] && !SITIOS[tipo].mar ? [tipo, 'ruinas'] : [tipo]) {
        const plan = planear(t, this.mundo, enRegion(this.mundo, this.state.semilla, t, rx, ry), this.reglasDeSitio(this.state.semilla));
        if (plan) { this.fundarSitio(plan, this.state.semilla); break; }
      }
    }
  }

  // Una aldea a 50–85 casillas del inicio (en la pradera de en medio), donde quepa sin tocar lo de nadie.
  aldeaInicial() {
    const { spawn } = this.mundo, sem = this.state.semilla, centros = [];
    for (let k = 0; k < 60; k++) {
      const a = hash2(sem + 77, k, 0) * Math.PI * 2, r = 50 + hash2(sem + 78, k, 0) * 35;
      centros.push([Math.round(spawn.tx + Math.cos(a) * r), Math.round(spawn.ty + Math.sin(a) * r)]);
    }
    const plan = planear('aldea', this.mundo, centros, this.reglasDeSitio(sem));
    if (plan) this.fundarSitio(plan, sem);
  }

  // ---------- trueques con aldeanos y pescadores ----------
  // Cada aldeano ofrece 3 trueques de su lista; cambian cada hora.
  ofertasDe(b) {
    const tema = SITIOS[this.sitios.find((q) => q.id === b.sitio)?.tipo]?.trueques;   // los pueblos de cada bioma truecan sus cosas
    const lista = TRUEQUES[tema ?? CRIATURAS[b.tipo].aldeano] ?? [];
    let h = 0;
    for (const ch of `${b.sitio}:${b.slot}`) h = (h * 31 + ch.charCodeAt(0)) | 0;
    const hora = Math.floor(Date.now() / 3600000);
    const elegidas = [];
    for (let k = 0; elegidas.length < Math.min(3, lista.length) && k < 40; k++) {
      const i = Math.floor(hash2(h, hora, k) * lista.length);
      if (!elegidas.includes(i)) elegidas.push(i);
    }
    return elegidas.map((i) => ({ da: lista[i][0], recibe: lista[i][1] }));
  }

  aldeanoCerca(client, id) {
    const j = this.state.jugadores.get(client.sessionId), b = this.fauna.bichos.get(id);
    if (!j || !b || !CRIATURAS[b.tipo].aldeano || Math.hypot(b.x - j.x, b.y - j.y) > ALCANCE + 40) return null;
    return b;
  }

  alPedirTrueques(client, m) {
    const b = this.aldeanoCerca(client, m?.id);
    if (!b) return;
    b.quieta = Date.now() + 8000;   // se queda a platicar
    client.send('trueques', { id: b.id, tipo: b.tipo, ofertas: this.ofertasDe(b) });
  }

  alTrocar(client, m) {
    const p = this.privado.get(client.sessionId), b = this.aldeanoCerca(client, m?.id);
    const oferta = b && this.ofertasDe(b)[m?.k];
    if (!p || !oferta) return;
    const [da, n] = oferta.da, [recibe, r] = oferta.recibe;
    if (this.contar(p.inv, da) < n) return client.send('aviso', { texto: `Te faltan ${ITEMS[da].nombre.toLowerCase()}` });
    const prueba = p.inv.map((c) => (c ? { ...c } : null));
    this.quitar(prueba, da, n);
    if (this.agregar(prueba, recibe, r) > 0) return client.send('aviso', { texto: 'No te cabe en el inventario' });
    p.inv.splice(0, p.inv.length, ...prueba);
    this.enviarInventario(client);
    b.quieta = Date.now() + 8000;
    client.send('trocado', { item: recibe, n: r });
    this.cumplir(client.sessionId, 'trueque');
    client.send('trueques', { id: b.id, tipo: b.tipo, ofertas: this.ofertasDe(b) });
  }

  // Altar de runas: te llena la vida y un poco la comida y el agua (cada RUNAS.espera segundos).
  alTocarRuna(client, m) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId), e = this.estructuras.get(m?.id);
    if (!j || !p || !e || !ESTRUCTURAS[e.tipo].runa || Math.hypot(j.x - (e.tx + 0.5) * TILE, j.y - (e.ty + 0.8) * TILE) > ALCANCE + 30) return;
    const ahora = Date.now();
    p.runas ??= {};
    if (p.runas[e.id] > ahora) return client.send('aviso', { texto: `Las runas descansan. Vuelve en ${Math.ceil((p.runas[e.id] - ahora) / 60000)} min` });
    p.runas[e.id] = ahora + RUNAS.espera * 1000;
    p.vida = STATS.max;
    p.comida = Math.min(STATS.max, p.comida + RUNAS.comida);
    p.agua = Math.min(STATS.max, p.agua + RUNAS.agua);
    p.veneno = null;
    j.vida = STATS.max; j.comida = Math.round(p.comida); j.agua = Math.round(p.agua);
    this.broadcast('runa', { id: e.id, quien: client.sessionId });
    this.cumplir(client.sessionId, 'runas');
  }

  alBeber(client) {
    const j = this.state.jugadores.get(client.sessionId);
    const p = this.privado.get(client.sessionId);
    if (!j || !p) return;
    const ahora = Date.now();
    if (ahora - p.ultimoBeber < 500 || this.aguaAqui(j.x, j.y, ALCANCE) !== 'dulce') return;
    p.ultimoBeber = ahora;
    p.agua = Math.min(STATS.max, p.agua + STATS.beber);
    j.agua = Math.round(p.agua);
    client.send('bebio');
  }

  alUsar(client, m) {
    const p = this.privado.get(client.sessionId);
    const j = this.state.jugadores.get(client.sessionId);
    if (!p || !j || !m || !Number.isInteger(m.casilla)) return;
    const c = p.inv[m.casilla];
    if (!c) return;
    const def = ITEMS[c.item];
    if (def.herramienta) {   // tocar una herramienta la pone en la mano (o la guarda)
      p.equipado = p.equipado === m.casilla ? -1 : m.casilla;
      return this.enviarInventario(client);
    }
    if (def.efecto) {   // pociones con efecto que dura: al tomarla queda la botella
      const e = def.efecto;   // regeneración, fuerza, piel de piedra, visión nocturna (esa la pinta el cliente)
      p.pociones ??= {};
      p.pociones[e.tipo] = { hasta: Date.now() + e.seg * 1000, porSeg: (e.porSeg ?? 0) * (CLASES[j.clase].cura ?? 1), mult: e.mult ?? 1 };
      p.inv[m.casilla] = c.n > 1 ? { item: c.item, n: c.n - 1 } : null;
      const sobra = this.agregar(p.inv, 'botella', 1);
      if (sobra) this.soltar('botella', 1, j.x, j.y + 6);
      this.enviarInventario(client);
      return client.send('efectoPocion', { tipo: def.efecto.tipo, seg: def.efecto.seg });
    }
    if (def.cura) {
      // la sanadora cura el doble y también a quien esté cerca
      const mult = CLASES[j.clase].cura ?? 1;
      const curar = [];
      if (p.vida < STATS.max) curar.push([client.sessionId, def.cura * mult]);
      if (mult > 1) {
        this.state.jugadores.forEach((o, sid) => {
          const po = this.privado.get(sid);
          if (sid !== client.sessionId && po && po.vida < STATS.max && Math.hypot(o.x - j.x, o.y - j.y) < 3 * TILE) curar.push([sid, def.cura]);
        });
      }
      if (!curar.length) return client.send('aviso', { texto: 'Ya tienes la vida llena' });
      for (const [sid, n] of curar) this.curar(sid, n);
      c.n -= 1;
      if (c.n <= 0) p.inv[m.casilla] = null;
      return this.enviarInventario(client);
    }
    if (def.llenar) {   // botella vacía: se llena con el agua que haya cerca
      const agua = this.aguaAqui(j.x, j.y, ALCANCE);
      if (!agua) return client.send('aviso', { texto: 'Acércate a un lago o al mar para llenarla' });
      p.inv[m.casilla] = { item: agua === 'dulce' ? 'botella-agua' : 'botella-salada', n: c.n };
      this.enviarInventario(client);
      return client.send('aviso', { texto: agua === 'dulce' ? (c.n === 1 ? 'Llenaste la botella' : `Llenaste ${c.n} botellas`) : 'Es agua de mar: ponle cloro en Craftear para poder tomarla' });
    }
    if (def.salada) return client.send('aviso', { texto: 'Es agua de mar: ponle cloro en Craftear para poder tomarla' });
    if (def.vacia) {   // tomar de la botella; queda vacía para volver a llenarla
      if (p.agua >= STATS.max - 1) return client.send('aviso', { texto: 'No tienes sed' });
      p.agua = Math.min(STATS.max, p.agua + def.agua);
      j.agua = Math.round(p.agua);
      c.n -= 1;
      if (c.n <= 0) p.inv[m.casilla] = null;
      const sobra = this.agregar(p.inv, def.vacia, 1);
      if (sobra) this.soltar(def.vacia, sobra, j.x, j.y + 6);
      this.enviarInventario(client);
      return client.send('bebio');
    }
    if (def.barca) return this.alNavegar(client);
    if (def.abono) {   // hueso: lo sembrado de al lado crece una etapa
      const tx0 = Math.floor(j.x / TILE), ty0 = Math.floor(j.y / TILE);
      let pl = null, md = Infinity;
      for (const v of this.plantas.values()) {
        const d = Math.hypot(v.tx - tx0, v.ty - ty0);
        if (d <= 1.5 && v.s.etapa < PLANTAS[v.tipo].etapas && d < md) { pl = v; md = d; }
      }
      if (!pl) return client.send('aviso', { texto: 'Párate junto a algo sembrado que esté creciendo' });
      pl.plantada -= PLANTAS[pl.tipo].segundos * 1000;
      this.datos.guardarPlanta(pl);
      this.proximoCrecer = 0;
      c.n -= 1;
      if (c.n <= 0) p.inv[m.casilla] = null;
      this.enviarInventario(client);
      return client.send('aviso', { texto: 'Lo abonaste: creció un poco' });
    }
    if (def.planta) {   // semillas y brotes: se plantan donde estás parado
      const tx = Math.floor(j.x / TILE), ty = Math.floor(j.y / TILE), llave = tx + ',' + ty;
      const pdef = PLANTAS[def.planta];
      const aviso = (texto) => client.send('aviso', { texto });
      if (this.mundo.enInterior(j.x, j.y) || this.mundo.enCueva(j.x, j.y)) return aviso('Aquí no se puede plantar');
      if (Math.abs(tx - this.mundo.spawn.tx) <= ZONA_SIN_CONSTRUIR && Math.abs(ty - this.mundo.spawn.ty) <= ZONA_SIN_CONSTRUIR) return aviso('Tan cerca del inicio no se puede plantar');
      if (!pdef.suelo.includes(this.mundo.tile(tx, ty))) return aviso(def.planta === 'trigo' ? 'Las semillas van en tierra o pasto' : 'Los brotes van en tierra o pasto');
      if (this.plantas.has(llave) || this.ocupado.has(llave) || this.mundo.esFija(tx, ty) || this.mundo.recurso(tx, ty)) return aviso('Ahí ya hay algo');
      c.n -= 1;
      if (c.n <= 0) p.inv[m.casilla] = null;
      const pl = { tipo: def.planta, tx, ty, plantada: Date.now() };
      this.agregarPlanta(pl);
      this.datos.guardarPlanta(pl);
      this.enviarInventario(client);
      return client.send('plantado', { tipo: def.planta });
    }
    if (!def.comida) return;
    p.comida = Math.min(STATS.max, p.comida + def.comida);
    p.agua = Math.min(STATS.max, p.agua + (def.agua ?? 0));
    j.comida = Math.round(p.comida); j.agua = Math.round(p.agua);
    c.n -= 1;
    if (c.n <= 0) p.inv[m.casilla] = null;
    this.enviarInventario(client);
  }

  // En el inventario de un jugador lo que se usa va primero a la barra y los materiales a la
  // mochila. En un cofre, a cualquier casilla.
  agregar(inv, item, n) {
    const def = ITEMS[item], pila = def.pila;
    const rangos = inv.length !== CASILLAS_TOTALES ? [[0, inv.length]]
      : vaEnBarra(item) ? [[0, CASILLAS_INVENTARIO], [CASILLAS_INVENTARIO, CASILLAS_TOTALES]]
      : [[CASILLAS_INVENTARIO, CASILLAS_TOTALES]];
    for (const [a, b] of rangos) {
      for (let i = a; i < b && n; i++) {
        const c = inv[i];
        if (c && c.item === item && c.n < pila) { const cabe = Math.min(n, pila - c.n); c.n += cabe; n -= cabe; }
      }
    }
    for (const [a, b] of rangos) {
      for (let i = a; i < b && n; i++) {
        if (inv[i]) continue;
        const cabe = Math.min(n, pila);
        inv[i] = { item, n: cabe };
        if (def.usos) inv[i].usos = def.usos;
        n -= cabe;
      }
    }
    return n; // lo que no cupo
  }

  // Pasa una pila entre la barra y la mochila.
  alMoverInv(client, m) {
    const p = this.privado.get(client.sessionId);
    if (!p || !Number.isInteger(m?.casilla) || m.casilla < 0 || m.casilla >= CASILLAS_TOTALES) return;
    const c = p.inv[m.casilla];
    if (!c) return;
    const aBarra = m.casilla >= CASILLAS_INVENTARIO;
    if (aBarra && !vaEnBarra(c.item)) return client.send('aviso', { texto: 'En la barra solo va lo que se usa: herramientas, comida, pociones y botellas' });
    const [a, b] = aBarra ? [0, CASILLAS_INVENTARIO] : [CASILLAS_INVENTARIO, CASILLAS_TOTALES];
    if (m.casilla === p.equipado) p.equipado = -1;
    if (!ITEMS[c.item].usos) {   // primero se junta con lo que ya hay
      const pila = ITEMS[c.item].pila;
      for (let i = a; i < b && c.n; i++) {
        const d = p.inv[i];
        if (d && d.item === c.item && d.n < pila) { const cabe = Math.min(c.n, pila - d.n); d.n += cabe; c.n -= cabe; }
      }
    }
    if (c.n > 0) {
      let libre = -1;
      for (let i = a; i < b; i++) if (!p.inv[i]) { libre = i; break; }
      if (libre < 0) { client.send('aviso', { texto: aBarra ? 'La barra está llena' : 'La mochila está llena' }); }
      else { p.inv[libre] = c; p.inv[m.casilla] = null; }
    } else {
      p.inv[m.casilla] = null;
    }
    this.enviarInventario(client);
  }

  // ---------- puntos de referencia ----------
  alCrearPunto(client, m) {
    const p = this.privado.get(client.sessionId);
    if (!p) return;
    if (p.puntos.length >= MAX_PUNTOS) return client.send('aviso', { texto: `Puedes tener hasta ${MAX_PUNTOS} puntos` });
    if (!Number.isFinite(m?.x) || !Number.isFinite(m?.y) || !this.mundo.enMapa(m.x, m.y)) return;
    const color = COLORES_PUNTO.includes(m.color) ? m.color : COLORES_PUNTO[0];
    p.puntos.push({ id: randomUUID().slice(0, 8), nombre: limpiarPunto(m.nombre), color, x: Math.round(m.x), y: Math.round(m.y) });
    client.send('puntos', p.puntos);
    this.guardarJugador(client.sessionId);
  }

  alBorrarPunto(client, m) {
    const p = this.privado.get(client.sessionId);
    if (!p || typeof m?.id !== 'string') return;
    p.puntos = p.puntos.filter((x) => x.id !== m.id);
    client.send('puntos', p.puntos);
    this.guardarJugador(client.sessionId);
  }

  contar(inv, item) {
    return inv.reduce((t, c) => t + (c && c.item === item ? c.n : 0), 0);
  }

  quitar(inv, item, n) {
    for (let i = inv.length - 1; i >= 0 && n > 0; i--) {
      const c = inv[i];
      if (!c || c.item !== item) continue;
      const q = Math.min(n, c.n); c.n -= q; n -= q;
      if (c.n <= 0) inv[i] = null;
    }
  }

  alCraftear(client, m) {
    const p = this.privado.get(client.sessionId);
    const receta = RECETAS.find((r) => r.id === m?.receta);
    if (!p || !receta) return;
    if (receta.junto) {   // ej.: las pociones se hacen en la mesa de pociones
      const j = this.state.jugadores.get(client.sessionId);
      const cerca = j && [...this.estructuras.values()].some((e) => e.tipo === receta.junto && Math.hypot((e.tx + 0.5) * TILE - j.x, (e.ty + 0.6) * TILE - j.y) < 3 * TILE);
      if (!cerca) return client.send('aviso', { texto: `Necesitas una ${ESTRUCTURAS[receta.junto].nombre.toLowerCase()} cerca` });
    }
    for (const [item, n] of Object.entries(receta.pide)) {
      if (this.contar(p.inv, item) < n) return client.send('aviso', { texto: 'Te faltan materiales' });
    }
    // probar en una copia que el resultado quepa
    const prueba = p.inv.map((c) => (c ? { ...c } : null));
    for (const [item, n] of Object.entries(receta.pide)) this.quitar(prueba, item, n);
    if (this.agregar(prueba, receta.da, receta.n) > 0) return client.send('aviso', { texto: 'No te cabe en el inventario' });
    p.inv.splice(0, p.inv.length, ...prueba);
    // una herramienta nueva va directo a la mano si la tienes libre
    if (ITEMS[receta.da].herramienta && p.equipado < 0) p.equipado = p.inv.findIndex((c) => c && c.item === receta.da);
    this.enviarInventario(client);
    client.send('crafteado', { item: receta.da, n: receta.n });
  }

  // ---------- construcción ----------
  agregarEstructura(e) {
    const s = new Estructura();
    s.tipo = e.tipo; s.tx = e.tx; s.ty = e.ty; s.dueno = e.duenoNombre; s.lugar = e.lugar;
    s.texto = textoVisible(e);
    this.state.estructuras.set(e.id, s);
    this.estructuras.set(e.id, e);
    const set = ESTRUCTURAS[e.tipo].pasable ? this.pisables : this.bloqueadas;
    for (const [cx, cy] of casillasDe(e.tipo, e.tx, e.ty)) set.add(cx + ',' + cy);
    if (ESTRUCTURAS[e.tipo].pasarela) this.mundo.pasarela(e.tx, e.ty, true);   // muelle: se camina encima del agua
  }

  // Quitar algo tuyo: vuelve a tu inventario (el cofre y el horno, vacíos; la casa no).
  alQuitar(client, m) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    const e = this.estructuras.get(m?.id);
    if (!j || !p || !e || ESTRUCTURAS[e.tipo].casa) return;
    const aviso = (texto) => client.send('aviso', { texto });
    if (e.duenoId !== p.id && !p.creativo) return aviso(`Esto es de ${e.duenoNombre}`);   // en creativo se quita lo que sea (menos casas)
    if (Math.hypot(j.x - (e.tx + 0.5) * TILE, j.y - (e.ty + 0.7) * TILE) > ALCANCE + 40) return;
    if (e.tipo === 'cofre' && e.datos.items.some(Boolean)) return aviso('Vacía el cofre antes de quitarlo');
    if (e.tipo === 'horno' && (e.datos.cola.length || Object.keys(e.datos.listos).length)) return aviso('Saca todo del horno antes de quitarlo');
    if (!p.creativo) {   // vuelve a tu inventario (en creativo no hace falta)
      const sobra = this.agregar(p.inv, e.tipo, 1);
      if (sobra) this.soltar(e.tipo, 1, j.x, j.y + 6);
    }
    if (e.tipo === 'generador') this.fauna.quitarDeGenerador(e.id);
    if (ESTRUCTURAS[e.tipo].pasarela) this.mundo.pasarela(e.tx, e.ty, false);
    const set = ESTRUCTURAS[e.tipo].pasable ? this.pisables : this.bloqueadas;
    for (const [cx, cy] of casillasDe(e.tipo, e.tx, e.ty)) set.delete(cx + ',' + cy);
    this.estructuras.delete(e.id);
    this.state.estructuras.delete(e.id);
    this.datos.borrarEstructuraGuardada(e.id);
    if (p.cama === e.id) p.cama = null;
    this.enviarInventario(client);
  }

  // ---------- reacomodar ----------
  // Mueve algo tuyo a otro lugar (en la misma zona) y conserva lo que tiene adentro.
  alMoverEstructura(client, m) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    const e = this.estructuras.get(m?.id);
    if (!j || !p || !e || !Number.isInteger(m.tx) || !Number.isInteger(m.ty)) return;
    const aviso = (texto) => client.send('aviso', { texto });
    if (e.duenoId !== p.id && !(p.creativo && !ESTRUCTURAS[e.tipo].casa)) return aviso(`Esto es de ${e.duenoNombre}`);
    if (e.tx === m.tx && e.ty === m.ty) return;
    const ed = ESTRUCTURAS[e.tipo];
    const cx = (m.tx + ed.ancho / 2) * TILE, cy = (m.ty + ed.alto / 2) * TILE;
    if (Math.hypot(cx - j.x, cy - j.y) > 5 * TILE) return aviso('Acércate más a donde lo quieres poner');
    const antes = this.mundo.enInterior((e.tx + 0.5) * TILE, (e.ty + 0.5) * TILE), despues = this.mundo.enInterior(cx, cy);
    if ((antes?.lugar ?? null) !== (despues?.lugar ?? null)) return aviso('Solo se puede mover dentro del mismo lugar');
    const pasa = !!ed.pasable, set = pasa ? this.pisables : this.bloqueadas;
    const viejas = casillasDe(e.tipo, e.tx, e.ty), nuevas = casillasDe(e.tipo, m.tx, m.ty);
    for (const [x, y] of viejas) set.delete(x + ',' + y);
    let problema = null;
    if (!this.mundo.sePuedeConstruir(e.tipo, m.tx, m.ty, this.ocupado)) problema = 'Ahí no cabe';
    else if (nuevas.some(([x, y]) => this.plantas.has(x + ',' + y))) problema = 'Ahí hay algo sembrado';
    else if (!pasa) {
      const x0 = m.tx * TILE, y0 = m.ty * TILE, x1 = x0 + ed.ancho * TILE, y1 = y0 + ed.alto * TILE;
      this.state.jugadores.forEach((o) => {
        if (o.x + RADIO_JUGADOR > x0 && o.x - RADIO_JUGADOR < x1 && o.y + RADIO_JUGADOR > y0 && o.y - RADIO_JUGADOR < y1) problema = 'Hay alguien parado ahí';
      });
    }
    if (problema) {
      for (const [x, y] of viejas) set.add(x + ',' + y);
      return aviso(problema);
    }
    if (ed.pasarela) { this.mundo.pasarela(e.tx, e.ty, false); this.mundo.pasarela(m.tx, m.ty, true); }
    e.tx = m.tx; e.ty = m.ty;
    for (const [x, y] of nuevas) set.add(x + ',' + y);
    const s = this.state.estructuras.get(e.id);
    s.tx = m.tx; s.ty = m.ty;
    this.datos.guardarEstructura(e);
    client.send('movido', { tipo: e.tipo });
  }

  // ---------- camas ----------
  alDormir(client, m) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    const e = this.estructuras.get(m?.id);
    if (!j || !p || !e || e.tipo !== 'cama') return;
    if (Math.hypot(j.x - (e.tx + 0.5) * TILE, j.y - (e.ty + 1.2) * TILE) > ALCANCE + 30) return;
    if (e.duenoId !== p.id) return client.send('aviso', { texto: `Esta cama es de ${e.duenoNombre}` });
    p.cama = e.id;
    this.guardarJugador(client.sessionId);
    client.send('aviso', { texto: 'Listo: si te desmayas, despertarás en tu cama' });
  }

  // Si tienes cama, despiertas junto a ella; si no, en el inicio.
  puntoDeReaparicion(p) {
    const e = p.cama && this.estructuras.get(p.cama);
    if (e && e.tipo === 'cama' && e.duenoId === p.id) {
      const x = (e.tx + 0.5) * TILE, y = (e.ty + 2) * TILE;
      for (const [dx, dy] of [[0, 14], [-28, 20], [28, 20], [-28, -10], [28, -10], [0, 40]]) {
        if (this.mundo.posicionLibre(x + dx, y + dy, this.state.agotados, this.bloqueadas)) return { x: x + dx, y: y + dy, cama: true };
      }
    }
    return this.puntoDeAparicion();
  }

  // ---------- herramientas ----------
  // Gasta un uso de la herramienta de ese tipo que traes en la mano (o null si no traes).
  herramientaEnMano(client, p, tipo) {
    const casilla = p.equipado, enMano = casilla >= 0 ? p.inv[casilla] : null;
    if (!enMano || ITEMS[enMano.item].herramienta !== tipo) return null;
    enMano.usos -= 1;
    if (enMano.usos <= 0) { p.inv[casilla] = null; client.send('roto', { item: enMano.item }); }
    this.enviarInventario(client);
    return ITEMS[enMano.item];
  }

  // ---------- ovejas ----------
  alTrasquilar(client, m) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    const b = this.fauna.bichos.get(m?.id);
    if (!j || !p || !b || b.tipo !== 'oveja' || b.cria || Math.hypot(b.x - j.x, b.y - j.y) > ALCANCE + 24) return;
    const ahora = Date.now();
    if (ahora - p.ultimoGolpe < ESPERA_GOLPE) return;
    p.ultimoGolpe = ahora;
    if (!this.herramientaEnMano(client, p, 'lana')) return client.send('aviso', { texto: 'Necesitas unas tijeras en la mano' });
    const [min, max] = TRASQUILAR.lana;
    const n = min + Math.floor(Math.random() * (max - min + 1));
    for (let i = 0; i < n; i++) this.soltarCerca('lana', b.x, b.y);
    this.fauna.trasquilar(b);
    this.broadcast('trasquilado', { id: b.id, quien: client.sessionId });
  }

  // ---------- granja ----------
  agregarPlanta(f) {
    const def = PLANTAS[f.tipo];
    const s = new Planta();
    s.tipo = f.tipo; s.tx = f.tx; s.ty = f.ty;
    s.etapa = Math.max(0, Math.min(def.etapas, Math.floor((Date.now() - f.plantada) / (def.segundos * 1000))));
    const llave = f.tx + ',' + f.ty;
    this.plantas.set(llave, { tipo: f.tipo, tx: f.tx, ty: f.ty, plantada: f.plantada, vida: def.vida, s });
    this.state.plantas.set(llave, s);
    if (f.tipo === 'arbolito' && s.etapa === def.etapas) this.bloqueadas.add(llave);   // el árbol ya estorba
  }

  quitarPlanta(llave) {
    const pl = this.plantas.get(llave);
    if (!pl) return;
    this.plantas.delete(llave);
    this.state.plantas.delete(llave);
    if (pl.tipo === 'arbolito' && pl.s.etapa === PLANTAS.arbolito.etapas) this.bloqueadas.delete(llave);
    this.datos.borrarPlanta(pl.tx, pl.ty);
  }

  crecer(ahora) {
    for (const [llave, pl] of this.plantas) {
      const def = PLANTAS[pl.tipo];
      const etapa = Math.min(def.etapas, Math.floor((ahora - pl.plantada) / (def.segundos * 1000)));
      if (etapa <= pl.s.etapa) continue;
      if (pl.tipo === 'arbolito' && etapa === def.etapas) {
        // no crece encima de alguien (se quedaría atorado)
        const cx = (pl.tx + 0.5) * TILE, cy = (pl.ty + 0.5) * TILE;
        let ocupado = false;
        this.state.jugadores.forEach((o) => { if (Math.abs(o.x - cx) < 28 && Math.abs(o.y - cy) < 28) ocupado = true; });
        for (const b of this.fauna.bichos.values()) if (Math.abs(b.x - cx) < 28 && Math.abs(b.y - cy) < 28) ocupado = true;
        if (ocupado) continue;
        this.bloqueadas.add(llave);
      }
      pl.s.etapa = etapa;
    }
  }

  alCosechar(client, m) {
    const j = this.state.jugadores.get(client.sessionId);
    const llave = `${m?.tx},${m?.ty}`;
    const pl = this.plantas.get(llave);
    if (!j || !pl || pl.tipo !== 'trigo' || pl.s.etapa < PLANTAS.trigo.etapas) return;
    const cx = (pl.tx + 0.5) * TILE, cy = (pl.ty + 0.6) * TILE;
    if (Math.hypot(j.x - cx, j.y - cy) > ALCANCE + 20) return;
    for (const [item, min, max] of PLANTAS.trigo.cosecha) {
      const n = min + Math.floor(Math.random() * (max - min + 1));
      for (let i = 0; i < n; i++) this.soltarCerca(item, cx, cy);
    }
    this.quitarPlanta(llave);
    this.broadcast('cosechado', { tx: pl.tx, ty: pl.ty, quien: client.sessionId });
  }

  alGolpearPlanta(client, m) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    const llave = `${m?.tx},${m?.ty}`;
    const pl = this.plantas.get(llave);
    const def = PLANTAS.arbolito;
    if (!j || !p || !pl || pl.tipo !== 'arbolito' || pl.s.etapa < def.etapas) return;
    const cx = (pl.tx + 0.5) * TILE, cy = (pl.ty + 0.62) * TILE;
    if (Math.hypot(j.x - cx, j.y - cy) > ALCANCE + 13) return;
    const ahora = Date.now();
    if (ahora - p.ultimoGolpe < ESPERA_GOLPE) return;
    p.ultimoGolpe = ahora;
    const hdef = this.herramientaEnMano(client, p, 'arbol');
    pl.vida -= hdef?.dano ?? 1;
    this.broadcast('golpePlanta', { tx: pl.tx, ty: pl.ty, vida: Math.max(0, pl.vida), max: def.vida, quien: client.sessionId });
    if (pl.vida > 0) return;
    for (const [item, min, max] of def.suelta) {
      const n = min + Math.floor(Math.random() * (max - min + 1)) + (item === 'madera' ? hdef?.extra ?? 0 : 0);
      for (let i = 0; i < n; i++) this.soltarCerca(item, cx, cy);
    }
    this.quitarPlanta(llave);
  }

  // ---------- mundos privados ----------
  enviarMundos(client) {
    const p = this.privado.get(client.sessionId);
    if (!p) return;
    const r = this.registro && mundoPorId(this.registro.id);
    const lista = mundosDe(p.id).map((w) => ({ id: w.id, nombre: w.nombre, dueno: w.dueno_nombre, tuyo: w.dueno_id === p.id }));
    client.send('misMundos', {
      lista, max: MAX_MUNDOS,
      actual: r ? { id: r.id, nombre: r.nombre, codigo: r.codigo, dueno: r.dueno_nombre, tuyo: r.dueno_id === p.id, compartir: this.compartir } : null,
    });
  }

  alCrearMundo(client, m) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    if (!j || !p) return;
    const ahora = Date.now();
    if (ahora - (p.ultimoMundo ?? 0) < 5000) return;
    p.ultimoMundo = ahora;
    const nombre = String(m?.nombre ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24) || `Mundo de ${j.nombre}`;
    const w = crearMundoPrivado(p.id, j.nombre, nombre);
    if (!w) return client.send('aviso', { texto: `Ya tienes ${MAX_MUNDOS} mundos` });
    client.send('mundoCreado', { id: w.id, nombre: w.nombre, codigo: w.codigo });
  }

  // Código nuevo: el viejo deja de servir y todos salen, menos el dueño.
  alNuevoCodigo(client) {
    const p = this.privado.get(client.sessionId);
    const r = p && this.registro && mundoPorId(this.registro.id);
    if (!r || r.dueno_id !== p.id) return;
    cambiarCodigo(r.id);
    for (const c of [...this.clients]) {
      const o = this.privado.get(c.sessionId);
      if (o && o.id !== r.dueno_id) c.leave(CODIGO_CAMBIADO);
    }
    this.enviarMundos(client);
  }

  // Opción del mundo (solo el dueño): cofres, hornos y botín compartidos o cada quien lo suyo.
  alOpcionMundo(client, m) {
    const p = this.privado.get(client.sessionId);
    if (!p || p.id !== this.registro.dueno_id || typeof m?.compartir !== 'boolean' || m.compartir === this.compartir) return;
    this.compartir = m.compartir;
    ponerCompartir(this.registro.id, m.compartir);
    this.broadcast('opcionesMundo', { compartir: this.compartir });
    this.broadcast('aviso', { texto: m.compartir ? 'Ahora los cofres, hornos y tesoros son de todos' : 'Ahora cada quien usa sus cofres y hornos, y cada quien saca su propio botín' });
    for (const c of this.clients) this.enviarMundos(c);
  }

  // ---------- modo creativo ----------
  puedeCrear(id) { return id === this.registro.dueno_id || this.creadores.has(id); }

  // Cambia de modo: cada uno tiene su inventario (lo que tomas en creativo no pasa a supervivencia).
  cambiarModo(p, si) {
    if (!!p.creativo === si) return;
    [p.inv, p.invOtro] = [p.invOtro, p.inv];
    p.creativo = si;
    p.equipado = -1; p.cofre = null; p.horno = null; p.pesca = null;
    if (si) { p.vida = p.comida = p.agua = STATS.max; p.veneno = null; }
  }

  enviarCreativo(client) {
    const p = this.privado.get(client.sessionId);
    if (!p) return;
    const dueno = p.id === this.registro.dueno_id;
    const d = { puede: this.puedeCrear(p.id), activo: !!p.creativo, dueno };
    if (dueno) {   // el dueño ve a quién dejó crear y a quién más puede dejar
      const aqui = new Map();
      this.state.jugadores.forEach((o, sid) => { const q = this.privado.get(sid); if (q && q.id !== p.id) aqui.set(q.id, { sid, nombre: o.nombre }); });
      d.creadores = [...this.creadores].map(([id, nombre]) => ({ clave: claveDe(id), nombre: aqui.get(id)?.nombre ?? nombre, aqui: aqui.has(id) }));
      d.jugadores = [...aqui].filter(([id]) => !this.creadores.has(id)).map(([, o]) => o);
    }
    client.send('creativo', d);
  }

  avisarAlDueno() {
    for (const c of this.clients) if (this.privado.get(c.sessionId)?.id === this.registro.dueno_id) this.enviarCreativo(c);
  }

  alModoCreativo(client, m) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    if (!j || !p) return;
    if (!this.puedeCrear(p.id)) return client.send('aviso', { texto: 'El dueño de este mundo no te ha dado permiso de crear' });
    const si = !!m?.si;
    if (si === !!p.creativo) return;
    if (j.barca && !si) j.barca = !!this.mundo.posicionAgua(j.x, j.y);
    this.cambiarModo(p, si);
    j.creativo = si;
    j.vida = Math.ceil(p.vida); j.comida = Math.ceil(p.comida); j.agua = Math.ceil(p.agua);
    this.enviarInventario(client);
    this.enviarCreativo(client);
    this.guardarJugador(client.sessionId);
  }

  // El dueño deja crear a alguien que está aquí (sid) o le quita el permiso (clave).
  alPermisoCreativo(client, m) {
    const p = this.privado.get(client.sessionId);
    if (!p || p.id !== this.registro.dueno_id) return;
    let otro = null, nombre = '';
    if (m?.si && typeof m.sid === 'string') {
      const q = this.privado.get(m.sid), o = this.state.jugadores.get(m.sid);
      if (!q || !o || q.id === p.id) return;
      this.creadores.set(q.id, o.nombre);
      ponerCreador(this.registro.id, q.id, o.nombre);
      otro = m.sid; nombre = o.nombre;
      this.clients.getById(m.sid)?.send('aviso', { texto: `${this.state.jugadores.get(client.sessionId)?.nombre ?? 'El dueño'} te dejó usar el modo creativo (en el menú)` });
    } else if (!m?.si && typeof m?.clave === 'string') {
      const id = [...this.creadores.keys()].find((k) => claveDe(k) === m.clave);
      if (!id) return;
      nombre = this.creadores.get(id);
      this.creadores.delete(id);
      quitarCreador(this.registro.id, id);
      for (const [sid, q] of this.privado) {
        if (q.id !== id) continue;
        otro = sid;
        const o = this.state.jugadores.get(sid), c = this.clients.getById(sid);
        if (q.creativo) { this.cambiarModo(q, false); if (o) o.creativo = false; if (c) this.enviarInventario(c); }
        c?.send('aviso', { texto: 'Ya no puedes usar el modo creativo aquí' });
      }
    } else return;
    const c = otro && this.clients.getById(otro);
    if (c) this.enviarCreativo(c);
    this.enviarCreativo(client);
    client.send('aviso', { texto: m.si ? `${nombre} ya puede crear` : `${nombre} ya no puede crear` });
  }

  // Del catálogo: una pila completa de lo que pidas.
  alTomarCreativo(client, m) {
    const p = this.privado.get(client.sessionId), def = ITEMS[m?.item];
    if (!p?.creativo || !def) return;
    const sobra = this.agregar(p.inv, m.item, def.usos ? 1 : def.pila);
    if (sobra === (def.usos ? 1 : def.pila)) return client.send('aviso', { texto: 'Ya no te cabe nada: tira o guarda algo' });
    this.enviarInventario(client);
  }

  alPedirConfiguracion(client, m) {
    const p = this.privado.get(client.sessionId), e = this.estructuras.get(m?.id);
    if (!p?.creativo || !e || !['generador', 'cartel', 'guia'].includes(e.tipo)) return;
    client.send('configuracion', { id: e.id, tipo: e.tipo, datos: e.datos });
  }

  // Lo que se arma en creativo: qué suelta un generador, qué dice un letrero, qué pide un aldeano.
  alConfigurar(client, m) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId), e = this.estructuras.get(m?.id);
    if (!j || !p?.creativo || !e || !m.datos || typeof m.datos !== 'object') return;
    if (Math.hypot(j.x - (e.tx + 0.5) * TILE, j.y - (e.ty + 0.7) * TILE) > ALCANCE + 80) return;
    const d = m.datos, cosa = (v, n0) => (Array.isArray(v) && ITEMS[v[0]] ? [v[0], entero(v[1], 1, ITEMS[v[0]].pila, 1)] : n0);
    if (e.tipo === 'generador') {
      const criatura = CREATIVO.criaturas().includes(d.criatura) ? d.criatura : e.datos.criatura;
      if (criatura !== e.datos.criatura) this.fauna.quitarDeGenerador(e.id);
      e.datos = { criatura, cuantos: entero(d.cuantos, ...CREATIVO.cuantos, 2), cada: entero(d.cada, ...CREATIVO.cada, 30) };
    } else if (e.tipo === 'cartel') {
      e.datos = { texto: limpiarTexto(d.texto, CREATIVO.texto) };
    } else if (e.tipo === 'guia') {
      e.datos = {
        nombre: limpiarTexto(d.nombre, 20).replace(/\n/g, ' ') || 'Aldeano', texto: limpiarTexto(d.texto, CREATIVO.texto),
        pide: cosa(d.pide, e.datos.pide), premio: cosa(d.premio, e.datos.premio),
      };
    } else return;
    const s = this.state.estructuras.get(e.id);
    if (s) s.texto = textoVisible(e);
    this.datos.guardarEstructura(e);
    client.send('aviso', { texto: 'Guardado' });
  }

  // Aldeano con misión: te cuenta qué necesita y qué te da a cambio (una vez por jugador).
  guiaCerca(client, id) {
    const j = this.state.jugadores.get(client.sessionId), e = this.estructuras.get(id);
    if (!j || !e || e.tipo !== 'guia' || Math.hypot(j.x - (e.tx + 0.5) * TILE, j.y - (e.ty + 0.8) * TILE) > ALCANCE + 40) return null;
    return e;
  }
  alHablarGuia(client, m) {
    const p = this.privado.get(client.sessionId), e = this.guiaCerca(client, m?.id);
    if (!p || !e) return;
    client.send('guia', { id: e.id, ...e.datos, hecha: p.saqueados.has(e.id), creativo: !!p.creativo });
  }
  alEntregarGuia(client, m) {
    const p = this.privado.get(client.sessionId), e = this.guiaCerca(client, m?.id);
    if (!p || !e) return;
    if (p.saqueados.has(e.id)) return client.send('aviso', { texto: 'Ya cumpliste esta misión' });
    const [pide, n] = e.datos.pide, [premio, r] = e.datos.premio;
    if (this.contar(p.inv, pide) < n) return client.send('aviso', { texto: `Te faltan ${ITEMS[pide].nombre.toLowerCase()}` });
    this.quitar(p.inv, pide, n);
    const sobra = this.agregar(p.inv, premio, r);
    if (sobra) { const j = this.state.jugadores.get(client.sessionId); this.soltar(premio, sobra, j.x, j.y + 8); }
    if (!p.creativo) p.saqueados.add(e.id);   // quien la arma la puede probar las veces que quiera
    this.enviarInventario(client);
    client.send('guiaHecha', { id: e.id, item: premio, n: r });
    this.guardarJugador(client.sessionId);
  }

  // Cofre de premio: cada quien se lleva una copia de lo que tiene (una vez).
  tomarPremio(client, j, p, e) {
    if (Math.hypot(j.x - (e.tx + 0.5) * TILE, j.y - (e.ty + 0.8) * TILE) > ALCANCE + 20) return;
    if (p.saqueados.has(e.id)) return client.send('aviso', { texto: 'Ya tomaste este premio' });
    const cosas = (e.datos.items ?? []).filter(Boolean);
    if (!cosas.length) return client.send('aviso', { texto: 'Este cofre está vacío' });
    for (const c of cosas) {
      if (ITEMS[c.item].usos) {   // herramientas: con sus usos
        const libre = p.inv.findIndex((x) => !x);
        if (libre >= 0) p.inv[libre] = { item: c.item, n: 1, usos: c.usos ?? ITEMS[c.item].usos };
        else this.soltar(c.item, 1, j.x, j.y + 8);
      } else {
        const sobra = this.agregar(p.inv, c.item, c.n);
        if (sobra) this.soltar(c.item, sobra, j.x, j.y + 8);
      }
    }
    p.saqueados.add(e.id);
    this.enviarInventario(client);
    client.send('botin', { id: e.id, items: cosas.map((c) => [c.item, c.n]) });
    this.guardarJugador(client.sessionId);
  }

  // ---------- misión y jefe ----------
  // Avanza los pasos que dependen de lo que traes y avisa al jugador si cambió algo.
  actualizarMision(client, siempre = false) {
    const p = this.privado.get(client.sessionId);
    if (!p) return;
    if (p.mision === 1 && (this.contar(p.inv, 'fragmento') >= 3 || this.contar(p.inv, 'corazon-cristal'))) p.mision = 2;
    if (p.mision === 2 && this.contar(p.inv, 'corazon-cristal')) p.mision = 3;
    const fragmentos = this.contar(p.inv, 'fragmento');
    if (siempre || p.misionVista !== p.mision || p.fragVistos !== fragmentos) {
      const avanzo = p.misionVista !== undefined && p.mision > p.misionVista;
      p.misionVista = p.mision; p.fragVistos = fragmentos;
      client.send('mision', { paso: p.mision, fragmentos, avanzo });
    }
  }

  alInvocar(client) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    const za = j && this.mundo.enAbismo(j.x, j.y);
    const altar = za && this.mundo.capa('abismo', za.i).altar;
    if (!altar || Math.hypot(j.x - altar.x, j.y - altar.y) > 60) return;
    const aviso = (texto) => client.send('aviso', { texto });
    if ([...this.fauna.bichos.values()].some((b) => b.tipo === 'rey-cristal' && b.cueva === 'a' + za.i)) return aviso('El Rey de Cristal ya está aquí');
    if (!this.contar(p.inv, 'corazon-cristal')) return aviso('El altar pide un Corazón de cristal');
    this.quitar(p.inv, 'corazon-cristal', 1);
    this.fauna.crear('rey-cristal', altar.x, altar.y + 80, 'a' + za.i);
    if (p.mision <= 3) p.mision = 4;
    this.enviarInventario(client);
    this.broadcast('invocado', { quien: client.sessionId, x: altar.x, y: altar.y });
  }

  // Todos los que estaban cerca cuentan como que lo derrotaron.
  // Un jefe de fortaleza cayó: todos se enteran y su tesoro se abre.
  alVencerJefe(b, sid) {
    const quien = this.state.jugadores.get(sid)?.nombre ?? 'Alguien';
    this.broadcast('jefeVencido', { tipo: b.tipo, quien, x: b.x, y: b.y });
    // la misión cuenta para quien lo venció y para quien peleaba cerca
    const m = MISIONES.find((q) => q.jefe === b.tipo);
    if (m) this.state.jugadores.forEach((o, osid) => { if (osid === sid || Math.hypot(o.x - b.x, o.y - b.y) < 30 * TILE) this.cumplir(osid, m.id); });
  }

  // ---------- misiones de los mundos infinitos ----------
  cumplir(sid, id) {
    const p = this.privado.get(sid), j = this.state.jugadores.get(sid), m = MISIONES.find((q) => q.id === id);
    if (!p || !j || !m || p.creativo || p.misiones.has(id)) return;
    p.misiones.add(id);
    for (const [item, n] of m.premio) {
      const sobra = this.agregar(p.inv, item, n);
      if (sobra) this.soltar(item, sobra, j.x, j.y + 8);
    }
    const c = this.clients.getById(sid);
    if (c) { this.enviarInventario(c); c.send('misiones', { hechas: [...p.misiones], nueva: id }); }
    this.guardarJugador(sid);
    // la última: todos los jefes
    if (MISIONES.filter((q) => q.tipo === 'jefe').every((q) => p.misiones.has(q.id))) this.cumplir(sid, 'leyenda');
  }

  // Llegar a un sitio (aldea, puerto…) cumple su misión. Se revisa junto con las regiones.
  revisarVisitas() {
    const visitas = MISIONES.filter((q) => q.tipo === 'visitar'), biomas = MISIONES.filter((q) => q.tipo === 'bioma');
    this.state.jugadores.forEach((j, sid) => {
      const p = this.privado.get(sid);
      if (!p || p.creativo) return;
      if (this.mundo.biomas && !j.barca && this.mundo.enMapa(j.x, j.y)) {   // entrar a la selva, al bosque encantado o a las montañas
        const b = this.mundo.bioma(Math.floor(j.x / TILE), Math.floor(j.y / TILE)), m = biomas.find((q) => q.bioma === b);
        if (m && !p.misiones.has(m.id)) this.cumplir(sid, m.id);
      }
      for (const s of this.sitios) {
        const m = visitas.find((q) => q.sitio === s.tipo || (q.sitio === 'aldea' && SITIOS[s.tipo]?.trueques));   // cualquier pueblo con aldeanos cuenta
        if (m && !p.misiones.has(m.id) && Math.hypot(s.x - j.x, s.y - j.y) < s.radio * TILE) this.cumplir(sid, m.id);
      }
    });
  }

  alDerrotarJefe(b) {
    this.state.jugadores.forEach((o, sid) => {
      const p = this.privado.get(sid), c = this.clients.getById(sid);
      if (!p || !c || Math.hypot(o.x - b.x, o.y - b.y) > 30 * TILE) return;
      if (p.mision <= 4) p.mision = 5;
      this.actualizarMision(c, true);
      this.guardarJugador(sid);
    });
    this.broadcast('jefeDerrotado', { id: b.id });
  }

  // ---------- barca y buceo ----------
  // Un punto cerca (primero hacia donde miras) que cumpla con ok().
  puntoCercano(j, ok) {
    for (const r of [22, 32, 42, 52]) {
      for (let k = 0; k < 16; k++) {
        const ang = (k / 16) * Math.PI * 2 + (j.dir > 0 ? 0 : Math.PI);
        const a = k % 2 ? ang : ang;   // recorre el círculo empezando al frente
        const x = j.x + Math.cos(a) * r, y = j.y + Math.sin(a) * r * 0.9;
        if (ok(x, y)) return { x, y };
      }
    }
    return null;
  }

  // Subirse (con barca en el inventario, junto al agua) o bajarse (junto a tierra).
  alNavegar(client) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    if (!j || !p || this.mundo.enInterior(j.x, j.y) || this.mundo.enCueva(j.x, j.y) || this.mundo.bajoElAgua(j.x, j.y)) return;
    const aviso = (texto) => client.send('aviso', { texto });
    if (!j.barca) {
      if (this.contar(p.inv, 'barca') < 1) return aviso('Necesitas una barca (en Craftear)');
      const pt = this.puntoCercano(j, (x, y) => this.mundo.posicionAgua(x, y));
      if (!pt) return aviso('Acércate a la orilla para subirte');
      j.barca = true;
      p.pesca = null;
      return this.teletransportar(client, pt.x, pt.y);
    }
    const pt = this.puntoCercano(j, (x, y) => this.mundo.posicionLibre(x, y, this.state.agotados, this.bloqueadas));
    if (!pt) return aviso('Acércate a la orilla para bajar');
    j.barca = false;
    p.pesca = null;
    this.teletransportar(client, pt.x, pt.y);
  }

  // Bucear: en barca, sobre una mancha de agua honda, con escafandra.
  alBucear(client, m) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    const b = this.mundo.entradaBuceo(m?.i);
    if (!j || !p || !b || !j.barca || Math.hypot(j.x - b.x, j.y - b.y) > 56) return;
    if (this.contar(p.inv, 'escafandra') < 1) return client.send('aviso', { texto: 'Necesitas una escafandra para bucear (en Craftear)' });
    j.barca = false;
    p.pesca = null;
    const pm = this.mundo.puertaMar(b.i);
    this.teletransportar(client, pm.x, pm.y - 40);
  }

  // ---------- pesca ----------
  puntoDeAgua(j) {
    if (this.mundo.enInterior(j.x, j.y) || this.mundo.enCueva(j.x, j.y)) return null;
    const tx0 = Math.floor(j.x / TILE), ty0 = Math.floor(j.y / TILE);
    let mejor = null, md = Infinity;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        if (!this.mundo.esAgua(this.mundo.tile(tx0 + dx, ty0 + dy))) continue;
        const x = (tx0 + dx + 0.5) * TILE, y = (ty0 + dy + 0.5) * TILE;
        let d = Math.hypot(x - j.x, y - j.y);
        if (d > 3.2 * TILE) continue;
        if (Math.sign(x - j.x) === j.dir) d -= 20;   // mejor hacia donde miras
        if (d < md) { md = d; mejor = { x, y, agua: this.mundo.esMar(tx0 + dx, ty0 + dy) ? 'salada' : 'dulce' }; }
      }
    }
    return mejor;
  }

  // Primero lanza; cuando el pez pica hay que jalar a tiempo.
  alPescar(client) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    if (!j || !p) return;
    const ahora = Date.now();
    if (p.pesca) {
      const pe = p.pesca;
      p.pesca = null;
      if (ahora < pe.pica) return client.send('pesca', { estado: 'pronto' });
      if (ahora > pe.pica + PESCA.ventana) return client.send('pesca', { estado: 'escapo' });
      if (!this.herramientaEnMano(client, p, 'pesca')) return client.send('pesca', { estado: 'escapo' });
      const item = pe.agua === 'dulce' ? 'pez' : 'pez-mar';
      const sobra = this.agregar(p.inv, item, 1);
      if (sobra) this.soltar(item, 1, j.x, j.y + 6);
      this.enviarInventario(client);
      return client.send('pesca', { estado: 'atrapado', item });
    }
    const enMano = p.equipado >= 0 ? p.inv[p.equipado] : null;
    if (!enMano || ITEMS[enMano.item].herramienta !== 'pesca' || ahora - (p.ultimaPesca ?? 0) < 600) return;
    p.ultimaPesca = ahora;
    const punto = this.puntoDeAgua(j);
    if (!punto) return client.send('aviso', { texto: 'Acércate al agua para pescar' });
    const pica = PESCA.min + Math.random() * (PESCA.max - PESCA.min);
    p.pesca = { pica: ahora + pica, agua: punto.agua, x: j.x, y: j.y };
    j.dir = punto.x >= j.x ? 1 : -1;
    client.send('pesca', { estado: 'lanzado', x: punto.x, y: punto.y, pica });
    this.broadcast('ataco', { quien: client.sessionId }, { except: client });
  }

  teletransportar(client, x, y) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    if (!j || !p) return;
    j.x = x; j.y = y; j.mov = false;
    p.presupuesto = VELOCIDAD * 0.5;
    p.cofre = null;
    client.send('corregir', { x, y, teleport: true });
  }

  alColocar(client, m) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    if (!j || !p || !m || !Number.isInteger(m.casilla) || !Number.isInteger(m.tx) || !Number.isInteger(m.ty)) return;
    const c = p.inv[m.casilla];
    const tipo = c && ITEMS[c.item].coloca;
    if (!tipo) return;
    const ed = ESTRUCTURAS[tipo];
    const aviso = (texto) => client.send('aviso', { texto });
    if (ITEMS[c.item].creativo && !p.creativo) return aviso('Eso solo se usa en el modo creativo');
    if (j.barca) return aviso('Baja de la barca para construir');
    const cx = (m.tx + ed.ancho / 2) * TILE, cy = (m.ty + ed.alto / 2) * TILE;
    if (Math.hypot(cx - j.x, cy - j.y) > 4 * TILE) return aviso('Acércate más a donde quieres construir');
    if (!this.mundo.sePuedeConstruir(tipo, m.tx, m.ty, this.ocupado)) return aviso('Aquí no se puede construir');
    const x0 = m.tx * TILE, y0 = m.ty * TILE, x1 = x0 + ed.ancho * TILE, y1 = y0 + ed.alto * TILE;
    let estorba = false;
    if (!ed.pasable) this.state.jugadores.forEach((o) => {
      if (o.x + RADIO_JUGADOR > x0 && o.x - RADIO_JUGADOR < x1 && o.y + RADIO_JUGADOR > y0 && o.y - RADIO_JUGADOR < y1) estorba = true;
    });
    if (estorba) return aviso('Hay alguien parado ahí');
    if (casillasDe(tipo, m.tx, m.ty).some(([x, y]) => this.plantas.has(x + ',' + y))) return aviso('Ahí hay algo sembrado');
    const dentro = this.mundo.enInterior(cx, cy);
    if (dentro) {
      const casa = [...this.estructuras.values()].find((e) => ESTRUCTURAS[e.tipo].casa && e.lugar === dentro.lugar);
      if (!casa || (casa.duenoId !== p.id && !p.creativo)) return aviso('Solo puedes poner cosas dentro de tu casa');
    }
    if (ed.maximoPorJugador && !p.creativo) {
      const tiene = [...this.estructuras.values()].filter((e) => e.tipo === tipo && e.duenoId === p.id).length;
      if (tiene >= ed.maximoPorJugador) return aviso('Por ahora solo puedes tener una casa');
    }
    if (!p.creativo) {   // en creativo no se gasta
      c.n -= 1;
      if (c.n <= 0) p.inv[m.casilla] = null;
      this.enviarInventario(client);
    }
    const e = {
      id: randomUUID().slice(0, 12), tipo, tx: m.tx, ty: m.ty, duenoId: p.id, duenoNombre: j.nombre,
      lugar: tipo === 'casa' ? this.siguienteLugar++ : -1,
      datos: tipo === 'cofre' || tipo === 'cofre-premio' ? { items: Array(ed.casillas).fill(null) } : tipo === 'horno' ? { cola: [], listos: {}, fuego: 0 }
        : tipo === 'generador' ? { criatura: 'zombi', cuantos: 2, cada: 30 }
        : tipo === 'guia' ? { nombre: 'Aldeano', texto: '¿Me ayudas? Tráeme esto y te doy un premio.', pide: ['madera', 10], premio: ['pan', 3] } : {},
    };
    this.agregarEstructura(e);
    this.datos.guardarEstructura(e);
    client.send('colocado', { tipo });
  }

  alEntrar(client, m) {
    const j = this.state.jugadores.get(client.sessionId);
    if (m?.bajar) {   // escaleras: de la cueva a las Profundidades y de ahí al Abismo
      const cv = j && this.mundo.enCueva(j.x, j.y), zp = j && !cv && this.mundo.enProfundo(j.x, j.y);
      const b = cv ? this.mundo.cueva(cv.i).bajada : zp ? this.mundo.capa('profundo', zp.i).bajada : null;
      if (!b || Math.hypot(j.x - b.x, j.y - b.y) > 48) return;
      const pc = puertaCapa(cv ? this.mundo.origenProfundo(cv.i) : this.mundo.origenAbismo(zp.i));
      const p = this.privado.get(client.sessionId);
      if (cv && p.mision === 0) p.mision = 1;
      this.teletransportar(client, pc.x, pc.y - 40);
      return this.actualizarMision(client);
    }
    if (Number.isInteger(m?.barco)) {   // al barco hundido, desde el fondo marino
      const zm = j && this.mundo.enMar(j.x, j.y);
      const nf = zm && zm.i === m.barco && this.mundo.fondo(zm.i).naufragio;
      if (!nf || Math.hypot(j.x - nf.puerta.x, j.y - nf.puerta.y) > 60) return;
      const pb = this.mundo.puertaBarco(zm.i);
      return this.teletransportar(client, pb.x, pb.y - 38);
    }
    if (Number.isInteger(m?.cueva)) {
      const c = this.mundo.entradaCueva(m.cueva);
      if (!j || !c || Math.hypot(j.x - c.puerta.x, j.y - c.puerta.y) > 60) return;
      const pc = this.mundo.puertaCueva(c.i);
      return this.teletransportar(client, pc.x, pc.y - 40);
    }
    const e = this.estructuras.get(m?.id);
    if (!j || !e || !ESTRUCTURAS[e.tipo].casa) return;
    const puerta = puertaCasa(e.tx, e.ty);
    if (Math.hypot(j.x - puerta.x, j.y - puerta.y) > 60) return;
    const pi = this.mundo.puertaInterior(e.lugar);
    this.teletransportar(client, pi.x, pi.y - 38);   // un paso adentro, para no salir sin querer
  }

  alSalir(client) {
    const j = this.state.jugadores.get(client.sessionId);
    const zp = j && this.mundo.enProfundo(j.x, j.y), za = j && !zp && this.mundo.enAbismo(j.x, j.y);
    if (zp || za) {   // subir la escalera: a la cueva o a las Profundidades, junto a la escalera de bajada
      const pc = puertaCapa(zp ? this.mundo.origenProfundo(zp.i) : this.mundo.origenAbismo(za.i));
      if (Math.hypot(j.x - pc.x, j.y - pc.y) > 60) return;
      const b = zp ? this.mundo.cueva(zp.i).bajada : this.mundo.capa('profundo', za.i).bajada;
      return this.teletransportar(client, b.x, b.y + 30);
    }
    const zb = j && this.mundo.enBarco(j.x, j.y);
    if (zb) {   // del barco hundido al fondo marino
      const pb = this.mundo.puertaBarco(zb.i);
      if (Math.hypot(j.x - pb.x, j.y - pb.y) > 60) return;
      const nf = this.mundo.fondo(zb.i).naufragio;
      return this.teletransportar(client, nf.puerta.x, nf.puerta.y + 18);
    }
    const zm = j && this.mundo.enMar(j.x, j.y);
    if (zm) {   // subir a la superficie, a la barca
      const pm = this.mundo.puertaMar(zm.i);
      if (Math.hypot(j.x - pm.x, j.y - pm.y) > 60) return;
      const b = this.mundo.entradaBuceo(zm.i);
      if (!b) { const s = this.puntoDeAparicion(); return this.teletransportar(client, s.x, s.y); }
      j.barca = true;
      return this.teletransportar(client, b.x, b.y);
    }
    const cv = j && this.mundo.enCueva(j.x, j.y);
    if (cv) {
      const pc = this.mundo.puertaCueva(cv.i);
      if (Math.hypot(j.x - pc.x, j.y - pc.y) > 60) return;
      const c = this.mundo.entradaCueva(cv.i);
      if (!c) { const s = this.puntoDeAparicion(); return this.teletransportar(client, s.x, s.y); }
      return this.teletransportar(client, c.puerta.x, c.puerta.y + 16);
    }
    const d = j && this.mundo.enInterior(j.x, j.y);
    if (!d) return;
    const pi = this.mundo.puertaInterior(d.lugar);
    if (Math.hypot(j.x - pi.x, j.y - pi.y) > 60) return;
    const casa = [...this.estructuras.values()].find((e) => ESTRUCTURAS[e.tipo].casa && e.lugar === d.lugar);
    if (!casa) { const s = this.puntoDeAparicion(); return this.teletransportar(client, s.x, s.y); }
    const puerta = puertaCasa(casa.tx, casa.ty);
    this.teletransportar(client, puerta.x, puerta.y + 16);
  }

  centroCofre(e) { return { x: e.tx * TILE + TILE / 2, y: e.ty * TILE + TILE * 0.8 }; }

  // ---------- excavar ----------
  alExcavar(client) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    if (!j || !p) return;
    const ahora = Date.now();
    if (ahora - p.ultimoGolpe < ESPERA_GOLPE) return;
    const tx = Math.floor(j.x / TILE), ty = Math.floor(j.y / TILE);
    if (j.barca || !this.mundo.excavable(tx, ty, this.ocupado) || this.plantas.has(tx + ',' + ty)) return;
    p.ultimoGolpe = ahora;
    const t = this.mundo.tile(tx, ty), def = EXCAVAR[t];
    // con la pala en la mano se saca más y más rápido
    const enMano = p.equipado >= 0 ? p.inv[p.equipado] : null;
    const herr = enMano && ITEMS[enMano.item].herramienta === 'suelo' ? enMano : null;
    const hdef = herr ? ITEMS[herr.item] : null;
    if (herr) {
      herr.usos -= 1;
      if (herr.usos <= 0) { p.inv[p.equipado] = null; client.send('roto', { item: herr.item }); }
      this.enviarInventario(client);
    }
    const llave = tx + ',' + ty;
    let g = this.golpesSuelo.get(llave);
    if (!g || g.tipo !== t) g = { vida: def.vida, tipo: t };
    g.vida -= hdef?.dano ?? 1;
    g.t = ahora;
    this.broadcast('excavado', { tx, ty, vida: Math.max(0, g.vida), max: def.vida, quien: client.sessionId });
    if (g.vida > 0) { this.golpesSuelo.set(llave, g); return; }
    this.golpesSuelo.delete(llave);
    const cx = (tx + 0.5) * TILE, cy = (ty + 0.5) * TILE;
    const [item, min, max] = def.suelta;
    const total = min + Math.floor(Math.random() * (max - min + 1)) + (hdef?.extra ?? 0);
    for (let i = 0; i < total; i++) this.soltarCerca(item, cx, cy);
    for (const [mineral, prob] of def.extra ?? []) if (Math.random() < prob) this.soltarCerca(mineral, cx, cy);
    // la casilla se vuelve del tipo que más abunde alrededor
    const nuevo = this.mundo.vecinoMasComun(tx, ty);
    this.mundo.cambiarSuelo(tx, ty, nuevo);
    this.state.suelo.set(llave, nuevo);
    this.datos.guardarSuelo(tx, ty, nuevo);
    this.broadcast('suelo', { tx, ty, t: nuevo });
  }

  // ---------- horno ----------
  // Lo que ya terminó pasa a "listos"; el cliente recibe cuánto le falta a cada cosa.
  estadoHorno(e) {
    const d = e.datos, ahora = Date.now();
    let cambio = false;
    while (d.cola.length && d.cola[0].fin <= ahora) {
      const r = HORNO[d.cola.shift().receta];
      if (r) d.listos[r.da] = (d.listos[r.da] ?? 0) + r.n;
      cambio = true;
    }
    if (cambio) this.datos.guardarEstructura(e);
    return { id: e.id, cola: d.cola.map((c) => ({ receta: c.receta, falta: Math.max(0, c.fin - ahora) })), listos: d.listos, fuego: d.fuego };
  }

  hornoCerca(client, id) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    const e = p && this.estructuras.get(id ?? p.horno);
    if (!j || !e || e.tipo !== 'horno') return null;
    const c = this.centroCofre(e);
    if (Math.hypot(j.x - c.x, j.y - c.y) > ALCANCE + 40) return null;
    return { j, p, e };
  }

  alAbrirHorno(client, m) {
    const h = this.hornoCerca(client, m?.id);
    if (!h) return;
    if (!this.compartir && h.e.duenoId !== h.p.id) return client.send('aviso', { texto: `Este horno es de ${h.e.duenoNombre}` });
    h.p.horno = h.e.id;
    client.send('horno', this.estadoHorno(h.e));
  }

  alHornear(client, m) {
    const h = this.hornoCerca(client);
    const r = HORNO[m?.receta];
    if (!h || h.p.horno !== h.e.id || !r) return;
    const { p, e } = h, d = e.datos;
    const aviso = (texto) => client.send('aviso', { texto });
    if (d.cola.length >= COLA_HORNO) return aviso('El horno está lleno: espera a que termine algo');
    for (const [item, n] of Object.entries(r.pide)) if (this.contar(p.inv, item) < n) return aviso(`Te falta ${ITEMS[item].nombre.toLowerCase()}`);
    if (d.fuego <= 0) {   // prende el fuego con carbón (rinde 2) o madera (rinde 1)
      const lena = Object.keys(COMBUSTIBLE).find((it) => this.contar(p.inv, it) >= 1 + (r.pide[it] ?? 0));
      if (!lena) return aviso('Necesitas madera o carbón para el fuego');
      this.quitar(p.inv, lena, 1);
      d.fuego += COMBUSTIBLE[lena];
    }
    for (const [item, n] of Object.entries(r.pide)) this.quitar(p.inv, item, n);
    d.fuego -= 1;
    const inicio = Math.max(Date.now(), d.cola.at(-1)?.fin ?? 0);
    d.cola.push({ receta: m.receta, fin: inicio + r.segundos * 1000 });
    this.datos.guardarEstructura(e);
    this.enviarInventario(client);
    client.send('horno', this.estadoHorno(e));
  }

  alSacarHorno(client) {
    const h = this.hornoCerca(client);
    if (!h || h.p.horno !== h.e.id) return;
    this.estadoHorno(h.e);
    const d = h.e.datos;
    let lleno = false;
    for (const [item, n] of Object.entries(d.listos)) {
      const sobra = this.agregar(h.p.inv, item, n);
      if (sobra) { d.listos[item] = sobra; lleno = true; } else delete d.listos[item];
    }
    this.datos.guardarEstructura(h.e);
    this.enviarInventario(client);
    if (lleno) client.send('aviso', { texto: 'No te cabe todo' });
    client.send('horno', this.estadoHorno(h.e));
  }

  // ---------- cuevas ----------
  // Cofres olvidados: cada jugador vacía cada uno una sola vez; el botín sale al azar.
  alAbrirOlvidado(client, m) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    if (!j || !p || typeof m?.id !== 'string') return;
    const cv = this.mundo.enCueva(j.x, j.y), zb = !cv && this.mundo.enBarco(j.x, j.y), zp = !cv && !zb && this.mundo.enProfundo(j.x, j.y);
    const lista = cv ? this.mundo.cueva(cv.i).cofres : zb ? this.mundo.barco(zb.i).cofres : zp ? this.mundo.capa('profundo', zp.i).cofres : [];
    const e = this.estructuras.get(m.id);
    if (e?.tipo === 'cofre-premio') return this.tomarPremio(client, j, p, e);
    const delPueblo = e && ESTRUCTURAS[e.tipo].tesoro ? { id: e.id, x: (e.tx + 0.5) * TILE, y: (e.ty + 0.8) * TILE } : null;
    const cofre = delPueblo ?? lista.find((c) => c.id === m.id);
    if (!cofre || Math.hypot(j.x - cofre.x, j.y - cofre.y) > ALCANCE + 20) return;
    const deFortaleza = delPueblo && FORTALEZAS.botin[e.datos?.botin];
    if (deFortaleza) {   // el tesoro de una fortaleza se abre cuando ya no está su jefe
      const jefe = [...this.fauna.bichos.values()].find((b) => CRIATURAS[b.tipo].jefe && b.sitio && Math.hypot(b.x - cofre.x, b.y - cofre.y) < 30 * TILE
        && this.sitios.find((q) => q.id === b.sitio)?.tipo === e.datos.botin);
      if (jefe) return client.send('aviso', { texto: `${CRIATURAS[jefe.tipo].nombre} protege este tesoro` });
    }
    const mazmorra = !delPueblo && cv && this.mundo.cueva(cv.i).mazmorra;
    const botin = deFortaleza ? deFortaleza : delPueblo ? (e.datos?.botin === 'ruinas' ? RUINAS.botin : PUEBLO.botin) : mazmorra ? MAZMORRA.botin
      : zb ? BARCOS.botin : zp ? [...CUEVAS.botin, ['oro', 1, 3, 0.7], ['lingote-oro', 1, 1, 0.3]] : CUEVAS.botin;
    const tirar = () => botin.filter(([, , , prob]) => Math.random() < prob).map(([item, min, max]) => [item, min + Math.floor(Math.random() * (max - min + 1))]);
    if (this.compartir) {
      // botín compartido: el cofre se llena una sola vez y todos sacan (y guardan) de ahí, como un cofre normal
      let guardado = delPueblo ? e.datos.items : this.botines.get(cofre.id)?.items;
      if (!guardado) {
        guardado = Array(ESTRUCTURAS.cofre.casillas).fill(null);
        for (const [item, n] of tirar()) this.agregar(guardado, item, n);
        if (delPueblo) { e.datos.items = guardado; this.datos.guardarEstructura(e); }
        else { const b = { x: cofre.x, y: cofre.y, items: guardado }; this.botines.set(cofre.id, b); this.datos.guardarBotin(cofre.id, b); }
      }
      p.cofre = cofre.id;
      client.send('cofre', { id: cofre.id, items: guardado, botin: true });
      if (mazmorra) this.cumplir(client.sessionId, 'mazmorra');
      return;
    }
    if (p.saqueados.has(cofre.id)) return client.send('aviso', { texto: 'Ya vaciaste este cofre' });
    const items = tirar();
    for (const [item, n] of items) {
      const sobra = this.agregar(p.inv, item, n);
      if (sobra) this.soltar(item, sobra, j.x, j.y + 8);
    }
    p.saqueados.add(cofre.id);
    this.enviarInventario(client);
    client.send('botin', { id: cofre.id, items });
    if (mazmorra) this.cumplir(client.sessionId, 'mazmorra');
    this.guardarJugador(client.sessionId);
  }

  alAbrirCofre(client, m) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    const e = this.estructuras.get(m?.id);
    if (!j || !p || !e || (e.tipo !== 'cofre' && !(e.tipo === 'cofre-premio' && p.creativo))) return;
    const c = this.centroCofre(e);
    if (Math.hypot(j.x - c.x, j.y - c.y) > ALCANCE + 20) return;
    if (!this.compartir && e.duenoId !== p.id && e.tipo === 'cofre') return client.send('aviso', { texto: `Este cofre es de ${e.duenoNombre}` });
    p.cofre = e.id;
    client.send('cofre', { id: e.id, items: e.datos.items });
    if (e.tipo === 'cofre-premio') client.send('aviso', { texto: 'Lo que pongas aquí se lo lleva cada jugador (una copia, una vez)' });
  }

  // Pasa una pila completa entre el inventario y el cofre abierto.
  alMoverCofre(client, m, guardarEnCofre) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    if (!j || !p || !Number.isInteger(m?.casilla)) return;
    // el cofre abierto: uno puesto (o el tesoro de un pueblo) o uno de botín de cueva o barco
    const e = this.estructuras.get(p.cofre), b = !e && this.botines.get(p.cofre);
    const caja = e?.datos?.items ?? b?.items;
    if (!caja) return;
    const c0 = e ? this.centroCofre(e) : b;
    if (Math.hypot(j.x - c0.x, j.y - c0.y) > ALCANCE + 40) { p.cofre = null; return client.send('cofreCerrado'); }
    const desde = guardarEnCofre ? p.inv : caja, hacia = guardarEnCofre ? caja : p.inv;
    const c = desde[m.casilla];
    if (!c) return;
    if (guardarEnCofre && m.casilla === p.equipado) p.equipado = -1;
    if (ITEMS[c.item].usos) {   // herramientas: se mueven tal cual, con sus usos
      const libre = hacia.findIndex((x) => !x);
      if (libre < 0) return client.send('aviso', { texto: 'No hay espacio' });
      hacia[libre] = c; desde[m.casilla] = null;
    } else {
      const sobra = this.agregar(hacia, c.item, c.n);
      if (sobra === c.n) return client.send('aviso', { texto: 'No hay espacio' });
      if (sobra) c.n = sobra; else desde[m.casilla] = null;
    }
    if (e) this.datos.guardarEstructura(e); else this.datos.guardarBotin(p.cofre, b);
    this.enviarInventario(client);
    for (const c of this.clients) if (this.privado.get(c.sessionId)?.cofre === p.cofre) c.send('cofre', { id: p.cofre, items: caja });   // quien lo tenga abierto ve lo mismo
  }

  tick(dt) {
    const seg = dt / 1000;
    const ahora = Date.now();
    const hora = this.horaFija ?? horaDelJuego(ahora);
    if (this.state.hora !== hora) this.state.hora = hora;
    this.fauna.tick(seg, ahora);
    if (ahora >= this.proximoCrecer) { this.proximoCrecer = ahora + 2000; this.crecer(ahora); }
    if (ahora >= this.proximaRegion) { this.proximaRegion = ahora + 2000; this.revisarRegiones(); }

    // reaparecen los recursos
    for (const [id, cuando] of this.reaparecen) {
      if (ahora < cuando) continue;
      const [tx, ty] = id.split(',').map(Number);
      const rec = this.mundo.recurso(tx, ty);
      let libre = true;   // no reaparecer encima de alguien
      this.state.jugadores.forEach((j) => { if (Math.hypot(j.x - rec.x, j.y - rec.y) < rec.radio + 14) libre = false; });
      if (!libre) continue;
      this.reaparecen.delete(id);
      this.state.agotados.delete(id);
    }

    if (ahora - (this.limpiezaSuelo ?? 0) > 10000) {   // los golpes a medias en el piso se olvidan
      this.limpiezaSuelo = ahora;
      for (const [k, g] of this.golpesSuelo) if (ahora - g.t > 60000) this.golpesSuelo.delete(k);
    }

    for (const [id, cuando] of this.caducan) {
      if (ahora >= cuando) { this.caducan.delete(id); this.state.drops.delete(id); }
    }

    this.state.jugadores.forEach((j, sid) => {
      const p = this.privado.get(sid);
      if (!p || p.ausente) return;   // sin conexión: no le baja nada mientras vuelve
      const vel = j.barca ? VELOCIDAD_BARCA : VELOCIDAD;
      p.presupuesto = Math.min(vel * 0.5, p.presupuesto + vel * seg * 1.25);
      // oxígeno: bajo el agua se gasta; sin aire, te ahogas
      if (this.mundo.bajoElAgua(j.x, j.y)) {
        p.oxigeno = Math.max(0, p.oxigeno - STATS.bajaOxigeno * seg);
        if (p.oxigeno <= 0) p.vida -= STATS.danoAhogo * seg;
      } else {
        p.oxigeno = Math.min(STATS.max, p.oxigeno + STATS.subeOxigeno * seg);
      }
      const ox = Math.ceil(p.oxigeno);
      if (j.oxigeno !== ox) j.oxigeno = ox;
      if (p.horno) {
        const e = this.estructuras.get(p.horno);
        const c = e && this.centroCofre(e);
        if (!c || Math.hypot(j.x - c.x, j.y - c.y) > ALCANCE + 40) { p.horno = null; this.clients.getById(sid)?.send('hornoCerrado'); }
      }
      if (p.cofre) {   // un cofre puesto, el tesoro de un pueblo o uno de botín de cueva o barco
        const e = this.estructuras.get(p.cofre);
        const c = e ? this.centroCofre(e) : this.botines.get(p.cofre);
        if (!c || Math.hypot(j.x - c.x, j.y - c.y) > ALCANCE + 40) { p.cofre = null; this.clients.getById(sid)?.send('cofreCerrado'); }
      }

      // recoger lo que está en el suelo
      const cambios = [];
      this.state.drops.forEach((d, id) => {
        if (Math.hypot(d.x - j.x, d.y - j.y) > ALCANCE_RECOGER) return;
        const sobra = this.agregar(p.inv, d.item, d.n);
        if (sobra === d.n) return;
        cambios.push([d.item, d.n - sobra]);
        if (sobra) d.n = sobra; else { this.state.drops.delete(id); this.caducan.delete(id); }
      });
      if (cambios.length) {
        const client = this.clients.getById(sid);
        if (client) this.enviarInventario(client);
        for (const [item, n] of cambios) client?.send('recogido', { item, n });
      }

      // stats (en creativo siempre llenos)
      if (p.creativo) { p.vida = p.comida = p.agua = p.oxigeno = STATS.max; p.veneno = null; j.oxigeno = STATS.max; }
      p.comida = Math.max(0, p.comida - (p.creativo ? 0 : STATS.bajaComida * seg));
      p.agua = Math.max(0, p.agua - (p.creativo ? 0 : STATS.bajaAgua * seg));
      const lista = p.creativo ? [] : this.efectosDelLugar(j, p, seg, ahora);
      for (const [tipo, e] of Object.entries(p.pociones ?? {})) {   // pociones que duran
        if (e.hasta <= ahora) { delete p.pociones[tipo]; continue; }
        if (tipo === 'regeneracion') p.vida = Math.min(STATS.max, p.vida + e.porSeg * seg);
        lista.push(tipo);
      }
      const efectos = lista.join(',');
      if (efectos !== (p.efectos ?? '')) { p.efectos = efectos; this.clients.getById(sid)?.send('efectos', { lista: efectos ? efectos.split(',') : [] }); }
      if (p.comida <= 0 || p.agua <= 0) p.vida -= STATS.danoHambre * seg;
      else if (p.comida > 60 && p.agua > 60) p.vida = Math.min(STATS.max, p.vida + STATS.regenera * seg);
      if (p.pesca && ahora > p.pesca.pica + PESCA.ventana + 200) {   // no jalaste a tiempo
        p.pesca = null;
        this.clients.getById(sid)?.send('pesca', { estado: 'escapo' });
      }
      if (p.vida <= 0) {
        const s = this.puntoDeReaparicion(p);
        j.x = s.x; j.y = s.y;
        p.vida = STATS.max; p.comida = 80; p.agua = 80;
        p.pesca = null; p.oxigeno = STATS.max; j.barca = false;
        this.clients.getById(sid)?.send('desmayo', { x: j.x, y: j.y, cama: !!s.cama });
      }
      j.vida = Math.ceil(p.vida); j.comida = Math.ceil(p.comida); j.agua = Math.ceil(p.agua);
    });
  }
}

