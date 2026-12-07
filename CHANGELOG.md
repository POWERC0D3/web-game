# Cambios

## 0.1.0 — 7 de diciembre de 2026

Primera versión con el proyecto organizado.

- El juego (antes un solo archivo de 2.376 líneas) se reparte en `game/` por temas, con `scripts/build.mjs` para
  juntarlo y un source map para depurar en los archivos reales.
- Estilos y texturas de la interfaz en `styles/`; motor en `engine/` con su licencia y el parche de nuestros cambios.
- Comprobaciones: ESLint sobre el juego juntado, Prettier, y una prueba de humo que lanza todas las habilidades,
  elige todos los personajes, abre los menús, prueba las zonas de interacción, el mapa y el parapente.
- Documentación: estructura con recetas, flujo de trabajo con ramas y worktrees, mapa del arte y rendimiento.
- Contenido del juego: el mismo que la demo publicada ese día (copia en la etiqueta `v0-respaldo`).
