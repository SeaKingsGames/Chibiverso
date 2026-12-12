// Mundo generado a partir de una semilla: el servidor y el cliente lo
// calculan igual, así que el terreno nunca viaja por la red. Solo viajan
// los cambios (recursos agotados, objetos en el suelo, jugadores).
import { TILE, MUNDO, TERRENO, RECURSOS, RADIO_JUGADOR, ESTRUCTURAS, INTERIOR, ZONA_SIN_CONSTRUIR, CUEVAS, EXCAVAR } from './reglas.js';

// Los interiores de las casas viven fuera de la isla, en una cuadrícula aparte:
// entrar a una casa es moverse a su interior (como en Pokémon).
const INT = { x: (MUNDO + 48) * TILE, y: 8 * TILE, columnas: 16, pasoX: (INTERIOR.ancho + 3) * TILE, pasoY: (INTERIOR.alto + 3) * TILE };

// Las cuevas viven en otra zona, a la derecha de los interiores de las casas, una debajo de otra.
const CUEVA = { tx: MUNDO + 48 + INT.columnas * (INTERIOR.ancho + 3) + 24, ty: 8, paso: CUEVAS.alto + 6 };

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
      const piedra = fbm(semilla + 5555, x / 16, y / 16, 3);
      let t;
      if (e < 0.30) t = TERRENO.HONDA;
      else if (e < 0.355) t = TERRENO.BAJA;
      else if (e < 0.39) t = TERRENO.ARENA;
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
    if (tx >= CUEVA.tx - 1) {   // en una cueva: vetas de mineral
      const d = enCueva(tx * TILE + TILE / 2, ty * TILE + TILE / 2);
      const v = d && cueva(d.i).vetas.get(Math.floor(d.lx) + ',' + Math.floor(d.ly));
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
        const p = hash2(semilla + 12, tx, ty);
        let tipo = null;
        if (t === TERRENO.BOSQUE) tipo = p < 0.8 ? 'arbol' : p < 0.92 ? 'arbusto' : null;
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
    const cv = enCueva(x, y);
    if (cv) {
      // dentro de una cueva: solo el piso, sin paredes ni cofres
      const c = cueva(cv.i);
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
        if (esAgua(tile(tx, ty))) return false;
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
    if (enCueva(tx * TILE + TILE / 2, ty * TILE + TILE / 2)) return false;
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
          if (esAgua(tileBase(tx + i, ty + j)) || recurso(tx + i, ty + j)) { ok = false; break; }
      if (!ok) continue;
      cuevas.push({ i: cuevas.length, tx, ty, puerta: { x: (tx + 1.5) * TILE, y: (ty + 2) * TILE } });
      for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) fijas.add((tx + i) + ',' + (ty + j));
    }
  }

  // El interior de cada cueva sale de la semilla: autómata celular, conectado a la entrada.
  const cacheCuevas = new Map();
  function cueva(i) {
    if (cacheCuevas.has(i)) return cacheCuevas.get(i);
    const W = CUEVAS.ancho, H = CUEVAS.alto, mid = Math.floor(W / 2);
    let g, dist, piso = 0;
    for (let intento = 0; intento < 10; intento++) {
      const s = semilla + 9000 + i * 131 + intento * 7;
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
    const c = { i, W, H, mid, g, dist, piso, cofres, vetas, ocupadas, o };
    cacheCuevas.set(i, c);
    return c;
  }

  // Un piso libre al azar dentro de la cueva (para que aparezcan criaturas).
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
    semilla, tile, esAgua, esMar, recurso, spawn, posicionLibre, mover, aguaCerca, aguaDe, sePuedeConstruir,
    cambiarSuelo, vecinoMasComun, excavable, cuevas, cueva, pisoCueva, fijas,
  };
}
