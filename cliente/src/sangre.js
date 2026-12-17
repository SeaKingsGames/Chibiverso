// Gotas que salen al pegar y manchas en el piso que se desvanecen.
// Cada bicho suelta lo suyo: sangre, polvo de hueso, cristales o baba.
// Con la sangre apagada (Ajustes), lo rojo se vuelve estrellitas blancas y no deja manchas.

export const sangreActiva = () => localStorage.getItem('chibi-sangre') !== '0';

const SANGRE = { color: 0xa3122a, oscuro: 0x6b0a1a, mancha: true };
const MATERIAL = {
  esqueleto: { color: 0xeee6d2, oscuro: 0xb9ae94, mancha: false },
  golem: { color: 0x9ff2ff, oscuro: 0x4cc7e0, mancha: false },
  'rey-cristal': { color: 0xd9a8ff, oscuro: 0x9ff2ff, mancha: false },
  gelatina: { color: 0x7be36b, oscuro: 0x3f9a4a, mancha: true },
  medusa: { color: 0xc58cff, oscuro: 0x8a55c9, mancha: true },
  hongo: { color: 0xffb35c, oscuro: 0xd9742b, mancha: false },
  murcielago: SANGRE,
  sapo: { color: 0xa6ff4d, oscuro: 0x5d9a1f, mancha: true },
  alacran: { color: 0xc8d24a, oscuro: 0x7a8a2a, mancha: true },
  'alacran-mutado': { color: 0x9be33b, oscuro: 0x4f8a1f, mancha: true },
  zombi: { color: 0x6a1a2a, oscuro: 0x3a2a1a, mancha: true },
  'esqueleto-fuego': { color: 0xffb020, oscuro: 0x5a4646, mancha: false },
  'gelatina-lava': { color: 0xff7a2e, oscuro: 0xc2401a, mancha: true },
  espectro: { color: 0xd8f6ff, oscuro: 0x9ff2ff, mancha: false },
  hada: { color: 0xfff0ff, oscuro: 0xffb3e3, mancha: false },
};
const NEUTRO = { color: 0xfff8ec, oscuro: 0xffe27a, mancha: false };
const MAX_MANCHAS = 140;

export function crearSangre(escena) {
  const manchas = [];

  function material(tipo) {
    const m = MATERIAL[tipo] ?? SANGRE;
    return m === SANGRE && !sangreActiva() ? NEUTRO : m;
  }

  // Mancha en el piso (debajo de todo lo que camina), se desvanece sola.
  function mancha(x, y, r, color, dura = 26000) {
    const g = escena.add.ellipse(x, y, r * 2, r * 1.2, color, 0.8).setDepth(-1e5 + 3);
    manchas.push(g);
    if (manchas.length > MAX_MANCHAS) manchas.shift().destroy();
    escena.tweens.add({
      targets: g, alpha: 0, delay: dura * 0.6, duration: dura * 0.4,
      onComplete: () => { const i = manchas.indexOf(g); if (i >= 0) manchas.splice(i, 1); g.destroy(); },
    });
  }

  // Gotas que saltan desde (x, alto) y caen al piso en (x, y). dir: hacia dónde salen (-1, 0 o 1).
  function salpicar(x, y, alto, { tipo = null, n = 6, fuerza = 1, dir = 0, charco = 0 } = {}) {
    const m = tipo === 'jugador' ? (sangreActiva() ? SANGRE : NEUTRO) : material(tipo);
    for (let i = 0; i < n; i++) {
      const r = 1.4 + Math.random() * 2.2 * fuerza;
      const dx = (dir || (Math.random() < 0.5 ? -1 : 1)) * (6 + Math.random() * 30 * fuerza) + (Math.random() - 0.5) * 14;
      const dy = (Math.random() - 0.3) * 16 * fuerza;
      const gota = escena.add.circle(x, y - alto, r, Math.random() < 0.7 ? m.color : m.oscuro).setDepth(y + 2);
      const sube = 10 + Math.random() * 18 * fuerza, dur = 280 + Math.random() * 200;
      escena.tweens.addCounter({
        from: 0, to: 1, duration: dur, ease: 'Linear',
        onUpdate: (tw) => {
          const k = tw.getValue();
          gota.setPosition(x + dx * k, y - alto + (alto + dy) * k - Math.sin(Math.PI * k) * sube);
        },
        onComplete: () => {
          if (m.mancha && Math.random() < 0.8) mancha(x + dx, y + dy, r * (1.2 + Math.random() * 0.8), m.oscuro);
          gota.destroy();
        },
      });
    }
    if (charco && m.mancha) mancha(x, y + 2, charco, m.oscuro, 40000);
  }

  // Una gotita que cae a tus pies (vida muy baja).
  function goteo(x, y) {
    if (!sangreActiva()) return;
    const ox = (Math.random() - 0.5) * 10;
    const gota = escena.add.circle(x + ox, y - 26, 1.8, SANGRE.color).setDepth(y + 2);
    escena.tweens.add({
      targets: gota, y: y + 1, duration: 260, ease: 'Quad.easeIn',
      onComplete: () => { mancha(x + ox, y + 1, 2 + Math.random() * 2.2, SANGRE.oscuro, 30000); gota.destroy(); },
    });
  }

  // Lágrimas de una cría que llora.
  function lagrima(x, y, alto, dir) {
    const l = escena.add.circle(x + dir * 5 + (Math.random() - 0.5) * 4, y - alto * 0.62, 1.8, 0x7fd0ff).setDepth(y + 3);
    escena.tweens.add({ targets: l, y: l.y + 10 + Math.random() * 6, x: l.x + dir * 3, alpha: 0, duration: 520, ease: 'Quad.easeIn', onComplete: () => l.destroy() });
  }

  function limpiar() { for (const g of manchas) g.destroy(); manchas.length = 0; }

  return { salpicar, goteo, lagrima, mancha, limpiar, material, get manchas() { return manchas.length; } };
}
