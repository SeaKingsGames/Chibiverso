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
};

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
      ctx.fillStyle = 'rgba(29,20,32,.55)';
      ctx.fillRect(x * T - 1, y * T + 10, T + 2, 3);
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
  if (estilo !== 'cueva') return canvas;   // en las capas se sube por una escalera (es un dibujo aparte)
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
