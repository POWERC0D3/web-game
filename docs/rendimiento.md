# Rendimiento: qué roba FPS y cómo recuperarlos

Medido el 7 de diciembre de 2026 (versión 0.1.7). Estas medidas son de la máquina de desarrollo en la nube: un núcleo
Xeon a 2,1 GHz y GPU por software. Por eso **los tiempos de CPU son reales** (y algo pesimistas: un procesador de
escritorio actual va ~2–2,5× más rápido), pero **los de GPU no valen**. Los de GPU se miden con la prueba automática en
el PC de cada uno.

## Cómo medir

Admin → Sistema → **Rendimiento**:

- **Perfil**: arriba a la izquierda, cada medio segundo:
  - FPS y ms por fotograma, con el peor 1 %;
  - CPU por partes: cada trozo de `updateWorld`, el jugador, la escena del motor, la ordenación de splats y el envío del
    render;
  - GPU del render entero (con `EXT_disjoint_timer_query_webgl2`, si el navegador lo da);
  - llamadas de dibujo, subidas a la GPU (MB por fotograma), memoria de JS, limpiezas de memoria y tareas largas;
  - **qué limita**: la CPU, la GPU o la pantalla (vsync).
- **Prueba automática**: ~50 s con la escena fija (mediodía, plaza de inicio). Repite la medida quitando un efecto cada
  vez y luego deja una tabla y **Copiar informe**, un JSON con el equipo, el navegador y todas las fases.

Código: `game/ui/rendimiento.js`. Las marcas `perfMark('…')` están en `game/nucleo/bucle.js` y en
`game/mundo/actualizar-mundo.js`. El motor suma el tiempo de ordenar en `globalThis.__inkPerf` (cambio en
`engine/src/webgl/renderer.mjs`, anotado en `engine/cambios-nuestros.patch`). Con el perfil apagado no se mide nada.

## Lo que más cuesta (CPU, por fotograma)

| Qué | Coste aquí | Notas |
|---|---|---|
| **Ordenar los splats** (y recortar los que no se ven) | **57 ms cada 3 fotogramas** (~19 ms/fot. de media) | Se hace en el hilo principal sobre los 691.000 splats. 35 de esos ms son nuestro recorte por islas, escrito con iteradores dentro del bucle. Provoca un tirón cada 3 fotogramas |
| **Viento en la hierba** | 3–4 ms | Mueve en la CPU la hierba a 6,5 u del personaje y sube 48 filas (3 MB) a la GPU cada fotograma |
| **Sol y luna (y rigs)** | 1,3 ms | `rig.apply()` reescribe la luna (10.100 splats) para que mire a la cámara: 21 de las 77 filas que sube |
| Agua | 1,2 ms | 9 filas |
| Teseracto | 0,6 ms | 14 filas |
| Resto de `updateWorld` | < 1 ms en total | |
| Envío del render | ~1,5–3 ms | 3 llamadas de dibujo, 18 subidas |
| **Subidas a la GPU** | **≈ 5,5 MB por fotograma** | ~176 filas de 512 splats (32 KB cada una). A 60 fps son ~330 MB/s |

## Por qué no usa todo el PC

1. **Todo el juego corre en un solo hilo.** JavaScript va en el hilo principal: la lógica, la ordenación de splats y la
   preparación del render se suman ahí. El resto de núcleos y la GPU esperan a ese hilo.
2. **La GPU tiene poco trabajo.** El juego dibuja a 622×350 y lo escala con píxeles grandes. Con 3 llamadas de dibujo y
   unos 430.000 splats pequeños, una GPU dedicada va sobrada. Por eso la GPU no pasa de un uso bajo.
3. **El navegador puede elegir la GPU integrada.** El contexto WebGL se crea con `powerPreference: "default"`, y en un
   portátil con dos GPU eso suele ser la integrada. El informe dice cuál se está usando.
4. **Vsync:** los FPS no pasan del refresco de la pantalla (60/144 Hz). El perfil lo detecta y lo dice.
5. **Los tirones de la ordenación** suben el peor 1 % aunque la media parezca buena.

## Optimizaciones propuestas (por ganancia)

Ninguna cambia la imagen salvo donde se dice.

1. **Recorte de la ordenación reescrito.** Ya preparado en la rama `optimizaciones`, con el orden y el recorte idénticos
   al original (comprobado con 4 cámaras). Ahorro medido: 57 → 32 ms por ordenación (−43 %).
   - Primero, sin iteradores ni desestructuración en el bucle: 57 → 37 ms.
   - Después, guardando a qué isla pertenece cada splat fijo: 37 → 32 ms.
2. **Ordenar en un Web Worker** (otro núcleo). Quita del hilo principal los ~30 ms y, con ellos, el tirón cada 3
   fotogramas. Usa el orden del fotograma anterior, que ya es lo que pasa hoy 2 de cada 3 fotogramas. Trabajo medio:
   pasar posiciones al worker y recibir el orden.
3. **Viento de la hierba en el shader** en vez de en la CPU. El motor ya tiene viento de follaje. Ahorra 3–4 ms y 3 MB
   por fotograma. Hay que igualar el aspecto del vaivén y del apartarse al pasar; lo compruebo con capturas antes de
   proponerlo como hecho.
4. **Luna:** reorientarla solo cuando cambie más de ~0,5°, en vez de cada fotograma. Es invisible y ahorra 1,3 MB por
   fotograma y parte de 1,3 ms.
5. **Pedir la GPU dedicada** (`powerPreference: "high-performance"`). Una línea, sin cambio visual. Solo se nota en
   portátiles con dos GPU.
6. **Subir solo lo que cambia** dentro de cada fila, o agrupar mejor los splats animados en filas propias, para que
   mover 20 splats no suba 512.
7. Menores: crear menos objetos por fotograma (4 limpiezas de memoria/s) y agua o teseracto en el shader.

Con 1 + 2 + 3 + 4, el hilo principal pasaría de ~28 ms a ~5 ms de media por fotograma en esta máquina, y desaparece el
tirón periódico. En un PC actual eso debería dejar el juego limitado por la pantalla (vsync), no por la CPU.

## Hecho en la 0.1.8

Las propuestas 1 a 5 están aplicadas: recorte reescrito, ordenación en todos los núcleos, viento de la hierba en la
gráfica, luna solo cuando cambia y gráfica dedicada. Siguiente candidato: los rigs del personaje y compañía siguen
subiendo ~55 filas por fotograma (`rig.apply`), y el agua ~8.

## Carga por celdas: punto de partida (10 de diciembre de 2026)

Medido en el PC de desarrollo (Radeon RX 7800 XT, 16 núcleos, Chrome 158) con el Chrome de pruebas, sin vsync. Los fps
se quedan en ~168–170 en todas las pruebas: es el tope de ese navegador, no del juego. Lo que cambia está en las demás
columnas.

Herramientas (`game/ui/medir-mundo.js`):
- `/stream`: el búfer de splats por tramos, cuántos están vivos, la memoria y tu celda;
- `/stream load`: lo que tarda de verdad cada paso de la construcción;
- `/stream bench <lado> [x]`: el terreno de pruebas (`game/mundo/banco-terreno.js`);
- `/route [andar | parapente | rapido]`: un recorrido fijo del mapa en el que estás, medido fotograma a fotograma;
  `/route copy` copia el informe.

### El mundo de hoy

- **Construir:** 16,8 s, de los que 13,9 s son plantar los pinos y hornear la luz. Les siguen los animales (0,9 s), las
  islas (0,8 s) y las técnicas (0,5 s). El mundo se ve a los 18,5 s de abrir la página.
- **Búfer:** 1,01 M splats, 752.000 vivos (74 %). Dentro del radio se dibujan ~215.000: unos 350 por m² en la isla.
- **Memoria:** 158 MB en los arrays del mundo, ≈ 62 MB en la gráfica y ~500 MB de montón de JS.
- **Ruta de la isla** (160 m en parapente):
  - CPU 3,4 ms y GPU 3,7 ms por fotograma, sin tirones de más de 33 ms;
  - el peor fotograma, 23,5 ms, siempre en el mismo punto del recorrido;
  - ordenación en 12 núcleos: 26,6 ms por orden, ~23 órdenes por segundo, y cada orden se ve ~3,2 fotogramas.

### Con el banco: todo el terreno escrito a la vez, sin celdas

El banco son 36 splats de suelo por m², más un pino cada ~100 m² y una roca cada ~150 m². Las columnas de ordenación
son de la ruta de la isla con el banco ya generado: el banco queda lejos, fuera del radio.

| Banco | Reservado | Búfer | Arrays | Gráfica | Montón JS | Generar | Ordenar (isla) | Mismo orden |
|---|---|---|---|---|---|---|---|---|
| — | — | 1,01 M | 158 MB | 62 MB | ~500 MB | — | 26,6 ms | 3,2 fot. |
| 64×64 | 290 k | 1,30 M | 250 MB | 79 MB | ~600 MB | 0,6 s (208 k) | 26,5 ms | 3,2 fot. |
| 128×128 | 1,16 M | 2,17 M | 459 MB | 132 MB | ~970 MB | 1,9 s (839 k) | 31,2 ms | 3,6 fot. |
| 160×160 | 1,81 M | 2,82 M | 520 MB | 172 MB | ~1.070 MB | 2,8 s (1,30 M) | 35,2 ms | 3,9 fot. |

Lo que sale de aquí:
1. **El hilo principal no lo nota**, porque la ordenación va en otros núcleos: la CPU sigue en ~3 ms. El coste aparece
   como ordenación más lenta (+33 % con el búfer 2,8 veces mayor). Así, cada orden en pantalla es más viejo, y al
   moverse deprisa se nota más. La fase 1 tiene que hacer que la ordenación solo mire lo vivo y cercano.
2. **La memoria crece ~0,5 KB por splat reservado**: ~200 B en arrays, ~300 B de montón y 64 B en la gráfica. Un
   terreno de 500×500 m con la densidad del banco serían ~16 M splats y unos 8 GB: escribirlo todo a la vez no es
   posible.
3. **Generar va a ~2–3 µs por splat** en el hilo principal. Una celda de 16 m con la densidad de la isla (~350 por m²,
   unos 90.000 splats) costaría ~200 ms seguidos. Hay que generarla en otro hilo y repartirla en varios fotogramas
   (fases 2 y 3).
4. **Coordenadas lejanas:** la imagen está limpia hasta ~5 km del origen. A 20 km el sombrero y la capa del personaje
   ya tiemblan, y a 50 km las piezas de la cara se separan. Cada continente será un mapa con su propio origen, sin
   pasar de ~5 km del centro, y así no hace falta mover el origen con el jugador.
5. **Arrancar:** casi todo el tiempo es hornear los pinos. Los prototipos horneados una vez y guardados (fases 6 y 8)
   lo acortarían mucho.

### Fase 1: la ordenación solo mira lo que puede verse

Cada worker de la ordenación guarda, por fila de 512 splats, la caja de sus splats vivos y cuántos hay (se rehace al
llegar cambios de esa fila). Antes de mirar splats uno a uno salta filas enteras si están vacías, si su caja queda
fuera de la cámara o si, en el tramo que aparece a tu alrededor, queda más allá del radio sin tocar una islita que se
vea entera. Además, cada worker devuelve solo los splats que se dibujan, y el coordinador calcula dónde empieza cada
franja de profundidad recorriendo la memoria seguida. Los saltos son conservadores: con los datos reales del juego
(6 vistas, con y sin banco) sale el mismo conjunto de splats, con la misma calidad de orden que antes.

Las tres reservas (mapas, entidades y banco) son ahora un solo espacio con gestor de tramos (`game/mundo/espacio.js`).

| Ruta | Splats mirados | Ordenar antes | Ordenar ahora | Mismo orden en pantalla |
|---|---|---|---|---|
| Isla, sin banco (búfer 1,01 M) | ~177 k | 27,0 ms | 15,8 ms | 2,8 → 2,0 fot. |
| Isla, banco 160 generado lejos (búfer 2,82 M) | ~175 k | 40,9 ms | 17,3 ms | 3,7 → 2,1 fot. |
| Dentro del banco 160 | ~129 k | 33,3 ms | 10,4 ms | 3,8 → 1,8 fot. |

Lo que sale de aquí:
1. **El tamaño del búfer ya casi no cuenta**: con 2,8 veces más splats reservados, ordenar cuesta lo mismo. Lo que
   cuesta es lo que hay cerca y delante de la cámara.
2. **Lo que queda es fijo**: de ~16 ms, ~4 ms son la profundidad, ~2 ms el recuento, ~5 ms colocar (65 536 franjas por
   worker) y el resto juntar y pasar mensajes. `__inkPerf.parallel.fases` lo da por orden.
3. **La memoria no cambia** (~190 B por splat en arrays del hilo principal: datos 64, pose base 64, píxeles 32,
   normales 12…). Se arregla con las celdas: un búfer de tamaño fijo que se reutiliza (fase 3).

### Fase 2: el terreno como datos, generado en otros hilos

El banco ya no escribe splats: genera los datos de cada celda de 16 m (alturas y materiales cada 0,5 m, y sus piezas)
y los hilos generadores hacen los splats. Medido con el banco (36 celdas a la vez como mucho, hasta la fase 3):

| | Antes (fase 0) | Ahora |
|---|---|---|
| Banco 160 × 160 | 2,8 s seguidos en el hilo principal (1,30 M splats) | datos 0,37 s (el generador de pruebas, en el hilo principal); 36 celdas con splats en 0,49 s más, sin parar el juego |
| Una celda | — | ~40.000 splats (suelo 16.384, hierba ~17.000, piezas); 20–35 ms en su hilo |
| Hilo principal por celda | — | 0,1 ms en prepararla y 0,4 ms en copiarla al búfer |
| Datos de una celda | — | 5,4 KB en memoria; 3,5 KB en archivo |
| Ordenar, dentro del banco | 10,4 ms (fase 1) | 9,1 ms |

Lo que sale de aquí:
1. **Cargar una celda casi no cuesta al hilo principal** (~0,5 ms): la fase 3 puede cargar y descargar al moverse sin
   tirones. Lo caro es generarla (20–35 ms), y eso va en 3 hilos aparte.
2. **Los datos son pequeños**: un continente de 2 × 2 km son ~15.600 celdas, unos 55 MB de archivo, que se pueden ir
   leyendo por zonas.
3. **La primera vez que sale un prototipo se hornea** (pinos y rocas: 216 ms en total). Hornearlos una vez y
   guardarlos (fases 6 y 8) lo quita.
4. **Sin costuras**: generar 2 × 2 celdas por separado da exactamente los mismos splats que una celda de 32 m.

### Fase 3: anillos alrededor del jugador

El terreno ya no se carga entero: tienen splats las celdas a menos de lo que se ve (14 m) más 8 m de margen, contando
desde un poco por delante de donde vas; se quitan a 30 m. El banco crea los datos de cada celda al pedírselos, así que
puede ser de 2 km. Medido con la ruta del banco (866 m, cuadrado de 160 m de lado):

| | Banco 160 m (fase 0, todo a la vez) | Banco 160 m ahora | Banco 2 km ahora |
|---|---|---|---|
| Splats reservados para el banco | 1,81 M | 1,08 M (24 celdas) | 1,08 M |
| Memoria en arrays del mundo | 520 MB | 323 MB | 323 MB |
| Celdas con splats a la vez | todo | 17–18 | 18 |
| Fotogramas con huecos a la vista (parapente y rápido, 11 m/s) | — | 0 % | 0 % |
| Peor fotograma (rápido) | — | 12 ms | 30 ms |
| Ordenar | 35 ms | 12 ms | 12 ms |
| Llegar al mapa o saltar 300–1.200 m: todo a la vista en | — | ~150 ms | 70–95 ms |

Lo que sale de aquí:
1. **El tamaño del terreno ya no cuenta**: 160 m y 2 km cuestan lo mismo en memoria, ordenación y fotogramas.
2. **A 11 m/s no se ven huecos**: generar una celda (15–35 ms en su hilo) va muy por delante de lo que se avanza.
3. **Los datos se piden al momento si hacen falta para el suelo**: tras un teletransporte no te caes, aunque los
   splats tarden ~0,1 s en salir.
4. **Con un radio de vista grande (40 m)** no caben todas las celdas: el anillo se queda en ~26 m y lo de más allá se
   ve vacío, sin tirones. Eso lo tapará la bruma del borde (fase 6).

### Fase 4: lo vivo de cada celda

Cada celda trae, además del suelo, su agua y sus cosas (entidades, luces, sonidos, focos de mobs), que se ponen al
cargarla y se quitan al soltarla. El banco tiene charcas, faroles, hogueras y slimes. Medido con el banco:

| | Fase 3 | Ahora |
|---|---|---|
| Ruta del banco 2 km (rápido): peor fotograma | 12 ms | 12 ms |
| Ordenar | 12 ms | 11 ms |
| Fotogramas con huecos a la vista | 0 % | 0 % |
| Saltar 300–1.200 m: todo a la vista en | 70–95 ms | 80–110 ms |
| Poner / quitar una hoguera (entidad con luz y sonido) | — | 0,07 / 0,01 ms |
| Color del agua cerca (cada 2 fotogramas, ~5.000 splats de una charca) | — | 0,5 ms |
| Choques con 3.000 entidades en el mapa, por fotograma | ~97 µs (mirarlas todas) | 0,3 µs (casillas de 8 m) |
| Hierba del terreno con viento: píxeles que cambian en 0,4 s | quieta | 15 % (0,2 % sin viento) |

Lo que sale de aquí:
1. **Lo vivo no cuesta al moverse**: poner las cosas de una celda es mucho menos que copiar sus splats (0,4 ms).
2. **Los choques ya no dependen de cuántas entidades haya**: solo se miran las de la casilla del personaje.
3. **El agua es lo más caro de lo nuevo** (~0,25 ms por fotograma junto a una charca): se anima en la CPU como la del
   río. Si hubiera mucha agua (lagos, ríos largos) convendría pasarla al shader.

### Fase 5: editor del mundo

Mundos guardados en archivos (generador base + lo editado por regiones) y el editor de terreno y de lo vivo. Medido
en un mundo de 320 m (receta colinas), con el editor abierto:

| | Ahora |
|---|---|
| Una pincelada de radio 6 m (~450 puntos de la rejilla) | 0,3 ms |
| Esculpir sin parar (subir, bajar, suavizar, pintar): fotograma mediano / p95 / peor | 5,9 / 6,1 / 24 ms |
| Primer trazo de la sesión (una vez) | 106 ms |
| Quieto, para comparar | 5,9 / 6,0 ms |
| Guardar, recargar y volver: alturas, agua y cosas | iguales |

Lo que sale de aquí:
1. **Esculpir no se nota**: los puntos se cambian en la CPU al momento y los splats de las celdas tocadas se rehacen
   en los hilos; mientras llegan se ve la celda de antes (nunca hay hueco). Cada celda se rehace como mucho una vez a
   la vez (si se vuelve a tocar, se repite al acabar).
2. **El pico de ~24 ms al soltar** es copiar las celdas rehechas al búfer de golpe; el del primer trazo, preparar
   las piezas por primera vez. Si molestara, se pueden repartir entre fotogramas como al cargar.


### Fase 6: bruma en el borde y mapa del mundo

La bruma funde el borde de lo dibujado con el cielo; el mapa de un mundo es una imagen 2D hecha desde los datos.
Medido en un mundo de 640 m (receta banco, 1600 celdas):

| | Ahora |
|---|---|
| Bruma encendida / apagada: fotograma mediano / p95 | 5,9 / 6,0 ms las dos (no se nota) |
| Datos de una celda del generador (para el mapa) | 1,4 ms |
| Mapa entero (1600 celdas), dibujándose con 6–10 ms por fotograma | menos de 4 s; lo que se ve al abrir, al momento |
| Mapa abierto, ya dibujado: mediano / p95 | 5,9 / 6,0 ms |
| Volver a abrirlo tras editar una celda | solo se repinta esa |

Lo que sale de aquí:
1. **La bruma es gratis**: un cálculo por píxel en la pasada final, solo donde hay algo dibujado.
2. **El mapa cuesta lo que el generador**: en un mundo de 2 km (15 625 celdas) tardaría ~35 s en completarse, pero
   siempre empieza por lo cercano y se guarda para la próxima vez que se abra.

### Fase 7: zonas

Tu isla y los continentes son zonas separadas: al viajar (portal, /tp world, /world go, B) se quita la de antes entera.
Medido yendo y volviendo tres veces entre la isla y un mundo de 640 m (receta banco):

| | Isla | Mundo |
|---|---|---|
| Espacio libre del búfer (splats) | 1 306 858 | 741 176 |
| Entidades / terrenos | 1 / 0 | 2 / 1 |
| Igual en cada vuelta | sí | sí |
| Hasta estar listo, ya tapada la pantalla | ~170 ms | ~180–210 ms |
| Viaje entero (tapar, cargar, bajar del cielo y abrirse el radio) | ~5 s | ~5 s |

Lo que sale de aquí:
1. **No queda nada de la zona que dejas**: el espacio, las entidades y los terrenos vuelven siempre a lo mismo; la
   memoria de JavaScript sube y baja con la recolección (690–880 MB) sin crecer de una vuelta a otra.
2. **Lo que tarda el viaje es la animación**: cargar lo de alrededor cuesta ~0,2 s; el resto es la entrada (bajar del
   cielo y abrirse el radio), que se puede acortar si se hace pesada.

### Bajada por las nubes

Al mundo principal (1280 m, receta banco) se baja tirándose de la isla; para eso el espacio de los anillos de terreno
se reserva siempre al arrancar (antes, solo al abrir un mundo por primera vez, recargando el juego). Medido en la isla,
parado, dos veces con y sin la reserva:

| | Sin reserva | Con reserva |
|---|---|---|
| Splats en el búfer | 1,01 M | 2,09 M |
| Arranque (hasta construida / hasta jugar) | 17,4 / 19,3 s | 18,3 / 20,4 s |
| Memoria de JavaScript | ~460–495 MB | ~700 MB |
| Ordenar (mediana, en otros núcleos) | ~15,5 ms | ~20,6 ms |
| Bajada entera, desde saltar hasta tocar el suelo (lo de abajo listo al cambiar) | — | ~11 s |
| Subida por una corriente hasta posarte en la isla | — | ~14 s |
| Nubes alrededor (40 bultos de ~100 splats, movidos cada fotograma) | — | sin cambio en los fps (tope de 170) |

Lo que sale de aquí:
1. **La carga se esconde entera en las nubes**: lo de abajo está listo antes del mínimo de 1,2 s desde el cambio; con
   la cámara de siempre, desde dentro de la capa el suelo queda fuera de la imagen, así que el cambio no se ve.
2. **La primera bajada ya no tira**: antes horneaba ~0,25 s de prototipos (pinos, rocas, la corriente…) y arrancaba
   los hilos justo en el fotograma del cambio. Ahora eso se hace al arrancar (~0,2 s más bajo la pantalla de carga) y
   el mundo se empieza a generar al saltar, alrededor de donde caerás. Medido, tres bajadas seguidas:

   | | Antes 1.ª / 2.ª / 3.ª | Ahora 1.ª / 2.ª / 3.ª |
   |---|---|---|
   | Peor fotograma | 289 / 26 / 31 ms | 38 / 17 / 19 ms |
   | Del cambio a lo de abajo listo | 143 / 56 / 49 ms | 1 / 0 / 0 ms |
3. **La reserva fija se paga siempre**: ~1 s más de arranque, ~220 MB más de memoria y ~5 ms más por orden. Si pesa,
   se puede pedir el espacio al entrar en las nubes (el búfer crecería ahí, donde no se ve nada).

### Instancias

Salas temporales (`game/mundo/instancias.js`): se generan al meter la llave en la puerta y se borran al quedar vacías.
Medido el 11 de diciembre de 2026 entrando y saliendo de cada tipo desde el mundo principal, con 1,5 s entre crear
(meter la llave) y cruzar:

| | Cañones (160 m) | Flores gigantes (128 m) | Orbes en el cielo (sin terreno) |
|---|---|---|---|
| Plan (lo que decide la semilla) | 0,2–1,2 ms | 0,1 ms | 0,3–0,7 ms |
| Preparar al meter la llave (abrir + entidades) | 10–15 ms | 3 ms | 9–11 ms |
| Una celda en el generador | ~2 ms | ~0,6 ms | — |
| Peor fotograma al entrar / al salir | 20–41 / 13–20 ms | 21 / 24 ms | 18–23 / 13–14 ms |
| Espera tapado de luz (el mínimo es 80 ms) | 82 ms | 82 ms | 82 ms |

Lo que sale de aquí:
1. **No hace falta pantalla de carga**: al cruzar, lo de alrededor de la entrada ya está hecho; la luz solo dura su
   mínimo.
2. **La primera vez tiraba**: hornear los prototipos (cristales, slimes, flores, plataformas…) costaba 70 ms (cañones)
   y 188 ms (orbes) al meter la llave, y un fotograma de 83 ms al entrar en las flores. Ahora se hornean al arrancar
   (`instPrecalentar`, bajo la pantalla de carga): **~0,39 s más de arranque**. Si pesa, se puede hacer a trozos
   después de arrancar.
3. **No se pierde nada**: tras 6 entradas y salidas seguidas (los tres tipos) el espacio libre y las entidades
   vuelven a lo de antes.
4. **La misma semilla da lo mismo en cualquier hueco** (`/instance same`: huella de todo lo generado, 0,2 s en
   cañones): comprobado con tres semillas por tipo.

## Online

### A1: otros personajes en pantalla (`/clones`, 11 de diciembre de 2026)

Títeres copiados de los personajes (`game/personajes/titeres.js`): 7 piezas por personaje (cuerpo, falda, capucha,
dos piernas y dos trozos de capa) más el parapente, que se vuelven a estampar cada fotograma. Medido en la isla, con
los títeres andando, saltando y planeando a menos de 8 m, 7 s por medida (perfil de rendimiento abierto):

| Títeres | Fotograma medio | CPU (hilo principal) | De ella, títeres | Filas subidas por títeres | Subido a la GPU por fotograma | GPU |
|---|---|---|---|---|---|---|
| 0 | 6,6–7,1 ms | 4,5 ms | — | — | 4,0 MB | 6,3 ms |
| 5 | 7,0 ms | 5,7 ms | 0,8 ms | 53 | 5,7 MB | 6,6 ms |
| 10 | 7,4 ms | 6,4 ms | 1,4 ms | 98 | 7,1 MB | 7,0 ms |
| 15 | 7,5–8,6 ms | 6,7–7,5 ms | 2,2–2,6 ms | 151 | 8,8 MB | 7,2 ms |

- Un personaje son 3.300–6.300 splats (la bruja, la que más); el parapente, 3.670.
- **Cada títere cuesta ~0,16 ms de CPU y ~10 filas (320 KB) subidas por fotograma.** Con 15: ~2,5 ms y +4,7 MB por
  fotograma, y +1 ms de GPU. Cabe de sobra en 16,6 ms (60 fps).
- El dibujo por copias del motor (`engine/src/webgl/instances.mjs`) no sirve tal cual: el motor las vuelve a expandir
  en la CPU cuando hay orden propio, estilo pixel o capas, que el juego usa siempre. No se ha tocado el motor.
- Si hiciera falta bajar: los títeres quietos o lejanos (más de ~15 m), cada 2–3 fotogramas; menos detalle de lejos;
  límite de títeres en los ajustes gráficos. Más allá de 45 m de la cámara ya no se vuelven a estampar.

### B2: jugadores remotos (15 bots, 11 de diciembre de 2026)

15 bots en Node (`scripts/bots.mjs`) en la sala de la isla, andando, saltando y planeando a menos de 7 m; el navegador
los recibe a 20 Hz, los interpola 100 ms en el pasado y los dibuja como títeres. 7 s por medida:

| Remotos | Fotograma medio | p99 | CPU (hilo principal) | De ella, títeres | Subido a la GPU por fotograma | GPU |
|---|---|---|---|---|---|---|
| 0 | 6,7 ms | 17,7 ms | 4,3 ms | — | 4,0 MB | 6,3 ms |
| 15 | 8,0 ms | 23,5 ms | 7,0 ms | 2,2 ms | 8,8 MB | 7,4 ms |

- Lo mismo que los títeres de A1: la red (recibir, interpolar) no se nota frente a estamparlos.
- Bajada: una foto con 15 son 261 bytes (6 + 17 por jugador) → **5,2 KB/s** a 20 Hz; subida, 18 bytes × 20 = 0,36 KB/s.
- Suavidad: el títere se mueve en todos los fotogramas (ninguno parado entre fotos), a pasos de 6 mm de media.

### B6: sala llena (50 bots, 11 de diciembre de 2026)

Servidor y bots en el mismo PC (`npm run carga`), todos los bots a menos de 20 m unos de otros: el peor caso, cada
uno recibe los 15 más cercanos. 15 s por medida. Las fotos son solo el contenido; Colyseus añade unos bytes por mensaje.

| Bots | CPU del servidor | Memoria | Una ronda de fotos | Fotos por segundo | Subida del servidor (fotos) | Bajada por cliente |
|---|---|---|---|---|---|---|
| 15 | 2,4 % de un núcleo | 73 MB | 0,48 ms | 20 | 71 KB/s | 4,8 KB/s |
| 50 | 6,9 % de un núcleo | 80 MB | 1,33 ms | 20 | 256 KB/s | 5,1 KB/s |

- Encaja con lo calculado (~4,2 KB/s por cliente y ~210 KB/s por sala) y con el dosier (~6 KB/s y ~300 KB/s).
- Una sala llena cabe de sobra en un núcleo; la memoria, en una máquina de 1–2 GB.
- En Windows un temporizador de 50 ms da solo 16 rondas por segundo (va a saltos de 15,6 ms): el servidor usa uno más
  fino y la hora de la siguiente ronda.

El navegador en el mapa de prueba con los bots alrededor (perfil de rendimiento abierto, 10 s por medida):

| Bots en la sala | Remotos dibujados | Fotograma medio | p99 | Peor fotograma | CPU | De ella, títeres | GPU | Bajada |
|---|---|---|---|---|---|---|---|---|
| 0 | 0 | 5,9 ms | 6,1 ms | 17,8 ms | 1,2 ms | — | 0,9 ms | 0,1 KB/s |
| 15 | 15 | 5,9 ms | 6,2 ms | 11,9 ms | 3,8 ms | 2,0 ms | 1,3 ms | 5,2 KB/s |
| 50 | 15 | 5,9 ms | 6,1 ms | 11,8 ms | 3,9 ms | 2,2 ms | 1,9 ms | 5,2 KB/s |

- Con la sala llena solo se dibujan los 15 más cercanos: el coste es el mismo que con 15.
- El fotograma va al ritmo de la pantalla (~170 Hz en este PC); la CPU sube ~2,6 ms con 15 remotos.

### Fluidez de los remotos (11 de diciembre de 2026)

Un emisor en Node manda su posición como un navegador (cada ~50 ms, en pasos de fotograma de 60 Hz), andando en corro
a 2 m/s; el navegador mide su títere 400 fotogramas (`herramientas-claude/c1-fluidez.mjs`). Retraso de red de
mentira: de 0 a «JIT» ms al azar en la subida, sin desordenar. Servidor y navegador en el mismo PC.

| Cómo | JIT | Fotogramas parados | Avance por fotograma (p10–p90, máx.) | Velocidad de la animación | Colchón |
|---|---|---|---|---|---|
| Antes (hora de la foto, colchón fijo) | 0 | 7 de 400 | 1,4–2,8 m/s, 6,7 | — | 100 ms |
| Con la hora de quien la manda | 0 | 0 | 1,7–2,4 m/s, 3,6 | — | 100 ms |
| + colchón que se adapta y corrección suave | 0 / 40 / 100 ms | 0 | 1,7–2,4 m/s, 3,0–4,5 | — | 135 / 155–180 / 190–215 ms |
| + animación con la velocidad del tramo | 0 / 100 ms | 0 | 1,7–2,4 m/s, 4,5 | 2,0 m/s fijos | 138 / 191 ms |

- Medido con su propia hora, el títere avanza a 1,9–2,1 m/s. Lo que queda del 1,7–2,4 por fotograma es cuándo se
  ejecuta el bucle dentro de cada fotograma (a ~170 Hz, 1 ms es un 15 %); a 60 Hz es un 6 % y no se ve.
- El colchón en local se queda en ~135 ms: la espera a la siguiente foto (hasta 50 ms) más el hueco entre dos
  posiciones del emisor (45–64 ms). Con ping, sube lo que tarde la red.
- Bajada: 6 + 19 bytes por jugador → 5,8 KB/s con 15 cercanos; subida, 22 × 20 = 0,44 KB/s.

### Mobs en el servidor (50 bots y 60 mobs, 11 de diciembre de 2026)

`npm run carga -- 50 --mobs 60 --habilidades`: 20 focos de 3 slimes sobre una rejilla plana de 45 × 45, todos los bots
cerca de los mobs, lanzando habilidades. Servidor y bots en el mismo PC, 15 s por medida.

| Cómo | CPU del servidor | Memoria | Mobs (simular + fotos) | Fotos de mobs (sala) | Mobs por cliente | Jugadores por cliente |
|---|---|---|---|---|---|---|
| Sin mobs | 9,5 % de un núcleo | — | — | — | — | 5,68 KB/s |
| Foto de todos los mobs cada vez | 8,2 % | — | — | 471,9 KB/s | 9,44 KB/s | 5,68 KB/s |
| Solo los que cambian (o cada 1 s) | ~15 % (ruidoso) | 99 MB | 33,6 ms/s | 233,6 KB/s | 4,67 KB/s | 5,68 KB/s |

- Mandar solo los mobs que se han movido (y cada uno al menos una vez por segundo) deja la mitad de datos.
- En el navegador (`herramientas-claude/c6-mobs.mjs`), el paso por fotograma de un mob interpolado: medio 0,003 m,
  máximo 0,017 m en 900 fotogramas (sin saltos).
- Por cliente, con la sala llena y 60 mobs a la vista: ~10 KB/s de bajada en total.

## Mapas de arte (11 de diciembre de 2026)

Arnés CDP (`herramientas-claude/d1-arte.mjs`, `d2-vuelta.mjs`), Chrome de pruebas en el PC del usuario, 1280 × 800.
«Llegar» es de `zonaIr` a estar quieto con todas las celdas puestas, la primera vez (con los prototipos sin construir)
y la segunda.

| Mapa | Llegar (1.ª / 2.ª) | Prototipo más caro | Splats del terreno | Splats en pantalla | Fotogramas |
|---|---|---|---|---|---|
| El castillo del alba | ~6–10 s / — | castillo: 140 k, 3 s | 543 k | 160–765 k | 60 (tope del arnés) |
| Campo de amapolas | ~8–10 s / — | casa: 75 k, 1,6 s | 429 k | 300–615 k | 60 |
| Templo colgante | ~12–13 s / 6,7 s | templo: 84 k, 3,9 s | 589 k | 125–890 k | 60 |

- Ninguno deja celdas sin espacio (`huecos` 0); el espacio libre con el templo, el más lleno: 464 k de 1,32 M.
- Ir y volver entre los tres y la isla devuelve el espacio entero (1.306.858 libres en la isla antes y después).
- Lo que cuesta la primera vez son las esculturas (castillo, templo, casa, pinos, puente). Lo crudo (panzas, nubes,
  niebla, cascadas, la piel de la columna) sale en 1–70 ms.
- Antes de aligerarlo, el templo era de 199 k splats y 22,7 s (tejado con unión suave y resoluciones finas), y las
  columnas flotantes con su panza llenaban el espacio (hasta 9 celdas sin sitio).

## GPU por pasada del motor (12 de diciembre de 2026)

`/perf passes` (o `perfPasos(true)`): el motor corta la medida de GPU al empezar cada pasada. Arnés
`herramientas-claude/e1-perf.mjs` con `PASOS=1` y `SINVSYNC=1`. PC del usuario (RX 7800 XT), interno 752 × 470,
estilo con contorno (`colored`), mediodía y cielo despejado. En ms por fotograma:

| Escena | Splats en pantalla | Previo | Pasada 2×2 (`muestras`) | Contorno | Acabado | GPU total |
|---|---|---|---|---|---|---|
| Isla | 509 k | 0,25 | 3,45 | 2,75 | 0,33 | 6,8 |
| Amapolas (suelo) | 492 k | 0,11 | 5,98 | 3,45 | 0,65 | 10,2 |
| Templo (lejos) | 833 k | 0,32 | 6,98 | 5,50 | 0,98 | 13,8 |

- Las dos pasadas de splats se llevan el 90 %. La del contorno tiene la cuarta parte de píxeles que la de 2×2 y
  cuesta casi lo mismo: lo caro es el shader de vértices (unas 600 líneas, 4 veces por splat en cada pasada), no
  pintar los píxeles.
- El acabado (paleta, niebla, agua) cuesta menos de 1 ms.

### Con la pasada previa (cada splat, una vez por fotograma)

Mismo arnés y escenas, en ms por fotograma de GPU. El aspecto no cambia: 0 píxeles distintos en 8 tomas
(`herramientas-claude/e5-comparar.mjs`).

| Escena | Antes | Con la pasada previa | Previa | Pasada 2×2 | Contorno |
|---|---|---|---|---|---|
| Isla | 7,3 | 5,8 (−21 %) | 0,98 | 2,10 | 1,76 |
| Amapolas (suelo) | 9,8 | 7,2 (−27 %) | 0,78 | 3,88 | 1,72 |
| Templo (lejos) | 13,0 | 11,5 (−12 %) | 1,51 | 4,56 | 3,94 |

- Calcular un splat cuesta poco (la pasada previa entera, 1–1,5 ms). Lo que queda en las pasadas de dibujo es sobre todo
  pintar: en el templo, las nubes, la niebla y las cascadas, grandes y transparentes, cubren la pantalla varias veces.
- Banco aparte (`e6-geometria.mjs`, 833 k cuadrados pequeños): en esta tarjeta dibujar por copias cuesta lo mismo que
  por puntos, así que el shader de vértices no se paga 4 veces por splat, como se creía, sino una por pasada.

### Menos relleno: lo blando fuera de la pasada 2×2, sin niebla y mapas de arte por celdas

Mismo arnés, PC con otras cosas abiertas (las cifras sueltas bailan ±0,5 ms), ms de GPU por fotograma.

| Escena | Con la pasada previa | Sin la niebla del templo | Mapas por celdas (radio 14) | + lo blando solo en el contorno |
|---|---|---|---|---|
| Isla | 4,5 | 4,6 | 5,4 | 4,9 |
| Amapolas (suelo) | 6,7 | 7,0 | 1,8 | 1,5 |
| Templo (lejos) | 9,4 | 6,0 | 2,8 | 2,3 |
| Castillo (lejos) | — | 4,8 | 2,2 | 2,2–4,1 |

- La niebla del templo (9 cúmulos grandes) costaba ~3,4 ms ella sola.
- Los mapas de arte cargaban la isla entera (`radio: 999`); por celdas, como el resto, dibujan 3–4 veces menos.
- Lo blando y transparente de más de 2 px (nubes, bruma) solo se pinta en la pasada del contorno: 0,002–0,36 % de
  píxeles distintos, una línea de 1 px en el borde de las nubes.

### Radio de carga 14 → 20 m

| Escena | Radio 14 | Radio 20 |
|---|---|---|
| Isla | 5,7 | 4,0 |
| Amapolas (suelo) | 1,6 | 1,5 |
| Templo (lejos) | 2,4 | 3,9 |
| Castillo (lejos) | 1,7 | 2,8 |
| Principal | 1,5 | 1,3 |

- Ms de GPU; la isla principal no depende del radio (lo de la isla baila por ruido). En los mapas de arte vistos de lejos
  cuesta +1–1,5 ms.
- Shader a medida (A2): el de píxel ya es corto tras la pasada previa; lo que pesa es escribir y mezclar en 2–3 destinos.
  Quitar el segundo destino de la pasada 2×2 cambia el contorno contra el cielo (0,06–0,7 % de píxeles): descartado.

### Radio 35 m y bruma solo en el borde

Bruma del 85 al 100 % del radio (antes, del 45 al 90 %). Ms de GPU:

| Escena | Radio 20 | Radio 30 | Radio 35 |
|---|---|---|---|
| Principal | 1,7 | 2,2 | 2,1 |
| Amapolas (suelo) | 1,9 | 3,2 | 2,8 |
| Templo (lejos) | 4,8 | 6,3 | 5,9 |
| Castillo | 3,3 | 3,7 | 3,6 |

### La pasada 2×2 solo en los bordes (A4)

El acabado solo lee la pasada 2×2 en los píxeles del borde de las siluetas contra el cielo (`pixelResolve`). Ahora se
dibuja antes la nativa, una máscara marca lo que está a ≤2 píxeles de un borde y la 2×2 solo pinta ahí. Mismo arnés, ms de
GPU (sin → con): isla 4,1 → 3,5; amapolas 2,9 → 2,3; templo 5,7 → 5,0; castillo 4,5 → 4,2; principal 2,1 → 1,7. La
pasada 2×2 baja a la mitad. Aspecto: 15–20 píxeles distintos por imagen (0,005 %, puntitos de luz sueltos).

### Estilo nuevo (B1, `/style new`): una sola pasada

Sin la pasada 2×2; el contorno y los brillos salen del filtro final. Ms de GPU (de siempre → nuevo): isla 3,4 → 2,7;
amapolas 2,2 → 1,8; templo 5,0 → 3,8; castillo 3,9 → 3,2; principal 1,7 → 1,4.

Con la normal de cada splat y la luz por píxel (B1b y B2b): isla 3,1; amapolas 2,0; templo 4,8; castillo 3,9; principal
1,6 ms (el de siempre, en la misma tanda: 3,5; 2,4; 5,0; 4,4; 1,7). La luz cuesta 0,3–1 ms (un destino más y la normal
suavizada con 8 vecinas).

### Tramado en el estilo nuevo (`/style set dither on`) y el huerto (12 de diciembre de 2026)

El huerto es el mapa más cargado: 2,1 M de splats en total, ~0,8–1 M en pantalla. Casi todo son piezas (perales de
38–57 k splats cada uno, ×11; losas de 1,1 k, ×22); la hierba son ~0,1 M. Con la copa a `res 0,08` (antes 0,065) y las
losas a 0,045 (antes 0,03), un 21 % menos en pantalla sin que se note.

Ms de GPU (de frente a la mano / desde arriba), de siempre → nuevo → nuevo con tramado: antes del ajuste, 9,8 → 9,9 →
7,8 y 8,6 → 8,0 → 6,8; después, — → 8,6 → 8,1 y 8,2 → 7,4 → 6,8 (medidas con ruido: el PC estaba en uso). El tramado
ahorra 0,5–2 ms: los bordes descartados no se mezclan.

### Huerto con densidad uniforme (12 de diciembre de 2026)

Tamaño de los splats (lado mayor, cm; p50/p90). Isla, a ≤18 m del jugador: 1,8/3,9. Huerto antes: piezas 8,6/17,1
(hojas por defecto del motor, que crecen con `res`), suelo 9,2, hierba 3. Después: piezas 6,6/8,5 (hojas de tamaño fijo),
suelo 5,5 (`lat` 1/10), hierba 2,1 (`brizna` 0,7). El terreno del huerto ocupa 1,12 M de splats: cerca del espacio
reservado (con 1,14 M quedaba una celda sin cargar; por eso hay 9 perales y no 11). GPU (ruido: PC en uso): de frente
8,9 ms (nuevo) y 7,9 (nuevo con tramado); desde arriba 10,7 (de siempre), 8,6 y 8,8.

### El orden de los splats al girar la cámara (12 de diciembre de 2026)

Huerto, junto a un peral, estilo de siempre. Dos medidas (`herramientas-claude/e18-giro.mjs` y `e19-desfase.mjs`):
- **Recolocarse** (la cámara alterna entre dos ángulos a 0,1° y se comparan fotogramas con la misma cámara): con la
  clave de antes (65.536 tramos entre el mínimo y el máximo de cada fotograma), 437 px/fotograma; con la clave fija por
  distancia, 45. Con el estilo nuevo y tramado, 0 (lo opaco no depende del orden).
- **Orden atrasado** al girar sin parar (fotograma en marcha frente al mismo ángulo con el orden asentado): 7.700 → 3.200
  px/fotograma a 0,34°/fotograma y 17.600 → 9.100 a 1,15°/fotograma (clave fija + reordenar cada fotograma al girar +
  ordenar con la cámara adelantada 1,5 fotogramas). Probado y descartado: histéresis por splat (sin mejora clara).
- Coste: ordenar pasa de ~13,5 a ~14,8 ms en los hilos (la raíz cuadrada de la distancia), fuera del hilo principal.

## Lumbre en WebGL (12 de diciembre de 2026)

Muestra de desarrollo con Chrome oculto, ventana de 1280 × 800. Se alternó Original y Lumbre
en la misma sesión, con el primer personaje y la cámara fija en cada toma. Se pidió cielo despejado.
Los tiempos de GPU son los de `perfSummary(90)`, en ms por fotograma. No se congelaron viento,
animaciones ni transiciones meteorológicas. Las diferencias pequeñas pueden ser ruido.

| Escena | Hora | Distancia | Original | Lumbre |
| --- | ---: | ---: | ---: | ---: |
| Isla | 12 | 13 | 4,23 | 4,08 |
| Isla | 23 | 13 | 4,20 | 4,07 |
| Isla, detalle de la capa | 15 | 2,4 | 3,66 | 3,99 |
| Huerto | 12 | 18 | 6,57 | 5,86 |
| Templo | 12 | 70 | 4,69 | 4,27 |
| Amapolas | 16 | 17 | 3,14 | 3,01 |

La vista cercana resultó más cara con Lumbre. El ahorro de la pasada nativa depende de la escena.
La primera toma de la isla también registró un aumento de CPU de 3,85 a 4,82 ms.

En el grimorio, se midió aparte el tiempo de ejecutar en JavaScript 20 dibujos del conjunto de
tarjetas, con incrementos de 0,08 radianes y una segunda vuelta sobre esos mismos ángulos. Con
las 29 habilidades, la segunda vuelta costó 7,90 ms por conjunto en Original y 0,17 ms en Lumbre.
Con los ocho retratos, la primera serie en Lumbre costó 6,90 ms frente a 3,24 ms en Original.
La segunda costó 0,04 frente a 3,14 ms. La prueba excluye la vista grande y la composición final
del navegador. La caché se llena conforme se piden vistas.
