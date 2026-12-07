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
