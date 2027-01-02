import Phaser from 'phaser';
import { crearMundo, puertaCasa, casillasDe, puertaCapa } from '../../compartido/mundo.js';
import {
  TILE, CHUNK, VELOCIDAD, ALCANCE, ESPERA_GOLPE, CLASES, ITEMS, ESTRUCTURAS, INTERIOR,
  CRIATURAS, VELOCIDAD_PROYECTIL, esDeNoche, oscuridad, RECURSOS, TERRENO, PLANTAS, PESCA, VELOCIDAD_BARCA, BARCOS, PUEBLO, SITIOS,
  DASH, COMBO, CRIAS, BIOMAS, CASILLAS_INVENTARIO,
} from '../../compartido/reglas.js';
import { crearSangre } from './sangre.js';
import { pintarChunk, LADO_CHUNK } from './terreno.js';
import { dibujarInterior } from './interior.js';
import { Personaje, PARTES, ORIGEN_Y, ESCALA, textoFlotante } from './personaje.js';
import { Bicho } from './criatura.js';
import { dibujarCueva, brillosDe } from './cueva.js';
import { Efectos } from './efectos.js';
import { crearMinimapa } from './minimapa.js';
import { dibujarFondo, dibujarCamarote } from './fondo.js';
import { Graficos } from './graficos.js';
import { opciones, alCambiarOpcion, ZOOM } from './opciones.js';

const ORIGEN_OBJ = 92 / 110;      // base de rocas, arbustos y tocones
// color de los ojos que brillan en la oscuridad
const COLOR_OJOS = { alacran: '#ffb020', 'alacran-mutado': '#ff3b3b', 'oso-polar': '#7fd0ff', 'lobo-blanco': '#7fd0ff', zombi: '#c6ff4d', 'esqueleto-fuego': '#ffb020', 'gelatina-lava': '#ffd34d', sapo: '#d4ff5a', lobo: '#ffe066', esqueleto: '#ff3b3b', golem: '#9ff2ff', 'rey-cristal': '#d9a8ff', murcielago: '#ff5a5a', hongo: '#ffb35c', gelatina: '#a6ff8a', cangrejo: '#ff9a5a', perro: '#ff8a3b',
  jaguar: '#ffd34d', serpiente: '#c6ff4d', duende: '#7bff9a', espectro: '#9ff2ff', aguila: '#ffb020', troll: '#ff7a2e' };

const ALTO_RECURSO = {
  arbol: 118, roca: 46, arbusto: 48, 'veta-carbon': 46, 'veta-hierro': 46, 'veta-oro': 46, 'veta-cristal': 50,
  cactus: 56, 'arbusto-seco': 40, 'pino-nevado': 118, 'roca-nevada': 46, 'arbol-muerto': 112, 'roca-volcanica': 46,
  'arbol-selva': 124, bambu: 60, 'arbusto-cacao': 50, 'arbol-encantado': 120, 'hongo-gigante': 62, 'flor-luna': 40, pino: 118,
};
const ARBOLES = new Set(['arbol', 'pino-nevado', 'arbol-muerto', 'arbol-selva', 'arbol-encantado', 'pino']);   // dibujo alto y dejan tocón
// avisos al entrar a cada bioma
const AVISO_BIOMA = { desierto: 'De día da mucha sed', tundra: 'Hace frío: lleva abrigo o haz una fogata', muerto: 'Cuidado: la lava quema', pradera: '',
  selva: 'Tanta humedad que da menos sed. Ojo con las serpientes', encantado: 'De día el bosque te cura; de noche salen espectros',
  montanas: 'En las cumbres nevadas hace frío. Busca hierro y oro en la roca' };
const ORIGEN_ESTRUCTURA = {   // base de cada dibujo
  casa: 136 / 140, cofre: 60 / 64, horno: 60 / 64, cama: 124 / 128,
  'muro-madera': 52 / 56, 'muro-piedra': 52 / 56, cerca: 52 / 56, camino: 1, maceta: 60 / 64, mesa: 60 / 64, banca: 60 / 64, fogata: 60 / 64,
  'casa-vieja': 136 / 140, pozo: 122 / 128, 'cerca-rota': 52 / 56, lapida: 60 / 64, farol: 76 / 80, letrero: 60 / 64, 'cofre-olvidado': 60 / 64,
  'casa-aldea': 136 / 140, 'casa-adobe': 136 / 140, iglu: 136 / 140, 'choza-bambu': 136 / 140, 'casa-hongo': 136 / 140, 'casa-piedra': 136 / 140, 'casa-palafito': 156 / 160, muelle: 1, barril: 60 / 64, 'red-pesca': 60 / 64, heno: 60 / 64, 'altar-runa': 60 / 64,
  'farol-calido': 76 / 80, columna: 76 / 80, 'piedra-runa': 76 / 80, 'muro-ruina': 52 / 56,
  generador: 60 / 64, 'cofre-premio': 60 / 64, cartel: 60 / 64, guia: 92 / 110,
  'muro-castillo': 52 / 56, 'muro-hielo': 52 / 56, empalizada: 52 / 56, 'torre-castillo': 76 / 80, 'torre-hielo': 76 / 80, estandarte: 76 / 80, obelisco: 76 / 80,
  'columna-obsidiana': 76 / 80, 'cristal-flotante': 76 / 80, trono: 60 / 64, 'trono-hielo': 60 / 64, brasero: 60 / 64, jarron: 60 / 64, sarcofago: 60 / 64, 'altar-fuego': 60 / 64,
  timon: 1, canon: 1, 'cofre-pirata': 1, alfombra: 1, 'piso-arenisca': 1, 'piso-hielo': 1, 'piso-obsidiana': 1, 'circulo-magico': 1, cubierta: 1,
  antorcha: 60 / 64, 'mesa-pociones': 60 / 64, linterna: 60 / 64, 'cerca-bambu': 52 / 56,
  piramide: 226 / 230, 'torre-mago': 236 / 240, tienda: 86 / 90, carreta: 52 / 56, mastil: 1,
};
const TEXTURA_ESTRUCTURA = { 'cofre-olvidado': 'cofre-viejo', cartel: 'letrero' };
// Lo que alumbra de noche (y en la oscuridad): dónde va la luz en la casilla, su estilo y su color.
const LUCES = {
  fogata: { dx: 0.5, dy: 0.5, clase: 'luz-fuego', radio: 120 },
  farol: { dx: 0.75, dy: -0.2, clase: 'luz-farol', radio: 70 },
  'farol-calido': { dx: 0.75, dy: -0.2, clase: 'luz-fuego', radio: 95 },
  'piedra-runa': { dx: 0.5, dy: -0.5, clase: 'luz-cristal', radio: 55, color: '#c58cff' },
  'altar-runa': { dx: 0.5, dy: 0.4, clase: 'luz-cristal', radio: 75, color: '#9ff2ff' },
  brasero: { dx: 0.5, dy: 0.1, clase: 'luz-fuego', radio: 105 },
  antorcha: { dx: 0.5, dy: 0.1, clase: 'luz-fuego', radio: 95 },
  linterna: { dx: 0.5, dy: 0.2, clase: 'luz-farol', radio: 140 },
  'altar-fuego': { dx: 0.5, dy: 0.1, clase: 'luz-fuego', radio: 120 },
  'cristal-flotante': { dx: 0.5, dy: -0.7, clase: 'luz-cristal', radio: 70, color: '#c58cff' },
  'torre-mago': { dx: 1.5, dy: -4.5, clase: 'luz-cristal', radio: 90, color: '#c58cff' },
};
// color de cada luz con relieve
const COLOR_LUZ = { 'luz-fuego': 0xff9a4a, 'luz-farol': 0xffd08a, 'luz-cristal': 0x8fe8ff, '#c58cff': 0xc58cff, '#9ff2ff': 0x9ff2ff };
const ETIQUETA = {
  beber: 'Beber', entrar: 'Entrar', salir: 'Salir', abrir: 'Abrir', atacar: 'Atacar', excavar: 'Excavar', mar: 'Agua salada', olvidado: 'Abrir',
  dormir: 'Dormir', trasquilar: 'Trasquilar', cosechar: 'Cosechar', pescar: 'Pescar', jalar: '¡Jalar!', esperar: 'Recoger',
  navegar: 'Navegar', bajar: 'Bajar', bucear: 'Bucear', subir: 'Subir', 'bajar-capa': 'Bajar', 'subir-capa': 'Subir', invocar: 'Invocar',
  intercambiar: 'Trueque', runa: 'Tocar', editar: 'Editar', hablar: 'Hablar', premio: 'Abrir',
};
const POLVO = { [TERRENO.ARENA]: 0xf1d899, [TERRENO.ROCA]: 0xb4aca4, [TERRENO.TIERRA]: 0xc9925e, [TERRENO.PASTO]: 0x7ccb69, [TERRENO.BOSQUE]: 0x68b95b, [TERRENO.SELVA]: 0x459a45, [TERRENO.MUSGO]: 0xa796e6 };
const estiloLetrero = { fontFamily: 'Fredoka, Nunito, sans-serif', fontSize: '11px', fontStyle: '600', color: '#fff8ec', stroke: '#2b1d2e', strokeThickness: 4 };

export class Juego extends Phaser.Scene {
  constructor() { super('juego'); }

  init(datos) {
    this.sala = datos.sala;
    this.cb = datos.callbacks;
    this.hud = datos.hud;
    this.controles = datos.controles;
    this.dpr = datos.dpr;
    this.cargando = datos.cargando;   // pantalla de carga: se quita cuando ya se ve el mundo
    this.cargaLista = false;
    this.saqueados = datos.saqueados ?? new Set();   // cofres de cueva que ya vaciaste
    this.compartir = true;   // opción del mundo: cofres, hornos y botín de todos
    this.mapa = datos.mapa;
    this.sitios = datos.sitios ?? [];   // se actualiza solo (main.js lo llena)
    this.trueque = datos.trueque;
    this.creativoUI = datos.creativo;   // panel del modo creativo (vive en main.js)
    this.sonido = datos.sonido;
  }

  preload() {
    this.load.on('progress', (v) => this.cargando?.progreso(0.12 + v * 0.66, 'Cargando dibujos…'));
    for (const clase of Object.keys(CLASES)) {
      for (const parte of [...PARTES, 'mano-d-libre']) this.load.svg(`${clase}-${parte}`, `/arte/personajes/${clase}/${parte}.svg`, { width: 168, height: 213 });
    }
    // los grandes se cargan al doble para que no se vean borrosos
    for (const b of [...Object.keys(CRIATURAS), 'murcielago-2', 'pajaro-2']) {
      const k = CRIATURAS[b]?.escala > 1.1 ? 2 : 1;
      this.load.svg(`bicho-${b}`, `/arte/criaturas/${b}.svg`, { width: 180 * k, height: 165 * k });
    }
    for (const e of ['flecha', 'magia', 'frasco']) this.load.svg(`efecto-${e}`, `/arte/efectos/${e}.svg`, { width: 48, height: 48 });
    this.load.svg('arbol', '/arte/objetos/arbol.svg', { width: 288, height: 366 });
    for (const o of ['pino-nevado', 'arbol-muerto', 'arbol-selva', 'arbol-encantado', 'pino']) this.load.svg(o, `/arte/objetos/${o}.svg`, { width: 288, height: 366 });
    for (const o of ['cactus', 'arbusto-seco', 'roca-nevada', 'roca-volcanica', 'bambu', 'arbusto-cacao', 'hongo-gigante', 'flor-luna']) this.load.svg(o, `/arte/objetos/${o}.svg`, { width: 180, height: 165 });
    this.load.svg('fogata', '/arte/objetos/fogata.svg', { width: 96, height: 96 });
    for (const o of ['roca', 'arbusto', 'tocon', 'veta-carbon', 'veta-hierro']) this.load.svg(o, `/arte/objetos/${o}.svg`, { width: 180, height: 165 });
    for (const o of ['horno', 'cofre-viejo', 'cofre-viejo-abierto']) this.load.svg(o, `/arte/objetos/${o}.svg`, { width: 96, height: 96 });
    this.load.svg('cueva', '/arte/objetos/cueva.svg', { width: 288, height: 264 });
    this.load.svg('cama', '/arte/objetos/cama.svg', { width: 96, height: 192 });
    this.load.svg('barca-mar', '/arte/objetos/barca.svg', { width: 180, height: 90 });
    this.load.svg('naufragio', '/arte/objetos/naufragio.svg', { width: 480, height: 312 });
    for (const [tipo, def] of Object.entries(PLANTAS)) {
      for (let e = 0; e < def.etapas + (tipo === 'trigo' ? 1 : 0); e++) this.load.svg(`${tipo}-${e}`, `/arte/objetos/${tipo}-${e}.svg`, { width: 180, height: 165 });
    }
    for (const i of Object.keys(ITEMS)) this.load.svg(`item-${i}`, `/arte/items/${i}.svg`, { width: 64, height: 64 });
    this.load.svg('casa', '/arte/objetos/casa.svg', { width: 288, height: 336 });
    // Pueblo olvidado
    this.load.svg('casa-vieja', '/arte/objetos/casa-vieja.svg', { width: 288, height: 336 });
    this.load.svg('pozo', '/arte/objetos/pozo.svg', { width: 192, height: 192 });
    this.load.svg('cerca-rota', '/arte/objetos/cerca-rota.svg', { width: 96, height: 134 });
    this.load.svg('farol', '/arte/objetos/farol.svg', { width: 96, height: 192 });
    for (const o of ['lapida', 'letrero']) this.load.svg(o, `/arte/objetos/${o}.svg`, { width: 96, height: 96 });
    // modo creativo
    for (const o of ['generador', 'cofre-premio', 'cofre-premio-abierto']) this.load.svg(o, `/arte/objetos/${o}.svg`, { width: 96, height: 96 });
    this.load.svg('guia', '/arte/objetos/guia.svg', { width: 180, height: 165 });
    // fortalezas
    for (const o of ['muro-castillo', 'muro-hielo', 'empalizada']) this.load.svg(o, `/arte/objetos/${o}.svg`, { width: 96, height: 134 });
    for (const o of ['torre-castillo', 'torre-hielo', 'estandarte', 'obelisco', 'columna-obsidiana', 'cristal-flotante']) this.load.svg(o, `/arte/objetos/${o}.svg`, { width: 96, height: 192 });
    for (const o of ['trono', 'trono-hielo', 'brasero', 'jarron', 'sarcofago', 'altar-fuego', 'timon', 'canon', 'cofre-pirata']) this.load.svg(o, `/arte/objetos/${o}.svg`, { width: 96, height: 96 });
    for (const o of ['alfombra', 'piso-arenisca', 'piso-hielo', 'piso-obsidiana', 'cubierta', 'cubierta-borde']) this.load.svg(o, `/arte/objetos/${o}.svg`, { width: 96, height: 96 });
    this.load.svg('circulo-magico', '/arte/objetos/circulo-magico.svg', { width: 480, height: 480 });
    this.load.svg('piramide', '/arte/objetos/piramide.svg', { width: 672, height: 552 });
    this.load.svg('torre-mago', '/arte/objetos/torre-mago.svg', { width: 288, height: 576 });
    this.load.svg('tienda', '/arte/objetos/tienda.svg', { width: 192, height: 216 });
    this.load.svg('carreta', '/arte/objetos/carreta.svg', { width: 192, height: 134 });
    this.load.svg('mastil', '/arte/objetos/mastil.svg', { width: 288, height: 480 });
    for (const o of ['antorcha', 'mesa-pociones', 'linterna']) this.load.svg(o, `/arte/objetos/${o}.svg`, { width: 96, height: 96 });
    this.load.svg('cofre', '/arte/objetos/cofre.svg', { width: 96, height: 96 });
    for (const o of ['muro-madera', 'muro-piedra', 'cerca', 'cerca-bambu']) this.load.svg(o, `/arte/objetos/${o}.svg`, { width: 96, height: 134 });
    for (const o of ['camino', 'maceta', 'mesa', 'banca']) this.load.svg(o, `/arte/objetos/${o}.svg`, { width: 96, height: 96 });
    for (const o of ['veta-oro', 'veta-cristal']) this.load.svg(o, `/arte/objetos/${o}.svg`, { width: 180, height: 165 });
    this.load.svg('altar', '/arte/objetos/altar.svg', { width: 192, height: 192 });
    // sitios: aldea, pueblo del mar, ruinas, runas y mazmorras
    for (const o of ['casa-aldea', 'casa-adobe', 'iglu', 'choza-bambu', 'casa-hongo', 'casa-piedra']) this.load.svg(o, `/arte/objetos/${o}.svg`, { width: 288, height: 336 });
    this.load.svg('casa-palafito', '/arte/objetos/casa-palafito.svg', { width: 288, height: 384 });
    for (const o of ['muelle', 'muelle-borde']) this.load.svg(o, `/arte/objetos/${o}.svg`, { width: 96, height: 96 });
    for (const o of ['barril', 'red-pesca', 'heno', 'altar-runa']) this.load.svg(o, `/arte/objetos/${o}.svg`, { width: 96, height: 96 });
    for (const o of ['farol-calido', 'columna', 'piedra-runa']) this.load.svg(o, `/arte/objetos/${o}.svg`, { width: 96, height: 192 });
    this.load.svg('muro-ruina', '/arte/objetos/muro-ruina.svg', { width: 96, height: 134 });
    this.load.svg('mazmorra', '/arte/objetos/mazmorra.svg', { width: 288, height: 264 });
    this.load.svg('escalera', '/arte/objetos/escalera.svg', { width: 144, height: 144 });
  }

  create() {
    this.mundo = crearMundo(this.sala.state.semilla, { biomas: !!this.sala.state.biomas });
    this.biomaVisto = null; this.relojBioma = 0;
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
    this.muelles = new Map();       // "tx,ty" -> id del muelle (para dibujarle pilotes al de la orilla)
    this.bloqueadas = new Set();
    this.pisables = new Set();      // casillas con camino: se caminan, pero ahí no se construye
    this.reservadas = new Map();    // casillas recién pedidas al servidor -> cuándo
    this.ocupado = { has: (k) => this.bloqueadas.has(k) || this.pisables.has(k) || performance.now() - (this.reservadas.get(k) ?? -1e9) < 1200 };
    this.mirada = { x: 1, y: 0 };   // hacia dónde caminaste por última vez (para colocar)
    this.jefeVisto = null;
    this.colocando = null;
    this.dentro = null;             // en qué interior está el jugador (o null)
    this.bichos = new Map();        // criaturas: id -> Bicho
    this.ultimoAtaque = 0;
    this.combo = 0;
    this.sangre = crearSangre(this);
    this.dashando = null;        // { vx, vy, resta } mientras dura el dash
    this.ultimoDash = -1e9;
    this.critico = false;        // vida muy baja: late el corazón y vas sangrando
    this.relojCritico = 0; this.relojLatido = 0;
    this.goteos = new Map();     // sid -> ms para la siguiente gota (jugadores muy heridos)
    this.proximoAmbiente = performance.now() + 15000;
    this.capaOjos = document.getElementById('ojos');
    this.ojosVistos = new Map(); // id -> div de los ojos que brillan en la oscuridad
    this.ojosFalsos = null;      // "algo te mira" entre los arbustos
    this.capaNoche = document.getElementById('noche');
    this.estiloNoche = '';
    this.horaVista = -1;
    this.cambiosSuelo = new Map();  // casillas excavadas "tx,ty" -> [tx, ty, tipo]
    this.danoSuelo = new Map();     // golpes a medias en el piso, para dibujar grietas
    this.cuevaVista = null;         // lo que se dibujó de la cueva en la que estás
    this.versionChunk = 0;
    this.capaGuias = document.getElementById('guias');
    this.guias = new Map();         // id de punto -> elemento en la orilla de la pantalla
    this.marcasPuntos = new Map();  // id de punto -> { c, p } (rombo en el mundo)
    this.puntosVistos = null;
    this.relojMapa = 0;
    this.plantasVista = new Map();  // "tx,ty" -> { tipo, tx, ty, etapa, img, rec }
    this.pesca = null;              // anzuelo en el agua
    this.botonMover = document.getElementById('mover');
    this.botonQuitar = document.getElementById('quitar');
    this.relojMusica = 0;
    this.textures.addCanvas('interior', dibujarInterior());
    this.textures.addCanvas('interior-viejo', dibujarInterior(true));

    const cam = this.cameras.main;
    this.limitarCamara();
    cam.setBackgroundColor('#3d8fd8');
    this.ajustarZoom();

    // indicador encima de lo que vas a golpear
    this.indicador = this.add.triangle(0, 0, 0, 0, 14, 0, 7, 10, 0xffffff).setStrokeStyle(3, 0x2b1d2e).setDepth(1e6).setVisible(false);
    this.pista = this.add.text(0, 0, '', {
      fontFamily: 'Fredoka, Nunito, sans-serif', fontSize: '12px', fontStyle: '600', color: '#ffffff', stroke: '#2b1d2e', strokeThickness: 4,
    }).setOrigin(0.5, 1).setResolution(2).setDepth(1e6).setVisible(false);

    // marco de la casilla que vas a excavar
    this.marco = this.add.graphics().setDepth(-1e5);

    // al colocar: toca (o haz clic) la casilla donde lo quieres; en PC el fantasma sigue al mouse
    this.input.on('pointerdown', (p) => { if (this.colocando && this.apuntarColocar(p)) this.confirmarColocar(); });
    this.input.on('pointermove', (p) => { if (this.colocando && p.pointerType === 'mouse') this.apuntarColocar(p); });

    this.efectos = new Efectos(this);
    this.graficos = new Graficos(this);
    const quitar = alCambiarOpcion((llave) => {
      if (llave === 'zoom') this.ajustarZoom();
      if (llave === 'nombres') for (const j of this.jugadores.values()) j.etiqueta?.setVisible(opciones.nombres);
    });
    this.events.once('shutdown', quitar);
    this.minimapa = crearMinimapa();
    this.versionSuelo = 0;
    this.relojMinimapa = 0;
    this.events.once('shutdown', () => document.body.classList.remove('bajo-agua'));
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
      this.trabajador.postMessage({ tipo: 'semilla', semilla: this.mundo.semilla, biomas: this.mundo.biomas });
      if (this.cambiosSuelo.size) this.trabajador.postMessage({ tipo: 'suelo', cambios: [...this.cambiosSuelo.values()] });
      this.trabajador.onmessage = ({ data }) => this.chunkListo(data.cx, data.cy, data.bmp);
      this.trabajador.onerror = () => {   // si falla, se pintan aquí los que quedaron pendientes
        this.trabajador = null;
        for (const [llave, c] of [...this.chunks]) if (c.pendiente) this.chunks.delete(llave);
      };
      this.events.once('shutdown', () => this.trabajador?.terminate());
      this.events.once('destroy', () => this.trabajador?.terminate());
    } catch { this.trabajador = null; }
  }

  // Sacudir la cámara (se puede apagar en Opciones)
  temblar(ms, fuerza) { if (opciones.sacudir) this.cameras.main.shake(ms, fuerza); }

  ajustarZoom() {
    const cam = this.cameras.main;
    cam.setViewport(0, 0, this.scale.width, this.scale.height);   // que cubra todo, también tras girar el celular
    const camarote = typeof this.dentro === 'string' && this.dentro[0] === 'b';
    if (typeof this.dentro === 'number' || camarote) {   // adentro de una casa o del barco hundido: el cuarto llena la pantalla
      const ancho = camarote ? BARCOS.ancho : INTERIOR.ancho, alto = camarote ? BARCOS.alto : INTERIOR.alto;
      const z = Math.min(innerWidth / (ancho * TILE + 120), innerHeight / (alto * TILE + 150));
      cam.setZoom(Phaser.Math.Clamp(z, 1, 2.6) * this.dpr);
      return;
    }
    const base = Phaser.Math.Clamp(Math.min(innerWidth, innerHeight) / 560, 1, 1.6);
    cam.setZoom(base * this.dpr * (ZOOM[opciones.zoom] ?? 1));   // zoom: cerca, normal o lejos (Opciones)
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

    cb.onAdd('suelo', (t, llave) => this.cambioSuelo(llave, t));

    cb.onAdd('criaturas', (c, id) => {
      const b = new Bicho(this, id, c);
      this.bichos.set(id, b);
      cb.onChange(c, () => b.actualizarDesde(c));
    });
    cb.onRemove('criaturas', (_c, id) => {
      const b = this.bichos.get(id);
      if (!b) return;
      this.bichos.delete(id);
      if (b.muriendo) b.morir(); else b.irse();
    });

    cb.onAdd('estructuras', (e, id) => {
      this.crearEstructura(id, e);
      cb.onChange(e, () => {   // la movieron: se vuelve a dibujar en su nuevo lugar
        const s = this.estructuras.get(id);
        if (s && (s.tx !== e.tx || s.ty !== e.ty || s.texto !== e.texto)) { this.borrarEstructura(id); this.crearEstructura(id, e); }
      });
    });
    cb.onAdd('plantas', (pl, llave) => {
      this.crearPlanta(llave, pl);
      cb.onChange(pl, () => this.pintarPlanta(llave, pl));
    });
    cb.onRemove('plantas', (_pl, llave) => this.borrarPlanta(llave));
    cb.onRemove('estructuras', (_e, id) => this.borrarEstructura(id));

    cb.onAdd('jugadores', (j, sid) => {
      const esLocal = sid === sala.sessionId;
      const p = new Personaje(this, { clase: j.clase, nombre: j.nombre, x: j.x, y: j.y, esLocal });
      p.dir = j.dir || 1;
      p.ponerEquipo(j.equipo);
      p.ponerBarca(j.barca);
      this.jugadores.set(sid, p);
      if (esLocal) {
        this.local = p;
        this.cameras.main.startFollow(p.raiz, false, 0.18, 0.18);
        this.cameras.main.centerOn(p.x, p.y);
        this.actualizarChunks(true);
        const stats = () => {
          this.hud.stats({ vida: j.vida, comida: j.comida, agua: j.agua, oxigeno: j.oxigeno ?? 100, abajo: this.mundo.bajoElAgua(p.x, p.y) });
          p.ponerEquipo(j.equipo);
          p.ponerBarca(j.barca);
        };
        cb.onChange(j, stats);
        stats();
      } else {
        cb.onChange(j, () => { p.objetivo.x = j.x; p.objetivo.y = j.y; p.dir = j.dir || 1; p.mov = j.mov; p.ponerEquipo(j.equipo); p.ponerBarca(j.barca); p.raiz.setAlpha(j.ausente ? 0.45 : 1); });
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
      if (teleport) { this.local.mov = false; this.revisarInterior(true); this.sonido?.efecto('puerta'); }
    });
    sala.onMessage('colocado', ({ tipo }) => { this.hud.aviso(`¡${ESTRUCTURAS[tipo].nombre} lista!`); this.sonido?.efecto('colocar'); });
    sala.onMessage('movido', ({ tipo }) => { this.hud.aviso(`${ESTRUCTURAS[tipo].nombre} en su nuevo lugar`); this.sonido?.efecto('colocar'); });
    sala.onMessage('invocado', () => {
      this.hud.aviso('¡El Rey de Cristal despertó!', 3000);
      this.sonido?.efecto('invocar');
      this.temblar(500, 0.006);
    });
    sala.onMessage('jefeDerrotado', () => {
      this.hud.aviso('¡Derrotaste al Rey de Cristal!', 4000);
      this.sonido?.efecto('victoria');
    });
    sala.onMessage('golpeJefe', ({ id, x, y, r, en }) => { this.avisoGolpe(x, y, r, en); this.bichos.get(id)?.pisar(en); });
    sala.onMessage('carga', ({ id, en }) => this.bichos.get(id)?.cargar(en));
    // trueques: el aldeano te enseña sus ofertas; al cambiar, suena y se actualizan
    sala.onMessage('trueques', (d) => { this.trueque?.mostrar(d); this.bichos.get(d.id)?.alertar(); });
    // modo creativo: lo que un generador, letrero o aldeano tiene configurado; las misiones
    sala.onMessage('configuracion', (d) => this.creativoUI?.mostrarEditor(d));
    sala.onMessage('guia', (d) => this.creativoUI?.mostrarGuia(d));
    sala.onMessage('guiaHecha', ({ id, item, n }) => {
      this.creativoUI?.cerrarGuia();
      if (!this.creativoUI?.activo) { this.saqueados.add(id); this.redibujar(id); }
      this.sonido?.efecto('tesoro');
      this.hud.aviso(`¡Misión cumplida! +${n} ${ITEMS[item].nombre}`, 3200);
    });
    sala.onMessage('efectoPocion', ({ tipo, seg }) => {
      this.sonido?.efecto('beber');
      const NOMBRE = { regeneracion: '💖 Regeneración', vision: '🌙 Visión nocturna', fuerza: '💪 Fuerza', piedra: '🪨 Piel de piedra' };
      if (NOMBRE[tipo]) this.hud.aviso(`${NOMBRE[tipo]} por ${seg} segundos`, 2400);
    });
    sala.onMessage('trocado', ({ item, n }) => { this.sonido?.efecto('tesoro'); this.hud.aviso(`+${n} ${ITEMS[item].nombre}`); });
    // altar de runas: destello y, si fuiste tú, te llenas de energía
    sala.onMessage('runa', ({ id, quien }) => {
      const s = this.estructuras.get(id);
      if (s) this.destelloRuna((s.tx + 0.5) * TILE, (s.ty + 0.5) * TILE);
      if (quien === sala.sessionId) { this.sonido?.efecto('invocar'); this.hud.aviso('Las runas brillan · Te llenas de energía'); }
    });
    sala.onMessage('cofre', ({ id, items, botin }) => {
      if (!this.hud.cofreAbierto) this.sonido?.efecto(botin ? 'tesoro' : 'abrir');
      if (botin) this.marcarAbierto(id);   // cofre de botín compartido: se abre como un cofre normal
      this.hud.mostrarCofre(items);
    });
    sala.onMessage('opcionesMundo', ({ compartir }) => { this.compartir = compartir; });
    sala.onMessage('cofreCerrado', () => this.hud.ocultarCofre());
    sala.onMessage('horno', (estado) => { if (!this.hud.hornoAbierto) this.sonido?.efecto('abrir'); this.hud.mostrarHorno(estado); });
    sala.onMessage('hornoCerrado', () => this.hud.ocultarHorno());
    sala.onMessage('suelo', ({ tx, ty, t }) => this.cambioSuelo(`${tx},${ty}`, t));
    sala.onMessage('excavado', ({ tx, ty, vida, max, quien }) => {
      const llave = `${tx},${ty}`;
      if (vida > 0) this.danoSuelo.set(llave, { frac: 1 - vida / max, t: performance.now() });
      else this.danoSuelo.delete(llave);
      if (quien !== sala.sessionId) this.jugadores.get(quien)?.golpear();
      if (quien === sala.sessionId) this.sonido?.efecto('excavar');
      const color = POLVO[this.mundo.tile(tx, ty)] ?? 0xc9925e;
      for (let i = 0; i < 4; i++) {
        const c = this.add.circle((tx + 0.5) * TILE + (Math.random() - 0.5) * 16, (ty + 0.6) * TILE, 3 + Math.random() * 3, color).setStrokeStyle(2, 0x2b1d2e).setDepth((ty + 1) * TILE);
        this.tweens.add({ targets: c, y: c.y - 10 - Math.random() * 10, x: c.x + (Math.random() - 0.5) * 14, alpha: 0, scale: 0.4, duration: 380, onComplete: () => c.destroy() });
      }
    });
    sala.onMessage('botin', ({ id, items }) => {
      this.marcarAbierto(id);
      const texto = items.length ? items.map(([it, n]) => `${n} ${ITEMS[it].nombre.toLowerCase()}`).join(', ') : 'nada… alguien llegó antes';
      this.hud.aviso(`Encontraste: ${texto}`, 4200);
      this.sonido?.efecto('tesoro');
    });
    sala.onMessage('golpe', ({ id, quien, vida, max, herramienta }) => {
      const r = this.recursos.get(id);
      if (r) { this.sacudir(r); this.barraVida(r, vida, max); }
      if (quien !== sala.sessionId) this.jugadores.get(quien)?.golpear(herramienta);
      else this.sonido?.efecto(RECURSOS[r?.rec.tipo]?.herramienta === 'arbol' || r?.rec.tipo === 'arbusto-seco' ? 'madera' : RECURSOS[r?.rec.tipo]?.herramienta === 'roca' || !r ? 'piedra' : 'golpe');
    });
    sala.onMessage('crafteado', ({ item, n }) => {
      this.sonido?.efecto('craftear');
      if (this.local) textoFlotante(this, this.local.x, this.local.y - 74, `+${n} ${ITEMS[item].nombre}`, '#ffe27a');
    });
    sala.onMessage('roto', ({ item }) => this.hud.aviso(`Se rompió tu ${ITEMS[item].nombre.toLowerCase()}`));
    sala.onMessage('aviso', ({ texto }) => this.hud.aviso(texto));
    sala.onMessage('recogido', ({ item, n }) => {
      this.sonido?.efecto('recoger');
      if (this.local) textoFlotante(this, this.local.x, this.local.y - 74, `+${n} ${ITEMS[item].nombre}`);
    });
    sala.onMessage('bebio', () => {
      this.sonido?.efecto('beber');
      if (this.local) textoFlotante(this, this.local.x, this.local.y - 74, '+Agua', '#bfe6ff');
    });
    // ---------- combate ----------
    sala.onMessage('herida', ({ id, dano, vida, max, fuerte }) => {
      const b = this.bichos.get(id);
      if (!b) return;
      b.herido();
      b.mostrarVida(vida, max);
      this.sonido?.efecto(fuerte ? 'fuerte' : 'impacto');
      const lado = this.local ? Math.sign(b.x - this.local.x) || 1 : 0;
      const alto = b.def.alto * (b.cria ? CRIAS.escala : 1);
      if (vida > 0) this.sangre.salpicar(b.x, b.y, alto * 0.55, { tipo: b.tipo, n: fuerte ? 9 : 3 + Math.min(4, dano), fuerza: fuerte ? 1.4 : 0.9, dir: lado });
      if (fuerte && b.x && this.local && Math.hypot(b.x - this.local.x, b.y - this.local.y) < 300) this.temblar(90, 0.004);
      if (!b.def.huye && !b.def.manso && !b.cria) b.enojadaHasta = performance.now() + 20000;
      if (vida <= 0) b.muriendo = true;
      textoFlotante(this, b.x, b.y - b.def.alto - 6, `-${dano}`, '#ffd2d2');
    });
    sala.onMessage('mordida', ({ a, id, dano }) => {
      const quien = this.bichos.get(id);
      quien?.atacar();
      const pj = this.jugadores.get(a);
      if (!pj) return;
      pj.herido();
      this.sangre.salpicar(pj.x, pj.y, 30, { tipo: 'jugador', n: 3 + Math.min(7, Math.round(dano / 2)), fuerza: dano > 10 ? 1.3 : 1, dir: quien ? Math.sign(pj.x - quien.x) || 1 : 0 });
      textoFlotante(this, pj.x, pj.y - 70, `-${dano}`, '#ff6b6b');
      if (a === sala.sessionId) { this.temblar(110, 0.0035); this.sonido?.efecto('dolor'); }
    });
    sala.onMessage('curado', ({ a, n }) => {
      const pj = this.jugadores.get(a);
      if (pj && n > 0) textoFlotante(this, pj.x, pj.y - 70, `+${n}`, '#8ef07e');
    });
    sala.onMessage('ataco', ({ quien, id }) => {
      const pj = this.jugadores.get(quien), b = this.bichos.get(id);
      if (!pj) return;
      if (b) pj.dir = b.x >= pj.x ? 1 : -1;
      pj.golpear();
    });
    sala.onMessage('dash', ({ quien }) => {   // otro jugador hizo dash
      const pj = this.jugadores.get(quien);
      if (!pj) return;
      for (let i = 0; i < 3; i++) this.time.delayedCall(i * 45, () => pj.estela());
      this.polvo(pj.x, pj.y);
    });
    sala.onMessage('acido', (m) => this.lanzarAcido(m));
    // fortalezas: escudo que para el golpe, jefe que llama ayuda o desaparece, y jefe vencido
    sala.onMessage('bloqueo', ({ id }) => {
      const b = this.bichos.get(id);
      if (!b) return;
      this.sonido?.efecto('piedra');
      const ch = this.add.star(b.x, b.y - b.def.alto * 0.5, 5, 4, 10, 0xffffff).setDepth(b.y + 40);
      this.tweens.add({ targets: ch, scale: 1.8, alpha: 0, angle: 90, duration: 260, onComplete: () => ch.destroy() });
    });
    sala.onMessage('invoca', ({ id }) => {
      const b = this.bichos.get(id);
      if (!b) return;
      this.sonido?.efecto('invocar');
      if (this.local && Math.hypot(b.x - this.local.x, b.y - this.local.y) < 700) this.hud.aviso(`${b.def.nombre} llama a sus guardias`, 2200);
    });
    sala.onMessage('salto', ({ id, x0, y0, x, y }) => {
      for (const [px, py] of [[x0, y0], [x, y]]) for (let k = 0; k < 12; k++) {
        const ch = this.add.circle(px + (Math.random() - 0.5) * 30, py - Math.random() * 60, 3 + Math.random() * 3, k % 2 ? 0xc58cff : 0x3a2050, 0.9).setDepth(py + 40);
        this.tweens.add({ targets: ch, y: ch.y - 20, alpha: 0, duration: 500, onComplete: () => ch.destroy() });
      }
      const b = this.bichos.get(id);
      if (b) { b.x = x; b.y = y; }
      this.sonido?.efecto('esquivo');
    });
    sala.onMessage('jefeVencido', ({ tipo, quien, x, y }) => {
      this.sonido?.efecto('victoria');
      this.hud.aviso(`¡${quien} derrotó a ${CRIATURAS[tipo].nombre}! Su tesoro está abierto`, 4000);
      for (let k = 0; k < 24; k++) {
        const ch = this.add.star(x, y - 40, 5, 3, 7, [0xffd34d, 0xffffff, 0xff8fd1][k % 3]).setDepth(y + 60);
        const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 80;
        this.tweens.add({ targets: ch, x: x + Math.cos(a) * d, y: y - 40 + Math.sin(a) * d, alpha: 0, angle: 180, duration: 900 + Math.random() * 400, onComplete: () => ch.destroy() });
      }
    });
    sala.onMessage('efectos', ({ lista }) => { this.efectosLista = lista; this.hud.efectos(lista); });
    sala.onMessage('esquivo', ({ a }) => {
      const pj = this.jugadores.get(a);
      if (!pj) return;
      textoFlotante(this, pj.x, pj.y - 70, '¡Esquivado!', '#bfe6ff');
      if (a === sala.sessionId) this.sonido?.efecto('esquivo');
    });
    sala.onMessage('miedo', ({ texto }) => {
      this.hud.aviso(texto, 4200);
      this.sonido?.efecto('tension');
    });
    sala.onMessage('disparo', ({ quien, id, proyectil }) => {
      const pj = this.jugadores.get(quien), b = this.bichos.get(id);
      if (!pj || !b) return;
      pj.dir = b.x >= pj.x ? 1 : -1;
      pj.golpear();
      this.lanzarProyectil(pj, b, proyectil, CLASES[pj.clase]?.ataque.area);
    });

    sala.onMessage('desmayo', ({ x, y, cama }) => {
      if (this.local) { this.local.x = x; this.local.y = y; }
      this.quitarAnzuelo();
      this.sonido?.efecto('desmayo');
      this.hud.aviso(cama ? 'Te desmayaste… despiertas en tu cama' : 'Te desmayaste… despiertas junto al estanque', 3200);
    });
    // ---------- granja, ovejas y pesca ----------
    sala.onMessage('plantado', ({ tipo }) => { this.sonido?.efecto('plantar'); this.hud.aviso(tipo === 'trigo' ? 'Sembraste trigo' : 'Plantaste un árbol'); });
    sala.onMessage('cosechado', ({ quien }) => {
      if (quien === sala.sessionId) this.sonido?.efecto('cosechar');
      else this.jugadores.get(quien)?.golpear();
    });
    sala.onMessage('golpePlanta', ({ tx, ty, vida, max, quien }) => {
      const v = this.plantasVista.get(`${tx},${ty}`);
      if (v) { this.sacudir(v); this.barraVida(v, vida, max); }
      if (quien === sala.sessionId) this.sonido?.efecto('madera');
      else this.jugadores.get(quien)?.golpear();
    });
    sala.onMessage('trasquilado', ({ quien }) => {
      if (quien === sala.sessionId) this.sonido?.efecto('tijeras');
      else this.jugadores.get(quien)?.golpear();
    });
    sala.onMessage('pesca', (m) => this.alPescar(m));
  }

  // Lo que lanzan el arquero, el mago y la científica. Solo es la animación:
  // el daño lo decide el servidor.
  lanzarProyectil(pj, b, tipo, area) {
    const x0 = pj.x + pj.dir * 12, y0 = pj.y - 30;
    const x1 = b.x, y1 = b.y - Math.min(b.def.alto * 0.5, 24) + (b.tipo === 'murcielago' ? -18 : 0);
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const img = this.add.image(x0, y0, `efecto-${tipo}`).setScale(0.55).setDepth(1e6 - 4);
    const ang = Math.atan2(y1 - y0, x1 - x0);
    if (tipo === 'flecha') img.setRotation(ang);
    const arco = tipo === 'frasco' ? Math.min(40, dist * 0.3) : 0;
    const prog = { t: 0 };
    this.tweens.add({
      targets: prog, t: 1, duration: Math.max(80, (dist / VELOCIDAD_PROYECTIL) * 1000),
      onUpdate: () => {
        img.setPosition(x0 + (x1 - x0) * prog.t, y0 + (y1 - y0) * prog.t - Math.sin(Math.PI * prog.t) * arco);
        if (tipo !== 'flecha') img.rotation += 0.25;
      },
      onComplete: () => {
        img.destroy();
        const r = area || 14;
        const color = tipo === 'magia' ? 0xc58cff : tipo === 'frasco' ? 0x5ad17a : 0xffffff;
        const anillo = this.add.circle(x1, y1, r, color, 0.35).setStrokeStyle(3, color).setDepth(1e6 - 4).setScale(0.3);
        this.tweens.add({ targets: anillo, scale: 1, alpha: 0, duration: 320, ease: 'Cubic.easeOut', onComplete: () => anillo.destroy() });
      },
    });
  }

  esPeligroso(b) {
    const a = b.def.agresivo;
    if (b.cria) return false;
    return a === 'siempre' || (a === 'noche' && esDeNoche(this.sala.state.hora ?? 720)) || b.enojadaHasta > performance.now() || b.animo === 3;
  }

  // Oscurece de noche dejando luz alrededor de tu personaje. Es una capa encima del juego.
  pintarNoche() {
    const hora = this.sala.state.hora ?? 720;
    if (hora !== this.horaVista) { this.horaVista = hora; this.hud.reloj(hora, esDeNoche(hora)); }
    // en las cuevas siempre está oscuro; en las casas nunca. Con antorcha ves más lejos.
    const zona = typeof this.dentro === 'string' ? this.dentro[0] : null;
    const enCasa = typeof this.dentro === 'number', enLaCueva = zona === 'c' || zona === 'p' || zona === 'a', abajo = zona === 'm' || zona === 'b';
    const casaVieja = enCasa && this.casaVieja === this.dentro;
    // llevas antorchas (1) o una linterna (2) en la barra
    const nivel = Math.max(0, ...(this.hud.inventarioActual ?? []).slice(0, CASILLAS_INVENTARIO).map((c) => (c && ITEMS[c.item]?.luz) || 0));
    const luz = nivel > 0, mas = nivel > 1 ? 1.35 : 1;
    let osc = 0, r1 = 45, r2 = 170;
    const tinte = abajo ? '10, 60, 110' : zona === 'a' ? '30, 8, 48' : '14, 16, 52';
    if (enLaCueva && this.cuevaVista?.mazmorra) { osc = 0.82; r1 = luz ? 100 : 50; r2 = luz ? 320 : 170; }   // la mazmorra tiene antorchas: algo se ve
    else if (enLaCueva) { osc = zona === 'c' ? 0.9 : 0.94; r1 = luz ? 80 : 26; r2 = luz ? 290 : 115; }
    else if (casaVieja) { osc = 0.62; r1 = luz ? 90 : 40; r2 = luz ? 300 : 190; }
    else if (abajo) { osc = zona === 'm' ? 0.6 : 0.45; r1 = luz ? 110 : 70; r2 = luz ? 340 : 260; }
    else if (!enCasa && this.local) { osc = oscuridad(hora) * 0.8; if (luz) { r1 = 90; r2 = 300; } }
    r1 *= mas; r2 *= mas;
    if (this.efectosLista?.includes('vision') && !enCasa) { osc *= 0.4; r1 = Math.max(r1, 160); r2 = Math.max(r2, 460); }   // poción de visión nocturna
    this.luz = { osc, r1, r2, zona, enCasa };
    let estilo = 'o0';
    if (osc > 0.01) {
      const cam = this.cameras.main, z = cam.zoom / this.dpr, v = cam.worldView;
      // luces en el mundo: [x, y, r1, r2, fuerza, color]. Tú primero y luego lo que alumbra cerca
      // (antorchas, fogatas, faroles, lo que brilla del bosque encantado; en las cuevas, sus brillos)
      const tuColor = nivel > 1 ? 0xffe6b0 : luz ? 0xffc27a : 0xb4c6ff;
      const fuentes = [[this.local.x, this.local.y - 24, r1, r2, luz || enCasa ? 1 : 0.85, tuColor]];
      const enPantalla = (x, y, r) => x > v.x - r && x < v.right + r && y > v.y - r && y < v.bottom + r;
      if (!enCasa && osc > 0.2) {
        for (const s of this.estructuras.values()) {
          const L = LUCES[s.tipo];
          if (!L) continue;
          const x = (s.tx + L.dx) * TILE, y = (s.ty + L.dy) * TILE, R = L.radio * 1.9;
          if (enPantalla(x, y, R)) fuentes.push([x, y, L.radio * 0.45, R, 1, COLOR_LUZ[L.color ?? L.clase] ?? 0xffc27a]);
        }
        for (const { rec: r } of this.recursos.values()) {   // lo que brilla solo (bosque encantado)
          const B = RECURSOS[r.tipo]?.brilla;
          if (B && !this.agotados.has(r.id) && enPantalla(r.x, r.y, B * 1.8)) fuentes.push([r.x, r.y - 20, B * 0.3, B * 1.8, 0.7, r.tipo === 'flor-luna' ? 0xdfe9ff : 0xc9a8ff]);
        }
        const brillos = this.cuevaVista?.brillos;
        if (brillos && (zona === 'c' || zona === 'p' || zona === 'a')) {
          for (const b of brillos) {
            const R = (b.tipo === 'antorcha' ? 170 : b.tipo === 'cristal' ? 90 : 0) * (b.tam ?? 1);
            if (R && enPantalla(b.x, b.y, R)) fuentes.push([b.x, b.y - 8, R * 0.25, R, b.tipo === 'antorcha' ? 1 : 0.6, b.tipo === 'antorcha' ? 0xffa45a : 0x7fdcff]);
          }
        }
      }
      // las más cercanas a ti primero (las luces con relieve usan solo las primeras)
      const yo = fuentes[0];
      if (fuentes.length > 2) fuentes.splice(1, fuentes.length - 1, ...fuentes.slice(1).sort((a, b) => Math.hypot(a[0] - yo[0], a[1] - yo[1]) - Math.hypot(b[0] - yo[0], b[1] - yo[1])));
      if (this.graficos?.noche(osc, tinte, fuentes, enCasa)) {   // luces con relieve: la capa de oscuridad no hace falta
        if (this.estiloNoche !== 'luz') this.capaNoche.style.opacity = '0';
        this.estiloNoche = 'luz';
        return;
      }
      const luces = fuentes.map(([x, y, a, b, f]) => [(x - v.x) * z, (y - v.y) * z, z * a, z * b, f]);
      estilo = luces.map((l) => l.map((n) => Math.round(n * 10)).join(',')).join('|') + osc.toFixed(2) + tinte;
      if (estilo !== this.estiloNoche) this.dibujarNoche(luces, osc, tinte);
    } else {
      this.graficos?.noche(0, tinte, [], enCasa);
      if (estilo !== this.estiloNoche) this.capaNoche.style.opacity = '0';
    }
    this.estiloNoche = estilo;
  }

  // La capa de la noche: un canvas chico (1/4 de la pantalla, se estira suave) lleno de oscuridad
  // con un hueco por cada luz. Donde se juntan dos luces se ve todavía más.
  dibujarNoche(luces, osc, tinte) {
    const c = this.capaNoche, Q = 4;
    const w = Math.ceil(window.innerWidth / Q), h = Math.ceil(window.innerHeight / Q);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const ctx = c.getContext('2d');
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = `rgba(${tinte}, .94)`;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-out';
    for (const [x, y, r1, r2, f] of luces) {
      const R = Math.max(1, r2 / Q), g = ctx.createRadialGradient(x / Q, y / Q, 0, x / Q, y / Q, R);
      g.addColorStop(0, `rgba(0,0,0,${f})`);
      g.addColorStop(Math.min(0.95, r1 / r2), `rgba(0,0,0,${f})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x / Q - R, y / Q - R, R * 2, R * 2);
    }
    c.style.opacity = osc.toFixed(2);
  }

  // Ojos que brillan en la oscuridad: los bichos peligrosos que están fuera de tu luz.
  // A veces, de noche, "algo" te mira desde lejos y se va.
  pintarOjos() {
    const luz = this.luz, vistos = new Set();
    if (this.local && luz && luz.osc > 0.35 && !luz.enCasa && luz.zona !== 'm' && luz.zona !== 'b') {
      const cam = this.cameras.main, z = cam.zoom / this.dpr;
      for (const b of this.bichos.values()) {
        if (b.muriendo || b.def.acuatico || !this.esPeligroso(b)) continue;
        const d = Math.hypot(b.x - this.local.x, b.y - this.local.y);
        const borde = Math.max(luz.r1 * 1.6, luz.r2 * 0.8);   // donde ya casi no se ve
        if (d < borde || d > 520) continue;
        vistos.add(b.id);
        const alto = b.def.alto * (b.cria ? CRIAS.escala : 1);
        this.ponerOjos(b.id, (b.x - cam.worldView.x) * z, (b.y - alto * 0.72 - cam.worldView.y) * z, z, COLOR_OJOS[b.tipo] ?? '#ff3b3b', Math.min(1, (d - borde) / 60));
      }
      // algo te mira
      const ahora = performance.now();
      if (!this.ojosFalsos && luz.osc > 0.5 && Math.random() < 0.0012) {
        const ang = Math.random() * Math.PI * 2, r = 190 + Math.random() * 120;
        this.ojosFalsos = { x: this.local.x + Math.cos(ang) * r, y: this.local.y + Math.sin(ang) * r * 0.7 - 20, hasta: ahora + 2600 };
        if (Math.random() < 0.5) this.sonido?.efecto('crujido');
      }
      if (this.ojosFalsos) {
        const f = this.ojosFalsos;
        if (ahora > f.hasta || Math.hypot(f.x - this.local.x, f.y - this.local.y) < luz.r2 * 0.9) this.ojosFalsos = null;
        else { vistos.add('falsos'); this.ponerOjos('falsos', (f.x - cam.worldView.x) * z, (f.y - cam.worldView.y) * z, z, '#ffe27a', Math.min(1, (f.hasta - ahora) / 500)); }
      }
    }
    // las fogatas alumbran de noche
    if (this.local && luz && luz.osc > 0.3 && !luz.enCasa && !luz.zona) {
      const cam = this.cameras.main, z = cam.zoom / this.dpr;
      for (const [id, s] of this.estructuras) {
        const L = LUCES[s.tipo];
        if (!L) continue;
        const x = (s.tx + L.dx) * TILE, y = (s.ty + L.dy) * TILE;
        if (Math.abs(x - this.local.x) > 700 || Math.abs(y - this.local.y) > 500) continue;
        vistos.add('f' + id);
        this.ponerLuz('f' + id, (x - cam.worldView.x) * z, (y - cam.worldView.y) * z, z, luz.osc, L.clase, L.radio, L.color);
      }
    }
    // árboles, hongos y flores del bosque encantado: un brillo lila
    if (this.local && luz && luz.osc > 0.3 && !luz.enCasa && !luz.zona) {
      const cam = this.cameras.main, z = cam.zoom / this.dpr, v = cam.worldView;
      let n = 0;
      for (const { rec: r } of this.recursos.values()) {
        const B = RECURSOS[r.tipo]?.brilla;
        if (!B || n >= 30 || this.agotados.has(r.id) || r.x < v.x - B || r.x > v.right + B || r.y < v.y - B || r.y > v.bottom + B + 60) continue;
        n++;
        vistos.add('r' + r.id);
        this.ponerLuz('r' + r.id, (r.x - v.x) * z, (r.y - ALTO_RECURSO[r.tipo] * 0.55 - v.y) * z, z, luz.osc, 'luz-cristal', B, r.tipo === 'flor-luna' ? '#dfe9ff' : '#d4bfff');
      }
    }
    // los cristales y hongos de las cuevas brillan en la oscuridad
    const brillos = this.cuevaVista?.brillos;
    if (this.local && luz && brillos && (luz.zona === 'c' || luz.zona === 'p' || luz.zona === 'a')) {
      const cam = this.cameras.main, z = cam.zoom / this.dpr, v = cam.worldView;
      let n = 0;
      for (let k = 0; k < brillos.length && n < 40; k++) {
        const b = brillos[k];
        if (b.x < v.x - 60 || b.x > v.right + 60 || b.y < v.y - 60 || b.y > v.bottom + 60) continue;
        n++;
        const id = `b${this.cuevaVista.lugar}-${k}`;
        vistos.add(id);
        this.ponerLuz(id, (b.x - v.x) * z, (b.y - 8 - v.y) * z, z, luz.osc, 'luz-cristal', (b.tipo === 'antorcha' ? 95 : b.tipo === 'cristal' ? 70 : 40) * (b.tam ?? 1), b.color);
      }
    }
    for (const [id, el] of this.ojosVistos) if (!vistos.has(id)) { el.remove(); this.ojosVistos.delete(id); }
  }

  ponerLuz(id, x, y, z, osc, clase = 'luz-fuego', radio = 120, color = null) {
    let el = this.ojosVistos.get(id);
    if (!el) {
      el = document.createElement('div');
      el.className = clase;
      if (color) {
        const [r, g, b] = [1, 3, 5].map((k) => parseInt(color.slice(k, k + 2), 16));
        el.style.background = `radial-gradient(circle, rgba(${r},${g},${b},.85) 0, rgba(${r},${g},${b},.3) 34%, rgba(${r},${g},${b},0) 70%)`;
      }
      el.style.animationDelay = `${-Math.random() * 3}s`;
      this.capaOjos.appendChild(el);
      this.ojosVistos.set(id, el);
    }
    const r = Math.round(radio * z);
    el.style.width = el.style.height = `${r * 2}px`;
    el.style.opacity = Math.min(1, osc * 1.1).toFixed(2);
    el.style.transform = `translate(${Math.round(x - r)}px, ${Math.round(y - r)}px)`;
  }

  ponerOjos(id, x, y, z, color, opacidad) {
    let el = this.ojosVistos.get(id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'ojos';
      el.innerHTML = '<i></i><i></i>';
      el.style.animationDelay = `${-Math.random() * 4}s`;
      this.capaOjos.appendChild(el);
      this.ojosVistos.set(id, el);
    }
    el.style.setProperty('--c', color);
    el.style.setProperty('--t', `${Math.max(3, Math.round(4 * z))}px`);
    el.style.setProperty('--sep', `${Math.round(5 * z)}px`);
    el.style.opacity = opacidad.toFixed(2);
    el.style.transform = `translate(${Math.round(x - 7 * z)}px, ${Math.round(y)}px)`;
  }

  // Sonidos que no sabes de dónde vienen: de noche afuera y siempre en las cuevas.
  ambiente() {
    const ahora = performance.now(), luz = this.luz;
    this.sonido?.grillos(!!luz && !luz.zona && !luz.enCasa && luz.osc > 0.3);
    // al llegar a un sitio (aldea, puerto, ruinas, runas, pueblo olvidado) se anuncia; en el Pueblo
    // olvidado graznan los cuervos y cruje la madera (también de día)
    const aqui = !luz?.zona && this.local ? this.sitios.find((s) => Math.hypot(s.x - this.local.x, s.y - this.local.y) < s.radio * TILE) : null;
    if (aqui && aqui.id !== this.sitioActual?.id) {
      this.hud.aviso(`${aqui.nombre} · ${SITIOS[aqui.tipo].aviso}`, 3200);
      this.sonido?.efecto(aqui.tipo === 'olvidado' || aqui.tipo === 'ruinas' ? 'tension' : aqui.tipo === 'runas' ? 'invocar' : 'tesoro');
    }
    this.sitioActual = aqui;
    if (aqui?.tipo === 'olvidado' && !luz.enCasa && ahora > (this.proximoCuervo ?? 0)) {
      this.proximoCuervo = ahora + 5000 + Math.random() * 9000;
      this.sonido?.efecto(Math.random() < 0.7 ? 'cuervo' : 'crujido');
    }
    if (ahora < this.proximoAmbiente || !luz || luz.enCasa) return;
    this.proximoAmbiente = ahora + 16000 + Math.random() * 26000;
    if (luz.zona === 'c' || luz.zona === 'p' || luz.zona === 'a') {
      this.sonido?.efecto(['goteo', 'goteo', 'susurro', 'crujido'][Math.floor(Math.random() * 4)]);
    } else if (!luz.zona && luz.osc > 0.4) {
      this.sonido?.efecto(['ulular', 'aullido', 'crujido', 'cuervo', 'ulular'][Math.floor(Math.random() * 5)]);
    }
  }

  // Al cruzar a otro bioma, su nombre y su regla.
  revisarBioma(dt) {
    if (!this.mundo.biomas || this.dentro !== null) return;
    this.relojBioma -= dt;
    if (this.relojBioma > 0) return;
    this.relojBioma = 500;
    const b = this.mundo.bioma(Math.floor(this.local.x / TILE), Math.floor(this.local.y / TILE));
    if (b === this.biomaVisto) return;
    const primero = this.biomaVisto === null;
    this.biomaVisto = b;
    if (!primero || b !== 'pradera') this.hud.aviso(`${BIOMAS[b].nombre}${AVISO_BIOMA[b] ? ` · ${AVISO_BIOMA[b]}` : ''}`, 3600);
  }

  // Vida muy baja: pantalla roja que late, colores apagados y el corazón se oye.
  revisarCritico(dt) {
    const vida = this.sala.state.jugadores.get(this.sala.sessionId)?.vida ?? 100;
    const critico = vida > 0 && vida <= 10;
    if (critico !== this.critico) { this.critico = critico; document.body.classList.toggle('critico', critico); }
    if (!critico) return;
    this.relojLatido -= dt;
    if (this.relojLatido <= 0) { this.relojLatido = 950; this.sonido?.efecto('latido'); }
  }

  // Lo que lanzan las criaturas: arqueros, muñecos de nieve y jefes: flecha, nieve, fuego, magia, arena o bala.
  lanzarProyectilCriatura({ id, x0, y0, x1, y1, t, p, r, c }) {
    this.bichos.get(id)?.escupir();
    const cerca = this.local && Math.hypot(x0 - this.local.x, y0 - this.local.y) < 520;
    if (cerca) this.sonido?.efecto(p === 'flecha' ? 'ataque' : 'lanzar');
    const COL = { flecha: 0xc9a06b, nieve: 0xf4fbff, fuego: 0xff7a2a, magia: 0xc58cff, arena: 0xe6c98a, bala: 0x3a3a4a };
    const col = COL[p] ?? 0xffffff;
    const marca = this.add.ellipse(x1, y1, r * 2, r * 1.2).setStrokeStyle(3, p === 'flecha' ? 0xff5a5a : col, 0.9).setFillStyle(col, 0.12).setDepth(-1e5 + 4);
    this.tweens.add({ targets: marca, scale: 0.7, yoyo: true, repeat: -1, duration: 220 });
    let cosa;
    if (p === 'flecha') {
      cosa = this.add.rectangle(x0, y0, 20, 3, col).setStrokeStyle(1.5, 0x2b1d2e).setRotation(Math.atan2(y1 - y0, x1 - x0));
    } else {
      cosa = this.add.circle(x0, y0, p === 'bala' ? 7 : p === 'fuego' ? 9 : 7, col).setStrokeStyle(3, 0x2b1d2e);
      if (p === 'fuego' || p === 'magia') this.tweens.add({ targets: cosa, scale: 1.25, yoyo: true, repeat: -1, duration: 120 });
    }
    const alto = p === 'flecha' ? 8 : 20 + Math.hypot(x1 - x0, y1 - y0) * 0.15;
    let n = 0;
    this.tweens.addCounter({
      from: 0, to: 1, duration: t, ease: 'Linear',
      onUpdate: (tw) => {
        const k = tw.getValue();
        cosa.setPosition(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - Math.sin(Math.PI * k) * alto).setDepth(y0 + (y1 - y0) * k + 20);
        if (p !== 'flecha' && ++n % 2 === 0) {   // estela
          const g = this.add.circle(cosa.x, cosa.y, p === 'fuego' ? 5 : 3, p === 'fuego' ? 0xffb020 : col, 0.8).setDepth(cosa.depth - 1);
          this.tweens.add({ targets: g, alpha: 0, scale: 0.3, y: g.y - (p === 'fuego' ? 8 : 0), duration: 320, onComplete: () => g.destroy() });
        }
      },
      onComplete: () => {
        cosa.destroy(); marca.destroy();
        if (this.local && Math.hypot(x1 - this.local.x, y1 - this.local.y) < 420) this.sonido?.efecto(p === 'flecha' ? 'golpe' : 'impacto');
        for (let k = 0; k < (p === 'flecha' ? 3 : 9); k++) {   // chispas al caer
          const ch = this.add.circle(x1, y1, 2 + Math.random() * 3, p === 'fuego' ? (k % 2 ? 0xffb020 : 0xff5a2a) : col, 0.9).setDepth(y1 + 30);
          const a = Math.random() * Math.PI * 2, d = 10 + Math.random() * r;
          this.tweens.add({ targets: ch, x: x1 + Math.cos(a) * d, y: y1 + Math.sin(a) * d * 0.6 - 6, alpha: 0, duration: 380 + Math.random() * 200, onComplete: () => ch.destroy() });
        }
        if (c) {   // fuego: el suelo se queda ardiendo un rato
          const charco = this.add.ellipse(x1, y1, c.r * 2, c.r * 1.2, 0xff5a2a, 0.45).setStrokeStyle(2, 0xffb020, 0.8).setDepth(-1e5 + 4);
          const llamas = this.time.addEvent({
            delay: 160, repeat: Math.floor(c.d / 160) - 2,
            callback: () => {
              const f = this.add.circle(x1 + (Math.random() - 0.5) * c.r * 1.4, y1 + (Math.random() - 0.5) * c.r * 0.7, 3 + Math.random() * 3, Math.random() < 0.5 ? 0xffb020 : 0xff5a2a, 0.9).setDepth(y1 + 10);
              this.tweens.add({ targets: f, y: f.y - 14, alpha: 0, scale: 0.4, duration: 450, onComplete: () => f.destroy() });
            },
          });
          this.tweens.add({ targets: charco, alpha: 0, delay: c.d - 600, duration: 600, onComplete: () => { charco.destroy(); llamas.remove(); } });
        }
      },
    });
  }

  // Ácido del sapo: marca verde donde va a caer, un globo que vuela en arco y un charco que burbujea.
  lanzarAcido({ id, x0, y0, x1, y1, t, p, r, c }) {
    if (p && p !== 'acido') return this.lanzarProyectilCriatura({ id, x0, y0, x1, y1, t, p, r, c });
    const b = this.bichos.get(id);
    b?.escupir();
    if (this.local && Math.hypot(x0 - this.local.x, y0 - this.local.y) < 500) this.sonido?.efecto('escupe');
    const charco = CRIATURAS.sapo.charco, radio = CRIATURAS.sapo.escupe.radio;
    const marca = this.add.ellipse(x1, y1, radio * 2, radio * 1.2).setStrokeStyle(3, 0xa6ff4d, 0.9).setFillStyle(0xa6ff4d, 0.12).setDepth(-1e5 + 4);
    this.tweens.add({ targets: marca, scale: 0.7, yoyo: true, repeat: -1, duration: 220 });
    const bola = this.add.circle(x0, y0, 6, 0xa6ff4d).setStrokeStyle(3, 0x2b1d2e).setDepth(y0 + 20);
    const alto = 24 + Math.hypot(x1 - x0, y1 - y0) * 0.18;
    let gota = 0;
    this.tweens.addCounter({
      from: 0, to: 1, duration: t, ease: 'Linear',
      onUpdate: (tw) => {
        const k = tw.getValue();
        bola.setPosition(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - Math.sin(Math.PI * k) * alto).setDepth(y0 + (y1 - y0) * k + 20);
        if (++gota % 3 === 0) {   // va goteando
          const g = this.add.circle(bola.x, bola.y, 2.5, 0xa6ff4d, 0.9).setDepth(bola.depth - 1);
          this.tweens.add({ targets: g, y: g.y + 10, alpha: 0, duration: 300, onComplete: () => g.destroy() });
        }
      },
      onComplete: () => {
        bola.destroy(); marca.destroy();
        if (this.local && Math.hypot(x1 - this.local.x, y1 - this.local.y) < 400) this.sonido?.efecto('acido');
        this.sangre.salpicar(x1, y1, 4, { tipo: 'sapo', n: 7, fuerza: 0.9 });
        const ch = this.add.ellipse(x1, y1, charco.radio * 2, charco.radio * 1.2, 0x7fd62e, 0.55).setStrokeStyle(2, 0xa6ff4d, 0.8).setDepth(-1e5 + 4);
        const burbujas = this.time.addEvent({
          delay: 180, repeat: Math.floor(charco.dura / 180) - 2,
          callback: () => {
            const bx = x1 + (Math.random() - 0.5) * charco.radio * 1.4, by = y1 + (Math.random() - 0.5) * charco.radio * 0.7;
            const bu = this.add.circle(bx, by, 1.5 + Math.random() * 2.5).setStrokeStyle(1.5, 0xd4ff5a, 0.9).setDepth(-1e5 + 5);
            this.tweens.add({ targets: bu, y: by - 6, scale: 1.6, alpha: 0, duration: 420, onComplete: () => bu.destroy() });
          },
        });
        this.tweens.add({ targets: ch, alpha: 0, delay: charco.dura - 700, duration: 700, onComplete: () => { burbujas.remove(); ch.destroy(); } });
      },
    });
  }

  // Dash: avanza rápido hacia donde caminas (o hacia donde miras), con siluetas atrás.
  dash() {
    const yo = this.local;
    const ahora = performance.now();
    if (!yo || this.dashando || yo.enBarca || this.colocando || ahora - this.ultimoDash < DASH.espera) return;
    if ((this.sala.state.jugadores.get(this.sala.sessionId)?.vida ?? 0) <= 0) return;
    let { x, y } = this.controles.leer();
    if (!x && !y) { x = this.mirada.x || yo.dir; y = this.mirada.y; }
    const d = Math.hypot(x, y) || 1;
    this.ultimoDash = ahora;
    this.dashando = { vx: x / d, vy: y / d, resta: DASH.duracion, estela: 0 };
    this.sala.send('dash');
    this.sonido?.efecto('dash');
    this.polvo(yo.x, yo.y);
  }

  moverDash(yo, dt) {
    const dd = this.dashando, paso = DASH.distancia * Math.min(dt, dd.resta) / DASH.duracion;
    const [nx, ny] = this.mundo.mover(yo.x, yo.y, dd.vx * paso, dd.vy * paso, this.agotados, this.bloqueadas, false);
    yo.mov = true;
    yo.x = nx; yo.y = ny;
    if (Math.abs(dd.vx) > 0.2) yo.dir = dd.vx > 0 ? 1 : -1;
    dd.estela -= dt;
    if (dd.estela <= 0) { dd.estela = 40; yo.estela(); }
    dd.resta -= dt;
    if (dd.resta <= 0) this.dashando = null;
  }

  polvo(x, y) {
    for (let i = 0; i < 5; i++) {
      const c = this.add.circle(x + (Math.random() - 0.5) * 16, y - 2, 4 + Math.random() * 4, 0xe9dcc4, 0.85).setDepth(y - 1);
      this.tweens.add({ targets: c, x: c.x + (Math.random() - 0.5) * 30, y: c.y - 6 - Math.random() * 8, scale: 0.2, alpha: 0, duration: 380 + Math.random() * 200, onComplete: () => c.destroy() });
    }
  }

  // ---------- construcciones ----------
  crearEstructura(id, e) {
    const ed = ESTRUCTURAS[e.tipo];
    for (const [cx, cy] of casillasDe(e.tipo, e.tx, e.ty)) (ed.pasable ? this.pisables : this.bloqueadas).add(cx + ',' + cy);
    const x = (e.tx + ed.ancho / 2) * TILE, y = (e.ty + ed.alto) * TILE;
    let textura = TEXTURA_ESTRUCTURA[e.tipo] ?? e.tipo;
    if (e.tipo === 'cofre-olvidado' && this.saqueados.has(id)) textura = 'cofre-viejo-abierto';
    if (e.tipo === 'cofre-premio' && this.saqueados.has(id)) textura = 'cofre-premio-abierto';
    if (ed.pasarela) {   // muelle o cubierta: se camina encima; si abajo no sigue, se ven los pilotes (o el casco)
      this.mundo.pasarela(e.tx, e.ty, true);
      if (!this.mundo.esPasarela(e.tx, e.ty + 1)) textura = `${e.tipo}-borde`;
      const arriba = this.muelleEn(e.tx, e.ty - 1);
      if (arriba) arriba.img.setTexture(arriba.tipo);
    }
    const img = this.add.image(x, y, textura).setOrigin(0.5, ORIGEN_ESTRUCTURA[e.tipo]).setScale(ESCALA)
      .setDepth(ed.pasable && !ed.erguido ? -1e5 - 1 : y - (e.tipo === 'cofre' || e.tipo === 'cofre-olvidado' || e.tipo === 'cofre-premio' ? 2 : 0));
    const extras = [];
    if (ed.casa) {
      const vieja = e.tipo === 'casa-vieja';
      if (e.tipo === 'casa' || vieja) extras.push(this.add.text(x, y - 112, vieja ? 'Casa abandonada' : `Casa de ${e.dueno}`, estiloLetrero).setOrigin(0.5, 1).setResolution(2).setDepth(y + 1).setAlpha(vieja ? 0.75 : 1));
      const o = this.mundo.origenInterior(e.lugar);
      extras.push(this.add.image(o.x, o.y, vieja ? 'interior-viejo' : 'interior').setOrigin(0).setDepth(-1e6));
    }
    if (e.tipo === 'letrero') extras.push(this.add.text(x, y - 34, e.dueno, estiloLetrero).setOrigin(0.5, 1).setResolution(2).setDepth(y + 1));
    if (e.tipo === 'fogata') this.tweens.add({ targets: img, scaleY: ESCALA * 1.06, scaleX: ESCALA * 0.97, duration: 180, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (e.tipo === 'cofre-pirata' && this.saqueados.has(id)) img.setAlpha(0.6);
    if (e.tipo === 'antorcha') this.tweens.add({ targets: img, scaleX: ESCALA * 0.94, duration: 140 + Math.random() * 60, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (e.tipo === 'cristal-flotante') this.tweens.add({ targets: img, y: y - 4, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // modo creativo: el letrero dice lo que escribieron; el aldeano con misión respira y tiene su «!»
    if (e.tipo === 'cartel' && e.texto) extras.push(this.add.text(x, y - 34, e.texto, { ...estiloLetrero, align: 'center', wordWrap: { width: 170 } }).setOrigin(0.5, 1).setResolution(2).setDepth(y + 1));
    if (e.tipo === 'guia') {
      this.tweens.add({ targets: img, scaleY: ESCALA * 1.03, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      extras.push(this.add.text(x, y - 60, e.texto || 'Aldeano', estiloLetrero).setOrigin(0.5, 1).setResolution(2).setDepth(y + 1));
      const hecha = this.saqueados.has(id);
      const marca = this.add.text(x, y - 74, hecha ? '✓' : '!', { ...estiloLetrero, fontSize: '18px', color: hecha ? '#7be36b' : '#ffd34d' }).setOrigin(0.5, 1).setResolution(2).setDepth(y + 2);
      if (!hecha) this.tweens.add({ targets: marca, y: y - 78, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      extras.push(marca);
    }
    if (ed.oculto) { img.setVisible(!!this.creativoUI?.activo); img.setAlpha(0.85); }   // el generador solo se ve en creativo
    this.estructuras.set(id, { tipo: e.tipo, tx: e.tx, ty: e.ty, lugar: e.lugar, dueno: e.dueno, texto: e.texto, img, extras });
    if (e.tipo === 'pozo') this.pozos = [...this.estructuras.values()].filter((q) => q.tipo === 'pozo');
    if (ed.pasarela) this.muelles.set(e.tx + ',' + e.ty, id);
    if (this.colocando) this.actualizarColocar();
  }

  muelleEn(tx, ty) { const id = this.muelles.get(tx + ',' + ty); return id ? this.estructuras.get(id) : null; }

  // ¿Hay una construcción de ese tipo cerca de ti? (ej.: la mesa de pociones para craftear pociones)
  estructuraCerca(tipo, r = 3) {
    if (!this.local) return false;
    for (const s of this.estructuras.values()) if (s.tipo === tipo && Math.hypot((s.tx + 0.5) * TILE - this.local.x, (s.ty + 0.6) * TILE - this.local.y) < r * TILE) return true;
    return false;
  }

  // Al entrar o salir del modo creativo: los generadores se ven o se esconden.
  alCambiarCreativo() {
    for (const s of this.estructuras.values()) if (ESTRUCTURAS[s.tipo].oculto) s.img.setVisible(!!this.creativoUI?.activo);
  }
  // Volver a dibujar algo (por ejemplo, el «!» del aldeano cuando ya cumpliste su misión).
  redibujar(id) {
    const e = this.sala.state.estructuras.get(id);
    if (e && this.estructuras.has(id)) { this.borrarEstructura(id); this.crearEstructura(id, e); }
  }

  borrarEstructura(id) {
    const s = this.estructuras.get(id);
    if (!s) return;
    for (const [cx, cy] of casillasDe(s.tipo, s.tx, s.ty)) (ESTRUCTURAS[s.tipo].pasable ? this.pisables : this.bloqueadas).delete(cx + ',' + cy);
    s.img.destroy();
    for (const x of s.extras) x.destroy();
    this.estructuras.delete(id);
    if (ESTRUCTURAS[s.tipo].pasarela) { this.mundo.pasarela(s.tx, s.ty, false); this.muelles.delete(s.tx + ',' + s.ty); }
    if (s.tipo === 'pozo') this.pozos = [...this.estructuras.values()].filter((q) => q.tipo === 'pozo');
  }

  // Al entrar o salir de una casa la cámara cambia: adentro se queda fija en el cuarto.
  revisarInterior(forzar = false) {
    const { x, y } = this.local;
    const cv = this.mundo.enCueva(x, y);
    const zm = !cv && this.mundo.enMar(x, y), zb = !cv && !zm && this.mundo.enBarco(x, y);
    const zp = !cv && !zm && !zb && this.mundo.enProfundo(x, y), za = !cv && !zm && !zb && !zp && this.mundo.enAbismo(x, y);
    const d = cv || zm || zb || zp || za ? null : this.mundo.enInterior(x, y);
    // número: casa · texto: c = cueva, p = Profundidades, a = Abismo, m = fondo marino, b = barco hundido
    const lugar = cv ? `c${cv.i}` : zp ? `p${zp.i}` : za ? `a${za.i}` : zm ? `m${zm.i}` : zb ? `b${zb.i}` : d ? d.lugar : null;
    if (lugar === this.dentro && !forzar) return;
    if (this.cuevaVista && this.cuevaVista.lugar !== lugar) this.salirDeCueva();
    this.dentro = lugar;
    this.casaVieja = d && [...this.estructuras.values()].some((s) => s.tipo === 'casa-vieja' && s.lugar === lugar) ? lugar : null;
    const cam = this.cameras.main;
    this.hud.ocultarCofre();
    this.hud.ocultarHorno();
    if (zb) {   // camarote del barco hundido: como el cuarto de una casa
      if (!this.cuevaVista) this.verCamarote(zb.i);
      cam.stopFollow();
      cam.removeBounds();
      this.ajustarZoom();
      cam.centerOn(zb.o.x + (BARCOS.ancho * TILE) / 2, zb.o.y + (BARCOS.alto * TILE) / 2);
      cam.setBackgroundColor('#163240');
    } else if (cv || zm || zp || za) {
      if (!this.cuevaVista) {
        if (zm) this.verFondo(zm.i);
        else if (zp) this.verCapa('profundo', zp.i);
        else if (za) this.verCapa('abismo', za.i);
        else this.verCueva(cv.i);
      }
      const c = zm ? this.mundo.fondo(zm.i) : zp ? this.mundo.capa('profundo', zp.i) : za ? this.mundo.capa('abismo', za.i) : this.mundo.cueva(cv.i);
      this.ajustarZoom();
      cam.setBounds(c.o.x - 96, c.o.y - 96, c.W * TILE + 192, c.H * TILE + 192);
      cam.setBackgroundColor(zm ? '#163240' : zp ? '#12131f' : za ? '#120b1c' : '#1d1420');
      cam.startFollow(this.local.raiz, false, 0.18, 0.18);
      cam.centerOn(this.local.x, this.local.y);
    } else if (d) {
      const o = this.mundo.origenInterior(lugar);
      cam.stopFollow();
      cam.removeBounds();
      this.ajustarZoom();
      cam.centerOn(o.x + (INTERIOR.ancho * TILE) / 2, o.y + (INTERIOR.alto * TILE) / 2);
      cam.setBackgroundColor('#2b1d2e');
    } else {
      this.ajustarZoom();
      this.limitarCamara();
      cam.setBackgroundColor('#3d8fd8');
      cam.startFollow(this.local.raiz, false, 0.18, 0.18);
      cam.centerOn(this.local.x, this.local.y);
      this.actualizarChunks(true);
    }
  }

  // ---------- cuevas ----------
  // Al entrar se dibuja la cueva, sus vetas y sus cofres; al salir se borra todo.
  verCueva(i) {
    const c = this.mundo.cueva(i);
    const clave = `cueva-${i}`;
    const estilo = c.mazmorra ? 'mazmorra' : 'cueva';
    if (!this.textures.exists(clave)) this.textures.addCanvas(clave, dibujarCueva(c, this.mundo.semilla, estilo));
    if (c.mazmorra) { this.hud.aviso('Mazmorra · El tesoro está en el cuarto más lejano', 3200); this.sonido?.efecto('tension'); }
    const img = this.add.image(c.o.x, c.o.y, clave).setOrigin(0).setDepth(-1e6);
    const ids = [];
    const otx = c.o.x / TILE, oty = c.o.y / TILE;
    for (const llave of c.vetas.keys()) {
      const [lx, ly] = llave.split(',').map(Number);
      const rec = this.mundo.recurso(otx + lx, oty + ly);
      if (rec && !this.recursos.has(rec.id)) { this.crearRecurso(rec); ids.push(rec.id); }
    }
    const cofres = new Map();
    for (const k of c.cofres) {
      const y = (oty + k.ly + 1) * TILE;
      cofres.set(k.id, this.add.image(k.x, y, this.saqueados.has(k.id) ? 'cofre-viejo-abierto' : 'cofre-viejo').setOrigin(0.5, 60 / 64).setScale(ESCALA).setDepth(y - 2));
    }
    const extras = [];
    if (c.bajada) extras.push(this.escaleraEn(c.bajada.x, c.bajada.y));
    const brillos = brillosDe(c, this.mundo.semilla, estilo).map((b) => ({ ...b, x: c.o.x + b.x, y: c.o.y + b.y }));
    this.cuevaVista = { lugar: `c${i}`, i, img, ids, cofres, extras, brillos, mazmorra: !!c.mazmorra };
  }

  // Una escalera en el piso (bajar) o pegada abajo, en la salida (subir).
  escaleraEn(x, y) {
    return this.add.image(x, y + 10, 'escalera').setOrigin(0.5, 0.75).setScale(ESCALA).setDepth(-1e5 - 2);
  }

  // Profundidades y Abismo: como una cueva, pero más oscuras, con escaleras y (abajo del todo) el altar.
  verCapa(tipo, i) {
    const c = this.mundo.capa(tipo, i);
    const clave = `${tipo}-${i}`;
    if (!this.textures.exists(clave)) this.textures.addCanvas(clave, dibujarCueva(c, this.mundo.semilla + (tipo === 'profundo' ? 31 : 57), tipo));
    const img = this.add.image(c.o.x, c.o.y, clave).setOrigin(0).setDepth(-1e6);
    const ids = [];
    const otx = c.o.x / TILE, oty = c.o.y / TILE;
    for (const llave of c.vetas.keys()) {
      const [lx, ly] = llave.split(',').map(Number);
      const rec = this.mundo.recurso(otx + lx, oty + ly);
      if (rec && !this.recursos.has(rec.id)) { this.crearRecurso(rec); ids.push(rec.id); }
    }
    const cofres = new Map();
    for (const k of c.cofres) {
      const y = (oty + k.ly + 1) * TILE;
      cofres.set(k.id, this.add.image(k.x, y, this.saqueados.has(k.id) ? 'cofre-viejo-abierto' : 'cofre-viejo').setOrigin(0.5, 60 / 64).setScale(ESCALA).setDepth(y - 2));
    }
    const pc = puertaCapa(c.o);
    const extras = [this.escaleraEn(pc.x, pc.y - 8)];
    if (c.bajada) extras.push(this.escaleraEn(c.bajada.x, c.bajada.y));
    if (c.altar) {
      const y = c.altar.y + TILE * 0.6;
      extras.push(this.add.image(c.altar.x, y, 'altar').setOrigin(0.5, 76 / 80).setScale(ESCALA).setDepth(y));
      const brillo = this.add.circle(c.altar.x, c.altar.y - 34, 18, 0xc58cff, 0.35).setDepth(y + 1);
      this.tweens.add({ targets: brillo, scale: 1.5, alpha: 0.08, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      extras.push(brillo);
    }
    const brillos = brillosDe(c, this.mundo.semilla + (tipo === 'profundo' ? 31 : 57), tipo).map((b) => ({ ...b, x: c.o.x + b.x, y: c.o.y + b.y }));
    this.cuevaVista = { lugar: `${tipo[0]}${i}`, i, img, ids, cofres, extras, brillos };
  }

  // El Rey de Cristal va a dar un golpe: un círculo rojo que se llena y, al llenarse, pega.
  avisoGolpe(x, y, r, en) {
    const borde = this.add.circle(x, y, r).setStrokeStyle(4, 0xff4d4d, 0.9).setFillStyle(0xff4d4d, 0.12).setDepth(-1e5 + 2);
    const lleno = this.add.circle(x, y, r, 0xff4d4d, 0.32).setScale(0).setDepth(-1e5 + 3);
    this.tweens.add({
      targets: lleno, scale: 1, duration: en, ease: 'Linear',
      onComplete: () => {
        borde.destroy(); lleno.destroy();
        const onda = this.add.circle(x, y, r * 0.6).setStrokeStyle(8, 0xffffff, 0.9).setDepth(1e6 - 4);
        this.tweens.add({ targets: onda, scale: 1.8, alpha: 0, duration: 380, onComplete: () => onda.destroy() });
        this.sonido?.efecto('retumbo');
        if (this.local && Math.hypot(this.local.x - x, this.local.y - y) < r * 2.5) this.temblar(260, 0.01);
      },
    });
  }

  verFondo(i) {
    const c = this.mundo.fondo(i);
    const clave = `fondo-${i}`;
    if (!this.textures.exists(clave)) this.textures.addCanvas(clave, dibujarFondo(c, this.mundo.semilla));
    const img = this.add.image(c.o.x, c.o.y, clave).setOrigin(0).setDepth(-1e6);
    const extras = [];
    if (c.naufragio) {
      const nf = c.naufragio, y = c.o.y + (nf.ly + 3) * TILE;
      extras.push(this.add.image(c.o.x + (nf.lx + 2.5) * TILE, y, 'naufragio').setOrigin(0.5, 122 / 130).setScale(ESCALA).setDepth(y - 2));
    }
    extras.push(...this.efectos.algas(c, this.mundo.semilla));
    this.cuevaVista = { lugar: `m${i}`, i, img, ids: [], cofres: new Map(), extras };
  }

  verCamarote(i) {
    const b = this.mundo.barco(i);
    const clave = `camarote-${i}`;
    if (!this.textures.exists(clave)) this.textures.addCanvas(clave, dibujarCamarote(b, this.mundo.semilla));
    const img = this.add.image(b.o.x, b.o.y, clave).setOrigin(0).setDepth(-1e6);
    const cofres = new Map();
    for (const k of b.cofres) {
      const y = b.o.y + (k.ly + 1) * TILE;
      cofres.set(k.id, this.add.image(k.x, y, this.saqueados.has(k.id) ? 'cofre-viejo-abierto' : 'cofre-viejo').setOrigin(0.5, 60 / 64).setScale(ESCALA).setDepth(y - 2));
    }
    this.cuevaVista = { lugar: `b${i}`, i, img, ids: [], cofres, extras: [] };
  }

  salirDeCueva() {
    const v = this.cuevaVista;
    this.cuevaVista = null;
    v.img.destroy();
    for (const img of v.cofres.values()) img.destroy();
    for (const x of v.extras ?? []) { this.tweens.killTweensOf(x); x.destroy(); }
    for (const id of v.ids) {
      const r = this.recursos.get(id);
      if (!r) continue;
      this.quitarBarra(r);
      r.img.destroy(); r.tocon?.destroy();
      this.recursos.delete(id);
    }
  }

  // ---------- granja ----------
  crearPlanta(llave, pl) {
    const x = (pl.tx + 0.5) * TILE, y = (pl.ty + 0.62) * TILE;
    const img = this.add.image(x, y, `${pl.tipo}-0`).setOrigin(0.5, ORIGEN_OBJ).setScale(ESCALA).setDepth(y);
    this.plantasVista.set(llave, { tipo: pl.tipo, tx: pl.tx, ty: pl.ty, etapa: -1, img, rec: { x, y, tipo: 'arbol' } });
    this.pintarPlanta(llave, pl);
  }

  pintarPlanta(llave, pl) {
    const v = this.plantasVista.get(llave);
    if (!v || v.etapa === pl.etapa) return;
    const antes = v.etapa;
    v.etapa = pl.etapa;
    if (pl.tipo === 'arbolito' && pl.etapa >= PLANTAS.arbolito.etapas) {   // ya es árbol: estorba y se tala
      v.img.setTexture('arbol').setOrigin(0.5, ORIGEN_Y);
      this.bloqueadas.add(llave);
    } else {
      v.img.setTexture(`${pl.tipo}-${pl.etapa}`).setOrigin(0.5, ORIGEN_OBJ);
    }
    if (antes >= 0) this.tweens.add({ targets: v.img, scaleY: ESCALA * 1.12, duration: 120, yoyo: true });
  }

  borrarPlanta(llave) {
    const v = this.plantasVista.get(llave);
    if (!v) return;
    this.plantasVista.delete(llave);
    if (v.tipo === 'arbolito') this.bloqueadas.delete(llave);
    this.quitarBarra(v);
    v.img.destroy();
  }

  // ---------- pesca ----------
  alPescar({ estado, x, y, pica, item }) {
    if (estado === 'lanzado') {
      this.quitarAnzuelo();
      this.sonido?.efecto('lanzar');
      const linea = this.add.graphics().setDepth(1e6 - 6);
      const anzuelo = this.add.container(x, y, [
        this.add.circle(0, 2, 6, 0xffffff).setStrokeStyle(2.5, 0x2b1d2e),
        this.add.circle(0, -2, 6, 0xef4b5a).setStrokeStyle(2.5, 0x2b1d2e),
      ]).setDepth(1e6 - 5).setScale(0.2);
      this.tweens.add({ targets: anzuelo, scale: 1, duration: 260, ease: 'Back.easeOut' });
      this.pesca = { x, y, pica: performance.now() + pica, mordio: false, anzuelo, linea };
      return;
    }
    const p = this.pesca;
    this.quitarAnzuelo();
    if (estado === 'atrapado') {
      this.sonido?.efecto('atrapado');
      if (this.local) textoFlotante(this, this.local.x, this.local.y - 74, `+1 ${ITEMS[item].nombre}`, '#bfe6ff');
    } else if (estado === 'pronto') this.hud.aviso('Muy pronto… espera a que pique');
    else if (estado === 'escapo') this.hud.aviso('Se escapó… jala justo cuando pique');
    if (p && estado !== 'cancelado') this.salpicar(p.x, p.y);
  }

  salpicar(x, y) {
    const anillo = this.add.circle(x, y, 8).setStrokeStyle(3, 0xffffff, 0.9).setDepth(1e6 - 6);
    this.tweens.add({ targets: anillo, scale: 2.2, alpha: 0, duration: 420, onComplete: () => anillo.destroy() });
  }

  quitarAnzuelo() {
    if (!this.pesca) return;
    this.pesca.anzuelo.destroy();
    this.pesca.linea.destroy();
    this.pesca = null;
  }

  pintarPesca() {
    const p = this.pesca;
    if (!p || !this.local) return;
    const ahora = performance.now();
    if (!p.mordio && ahora >= p.pica) {   // ¡picó!
      p.mordio = true;
      this.sonido?.efecto('pica');
      this.salpicar(p.x, p.y);
      textoFlotante(this, p.x, p.y - 16, '¡!', '#ffe27a');
      if (opciones.vibrar) navigator.vibrate?.(80);
    }
    const hundido = p.mordio && ahora < p.pica + PESCA.ventana;
    p.anzuelo.y = p.y + (hundido ? 5 + Math.sin(ahora / 40) * 3 : Math.sin(ahora / 300) * 2);
    const yo = this.local, mx = yo.x + yo.dir * 14, my = yo.y - 40;
    p.linea.clear().lineStyle(1.5, 0xfff8ec, 0.9).beginPath().moveTo(mx, my);
    p.linea.lineTo((mx + p.x) / 2, Math.max(my, p.anzuelo.y) + 10).lineTo(p.x, p.anzuelo.y - 6).strokePath();
  }

  // ---------- reacomodar ----------
  // Lo tuyo que tienes enfrente (cofre, horno, cama o la puerta de tu casa) y se puede mover.
  movibleDelante() {
    const o = this.objetivo;
    const id = o && (o.tipo === 'abrir' || o.tipo === 'dormir' || (o.tipo === 'entrar' && o.cueva === undefined && o.barco === undefined)) ? o.id : null;
    const s = id && this.estructuras.get(id);
    const yo = this.sala.state.jugadores.get(this.sala.sessionId);
    if (s && yo && (s.dueno === yo.nombre || (this.creativoUI?.activo && !ESTRUCTURAS[s.tipo].casa))) return id;
    return o?.tipo === 'atacar' ? null : this.piezaDelante();
  }

  // Tu pieza más cercana (muro, cerca, camino, maceta…), de preferencia la que tienes enfrente.
  piezaDelante() {
    const yo = this.local, nombre = this.sala.state.jugadores.get(this.sala.sessionId)?.nombre;
    if (!yo || !nombre) return null;
    let mejor = null, mejorD = Infinity;
    const creando = !!this.creativoUI?.activo;
    for (const [id, s] of this.estructuras) {
      const ed = ESTRUCTURAS[s.tipo];
      if (creando ? ed.casa || (ed.ancho > 1 || ed.alto > 1) : !ed.pieza || s.dueno !== nombre) continue;
      const cx = (s.tx + 0.5) * TILE, cy = (s.ty + 0.5) * TILE;
      const d = Math.hypot(cx - (yo.x + this.mirada.x * 16), cy - (yo.y - 6 + this.mirada.y * 16));
      if (d < ALCANCE && d < mejorD) { mejor = id; mejorD = d; }
    }
    return mejor;
  }

  // Quitar lo tuyo (no la casa): vuelve a tu inventario.
  quitarObjetivo() {
    if (this.colocando) return;
    const id = this.movibleDelante();
    const s = id && this.estructuras.get(id);
    if (!s || ESTRUCTURAS[s.tipo].casa || (ESTRUCTURAS[s.tipo].pueblo && !this.creativoUI?.activo)) return;
    this.sala.send('quitar', { id });
    this.sonido?.efecto('recoger');
  }

  moverObjetivo() {
    if (this.colocando) return;
    const id = this.movibleDelante();
    if (!id) return;
    const s = this.estructuras.get(id);
    const fantasma = this.add.image(0, 0, TEXTURA_ESTRUCTURA[s.tipo] ?? s.tipo).setOrigin(0.5, ORIGEN_ESTRUCTURA[s.tipo]).setScale(ESCALA).setAlpha(0.75).setDepth(1e6 - 2);
    const rejilla = this.add.graphics().setDepth(1e6 - 3);
    s.img.setAlpha(0.35);
    this.colocando = { mover: id, tipo: s.tipo, fantasma, rejilla, tx: 0, ty: 0, valido: false };
    if (this.controles.esTactil) document.getElementById('cancelar-colocar').hidden = false;
    this.hud.aviso(this.controles.esTactil ? 'Muévete para elegir el nuevo lugar y toca Colocar' : 'Muévete para elegir el nuevo lugar · Espacio: colocar · Esc: cancelar', 2600);
    this.actualizarColocar();
  }

  // La cámara no pasa del borde del mapa (la isla global o el mundo infinito).
  limitarCamara() {
    const L = this.mundo.limites;
    this.cameras.main.setBounds(L.x0 * TILE, L.y0 * TILE, (L.x1 - L.x0) * TILE, (L.y1 - L.y0) * TILE);
  }

  // Destello del altar de runas: chispas moradas y celestes que suben.
  destelloRuna(x, y) {
    for (let k = 0; k < 14; k++) {
      const p = this.add.image(x + (Math.random() - 0.5) * 30, y, 'destello').setTint(k % 2 ? 0xc58cff : 0x9ff2ff).setScale(0.3 + Math.random() * 0.4).setDepth(y + 60).setAlpha(0.95);
      this.tweens.add({ targets: p, y: y - 50 - Math.random() * 60, x: p.x + (Math.random() - 0.5) * 50, alpha: 0, angle: 180, duration: 900 + Math.random() * 500, ease: 'Sine.easeOut', onComplete: () => p.destroy() });
    }
  }

  // Agua cerca: la del terreno o la de un pozo del pueblo (dulce).
  aguaAqui(x, y, distancia) {
    const a = this.mundo.aguaDe(x, y, distancia);
    if (a === 'dulce') return a;
    for (const s of this.pozos ?? []) if (Math.hypot((s.tx + 1) * TILE - x, (s.ty + 0.5) * TILE - y) < distancia + 30) return 'dulce';
    return a;
  }

  // ---------- mapa y puntos de referencia ----------
  // Dónde estás en la isla (si estás en una casa o cueva, cuenta su puerta).
  posicionEnIsla() {
    const { x, y } = this.local;
    const cv = this.mundo.enCueva(x, y) || this.mundo.enProfundo(x, y) || this.mundo.enAbismo(x, y);
    const c = cv && this.mundo.entradaCueva(cv.i);
    if (c) return { x: c.puerta.x, y: c.puerta.y + 8 };
    const zm = this.mundo.enMar(x, y) || this.mundo.enBarco(x, y);
    const b = zm && this.mundo.entradaBuceo(zm.i);
    if (b) return { x: b.x, y: b.y };
    const d = this.mundo.enInterior(x, y);
    if (d) {
      const casa = [...this.estructuras.values()].find((s) => ESTRUCTURAS[s.tipo].casa && s.lugar === d.lugar);
      if (casa) { const p = puertaCasa(casa.tx, casa.ty); return { x: p.x, y: p.y + 8 }; }
    }
    return { x, y };
  }

  // Lo que necesita el minimapa: afuera, lo de alrededor; en cuevas y el fondo marino, el plano de la zona.
  datosMinimapa() {
    const z = typeof this.dentro === 'string' ? this.dentro[0] : null, v = this.cuevaVista;
    if (v && (z === 'c' || z === 'p' || z === 'a' || z === 'm')) {
      const c = z === 'm' ? this.mundo.fondo(v.i) : z === 'c' ? this.mundo.cueva(v.i) : this.mundo.capa(z === 'p' ? 'profundo' : 'abismo', v.i);
      const escaleras = [{ ...(z === 'c' ? this.mundo.puertaCueva(v.i) : z === 'm' ? this.mundo.puertaMar(v.i) : puertaCapa(c.o)), color: '#ffe9a6' }];
      if (c.bajada) escaleras.push({ x: c.bajada.x, y: c.bajada.y, color: '#c98a4b' });
      if (c.altar) escaleras.push({ x: c.altar.x, y: c.altar.y, color: '#c58cff' });
      if (c.naufragio) escaleras.push({ ...c.naufragio.puerta, color: '#8b5a34' });
      const cofres = (c.cofres ?? []).map((k) => ({ x: k.x, y: k.y, vacio: this.saqueados.has(k.id) }));
      return { modo: 'zona', z, i: v.i, c, yo: this.local, dir: this.local.dir, cofres, escaleras, brillos: v.brillos };
    }
    const { yo, casas, cuevas, puntos } = this.datosMapa(28);
    const otros = [];
    for (const [sid, p] of this.jugadores) if (sid !== this.sala.sessionId && this.mundo.enMapa(p.x, p.y)) otros.push({ x: p.x, y: p.y });
    return { modo: 'mapa', mundo: this.mundo, version: this.versionSuelo, yo, dir: this.local.dir, adentro: this.dentro !== null, casas, cuevas, puntos, otros, sitios: this.sitios };
  }

  datosMapa(radioCuevas = null) {
    const nombre = this.sala.state.jugadores.get(this.sala.sessionId)?.nombre;
    // casas de jugadores (las de los sitios ya salen como estrella con su nombre)
    const casas = [...this.estructuras.values()].filter((s) => s.tipo === 'casa').map((s) => {
      const p = puertaCasa(s.tx, s.ty);
      return { x: p.x, y: p.y - 24, mia: s.dueno === nombre };
    });
    const yo = this.posicionEnIsla(), { limites } = this.mundo;
    // la isla global se ve completa; en los mundos infinitos, 256 casillas alrededor de ti
    const lado = Math.min(256, limites.x1 - limites.x0);
    const centrar = (v, a, b) => Math.max(a, Math.min(b - lado, Math.round(v / TILE / 16) * 16 - lado / 2));
    const ventana = { x0: centrar(yo.x, limites.x0, limites.x1), y0: centrar(yo.y, limites.y0, limites.y1), lado };
    const medio = ((ventana.x0 + lado / 2) * TILE), medioY = ((ventana.y0 + lado / 2) * TILE);
    return {
      mundo: this.mundo, yo, ventana, puntos: this.hud.puntos, casas, sitios: this.sitios,
      cuevas: radioCuevas ? this.mundo.cuevasCerca(yo.x, yo.y, radioCuevas) : this.mundo.cuevasCerca(medio, medioY, lado * 0.72),
      buceos: radioCuevas ? [] : this.mundo.buceosCerca(medio, medioY, lado * 0.72),
    };
  }

  // Un rombo del color elegido flotando en cada punto.
  sincronizarPuntos() {
    const lista = this.hud.puntos;
    if (lista === this.puntosVistos) return;
    this.puntosVistos = lista;
    for (const { c } of this.marcasPuntos.values()) c.destroy();
    this.marcasPuntos.clear();
    for (const p of lista) {
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.18).fillEllipse(0, 82, 18, 6);
      g.lineStyle(2, 0x2b1d2e, 0.35).lineBetween(0, 12, 0, 80);
      const pts = [{ x: 0, y: -11 }, { x: 11, y: 0 }, { x: 0, y: 11 }, { x: -11, y: 0 }];
      g.fillStyle(Phaser.Display.Color.HexStringToColor(p.color).color, 1).fillPoints(pts, true);
      g.lineStyle(3, 0x2b1d2e, 1).strokePoints(pts, true);
      const t = this.add.text(0, -15, p.nombre, estiloLetrero).setOrigin(0.5, 1).setResolution(2);
      const c = this.add.container(p.x, p.y - 82, [g, t]).setDepth(1e6 - 20);
      this.marcasPuntos.set(p.id, { c, p });
    }
  }

  // Si un punto queda fuera de la pantalla, su rombo aparece en la orilla apuntando hacia él.
  actualizarGuias() {
    const lista = this.hud.puntos;
    for (const [id, el] of this.guias) if (!lista.some((p) => p.id === id)) { el.remove(); this.guias.delete(id); }
    const afuera = this.dentro === null && this.local;
    const cam = this.cameras.main, z = cam.zoom / this.dpr;
    const W = innerWidth, H = innerHeight, mi = 30, md = 30, ma = 70, mb = 86;
    for (const p of lista) {
      let el = this.guias.get(p.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'guia';
        el.innerHTML = '<i class="rombo"></i><b></b>';
        el.querySelector('.rombo').style.background = p.color;
        el.hidden = true;
        this.capaGuias.appendChild(el);
        this.guias.set(p.id, el);
        el.dataset.estado = 'oculto';
      }
      let estado = 'oculto';
      if (afuera) {
        const sx = (p.x - cam.worldView.x) * z, sy = (p.y - 40 - cam.worldView.y) * z;
        if (!(sx > mi && sx < W - md && sy > ma && sy < H - mb)) {
          const cx = W / 2, cy = H / 2, dx = sx - cx, dy = sy - cy;
          const kx = dx > 0 ? (W - md - cx) / dx : dx < 0 ? (mi - cx) / dx : Infinity;
          const ky = dy > 0 ? (H - mb - cy) / dy : dy < 0 ? (ma - cy) / dy : Infinity;
          const k = Math.min(kx, ky);
          const gx = Math.round(cx + dx * k), gy = Math.round(cy + dy * k);
          const dist = Math.round(Math.hypot(p.x - this.local.x, p.y - this.local.y) / TILE);
          estado = `${gx}|${gy}|${dist}`;
          if (estado !== el.dataset.estado) {
            el.style.transform = `translate(${gx}px, ${gy}px)`;
            el.querySelector('b').textContent = `${p.nombre} · ${dist} m`;
            el.classList.toggle('izq', gx > cx);
          }
        }
      }
      if (estado !== el.dataset.estado) { el.hidden = estado === 'oculto'; el.dataset.estado = estado; }
    }
  }

  // ---------- piso excavado ----------
  cambioSuelo(llave, t) {
    const [tx, ty] = llave.split(',').map(Number);
    if (this.mundo.tile(tx, ty) === t) return;
    this.mundo.cambiarSuelo(tx, ty, t);
    this.cambiosSuelo.set(llave, [tx, ty, t]);
    this.trabajador?.postMessage({ tipo: 'suelo', cambios: [[tx, ty, t]] });
    this.versionSuelo++;
    // se repintan los chunks que toca (los bordes suaves alcanzan 2 casillas)
    for (let cy = Math.floor((ty - 2) / CHUNK); cy <= Math.floor((ty + 2) / CHUNK); cy++)
      for (let cx = Math.floor((tx - 2) / CHUNK); cx <= Math.floor((tx + 2) / CHUNK); cx++) this.repintarChunk(cx, cy);
  }

  repintarChunk(cx, cy) {
    const c = this.chunks.get(`${cx},${cy}`);
    if (!c || c.pendiente) return;
    c.repintar = true;
    if (this.trabajador) this.trabajador.postMessage({ tipo: 'chunk', cx, cy });
    else this.chunkListo(cx, cy, pintarChunk(this.mundo, cx, cy, (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })));
  }

  // Modo colocar: un fantasma verde (se puede) o rojo (no se puede) sobre la grilla.
  iniciarColocar(casilla, tipo) {
    this.cancelarColocar();
    const fantasma = this.add.image(0, 0, TEXTURA_ESTRUCTURA[tipo] ?? tipo).setOrigin(0.5, ORIGEN_ESTRUCTURA[tipo]).setScale(ESCALA).setAlpha(0.75).setDepth(1e6 - 2);
    const rejilla = this.add.graphics().setDepth(1e6 - 3);
    this.colocando = { casilla, tipo, fantasma, rejilla, tx: 0, ty: 0, valido: false };
    if (this.controles.esTactil) document.getElementById('cancelar-colocar').hidden = false;
    this.hud.aviso(this.controles.esTactil ? 'Toca dónde ponerlo (o muévete y toca Colocar)' : 'Clic donde lo quieras · Espacio: enfrente de ti · Esc: cancelar', 2600);
    this.actualizarColocar();
  }

  // La casilla del mundo bajo el dedo o el mouse se vuelve el lugar a colocar.
  apuntarColocar(p) {
    const c = this.colocando;
    if (!c || c.mover) return false;
    const w = this.cameras.main.getWorldPoint(p.x, p.y);
    const tx = Math.floor(w.x / TILE), ty = Math.floor(w.y / TILE);
    c.apunta = c.tipo === 'casa' ? { tx: tx - 1, ty: ty - 2 } : c.tipo === 'cama' ? { tx, ty: ty - 1 } : { tx, ty };
    this.actualizarColocar();
    return true;
  }

  actualizarColocar() {
    const c = this.colocando, yo = this.local;
    let quitadas = [];
    if (c.mover) {   // al mover, su lugar actual no cuenta como ocupado
      const s = this.estructuras.get(c.mover);
      if (!s) { this.cancelarColocar(); return; }
      quitadas = casillasDe(s.tipo, s.tx, s.ty).map(([x, y]) => x + ',' + y);
      c.origen = this.mundo.enInterior((s.tx + 0.5) * TILE, (s.ty + 0.5) * TILE)?.lugar ?? null;
    } else {
      const enMano = this.hud.inventarioActual[c.casilla];
      if (!enMano || ITEMS[enMano.item].coloca !== c.tipo) { this.cancelarColocar(); return; }
    }
    const ptx = Math.floor(yo.x / TILE), pty = Math.floor(yo.y / TILE);
    if (c.apunta) { c.tx = c.apunta.tx; c.ty = c.apunta.ty; }
    else if (c.tipo === 'casa') { c.tx = ptx - 1; c.ty = pty - 3; }
    else if (c.tipo === 'cama') { c.tx = ptx + yo.dir; c.ty = pty - 1; }
    else { c.tx = ptx + this.mirada.x; c.ty = pty + this.mirada.y; }   // 1 casilla: hacia donde caminas
    const set = ESTRUCTURAS[c.tipo].pasable ? this.pisables : this.bloqueadas;
    for (const k of quitadas) set.delete(k);
    c.valido = this.mundo.sePuedeConstruir(c.tipo, c.tx, c.ty, this.ocupado) && !casillasDe(c.tipo, c.tx, c.ty).some(([x, y]) => this.plantasVista.has(x + ',' + y));
    for (const k of quitadas) set.add(k);
    const ed1 = ESTRUCTURAS[c.tipo];
    if (c.valido && Math.hypot((c.tx + ed1.ancho / 2) * TILE - yo.x, (c.ty + ed1.alto / 2) * TILE - yo.y) > (c.mover ? 5 : 4) * TILE - 4) c.valido = false;   // muy lejos
    if (c.mover && c.valido) {
      const ed0 = ESTRUCTURAS[c.tipo];
      c.valido = (this.mundo.enInterior((c.tx + ed0.ancho / 2) * TILE, (c.ty + ed0.alto / 2) * TILE)?.lugar ?? null) === c.origen;
    }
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
    if (!c.valido) { this.hud.aviso(c.mover ? 'Ahí no cabe' : 'Aquí no se puede construir'); return; }
    if (c.mover) this.sala.send('moverEstructura', { id: c.mover, tx: c.tx, ty: c.ty });
    else this.sala.send('colocar', { casilla: c.casilla, tx: c.tx, ty: c.ty });
    if (!c.mover && ESTRUCTURAS[c.tipo].seguido) {   // muros, cercas y caminos: sigue colocando
      this.reservadas.set(c.tx + ',' + c.ty, performance.now());   // para no poner dos en la misma mientras responde el servidor
      this.actualizarColocar();
      return;
    }
    this.cancelarColocar();
  }

  cancelarColocar() {
    if (!this.colocando) return;
    if (this.colocando.mover) this.estructuras.get(this.colocando.mover)?.img.setAlpha(1);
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
  // Un cofre de botín ya abierto: se dibuja abierto.
  marcarAbierto(id) {
    this.saqueados.add(id);
    this.cuevaVista?.cofres.get(id)?.setTexture('cofre-viejo-abierto');
    const st = this.estructuras.get(id);
    if (st?.tipo === 'cofre-pirata') st.img.setAlpha(0.6);
    else st?.img.setTexture(st.tipo === 'cofre-premio' ? 'cofre-premio-abierto' : 'cofre-viejo-abierto');
  }

  crearRecurso(rec) {
    const arbol = ARBOLES.has(rec.tipo);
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
    if (!c || (!c.pendiente && !c.repintar)) { fuente.close?.(); return; }   // ya no hace falta
    let canvas = fuente;
    if (!(fuente instanceof HTMLCanvasElement)) {
      canvas = Object.assign(document.createElement('canvas'), { width: fuente.width, height: fuente.height });
      canvas.getContext('2d').drawImage(fuente, 0, 0);
      fuente.close?.();
    }
    if (c.repintar) {   // repintado tras excavar: solo cambia la imagen
      const nueva = `chunk-${cx}-${cy}-${++this.versionChunk}`;
      this.textures.addCanvas(nueva, canvas);
      c.img.setTexture(nueva);
      this.textures.remove(c.clave);
      c.clave = nueva;
      c.repintar = false;
      return;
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
    // entradas de las cuevas y manchas de buceo (salen de la semilla, como el terreno)
    const extras = [];
    for (const c of this.mundo.cuevasEnChunk(cx, cy)) {
      extras.push(this.add.image((c.tx + 1.5) * TILE, (c.ty + 2) * TILE, c.mazmorra ? 'mazmorra' : 'cueva').setOrigin(0.5, 104 / 110).setScale(ESCALA).setDepth((c.ty + 2) * TILE));
    }
    for (const b of this.mundo.buceosEnChunk(cx, cy)) {   // agua más oscura con ondas
      const g = this.add.graphics().setDepth(-1e5 + 1);
      g.fillStyle(0x15467e, 0.6).fillEllipse(b.x, b.y, 76, 46);
      g.lineStyle(3, 0xffffff, 0.55).strokeEllipse(b.x, b.y, 58, 34).strokeEllipse(b.x, b.y, 30, 18);
      this.tweens.add({ targets: g, alpha: 0.55, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      extras.push(g);
    }
    this.chunks.set(llave, { img, clave, ids, extras });
  }

  borrarChunk(llave) {
    const c = this.chunks.get(llave);
    this.chunks.delete(llave);
    if (c.pendiente) return;
    c.img.destroy();
    for (const e of c.extras) { this.tweens.killTweensOf(e); e.destroy(); }
    this.textures.remove(c.clave);
    for (const id of c.ids) {
      const r = this.recursos.get(id);
      this.quitarBarra(r);
      r.img.destroy(); r.tocon?.destroy();
      this.recursos.delete(id);
    }
  }

  // ¿Ya se puede jugar? Cuando llegó tu personaje y está pintado el terreno que se ve (o estás adentro
  // de una casa o una cueva). Si algo tarda de más, a los 15 s se quita igual.
  revisarCarga() {
    this.inicioCarga ??= performance.now();
    let listos = 0, total = 1;
    if (this.local && this.dentro === null) {
      const cam = this.cameras.main, w = cam.width / cam.zoom / 2, h = cam.height / cam.zoom / 2;
      const x0 = Math.floor((this.local.x - w) / LADO_CHUNK), x1 = Math.floor((this.local.x + w) / LADO_CHUNK);
      const y0 = Math.floor((this.local.y - h) / LADO_CHUNK), y1 = Math.floor((this.local.y + h) / LADO_CHUNK);
      total = 0;
      for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) { total++; const c = this.chunks.get(`${cx},${cy}`); if (c && !c.pendiente) listos++; }
    } else if (this.local) listos = 1;
    this.cargando?.progreso(0.8 + 0.2 * (listos / Math.max(1, total)), 'Armando el mundo…');
    if ((this.local && listos >= total) || performance.now() - this.inicioCarga > 15000) {
      this.cargaLista = true;
      this.cargando?.listo();
    }
  }

  actualizarChunks(todos = false) {
    if (!this.local) return;
    const cam = this.cameras.main;
    const w = cam.width / cam.zoom / 2 + 96, h = cam.height / cam.zoom / 2 + 160;
    const L = this.mundo.limites;
    const x0 = Math.max(L.x0 / CHUNK, Math.floor((this.local.x - w) / LADO_CHUNK)), x1 = Math.min(L.x1 / CHUNK - 1, Math.floor((this.local.x + w) / LADO_CHUNK));
    const y0 = Math.max(L.y0 / CHUNK, Math.floor((this.local.y - h) / LADO_CHUNK)), y1 = Math.min(L.y1 / CHUNK - 1, Math.floor((this.local.y + h) / LADO_CHUNK));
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
    if (this.pesca) return { tipo: this.pesca.mordio ? 'jalar' : 'esperar' };
    const { x, y } = this.local;
    const cv = this.mundo.enCueva(x, y);
    const zm = !cv && this.mundo.enMar(x, y), zb = !cv && !zm && this.mundo.enBarco(x, y);
    const zp = !cv && !zm && !zb && this.mundo.enProfundo(x, y), za = !cv && !zm && !zb && !zp && this.mundo.enAbismo(x, y);
    const dentro = cv || zm || zb || zp || za ? null : this.mundo.enInterior(x, y);
    const enBarca = !!this.local.enBarca;
    const enMano = this.hud.inventarioActual[this.hud.equipado];
    const herrMano = enMano ? ITEMS[enMano.item].herramienta : null;
    const miNombre = this.sala.state.jugadores.get(this.sala.sessionId)?.nombre;
    // puertas y cofres: gana el más cercano
    let cerca = null, cercaD = Infinity;
    const probar = (o, d) => { if (d < cercaD) { cerca = o; cercaD = d; } };
    if (dentro) {
      const pi = this.mundo.puertaInterior(dentro.lugar);
      const d = Math.hypot(x - pi.x, y - pi.y);
      if (d < 32) probar({ tipo: 'salir', x: pi.x, y: pi.y, alto: 14 }, d);
    } else if (zb) {   // barco hundido: la puerta y sus cofres
      const pb = this.mundo.puertaBarco(zb.i);
      const d = Math.hypot(x - pb.x, y - pb.y);
      if (d < 32) probar({ tipo: 'salir', x: pb.x, y: pb.y, alto: 14 }, d);
      for (const k of this.mundo.barco(zb.i).cofres) {
        if (!this.compartir && this.saqueados.has(k.id)) continue;
        const dk = Math.hypot(x - k.x, y - k.y);
        if (dk < ALCANCE + 4) probar({ tipo: 'olvidado', id: k.id, x: k.x, y: k.y + 6, alto: 40 }, dk);
      }
    } else if (zm) {   // fondo marino: subir a la superficie o entrar al barco hundido
      const pm = this.mundo.puertaMar(zm.i);
      const d = Math.hypot(x - pm.x, y - pm.y);
      if (d < 34) probar({ tipo: 'subir', x: pm.x, y: pm.y, alto: 14 }, d);
      const nf = this.mundo.fondo(zm.i).naufragio;
      if (nf) {
        const dn = Math.hypot(x - nf.puerta.x, y - nf.puerta.y);
        if (dn < 40 && y >= nf.puerta.y - 4) probar({ tipo: 'entrar', barco: zm.i, x: nf.puerta.x, y: nf.puerta.y, alto: 70 }, dn);
      }
    } else if (enBarca) {   // en barca: las manchas de buceo
      for (const b of this.mundo.buceosCerca(x, y, 6)) {
        const d = Math.hypot(x - b.x, y - b.y);
        if (d < 56) probar({ tipo: 'bucear', i: b.i, x: b.x, y: b.y, alto: 26 }, d);
      }
    } else if (zp || za) {   // Profundidades y Abismo: subir, bajar, cofres y el altar
      const c = zp ? this.mundo.capa('profundo', zp.i) : this.mundo.capa('abismo', za.i);
      const pc = puertaCapa(c.o);
      const d = Math.hypot(x - pc.x, y - pc.y);
      if (d < 50) probar({ tipo: 'subir-capa', x: pc.x, y: pc.y, alto: 24 }, d);
      if (c.bajada) {
        const db = Math.hypot(x - c.bajada.x, y - c.bajada.y);
        if (db < 40) probar({ tipo: 'bajar-capa', x: c.bajada.x, y: c.bajada.y, alto: 24 }, db);
      }
      if (c.altar) {
        const da = Math.hypot(x - c.altar.x, y - c.altar.y);
        const jefe = [...this.bichos.values()].some((b) => b.tipo === 'rey-cristal' && !b.muriendo);
        if (da < 56 && !jefe) probar({ tipo: 'invocar', x: c.altar.x, y: c.altar.y, alto: 64 }, da);
      }
      for (const k of c.cofres) {
        if (!this.compartir && this.saqueados.has(k.id)) continue;
        const dk = Math.hypot(x - k.x, y - k.y);
        if (dk < ALCANCE + 4) probar({ tipo: 'olvidado', id: k.id, x: k.x, y: k.y + 6, alto: 40 }, dk);
      }
    } else if (cv) {
      const pc = this.mundo.puertaCueva(cv.i);
      const d = Math.hypot(x - pc.x, y - pc.y);
      if (d < 34) probar({ tipo: 'salir', x: pc.x, y: pc.y, alto: 14 }, d);
      const bj = this.mundo.cueva(cv.i).bajada;
      if (bj) {
        const db = Math.hypot(x - bj.x, y - bj.y);
        if (db < 40) probar({ tipo: 'bajar-capa', x: bj.x, y: bj.y, alto: 24 }, db);
      }
      for (const k of this.mundo.cueva(cv.i).cofres) {
        if (!this.compartir && this.saqueados.has(k.id)) continue;
        const dk = Math.hypot(x - k.x, y - k.y);
        if (dk < ALCANCE + 4) probar({ tipo: 'olvidado', id: k.id, x: k.x, y: k.y + 6, alto: 40 }, dk);
      }
    } else {
      for (const [id, s] of this.estructuras) {
        if (!ESTRUCTURAS[s.tipo].casa) continue;
        const p = puertaCasa(s.tx, s.ty);
        const d = Math.hypot(x - p.x, y - p.y);
        if (d < 40 && y >= p.y - 4) probar({ tipo: 'entrar', id, x: p.x, y: p.y, alto: 44 }, d);
      }
      for (const c of this.mundo.cuevasCerca(x, y, 6)) {
        const d = Math.hypot(x - c.puerta.x, y - c.puerta.y);
        if (d < 40 && y >= c.puerta.y - 4) probar({ tipo: 'entrar', cueva: c.i, x: c.puerta.x, y: c.puerta.y, alto: 64 }, d);
      }
    }
    for (const [id, s] of this.estructuras) {
      if (s.tipo !== 'cama' || s.dueno !== miNombre) continue;
      const cx = (s.tx + 0.5) * TILE, cy = (s.ty + 1.2) * TILE;
      const d = Math.hypot(x - cx, y - cy);
      if (d < ALCANCE + 10) probar({ tipo: 'dormir', id, x: cx, y: (s.ty + 2) * TILE, alto: 70 }, d);
    }
    const creando = !!this.creativoUI?.activo;
    for (const [id, s] of this.estructuras) {
      if (s.tipo !== 'cofre' && s.tipo !== 'horno' && !ESTRUCTURAS[s.tipo].tesoro && s.tipo !== 'altar-runa' && !ESTRUCTURAS[s.tipo].evento) continue;
      const cx = (s.tx + 0.5) * TILE, cy = (s.ty + 0.8) * TILE;
      const d = Math.hypot(x - cx, y - cy);
      if (d >= ALCANCE + (s.tipo === 'guia' ? 16 : 4)) continue;
      const ev = ESTRUCTURAS[s.tipo].evento;
      if (ev) {   // en creativo se arman; si no, se usan
        if (ev === 'premio') {
          const o = creando ? { tipo: 'abrir', estructura: 'cofre', id, x: cx, y: (s.ty + 1) * TILE, alto: 40 } : this.saqueados.has(id) ? null : { tipo: 'premio', id, x: cx, y: (s.ty + 1) * TILE, alto: 40 };
          if (o) probar(o, d);
        }
        else if (creando) probar({ tipo: 'editar', id, x: cx, y: (s.ty + 1) * TILE, alto: s.tipo === 'guia' ? 64 : 40 }, d);
        else if (ev === 'guia') probar({ tipo: 'hablar', id, x: cx, y: (s.ty + 1) * TILE, alto: 64 }, d);
        continue;
      }
      if (s.tipo === 'altar-runa') { probar({ tipo: 'runa', id, x: cx, y: (s.ty + 1) * TILE, alto: 34 }, d); continue; }
      if (ESTRUCTURAS[s.tipo].tesoro) { if (this.compartir || !this.saqueados.has(id)) probar({ tipo: 'olvidado', id, x: cx, y: (s.ty + 1) * TILE, alto: 40 }, d); }
      else probar({ tipo: 'abrir', estructura: s.tipo, id, x: cx, y: (s.ty + 1) * TILE, alto: 40 }, d);
    }
    // un bicho peligroso pegado a ti gana a puertas, escaleras y cofres (salvo que estés encima de ellos)
    if (!dentro && !zb && !(cerca && cercaD < 24)) {
      const alc = CLASES[this.local.clase].ataque.alcance + 12;
      let pegado = null, pegadoD = Math.min(64, alc);
      for (const b of this.bichos.values()) {
        if (b.muriendo || !this.esPeligroso(b)) continue;
        const d = Math.hypot(b.x - x, b.y - y);
        if (d < pegadoD) { pegado = b; pegadoD = d; }
      }
      if (pegado) return { tipo: 'atacar', bicho: pegado, x: pegado.x, y: pegado.y, alto: pegado.def.alto + 10 };
    }
    // un aldeano o pescador muy cerca: platicar (truecan cosas)
    for (const b of this.bichos.values()) {
      if (b.def.aldeano && !b.muriendo && Math.hypot(b.x - x, b.y - y) < 52) return { tipo: 'intercambiar', bicho: b, x: b.x, y: b.y, alto: b.def.alto + 10 };
    }
    if (cerca) return cerca;
    if (dentro || zb) return null;

    // criaturas: primero las peligrosas o las que están pegadas a ti
    const at = CLASES[this.local.clase].ataque;
    let bicho = null, bichoD = Infinity, lejana = null, lejanaD = Infinity;
    for (const b of this.bichos.values()) {
      if (b.muriendo || b.def.aldeano) continue;   // a los aldeanos no se les pega
      const d = Math.hypot(b.x - x, b.y - y);
      if (d > at.alcance + 12) continue;
      // los animales tranquilos (y las crías) van después de árboles y rocas: atacarlos es tu decisión
      const tranquilo = !this.esPeligroso(b) && (b.cria || b.def.manso || b.def.huye || b.def.sigue);
      if ((d <= 70 && !tranquilo) || this.esPeligroso(b)) { if (d < bichoD) { bicho = b; bichoD = d; } }
      else if (d < lejanaD) { lejana = b; lejanaD = d; }
    }
    const apuntar = (b) => ({
      tipo: herrMano === 'lana' && b.tipo === 'oveja' && !b.cria ? 'trasquilar' : 'atacar',
      cazar: !this.esPeligroso(b) && !b.def.mascota && b.def.suelta.length > 0,
      bicho: b, x: b.x, y: b.y, alto: b.def.alto * (b.cria ? CRIAS.escala : 1) + 10,
    });
    if (bicho) return apuntar(bicho);
    if (enBarca) {   // en el agua: pescar, atacar lo que nade cerca o bajar a tierra
      if (lejana) return apuntar(lejana);
      if (herrMano === 'pesca') return { tipo: 'pescar' };
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        if (this.mundo.posicionLibre(x + Math.cos(a) * 34, y + Math.sin(a) * 30, this.agotados, this.bloqueadas)) return { tipo: 'bajar' };
      }
      return null;
    }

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
    // lo sembrado: trigo listo para cosechar o árbol plantado ya grande
    let planta = null;
    for (const v of this.plantasVista.values()) {
      if (Math.abs(v.tx - tx) > 2 || Math.abs(v.ty - ty) > 2 || v.etapa < PLANTAS[v.tipo].etapas) continue;
      const d = Math.hypot(v.rec.x - x, v.rec.y - y) - (v.tipo === 'arbolito' ? 13 : 0);
      if (d <= ALCANCE - 8 && d < mejorD) { planta = v; mejorD = d; }
    }
    if (planta) return { tipo: planta.tipo === 'trigo' ? 'cosechar' : 'talarPlanta', planta, x: planta.rec.x, y: planta.rec.y, alto: planta.tipo === 'trigo' ? 46 : ALTO_RECURSO.arbol };
    if (mejor) return { tipo: 'golpear', rec: mejor, x: mejor.x, y: mejor.y, alto: ALTO_RECURSO[mejor.tipo] };
    if (lejana) return apuntar(lejana);
    if (cv || zm || zp || za) return null;
    // agua y piso: si tienes sed, primero beber del lago; si no, excavar donde estás parado
    if (herrMano === 'pesca' && this.mundo.aguaDe(x, y, ALCANCE + 40)) return { tipo: 'pescar' };
    const agua = this.aguaAqui(x, y, ALCANCE - 8);
    const yo = this.sala.state.jugadores.get(this.sala.sessionId);
    if (agua === 'dulce' && yo && yo.agua < 90) return { tipo: 'beber' };
    if (this.hud.inventarioActual.some((c) => c && ITEMS[c.item].barca) && this.mundo.aguaDe(x, y, 30)) return { tipo: 'navegar' };
    if (this.mundo.excavable(tx, ty, this.ocupado) && !this.plantasVista.has(tx + ',' + ty)) return { tipo: 'excavar', tx, ty };
    if (agua === 'dulce') return { tipo: 'beber' };
    if (agua === 'salada') return { tipo: 'mar' };
    return null;
  }

  accion() {
    if (!this.local) return;
    if (this.colocando) { this.confirmarColocar(); return; }
    const o = this.objetivo;
    if (!o) return;
    const ahora = performance.now();
    if (o.tipo === 'atacar') {
      // combo de 3 (igual que en el servidor): el 2.º y el 3.º salen más rápido; el 3.º pega más
      const at = CLASES[this.local.clase].ataque;
      const desde = ahora - this.ultimoAtaque;
      const espera = at.espera * (this.combo === 3 ? COMBO.descanso : this.combo >= 1 ? COMBO.rapido : 1);
      if (desde < espera) return;
      this.combo = this.combo >= 1 && this.combo < 3 && desde <= at.espera + COMBO.ventana ? this.combo + 1 : 1;
      this.ultimoAtaque = ahora;
      this.local.dir = o.bicho.x >= this.local.x ? 1 : -1;
      this.local.golpear();
      this.sonido?.efecto('ataque');
      if (this.combo > 1) textoFlotante(this, this.local.x + this.local.dir * 18, this.local.y - 64, this.combo === 3 ? '¡x3!' : 'x2', this.combo === 3 ? '#ffd34d' : '#fff8ec');
      if (this.combo === 3) this.local.golpe = 1.25;
      if (at.tipo === 'lejos') this.lanzarProyectil(this.local, o.bicho, at.proyectil, at.area);
      this.sala.send('atacar', { id: o.bicho.id });
      return;
    }
    if (ahora - this.ultimaAccion < ESPERA_GOLPE) return;
    this.ultimaAccion = ahora;
    if (o.tipo === 'golpear') {
      this.local.golpear(this.herramientaPara(o.rec.tipo));
      this.local.dir = o.rec.x >= this.local.x ? 1 : -1;
      this.sala.send('golpear', { id: o.rec.id });
    } else if (o.tipo === 'beber') {
      this.local.golpear();
      this.sala.send('beber');
    } else if (o.tipo === 'excavar') {
      this.local.golpear();
      this.sala.send('excavar');
    } else if (o.tipo === 'mar') {
      this.hud.aviso('El agua de mar es salada: llena una botella y ponle cloro');
    } else if (o.tipo === 'entrar') {
      this.sala.send('entrar', o.cueva !== undefined ? { cueva: o.cueva } : o.barco !== undefined ? { barco: o.barco } : { id: o.id });
    } else if (o.tipo === 'salir' || o.tipo === 'subir' || o.tipo === 'subir-capa') {
      this.sala.send('salir');
    } else if (o.tipo === 'bajar-capa') {
      this.sala.send('entrar', { bajar: true });
    } else if (o.tipo === 'invocar') {
      this.sala.send('invocar');
    } else if (o.tipo === 'navegar' || o.tipo === 'bajar') {
      this.sala.send('navegar');
    } else if (o.tipo === 'bucear') {
      this.sala.send('bucear', { i: o.i });
    } else if (o.tipo === 'abrir') {
      this.sala.send(o.estructura === 'horno' ? 'abrirHorno' : 'abrirCofre', { id: o.id });
    } else if (o.tipo === 'olvidado' || o.tipo === 'premio') {
      this.sala.send('abrirOlvidado', { id: o.id });
    } else if (o.tipo === 'editar') {
      const e = this.sala.state.estructuras.get(o.id);
      if (e) this.creativoUI?.editar(o.id, e.tipo);
    } else if (o.tipo === 'hablar') {
      this.sala.send('hablarGuia', { id: o.id });
    } else if (o.tipo === 'dormir') {
      this.sala.send('dormir', { id: o.id });
    } else if (o.tipo === 'intercambiar') {
      this.local.dir = o.bicho.x >= this.local.x ? 1 : -1;
      this.sala.send('trueques', { id: o.bicho.id });
    } else if (o.tipo === 'runa') {
      this.sala.send('tocarRuna', { id: o.id });
    } else if (o.tipo === 'trasquilar') {
      this.local.dir = o.bicho.x >= this.local.x ? 1 : -1;
      this.local.golpear();
      this.sala.send('trasquilar', { id: o.bicho.id });
    } else if (o.tipo === 'cosechar' || o.tipo === 'talarPlanta') {
      this.local.dir = o.planta.rec.x >= this.local.x ? 1 : -1;
      this.local.golpear();
      this.sala.send(o.tipo === 'cosechar' ? 'cosechar' : 'golpearPlanta', { tx: o.planta.tx, ty: o.planta.ty });
    } else if (o.tipo === 'pescar' || o.tipo === 'jalar' || o.tipo === 'esperar') {
      this.local.golpear();
      this.sala.send('pescar');
    }
  }

  // La barra grande del jefe, arriba, mientras esté cerca.
  pintarJefe() {
    let jefe = null;
    if (this.local && this.dentro?.[0] === 'a') {
      for (const b of this.bichos.values()) if (b.def.jefe && !b.muriendo && Math.hypot(b.x - this.local.x, b.y - this.local.y) < 700) jefe = b;
    }
    const estado = jefe ? Math.round(jefe.vida) : null;
    if (estado === this.jefeVisto) return;
    this.jefeVisto = estado;
    this.hud.jefe(estado, jefe?.def.vida ?? 1, jefe?.def.nombre);
  }

  // la herramienta que traes en la mano, si sirve para este recurso
  herramientaPara(tipo) {
    const c = this.hud.inventarioActual[this.hud.equipado];
    return c && ITEMS[c.item].herramienta === RECURSOS[tipo]?.herramienta ? c.item : null;
  }

  hornear(receta) { this.sala.send('hornear', { receta }); }
  sacarHorno() { this.sala.send('sacarHorno'); }
  cerrarHorno() { this.sala.send('cerrarHorno'); this.hud.ocultarHorno(); }
  refrescarHorno() { const id = this.hud.hornoAbierto; if (id) this.sala.send('abrirHorno', { id }); }

  usar(casilla) {
    const c = this.hud.inventarioActual[casilla];
    const tipo = c && ITEMS[c.item].coloca;
    if (tipo && this.local?.enBarca) { this.hud.aviso('Baja de la barca para construir'); return; }
    if (tipo) {
      if (this.colocando?.casilla === casilla) this.cancelarColocar();
      else this.iniciarColocar(casilla, tipo);
      return;
    }
    if (c && ITEMS[c.item].comida) this.sonido?.efecto('comer');
    this.sala.send('usar', { casilla });
  }
  craftear(receta) { this.sala.send('craftear', { receta }); }

  // Marco y grietas en la casilla que vas a excavar.
  pintarMarco(o) {
    const g = this.marco;
    g.clear();
    if (o?.tipo !== 'excavar') return;
    const x0 = o.tx * TILE, y0 = o.ty * TILE;
    g.lineStyle(3, 0xffffff, 0.8).strokeRoundedRect(x0 + 2, y0 + 2, TILE - 4, TILE - 4, 7);
    const d = this.danoSuelo.get(`${o.tx},${o.ty}`);
    if (!d || performance.now() - d.t > 60000) return;
    g.lineStyle(2.5, 0x2b1d2e, 0.65);
    const cx = x0 + TILE / 2, cy = y0 + TILE / 2;
    const grietas = [[[-9, -6], [-3, -1], [2, -4]], [[1, 2], [6, 7], [10, 5]], [[-2, 3], [-7, 9]]];
    for (let i = 0; i < Math.ceil(d.frac * grietas.length); i++) {
      const pts = grietas[i];
      g.beginPath(); g.moveTo(cx, cy);
      for (const [a, b] of pts) g.lineTo(cx + a, cy + b);
      g.strokePath();
    }
  }

  update(_t, dtReal) {
    const dt = Math.min(dtReal, 50);
    this.graficos?.actualizar(dt);
    if (!this.cargaLista) this.revisarCarga();
    const yo = this.local;
    if (yo) {
      // sin conexión (reconectando) te quedas quieto, como te ve el servidor
      const v = this.dashando || this.sala.reconnection?.isReconnecting ? { x: 0, y: 0 } : this.controles.leer();
      if (this.dashando) this.moverDash(yo, dt);
      else if (v.x || v.y) {
        const paso = (yo.enBarca ? VELOCIDAD_BARCA : VELOCIDAD) * dt / 1000;
        const [nx, ny] = this.mundo.mover(yo.x, yo.y, v.x * paso, v.y * paso, this.agotados, this.bloqueadas, !!yo.enBarca);
        yo.mov = nx !== yo.x || ny !== yo.y;
        yo.x = nx; yo.y = ny;
        if (Math.abs(v.x) > 0.2) yo.dir = v.x > 0 ? 1 : -1;
        this.mirada = Math.abs(v.y) > Math.abs(v.x) ? { x: 0, y: Math.sign(v.y) } : { x: Math.sign(v.x), y: 0 };
        if (this.colocando?.apunta && this.controles.esTactil) this.colocando.apunta = null;
      } else {
        yo.mov = false;
      }
      if (this.controles.esTactil) this.controles.dashListo(performance.now() - this.ultimoDash >= DASH.espera);
      // con el botón apretado sigues pegando (el combo pone el ritmo)
      if (this.controles.presionada && this.objetivo?.tipo === 'atacar') this.accion();
      this.revisarCritico(dt);
      this.revisarBioma(dt);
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
        this.indicador.setVisible(true).setPosition(o.x, o.y - o.alto + Math.sin(t * 6) * 3).setFillStyle(o.tipo === 'atacar' ? 0xff7a7a : 0xffffff);
      } else {
        this.indicador.setVisible(false);
      }
      this.pintarMarco(o);
      const herr = o?.tipo === 'golpear' ? this.herramientaPara(o.rec.tipo) : o?.tipo === 'talarPlanta' ? this.herramientaPara('arbol') : null;
      let etiqueta = o ? (o.tipo === 'golpear' || o.tipo === 'talarPlanta' ? (herr ? (ITEMS[herr].herramienta === 'arbol' ? 'Talar' : 'Picar') : 'Golpear') : o.cazar ? 'Cazar' : ETIQUETA[o.tipo]) : '';
      const movible = !this.colocando && this.movibleDelante();
      const sq = movible && this.estructuras.get(movible);
      const quitable = sq && !ESTRUCTURAS[sq.tipo].casa && !ESTRUCTURAS[sq.tipo].pueblo;
      if (this.controles.esTactil && this.botonMover.hidden === !!movible) this.botonMover.hidden = !movible;
      if (this.controles.esTactil && this.botonQuitar.hidden === !!quitable) this.botonQuitar.hidden = !quitable;
      if (this.colocando) etiqueta = 'Colocar';
      if (this.controles.esTactil) {
        this.controles.etiquetaAccion(etiqueta);
      } else {
        const extra = (movible ? ' · [R] Mover' : '') + (quitable ? ' · [Q] Quitar' : '');
        const texto = this.colocando ? '[Espacio] Colocar · [Esc] Cancelar' : o ? `[Espacio] ${etiqueta}${extra}` : extra ? extra.slice(3) : '';
        this.pista.setVisible(!!texto).setText(texto).setPosition(yo.x, yo.y - 96);
      }
    }

    for (const [sid, p] of this.jugadores) {
      if (p !== yo) p.interpolar(dt);
      p.actualizar(dt);
      // los muy heridos van dejando gotas
      const vida = this.sala.state.jugadores.get(sid)?.vida ?? 100;
      if (vida > 0 && vida <= 10 && !p.enBarca) {
        const resta = (this.goteos.get(sid) ?? 0) - dt;
        if (resta <= 0) { this.sangre.goteo(p.x, p.y); this.goteos.set(sid, p.mov ? 380 : 950); } else this.goteos.set(sid, resta);
      }
    }
    this.efectos?.actualizar(dt);
    // si te alejas del aldeano (o se fue), se cierra el trueque
    const tid = this.trueque?.id;
    if (tid) { const b = this.bichos.get(tid); if (!b || !this.local || Math.hypot(b.x - this.local.x, b.y - this.local.y) > 130) this.trueque.cerrar(); }
    for (const b of this.bichos.values()) {
      b.actualizar(dt);
      // te vio: "!" y un ruido, una vez por acercamiento
      if (!this.local || b.muriendo || !b.def.vision || !this.esPeligroso(b) || b.def.acuatico) continue;
      const d = Math.hypot(b.x - this.local.x, b.y - this.local.y);
      if (!b.teVio && d < b.def.vision * 0.9) {
        b.teVio = true; b.alertar();
        if (performance.now() > (this.ultimaAlerta ?? 0)) { this.ultimaAlerta = performance.now() + 2500; this.sonido?.efecto(b.def.escala > 1.3 ? 'grunido' : 'crujido'); }
      } else if (b.teVio && d > b.def.vision * 1.5) b.teVio = false;
    }
    this.pintarJefe();
    this.pintarNoche();
    this.pintarOjos();
    this.ambiente();
    this.sincronizarPuntos();
    const tt = this.time.now / 1000;
    for (const { c, p } of this.marcasPuntos.values()) c.y = p.y - 82 + Math.sin(tt * 3 + p.x) * 3;
    this.actualizarGuias();
    this.pintarPesca();
    this.relojMusica -= dt;
    if (this.relojMusica <= 0) {   // la música sigue al lugar y la hora
      this.relojMusica = 1000;
      const z = typeof this.dentro === 'string' ? this.dentro[0] : null;
      this.sonido?.modo(z === 'c' || z === 'p' || z === 'a' ? 'cueva' : z ? 'mar' : esDeNoche(this.sala.state.hora ?? 720) && this.dentro === null ? 'noche' : 'dia');
    }
    this.relojMinimapa -= dt;
    if (this.relojMinimapa <= 0 && this.local) { this.relojMinimapa = 250; this.minimapa.pintar(this.datosMinimapa()); }
    if (this.mapa?.abierto) {
      this.relojMapa -= dt;
      if (this.relojMapa <= 0) { this.relojMapa = 400; this.mapa.actualizar(this.datosMapa()); }
    }

    this.revisarChunks -= dt;
    if (this.revisarChunks <= 0 && this.dentro === null) { this.revisarChunks = 120; this.actualizarChunks(); }
  }
}
