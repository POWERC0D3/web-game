# Estabilidad al girar la cámara

En **O → Imagen**, seleccionar **Mejorado**. Para reproducir la base anterior de esta rama, apagar únicamente **Inclinación** y **Orden rápido**. Mantener **Giro estable** encendido y **Color estable** apagado en ambas vistas. El preajuste Original cambia también el arte.

## Cambios activados

- Con la clave fija de distancia, cada trabajador calcula directamente el recuento después del recorte. Reutiliza las coordenadas de cámara, evita la espera del mínimo y máximo globales y envía solo el intervalo ocupado del histograma. El coordinador devuelve los desplazamientos en el mismo búfer. La prueba en tests/orden.test.mjs compara los índices, incluidos empates y trozos vacíos.
- El adelanto se adapta a la entrega de órdenes durante giros continuos, con un máximo de siete fotogramas y 0,10 rad en horizontal. Al inclinar la cámara, la vista de ordenación también anticipa el ángulo vertical hasta 0,08 rad. La cámara que ve el jugador sigue sus controles. Cuando termina un encargo anticipado se pide el siguiente sin esperar la pausa de reposo.
- Color estable es experimental. Reproyecta el color nativo anterior antes de la paleta. Rechaza muestras fuera de campo, sin profundidad compatible o fuera de la clase de objetos, y limita la mezcla al rango de cuatro vecinos. La máscara es de clase, no identifica materiales individuales. La profundidad de 8 bits limita la precisión. No reutiliza el color ya mezclado. Se desactiva al frenar. Reserva cuatro texturas RGBA8 al primer uso, unos 3,9 MiB a 640 × 400.
- En la prueba exploratoria previa a optimizar los trabajadores, con una pasada rápida en el Huerto, hubo 4.115 discrepancias fuertes de media con el render de referencia y 7.036 con el filtro. Las entregas asíncronas variaron entre pasadas. No hay evidencia suficiente para activar la mezcla ni añadir retención de tonos por defecto.

## Comparación en Chrome y WebGL2

Simulación detenida, día despejado a las 11, resolución interna 640 × 400. En el Huerto, posición local (−5, −3), zoom 1,1 y 851.595 splats de escenario. En la isla, aparición y zoom 2,4. Desde yaw 0,6 y pitch 0,25 se avanza un paso angular por fotograma. Nueve lecturas del canvas por recorrido de 100 fotogramas, desde el 19 hasta el 99 cada diez. Para cada captura se vuelve a la misma pose y se esperan cuatro órdenes nuevos. Se cuenta cada píxel cuyo cambio absoluto alcanza 24 sobre 255 en al menos un canal RGB. Dos repeticiones por variante, con orden ABBA en el Huerto y BAAB en la isla. [Datos por captura](giro.csv).

| Zona y paso en radianes | Media anterior | Media nueva | Mediana anterior | Mediana nueva |
|---|---:|---:|---:|---:|
| Huerto vertical +0,004 | 744 | 397 | 648 | 340 |
| Huerto +0,006 | 648 | 426 | 443 | 416 |
| Huerto +0,020 | 3.027 | 1.113 | 2.916 | 937 |
| Huerto −0,012 | 1.681 | 733 | 931 | 512 |
| Isla vertical +0,004 | 1.008 | 539 | 685 | 405 |
| Isla +0,006 | 916 | 434 | 413 | 395 |
| Isla +0,020 | 1.732 | 880 | 1.095 | 528 |

La media es sensible a picos. En el giro lento cambia poco la mediana. En una pasada rápida mejorada de la isla quedaban 1.052 píxeles distintos 11 fotogramas después de parar. A los 21 no quedó ninguno por encima del umbral en ninguna variante. Se mide el desfase respecto al orden asentado. Los cambios de visibilidad reales y el parpadeo que aparece incluso con el orden correcto necesitan otra métrica.

| Medición en ms | Huerto anterior | Huerto nuevo | Isla anterior | Isla nueva |
|---|---:|---:|---:|---:|
| Mediana de entrega del orden | 18,0 | 13,3 | 22,4 | 19,1 |
| Percentil 95 de entrega | 43,8 | 23,6 | 48,0 | 44,8 |
| Mediana entre renders | 5,8 | 5,8 | 5,5 | 5,7 |
| Percentil 95 entre renders | 6,7 | 6,8 | 8,3 | 8,9 |

Las entregas incluyen la espera hasta el hilo principal. Los intervalos entre renders excluyen el inmediatamente posterior a cada lectura. No son tiempos de GPU. La lectura del canvas puede alterar la planificación de los trabajadores. Medidas de un solo equipo con Chrome sin interfaz. Conviene repetir en otras GPU y con la simulación activa antes de generalizar.
