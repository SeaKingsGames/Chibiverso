// Mejoras visuales, cada una con su opción (ver opciones.js):
// - Luces con relieve: de noche y en las cuevas, las antorchas, fogatas, faroles y lo que brilla iluminan de
//   verdad (luces de Phaser) y cada dibujo tiene relieve con un normal map hecho aquí a partir de su silueta.
// - Agua con brillos, viento en los árboles, clima (lluvia, nieve y ceniza) y color según el bioma.
// - Contador de FPS y aviso si el juego va lento con gráficos altos.
import Phaser from 'phaser';
import { TERRENO, TILE } from '../../compartido/reglas.js';
import { opciones, alCambiarOpcion } from './opciones.js';

export const MAX_LUCES = 16;   // va en la configuración del juego (render.maxLights)

const MECEN = new Map([   // cuánto se mece con el viento
  ['arbol', 0.022], ['pino-nevado', 0.016], ['arbol-muerto', 0.012], ['arbol-selva', 0.02], ['arbol-encantado', 0.022], ['pino', 0.016],
  ['arbusto', 0.035], ['arbusto-seco', 0.03], ['bambu', 0.04], ['arbusto-cacao', 0.03], ['flor-luna', 0.05],
]);
// Color del mundo en cada bioma: saturación, giro de tono y brillo
const COLOR_BIOMA = {
  pradera: [0.06, 0, 1], desierto: [0.12, -5, 1.03], tundra: [-0.16, 6, 1.02], muerto: [-0.3, -3, 0.95],
  selva: [0.2, 0, 0.98], encantado: [0.1, 7, 1], montanas: [-0.08, 2, 1],
};
const esAgua = (t) => t === TERRENO.HONDA || t === TERRENO.BAJA;

export class Graficos {
  constructor(e) {
    this.e = e;
    this.webgl = e.renderer.type === Phaser.WEBGL;
    this.luzReal = false;
    this.pool = [];
    this.normales = new Set();   // texturas con normal map (o en cola)
    this.cola = [];
    this.nuevos = [];
    this.revisar = 0;
    this.t = 0;
    this.mecidos = false;
    e.events.on('addedtoscene', (go) => { if (this.luzReal) this.nuevos.push(go); });
    this.crearTexturas();
    this.crearBrillos();
    this.crearClima();
    this.crearColor();
    this.fps = { caja: document.getElementById('fps'), reloj: 0, lentos: 0, avisado: false };
    this.quitarOyente = alCambiarOpcion((llave) => {
      if (llave === 'luces' && !opciones.luces) this.usarLuces(false);
      if (llave === 'viento' && !opciones.viento) this.quietos();
    });
    e.events.once('shutdown', () => this.quitarOyente());
  }

  // ---------- texturas chiquitas hechas aquí ----------
  crearTexturas() {
    const g = this.e.make.graphics({}, false);
    if (!this.e.textures.exists('destello')) {   // estrellita de 4 puntas
      g.fillStyle(0xffffff);
      g.fillPoints([{ x: 8, y: 0 }, { x: 9.6, y: 6.4 }, { x: 16, y: 8 }, { x: 9.6, y: 9.6 }, { x: 8, y: 16 }, { x: 6.4, y: 9.6 }, { x: 0, y: 8 }, { x: 6.4, y: 6.4 }], true);
      g.generateTexture('destello', 16, 16);
    }
    g.clear();
    if (!this.e.textures.exists('gota')) { g.fillStyle(0xdff0ff); g.fillRoundedRect(0, 0, 3, 18, 1.5); g.generateTexture('gota', 3, 18); }
    g.clear();
    if (!this.e.textures.exists('copo')) { g.fillStyle(0xffffff); g.fillCircle(4, 4, 4); g.generateTexture('copo', 8, 8); }
    g.clear();
    if (!this.e.textures.exists('ceniza-cae')) { g.fillStyle(0x8a8190); g.fillRect(0, 0, 5, 4); g.generateTexture('ceniza-cae', 5, 4); }
    g.destroy();
  }

  // ---------- luces con relieve ----------
  // Lo recibe pintarNoche: la oscuridad (osc), el tinte de la noche y las luces cercanas en el mundo
  // ([x, y, r1, r2, fuerza, color], la primera eres tú). Devuelve true si la noche la pintan las luces.
  noche(osc, tinte, fuentes, enCasa) {
    const quiere = this.webgl && opciones.luces && !enCasa && osc > (this.luzReal ? 0.08 : 0.14);
    this.usarLuces(quiere);
    if (!quiere) return false;
    // la misma oscuridad que la capa de siempre, pero como luz ambiente
    const a = osc * 0.94, [r, g, b] = tinte.split(',').map((n) => Number(n) / 255);
    const amb = (c) => Math.round(Math.min(1, (1 - a) + a * c) * 255);
    this.e.lights.setAmbientColor((amb(r) << 16) | (amb(g) << 8) | amb(b));
    const fuerza = 0.65 + osc * 0.6;
    this.pool.forEach((luz, i) => {
      const f = fuentes[i];
      if (!f) { luz.setVisible(false); return; }
      const [x, y, r1, r2, k, color] = f;
      luz.setPosition(x, y);
      luz.setRadius(r2 * (i === 0 ? 1.35 : 1.2));   // la luz de Phaser se apaga antes que el hueco de siempre
      luz.setColor(color);
      luz.setIntensity(fuerza * k * (i === 0 ? 1 : 1.15));
      luz.setZ(Math.max(12, Math.min(r1 * 0.5, r2 * 0.09)));   // baja: así se nota el relieve
      luz.setVisible(true);
    });
    return true;
  }

  usarLuces(on) {
    if (on === this.luzReal) return;
    this.luzReal = on;
    const L = this.e.lights;
    if (on) {
      L.enable();
      if (!this.pool.length) for (let i = 0; i < MAX_LUCES; i++) { const l = L.addLight(0, 0, 100, 0xffffff, 1); l.setVisible(false); this.pool.push(l); }
    }
    for (const go of this.todos()) if (this.alumbrable(go)) { go.setLighting(on); if (on) this.pedirNormal(go); }
    if (!on) { L.disable(); this.nuevos.length = 0; }
  }

  *todos(lista = this.e.children.list) {
    for (const go of lista) { yield go; if (go.list) yield* this.todos(go.list); }
  }

  // Dibujos del mundo (no letreros, barras ni figuras)
  alumbrable(go) {
    return (go.type === 'Image' || go.type === 'Sprite') && !go.sinLuz && go.scrollFactorX === 1;
  }

  pedirNormal(go) {
    const key = go.texture?.key;
    if (!key || this.normales.has(key)) return;
    this.normales.add(key);
    this.cola.push(key);
  }

  // Normal map desde la silueta: la altura es la transparencia suavizada (lo de adentro sube) y las
  // líneas oscuras del contorno se hunden un poco, como plastilina con su raya.
  hacerNormal(key) {
    const tex = this.e.textures.get(key), src = tex?.getSourceImage?.();
    if (!src || !(src instanceof HTMLImageElement) || !src.width) return;   // los canvas (terreno) quedan planos
    const w = src.width, h = src.height, n = w * h;
    const lienzo = document.createElement('canvas');
    lienzo.width = w; lienzo.height = h;
    const ctx = lienzo.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(src, 0, 0, w, h);
    const px = ctx.getImageData(0, 0, w, h), d = px.data;
    let alt = new Float32Array(n), tmp = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const al = d[i * 4 + 3] / 255, lum = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
      alt[i] = al * (1 - (1 - lum) * 0.22);
    }
    const r = Math.max(2, Math.min(11, Math.round(Math.min(w, h) * 0.04)));
    for (let pasada = 0; pasada < 2; pasada++) {   // desenfoque de caja, a lo ancho y a lo alto
      for (let y = 0; y < h; y++) {
        let s = 0; const f = y * w;
        for (let x = -r; x <= r; x++) s += alt[f + Math.min(w - 1, Math.max(0, x))];
        for (let x = 0; x < w; x++) {
          tmp[f + x] = s / (2 * r + 1);
          s += alt[f + Math.min(w - 1, x + r + 1)] - alt[f + Math.max(0, x - r)];
        }
      }
      for (let x = 0; x < w; x++) {
        let s = 0;
        for (let y = -r; y <= r; y++) s += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
        for (let y = 0; y < h; y++) {
          alt[y * w + x] = s / (2 * r + 1);
          s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
        }
      }
    }
    const fuerte = 3.6 * r;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const dx = alt[i + (x < w - 1 ? 1 : 0)] - alt[i - (x > 0 ? 1 : 0)];
        const dy = alt[i + (y < h - 1 ? w : 0)] - alt[i - (y > 0 ? w : 0)];
        let nx = -dx * fuerte, ny = dy * fuerte, nz = 1;   // verde hacia arriba (convención OpenGL)
        const l = Math.hypot(nx, ny, nz);
        nx /= l; ny /= l; nz /= l;
        d[i * 4] = (nx * 0.5 + 0.5) * 255; d[i * 4 + 1] = (ny * 0.5 + 0.5) * 255; d[i * 4 + 2] = (nz * 0.5 + 0.5) * 255; d[i * 4 + 3] = 255;
      }
    }
    ctx.putImageData(px, 0, 0);
    tex.setDataSource(lienzo);
    alt = tmp = null;
  }

  // ---------- agua con brillos ----------
  crearBrillos() {
    this.brillos = [];
    for (let i = 0; i < 18; i++) {
      const s = this.e.add.image(0, 0, 'destello').setDepth(-9e5).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setVisible(false);
      s.sinLuz = true;
      this.brillos.push({ s, vida: -Math.random() * 1500, dur: 1 });
    }
  }

  pintarBrillos(dt) {
    const e = this.e, encendido = opciones.agua && e.dentro == null && e.local;
    const noche = e.luz?.osc ?? 0;
    for (const b of this.brillos) {
      if (!encendido) { if (b.s.visible) b.s.setVisible(false); continue; }
      b.vida += dt;
      if (b.vida < 0) continue;
      if (b.vida >= b.dur || !b.s.visible) {   // busca otro lugar con agua a la vista
        const v = e.cameras.main.worldView;
        let puesto = false;
        for (let k = 0; k < 5 && !puesto; k++) {
          const x = v.x + Math.random() * v.width, y = v.y + Math.random() * v.height;
          if (esAgua(e.mundo.tile(Math.floor(x / TILE), Math.floor(y / TILE)))) { b.s.setPosition(x, y); puesto = true; }
        }
        b.vida = puesto ? 0 : -400 - Math.random() * 800;
        b.dur = 700 + Math.random() * 1100;
        b.s.setVisible(puesto).setTint(noche > 0.4 ? 0xbfd4ff : 0xffffff);
        continue;
      }
      const p = b.vida / b.dur, brillo = Math.sin(p * Math.PI);
      b.s.setAlpha(brillo * (noche > 0.4 ? 0.3 : 0.75)).setScale(0.25 + brillo * 0.4).setRotation(p * 0.8);
    }
  }

  // ---------- viento ----------
  mecer() {
    const e = this.e, v = e.cameras.main.worldView, t = this.t / 1000;
    const fuerza = e.clima === 'lluvia' ? 1.8 : 1;
    for (const { rec, img } of e.recursos.values()) {
      const amp = MECEN.get(rec.tipo);
      if (!amp || rec.x < v.x - 120 || rec.x > v.right + 120 || rec.y < v.y - 60 || rec.y > v.bottom + 260) continue;
      img.rotation = Math.sin(t * 1.6 + rec.x * 0.013 + rec.y * 0.007) * amp * fuerza + Math.sin(t * 3.7 + rec.x * 0.05) * amp * 0.25;
    }
    this.mecidos = true;
  }

  quietos() {
    if (!this.mecidos) return;
    for (const { img } of this.e.recursos.values()) img.rotation = 0;
    this.mecidos = false;
  }

  // ---------- clima ----------
  crearClima() {
    const e = this.e;
    this.zonaClima = new Phaser.Geom.Rectangle(0, -30, 800, 1);
    const base = { emitting: false, emitZone: { type: 'random', source: this.zonaClima } };
    this.lluvia = e.add.particles(0, 0, 'gota', { ...base, lifespan: 900, speedY: { min: 720, max: 900 }, speedX: { min: -150, max: -110 }, rotate: 9, alpha: { min: 0.35, max: 0.6 }, scaleY: { min: 0.7, max: 1.2 }, frequency: 14, quantity: 3 });
    this.nieve = e.add.particles(0, 0, 'copo', { ...base, lifespan: 6500, speedY: { min: 35, max: 75 }, speedX: { min: -25, max: 20 }, scale: { min: 0.45, max: 1.2 }, alpha: { min: 0.6, max: 0.95 }, frequency: 30, quantity: 3 });
    this.ceniza = e.add.particles(0, 0, 'ceniza-cae', { ...base, lifespan: 7000, speedY: { min: 18, max: 40 }, speedX: { min: 8, max: 30 }, rotate: { min: 0, max: 360 }, alpha: { min: 0.5, max: 0.9 }, tint: [0x8a8190, 0x6a6270, 0xff8a3b], frequency: 70, quantity: 2 });
    for (const em of [this.lluvia, this.nieve, this.ceniza]) { em.setDepth(8e6); em.sinLuz = true; }
  }

  // La lluvia es la misma para todos: se decide por tramos de 4 minutos del reloj, con la semilla del mundo.
  llueve(bioma) {
    const prob = bioma === 'selva' ? 0.45 : bioma === 'encantado' ? 0.25 : bioma === 'pradera' || bioma === 'montanas' ? 0.22 : 0;
    if (!prob) return false;
    const tramo = Math.floor(Date.now() / 240000);
    const h = Math.imul(tramo ^ (this.e.sala.state.semilla | 0), 2654435761) >>> 0;
    return (h % 1000) / 1000 < prob;
  }

  pintarClima() {
    const e = this.e, yo = e.local;
    let clima = null;
    if (opciones.clima && yo && e.dentro == null) {
      const tx = Math.floor(yo.x / TILE), ty = Math.floor(yo.y / TILE);
      const bioma = e.mundo.biomas ? e.mundo.bioma(tx, ty) : 'pradera';
      if (bioma === 'tundra' || (bioma === 'montanas' && e.mundo.tile(tx, ty) === TERRENO.NIEVE)) clima = 'nieve';
      else if (bioma === 'muerto') clima = 'ceniza';
      else if (this.llueve(bioma)) clima = 'lluvia';
      this.bioma = bioma;
    }
    e.clima = clima;
    const v = e.cameras.main.worldView;
    this.zonaClima.x = -v.width * 0.15; this.zonaClima.width = v.width * 1.4;
    for (const [nombre, em] of [['lluvia', this.lluvia], ['nieve', this.nieve], ['ceniza', this.ceniza]]) {
      em.setPosition(v.x, v.y);
      if (em.emitting !== (clima === nombre)) em.emitting = clima === nombre;
    }
  }

  // ---------- color según el bioma (y viñeta suave) ----------
  crearColor() {
    this.color = null;
    this.colorActual = [0, 0, 1];
  }

  pintarColor(dt) {
    const quiere = this.webgl && opciones.color;
    const cam = this.e.cameras.main;
    if (!quiere) {
      if (this.color) { cam.filters.internal.remove(this.color.matriz); cam.filters.external.remove(this.color.vineta); this.color = null; }
      return;
    }
    if (!this.color) {
      this.color = { matriz: cam.filters.internal.addColorMatrix(), vineta: cam.filters.external.addVignette(0.5, 0.5, 0.9, 0.22), clave: '' };
    }
    const meta = [...(COLOR_BIOMA[this.e.dentro == null ? this.bioma : ''] ?? [0, 0, 1])];
    if (this.e.clima === 'lluvia') { meta[0] -= 0.15; meta[2] *= 0.88; }
    const k = Math.min(1, dt / 900);
    this.colorActual = this.colorActual.map((c, i) => c + (meta[i] - c) * k);
    const [sat, tono, brillo] = this.colorActual;
    const clave = `${sat.toFixed(3)},${tono.toFixed(2)},${brillo.toFixed(3)}`;
    if (clave !== this.color.clave) {
      this.color.clave = clave;
      const m = this.color.matriz.colorMatrix;
      m.reset();
      m.saturate(sat, true);
      if (Math.abs(tono) > 0.05) m.hue(tono, true);
      if (Math.abs(brillo - 1) > 0.001) m.brightness(brillo, true);
    }
    // en las cuevas la orilla de la pantalla se oscurece más
    const cueva = typeof this.e.dentro === 'string' && 'cpa'.includes(this.e.dentro[0]);
    this.color.vineta.strength = cueva ? 0.45 : 0.22;
  }

  // ---------- cada cuadro ----------
  actualizar(dt) {
    this.t += dt;
    if (this.luzReal) {
      for (const go of this.nuevos) if (go.scene && this.alumbrable(go)) { go.setLighting(true); this.pedirNormal(go); }
      this.nuevos.length = 0;
      if ((this.revisar -= dt) < 0) {   // lo que cambió de dibujo también necesita su relieve
        this.revisar = 1500;
        for (const go of this.todos()) if (this.alumbrable(go)) { if (!go.lighting) go.setLighting(true); this.pedirNormal(go); }
      }
    }
    const t0 = performance.now();
    while (this.cola.length && performance.now() - t0 < 4) this.hacerNormal(this.cola.shift());
    this.pintarBrillos(dt);
    if (opciones.viento) this.mecer(); else this.quietos();
    this.pintarClima();
    this.pintarColor(dt);
    this.medirFps();
  }

  medirFps() {
    const f = this.fps, ahora = performance.now();   // con reloj real: el dt del juego se recorta en equipos lentos
    if (ahora < f.reloj) return;
    f.reloj = ahora + 500;
    const n = Math.round(this.e.game.loop.actualFps);
    if (opciones.fps && f.caja) f.caja.textContent = `${n} FPS`;
    // con gráficos altos y el juego lento un buen rato, una sola vez se sugiere bajarlos
    if (!f.avisado && !document.hidden && (opciones.luces || opciones.color)) {
      f.lentos = n < 32 ? f.lentos + 1 : Math.max(0, f.lentos - 2);
      if (f.lentos >= 16) { f.avisado = true; this.e.hud.aviso('¿Va lento? Baja los gráficos en Menú → Opciones', 5000); }
    }
  }
}
