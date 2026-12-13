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

O → Imagen → Subpíxel → Antidestellos. En el estilo base, con el objetivo casi inmóvil y un giro entre 0,000001 y 0,00055 rad por fotograma, se escoge el color de menor distancia acumulada a las últimas cinco muestras sin filtrar. Se limita la distancia por muestra y se favorece el color más reciente en empates. Se excluye la máscara actual del personaje. Al parar, cambiar de resolución o abandonar la ruta compatible se reinicia el historial. Con 640 × 400 se reservan unos 4,9 MiB de color. Un cambio sostenido puede aparecer dos fotogramas tarde y pueden perderse detalles muy breves. No altera la ordenación interna de los splats.

Ensayo en Chrome, Huerto (−8, −8), junto al peral (−9, −9), zoom 0,6, yaw inicial 0,6, pitch 0,25 y simulación pausada. Dos pasadas por variante en orden ABBA. En 80 fotogramas por pasada se cuentan por píxel saltos de al menos 32 niveles en algún canal RGB que vuelven a menos de 8 del color inicial tras uno o dos fotogramas. Se mide el canvas, sin distinguir entre un cambio legítimo de cobertura y un error de orden.

| Giro en rad/fotograma | Media sin filtro | Media con filtro |
| --- | ---: | ---: |
| 0,00006 | 12.824 | 1.269,5 |
| 0,00025 | 12.418 | 1.801 |
