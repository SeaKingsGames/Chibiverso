// Una criatura en pantalla. El servidor dice dónde está; aquí se suaviza el
// movimiento y se anima según el tipo (rebota, salta, camina o aletea).
import { CRIATURAS, CRIAS } from '../../compartido/reglas.js';
import { ESCALA } from './personaje.js';

const ORIGEN = 92 / 110;   // los pies quedan en (60, 92) del dibujo
// las variantes de los biomas se mueven como su original
const ANIMACION = { 'lobo-blanco': 'lobo', 'esqueleto-fuego': 'esqueleto', 'gelatina-lava': 'gelatina', 'alacran-mutado': 'alacran',
  jaguar: 'lobo', cabra: 'lobo', ciervo: 'lobo', serpiente: 'lagartija', mono: 'conejo', troll: 'golem', duende: 'hongo', hada: 'flota', espectro: 'flota', aguila: 'vuela', tucan: 'vuela' };

export class Bicho {
  constructor(escena, id, c) {
    this.escena = escena;
    this.id = id;
    this.tipo = c.tipo;
    this.def = CRIATURAS[c.tipo];
    this.x = c.x; this.y = c.y;
    this.objetivo = { x: c.x, y: c.y };
    this.dir = c.dir || 1;
    this.vida = c.vida;
    this.t = Math.random() * 10;
    this.mov = 0;
    this.lanzar = 0;
    this.muriendo = false;
    this.enojadaHasta = 0;
    this.cria = !!c.cria;
    this.animo = c.animo | 0;   // 0 normal · 1 llora · 2 asustada · 3 gruñe
    this.proximaLagrima = 0;
    this.cargaHasta = 0;     // se prepara para embestir (tiembla y se pone roja)
    this.pisoton = null;     // el gólem levanta el pie para el pisotón
    this.alertaHasta = 0;    // "!" cuando te ve
    this.estelaT = 0;

    const e = this.def.escala * (this.cria ? CRIAS.escala : 1);
    this.sombra = escena.add.ellipse(0, -1, 30 * e, 9 * e, 0x000000, 0.22);
    // lo que siente, arriba de la cabeza: gota de susto o marca de enojo
    this.marca = escena.add.text(0, 0, '', { fontFamily: 'Fredoka, sans-serif', fontSize: '20px', fontStyle: '700', color: '#ff4d4d', stroke: '#2b1d2e', strokeThickness: 5 })
      .setOrigin(0.5, 1).setResolution(2).setVisible(false);
    this.img = escena.add.image(0, 0, `bicho-${c.tipo}`).setOrigin(0.5, ORIGEN);
    this.escala = this.escalaBase();
    this.img.setScale(this.escala);
    this.cuerpo = escena.add.container(0, 0, [this.img]);
    this.raiz = escena.add.container(c.x, c.y, [this.sombra, this.cuerpo, this.marca]).setAlpha(0);
    escena.tweens.add({ targets: this.raiz, alpha: 1, duration: 400 });
    if (this.def.acuatico) this.sombra.setVisible(false);
    if (this.def.delMar) {   // el cangrejo sale del mar: salpicón y va subiendo
      this.cuerpo.setScale(0.2);
      escena.tweens.add({ targets: this.cuerpo, scale: 1, duration: 500, ease: 'Back.easeOut' });
      for (let i = 0; i < 2; i++) {
        const anillo = escena.add.circle(c.x, c.y - 4, 10).setStrokeStyle(3, 0xffffff, 0.9).setDepth(c.y + 1);
        escena.tweens.add({ targets: anillo, scale: 2.4, alpha: 0, duration: 520, delay: i * 160, onComplete: () => anillo.destroy() });
      }
    }
  }

  actualizarDesde(c) {
    if (c.tipo !== this.tipo) {   // la oveja trasquilada (o con lana otra vez) cambia de dibujo
      this.tipo = c.tipo;
      this.def = CRIATURAS[c.tipo];
      this.img.setTexture(`bicho-${c.tipo}`);
      this.escala = this.escalaBase();
    }
    if (!!c.cria !== this.cria) {   // creció
      this.cria = !!c.cria;
      const antes = this.escala;
      this.escala = this.escalaBase();
      this.escena.tweens.addCounter({ from: antes, to: this.escala, duration: 900, ease: 'Back.easeOut', onUpdate: (tw) => { this.escala = tw.getValue(); } });
      this.sombra.setScale(this.cria ? 1 : 1 / CRIAS.escala);
    }
    if ((c.animo | 0) !== this.animo) {
      this.animo = c.animo | 0;
      if (this.animo === 3) this.escena.sonido?.efecto('grunido');
      if (this.animo === 1 && this.cria) this.escena.sonido?.efecto('gemido');
    }
    this.objetivo.x = c.x; this.objetivo.y = c.y;
    this.dir = c.dir || 1;
    this.vida = c.vida;
  }

  // los dibujos grandes se cargan al doble: se compensa aquí
  escalaBase() { return ESCALA * this.def.escala * (this.cria ? CRIAS.escala : 1) * (180 / (this.img.frame.width || 180)); }

  atacar() { this.lanzar = 1; }

  // Embestida: tiembla y se pone roja antes de lanzarse.
  cargar(en) {
    this.cargaHasta = performance.now() + en;
    this.alertaHasta = this.cargaHasta;
    this.escena.sonido?.efecto(this.tipo.startsWith('esqueleto') ? 'hueso' : 'grunido');
  }

  // Pisotón: levanta el cuerpo durante el aviso y azota al final.
  pisar(en) { this.pisoton = { t0: performance.now(), en }; }

  // Te vio: "!" arriba de la cabeza.
  alertar() {
    this.alertaHasta = performance.now() + 900;
    this.marca.setScale(0.3);
    this.escena.tweens.add({ targets: this.marca, scale: 1, duration: 260, ease: 'Back.easeOut' });
  }

  // el sapo se infla y escupe
  escupir() { this.inflar = 1; }

  herido() {
    this.img.setTint(0xff8080);
    this.escena.time.delayedCall(130, () => this.img.active && this.img.clearTint());
  }

  mostrarVida(vida, max) {
    const ancho = 30;
    if (!this.barra) {
      const fondo = this.escena.add.rectangle(0, 0, ancho + 6, 9, 0x2b1d2e);
      this.relleno = this.escena.add.rectangle(-ancho / 2, 0, ancho, 3, 0x7be36b).setOrigin(0, 0.5);
      this.barra = this.escena.add.container(this.x, this.y, [fondo, this.relleno]).setDepth(1e6 - 1);
    }
    const k = Math.max(0, vida / max);
    this.relleno.width = ancho * k;
    this.relleno.fillColor = k > 0.5 ? 0x7be36b : k > 0.25 ? 0xffc23a : 0xef4b5a;
  }

  actualizar(dt) {
    const ox = this.x, oy = this.y;
    const k = Math.min(1, dt * 0.01);
    this.x += (this.objetivo.x - this.x) * k;
    this.y += (this.objetivo.y - this.y) * k;
    if (Math.hypot(this.objetivo.x - this.x, this.objetivo.y - this.y) > 160) { this.x = this.objetivo.x; this.y = this.objetivo.y; }
    const vel = (Math.hypot(this.x - ox, this.y - oy) / Math.max(dt, 1)) * 1000;
    this.mov += ((vel > 8 ? 1 : 0) - this.mov) * Math.min(1, dt * 0.008);
    this.t += dt / 1000;

    let sx = 1, sy = 1, x = 0, y = 0, giro = 0;
    const anim = ANIMACION[this.tipo] ?? this.tipo;
    if (anim === 'gelatina') {          // se aplasta y estira, y rebota al moverse
      const f = this.t * (this.mov > 0.5 ? 7 : 3.2), s = Math.sin(f), a = 0.05 + 0.07 * this.mov;
      sx = 1 + s * a; sy = 1 - s * a;
      y = -Math.max(0, s) * 5 * this.mov;
    } else if (anim === 'flota') {           // hadas y espectros: flotan y se mecen
      y = -16 + Math.sin(this.t * 2.6) * 6;
      giro = Math.sin(this.t * 1.8) * 0.06;
      sx = 1 + Math.sin(this.t * 5) * 0.03;
    } else if (anim === 'vuela') {           // águilas y tucanes: planean en lo alto
      y = -24 + Math.sin(this.t * 3) * 5;
      giro = Math.sin(this.t * 2.2) * 0.08;
    } else if (anim === 'conejo') {     // saltitos
      y = -Math.abs(Math.sin(this.t * 9)) * 7 * this.mov;
      sy = 1 + Math.sin(this.t * 2.4) * 0.02;
    } else if (this.tipo === 'hongo') {      // camina meciéndose
      const f = this.t * 8;
      giro = Math.sin(f) * 0.12 * this.mov;
      y = -Math.abs(Math.sin(f)) * 2 * this.mov;
      sy = 1 + Math.sin(this.t * 2) * 0.015;
    } else if (this.tipo === 'pajaro') {          // salta en el piso; si huye, vuela y aletea
      if (this.mov > 0.5) {
        this.img.setTexture(Math.floor(this.t * 12) % 2 ? 'bicho-pajaro-2' : 'bicho-pajaro');
        y = -22 - Math.sin(this.t * 4) * 4;
      } else {
        this.img.setTexture('bicho-pajaro');
        y = -Math.abs(Math.sin(this.t * 5)) * 3;
      }
    } else if (this.tipo === 'tiburon') {         // la aleta se mece en el agua
      x = Math.sin(this.t * 2) * 2;
      sy = 1 + Math.sin(this.t * 3) * 0.04;
    } else if (this.tipo === 'medusa') {          // late y flota
      y = -10 + Math.sin(this.t * 2) * 5;
      sx = 1 + Math.sin(this.t * 4) * 0.06; sy = 1 - Math.sin(this.t * 4) * 0.06;
    } else if (this.tipo === 'pececito') {        // nada meneando la cola
      y = -16 + Math.sin(this.t * 2.5) * 3;
      giro = Math.sin(this.t * 8) * 0.12;
    } else if (this.tipo === 'cangrejo') {        // camina de lado
      x = Math.sin(this.t * 12) * 1.5 * this.mov;
      y = -Math.abs(Math.sin(this.t * 12)) * 2 * this.mov;
    } else if (anim === 'golem' || anim === 'rey-cristal') {   // pasos pesados: se mece y aplasta un poco al pisar
      const f = this.t * 5;
      giro = Math.sin(f) * 0.05 * this.mov;
      y = -Math.abs(Math.sin(f)) * 3 * this.mov;
      sy = 1 - Math.abs(Math.cos(f)) * 0.04 * this.mov + Math.sin(this.t * 1.5) * 0.015;
    } else if (anim === 'esqueleto' || anim === 'zombi') {   // camina tambaleándose (el zombi, más lento)
      const f = this.t * (anim === 'zombi' ? 5 : 9);
      giro = Math.sin(f) * (anim === 'zombi' ? 0.14 : 0.1) * this.mov + (anim === 'zombi' ? 0.06 : 0);
      y = -Math.abs(Math.sin(f)) * 3 * this.mov;
    } else if (anim === 'alacran') {              // patitas rápidas y la cola se mece
      x = Math.sin(this.t * 22) * 0.8 * this.mov;
      sy = 1 + Math.sin(this.t * 3) * 0.03;
    } else if (anim === 'lagartija') {            // serpentea
      giro = Math.sin(this.t * 16) * 0.08 * this.mov;
    } else if (anim === 'oso-polar') {            // trote pesado
      y = -Math.abs(Math.sin(this.t * 6)) * 3 * this.mov;
      sy = 1 + Math.sin(this.t * 1.6) * 0.025;
    } else if (anim === 'pinguino') {             // se bambolea
      giro = Math.sin(this.t * 9) * 0.14 * (0.3 + this.mov);
    } else if (this.tipo === 'esqueleto') {       // camina tambaleándose
      giro = Math.sin(this.t * 9) * 0.1 * this.mov;
      y = -Math.abs(Math.sin(this.t * 9)) * 3 * this.mov;
    } else if (this.tipo === 'perro' || anim === 'lobo' || this.tipo === 'gato') {   // trote
      y = -Math.abs(Math.sin(this.t * 10)) * 3.5 * this.mov;
      sy = 1 + Math.sin(this.t * 2) * 0.02;
    } else if (this.tipo === 'oveja' || this.tipo === 'oveja-pelada') {   // trotecito y respira
      y = -Math.abs(Math.sin(this.t * 7)) * 3 * this.mov;
      sy = 1 + Math.sin(this.t * 2) * 0.02;
    } else if (this.tipo === 'sapo') {            // saltos pesados; respira inflando el buche
      y = -Math.abs(Math.sin(this.t * 6)) * 6 * this.mov;
      sy = 1 + Math.sin(this.t * 2.2) * 0.03;
      if (this.inflar > 0) {
        const k = Math.sin(Math.PI * (1 - this.inflar));
        sx = 1 + k * 0.16; sy = 1 - k * 0.1;
        this.inflar = Math.max(0, this.inflar - dt / 380);
      }
    } else if (this.tipo === 'murcielago') { // vuela y aletea
      this.img.setTexture(Math.floor(this.t * 9) % 2 ? 'bicho-murcielago-2' : 'bicho-murcielago');
      y = -18 + Math.sin(this.t * 3) * 4;
    }
    if (this.animo === 1) {   // llora: sollozos y lágrimas
      sy *= 1 + Math.sin(this.t * 14) * 0.035;
      giro += Math.sin(this.t * 3) * 0.05;
      if (this.t > this.proximaLagrima) {
        this.proximaLagrima = this.t + 0.22 + Math.random() * 0.2;
        this.escena.sangre?.lagrima(this.x, this.y, this.def.alto * this.escala / (ESCALA * this.def.escala), this.dir);
      }
    } else if (this.animo === 3) {   // gruñe: tiembla
      x += Math.sin(this.t * 40) * 1.2;
    }
    const ahora = performance.now();
    if (this.cargaHasta > ahora) {   // se prepara para embestir
      x += Math.sin(this.t * 70) * 2.2;
      sy *= 0.94; sx *= 1.04;
      this.img.setTint(Math.floor(this.t * 14) % 2 ? 0xff6060 : 0xffffff);
    } else if (this.cargaHasta) { this.cargaHasta = 0; this.img.clearTint(); }
    if (this.pisoton) {   // sube durante el aviso y azota
      const k = (ahora - this.pisoton.t0) / this.pisoton.en;
      if (k >= 1.25) this.pisoton = null;
      else if (k < 1) { y -= Math.sin(k * Math.PI * 0.5) * 12; sy *= 1 + k * 0.08; sx *= 1 - k * 0.04; this.img.setTint(k > 0.6 && Math.floor(this.t * 16) % 2 ? 0xff7070 : 0xffffff); }
      else { sy *= 0.82; sx *= 1.12; this.img.clearTint(); }
    }
    // va muy rápido (embestida): deja una estela
    const rapido = Math.hypot(this.objetivo.x - this.x, this.objetivo.y - this.y) > 18 && this.def.embestida;
    if (rapido && ahora > this.estelaT) {
      this.estelaT = ahora + 45;
      const copia = this.escena.add.image(this.x, this.y + y, this.img.texture.key).setOrigin(0.5, ORIGEN).setScale(this.escala * this.dir, this.escala)
        .setTint(0xff5050).setAlpha(0.45).setDepth(this.y - 1);
      this.escena.tweens.add({ targets: copia, alpha: 0, duration: 260, onComplete: () => copia.destroy() });
    }
    const marca = this.cargaHasta > ahora ? '!!' : this.alertaHasta > ahora ? '!' : this.animo === 2 ? '💧' : this.animo === 3 ? '!' : '';
    if (this.marca.text !== marca) this.marca.setText(marca).setVisible(!!marca);
    if (marca) this.marca.setPosition(0, -this.def.alto * (this.cria ? CRIAS.escala : 1) - 6 + Math.sin(this.t * 6) * 2);
    if (this.lanzar > 0) {   // se lanza hacia adelante al atacar
      x += Math.sin(Math.PI * (1 - this.lanzar)) * 9 * this.dir;
      this.lanzar = Math.max(0, this.lanzar - dt / 220);
    }
    this.cuerpo.setPosition(x, y).setRotation(giro);
    this.img.setScale(this.escala * sx * this.dir, this.escala * sy);
    this.raiz.setPosition(this.x, this.y).setDepth(this.y);
    if (this.barra) this.barra.setPosition(this.x, this.y - this.def.alto - 12);
  }

  // Al morir: los que sangran caen de lado y se desvanecen sobre un charco;
  // los de hueso, cristal o baba se deshacen en "puf". Si solo se aleja, se desvanece.
  morir() {
    const { escena } = this;
    const alto = this.def.alto * (this.cria ? CRIAS.escala : 1);
    const mat = escena.sangre?.material(this.tipo);
    if (escena.sangre && mat?.mancha && mat.color !== 0xfff8ec && !this.def.acuatico) {
      escena.sangre.salpicar(this.x, this.y, alto * 0.5, { tipo: this.tipo, n: 10, fuerza: 1.3, charco: 9 + alto * 0.12 });
      escena.time.delayedCall(220, () => escena.sonido?.efecto('caida'));
      this.sombra.setVisible(false);
      this.marca.setVisible(false);
      this.raiz.setDepth(this.y - 1);
      escena.tweens.add({ targets: this.cuerpo, rotation: this.dir * -1.45, y: -2, duration: 260, ease: 'Quad.easeIn' });
      this.img.setTint(0xb8a8a8);
      escena.tweens.add({ targets: this.raiz, alpha: 0, delay: 1100, duration: 900, onComplete: () => this.destruir() });
      this.barra?.destroy(); this.barra = null;
      return;
    }
    escena.sangre?.salpicar(this.x, this.y, alto * 0.5, { tipo: this.tipo, n: 9, fuerza: 1.2 });
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      const c = escena.add.circle(this.x, this.y - this.def.alto / 2, 5 + Math.random() * 4, 0xfff8ec).setStrokeStyle(3, 0x2b1d2e).setDepth(this.y + 1);
      escena.tweens.add({ targets: c, x: c.x + Math.cos(ang) * 26, y: c.y + Math.sin(ang) * 18, scale: 0.2, alpha: 0, duration: 420, ease: 'Cubic.easeOut', onComplete: () => c.destroy() });
    }
    this.destruir();
  }

  irse() {
    this.escena.tweens.add({ targets: this.raiz, alpha: 0, duration: 400, onComplete: () => this.destruir() });
    this.barra?.destroy(); this.barra = null;
  }

  destruir() {
    this.raiz.destroy();
    this.barra?.destroy(); this.barra = null;
  }
}
