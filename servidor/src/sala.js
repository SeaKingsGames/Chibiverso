// Una sala = un mundo. El servidor decide todo lo importante:
// qué se puede golpear, qué cae, quién lo recoge y cómo van los stats.
import { Room } from 'colyseus';
import { randomUUID } from 'node:crypto';
import { EstadoMundo, Jugador, Drop, Estructura } from './estado.js';
import { Fauna } from './criaturas.js';
import { crearMundo, casillasDe, puertaCasa, puertaInterior, enInterior } from '../../compartido/mundo.js';
import { nuevaIdentidad, verificar, cargar, guardar, cargarEstructuras, guardarEstructura } from './guardado.js';
import {
  TILE, VELOCIDAD, ALCANCE, ALCANCE_RECOGER, ESPERA_GOLPE, CASILLAS_INVENTARIO,
  CLASES, ITEMS, RECURSOS, RECETAS, STATS, SEMILLA_POR_DEFECTO, ESTRUCTURAS, RADIO_JUGADOR,
  VELOCIDAD_PROYECTIL, horaDelJuego,
} from '../../compartido/reglas.js';

const limpiarNombre = (n) => String(n ?? '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 16) || 'Viajero';
const limitar = (v, min, max) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : max);

// Revisa un inventario guardado antes de usarlo.
function inventarioValido(inv) {
  const limpio = Array(CASILLAS_INVENTARIO).fill(null);
  if (!Array.isArray(inv)) return limpio;
  for (let i = 0; i < CASILLAS_INVENTARIO; i++) {
    const c = inv[i];
    const def = c && ITEMS[c.item];
    if (!def || !Number.isInteger(c.n) || c.n <= 0) continue;
    limpio[i] = { item: c.item, n: Math.min(c.n, def.pila) };
    if (def.usos) limpio[i].usos = Number.isInteger(c.usos) && c.usos > 0 ? Math.min(c.usos, def.usos) : def.usos;
  }
  return limpio;
}

export class SalaMundo extends Room {
  maxClients = 30;
  maxMessagesPerSecond = 60;

  onCreate(opciones = {}) {
    const semilla = Number(opciones.semilla) || SEMILLA_POR_DEFECTO;
    this.mundo = crearMundo(semilla);
    this.setState(new EstadoMundo());
    this.state.semilla = semilla;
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
    this.siguienteLugar = 0;
    for (const e of cargarEstructuras()) {
      if (!ESTRUCTURAS[e.tipo]) continue;
      this.agregarEstructura(e);
      if (e.lugar >= this.siguienteLugar) this.siguienteLugar = e.lugar + 1;
    }

    this.setPatchRate(50);
    this.setSimulationInterval((dt) => this.tick(dt), 100);

    this.onMessage('mover', (client, m) => this.alMover(client, m));
    this.onMessage('golpear', (client, m) => this.alGolpear(client, m));
    this.onMessage('atacar', (client, m) => this.alAtacar(client, m));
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
        if (j && m?.tipo) this.fauna.crear(m.tipo, j.x + (m.dx ?? 50), j.y + (m.dy ?? 0));
        if (m?.sinFauna) this.fauna.revisarPoblacion = () => {};
      });
    }
  }

  onJoin(client, opciones = {}) {
    // ¿Ya jugó antes? El token firmado dice quién es.
    let id = verificar(opciones.token);
    if (id && [...this.privado.values()].some((p) => p.id === id)) throw new Error('ya-conectado');
    let token = opciones.token;
    if (!id) ({ id, token } = nuevaIdentidad());
    const g = cargar(id);

    const j = new Jugador();
    j.nombre = limpiarNombre(opciones.nombre);
    j.clase = CLASES[opciones.clase] ? opciones.clase : 'guerrero';
    j.dir = 1; j.mov = false;
    const interiorGuardado = g && Number.isFinite(g.x) ? enInterior(g.x, g.y) : null;
    const interiorExiste = !interiorGuardado || [...this.estructuras.values()].some((e) => e.tipo === 'casa' && e.lugar === interiorGuardado.lugar);
    if (g && Number.isFinite(g.x) && Number.isFinite(g.y) && interiorExiste && this.mundo.posicionLibre(g.x, g.y, this.state.agotados, this.bloqueadas)) {
      j.x = g.x; j.y = g.y;
    } else {
      const s = this.puntoDeAparicion();
      j.x = s.x; j.y = s.y;
    }
    const p = {
      id,
      inv: inventarioValido(g?.inv),
      presupuesto: VELOCIDAD * 0.5,   // px que puede avanzar (anti velocidad)
      ultimoGolpe: 0, ultimoBeber: 0, ultimoAtaque: 0,
      equipado: Number.isInteger(g?.equipado) ? g.equipado : -1,   // casilla de la herramienta en la mano
      vida: limitar(g?.vida, 1, STATS.max), comida: limitar(g?.comida, 0, STATS.max), agua: limitar(g?.agua, 0, STATS.max),
    };
    j.vida = Math.ceil(p.vida); j.comida = Math.ceil(p.comida); j.agua = Math.ceil(p.agua);
    this.state.jugadores.set(client.sessionId, j);
    this.privado.set(client.sessionId, p);
    client.send('identidad', { token, nuevo: !g });
    this.enviarInventario(client);
    if (!g) this.guardarJugador(client.sessionId);
  }

  onLeave(client) {
    this.guardarJugador(client.sessionId);
    this.state.jugadores.delete(client.sessionId);
    this.privado.delete(client.sessionId);
  }

  onDispose() {
    this.guardarTodos();
  }

  guardarJugador(sid) {
    const j = this.state.jugadores.get(sid), p = this.privado.get(sid);
    if (!j || !p) return;
    try {
      guardar(p.id, {
        v: 1, nombre: j.nombre, clase: j.clase, x: j.x, y: j.y,
        vida: Math.max(1, p.vida), comida: p.comida, agua: p.agua, inv: p.inv, equipado: p.equipado,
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
    if (dist <= p.presupuesto + 2 && this.mundo.posicionLibre(m.x, m.y, this.state.agotados, this.bloqueadas)) {
      p.presupuesto -= dist;
      j.x = m.x; j.y = m.y;
    } else if (dist > 0.5) {
      client.send('corregir', { x: j.x, y: j.y });
    }
    if (m.dir === -1 || m.dir === 1) j.dir = m.dir;
    j.mov = !!m.mov;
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

    // sirve la herramienta que traes en la mano, si es para este recurso
    const casilla = p.equipado;
    const enMano = casilla >= 0 ? p.inv[casilla] : null;
    const herr = enMano && ITEMS[enMano.item].herramienta === rec.tipo ? enMano : null;
    const hdef = herr ? ITEMS[herr.item] : null;
    if (herr) {
      herr.usos -= 1;
      if (herr.usos <= 0) { p.inv[casilla] = null; client.send('roto', { item: herr.item }); }
      this.enviarInventario(client);
    }

    const def = RECURSOS[rec.tipo];
    const faltan = Math.max(0, (this.golpes.get(rec.id) ?? def.vida) - (hdef?.dano ?? 1));
    this.broadcast('golpe', { id: rec.id, quien: client.sessionId, vida: faltan, max: def.vida, herramienta: herr?.item ?? null });
    if (faltan > 0) { this.golpes.set(rec.id, faltan); return; }

    this.golpes.delete(rec.id);
    this.state.agotados.set(rec.id, 1);
    this.reaparecen.set(rec.id, ahora + def.reaparece * 1000);
    const [item, min, max] = def.suelta;
    const total = min + Math.floor(Math.random() * (max - min + 1)) + (hdef?.extra ?? 0);
    for (let i = 0; i < total; i++) this.soltarCerca(item, rec.x, rec.y);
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
  alAtacar(client, m) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    if (!j || !p || typeof m?.id !== 'string' || p.vida <= 0) return;
    const b = this.fauna.bichos.get(m.id);
    if (!b || enInterior(j.x, j.y)) return;
    const at = CLASES[j.clase].ataque;
    const ahora = Date.now();
    if (ahora - p.ultimoAtaque < at.espera - 60) return;   // un poco de margen por la red
    const d = Math.hypot(b.x - j.x, b.y - j.y);
    if (d > at.alcance + 24) return;
    p.ultimoAtaque = ahora;
    j.dir = b.x >= j.x ? 1 : -1;
    const sid = client.sessionId;
    if (at.tipo === 'cerca') {
      this.broadcast('ataco', { quien: sid, id: m.id }, { except: client });
      this.fauna.danar(m.id, at.dano, sid);
      return;
    }
    // lo lanzado tarda en llegar; el daño cae donde está la criatura al llegar
    this.broadcast('disparo', { quien: sid, id: m.id, proyectil: at.proyectil }, { except: client });
    const x0 = b.x, y0 = b.y;
    this.clock.setTimeout(() => {
      const blanco = this.fauna.bichos.get(m.id);
      const x = blanco ? blanco.x : x0, y = blanco ? blanco.y : y0;
      if (at.area) for (const id of this.fauna.enCirculo(x, y, at.area)) this.fauna.danar(id, at.dano, sid);
      else if (blanco) this.fauna.danar(m.id, at.dano, sid);
    }, (d / VELOCIDAD_PROYECTIL) * 1000);
  }

  herirJugador(sid, dano, quien) {
    const j = this.state.jugadores.get(sid), p = this.privado.get(sid);
    if (!j || !p || p.vida <= 0) return;
    const real = Math.max(1, Math.round(dano * (CLASES[j.clase].defensa ?? 1)));
    p.vida -= real;
    j.vida = Math.max(0, Math.ceil(p.vida));
    this.broadcast('mordida', { a: sid, id: quien, dano: real });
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

  alBeber(client) {
    const j = this.state.jugadores.get(client.sessionId);
    const p = this.privado.get(client.sessionId);
    if (!j || !p) return;
    const ahora = Date.now();
    if (ahora - p.ultimoBeber < 500 || !this.mundo.aguaCerca(j.x, j.y, ALCANCE)) return;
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
    if (!def.comida) return;
    p.comida = Math.min(STATS.max, p.comida + def.comida);
    p.agua = Math.min(STATS.max, p.agua + (def.agua ?? 0));
    j.comida = Math.round(p.comida); j.agua = Math.round(p.agua);
    c.n -= 1;
    if (c.n <= 0) p.inv[m.casilla] = null;
    this.enviarInventario(client);
  }

  agregar(inv, item, n) {
    const def = ITEMS[item], pila = def.pila;
    for (const c of inv) {
      if (c && c.item === item && c.n < pila) {
        const cabe = Math.min(n, pila - c.n); c.n += cabe; n -= cabe;
        if (!n) return 0;
      }
    }
    for (let i = 0; i < inv.length && n; i++) {
      if (!inv[i]) {
        const cabe = Math.min(n, pila);
        inv[i] = { item, n: cabe };
        if (def.usos) inv[i].usos = def.usos;
        n -= cabe;
      }
    }
    return n; // lo que no cupo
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
    this.state.estructuras.set(e.id, s);
    this.estructuras.set(e.id, e);
    for (const [cx, cy] of casillasDe(e.tipo, e.tx, e.ty)) this.bloqueadas.add(cx + ',' + cy);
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
    const cx = (m.tx + ed.ancho / 2) * TILE, cy = (m.ty + ed.alto / 2) * TILE;
    if (Math.hypot(cx - j.x, cy - j.y) > 4 * TILE) return aviso('Acércate más a donde quieres construir');
    if (!this.mundo.sePuedeConstruir(tipo, m.tx, m.ty, this.bloqueadas)) return aviso('Aquí no se puede construir');
    const x0 = m.tx * TILE, y0 = m.ty * TILE, x1 = x0 + ed.ancho * TILE, y1 = y0 + ed.alto * TILE;
    let estorba = false;
    this.state.jugadores.forEach((o) => {
      if (o.x + RADIO_JUGADOR > x0 && o.x - RADIO_JUGADOR < x1 && o.y + RADIO_JUGADOR > y0 && o.y - RADIO_JUGADOR < y1) estorba = true;
    });
    if (estorba) return aviso('Hay alguien parado ahí');
    const dentro = enInterior(cx, cy);
    if (dentro) {
      const casa = [...this.estructuras.values()].find((e) => e.tipo === 'casa' && e.lugar === dentro.lugar);
      if (!casa || casa.duenoId !== p.id) return aviso('Solo puedes poner cosas dentro de tu casa');
    }
    if (ed.maximoPorJugador) {
      const tiene = [...this.estructuras.values()].filter((e) => e.tipo === tipo && e.duenoId === p.id).length;
      if (tiene >= ed.maximoPorJugador) return aviso('Por ahora solo puedes tener una casa');
    }
    c.n -= 1;
    if (c.n <= 0) p.inv[m.casilla] = null;
    this.enviarInventario(client);
    const e = {
      id: randomUUID().slice(0, 12), tipo, tx: m.tx, ty: m.ty, duenoId: p.id, duenoNombre: j.nombre,
      lugar: tipo === 'casa' ? this.siguienteLugar++ : -1,
      datos: tipo === 'cofre' ? { items: Array(ed.casillas).fill(null) } : {},
    };
    this.agregarEstructura(e);
    guardarEstructura(e);
    client.send('colocado', { tipo });
  }

  alEntrar(client, m) {
    const j = this.state.jugadores.get(client.sessionId);
    const e = this.estructuras.get(m?.id);
    if (!j || !e || e.tipo !== 'casa') return;
    const puerta = puertaCasa(e.tx, e.ty);
    if (Math.hypot(j.x - puerta.x, j.y - puerta.y) > 60) return;
    const pi = puertaInterior(e.lugar);
    this.teletransportar(client, pi.x, pi.y - 38);   // un paso adentro, para no salir sin querer
  }

  alSalir(client) {
    const j = this.state.jugadores.get(client.sessionId);
    const d = j && enInterior(j.x, j.y);
    if (!d) return;
    const pi = puertaInterior(d.lugar);
    if (Math.hypot(j.x - pi.x, j.y - pi.y) > 60) return;
    const casa = [...this.estructuras.values()].find((e) => e.tipo === 'casa' && e.lugar === d.lugar);
    if (!casa) { const s = this.puntoDeAparicion(); return this.teletransportar(client, s.x, s.y); }
    const puerta = puertaCasa(casa.tx, casa.ty);
    this.teletransportar(client, puerta.x, puerta.y + 16);
  }

  centroCofre(e) { return { x: e.tx * TILE + TILE / 2, y: e.ty * TILE + TILE * 0.8 }; }

  alAbrirCofre(client, m) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    const e = this.estructuras.get(m?.id);
    if (!j || !p || !e || e.tipo !== 'cofre') return;
    const c = this.centroCofre(e);
    if (Math.hypot(j.x - c.x, j.y - c.y) > ALCANCE + 20) return;
    if (e.duenoId !== p.id) return client.send('aviso', { texto: `Este cofre es de ${e.duenoNombre}` });
    p.cofre = e.id;
    client.send('cofre', { id: e.id, items: e.datos.items });
  }

  // Pasa una pila completa entre el inventario y el cofre abierto.
  alMoverCofre(client, m, guardarEnCofre) {
    const j = this.state.jugadores.get(client.sessionId), p = this.privado.get(client.sessionId);
    const e = p && this.estructuras.get(p.cofre);
    if (!j || !e || !Number.isInteger(m?.casilla)) return;
    const c0 = this.centroCofre(e);
    if (Math.hypot(j.x - c0.x, j.y - c0.y) > ALCANCE + 40) { p.cofre = null; return client.send('cofreCerrado'); }
    const desde = guardarEnCofre ? p.inv : e.datos.items, hacia = guardarEnCofre ? e.datos.items : p.inv;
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
    guardarEstructura(e);
    this.enviarInventario(client);
    client.send('cofre', { id: e.id, items: e.datos.items });
  }

  tick(dt) {
    const seg = dt / 1000;
    const ahora = Date.now();
    const hora = this.horaFija ?? horaDelJuego(ahora);
    if (this.state.hora !== hora) this.state.hora = hora;
    this.fauna.tick(seg, ahora);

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

    for (const [id, cuando] of this.caducan) {
      if (ahora >= cuando) { this.caducan.delete(id); this.state.drops.delete(id); }
    }

    this.state.jugadores.forEach((j, sid) => {
      const p = this.privado.get(sid);
      if (!p) return;
      p.presupuesto = Math.min(VELOCIDAD * 0.5, p.presupuesto + VELOCIDAD * seg * 1.25);
      if (p.cofre) {
        const e = this.estructuras.get(p.cofre);
        const c = e && this.centroCofre(e);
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

      // stats
      p.comida = Math.max(0, p.comida - STATS.bajaComida * seg);
      p.agua = Math.max(0, p.agua - STATS.bajaAgua * seg);
      if (p.comida <= 0 || p.agua <= 0) p.vida -= STATS.danoHambre * seg;
      else if (p.comida > 60 && p.agua > 60) p.vida = Math.min(STATS.max, p.vida + STATS.regenera * seg);
      if (p.vida <= 0) {
        const s = this.puntoDeAparicion();
        j.x = s.x; j.y = s.y;
        p.vida = STATS.max; p.comida = 80; p.agua = 80;
        this.clients.getById(sid)?.send('desmayo', { x: j.x, y: j.y });
      }
      j.vida = Math.ceil(p.vida); j.comida = Math.ceil(p.comida); j.agua = Math.ceil(p.agua);
    });
  }
}

