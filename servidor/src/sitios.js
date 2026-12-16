// Sitios especiales del mundo: Pueblo olvidado, aldea (aldeanos que truecan, corral con ganado y
// huerto), pueblo del mar (muelles y casas sobre el agua, con pescadores), ruinas (con un cofre) y
// círculo de runas (su altar te llena de energía). Cada plan devuelve las piezas (construcciones del
// dueño `pueblo`, que nadie puede quitar), los caminos y huertos de tierra y quiénes viven ahí.
// El servidor los funda: en la isla global, uno de cada uno al empezar; en los mundos infinitos, al
// azar por regiones cuando alguien se acerca (sitios.js no sabe de salas: recibe funciones).
import { TERRENO, INTERIOR, TILE, INFINITO, SITIOS } from '../../compartido/reglas.js';
import { hash2, casillasDe, puertaCasa } from '../../compartido/mundo.js';

const T = TILE;

// Pone piezas sin encimarlas. libre(tipo, tx, ty, ocupadas) dice si cabe.
function colocador(libre) {
  const ocupadas = new Set(), piezas = [];
  const poner = (tipo, tx, ty, datos) => {
    if (!libre(tipo, tx, ty, ocupadas)) return false;
    for (const [x, y] of casillasDe(tipo, tx, ty)) ocupadas.add(x + ',' + y);
    piezas.push(datos ? { tipo, tx, ty, datos } : { tipo, tx, ty });
    return true;
  };
  // una casa con su puerta libre (enfrente no se pone nada más); devuelve la casilla de la puerta
  const casa = (tipo, tx, ty) => {
    const p = puertaCasa(tx, ty), px = Math.floor(p.x / T), py = Math.floor(p.y / T);
    if (ocupadas.has(px + ',' + py) || !libre('lapida', px, py, ocupadas)) return null;
    if (!poner(tipo, tx, ty)) return null;
    ocupadas.add(px + ',' + py);
    return [px, py];
  };
  return { ocupadas, piezas, poner, casa };
}

// Caminos de tierra: de cada puerta al pozo (cx, cy) y del pozo hacia abajo (la entrada).
function caminos(mundo, cx, cy, puertas, ocupadas, largo = 9) {
  const camino = new Set();
  const pisar = (x, y) => {
    const t = mundo.tile(x, y);
    const esPuerta = puertas.some(([a, b]) => a === x && b === y);
    if ((t === TERRENO.PASTO || t === TERRENO.BOSQUE) && !mundo.recurso(x, y) && !mundo.esFija(x, y) && (esPuerta || !ocupadas.has(x + ',' + y))) camino.add(x + ',' + y);
  };
  for (const [px, py] of puertas) {
    const fy = py <= cy ? cy - 1 : cy + 1, fx = px <= cx ? cx : cx + 1;
    for (let y = py; y !== fy; y += Math.sign(fy - py)) pisar(px, y);
    const paso = Math.sign(fx - px || 1);
    for (let x = px; x !== fx + paso; x += paso) pisar(x, fy);
  }
  for (let y = cy + 1; y <= cy + largo; y++) { pisar(cx, y); pisar(cx + 1, y); }
  for (let x = cx - 1; x <= cx + 2; x++) { pisar(x, cy - 1); pisar(x, cy + 1); }
  return [...camino].map((k) => k.split(',').map(Number));
}

// ---------- Pueblo olvidado ----------
const OLV = {
  casas: [[-9, -7], [-2, -9], [5, -7], [-10, 2], [7, 2]],
  faroles: [[-3, -2], [4, -2], [-3, 3], [4, 3], [11, 4]],
  lapidas: [[12, -1], [14, -2], [16, -1], [12, 1], [15, 1], [17, 1]],
  cerca: [[11, -4], [12, -4], [14, -4], [15, -4], [17, -4], [18, -4], [10, -3], [10, -1], [10, 2], [19, -3], [19, 0], [19, 2],
    [11, 3], [13, 3], [14, 3], [16, 3], [18, 3]],
  letrero: [2, 7],
};
function planOlvidado(mundo, cx, cy, libre) {
  const c = colocador(libre);
  if (!c.poner('pozo', cx, cy)) return null;
  const puertas = [];
  for (const [dx, dy] of OLV.casas) { const p = c.casa('casa-vieja', cx + dx, cy + dy); if (p) puertas.push(p); }
  if (puertas.length < 4) return null;
  for (const [dx, dy] of OLV.faroles) c.poner('farol', cx + dx, cy + dy);
  for (const [dx, dy] of OLV.lapidas) c.poner('lapida', cx + dx, cy + dy);
  for (const [dx, dy] of OLV.cerca) c.poner('cerca-rota', cx + dx, cy + dy);
  c.poner('letrero', cx + OLV.letrero[0], cy + OLV.letrero[1]);
  return { centro: { tx: cx, ty: cy }, x: (cx + 1) * T, y: (cy + 0.5) * T, piezas: c.piezas, camino: caminos(mundo, cx, cy, puertas, c.ocupadas), casas: puertas.length, radio: 20 };
}

// ---------- Aldea: casas, pozo, corral con ganado, huerto y aldeanos ----------
function planAldea(mundo, cx, cy, libre) {
  const c = colocador(libre);
  if (!c.poner('pozo', cx, cy)) return null;
  const puertas = [];
  for (const [dx, dy] of [[-9, -6], [-2, -8], [5, -6], [-10, 3]]) { const p = c.casa('casa-aldea', cx + dx, cy + dy); if (p) puertas.push(p); }
  if (puertas.length < 3) return null;
  // corral de 8 × 7 con la entrada del lado del pozo: se prueba a la derecha, a la izquierda y abajo
  let corral = null;
  for (const [ox, oy, lado] of [[6, 1, 'izq'], [6, -6, 'izq'], [-16, 1, 'der'], [-17, -5, 'der'], [4, 9, 'izq'], [-12, 9, 'der']]) {
    const X0 = cx + ox, Y0 = cy + oy, X1 = X0 + 7, Y1 = Y0 + 6;
    const bordes = [];
    for (let x = X0; x <= X1; x++) bordes.push([x, Y0], [x, Y1]);
    for (let y = Y0 + 1; y < Y1; y++) {
      if (lado !== 'izq' || (y !== Y0 + 3 && y !== Y0 + 4)) bordes.push([X0, y]);
      if (lado !== 'der' || (y !== Y0 + 3 && y !== Y0 + 4)) bordes.push([X1, y]);
    }
    let encima = false;   // que no tape ninguna casa ni puerta
    for (let y = Y0 - 1; y <= Y1 + 1 && !encima; y++) for (let x = X0 - 1; x <= X1 + 1; x++) if (c.ocupadas.has(x + ',' + y)) { encima = true; break; }
    if (encima) continue;
    const prueba = colocador(libre);
    for (const k of c.ocupadas) prueba.ocupadas.add(k);
    if (bordes.filter(([x, y]) => prueba.poner('cerca', x, y)).length < bordes.length * 0.9) continue;
    let estorbos = 0;   // adentro tiene que haber lugar para los animales
    for (let y = Y0 + 1; y < Y1; y++) for (let x = X0 + 1; x < X1; x++) if (!libre('lapida', x, y, prueba.ocupadas)) estorbos++;
    if (estorbos > 6) continue;
    corral = { X0, Y0, X1, Y1, bordes };
    break;
  }
  if (corral) {
    for (const [x, y] of corral.bordes) c.poner('cerca', x, y);
    c.poner('heno', corral.X1 - 1, corral.Y0 + 1); c.poner('heno', corral.X1 - 1, corral.Y1 - 1);
  }
  for (const [dx, dy] of [[-3, -2], [4, -2], [-3, 3], [4, 3]]) c.poner('farol-calido', cx + dx, cy + dy);
  for (const [dx, dy] of [[-6, -3], [8, -4], [-11, 1]]) c.poner('barril', cx + dx, cy + dy);
  c.poner('letrero', cx + 2, cy + 7);
  // huerto: surcos de tierra con trigo, abajo a la izquierda
  const huerto = [], cultivos = [];
  for (let y = cy + 6; y <= cy + 9; y++) {
    for (let x = cx - 8; x <= cx - 3; x++) {
      const t = mundo.tile(x, y);
      if ((t !== TERRENO.PASTO && t !== TERRENO.BOSQUE && t !== TERRENO.TIERRA) || mundo.recurso(x, y) || c.ocupadas.has(x + ',' + y) || !libre('lapida', x, y, c.ocupadas)) continue;
      huerto.push([x, y]);
      c.ocupadas.add(x + ',' + y);
      if ((y - cy) % 2 === 0) cultivos.push([x, y]);
    }
  }
  const plaza = { x: (cx + 1) * T, y: (cy + 2.5) * T };
  const habitantes = [{ tipo: 'aldeano', ...plaza, r: 5 }, { tipo: 'aldeano', ...plaza, r: 5 }];
  if (corral) {
    const centro = { x: (corral.X0 + corral.X1 + 1) / 2 * T, y: (corral.Y0 + corral.Y1 + 1) / 2 * T };
    for (const tipo of ['vaca', 'vaca', 'gallina', 'gallina', 'gallina', 'oveja']) habitantes.push({ tipo, ...centro, r: 2.2 });
  }
  return { centro: { tx: cx, ty: cy }, ...plaza, piezas: c.piezas, camino: caminos(mundo, cx, cy, puertas, c.ocupadas), huerto, cultivos, habitantes, casas: puertas.length, radio: 16 };
}

// ---------- Pueblo del mar: muelle desde la orilla, casas sobre el agua y una plaza al final ----------
// (sx, sy): casilla de tierra en la orilla; el mar está en la dirección d.
function planMuelle(mundo, sx, sy, d, libre, libreAgua) {
  const piso = new Set(), solidos = new Set(), piezas = [];
  const agua = (x, y) => libreAgua(x, y) && !piso.has(x + ',' + y) && !solidos.has(x + ',' + y);
  const tabla = (x, y, obligatoria = true) => {
    if (piso.has(x + ',' + y)) return true;
    if (!agua(x, y)) return !obligatoria;
    piso.add(x + ',' + y); piezas.push({ tipo: 'muelle', tx: x, ty: y });
    return true;
  };
  const casa = (x0, y0) => {   // casa sobre el agua; su puerta cae sobre el muelle (abajo al centro)
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) if (!agua(x0 + i, y0 + j)) return false;
    if (!piso.has((x0 + 1) + ',' + (y0 + 2))) return false;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) solidos.add((x0 + i) + ',' + (y0 + j));
    piezas.push({ tipo: 'casa-palafito', tx: x0, ty: y0 });
    return true;
  };
  const sobre = (tipo, x, y) => {   // algo encima del muelle (barril, red, farol)
    if (!piso.has(x + ',' + y) || solidos.has(x + ',' + y)) return false;
    solidos.add(x + ',' + y); piezas.push({ tipo, tx: x, ty: y });
    return true;
  };
  let casas = 0, plaza;
  if (d[0] === 0) {   // el mar está arriba o abajo: muelle vertical de 2 de ancho, con dos pasillos de lado a lado
    const s = d[1];
    for (let u = 1; u <= 12; u++) if (!tabla(sx, sy + s * u) || !tabla(sx + 1, sy + s * u)) return null;
    tabla(sx + 1, sy, false);
    for (const u of [5, 10]) {
      const yw = sy + s * u;
      for (let x = sx - 5; x <= sx + 6; x++) if (!tabla(x, yw)) return null;
      if (casa(sx - 5, yw - 2)) casas++;
      if (casa(sx + 4, yw - 2)) casas++;
    }
    const yp = sy + s * 13;
    for (let j = 0; j < 3; j++) for (let x = sx - 1; x <= sx + 2; x++) tabla(x, yp + s * j, false);
    plaza = { x: (sx + 1) * T, y: (yp + s) * T + T / 2, esquinas: [[sx - 1, yp + s * 2], [sx + 2, yp + s * 2], [sx - 1, yp + s], [sx + 2, yp + s]] };
  } else {   // el mar está a un lado: muelle horizontal de 2 de ancho, con casas al norte
    const s = d[0];
    for (let u = 1; u <= 14; u++) if (!tabla(sx + s * u, sy) || !tabla(sx + s * u, sy + 1)) return null;
    tabla(sx, sy + 1, false);
    for (const u of [4, 9]) if (casa(sx + s * u - 1, sy - 2)) casas++;
    const xp = sx + s * 15;
    for (let i = 0; i < 4; i++) for (let y = sy - 1; y <= sy + 2; y++) tabla(xp + s * i, y, false);
    plaza = { x: (xp + s * 1.5) * T + T / 2, y: (sy + 1) * T, esquinas: [[xp + s * 3, sy - 1], [xp + s * 3, sy + 2], [xp, sy + 2], [xp + s * 2, sy - 1]] };
  }
  if (casas < 2) return null;
  const [e1, e2, e3, e4] = plaza.esquinas;
  sobre('farol-calido', ...e1); sobre('farol-calido', ...e2); sobre('barril', ...e3); sobre('red-pesca', ...e4);
  // letrero en la orilla, junto al muelle
  const c = colocador(libre);
  for (const [x, y] of [[sx - 1, sy], [sx + 2, sy], [sx - 1, sy - 1], [sx + 1, sy - 1], [sx - 1, sy + 1], [sx + 1, sy + 1]]) if (!piso.has(x + ',' + y) && c.poner('letrero', x, y)) { piezas.push(...c.piezas); break; }
  const habitantes = [{ tipo: 'pescador', x: plaza.x, y: plaza.y, r: 1.4 }, { tipo: 'pescador', x: plaza.x, y: plaza.y, r: 1.4 }];
  return { centro: { tx: sx, ty: sy }, x: plaza.x, y: plaza.y, piezas, camino: [], habitantes, casas, radio: 18 };
}

// ---------- Pueblo flotante: en mar abierto, una plaza de tablas con puentes y casas sobre pilotes ----------
// Se llega en barca (te bajas en el muelle). La plaza va en (cx, cy); puentes al oeste, este, norte y sur.
function planIslote(mundo, cx, cy, libreAgua) {
  const piso = new Set(), solidos = new Set(), piezas = [];
  const agua = (x, y) => libreAgua(x, y) && !piso.has(x + ',' + y) && !solidos.has(x + ',' + y);
  // todo alrededor debe ser mar (que no toque tierra)
  for (let y = cy - 12; y <= cy + 11; y++) for (let x = cx - 16; x <= cx + 17; x++) if (!libreAgua(x, y)) return null;
  const tabla = (x, y) => { if (!piso.has(x + ',' + y)) { piso.add(x + ',' + y); piezas.push({ tipo: 'muelle', tx: x, ty: y }); } };
  const casa = (x0, y0) => {
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) if (!agua(x0 + i, y0 + j)) return false;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) solidos.add((x0 + i) + ',' + (y0 + j));
    piezas.push({ tipo: 'casa-palafito', tx: x0, ty: y0 });
    return true;
  };
  const sobre = (tipo, x, y) => { if (piso.has(x + ',' + y) && !solidos.has(x + ',' + y)) { solidos.add(x + ',' + y); piezas.push({ tipo, tx: x, ty: y }); } };
  for (let y = cy - 1; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 3; x++) tabla(x, y);   // plaza 6×4
  for (let x = cx - 13; x <= cx - 3; x++) tabla(x, cy + 2);                                     // puente oeste
  for (let x = cx + 4; x <= cx + 14; x++) tabla(x, cy + 2);                                     // puente este
  for (let y = cy - 8; y <= cy - 2; y++) tabla(cx, y);                                          // puente norte
  for (let x = cx - 1; x <= cx + 1; x++) tabla(x, cy - 8);
  for (let y = cy + 3; y <= cy + 7; y++) tabla(cx + 1, y);                                      // puente sur, al embarcadero
  for (let y = cy + 8; y <= cy + 9; y++) for (let x = cx; x <= cx + 2; x++) tabla(x, y);
  let casas = 0;
  for (const x0 of [cx - 7, cx - 12, cx + 6, cx + 11]) if (casa(x0, cy)) casas++;   // sobre los puentes de los lados
  if (casa(cx - 1, cy - 10)) casas++;                                                 // al final del puente norte
  if (casas < 3) return null;
  sobre('farol-calido', cx - 2, cy - 1); sobre('farol-calido', cx + 3, cy - 1);
  sobre('farol-calido', cx - 13, cy + 2); sobre('farol-calido', cx + 14, cy + 2);
  sobre('barril', cx + 3, cy + 2); sobre('red-pesca', cx - 2, cy + 2); sobre('barril', cx + 2, cy + 9);
  const x = (cx + 0.5) * T + T / 2, y = (cy + 1) * T;
  const habitantes = [{ tipo: 'pescador', x, y, r: 1.6 }, { tipo: 'pescador', x, y, r: 1.6 }, { tipo: 'pescador', x, y, r: 1.6 }];
  return { centro: { tx: cx, ty: cy }, x, y, piezas, camino: [], habitantes, casas, radio: 18, flotante: true };
}

// ---------- Ruinas: muros caídos, columnas, piso viejo y un cofre en medio ----------
function planRuinas(mundo, cx, cy, libre, h) {
  const c = colocador(libre);
  if (!c.poner('cofre-olvidado', cx, cy, { botin: 'ruinas' })) return null;
  let muros = 0;
  for (let k = -4; k <= 4; k++) {
    for (const [x, y] of [[cx + k, cy - 4], [cx + k, cy + 4], [cx - 4, cy + k], [cx + 4, cy + k]]) {
      if (y === cy + 4 && Math.abs(x - cx) <= 1) continue;   // la entrada
      if (hash2(h, x, y) < 0.6 && c.poner('muro-ruina', x, y)) muros++;
    }
  }
  if (muros < 10) return null;
  for (const [dx, dy] of [[-2, -2], [2, -2], [-2, 2], [2, 2], [-6, 1], [6, -2]]) if (hash2(h + 1, dx, dy) < 0.8) c.poner('columna', cx + dx, cy + dy);
  for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx - 3; x <= cx + 3; x++) if (hash2(h + 2, x, y) < 0.45) c.poner('camino', x, y);
  return { centro: { tx: cx, ty: cy }, x: (cx + 0.5) * T, y: (cy + 0.5) * T, piezas: c.piezas, camino: [], casas: 0, radio: 11 };
}

// ---------- Círculo de runas: siete piedras alrededor de un altar ----------
function planRunas(mundo, cx, cy, libre, h) {
  const c = colocador(libre);
  if (!c.poner('altar-runa', cx, cy)) return null;
  const giro = hash2(h, 3, 3) * Math.PI;
  let piedras = 0;
  for (let k = 0; k < 7; k++) {
    const a = giro + (k / 7) * Math.PI * 2;
    if (c.poner('piedra-runa', cx + Math.round(Math.cos(a) * 3.6), cy + Math.round(Math.sin(a) * 3.6))) piedras++;
  }
  if (piedras < 6) return null;
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) c.poner('camino', cx + dx, cy + dy);
  return { centro: { tx: cx, ty: cy }, x: (cx + 0.5) * T, y: (cy + 0.5) * T, piezas: c.piezas, camino: [], casas: 0, radio: 8 };
}

// Una casilla de tierra en la orilla con mar en alguna dirección (para el pueblo del mar).
function orillas(mundo, tx, ty) {
  if (mundo.bloquea(mundo.tile(tx, ty)) || mundo.esFija(tx, ty) || mundo.recurso(tx, ty)) return [];
  const dirs = [];
  for (const d of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const x = tx + d[0], y = ty + d[1];
    if (mundo.esAgua(mundo.tile(x, y)) && mundo.esMar(x, y) && mundo.esMar(x + d[0] * 6, y + d[1] * 6)) dirs.push(d);
  }
  return dirs;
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
// Una casa de la aldea o del mar: mesa y banca.
export function mueblesDeAldea(semilla, n) {
  const x = 2 + Math.floor(hash2(semilla + 560, n, 0) * (INTERIOR.ancho - 4));
  return [{ tipo: 'mesa', lx: x, ly: 2 }, { tipo: 'banca', lx: x + 1 === INTERIOR.puerta ? x - 1 : x + 1, ly: 3 }];
}

const PLANES = { olvidado: planOlvidado, aldea: planAldea, ruinas: planRuinas, runas: planRunas };

// Busca dónde poner un sitio. alrededor: lista de centros a probar (en orden). zonaLibre(cx, cy, radio):
// no hay nada de los jugadores cerca. Devuelve el mejor plan (más casas y menos árboles en medio).
export function planear(tipo, mundo, alrededor, { libre, libreAgua, zonaLibre, semilla }) {
  let mejor = null;
  for (const [cx, cy] of alrededor) {
    if (!zonaLibre(cx, cy, 24)) continue;
    let plan = null;
    if (tipo === 'muelle') {
      const dirs = orillas(mundo, cx, cy);
      if (!dirs.length) plan = planIslote(mundo, cx, cy, libreAgua);   // en mar abierto: pueblo flotante
      for (const d of dirs) if ((plan = planMuelle(mundo, cx, cy, d, libre, libreAgua))) break;
    } else plan = PLANES[tipo](mundo, cx, cy, libre, semilla + cx * 7 + cy * 13);
    if (!plan) continue;
    let estorbos = 0;
    if (tipo === 'olvidado' || tipo === 'aldea') for (let j = -10; j <= 9; j++) for (let i = -11; i <= 14; i++) if (mundo.recurso(cx + i, cy + j)) estorbos++;
    plan.puntos = plan.casas * 100 - estorbos;
    plan.tipo = tipo;
    if (!mejor || plan.puntos > mejor.puntos) mejor = plan;
    if (tipo !== 'olvidado' && tipo !== 'aldea') break;   // los demás: el primero que quepa
    if (estorbos < 25 && plan.casas >= (tipo === 'aldea' ? 4 : 5)) break;
  }
  return mejor;
}

// Centros a probar en la isla global: alrededor del inicio, entre rmin y rmax casillas.
export function alrededorDelInicio(mundo, semilla, tipo, rmin, rmax, n = 160) {
  const { spawn } = mundo, lista = [];
  if (tipo === 'muelle') {   // la orilla: se recorre en anillos desde el inicio hacia afuera
    for (let r = rmin; r <= rmax; r += 2)
      for (let k = 0; k < 64; k++) {
        const a = (k / 64) * Math.PI * 2 + hash2(semilla + 503, r, 0);
        const tx = Math.round(spawn.tx + Math.cos(a) * r), ty = Math.round(spawn.ty + Math.sin(a) * r);
        if (orillas(mundo, tx, ty).length) lista.push([tx, ty]);
      }
    return lista;
  }
  for (let k = 0; k < n; k++) {
    const a = hash2(semilla + 501 + tipo.length, k, 0) * Math.PI * 2, r = rmin + hash2(semilla + 502 + tipo.length, k, 0) * (rmax - rmin);
    lista.push([Math.round(spawn.tx + Math.cos(a) * r), Math.round(spawn.ty + Math.sin(a) * r)]);
  }
  return lista;
}

// En un mundo infinito: ¿qué sitio le toca a la región (rx, ry)? (null si ninguno). Lejos de la isla.
export function sitioDeRegion(mundo, semilla, rx, ry) {
  const R = INFINITO.region, { spawn } = mundo;
  if (Math.hypot((rx + 0.5) * R - spawn.tx, (ry + 0.5) * R - spawn.ty) < INFINITO.isla + R) return null;
  if (hash2(semilla + 400, rx, ry) >= INFINITO.sitios) return null;
  let h = hash2(semilla + 401, rx, ry);
  for (const [tipo, s] of Object.entries(SITIOS)) { if (h < s.peso) return tipo; h -= s.peso; }
  return 'ruinas';
}
// Centros a probar dentro de la región (rx, ry).
export function enRegion(mundo, semilla, tipo, rx, ry) {
  const R = INFINITO.region, lista = [];
  if (tipo === 'muelle') {
    for (let j = 6; j < R - 6; j += 3) for (let i = 6; i < R - 6; i += 3) {
      const tx = rx * R + i, ty = ry * R + j;
      if (orillas(mundo, tx, ty).length) lista.push([tx, ty]);
    }
    lista.sort((a, b) => hash2(semilla + 404, a[0], a[1]) - hash2(semilla + 404, b[0], b[1]));
    if (lista.length) return lista.slice(0, 24);
    // sin orilla: si la región es mar abierto, un pueblo flotante cerca del centro
    for (const [i, j] of [[32, 32], [24, 28], [40, 36], [28, 40], [38, 24]]) lista.push([rx * R + i, ry * R + j]);
    return lista;
  }
  for (let k = 0; k < 30; k++) lista.push([rx * R + 16 + Math.floor(hash2(semilla + 402, rx * 31 + k, ry) * (R - 32)), ry * R + 16 + Math.floor(hash2(semilla + 403, rx, ry * 31 + k) * (R - 32))]);
  return lista;
}
