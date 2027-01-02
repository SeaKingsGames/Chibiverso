# Chibiverso

Juego multijugador 2D top-down de mundo abierto y supervivencia, con personajes chibi.
Se juega en el navegador (PC y celular).

**Versión 0.9:** una isla generada con semilla, 5 clases para elegir, movimiento libre en
2 direcciones, multijugador en tiempo real, recolección (árboles, rocas, arbustos),
objetos que caen al suelo, inventario de 10 casillas, comer, beber y stats de vida, comida y agua.
El progreso se guarda en el servidor, se puede instalar como app y en celular se juega en horizontal.
Crafteo (tecla C): hacha y pico de piedra con durabilidad, jugo de bayas, cofre y casa. Los recursos
muestran una barra con lo que les falta al golpearlos. Construcción sobre la grilla: casa con interior
propio (estilo Pokémon) y cofres que solo abre su dueño. Criaturas y combate: cada clase pelea
con su arma (espada, arco, magia, frascos, báculo) y es fuerte en lo suyo. Día y noche de 20 minutos:
de noche oscurece y salen criaturas más peligrosas. Las herramientas se equipan tocándolas.
Excavar el piso (arena, tierra y roca), horno para vidrio, lingotes y carne asada, botellas que se
llenan en lagos (agua dulce) o en el mar (salada, se potabiliza con cloro), antorchas, herramientas de
hierro y 10 cuevas con interior generado, minerales, criaturas y cofres olvidados con botín.
Mochila de 30 casillas aparte de la barra, y mapa con puntos de referencia que te guían de vuelta.
Menús con secciones, reacomodar lo que construiste, camas (punto de reaparición), ovejas que se
trasquilan, granja (trigo y árboles), pesca, y sonidos y música hechos en el navegador.
Barca estilo Surf, buceo estilo Esmeralda con fondo marino al azar y barcos hundidos, tiburones,
cangrejos y medusas, perritos, gatos y pájaros, lobos que cazan y esqueletos en las cuevas.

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
  SQLite al salir, cada 30 segundos y al reiniciar. No hay que crear cuenta; si
  quieres, se liga a tu cuenta SeaKings. Una misma partida no puede estar abierta en dos pestañas a la vez.
- **Cuenta SeaKings (opcional).** En la pantalla de inicio (`cliente/src/cuenta.js`) se entra con un código
  que llega al correo; es la cuenta de Arte o Cringe, Bocón y Pañalazo (`compartido/cuenta.js` tiene la dirección
  y la llave pública de ese Supabase). El navegador manda el pase a `POST /cuenta/entrar`
  (`servidor/src/cuenta.js`), el servidor le pregunta a Supabase de quién es y devuelve el identificador de
  la partida. La tabla `cuentas` de `chibiverso.db` guarda solo el id de la cuenta y el de la partida, sin
  correo. La primera vez se queda la partida del dispositivo. Si la cuenta ya tiene otra y el dispositivo
  tiene mundos de invitado, se pregunta: pasarlos a la cuenta (`pasarPartida`; en un mundo donde las dos
  tenían avance se queda el de la cuenta) o dejarlos aparte (vuelven al cerrar sesión). Para probar sin el
  Supabase real: `CUENTAS_URL` en el servidor y `VITE_CUENTAS` en el cliente.
- **Mundos.** Ya no hay mapa global: se juega en los mundos de los jugadores. La primera vez que tocas
  Jugar se crea tu mundo solo (`asegurarMundo` en `main.js`); después entras al último o eliges otro.
  Cada jugador puede crear hasta 3 mundos (sala `privado`, una por mundo con `filterBy(['mundo'])`). Cada
  uno tiene su propia isla (semilla al azar) y su propio progreso: se guarda en `datos/mundos/<id>.db`; la
  lista de mundos, dueños, códigos y quién puede crear está en `datos/chibiverso.db` (`mundos`,
  `miembros`, `creadores`). Los datos del mapa global viejo se borran solos una vez (`user_version` 2).
  El dueño puede **borrar** un mundo suyo (Mundos › Borrar, con dos toques): `POST /mundos/borrar` lo quita
  de la lista (`quitarDeLista`), saca a quien esté adentro (código 4102) y, al cerrarse la sala, borra su
  archivo (`borrarArchivos`). Así se libera lugar para crear uno nuevo.
  Entra el dueño, quien ya entró antes, o quien traiga el código
  de hoy (6 letras y números; enlace `?unirse=CÓDIGO`, que se busca en `GET /mundo/:codigo` con freno
  de 20 por minuto). Todos los que entran pueden construir. Si el dueño cambia el código, todos salen y
  solo vuelve quien tenga el nuevo. En la pantalla de inicio se elige o se crea el mundo antes de jugar
  (`POST /mundos/mios` y `POST /mundos/crear`, con el mismo freno).
- **Reconexión.** Si se corta la conexión (cambio de red, pantalla bloqueada), el servidor guarda el
  lugar `RECONEXION` = 40 s (`onDrop` + `allowReconnection`): el jugador queda quieto, sin daño ni
  hambre (`ausente`, los demás lo ven transparente) y la librería reconecta sola («Reconectando…»).
  Si el servidor se reinicia (al actualizarlo) o la reconexión falla, el juego vuelve a entrar solo al
  mismo mundo durante unos minutos (`volverAEntrar`), sin pasar por el menú. Quien cambia de código saca
  a los demás con el código 4101 (`CODIGO_CAMBIADO`); 4001 es el de Colyseus al apagarse el servidor.
- **Esquina de arriba.** Minimapa (`minimapa.js`: 64 × 64 casillas alrededor de ti; en cuevas, capas y
  fondo marino, el plano de la zona) y bolitas de vida, comida, agua y oxígeno (anillo con `--p`). Tocar
  el minimapa abre el mapa grande. Los avisos salen arriba al centro, chicos. El horno junta en un solo
  recuadro lo que se hornea seguido de la misma receta (×N, tiempo total y barrita del que va).
- **Menú.** Un botón pequeño en la esquina abre Mochila, Craftear, Mundos y Opciones (estos botones se
  quedan a la vista mientras bajas) y las misiones (tecla Tab; N abre Mundos). Debajo hay dos botones chicos que abren directo la
  Mochila y Craftear (`#atajos`).
- **App instalable.** Manifest, íconos y service worker. En Chrome/Android/PC aparece el botón
  *Instalar app*; en iPhone se explica cómo agregarlo a inicio. Instalada abre en pantalla completa y horizontal.
- **Horizontal en celular.** En el navegador pide pantalla completa y gira a horizontal donde se puede
  (Android); si el celular está vertical se muestra un aviso para girarlo.
- **Crafteo y herramientas.** Las recetas están en `compartido/reglas.js` (`RECETAS`); el servidor revisa
  materiales y espacio. Las herramientas se equipan tocándolas en la barra (se ven en la mano para todos).
  La que traes en la mano sirve en su recurso: quita 2 de vida en vez de 1, suelta 1 material extra y se
  gasta (40 usos). Árbol: 4 de vida; roca: 6; arbusto: 1.
- **Criaturas.** Viven en el servidor (`servidor/src/criaturas.js`): aparecen alrededor de cada jugador,
  fuera de la pantalla, y se van cuando nadie está cerca. Conejito (huye, suelta carne), gelatina (se enoja
  si la atacas y de noche ataca sola, suelta gel), hongo gruñón (en el bosque, ataca, suelta setas) y
  murciélago (solo de noche). Cerca del punto de aparición hay una zona segura donde nadie te ataca, y
  adentro de las casas tampoco. Todo se ajusta en `CRIATURAS` y `POBLACION` de `compartido/reglas.js`.
- **Combate por clase.** `CLASES[...].ataque`: guerrero golpea fuerte y recibe menos daño, arquero dispara
  lejos, mago lanza magia que pega en área, científica lanza frascos en área y la sanadora cura el doble
  con pociones (y también a quien esté cerca). El daño lo decide el servidor.
  **Combo de 3** (`COMBO`): el 2.º y 3.º golpe salen más rápido si llegan a tiempo; el 3.º pega ×1.6,
  empuja y aturde. Con el botón apretado sigues pegando. **Dash** (`DASH`, Shift o el botón »): avanza de
  golpe y por un instante no te hieren (el servidor da distancia extra y tiempo sin daño; sale «¡Esquivado!»).
- **Animales y decisiones.** Todos se pueden atacar, también perros, gatos y pájaros; los tranquilos
  quedan después de árboles y rocas en el botón de acción («Cazar»). Conejos, ovejas, perros, gatos y
  lobos aparecen con crías (`crias`, `CRIAS`) que siguen a su mamá y crecen. Al morir uno, sus crías
  lloran junto a él y los demás huyen; perros y lobos (`protege`) atacan a quien lastima a sus crías. Si
  matas crías o mascotas, esa especie te teme 5 minutos (`miedo` en el guardado) y los perros te gruñen.
- **Sangre y suspenso** (`cliente/src/sangre.js`). Gotas y manchas que se desvanecen; huesos, cristal o
  baba según el bicho. Con 10 de vida o menos: pantalla roja que late, colores apagados, latido y rastro
  de gotas. De noche, los ojos de los bichos peligrosos brillan fuera de tu luz y hay sonidos lejanos.
  La sangre se apaga en Menú → Ajustes (`chibi-sangre`).
- **Sapo ácido** (`sapo` en `CRIATURAS`): de noche en pasto y bosque, y en cuevas y Profundidades. Se queda
  a distancia (`distancia`) y escupe ácido hacia donde estás (`escupe`): una marca verde avisa dónde cae;
  si te mueves o haces dash lo esquivas. Deja un charco que quema mientras estés encima (`charco`).
- **Dificultad.** Comer y beber rinde menos y baja más rápido (`STATS`, comida de `ITEMS`), los arbustos dan
  menos bayas y tardan más en volver, la carne cruda llena poco (mejor asarla) y de noche salen más bichos.
  Los pajaritos sueltan plumas (todavía sin uso).
- **Biomas.** `crearMundo(semilla, { biomas: true })`
  reparte el mundo en celdas de `CELDA_BIOMA` = 150 casillas con orillas onduladas. Alrededor del inicio
  (`CENTRO_PRADERA` = 95 casillas) siempre es pradera; en la orilla de la isla asoman otros biomas y
  alrededor se alternan desierto, tundra, bioma muerto, selva, bosque encantado, montañas y pradera
  (`NOMBRES_BIOMA`, `mundo.bioma(tx, ty)`).
  Terrenos nuevos `NIEVE`, `CENIZA` y `LAVA` (la lava no se pisa). Cada bioma tiene recursos (cactus que
  pica con la mano, pinos nevados, árboles muertos, rocas volcánicas…), bichos (`elegirTipo`: alacranes
  con veneno, lagartijas, osos polares, lobos blancos, pingüinos, zombis, esqueletos de fuego, gelatinas
  de lava) y una regla (`BIOMAS`): calor de día en el desierto, frío en la tundra (se quita con abrigo,
  fogata cerca o antorcha) y lava que quema. El HUD muestra los efectos (`efectos`) y avisa al entrar.
  Fogata (`calor: true`): calienta a `CALOR_FOGATA` casillas y alumbra de noche.
  - **Selva** (terreno `SELVA`): árboles de selva (madera y plátanos), bambú, matas de cacao; jaguares (de
    noche atacan y embisten), serpientes con veneno (sueltan colmillo), monos y tucanes. Regla `humedo`: la
    sed baja a la mitad.
  - **Bosque encantado** (terreno `MUSGO`, lila): árboles encantados, hongos gigantes y flores de luna que
    brillan de noche (`RECURSOS[..].brilla`); ciervos de luna, hadas (polvo de hada), duendes que lanzan
    magia de noche y espectros que solo salen de noche. Regla `cura`: de día el bosque te cura.
  - **Montañas**: crestas de `PENASCO` que no se cruzan (como el agua), cumbres de nieve con frío
    (`frioEnNieve`), roca con vetas de hierro, carbón y oro, prados con pinos; cabras, águilas, lobos y el
    trol de montaña (pisotón).
- **Sitios** (`servidor/src/sitios.js`, tablas `sitios` y `regiones` del guardado). Cada sitio es un plan
  de construcciones del dueño `pueblo` (nadie las puede mover ni quitar) más quiénes viven ahí; `SITIOS`
  en `compartido/reglas.js` da su peso, nombre y aviso al llegar. El cliente recibe la lista (`'sitios'`),
  anuncia al entrar y los marca en el mapa y el minimapa con una estrella de color.
  - **Pueblo olvidado**: 5 `casa-vieja` con interior oscuro y `cofre-olvidado` (botín `PUEBLO.botin`),
    pozo de agua dulce (`aguaAqui`), faroles, panteón y cerca rota. De noche salen zombis y esqueletos;
    de día graznan cuervos.
  - **Aldea**: 4 `casa-aldea`, pozo, faroles cálidos, huerto de trigo, corral con vacas, gallinas y una
    oveja, y 2 aldeanos que hacen **trueques** (sin monedas): cada uno ofrece 3 de `TRUEQUES` según su
    lugar y la hora (cambian cada hora). Mensajes `'trueques'` → panel (`cliente/src/trueque.js`) y
    `'trocar'`. A los aldeanos no se les puede pegar; si matan al ganado, vuelve a los 3 minutos.
  - **Pueblos de cada bioma** (mismo plan que la aldea, `TEMAS` en `sitios.js`): pueblo del oasis (casas
    de adobe, cabras; desierto), aldea de iglús (braseros que calientan; tundra), aldea de la selva (chozas
    de bambú), aldea de los hongos (bosque encantado) y pueblo minero (casas de piedra; montañas). Sus
    aldeanos truecan lo de su bioma (`SITIOS[..].trueques` → `TRUEQUES.desierto`, `nieve`, `selva`,
    `hongos`, `minero`) y cuentan para la misión de encontrar una aldea.
  - **Aldea del inicio**: cada mundo (también los que ya existían) funda una aldea a 50–85 casillas del
    inicio la primera vez que alguien juega (`aldeaInicial`; se marca en `regiones` con `ALDEA_INICIAL`).
  - **Pueblo del mar** (`muelle`): muelles de tablas que se caminan sobre el agua (`mundo.pasarela`;
    las barcas no pasan por ahí) y `casa-palafito` sobre pilotes, con pescadores que también truecan. Si
    la región no tiene orilla, en mar abierto sale un **pueblo flotante** (plaza, puentes y embarcadero:
    se llega en barca); si es pura tierra, sale una aldea.
  - **Ruinas**: muros caídos, columnas y un cofre en medio (`RUINAS.botin`). De noche, esqueletos y zombis.
  - **Círculo de runas**: piedras que brillan de noche y un altar (`'tocarRuna'`): llena la vida, quita el
    veneno y da comida y agua; cada quien puede volver a usarlo cada `RUNAS.espera` segundos.
  - **Dónde salen.** `revisarRegiones()` revisa una vez cada región
    de 64×64 alrededor de los jugadores: `sitioDeRegion` decide con la semilla si toca sitio
    (`INFINITO.sitios`) y cuál, lejos de la isla de inicio.
- **Fortalezas** (`SITIOS` con `jefe`, planes en `servidor/src/sitios.js`). Cada una tiene sus bichos, un
  jefe y un tesoro (`FORTALEZAS.botin`) que no se abre mientras el jefe viva (`alAbrirOlvidado`). Al vencerlo
  se avisa a todos (`jefeVencido`), suelta su arma y vuelve en `FORTALEZAS.jefeVuelve`; los guardias, en
  `bichosVuelven`. Las armas (`ITEMS[..].arma`, `herramienta: 'arma'`) multiplican tu daño si las traes en la
  mano. Qué sitio le toca a una región depende de lo que hay en su centro (`sitioDeRegion`): mar abierto →
  barco fantasma o pueblo flotante; tierra → según el bioma (`SITIOS[..].biomas`). Si no cabe, salen ruinas.
  - **Castillo del Rey Caído** (pradera): murallas con torres, alfombra hasta el trono, caballeros con escudo
    (`escudo`: paran parte del golpe de frente), esqueletos arqueros y el Rey Caído.
  - **Pirámide del Faraón** (desierto): momias que envenenan, alacranes y el Faraón (lanza arena).
  - **Fortaleza de hielo** (tundra): muñecos de nieve que lanzan bolas, un oso polar y el Yeti (pisotón).
  - **Templo de lava** (bioma muerto): demonios de fuego, esqueletos de fuego y el Dragón de ceniza (lanza
    fuego que deja el suelo ardiendo).
  - **Campamento de bandidos** (pradera): tiendas, empalizada, bandidos, arqueros y El Tuerto.
  - **Barco fantasma** (mar abierto): la cubierta se camina (`pasarela`), piratas esqueleto y el Capitán
    Fantasma (lanza balas). Se llega en barca.
  - **Torre del Mago Oscuro** (cualquier bioma): círculo mágico de 5 × 5 y el mago, que desaparece y sale
    en otro lado (`teletransporte`).
  - Comportamientos nuevos (`criaturas.js`): `escupe.proyectil` (flecha, nieve, fuego, magia, arena, bala;
    el cliente los dibuja en `lanzarProyectil`), `lanza` (los jefes lanzan cosas cuando no estás pegado),
    `invoca` (a media vida llaman ayuda) y `escudo`.
- **Misiones de este mundo** (`MISIONES` en `compartido/reglas.js`): encontrar una aldea o un puerto, entrar a
  la selva, al bosque encantado y a las montañas, hacer un trueque, tocar un altar de runas, abrir el tesoro de una mazmorra, vencer a cada jefe de fortaleza y, al
  final, a los 7. Cada quien las cumple en su mundo (`p.misiones`, se guarda con el jugador) y recibe el premio
  al momento (`cumplir`); vencer a un jefe cuenta para todos los que peleaban cerca. En el menú se ven con su
  premio y el conteo. En creativo no cuentan.
- **Pociones con efecto.** La mesa de pociones (`mesa-pociones`) se craftea y se coloca; las recetas con `junto`
  solo se hacen con esa construcción a menos de 3 casillas (el servidor lo revisa en `alCraftear`). La poción de
  regeneración (`ITEMS[..].efecto`) cura 2.5 de vida por segundo durante 40 s (la sanadora, el doble); al
  tomarla queda la botella. Los efectos que duran se ven como chip junto a los de calor, frío y veneno
  (`p.pociones` en el servidor). También: visión nocturna (2 min, casi no se ve oscuro; la pinta el cliente),
  fuerza (pegas ×1.6 durante 1 min) y piel de piedra (recibes ×0.55 de daño durante 1 min).
- **Crafteos de los biomas nuevos.** Linterna mágica (alumbra más que la antorcha, se coloca o se lleva en la
  barra: `ITEMS[..].luz` 2), cerca de bambú y chocolate en el horno (cacao y miel).
- **Siembra.** Las semillas y los brotes se tocan en la barra y se siembran donde estás parado; el trigo crece
  en tierra o pasto. La primera vez que traes semillas, un aviso lo explica.
- **Cofres y hornos compartidos** (opción de cada mundo, columna `compartir` de `mundos`; el dueño la
  cambia en Mundos → `'opcionMundo'`). Compartidos (lo normal): todos abren y usan los cofres y hornos de
  todos, y los cofres de botín (cuevas, barcos hundidos, tesoros de pueblos y fortalezas) se llenan una sola
  vez y se usan como cofre normal: lo que uno saca ya no está para los demás (tabla `botines` para los de
  cueva y barco; los de pueblo guardan sus cosas en la estructura). Quien tenga el mismo cofre abierto ve los
  cambios al instante. Sin compartir: cada quien usa solo lo suyo y cada quien saca su propio botín una vez
  (`p.saqueados`), como antes.
- **Antorchas.** Se colocan (como en Minecraft) y se gastan; alumbran de noche y calientan de cerquita (2
  casillas). Si llevas antorchas en la barra, ves más lejos en lo oscuro (ya no se equipan).
- **La noche** es un canvas a 1/4 de la pantalla (`#noche`, `dibujarNoche`): se llena de oscuridad y se le
  abre un hueco por cada luz cercana (tú, antorchas, linternas, fogatas, faroles, lo que brilla del bosque
  encantado y, en las cuevas, sus antorchas y cristales). Así lo de alrededor de una antorcha se ve aunque
  estés lejos.
- **Pantalla.** Al volver a la app, entrar o salir de pantalla completa o girar el celular, el juego vuelve a
  medir la pantalla varias veces seguidas (`reajustarPronto` en `main.js`); en el navegador del celular, el
  primer toque al volver pide otra vez la pantalla completa.
- **Mazmorras** (solo mundos infinitos). Algunas regiones (`INFINITO.mazmorras`) tienen, en vez de cueva,
  una mazmorra: cuartos y pasillos de ladrillo (`generarMazmorra`) con antorchas, esqueletos, zombis,
  esqueletos de fuego y gólems, y el tesoro en el cuarto más lejano de la entrada (`MAZMORRA.botin`).
- **Bichos más amenazantes.** Esqueletos (y los de fuego) y gólems más grandes, con dibujo nuevo y
  texturas al doble. Embestida (`def.embestida`): el esqueleto tiembla en rojo (`carga`) y se lanza en
  línea recta; se esquiva con dash. Pisotón del gólem (`def.pisoton`): círculo rojo de aviso y golpe en
  área (usa el mismo mensaje que el jefe, `golpeJefe`). Al verte, los peligrosos muestran «!».
- **Cuevas, mar y buceo más bonitos** (`cliente/src/efectos.js`). Cristales en las paredes y hongos
  luminosos (`brillosDe`, con luces `.luz-cristal` encima de la oscuridad), polvito que flota; espuma en
  las orillas (`terreno.js`) y destellos y olitas en el agua; bajo el agua, rayos de luz (`#rayos`),
  burbujas, plancton y algas que se mecen.
- **Mundos infinitos** (los privados). La isla de inicio queda igual en medio y alrededor hay tierras
  sin fin: `elevacion()` mezcla la isla con un ruido de continentes (tierra firme y mar abierto) y las
  celdas de bioma lejanas toman el de su zona grande (4 × 4 celdas, unas 600 casillas). En la práctica el mapa mide
  `INFINITO.regiones × INFINITO.region` = 16 384 casillas por lado (`mundo.limites`); afuera es mar hondo.
  El terreno se genera por chunks de 16 × 16 cuando se ocupan (`chunk()`, con tope de memoria) y lo
  excavado se guarda aparte (`cambios`). El mar es el agua que sale de la altura; los lagos, la del ruido
  de lagos. Cada región de 64 × 64 puede tener una entrada de cueva y una mancha de buceo
  (`cuevaDeRegion`, `buceoDeRegion`); su número (columna × regiones + fila) es el de su cueva, sus capas
  y su fondo marino. Las zonas especiales (casas, cuevas, fondo, barcos, capas) son de cada mundo
  (`distribuir()`): en la isla global van junto a la isla como siempre; en los infinitos, en una
  cuadrícula más allá del borde (`INICIO_ZONAS`). Por eso se usan como `mundo.enCueva(x, y)`,
  `mundo.entradaCueva(i)`, `mundo.cuevasCerca(x, y)`, `mundo.cuevasEnChunk(cx, cy)` (igual con buceo).
  El mapa muestra 256 casillas alrededor de ti. Los mundos privados de antes se pasan solos: los muebles
  de adentro de las casas se recorren una vez (`PRAGMA user_version`) y quien estaba en una casa sigue
  ahí (`xDeCasaVieja`, jugador `v: 2`).
- **Modo creativo** (`cliente/src/creativo.js`). Lo usa el dueño del mundo y a quien él deje (panel
  Creativo › Quién puede crear; mensaje `permisoCreativo`, tabla `creadores`). En creativo
  (`modoCreativo`, `Jugador.creativo`): catálogo con todo (`tomarCreativo` da una pila), poner cosas no
  las gasta, los recursos se quitan de un golpe y sin soltar nada, nada te hace daño ni te persigue, la
  comida y el agua no bajan, y se puede mover o quitar lo que sea (menos casas) y poner cosas en
  cualquier casa. Tiene su propio inventario (`invOtro`): lo del catálogo no pasa al modo normal. Si
  te quitan el permiso, sales de creativo. Piezas para armar eventos (`ESTRUCTURAS[..].evento`, solo en
  el catálogo: `ITEMS[..].creativo`), que se configuran con `configurar`:
  - **Generador de criaturas**: mantiene hasta `cuantos` de una criatura (o un jefe) cerca mientras
    alguien anda a 30 casillas; si matan una, vuelve a los `cada` segundos (`Fauna.generadores`). Solo
    se ve en creativo. El Rey de Cristal de un generador no cuenta para la misión principal.
  - **Cofre de premio**: se llena como cofre en creativo; cada jugador se lleva una copia una vez.
  - **Letrero** (`cartel`): muestra lo que escribas (`Estructura.texto`).
  - **Aldeano con misión** (`guia`): nombre, texto, qué pide y qué da; cada jugador la cumple una vez
    (`hablarGuia`, `entregarGuia`); muestra «!» o «✓».
  - **Decoración**: las piezas de los sitios (pozo, faroles, barriles, runas, muelles sobre el agua…).
- **Plan** (lo pidió Omar): más jefes, armas y dimensiones nuevas; más adelante, zona de minijuegos (estilo
  EggWars o Juegos del Hambre) como salas aparte y una tienda con dinero real.
- **Grabaciones** (`cliente/public/sonidos/`): golpe, hueso, caída, cuervo, boom, tensión y grillos,
  recortadas de los efectos genéricos del repo privado Marionetas (`sonidos/efectos`). Si no cargan,
  suena la versión sintetizada.
- **Barra y mochila.** El inventario tiene 40 casillas: 0–9 son la barra y 10–39 la mochila. En la barra
  solo va lo que se usa (`vaEnBarra` en `compartido/reglas.js`); lo que recoges va solo a donde toca.
  Los guardados viejos pasan sus materiales a la mochila al entrar.
- **Mapa y puntos.** El mapa se pinta con el mismo mundo de la semilla (con lo excavado), las cuevas y
  las casas. Cada jugador guarda hasta 20 puntos con nombre y color (`puntos` en su guardado). En el
  mundo se ven como un rombo flotando y, fuera de la pantalla, en la orilla con la distancia.
- **Reacomodar.** Junto a algo tuyo (cofre, horno, cama o la puerta de tu casa) aparece **Mover** (tecla R).
  Se cambia de lugar con el mismo fantasma de colocar, dentro de la misma zona, y conserva lo de adentro.
- **Camas.** Duermes en tu cama y, si te desmayas, despiertas junto a ella (`cama` en el guardado). Saltar
  la noche queda para los mundos propios.
- **Ovejas.** Nunca atacan; si las golpeas se asustan. Con tijeras sueltan lana y les vuelve a crecer
  (`TRASQUILAR`). La lana sirve para la cama y la caña.
- **Granja.** Semillas (salen al excavar pasto) en tierra y brotes (salen de los árboles) en tierra o pasto.
  Crecen por etapas con el reloj del servidor aunque nadie esté cerca (`PLANTAS`, tabla `plantas`). El trigo
  se cosecha y se hornea en pan; el árbol plantado se tala como cualquier otro.
- **Pesca.** Con la caña en la mano junto al agua: lanzas, esperas a que pique y jalas a tiempo (`PESCA`).
  En los lagos salen peces de lago y en el mar, peces de mar; los dos se asan en el horno.
- **Barca.** Con una barca en el inventario, en la orilla tocas **Navegar**; en barca solo te mueves por agua
  y más rápido (`VELOCIDAD_BARCA`), y en tierra tocas **Bajar**. `j.barca` viaja en el estado y se guarda.
- **Buceo.** 8 manchas de agua honda en el mar (`buceos` en `compartido/mundo.js`). En barca y con escafandra
  tocas **Bucear**: el fondo marino es un autómata celular con la semilla (como las cuevas) y tiene un barco
  hundido que se entra como una casa, con cofres de botín para cada jugador. Abajo se gasta el oxígeno
  (`STATS.bajaOxigeno`); sin aire te ahogas. Se sube por la luz de la entrada.
- **Bestias del mar.** Tiburones que solo nadan y solo atacan a quien va en barca (se ve su aleta), cangrejos
  que salen del mar a la playa con salpicón (más de noche) y medusas en el fondo marino.
- **Animales.** Perritos que se te acercan, gatos y pájaros (no se pueden atacar). Los lobos del bosque cazan
  ovejas y conejos y de noche te atacan. En las cuevas salen esqueletos que pegan fuerte y sueltan huesos:
  el hueso es abono y hace crecer una etapa lo sembrado de junto.
- **Sonido.** `cliente/src/sonido.js` genera efectos y música con Web Audio (sin archivos de audio): música
  de día, de noche y de cueva. Se apagan por separado con los botones de arriba.
- **Excavar.** Te paras en una casilla y la excavas (con la pala, más rápido). La arena da arena, el pasto
  y la tierra dan tierra, la roca da piedra y a veces carbón o hierro. Al acabarse, la casilla se vuelve del
  tipo que más abunde alrededor (`vecinoMasComun` en `compartido/mundo.js`), nunca agua. Los cambios se
  guardan en la tabla `suelo` y viajan en `state.suelo`; el cliente repinta solo los chunks que tocan.
- **Agua.** El mar es el agua que toca la orilla del mapa (salada); lo demás son lagos (dulces, de otro
  color). Directo solo se toma de los lagos. Las botellas se llenan en cualquiera; el agua de mar se
  vuelve potable con cloro en Craftear.
- **Horno.** Se coloca como el cofre (también dentro de la casa) y solo lo usa su dueño. Cada horneada
  gasta 1 de fuego (madera rinde 1, carbón 2) y tarda unos segundos; lo listo se queda en el horno hasta
  que lo sacas. Recetas en `HORNO` de `compartido/reglas.js`.
- **Cuevas.** 10 entradas fijas que salen de la semilla (primero en los pedregales). El interior es un
  autómata celular con la misma semilla, así que es igual para todos y no se guarda. Adentro siempre está
  oscuro (la antorcha alumbra más), hay vetas de carbón y hierro, criaturas que siempre atacan y 3 cofres
  olvidados por cueva: cada jugador vacía cada cofre una vez (`saqueados` en su guardado).
- **Capas de cueva.** Cada cueva tiene una escalera a sus **Profundidades** y de ahí otra al **Abismo**
  (`capa(tipo, i)` en `compartido/mundo.js`, con la misma semilla). Más abajo hay vetas más raras (oro,
  cristal; ver `CAPAS` en `compartido/reglas.js`), gólems de cristal y menos luz.
- **Misión y jefe.** `MISION` en `compartido/reglas.js`: bajar a las Profundidades, juntar 3 fragmentos de
  los gólems, craftear el Corazón de cristal, usarlo en el altar del Abismo y derrotar al **Rey de
  Cristal**. El paso se guarda (`mision`). El jefe avisa su golpe en área con un círculo rojo (`JEFE`) y a
  media vida llama esqueletos; si todos se van, se queda en su altar y recupera su vida. Suelta la gema
  para el Amuleto del Rey (`AMULETO`: más daño y menos daño recibido).
- **Día y noche.** La hora sale del reloj del servidor (`horaDelJuego`), así es la misma para todos y no
  hay que guardarla. De noche una capa oscurece la pantalla y deja luz alrededor de tu personaje.
- **Construcción.** La casa (3×2 casillas), el cofre y las piezas (muros, cercas, caminos, macetas, mesas,
  bancas; `pieza` en `ESTRUCTURAS`) se colocan sobre la grilla con un fantasma verde o rojo. Se toca o se
  hace clic en la casilla, o se coloca enfrente de ti. Muros, cercas y caminos (`seguido`) dejan abierto el
  modo colocar para poner varios. El camino (`pasable`) se camina encima. **Quitar** (tecla Q) devuelve lo
  tuyo al inventario (el cofre y el horno, vacíos; la casa no se quita); `compartido/mundo.js` (`sePuedeConstruir`) decide dónde se puede, igual en cliente y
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

- **PC:** WASD o flechas para moverte · Espacio (o E) para atacar, golpear, beber, entrar, salir o abrir ·
  1–0 para comer, curarte, equipar o colocar lo de esa casilla · C para craftear · I para la mochila ·
  M para el mapa · N para mundos · Tab para el menú · R para mover lo tuyo · Q para quitarlo · Esc para
  cerrar. Al colocar, clic donde lo quieras.
- **Celular:** joystick a la izquierda, botón de acción a la derecha; toca en la barra lo que quieras
  comer, equipar o colocar, y luego toca en el mundo dónde ponerlo.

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

### 3. App de Android

En algunos celulares (Xiaomi) la app instalada desde Chrome no abre, así que también hay un APK hecho
con PWABuilder (paquete `com.seakingsstudios.chibiverso.twa`). `cliente/public/.well-known/assetlinks.json`
une el APK con el dominio para que abra a pantalla completa. La llave para firmar el APK no va en el repo.
El APK solo carga la página: no hay que hacer uno nuevo cuando cambia el juego.

## Arte

Todo el arte se genera con código para que sea consistente:

```bash
python3 arte/generar.py
```

Escribe los SVG en `cliente/public/arte/` (personajes por capas, objetos, ítems e íconos), los íconos de
la app en `cliente/public/iconos/` (los PNG necesitan `rsvg-convert`) y una hoja de revisión `arte/hoja.svg`. Estilo: outline grueso `#2b1d2e`, cabeza grande, cuerpo chico, manos de bola.

## Siguientes pasos

- Construcción: permisos para amigos, puertas en los muros, más muebles.
- Habilidades desbloqueables, más fuertes según la clase. Armas y armaduras.
- Poner bloques de tierra, arena o roca. Más cultivos y animales.
- En los mundos privados: la cama pasa la noche cuando todos duermen; reglas propias por mundo.
- Más biomas y más jefes.
- Naves para viajar entre mundos.
- Oxígeno y zonas de buceo.
- Creador de personajes.

## Gráficos y Opciones

- **Pantalla de carga** (`cargando.js`, `#cargando`): sale al tocar Jugar o al viajar a otro mundo y muestra
  el paso (conectando, cargando dibujos con el progreso del cargador de Phaser, armando el mundo) y
  consejos. La escena la quita (`revisarCarga`) cuando ya llegó tu personaje y está pintado el terreno que
  se ve (o estás adentro de una casa o cueva); si algo tarda, a los 15 s se quita igual.

- **Opciones** (Menú → Opciones, `panel-opciones.js`; se guardan en `localStorage` `chibi-opciones`, ver
  `opciones.js`): calidad de gráficos (Altos / Medios / Bajos, y cada efecto por separado), resolución,
  FPS, volumen de efectos y música, zoom (cerca, normal, lejos), tamaño de los controles (`--ctl` en CSS),
  controles para zurdos, sacudir la pantalla, vibración, nombres de los jugadores y sangre.
- **Efectos** (`graficos.js`, clase `Graficos` de la escena):
  - *Luces con relieve* (WebGL): de noche y en cuevas la capa de oscuridad se apaga y la pintan las luces de
    Phaser 4 (`this.lights`, hasta `MAX_LUCES` = 16, las más cercanas a ti): tú, antorchas, fogatas, faroles,
    linternas, lo que brilla del bosque encantado y los brillos de las cuevas. La luz ambiente sale del
    mismo `osc` y tinte de siempre. A cada dibujo del mundo se le pone `setLighting(true)` y un normal map
    hecho en el navegador a partir de su silueta (`hacerNormal`: transparencia suavizada, contorno hundido;
    verde hacia arriba), poco a poco (4 ms por cuadro). De día no se usa, para no gastar.
  - *Agua con brillos* (destellos sobre el agua a la vista), *viento* (árboles y arbustos se mecen),
    *clima* (nieve en la tundra y en las cumbres nevadas, ceniza en el bioma muerto, lluvia por tramos de
    4 minutos del reloj, igual para todos; más seguido en la selva) y *color según el bioma* (ColorMatrix
    y viñeta suave en la cámara; con lluvia, más apagado).
  - Si con gráficos altos el juego va a menos de 32 FPS un rato, sale una vez el aviso de bajarlos.

## Idiomas (español, inglés, francés y portugués)

El juego se escribe en español y `idiomas.js` cambia los textos en pantalla según el idioma del navegador o el que la persona elija en el selector (se recuerda en todo seakingsstudios.com). Google siempre lee la versión en español.

- **Para traducir un texto nuevo o cambiado**, agrega una línea en `idiomas-dic.js`: `español | inglés | francés | portugués`. El español debe ir igual que en el código; `{0}`, `{1}` son las partes que cambian. Lo que no esté ahí sale en español.
- Para probar un idioma: agrega `?lang=en`, `?lang=fr` o `?lang=pt` a la dirección.
- Los dos archivos están en `cliente/public/`. Los avisos del servidor también se traducen ahí, en el navegador: no hay que actualizar el droplet.
