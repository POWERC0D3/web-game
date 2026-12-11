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

/* ---------------- la puerta de una instancia (mundo/puertas.js) ----------------
   El marco es la entidad que se pone en el mapa (puerta_instancia); las hojas, el candado, la llave de la animación y
   la luz de dentro las pone mundo/puertas.js a su lado. Mira a +z (por delante se abre). Medidas en PUERTA_DIM */
const PUERTA_DIM = { hw: 0.8, alto: 2.1, pilar: 0.24 };
proto(
  'puerta_instancia',
  'decoración',
  ({ S, B, P }) => {
    const { hw, alto, pilar } = PUERTA_DIM,
      piedra = { r: [3, 4, 5, 6, 7] },
      oscura = { r: [2, 3, 4, 5] },
      RUNA = [62, 61, 58];
    // escalón, pilares y dintel
    S.box([0, 0.06, 0.32], [hw + pilar * 2 + 0.12, 0.06, 0.28], oscura, { res: 0.035, bump: [0.01, 5] });
    for (const sx of [-1, 1]) {
      S.box([sx * (hw + pilar), (alto + 0.2) / 2, 0], [pilar, (alto + 0.2) / 2, 0.3], piedra, {
        res: 0.035,
        bump: [0.014, 5]
      });
      S.box([sx * (hw + pilar), 0.12, 0], [pilar + 0.05, 0.12, 0.34], oscura, { res: 0.03 });
    }
    S.box([0, alto + 0.32, 0], [hw + pilar * 2 + 0.08, 0.22, 0.34], piedra, { res: 0.035, bump: [0.014, 5] });
    S.box([0, alto + 0.62, 0], [hw * 0.55, 0.1, 0.26], oscura, { res: 0.03 });
    // la piedra clave, con un ojo de luz
    S.box([0, alto + 0.36, 0.33], [0.16, 0.2, 0.04], oscura, { res: 0.02 });
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * TAU;
      B.iso(Math.cos(a) * 0.08, alto + 0.36 + Math.sin(a) * 0.1, 0.38, 0.016, P(RUNA[k % 2]), 2.6, { em: true });
    }
    B.iso(0, alto + 0.36, 0.38, 0.035, P(58), 2.6, { em: true });
    // runas por delante de los pilares
    for (const sx of [-1, 1])
      for (let y = 0.4; y < alto; y += 0.22)
        B.iso(sx * (hw + pilar), y, 0.31, 0.02 + ((y * 7) % 1) * 0.01, P(RUNA[Math.floor(y * 5) % 3]), 2.6, {
          em: true
        });
  },
  {
    choque: {
      cajas: [
        [-PUERTA_DIM.hw - PUERTA_DIM.pilar * 2, -PUERTA_DIM.hw, -0.3, 0.3],
        [PUERTA_DIM.hw, PUERTA_DIM.hw + PUERTA_DIM.pilar * 2, -0.3, 0.3]
      ],
      alto: PUERTA_DIM.alto + 0.6
    },
    luz: { y: PUERTA_DIM.alto + 0.36, r: 3.2, color: [0.75, 0.5, 1], k: 0.8, parpadeo: 0.1 }
  }
);
// una hoja: la bisagra en el origen y la hoja hacia +x. Choca (cerrada tapa el hueco)
proto(
  'puerta_hoja',
  'decoración',
  ({ S, B, P }) => {
    const { hw, alto } = PUERTA_DIM,
      madera = { r: [20, 21, 20, 21] },
      hierro = { r: [1, 2, 3, 4] };
    S.box([hw / 2, alto / 2, 0], [hw / 2 - 0.01, alto / 2, 0.045], madera, { res: 0.03, bump: [0.006, 12] });
    for (const y of [0.35, 1.05, 1.75]) S.box([hw / 2, y, 0], [hw / 2, 0.05, 0.055], hierro, { res: 0.02 });
    for (const y of [0.35, 1.05, 1.75])
      for (let x = 0.1; x < hw; x += 0.2) for (const z of [-0.065, 0.065]) B.iso(x, y, z, 0.018, P(5), 2.6);
  },
  { choque: { caja: [0, PUERTA_DIM.hw, -0.06, 0.06], alto: PUERTA_DIM.alto } }
);
// el candado, colgado en medio por delante
proto(
  'candado',
  'decoración',
  ({ S, B, P }) => {
    const oro = { r: [47, 48, 50, 49] },
      hierro = { r: [2, 3, 4, 5, 6] };
    S.box([0, 0, 0], [0.12, 0.11, 0.05], oro, { res: 0.018 });
    const arco = a => [Math.cos(a) * 0.075, 0.11 + Math.sin(a) * 0.1, 0];
    for (let k = 0; k < 8; k++)
      S.tube([arco((k / 8) * Math.PI), arco(((k + 1) / 8) * Math.PI)], 0.018, 0.018, hierro, { res: 0.012 });
    B.iso(0, -0.02, 0.052, 0.018, P(1), 2.6);
    B.iso(0, -0.05, 0.052, 0.01, P(1), 2.6);
  },
  { choque: false }
);
// la llave: la caña a lo largo de +x (la punta hacia +x), el ojo en el origen; brilla un poco
proto(
  'llave',
  'decoración',
  ({ S, B, P }) => {
    const oro = { r: [47, 48, 50, 49] };
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU,
        b = ((k + 1) / 10) * TAU;
      S.tube(
        [
          [-0.07 + Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0],
          [-0.07 + Math.cos(b) * 0.06, Math.sin(b) * 0.06, 0]
        ],
        0.014,
        0.014,
        oro,
        { res: 0.01 }
      );
    }
    S.tube(
      [
        [0, 0, 0],
        [0.26, 0, 0]
      ],
      0.016,
      0.016,
      oro,
      { res: 0.01 }
    );
    S.box([0.22, -0.04, 0], [0.012, 0.035, 0.008], oro, { res: 0.008 });
    S.box([0.18, -0.03, 0], [0.012, 0.025, 0.008], oro, { res: 0.008 });
    for (let k = 0; k < 6; k++) B.iso(-0.07, 0, 0, 0.012, P(38), 2.6, { em: true });
  },
  { choque: false, luz: { y: 0, r: 1.2, color: [1, 0.85, 0.5], k: 0.8 } }
);
// la luz del otro lado: una cortina que llena el hueco de la puerta abierta (por ella se entra)
proto(
  'puerta_luz',
  'decoración',
  ({ B, P, azar }) => {
    const { hw, alto } = PUERTA_DIM,
      COL = [39, 38, 58, 62, 61];
    for (let k = 0; k < 900; k++) {
      const x = (azar() * 2 - 1) * hw * 0.98,
        y = azar() * alto,
        borde = Math.min(hw - Math.abs(x), y, alto - y) / hw,
        t = Math.min(1, borde * 2.2);
      B.iso(
        x,
        y,
        -0.05 - azar() * 0.25,
        0.04 + 0.03 * azar(),
        P(COL[Math.min(4, Math.floor((1 - t) * 4.99))]),
        1.1 + t,
        {
          em: true
        }
      );
    }
  },
  { choque: false, luz: { y: 1, r: 4.5, color: [1, 0.9, 0.95], k: 1.4, parpadeo: 0.08 } }
);
