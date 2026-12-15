// Web worker: pinta los chunks del terreno sin trabar el juego.
import { crearMundo } from '../../compartido/mundo.js';
import { pintarChunk } from './terreno.js';

let mundo = null;

const pendientes = [];   // cambios del piso que llegan antes que la semilla

self.onmessage = (e) => {
  const m = e.data;
  if (m.tipo === 'semilla') {
    mundo = crearMundo(m.semilla, { biomas: !!m.biomas });
    for (const [tx, ty, t] of pendientes.splice(0)) mundo.cambiarSuelo(tx, ty, t);
    return;
  }
  if (m.tipo === 'suelo') {
    for (const [tx, ty, t] of m.cambios) { if (mundo) mundo.cambiarSuelo(tx, ty, t); else pendientes.push([tx, ty, t]); }
    return;
  }
  if (m.tipo === 'chunk' && mundo) {
    const canvas = pintarChunk(mundo, m.cx, m.cy, (w, h) => new OffscreenCanvas(w, h));
    const bmp = canvas.transferToImageBitmap();
    self.postMessage({ cx: m.cx, cy: m.cy, bmp }, [bmp]);
  }
};
