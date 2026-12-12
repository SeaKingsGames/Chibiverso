// Personaje armado por capas (pies, tronco, manos). Las capas comparten el mismo
// lienzo, así que todo queda alineado y lo que lleva en la mano se mueve con ella.
export const PARTES = ['pie-i', 'pie-d', 'tronco', 'mano-i', 'mano-d'];
export const ORIGEN_Y = (207 + 24) / 254;   // los pies del SVG quedan en (0, 0)
export const ESCALA = 1 / 3;                 // se cargan al triple para que se vean nítidos

export class Personaje {
  constructor(escena, { clase, nombre, x, y, esLocal }) {
    this.escena = escena;
    this.x = x; this.y = y;
    this.objetivo = { x, y };
    this.dir = 1;
    this.mov = false;
    this.fase = Math.random() * 10;
    this.tiempo = Math.random() * 10;
    this.golpe = 0;

    const img = (parte) => escena.add.image(0, 0, `${clase}-${parte}`).setOrigin(0.5, ORIGEN_Y).setScale(ESCALA);
    this.partes = Object.fromEntries(PARTES.map((p) => [p, img(p)]));
    // herramienta que aparece en la mano derecha solo mientras golpea
    this.herramienta = escena.add.image(0, 0, 'item-hacha').setOrigin(0.28, 0.85).setScale(0.42).setVisible(false);
    this.cuerpo = escena.add.container(0, 0, [...PARTES.map((p) => this.partes[p]), this.herramienta]);
    this.sombra = escena.add.ellipse(0, -1, 32, 9, 0x000000, 0.16);
    this.etiqueta = escena.add.text(0, -78, nombre, {
      fontFamily: 'Fredoka, Nunito, sans-serif', fontSize: '13px', fontStyle: '600',
      color: esLocal ? '#ffe27a' : '#ffffff', stroke: '#2b1d2e', strokeThickness: 4,
    }).setOrigin(0.5, 1).setResolution(2);
    this.raiz = escena.add.container(x, y, [this.sombra, this.cuerpo, this.etiqueta]);
  }

  golpear(herramienta = null) {
    this.golpe = 1;
    if (herramienta) this.herramienta.setTexture(`item-${herramienta}`).setVisible(true);
    else this.herramienta.setVisible(false);
  }

  actualizar(dt) {
    const p = this.partes;
    this.tiempo += dt / 1000;
    if (this.mov) this.fase += dt * 0.013; else this.fase = 0;
    const f = this.fase;

    let pieIy = 0, pieDy = 0, pieIx = 0, pieDx = 0, tronco = 0, manoIy = 0, manoDy = 0, manoIx = 0, manoDx = 0;
    if (this.mov) {
      pieIy = -Math.max(0, Math.sin(f)) * 3.5; pieDy = -Math.max(0, Math.sin(f + Math.PI)) * 3.5;
      pieIx = Math.cos(f) * 1.5; pieDx = Math.cos(f + Math.PI) * 1.5;
      tronco = -Math.abs(Math.sin(f)) * 2.5;
      manoIy = tronco + Math.sin(f + Math.PI) * 2; manoDy = tronco + Math.sin(f) * 2;
      manoIx = Math.cos(f + Math.PI) * 1.5; manoDx = Math.cos(f) * 1.5;
    } else {
      tronco = Math.sin(this.tiempo * 3) * 0.9;
      manoIy = manoDy = Math.sin(this.tiempo * 3 - 0.7) * 1.4;
    }
    if (this.golpe > 0) {   // la mano derecha da un golpe rápido hacia adelante
      const k = Math.sin(Math.PI * (1 - this.golpe));
      manoDx += 7 * k; manoDy -= 7 * k;
      this.golpe = Math.max(0, this.golpe - dt / 160);
      // la mano está en (138, 168) del dibujo: (10.6, -10.9) px desde los pies
      this.herramienta.setPosition(10.6 + manoDx, -10.9 + manoDy).setRotation(-1.2 + 1.7 * (1 - this.golpe));
      if (this.golpe === 0) this.herramienta.setVisible(false);
    }
    p['pie-i'].setPosition(pieIx, pieIy); p['pie-d'].setPosition(pieDx, pieDy);
    p.tronco.setPosition(0, tronco);
    p['mano-i'].setPosition(manoIx, manoIy); p['mano-d'].setPosition(manoDx, manoDy);
    this.cuerpo.scaleX = this.dir;
    this.sombra.scaleX = 1 - Math.abs(tronco) * 0.04;
    this.raiz.setPosition(this.x, this.y);
    this.raiz.setDepth(this.y);
  }

  // Para los demás jugadores: se acercan suave a la última posición del servidor.
  interpolar(dt) {
    const k = Math.min(1, dt * 0.012);
    this.x += (this.objetivo.x - this.x) * k;
    this.y += (this.objetivo.y - this.y) * k;
    if (Math.hypot(this.objetivo.x - this.x, this.objetivo.y - this.y) > 200) { this.x = this.objetivo.x; this.y = this.objetivo.y; }
  }

  destruir() { this.raiz.destroy(); }
}

export function textoFlotante(escena, x, y, texto, color = '#ffffff') {
  const t = escena.add.text(x, y, texto, {
    fontFamily: 'Fredoka, Nunito, sans-serif', fontSize: '15px', fontStyle: '700',
    color, stroke: '#2b1d2e', strokeThickness: 4,
  }).setOrigin(0.5, 1).setResolution(2).setDepth(1e6);
  escena.tweens.add({ targets: t, y: y - 34, alpha: 0, duration: 900, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
}
