/* ---- prototipos de las instancias (mundo/instancias.js): la salida, y luego la puerta, la llave y lo de dentro ---- */

// la salida de una instancia: un corro de mojones bajos alrededor de un círculo de luz dorada que sube en motas (otro
// color que el portal, para no confundirlos). F junto a ella: volver a donde entraste. No choca
proto(
  'inst_salida',
  'decoración',
  ({ S, B, P, azar }) => {
    const piedra = { r: [3, 4, 5, 6, 7] },
      LUZ = [38, 49, 48, 47]; // de crema a amarillo y a ámbar
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.26,
        r = 0.95;
      S.box([Math.cos(a) * r, 0.16, Math.sin(a) * r], [0.09, 0.16 + azar() * 0.05, 0.09], piedra, {
        res: 0.028,
        bump: [0.01, 6]
      });
      B.iso(Math.cos(a) * r, 0.36, Math.sin(a) * r, 0.03, P(49), 2.6, { em: true });
    }
    // el círculo: anillos de luz en el suelo, más blancos hacia dentro
    for (let k = 0; k < 220; k++) {
      const t = k / 220,
        a = t * 9 * Math.PI + azar() * 0.3,
        r = 0.8 * Math.sqrt(t);
      B.iso(Math.cos(a) * r, 0.025, Math.sin(a) * r, 0.03, P(LUZ[Math.min(3, Math.floor(t * 4))]), 2.2, { em: true });
    }
    // motas que suben (quietas en el prototipo: una columna suelta)
    for (let k = 0; k < 70; k++) {
      const a = azar() * TAU,
        r = 0.55 * Math.sqrt(azar()),
        y = 0.1 + azar() * azar() * 1.9;
      B.iso(Math.cos(a) * r, y, Math.sin(a) * r, 0.012 + (1 - y / 2) * 0.012, P(y > 1 ? 38 : 48), 1.4, { em: true });
    }
  },
  {
    choque: false,
    luz: { y: 0.5, r: 3.2, color: [1, 0.82, 0.45], k: 1.2, parpadeo: 0.06 }
  }
);
