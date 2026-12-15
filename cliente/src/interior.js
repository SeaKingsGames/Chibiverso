// Dibuja el interior de una casa: piso de madera, pared con ventanas, tapete y la puerta abajo.
// vieja: el de las casas abandonadas del Pueblo olvidado (tablas rotas, ventanas tapiadas,
// papel tapiz roto y telarañas). Mismo estilo de outline grueso.
import { TILE, INTERIOR } from '../../compartido/reglas.js';

const TINTA = '#2b1d2e';

export function dibujarInterior(vieja = false) {
  const C = vieja
    ? { pared: '#5e4635', piso: '#a68a68', tabla: '#856a4e', tapiz: '#b9a98c', raya: '#a89878', zocalo: '#6b4f3d', vidrio: '#1f2430', tapete: '#7d4f46', borde: '#9c7a5b', puerta: '#4a3326' }
    : { pared: '#8a5530', piso: '#dcae72', tabla: '#c08d55', tapiz: '#f5e6c8', raya: '#ecd6ad', zocalo: '#a8693a', vidrio: '#bfe6ff', tapete: '#e2563f', borde: '#f2c14e', puerta: '#7a4a25' };
  const W = INTERIOR.ancho * TILE, H = INTERIOR.alto * TILE, T = TILE;
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = c.getContext('2d');
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // marco y paredes de madera oscura
  ctx.fillStyle = TINTA;
  ctx.beginPath(); ctx.roundRect(0, 0, W, H, 12); ctx.fill();
  ctx.fillStyle = C.pared;
  ctx.beginPath(); ctx.roundRect(4, 4, W - 8, H - 8, 9); ctx.fill();

  // piso de tablas
  const px = T, py = Math.round(T * 1.6), pw = W - 2 * T, ph = H - T - py;
  ctx.fillStyle = C.piso;
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = C.tabla;
  ctx.lineWidth = 2;
  for (let y = py + 14, fila = 0; y < py + ph; y += 14, fila++) {
    ctx.beginPath(); ctx.moveTo(px, y); ctx.lineTo(px + pw, y); ctx.stroke();
    for (let x = px + (fila % 2 ? 22 : 46); x < px + pw; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x, y); ctx.stroke();
    }
  }

  // pared de arriba con papel tapiz y zócalo
  ctx.fillStyle = C.tapiz;
  ctx.fillRect(px, 8, pw, py - 8);
  ctx.fillStyle = C.raya;
  for (let x = px + 6; x < px + pw; x += 16) ctx.fillRect(x, 8, 6, py - 8);
  if (vieja) {   // papel tapiz arrancado: se ve la madera
    ctx.fillStyle = C.pared;
    for (const [x, w] of [[px + 40, 34], [px + pw - 70, 26]]) { ctx.beginPath(); ctx.moveTo(x, 8); ctx.lineTo(x + w, 8); ctx.lineTo(x + w - 6, 22); ctx.lineTo(x + w * 0.5, 30); ctx.lineTo(x + 4, 20); ctx.closePath(); ctx.fill(); }
  }
  ctx.fillStyle = C.zocalo;
  ctx.fillRect(px, py - 9, pw, 9);
  ctx.strokeStyle = TINTA;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + pw, py); ctx.stroke();

  // ventanas
  for (const vx of [2.5 * T, W - 2.5 * T]) {
    ctx.fillStyle = C.vidrio;
    ctx.strokeStyle = TINTA;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(vx - 15, 13, 30, 24, 4); ctx.fill(); ctx.stroke();
    if (vieja) {   // tapiada con tablas
      for (const [a, b] of [[17, 33], [33, 17]]) {
        ctx.strokeStyle = TINTA; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(vx - 19, a); ctx.lineTo(vx + 19, b); ctx.stroke();
        ctx.strokeStyle = '#9c7a5b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(vx - 19, a); ctx.lineTo(vx + 19, b); ctx.stroke();
      }
      continue;
    }
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(vx, 13); ctx.lineTo(vx, 37); ctx.moveTo(vx - 15, 25); ctx.lineTo(vx + 15, 25); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(vx - 10, 17); ctx.lineTo(vx - 6, 17); ctx.stroke();
  }

  // tapete
  const cx = W / 2, cy = py + ph / 2 - 4;
  ctx.fillStyle = C.tapete; ctx.strokeStyle = TINTA; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(cx, cy, 70, 34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = C.borde; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, cy, 56, 24, 0, 0, Math.PI * 2); ctx.stroke();
  if (vieja) {
    // tablas que faltan (hoyos oscuros), polvo y piedritas, y telarañas en las esquinas
    ctx.fillStyle = '#1d1418';
    for (const [x, y, w] of [[px + 18, py + 30, 44], [px + pw - 64, py + ph - 26, 40], [cx + 30, cy - 6, 30]]) { ctx.beginPath(); ctx.roundRect(x, y, w, 11, 3); ctx.fill(); }
    ctx.fillStyle = 'rgba(60,45,40,.35)';
    for (let k = 0; k < 14; k++) { ctx.beginPath(); ctx.arc(px + 10 + ((k * 53) % (pw - 20)), py + 10 + ((k * 37) % (ph - 20)), 2 + (k % 3), 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = 'rgba(240,236,228,.75)'; ctx.lineWidth = 1.3;
    for (const [x0, sx] of [[px, 1], [px + pw, -1]]) {
      ctx.beginPath();
      for (let k = 1; k <= 3; k++) { ctx.moveTo(x0, 8); ctx.lineTo(x0 + sx * 26 * Math.cos(k * 0.45), 8 + 26 * Math.sin(k * 0.45)); }
      for (const r of [9, 17, 25]) { ctx.moveTo(x0 + sx * r, 8); ctx.quadraticCurveTo(x0 + sx * r * 0.75, 8 + r * 0.45, x0 + sx * r * 0.6, 8 + r * 0.8); }
      ctx.stroke();
    }
  }

  // borde interior del piso
  ctx.strokeStyle = TINTA; ctx.lineWidth = 3;
  ctx.strokeRect(px, py, pw, ph);

  // puerta en la pared de abajo y tapete de entrada
  const dx = INTERIOR.puerta * T, dy = H - T;
  ctx.fillStyle = C.puerta; ctx.strokeStyle = TINTA; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(dx + 3, dy, T - 6, T - 4, [4, 4, 0, 0]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = vieja ? '#6b6a4a' : '#58a64c';
  ctx.beginPath(); ctx.roundRect(dx - 2, dy - 12, T + 4, 10, 4); ctx.fill(); ctx.stroke();
  return c;
}
