// Una sala = un mundo. El servidor decide todo lo importante:
// qué se puede golpear, qué cae, quién lo recoge y cómo van los stats.
import { Room } from 'colyseus';
import { EstadoMundo, Jugador, Drop } from './estado.js';
import { crearMundo } from '../../compartido/mundo.js';
import { nuevaIdentidad, verificar, cargar, guardar } from './guardado.js';
import {
  TILE, VELOCIDAD, ALCANCE, ALCANCE_RECOGER, ESPERA_GOLPE, CASILLAS_INVENTARIO,
  CLASES, ITEMS, RECURSOS, RECETAS, STATS, SEMILLA_POR_DEFECTO,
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

    this.privado = new Map();     // sessionId -> datos que solo ve el servidor
    this.golpes = new Map();      // id recurso -> golpes que le faltan
    this.reaparecen = new Map();  // id recurso -> timestamp
    this.caducan = new Map();     // id drop -> timestamp (se borran a los 3 min)
    this.siguienteDrop = 1;

    this.setPatchRate(50);
    this.setSimulationInterval((dt) => this.tick(dt), 100);

    this.onMessage('mover', (client, m) => this.alMover(client, m));
    this.onMessage('golpear', (client, m) => this.alGolpear(client, m));
    this.onMessage('beber', (client) => this.alBeber(client));
    this.onMessage('usar', (client, m) => this.alUsar(client, m));
    this.onMessage('craftear', (client, m) => this.alCraftear(client, m));

    this.clock.setInterval(() => this.guardarTodos(), 30000);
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
    if (g && Number.isFinite(g.x) && Number.isFinite(g.y) && this.mundo.posicionLibre(g.x, g.y, this.state.agotados)) {
      j.x = g.x; j.y = g.y;
    } else {
      const s = this.puntoDeAparicion();
      j.x = s.x; j.y = s.y;
    }
    const p = {
      id,
      inv: inventarioValido(g?.inv),
      presupuesto: VELOCIDAD * 0.5,   // px que puede avanzar (anti velocidad)
      ultimoGolpe: 0, ultimoBeber: 0,
      vida: limitar(g?.vida, 1, STATS.max), comida: limitar(g?.comida, 0, STATS.max), agua: limitar(g?.agua, 0, STATS.max),
    };
    j.vida = Math.ceil(p.vida); j.comida = Math.ceil(p.comida); j.agua = Math.ceil(p.agua);
    this.state.jugadores.set(client.sessionId, j);
    this.privado.set(client.sessionId, p);
    client.send('identidad', { token, nuevo: !g });
    client.send('inventario', p.inv);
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
        vida: p.vida, comida: p.comida, agua: p.agua, inv: p.inv,
      });
    } catch (e) {
      console.error('No se pudo guardar', p.id, e);
    }
  }

  guardarTodos() {
    for (const sid of this.privado.keys()) this.guardarJugador(sid);
  }

  puntoDeAparicion() {
    const { spawn } = this.mundo;
    for (let i = 0; i < 20; i++) {
      const x = spawn.x + (Math.random() - 0.5) * 48, y = spawn.y + (Math.random() - 0.5) * 48;
      if (this.mundo.posicionLibre(x, y, this.state.agotados)) return { x, y };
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
    if (dist <= p.presupuesto + 2 && this.mundo.posicionLibre(m.x, m.y, this.state.agotados)) {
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

    // la mejor herramienta que traigas para este recurso
    const casilla = p.inv.findIndex((c) => c && ITEMS[c.item].herramienta === rec.tipo);
    const herr = casilla >= 0 ? p.inv[casilla] : null;
    const hdef = herr ? ITEMS[herr.item] : null;
    if (herr) {
      herr.usos -= 1;
      if (herr.usos <= 0) { p.inv[casilla] = null; client.send('roto', { item: herr.item }); }
      client.send('inventario', p.inv);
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
    for (let i = 0; i < total; i++) {
      let x = rec.x, y = rec.y + 6;
      for (let intento = 0; intento < 6; intento++) {   // que no caiga en el agua
        const ang = Math.random() * Math.PI * 2, r = 10 + Math.random() * 18;
        const px = rec.x + Math.cos(ang) * r, py = rec.y + Math.sin(ang) * r * 0.7;
        if (!this.mundo.esAgua(this.mundo.tile(Math.floor(px / TILE), Math.floor(py / TILE)))) { x = px; y = py; break; }
      }
      this.soltar(item, 1, x, y);
    }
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
    if (!def.comida) return;
    p.comida = Math.min(STATS.max, p.comida + def.comida);
    p.agua = Math.min(STATS.max, p.agua + (def.agua ?? 0));
    j.comida = Math.round(p.comida); j.agua = Math.round(p.agua);
    c.n -= 1;
    if (c.n <= 0) p.inv[m.casilla] = null;
    client.send('inventario', p.inv);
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
    client.send('inventario', p.inv);
    client.send('crafteado', { item: receta.da, n: receta.n });
  }

  tick(dt) {
    const seg = dt / 1000;
    const ahora = Date.now();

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
        client?.send('inventario', p.inv);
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

