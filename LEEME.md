# Chibiverso

Juego multijugador 2D top-down de mundo abierto y supervivencia, con personajes chibi.
Se juega en el navegador (PC y celular).

**Versión 0.1:** una isla generada con semilla, 5 clases para elegir, movimiento libre en
2 direcciones, multijugador en tiempo real, recolección (árboles, rocas, arbustos),
objetos que caen al suelo, inventario de 10 casillas, comer, beber y stats de vida, comida y agua.

## Cómo está armado

| Carpeta | Qué hay | Dónde vive |
|---|---|---|
| `cliente/` | El juego que abre el jugador: Vite + Phaser 4 | Vercel |
| `servidor/` | Servidor del mundo: Node + Colyseus 0.18 | Droplet de DigitalOcean |
| `compartido/` | Reglas y generación del mundo; lo usan el cliente y el servidor | — |
| `arte/` | `generar.py` dibuja todo el arte en SVG y lo deja en `cliente/public/arte/` | — |

### Ideas clave

- **El mundo sale de una semilla.** Cliente y servidor generan la misma isla con `compartido/mundo.js`,
  así que el terreno nunca viaja por la red. Solo viajan los cambios: jugadores, recursos agotados
  y objetos en el suelo.
- **El servidor manda.** El cliente mueve a su personaje al instante para que se sienta fluido, pero el
  servidor revisa la velocidad y las colisiones y lo regresa si algo no cuadra. Golpes, lo que cae,
  quién lo recoge, el inventario y los stats los decide el servidor.
- **Personajes por capas.** Cada clase está hecha de 5 capas (pie izquierdo, pie derecho, tronco,
  mano izquierda, mano derecha) con el mismo lienzo, así que todo queda alineado. La animación de
  caminar mueve las capas; lo que llevan en la mano se mueve con la mano. Esto deja listo el camino
  para un creador de personajes y para cambiar equipo.
- **2 direcciones.** El personaje se voltea en espejo según hacia dónde camina.
- **Terreno suave.** Cada chunk (16×16 casillas) se pinta en un web worker con bordes redondeados
  y outline donde la tierra toca el agua, para que combine con los personajes.

## Correr en tu computadora

Necesitas Node 20 o más nuevo.

```bash
# terminal 1: servidor
cd servidor
npm install
npm run dev          # escucha en el puerto 2567

# terminal 2: cliente
cd cliente
npm install
npm run dev          # abre http://localhost:5173
```

Para probar el multijugador abre dos pestañas. Desde el celular en la misma red usa la dirección
"Network" que muestra Vite; el cliente busca el servidor en el mismo equipo, puerto 2567.

## Controles

- **PC:** WASD o flechas para moverte · Espacio (o E) para golpear o beber · 1–0 para comer lo de esa casilla.
- **Celular:** joystick a la izquierda, botón de acción a la derecha, toca una baya para comerla.

## Publicar

### 1. Servidor en el droplet

1. En donde administras el dominio, crea un registro **A** `juego.seakingsstudios.com` que apunte a la IP del droplet.
2. Entra al droplet por SSH y ejecuta:

   ```bash
   git clone https://github.com/SeaKingsGames/Chibiverso.git
   cd Chibiverso/servidor
   sudo bash instalar-droplet.sh juego.seakingsstudios.com
   ```

   El script instala Node, deja el servidor corriendo con **pm2** (se reinicia solo) y pone **Caddy**
   para tener HTTPS automático. Al final dice la dirección `wss://` del servidor.

   Si el droplet ya tiene nginx en los puertos 80/443, el script se detiene antes de Caddy y el juego
   queda en el puerto 2567. En ese caso agrega a nginx un `server` para el dominio con
   `proxy_pass http://localhost:2567;`, `proxy_http_version 1.1;`,
   `proxy_set_header Upgrade $http_upgrade;` y `proxy_set_header Connection "upgrade";`.

   **Actualizar** después de cambios: `cd Chibiverso && git pull && cd servidor && sudo bash instalar-droplet.sh juego.seakingsstudios.com`.

   El servidor usa poca memoria; convive con el relay de Pañalazo sin problema mientras no usen el mismo puerto.

### 2. Cliente en Vercel

1. Importa el repo en Vercel. *Root Directory* puede quedar vacío o en `cliente`: `vercel.json` compila igual en los dos casos.
2. En *Settings › Environment Variables* agrega `VITE_SERVIDOR` = `wss://juego.seakingsstudios.com`.
3. Asigna el dominio, por ejemplo `chibiverso.seakingsstudios.com`, y despliega.

## Arte

Todo el arte se genera con código para que sea consistente:

```bash
python3 arte/generar.py
```

Escribe los SVG en `cliente/public/arte/` (personajes por capas, objetos, ítems e íconos) y una hoja de
revisión `arte/hoja.svg`. Estilo: outline grueso `#2b1d2e`, cabeza grande, cuerpo chico, manos de bola.

## Siguientes pasos

- Construcción: casas con interior propio (estilo Pokémon) y cofres, sobre la grilla.
- Crafteo con madera, piedra y bayas.
- Cuentas y guardado (Supabase).
- Habilidades desbloqueables, más fuertes según la clase.
- Universos privados para invitar amigos, naves para viajar entre mundos.
- Oxígeno y zonas de buceo.
- Creador de personajes.
