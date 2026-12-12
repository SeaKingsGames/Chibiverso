import Phaser from 'phaser';
import { crearMundo, enInterior, origenInterior, puertaCasa, puertaInterior, casillasDe } from '../../compartido/mundo.js';
import { TILE, CHUNK, MUNDO, VELOCIDAD, ALCANCE, ESPERA_GOLPE, CLASES, ITEMS, ESTRUCTURAS, INTERIOR } from '../../compartido/reglas.js';
import { pintarChunk, LADO_CHUNK } from './terreno.js';
import { dibujarInterior } from './interior.js';
import { Personaje, PARTES, ORIGEN_Y, ESCALA, textoFlotante } from './personaje.js';

const ORIGEN_OBJ = 92 / 110;      // base de rocas, arbustos y tocones
const CHUNKS_POR_LADO = MUNDO / CHUNK;
const ALTO_RECURSO = { arbol: 118, roca: 46, arbusto: 48 };
const ORIGEN_ESTRUCTURA = { casa: 136 / 140, cofre: 60 / 64 };   // base de cada dibujo
const ETIQUETA = { beber: 'Beber', entrar: 'Entrar', salir: 'Salir', abrir: 'Abrir' };
const estiloLetrero = { fontFamily: 'Fredoka, Nunito, sans-serif', fontSize: '11px', fontStyle: '600', color: '#fff8ec', stroke: '#2b1d2e', strokeThickness: 4 };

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
    this.load.svg('casa', '/arte/objetos/casa.svg', { width: 288, height: 336 });
    this.load.svg('cofre', '/arte/objetos/cofre.svg', { width: 96, height: 96 });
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
    this.estructuras = new Map();   // id -> { tipo, tx, ty, lugar, img, extras }
    this.bloqueadas = new Set();
    this.colocando = null;
    this.dentro = null;             // en qué interior está el jugador (o null)
    this.textures.addCanvas('interior', dibujarInterior());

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
    const cam = this.cameras.main;
    cam.setViewport(0, 0, this.scale.width, this.scale.height);   // que cubra todo, también tras girar el celular
    if (this.dentro != null) {   // adentro de una casa: el cuarto llena la pantalla
      const z = Math.min(innerWidth / (INTERIOR.ancho * TILE + 120), innerHeight / (INTERIOR.alto * TILE + 150));
      cam.setZoom(Phaser.Math.Clamp(z, 1, 2.6) * this.dpr);
      return;
    }
    const base = Phaser.Math.Clamp(Math.min(innerWidth, innerHeight) / 560, 1, 1.6);
    cam.setZoom(base * this.dpr);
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

    cb.onAdd('estructuras', (e, id) => this.crearEstructura(id, e));
    cb.onRemove('estructuras', (_e, id) => this.borrarEstructura(id));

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
    sala.onMessage('corregir', ({ x, y, teleport }) => {
      if (!this.local) return;
      this.local.x = x; this.local.y = y;
      if (teleport) { this.local.mov = false; this.revisarInterior(true); }
    });
    sala.onMessage('colocado', ({ tipo }) => this.hud.aviso(`¡${ESTRUCTURAS[tipo].nombre} lista!`));
    sala.onMessage('cofre', ({ items }) => this.hud.mostrarCofre(items));
    sala.onMessage('cofreCerrado', () => this.hud.ocultarCofre());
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

  // ---------- construcciones ----------
  crearEstructura(id, e) {
    for (const [cx, cy] of casillasDe(e.tipo, e.tx, e.ty)) this.bloqueadas.add(cx + ',' + cy);
    const ed = ESTRUCTURAS[e.tipo];
    const x = (e.tx + ed.ancho / 2) * TILE, y = (e.ty + ed.alto) * TILE;
    const img = this.add.image(x, y, e.tipo).setOrigin(0.5, ORIGEN_ESTRUCTURA[e.tipo]).setScale(ESCALA).setDepth(y - (e.tipo === 'cofre' ? 2 : 0));
    const extras = [];
    if (e.tipo === 'casa') {
      extras.push(this.add.text(x, y - 112, `Casa de ${e.dueno}`, estiloLetrero).setOrigin(0.5, 1).setResolution(2).setDepth(y + 1));
      const o = origenInterior(e.lugar);
      extras.push(this.add.image(o.x, o.y, 'interior').setOrigin(0).setDepth(-1e6));
    }
    this.estructuras.set(id, { tipo: e.tipo, tx: e.tx, ty: e.ty, lugar: e.lugar, img, extras });
    if (this.colocando) this.actualizarColocar();
  }

  borrarEstructura(id) {
    const s = this.estructuras.get(id);
    if (!s) return;
    for (const [cx, cy] of casillasDe(s.tipo, s.tx, s.ty)) this.bloqueadas.delete(cx + ',' + cy);
    s.img.destroy();
    for (const x of s.extras) x.destroy();
    this.estructuras.delete(id);
  }

  // Al entrar o salir de una casa la cámara cambia: adentro se queda fija en el cuarto.
  revisarInterior(forzar = false) {
    const d = enInterior(this.local.x, this.local.y);
    const lugar = d ? d.lugar : null;
    if (lugar === this.dentro && !forzar) return;
    this.dentro = lugar;
    const cam = this.cameras.main;
    this.hud.ocultarCofre();
    if (lugar !== null) {
      const o = origenInterior(lugar);
      cam.stopFollow();
      cam.removeBounds();
      this.ajustarZoom();
      cam.centerOn(o.x + (INTERIOR.ancho * TILE) / 2, o.y + (INTERIOR.alto * TILE) / 2);
      cam.setBackgroundColor('#2b1d2e');
    } else {
      this.ajustarZoom();
      cam.setBounds(0, 0, MUNDO * TILE, MUNDO * TILE);
      cam.setBackgroundColor('#3d8fd8');
      cam.startFollow(this.local.raiz, false, 0.18, 0.18);
      cam.centerOn(this.local.x, this.local.y);
      this.actualizarChunks(true);
    }
  }

  // Modo colocar: un fantasma verde (se puede) o rojo (no se puede) sobre la grilla.
  iniciarColocar(casilla, tipo) {
    this.cancelarColocar();
    const fantasma = this.add.image(0, 0, tipo).setOrigin(0.5, ORIGEN_ESTRUCTURA[tipo]).setScale(ESCALA).setAlpha(0.75).setDepth(1e6 - 2);
    const rejilla = this.add.graphics().setDepth(1e6 - 3);
    this.colocando = { casilla, tipo, fantasma, rejilla, tx: 0, ty: 0, valido: false };
    if (this.controles.esTactil) document.getElementById('cancelar-colocar').hidden = false;
    this.hud.aviso(this.controles.esTactil ? 'Muévete para elegir el lugar y toca Colocar' : 'Muévete para elegir el lugar · Espacio: colocar · Esc: cancelar', 2600);
    this.actualizarColocar();
  }

  actualizarColocar() {
    const c = this.colocando, yo = this.local;
    const enMano = this.hud.inventarioActual[c.casilla];
    if (!enMano || ITEMS[enMano.item].coloca !== c.tipo) { this.cancelarColocar(); return; }
    const ptx = Math.floor(yo.x / TILE), pty = Math.floor(yo.y / TILE);
    if (c.tipo === 'casa') { c.tx = ptx - 1; c.ty = pty - 3; } else { c.tx = ptx + yo.dir; c.ty = pty; }
    c.valido = this.mundo.sePuedeConstruir(c.tipo, c.tx, c.ty, this.bloqueadas);
    const ed = ESTRUCTURAS[c.tipo];
    c.fantasma.setPosition((c.tx + ed.ancho / 2) * TILE, (c.ty + ed.alto) * TILE).setTint(c.valido ? 0xc4ffbc : 0xff8f8f);
    const color = c.valido ? 0xffffff : 0xff4d4d;
    c.rejilla.clear().fillStyle(color, 0.2).lineStyle(2, color, 0.9);
    for (const [cx, cy] of casillasDe(c.tipo, c.tx, c.ty)) {
      c.rejilla.fillRect(cx * TILE + 1, cy * TILE + 1, TILE - 2, TILE - 2);
      c.rejilla.strokeRect(cx * TILE + 1, cy * TILE + 1, TILE - 2, TILE - 2);
    }
  }

  confirmarColocar() {
    const c = this.colocando;
    if (!c.valido) { this.hud.aviso('Aquí no se puede construir'); return; }
    this.sala.send('colocar', { casilla: c.casilla, tx: c.tx, ty: c.ty });
    this.cancelarColocar();
  }

  cancelarColocar() {
    if (!this.colocando) return;
    this.colocando.fantasma.destroy();
    this.colocando.rejilla.destroy();
    this.colocando = null;
    document.getElementById('cancelar-colocar').hidden = true;
  }

  moverCofre(tipo, casilla) { this.sala.send(tipo, { casilla }); }

  cerrarCofre() {
    if (!this.hud.cofreAbierto) return;
    this.hud.ocultarCofre();
    this.sala.send('cerrarCofre');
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
    const dentro = enInterior(x, y);
    // puertas y cofres: gana el más cercano
    let cerca = null, cercaD = Infinity;
    const probar = (o, d) => { if (d < cercaD) { cerca = o; cercaD = d; } };
    if (dentro) {
      const pi = puertaInterior(dentro.lugar);
      const d = Math.hypot(x - pi.x, y - pi.y);
      if (d < 32) probar({ tipo: 'salir', x: pi.x, y: pi.y, alto: 14 }, d);
    } else {
      for (const [id, s] of this.estructuras) {
        if (s.tipo !== 'casa') continue;
        const p = puertaCasa(s.tx, s.ty);
        const d = Math.hypot(x - p.x, y - p.y);
        if (d < 40 && y >= p.y - 4) probar({ tipo: 'entrar', id, x: p.x, y: p.y, alto: 44 }, d);
      }
    }
    for (const [id, s] of this.estructuras) {
      if (s.tipo !== 'cofre') continue;
      const cx = (s.tx + 0.5) * TILE, cy = (s.ty + 0.8) * TILE;
      const d = Math.hypot(x - cx, y - cy);
      if (d < ALCANCE + 4) probar({ tipo: 'abrir', id, x: cx, y: (s.ty + 1) * TILE, alto: 40 }, d);
    }
    if (cerca) return cerca;
    if (dentro) return null;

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
    if (mejor) return { tipo: 'golpear', rec: mejor, x: mejor.x, y: mejor.y, alto: ALTO_RECURSO[mejor.tipo] };
    if (this.mundo.aguaCerca(x, y, ALCANCE - 8)) return { tipo: 'beber' };
    return null;
  }

  accion() {
    if (!this.local) return;
    if (this.colocando) { this.confirmarColocar(); return; }
    const o = this.objetivo;
    if (!o) return;
    const ahora = performance.now();
    if (ahora - this.ultimaAccion < ESPERA_GOLPE) return;
    this.ultimaAccion = ahora;
    if (o.tipo === 'golpear') {
      this.local.golpear(this.herramientaPara(o.rec.tipo));
      this.local.dir = o.rec.x >= this.local.x ? 1 : -1;
      this.sala.send('golpear', { id: o.rec.id });
    } else if (o.tipo === 'beber') {
      this.local.golpear();
      this.sala.send('beber');
    } else if (o.tipo === 'entrar') {
      this.sala.send('entrar', { id: o.id });
    } else if (o.tipo === 'salir') {
      this.sala.send('salir');
    } else if (o.tipo === 'abrir') {
      this.sala.send('abrirCofre', { id: o.id });
    }
  }

  herramientaPara(tipo) {
    const c = this.hud.inventarioActual.find((c) => c && ITEMS[c.item].herramienta === tipo);
    return c ? c.item : null;
  }

  usar(casilla) {
    const c = this.hud.inventarioActual[casilla];
    const tipo = c && ITEMS[c.item].coloca;
    if (tipo) {
      if (this.colocando?.casilla === casilla) this.cancelarColocar();
      else this.iniciarColocar(casilla, tipo);
      return;
    }
    this.sala.send('usar', { casilla });
  }
  craftear(receta) { this.sala.send('craftear', { receta }); }

  update(_t, dtReal) {
    const dt = Math.min(dtReal, 50);
    const yo = this.local;
    if (yo) {
      const v = this.controles.leer();
      if (v.x || v.y) {
        const paso = VELOCIDAD * dt / 1000;
        const [nx, ny] = this.mundo.mover(yo.x, yo.y, v.x * paso, v.y * paso, this.agotados, this.bloqueadas);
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

      this.revisarInterior();
      if (this.colocando) this.actualizarColocar();
      this.objetivo = this.colocando ? null : this.buscarObjetivo();
      const o = this.objetivo;
      const t = this.time.now / 1000;
      if (o && o.alto) {
        this.indicador.setVisible(true).setPosition(o.x, o.y - o.alto + Math.sin(t * 6) * 3);
      } else {
        this.indicador.setVisible(false);
      }
      const herr = o?.tipo === 'golpear' ? this.herramientaPara(o.rec.tipo) : null;
      let etiqueta = o ? (o.tipo === 'golpear' ? (herr ? (herr === 'hacha' ? 'Talar' : 'Picar') : 'Golpear') : ETIQUETA[o.tipo]) : '';
      if (this.colocando) etiqueta = 'Colocar';
      if (this.controles.esTactil) {
        this.controles.etiquetaAccion(etiqueta);
      } else {
        const texto = this.colocando ? '[Espacio] Colocar · [Esc] Cancelar' : o ? `[Espacio] ${etiqueta}` : '';
        this.pista.setVisible(!!texto).setText(texto).setPosition(yo.x, yo.y - 96);
      }
    }

    for (const p of this.jugadores.values()) {
      if (p !== yo) p.interpolar(dt);
      p.actualizar(dt);
    }

    this.revisarChunks -= dt;
    if (this.revisarChunks <= 0 && this.dentro === null) { this.revisarChunks = 120; this.actualizarChunks(); }
  }
}
