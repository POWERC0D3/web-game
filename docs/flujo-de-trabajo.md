# Flujo de trabajo

## Día a día

```
npm run dev      # regenera game-app.mjs cada vez que guardas algo en game/
npm run serve    # sirve el juego en http://localhost:8000
npm test         # prueba de humo: carga sin errores + capturas en tests/capturas/
npm run format   # formatea game/ con Prettier (los .part.js no, porque no son código suelto)
```

`npm test` necesita Python y Playwright (`pip install playwright && playwright install chromium`).

## Commits y notas de parche

Todo lo que se ve en GitHub (commits, PR, etiquetas, CHANGELOG) va como las notas de parche de un juego: frases
cortas en español con una etiqueta en inglés delante.

```
Visual: el barquito de la pantalla de carga ya navega

- New: tres barcos al azar: a remos, de vela o lancha con motor
- Change: el barco avanza por el agua en vez de escorarse
```

Etiquetas: `New`, `Fix`, `Buff`, `Nerf`, `Change`, `Perf`, `Visual`, `Audio`, `UI`.

**Las novedades de la pantalla de carga salen solas de aquí.** En cada `npm run build`, `scripts/novedades.mjs` lee
los commits (el título y las líneas `- Etiqueta: …`), de la más nueva a la más vieja, y si no llega a 14 completa
con las líneas del mismo formato de `CHANGELOG.md`. Lo deja en `carga/novedades.json` (generado, no se sube). Por
eso: una línea con etiqueta = algo que verá el jugador; lo interno (refactors, docs) va sin etiqueta.

Al cerrar una versión: subir `version` en `package.json` y escribir su sección del `CHANGELOG.md` con el mismo
formato (`- New: …`).

## Ramas

- `main`: la versión buena. Es la que se publica en el artifact.
- Una rama por variación o idea: `variacion/parapente-alas`, `prueba/isla-volcan`, `arreglo/colisiones-capilla`…
- Hitos con etiqueta: `v0-respaldo` (copia tal cual del 7/12/2026), y las que vengan (`v1-…`).

## Varias variaciones a la vez con worktrees

Un *worktree* es otra carpeta enlazada al mismo repositorio, con otra rama sacada. Así puedes tener dos
versiones del juego abiertas a la vez sin cambiar de rama ni perder nada:

```
git worktree add ../isla-parapente -b variacion/parapente     # carpeta nueva con una rama nueva
git worktree add ../isla-main main                            # otra carpeta con main
git worktree list                                             # ver todas
git worktree remove ../isla-parapente                         # quitar la carpeta (la rama se queda)
```

Cada carpeta se construye y se sirve por separado (`npm run build` y `npm run serve` con otro puerto:
`python3 -m http.server 8001`).

Para quedarte con una variación: `git switch main && git merge variacion/parapente`.

## Publicar la demo

`npm run publicar` genera la carpeta `publicar/` (no se sube a Git) con todo lo que va al artifact de claude.ai.
Allí el motor está en la raíz (`src/`, `dist/`, `webgl.mjs`…) en vez de en `engine/`; el script reescribe las rutas.

## Motor

`engine/` es una copia de la parte de Ink Studio que usamos (licencia MIT en `engine/LICENSE`), con tres
archivos modificados por nosotros (`src/webgl/renderer.mjs`, `shaders.mjs`, `view.mjs`). El diff exacto está
en `engine/cambios-nuestros.patch`, por si algún día hay que actualizar el motor y volver a aplicarlo.
