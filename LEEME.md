# Chibiverso

Juego multijugador 2D top-down de mundo abierto y supervivencia, con personajes chibi.
Se juega en el navegador (PC y celular).

**Versión 0.4:** una isla generada con semilla, 5 clases para elegir, movimiento libre en
2 direcciones, multijugador en tiempo real, recolección (árboles, rocas, arbustos),
objetos que caen al suelo, inventario de 10 casillas, comer, beber y stats de vida, comida y agua.
El progreso se guarda en el servidor, se puede instalar como app y en celular se juega en horizontal.
Crafteo (tecla C): hacha y pico de piedra con durabilidad, jugo de bayas, cofre y casa. Los recursos
muestran una barra con lo que les falta al golpearlos. Construcción sobre la grilla: casa con interior
propio (estilo Pokémon) y cofres que solo abre su dueño.

En línea: juego en https://chibiverso.seakingsstudios.com · servidor en `wss://chibiverso.duckdns.org`.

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
- **Guardado en el servidor.** Cada navegador recibe un identificador firmado con una llave que solo
  tiene el servidor (nadie puede inventarse el de otro). Inventario, stats y posición se guardan en
  SQLite al salir, cada 30 segundos y al reiniciar. No hay que crear cuenta; después se podrá ligar a
  una cuenta SeaKings. Una misma partida no puede estar abierta en dos pestañas a la vez.
- **App instalable.** Manifest, íconos y service worker. En Chrome/Android/PC aparece el botón
  *Instalar app*; en iPhone se explica cómo agregarlo a inicio. Instalada abre en pantalla completa y horizontal.
- **Horizontal en celular.** En el navegador pide pantalla completa y gira a horizontal donde se puede
  (Android); si el celular está vertical se muestra un aviso para girarlo.
- **Crafteo y herramientas.** Las recetas están en `compartido/reglas.js` (`RECETAS`); el servidor revisa
  materiales y espacio. Las herramientas se usan solas al golpear su recurso: quitan 2 de vida en vez de 1,
  sueltan 1 material extra y se gastan (40 usos). Árbol: 4 de vida; roca: 6; arbusto: 1.
- **Construcción.** La casa (3×2 casillas) y el cofre (1×1) se colocan sobre la grilla con un fantasma
  verde o rojo; `compartido/mundo.js` (`sePuedeConstruir`) decide dónde se puede, igual en cliente y
  servidor. Cada casa tiene su interior en una zona aparte del mapa (`origenInterior`): entrar es
  moverse ahí. Cualquiera puede entrar a una casa; los cofres solo los abre su dueño. Por ahora una casa
  por jugador. Todo se guarda en la tabla `estructuras` de SQLite.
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

- **PC:** WASD o flechas para moverte · Espacio (o E) para golpear, beber, entrar, salir o abrir ·
  1–0 para comer o colocar lo de esa casilla · C para craftear · Esc para cancelar.
- **Celular:** joystick a la izquierda, botón de acción a la derecha; toca una baya para comerla o una
  casa o cofre para colocarlo.

## Publicar

### 1. Servidor en el droplet

1. El dominio del servidor es `chibiverso.duckdns.org` (DuckDNS), apuntando a la IP del droplet.
2. En la consola del droplet:

   ```bash
   git clone https://github.com/SeaKingsGames/Chibiverso.git
   cd Chibiverso/servidor
   sudo bash instalar-droplet.sh chibiverso.duckdns.org
   ```

   El script instala Node, deja el servidor corriendo con **pm2** (se reinicia solo) y pone **Caddy**
   para tener HTTPS automático. Al final dice la dirección `wss://` del servidor.

   Si el droplet ya tiene nginx en los puertos 80/443, el script se detiene antes de Caddy y el juego
   queda en el puerto 2567. En ese caso agrega a nginx un `server` para el dominio con
   `proxy_pass http://localhost:2567;`, `proxy_http_version 1.1;`,
   `proxy_set_header Upgrade $http_upgrade;` y `proxy_set_header Connection "upgrade";`.

   **Actualizar** después de cambios en `servidor/` o `compartido/`:

   ```bash
   cd ~/Chibiverso && git pull && cd servidor && sudo bash instalar-droplet.sh chibiverso.duckdns.org
   ```

   **Actualización automática (una sola vez):** en la consola del droplet corre

   ```bash
   cd ~/Chibiverso/servidor && sudo bash preparar-auto-actualizacion.sh chibiverso.duckdns.org
   ```

   Copia el bloque que muestra (la llave) y pégalo en GitHub: *Settings › Secrets and variables › Actions ›
   New repository secret*, nombre `DROPLET_SSH_KEY`. Desde entonces, cada cambio en `servidor/` o
   `compartido/` que llegue a `main` actualiza el droplet solo (*Actions › Actualizar servidor*). La llave
   solo puede ejecutar la actualización; no da acceso a la consola. También puedes lanzarla a mano con
   *Run workflow*.

   **Datos de los jugadores:** viven en `servidor/datos/` del droplet (`chibiverso.db` y `secreto.txt`).
   `git pull` no los toca. No borres `secreto.txt`: sin él, nadie podría recuperar su partida.
   Activa los respaldos semanales del droplet en DigitalOcean para no perderlos.

   El servidor usa poca memoria; convive con el relay de Pañalazo sin problema mientras no usen el mismo puerto.

### 2. Cliente en Vercel

1. Importa el repo en Vercel. *Root Directory* puede quedar vacío o en `cliente`: `vercel.json` compila igual en los dos casos.
2. En *Settings › Environment Variables* está `VITE_SERVIDOR` = `wss://chibiverso.duckdns.org`.
3. Dominio: `chibiverso.seakingsstudios.com`. Los cambios del cliente se publican solos al subir a `main`.

## Arte

Todo el arte se genera con código para que sea consistente:

```bash
python3 arte/generar.py
```

Escribe los SVG en `cliente/public/arte/` (personajes por capas, objetos, ítems e íconos), los íconos de
la app en `cliente/public/iconos/` (los PNG necesitan `rsvg-convert`) y una hoja de revisión `arte/hoja.svg`. Estilo: outline grueso `#2b1d2e`, cabeza grande, cuerpo chico, manos de bola.

## Siguientes pasos

- Construcción: recoger o mover lo construido, permisos para amigos, más muebles.
- Cuentas SeaKings ligadas al guardado.
- Habilidades desbloqueables, más fuertes según la clase.
- Universos privados para invitar amigos, naves para viajar entre mundos.
- Oxígeno y zonas de buceo.
- Creador de personajes.
