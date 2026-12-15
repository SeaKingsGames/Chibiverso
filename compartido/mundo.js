// Mundo generado a partir de una semilla: el servidor y el cliente lo
// calculan igual, así que el terreno nunca viaja por la red. Solo viajan
// los cambios (recursos agotados, objetos en el suelo, jugadores).
import { TILE, MUNDO, TERRENO, RECURSOS, RADIO_JUGADOR, ESTRUCTURAS, INTERIOR, ZONA_SIN_CONSTRUIR, CUEVAS, EXCAVAR, BUCEO, BARCOS, CAPAS } from './reglas.js';

// Los interiores de las casas viven fuera de la isla, en una cuadrícula aparte:
// entrar a una casa es moverse a su interior (como en Pokémon).
const INT = { x: (MUNDO + 48) * TILE, y: 8 * TILE, columnas: 16, pasoX: (INTERIOR.ancho + 3) * TILE, pasoY: (INTERIOR.alto + 3) * TILE };

// Las cuevas viven en otra zona, a la derecha de los interiores de las casas, una debajo de otra.
const CUEVA = { tx: MUNDO + 48 + INT.columnas * (INTERIOR.ancho + 3) + 24, ty: 8, paso: CUEVAS.alto + 6 };

// El fondo marino de cada mancha de buceo y los barcos hundidos viven más a la derecha.
const MAR = { tx: CUEVA.tx + CUEVAS.ancho + 30, ty: 8, paso: CUEVAS.alto + 6 };
const BARCO = { tx: MAR.tx + CUEVAS.ancho + 30, ty: 8, paso: BARCOS.alto + 4 };

function enZona(Z, cantidad, ancho, x, y) {
  const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  if (tx < Z.tx - 1 || tx > Z.tx + ancho) return null;
  const i = Math.floor((ty - Z.ty + 2) / Z.paso);
  if (i < 0 || i >= cantidad) return null;
  const o = { x: Z.tx * TILE, y: (Z.ty + i * Z.paso) * TILE };
  return { i, lx: (x - o.x) / TILE, ly: (y - o.y) / TILE, o };
}
export const origenMar = (i) => ({ x: MAR.tx * TILE, y: (MAR.ty + i * MAR.paso) * TILE });
export const enMar = (x, y) => enZona(MAR, BUCEO.cantidad, CUEVAS.ancho, x, y);
export function puertaMar(i) {   // por donde se sube a la superficie (abajo al centro)
  const o = origenMar(i);
  return { x: o.x + (Math.floor(CUEVAS.ancho / 2) + 0.5) * TILE, y: o.y + (CUEVAS.alto - 1) * TILE };
}
export const origenBarco = (i) => ({ x: BARCO.tx * TILE, y: (BARCO.ty + i * BARCO.paso) * TILE });
export const enBarco = (x, y) => enZona(BARCO, BUCEO.cantidad, BARCOS.ancho, x, y);
export function puertaBarco(i) {
  const o = origenBarco(i);
  return { x: o.x + (Math.floor(BARCOS.ancho / 2) + 0.5) * TILE, y: o.y + (BARCOS.alto - 1) * TILE };
}
// Las capas hondas de cada cueva: Profundidades y Abismo (mismo tamaño que las cuevas).
const PROFUNDO = { tx: BARCO.tx + BARCOS.ancho + 30, ty: 8, paso: CUEVAS.alto + 6 };
const ABISMO = { tx: PROFUNDO.tx + CUEVAS.ancho + 30, ty: 8, paso: CUEVAS.alto + 6 };
export const origenProfundo = (i) => ({ x: PROFUNDO.tx * TILE, y: (PROFUNDO.ty + i * PROFUNDO.paso) * TILE });
export const origenAbismo = (i) => ({ x: ABISMO.tx * TILE, y: (ABISMO.ty + i * ABISMO.paso) * TILE });
export const enProfundo = (x, y) => enZona(PROFUNDO, CUEVAS.cantidad, CUEVAS.ancho, x, y);
export const enAbismo = (x, y) => enZona(ABISMO, CUEVAS.cantidad, CUEVAS.ancho, x, y);
// Escalera de subida: abajo al centro, como la salida de la cueva.
export function puertaCapa(o) { return { x: o.x + (Math.floor(CUEVAS.ancho / 2) + 0.5) * TILE, y: o.y + (CUEVAS.alto - 1) * TILE }; }
// En qué zona especial está (x, y): cueva, profundo, abismo, mar, barco o null (isla y casas).
export function zonaDe(x, y) {
  if (x < (MUNDO + 48 + 16 * (INTERIOR.ancho + 3) + 23) * TILE) return null;
  for (const [tipo, f] of [['cueva', enCueva], ['profundo', enProfundo], ['abismo', enAbismo], ['mar', enMar], ['barco', enBarco]]) {
    const z = f(x, y);
    if (z) return { tipo, ...z };
  }
  return null;
}

// Abajo del agua (fondo o barco hundido): ahí se gasta el oxígeno.
export const bajoElAgua = (x, y) => !!(enMar(x, y) || enBarco(x, y));

export function origenCueva(i) {
  return { x: CUEVA.tx * TILE, y: (CUEVA.ty + i * CUEVA.paso) * TILE };
}

// Si (x, y) está dentro de una cueva, devuelve cuál y la posición local en casillas.
export function enCueva(x, y) {
  const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  if (tx < CUEVA.tx - 1 || tx > CUEVA.tx + CUEVAS.ancho) return null;
  const i = Math.floor((ty - CUEVA.ty + 2) / CUEVA.paso);
  if (i < 0 || i >= CUEVAS.cantidad) return null;
  const o = origenCueva(i);
  return { i, lx: (x - o.x) / TILE, ly: (y - o.y) / TILE, o };
}

// Salida de la cueva (pared de abajo, al centro).
export function puertaCueva(i) {
  const o = origenCueva(i);
  return { x: o.x + (Math.floor(CUEVAS.ancho / 2) + 0.5) * TILE, y: o.y + (CUEVAS.alto - 1) * TILE };
}

export function origenInterior(lugar) {
  return { x: INT.x + (lugar % INT.columnas) * INT.pasoX, y: INT.y + Math.floor(lugar / INT.columnas) * INT.pasoY };
}

// Si (x, y) está en algún interior, devuelve en cuál y en qué casilla local.
export function enInterior(x, y) {
  if (x < INT.x - TILE) return null;
  const cx = Math.floor((x - INT.x + TILE) / INT.pasoX), cy = Math.floor((y - INT.y + TILE) / INT.pasoY);
  if (cx < 0 || cy < 0 || cx >= INT.columnas) return null;
  const lugar = cy * INT.columnas + cx, o = origenInterior(lugar);
  return { lugar, lx: (x - o.x) / TILE, ly: (y - o.y) / TILE, o };
}

// Casillas que ocupa una estructura con su esquina superior izquierda en (tx, ty).
export function casillasDe(tipo, tx, ty) {
  const d = ESTRUCTURAS[tipo], lista = [];
  for (let j = 0; j < d.alto; j++) for (let i = 0; i < d.ancho; i++) lista.push([tx + i, ty + j]);
  return lista;
}

// Punto de la puerta de una casa (orilla de abajo) y dónde se para uno afuera.
export function puertaCasa(tx, ty) {
  const d = ESTRUCTURAS.casa;
  return { x: (tx + d.puerta) * TILE + TILE / 2, y: (ty + d.alto) * TILE };
}

// Puerta del interior (pared de abajo) y dónde aparece uno al entrar.
export function puertaInterior(lugar) {
  const o = origenInterior(lugar);
  return { x: o.x + INTERIOR.puerta * TILE + TILE / 2, y: o.y + (INTERIOR.alto - 1) * TILE };
}

export function hash2(semilla, x, y) {
  let h = (semilla ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function suave(t) { return t * t * (3 - 2 * t); }

function ruidoValor(semilla, x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = suave(x - ix), fy = suave(y - iy);
  const a = hash2(semilla, ix, iy), b = hash2(semilla, ix + 1, iy);
  const c = hash2(semilla, ix, iy + 1), d = hash2(semilla, ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

function fbm(semilla, x, y, octavas = 4) {
  let total = 0, amp = 1, frec = 1, norma = 0;
  for (let i = 0; i < octavas; i++) {
    total += ruidoValor(semilla + i * 101, x * frec, y * frec) * amp;
    norma += amp; amp *= 0.5; frec *= 2;
  }
  return total / norma;
}

export function idRecurso(tx, ty) { return tx + ',' + ty; }

// Biomas: el mapa se reparte en celdas (con orillas onduladas). La celda del centro es
// pradera; alrededor se reparten desierto, tundra, bioma muerto y más pradera.
export const NOMBRES_BIOMA = ['pradera', 'desierto', 'tundra', 'muerto'];
const CELDA_BIOMA = 60;

// opciones.biomas: los mundos de los jugadores los tienen; el global es la isla de siempre.
export function crearMundo(semilla, opciones = {}) {
  const biomas = !!opciones.biomas;
  const terreno = new Uint8Array(MUNDO * MUNDO);
  const mapaBioma = new Uint8Array(MUNDO * MUNDO);
  const c = MUNDO / 2;

  // centro de cada celda (movido al azar) y su bioma
  const celdas = new Map();
  if (biomas) {
    const lista = [];
    const n = Math.ceil(MUNDO / CELDA_BIOMA);
    for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) {
      const x = (i + 0.2 + 0.6 * hash2(semilla + 43, i, j)) * CELDA_BIOMA, y = (j + 0.2 + 0.6 * hash2(semilla + 44, i, j)) * CELDA_BIOMA;
      lista.push({ i, j, x, y, d: Math.hypot(x - c, y - c) });
    }
    lista.sort((a, b) => a.d - b.d);
    // orden al azar de los tres biomas especiales; se van alternando con pradera hacia afuera
    const especiales = [1, 2, 3].sort((a, b) => hash2(semilla + 45, a, 0) - hash2(semilla + 45, b, 0));
    lista.forEach((cel, k) => { cel.b = k === 0 ? 0 : k % 4 === 0 ? 0 : especiales[(k - 1) % 4 === 3 ? 0 : (k - 1) % 4]; celdas.set(cel.i + ',' + cel.j, cel); });
  }
  function biomaCalc(x, y) {
    const wx = x + (fbm(semilla + 41, x / 32, y / 32, 2) - 0.5) * 40, wy = y + (fbm(semilla + 42, x / 32, y / 32, 2) - 0.5) * 40;
    const ci = Math.floor(wx / CELDA_BIOMA), cj = Math.floor(wy / CELDA_BIOMA);
    let mejor = 0, md = Infinity;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cel = celdas.get((ci + i) + ',' + (cj + j));
      if (!cel) continue;
      const d = (cel.x - wx) ** 2 + (cel.y - wy) ** 2;
      if (d < md) { md = d; mejor = cel.b; }
    }
    return mejor;
  }

  for (let y = 0; y < MUNDO; y++) {
    for (let x = 0; x < MUNDO; x++) {
      const dx = (x - c) / c, dy = (y - c) / c;
      const d = Math.min(1, Math.sqrt(dx * dx + dy * dy));
      const e = fbm(semilla, x / 48, y / 48) * 0.9 + 0.42 - d * d * 0.85;
      const m = fbm(semilla + 7777, x / 36, y / 36, 3);
      const lago = fbm(semilla + 3333, x / 20, y / 20, 3);
      const piedra = fbm(semilla + 5555, x / 16, y / 16, 3);
      const b = biomas ? biomaCalc(x, y) : 0;
      mapaBioma[y * MUNDO + x] = b;
      let t;
      if (e < 0.30) t = TERRENO.HONDA;
      else if (e < 0.355) t = TERRENO.BAJA;
      else if (e < 0.39) t = b === 2 ? TERRENO.NIEVE : b === 3 ? TERRENO.CENIZA : TERRENO.ARENA;
      else if (b === 1) {   // desierto: arena, mesetas de roca y algún oasis con pasto alrededor
        t = lago < 0.15 ? TERRENO.HONDA : lago < 0.18 ? TERRENO.BAJA : lago < 0.215 ? TERRENO.PASTO : piedra > 0.62 && e > 0.5 ? TERRENO.ROCA : TERRENO.ARENA;
      } else if (b === 2) {   // tundra: nieve, lagos helados y piedra
        t = lago < 0.25 ? TERRENO.HONDA : lago < 0.29 ? TERRENO.BAJA : piedra > 0.62 && e > 0.5 ? TERRENO.ROCA : TERRENO.NIEVE;
      } else if (b === 3) {   // bioma muerto: ceniza y, donde habría lagos, lava
        t = lago < 0.27 ? TERRENO.LAVA : piedra > 0.6 && e > 0.48 ? TERRENO.ROCA : TERRENO.CENIZA;
      }
      else if (lago < 0.25) t = TERRENO.HONDA;   // lagos y estanques adentro
      else if (lago < 0.29) t = TERRENO.BAJA;
      else if (lago < 0.315) t = TERRENO.ARENA;
      else if (piedra > 0.64 && e > 0.5) t = TERRENO.ROCA;   // pedregales tierra adentro
      else t = m > 0.56 ? TERRENO.BOSQUE : TERRENO.PASTO;
      terreno[y * MUNDO + x] = t;
    }
  }
  // base: el terreno tal como salió de la semilla (los recursos se reparten sobre él);
  // terreno: el de ahora, con lo que los jugadores han excavado.
  const base = terreno.slice();

  function tile(tx, ty) {
    if (tx >= CUEVA.tx - 1) return TERRENO.ROCA;   // dentro de las cuevas todo es roca
    if (tx < 0 || ty < 0 || tx >= MUNDO || ty >= MUNDO) return TERRENO.HONDA;
    return terreno[ty * MUNDO + tx];
  }
  function tileBase(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= MUNDO || ty >= MUNDO) return TERRENO.HONDA;
    return base[ty * MUNDO + tx];
  }
  const esAgua = (t) => t === TERRENO.HONDA || t === TERRENO.BAJA;
  const bloquea = (t) => esAgua(t) || t === TERRENO.LAVA;   // por ahí no se camina ni se construye
  function bioma(tx, ty) {
    if (!biomas) return 'pradera';
    if (tx >= 0 && ty >= 0 && tx < MUNDO && ty < MUNDO) return NOMBRES_BIOMA[mapaBioma[ty * MUNDO + tx]];
    return NOMBRES_BIOMA[biomaCalc(tx, ty)];
  }
  // ¿Hay lava junto a (x, y)? (a una casilla)
  function lavaCerca(x, y) {
    if (!biomas) return false;
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (tile(tx + i, ty + j) === TERRENO.LAVA) return true;
    return false;
  }

  // El mar es el agua que toca la orilla del mapa (salada); lo demás son lagos (agua dulce).
  const mar = new Uint8Array(MUNDO * MUNDO);
  {
    const cola = [];
    const meter = (x, y) => {
      if (x < 0 || y < 0 || x >= MUNDO || y >= MUNDO) return;
      const k = y * MUNDO + x;
      if (mar[k] || !esAgua(base[k])) return;
      mar[k] = 1; cola.push(k);
    };
    for (let i = 0; i < MUNDO; i++) { meter(i, 0); meter(i, MUNDO - 1); meter(0, i); meter(MUNDO - 1, i); }
    while (cola.length) {
      const k = cola.pop(), x = k % MUNDO, y = (k - x) / MUNDO;
      meter(x + 1, y); meter(x - 1, y); meter(x, y + 1); meter(x, y - 1);
    }
  }
  const esMar = (tx, ty) => tx < 0 || ty < 0 || tx >= MUNDO || ty >= MUNDO || mar[ty * MUNDO + tx] === 1;

  const spawn = buscarSpawn();

  // Recurso fijo de cada casilla (o null). Se reparten como máximos
  // locales de un ruido para que nunca queden pegados entre sí.
  const cacheRecursos = new Map();
  function recurso(tx, ty) {
    const id = idRecurso(tx, ty);
    if (cacheRecursos.has(id)) return cacheRecursos.get(id);
    let r = null;
    if (tx >= CUEVA.tx - 1) {   // en una cueva o sus capas: vetas de mineral
      const d = zonaDe(tx * TILE + TILE / 2, ty * TILE + TILE / 2);
      const datos = d && (d.tipo === 'cueva' ? cueva(d.i) : d.tipo === 'profundo' ? capa('profundo', d.i) : d.tipo === 'abismo' ? capa('abismo', d.i) : null);
      const v = datos && datos.vetas.get(Math.floor(d.lx) + ',' + Math.floor(d.ly));
      if (v) r = { id, tipo: v, tx, ty, x: tx * TILE + TILE / 2, y: ty * TILE + TILE * 0.62, radio: RECURSOS[v].radio };
      cacheRecursos.set(id, r);
      return r;
    }
    const t = tileBase(tx, ty);
    if (!esAgua(t) && Math.abs(tx - spawn.tx) + Math.abs(ty - spawn.ty) > 3) {
      const h = hash2(semilla + 11, tx, ty);
      let maximo = true;
      for (let j = -1; j <= 1 && maximo; j++)
        for (let i = -1; i <= 1; i++)
          if ((i || j) && hash2(semilla + 11, tx + i, ty + j) >= h) { maximo = false; break; }
      if (maximo) {
        const p = hash2(semilla + 12, tx, ty), denso = hash2(semilla + 13, tx, ty);
        const b = biomas ? mapaBioma[ty * MUNDO + tx] : 0;
        let tipo = null;
        if (t === TERRENO.ARENA && b === 1) { if (denso < 0.6) tipo = p < 0.18 ? 'cactus' : p < 0.28 ? 'arbusto-seco' : p < 0.36 ? 'roca' : null; }
        else if (t === TERRENO.NIEVE) {
          const pinar = fbm(semilla + 7777, tx / 36, ty / 36, 3) > 0.53;
          if (pinar) tipo = p < 0.8 ? 'pino-nevado' : p < 0.86 ? 'arbusto' : null;
          else if (denso < 0.6) tipo = p < 0.2 ? 'pino-nevado' : p < 0.32 ? 'roca-nevada' : null;
        } else if (t === TERRENO.CENIZA) { if (denso < 0.7) tipo = p < 0.26 ? 'arbol-muerto' : p < 0.42 ? 'roca-volcanica' : null; }
        else if (t === TERRENO.ROCA && b === 3) tipo = p < 0.45 ? 'roca-volcanica' : p < 0.55 ? 'veta-carbon' : null;
        else if (t === TERRENO.ROCA && b === 2) tipo = p < 0.4 ? 'roca-nevada' : p < 0.5 ? 'veta-carbon' : null;
        else if (t === TERRENO.BOSQUE) tipo = p < 0.8 ? 'arbol' : p < 0.92 ? 'arbusto' : null;
        else if (t === TERRENO.PASTO && hash2(semilla + 13, tx, ty) < 0.75) tipo = p < 0.22 ? 'arbol' : p < 0.34 ? 'arbusto' : p < 0.48 ? 'roca' : null;
        else if (t === TERRENO.ARENA) tipo = p < 0.25 ? 'roca' : null;
        else if (t === TERRENO.ROCA) tipo = p < 0.4 ? 'roca' : p < 0.5 ? 'veta-carbon' : null;
        if (tipo) {
          const jx = (hash2(semilla + 14, tx, ty) - 0.5) * 12, jy = (hash2(semilla + 15, tx, ty) - 0.5) * 8;
          r = { id, tipo, tx, ty, x: tx * TILE + TILE / 2 + jx, y: ty * TILE + TILE * 0.62 + jy, radio: RECURSOS[tipo].radio };
        }
      }
    }
    cacheRecursos.set(id, r);
    return r;
  }

  function buscarSpawn() {
    // Espiral desde el centro hasta encontrar pasto con pasto alrededor.
    for (let radio = 0; radio < MUNDO / 2; radio++) {
      for (let j = -radio; j <= radio; j++) {
        for (let i = -radio; i <= radio; i++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== radio) continue;
          const tx = c + i, ty = c + j;
          let ok = true;
          for (let b = -2; b <= 2 && ok; b++)
            for (let a = -2; a <= 2; a++)
              if (tileBase(tx + a, ty + b) !== TERRENO.PASTO) { ok = false; break; }
          // que haya un lago cerca (agua dulce) para poder beber desde el principio
          let agua = false;
          for (let b = -9; b <= 9 && ok && !agua; b++)
            for (let a = -9; a <= 9; a++)
              if (esAgua(tileBase(tx + a, ty + b)) && !esMar(tx + a, ty + b)) { agua = true; break; }
          if (ok && agua) return { tx, ty, x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
        }
      }
    }
    return { tx: c, ty: c, x: c * TILE, y: c * TILE };
  }

  // ¿Cabe el jugador en (x, y)? agotados: ids de recursos quitados.
  // bloqueadas: casillas ocupadas por construcciones ("tx,ty").
  function posicionLibre(x, y, agotados, bloqueadas) {
    const r = RADIO_JUGADOR;
    const puntos = [[x - r, y - r * 0.6], [x + r, y - r * 0.6], [x - r, y + r * 0.6], [x + r, y + r * 0.6]];
    const zm = enMar(x, y), zb = !zm && enBarco(x, y);
    if (zb) {   // barco hundido: como el cuarto de una casa, sin chocar con los cofres
      const b = barco(zb.i);
      for (const [px, py] of puntos) {
        const lx = (px - zb.o.x) / TILE, ly = (py - zb.o.y) / TILE;
        if (lx < 1 || lx >= BARCOS.ancho - 1 || ly < 1.7 || ly >= BARCOS.alto - 1) return false;
        if (b.ocupadas.has(Math.floor(lx) + ',' + Math.floor(ly))) return false;
      }
      return true;
    }
    const zp = !zm && enProfundo(x, y), za = !zm && !zp && enAbismo(x, y);
    const cv = enCueva(x, y) || zm || zp || za;
    if (cv) {
      // dentro de una cueva, sus capas o el fondo marino: solo el piso, sin paredes ni cofres
      const c = zm ? fondo(zm.i) : zp ? capa('profundo', zp.i) : za ? capa('abismo', za.i) : cueva(cv.i);
      for (const [px, py] of puntos) {
        const lx = Math.floor((px - cv.o.x) / TILE), ly = Math.floor((py - cv.o.y) / TILE);
        if (lx < 0 || ly < 0 || lx >= c.W || ly >= c.H - 1 || c.g[ly * c.W + lx]) return false;
        if (c.ocupadas.has(lx + ',' + ly)) return false;
      }
    }
    const dentro = !cv && enInterior(x, y);
    if (dentro) {
      // dentro de una casa: solo el piso (sin paredes) y sin chocar con muebles
      for (const [px, py] of puntos) {
        const lx = (px - dentro.o.x) / TILE, ly = (py - dentro.o.y) / TILE;
        if (lx < 1 || lx >= INTERIOR.ancho - 1 || ly < 1.7 || ly >= INTERIOR.alto - 1) return false;
        if (bloqueadas && bloqueadas.has(Math.floor(px / TILE) + ',' + Math.floor(py / TILE))) return false;
      }
      return true;
    }
    if (!cv) {
      for (const [px, py] of puntos) {
        const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
        if (bloquea(tile(tx, ty))) return false;
        if (bloqueadas && bloqueadas.has(tx + ',' + ty)) return false;
        if (fijas.has(tx + ',' + ty)) return false;
      }
    }
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const rec = recurso(tx + i, ty + j);
        if (!rec || (agotados && agotados.has(rec.id))) continue;
        const dx = x - rec.x, dy = (y - rec.y) * 1.4;
        const min = r + rec.radio;
        if (dx * dx + dy * dy < min * min) return false;
      }
    }
    return true;
  }

  // ¿Cabe una barca (o un tiburón) en (x, y)? Solo agua, dentro del mapa.
  function posicionAgua(x, y) {
    const r = RADIO_JUGADOR + 2;
    for (const [px, py] of [[x - r, y - r * 0.6], [x + r, y - r * 0.6], [x - r, y + r * 0.6], [x + r, y + r * 0.6]]) {
      const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
      if (tx < 0 || ty < 0 || tx >= MUNDO || ty >= MUNDO || !esAgua(tile(tx, ty))) return false;
    }
    return true;
  }

  // Mueve con deslizamiento: si no cabe en diagonal, prueba cada eje. agua: en barca o nadando.
  function mover(x, y, dx, dy, agotados, bloqueadas, agua = false) {
    const libre = agua ? posicionAgua : (px, py) => posicionLibre(px, py, agotados, bloqueadas);
    if (libre(x + dx, y + dy)) return [x + dx, y + dy];
    if (dx && libre(x + dx, y)) return [x + dx, y];
    if (dy && libre(x, y + dy)) return [x, y + dy];
    return [x, y];
  }

  // ¿Se puede construir este tipo con la esquina en (tx, ty)? Revisa terreno, recursos,
  // otras construcciones y el punto de aparición. En interiores solo se ponen cofres.
  function sePuedeConstruir(tipo, tx, ty, bloqueadas) {
    const casillas = casillasDe(tipo, tx, ty);
    if (tx >= CUEVA.tx - 1) return false;   // en cuevas, sus capas y el mar no se construye
    const dentro = enInterior(tx * TILE + TILE / 2, ty * TILE + TILE / 2);
    for (const [cx, cy] of casillas) {
      if (bloqueadas && bloqueadas.has(cx + ',' + cy)) return false;
      if (fijas.has(cx + ',' + cy)) return false;
      if (dentro) {
        if (!ESTRUCTURAS[tipo].interior) return false;
        const d = enInterior(cx * TILE + TILE / 2, cy * TILE + TILE / 2);
        if (!d || d.lugar !== dentro.lugar) return false;
        const lx = Math.floor(d.lx), ly = Math.floor(d.ly);
        if (lx < 1 || lx > INTERIOR.ancho - 2 || ly < 1 || ly > INTERIOR.alto - 2) return false;   // también pegado a la pared de arriba
        if (lx === INTERIOR.puerta && ly === INTERIOR.alto - 2) return false;   // no tapar la puerta
        continue;
      }
      const t = tile(cx, cy);
      if (bloquea(t) || cx < 0 || cy < 0 || cx >= MUNDO || cy >= MUNDO) return false;
      if (recurso(cx, cy)) return false;
      if (Math.abs(cx - spawn.tx) <= ZONA_SIN_CONSTRUIR && Math.abs(cy - spawn.ty) <= ZONA_SIN_CONSTRUIR) return false;
    }
    if (tipo === 'casa') {   // que se pueda llegar a la puerta
      const p = puertaCasa(tx, ty);
      const fx = Math.floor(p.x / TILE), fy = Math.floor(p.y / TILE);
      if (bloquea(tile(fx, fy)) || (bloqueadas && bloqueadas.has(fx + ',' + fy))) return false;
    }
    return true;
  }

  // ¿Hay agua cerca? 'dulce' (lago), 'salada' (mar) o null. Adentro de casas y cuevas no hay.
  function aguaDe(x, y, distancia) {
    if (x >= MUNDO * TILE || enInterior(x, y)) return null;
    const pasos = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
    let salada = false;
    for (const [a, b] of pasos) {
      const tx = Math.floor((x + a * distancia) / TILE), ty = Math.floor((y + b * distancia) / TILE);
      if (!esAgua(tile(tx, ty))) continue;
      if (!esMar(tx, ty)) return 'dulce';
      salada = true;
    }
    return salada ? 'salada' : null;
  }
  const aguaCerca = (x, y, distancia) => aguaDe(x, y, distancia) !== null;

  // ---------- excavar ----------
  // Lo que los jugadores excavaron: cambia la casilla (no los recursos, que salen del terreno base).
  function cambiarSuelo(tx, ty, t) {
    if (tx < 0 || ty < 0 || tx >= MUNDO || ty >= MUNDO) return;
    terreno[ty * MUNDO + tx] = t;
  }

  // El tipo que más abunda alrededor: tierra (el pasto cuenta como tierra), roca o arena.
  function vecinoMasComun(tx, ty) {
    const grupo = (t) => t === TERRENO.ARENA ? TERRENO.ARENA : t === TERRENO.ROCA ? TERRENO.ROCA : esAgua(t) ? -1 : TERRENO.TIERRA;
    const cuenta = { [TERRENO.TIERRA]: 0, [TERRENO.ARENA]: 0, [TERRENO.ROCA]: 0 };
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      if (!i && !j) continue;
      const g = grupo(tile(tx + i, ty + j));
      if (g >= 0) cuenta[g]++;
    }
    const propio = grupo(tile(tx, ty));
    let mejor = TERRENO.TIERRA;
    for (const g of [TERRENO.TIERRA, TERRENO.ARENA, TERRENO.ROCA]) if (cuenta[g] > cuenta[mejor]) mejor = g;
    if (propio >= 0 && cuenta[propio] === cuenta[mejor]) mejor = propio;
    return mejor;
  }

  function excavable(tx, ty, bloqueadas) {
    if (tx < 0 || ty < 0 || tx >= MUNDO || ty >= MUNDO) return false;
    if (!EXCAVAR[tile(tx, ty)]) return false;
    if (fijas.has(tx + ',' + ty) || (bloqueadas && bloqueadas.has(tx + ',' + ty))) return false;
    if (recurso(tx, ty)) return false;
    if (Math.abs(tx - spawn.tx) <= ZONA_SIN_CONSTRUIR && Math.abs(ty - spawn.ty) <= ZONA_SIN_CONSTRUIR) return false;
    return true;
  }

  // ---------- cuevas ----------
  // Entradas fijas (3×2 casillas, como una casa): primero en los pedregales, lejos del inicio.
  const fijas = new Set();
  const cuevas = [];
  {
    const cand = [];
    for (let ty = 4; ty < MUNDO - 6; ty += 2) {
      for (let tx = 4; tx < MUNDO - 6; tx += 2) {
        const t = tileBase(tx, ty);
        if (t !== TERRENO.ROCA && t !== TERRENO.BOSQUE && t !== TERRENO.PASTO) continue;
        cand.push([hash2(semilla + 21, tx, ty) - (t === TERRENO.ROCA ? 0.6 : 0), tx, ty]);
      }
    }
    cand.sort((a, b) => a[0] - b[0]);
    for (const [, tx, ty] of cand) {
      if (cuevas.length >= CUEVAS.cantidad) break;
      if (Math.hypot(tx - spawn.tx, ty - spawn.ty) < 25) continue;
      if (cuevas.some((c) => Math.hypot(c.tx - tx, c.ty - ty) < 26)) continue;
      let ok = true;
      for (let j = -1; j <= 3 && ok; j++)
        for (let i = -1; i <= 3; i++)
          if (bloquea(tileBase(tx + i, ty + j)) || recurso(tx + i, ty + j)) { ok = false; break; }
      if (!ok) continue;
      cuevas.push({ i: cuevas.length, tx, ty, puerta: { x: (tx + 1.5) * TILE, y: (ty + 2) * TILE } });
      for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) fijas.add((tx + i) + ',' + (ty + j));
    }
  }

  // El interior de cada cueva sale de la semilla: autómata celular, conectado a la entrada.
  const cacheCuevas = new Map();
  // Autómata celular conectado a la entrada (abajo al centro). Sirve para cuevas y fondos marinos.
  function generarZona(base) {
    const W = CUEVAS.ancho, H = CUEVAS.alto, mid = Math.floor(W / 2);
    let g, dist, piso = 0;
    for (let intento = 0; intento < 10; intento++) {
      const s = base + intento * 7;
      g = new Uint8Array(W * H);
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++)
          g[y * W + x] = x < 1 || y < 1 || x >= W - 1 || y >= H - 1 || hash2(s, x, y) < 0.45 ? 1 : 0;
      for (let it = 0; it < 5; it++) {
        const n = new Uint8Array(W * H);
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) { n[y * W + x] = 1; continue; }
            let c = 0;
            for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) c += g[(y + b) * W + x + a];
            n[y * W + x] = c >= 5 ? 1 : 0;
          }
        }
        g = n;
      }
      for (let y = H - 7; y <= H - 2; y++) for (let x = mid - 1; x <= mid + 1; x++) g[y * W + x] = 0;   // pasillo de entrada
      dist = new Int16Array(W * H).fill(-1);
      const cola = [(H - 2) * W + mid];
      dist[cola[0]] = 0;
      for (let k = 0; k < cola.length; k++) {
        const p = cola[k], x = p % W, y = (p - x) / W;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const q = (y + b) * W + x + a;
          if (!g[q] && dist[q] < 0) { dist[q] = dist[p] + 1; cola.push(q); }
        }
      }
      piso = 0;
      for (let k = 0; k < W * H; k++) { if (!g[k] && dist[k] < 0) g[k] = 1; if (!g[k]) piso++; }
      if (piso > W * H * 0.32) break;
    }
    return { W, H, mid, g, dist, piso };
  }

  function cueva(i) {
    if (cacheCuevas.has(i)) return cacheCuevas.get(i);
    const { W, H, mid, g, dist, piso } = generarZona(semilla + 9000 + i * 131);
    const o = origenCueva(i), otx = o.x / TILE, oty = o.y / TILE;
    const vecinos = (x, y) => { let c = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) c += 1 - g[(y + b) * W + x + a]; return c; };
    // cofres olvidados: en los rincones más lejanos de la entrada, separados entre sí
    const lejanos = [];
    for (let k = 0; k < W * H; k++) if (!g[k] && dist[k] >= 14) lejanos.push(k);
    lejanos.sort((a, b) => dist[b] - dist[a] || hash2(semilla, a, i) - hash2(semilla, b, i));
    const cofres = [], ocupadas = new Set();
    for (const k of lejanos) {
      if (cofres.length >= CUEVAS.cofres) break;
      const x = k % W, y = (k - x) / W;
      if (vecinos(x, y) < 6 || cofres.some((c) => Math.hypot(c.lx - x, c.ly - y) < 9)) continue;
      cofres.push({ id: `cueva${i}-${cofres.length}`, lx: x, ly: y, x: (otx + x + 0.5) * TILE, y: (oty + y + 0.8) * TILE });
      ocupadas.add(x + ',' + y);
    }
    // escalera hacia las Profundidades: lejos de la entrada y de los cofres, con piso abajo
    const bajada = escalera(g, dist, W, H, ocupadas, cofres, otx, oty);
    // vetas de carbón y hierro pegadas a las paredes
    const vetas = new Map();
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const k = y * W + x;
        if (g[k] || dist[k] < 6 || ocupadas.has(x + ',' + y)) continue;
        if (!(g[k - 1] || g[k + 1] || g[k - W] || g[k + W])) continue;
        if (vetas.has((x - 1) + ',' + y) || vetas.has(x + ',' + (y - 1)) || vetas.has((x - 1) + ',' + (y - 1)) || vetas.has((x + 1) + ',' + (y - 1))) continue;
        const h = hash2(semilla + 77 + i, x, y);
        if (h < 0.05) vetas.set(x + ',' + y, 'veta-carbon');
        else if (h < 0.085) vetas.set(x + ',' + y, 'veta-hierro');
      }
    }
    const c = { i, W, H, mid, g, dist, piso, cofres, vetas, ocupadas, o, bajada };
    cacheCuevas.set(i, c);
    return c;
  }

  // Lugar libre lejos de la entrada, en un claro y con piso abajo (para escaleras y el altar).
  function escalera(g, dist, W, H, ocupadas, cofres, otx, oty, minVecinos = 7) {
    const libre = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 2 && !g[y * W + x] && dist[y * W + x] >= 0 && !ocupadas.has(x + ',' + y);
    let mejor = null;
    for (let y = 1; y < H - 3; y++) {
      for (let x = 1; x < W - 1; x++) {
        if (!libre(x, y) || !libre(x, y + 1) || dist[y * W + x] < 14) continue;
        let v = 0;
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) v += libre(x + a, y + b) ? 1 : 0;
        if (v < minVecinos || cofres.some((c) => Math.hypot(c.lx - x, c.ly - y) < 5)) continue;
        if (!mejor || dist[y * W + x] > mejor.d) mejor = { lx: x, ly: y, d: dist[y * W + x] };
      }
    }
    if (!mejor) return null;
    ocupadas.add(mejor.lx + ',' + mejor.ly);
    return { lx: mejor.lx, ly: mejor.ly, x: (otx + mejor.lx + 0.5) * TILE, y: (oty + mejor.ly + 0.5) * TILE };
  }

  // Profundidades y Abismo: vetas raras, cofres olvidados, la escalera de bajada o el altar.
  const cacheCapas = new Map();
  function capa(tipo, i) {
    const llave = tipo + i;
    if (cacheCapas.has(llave)) return cacheCapas.get(llave);
    const def = CAPAS[tipo];
    const { W, H, mid, g, dist, piso } = generarZona(semilla + (tipo === 'profundo' ? 21000 + i * 197 : 27000 + i * 211));
    const o = tipo === 'profundo' ? origenProfundo(i) : origenAbismo(i), otx = o.x / TILE, oty = o.y / TILE;
    const ocupadas = new Set(), cofres = [];
    const lejanos = [];
    for (let k = 0; k < W * H; k++) if (!g[k] && dist[k] >= 12) lejanos.push(k);
    lejanos.sort((a, b) => hash2(semilla + 90 + i, a, 7) - hash2(semilla + 90 + i, b, 7));
    for (const k of lejanos) {
      if (cofres.length >= def.cofres) break;
      const x = k % W, y = (k - x) / W;
      if (cofres.some((c) => Math.hypot(c.lx - x, c.ly - y) < 9)) continue;
      cofres.push({ id: `${tipo}${i}-${cofres.length}`, lx: x, ly: y, x: (otx + x + 0.5) * TILE, y: (oty + y + 0.8) * TILE });
      ocupadas.add(x + ',' + y);
    }
    const lugar = escalera(g, dist, W, H, ocupadas, cofres, otx, oty, tipo === 'abismo' ? 9 : 7);
    const vetas = new Map();
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const k = y * W + x;
        if (g[k] || dist[k] < 6 || ocupadas.has(x + ',' + y)) continue;
        if (!(g[k - 1] || g[k + 1] || g[k - W] || g[k + W])) continue;
        if (vetas.has((x - 1) + ',' + y) || vetas.has(x + ',' + (y - 1))) continue;
        let h = hash2(semilla + 177 + i * 3 + (tipo === 'abismo' ? 1 : 0), x, y);
        for (const [veta, prob] of def.vetas) { if (h < prob) { vetas.set(x + ',' + y, veta); break; } h -= prob; }
      }
    }
    const c = { tipo, i, W, H, mid, g, dist, piso, cofres, vetas, ocupadas, o, bajada: tipo === 'profundo' ? lugar : null, altar: tipo === 'abismo' ? lugar : null };
    cacheCapas.set(llave, c);
    return c;
  }

  // Fondo marino: arena, rocas y corales; el barco hundido (5×3) en lo más lejano de la entrada.
  const cacheFondos = new Map();
  function fondo(i) {
    if (cacheFondos.has(i)) return cacheFondos.get(i);
    const { W, H, mid, g, dist, piso } = generarZona(semilla + 15000 + i * 173);
    const o = origenMar(i);
    const libre = (x, y) => x >= 1 && y >= 1 && x < W - 1 && y < H - 2 && !g[y * W + x] && dist[y * W + x] >= 0;
    let mejor = null;
    for (let y = 2; y < H - 5; y++) {
      for (let x = 2; x < W - 6; x++) {
        let ok = true;
        for (let b = 0; b < 4 && ok; b++) for (let a = 0; a < 5; a++) if (!libre(x + a, y + b)) { ok = false; break; }
        if (!ok) continue;
        const d = dist[(y + 3) * W + x + 2];
        if (d >= 10 && (!mejor || d > mejor.d)) mejor = { lx: x, ly: y, d };
      }
    }
    const ocupadas = new Set();
    let naufragio = null;
    if (mejor) {
      for (let b = 0; b < 3; b++) for (let a = 0; a < 5; a++) ocupadas.add((mejor.lx + a) + ',' + (mejor.ly + b));
      naufragio = { lx: mejor.lx, ly: mejor.ly, puerta: { x: o.x + (mejor.lx + 2.5) * TILE, y: o.y + (mejor.ly + 3) * TILE } };
    }
    const c = { i, W, H, mid, g, dist, piso, ocupadas, o, naufragio, cofres: [], vetas: new Map() };
    cacheFondos.set(i, c);
    return c;
  }

  // Camarote del barco hundido: cuarto fijo con cofres en lugares que salen de la semilla.
  const cacheBarcos = new Map();
  function barco(i) {
    if (cacheBarcos.has(i)) return cacheBarcos.get(i);
    const o = origenBarco(i), W = BARCOS.ancho, H = BARCOS.alto, mid = Math.floor(W / 2);
    const lugares = [];
    for (let y = 2; y <= H - 3; y++) for (let x = 1; x <= W - 2; x++) if (Math.abs(x - mid) > 1) lugares.push([x, y]);
    lugares.sort((a, b) => hash2(semilla + 41 + i, a[0], a[1]) - hash2(semilla + 41 + i, b[0], b[1]));
    const cofres = [], ocupadas = new Set();
    for (const [x, y] of lugares) {
      if (cofres.length >= BARCOS.cofres) break;
      if (cofres.some((c) => Math.abs(c.lx - x) < 3)) continue;
      cofres.push({ id: `barco${i}-${cofres.length}`, lx: x, ly: y, x: o.x + (x + 0.5) * TILE, y: o.y + (y + 0.8) * TILE });
      ocupadas.add(x + ',' + y);
    }
    const c = { i, W, H, mid, o, cofres, ocupadas };
    cacheBarcos.set(i, c);
    return c;
  }

  // Manchas de buceo: agua honda del mar, a unas casillas de la orilla y lejos entre sí.
  const buceos = [];
  {
    const cand = [];
    for (let ty = 6; ty < MUNDO - 6; ty += 3)
      for (let tx = 6; tx < MUNDO - 6; tx += 3)
        if (esMar(tx, ty) && tileBase(tx, ty) === TERRENO.HONDA) cand.push([hash2(semilla + 31, tx, ty), tx, ty]);
    cand.sort((a, b) => a[0] - b[0]);
    for (const [, tx, ty] of cand) {
      if (buceos.length >= BUCEO.cantidad) break;
      let ok = true;
      for (let j = -2; j <= 2 && ok; j++) for (let i = -2; i <= 2; i++) if (tileBase(tx + i, ty + j) !== TERRENO.HONDA) { ok = false; break; }
      if (!ok || buceos.some((b) => Math.hypot(b.tx - tx, b.ty - ty) < 30)) continue;
      let orilla = 99;
      for (let r = 3; r <= 12 && orilla === 99; r++)
        for (let j = -r; j <= r && orilla === 99; j++)
          for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && !esAgua(tileBase(tx + i, ty + j))) { orilla = r; break; }
      if (orilla < 4 || orilla > 12) continue;
      buceos.push({ i: buceos.length, tx, ty, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE });
    }
  }

  // Un piso libre al azar dentro de la cueva o del fondo marino (para que aparezcan criaturas).
  function pisoZona(c, cerca, rmin, rmax) {
    for (let n = 0; n < 12; n++) {
      const ang = Math.random() * Math.PI * 2, r = rmin + Math.random() * (rmax - rmin);
      const lx = Math.floor((cerca.x - c.o.x) / TILE + Math.cos(ang) * r), ly = Math.floor((cerca.y - c.o.y) / TILE + Math.sin(ang) * r);
      if (lx < 1 || ly < 1 || lx >= c.W - 1 || ly >= c.H - 2 || c.g[ly * c.W + lx] || c.ocupadas.has(lx + ',' + ly)) continue;
      return { x: c.o.x + (lx + 0.5) * TILE, y: c.o.y + (ly + 0.6) * TILE };
    }
    return null;
  }
  const pisoMar = (i, cerca, rmin, rmax) => pisoZona(fondo(i), cerca, rmin, rmax);

  function pisoCueva(i, cerca, rmin, rmax) {
    const c = cueva(i);
    for (let n = 0; n < 12; n++) {
      const ang = Math.random() * Math.PI * 2, r = rmin + Math.random() * (rmax - rmin);
      const lx = Math.floor((cerca.x - c.o.x) / TILE + Math.cos(ang) * r), ly = Math.floor((cerca.y - c.o.y) / TILE + Math.sin(ang) * r);
      if (lx < 1 || ly < 1 || lx >= c.W - 1 || ly >= c.H - 2 || c.g[ly * c.W + lx] || c.ocupadas.has(lx + ',' + ly)) continue;
      return { x: c.o.x + (lx + 0.5) * TILE, y: c.o.y + (ly + 0.6) * TILE };
    }
    return null;
  }

  return {
    semilla, biomas, bioma, lavaCerca, bloquea, tile, esAgua, esMar, recurso, spawn, posicionLibre, mover, aguaCerca, aguaDe, sePuedeConstruir,
    cambiarSuelo, vecinoMasComun, excavable, cuevas, cueva, pisoCueva, fijas,
    posicionAgua, buceos, fondo, barco, pisoMar, capa,
    pisoCapa: (tipo, i, cerca, rmin, rmax) => pisoZona(capa(tipo, i), cerca, rmin, rmax),
  };
}
