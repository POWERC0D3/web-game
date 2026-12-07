# Cambios

## 0.1.1 — 7 de diciembre de 2026

- Las islitas lejanas aparecen **en bloque**: toda la isla sube y se rellena a la vez cuando entra en la distancia de
  carga, en vez de cortarse por donde pasa el círculo. Al cargar ya no hay transparencias, así que el contorno se
  dibuja en todos los píxeles (también en la parte de abajo de las islas).
- El sol-luna mira siempre a la cámara: su contorno sigue el borde redondo desde cualquier ángulo.
- El río termina recto en un tramo plano del borde, se estrecha un poco antes de caer y se llena de vetas de espuma
  cada vez más claras; las gotas de la cascada empiezan antes del borde, así que no queda agua sin caer.
- La cascada suena más baja.
- Sonido: nuevos volúmenes de **ambiente** (viento, lluvia, río, cascada), **animales** (bichos, pájaros, grillos,
  peces) y **jugador** (pasos, saltos, habilidades) en Ajustes → Sonido.
- La calva de tierra que pisaba el camino de la capilla se ha movido, y la tierra ya no invade ningún camino.

## 0.1.0 — 7 de diciembre de 2026

Primera versión con el proyecto organizado.

- El juego (antes un solo archivo de 2.376 líneas) se reparte en `game/` por temas, con `scripts/build.mjs` para
  juntarlo y un source map para depurar en los archivos reales.
- Estilos y texturas de la interfaz en `styles/`; motor en `engine/` con su licencia y el parche de nuestros cambios.
- Comprobaciones: ESLint sobre el juego juntado, Prettier, y una prueba de humo que lanza todas las habilidades,
  elige todos los personajes, abre los menús, prueba las zonas de interacción, el mapa y el parapente.
- Documentación: estructura con recetas, flujo de trabajo con ramas y worktrees, mapa del arte y rendimiento.
- Contenido del juego: el mismo que la demo publicada ese día (copia en la etiqueta `v0-respaldo`).
