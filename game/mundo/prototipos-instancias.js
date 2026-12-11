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

// cristales: un racimo de prismas que salen del suelo, con un hilo de luz por dentro. Dan luz (cian o violeta). Al
// pie de las paredes de los cañones (mundo/instancia-canones.js)
for (const [v, rampa, nucleo, color, n] of [
  [1, [56, 57, 39], [57, 39], [0.4, 0.85, 1], 5],
  [2, [56, 57, 39], [57, 39], [0.4, 0.85, 1], 3],
  [3, [61, 62, 58], [62, 58], [0.75, 0.5, 1], 4]
])
  proto(
    `cristal_${v}`,
    'decoración',
    ({ S, B, P, azar }) => {
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU + azar() * 0.8,
          r = k ? 0.08 + azar() * 0.1 : 0,
          h = (k ? 0.35 + azar() * 0.35 : 0.75 + azar() * 0.2) * (v === 2 ? 0.7 : 1),
          inc = k ? 0.25 + azar() * 0.3 : 0.05,
          base = [Math.cos(a) * r, -0.05, Math.sin(a) * r],
          punta = [base[0] + Math.cos(a) * h * inc, h, base[2] + Math.sin(a) * h * inc],
          g = (k ? 0.045 : 0.07) * (0.8 + azar() * 0.4);
        S.tube([base, punta], g, g * 0.25, { r: rampa }, { res: 0.022 });
        for (let t = 0.1; t < 0.95; t += 0.12)
          B.iso(
            base[0] + (punta[0] - base[0]) * t,
            base[1] + (punta[1] - base[1]) * t,
            base[2] + (punta[2] - base[2]) * t,
            g * 0.45 * (1 - t * 0.6),
            P(nucleo[t > 0.6 ? 1 : 0]),
            2.4,
            { em: true }
          );
      }
    },
    { choque: false, luz: { y: 0.5, r: 4.8, color, k: 1.5, parpadeo: 0.05 } }
  );

// cofre: la caja (con su luz dentro, que se ve al abrirlo) y la tapa aparte, con el origen en la bisagra (arriba,
// detrás) para girarla (giroX) al abrirlo: mundo/instancias.js. Mira a +z
const COFRE = { ancho: 0.34, alto: 0.4, fondo: 0.22 };
proto(
  'cofre',
  'decoración',
  ({ S, B, P }) => {
    const { ancho: a, alto: h, fondo: f } = COFRE,
      madera = { r: [20, 21, 20] },
      oro = { r: [47, 48, 50] };
    S.box([0, h / 2, 0], [a, h / 2, f], madera, { res: 0.03 });
    for (const x of [-a * 0.65, a * 0.65]) S.box([x, h / 2, 0], [0.028, h / 2 + 0.004, f + 0.006], oro, { res: 0.02 });
    S.box([0, h * 0.82, f + 0.01], [0.05, 0.06, 0.012], oro, { res: 0.015 });
    // dentro: el tesoro, que brilla (tapado mientras está cerrado)
    for (let k = 0; k < 40; k++) {
      const x = (k % 8) / 7 - 0.5,
        z = Math.floor(k / 8) / 4 - 0.5;
      B.iso(x * a * 1.5, h - 0.03 + (k % 3) * 0.01, z * f * 1.5, 0.028, P(k % 4 ? 48 : 38), 2.6, { em: true });
    }
  },
  { choque: { caja: [-0.36, 0.36, -0.24, 0.24], alto: 0.45 } }
);
proto(
  'cofre_tapa',
  'decoración',
  ({ S }) => {
    const { ancho: a, fondo: f } = COFRE,
      madera = { r: [20, 21, 20] },
      oro = { r: [47, 48, 50] };
    S.box([0, 0.06, f], [a + 0.01, 0.06, f + 0.01], madera, { res: 0.03 });
    S.tube(
      [
        [-a - 0.01, 0.1, f],
        [a + 0.01, 0.1, f]
      ],
      f * 0.8,
      f * 0.8,
      madera,
      { res: 0.03 }
    );
    for (const x of [-a * 0.65, a * 0.65]) S.box([x, 0.12, f], [0.03, 0.1, f + 0.02], oro, { res: 0.02 });
  },
  { choque: false }
);
