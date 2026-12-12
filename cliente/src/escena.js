import Phaser from 'phaser';
import { crearMundo } from '../../compartido/mundo.js';
import { TILE, CHUNK, MUNDO, VELOCIDAD, ALCANCE, ESPERA_GOLPE, CLASES, ITEMS } from '../../compartido/reglas.js';
import { pintarChunk, LADO_CHUNK } from './terreno.js';
import { Personaje, PARTES, ORIGEN_Y, ESCALA, textoFlotante } from './personaje.js';

const ORIGEN_OBJ = 92 / 110;      // base de rocas, arbustos y tocones
const CHUNKS_POR_LADO = MUNDO / CHUNK;
const ALTO_RECURSO = { arbol: 118, roca: 46, arbusto: 48 };

export class Juego extends Phaser.Scene {
  constructor() { super('juego'); }

  init(datos) {
    this.sala = datos.sala;
    this.cb = datos.callbacks;
    this.hud = datos.hud;
    this.controles = datos.controles;
    this.dpr = datos.dpr;
  }

  preload() {
    for (const clase of Object.keys(CLASES)) {
      for (const parte of PARTES) this.load.svg(`${clase}-${parte}`, `/arte/personajes/${clase}/${parte}.svg`, { width: 168, height: 213 });
    }
    this.load.svg('arbol', '/arte/objetos/arbol.svg', { width: 288, height: 366 });
    for (const o of ['roca', 'arbusto', 'tocon']) this.load.svg(o, `/arte/objetos/${o}.svg`, { width: 180, height: 165 });
    for (const i of Object.keys(ITEMS)) this.load.svg(`item-${i}`, `/arte/items/${i}.svg`, { width: 64, height: 64 });
  }

  create() {
    this.mundo = crearMundo(this.sala.state.semilla);
    this.chunks = new Map();
    this.recursos = new Map();
    this.drops = new Map();
    this.jugadores = new Map();
    this.agotados = new Set();
    this.local = null;
    this.envio = 0;
    this.ultimoEnvio = null;
    this.ultimaAccion = 0;
    this.revisarChunks = 0;

    const cam = this.cameras.main;
    cam.setBounds(0, 0, MUNDO * TILE, MUNDO * TILE);
    cam.setBackgroundColor('#3d8fd8');
    this.ajustarZoom();

    // indicador encima de lo que vas a golpear
    this.indicador = this.add.triangle(0, 0, 0, 0, 14, 0, 7, 10, 0xffffff).setStrokeStyle(3, 0x2b1d2e).setDepth(1e6).setVisible(false);
    this.pista = this.add.text(0, 0, '', {
      fontFamily: 'Fredoka, Nunito, sans-serif', fontSize: '12px', fontStyle: '600', color: '#ffffff', stroke: '#2b1d2e', strokeThickness: 4,
    }).setOrigin(0.5, 1).setResolution(2).setDepth(1e6).setVisible(false);

    this.iniciarTrabajador();
    this.conectarEstado();
    this.conectarMensajes();
  }

  // Los chunks se pintan en un web worker; si el navegador no lo soporta, aquí mismo.
  iniciarTrabajador() {
    this.trabajador = null;
    if (typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined') return;
    try {
      this.trabajador = new Worker(new URL('./trabajador-terreno.js', import.meta.url), { type: 'module' });
      this.trabajador.postMessage({ tipo: 'semilla', semilla: this.mundo.semilla });
      this.trabajador.onmessage = ({ data }) => this.chunkListo(data.cx, data.cy, data.bmp);
      this.trabajador.onerror = () => {   // si falla, se pintan aquí los que quedaron pendientes
        this.trabajador = null;
        for (const [llave, c] of [...this.chunks]) if (c.pendiente) this.chunks.delete(llave);
      };
      this.events.once('shutdown', () => this.trabajador?.terminate());
      this.events.once('destroy', () => this.trabajador?.terminate());
    } catch { this.trabajador = null; }
  }

  ajustarZoom() {
    const base = Phaser.Math.Clamp(Math.min(innerWidth, innerHeight) / 560, 1, 1.6);
    this.cameras.main.setZoom(base * this.dpr);
  }

  conectarEstado() {
    const { cb, sala } = this;
    cb.onAdd('agotados', (_v, id) => {
      this.agotados.add(id);
      const r = this.recursos.get(id);
      if (r) this.pintarRecurso(r);
    });
    cb.onRemove('agotados', (_v, id) => {
      this.agotados.delete(id);
      const r = this.recursos.get(id);
      if (r) { this.pintarRecurso(r); r.img.setScale(0); this.tweens.add({ targets: r.img, scale: ESCALA, duration: 300, ease: 'Back.easeOut' }); }
    });

    cb.onAdd('drops', (d, id) => {
      const s = this.add.image(d.x, d.y, `item-${d.item}`).setScale(0).setDepth(d.y);
      this.tweens.add({ targets: s, scale: 0.36, duration: 220, ease: 'Back.easeOut' });
      this.tweens.add({ targets: s, y: d.y - 4, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: Math.random() * 400 });
      this.drops.set(id, s);
    });
    cb.onRemove('drops', (_d, id) => {
      const s = this.drops.get(id);
      if (!s) return;
      this.drops.delete(id);
      this.tweens.killTweensOf(s);
      this.tweens.add({ targets: s, scale: 0, alpha: 0, duration: 140, onComplete: () => s.destroy() });
    });

    cb.onAdd('jugadores', (j, sid) => {
      const esLocal = sid === sala.sessionId;
      const p = new Personaje(this, { clase: j.clase, nombre: j.nombre, x: j.x, y: j.y, esLocal });
      p.dir = j.dir || 1;
      this.jugadores.set(sid, p);
      if (esLocal) {
        this.local = p;
        this.cameras.main.startFollow(p.raiz, false, 0.18, 0.18);
        this.cameras.main.centerOn(p.x, p.y);
        this.actualizarChunks(true);
        const stats = () => this.hud.stats({ vida: j.vida, comida: j.comida, agua: j.agua });
        cb.onChange(j, stats);
        stats();
      } else {
        cb.onChange(j, () => { p.objetivo.x = j.x; p.objetivo.y = j.y; p.dir = j.dir || 1; p.mov = j.mov; });
      }
      this.hud.jugadores(this.jugadores.size);
    });
    cb.onRemove('jugadores', (_j, sid) => {
      const p = this.jugadores.get(sid);
      if (p) p.destruir();
      this.jugadores.delete(sid);
      this.hud.jugadores(this.jugadores.size);
    });
  }

  conectarMensajes() {
    const { sala } = this;
    sala.onMessage('corregir', ({ x, y }) => { if (this.local) { this.local.x = x; this.local.y = y; } });
    sala.onMessage('golpe', ({ id, quien, vida, max, herramienta }) => {
      const r = this.recursos.get(id);
      if (r) { this.sacudir(r); this.barraVida(r, vida, max); }
      if (quien !== sala.sessionId) this.jugadores.get(quien)?.golpear(herramienta);
    });
    sala.onMessage('crafteado', ({ item, n }) => {
      if (this.local) textoFlotante(this, this.local.x, this.local.y - 74, `+${n} ${ITEMS[item].nombre}`, '#ffe27a');
    });
    sala.onMessage('roto', ({ item }) => this.hud.aviso(`Se rompió tu ${ITEMS[item].nombre.toLowerCase()}`));
    sala.onMessage('aviso', ({ texto }) => this.hud.aviso(texto));
    sala.onMessage('recogido', ({ item, n }) => {
      if (this.local) textoFlotante(this, this.local.x, this.local.y - 74, `+${n} ${ITEMS[item].nombre}`);
    });
    sala.onMessage('bebio', () => {
      if (this.local) textoFlotante(this, this.local.x, this.local.y - 74, '+Agua', '#bfe6ff');
    });
    sala.onMessage('desmayo', ({ x, y }) => {
      if (this.local) { this.local.x = x; this.local.y = y; }
      this.hud.aviso('Te desmayaste… despiertas junto al estanque', 3200);
    });
  }

  // ---------- recursos ----------
  crearRecurso(rec) {
    const arbol = rec.tipo === 'arbol';
    const img = this.add.image(rec.x, rec.y, rec.tipo).setOrigin(0.5, arbol ? ORIGEN_Y : ORIGEN_OBJ).setScale(ESCALA).setDepth(rec.y);
    const tocon = arbol ? this.add.image(rec.x, rec.y, 'tocon').setOrigin(0.5, ORIGEN_OBJ).setScale(ESCALA).setDepth(rec.y - 1) : null;
    const r = { rec, img, tocon };
    this.recursos.set(rec.id, r);
    this.pintarRecurso(r);
    return r;
  }

  pintarRecurso(r) {
    const fuera = this.agotados.has(r.rec.id);
    r.img.setVisible(!fuera);
    if (r.tocon) r.tocon.setVisible(fuera);
  }

  // Barrita sobre el recurso con lo que le falta para soltar material.
  barraVida(r, vida, max) {
    const ancho = 36;
    if (!r.barra) {
      const fondo = this.add.rectangle(0, 0, ancho + 6, 10, 0x2b1d2e).setOrigin(0.5);
      const relleno = this.add.rectangle(-ancho / 2, 0, ancho, 4, 0x7be36b).setOrigin(0, 0.5);
      r.barra = { cont: this.add.container(r.rec.x, r.rec.y - ALTO_RECURSO[r.rec.tipo] - 14, [fondo, relleno]).setDepth(1e6 - 1), relleno };
    }
    const b = r.barra;
    if (vida <= 0) { this.quitarBarra(r); return; }
    const k = vida / max;
    b.relleno.width = ancho * k;
    b.relleno.fillColor = k > 0.5 ? 0x7be36b : k > 0.25 ? 0xffc23a : 0xef4b5a;
    this.tweens.killTweensOf(b.cont);
    b.cont.setAlpha(1);
    this.tweens.add({ targets: b.cont, alpha: 0, delay: 2200, duration: 400, onComplete: () => this.quitarBarra(r) });
  }

  quitarBarra(r) {
    if (!r.barra) return;
    this.tweens.killTweensOf(r.barra.cont);
    r.barra.cont.destroy();
    r.barra = null;
  }

  sacudir(r) {
    this.tweens.killTweensOf(r.img);
    r.img.x = r.rec.x;
    this.tweens.add({ targets: r.img, x: r.rec.x + 3, duration: 45, yoyo: true, repeat: 2, onComplete: () => { r.img.x = r.rec.x; } });
  }

  // ---------- chunks ----------
  crearChunk(cx, cy) {
    const llave = `${cx},${cy}`;
    this.chunks.set(llave, { pendiente: true });
    if (this.trabajador) {
      this.trabajador.postMessage({ tipo: 'chunk', cx, cy });
    } else {
      this.chunkListo(cx, cy, pintarChunk(this.mundo, cx, cy, (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })));
    }
  }

  chunkListo(cx, cy, fuente) {
    const llave = `${cx},${cy}`;
    const c = this.chunks.get(llave);
    if (!c || !c.pendiente) { fuente.close?.(); return; }   // ya no hace falta
    let canvas = fuente;
    if (!(fuente instanceof HTMLCanvasElement)) {
      canvas = Object.assign(document.createElement('canvas'), { width: fuente.width, height: fuente.height });
      canvas.getContext('2d').drawImage(fuente, 0, 0);
      fuente.close?.();
    }
    const clave = `chunk-${cx}-${cy}`;
    if (this.textures.exists(clave)) this.textures.remove(clave);
    this.textures.addCanvas(clave, canvas);
    const img = this.add.image(cx * LADO_CHUNK - 1, cy * LADO_CHUNK - 1, clave).setOrigin(0).setDepth(-1e6);
    const ids = [];
    for (let y = 0; y < CHUNK; y++) {
      for (let x = 0; x < CHUNK; x++) {
        const rec = this.mundo.recurso(cx * CHUNK + x, cy * CHUNK + y);
        if (rec) { this.crearRecurso(rec); ids.push(rec.id); }
      }
    }
    this.chunks.set(llave, { img, clave, ids });
  }

  borrarChunk(llave) {
    const c = this.chunks.get(llave);
    this.chunks.delete(llave);
    if (c.pendiente) return;
    c.img.destroy();
    this.textures.remove(c.clave);
    for (const id of c.ids) {
      const r = this.recursos.get(id);
      this.quitarBarra(r);
      r.img.destroy(); r.tocon?.destroy();
      this.recursos.delete(id);
    }
  }

  actualizarChunks(todos = false) {
    if (!this.local) return;
    const cam = this.cameras.main;
    const w = cam.width / cam.zoom / 2 + 96, h = cam.height / cam.zoom / 2 + 160;
    const x0 = Math.max(0, Math.floor((this.local.x - w) / LADO_CHUNK)), x1 = Math.min(CHUNKS_POR_LADO - 1, Math.floor((this.local.x + w) / LADO_CHUNK));
    const y0 = Math.max(0, Math.floor((this.local.y - h) / LADO_CHUNK)), y1 = Math.min(CHUNKS_POR_LADO - 1, Math.floor((this.local.y + h) / LADO_CHUNK));
    let creados = 0;
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        if (this.chunks.has(`${cx},${cy}`)) continue;
        if (!todos && creados >= (this.trabajador ? 6 : 1)) return;
        this.crearChunk(cx, cy); creados++;
      }
    }
    for (const llave of [...this.chunks.keys()]) {
      const [cx, cy] = llave.split(',').map(Number);
      if (cx < x0 - 1 || cx > x1 + 1 || cy < y0 - 1 || cy > y1 + 1) this.borrarChunk(llave);
    }
  }

  // ---------- acciones ----------
  buscarObjetivo() {
    const { x, y } = this.local;
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    let mejor = null, mejorD = Infinity;
    for (let j = -2; j <= 2; j++) {
      for (let i = -2; i <= 2; i++) {
        const rec = this.mundo.recurso(tx + i, ty + j);
        if (!rec || this.agotados.has(rec.id)) continue;
        const d = Math.hypot(rec.x - x, rec.y - y) - rec.radio;
        if (d <= ALCANCE - 8 && d < mejorD) { mejor = rec; mejorD = d; }
      }
    }
    if (mejor) return { tipo: 'golpear', rec: mejor };
    if (this.mundo.aguaCerca(x, y, ALCANCE - 8)) return { tipo: 'beber' };
    return null;
  }

  accion() {
    const o = this.objetivo;
    if (!o || !this.local) return;
    const ahora = performance.now();
    if (ahora - this.ultimaAccion < ESPERA_GOLPE) return;
    this.ultimaAccion = ahora;
    if (o.tipo === 'golpear') {
      this.local.golpear(this.herramientaPara(o.rec.tipo));
      this.local.dir = o.rec.x >= this.local.x ? 1 : -1;
      this.sala.send('golpear', { id: o.rec.id });
    } else {
      this.local.golpear();
      this.sala.send('beber');
    }
  }

  herramientaPara(tipo) {
    const c = this.hud.inventarioActual.find((c) => c && ITEMS[c.item].herramienta === tipo);
    return c ? c.item : null;
  }

  usar(casilla) { this.sala.send('usar', { casilla }); }
  craftear(receta) { this.sala.send('craftear', { receta }); }

  update(_t, dtReal) {
    const dt = Math.min(dtReal, 50);
    const yo = this.local;
    if (yo) {
      const v = this.controles.leer();
      if (v.x || v.y) {
        const paso = VELOCIDAD * dt / 1000;
        const [nx, ny] = this.mundo.mover(yo.x, yo.y, v.x * paso, v.y * paso, this.agotados);
        yo.mov = nx !== yo.x || ny !== yo.y;
        yo.x = nx; yo.y = ny;
        if (Math.abs(v.x) > 0.2) yo.dir = v.x > 0 ? 1 : -1;
      } else {
        yo.mov = false;
      }
      this.envio += dt;
      const u = this.ultimoEnvio;
      if (this.envio >= 50 && (!u || u.x !== yo.x || u.y !== yo.y || u.dir !== yo.dir || u.mov !== yo.mov)) {
        this.envio = 0;
        this.ultimoEnvio = { x: yo.x, y: yo.y, dir: yo.dir, mov: yo.mov };
        this.sala.send('mover', this.ultimoEnvio);
      }

      this.objetivo = this.buscarObjetivo();
      const o = this.objetivo;
      const t = this.time.now / 1000;
      if (o?.tipo === 'golpear') {
        this.indicador.setVisible(true).setPosition(o.rec.x, o.rec.y - ALTO_RECURSO[o.rec.tipo] + Math.sin(t * 6) * 3);
      } else {
        this.indicador.setVisible(false);
      }
      const herr = o?.tipo === 'golpear' ? this.herramientaPara(o.rec.tipo) : null;
      const etiqueta = o ? (o.tipo === 'golpear' ? (herr ? (herr === 'hacha' ? 'Talar' : 'Picar') : 'Golpear') : 'Beber') : '';
      if (this.controles.esTactil) {
        this.controles.etiquetaAccion(etiqueta);
      } else {
        this.pista.setVisible(!!o).setText(o ? `[Espacio] ${etiqueta}` : '').setPosition(yo.x, yo.y - 96);
      }
    }

    for (const p of this.jugadores.values()) {
      if (p !== yo) p.interpolar(dt);
      p.actualizar(dt);
    }

    this.revisarChunks -= dt;
    if (this.revisarChunks <= 0) { this.revisarChunks = 120; this.actualizarChunks(); }
  }
}
