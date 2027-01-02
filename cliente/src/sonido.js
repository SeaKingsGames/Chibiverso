// Sonidos y música hechos en el navegador con Web Audio. Unos pocos efectos son
// grabaciones cortas (public/sonidos, del repo Marionetas); si no han cargado, suena
// la versión sintetizada. La música cambia de día, de noche y en las cuevas.
// Se pueden apagar efectos y música por separado.
import { opciones } from './opciones.js';

const MUESTRAS = ['punch', 'hueso', 'caida', 'cuervo', 'boom', 'tension', 'grillos'];
const volE = () => (opciones.volEfectos ?? 100) / 100, volM = () => (opciones.volMusica ?? 100) / 100;

export function crearSonido() {
  let ctx = null, sfx = null, mus = null, ruidoBuf = null;
  let efectosOn = localStorage.getItem('chibi-sfx') !== '0';
  let musicaOn = localStorage.getItem('chibi-musica') !== '0';
  let modo = 'dia', proximo = 0, paso = 0, nota = 2, dron = null;
  const buffers = {};
  let grillos = null;   // { fuente, ganancia } mientras suenan

  function iniciar() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const maestro = ctx.createGain(); maestro.gain.value = 0.9; maestro.connect(ctx.destination);
    sfx = ctx.createGain(); sfx.gain.value = efectosOn ? 0.5 * volE() : 0; sfx.connect(maestro);
    mus = ctx.createGain(); mus.gain.value = musicaOn ? 0.15 * volM() : 0; mus.connect(maestro);
    ruidoBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = ruidoBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    proximo = ctx.currentTime + 0.2;
    setInterval(programar, 30);
    for (const n of MUESTRAS) {
      fetch(`/sonidos/${n}.mp3`).then((r) => r.arrayBuffer())
        .then((datos) => ctx.decodeAudioData(datos, (buf) => { buffers[n] = buf; }, () => {}))
        .catch(() => {});
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) ctx.suspend(); else ctx.resume(); });
  }

  // ---------- piezas ----------
  function tono({ f, f2 = f, dur = 0.1, tipo = 'sine', vol = 0.3, ataque = 0.005, en = 0, destino = sfx, filtro = 0 }) {
    const t = ctx.currentTime + en;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(f, t);
    if (f2 !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let salida = g;
    if (filtro) { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = filtro; g.connect(b); salida = b; }
    o.connect(g); salida.connect(destino);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function ruido({ dur = 0.1, tipo = 'bandpass', f = 1000, f2 = f, q = 1, vol = 0.3, en = 0 }) {
    const t = ctx.currentTime + en;
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = ruidoBuf;
    b.type = tipo; b.Q.value = q;
    b.frequency.setValueAtTime(f, t);
    if (f2 !== f) b.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(b); b.connect(g); g.connect(sfx);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  // Toca una grabación; devuelve false si aún no carga (para usar la sintetizada).
  function muestra(nombre, { vol = 1, vel = 1, en = 0 } = {}) {
    const buf = buffers[nombre];
    if (!buf) return false;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buf; s.playbackRate.value = vel; g.gain.value = vol;
    s.connect(g); g.connect(sfx);
    s.start(ctx.currentTime + en);
    return true;
  }
  const varia = () => 0.9 + Math.random() * 0.2;
  const arpegio = (fs, sep = 0.07, tipo = 'triangle', vol = 0.22) => fs.forEach((f, i) => tono({ f, dur: 0.16, tipo, vol, en: i * sep }));

  const EFECTOS = {
    madera: () => { tono({ f: 190, f2: 120, dur: 0.1, tipo: 'triangle', vol: 0.5 }); ruido({ dur: 0.07, f: 900, q: 1.5, vol: 0.3 }); },
    piedra: () => { tono({ f: 520, f2: 380, dur: 0.06, tipo: 'square', vol: 0.12 }); ruido({ dur: 0.09, tipo: 'highpass', f: 2200, vol: 0.3 }); },
    golpe: () => { tono({ f: 160, f2: 90, dur: 0.08, tipo: 'triangle', vol: 0.4 }); ruido({ dur: 0.05, f: 700, vol: 0.25 }); },
    excavar: () => { ruido({ dur: 0.14, tipo: 'lowpass', f: 700, f2: 300, vol: 0.45 }); tono({ f: 95, f2: 60, dur: 0.1, vol: 0.3 }); },
    recoger: () => { tono({ f: 660, f2: 990, dur: 0.08, vol: 0.18 }); tono({ f: 990, f2: 1320, dur: 0.08, vol: 0.14, en: 0.06 }); },
    beber: () => [0, 0.08, 0.16].forEach((en) => tono({ f: 300, f2: 620, dur: 0.06, vol: 0.2, en })),
    comer: () => [0, 0.09].forEach((en) => ruido({ dur: 0.05, f: 1600, q: 2, vol: 0.3, en })),
    craftear: () => arpegio([523, 659, 784]),
    colocar: () => { tono({ f: 210, f2: 140, dur: 0.14, tipo: 'triangle', vol: 0.4 }); ruido({ dur: 0.1, tipo: 'lowpass', f: 600, vol: 0.3 }); },
    ataque: () => ruido({ dur: 0.13, f: 700, f2: 2600, q: 2, vol: 0.28 }),
    impacto: () => { if (!muestra('punch', { vol: 0.55, vel: varia() })) { tono({ f: 230, f2: 90, dur: 0.1, tipo: 'square', vol: 0.12, filtro: 1400 }); ruido({ dur: 0.05, f: 1200, vol: 0.2 }); } },
    dolor: () => tono({ f: 320, f2: 150, dur: 0.2, tipo: 'sawtooth', vol: 0.15, filtro: 1200 }),
    abrir: () => tono({ f: 330, f2: 460, dur: 0.12, tipo: 'triangle', vol: 0.25 }),
    puerta: () => { tono({ f: 260, dur: 0.07, tipo: 'triangle', vol: 0.25 }); tono({ f: 200, dur: 0.08, tipo: 'triangle', vol: 0.25, en: 0.08 }); },
    lanzar: () => { ruido({ dur: 0.18, f: 900, f2: 2400, q: 2, vol: 0.2 }); ruido({ dur: 0.2, tipo: 'lowpass', f: 900, vol: 0.25, en: 0.3 }); },
    pica: () => { tono({ f: 880, dur: 0.06, vol: 0.22 }); tono({ f: 1175, dur: 0.07, vol: 0.22, en: 0.09 }); },
    atrapado: () => arpegio([523, 659, 784, 1047], 0.07, 'square', 0.1),
    tijeras: () => [0, 0.11].forEach((en) => ruido({ dur: 0.04, tipo: 'highpass', f: 4200, vol: 0.35, en })),
    cosechar: () => { ruido({ dur: 0.1, f: 2600, q: 1.5, vol: 0.25 }); tono({ f: 700, f2: 900, dur: 0.08, vol: 0.12 }); },
    tesoro: () => arpegio([659, 784, 988, 1319], 0.08, 'triangle', 0.2),
    desmayo: () => tono({ f: 420, f2: 100, dur: 0.7, tipo: 'triangle', vol: 0.3 }),
    retumbo: () => { tono({ f: 90, f2: 38, dur: 0.5, tipo: 'sawtooth', vol: 0.3, filtro: 500 }); ruido({ dur: 0.45, tipo: 'lowpass', f: 420, vol: 0.55 }); },
    invocar: () => { muestra('boom', { vol: 0.8 }); arpegio([392, 370, 349, 311, 262], 0.14, 'sawtooth', 0.12); },
    victoria: () => arpegio([523, 659, 784, 1047, 1319], 0.1, 'triangle', 0.22),
    // combate y suspenso
    dash: () => { ruido({ dur: 0.18, f: 400, f2: 2400, q: 0.8, vol: 0.32 }); tono({ f: 180, f2: 90, dur: 0.12, vol: 0.12 }); },
    fuerte: () => { muestra('hueso', { vol: 0.6, vel: varia() }); muestra('punch', { vol: 0.5, vel: 0.8 }); tono({ f: 140, f2: 55, dur: 0.18, tipo: 'square', vol: 0.14, filtro: 900 }); },
    escupe: () => { ruido({ dur: 0.16, f: 600, f2: 1800, q: 2, vol: 0.3 }); tono({ f: 240, f2: 420, dur: 0.08, vol: 0.12 }); },
    acido: () => { ruido({ dur: 0.5, tipo: 'highpass', f: 3000, f2: 6000, vol: 0.18 }); tono({ f: 180, f2: 90, dur: 0.12, vol: 0.18 }); },
    caida: () => { if (!muestra('caida', { vol: 0.5, vel: varia() })) tono({ f: 120, f2: 60, dur: 0.12, vol: 0.3 }); },
    cuervo: () => muestra('cuervo', { vol: 0.28, vel: varia() }),
    tension: () => { if (!muestra('tension', { vol: 0.5 })) tono({ f: 110, f2: 104, dur: 1.2, tipo: 'sawtooth', vol: 0.12, filtro: 600 }); },
    esquivo: () => tono({ f: 900, f2: 1400, dur: 0.09, tipo: 'triangle', vol: 0.12 }),
    latido: () => { tono({ f: 62, f2: 45, dur: 0.14, vol: 0.55, filtro: 220 }); tono({ f: 58, f2: 42, dur: 0.16, vol: 0.4, en: 0.22, filtro: 200 }); },
    gemido: () => [0, 0.32, 0.7].forEach((en, i) => tono({ f: 1250 - i * 90, f2: 760 - i * 60, dur: 0.24, tipo: 'triangle', vol: 0.09, en })),
    grunido: () => { tono({ f: 88, f2: 72, dur: 0.6, tipo: 'sawtooth', vol: 0.16, filtro: 420 }); ruido({ dur: 0.55, tipo: 'lowpass', f: 300, vol: 0.18 }); },
    ulular: () => [0, 0.5, 0.75].forEach((en) => tono({ f: 410, f2: 360, dur: 0.32, vol: 0.07, en, ataque: 0.06 })),
    aullido: () => { tono({ f: 330, f2: 620, dur: 0.7, tipo: 'triangle', vol: 0.06, ataque: 0.25 }); tono({ f: 620, f2: 410, dur: 1.1, tipo: 'triangle', vol: 0.06, en: 0.65, ataque: 0.1 }); },
    crujido: () => [0, 0.13, 0.3, 0.38].forEach((en) => ruido({ dur: 0.07, tipo: 'highpass', f: 1800 + Math.random() * 1500, vol: 0.12, en })),
    goteo: () => { tono({ f: 1500, f2: 700, dur: 0.06, vol: 0.12 }); tono({ f: 1300, f2: 600, dur: 0.05, vol: 0.06, en: 0.5 }); },
    susurro: () => ruido({ dur: 1.6, f: 500, f2: 900, q: 3, vol: 0.09 }),
    plantar: () => { ruido({ dur: 0.08, tipo: 'lowpass', f: 500, vol: 0.35 }); tono({ f: 500, f2: 720, dur: 0.1, vol: 0.12, en: 0.05 }); },
  };

  // ---------- música ----------
  // Pentatónica que camina al azar sobre acordes; más lenta y menor de noche;
  // en las cuevas, un zumbido grave con gotas sueltas.
  const ESTILOS = {
    dia:   { raiz: 60, escala: [0, 2, 4, 7, 9], tempo: 100, acordes: [0, 7, 9, 5], prob: 0.55 },
    noche: { raiz: 57, escala: [0, 3, 5, 7, 10], tempo: 72, acordes: [0, 5, 3, 7], prob: 0.4 },
    cueva: { raiz: 45, escala: [0, 3, 5, 7, 10], tempo: 56, acordes: [0, 0, 5, 3], prob: 0.18 },
    mar:   { raiz: 62, escala: [0, 2, 4, 6, 9], tempo: 64, acordes: [0, 5, 2, 7], prob: 0.35 },
  };
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  function programar() {
    if (!ctx || ctx.state !== 'running') return;
    while (proximo < ctx.currentTime + 0.12) {
      const e = ESTILOS[modo];
      const t = proximo - ctx.currentTime;
      const acorde = e.acordes[Math.floor(paso / 8) % e.acordes.length];
      if (paso % 8 === 0) tono({ f: hz(e.raiz - 12 + acorde), dur: (60 / e.tempo) * 3.6, tipo: 'sine', vol: 0.5, ataque: 0.05, en: t, destino: mus });
      if (paso % 8 === 4 && modo !== 'cueva') tono({ f: hz(e.raiz - 12 + acorde + 7), dur: (60 / e.tempo) * 1.6, tipo: 'sine', vol: 0.3, ataque: 0.05, en: t, destino: mus });
      if (Math.random() < e.prob) {
        nota = Math.max(0, Math.min(9, nota + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]));
        const grado = e.escala[nota % 5] + 12 * Math.floor(nota / 5);
        tono({ f: hz(e.raiz + grado + (modo === 'cueva' ? 24 : 0)), dur: modo === 'cueva' ? 1.4 : (60 / e.tempo) * 0.9, tipo: 'triangle', vol: modo === 'cueva' ? 0.25 : 0.4, ataque: 0.01, en: t, destino: mus, filtro: 2400 });
      }
      paso++;
      proximo += 60 / e.tempo / 2;
    }
  }
  function ponerDron(si) {
    if (si && !dron) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = hz(33);
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.35, ctx.currentTime + 2);
      o.connect(g); g.connect(mus); o.start();
      dron = { o, g };
    } else if (!si && dron) {
      const { o, g } = dron;
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1);
      o.stop(ctx.currentTime + 1.1);
      dron = null;
    }
  }

  return {
    iniciar,
    efecto(nombre) { if (ctx && efectosOn) EFECTOS[nombre]?.(); },
    // grillos de fondo (de noche, afuera); entran y salen suave
    grillos(prender) {
      if (!ctx || !!grillos === prender) return;
      const t = ctx.currentTime;
      if (prender) {
        if (!buffers.grillos) return;
        const fuente = ctx.createBufferSource(), ganancia = ctx.createGain();
        fuente.buffer = buffers.grillos; fuente.loop = true;
        ganancia.gain.setValueAtTime(0.0001, t);
        ganancia.gain.exponentialRampToValueAtTime(0.22, t + 3);
        fuente.connect(ganancia); ganancia.connect(sfx);
        fuente.start(t, Math.random() * 8);
        grillos = { fuente, ganancia };
      } else {
        const g = grillos; grillos = null;
        g.ganancia.gain.setValueAtTime(g.ganancia.gain.value, t);
        g.ganancia.gain.exponentialRampToValueAtTime(0.0001, t + 2);
        g.fuente.stop(t + 2.1);
      }
    },
    modo(m) {
      if (!ctx || m === modo) return;
      modo = m;
      ponerDron(m === 'cueva');
    },
    // volumen de efectos y de música (Opciones)
    volumen() {
      if (sfx) sfx.gain.value = efectosOn ? 0.5 * volE() : 0;
      if (mus) mus.gain.setTargetAtTime(musicaOn ? 0.15 * volM() : 0, ctx.currentTime, 0.1);
    },
    get efectos() { return efectosOn; },
    get musica() { return musicaOn; },
    alternarEfectos() {
      efectosOn = !efectosOn;
      localStorage.setItem('chibi-sfx', efectosOn ? '1' : '0');
      if (sfx) sfx.gain.value = efectosOn ? 0.5 * volE() : 0;
      return efectosOn;
    },
    alternarMusica() {
      musicaOn = !musicaOn;
      localStorage.setItem('chibi-musica', musicaOn ? '1' : '0');
      if (mus) mus.gain.setTargetAtTime(musicaOn ? 0.15 * volM() : 0, ctx.currentTime, 0.2);
      return musicaOn;
    },
  };
}
