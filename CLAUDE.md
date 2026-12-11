# Isla flotante — notas para trabajar en este repositorio

- El usuario escribe en español (a veces por dictado); responde en español y de forma breve.
- El juego se edita en `game/` y se junta con `npm run build` en `game-app.mjs` (generado: no editarlo, no subirlo).
- Todo `game/` comparte un mismo ámbito; el orden está en `game/main.js`. Los `*.part.js` son trozos de dentro de
  `buildWorld()` o `updateWorld()` y no se ejecutan solos. Ver `docs/estructura.md` (incluye recetas para añadir
  islitas, habilidades y personajes).
- Antes de dar algo por terminado: `npm run check` (build + ESLint + Prettier + `node --test` de `compartido/`) y,
  si hay Python, `npm run humo` (prueba de humo con capturas en `tests/capturas/`).
- `compartido/` es código que comparten el juego y el servidor: nada de DOM, `localStorage` ni motor.
- `engine/` es el motor Ink Studio (MIT). Solo se toca si hace falta; cualquier cambio se añade también a
  `engine/cambios-nuestros.patch`.
- La demo pública es un artifact de claude.ai: `npm run publicar` deja en `publicar/` lo que se sube (con el motor en
  la raíz, como espera el artifact).
- Todo objeto o mob nuevo (casa, caseta, árbol, bicho…) se hace como **prototipo + entidades**
  (`game/mundo/prototipos.js` + `game/mundo/entidades.js`), sin esperar a que lo pidan: ver la receta en
  `docs/estructura.md`.
- Commits y CHANGELOG en estilo notas de parche (`New:`, `Fix:`, `Change:`…): de ahí salen solas las novedades de la
  pantalla de carga. Ver `docs/flujo-de-trabajo.md`.
- Ramas: `main` es la versión buena; las variaciones van en ramas propias (ver `docs/flujo-de-trabajo.md`).
