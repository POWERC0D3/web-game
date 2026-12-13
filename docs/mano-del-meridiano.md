# La Mano del Meridiano

En el Huerto, selecciona el monumento con Tab. La Mano tiene 120 puntos de vida. Acercarte y seleccionarla son acciones seguras. El primer daño despierta al jefe. Al alejarte más de 21 metros puedes esperar fuera de su alcance entre ataques.

| Círculo | Vida restante | Qué anticipa el golpe |
| --- | --- | --- |
| I | Más del 67 % | La pinza concentra el láser. El brazo levantado anuncia el palmazo. |
| II | Del 34 % exclusivo al 67 % | Se suman tres proyectiles guiados. El índice y tres marcas luminosas delatan la salida. |
| III | Hasta el 34 % | Eclipse alterna dos coronas a cinco y diez metros. Las salvas pasan a cinco disparos. |

El láser fija la dirección 460 ms antes del disparo. Cruza su línea cuando cambie el color. Para el palmazo, sal de la cuña o salta sobre la cresta. El golpe levanta al personaje y lo aturde al aterrizar. En cualquier círculo, si estás a menos de 3,6 metros al elegir ataque, la Mano puede intentar una presa. Esquiva el cierre. La presa no se repite dos veces seguidas.

La derrota corta los ataques, mueve los dedos en poses rápidas y deja la mano abierta sobre el suelo. Tras descender el orbe, acércate y pulsa F o toca el aviso para extraer la gema. El contador ◆ se guarda en el progreso del navegador junto con el identificador de la última victoria cobrada. Es un coleccionable personal sin efecto de combate. Recógelo antes de salir del mapa o de la reaparición del jefe.

## Integración

- `compartido/mano.js` controla el ciclo de combate en local y en el servidor. En red, la sala comparte vida, orientación, estado, inicio de cada gesto e identificador de victoria. La simulación de los proyectiles y el contacto con el personaje son locales. No hay un inventario de gemas validado por el servidor.
- `game/mundo/mapa-huerto.js` construye la estatua y sus piezas. El choque físico es el cilindro desplazado de las raíces. El volumen de selección y daño abarca la altura del monumento.
- `game/mundo/mob-mano.js` articula las falanges, actualiza el astrolabio y posa los splats. La onda conserva las alturas originales de cada celda y comprueba su versión antes de restaurarlas.
- `npm run check` prueba la progresión, la fijación de la dirección, la restauración del terreno, la recompensa y una sala con dos clientes. Actualiza cliente y servidor juntos para que compartan los estados nuevos.
