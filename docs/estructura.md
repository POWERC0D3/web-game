# Estructura del proyecto

```
index.html                 solo el marcado de la página (HUD, menús, grimorio)
styles/
  base.css                 lienzo, HUD, controles táctiles, pantalla de carga
  interfaz-diegetica.css   marcos de madera, cuero y pergamino, botones, deslizadores
  menus.css                pestañas, filas de opciones, interruptores, cartel de zona
  texturas-pixel.js        genera por código las texturas de madera/cuero/pergamino de la interfaz
game/                      el juego, repartido por temas (ver abajo)
engine/                    la parte del motor Ink Studio que usamos (MIT) + cambios-nuestros.patch
scripts/build.mjs          junta game/ en game-app.mjs (lo que carga index.html)
tests/humo.py              prueba de humo con capturas; tests/antiguos/ = scripts sueltos de antes
docs/                      esta documentación
```

## Cómo se junta el juego

Todo el código de `game/` comparte **un mismo ámbito**: es un solo programa repartido en archivos.
`game/main.js` lista los archivos con líneas `//@include ruta` y `scripts/build.mjs` las sustituye por
su contenido, en ese orden, para generar `game-app.mjs`. Por eso:

- **El orden importa.** Un archivo puede usar lo que definen los anteriores (y las funciones de cualquiera,
  porque se elevan). No cambies el orden de `main.js` sin motivo.
- **`game-app.mjs` es generado.** No se edita a mano y no se sube a Git; se crea con `npm run build`.
- Los `*.part.js` de `game/mundo/construir/` son **trozos de dentro** de la función `buildWorld()`
  (`construir-mundo.js` los incluye). Usan sus variables locales (`B`, `S`, `P`, `rig`, `stone`…), así que
  no se pueden ejecutar sueltos.

Este reparto es fiel al original: al juntarlos sale exactamente el mismo programa que la copia de seguridad
(`v0-respaldo`), solo que formateado con Prettier.

## Dónde está cada cosa

| Quiero cambiar… | Archivo |
| --- | --- |
| Utilidades de matemáticas, aleatorio con semilla | `game/nucleo/utilidades.js` |
| Colores de la paleta | `game/mundo/paleta.js` |
| Forma de la isla, río, islitas, posiciones de capilla/dado/árboles | `game/mundo/geografia.js` |
| Cómo se construye cada parte del mundo | `game/mundo/construir/NN-*.part.js` |
| Lo que se anima cada fotograma (agua, viento, luces, pose del personaje…) | `game/mundo/actualizar-mundo.js` |
| Cielo, tinte de noche, luces de farolillos y hogueras | `game/mundo/cielo.js` |
| Ciclo de día y clima | `game/mundo/dia-y-clima.js` |
| Personajes (datos), paletas del parapente | `game/personajes/` |
| Movimiento, salto, parapente (física), cámara del jugador | `game/jugador/jugador.js` |
| Suelo y colisiones | `game/jugador/suelo-y-colisiones.js` |
| Lista de habilidades (nombre, rareza, descripción) | `game/combate/catalogo-habilidades.js` |
| Qué hace cada habilidad al lanzarla / mientras dura | `game/combate/lanzar-habilidades.js`, `efectos-de-habilidades.js` |
| Púrpura hueco (rojo, azul, morado) | `game/combate/purpura-hueco.js` |
| Comportamiento de los animales | `game/fauna/fauna.js` (los modelos: `construir/08-fauna-modelos.part.js`) |
| Efectos de sonido / canciones | `game/audio/sonido.js`, `game/audio/canciones.js` |
| Teclado, ratón, mapa | `game/entrada/teclado-y-raton.js` |
| Grimorio y zonas de interacción (F) | `game/ui/grimorio.js` (iconos: `ui/iconos-voxel.js`) |
| Menús de ajustes, admin y música | `game/ui/menus.js`, `game/ui/ajustes-graficos.js` |
| Arranque, estado global, bucle principal | `game/nucleo/` |

## Siguiente paso posible

Pasar a módulos ES de verdad (`import`/`export` en cada archivo) daría archivos independientes y errores más
claros, pero obliga a reescribir cómo se comparte el estado (`G`, `hero`, `cam`…). Se puede hacer poco a poco,
empezando por las partes más aisladas (audio, catálogo de habilidades, iconos).
