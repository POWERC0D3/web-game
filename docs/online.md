# Preparar el juego para el online

Guía a largo plazo. Aún no hay nada de red: esto recoge qué conviene ir cambiando para que, cuando llegue el online,
no haya que rehacer el juego.

## La idea del juego (a grandes rasgos, puede cambiar)

- Cada jugador tiene su **isla propia**: un mundo aparte que hace de base. La mejora, personaliza su casa y craftea.
- Desde ahí baja al **mundo principal**, que es compartido. Allí se encuentra con otros jugadores, que pueden
  atacarle o hacer party con él. Explora, tala, caza bichos y vuelve a la base a mejorar.
- Quizá más adelante: **base contra base**, un modo de asalto a la isla de otro jugador.
- Escala: no es un MMO. Lobbies de unas 50 personas y combates de 10–15 jugadores a la vez en pantalla.

## Qué reestructurar antes del online (por orden)

1. **El jugador como entidad, no como algo único.**
   - Hoy `hero` es un objeto global que se usa directamente en unos 40 archivos.
   - Pasar a una lista `jugadores[id]` donde el jugador local es uno más, con su posición, velocidad, personaje y
     vida.
   - Se puede hacer poco a poco: primero `hero` pasa a ser `jugadores[yo]`.
2. **Separar las teclas de la lógica.**
   - Cada fotograma se construye una orden pequeña (dirección, salto, habilidad) y la física solo recibe esa orden.
   - Es lo que se enviará al servidor. De paso permite repeticiones y bots.
3. **Separar lo que pasa de cómo se ve.**
   - Lanzar una habilidad crea un evento: `{ quién, qué, dónde, dirección }`.
   - El daño lo resuelve una parte del código y los efectos visuales otra.
   - En el online, el servidor decide el daño y cada navegador solo pinta los efectos.
4. **La lógica, sin depender del navegador.**
   - La física, las colisiones y las reglas de combate deben poder ejecutarse sin DOM ni WebGL, para que el servidor
     (Node) use el mismo código.
   - Hoy todo comparte un único ámbito (`//@include`), así que habrá que ir sacando esa parte a módulos.
5. **Un único sitio para guardar.**
   - Hoy hay unas 13 claves `isla-*` de `localStorage` repartidas por 14 archivos.
   - Separarlas en dos grupos:
     - **del equipo** (gráficos, sonido, chat): se quedan en el navegador;
     - **del progreso** (inventario, personaje, la isla): irán al servidor.
6. **Azar con semilla y un reloj común.**
   - Lo que afecta al juego (hora del día, clima, fauna, botín) tiene que ser igual para todos: usar azar con semilla
     y la hora del servidor.
   - Lo puramente visual (chispas, gotas, salpicaduras) puede seguir con `Math.random()`.
7. **Medir pronto el coste de 10–15 personajes.**
   - Un comando tipo `/clones 15` con copias que se mueven solas.
   - Es el mayor riesgo técnico y se puede medir sin red.
8. **Lo editable, guardado como datos.**
   - Lo que el jugador construye en su isla se guarda como una lista de entidades
     (`{ id, prototipo, posición, giro, escala, nivel }`) que se convierte en splats al cargar.
   - Esa lista es la que guardará el servidor, y la que se ataca en «base contra base».
   - Va de la mano del sistema de entidades del editor.
9. **Identificadores para todo lo que se pueda tocar.**
   - Árboles, bichos, cofres…: un `id` estable para poder decir «el árbol 37 se ha talado».

## Infraestructura (para más adelante)

| Parte                | Opción recomendada                                                                                      | Alternativa                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Archivos del juego   | Cloudflare Pages: gratis y sin coste por tráfico (los splats pesan)                                     | AWS Amplify: gratis solo al principio, luego cobra el tráfico  |
| Servidor de partidas | Node.js + Colyseus (salas, sincronización del estado, emparejamiento) en un VPS (Hetzner, unos 5 €/mes) | AWS EC2: también vale, pero hay que montarlo y mantenerlo todo |
| Cuentas y progreso   | PostgreSQL o Supabase (Postgres con cuentas ya hecho)                                                   | —                                                              |

Antes de nada, el primer paso sería un prototipo pequeño: dos navegadores viéndose moverse en el mapa de prueba, para
medir el coste real.
