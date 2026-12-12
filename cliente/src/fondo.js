// Dibujos que se hacen una vez al entrar: el fondo marino (arena, rocas, algas y corales)
// y el camarote del barco hundido.
import { TILE, BARCOS } from '../../compartido/reglas.js';
import { hash2 } from '../../compartido/mundo.js';

export function dibujarFondo(c, semilla) {
  const { W, H, g, mid } = c;
  const T = TILE;
  const canvas = Object.assign(document.createElement('canvas'), { width: W * T, height: H * T });
  const ctx = canvas.getContext('2d');
  const piso = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !g[y * W + x];
  const caja = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
  const esquinas = (x, y, r) => [
    !piso(x - 1, y) && !piso(x, y - 1) ? r : 0, !piso(x + 1, y) && !piso(x, y - 1) ? r : 0,
    !piso(x + 1, y) && !piso(x, y + 1) ? r : 0, !piso(x - 1, y) && !piso(x, y + 1) ? r : 0,
  ];
  // rocas del fondo
  ctx.fillStyle = '#25495a';
  ctx.fillRect(0, 0, W * T, H * T);
  ctx.fillStyle = '#2d5869';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const h = hash2(semilla + 50 + c.i, x, y);
    if (!piso(x, y) && h < 0.35) { ctx.beginPath(); ctx.arc(x * T + 8 + h * 40, y * T + 10 + hash2(semilla + 51, x, y) * 14, 6 + h * 10, 0, Math.PI * 2); ctx.fill(); }
  }
  // arena con orillas redondeadas
  ctx.fillStyle = '#163240';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (piso(x, y)) caja(x * T - 4, y * T - 4, T + 8, T + 8, esquinas(x, y, 12));
  ctx.fillStyle = '#e8d6a6';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (piso(x, y)) caja(x * T - 1, y * T - 1, T + 2, T + 2, esquinas(x, y, 9));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!piso(x, y) || piso(x, y - 1)) continue;
    ctx.fillStyle = '#3c6f80'; ctx.fillRect(x * T - 1, y * T - 1, T + 2, 10);
    ctx.fillStyle = 'rgba(22,50,64,.5)'; ctx.fillRect(x * T - 1, y * T + 9, T + 2, 3);
  }
  // ondas en la arena, algas, corales y conchas
  ctx.lineCap = 'round';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!piso(x, y) || !piso(x, y - 1)) continue;
      const h = hash2(semilla + 52 + c.i, x, y);
      const px = x * T + 6 + hash2(semilla + 53, x, y) * 18, py = y * T + 8 + hash2(semilla + 54, x, y) * 16;
      const pared = !piso(x - 1, y) || !piso(x + 1, y) || !piso(x, y + 1);
      if (pared && h < 0.35) {   // algas y corales pegados a las rocas
        if (h < 0.2) {
          ctx.strokeStyle = '#3f9a4a'; ctx.lineWidth = 3.5;
          for (const d of [-5, 0, 5]) { ctx.beginPath(); ctx.moveTo(px + d, py + 12); ctx.quadraticCurveTo(px + d - 6, py, px + d + 2, py - 12); ctx.stroke(); }
        } else {
          ctx.fillStyle = h < 0.28 ? '#ff8fa3' : '#ff9a3c'; ctx.strokeStyle = '#163240'; ctx.lineWidth = 2.5;
          for (const [a, b2, r] of [[0, 0, 6], [7, -5, 4.5], [-6, -4, 4]]) { ctx.beginPath(); ctx.arc(px + a, py + b2, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
        }
      } else if (h < 0.22) {
        ctx.strokeStyle = '#d4bf8a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + 5, py - 3, px + 10, py); ctx.quadraticCurveTo(px + 15, py + 3, px + 20, py); ctx.stroke();
      } else if (h < 0.26) {
        ctx.fillStyle = '#fff3e6'; ctx.strokeStyle = '#163240'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(px, py, 4, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
  }
  // por donde se sube: columna de luz
  const sx = (mid + 0.5) * T, sy = (H - 1) * T + 6;
  const luz = ctx.createRadialGradient(sx, sy, 4, sx, sy, 80);
  luz.addColorStop(0, 'rgba(214,246,255,.95)');
  luz.addColorStop(1, 'rgba(214,246,255,0)');
  ctx.fillStyle = luz;
  ctx.fillRect(sx - 80, sy - 80, 160, 110);
  ctx.fillStyle = '#d6f6ff';
  caja(sx - 22, (H - 1) * T - 2, 44, 16, 8);
  return canvas;
}

export function dibujarCamarote(b, semilla) {
  const W = BARCOS.ancho, H = BARCOS.alto, T = TILE;
  const canvas = Object.assign(document.createElement('canvas'), { width: W * T, height: H * T });
  const ctx = canvas.getContext('2d');
  // casco
  ctx.fillStyle = '#4a3220';
  ctx.beginPath(); ctx.roundRect(0, 0, W * T, H * T, 18); ctx.fill();
  // pared del fondo con ojos de buey
  ctx.fillStyle = '#6e4c31';
  ctx.fillRect(T, T * 0.4, (W - 2) * T, T * 1.4);
  for (let i = 0; i < 4; i++) {
    const x = T * (2 + i * 3), y = T * 1.1;
    ctx.fillStyle = '#2b1d2e'; ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5ab3d6'; ctx.beginPath(); ctx.arc(x, y, 7.5, 0, Math.PI * 2); ctx.fill();
  }
  // piso de tablas, con hoyos
  ctx.fillStyle = '#8b6a4a';
  ctx.fillRect(T, T * 1.8, (W - 2) * T, (H - 2.8) * T);
  ctx.strokeStyle = '#6e4c31'; ctx.lineWidth = 2.5;
  for (let y = T * 1.8; y < (H - 1) * T; y += 14) {
    ctx.beginPath(); ctx.moveTo(T, y); ctx.lineTo((W - 1) * T, y); ctx.stroke();
    const off = (Math.floor(y / 14) % 2) * 40;
    for (let x = T + off; x < (W - 1) * T; x += 80) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 14); ctx.stroke(); }
  }
  for (let k = 0; k < 4; k++) {
    const x = T * (1.5 + hash2(semilla + 60 + b.i, k, 1) * (W - 3)), y = T * (2.4 + hash2(semilla + 61 + b.i, k, 2) * (H - 4.4));
    ctx.fillStyle = '#2b1d2e'; ctx.beginPath(); ctx.ellipse(x, y, 10, 6, 0, 0, Math.PI * 2); ctx.fill();
  }
  // algas colgando y agua verdosa
  ctx.strokeStyle = '#3f9a4a'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  for (let k = 0; k < 5; k++) {
    const x = T * (1.3 + hash2(semilla + 62 + b.i, k, 3) * (W - 2.6));
    ctx.beginPath(); ctx.moveTo(x, T * 0.4); ctx.quadraticCurveTo(x + 8, T * 0.9, x - 2, T * 1.6); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(60,140,150,.18)';
  ctx.fillRect(0, 0, W * T, H * T);
  // la puerta (abajo al centro)
  const mid = Math.floor(W / 2);
  ctx.fillStyle = '#1d3442';
  ctx.beginPath(); ctx.roundRect(mid * T + 2, (H - 1) * T - 4, T - 4, T, 6); ctx.fill();
  ctx.fillStyle = '#d6f6ff';
  ctx.fillRect(mid * T + 6, (H - 1) * T + 14, T - 12, 6);
  return canvas;
}
