# Cambios

## 0.5.5 — 11 de diciembre de 2026

- New: los demás ven tus habilidades (y tú las suyas)
- New: los mobs los mueve el servidor: todos ven los mismos slimes y animales
- New: golpes, muerte y división de los slimes, iguales para toda la sala
- New: lo que pones a mano (mobs, objetos, editor) se ve en tu sala
- New: los demás ven tus gestos (sentarse, dormir…) y tu cambio de personaje
- New: aviso en el chat de quién entra, quién se va y quién pierde la conexión
- New: tu isla es una sala online: los demás pueden visitarla mientras estás dentro (/visit)
- New: /island private on|off para cerrar tu isla a visitas
- Perf: los mobs quietos no se mandan en cada foto (la mitad de datos)
- New: npm run carga -- 50 --mobs 60 --habilidades

## 0.5 — 11 de diciembre de 2026 (multijugador lite)

- New: online: servidor propio (Colyseus) y salas por mapa de hasta 50 jugadores
- New: ves a los demás jugadores moverse, con su personaje y su nombre encima
- New: chat compartido con bocadillo y voz sobre quien habla (/mute para silenciar)
- New: instancias compartidas: si alguien abre una puerta, los demás entran en la misma
- New: hora y clima comunes; si alguien los cambia, cambian para toda la sala
- New: ventana para elegir tu nombre la primera vez (/name)
- New: /tp world, /tp player y /tp x z; ping, paquetes y posición arriba a la izquierda
- New: aviso en la carga de si entras online u offline
- New: el juego en game.alvaro.cloud y el servidor en ws-game.alvaro.cloud
- Change: los comandos se llaman en inglés (los textos siguen en español)
- Fix: los demás jugadores se mueven suaves aunque el ping varíe

## 0.4 — 11 de diciembre de 2026

- New: terreno por celdas, generado en otros hilos y cargado alrededor tuyo
- New: mundo «principal» (Las tierras de abajo, 1280 m)
- New: bajas al mundo tirándote de tu isla, entre nubes en 3D
- New: corrientes de viento que te suben a tu isla por una tormenta
- New: agua, luces, sonidos y mobs en las celdas del terreno
- New: editor de terreno: esculpir, pintar material y poner agua
- New: mundos guardados en archivos (/mundo, npm run serve)
- New: portal de viaje y pantalla de viaje entre zonas
- New: bruma en el borde y mapa del mundo en 2D
- New: tu isla partida en trozos que se pueden bloquear (/isla)
- New: instancias: salas temporales que se generan con una semilla
- New: puerta con candado y llaves; dentro, cofres con premio
- New: tres instancias: «Cañones», «Flores gigantes» y «Orbes en el cielo»
- New: entrar y salir de una instancia por la luz, sin pantalla de carga
- New: mapa de calor de splats (/ver calor) y herramientas de medida (/stream, /ruta)
- Buff: ordenar cuesta según lo que se ve, no según el tamaño del mundo
- Fix: la primera bajada y la primera instancia ya no dan un tirón

## 0.3 — 10 de diciembre de 2026

- New: mapa de prueba, aparte de la isla (/tp mapa prueba)
- New: editor (F2): elegir, mover, girar y escalar en tres ejes
- New: biblioteca del editor con piezas de la isla y prototipos
- New: pincel de hierba y agua en el editor (P)
- New: entidades que chocan y se guardan solas por mapa
- New: capas de aspecto para las entidades (/aspecto)
- New: el slime, primer mob, y animales como mobs
- New: entrada al mundo cayendo del cielo
- New: modo debug (F8) y comando /ver para las capas
- New: panel de rendimiento nuevo
- UI: novedades automáticas en la pantalla de carga
- Visual: ciclo de día y noche y barquito en la pantalla de carga
- Change: el mundo aparece poco a poco a tu alrededor
- Fix: el suelo del mapa de prueba ya no baila ni hace rayas

## 0.2 — 9 de diciembre de 2026

- New: chat con bocadillos, voz y comandos (Enter, /help)
- New: grimorio propio para cada personaje
- New: rincón del descanso con cama y cajita de música
- New: dormir acelera el tiempo ×30
- New: volver a base con B
- New: cada personaje con su personalidad, rastro y huellas
- New: pantalla de carga en pixel art con marea y barquito
- Visual: imagen más estable y personaje con contorno y luz
- Visual: cascada de la isla como cortina de agua
- Visual: viñeta en los bordes, más de noche
- Change: atrás en el parapente frena y gana altura
- Change: solo cuatro hechizos mueven el mundo
- Fix: el primer plano de la cámara entra solo

## 0.1.12 — 8 de diciembre de 2026

- Pixel art 3D: fuera el **grano** de noche (eran los puntos que parpadeaban en el suelo); la **viñeta** pasa a ser suave
  y apagada por defecto (máximo 0,3).
- Iluminación nueva: el parpadeo de farolillos, hogueras y la luz del personaje es ahora lento y pequeño. Si era rápido,
  la imagen con paleta y tramado saltaba de color en cada fotograma.
- Las cáusticas van solo en el agua (antes también en el lecho del río) y los brillos de borde solo en aristas claras.

## 0.1.11 — 7 de diciembre de 2026

- Admin → Estilo → **Pixel art 3D (estilo t3ssel8r)**, aparte y apagado por defecto. Basado en el artículo de David
  Holland ("3D Pixel Art Rendering"), el shader de contorno y brillos de godotshaders y el vídeo de Dylearn:
  - **cámara pixel-perfect** (los píxeles no "nadan" al moverte; la imagen se desplaza la fracción que falta);
  - **contorno** de un píxel en el borde exterior de cada cosa, en un tono oscuro de su color, y **brillos de borde** en
    las aristas convexas del lado de la luz;
  - **hierba en manchas**: cada brizna toma su verde según la zona (manchas grandes) mezclado con el suyo, en vez de al
    azar (se deshace al apagarlo);
  - **olas del agua**, **brillo del personaje**, **sombras de nubes** de día y **viñeta y grano** de noche.

## 0.1.10 — 7 de diciembre de 2026

Segundo bloque del estilo visual (admin → Estilo). Todo opcional: con Original y los interruptores en viejo, como antes.

- **Fuera la luz roja del farol sobre la hierba**: al pasar por la hierba el personaje ya no la tiñe (se quitaron la luz
  del farol sobre la hierba y el brillo pintado en el suelo).
- **Shader nuevo**, ajustes añadidos:
  - **Dureza del píxel**: quieto, la imagen se suaviza como cuando te mueves (la cámara se mueve una fracción de píxel en
    cada fotograma y se mezclan los últimos 1–8). 1 = como siempre.
  - **Colores por material**: agrupa los tonos de cada cosa en bandas (manchas más limpias). 0 = como siempre.
  - **Contorno por objeto**: el borde de cada cosa en un tono oscuro de su propio color.
- **Iluminación nueva**, ahora con luz de verdad en vez de manchas pintadas encima:
  - la luz ambiente es la del cielo, aplicada en los shaders (ya no se pinta un tinte ni círculos de luz por encima);
  - **luces que tiñen**: farolillos, hogueras, velas del altar y la luz del personaje iluminan lo que tienen alrededor
    con su color y se apagan con la distancia;
  - **reflejos**: las luces se reflejan en el agua y, con lluvia, en el suelo mojado;
  - **cáusticas** en el agua, **haces de luz** bajo los farolillos (más con niebla o lluvia) y **brillo suave**.

## 0.1.9 — 7 de diciembre de 2026

Primer bloque del estilo visual nuevo, todo **opcional**: con la paleta en Original y los interruptores en viejo, el
juego se ve exactamente como antes. Admin → **Estilo** (se guarda en el navegador):

- **Paleta**: saturación del fondo (suelo, hierba, base de las islas), de los objetos y del personaje; brillo,
  contraste, calidez y pastel. Paletas para probar de un clic: Original, Apagada, Pastel, Cálida, Fría, Cine y Alto
  contraste.
- **Shader de píxel** viejo/nuevo: separación por brillo (el fondo baja, los objetos suben) y realce del personaje.
- **Iluminación** vieja/nueva: oscuridad de la noche (menos luz ambiente; luces y personaje se respetan).
- **Ver capas**: pinta cada cosa según su clase (fondo, objeto, personaje, luz) para comprobar qué toca cada ajuste.
- Código: `game/visual/estilo.js`; en el motor, `islaColorV` (splats) e `islaEstilo` (imagen), en `shaders.mjs`.

## 0.1.8 — 7 de diciembre de 2026

Reparto de la carga entre todos los núcleos y la gráfica (guía: dosier "repartir la carga entre núcleos y gráfica").
La imagen es la misma.

- **La ordenación de splats va en todos los núcleos.** Un worker por núcleo libre (`núcleos − 2`, hasta 12), con un
  coordinador que lleva las fases sin pasar por el hilo principal. El orden sale idéntico al de antes (comprobado con 4
  cámaras y con cambios de posición y alfa). Código: `engine/src/webgl/parallel-sort*.mjs`.
- El recorte por islas de la ordenación, reescrito: 57 → 32 ms en un solo núcleo, mismo resultado.
- **El viento de la hierba lo calcula la gráfica** (uniforme `u_grass`) con las mismas cuentas que tenía la CPU: −3/4 ms
  y −3 MB subidos por fotograma.
- La luna solo se reescribe cuando gira o se mueve algo que se note (menos de un tercio de píxel), no cada fotograma.
- Se pide la gráfica dedicada (`powerPreference: "high-performance"`), para portátiles con dos.
- La prueba automática cuenta bien los fotogramas aunque vaya a más de 150 fps, y muestra la ordenación en paralelo.

## 0.1.7 — 7 de diciembre de 2026

- Admin → Sistema → **Rendimiento**:
  - **Perfil**: FPS, el peor 1 %, la CPU por partes (cada trozo del mundo, la ordenación de splats, el render…), la GPU,
    los dibujos, los MB subidos a la GPU por fotograma, la memoria y qué limita los FPS.
  - **Prueba automática**: ~50 s quitando un efecto cada vez, con un informe para copiar.
- `docs/rendimiento.md`: qué roba FPS, por qué el juego no usa todo el PC y las optimizaciones propuestas.

## 0.1.6 — 7 de diciembre de 2026

- Fuera unos 71.000 splats que no se veían desde ningún ángulo (de 762.327 a 691.191, un 9 % menos): la panza de la bola
  de césped de cada isla, metida dentro de la losa de tierra, y la tapa de la losa, tapada por el césped. Cerca del canto
  se dejan porque de lado sí se asoman. Lo decide `splatOculto()` en `game/mundo/geografia.js`.
- Admin → Sistema → Depuración: **Cámara libre**. El ratón en vertical (o arrastrar) inclina la cámara desde casi cenital
  hasta mirar desde debajo de las islas, y la rueda aleja o acerca mucho más sin abrir el mapa.

## 0.1.5 — 7 de diciembre de 2026

- Ajustes → Imagen: **Distancia del contorno** (14–120, por defecto 60). Antes el contorno desaparecía a unas 14
  unidades de la cámara porque el motor solo guardaba la profundidad en ese margen; ahora se puede ampliar. En el mapa
  se amplía solo para verlo todo.
- Wall jump en los cantos de las islas: al chocar con el lateral cuenta como una pared más.
- La luna vuelve a ser la semiesfera de la 0.1.2 (se deshace el disco plano de la 0.1.3).

## 0.1.4 — 7 de diciembre de 2026

- El canto de las islas es sólido: volando o cayendo contra el lateral de una isla (por debajo de su suelo) chocas y
  resbalas por él, y subiendo desde debajo te das con su panza. Desde arriba se sigue pudiendo saltar fuera.
  (El vuelo libre de admin lo atraviesa.)
- Admin → Sistema → Depuración: **Filtro píxel** (apagarlo dibuja a resolución casi completa y sin acabado pixel art)
  y **Ver hitboxes** (colisiones en rojo, sólido de las islas en cian, el personaje en amarillo).

## 0.1.3 — 7 de diciembre de 2026

- Dos distancias de carga en Ajustes → Imagen: **Carga a tu alrededor** (la isla principal cuando estás en ella) y
  **Carga de las demás islas** (a qué distancia suben enteras; por defecto 18).
- Las islitas ya no se descargan a trozos: mientras estás en una, o te alejas de ella, se queda entera hasta que se
  hunde de una pieza, así que el contorno la rodea siempre por completo.
- Las hogueras (llamas, humo y su luz de noche) viven y desaparecen con su isla, no antes.
- La luna/sol es ahora un disco plano de cara a la cámara pintado como una esfera: sin líneas de contorno dentro, solo
  alrededor de su borde.

## 0.1.2 — 7 de diciembre de 2026

- Dos efectos de carga del mapa:
  - **La isla en la que estás** aparece a tu alrededor según te mueves (el efecto de siempre, tipo Animal Crossing).
  - **Las demás islas** (incluida la principal cuando estás en una islita) suben enteras desde abajo con un rebote en
    0,8 s al entrar en la distancia de carga, y se hunden enteras al salir. La animación lleva su propio reloj: una vez
    empieza termina, aunque te pares o des la vuelta (si vuelves a mitad de un hundimiento, termina de hundirse y
    luego vuelve a subir).
- Código: `game/mundo/carga-de-islas.js` (estado de cada isla) y el shader/recorte del motor leen ese estado.

## 0.1.1 — 7 de diciembre de 2026

- Las islitas lejanas aparecen **en bloque**: toda la isla sube y se rellena a la vez cuando entra en la distancia de
  carga, en vez de cortarse por donde pasa el círculo. Al cargar ya no hay transparencias, así que el contorno se
  dibuja en todos los píxeles (también en la parte de abajo de las islas).
- El sol-luna mira siempre a la cámara: su contorno sigue el borde redondo desde cualquier ángulo.
- El río termina recto en un tramo plano del borde, se estrecha un poco antes de caer y se llena de vetas de espuma
  cada vez más claras; las gotas de la cascada empiezan antes del borde, así que no queda agua sin caer.
- La cascada suena más baja.
- Sonido: nuevos volúmenes de **ambiente** (viento, lluvia, río, cascada), **animales** (bichos, pájaros, grillos,
  peces) y **jugador** (pasos, saltos, habilidades) en Ajustes → Sonido.
- La calva de tierra que pisaba el camino de la capilla se ha movido, y la tierra ya no invade ningún camino.

## 0.1.0 — 7 de diciembre de 2026

Primera versión con el proyecto organizado.

- El juego (antes un solo archivo de 2.376 líneas) se reparte en `game/` por temas, con `scripts/build.mjs` para
  juntarlo y un source map para depurar en los archivos reales.
- Estilos y texturas de la interfaz en `styles/`; motor en `engine/` con su licencia y el parche de nuestros cambios.
- Comprobaciones: ESLint sobre el juego juntado, Prettier, y una prueba de humo que lanza todas las habilidades,
  elige todos los personajes, abre los menús, prueba las zonas de interacción, el mapa y el parapente.
- Documentación: estructura con recetas, flujo de trabajo con ramas y worktrees, mapa del arte y rendimiento.
- Contenido del juego: el mismo que la demo publicada ese día (copia en la etiqueta `v0-respaldo`).
