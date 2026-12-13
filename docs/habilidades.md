# Habilidades del plantel

Cada personaje tiene seis huecos personalizables. Los conjuntos nuevos sustituyen a los anteriores solo si todos los huecos coinciden con la configuración de fábrica. Para probar el conjunto en un personaje personalizado, se puede equipar cada técnica desde el grimorio o restablecer ese personaje.

| Personaje | Clic izquierdo | Clic derecho | Q | E | Mayús | X |
|---|---|---|---|---|---|---|
| Power | Proyectiles arcanos | Barrera | Meteoro | Géiser arcano | Parpadeo | Cenit |
| Yuki | Lluvia de estrellas | Aliento helado | Bola de fuego | Nova de escarcha | Paso de sombra | Tres inviernos |
| Clank | Corte de viento | Barrera | Rojo | Azul | Impulso | Puerta del alba |
| Moko | Lluvia de estrellas | Torbellino | Raíces | Torbellino de hojas | Voltereta | Bosque de bolsillo |
| Nox | Bumerán arcano | Aliento helado | Raíces | Nova de escarcha | Paso de sombra | Eclipse de tinta |
| Pip | Rayo | Torbellino | Burbuja de río | Géiser arcano | Enredadera | Piedra saltarina |
| Brasa | Corte de viento | Aliento de dragón | Meteoro | Horno de piedra | Cometa | Falla de basalto |
| Lumi | Lluvia de estrellas | Barrera | Bola de fuego | Hilo de seda | Corriente ascendente | Telar de aurora |

## Qué probar en combate

Daño antes de la barrera. Un jugador tiene 30 de vida. La barrera reduce el daño y el empuje un 40 % mientras se mantiene. Un rival que sale de la marca antes del impacto esquiva el golpe.

| X | Daño | Maná | Recarga | Decisión |
|---|---:|---:|---:|---|
| Cenit | 7 | 48 | 12 s | Cubrir con el pilar la salida que deja el meteoro. Hay 1,14 s para abandonar el círculo. |
| Tres inviernos | 3 por corte | 48 | 13 s | Los tres ejes se cruzan en el centro. Para escapar, salir en diagonal entre dos trazos. |
| Puerta del alba | 6 | 40 | 10 s | Reunir enemigos con Azul y empujarlos por un pasillo de 8 m. |
| Bosque de bolsillo | 3 por seta | 46 | 13 s | Cerrar el paso con tres explosiones separadas por 0,4 s. La última deja más tiempo para salir. |
| Eclipse de tinta | 1 + 1 + 6 | 46 | 12 s | Esperar a que el rival gaste su movilidad. El estallido final tiene menos alcance que la atracción. |
| Piedra saltarina | 4 por rebote | 38 | 10 s | El segundo rebote apunta a la marca. Se esquiva mejor en lateral que retrocediendo. |
| Falla de basalto | 5 una vez | 39 | 10 s | Las cuatro crestas amplían el frente. Atacar de lejos cubre más anchura, pero avisa antes. |
| Telar de aurora | 4 por haz | 44 | 12 s | Separarse para colocar al enemigo en el cruce de las dos alas. |

## Criterios para ampliar el sistema

- El catálogo guarda coste, recarga, color y nota inicial. Las combinaciones antiguas siguen disponibles. Para combinar Rojo y Azul hay que equipar Púrpura hueco en X.
- En `game/combate/formas-magicas.js`, cada lanzamiento fija sus eventos de impacto. La zona de aviso y el golpe leen los mismos extremos, radio y tiempo. El daño se resuelve al cruzar el instante, incluso con fotogramas largos.
- El render usa hasta 3072 elipsoides compartidos por fotograma. Dibuja primero al jugador local. Alcanzar el límite puede recortar efectos visuales de los demás. El cálculo de impactos sigue activo.
- Los cráteres son pulsos visuales temporales en la GPU. El mapa y su suelo de colisión se conservan. El canal de cráter es compartido y el último impacto reemplaza al anterior.
- El equilibrio de esta primera versión necesita pruebas de juego con latencia y jugadores móviles. Las pruebas automáticas verifican eventos y huecos. No predicen cuántas veces acertará una técnica.
