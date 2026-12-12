// Dibuja el interior de una casa (igual para todas por ahora): piso de madera,
// pared con ventanas, tapete y la puerta abajo. Mismo estilo de outline grueso.
import { TILE, INTERIOR } from '../../compartido/reglas.js';

const TINTA = '#2b1d2e';

export function dibujarInterior() {
  const W = INTERIOR.ancho * TILE, H = INTERIOR.alto * TILE, T = TILE;
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = c.getContext('2d');
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // marco y paredes de madera oscura
  ctx.fillStyle = TINTA;
  ctx.beginPath(); ctx.roundRect(0, 0, W, H, 12); ctx.fill();
  ctx.fillStyle = '#8a5530';
  ctx.beginPath(); ctx.roundRect(4, 4, W - 8, H - 8, 9); ctx.fill();

  // piso de tablas
  const px = T, py = Math.round(T * 1.6), pw = W - 2 * T, ph = H - T - py;
  ctx.fillStyle = '#dcae72';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = '#c08d55';
  ctx.lineWidth = 2;
  for (let y = py + 14, fila = 0; y < py + ph; y += 14, fila++) {
    ctx.beginPath(); ctx.moveTo(px, y); ctx.lineTo(px + pw, y); ctx.stroke();
    for (let x = px + (fila % 2 ? 22 : 46); x < px + pw; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x, y); ctx.stroke();
    }
  }

  // pared de arriba con papel tapiz y zócalo
  ctx.fillStyle = '#f5e6c8';
  ctx.fillRect(px, 8, pw, py - 8);
  ctx.fillStyle = '#ecd6ad';
  for (let x = px + 6; x < px + pw; x += 16) ctx.fillRect(x, 8, 6, py - 8);
  ctx.fillStyle = '#a8693a';
  ctx.fillRect(px, py - 9, pw, 9);
  ctx.strokeStyle = TINTA;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + pw, py); ctx.stroke();

  // ventanas
  for (const vx of [2.5 * T, W - 2.5 * T]) {
    ctx.fillStyle = '#bfe6ff';
    ctx.strokeStyle = TINTA;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(vx - 15, 13, 30, 24, 4); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(vx, 13); ctx.lineTo(vx, 37); ctx.moveTo(vx - 15, 25); ctx.lineTo(vx + 15, 25); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(vx - 10, 17); ctx.lineTo(vx - 6, 17); ctx.stroke();
  }

  // tapete
  const cx = W / 2, cy = py + ph / 2 - 4;
  ctx.fillStyle = '#e2563f'; ctx.strokeStyle = TINTA; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(cx, cy, 70, 34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, cy, 56, 24, 0, 0, Math.PI * 2); ctx.stroke();

  // borde interior del piso
  ctx.strokeStyle = TINTA; ctx.lineWidth = 3;
  ctx.strokeRect(px, py, pw, ph);

  // puerta en la pared de abajo y tapete de entrada
  const dx = INTERIOR.puerta * T, dy = H - T;
  ctx.fillStyle = '#7a4a25'; ctx.strokeStyle = TINTA; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(dx + 3, dy, T - 6, T - 4, [4, 4, 0, 0]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#58a64c';
  ctx.beginPath(); ctx.roundRect(dx - 2, dy - 12, T + 4, 10, 4); ctx.fill(); ctx.stroke();
  return c;
}
