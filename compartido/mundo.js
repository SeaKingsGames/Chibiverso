// Mundo generado a partir de una semilla: el servidor y el cliente lo
// calculan igual, así que el terreno nunca viaja por la red. Solo viajan
// los cambios (recursos agotados, objetos en el suelo, jugadores).
import { TILE, MUNDO, TERRENO, RECURSOS, RADIO_JUGADOR, ESTRUCTURAS, INTERIOR, ZONA_SIN_CONSTRUIR } from './reglas.js';

// Los interiores de las casas viven fuera de la isla, en una cuadrícula aparte:
// entrar a una casa es moverse a su interior (como en Pokémon).
const INT = { x: (MUNDO + 48) * TILE, y: 8 * TILE, columnas: 16, pasoX: (INTERIOR.ancho + 3) * TILE, pasoY: (INTERIOR.alto + 3) * TILE };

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

export function crearMundo(semilla) {
  const terreno = new Uint8Array(MUNDO * MUNDO);
  const c = MUNDO / 2;
  for (let y = 0; y < MUNDO; y++) {
    for (let x = 0; x < MUNDO; x++) {
      const dx = (x - c) / c, dy = (y - c) / c;
      const d = Math.min(1, Math.sqrt(dx * dx + dy * dy));
      const e = fbm(semilla, x / 48, y / 48) * 0.9 + 0.42 - d * d * 0.85;
      const m = fbm(semilla + 7777, x / 36, y / 36, 3);
      const lago = fbm(semilla + 3333, x / 20, y / 20, 3);
      let t;
      if (e < 0.30) t = TERRENO.HONDA;
      else if (e < 0.355) t = TERRENO.BAJA;
      else if (e < 0.39) t = TERRENO.ARENA;
      else if (lago < 0.25) t = TERRENO.HONDA;   // lagos y estanques adentro
      else if (lago < 0.29) t = TERRENO.BAJA;
      else if (lago < 0.315) t = TERRENO.ARENA;
      else t = m > 0.56 ? TERRENO.BOSQUE : TERRENO.PASTO;
      terreno[y * MUNDO + x] = t;
    }
  }

  function tile(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= MUNDO || ty >= MUNDO) return TERRENO.HONDA;
    return terreno[ty * MUNDO + tx];
  }
  const esAgua = (t) => t === TERRENO.HONDA || t === TERRENO.BAJA;

  const spawn = buscarSpawn();

  // Recurso fijo de cada casilla (o null). Se reparten como máximos
  // locales de un ruido para que nunca queden pegados entre sí.
  const cacheRecursos = new Map();
  function recurso(tx, ty) {
    const id = idRecurso(tx, ty);
    if (cacheRecursos.has(id)) return cacheRecursos.get(id);
    let r = null;
    const t = tile(tx, ty);
    if (!esAgua(t) && Math.abs(tx - spawn.tx) + Math.abs(ty - spawn.ty) > 3) {
      const h = hash2(semilla + 11, tx, ty);
      let maximo = true;
      for (let j = -1; j <= 1 && maximo; j++)
        for (let i = -1; i <= 1; i++)
          if ((i || j) && hash2(semilla + 11, tx + i, ty + j) >= h) { maximo = false; break; }
      if (maximo) {
        const p = hash2(semilla + 12, tx, ty);
        let tipo = null;
        if (t === TERRENO.BOSQUE) tipo = p < 0.8 ? 'arbol' : p < 0.92 ? 'arbusto' : null;
        else if (t === TERRENO.PASTO && hash2(semilla + 13, tx, ty) < 0.75) tipo = p < 0.22 ? 'arbol' : p < 0.34 ? 'arbusto' : p < 0.48 ? 'roca' : null;
        else if (t === TERRENO.ARENA) tipo = p < 0.25 ? 'roca' : null;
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
              if (tile(tx + a, ty + b) !== TERRENO.PASTO) { ok = false; break; }
          // que haya agua cerca para poder beber desde el principio
          let agua = false;
          for (let b = -9; b <= 9 && ok && !agua; b++)
            for (let a = -9; a <= 9; a++)
              if (esAgua(tile(tx + a, ty + b))) { agua = true; break; }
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
    const dentro = enInterior(x, y);
    if (dentro) {
      // dentro de una casa: solo el piso (sin paredes) y sin chocar con muebles
      for (const [px, py] of puntos) {
        const lx = (px - dentro.o.x) / TILE, ly = (py - dentro.o.y) / TILE;
        if (lx < 1 || lx >= INTERIOR.ancho - 1 || ly < 1.7 || ly >= INTERIOR.alto - 1) return false;
        if (bloqueadas && bloqueadas.has(Math.floor(px / TILE) + ',' + Math.floor(py / TILE))) return false;
      }
      return true;
    }
    for (const [px, py] of puntos) {
      const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
      if (esAgua(tile(tx, ty))) return false;
      if (bloqueadas && bloqueadas.has(tx + ',' + ty)) return false;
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

  // Mueve con deslizamiento: si no cabe en diagonal, prueba cada eje.
  function mover(x, y, dx, dy, agotados, bloqueadas) {
    if (posicionLibre(x + dx, y + dy, agotados, bloqueadas)) return [x + dx, y + dy];
    if (dx && posicionLibre(x + dx, y, agotados, bloqueadas)) return [x + dx, y];
    if (dy && posicionLibre(x, y + dy, agotados, bloqueadas)) return [x, y + dy];
    return [x, y];
  }

  // ¿Se puede construir este tipo con la esquina en (tx, ty)? Revisa terreno, recursos,
  // otras construcciones y el punto de aparición. En interiores solo se ponen cofres.
  function sePuedeConstruir(tipo, tx, ty, bloqueadas) {
    const casillas = casillasDe(tipo, tx, ty);
    const dentro = enInterior(tx * TILE + TILE / 2, ty * TILE + TILE / 2);
    for (const [cx, cy] of casillas) {
      if (bloqueadas && bloqueadas.has(cx + ',' + cy)) return false;
      if (dentro) {
        if (tipo !== 'cofre') return false;
        const d = enInterior(cx * TILE + TILE / 2, cy * TILE + TILE / 2);
        if (!d || d.lugar !== dentro.lugar) return false;
        const lx = Math.floor(d.lx), ly = Math.floor(d.ly);
        if (lx < 1 || lx > INTERIOR.ancho - 2 || ly < 2 || ly > INTERIOR.alto - 2) return false;
        if (lx === INTERIOR.puerta && ly === INTERIOR.alto - 2) return false;   // no tapar la puerta
        continue;
      }
      const t = tile(cx, cy);
      if (esAgua(t) || cx < 0 || cy < 0 || cx >= MUNDO || cy >= MUNDO) return false;
      if (recurso(cx, cy)) return false;
      if (Math.abs(cx - spawn.tx) <= ZONA_SIN_CONSTRUIR && Math.abs(cy - spawn.ty) <= ZONA_SIN_CONSTRUIR) return false;
    }
    if (tipo === 'casa') {   // que se pueda llegar a la puerta
      const p = puertaCasa(tx, ty);
      const fx = Math.floor(p.x / TILE), fy = Math.floor(p.y / TILE);
      if (esAgua(tile(fx, fy)) || (bloqueadas && bloqueadas.has(fx + ',' + fy))) return false;
    }
    return true;
  }

  function aguaCerca(x, y, distancia) {
    const pasos = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
    for (const [a, b] of pasos) {
      const t = tile(Math.floor((x + a * distancia) / TILE), Math.floor((y + b * distancia) / TILE));
      if (esAgua(t)) return true;
    }
    return false;
  }

  return { semilla, tile, esAgua, recurso, spawn, posicionLibre, mover, aguaCerca, sePuedeConstruir };
}
