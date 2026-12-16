// Dibuja el interior de una cueva una sola vez (al entrar): paredes de roca oscura,
// piso con orillas redondeadas y outline, cara de la pared arriba del piso y la salida
// iluminada abajo al centro.
import { TILE } from '../../compartido/reglas.js';
import { hash2 } from '../../compartido/mundo.js';

// Colores de cada capa: la cueva, las Profundidades (azul frío) y el Abismo (morado con cristales).
const PALETAS = {
  cueva:    { pared: '#3b2f42', mancha: '#33283a', borde: '#1d1420', piso: '#8f8578', cara: '#5e5062', piedra: '#a69c90', grieta: '#776d62' },
  profundo: { pared: '#2a2f45', mancha: '#232740', borde: '#12131f', piso: '#6f7486', cara: '#454a63', piedra: '#8a8fa0', grieta: '#555a6c' },
  abismo:   { pared: '#2b1d3d', mancha: '#231733', borde: '#120b1c', piso: '#5b4e72', cara: '#3d2f55', piedra: '#7d6f96', grieta: '#463a5c' },
  // mazmorra: piso de baldosas y paredes de ladrillo
  mazmorra: { pared: '#2e2a33', mancha: '#27232c', borde: '#121015', piso: '#77727c', cara: '#55505a', piedra: '#8d8892', grieta: '#5f5a66' },
};

// Cristales que brillan en las paredes y hongos luminosos en el piso (salen de la semilla).
// x, y: posición local en px dentro de la cueva. El juego les pone luz encima de la oscuridad.
const BRILLOS = {
  cueva:    { cristal: 0.12, colores: ['#7de3ff', '#b98cff', '#7de3ff'], hongo: 0.045, colorHongo: '#7dffb0' },
  profundo: { cristal: 0.16, colores: ['#6fb8ff', '#7dffd6', '#9ff2ff'], hongo: 0.06, colorHongo: '#7dd6ff' },
  abismo:   { cristal: 0.24, colores: ['#ff8fd1', '#c58cff', '#9ff2ff'], hongo: 0.03, colorHongo: '#ff8fd1' },
  // en las mazmorras, antorchas en las paredes (alumbran naranja)
  mazmorra: { antorcha: 0.28, colores: ['#ffb347'], cristal: 0, hongo: 0, colorHongo: '#ffb347' },
};
export function brillosDe(c, semilla, estilo = 'cueva') {
  const B = BRILLOS[estilo], { W, H, g } = c, T = TILE, lista = [];
  const piso = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !g[y * W + x];
  for (let y = 1; y < H - 2; y++) {
    for (let x = 1; x < W - 1; x++) {
      if (!piso(x, y)) continue;
      const h = hash2(semilla + 70 + c.i, x, y), j = hash2(semilla + 71 + c.i, x, y);
      const color = B.colores[Math.floor(hash2(semilla + 72, x, y) * B.colores.length)];
      if (B.antorcha) { if (!piso(x, y - 1) && h < B.antorcha) lista.push({ tipo: 'antorcha', x: x * T + 16, y: y * T + 6, color, tam: 1 }); continue; }
      if (!piso(x, y - 1) && h < B.cristal) lista.push({ tipo: 'cristal', x: x * T + 6 + j * 20, y: y * T + 9, color, tam: 0.8 + j * 0.6, lado: 0 });
      else if (!piso(x - 1, y) && h < B.cristal * 0.6) lista.push({ tipo: 'cristal', x: x * T + 4, y: y * T + 10 + j * 14, color, tam: 0.65 + j * 0.4, lado: 1 });
      else if (!piso(x + 1, y) && h < B.cristal * 0.6) lista.push({ tipo: 'cristal', x: x * T + T - 4, y: y * T + 10 + j * 14, color, tam: 0.65 + j * 0.4, lado: -1 });
      else if (piso(x, y - 1) && (!piso(x - 1, y) || !piso(x + 1, y) || !piso(x, y + 1)) && h > 1 - B.hongo) {
        lista.push({ tipo: 'hongo', x: x * T + 8 + j * 16, y: y * T + 14 + hash2(semilla + 73, x, y) * 10, color: B.colorHongo, tam: 0.8 + j * 0.4 });
      }
    }
  }
  return lista;
}

// Un racimo de cristales (lado 0: sale de la pared de arriba; 1/-1: de la pared izquierda/derecha).
function dibujarCristal(ctx, b) {
  const s = b.tam;
  ctx.save();
  ctx.translate(b.x, b.y);
  if (b.lado) ctx.rotate(b.lado * Math.PI / 2.4);
  const halo = ctx.createRadialGradient(0, -6 * s, 2, 0, -6 * s, 26 * s);
  halo.addColorStop(0, b.color + 'aa'); halo.addColorStop(1, b.color + '00');
  ctx.fillStyle = halo; ctx.fillRect(-28 * s, -34 * s, 56 * s, 52 * s);
  for (const [dx, h, w, a] of [[-6, 14, 4.5, -0.35], [5, 11, 4, 0.4], [0, 20, 5.5, 0]]) {
    ctx.save(); ctx.translate(dx * s, 2 * s); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(-w * s, 0); ctx.lineTo(-w * s * 0.8, -h * s); ctx.lineTo(0, -(h + 6) * s); ctx.lineTo(w * s * 0.8, -h * s); ctx.lineTo(w * s, 0); ctx.closePath();
    ctx.fillStyle = b.color; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#2b1d2e'; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-w * s * 0.25, -2 * s); ctx.lineTo(-w * s * 0.25, -(h - 1) * s); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

// Antorcha en la pared: palo, soporte de hierro y llama con su brillo.
function dibujarAntorcha(ctx, b) {
  const halo = ctx.createRadialGradient(b.x, b.y - 6, 2, b.x, b.y - 6, 30);
  halo.addColorStop(0, 'rgba(255,190,90,.75)'); halo.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = halo; ctx.fillRect(b.x - 32, b.y - 38, 64, 64);
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#2b1d2e';
  ctx.fillStyle = '#8b5a34'; ctx.beginPath(); ctx.roundRect(b.x - 2.5, b.y - 4, 5, 14, 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#6f757e'; ctx.beginPath(); ctx.roundRect(b.x - 5, b.y + 2, 10, 4, 1.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff7a2e'; ctx.beginPath(); ctx.moveTo(b.x, b.y - 16); ctx.quadraticCurveTo(b.x + 7, b.y - 8, b.x + 4, b.y - 3); ctx.lineTo(b.x - 4, b.y - 3); ctx.quadraticCurveTo(b.x - 7, b.y - 8, b.x, b.y - 16); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.ellipse(b.x, b.y - 7, 2.5, 4, 0, 0, Math.PI * 2); ctx.fill();
}

// Hongo luminoso: sombrerito que brilla.
function dibujarHongo(ctx, b) {
  const s = b.tam;
  const halo = ctx.createRadialGradient(b.x, b.y - 6 * s, 1, b.x, b.y - 6 * s, 18 * s);
  halo.addColorStop(0, b.color + '99'); halo.addColorStop(1, b.color + '00');
  ctx.fillStyle = halo; ctx.fillRect(b.x - 20 * s, b.y - 26 * s, 40 * s, 36 * s);
  ctx.lineWidth = 2.2; ctx.strokeStyle = '#2b1d2e';
  ctx.fillStyle = '#e8e2d2';
  ctx.beginPath(); ctx.roundRect(b.x - 2 * s, b.y - 7 * s, 4 * s, 8 * s, 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = b.color;
  ctx.beginPath(); ctx.ellipse(b.x, b.y - 7 * s, 7 * s, 4.5 * s, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  ctx.beginPath(); ctx.arc(b.x - 2.5 * s, b.y - 9 * s, 1.2 * s, 0, Math.PI * 2); ctx.fill();
}

export function dibujarCueva(c, semilla, estilo = 'cueva') {
  const P = PALETAS[estilo];
  const { W, H, g, mid } = c;
  const T = TILE;
  const canvas = Object.assign(document.createElement('canvas'), { width: W * T, height: H * T });
  const ctx = canvas.getContext('2d');
  const piso = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !g[y * W + x];
  const caja = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };

  // paredes con manchas
  ctx.fillStyle = P.pared;
  ctx.fillRect(0, 0, W * T, H * T);
  ctx.fillStyle = P.mancha;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const h = hash2(semilla + 5 + c.i, x, y);
      if (!piso(x, y) && h < 0.35) { ctx.beginPath(); ctx.arc(x * T + 8 + h * 40, y * T + 10 + hash2(semilla + 6, x, y) * 14, 6 + h * 10, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  // outline y piso: solo se redondean las esquinas que dan a la pared (si no, quedan huecos entre casillas)
  const esquinas = (x, y, r) => [
    !piso(x - 1, y) && !piso(x, y - 1) ? r : 0, !piso(x + 1, y) && !piso(x, y - 1) ? r : 0,
    !piso(x + 1, y) && !piso(x, y + 1) ? r : 0, !piso(x - 1, y) && !piso(x, y + 1) ? r : 0,
  ];
  ctx.fillStyle = P.borde;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (piso(x, y)) caja(x * T - 4, y * T - 4, T + 8, T + 8, esquinas(x, y, 12));
  ctx.fillStyle = P.piso;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (piso(x, y)) caja(x * T - 1, y * T - 1, T + 2, T + 2, esquinas(x, y, 9));
  // la cara de la pared que se ve arriba del piso
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!piso(x, y) || piso(x, y - 1)) continue;
      ctx.fillStyle = P.cara;
      ctx.fillRect(x * T - 1, y * T - 1, T + 2, 11);
      if (estilo === 'mazmorra') {   // ladrillos
        ctx.strokeStyle = '#3e3a44'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x * T, y * T + 4.5); ctx.lineTo(x * T + T, y * T + 4.5);
        for (const bx of (x % 2 ? [8, 24] : [0, 16])) { ctx.moveTo(x * T + bx, y * T - 1); ctx.lineTo(x * T + bx, y * T + 4.5); }
        for (const bx of (x % 2 ? [0, 16] : [8, 24])) { ctx.moveTo(x * T + bx, y * T + 4.5); ctx.lineTo(x * T + bx, y * T + 10); }
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(29,20,32,.55)';
      ctx.fillRect(x * T - 1, y * T + 10, T + 2, 3);
    }
  }
  if (estilo === 'mazmorra') {   // baldosas
    ctx.strokeStyle = '#66616b'; ctx.lineWidth = 1.5;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!piso(x, y) || !piso(x, y - 1)) continue;
      ctx.strokeRect(x * T + 1.5, y * T + 1.5, T - 3, T - 3);
      if (hash2(semilla + 12, x, y) < 0.12) { ctx.fillStyle = '#6a6570'; ctx.fillRect(x * T + 3, y * T + 3, T - 6, T - 6); }
    }
  }
  // piedritas y grietas en el piso
  ctx.lineCap = 'round';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!piso(x, y) || !piso(x, y - 1)) continue;
      const h = hash2(semilla + 7 + c.i, x, y);
      const px = x * T + 6 + hash2(semilla + 8, x, y) * 18, py = y * T + 8 + hash2(semilla + 9, x, y) * 16;
      if (h < 0.18) {
        ctx.fillStyle = estilo === 'abismo' && h < 0.06 ? (h < 0.03 ? '#9ff2ff' : '#ff8fd1') : P.piedra;
        ctx.beginPath(); ctx.arc(px, py, 2.4, 0, Math.PI * 2); ctx.arc(px + 6, py + 3, 1.6, 0, Math.PI * 2); ctx.fill();
      } else if (h < 0.3) {
        ctx.strokeStyle = P.grieta; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 5, py + 3); ctx.lineTo(px + 9, py + 1); ctx.stroke();
      }
    }
  }
  for (const b of brillosDe(c, semilla, estilo)) (b.tipo === 'cristal' ? dibujarCristal : b.tipo === 'antorcha' ? dibujarAntorcha : dibujarHongo)(ctx, b);
  if (estilo !== 'cueva' && estilo !== 'mazmorra') return canvas;   // en las capas se sube por una escalera (es un dibujo aparte)
  // la salida: luz de afuera
  const sx = (mid + 0.5) * T, sy = (H - 1) * T + 6;
  const luz = ctx.createRadialGradient(sx, sy, 4, sx, sy, 70);
  luz.addColorStop(0, 'rgba(255,236,170,.95)');
  luz.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = luz;
  ctx.fillRect(sx - 70, sy - 70, 140, 100);
  ctx.fillStyle = '#ffe9a6';
  caja(sx - 22, (H - 1) * T - 2, 44, 16, 8);
  return canvas;
}
