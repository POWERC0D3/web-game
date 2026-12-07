# Isla flotante

Juego de navegador en pixel art 3D hecho con *splats* gaussianos sobre el motor Ink Studio.
Vista cenital tipo Zelda, islas flotantes, habilidades, personajes y parapente.

Demo pública: https://claude.ai/artifact/K2acXTaS6D35DTAsQdee8s

## Cómo jugar en local

Hace falta servirlo por HTTP (los módulos no cargan desde `file://`):

```
python3 -m http.server 8000
```

y abrir `http://localhost:8000/`.

## Qué hay en esta versión (copia de seguridad tal cual)

| Archivo / carpeta | Qué es |
| --- | --- |
| `index.html` | Interfaz (menús, grimorio, HUD) y sus estilos |
| `game-app.mjs` | Todo el juego: mundo, fauna, personajes, habilidades, audio, menús, cámara |
| `webgl.mjs`, `src/`, `dist/` | Parte del motor Ink Studio que usa el juego |
| `motor-cambios.patch` | Los cambios que hicimos al motor (renderer, shaders, view) |
| `tools/` | Scripts de prueba con Playwright (capturas y comprobaciones) |
| `LICENSE-ink-studio` | Licencia MIT del motor |

## Controles

WASD moverse · Espacio saltar / planear · Shift movilidad · clic izq. ataque básico · clic der. ataque sostenido ·
Q / E magia de cada mano · X definitiva · F interactuar (grimorio junto al dado, personajes ante la vidriera) ·
rueda zoom (al máximo, mapa) · M música · O ajustes · P admin · R volver al inicio.
