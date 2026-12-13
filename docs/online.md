# El online

Cómo funciona el online del juego, cómo se prueba y dónde se aloja. Cómo está montado el código, en
`docs/estructura.md`; las medidas, en `docs/rendimiento.md`.

## La idea del juego (a grandes rasgos, puede cambiar)

- Cada jugador tiene su **isla propia**: un mundo aparte que hace de base, privado. La mejora, personaliza su casa y
  craftea.
- Desde ahí baja al **mundo compartido**: lobbies de unas 50 personas, 10–15 en pantalla. Allí se encuentra con otros
  jugadores, que pueden atacarle o hacer party con él. Explora, tala, caza bichos y vuelve a la base a mejorar.
- Las **instancias** se generan por semilla al abrir una puerta y se borran al quedarse vacías.
- Quizá más adelante: **base contra base**, un modo de asalto a la isla de otro jugador.

## Qué hay (prototipo, versión 0.5)

- **Servidor:** Node.js + Colyseus 0.18 (`servidor/`). Dos tipos de sala:
  - `mundo`: una por mapa del mundo (principal, prueba…), hasta 50 jugadores; si se llena, se abre otra.
  - `instancia`: una por puerta abierta; se entra por su id y se borra al quedarse vacía.
  - `isla`: la de cada jugador, una por dueño. La abre él al estar en su isla y vive mientras esté dentro; los demás
    pueden visitarla (`/visit <jugador>`) si no está cerrada (`/island private on`). Solo el dueño cambia cosas. El
    dueño se reconoce por un secreto guardado en su navegador (los demás ven solo una huella: `duenoDe`).
- **Quién manda:** cada cliente dice dónde está y el servidor lo vigila (velocidad, saltos de sitio, mensajes por
  segundo, chat). La autoridad del servidor llega con el combate (etapa C).
- **Lo rápido** (posiciones, 20 por segundo) va en binario y cuantizado (`compartido/protocolo.js`): 22 bytes de
  subida y 6 + 19 bytes por jugador cercano de bajada. Cada uno recibe solo los 15 más cercanos a menos de 48 m.
- **Cada posición lleva la hora común en que se mandó**, y los demás se dibujan un poco en el pasado (el colchón, de
  60 a 400 ms según lo que tarden en llegar), entre dos posiciones y a su ritmo, no al de la red. Si algo se dibujó
  mal (faltaba una posición y giró), se corrige poco a poco.
- **Lo lento** (jugadores, puertas abiertas, cofres) va en el estado de Colyseus, por diferencias.
- **Hora y clima** salen del reloj común (el del servidor): todos los de un mapa ven lo mismo sin mandar nada. Si
  alguien los cambia (`/time`, `/weather`, el menú de admin), cambian para toda su sala.
- **Nombre:** la primera vez sale una ventana para elegirlo; luego, `/name`.
- **Mobs:** en las salas del mundo los mueve el servidor, con el mismo cerebro que sin online
  (`compartido/mobs.js`). Los clientes le avisan de los focos que conocen, con una rejilla de alturas de alrededor (el
  servidor no tiene el terreno); él los llena, los mueve y manda los cercanos 10 veces por segundo (7 + 16 bytes por
  mob). Los golpes los detecta quien golpea y los manda; la vida, el empujón, la muerte y el slime partido son del
  servidor.
- **Puesto a mano:** las entidades que pones, mueves o borras (editor, `/entity`) y los mobs (`/mob`, editor) se
  ven en tu sala cuando sueltas, no mientras editas. Lo de los demás no se guarda en tu partida y, al salir de la sala,
  vuelve como estaba. El terreno esculpido y el pincel no se mandan.
- **Vida y PvP:** la vida de cada jugador la lleva el servidor. En el mundo y en las instancias todos pueden
  atacarse (Tab elige a quién apuntan las habilidades); en las islas, no. Los golpes los detecta quien golpea y el
  servidor solo los acepta entre jugadores cercanos, con un daño y un ritmo máximos (`COMBATE`). Quien cae vuelve a
  su isla con la vida llena; en el chat sale quién ha derrotado a quién. Bots que pegan: `--pegar`.
- **Gestos y personaje:** los gestos (saludar, aburrirse, sentarse, dormir) se ven en tu títere; si cambias de
  personaje, los demás te ven con el nuevo al momento.
- **Chat:** lo que dices va a tu sala, con bocadillo y voz encima de tu personaje; los comandos son solo tuyos.
- **Sin servidor**, el juego va igual que siempre, en solitario. Si se corta, sigue y vuelve a probar solo.
- **Versión del protocolo** (`PROTO`): si el juego y el servidor no coinciden, el servidor pide recargar la página.

## Cómo se prueba en casa

1. `npm run serve` (el juego, en http://localhost:8000) y `npm run online` (el servidor, en el puerto 2567).
2. En el juego, `/online on` conecta con el servidor de este equipo; `/online off` vuelve a solitario. También vale
   `?servidor=ws://…` en la dirección. Otros comandos: `/name`, `/ping`, `/mute`.
3. **Bots** (clientes de Colyseus en Node, sin navegador): `npm run bots -- 5 --mapa prueba --centro x,y,z --hablar`.
   Con un solo navegador y bots se ve todo; cada Chrome de prueba pesa ~700 MB.
4. **Carga:** `npm run carga -- 50 --segundos 20` (50 bots a la vista de todos; mide el servidor y la bajada).
5. **Pruebas automáticas:** `npm test` (compartido y servidor; también en `npm run check`).
6. El servidor dice cómo está en http://localhost:2567/salud.

## Infraestructura

| Momento | Dónde | Coste |
|---|---|---|
| Desarrollo | El PC: `npm run online` en el puerto 2567 | 0 € |
| Que entre alguien de fuera | El PC + `cloudflared` (túnel de Cloudflare), con `wss://ws-game.alvaro.cloud` | 0 € |
| Siempre encendido | EC2 `t4g.small` (ARM, 2 GB) con los créditos de AWS y el mismo túnel dentro | Créditos |
| Producción | EC2 o Lightsail con 2 GB o más; al acabarse los créditos, comparar con Hetzner | ~5–12 $/mes |
| Archivos del juego | S3 detrás de Cloudflare, en `game.alvaro.cloud` | 0 € |
| Cuentas y progreso (etapa C) | PostgreSQL (el guardado del jugador como JSONB); Supabase ya está disponible | 0 € al empezar |

- **El túnel** (ya creado en el PC): `isla-online`, que lleva `ws-game.alvaro.cloud` al puerto 2567. Su configuración está en
  `%USERPROFILE%\.cloudflared\config.yml` (y su clave, junto a ella: no se sube). Para que entre gente de fuera:
  `npm run online` y `npm run tunel`; se comprueba en https://ws-game.alvaro.cloud/salud. Es un nombre de un solo nivel
  (`ws-game`, no `ws.game`) porque el certificado gratis de Cloudflare cubre solo `*.alvaro.cloud`.
- **La web** (ya montada): bucket `game-alvaro-cloud` (eu-north-1, sin acceso público) y CloudFront `E258LGCNS6X4ZM`
  (`d2zt6fxqzzb626.cloudfront.net`) con el certificado `*.alvaro.cloud`; en Cloudflare, `game` es un CNAME a ese
  dominio, sin proxy (nube gris). Subir una versión nueva: `npm run web` (publicar + sincronizar + vaciar la caché).
- El juego se conecta solo al servidor en `game.alvaro.cloud` (`RED_POR_DEFECTO` en `game/red/red.js`).
- La demo de claude.ai (artifact) sigue siendo en solitario: no puede abrir un WebSocket a un servidor de fuera.
- El túnel evita abrir puertos y gestionar certificados, y oculta la IP. Cloudflare corta los WebSocket callados: el
  servidor manda un latido cada 10 s.
- Despliegue previsto: Node LTS como servicio de `systemd`, `git pull && npm ci --omit=dev` y reiniciar; registros
  con `journald`.
- AWS: mirar en Billing → Credits cuándo caducan los créditos, poner una alerta en Budgets y no dejar nada encendido
  sin necesidad.
- Un servidor de 50 jugadores necesita más de 0,5 GB de RAM (Lightsail Nano se queda corto).

## Lo que falta (etapa C, cada cosa con su plan)

1. Autoridad del servidor: física y suelo en `compartido/`, el servidor simula con las órdenes (`ordenDeTeclas`),
   predicción y reconciliación en el cliente.
2. Mobs: el suelo del servidor sale de las rejillas que mandan los clientes (con autoridad, del terreno en
   `compartido/`); daño a los jugadores.
3. Combate en red: eventos, daño decidido en el servidor; PvP y party.
4. Cuentas (invitado → Discord o Google) y Postgres; guardar la isla y el progreso en el servidor
   (`guardadoGrupo('progreso')` ya los separa). Política de privacidad y borrar la cuenta.
5. Islas: guardarlas en el servidor (visitarlas sin su dueño dentro), amigos; después, base contra base.
6. NPC con rutina por la hora del reloj común.
7. Escalar: varios procesos con Redis (los avisos entre salas de `servidor/instancias.js` irían por ahí).
8. Detalles: comprobar en el servidor que estás cerca de la puerta que abres; sacar de la sala a los inactivos;
   filtro de palabras del chat; comandos de depuración solo para administradores.
