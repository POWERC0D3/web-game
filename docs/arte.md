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

## Dirección artística alternativa · Lumbre

Se cambia en **O → Imagen → Dirección artística** o con **V** al jugar. Se guarda como
`isla-equipo.arte1`. Original conserva los ajustes de Estilo del jugador. Lumbre trabaja sobre el
fotograma y devuelve la paleta de la zona al terminar el dibujo. Las vistas de diagnóstico de
capas y calor suspenden Lumbre. El editor conserva su tecla de pegar.

### Reglas para construir un modelo

1. **Silueta antes que textura.** Comprueba a distancia de juego que se distinguen la base,
   el cuerpo y el remate. Deja huecos reales entre formas, por ejemplo entre el asa y un farol.
   Usa menos bandas en las superficies grandes y reserva los acentos para las uniones y el punto focal.
2. **El color depende del material.** Usa rampas del mundo para el color de partida. En un
   prototipo de categoría `árbol`, la copa se identifica por el predominio de verde y recibe un
   gradiente según la altura local. La madera conserva su color. Las rocas reciben una mezcla
   de sombra violeta y luz arcillosa. Las piezas mixtas pueden separarse por material.
3. **La escala se decide en 3D.** La forma de una hoja se ensancha en los ejes horizontales,
   mientras que la hierba crece más en vertical. El viento mueve más las puntas altas de las copas.
   Los tamaños de colisión, posiciones del servidor y datos de las celdas no dependen del modo.
4. **Elige dónde brilla.** Para el cuerpo de una luminaria usa latón o piedra. Reserva el
   tipo emisivo para la fuente. La opción `luz` ilumina objetos próximos según distancia y hora.
   Las piezas transparentes mantienen la huella gaussiana suave.

Ejemplo de un remate reutilizable con una rampa de partida y un material explícito.

```js
proto('remate_ejemplo', 'decoración', ({ S }) => {
  S.lathe([0, 0, 0], 0.3, [0.2, 0.045], { r: [19, 59, 48, 49] }, { res: 0.04 });
}, { material: 'latón', choque: false });
```

### Del splat al píxel

- `game/visual/lumbre.js` define 48 tintas comunes. Hasta 16 colores de la zona completan la
  paleta por distancia de color ponderada. La selección se reutiliza por identidad de paleta.
- `lumbreMaterial` etiqueta una sola vez los prototipos al construirlos. El campo 12 se reserva
  para marcas en splats fijos. El terreno usa −71, el agua −72, el follaje de −73 a −74 según altura,
  la piedra −75 y el latón −76. Las marcas explícitas y las copias del catálogo tienen prioridad.
  La opción `material` admite `follaje`, `piedra`, `latón` o `conífera`. El valor vacío omite el etiquetado automático.
- En las coníferas, usa los verdes 9 a 12 y el eje local Y como tronco. La altura se codifica
  entre −77 y −78. Los campos 13 a 15 guardan el desplazamiento de la rama. Al colocar una copia,
  `splatsCopiar` gira y escala ese vector sin trasladarlo. El shader solo lo aplica en Lumbre.
- `engine/src/webgl/shaders.mjs` transforma la covarianza, da forma facetada a la huella opaca
  y aplica el tratamiento por material antes de las luces locales. Lumbre usa la pasada nativa
  del motor. El sol usa las normales de los splats en tres bandas antes de resolver la paleta.
  Las sombras de contacto de pantalla son una aproximación con las cuatro profundidades vecinas.
  El borde, el halo y la atmósfera se añaden después de la paleta, por lo que la imagen final
  puede tener más de 64 colores. Los ajustes del perfil están en `lumbreFrame`.
- El bordado del primer personaje usa 106 splats locales, sigue el segundo hueso de la capa
  y devuelve su espacio al cambiar de modo o de personaje. No se guarda ni se sincroniza.

### Comprobación

Compara con V sin mover la cámara. En la isla comprueba la lectura del personaje sobre el camino,
el agua de día y los faroles de noche. En el Huerto comprueba el follaje y el aro de latón. En
Amapolas comprueba que las flores rojas se separan de los verdes. En el Templo revisa el contorno
de la cascada y las siluetas lejanas. Repite al girar y al acercarte para detectar parpadeos.

### Rotación de miniaturas

La [guía de SpriteCook](https://www.spritecook.ai/blog/rotate-pixel-art-rotsprite-baked-angles-sprite-stacking)
inspiró la caché de ángulos de `game/ui/iconos-voxel.js`. Las tarjetas de Lumbre proyectan el modelo
original en 80 direcciones a demanda. Cada hoja mide 260 × 208 píxeles y la caché admite 40 hojas
(unos 8,25 MiB de datos RGBA sin contar buffers del navegador). La vista grande usa 144 direcciones
y conserva solo el fotograma actual. Se dibuja un contorno exterior de un píxel sobre la silueta
montada. La cámara y el personaje del mundo siguen girando de forma continua.
