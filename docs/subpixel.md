# Subpíxel e intersecciones

En O → Imagen, Rejilla local sigue el desplazamiento del objetivo en el plano de cámara. La cámara pixel-perfect y el tramado de la paleta usan la misma fase. Antes proyectaban las coordenadas absolutas con cada rotación. En el Huerto, en torno a (−2805, −2603), eso desplazaba la cuadrícula incluso con el personaje parado. La fase acumulada depende del recorrido y se reinicia al cambiar de zona, teleportarse o cambiar bruscamente el zoom.

Prueba en Chrome WebGL2, Huerto, 640 × 400, tiempo detenido y cuatro ángulos (0,6, 1,3, 1,65 y 2,4 rad). Con un incremento de 0,00006 rad y esperando tres órdenes por pose, cambian al menos 24 niveles en un canal RGB en 44.707 píxeles de media con el anclaje anterior y 1.882 con la rejilla local. Son lecturas del canvas antes de compensar el desplazamiento CSS. No equivalen a una medida del parpadeo percibido. Cuatro muestras gaussianas por píxel dieron 1.916 y redujeron el contraste acumulado de los bordes, por lo que se descartaron.

## Profundidad selectiva

Núcleos opacos es opcional. En la pasada nativa se pinta con profundidad la parte de los sólidos con cobertura de al menos 0,94. Después se componen las transparencias y los bordes que pasan la prueba de profundidad. En el ensayo final se compararon dos órdenes separados por ±0,012 rad con idéntica proyección, y también se repitió el microgiro. Cada tiempo GPU es la mediana aproximada de dos tandas con cámara fija.

| Variante | Cambios fuertes por orden | Microgiro | GPU en ms |
| --- | ---: | ---: | ---: |
| Rejilla local | 1.079 | 2.019 | 3,03 |
| Con núcleos | 18 | 1.898 | 3,49 |
| Con núcleos y pendiente de profundidad | 23 | 2.037 | 3,48 |

La última fila prueba una aproximación WebGL2 inspirada en [StopThePop](https://github.com/r4dl/StopThePop). Se interpoló la profundidad según la covarianza proyectada del splat. La prueba previa con profundidad explícita por fragmento generó ruido incluso en el control. Se descartaron ambas variantes. El algoritmo jerárquico CUDA original no se ha portado. Los núcleos también alteran el color de algunas intersecciones y cuestan alrededor del 15 % adicional en esta toma. Quedan apagados por defecto.

## Antidestellos en giros lentos

O → Imagen → Subpíxel → Antidestellos. En el estilo base, con el objetivo casi inmóvil y un giro entre 0,000001 y 0,0031 rad por fotograma, se escoge el color de menor distancia acumulada a las últimas muestras sin filtrar. Se usan cinco por debajo de 0,00055 y tres a partir de ese punto. Se limita la distancia por muestra y se favorece el color más reciente en empates. Se excluye la máscara actual del personaje. Al parar, cambiar de resolución o abandonar la ruta compatible se reinicia el historial. Con 640 × 400 se reservan unos 4,9 MiB de color. Un cambio sostenido puede aparecer un fotograma tarde con tres muestras o dos con cinco y pueden perderse detalles muy breves. No altera la ordenación interna de los splats.

Ensayo en Chrome, Huerto (−8, −8), junto al peral (−9, −9), zoom 0,6, yaw inicial 0,6, pitch 0,25 y simulación pausada. Dos pasadas por variante en orden ABBA. En 80 fotogramas por pasada se cuentan por píxel saltos de al menos 32 niveles en algún canal RGB que vuelven a menos de 8 del color inicial tras uno o dos fotogramas. Se mide el canvas, sin distinguir entre un cambio legítimo de cobertura y un error de orden.

| Giro en rad/fotograma | Media sin filtro | Media con filtro |
| --- | ---: | ---: |
| 0,00006 | 12.824 | 1.269,5 |
| 0,00025 | 12.418 | 1.801 |

## Copas y bandas horizontales en el Huerto

Los perales abiertos combinan las normales de los volúmenes cercanos al plantar cada árbol. El color se interpola antes de aplicar la paleta. La fila 13 del splat (índice desde cero dentro de los 16 valores) usa −73 en las hojas. En la proyección previa, el canal verde de la máscara reserva 1 para esas hojas. La pasada de paleta combina cuatro vecinos de copa con peso menor cuando el contraste es grande. No se modifica la opacidad. Las peras, el tronco y los personajes quedan fuera de esa máscara.

En Chrome a 640 × 400 se giró desde 3,3 rad con paso 0,0015, inclinación 0,68 y zoom 1,2 desde (−5,6, 10,4) a las 18 h. Se apagó Antidestellos. En una región de 70 × 45 del lóbulo frontal, durante los últimos 70 fotogramas de cada recorrido de 85, se contaron diferencias de al menos 24 niveles en un canal RGB. Con la iluminación nueva y sin el filtro se registraron 3.796 y 3.785 cambios. Con el filtro se registraron 2.771 y 2.647. La reducción del 29 % mide solo el filtro espacial y también cuenta el movimiento real de los bordes. No elimina la posibilidad de que dos splats permuten su orden.

Las aristas ignoran el primer nivel de profundidad de RGBA8 y el terreno no recibe el brillo de convexidad. En el camino, desde (0, 10), con giro 3,14, inclinación 0,42 y zoom 0,56, se buscaron tramos de al menos cinco píxeles consecutivos más claros en el canal verde que sus dos vecinos verticales iguales (diferencia de 1 a 30). La ventana x 222–395, y 90–333 dio 11 tramos antes, 1 después y 0 al desactivar la pasada de aristas y brillo en esa toma. Es un indicador de bandas, no una prueba de que cada segmento sea un artefacto. El clima despejado de la prueba difiere de la niebla del vídeo.

## Ensayo de visibilidad y ventana corta

Chrome, 640 × 400, Huerto despejado a las 11, tiempo pausado, yaw inicial 3,14, inclinación 0,32 y zoom 0,42. Se mide el área central de 125 × 67 durante 45 fotogramas por giro. Un retorno es un salto de al menos 32 en un canal RGB seguido de una vuelta a menos de 8 del valor inicial en todos los canales. La métrica incluye detalles que se desplazan realmente.

En la mata original de (−4,5, 4), a 0,001 rad/fotograma, el plano auxiliar por splat (pendiente calculada con la covarianza proyectada y prueba de profundidad del núcleo) aumentó los retornos de 32 a 174. Atenuar bordes dio 180. La reducción global de opacidad también empeoró algunas regiones. Se descartaron estos prototipos. No se probó una malla compartida por objeto.

| Objetivo y altura relativa | rad/fotograma | Sin filtro | Tres muestras |
| --- | ---: | ---: | ---: |
| Mata +0,45 | 0,001 | 43 | 3 |
| Mata +0,45 | 0,003 | 148 | 9 |
| Peral (−6,5, 10) +2,45 | 0,001 | 249 | 19 |
| Peral (−6,5, 10) +2,45 | 0,003 | 368 | 14 |

Una pasada por combinación forzando cada modo. Repitiendo con el interruptor normal en el peral se obtuvieron 239 → 25 y 431 → 19. El filtro se desactivó al detener el giro. Los resultados dependen del encuadre y no miden el coste en FPS ni los errores persistentes de ordenación.

## Degradado de splats (experimental)

O → Imagen → Subpíxel → Degradado de splats. Se activa por separado de Antidestellos. Funciona con el estilo base y el orden normal o paralelo de la escena. El detector de CPU recorre cada nuevo orden enviado al motor. Agrupa centros proyectados en celdas de 3 × 3 y compara contra el splat delantero de cada celda. La distancia 3D y las covarianzas descartan centros lejanos. Es una aproximación al solapamiento, sin comprobar la cobertura exacta. Puede omitir parejas en celdas contiguas o incluir parejas tapadas.

El historial pertenece a dos identificadores estáticos con posición y color constantes. Tres inversiones separadas por cuatro órdenes o menos activan la interpolación RGB. El avance máximo por orden es un quinto de la diferencia entre tonos. Durante la alternancia los dos convergen al punto medio. Si se estabilizan, el delantero recupera su tono y después el trasero. El cambio afecta al splat entero. Sólo se modifica la copia de presentación de los colores. La siguiente subida restaura las filas. Hay un límite de 8192 candidatas y 256 parejas teñidas simultáneamente.

Chrome, mismo peral y encuadre del ensayo anterior, Antidestellos apagado, una pasada por ajuste. Retornos de un fotograma sin y con degradado.

| rad/fotograma | Centro | Franja inferior de 100 píxeles | Resto | Pico de parejas activas |
| --- | --- | --- | --- | --- |
| 0,001 | 226 → 238 | 1770 → 1173 | 9030 → 9031 | 82 |
| 0,003 | 372 → 372 | 1399 → 1401 | 42268 → 42388 | 89 |

El detector registró alrededor de 11 ms de CPU en esa prueba con unos 96 000 splats enviados. La medición toma el último tiempo de detección de cada fotograma y excluye la subida de colores. Se deja apagado por defecto por el coste y la falta de una mejora general. Los saltos sin inversión de orden no activan esta técnica.
