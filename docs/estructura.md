# Estructura del proyecto

```
index.html                 solo el marcado de la página (HUD, menús, grimorio)
styles/
  base.css                 lienzo, HUD, controles táctiles, pantalla de carga
  interfaz-diegetica.css   marcos de madera, cuero y pergamino, botones, deslizadores
  menus.css                pestañas, filas de opciones, interruptores, cartel de zona
  texturas-pixel.js        genera por código las texturas de madera/cuero/pergamino de la interfaz
game/                      el juego, repartido por temas (ver abajo)
engine/                    la parte del motor Ink Studio que usamos (MIT) + cambios-nuestros.patch
servidor/                  el servidor del online (Node + Colyseus): npm run online [puerto]. arrancar.js (salas y /salud),
                           salas/mundo.js (la sala de un mapa, con sus puertas abiertas), salas/instancia.js (una por
                           puerta abierta), instancias.js (avisos entre salas), vigilar.js (límites), estadisticas.js
vendor/                    el cliente de Colyseus para el navegador (generado: lo copia scripts/build.mjs de node_modules)
scripts/bots.mjs           bots del online: clientes de Colyseus en Node que andan en corro y hablan (npm run bots -- 5 --mapa prueba
                           --centro x,y,z --hablar)
scripts/subir-web.mjs      sube el juego a game.alvaro.cloud (S3 + CloudFront, con la consola de AWS): npm run web
scripts/carga.mjs          prueba de carga del online: N bots a la vista de todos, mide el servidor (/salud) y la bajada
                           (npm run carga -- 50)
compartido/                módulos ES puros (sin DOM ni motor) que usan el juego y el servidor: azar con semilla, reloj
                           común (hora y clima), cuantización, protocolo de red y sorteo de las puertas (instancias.js).
                           Los importa game/nucleo/utilidades.js
scripts/build.mjs          junta game/ en game-app.mjs (lo que carga index.html) y llama a novedades.mjs
scripts/novedades.mjs      saca las novedades de los commits y del CHANGELOG → carga/novedades.json (generado)
tests/*.test.mjs           pruebas con node --test (npm test; también en npm run check): compartido/ y el servidor
tests/humo.py              prueba de humo con capturas (npm run humo, necesita Python); tests/antiguos/ = scripts sueltos de antes
docs/                      esta documentación
```

## Cómo se junta el juego

Todo el código de `game/` comparte **un mismo ámbito**: es un solo programa repartido en archivos.
`game/main.js` lista los archivos con líneas `//@include ruta` y `scripts/build.mjs` las sustituye por
su contenido, en ese orden, para generar `game-app.mjs`. Por eso:

- **El orden importa.** Un archivo puede usar lo que definen los anteriores (y las funciones de cualquiera,
  porque se elevan). No cambies el orden de `main.js` sin motivo.
- **`game-app.mjs` es generado.** No se edita a mano y no se sube a Git; se crea con `npm run build`.
- Los `*.part.js` son **trozos de dentro de una función**: los de `game/mundo/construir/` (y `construir/islitas/`)
  van dentro de `buildWorld()`, y los de `game/mundo/actualizar/` dentro de `updateWorld()`. Usan las variables
  locales de esa función (`B`, `S`, `P`, `rig`, `stone`… / `D`, `t`, `dt`…), así que no se ejecutan sueltos.
- `npm run build` también crea `game-app.mjs.map`: en las herramientas del navegador, los errores y los puntos de
  parada aparecen en el archivo y la línea reales de `game/`.
- `npm run check` junta el juego y lo pasa por ESLint: detecta nombres sin definir o declarados dos veces en
  archivos distintos (el error típico de este sistema).

Este reparto es fiel al original: al juntarlos sale exactamente el mismo programa que la copia de seguridad
(`v0-respaldo`), solo que formateado con Prettier.

## Dónde está cada cosa

| Quiero cambiar… | Archivo |
| --- | --- |
| Utilidades de matemáticas, aleatorio con semilla | `game/nucleo/utilidades.js` |
| Colores de la paleta | `game/mundo/paleta.js` |
| Forma de la isla, río, islitas, posiciones de capilla/dado/árboles | `game/mundo/geografia.js` |
| Cómo se construye cada parte del mundo | `game/mundo/construir/NN-*.part.js` |
| Decoración de cada islita | `game/mundo/construir/islitas/<tema>.part.js` |
| Lo que se anima cada fotograma (agua, viento, luces, pose del personaje…) | `game/mundo/actualizar/NN-*.part.js` |
| Cielo, tinte de noche, luces de farolillos y hogueras | `game/mundo/cielo.js` |
| Ciclo de día y clima: salen del reloj común (`RELOJ`, `ahoraComun()`; `diaEn` y `climaEn` de `compartido/reloj.js`), así que son iguales para todos los de una zona. Lo que esta partida se separa de la hora común (dormir, `/time`, el menú, la hora parada) va en `WX.desfase`; el clima fijado a mano, en `WX.lock` | `game/mundo/dia-y-clima.js` |
| Cómo aparece el mundo: «aparecer poco a poco» es el efecto general (todo, también los mapas nuevos; radio `radioCarga()`, `/renderdistance on|off`); «subir de golpe» solo lo tienen las islitas de `ISLETS` y se aplica a mano, cuando se pida (distancia `GFX.pop`) | `game/mundo/carga-de-islas.js` (efecto en el shader: `u_isle`, `u_islets`, `u_main`) |
| Personajes (datos), paletas del parapente | `game/personajes/` |
| Movimiento, salto, parapente (física), cámara del jugador. La física (`stepHero`) no lee las teclas: lee la orden del fotograma (`ordenDeTeclas()`: `{ ix, iz, giro, salto, saltoYa, bajar, dash, voltereta }`), que puede dar también un bot o, con el online, el servidor | `game/jugador/jugador.js` |
| Los jugadores de la zona (`jugadores`, por id; tú eres `yo`, el mismo objeto que `hero`) y el más cercano a un punto (`jugadorCerca`). Lo que tiene que ver con varios jugadores lo usa: los mobs se mueven si hay alguien a menos de `MOB_LEJOS`, los slimes van a por el más cercano, los animales huyen de él, y `I.dentro` de las instancias usa `yo` | `game/nucleo/estado.js` |
| Volver a base (B, canalizando) y guardar la última posición | `game/jugador/volver-a-base.js` |
| Personalidad: saludo al acercar la cámara, aburrimiento tras 20 s quieto, rastro y huellas de cada uno | `game/personajes/personalidad.js` |
| Pantalla de carga (en un Worker) y sus avisos; la entrada al mundo al acabar (caes del cielo y el mundo se genera desde ahí: `ENTRADA`) | `carga/carga.js`, `game/nucleo/carga.js` |
| Pantalla de carga: barquito (remos, vela, motor), sucesos, ciclo de día y noche (40 s, empieza en un momento al azar; el sol y la luna salen y se ponen en el mar) y novedades bajo el agua. Para probar en la consola: `CARGA.barco(tipo)`, `CARGA.suceso(tipo)`, `CARGA.hora(0..24)` | `carga/carga.js` |
| Suelo y colisiones | `game/jugador/suelo-y-colisiones.js`; el canto y la panza de las islas en `game/jugador/bordes-de-islas.js` |
| Herramientas de admin para depurar (hitboxes) | `game/ui/hitboxes.js` |
| Lista de habilidades (nombre, rareza, descripción) | `game/combate/catalogo-habilidades.js` |
| Qué hace cada habilidad al lanzarla / mientras dura | `game/combate/lanzar-habilidades.js`, `efectos-de-habilidades.js` |
| Quién lanza: todo lo de `combate/` es del que lanza (`LZ` y lo que tiene en marcha: `ABX`, `ATK`, `HOL`), que casi siempre es tu personaje (`hero`, `ABX_YO`…). Cada jugador del online que lanza algo tiene su juego (`lzNuevo`) y `lzComo(c, fn)` lo pone en su sitio: sus habilidades son las mismas funciones, con sus reservas de splats (`G.lzReservas`, `LZ_RESERVAS`) y sonido y destellos según la distancia (`LZ_K`, `Snd.k`). Lo de tu partida (golpes a mobs, estamina, recargas, avisos) solo con `lzYo()`. Cada fotograma: `lanzadorPaso` (tuyo) y `habRemotosPaso` (los demás, en `red/habilidades-red.js`) | `game/combate/lanzador.js` |
| El objetivo (Tab): el primer Tab elige el enemigo más cercano que se ve (mobs que no son animales y, donde hay PvP: `pvpAqui`, los demás jugadores); los siguientes, el más cercano de los que no has elegido en esta vuelta (`OBJ.ciclo`, se olvida a los `OBJ_VUELTA` s); Esc lo quita. Se pierde si muere, se aleja (`OBJ_PIERDE`) o deja de verse. Con objetivo, tu cuerpo lo mira (`objMirar`, desde `stepHero`; las piernas, hacia atrás si retrocedes). Se ve con marcas a sus pies (`objAnillo`), esquinas en pantalla (`#objMira`) y su cartel encima (`#objMarca`), que se cierran sobre él al elegirlo (`OBJ_ENTRA`), y la ficha de arriba (`#objetivo`). `hero.obj` (`LZ.obj` del que lanza) es el punto al que apuntar: `fwd()` gira hacia él, `objDestino(d, alcance)` da dónde cae lo que se lanza a un sitio, y `objPend`/`objSube` (`combate/efectos.js`) la inclinación hacia su altura, que los proyectiles lanzados con objetivo (`apunta`) recalculan cada fotograma. En la red va como clave (`objClave`/`objDeClave`: `m` + id del mob, `j` + id del jugador) | `game/combate/objetivo.js` |
| Números de daño sobre quien recibe el golpe (`danoNumero(p, n, tipo)`: `mob`, `jug` o `yo`), del DOM, con una reserva de 24 | `game/combate/danos.js` |
| Tu vida (`VIDA`, de `VIDA_MAX` = `COMBATE.vida` de `compartido/protocolo.js`): `vidaQuitar(daño, { dir, empuje, de })` la quitan los mobs (los golpes del Custodio, el contacto de los slimes: `contacto` de su tipo y `mobTocarte`) y los demás jugadores; se cura sola. A 0, `vidaMorir`: en el suelo y sin control `VIDA_CAIDA` s, y `vidaVolver` te sube a tu isla (como volver a base, o saliendo de la instancia) con la vida llena. Barra `#vida`, borde rojo `#herida`, pose de caído en `personalidad.js` | `game/jugador/vida.js` |
| Púrpura hueco (rojo, azul, morado) | `game/combate/purpura-hueco.js` |
| Rincón del descanso: la cajita de música (F: menú de música) y la cama con dosel (F: dormir, el tiempo ×30 hasta el amanecer o el atardecer) | `game/mundo/rincon-del-descanso.js` (sitio: `CAMA` y `CAJA` en `geografia.js`; modelos: `construir/05b-rincon-del-descanso.part.js` lo quieto y `construir/08b-rincon-piezas.part.js` lo que se mueve) |
| Comportamiento de los animales | `game/fauna/fauna.js` (los modelos: `construir/08-fauna-modelos.part.js`) |
| Efectos de sonido / canciones | `game/audio/sonido.js`, `game/audio/canciones.js` |
| Teclado, ratón, mapa | `game/entrada/teclado-y-raton.js` |
| Grimorio y zonas de interacción (F) | `game/ui/grimorio.js` (iconos: `ui/iconos-voxel.js`) |
| Chat (Enter), bocadillo y voz al hablar | `game/ui/chat.js` (voces: `VOCES` en `audio/sonido.js`; estilo: `styles/chat.css`) |
| Comandos del chat (`/help`, `/admin`, `/tp`, `/map`…) | `game/ui/comandos.js` |
| Modo debug (`/debug`, F8): los últimos 15 s del juego, los errores y los comandos, al portapapeles. Un dato más: una línea en `DEP_SONDAS` | `game/nucleo/depurar.js` |
| Espacio que se reparte al jugar (`ESPACIO`): un tramo de splats vacío reservado al construir (al final de `construir/18-reservas-dinamicas.part.js`, dentro del tramo que aparece poco a poco), del que mapas generados, entidades y el banco piden y devuelven tramos (`espacioPedir`, `espacioRecortar`, `espacioSoltar`). Los grandes piden `fila`: empiezan en una fila de 512 y salen del final, para que cada fila sea de una sola cosa y la ordenación pueda saltarla entera | `game/mundo/espacio.js` |
| Mapas (`MAPAS`: la isla y el mapa de prueba), cómo se escribe un mapa generado en su tramo (`mapaAbrir` … `mapaCerrar`, cursor `MAPA_POOL`; `mpCaja`, `mpRampa`, `mpEsfera`, `mpCopiar`) y el suelo y los choques del mapa de prueba | `game/mundo/mapas.js` |
| Terreno por celdas (`TERRENOS`): celdas de 16 m guardadas como datos (alturas, materiales y agua en una rejilla de 0,5 m, más sus piezas: copias de prototipos que forman parte del suelo, y sus cosas vivas). Los hilos generadores hacen sus splats (`terrenoCargar` → `terrenoPaso` los copia a un tramo de `ESPACIO`, con presupuesto por fotograma; `terrenoDescargar`). El suelo (`terrenoAltura`, bilineal) y los choques (cuestas de más de `TER_PENDIENTE`, piezas con `formaDe`/`formaSobre`/`formaEmpujar` de `entidades.js`) salen de los datos. Materiales en `TER_MATS`. Formato de archivo de una celda: `celdaABinario`/`celdaDeBinario` | `game/mundo/terreno.js` |
| De los datos de una celda a sus splats (`tpCelda`: suelo en discos tumbados y estirados cuesta abajo, agua en discos planos con la marca -72, matas de hierba con su peso de viento, piezas) y la copia de un prototipo (`splatsCopiar`). Funciones puras: también son el código de los hilos generadores (con `toString`), así que no pueden usar nada del juego | `game/mundo/terreno-puro.js` |
| Gestor de anillos (`terAnillo`, ajustes en `TER_ANILLO`): cada fotograma, para cada terreno con fuente, qué celdas tienen splats: las de menos de lo que se ve más un margen (con el centro adelantado según vas, o en `T.foco` si lo hay: otro sitio, como donde vas a aterrizar; `T.radio` lo achica, para preparar un sitio sin quitarle espacio al terreno en el que estás), las más cercanas primero; se quitan más allá, con histéresis; pide los datos a la fuente (también los de las vecinas, para que encajen) y olvida los muy lejanos. No pasa del radio que cabe en el espacio reservado; si se llena, se echa la más lejana. Mide los huecos a la vista (`T.huecos`) y lo que tarda en no haberlos tras un salto (`T.msListo`) | `game/mundo/terreno-anillos.js` |
| Lo vivo de cada celda (`c.cosas`: entidades, luces, sonidos y focos de mobs, con id fijo): se pone al recibir la celda sus splats y se quita al soltarlos (`terVivosPoner`, `terVivosQuitar`; lo puesto de cada una en `c.vivos`: `{ d, e, v }`). Editarlas: las entidades de las cosas llevan `e.cosa` y, al cambiarlas o borrarlas, sus datos se ponen al día (`terCosaSync`, `terCosaQuitar`); las luces, sonidos y focos tienen en el editor una marca (`terMarca`, `terMarcas`); crear desde el editor: `terCosaCrear`. Focos de mobs (`terFocosPaso`: llenar y reponer; los mobs de celdas sin cargar se van). Agua: su color animado cerca (`terAguaPaso`, desde `03-agua.part.js`) y si el personaje está dentro (`terrenoMojado`) | `game/mundo/terreno-vivo.js` |
| Lo vivo del mundo (`VIVOS`): luces (`vivoLuz`), sonidos (`vivoSonido`, clases en `VIVO_CLASES`) y focos que se ponen y se quitan al jugar. `estiloLuces` (visual/estilo.js) junta las luces cercanas con las de la isla y el shader usa las 12 más cercanas; `Snd.update` hace sonar cada clase según la fuente más fuerte (`vivosSonidos`) | `game/mundo/vivos.js` |
| Generador base (`genNuevo(params)`, `genCelda`): colinas, valle, charcas, pinos, rocas y cosas (faroles, hogueras, focos de slimes), todo por la posición y una semilla. Sus parámetros en `GEN_PARAMS` y recetas en `GEN_RECETAS` (banco, colinas, llano, vacío) | `game/mundo/generador.js` |
| Mundos (`MUNDOS`): terrenos grandes con su generador y lo editado encima, guardado por regiones de 8 × 8 celdas en `mundos/<nombre>/` (`mundo.json` + `r<rx>_<rz>.icr`; la lista en `mundos/indice.json`). Una celda sale de su región si está editada y si no del generador (`mundoFuente`); las regiones se leen al acercarse (`T.listo`). Cada mundo es un mapa (`MAPAS[nombre]`). Guardar (`mundoGuardar`) escribe con el servidor de desarrollo (`scripts/servir.mjs`: PUT `/__guardar/mundos/…`) o en una carpeta elegida. Su espacio se reserva al construir (`TER_RESERVA`; la primera vez se recarga solo) | `game/mundo/mundos.js` |
| Bruma en el borde de lo que se dibuja (en los terrenos por celdas): el mundo se funde con el cielo entre `desde` y `hasta` del radio (`ESTILO.bruma`, admin → Estilo). `brumaFrame` manda centro, radios y fuerza en `frame.style.br`; el motor la pinta en la pasada final (`islaBruma`, con el color del cielo tal como sale en pantalla: en `engine/cambios-nuestros.patch`) | `game/visual/bruma.js` |
| Mapa de calor de splats (`CALOR`; `/toggle heatmap`, `/heatmap scale <n o auto>` o admin → Estilo): cada medio segundo cuenta los splats visibles del búfer (`G.D`) por metro cúbico en una caja alrededor de la cámara (`calorContar`); va al motor como textura 3D (`frame.dens`, `islaDensidad` en el renderer, `u_sty3.w = 2` en el shader) y cada splat se pinta con el color de su casilla, en escala logarítmica hasta `CALOR.escala`. Leyenda arriba con las cifras (`calorLeyenda`) | `game/visual/calor.js` |
| Mapa del mundo: en un terreno con límites (un mundo, el banco), el mapa es una imagen 2D de un píxel por metro hecha desde los datos de las celdas (la cargada, la editada de su región o la del generador), pintada poco a poco desde donde estás y guardada; lo editado se apunta en `T.mapaCambios` (`terAvisar`) y se repinta al volver a abrirlo. Gira con la cámara; arrastrar, rueda (cierra en el zoom de partida: `mapaSalir`) y doble clic para volver a ti | `game/ui/mapa-mundo.js` |
| Zonas (`ZONA`): tu isla (la plantilla de siempre + tus entidades encima, `isla-ents1-isla`, puestas al arrancar con `zonasArrancar`), cada mundo (un continente) y los mapas de pruebas. Viajar entre zonas: `zonaIr(nombre, sitio)` tapa la pantalla, quita la zona de antes entera (`zonaQuitar`: terreno, entidades, mobs, cosas vivas e imagen del mapa), pone la nueva y espera a que no quede ningún hueco a la vista; al llegar bajas del cielo como al empezar (`ENTRADA`). Si se cambia de zona de otra forma (B, /tp a unas coordenadas), `zonaPaso` quita la de antes igual. El terreno por celdas carga con el radio entero aunque la entrada lo esté abriendo (`radioCarga(true)`) | `game/mundo/zonas.js` |
| Tu isla propia: la plantilla partida en trozos (`TROZOS`: la principal, siempre abierta, y cada islita por su tema) y cuáles tienes desbloqueados (`ISLA_PROPIA`, guardado en `isla-propia1`). Un trozo bloqueado no se ve (`ISL_U` con −2 en `carga-de-islas.js`), no se pisa ni choca, su hoguera no sube y no sale en el mapa ni en los teletransportes (`islitaAbierta`, `sitioBloqueado`). `/island` (en `ui/comandos-mundo.js`): ver, `abrir`/`cerrar <trozo|todo>`, `nueva`. Es la base de la guarida (trozos que se desbloquean, edificios con nivel): de momento todo empieza abierto | `game/mundo/isla-propia.js` |
| Bajar y subir entre tu isla y el mundo principal (`MUNDO_PRINCIPAL`) por una capa de nubes de verdad (`BAJADA`, `BAJ`). La capa (`BAJADA.capa`, `BAJ.grosor` m) tiene bultos de nube en 3D a tu alrededor (prototipos `nube_clara_*` / `nube_tormenta_*`, entidades sin guardar que mueve `nubesPaso` y que nunca se ponen entre la cámara y el personaje: `nubeTapa`); dentro, el cielo y la bruma toman el color de la nube (`bajadaCielo` en `mundo/cielo.js`, `bajadaBruma` en `visual/bruma.js`). Bajar (tranquilo): te tiras, caes viendo la isla alejarse, entras en las nubes claras y el planeador se abre solo; en lo más espeso se cambia de zona y sigues bajando por la capa del mundo (si no está listo, te quedas en lo espeso) hasta salir sobre su zona de aterrizaje (`meta.aterrizaje`, más hacia el lado por el que saltaste). Subir (el vendaval): las corrientes (prototipo `corriente`, en `meta.corrientes`) te suben por una tormenta: sacudidas de cámara (`bajadaSacudir` en `nucleo/bucle.js`), rachas, hojas, rayos y viento (`BAJADA.viento` en `audio/sonido.js`); sales bajo tu isla, por el lado que toca, y planeas hasta ella. Con el planeador abierto a la fuerza (`hero.planeoAuto`, `hero.planeoVy` en `jugador/jugador.js`) no hay habilidades, ataques ni B (`planeoForzado`). El cambio de zona va en `bajadaTraspaso` (las nubes de alrededor se mueven contigo): es donde irá el paso de servidor o sala del online. Para que no tire: al arrancar, bajo la pantalla de carga, se hornean los prototipos del mundo de abajo y se arrancan los hilos del terreno con los suyos (`bajadaPrecalentar`, desde `zonasArrancar`); y al saltar ya se genera el mundo alrededor de donde caerás (`bajadaPreparar`: `T.foco` = `bajadaDestino()`). Si vuelves a tu isla antes del cambio, se descarta (`bajadaSinDestino`) | `game/mundo/bajada.js` |
| Entidades que se ven desde lejos (prototipos con `opc.lejos`, como la columna de una corriente): van en filas propias del espacio y se sacan del radio de lo que se ve, en la ordenación (`entLejosRangos`) y en el shader (`u_isleFar` del motor, hasta cuatro tramos); con splats que no escriben profundidad (`nd`), la bruma tampoco las tapa | `game/mundo/entidades.js` |
| Portal de viaje (prototipo `portal`: uno en tu isla, `MAPAS.isla.entidades`, y otro junto a la aparición de cada mundo): F junto a él abre el menú de destinos; la pantalla de viaje (cielo de noche en pixel art, nubes, destino y barra de carga) | `game/ui/viaje.js` |
| Instancias (`INST`, `INST_TIPOS`): salas temporales que se generan al entrar y se borran al quedar vacías, cada una en un hueco lejos de todo (z 6000 + hueco × 1000). Crear (`instCrear(tipo, semilla)`: su plan), abrir (`instAbrir`: su terreno por celdas con la fuente del tipo y sus entidades, sin guardar), entrar y salir por la luz sin pantalla de carga (`instEntrar`, `instSalir`, `instViajePaso`; `instPreparar` la genera antes alrededor de la entrada), quién está dentro (`I.dentro`, `instDejar`), cofres (`plan.cofres`, ocultos o no) y premios, la ficha para el online (`instFicha`, `instDesdeFicha`) y la huella de lo generado (`instHuella`, `/instance same`). Caerte o morir dentro te saca (`instMorir`) | `game/mundo/instancias.js` |
| Tipos de instancia: «Cañones» (salas y pasillos en una rejilla, cristales, slimes, la llave en la sala final), «Flores gigantes» (prado con colinas, flores enormes, conejos, cofres) y «Orbes en el cielo» (minijuego de plataformas sin terreno, con tiempo; ganar saca el cofre de la llave) | `game/mundo/instancia-canones.js`, `instancia-flores.js`, `instancia-orbes.js` |
| Mapas de arte (`mapaArte(clave, def)`, `ARTE`): islas flotantes fijas hechas a partir de una imagen de referencia, cada una una zona (`/tp world castillo`, `amapolas`, `templo` o `huerto`) con su terreno por celdas (fuente `arteCelda`: altura, material y agua de la def, en coordenadas de la isla), sus piezas, sus entidades sin guardar y su dirección de arte (paleta, cielo, estilo, radio de vista), que `artePaso` pone al entrar y quita al salir. Ayudas: contorno con ruido, panza de roca, cúmulos y estrellas (prototipos crudos) | `game/mundo/mapas-arte.js` |
| «El castillo del alba», «Campo de amapolas» y «Templo colgante» | `game/mundo/mapa-castillo.js`, `mapa-amapolas.js`, `mapa-templo.js` |
| «El huerto de la mano»: perales, una mano de piedra que sostiene un astrolabio de latón, senda de losas. Hecho con el escultor del motor: formas (SDF) fundidas en grupo, surcos en negativo, hojas (`leaf`) y tubos finos (spaghetti), musgo y desgaste (`top`, `wear`, `grime`) y punteado pintado (`tex`) | `game/mundo/mapa-huerto.js` |
| Puertas de instancia (prototipo `puerta_instancia`: el marco es una entidad; hojas, candado, llave y luz se ponen a su lado sin guardar, `PUERTAS`) y las llaves (`LLAVES`, guardadas en `isla-llaves`, arriba a la derecha). Con llave, F: animación y se crea la instancia (tipo y semilla con azar propio de la puerta: `puertaSorteo`, o del servidor con el online); abierta mientras viva, cruzarla te mete. En un mundo: `meta.puertas` (`mundo.json`); en el mapa de prueba, en `ENT_PRUEBA` | `game/mundo/puertas.js` (prototipos de las instancias: `prototipos-instancias.js`) |
| `/world`: lista, `new <nombre> [lado] [receta] [param=valor]`, `go`, `save`, `gen param=valor`, `recipes` | `game/ui/comandos-mundo.js` |
| Banco de terreno (`BANCO`): un terreno de pruebas con el generador base (receta «banco»), de 64 m a 2 km. Su espacio (lo que cabe en los anillos) solo se suma a `ESPACIO` si se pide (`/stream bench <lado>`, guardado en `isla-banco`, recarga) | `game/mundo/banco-terreno.js` |
| Medir el mundo: `/stream` (búfer por tramos, vivos, memoria, celda), `/stream load` (lo que tardó cada paso, `CARGA_MED` en `nucleo/carga.js`) y `/route` (recorrido fijo de cada mapa, `MAPAS[m].ruta`, medido fotograma a fotograma; va en lugar de `stepHero` en `bucle.js`) | `game/ui/medir-mundo.js` |
| Prototipos (`PROTOS`): los moldes de las entidades (5 pinos, 3 rocas…), hechos una vez con un constructor propio al primer uso (`protoDatos`), centrados en su origen. Añadir uno: `proto(nombre, categoría, dibujo)`. Con `opc.luz` u `opc.sonido`, sus entidades dan luz o suenan (farola, bombillas, hoguera…). `/prototypes` los lista | `game/mundo/prototipos.js` |
| Prototipos del mapa de prueba (farolas, bombillas, esferas, cubos de referencia): se dibujan con `mpCaja`/`mpEsfera` a una lista (`mpLista`) en vez de al tramo del mapa (`mpProto`), y se ponen como entidades para poder editarlos | `game/mundo/protos-prueba.js` |
| Materiales del pincel (`PINCEL_MAT`: hierba y agua): manchas como prototipos de la categoría `pincel`; el agua lleva la marca -72 (reflejos del río, `opc.marca`) y su color lo anima `pincelAgua` desde `bucle.js` | `game/mundo/pincel.js` |
| Catálogo de la isla: piezas de la isla principal y de las islitas (capilla, santuario, plaza, cama, cajita de música, molino, cráneo, corral, palmeras, nenúfares…) como prototipos de la categoría `isla`. Se copian de `G.base` (prototipos `copia`) por zona y/o partes del rig, quitando el suelo (`catEsSuelo`), la hierba, la base, el agua y los árboles y rocas vecinos (`catVecinos`); la isla no cambia | `game/mundo/catalogo-isla.js` |
| Entidades (`ENTS`): copias de los prototipos con `{ id, proto, pos, giro, giroX, giroZ, escala, eje, capa, visible } (giro = Ry·Rx·Rz, `entRot`; `entMatriz` = giro × escala)`, cada una en su tramo de `ESPACIO` (`e.i`: su primer splat en el búfer). `entCrear`, `entCambiar`, `entBorrar`; `/entity`. Chocan con la forma de su prototipo (`choque`: cilindro, caja girada o varias cajas, `cajas`, que van en `e.formas`; `formaDe`, `entSuelo`, `entChocar`; cada forma se apunta en las casillas de 8 m que toca, `ENT_REJA`, y solo se miran las de la casilla del punto) y se guardan solas por mapa en el navegador (`isla-ents1-<mapa>`, con versión). Las de fábrica de cada mapa: `MAPAS[m].entidades()`; lo guardado apunta qué ids de fábrica había (`fabrica`), y las que se añadan a la fábrica después salen también | `game/mundo/entidades.js` |
| Capas de las entidades (`CAPAS`): 16 ajustes de aspecto (tinte, brillo, opacidad, pulso); la 0 no cambia nada, 1 seleccionada, 2 golpe, 3 fantasma, 4 oculta. El número de capa va en los bits 16–19 del tipo de cada splat y el shader del motor lee `u_capas` (en `engine/cambios-nuestros.patch`). `/appearance`, `/entity layer n` | `game/visual/capas.js` |
| Pasada previa del motor (`frame.prepass`, que el juego pone siempre): con el estilo con contorno, cada splat se calcula una sola vez por fotograma (posición, forma, color, luces y estilo) en una textura de 6 capas, un texel por splat en el orden de dibujo; las dos pasadas de dibujo (2×2 y contorno) solo hacen la proyección a su rejilla. Los shaders salen del de siempre, cortado por marcas (`prepassSources` en `shaders.mjs`); solo para el shader básico (sin agua, portales…, que siguen como antes). `globalThis.__inkPrevia = false` la apaga para comparar. Con `frame.softSkip` (el juego pone 2), lo transparente con los dos semiejes de más de esos píxeles no se pinta en la pasada 2×2, solo en la del contorno (`globalThis.__inkBlando` para comparar). Con `frame.edgeSamples` (el juego lo pone) se dibuja primero la pasada nativa y la 2×2 solo pinta a ≤2 píxeles de las siluetas contra el cielo: una máscara (`EDGE_FS` en `renderer.mjs`) marca esa zona en la profundidad y fuera rellena la profundidad con la nativa (`globalThis.__inkBordes` para comparar). Con `frame.nativeOnly` (el estilo nuevo, `/style new`, `ESTILO.nuevo` en `visual/estilo.js`) la 2×2 no se pinta: la máscara solo rellena la profundidad y el acabado se queda con el píxel nativo (`u_islaSolo`); el contorno es el del pixel art 3D (`u_t3a`, con `x = 2` se le quita la pendiente de la superficie y `w` es el salto en metros). En ese modo la pasada nativa lleva un 4.º destino con la normal de cada splat (eje corto de su covarianza, `islaNormal` en el shader de lectura de `prepassSources`; octaedro premultiplicado) y el acabado aclara u oscurece cada píxel en bandas según el sol (`islaLuzPx`, `u_islaSol` y `u_islaSol2` desde `frame.style.sol/sol2`) | `engine/src/webgl/pipeline.mjs`, `renderer.mjs` |
| Mobs (`MOBS`, `MOB_TIPOS`): el cerebro (qué deciden y cómo se mueven: `mobPaso`, `mobEmpujon`, `mobHijos`, `mobsSeparar` con rejilla) está en `compartido/mobs.js` y lo usan el juego (con `mobCtx`: `groundAt` y `jugadorCerca`) y el servidor; aquí, un tipo + su estado, dibujado con piezas (entidades que no chocan ni se guardan) que se vuelven a dibujar deformadas cada fotograma (`entPose`: escala por eje e inclinación). Los que salen siempre en un sitio del mapa: `mobFijo(clave, …)` (`MOB_FIJOS`); sin online, `mobFijosReponer` pone los que faltan cuando su celda ya está y no estás encima, y los muertos vuelven a los `MOB_FIJO_VUELVE` s. Daño: `mobGolpe(punto, radio, daño, { empuje, fuente, cada })`; las habilidades que duran se miran en `mobFuentes`, las de un golpe lo llaman donde ocurren. `/mob` | `game/mundo/mobs.js` |
| El slime: 3 tamaños × 4 colores (prototipos «crudos», con piel semitransparente), saltos con muelle de aplastar y estirar, se parte al morir. Zona «slimes» del mapa de prueba | `game/mundo/mob-slime.js` |
| Títeres: los otros personajes (los jugadores del online). Cada personaje de `CHARS` se copia del rig a prototipos, uno por pieza con su origen en la articulación (`tit_<id>_<pieza>`, `TIT_PIEZAS`; el parapente, `tit_parapente`), y cada títere es una entidad por pieza que se vuelve a estampar cada fotograma con la misma cuenta que tu personaje, más sencilla (andar, saltar, caer, planear). Quien lo mueve pone `t.pos`, `t.faceObj`, `t.suelo` y `t.planea`; la velocidad sale sola. Su nombre va encima como texto (`#titNombres`). `titereCrear`, `titereBorrar`, `titeresPaso` (desde `bucle.js`). `/clones N [personaje]`: títeres que andan, saltan y planean solos (`CLONES`) | `game/personajes/titeres.js` |
| Esqueleto con piel y tela (`rigDef`, `rigNuevo`, `rigPaso`, `rigEstampar`): un prototipo `copia` hecho de varias piezas (prototipos), cada splat pegado a hasta 4 huesos (`D.piel`). Los huesos van con giros respecto al padre (`R.rot`, Euler Ry·Rx·Rz), desplazamientos (`R.off`) o un giro ya hecho (`R.loc`, lo que sale de la cinemática inversa). Las telas (`telas`: falda, manto, jirones) son rejillas de puntos con verlet: tiran hacia su forma pegada al cuerpo (`rig`, por fila), caen, les da el viento y el soplo de `R.empuje`, y chocan con cápsulas de los huesos (`choques`, por grupo) y con el suelo; cada tramo de la rejilla es un hueso más. `rigEstampar(R, e, vis, capa, corte)` deforma y escribe en el búfer (`corte`: deshacerse) | `game/mundo/rig.js` |
| El Custodio velado (`custodio`, mob de élite, 2,7 m): sus piezas (`cus_*`), su esqueleto y telas (`rigDef('custodio')`), las poses clave (`CUS_CLIPS`: `{ hueso: giro, '@hueso': desplazamiento, '#pieD': dónde va el pie, '=espada': puño y giro de la espada, '=manoI': la izquierda en la espada }`, con su curva) y `cusPosar` (piernas y brazos con cinemática inversa de dos huesos; la espada, justo en el puño). Andar es una capa encima de la guardia (`cusAndar`, con `m.fase`). Los momentos de cada ataque (`cusAtaque`) ponen el polvo, el temblor, la estela, el viento en la ropa y miran si la hoja (`cusHojaToca`) o la onda (`cusOnda`) te dan (`cusDar`: empujón y `hero.aturdido`; la voltereta y el dash lo esquivan). Muere despacio (`muerteLarga`: `mobDano` no lo quita). Su túmulo (`cus_tumulo`) y su sitio en el Huerto (`HUE.custodio`, `mobFijo`). El cerebro, en `compartido/custodio.js` (`pasoCustodio`, `CUS_ATAQUES`, `golpeCustodio`, `muereCustodio`); con online lo mueve el servidor y su estado viaja con el ataque dentro (`mobEstCodigo`) | `game/mundo/mob-custodio.js` |
| Animales: la fauna de las islitas como un mob (`animal`) con la especie elegible (`ANIMALES`); cada especie es un prototipo copiado de uno de sus bichos (`CRE`, partes del rig `cr*`). Pasean, huyen de ti y, al golpearlos, salen corriendo | `game/mundo/mob-animal.js` |
| Editor (`ED`, `/editor` o F2): cámara propia que orbita un foco (WASD/QE con el clic derecho pulsado), elegir con un rayo contra la caja de cada entidad (también las piezas de un mob, `e.mob`: el mob se congela mientras está elegido y se mueve con `mobMover`). Tres herramientas (`ED.modo`: mover, girar, escalar) con su gizmo de vóxeles, o con G/R/S siguiendo al ratón; todo pasa por `edOpEmpezar`/`edOpMover`/`edOpAcabar` y el estado que se cambia es `edEstado` (pos, giro, escala, `eje` = escala por ejes, capa, visible). Crear, borrar, copiar y pegar usan `edDatos` (vale para entidades, mobs y cosas de celdas); deshacer guarda pasos `cambiar`, `crear`, `borrar` y `grupo` (varios a la vez). Shift+clic elige varias (`ED.multi`; `ED.sel` es la principal): se mueven, giran, escalan, copian y borran juntas (`edOpOtros`). En un terreno por celdas, lo que se crea es una cosa de su celda (un mob, un foco de un mob). `edPaso` va antes de `G.stage.update` en `bucle.js`, para que el gizmo use la cámara de este fotograma. Los gizmos, las esquinas y la rejilla son prototipos (`ed_*`) puestos como entidades que no se guardan, acercados a la cámara para quedar siempre delante (`edDelante`). Lo seleccionado se resalta con `capaVer` (la capa que se ve, sin guardarla) | `game/editor/editor.js` |
| Paneles del editor: barra de herramientas, biblioteca (una entrada por familia de prototipos, `edFamilia`: `pino_1`…`pino_5` = «pino»; y una por tipo de mob; se arrastran al mundo) y propiedades (variante, números de lo elegido; de un mob, las `props` de su tipo y la vida; todo con deshacer) | `game/editor/editor-paneles.js` |
| Pincel del editor (P): pinta un material en una rejilla de `PINCEL_PASO` (una mancha por celda), Shift borra; un trazo = un paso de deshacer (`trazo`) | `game/editor/editor-pincel.js` |
| Terreno del editor (T, `ED.ter`): esculpir (subir, bajar, suavizar, allanar), pintar material y poner o quitar agua en los terrenos por celdas. Cada fotograma con el ratón pulsado da una pincelada (`terEdPincelada`): cambia puntos de la rejilla con `terPuntoPoner` (en todas las celdas que los comparten) y pide rehacer solo las celdas cuyos splats los usan (`terrenoEditado` → `terrenoRehacer`: la celda vieja se ve hasta que llega la nueva). Un trazo = un paso de deshacer (`terreno`: cómo estaban y cómo quedan las celdas tocadas). El punto bajo el ratón sale de avanzar por el rayo contra el suelo (`terEdRayo`); el anillo, de vóxeles que siguen el suelo | `game/editor/editor-terreno.js` |
| Lo del mundo en el editor: marcas de las luces, sonidos y focos (`ed_marca_*`) y su panel (paso de deshacer `cosa`), lista (L) con buscador, capas (K: esconder mientras se edita, elegir todas las de una), guardar y cargar las entidades del mapa en un JSON, miniaturas de la biblioteca (dibujadas a mano desde los splats del prototipo) | `game/editor/editor-mundo.js` |
| Menús de ajustes, admin y música | `game/ui/menus.js`, `game/ui/ajustes-graficos.js` |
| Lo guardado (el único sitio que toca `localStorage`): dos grupos con su versión, **equipo** (gráficos, sonido, música, voz, estilo, chat, depurar, banco: se queda en el navegador) y **progreso** (personaje, grimorio, llaves, isla propia, entidades de cada mapa, posición: irá al servidor). Cada clave va como `isla-<grupo>.<clave>`; al arrancar se lee todo a memoria (`GUARDADO`) y se pasan a su grupo las claves sueltas de antes. `guardadoLeer`, `guardadoJSON`, `guardadoPoner`, `guardadoQuitar`, `guardadoClaves`, `guardadoGrupo` (un grupo entero como objeto). Una clave nueva de progreso: añadirla a `GUARDADO_PROGRESO` | `game/nucleo/guardar.js` |
| Arranque, estado global, bucle principal | `game/nucleo/` |
| La red (la única parte del juego que conoce Colyseus): sin servidor, en solitario (`RED.estado` `solo`); el online se enciende (`RED.quiere`) con `/online on` (el servidor de este equipo, :2567), `/online ws://…`, `?servidor=…` en la dirección o, sin pedirlo, en la web del juego (`RED_POR_DEFECTO`). Cada mapa del mundo tiene su sala `mundo` (`redSalaDe`); tu isla, el banco y las instancias no (`privado`). `redPaso` cambia de sala solo al cambiar de zona; al bajar, `bajadaPreparar` ya entra en la sala de abajo en segundo plano (`redPreparar`), y en `bajadaTraspaso` solo se empieza a usar. Entra con su nombre (`/name`, guardado en el progreso), su personaje y la versión del protocolo; pone en hora el reloj común cada 10 s; si se cae, Colyseus reintenta y, si no, se sigue en solitario y se vuelve a probar cada 15 s. El resto del juego usa `redEnviar`, `redBytes`, `redAlRecibir`, `redJugadores`. `/ping`. En la pantalla de carga avisa de si el servidor está encendido (`redAvisoCarga`: pregunta a /salud). Al medidor de arriba a la izquierda le añade el ping y los paquetes por segundo (`redMedidor`). `/tp <jugador>` lleva a cualquiera de tu sala (`redOtros`; dónde está se le pregunta al servidor: `redDonde`) | `game/red/red.js` |
| Los otros jugadores: tu estado sale 20 veces por segundo (ESTADO; con la bandera tp si saltas más de 5 m); de cada FOTO del servidor (los cercanos), cada remoto guarda un búfer con la hora común en que se mandó cada posición y se dibuja en el pasado entre dos (o en línea recta, como mucho 250 ms, si faltan; un salto se pone sin interpolar). El retraso (colchón) es de cada remoto: lo que tardan en llegar sus posiciones, más 15 ms, entre 60 y 400, y cambia poco a poco; lo que se dibujó mal se corrige en unas décimas (`r.err`). La animación usa la velocidad del tramo (`t.velObj`). Cada remoto es un títere con su personaje y su nombre (gris si se le ha caído la conexión) y está en `jugadores` (`r<id>`); se quita si deja de llegar 1,2 s. Medir: `REM` (fotos y bytes) | `game/red/remotos.js` |
| El chat del online: lo que dices (no los comandos, que son solo tuyos) va a tu sala (`redChat` desde `chatEnviar`); el servidor lo vigila (`vigilarChat`: una línea por segundo, 200 letras, sin caracteres de control) y lo reparte con el id corto de quien habla. Lo de los demás sale en el chat con su nombre y en un bocadillo (`.boca`) sobre su títere, letra a letra y con la voz de su personaje (`Snd.voz(letra, pj, tono, vol)`), siempre como texto. `/mute nombre` (guardado en el equipo) | `game/red/chat-red.js` |
| Las instancias del online: abrir una puerta con llave en una sala del mundo se le pide al servidor (`redPuertaAbrir`), que sortea tipo y semilla (`compartido/instancias.js`), crea la sala `instancia` y pone la puerta en el estado (`puertas`). Cada fotograma (`puertasRed`) el estado manda: una puerta abierta allí se abre aquí con su instancia (`I.sala`; sin llave si la abrió otro: `puertaAbrirOtro`) y una que ya no está se cierra. Dentro, la sala es la de la instancia (`inst:<id>`, por id), con las posiciones respecto a su centro (`redOrigen`) y los cofres abiertos en su estado (el premio, para quien lo abre). Se cierra 2 s después de quedarse vacía. Sin servidor (o sin respuesta en 5 s), como siempre | `game/red/instancias-red.js`, `servidor/salas/instancia.js` |
| La hora y el clima de la sala: en una sala del online son los de su estado (`horaDesfase`, `horaParada`, `horaDia`, `clima`); `cieloRed` (desde `stepWeather`) los aplica cada fotograma y manda a la sala lo que cambies a mano (`/time`, `/weather`, menú de admin), como mucho dos veces por segundo, viéndolo ya mientras llega (`CIELO.pend`). A los demás les sale quién lo cambió. Sin sala, como siempre. La duración del día y dormir siguen siendo locales | `game/red/cielo-red.js` |
| La ventana del nombre: sale sola la primera vez (hasta elegir uno: `nombreElegido`), y con `/name`; se queda con las teclas mientras está abierta (el chat, los menús y el grimorio la miran: `NOMBRE.abierta`). `nombrePoner` guarda el nombre y vuelve a entrar en la sala con él | `game/red/nombre.js` |
| Los mobs del online: en una sala del mundo (`mobsRedOn`) los mueve el servidor (`servidor/mobs.js`, `MobsSala`). Al entrar se quitan los de aquí y se le avisa de los focos conocidos (`mobsFocos`: los del terreno y `MOB_FIJOS`) con su rejilla de alturas (`mobsRejilla`); de cada foto de mobs (10 por segundo, los cercanos) sale un mob de aquí con `m.red` (tipo y opciones del estado de la sala, `mobs`) que su tipo dibuja como siempre, pero movido por `mobRedMover` (160 ms en el pasado, entre dos fotos). Los golpes (`mobDano` → `mobsRedGolpe`) van en grupo cada 100 ms; aquí solo el destello. Los de aquí que aparecen con la sala puesta (`/mob`, editor) se mandan (`crear`) y se quitan; mover uno del servidor (`mobMover` → `mobsRedMovido`) o borrarlo (`edQuitar`, `/mob clear` → `mobsRedBorrar`) también. Al salir de la sala vuelven los de aquí (`mobsLocalesVolver`) | `game/red/mobs-red.js`, `servidor/mobs.js` |
| Las entidades del online (lo puesto a mano): los pasos del editor (`edApuntar`, `edDeshacer` → `entRedPaso`) y `/entity` marcan sus entidades (`entRedMarcar`); quietas 300 ms y sin arrastrar, van a la sala (`TXT.ent`, estado `ents`). Las de los demás se ponen igual aquí (`entRedPasoFotograma`): cambiando la que ya hay (sin tocar su celda: `sinSync`) o creando una aparte (`red:<id>`); lo de antes se apunta (`ENTR.orig`) y es lo que se guarda (`entRedOriginal`, `entRedBorradas` en `entDatos`) y lo que vuelve al salir (`entRedVolver`). Con online, las entidades nuevas llevan un trozo al azar en el id | `game/red/ents-red.js` |
| Vida y PvP en el online: la vida la lleva el servidor (`Jugador.vida`; `combate`, `danar` y `curar` en `servidor/salas/mundo.js`, `vigilarJug`). Lo que te quita un mob se le dice (`pvpRedDano`); tus golpes a otros jugadores los detecta `mobGolpe` igual que con los mobs (`jugGolpe` → `pvpGolpe`, en tandas cada 100 ms) y los proyectiles se paran en ellos (`jugToca`). Solo valen donde hay PvP (`pvp`: no en las salas `isla`) y entre jugadores cercanos. Al golpeado le llega `{ golpe }` y, si cae, a todos `{ muere, por }`. `pvpPaso` sigue la vida del estado; al cambiar de sala se lleva la que tenías (opción `vida`) | `game/red/pvp-red.js` |
| Los gestos y el personaje en el online: la pose de los gestos de tu personaje (`POSE` de personalidad.js, menos la de reposo: `GESTO_CAMPOS`) va a la sala (`TXT.gesto`) cada 150 ms mientras hay gesto; los demás la suman a tu títere (`t.gestoObj`, suavizada en `titPosar`). Cambiar de personaje lo dice al servidor (`TXT.pj`, en el estado) y los demás rehacen tu títere (`remotosPaso`, `t.pjN`) | `game/red/gestos-red.js` |
| Las islas en el online: con el online, tu isla es una sala (`isla:<dueño>`, `islaSala`; dueño = `duenoDe(islaSecreto())`); al entrar mandas su ficha (`entDatos('isla')` y los trozos bloqueados). `/visit <jugador>` mira en el servidor quién está en su isla (`GET /islas`) y entra en su sala: tu isla se monta con su ficha (`islaMontar`), sin guardar nada mientras tanto (`islaVisitando` en `entGuardarLuego` e `islaPropiaGuardar`); al acabar (se va el dueño: código 4100, `/visit home`, sales de la isla) vuelve la tuya (`islaDesmontar`). `/island private on|off` la cierra a visitas. En el servidor, solo el dueño cambia cosas (`puedeEditar`) | `game/red/islas-red.js`, `servidor/salas/isla.js` |

## Rendimiento

El perfil y la prueba automática están en `game/ui/rendimiento.js`; el panel que lo enseña (gráfica, CPU/GPU, tirones con su causa y «Copiar resumen»), en `game/ui/panel-rendimiento.js`. Para medir una parte nueva del fotograma, pon
`perfMark('nombre')` justo después de ella. Lo medido y lo propuesto está en `docs/rendimiento.md`.

## Mapas que se generan al ir

La isla se construye entera al arrancar en un único bloque de splats. Los demás mapas no: piden un tramo a `ESPACIO`
(splats vacíos, alpha 0) y se escriben ahí la primera vez que vas (`/tp world prueba`, ~40 ms); al quitarlos lo devuelven.
Cosas a saber:
- La reserva de `ESPACIO` tiene que hacerse **antes de `B.finish`** y con alpha normal (los splats con alpha casi 0 se descartan
  al construir); se ponen a 0 en `setup()`.
- Cada splat son 16 números en `G.D`: posición (0–2), alpha (3), covarianza (4–6, 8–10), color empaquetado (7, de
  `PACK`), tipo y banderas (11). Tras escribir, marcar sus filas en `G.stage.rows` (512 splats por fila).
- El color se elige al escribir (`tonoMapa`: rampa de la paleta según la cara mire al sol), porque el sombreado del
  constructor ya no está. La luz del personaje sí los ilumina.
- El suelo y los choques no miran los splats: son formas simples (`PRUEBA.coll`: cajas, rampas y cilindros) que
  `groundAt` y `collide` usan cuando estás dentro del mapa.
- El mapa está partido en trozos de 8×8 (`TROZO`, `PRUEBA.trozos` con su tramo de splats): es la base para cargar y
  descargar por trozos al moverse, que aún no se hace.

## Terreno por celdas

El terreno grande (continentes, el banco de pruebas) no se escribe como splats: se guarda como datos y los splats se
generan al cargar cada celda. Cosas a saber:
- Una celda son 16 × 16 m: alturas y materiales en sus 33 × 33 puntos (el borde se repite en la vecina, igual en las
  dos) y una lista de piezas (`{ proto, x, z, dy, giro, escala }`). Las alturas van en cm (`terCuantizar`), así el
  archivo (`celdaABinario`) las guarda exactas.
- Los splats salen siempre iguales: el azar va por la posición en la rejilla del terreno (`tpAzar`), no por celda, y
  cada celda se genera con 2 puntos de margen de sus vecinas. Generar dos celdas por separado da lo mismo que una
  grande: no hay costuras.
- `tpCelda` corre en los hilos generadores. No puede usar nada del juego: todo lo que necesita (paleta, materiales,
  sol, prototipos) va en su entrada o se manda al hilo una vez.
- El suelo y los choques miran los datos aunque la celda no tenga splats todavía; si el terreno tiene fuente y faltan,
  se piden en ese momento (así nunca te caes tras un teletransporte).
- Un terreno con fuente (`terrenoNuevo(…, { fuente, limites })`) no se carga entero: lo lleva el gestor de anillos.
  Para un terreno nuevo basta con escribir su fuente (el generador base, o un mundo: su región y si no el generador).
- Editar: `terPuntoPoner` cambia un punto en todas las celdas que lo tienen y `terrenoEditado` avisa al terreno
  (`T.alEditar`: el mundo apunta la región para guardarla) y rehace los splats. Una celda editada no se olvida al
  alejarse (`c.editada`).
- Piezas o cosas: una pieza es parte del suelo (sus splats van con los de la celda, choca, no se mueve ni hace nada);
  una cosa es algo vivo con id fijo (`c.cosas`): una entidad (se puede cambiar o borrar; si su prototipo da luz o
  suena, también), una luz, un sonido o un foco de mobs. Todo eso existe solo mientras la celda tiene splats.
- El agua es una altura por punto (`c.agua`, NaN donde no hay): se dibuja donde queda por encima del suelo, debajo no
  crece hierba, el personaje se moja dentro (`terrenoMojado`) y su color se anima como el de los charcos.
- La hierba de las celdas se mueve con el viento en el shader, como la de la isla: la marca de fondo (-71) con peso
  de viento (campo 14) basta; en el campo 15 lleva la altura de su pie menos 0,15 (para apartarse solo si vas por el suelo).
- Las listas fijas del shader (12 luces) eligen lo más cercano de todo lo que hay: da igual cuántas luces tenga el
  mundo.

## Mapas de arte

Islas flotantes de prueba con su propia dirección de arte (`game/mundo/mapas-arte.js`). Cosas a saber:
- La paleta: los colores de arte (`PAL_ARTE`, con nombre) van detrás de los 64 de siempre en `PAL_TODO` (`PA.nombre` es
  su índice, `PACK_TODO` sus colores empaquetados). El constructor de prototipos, los hilos del terreno y los efectos
  usan `PAL_TODO`. Lo que se pinta sigue siendo de 64 colores: cada mapa elige los suyos (`arte.paleta`, más los del
  personaje) y `arteAplicar` los pone en `G.world.pal` al entrar; al salir vuelve la de antes.
- Cielo, estilo y vista por zona: `SKY_ZONA` sustituye la tabla del cielo (`SKY_BASE`), `ESTILO.pal`/`luz`/`bruma` se
  mezclan con los del mapa y `ZONA_VISTA.radio` (999) hace que se cargue la isla entera, sin bruma.
- El borde: donde la altura es null va el material «vacío» (`TER_VACIO`, de `TER_NADA`): no se dibuja y
  `terrenoAltura` da null (te caes). Una celda sin splats queda lista sin pedir espacio.
- Un terreno pequeño que cabe entero en el espacio reservado se carga entero (`terAnillo`, `T.limites`), y cada
  terreno puede tener su separación de splats (`terrenoNuevo(…, { lat, hierba })`).
- Lo grande (castillo, templo) es escultura y cuesta segundos la primera vez; lo enorme o lejano (la panza de la isla,
  nubes, niebla, cascadas, la piel de la columna del templo) es crudo (splats calculados a mano), que sale en
  milisegundos. Los materiales nuevos se registran con `terMaterial(def)`.

## Instancias

Una instancia es una zona más (`MAPAS[id]`, `temporal: true`) que no se guarda: todo sale de su tipo y de una
semilla. Cosas a saber:
- Lo que decide la semilla se hace una vez (`plan`, con `instAzar`, siempre en el mismo orden); lo de cada punto, por
  la posición (`tpAzar`, `instMancha`) **dentro de la instancia**, no del mundo: la misma semilla da lo mismo en
  cualquier hueco. `/instance same <tipo> <semilla>` lo comprueba.
- Su terreno es un terreno por celdas como el de un mundo, con la fuente del tipo; lo que tenga luz o se mueva va
  como cosa de la celda o como entidad, sin guardar. Un tipo con `sinTerreno` es solo entidades.
- Entrar y salir no tienen pantalla de carga: se tapa con luz, se cambia de zona y se espera a que esté lo de
  alrededor (normalmente ya está: se preparó al meter la llave).
- Se borra cuando no queda nadie dentro (`I.dentro`); mientras viva, su puerta sigue abierta y se vuelve a la misma.
  Con el online, lo que habría que repartir es su ficha (`instFicha`).

## Recetas

**Añadir un objeto o un mob nuevo** (casa, caseta, árbol, bicho…): siempre como **prototipo + entidades**, nunca
con splats sueltos dentro de `buildWorld`. El molde va en `game/mundo/prototipos.js` con `proto(nombre, categoría, dibujo)`
(dibujado en el origen, el suelo en y = 0, mirando a +z) y cada copia en el mundo es una entidad (`entCrear`, o una
línea en la lista del mapa, como `ENT_PRUEBA`). Así sale solo en `/prototypes`, en `/entity` y, más adelante, en la barra del
editor. Un mob es un tipo en su propio archivo (`mobTipo(nombre, { crear, paso, radio, alto, golpe, morir })`, como
`mob-slime.js`) cuyas piezas son prototipos; los que necesitan transparencias o deformarse usan prototipos `crudo`, y los copiados de la isla, `copia`. Solo es excepción lo que no es un objeto (terreno,
agua, cielo, efectos).

**Añadir una islita nueva** (por ejemplo, `volcan`):
1. `game/mundo/geografia.js`: una entrada en `ISLETS` (`[x, z, radio, altura, 'volcan']`), su nombre en `ISLE_NAME` y su descripción en `ISLE_DESC`.
2. `game/mundo/construir/01-terreno-e-islitas.part.js`: el color del suelo en `TH`, y una línea `//@include islitas/volcan.part.js`.
3. `game/mundo/construir/islitas/volcan.part.js`: `if (th === 'volcan') { … }` con su decoración.
4. `game/mundo/construir/10-base-de-las-islas.part.js`: su borde en `THEME_EDGE` (lo que cuelga por los lados).
5. Si lleva animales: `game/mundo/construir/08-fauna-modelos.part.js` (dónde y cuáles).
La hoguera, el teletransporte de admin y el nombre en el mapa salen solos de `ISLETS`.

**Añadir un mapa**: una entrada en `MAPAS` (`game/mundo/mapas.js`) con `nombre`, `dentro(x, z)`, `aparicion()`,
`sitios()`, `ruta()` (el recorrido de `/route`) y, si se genera al ir, `generar`, `quitar`, `cargado` y `ms`. Ponlo lejos de los demás (el de prueba está en
z 2000). `/tp world <nombre>` y la caída al vacío (vuelve a su aparición) salen solos; su suelo y
sus choques, no: añade su comprobación al principio de `groundAt` y `collide`, como `enPrueba`.

**Añadir un tipo de instancia**: un archivo `game/mundo/instancia-<tipo>.js` (incluido en `main.js` tras
`instancias.js`) con `instTipo(clave, { nombre, lado, plan, fuente, altura, entrada, entidades, sitios, ruta, paso,
salir })` (ver la cabecera de `instancias.js`); los cofres van en `plan.cofres` y sus objetos, como prototipos en
`prototipos-instancias.js`. Para que salga en las puertas, su clave en `PUERTA_TIPOS` (`puertas.js`).

**Añadir una habilidad**: su ficha en `game/combate/catalogo-habilidades.js` (`ABIL`), su icono en
`game/ui/iconos-voxel.js` (`VOX`), lo que pasa al lanzarla en `game/combate/lanzar-habilidades.js` y, si dura en el
tiempo, lo que hace cada fotograma en `game/combate/efectos-de-habilidades.js`. Escríbela para el que lanza (`LZ`, `ABX`,
`fwd()`; nunca `hero`) y con `cdOk` (o un `habAviso` donde empiece): así los demás del online la ven igual sin tocar nada.

**Añadir un comando de chat**: una llamada a `cmd([nombres], uso, ayuda, args => respuesta, opcionesParaTab)` en
`game/ui/comandos.js`; sale solo en `/help` y en las sugerencias. Para una capa que se enciende y se apaga, mejor una
línea en `VER` (mismo archivo): `nombre: [grupo, qué es, () => ¿encendida?, on => ponerla]`, y sale en `/toggle`.

**Añadir un personaje**: su modelo en `game/mundo/construir/16-otros-personajes.part.js` (sufijo `@N`), su ficha en
`CHARS` (`game/personajes/personajes.js`), su retrato en `game/ui/iconos-voxel.js`, su paleta de parapente en
`game/personajes/parapente-formas.js`, sus sonidos en `game/audio/sonido.js` y su personalidad (saludo, aburrimiento,
ojos, rastro y huellas) en `game/personajes/personalidad.js` y su grimorio de salida en `PRESETS`
(`game/combate/catalogo-habilidades.js`), con la misma clave que su `id` (también su voz en `VOCES`).

## Siguiente paso posible

Pasar a módulos ES de verdad (`import`/`export` en cada archivo) daría archivos independientes y errores más
claros, pero obliga a reescribir cómo se comparte el estado (`G`, `hero`, `cam`…). Se puede hacer poco a poco,
empezando por las partes más aisladas (audio, catálogo de habilidades, iconos).
