# Modelar una superficie con splats

Usa `superficieRadial(cantidad, punto, emitir)` durante la construcción de un prototipo. Sirve para rocas, frutos, volúmenes de follaje y otras formas que desde su centro tienen una sola salida por dirección. Para arcos, túneles o ramas con huecos hace falta otra parametrización.

- `punto(x,y,z)` recibe una dirección unitaria. Devuelve una posición local. Debe ser continua y determinista. Deforma el radio con funciones de las coordenadas, sin tirar un dado por muestra.
- `emitir(posicion,normal,tamano,direccion)` recibe la normal exterior y un radio tangente estimado por área. Pasa estos valores a `B.disc` con un grosor pequeño. Evita estiramientos extremos porque el disco usa el mismo radio en las dos tangentes.
- Pinta marcas con la dirección o la posición en la piel. Añadir otra nube casi coincidente vuelve a introducir competencia de profundidad.

La distribución de Fibonacci y las derivadas se calculan al generar el modelo. El renderizador, la ordenación y el servidor siguen igual. Pueden seguir saltando píxeles en bordes, al cuantizar la paleta o cuando se cruzan objetos.

## Prueba en el Huerto

Cámara apuntando a la mata (-4.5, 4), altura relativa 0.45, yaw inicial 3.14, pitch 0.32, zoom 0.42, tiempo pausado a las 11. En 640 × 400 se midieron 45 fotogramas por giro en los 125 × 67 píxeles centrales. Se cuenta un retorno cuando algún canal RGB cambia al menos 32 niveles y los tres vuelven a menos de 8 del valor de dos fotogramas atrás. Incluye movimiento legítimo de detalle fino. Cambiar la forma y el contraste afecta al resultado.

| Radianes por fotograma | Original | Radial | Radial más ancha con flores arriba |
| --- | ---: | ---: | ---: |
| 0.001 | 38 | 91 | 168 |
| 0.003 | 58 | 42 | 39 |

Una pasada por configuración. Se conserva el modelo original por defecto. Añade `?radial=1` a la URL antes de entrar al Huerto para ver la primera variante radial en esa mata. La variante ancha se descartó por el resultado a baja velocidad.

