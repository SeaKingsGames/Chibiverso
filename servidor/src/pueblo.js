// El Pueblo olvidado: casas abandonadas alrededor de un pozo, un panteón con lápidas y cerca rota,
// faroles y caminos de tierra. Se funda una sola vez en el mundo global, en un lugar libre cerca
// del inicio (sin pisar lo que ya construyeron los jugadores), y queda guardado como construcciones.
import { TERRENO, ESTRUCTURAS, INTERIOR, TILE } from '../../compartido/reglas.js';
import { hash2, casillasDe, puertaCasa } from '../../compartido/mundo.js';

// Esquina de arriba a la izquierda de cada pieza, relativa al pozo (que ocupa 2 × 1).
const CASAS = [[-9, -7], [-2, -9], [5, -7], [-10, 2], [7, 2]];
const FAROLES = [[-3, -2], [4, -2], [-3, 3], [4, 3], [11, 4]];
const LAPIDAS = [[12, -1], [14, -2], [16, -1], [12, 1], [15, 1], [17, 1]];
const CERCA = [[11, -4], [12, -4], [14, -4], [15, -4], [17, -4], [18, -4], [10, -3], [10, -1], [10, 2], [19, -3], [19, 0], [19, 2],
  [11, 3], [13, 3], [14, 3], [16, 3], [18, 3]];
const LETRERO = [2, 7];

// Busca dónde fundarlo y devuelve las piezas y las casillas de camino.
// libre(tipo, tx, ty, ocupadas) dice si cabe (terreno, recursos, construcciones y lo sembrado).
// zonaLibre(cx, cy) dice si alrededor no hay nada de los jugadores.
export function planearPueblo(mundo, semilla, libre, zonaLibre) {
  const { spawn } = mundo;
  let mejor = null;
  for (let k = 0; k < 160; k++) {
    const ang = hash2(semilla + 501, k, 0) * Math.PI * 2, r = 32 + hash2(semilla + 502, k, 0) * 40;
    const cx = Math.round(spawn.tx + Math.cos(ang) * r), cy = Math.round(spawn.ty + Math.sin(ang) * r);
    if (!zonaLibre(cx, cy)) continue;
    const plan = intentar(mundo, cx, cy, libre);
    if (!plan) continue;
    // mejor con más casas y menos árboles en medio (que se vea el pueblo)
    let estorbos = 0;
    for (let j = -10; j <= 8; j++) for (let i = -11; i <= 19; i++) if (mundo.recurso(cx + i, cy + j)) estorbos++;
    plan.puntos = plan.casas * 100 - estorbos;
    if (!mejor || plan.puntos > mejor.puntos) mejor = plan;
    if (mejor.casas === CASAS.length && estorbos < 25) break;
  }
  return mejor;
}

function intentar(mundo, cx, cy, libre) {
  const ocupadas = new Set();
  const piezas = [];
  const poner = (tipo, tx, ty) => {
    if (!libre(tipo, tx, ty, ocupadas)) return false;
    for (const [x, y] of casillasDe(tipo, tx, ty)) ocupadas.add(x + ',' + y);
    piezas.push({ tipo, tx, ty });
    return true;
  };
  if (!poner('pozo', cx, cy)) return null;
  // enfrente de cada puerta tiene que quedar libre (para entrar)
  const puertas = [];
  let casas = 0;
  for (const [dx, dy] of CASAS) {
    const tx = cx + dx, ty = cy + dy, p = puertaCasa(tx, ty);
    const px = Math.floor(p.x / TILE), py = Math.floor(p.y / TILE);
    if (ocupadas.has(px + ',' + py) || !libre('lapida', px, py, ocupadas)) continue;
    if (!poner('casa-vieja', tx, ty)) continue;
    ocupadas.add(px + ',' + py);   // que nada más tape la puerta
    puertas.push([px, py]);
    casas++;
  }
  if (casas < 4) return null;
  for (const [dx, dy] of FAROLES) poner('farol', cx + dx, cy + dy);
  for (const [dx, dy] of LAPIDAS) poner('lapida', cx + dx, cy + dy);
  for (const [dx, dy] of CERCA) poner('cerca-rota', cx + dx, cy + dy);
  poner('letrero', cx + LETRERO[0], cy + LETRERO[1]);
  // caminos de tierra: de cada puerta al pozo y del pozo hacia abajo (la entrada)
  const camino = new Set();
  const pisar = (x, y) => {
    const t = mundo.tile(x, y);
    if ((t === TERRENO.PASTO || t === TERRENO.BOSQUE) && !mundo.recurso(x, y) && !mundo.esFija(x, y) && !(ocupadas.has(x + ',' + y) && !puertas.some(([a, b]) => a === x && b === y))) camino.add(x + ',' + y);
  };
  for (const [px, py] of puertas) {
    const fy = py <= cy ? cy - 1 : cy + 1, fx = px <= cx ? cx : cx + 1;
    for (let y = py; y !== fy; y += Math.sign(fy - py)) pisar(px, y);
    for (let x = px; x !== fx + Math.sign(fx - px || 1); x += Math.sign(fx - px || 1)) pisar(x, fy);
  }
  for (let y = cy + 1; y <= cy + 9; y++) { pisar(cx, y); pisar(cx + 1, y); }
  for (let x = cx - 1; x <= cx + 2; x++) { pisar(x, cy - 1); pisar(x, cy + 1); }
  return { centro: { tx: cx, ty: cy }, piezas, camino: [...camino].map((k) => k.split(',').map(Number)), casas };
}

// Lo de adentro de una casa abandonada: el cofre olvidado y algún mueble viejo.
export function mueblesDeCasa(semilla, n) {
  const lista = [];
  const lx = 1 + Math.floor(hash2(semilla + 520, n, 0) * (INTERIOR.ancho - 2));
  lista.push({ tipo: 'cofre-olvidado', lx: lx === INTERIOR.puerta ? lx + 1 : lx, ly: 2 });
  const usados = new Set([lista[0].lx + ',2']);
  for (const [k, tipo] of [[1, 'mesa'], [2, 'banca'], [3, 'lapida']]) {
    if (hash2(semilla + 530 + k, n, 0) < (tipo === 'lapida' ? 0.2 : 0.55)) {
      const x = 1 + Math.floor(hash2(semilla + 540 + k, n, 0) * (INTERIOR.ancho - 2)), y = 2 + Math.floor(hash2(semilla + 550 + k, n, 0) * (INTERIOR.alto - 4));
      if (usados.has(x + ',' + y) || (x === INTERIOR.puerta && y >= INTERIOR.alto - 3)) continue;
      usados.add(x + ',' + y);
      lista.push({ tipo, lx: x, ly: y });
    }
  }
  return lista;
}

export const esDelPueblo = (tipo) => !!ESTRUCTURAS[tipo]?.pueblo;
