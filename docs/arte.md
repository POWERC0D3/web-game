# Arte y sonido

El juego **no tiene archivos de imagen, modelos ni audio**: todo se genera con código al arrancar. Así pesa poco,
todo encaja con la misma paleta y cualquier pieza se puede cambiar editando un número. Esto es dónde vive cada cosa.

| Pieza | Dónde | Cómo está hecha |
| --- | --- | --- |
| Paleta de 64 colores | `game/mundo/paleta.js` (`PAL`) | Todo el mundo usa índices de esta paleta (`P(i)`). El 63 es el rosa de los cerditos. |
| Modelos del mundo (islas, capilla, árboles, rocas…) | `game/mundo/construir/` | Primitivas del motor (`S.ball`, `S.box`, `S.tube`, `S.lathe`, `S.poly`) y splats sueltos (`B.iso`, `B.disc`), con una rampa de colores para la luz. |
| Personajes | `game/mundo/construir/14-personaje.part.js` y `16-otros-personajes.part.js` | Igual que el mundo; cada pieza (`hero`, `face`, `cape1`…) es una parte del *rig* que se mueve. |
| Parapente | `game/mundo/construir/15-parapente.part.js`, colores en `game/personajes/parapente-formas.js` | Splats por "papel" (cara A/B, costillas, ribete, cintas) que se repintan con la paleta de cada personaje. |
| Animales | `game/mundo/construir/08-fauna-modelos.part.js`, comportamiento en `game/fauna/fauna.js` | Un modelo por especie; cada animal es una pieza del rig. |
| Iconos del grimorio y retratos | `game/ui/iconos-voxel.js` (`VOX`) | Funciones que devuelven el color de cada vóxel de una rejilla 10×10×10; se dibujan girando en un canvas. |
| Texturas de la interfaz (madera, cuero, pergamino, latón) | `styles/texturas-pixel.js` | Se pintan en un canvas al cargar y se guardan como variables CSS (`--tx-wood`…). |
| Marcos, botones y letreros | `styles/interfaz-diegetica.css`, `styles/menus.css` | CSS sobre esas texturas. |
| Efectos de sonido | `game/audio/sonido.js` (`Snd`) | Osciladores y ruido filtrado de WebAudio (`tone`, `burst`). |
| Música | `game/audio/canciones.js` (`SONGS`) | Canciones procedurales: escala, acordes y patrones; rotan cada 32 compases. |
| Cielo, luz de noche, tinte | `game/mundo/cielo.js`, `game/mundo/dia-y-clima.js` (`SKY`) | Colores por hora del día; de noche, capas CSS con charcos de luz alrededor de farolillos y hogueras. |

Si algún día se añaden archivos de verdad (sonidos grabados, texturas), irían en una carpeta `assets/` con
subcarpetas por tipo (`assets/audio/`, `assets/img/`), y se cargarían desde `game/` con rutas relativas a la raíz.
