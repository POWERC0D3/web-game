# Rendimiento de la isla: qué consume y qué hacer

6 de diciembre de 2026 · Power

> Copia de la auditoría hecha en Claude Docs. Es una foto de ese día: parte de lo que dice ya se cambió después (por ejemplo, la roca de debajo de la isla ahora son losas con muy pocos splats).

Auditoría sin cambios en el juego. Datos medidos sobre la versión publicada: 316.825 splats en total.

## De dónde salen los splats

| Parte | Splats | % |
| --- | --- | --- |
| Roca de debajo de la isla (casi nunca se ve) | 77.600 | 25 % |
| Suelo bajo la hierba, caminos y suelos | 87.300 | 28 % |
| Pinos | 52.500 | 17 % |
| Capilla, pedestal y troncos (resto de estructuras) | 36.400 | 11 % |
| Briznas de hierba | 32.100 | 10 % |
| Disco del agujero negro | 12.800 | 4 % |
| Agua y charcos | 6.100 | 2 % |
| Lluvia, nubes, cascada, niebla y partículas | 12.000 | 4 % |

## Qué consume, ordenado por coste

| # | Qué | Coste | Importancia visual | Por qué cuesta | Alternativa | Calidad que se pierde |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Aparición/desaparición del mapa | Muy alto | Alta | Al andar se reenvían a la gráfica 160–250 de las 619 filas de datos (5–8 MB por fotograma), porque los splats de cada zona están desperdigados por la memoria. | Activar la versión de este efecto que ya trae el shader del motor (u\_reveal), o reordenar los splats por zona tras construir el mundo. | Ninguna. |
| 2 | Roca de debajo de la isla | Alto | Baja | El 25 % de los splats se ordenan y se dibujan aunque la isla los tape casi siempre. | Resolución 2–3 veces más gruesa abajo, o facetarla con K.facets. | Muy baja: solo se ve en el borde o al caer. |
| 3 | Suelo bajo la hierba | Alto | Media | Otro 28 % de los splats, la mitad cubiertos por las briznas. | Resolución más gruesa (de 0,085 a unos 0,12) donde hay hierba encima. | Baja. |
| 4 | Luces dinámicas (K.light) | Alto a ratos | Alta | Sigue 223.000 splats y, al moverse el farolillo, recalcula todas las lámparas a la vez: picos de 4–14 ms. | Dejar fijas las lámparas fijas y cambiar la luz del farolillo por un brillo pintado bajo el personaje. | Baja: el farolillo deja de teñir la piedra. |
| 5 | Ordenar los splats por profundidad | Medio | Imprescindible | 4,2 ms por cada ordenación con 317.000 splats; ahora se hace cada 3 fotogramas. | Bajar el número de splats (puntos 2, 3 y 6) o hacerlo en un proceso aparte. | Ninguna. |
| 6 | Pinos | Medio | Alta | El 17 % de los splats, en pisos muy finos. | Resolución algo más gruesa o pisos facetados. | Baja. |
| 7 | Disco del agujero negro | Medio | Baja (está lejos) | 12.800 splats girados en la CPU y reenviados cada 3 fotogramas. | Reducirlo a unos 4.000 splats o simplificarlo como pediste. | Muy baja. |
| 8 | Lluvia | Bajo-medio | Alta | 900 splats movidos en la CPU en cada fotograma. | El motor tiene lluvia que cae en la propia gráfica (tipo 2). | Ninguna. |
| 9 | Animación del agua | Bajo | Alta | 6.100 colores recalculados cada 2 fotogramas, con todas las ondas. | Dejarla así. | — |
| 10 | Filtro pixel art (paleta, tramado, bordes) | Bajo, fijo | Imprescindible | Se aplica a cada píxel de 480×300. | Bajar a 240–300 píxeles solo en el móvil. | Baja en el móvil. |

## Lo que ya no consume

| Qué | Por qué |
| --- | --- |
| Viento en hierba y pinos, hojas cayendo | Ya se calcula en la gráfica, sin reenviar datos. |
| Lógica del personaje | Menos de 0,2 ms por fotograma. |
| Nubes, niebla y cascada | Menos de 5.000 splats y actualizados a ritmo reducido. |

## Nota sobre las medidas

Los tiempos de CPU y el recuento de filas se midieron aquí, en un entorno sin tarjeta gráfica. El coste real de la tarjeta gráfica solo se puede ver en tu dispositivo, con "Gráficos → Perfil de rendimiento".
