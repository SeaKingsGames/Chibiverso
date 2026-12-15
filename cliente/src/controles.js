// Teclado en PC y joystick + botón en celular. Devuelve un vector de -1 a 1.
export function crearControles({ alAccion, alNumero, alDash }) {
  const teclas = new Set();
  let presionada = false;   // el botón de acción sigue apretado (para seguir pegando)
  const vector = { x: 0, y: 0 };
  const tactil = { x: 0, y: 0, activo: false };

  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    const k = e.key.toLowerCase();
    teclas.add(k);
    if ((k === ' ' || k === 'e') && !e.repeat) { e.preventDefault(); presionada = true; alAccion(); }
    if (k === 'shift' && !e.repeat) alDash();
    if (/^[0-9]$/.test(k) && !e.repeat) alNumero(k === '0' ? 9 : Number(k) - 1);
    if (k.startsWith('arrow') || k === ' ') e.preventDefault();
  });
  addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    teclas.delete(k);
    if (k === ' ' || k === 'e') presionada = false;
  });
  addEventListener('blur', () => { teclas.clear(); presionada = false; });

  const esTactil = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  if (esTactil) {
    document.getElementById('tactil').hidden = false;
    const base = document.getElementById('joystick');
    const palanca = base.querySelector('.palanca');
    let id = null;
    const mover = (e) => {
      const r = base.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const max = r.width / 2 - 14;
      const d = Math.hypot(dx, dy);
      if (d > max) { dx = dx / d * max; dy = dy / d * max; }
      palanca.style.transform = `translate(${dx}px, ${dy}px)`;
      const fuerza = Math.min(1, d / max);
      tactil.x = d > 6 ? (dx / (Math.hypot(dx, dy) || 1)) * fuerza : 0;
      tactil.y = d > 6 ? (dy / (Math.hypot(dx, dy) || 1)) * fuerza : 0;
    };
    base.addEventListener('pointerdown', (e) => { id = e.pointerId; base.setPointerCapture(id); tactil.activo = true; mover(e); });
    base.addEventListener('pointermove', (e) => { if (e.pointerId === id) mover(e); });
    const soltar = (e) => { if (e.pointerId !== id) return; id = null; tactil.activo = false; tactil.x = tactil.y = 0; palanca.style.transform = ''; };
    base.addEventListener('pointerup', soltar);
    base.addEventListener('pointercancel', soltar);
    const boton = document.getElementById('accion');
    boton.addEventListener('pointerdown', (e) => { e.preventDefault(); presionada = true; alAccion(); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) boton.addEventListener(ev, () => { presionada = false; });
    document.getElementById('dash').addEventListener('pointerdown', (e) => { e.preventDefault(); alDash(); });
  }

  return {
    esTactil,
    get presionada() { return presionada; },
    // el botón de dash se apaga mientras recarga
    dashListo(listo) { const b = document.getElementById('dash'); if (b.classList.contains('recargando') === listo) b.classList.toggle('recargando', !listo); },
    leer() {
      if (tactil.activo) { vector.x = tactil.x; vector.y = tactil.y; return vector; }
      let x = 0, y = 0;
      if (teclas.has('a') || teclas.has('arrowleft')) x -= 1;
      if (teclas.has('d') || teclas.has('arrowright')) x += 1;
      if (teclas.has('w') || teclas.has('arrowup')) y -= 1;
      if (teclas.has('s') || teclas.has('arrowdown')) y += 1;
      const d = Math.hypot(x, y) || 1;
      vector.x = x / d; vector.y = y / d;
      return vector;
    },
    etiquetaAccion(texto) {
      const b = document.getElementById('accion');
      if (b.textContent !== texto) b.textContent = texto;
      b.classList.toggle('apagado', !texto);
    },
  };
}
