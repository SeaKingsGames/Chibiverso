// Las criaturas viven en el servidor: aparecen alrededor de los jugadores (fuera de la
// pantalla), pasean, persiguen o huyen, y sueltan cosas al morir. Se van cuando nadie
// está cerca, así el mundo se siente vivo donde hay gente sin gastar de más.
import { Criatura } from './estado.js';
import { TILE, TERRENO, CRIATURAS, POBLACION, RADIO_JUGADOR, TRASQUILAR, CAPAS, JEFE, CRIAS, COMBO, SITIOS, MAZMORRA, FORTALEZAS, esDeNoche } from '../../compartido/reglas.js';

const T = TILE;
const especie = (tipo) => (tipo === 'oveja-pelada' ? 'oveja' : tipo);
const azar = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

export class Fauna {
  constructor(sala) {
    this.sala = sala;
    this.bichos = new Map();   // id -> datos que solo ve el servidor
    this.siguiente = 1;
    this.proximaRevision = 0;
    this.charcos = [];          // charcos de ácido que queman: { x, y, hasta, proximo, def }
  }

  get noche() { return esDeNoche(this.sala.state.hora); }

  agresiva(b) {
    const def = CRIATURAS[b.tipo], ahora = Date.now();
    if (b.cria) return false;
    if (b.protege > ahora) return true;   // defiende a sus crías o te gruñe
    if (def.manso) return false;          // ovejas, perros y gatos no atacan por su cuenta
    // en las cuevas todas atacan
    return b.cueva !== null || def.agresivo === 'siempre' || (def.agresivo === 'noche' && this.noche) || b.enojada > ahora;
  }

  // cria: { madre, familia } para crear una cría
  crear(tipo, x, y, cueva = null, cria = null) {
    const id = 'c' + this.siguiente++;
    const def = CRIATURAS[tipo];
    const vida = cria ? Math.max(1, Math.round(def.vida * CRIAS.vida)) : def.vida;
    const s = new Criatura();
    s.tipo = tipo; s.x = Math.round(x); s.y = Math.round(y); s.dir = Math.random() < 0.5 ? -1 : 1; s.vida = vida;
    s.cria = !!cria; s.animo = 0;
    this.sala.state.criaturas.set(id, s);
    const ahora = Date.now();
    this.bichos.set(id, {
      id, tipo, x, y, vida, max: vida, s, destino: null, objetivo: null, cueva,
      quieta: ahora + Math.random() * 2000, enojada: 0, asustada: 0, crece: 0, proximoAtaque: 0,
      cria: !!cria, madre: cria?.madre ?? null, familia: cria?.familia ?? null, creceAdulto: cria ? ahora + CRIAS.crece * 1000 : 0,
      llora: 0, lloraEn: null, protege: 0, aturdida: 0,
    });
    return id;
  }

  // Algunas aparecen con sus crías alrededor.
  agregarCrias(id, siempre = false) {
    const b = this.bichos.get(id), def = CRIATURAS[b?.tipo];
    if (!def?.crias || (!siempre && Math.random() > CRIAS.probabilidad)) return;
    const { mundo, state, bloqueadas } = this.sala;
    b.familia = id;
    const n = azar(def.crias[0], def.crias[1]);
    for (let k = 0; k < n; k++) {
      for (let i = 0; i < 6; i++) {
        const x = b.x + (Math.random() - 0.5) * 44, y = b.y + (Math.random() - 0.5) * 34;
        if (!mundo.posicionLibre(x, y, state.agotados, bloqueadas)) continue;
        this.crear(b.tipo, x, y, b.cueva, { madre: id, familia: id });
        break;
      }
    }
  }

  crecer(b) {
    const def = CRIATURAS[b.tipo];
    b.cria = false; b.s.cria = false; b.madre = null;
    b.vida = b.max = def.vida; b.s.vida = def.vida;
  }

  ponerAnimo(b, a) { if (b.s.animo !== a) b.s.animo = a; }

  // ¿Le tiene miedo a alguien de los que andan cerca? (mataron crías o mascotas de su especie)
  temidoPor(b, afuera, ahora) {
    const esp = especie(b.tipo);
    let temido = null, dt = 8 * T;
    for (const o of afuera) {
      const m = this.sala.privado.get(o.sid)?.miedo;
      if (!m || !(m[esp] > ahora)) continue;
      const d = Math.hypot(o.j.x - b.x, o.j.y - b.y);
      if (d < dt) { dt = d; temido = o; }
    }
    return temido;
  }

  // El golpe fuerte del combo empuja y deja aturdida un momento.
  empujar(b, x, y) {
    const def = CRIATURAS[b.tipo];
    if (def.jefe) return;
    const { mundo, state, bloqueadas } = this.sala;
    const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || 1;
    for (let k = 0; k < 3; k++) {
      const [nx, ny] = mundo.mover(b.x, b.y, (dx / d) * COMBO.empuje / 3, (dy / d) * COMBO.empuje / 3, state.agotados, bloqueadas, !!def.acuatico);
      if (this.sala.mundo.enInterior(nx, ny)) break;
      b.x = nx; b.y = ny;
    }
    b.s.x = Math.round(b.x); b.s.y = Math.round(b.y);
    b.aturdida = Date.now() + COMBO.aturde;
    b.destino = null;
  }

  // Si lastiman a una cría o a alguien de la familia: los que defienden atacan, los demás huyen.
  alertarFamilia(b, sid, ahora) {
    if (!b.familia) return;
    for (const o of this.bichos.values()) {
      if (o === b || o.familia !== b.familia || Math.hypot(o.x - b.x, o.y - b.y) > 10 * T) continue;
      if (CRIATURAS[o.tipo].protege && !o.cria && sid) { o.protege = ahora + 15000; o.objetivo = sid; }
      else o.asustada = ahora + 8000;
    }
  }

  // Al morir: sus crías lloran junto a ella, la mamá grita (o ataca si defiende) y los demás de su especie huyen.
  alMorir(b, sid, ahora) {
    const esp = especie(b.tipo), def = CRIATURAS[b.tipo];
    if (b.sitio) {   // ganado de una aldea o guardias de una fortaleza: vuelven en un rato (el jefe tarda más)
      const s = this.sala.sitios.find((x) => x.id === b.sitio);
      const fortaleza = s && FORTALEZAS.botin[s.tipo];
      if (s) { s.espera ??= {}; s.espera[b.slot] = ahora + (def.jefe ? FORTALEZAS.jefeVuelve * 1000 : fortaleza ? FORTALEZAS.bichosVuelven * 1000 : 180000); }
    }
    if (b.generador) {   // la suelta un generador del modo creativo: vuelve a los `cada` segundos
      const g = this.sala.estructuras.get(b.generador);
      if (g) (g.espera ??= []).push(ahora + (g.datos?.cada ?? 30) * 1000);
    }
    for (const o of this.bichos.values()) {
      if (o === b || Math.hypot(o.x - b.x, o.y - b.y) > 10 * T) continue;
      const odef = CRIATURAS[o.tipo];
      if (b.familia && o.familia === b.familia) {
        if (o.cria) {
          o.llora = ahora + CRIAS.llora * 1000;
          o.lloraEn = { x: b.x + (Math.random() - 0.5) * 16, y: b.y + (Math.random() - 0.5) * 10 };
          o.asustada = o.llora + 9000;
        } else if (odef.protege && sid) {
          o.llora = ahora + 1500; o.lloraEn = { x: o.x, y: o.y };
          o.protege = o.llora + 20000; o.objetivo = sid;
        } else {
          o.llora = ahora + 2500; o.lloraEn = { x: b.x, y: b.y };
          o.asustada = o.llora + 10000;
        }
        o.destino = null;
      } else if (especie(o.tipo) === esp && !odef.agresivo) {
        o.asustada = ahora + 8000;
      }
    }
    if (sid && (b.cria || def.mascota)) this.sala.alTemer(sid, esp, !!def.mascota);
  }

  quitar(id) {
    this.bichos.delete(id);
    this.sala.state.criaturas.delete(id);
  }

  quitarDeGenerador(gid) {
    for (const b of [...this.bichos.values()]) if (b.generador === gid) this.quitar(b.id);
  }

  // Generadores del modo creativo: mantienen hasta `cuantos` criaturas de su tipo cerca de ellos
  // mientras alguien anda a menos de 30 casillas (una nueva por revisión).
  generadores(afuera, ahora) {
    for (const g of this.sala.estructuras.values()) {
      if (g.tipo !== 'generador' || !CRIATURAS[g.datos?.criatura]) continue;
      const x = (g.tx + 0.5) * T, y = (g.ty + 0.5) * T;
      if (!afuera.some(({ j }) => Math.hypot(j.x - x, j.y - y) < 30 * T)) continue;
      g.espera = (g.espera ?? []).filter((t) => t > ahora);
      let vivos = 0;
      for (const b of this.bichos.values()) if (b.generador === g.id) vivos++;
      if (vivos + g.espera.length >= g.datos.cuantos || this.bichos.size >= POBLACION.maximo) continue;
      for (let k = 0; k < 8; k++) {
        const ang = Math.random() * Math.PI * 2, r = (0.6 + Math.random()) * T;
        const px = x + Math.cos(ang) * r, py = y + Math.sin(ang) * r;
        if (!this.sala.mundo.posicionLibre(px, py, this.sala.state.agotados, this.sala.bloqueadas)) continue;
        const b = this.bichos.get(this.crear(g.datos.criatura, px, py));
        b.generador = g.id; b.ancla = { x, y, r: 5 * T };
        break;
      }
    }
  }

  // Solo cuentan los jugadores que andan afuera (adentro de una casa nadie te ataca).
  jugadoresAfuera() {
    const lista = [];
    this.sala.state.jugadores.forEach((j, sid) => {
      const p = this.sala.privado.get(sid);
      if (p && p.vida > 0 && !p.ausente && !this.sala.mundo.enInterior(j.x, j.y)) lista.push({ sid, j });
    });
    return lista;
  }

  // Donde no entran ni salen bichos peligrosos: el inicio y los sitios seguros (aldeas, puertos, runas).
  enZonaSegura(x, y) {
    const { spawn } = this.sala.mundo;
    if (Math.hypot(x - spawn.x, y - spawn.y) < POBLACION.zonaSegura * T) return true;
    return this.sala.sitios.some((s) => SITIOS[s.tipo].seguro && Math.hypot(x - s.x, y - s.y) < (s.radio + 2) * T);
  }

  // El sitio (pueblo olvidado o ruinas) en cuyo radio está (x, y), o null.
  sitioEmbrujado(x, y) {
    return this.sala.sitios.find((s) => (s.tipo === 'olvidado' || s.tipo === 'ruinas') && Math.hypot(x - s.x, y - s.y) < s.radio * T) ?? null;
  }

  // Quienes viven en los sitios (aldeanos, pescadores, ganado): aparecen en su lugar cuando alguien
  // anda cerca y no se van lejos de ahí. Si matan a uno del ganado, vuelve a los 3 minutos.
  habitantes(afuera, ahora) {
    for (const s of this.sala.sitios) {
      if (!s.habitantes?.length || !afuera.some(({ j }) => Math.hypot(j.x - s.x, j.y - s.y) < 40 * T)) continue;
      s.espera ??= {};
      const vivos = new Set();
      for (const b of this.bichos.values()) if (b.sitio === s.id) vivos.add(b.slot);
      s.habitantes.forEach((h, k) => {
        if (vivos.has(k) || ahora < (s.espera[k] ?? 0) || this.bichos.size >= POBLACION.maximo) return;
        const ang = Math.random() * Math.PI * 2, r = Math.random() * h.r * 0.6 * T;
        let x = h.x + Math.cos(ang) * r, y = h.y + Math.sin(ang) * r;
        if (!this.sala.mundo.posicionLibre(x, y, this.sala.state.agotados, this.sala.bloqueadas)) { x = h.x; y = h.y; }
        if (!this.sala.mundo.posicionLibre(x, y, this.sala.state.agotados, this.sala.bloqueadas)) return;
        const id = this.crear(h.tipo, x, y);
        const b = this.bichos.get(id);
        b.sitio = s.id; b.slot = k; b.ancla = { x: h.x, y: h.y, r: h.r * T };
      });
    }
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
    // en el Pueblo olvidado y en las ruinas, de noche, salen zombis y esqueletos; de día rondan pájaros
    const embrujado = this.sitioEmbrujado((tx + 0.5) * T, (ty + 0.5) * T);
    if (embrujado) {
      if (this.noche) return embrujado.tipo === 'ruinas' ? (r < 0.7 ? 'esqueleto' : 'zombi') : r < 0.42 ? 'zombi' : r < 0.78 ? 'esqueleto' : 'murcielago';
      return embrujado.tipo === 'olvidado' ? (r < 0.45 ? 'pajaro' : r < 0.6 ? 'gato' : null) : null;
    }
    // cada bioma tiene sus bichos
    const { mundo } = this.sala;
    const bioma = mundo.biomas ? mundo.bioma(tx, ty) : 'pradera';
    if (bioma === 'desierto' && terreno !== TERRENO.PASTO) return r < (this.noche ? 0.45 : 0.25) ? 'alacran' : r < (this.noche ? 0.6 : 0.33) ? 'alacran-mutado' : r < 0.85 ? 'lagartija' : 'pajaro';
    if (bioma === 'tundra') return r < (this.noche ? 0.4 : 0.2) ? 'lobo-blanco' : r < (this.noche ? 0.55 : 0.32) ? 'oso-polar' : r < 0.85 ? 'pinguino' : 'conejo';
    if (bioma === 'selva') return r < (this.noche ? 0.3 : 0.1) ? 'jaguar' : r < (this.noche ? 0.5 : 0.3) ? 'serpiente' : r < 0.66 ? 'mono' : r < 0.86 ? 'tucan' : 'sapo';
    if (bioma === 'encantado') return this.noche ? (r < 0.36 ? 'espectro' : r < 0.58 ? 'duende' : r < 0.78 ? 'hada' : r < 0.92 ? 'ciervo' : 'hongo')
      : (r < 0.1 ? 'duende' : r < 0.4 ? 'hada' : r < 0.74 ? 'ciervo' : r < 0.9 ? 'conejo' : 'hongo');
    if (bioma === 'montanas') {
      if (terreno === TERRENO.NIEVE) return r < (this.noche ? 0.4 : 0.2) ? 'lobo-blanco' : r < 0.6 ? 'cabra' : 'conejo';
      return r < 0.07 ? 'troll' : r < 0.3 ? (this.noche ? 'lobo' : 'aguila') : r < 0.68 ? 'cabra' : r < 0.82 ? 'lobo' : 'conejo';
    }
    if (bioma === 'muerto') return r < 0.38 ? 'zombi' : r < 0.62 ? 'esqueleto-fuego' : r < 0.88 ? 'gelatina-lava' : 'murcielago';
    if (this.noche && Math.random() < 0.3) return 'murcielago';
    if (this.noche && (terreno === TERRENO.BOSQUE || terreno === TERRENO.PASTO) && Math.random() < 0.18) return 'sapo';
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
      const id = this.crear(tipo, x, y);
      this.agregarCrias(id);
      return id;
    }
    return null;
  }

  // En las cuevas salen murciélagos y gelatinas, en la oscuridad cerca de ti.
  aparecerEnCueva(i, cerca, afuera) {
    const pos = this.sala.mundo.pisoCueva(i, cerca, 7, 14);
    if (!pos || afuera.some(({ j }) => Math.hypot(j.x - pos.x, j.y - pos.y) < 6 * T)) return null;
    const r = Math.random();
    // en las mazmorras: esqueletos, zombis, esqueletos de fuego y gólems
    if (this.sala.mundo.cueva(i).mazmorra) return this.crear(r < 0.35 ? 'esqueleto' : r < 0.65 ? 'zombi' : r < 0.8 ? 'esqueleto-fuego' : 'golem', pos.x, pos.y, i);
    return this.crear(r < 0.3 ? 'murcielago' : r < 0.55 ? 'gelatina' : r < 0.75 ? 'sapo' : 'esqueleto', pos.x, pos.y, i);
  }

  // Profundidades y Abismo: esqueletos, murciélagos y, a veces, gólems de cristal.
  aparecerEnCapa(tipo, i, cerca, afuera) {
    const pos = this.sala.mundo.pisoCapa(tipo, i, cerca, 7, 14);
    if (!pos || afuera.some(({ j }) => Math.hypot(j.x - pos.x, j.y - pos.y) < 6 * T)) return null;
    const r = Math.random();
    const bicho = r < CAPAS[tipo].golem ? 'golem' : r < CAPAS[tipo].golem + 0.35 ? 'esqueleto' : r < CAPAS[tipo].golem + 0.55 ? 'sapo' : 'murcielago';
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
    if (def.teletransporte && ahora >= (b.proximoSalto ??= ahora + def.teletransporte.cada)) this.saltar(b, def, ahora);
    if (!b.llamoAyuda && b.vida < def.vida / 2 && def.invoca) {   // a media vida llama ayuda
      b.llamoAyuda = true;
      for (let k = 0; k < def.invoca.n; k++) {
        for (let n = 0; n < 8; n++) {
          const ang = Math.random() * Math.PI * 2, r = (1.5 + Math.random() * 1.5) * T;
          const x = b.x + Math.cos(ang) * r, y = b.y + Math.sin(ang) * r;
          if (!this.sala.mundo.posicionLibre(x, y, this.sala.state.agotados, this.sala.bloqueadas)) continue;
          const nuevo = this.bichos.get(this.crear(def.invoca.tipo, x, y));
          nuevo.invocado = true; nuevo.ancla = b.ancla; nuevo.enojada = ahora + 20000; nuevo.objetivo = b.objetivo;
          break;
        }
      }
      this.sala.broadcast('invoca', { id: b.id });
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

  // El mago desaparece y sale cerca de quien lo ataca (a media distancia).
  saltar(b, def, ahora) {
    b.proximoSalto = ahora + def.teletransporte.cada * (0.8 + Math.random() * 0.4);
    const obj = b.objetivo && this.sala.state.jugadores.get(b.objetivo);
    if (!obj) return;
    for (let n = 0; n < 10; n++) {
      const ang = Math.random() * Math.PI * 2, r = (3 + Math.random() * 2.5) * T;
      const x = obj.x + Math.cos(ang) * r, y = obj.y + Math.sin(ang) * r;
      if (!this.sala.mundo.posicionLibre(x, y, this.sala.state.agotados, this.sala.bloqueadas)) continue;
      if (b.ancla && Math.hypot(x - b.ancla.x, y - b.ancla.y) > 12 * T) continue;   // no se aleja de su torre
      this.sala.broadcast('salto', { id: b.id, x0: b.x, y0: b.y, x, y });
      b.x = x; b.y = y; b.s.x = Math.round(x); b.s.y = Math.round(y); b.destino = null;
      return;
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
    this.habitantes(afuera, Date.now());
    this.generadores(afuera, Date.now());
    const tope = this.noche ? POBLACION.noche : POBLACION.dia;
    const radio = POBLACION.radio * T;
    for (const { j } of afuera) {
      if (this.bichos.size >= POBLACION.maximo) break;
      const cv = this.sala.mundo.enCueva(j.x, j.y), zm = !cv && this.sala.mundo.enMar(j.x, j.y);
      const zp = !cv && !zm && this.sala.mundo.enProfundo(j.x, j.y), za = !cv && !zm && !zp && this.sala.mundo.enAbismo(j.x, j.y);
      let n = 0, tiburones = 0;
      for (const b of this.bichos.values()) {
        if (Math.hypot(j.x - b.x, j.y - b.y) >= radio || b.cria || b.sitio || b.generador) continue;
        n++;
        if (b.tipo === 'tiburon') tiburones++;
      }
      if (cv) { if (n < (this.sala.mundo.cueva(cv.i).mazmorra ? MAZMORRA.bichos : POBLACION.cueva)) this.aparecerEnCueva(cv.i, j, afuera); }
      else if (zp || za) { if (n < POBLACION.cueva) this.aparecerEnCapa(zp ? 'profundo' : 'abismo', (zp || za).i, j, afuera); }
      else if (zm) { if (n < POBLACION.fondo) this.aparecerEnFondo(zm.i, j, afuera); }
      else if (j.barca) { if (tiburones < POBLACION.tiburones) this.aparecerTiburon(j, afuera); }
      else if (n < tope) this.intentarAparecer(j, afuera);
    }
  }

  tick(seg, ahora) {
    if (ahora >= this.proximaRevision) { this.proximaRevision = ahora + 1500; this.revisarPoblacion(); }
    this.quemar(ahora);
    const afuera = this.jugadoresAfuera();
    const presas = afuera.filter(({ sid }) => !this.sala.privado.get(sid)?.creativo);   // en creativo nadie te persigue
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
      if (b.cria && ahora >= b.creceAdulto) this.crecer(b);
      if (ahora < b.aturdida) continue;   // aturdida por el golpe fuerte del combo
      if (def.jefe) this.jefe(b, def, ahora);
      let dx = 0, dy = 0, vel = def.velocidad;
      // los perros le gruñen (y muerden) a quien mató mascotas
      if (b.tipo === 'perro' && !b.cria && b.protege <= ahora) {
        const g = afuera.find((o) => this.sala.privado.get(o.sid)?.miedo?.perro > ahora && Math.hypot(o.j.x - b.x, o.j.y - b.y) < def.vision && !this.enZonaSegura(o.j.x, o.j.y));
        if (g) { b.protege = ahora + 1500; b.objetivo = g.sid; }
      }
      const agresiva = this.agresiva(b);
      const temido = agresiva ? null : this.temidoPor(b, afuera, ahora);
      this.ponerAnimo(b, b.llora > ahora ? 1 : b.protege > ahora ? 3 : temido || b.asustada > ahora ? 2 : 0);
      const madre = b.cria && b.madre ? this.bichos.get(b.madre) : null;
      // a quién puede alcanzar: los tiburones solo a quien va en barca; los de tierra, a quien no
      let presaJ = null, dPresaJ = Infinity;
      for (const o of presas) {
        if (!!o.j.barca !== !!def.acuatico) continue;
        const d = Math.hypot(o.j.x - b.x, o.j.y - b.y);
        if (d < dPresaJ) { dPresaJ = d; presaJ = o; }
      }
      if (b.llora > ahora) {   // se queda llorando junto a quien murió
        const d = Math.hypot(b.lloraEn.x - b.x, b.lloraEn.y - b.y);
        if (d < 0.7 * T) continue;
        dx = b.lloraEn.x - b.x; dy = b.lloraEn.y - b.y; vel *= 0.7; b.destino = null;
      } else if (temido) {   // huye de quien le tiene miedo, desde más lejos y más rápido
        dx = b.x - temido.j.x; dy = b.y - temido.j.y; vel *= 1.3; b.destino = null;
      } else if ((def.huye || b.asustada > ahora) && dCerca < 4.5 * T) {
        dx = b.x - cerca.j.x; dy = b.y - cerca.j.y; vel *= 1.25; b.destino = null;
      } else if (madre && !agresiva) {   // la cría sigue a su mamá
        const dm = Math.hypot(madre.x - b.x, madre.y - b.y);
        if (dm > 1.6 * T) { dx = madre.x - b.x; dy = madre.y - b.y; vel = Math.max(def.velocidad, CRIATURAS[madre.tipo].velocidad) * 1.1; b.destino = null; }
      } else if (def.sigue && !b.cria && dCerca < 7 * T && dCerca > 2.2 * T) {   // el perrito se te acerca
        dx = cerca.j.x - b.x; dy = cerca.j.y - b.y; vel *= 0.9; b.destino = null;
      } else if (def.caza && !b.cria && !(agresiva && presaJ && dPresaJ < (def.vision ?? 150)) && this.cazar(b, def, ahora, seg)) {
        continue;
      } else if (agresiva && def.escupe) {
        // el sapo se queda a distancia y escupe ácido
        const obj = presaJ && dPresaJ < def.vision && !this.enZonaSegura(presaJ.j.x, presaJ.j.y) ? presaJ : null;
        b.objetivo = obj?.sid ?? null;
        if (obj) {
          const d = dPresaJ;
          b.s.dir = obj.j.x >= b.x ? 1 : -1;
          if (d <= def.alcance + RADIO_JUGADOR && ahora >= b.proximoAtaque) {   // si te le pegas, muerde
            b.proximoAtaque = ahora + def.espera;
            this.sala.herirJugador(obj.sid, def.dano, b.id);
          }
          if (ahora >= (b.proximoEscupe ?? 0) && d > def.alcance + RADIO_JUGADOR) this.escupir(b, def.escupe, def.charco, obj, ahora, 'proximoEscupe');
          const [cerca1, lejos1] = def.distancia;
          if (d < cerca1) { dx = b.x - obj.j.x; dy = b.y - obj.j.y; vel *= 0.9; b.destino = null; }
          else if (d > lejos1) { dx = obj.j.x - b.x; dy = obj.j.y - b.y; b.destino = null; }
          else continue;   // a buena distancia: se queda quieto
        }
      } else if (agresiva) {
        // sigue a quien la hizo enojar o al más cercano que vea; en la zona segura nadie te ataca
        const vision = def.vision ?? 150;
        let obj = b.objetivo ? presas.find((o) => o.sid === b.objetivo) : null;
        if (obj && (!!obj.j.barca !== !!def.acuatico || Math.hypot(obj.j.x - b.x, obj.j.y - b.y) > vision * 2 || this.enZonaSegura(obj.j.x, obj.j.y))) obj = null;
        if (!obj && presaJ && dPresaJ < vision && !this.enZonaSegura(presaJ.j.x, presaJ.j.y)) obj = presaJ;
        b.objetivo = obj?.sid ?? null;
        if (obj) {
          const d = Math.hypot(obj.j.x - b.x, obj.j.y - b.y);
          if (!b.lanzada) b.s.dir = obj.j.x >= b.x ? 1 : -1;
          // los jefes que lanzan cosas (fuego, magia, balas…) lo hacen cuando no estás pegado
          if (def.lanza && !b.lanzada && d > def.alcance + RADIO_JUGADOR + 30 && d < 380 && ahora >= (b.proximoLanza ??= ahora + 1500)) this.escupir(b, def.lanza, def.lanza.charco, obj, ahora, 'proximoLanza');
          if (def.pisoton && this.pisotear(b, def, d, ahora)) continue;
          if (def.embestida) {
            const e = this.embestir(b, def, obj, d, ahora);
            if (e === 'quieta') continue;
            if (e) { dx = e.dx; dy = e.dy; vel = def.embestida.vel; }
          }
          if (!dx && !dy) {   // (si va lanzada, sigue derecho)
            if (d <= def.alcance + RADIO_JUGADOR) {
              if (ahora >= b.proximoAtaque) {
                b.proximoAtaque = ahora + def.espera;
                if (this.sala.herirJugador(obj.sid, def.dano, b.id) && def.veneno) this.sala.envenenar(obj.sid, def.veneno);
              }
              continue;
            }
            dx = obj.j.x - b.x; dy = obj.j.y - b.y;
          }
          b.destino = null;
        } else { b.carga = null; b.lanzada = null; }
      }
      if (!dx && !dy) {   // pasear
        if (ahora < b.quieta) continue;
        if (!b.destino) {
          const ang = Math.random() * Math.PI * 2, r = (madre ? 0.3 + Math.random() * 0.8 : 1 + Math.random() * 3) * T;
          b.destino = b.ancla   // los de un sitio pasean alrededor de su lugar (el corral, la plaza)
            ? { x: b.ancla.x + Math.cos(ang) * Math.random() * b.ancla.r, y: b.ancla.y + Math.sin(ang) * Math.random() * b.ancla.r }
            : { x: b.x + Math.cos(ang) * r, y: b.y + Math.sin(ang) * r };
        }
        dx = b.destino.x - b.x; dy = b.destino.y - b.y;
        vel *= 0.55;
        if (Math.hypot(dx, dy) < 4) { b.destino = null; b.quieta = ahora + 1000 + Math.random() * 3500; continue; }
      }
      const largo = Math.hypot(dx, dy) || 1, paso = vel * seg;
      const [nx, ny] = mundo.mover(b.x, b.y, (dx / largo) * paso, (dy / largo) * paso, state.agotados, bloqueadas, !!def.acuatico);
      const atorada = (nx === b.x && ny === b.y) || this.sala.mundo.enInterior(nx, ny) || (agresiva && !def.huye && this.enZonaSegura(nx, ny));
      if (atorada) { b.destino = null; b.quieta = ahora + 600; b.lanzada = null; continue; }
      if (b.lanzada && !b.lanzada.pego) {   // lanzado: al que alcance en el camino le pega (una vez)
        for (const o of afuera) {
          if (o.j.barca || Math.hypot(o.j.x - nx, o.j.y - ny) > def.alcance + RADIO_JUGADOR) continue;
          b.lanzada.pego = true;
          this.sala.herirJugador(o.sid, def.embestida.dano, b.id);
          break;
        }
      }
      b.x = nx; b.y = ny;
      if (Math.abs(dx) > 1) b.s.dir = dx > 0 ? 1 : -1;
      const rx = Math.round(nx), ry = Math.round(ny);
      if (b.s.x !== rx) b.s.x = rx;
      if (b.s.y !== ry) b.s.y = ry;
    }
  }

  // Embestida: cuando estás a media distancia se queda quieta temblando (aviso) y luego se lanza
  // en línea recta hacia donde estabas. Devuelve 'quieta', la dirección del lanzamiento o null.
  embestir(b, def, obj, d, ahora) {
    const e = def.embestida;
    if (b.lanzada) {
      if (ahora < b.lanzada.hasta) return { dx: b.lanzada.dx, dy: b.lanzada.dy };
      b.lanzada = null;
      b.proximoAtaque = ahora + 500;
      return null;
    }
    if (b.carga) {
      if (ahora < b.carga.hasta) return 'quieta';
      const L = Math.hypot(b.carga.x - b.x, b.carga.y - b.y) || 1;
      b.lanzada = { dx: (b.carga.x - b.x) / L, dy: (b.carga.y - b.y) / L, hasta: ahora + (e.distancia + 40) / e.vel * 1000, pego: false };
      b.carga = null;
      return { dx: b.lanzada.dx, dy: b.lanzada.dy };
    }
    if (d > def.alcance + RADIO_JUGADOR + 24 && d < e.distancia && ahora >= (b.proximaEmbestida ?? 0)) {
      b.carga = { hasta: ahora + e.carga, x: obj.j.x, y: obj.j.y };
      b.proximaEmbestida = ahora + e.cada;
      this.sala.broadcast('carga', { id: b.id, en: e.carga });
      return 'quieta';
    }
    return null;
  }

  // Pisotón del gólem: círculo rojo de aviso a su alrededor y, al llenarse, golpe en área.
  pisotear(b, def, d, ahora) {
    const p = def.pisoton;
    if (b.pisando) return ahora < b.pisando;   // mientras se prepara no se mueve
    if (d > p.radio + RADIO_JUGADOR || ahora < (b.proximoPisoton ?? ahora + 1200)) {
      b.proximoPisoton ??= ahora + 1200;
      return false;
    }
    b.proximoPisoton = ahora + p.cada;
    b.pisando = ahora + p.aviso;
    const x = b.x, y = b.y;
    this.sala.broadcast('golpeJefe', { id: b.id, x, y, r: p.radio, en: p.aviso });
    this.sala.clock.setTimeout(() => {
      b.pisando = 0;
      if (!this.bichos.has(b.id)) return;
      this.sala.state.jugadores.forEach((o, sid) => {
        if (!o.barca && Math.hypot(o.x - x, o.y - y) <= p.radio + RADIO_JUGADOR) this.sala.herirJugador(sid, p.dano, b.id);
      });
    }, p.aviso);
    return true;
  }

  // Escupe ácido hacia donde estás ahora: si te mueves (o haces dash) lo esquivas.
  // Al caer, quien esté ahí recibe el daño y queda un charco que quema un rato.
  // Lo mismo sirve para flechas, bolas de nieve, fuego, magia, arena y balas (e.proyectil); solo el
  // ácido y el fuego dejan charco.
  escupir(b, e, charco, obj, ahora, cuando) {
    b[cuando] = ahora + e.cada + Math.random() * 600;
    const x0 = b.x, y0 = b.y - Math.min(60, (CRIATURAS[b.tipo].alto ?? 40) * 0.45), x1 = obj.j.x, y1 = obj.j.y;
    const t = Math.round((Math.hypot(x1 - x0, y1 - y0) / e.vel) * 1000);
    this.sala.broadcast('acido', { id: b.id, x0, y0, x1, y1, t, p: e.proyectil ?? 'acido', r: e.radio, c: charco ? { r: charco.radio, d: charco.dura } : null });
    this.sala.clock.setTimeout(() => {
      this.sala.state.jugadores.forEach((o, sid) => {
        if (!o.barca && Math.hypot(o.x - x1, o.y - y1) <= e.radio + RADIO_JUGADOR) this.sala.herirJugador(sid, e.dano, null);
      });
      if (charco) this.charcos.push({ x: x1, y: y1, hasta: Date.now() + charco.dura, proximo: Date.now() + charco.cada, def: charco });
    }, t);
  }

  // Los charcos de ácido queman a quien esté parado encima.
  quemar(ahora) {
    if (!this.charcos.length) return;
    this.charcos = this.charcos.filter((c) => c.hasta > ahora);
    for (const c of this.charcos) {
      if (ahora < c.proximo) continue;
      c.proximo = ahora + c.def.cada;
      this.sala.state.jugadores.forEach((o, sid) => {
        if (!o.barca && Math.hypot(o.x - c.x, o.y - c.y) <= c.def.radio + RADIO_JUGADOR * 0.5) this.sala.herirJugador(sid, c.def.dano, null);
      });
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

  // Devuelve true si la criatura murió. golpe: { x, y, fuerte } de dónde vino (el fuerte empuja).
  danar(id, dano, sid, golpe = null) {
    const b = this.bichos.get(id);
    if (!b) return false;
    const def = CRIATURAS[b.tipo], ahora = Date.now();
    if (def.aldeano) return false;   // los aldeanos no pelean
    // con escudo: si le pegas de frente, para parte del golpe
    if (def.escudo && golpe && Math.sign(golpe.x - b.x) === b.s.dir && !golpe.fuerte) {
      dano = Math.max(1, Math.round(dano * (1 - def.escudo)));
      this.sala.broadcast('bloqueo', { id });
    }
    b.vida -= dano;
    b.s.vida = Math.max(0, b.vida);
    if (golpe?.fuerte && b.vida > 0) this.empujar(b, golpe.x, golpe.y);
    if (b.cria || def.manso) { b.asustada = ahora + 8000; this.alertarFamilia(b, sid, ahora); }
    else if (!def.huye) { b.enojada = ahora + 20000; b.objetivo = sid; }
    else this.alertarFamilia(b, sid, ahora);
    this.sala.broadcast('herida', { id, dano, vida: Math.max(0, b.vida), max: b.max, fuerte: !!golpe?.fuerte });
    if (b.vida > 0) return false;
    if (def.jefe && !b.generador) {   // el de un generador no cuenta
      if (b.tipo === 'rey-cristal') this.sala.alDerrotarJefe(b);   // misión principal
      else this.sala.alVencerJefe(b, sid);
    }
    // una cría da poquito
    const suelta = b.cria ? def.suelta.slice(0, 1).map(([item]) => [item, 0, 1]) : def.suelta;
    for (const [item, min, max] of suelta) {
      const n = azar(min, max);
      for (let i = 0; i < n; i++) this.sala.soltarCerca(item, b.x, b.y);
    }
    this.alMorir(b, sid, ahora);
    this.quitar(id);
    return true;
  }
}
