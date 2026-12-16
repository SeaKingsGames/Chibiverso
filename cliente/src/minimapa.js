// Minimapa de la esquina: afuera, 64 × 64 casillas alrededor de ti (casas, cuevas, tus puntos y
// los demás jugadores); en las cuevas, sus capas y el fondo marino, el plano de esa zona con sus
// cofres, escaleras y la salida. Al tocarlo se abre el mapa grande.
import { TILE, TERRENO } from '../../compartido/reglas.js';
import { COLOR, LAGO, LAGO_HONDO, COLOR_SITIO, estrella } from './mapa.js';

const LADO = 64;                 // casillas que se ven afuera
const PISO = { c: '#8f8578', p: '#6f7486', a: '#5b4e72', m: '#e8d6a6' };
const PARED = { c: '#2a2030', p: '#191b2a', a: '#1a1126', m: '#25495a' };

export function crearMinimapa() {
  const lienzo = document.getElementById('minimapa-lienzo'), ctx = lienzo.getContext('2d');
  const W = lienzo.width;
  const fondo = Object.assign(document.createElement('canvas'), { width: LADO, height: LADO });
  const fctx = fondo.getContext('2d');
  let visto = null;   // qué hay pintado en el fondo (para no repintar si no te moviste)

  function terreno(mundo, x0, y0) {
    const img = fctx.createImageData(LADO, LADO);
    for (let j = 0; j < LADO; j++) {
      for (let i = 0; i < LADO; i++) {
        const x = x0 + i, y = y0 + j, t = mundo.tile(x, y);
        const c = mundo.esAgua(t) && !mundo.esMar(x, y) ? (t === TERRENO.HONDA ? LAGO_HONDO : LAGO) : COLOR[t] ?? COLOR[TERRENO.HONDA];
        const k = (j * LADO + i) * 4;
        img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2]; img.data[k + 3] = 255;
      }
    }
    fctx.putImageData(img, 0, 0);
  }

  function zona(z, c) {   // plano de la cueva (o capa, o fondo marino): piso y paredes
    fondo.width = c.W; fondo.height = c.H;
    fctx.fillStyle = PARED[z]; fctx.fillRect(0, 0, c.W, c.H);
    fctx.fillStyle = PISO[z];
    for (let y = 0; y < c.H; y++) for (let x = 0; x < c.W; x++) if (!c.g[y * c.W + x]) fctx.fillRect(x, y, 1, 1);
  }

  const marca = {
    yo(x, y, dir) {
      ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fillStyle = '#fff8ec'; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = '#2b1d2e'; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fillStyle = '#ef4b5a'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + dir * 13, y); ctx.lineTo(x + dir * 7, y - 5); ctx.lineTo(x + dir * 7, y + 5); ctx.closePath();
      ctx.fillStyle = '#2b1d2e'; ctx.fill();
    },
    punto(x, y, r, color) {
      ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath();
      ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#2b1d2e'; ctx.stroke();
    },
    circulo(x, y, r, color) {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#2b1d2e'; ctx.stroke();
    },
    casa(x, y, color) {
      ctx.fillStyle = color; ctx.strokeStyle = '#2b1d2e'; ctx.lineWidth = 3;
      ctx.fillRect(x - 6, y - 4, 12, 9); ctx.strokeRect(x - 6, y - 4, 12, 9);
      ctx.beginPath(); ctx.moveTo(x - 9, y - 3); ctx.lineTo(x, y - 11); ctx.lineTo(x + 9, y - 3); ctx.closePath(); ctx.fillStyle = '#e2563f'; ctx.fill(); ctx.stroke();
    },
    cueva(x, y) {
      ctx.beginPath(); ctx.arc(x, y + 3, 8, Math.PI, 0); ctx.lineTo(x + 8, y + 6); ctx.lineTo(x - 8, y + 6); ctx.closePath();
      ctx.fillStyle = '#2b1d2e'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff8ec'; ctx.stroke();
    },
  };

  return {
    pintar(d) {
      if (!d) return;
      ctx.imageSmoothingEnabled = true;
      ctx.clearRect(0, 0, W, W);
      if (d.modo === 'zona') {
        const c = d.c, clave = `${d.z}${d.i}`;
        if (visto !== clave) { zona(d.z, c); visto = clave; }
        const k = Math.min(W / c.W, W / c.H), ox = (W - c.W * k) / 2, oy = (W - c.H * k) / 2;
        ctx.fillStyle = PARED[d.z]; ctx.fillRect(0, 0, W, W);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(fondo, ox, oy, c.W * k, c.H * k);
        const a = (x, y) => [ox + ((x - c.o.x) / TILE) * k, oy + ((y - c.o.y) / TILE) * k];
        for (const b of d.brillos ?? []) { const [x, y] = a(b.x, b.y); ctx.fillStyle = b.color; ctx.fillRect(x - 2, y - 2, 4, 4); }
        for (const f of d.cofres) { const [x, y] = a(f.x, f.y); marca.circulo(x, y, 5, f.vacio ? '#8d8f96' : '#ffd34d'); }
        for (const e of d.escaleras) { const [x, y] = a(e.x, e.y); marca.circulo(x, y, 6, e.color); }
        const [yx, yy] = a(d.yo.x, d.yo.y);
        marca.yo(yx, yy, d.dir);
        return;
      }
      // afuera: la ventana sigue al jugador de 4 en 4 casillas (así no se repinta a cada paso)
      const tx = Math.round(d.yo.x / TILE / 4) * 4 - LADO / 2, ty = Math.round(d.yo.y / TILE / 4) * 4 - LADO / 2;
      const clave = `${tx},${ty},${d.version}`;
      if (fondo.width !== LADO) { fondo.width = fondo.height = LADO; visto = null; }
      if (visto !== clave) { terreno(d.mundo, tx, ty); visto = clave; }
      const k = W / LADO;
      ctx.drawImage(fondo, 0, 0, W, W);
      const a = (x, y) => [(x / TILE - tx) * k, (y / TILE - ty) * k];
      const dentro = ([x, y]) => x > -12 && y > -12 && x < W + 12 && y < W + 12;
      for (const c of d.cuevas) { const p = a(c.puerta.x, c.puerta.y - 16); if (dentro(p)) marca.cueva(...p); }
      for (const st of d.sitios ?? []) { const p = a(st.x, st.y); if (dentro(p)) estrella(ctx, p[0], p[1], 10, COLOR_SITIO[st.tipo]); }
      for (const h of d.casas) { const p = a(h.x, h.y); if (dentro(p)) marca.casa(p[0], p[1], h.mia ? '#ffd34d' : '#c98a4b'); }
      for (const p of d.puntos) { const q = a(p.x, p.y); if (dentro(q)) marca.punto(q[0], q[1], 8, p.color); }
      for (const o of d.otros) { const q = a(o.x, o.y); if (dentro(q)) marca.circulo(q[0], q[1], 6, '#bfe6ff'); }
      const [x, y] = a(d.yo.x, d.yo.y);
      marca.yo(x, y, d.dir);
      if (d.adentro) { ctx.fillStyle = 'rgba(43,29,46,.35)'; ctx.fillRect(0, 0, W, W); }
    },
  };
}
