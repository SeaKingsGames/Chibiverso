// Web worker: pinta los chunks del terreno sin trabar el juego.
import { crearMundo } from '../../compartido/mundo.js';
import { pintarChunk } from './terreno.js';

let mundo = null;

self.onmessage = (e) => {
  const m = e.data;
  if (m.tipo === 'semilla') { mundo = crearMundo(m.semilla); return; }
  if (m.tipo === 'chunk' && mundo) {
    const canvas = pintarChunk(mundo, m.cx, m.cy, (w, h) => new OffscreenCanvas(w, h));
    const bmp = canvas.transferToImageBitmap();
    self.postMessage({ cx: m.cx, cy: m.cy, bmp }, [bmp]);
  }
};
