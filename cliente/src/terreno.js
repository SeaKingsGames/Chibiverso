// Pinta cada chunk del terreno con bordes suaves: se calcula un "campo" difuminado
// por tipo de terreno y se corta en un umbral, así las orillas salen redondeadas
// (como los personajes) y con outline grueso donde la tierra toca el agua.
// Corre en un web worker para no trabar el juego (ver trabajador-terreno.js).
import { TILE, CHUNK, TERRENO } from '../../compartido/reglas.js';
import { hash2 } from '../../compartido/mundo.js';

export const LADO_CHUNK = TILE * CHUNK;
const W = LADO_CHUNK + 2;          // 1 px de traslape por lado para que no se vean costuras
const Q = 4;                       // los campos se calculan a 1/4 de resolución
const MARGEN = 2;                  // casillas extra alrededor para que los bordes coincidan entre chunks
const NQ = (CHUNK + MARGEN * 2) * (TILE / Q);

const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const C = {
  baja: rgb('#63b5ea'), honda: rgb('#3d8fd8'), tinta: rgb('#2b1d2e'), arena: rgb('#f1d899'),
  orilla: rgb('#58a64c'), pasto: rgb('#7ccb69'), bosque: rgb('#68b95b'),
  tierraBorde: rgb('#a8743f'), tierra: rgb('#c9925e'), rocaBorde: rgb('#8f877f'), roca: rgb('#b4aca4'),
  lago: rgb('#5ccbd6'), lagoHondo: rgb('#3aa9c6'),
  nieveBorde: rgb('#bcd2e2'), nieve: rgb('#eef4f9'), cenizaBorde: rgb('#3f3646'), ceniza: rgb('#605462'),
  lava: rgb('#ff6a2a'), lavaClara: rgb('#ffc23a'),
  selvaBorde: rgb('#2f7f37'), selva: rgb('#459a45'), musgoBorde: rgb('#7d6ac6'), musgo: rgb('#a796e6'),
  penascoBorde: rgb('#3e3650'), penasco: rgb('#7f7894'),
};

const esTierra = (t) => t >= TERRENO.ARENA && t !== TERRENO.LAVA;
const esPasto = (t) => t === TERRENO.PASTO || t === TERRENO.BOSQUE || t === TERRENO.SELVA || t === TERRENO.MUSGO;

function campo(mundo, ox, oy, prueba) {
  const celdas = TILE / Q;
  const a = new Float32Array(NQ * NQ), b = new Float32Array(NQ * NQ);
  for (let ty = 0; ty < CHUNK + MARGEN * 2; ty++) {
    for (let tx = 0; tx < CHUNK + MARGEN * 2; tx++) {
      const gx = ox + tx - MARGEN, gy = oy + ty - MARGEN;
      if (!prueba(mundo.tile(gx, gy), gx, gy)) continue;
      for (let j = 0; j < celdas; j++) a.fill(1, (ty * celdas + j) * NQ + tx * celdas, (ty * celdas + j) * NQ + (tx + 1) * celdas);
    }
  }
  // tres pasadas de desenfoque de caja (horizontal y vertical) ≈ gaussiano
  const r = 2, k = 1 / (r * 2 + 1);
  for (let it = 0; it < 3; it++) {
    for (let y = 0; y < NQ; y++) {
      const fila = y * NQ;
      let s = 0;
      for (let x = -r; x <= r; x++) s += a[fila + Math.min(NQ - 1, Math.max(0, x))];
      for (let x = 0; x < NQ; x++) {
        b[fila + x] = s * k;
        s += a[fila + Math.min(NQ - 1, x + r + 1)] - a[fila + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < NQ; x++) {
      let s = 0;
      for (let y = -r; y <= r; y++) s += b[Math.min(NQ - 1, Math.max(0, y)) * NQ + x];
      for (let y = 0; y < NQ; y++) {
        a[y * NQ + x] = s * k;
        s += b[Math.min(NQ - 1, y + r + 1) * NQ + x] - b[Math.max(0, y - r) * NQ + x];
      }
    }
  }
  return a;
}

const corte = (umbral, v) => {
  const t = (v - umbral + 0.03) / 0.06;
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t * t * (3 - 2 * t);
};

export function pintarChunk(mundo, cx, cy, crearCanvas) {
  const ox = cx * CHUNK, oy = cy * CHUNK;
  const tierra = campo(mundo, ox, oy, esTierra);
  const pasto = campo(mundo, ox, oy, esPasto);
  const honda = campo(mundo, ox, oy, (t) => t === TERRENO.HONDA);
  const bosque = campo(mundo, ox, oy, (t) => t === TERRENO.BOSQUE);
  const suelo = campo(mundo, ox, oy, (t) => t === TERRENO.TIERRA);
  const piedra = campo(mundo, ox, oy, (t) => t === TERRENO.ROCA);
  const lago = campo(mundo, ox, oy, (t, x, y) => mundo.esAgua(t) && !mundo.esMar(x, y));   // agua dulce: otro color
  const conBiomas = mundo.biomas;
  const nieve = conBiomas ? campo(mundo, ox, oy, (t) => t === TERRENO.NIEVE) : null;
  const ceniza = conBiomas ? campo(mundo, ox, oy, (t) => t === TERRENO.CENIZA) : null;
  const lava = conBiomas ? campo(mundo, ox, oy, (t) => t === TERRENO.LAVA) : null;
  const selva = conBiomas ? campo(mundo, ox, oy, (t) => t === TERRENO.SELVA) : null;
  const musgo = conBiomas ? campo(mundo, ox, oy, (t) => t === TERRENO.MUSGO) : null;
  const penasco = conBiomas ? campo(mundo, ox, oy, (t) => t === TERRENO.PENASCO) : null;

  const canvas = crearCanvas(W, W);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, W);
  const px = img.data;
  const desfase = MARGEN * (TILE / Q) - 0.5;   // de píxel completo a celda del campo

  for (let y = 0; y < W; y++) {
    const v = (y - 1 + 0.5) / Q + desfase;
    const v0 = Math.max(0, Math.min(NQ - 2, Math.floor(v))), fv = v - v0;
    for (let x = 0; x < W; x++) {
      const u = (x - 1 + 0.5) / Q + desfase;
      const u0 = Math.max(0, Math.min(NQ - 2, Math.floor(u))), fu = u - u0;
      const i00 = v0 * NQ + u0, i10 = i00 + 1, i01 = i00 + NQ, i11 = i01 + 1;
      const w00 = (1 - fu) * (1 - fv), w10 = fu * (1 - fv), w01 = (1 - fu) * fv, w11 = fu * fv;
      const lt = tierra[i00] * w00 + tierra[i10] * w10 + tierra[i01] * w01 + tierra[i11] * w11;

      let r = C.baja[0], g = C.baja[1], b = C.baja[2];
      const hd = honda[i00] * w00 + honda[i10] * w10 + honda[i01] * w01 + honda[i11] * w11;
      if (hd > 0.47) { const t = corte(0.5, hd); r += (C.honda[0] - r) * t; g += (C.honda[1] - g) * t; b += (C.honda[2] - b) * t; }
      const lg = lago[i00] * w00 + lago[i10] * w10 + lago[i01] * w01 + lago[i11] * w11;
      if (lg > 0.2) {
        const t = Math.min(1, (lg - 0.2) / 0.4), col = hd > 0.5 ? C.lagoHondo : C.lago;
        r += (col[0] - r) * t; g += (col[1] - g) * t; b += (col[2] - b) * t;
      }
      const lv = lava ? lava[i00] * w00 + lava[i10] * w10 + lava[i01] * w01 + lava[i11] * w11 : 0;
      if (lava) {   // la lava: naranja, más clara en el centro
        if (lv > 0.2) {
          let t = Math.min(1, (lv - 0.2) / 0.3);
          r += (C.lava[0] - r) * t; g += (C.lava[1] - g) * t; b += (C.lava[2] - b) * t;
          t = corte(0.85, lv);
          r += (C.lavaClara[0] - r) * t; g += (C.lavaClara[1] - g) * t; b += (C.lavaClara[2] - b) * t;
        }
      }
      // espuma pegada a la orilla y una onda más afuera (en el agua, no en la lava)
      if (lt > 0.06 && lt < 0.36 && lv < 0.1) {
        const wx = ox * TILE + x, wy = oy * TILE + y;
        const ola = 0.5 + 0.5 * Math.sin(wx * 0.2 + Math.sin(wy * 0.13) * 2.2) * Math.sin(wy * 0.17 + Math.sin(wx * 0.07) * 1.7);
        let e = 0;
        if (lt > 0.17) e = Math.min(1, (lt - 0.17) / 0.1) * (0.38 + 0.5 * ola) * (ola > 0.32 || lt > 0.27 ? 1 : 0.35);
        else if (lt > 0.07 && lt < 0.13) e = (1 - Math.abs(lt - 0.1) / 0.03) * 0.4 * ola;
        r += (255 - r) * e; g += (255 - g) * e; b += (255 - b) * e;
      }
      if (lt > 0.33) {
        let t = corte(0.363, lt);   // outline de unos 3.5 px
        r += (C.tinta[0] - r) * t; g += (C.tinta[1] - g) * t; b += (C.tinta[2] - b) * t;
        if (lt > 0.47) {
          const L = corte(0.5, lt);
          r += (C.arena[0] - r) * L; g += (C.arena[1] - g) * L; b += (C.arena[2] - b) * L;
          const ps = pasto[i00] * w00 + pasto[i10] * w10 + pasto[i01] * w01 + pasto[i11] * w11;
          if (ps > 0.37) {
            t = corte(0.4, ps) * L;
            r += (C.orilla[0] - r) * t; g += (C.orilla[1] - g) * t; b += (C.orilla[2] - b) * t;
            t = corte(0.5, ps) * L;
            r += (C.pasto[0] - r) * t; g += (C.pasto[1] - g) * t; b += (C.pasto[2] - b) * t;
            const bs = bosque[i00] * w00 + bosque[i10] * w10 + bosque[i01] * w01 + bosque[i11] * w11;
            if (bs > 0.47) {
              t = corte(0.5, bs) * L;
              r += (C.bosque[0] - r) * t; g += (C.bosque[1] - g) * t; b += (C.bosque[2] - b) * t;
            }
          }
          // nieve y ceniza de los biomas; tierra excavada y pedregales, encima del pasto y la arena
          const capas = conBiomas ? [[selva, C.selvaBorde, C.selva], [musgo, C.musgoBorde, C.musgo], [nieve, C.nieveBorde, C.nieve], [ceniza, C.cenizaBorde, C.ceniza], [suelo, C.tierraBorde, C.tierra], [piedra, C.rocaBorde, C.roca], [penasco, C.penascoBorde, C.penasco]]
            : [[suelo, C.tierraBorde, C.tierra], [piedra, C.rocaBorde, C.roca]];
          for (const [f, borde, color] of capas) {
            const v2 = f[i00] * w00 + f[i10] * w10 + f[i01] * w01 + f[i11] * w11;
            if (v2 <= 0.37) continue;
            t = corte(0.4, v2) * L;
            r += (borde[0] - r) * t; g += (borde[1] - g) * t; b += (borde[2] - b) * t;
            t = corte(0.5, v2) * L;
            r += (color[0] - r) * t; g += (color[1] - g) * t; b += (color[2] - b) * t;
          }
        }
      }
      const p = (y * W + x) * 4;
      px[p] = r; px[p + 1] = g; px[p + 2] = b; px[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  ctx.translate(1, 1);
  detalles(ctx, mundo, ox, oy);
  return canvas;
}

// Matitas, flores, piedritas y olas. Solo en casillas rodeadas del mismo
// terreno, para no pintar encima de las orillas redondeadas.
function detalles(ctx, mundo, ox, oy) {
  const S = TILE, sem = mundo.semilla;
  const t = (x, y) => mundo.tile(ox + x, oy + y);
  const rodeado = (x, y, f) => f(t(x - 1, y)) && f(t(x + 1, y)) && f(t(x, y - 1)) && f(t(x, y + 1));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.5;
  for (let y = 0; y < CHUNK; y++) {
    for (let x = 0; x < CHUNK; x++) {
      const v = t(x, y), gx = ox + x, gy = oy + y;
      const h = hash2(sem + 31, gx, gy);
      const px = x * S + 6 + hash2(sem + 32, gx, gy) * 16, py = y * S + 8 + hash2(sem + 33, gx, gy) * 14;
      if (!esTierra(v)) {
        if (h < 0.12 && rodeado(x, y, (w) => !esTierra(w))) {
          ctx.strokeStyle = 'rgba(255,255,255,.45)';
          ctx.beginPath();
          ctx.moveTo(px, py); ctx.quadraticCurveTo(px + 4, py - 4, px + 8, py); ctx.quadraticCurveTo(px + 12, py + 4, px + 16, py);
          ctx.stroke();
        }
      } else if (esPasto(v) && !mundo.recurso(gx, gy) && rodeado(x, y, esPasto)) {
        if (v === TERRENO.MUSGO && h < 0.1) {   // puntitos que brillan en el musgo
          ctx.fillStyle = h < 0.04 ? '#fff4b8' : '#f2ecff';
          ctx.beginPath(); ctx.arc(px, py, 1.9, 0, Math.PI * 2); ctx.arc(px + 7, py + 4, 1.3, 0, Math.PI * 2); ctx.fill();
        } else if (v === TERRENO.SELVA && h < 0.3) {   // hojas grandes en la selva
          ctx.fillStyle = h < 0.15 ? '#2f7f37' : '#58ad52';
          ctx.beginPath(); ctx.ellipse(px, py, 5, 2.6, -0.6, 0, Math.PI * 2); ctx.ellipse(px + 7, py + 1, 5, 2.6, 0.6, 0, Math.PI * 2); ctx.fill();
        } else if (h < 0.22) {
          ctx.strokeStyle = v === TERRENO.BOSQUE ? '#4e9a44' : v === TERRENO.MUSGO ? '#8a78d4' : v === TERRENO.SELVA ? '#2f7f37' : '#5daf4f';
          ctx.beginPath();
          ctx.moveTo(px, py); ctx.lineTo(px + 2, py + 6); ctx.lineTo(px + 4, py + 1); ctx.lineTo(px + 6, py + 6); ctx.lineTo(px + 8, py);
          ctx.stroke();
        } else if (h < 0.27 && v === TERRENO.PASTO) {
          const blanca = h < 0.245;
          ctx.fillStyle = blanca ? '#fff6f0' : '#ffd84a';
          for (const [a, b] of [[0, -3], [3, 0], [0, 3], [-3, 0]]) { ctx.beginPath(); ctx.arc(px + a, py + b, 2.4, 0, Math.PI * 2); ctx.fill(); }
          ctx.fillStyle = blanca ? '#ffc23a' : '#e2702e';
          ctx.beginPath(); ctx.arc(px, py, 1.8, 0, Math.PI * 2); ctx.fill();
        }
      } else if (v === TERRENO.PENASCO && h < 0.45 && rodeado(x, y, (w) => w === TERRENO.PENASCO)) {   // grietas y nieve en lo alto
        ctx.strokeStyle = '#5b5470';
        ctx.beginPath(); ctx.moveTo(px - 2, py + 6); ctx.lineTo(px + 4, py - 2); ctx.lineTo(px + 8, py + 2); ctx.lineTo(px + 14, py - 6); ctx.stroke();
        if (h < 0.15) { ctx.fillStyle = '#eef4f9'; ctx.beginPath(); ctx.ellipse(px + 5, py - 4, 6, 3, 0, 0, Math.PI * 2); ctx.fill(); }
      } else if (v === TERRENO.ROCA && h < 0.3 && !mundo.recurso(gx, gy) && rodeado(x, y, (w) => w === TERRENO.ROCA)) {
        ctx.strokeStyle = '#8f877f';
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 5, py + 3); ctx.lineTo(px + 8, py + 1); ctx.lineTo(px + 13, py + 5); ctx.stroke();
      } else if (v === TERRENO.TIERRA && h < 0.3 && rodeado(x, y, (w) => w === TERRENO.TIERRA)) {
        ctx.fillStyle = '#a8743f';
        ctx.beginPath(); ctx.arc(px, py, 1.8, 0, Math.PI * 2); ctx.arc(px + 7, py + 4, 1.4, 0, Math.PI * 2); ctx.fill();
      } else if (v === TERRENO.NIEVE && h < 0.2 && rodeado(x, y, (w) => w === TERRENO.NIEVE)) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(px, py, 1.6, 0, Math.PI * 2); ctx.arc(px + 7, py + 3, 1.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#d2e2ee'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px - 3, py + 6); ctx.quadraticCurveTo(px + 3, py + 3, px + 9, py + 6); ctx.stroke();
        ctx.lineWidth = 2.5;
      } else if (v === TERRENO.CENIZA && h < 0.25 && rodeado(x, y, (w) => w === TERRENO.CENIZA)) {
        ctx.fillStyle = h < 0.06 ? '#ff7a2e' : '#4a404e';   // brasas y piedritas
        ctx.beginPath(); ctx.arc(px, py, 1.8, 0, Math.PI * 2); ctx.arc(px + 6, py + 4, 1.3, 0, Math.PI * 2); ctx.fill();
      } else if (v === TERRENO.LAVA && h < 0.25 && rodeado(x, y, (w) => w === TERRENO.LAVA)) {
        ctx.strokeStyle = 'rgba(255,240,170,.8)';
        ctx.beginPath(); ctx.arc(px + 4, py, 3 + h * 8, 0.2, Math.PI - 0.2); ctx.stroke();
      } else if (v === TERRENO.ARENA && h < 0.18 && rodeado(x, y, esTierra)) {
        ctx.fillStyle = '#d9bd7c';
        ctx.beginPath(); ctx.arc(px, py, 1.8, 0, Math.PI * 2); ctx.arc(px + 6, py + 3, 1.3, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}
