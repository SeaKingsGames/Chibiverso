// Las criaturas viven en el servidor: aparecen alrededor de los jugadores (fuera de la
// pantalla), pasean, persiguen o huyen, y sueltan cosas al morir. Se van cuando nadie
// está cerca, así el mundo se siente vivo donde hay gente sin gastar de más.
import { Criatura } from './estado.js';
import { enInterior, enCueva, enMar, enProfundo, enAbismo } from '../../compartido/mundo.js';
import { TILE, TERRENO, CRIATURAS, POBLACION, RADIO_JUGADOR, TRASQUILAR, CAPAS, JEFE, esDeNoche } from '../../compartido/reglas.js';

const T = TILE;

export class Fauna {
  constructor(sala) {
    this.sala = sala;
    this.bichos = new Map();   // id -> datos que solo ve el servidor
    this.siguiente = 1;
    this.proximaRevision = 0;
  }

  get noche() { return esDeNoche(this.sala.state.hora); }

  agresiva(b) {
    const def = CRIATURAS[b.tipo];
    if (def.manso || def.intocable) return false;   // ovejas, perros, gatos y pajaritos nunca atacan
    // en las cuevas todas atacan
    return b.cueva !== null || def.agresivo === 'siempre' || (def.agresivo === 'noche' && this.noche) || b.enojada > Date.now();
  }

  crear(tipo, x, y, cueva = null) {
    const id = 'c' + this.siguiente++;
    const def = CRIATURAS[tipo];
    const s = new Criatura();
    s.tipo = tipo; s.x = Math.round(x); s.y = Math.round(y); s.dir = Math.random() < 0.5 ? -1 : 1; s.vida = def.vida;
    this.sala.state.criaturas.set(id, s);
    this.bichos.set(id, {
      id, tipo, x, y, vida: def.vida, s, destino: null, objetivo: null, cueva,
      quieta: Date.now() + Math.random() * 2000, enojada: 0, asustada: 0, crece: 0, proximoAtaque: 0,
    });
    return id;
  }

  quitar(id) {
    this.bichos.delete(id);
    this.sala.state.criaturas.delete(id);
  }

  // Solo cuentan los jugadores que andan afuera (adentro de una casa nadie te ataca).
  jugadoresAfuera() {
    const lista = [];
    this.sala.state.jugadores.forEach((j, sid) => {
      const p = this.sala.privado.get(sid);
      if (p && p.vida > 0 && !enInterior(j.x, j.y)) lista.push({ sid, j });
    });
    return lista;
  }

  enZonaSegura(x, y) {
    const { spawn } = this.sala.mundo;
    return Math.hypot(x - spawn.x, y - spawn.y) < POBLACION.zonaSegura * T;
  }

  elegirTipo(terreno, tx, ty) {
    if (terreno === TERRENO.HONDA || terreno === TERRENO.BAJA) return null;
    const r = Math.random();
    // en la arena junto al mar salen cangrejos (más de noche)
    if (terreno === TERRENO.ARENA) {
      const { mundo } = this.sala;
      let mar = false;
      for (let j = -2; j <= 2 && !mar; j++) for (let i = -2; i <= 2; i++) if (mundo.esAgua(mundo.tile(tx + i, ty + j)) && mundo.esMar(tx + i, ty + j)) { mar = true; break; }
      if (mar && r < (this.noche ? 0.6 : 0.3)) return 'cangrejo';
    }
    if (this.noche && Math.random() < 0.3) return 'murcielago';
    if (terreno === TERRENO.BOSQUE) return r < 0.5 ? 'hongo' : r < 0.7 ? 'lobo' : r < 0.85 ? 'pajaro' : 'conejo';
    if (terreno === TERRENO.ARENA) return r < 0.75 ? 'gelatina' : 'pajaro';
    if (terreno === TERRENO.ROCA) return r < 0.4 ? 'hongo' : 'gelatina';
    return r < 0.28 ? 'conejo' : r < 0.5 ? 'oveja' : r < 0.58 ? 'perro' : r < 0.65 ? 'gato' : r < 0.8 ? 'pajaro' : 'gelatina';
  }

  intentarAparecer(cerca, afuera) {
    const { mundo, state, bloqueadas } = this.sala;
    for (let i = 0; i < 6; i++) {
      const ang = Math.random() * Math.PI * 2;
      const d = (POBLACION.cercaMin + Math.random() * (POBLACION.cercaMax - POBLACION.cercaMin)) * T;
      const x = cerca.x + Math.cos(ang) * d, y = cerca.y + Math.sin(ang) * d;
      const tipo = this.elegirTipo(mundo.tile(Math.floor(x / T), Math.floor(y / T)), Math.floor(x / T), Math.floor(y / T));
      if (!tipo) continue;
      if (CRIATURAS[tipo].agresivo && this.enZonaSegura(x, y)) continue;
      if (afuera.some(({ j }) => Math.hypot(j.x - x, j.y - y) < POBLACION.cercaMin * T * 0.85)) continue;
      if (!mundo.posicionLibre(x, y, state.agotados, bloqueadas)) continue;
      return this.crear(tipo, x, y);
    }
    return null;
  }

  // En las cuevas salen murciélagos y gelatinas, en la oscuridad cerca de ti.
  aparecerEnCueva(i, cerca, afuera) {
    const pos = this.sala.mundo.pisoCueva(i, cerca, 7, 14);
    if (!pos || afuera.some(({ j }) => Math.hypot(j.x - pos.x, j.y - pos.y) < 6 * T)) return null;
    const r = Math.random();
    return this.crear(r < 0.35 ? 'murcielago' : r < 0.65 ? 'gelatina' : 'esqueleto', pos.x, pos.y, i);
  }

  // Profundidades y Abismo: esqueletos, murciélagos y, a veces, gólems de cristal.
  aparecerEnCapa(tipo, i, cerca, afuera) {
    const pos = this.sala.mundo.pisoCapa(tipo, i, cerca, 7, 14);
    if (!pos || afuera.some(({ j }) => Math.hypot(j.x - pos.x, j.y - pos.y) < 6 * T)) return null;
    const r = Math.random();
    const bicho = r < CAPAS[tipo].golem ? 'golem' : r < CAPAS[tipo].golem + 0.45 ? 'esqueleto' : 'murcielago';
    return this.crear(bicho, pos.x, pos.y, (tipo === 'profundo' ? 'p' : 'a') + i);
  }

  // El jefe: un golpe en área avisado antes (círculo rojo) y, a media vida, llama esqueletos.
  jefe(b, def, ahora) {
    if (!b.proximoGolpeJefe) b.proximoGolpeJefe = ahora + 4000;
    if (ahora >= b.proximoGolpeJefe) {
      const enojado = b.vida < def.vida / 2;
      b.proximoGolpeJefe = ahora + (enojado ? JEFE.cadaEnojado : JEFE.cada);
      const x = b.x, y = b.y;
      this.sala.broadcast('golpeJefe', { id: b.id, x, y, r: JEFE.radio, en: JEFE.aviso });
      this.sala.clock.setTimeout(() => {
        if (!this.bichos.has(b.id)) return;
        this.sala.state.jugadores.forEach((o, sid) => {
          if (!o.barca && Math.hypot(o.x - x, o.y - y) <= JEFE.radio + RADIO_JUGADOR) this.sala.herirJugador(sid, Math.round(def.dano * 1.3), b.id);
        });
      }, JEFE.aviso);
    }
    if (!b.llamoAyuda && b.vida < def.vida / 2 && typeof b.cueva === 'string') {
      b.llamoAyuda = true;
      const i = Number(b.cueva.slice(1));
      for (let k = 0; k < 2; k++) {
        const pos = this.sala.mundo.pisoCapa('abismo', i, b, 2, 5);
        if (pos) this.crear('esqueleto', pos.x, pos.y, b.cueva);
      }
    }
  }

  // En el fondo marino: medusas y pececitos.
  aparecerEnFondo(i, cerca, afuera) {
    const pos = this.sala.mundo.pisoMar(i, cerca, 6, 13);
    if (!pos || afuera.some(({ j }) => Math.hypot(j.x - pos.x, j.y - pos.y) < 5 * T)) return null;
    return this.crear(Math.random() < 0.55 ? 'medusa' : 'pececito', pos.x, pos.y);
  }

  // En mar abierto, si vas en barca: tiburones (solo nadan).
  aparecerTiburon(cerca, afuera) {
    const { mundo } = this.sala;
    for (let n = 0; n < 6; n++) {
      const ang = Math.random() * Math.PI * 2, d = (9 + Math.random() * 8) * T;
      const x = cerca.x + Math.cos(ang) * d, y = cerca.y + Math.sin(ang) * d;
      if (!mundo.posicionAgua(x, y) || !mundo.esMar(Math.floor(x / T), Math.floor(y / T))) continue;
      if (afuera.some(({ j }) => Math.hypot(j.x - x, j.y - y) < 8 * T)) continue;
      return this.crear('tiburon', x, y);
    }
    return null;
  }

  revisarPoblacion() {
    const afuera = this.jugadoresAfuera();
    const lejos = POBLACION.lejos * T;
    // se van las que quedaron lejos de todos, y los murciélagos al amanecer
    for (const b of [...this.bichos.values()]) {
      const alguien = afuera.some(({ j }) => Math.hypot(j.x - b.x, j.y - b.y) < lejos);
      if (CRIATURAS[b.tipo].jefe) {   // el jefe se queda en su altar; si todos se fueron, se recupera
        if (!alguien) { b.vida = CRIATURAS[b.tipo].vida; b.s.vida = b.vida; b.llamoAyuda = false; }
        continue;
      }
      if (!alguien || (CRIATURAS[b.tipo].noche && b.cueva === null && !this.noche && Math.random() < 0.3)) this.quitar(b.id);
    }
    const tope = this.noche ? POBLACION.noche : POBLACION.dia;
    const radio = POBLACION.radio * T;
    for (const { j } of afuera) {
      if (this.bichos.size >= POBLACION.maximo) break;
      const cv = enCueva(j.x, j.y), zm = !cv && enMar(j.x, j.y);
      const zp = !cv && !zm && enProfundo(j.x, j.y), za = !cv && !zm && !zp && enAbismo(j.x, j.y);
      let n = 0, tiburones = 0;
      for (const b of this.bichos.values()) {
        if (Math.hypot(j.x - b.x, j.y - b.y) >= radio) continue;
        n++;
        if (b.tipo === 'tiburon') tiburones++;
      }
      if (cv) { if (n < POBLACION.cueva) this.aparecerEnCueva(cv.i, j, afuera); }
      else if (zp || za) { if (n < POBLACION.cueva) this.aparecerEnCapa(zp ? 'profundo' : 'abismo', (zp || za).i, j, afuera); }
      else if (zm) { if (n < POBLACION.fondo) this.aparecerEnFondo(zm.i, j, afuera); }
      else if (j.barca) { if (tiburones < POBLACION.tiburones) this.aparecerTiburon(j, afuera); }
      else if (n < tope) this.intentarAparecer(j, afuera);
    }
  }

  tick(seg, ahora) {
    if (ahora >= this.proximaRevision) { this.proximaRevision = ahora + 1500; this.revisarPoblacion(); }
    const afuera = this.jugadoresAfuera();
    const { mundo, state, bloqueadas } = this.sala;
    for (const b of this.bichos.values()) {
      const def = CRIATURAS[b.tipo];
      let cerca = null, dCerca = Infinity;
      for (const o of afuera) {
        const d = Math.hypot(o.j.x - b.x, o.j.y - b.y);
        if (d < dCerca) { dCerca = d; cerca = o; }
      }
      if (!cerca || dCerca > 30 * T) continue;   // nadie cerca: se queda dormida

      if (b.crece && ahora >= b.crece) { b.crece = 0; b.tipo = 'oveja'; b.s.tipo = 'oveja'; }   // le volvió a crecer la lana
      if (def.jefe) this.jefe(b, def, ahora);
      let dx = 0, dy = 0, vel = def.velocidad;
      const agresiva = this.agresiva(b);
      // a quién puede alcanzar: los tiburones solo a quien va en barca; los de tierra, a quien no
      let presaJ = null, dPresaJ = Infinity;
      for (const o of afuera) {
        if (!!o.j.barca !== !!def.acuatico) continue;
        const d = Math.hypot(o.j.x - b.x, o.j.y - b.y);
        if (d < dPresaJ) { dPresaJ = d; presaJ = o; }
      }
      if ((def.huye || b.asustada > ahora) && dCerca < 4.5 * T) {
        dx = b.x - cerca.j.x; dy = b.y - cerca.j.y; vel *= 1.25; b.destino = null;
      } else if (def.sigue && dCerca < 7 * T && dCerca > 2.2 * T) {   // el perrito se te acerca
        dx = cerca.j.x - b.x; dy = cerca.j.y - b.y; vel *= 0.9; b.destino = null;
      } else if (def.caza && !(agresiva && presaJ && dPresaJ < (def.vision ?? 150)) && this.cazar(b, def, ahora, seg)) {
        continue;
      } else if (agresiva) {
        // sigue a quien la hizo enojar o al más cercano que vea; en la zona segura nadie te ataca
        const vision = def.vision ?? 150;
        let obj = b.objetivo ? afuera.find((o) => o.sid === b.objetivo) : null;
        if (obj && (!!obj.j.barca !== !!def.acuatico || Math.hypot(obj.j.x - b.x, obj.j.y - b.y) > vision * 2 || this.enZonaSegura(obj.j.x, obj.j.y))) obj = null;
        if (!obj && presaJ && dPresaJ < vision && !this.enZonaSegura(presaJ.j.x, presaJ.j.y)) obj = presaJ;
        b.objetivo = obj?.sid ?? null;
        if (obj) {
          const d = Math.hypot(obj.j.x - b.x, obj.j.y - b.y);
          b.s.dir = obj.j.x >= b.x ? 1 : -1;
          if (d <= def.alcance + RADIO_JUGADOR) {
            if (ahora >= b.proximoAtaque) {
              b.proximoAtaque = ahora + def.espera;
              this.sala.herirJugador(obj.sid, def.dano, b.id);
            }
            continue;
          }
          dx = obj.j.x - b.x; dy = obj.j.y - b.y; b.destino = null;
        }
      }
      if (!dx && !dy) {   // pasear
        if (ahora < b.quieta) continue;
        if (!b.destino) {
          const ang = Math.random() * Math.PI * 2, r = (1 + Math.random() * 3) * T;
          b.destino = { x: b.x + Math.cos(ang) * r, y: b.y + Math.sin(ang) * r };
        }
        dx = b.destino.x - b.x; dy = b.destino.y - b.y;
        vel *= 0.55;
        if (Math.hypot(dx, dy) < 4) { b.destino = null; b.quieta = ahora + 1000 + Math.random() * 3500; continue; }
      }
      const largo = Math.hypot(dx, dy) || 1, paso = vel * seg;
      const [nx, ny] = mundo.mover(b.x, b.y, (dx / largo) * paso, (dy / largo) * paso, state.agotados, bloqueadas, !!def.acuatico);
      const atorada = (nx === b.x && ny === b.y) || enInterior(nx, ny) || (agresiva && !def.huye && this.enZonaSegura(nx, ny));
      if (atorada) { b.destino = null; b.quieta = ahora + 600; continue; }
      b.x = nx; b.y = ny;
      if (Math.abs(dx) > 1) b.s.dir = dx > 0 ? 1 : -1;
      const rx = Math.round(nx), ry = Math.round(ny);
      if (b.s.x !== rx) b.s.x = rx;
      if (b.s.y !== ry) b.s.y = ry;
    }
  }

  // Lobos: persiguen ovejas y conejos cercanos y les muerden. Devuelve true si se movió o mordió.
  cazar(b, def, ahora, seg) {
    let presa = null, dp = Infinity;
    for (const o of this.bichos.values()) {
      if (!def.caza.includes(o.tipo)) continue;
      const d = Math.hypot(o.x - b.x, o.y - b.y);
      if (d < dp) { dp = d; presa = o; }
    }
    if (!presa || dp > (def.vision ?? 150)) return false;
    b.s.dir = presa.x >= b.x ? 1 : -1;
    if (dp <= def.alcance + 10) {
      if (ahora >= b.proximoAtaque) {
        b.proximoAtaque = ahora + def.espera;
        this.sala.broadcast('mordida', { a: null, id: b.id, dano: 0 });
        this.danar(presa.id, def.danoPresa, null);
      }
      return true;
    }
    const { mundo, state, bloqueadas } = this.sala;
    const largo = dp || 1, paso = def.velocidad * seg;
    const [nx, ny] = mundo.mover(b.x, b.y, ((presa.x - b.x) / largo) * paso, ((presa.y - b.y) / largo) * paso, state.agotados, bloqueadas);
    if (nx === b.x && ny === b.y) return false;
    b.x = nx; b.y = ny;
    b.s.x = Math.round(nx); b.s.y = Math.round(ny);
    return true;
  }

  trasquilar(b) {
    b.tipo = 'oveja-pelada';
    b.s.tipo = 'oveja-pelada';
    b.crece = Date.now() + TRASQUILAR.vuelve * 1000;
  }

  enCirculo(x, y, r) {
    const ids = [];
    for (const b of this.bichos.values()) if (Math.hypot(b.x - x, b.y - y) <= r) ids.push(b.id);
    return ids;
  }

  // Devuelve true si la criatura murió.
  danar(id, dano, sid) {
    const b = this.bichos.get(id);
    if (!b) return false;
    const def = CRIATURAS[b.tipo];
    b.vida -= dano;
    b.s.vida = Math.max(0, b.vida);
    if (def.manso) b.asustada = Date.now() + 8000;
    else if (!def.huye) { b.enojada = Date.now() + 20000; b.objetivo = sid; }
    this.sala.broadcast('herida', { id, dano, vida: Math.max(0, b.vida), max: def.vida });
    if (b.vida > 0) return false;
    if (def.jefe) this.sala.alDerrotarJefe(b);
    for (const [item, min, max] of def.suelta) {
      const n = min + Math.floor(Math.random() * (max - min + 1));
      for (let i = 0; i < n; i++) this.sala.soltarCerca(item, b.x, b.y);
    }
    this.quitar(id);
    return true;
  }
}
