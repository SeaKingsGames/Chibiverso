// Efectos de ambiente que no cambian el juego, solo cómo se ve:
// - afuera: destellos y olitas sobre el agua (pocos, cerca de la cámara);
// - en cuevas y fondo marino: polvito o plancton que flota;
// - bajo el agua: burbujas que suben de tu personaje, algas que se mecen y rayos de luz (capa #rayos).
import { TILE } from '../../compartido/reglas.js';
import { hash2 } from '../../compartido/mundo.js';

const TINTA = 0x2b1d2e;

export class Efectos {
  constructor(escena) {
    this.e = escena;
    this.destellos = [];
    this.motas = 0;
    this.relojMotas = 0;
    this.relojBurbujas = 0;
    this.bajoAgua = false;
    this.texturas();
  }

  // Texturas chiquitas hechas a mano (una sola vez).
  texturas() {
    const e = this.e;
    if (e.textures.exists('destello')) return;
    const g = e.add.graphics();
    // destello de 4 puntas
    g.fillStyle(0xffffff, 1);
    g.fillPoints([{ x: 12, y: 0 }, { x: 14, y: 10 }, { x: 24, y: 12 }, { x: 14, y: 14 }, { x: 12, y: 24 }, { x: 10, y: 14 }, { x: 0, y: 12 }, { x: 10, y: 10 }], true);
    g.generateTexture('destello', 24, 24); g.clear();
    // olita
    g.lineStyle(3, 0xffffff, 1);
    g.beginPath(); g.arc(9, 12, 7, Math.PI * 1.15, Math.PI * 1.85); g.strokePath();
    g.beginPath(); g.arc(23, 12, 7, Math.PI * 1.15, Math.PI * 1.85); g.strokePath();
    g.generateTexture('olita', 32, 14); g.clear();
    // burbuja
    g.fillStyle(0xd6f6ff, 0.25).fillCircle(8, 8, 6);
    g.lineStyle(2, 0xffffff, 0.9).strokeCircle(8, 8, 6);
    g.fillStyle(0xffffff, 0.9).fillCircle(6, 6, 1.6);
    g.generateTexture('burbuja', 16, 16); g.clear();
    // mota (polvito o plancton)
    g.fillStyle(0xffffff, 0.35).fillCircle(4, 4, 4);
    g.fillStyle(0xffffff, 1).fillCircle(4, 4, 1.8);
    g.generateTexture('mota', 8, 8); g.clear();
    // alga: hoja larga ondulada con outline (trazo grueso oscuro y encima el verde)
    const centro = [];
    for (let k = 0; k <= 10; k++) centro.push({ x: 14 + Math.sin(k * 0.9) * 4, y: 86 - k * 8 });
    g.lineStyle(10, TINTA, 1).strokePoints(centro);
    g.fillStyle(TINTA, 1).fillCircle(centro[10].x, centro[10].y, 5).fillCircle(centro[0].x, centro[0].y, 5);
    g.lineStyle(6, 0x3f9a4a, 1).strokePoints(centro);
    g.fillStyle(0x3f9a4a, 1).fillCircle(centro[10].x, centro[10].y, 3);
    g.lineStyle(2, 0x7fd66a, 0.8).strokePoints(centro.slice(1, 9).map((p) => ({ x: p.x - 1.5, y: p.y })));
    g.generateTexture('alga', 28, 90);
    g.destroy();
  }

  actualizar(dt) {
    const e = this.e, yo = e.local;
    if (!yo) return;
    const zona = typeof e.dentro === 'string' ? e.dentro[0] : null;
    const bajo = zona === 'm' || zona === 'b';
    if (bajo !== this.bajoAgua) { this.bajoAgua = bajo; document.body.classList.toggle('bajo-agua', zona === 'm' || zona === 'b'); }
    if (e.dentro === null) this.agua(dt);
    if (zona === 'c' || zona === 'p' || zona === 'a' || zona === 'm') this.flotando(dt, zona);
    if (bajo) this.burbujas(dt);
  }

  // Destellos y olitas sobre el agua, en casillas al azar que se ven en pantalla.
  agua(dt) {
    const e = this.e, cam = e.cameras.main, v = cam.worldView;
    const noche = e.luz?.osc > 0.4;
    const maximo = noche ? 6 : 16;
    if (this.destellos.length >= maximo) return;
    for (let intento = 0; intento < 3; intento++) {
      const x = v.x + Math.random() * v.width, y = v.y + Math.random() * v.height;
      const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
      if (!e.mundo.esAgua(e.mundo.tile(tx, ty))) continue;
      const ola = Math.random() < 0.45;
      const img = e.add.image(x, y, ola ? 'olita' : 'destello').setDepth(-1e5 + 3).setAlpha(0)
        .setTint(noche ? 0x9fc8ff : 0xffffff).setScale(ola ? 0.7 : 0.2);
      this.destellos.push(img);
      const fin = () => { img.destroy(); this.destellos.splice(this.destellos.indexOf(img), 1); };
      if (ola) e.tweens.add({ targets: img, alpha: 0.55, x: x + 10, duration: 900, yoyo: true, hold: 300, ease: 'Sine.easeInOut', onComplete: fin });
      else e.tweens.add({ targets: img, alpha: 0.95, scale: 0.55 + Math.random() * 0.35, angle: 45, duration: 380, yoyo: true, ease: 'Sine.easeOut', onComplete: fin });
      return;
    }
  }

  // Polvito en las cuevas (crema) y plancton en el fondo marino (celeste), cerca de ti.
  flotando(dt, zona) {
    this.relojMotas -= dt;
    if (this.relojMotas > 0 || this.motas > 14) return;
    this.relojMotas = 220;
    const e = this.e, yo = e.local;
    const x = yo.x + (Math.random() - 0.5) * 420, y = yo.y + (Math.random() - 0.5) * 300;
    const color = zona === 'm' ? 0xbff6ff : zona === 'a' ? 0xe7c8ff : zona === 'p' ? 0xc8dcff : 0xfff1cf;
    const m = e.add.image(x, y, 'mota').setTint(color).setAlpha(0).setScale(0.6 + Math.random() * 0.8).setDepth(1e6 - 10);
    this.motas++;
    const sube = zona === 'm' ? -30 - Math.random() * 30 : (Math.random() - 0.5) * 20;
    e.tweens.add({ targets: m, alpha: { from: 0, to: 0.8 }, duration: 900, yoyo: true, hold: 1200 + Math.random() * 1500 });
    e.tweens.add({ targets: m, x: x + (Math.random() - 0.5) * 50, y: y + sube, duration: 3200 + Math.random() * 1400, ease: 'Sine.easeInOut',
      onComplete: () => { m.destroy(); this.motas--; } });
  }

  // Burbujas que salen de tu casco y suben meneándose.
  burbujas(dt) {
    this.relojBurbujas -= dt;
    if (this.relojBurbujas > 0) return;
    this.relojBurbujas = 1100 + Math.random() * 700;
    const e = this.e, yo = e.local;
    for (let k = 0; k < 2 + Math.floor(Math.random() * 2); k++) {
      const b = e.add.image(yo.x + 6 * yo.dir, yo.y - 58, 'burbuja').setScale(0.35 + Math.random() * 0.4).setDepth(yo.y + 40).setAlpha(0.9);
      e.tweens.add({ targets: b, y: b.y - 70 - Math.random() * 40, duration: 1400 + Math.random() * 600, delay: k * 140, ease: 'Sine.easeIn', onComplete: () => b.destroy() });
      e.tweens.add({ targets: b, x: b.x + (Math.random() < 0.5 ? -8 : 8), duration: 300, yoyo: true, repeat: 3, delay: k * 140, ease: 'Sine.easeInOut' });
      e.tweens.add({ targets: b, alpha: 0, delay: 1000 + k * 140, duration: 500 });
    }
  }

  // Algas que se mecen en el fondo marino, pegadas a las rocas (salen de la semilla). Devuelve las imágenes.
  algas(c, semilla) {
    const e = this.e, lista = [], { W, H, g } = c;
    const piso = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !g[y * W + x];
    for (let y = 2; y < H - 2; y++) {
      for (let x = 1; x < W - 1; x++) {
        if (!piso(x, y) || !piso(x, y - 1)) continue;
        if (piso(x - 1, y) && piso(x + 1, y) && piso(x, y + 1)) continue;
        if (Math.abs(x - c.mid) < 3 && y > H - 8) continue;   // no tapar la subida
        if (hash2(semilla + 90 + c.i, x, y) > 0.2) continue;
        const px = c.o.x + (x + 0.5) * TILE, py = c.o.y + (y + 0.9) * TILE;
        for (let k = 0; k < 2; k++) {
          const a = e.add.image(px + (k ? 9 : -5), py, 'alga').setOrigin(0.5, 1).setScale(0.5 + hash2(semilla + 91, x, y + k) * 0.35)
            .setDepth(py - 1).setAngle(-4 + k * 6).setTint(k ? 0xbfe8a0 : 0xffffff);
          e.tweens.add({ targets: a, angle: 6 - k * 10, duration: 1600 + hash2(semilla + 92, x, k) * 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
          lista.push(a);
        }
      }
    }
    return lista;
  }
}
