# Comparar el aspecto de la isla y los mundos

Rama `codex/arte-base` a partir de `arte-detalle` en `e3fbd4f`. El selector de **O → Imagen → Aspecto** guarda la elección en el equipo. Mejorado activa los ocho ajustes principales. Color estable se desactiva al elegir cualquiera de los dos preajustes. Original los desactiva sin tocar la paleta, resolución, modo de shader ni clima elegidos. El coste de luces apagadas se evita en ambos modos.

| Ajuste | Qué mirar |
| --- | --- |
| Luz y sombras | Mirar los pisos de los pinos, el camino y la capucha. Comparar a las 12 y las 23 con `/time 12` y `/time 23`. La vidriera tiñe el marco y el suelo de noche. |
| Prado | Acercar la cámara a las flores y mirar cómo cambia la dirección del viento. Se conserva la forma de la flor. |
| Perales | Usar `/tp world huerto` y cambiar de aspecto. Los modelos alternativos comparten tronco y semilla. Al conmutar se vuelven a cargar las celdas del Huerto, con una breve desaparición del terreno. La posición y las colisiones se mantienen. |
| Capa | Acercar la cámara detrás de Power y cambiar de dirección. El bajo lleva retraso respecto a los hombros. |
| Giro estable | Girar junto a un peral. Ajusta la predicción del orden paralelo durante giros continuos. No afecta al control de cámara. |
| Rejilla local | Estabiliza el objetivo y el tramado al girar en zonas alejadas del origen. |
| Núcleos opacos | Prueba de profundidad selectiva, opcional y con coste extra de GPU. |
| Inclinación | Anticipa el giro vertical al solicitar una ordenación. |
| Orden rápido | Reduce las esperas entre trabajadores y amplía la predicción cuando se acumula retraso. |
| Color estable | Experimento opcional de reproyección en objetos. Apagado por defecto. |

Para comparar únicamente la estabilidad con la versión anterior, deja **Giro estable** encendido, apaga **Color estable** y alterna **Inclinación** y **Orden rápido**. Ver [pruebas de cámara](giro.md).

## Criterios para crear mundos

- La dirección de referencia es `SOL_MAPA`. En el terreno se calcula la luz con la normal de la ladera. Para las copas, guardar los centros y radios de los grupos de hojas en `opc.copa` y sus colores empaquetados en `opc.hojas`. El generador transforma el sol a las coordenadas del árbol al colocarlo. Reservar esos colores para hojas. El resto de los materiales del prototipo mantiene su iluminación original.
- `opc.varianteVisual` permite cambiar el modelo dibujado en terrenos de arte. El prototipo de la pieza sigue definiendo el choque. Un modelo alternativo debe mantener apoyos, tamaño y pivote compatibles. Las entidades independientes se construyen por otra vía.
- `campoSombras` recoge apoyos de las celdas vecinas y `tpSombras` dibuja sus huellas a 8 muestras por metro. Mantener el alcance dentro de una celda vecina. En la isla inicial se proyecta la geometría estática sobre el plano del suelo una sola vez. Las sombras son aproximadas y fijas. El brillo cambia con la hora.
- Para los splats de fondo de tipo 0 marcados con −71, el campo 13 negativo guarda la sombra, la ganancia de la vegetación y el indicador de flor. El color original queda en el campo 7. El agua conserva su marca −72. No se añade otra pasada de pantalla.
- Usar `/stream arte` para consultar la suma de las celdas cargadas y los seis prototipos de mayor coste acumulado. Se excluyen las entidades y la isla de inicio. Medir aparte el tiempo de GPU y las filas que se suben. Los huecos del búfer pueden estar fragmentados.

## Medición local del 12 de diciembre de 2026

Chrome con WebGL2, ventana de 1280 × 800, imagen interna de 640 × 400. En el Huerto, mediodía despejado, cámara de llegada con yaw 0,2, pitch 0,29 y distancia 18. Se alternaron mejorado, original y mejorado, tomando los últimos 100 fotogramas de cada tanda. Las medidas de GPU son medias de las muestras disponibles.

| Métrica | Original | Mejorado |
| --- | ---: | ---: |
| Nueve perales | 666.124 | 399.228 |
| Mayor peral | 85.923 | 55.195 |
| Splats de terreno | 1.118.491 | 851.595 |
| Huecos libres | 26.364 | 293.260 |
| GPU en reposo | 7,29 ms | 5,71 y 5,78 ms |

En la isla con lluvia a las 21 h el tiempo de GPU pasó de 4,17 a 4,24 ms y en noche despejada de 4,30 a 4,61 ms. Las cifras dependen de la vista, el hardware y la carga del equipo. No se ha medido una sala llena ni otra GPU.

Para comprobar el orden de los splats, detener el tiempo de simulación, girar durante 160 fotogramas y guardar la imagen y el ángulo cada 16. Al terminar, volver a cada ángulo y comparar la imagen con el orden ya asentado. En el Huerto, con ambos modos usando las copas nuevas, la media de píxeles RGB distintos por imagen fue la siguiente.

| Giro en radianes por fotograma | Adelanto fijo | Ajuste automático |
| --- | ---: | ---: |
| 0,006 | 2.098 | 1.884 |
| 0,020 | 12.219 | 11.353 |
| −0,012 | 18.405 | 6.826 |

Hay mucha dispersión en diez capturas, sobre todo con giros rápidos. Persisten saltos puntuales. Repetir en diferentes pantallas antes de ajustar otra vez el límite de tres fotogramas. Los escenarios locales de Chrome son `base-prueba.mjs`, `base-noche.mjs` y `base-giro.mjs` en la carpeta externa de herramientas. Las pruebas sin navegador están en `tests/arte.test.mjs`.
