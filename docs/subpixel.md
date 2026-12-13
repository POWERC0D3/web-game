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
