# Isla flotante · v0.5.5

Juego de navegador en pixel art 3D hecho con *splats* gaussianos sobre el motor Ink Studio.
Vista cenital tipo Zelda, islas flotantes, habilidades, personajes y parapente.

Demo pública: https://claude.ai/artifact/K2acXTaS6D35DTAsQdee8s

## Cómo jugar en local

```
node scripts/build.mjs        # junta game/ en game-app.mjs
node scripts/servir.mjs       # y abre http://localhost:8000/
```

(o `npm run build` y `npm run serve`). Los módulos no cargan desde `file://`, hace falta servirlo. Con
`scripts/servir.mjs` el editor también puede guardar los mundos en `mundos/`.

Antes de subir cambios: `npm run check` (build + ESLint + Prettier) y `npm test` (prueba de humo).

## Organización

| Carpeta | Qué hay |
| --- | --- |
| `index.html`, `styles/` | Página e interfaz |
| `game/` | El juego, repartido por temas: mundo, jugador, personajes, combate, fauna, audio, entrada, ui |
| `engine/` | La parte del motor Ink Studio que usamos (MIT) y el parche con nuestros cambios |
| `scripts/` | `build.mjs` genera `game-app.mjs` |
| `tests/` | Prueba de humo con capturas (`npm test`) |
| `docs/` | Estructura y recetas, flujo de trabajo (ramas y worktrees), arte y sonido, rendimiento |

Detalles en [docs/estructura.md](docs/estructura.md) y [docs/flujo-de-trabajo.md](docs/flujo-de-trabajo.md).
La copia tal cual, antes de reorganizar, está en la etiqueta `v0-respaldo`.

## Controles

WASD moverse · Espacio saltar / planear · Shift movilidad · clic izq. ataque básico · clic der. ataque sostenido ·
Q / E magia de cada mano · X definitiva · F interactuar (grimorio junto al dado, personajes ante la vidriera) ·
rueda zoom (al máximo, mapa) · M música · O ajustes · P admin · R volver al inicio.
