/* ---- el slime: el primer mob ----
   Una gota de gelatina con piel semitransparente, un núcleo más denso dentro, burbujas, un brillo, ojos y una sombra
   en el suelo. Va a saltitos: se aplasta para coger impulso, se estira al subir y al caer se aplasta y tiembla (un
   muelle: m.sq es cuánto se estira, con su velocidad m.sqV). Si estás cerca, salta hacia ti (de momento sin hacer
   daño). Tres tamaños y cuatro colores: cada uno es un prototipo (slime_<color>_<g|m|p>), más la sombra.
   Al golpearlo: destello (capa «golpe»), empujón y aplastón. Sin vida, el grande se parte en 2–3 medianos y el mediano
   en 2–3 pequeños; el pequeño revienta en gotas. */
const SLIME_TAM = {
  g: { r: 0.42, vida: 6, salto: 3.6, paso: 0.04, hijo: 'm', espera: [0.7, 1.6] },
  m: { r: 0.27, vida: 3, salto: 3.2, paso: 0.034, hijo: 'p', espera: [0.5, 1.2] },
  p: { r: 0.16, vida: 1, salto: 2.8, paso: 0.028, hijo: null, espera: [0.35, 0.9] }
};
// rampas de la paleta, de oscuro a claro (la última es el brillo)
const SLIME_COL = {
  verde: [13, 33, 33, 38],
  azul: [56, 56, 34, 57],
  rosa: [41, 51, 37, 38],
  ambar: [46, 47, 48, 49]
};
const SLIME_G = 12; // gravedad de sus saltos
const SLIME_VE = 7; // a esta distancia te ve y salta hacia ti

/* ---------------- los prototipos ---------------- */
// la forma: una gota algo más ancha abajo, con la base plana. Punto de la superficie en la dirección (u, v, w)
function slimeSuperficie(R, u, v, w) {
  const H = R * 1.25,
    cy = H * 0.47,
    ry = H * 0.53,
    ancho = R * (1 + 0.14 * Math.max(0, -v)) * (1 - 0.12 * Math.max(0, v)); // barriga abajo, algo más estrecha arriba
  return [u * ancho, Math.max(0.012, cy + v * ry), w * ancho];
}
function slimeSplats(R, paso, rampa, azar) {
  const L = [],
    H = R * 1.25,
    sol = norm([-0.25, 0.75, -0.6]),
    tono = (n, desde, hasta) => {
      const l = clamp(0.55 + 0.6 * (n[0] * sol[0] + n[1] * sol[1] + n[2] * sol[2]), 0, 0.999);
      return PACK[rampa[desde + Math.floor(l * (hasta - desde + 1))]];
    },
    esfera = (k, N) => {
      const yy = 1 - (2 * (k + 0.5)) / N,
        q = Math.sqrt(1 - yy * yy),
        a = k * 2.399963;
      return [q * Math.cos(a), yy, q * Math.sin(a)];
    };
  // piel: semitransparente; donde se ve de canto se juntan más capas y queda un borde más lleno
  const area = 4 * Math.PI * R * R * 1.1,
    N = Math.round(area / (paso * paso)),
    s = paso * 0.8;
  for (let k = 0; k < N; k++) {
    const d = esfera(k, N);
    if (d[1] < -0.8) continue; // la base la pone el disco de abajo
    const p = slimeSuperficie(R, ...d);
    L.push([p[0], p[1], p[2], s, s, s, tono(d, 1, 2), 0.5 + azar() * 0.1]);
  }
  // la base: un disco plano y algo más denso (lo que pisa)
  for (let r = 0; r < R * 1.05; r += paso * 0.9)
    for (let a = 0, n = Math.max(1, Math.round((TAU * r) / paso)); a < n; a++) {
      const t = (a / n) * TAU;
      L.push([Math.cos(t) * r, 0.015, Math.sin(t) * r, s, paso * 0.25, s, PACK[rampa[1]], 0.5]);
    }
  // núcleo: una gota más pequeña y opaca, más oscura, que se ve a través de la piel
  const Rn = R * 0.55,
    Nn = Math.round((4 * Math.PI * Rn * Rn) / (paso * paso));
  for (let k = 0; k < Nn; k++) {
    const d = esfera(k, Nn),
      p = slimeSuperficie(Rn, ...d);
    L.push([p[0], p[1] + H * 0.08, p[2], s, s, s, tono(d, 0, 1), 1.6]);
  }
  // burbujas sueltas por dentro
  for (let k = 0, n = 3 + Math.round(R * 10); k < n; k++) {
    const a = azar() * TAU,
      d = Math.sqrt(azar()) * R * 0.6,
      y = H * (0.25 + azar() * 0.5),
      b = R * (0.04 + azar() * 0.05);
    L.push([Math.cos(a) * d, y, Math.sin(a) * d, b, b, b, PACK[rampa[3]], 0.75]);
  }
  // brillo arriba a la izquierda, delante: unas gotas claras que brillan solas
  const bd = norm([-0.45, 0.8, 0.4]),
    bp = slimeSuperficie(R, ...bd);
  for (let k = 0; k < 4; k++) {
    const e = k * 0.035 * R;
    L.push([bp[0] - e, bp[1] - e * 0.6, bp[2] + 0.01, R * 0.07, R * 0.045, R * 0.03, PACK[38], 2.2, 32]);
  }
  // ojos: dos óvalos negros delante (+z), con su chispa, y una sonrisa pequeña
  for (const lado of [-1, 1]) {
    const d = norm([lado * 0.34, 0.22, 0.92]),
      p = slimeSuperficie(R, ...d),
      z = p[2] + 0.01;
    L.push([p[0], p[1], z, R * 0.075, R * 0.13, R * 0.03, PACK[29], 3]);
    L.push([p[0] - R * 0.025, p[1] + R * 0.05, z + 0.006, R * 0.028, R * 0.028, R * 0.015, PACK[38], 3, 32]);
  }
  for (let k = -2; k <= 2; k++) {
    const d = norm([k * 0.07, 0.02 - Math.abs(k) * -0.02 - 0.04, 0.97]),
      p = slimeSuperficie(R, ...d);
    L.push([p[0], p[1] + Math.abs(k) * R * 0.018, p[2] + 0.01, R * 0.03, R * 0.022, R * 0.015, PACK[29], 3]);
  }
  return L;
}
for (const t in SLIME_TAM)
  for (const c in SLIME_COL)
    proto(`slime_${c}_${t}`, 'mob', ({ azar }) => slimeSplats(SLIME_TAM[t].r, SLIME_TAM[t].paso, SLIME_COL[c], azar), {
      crudo: true,
      choque: false
    });
// sombra de los mobs: un disco oscuro y suave de radio 1 (se escala con el mob y encoge cuando salta)
proto(
  'sombra',
  'mob',
  () => {
    const L = [];
    for (let r = 0; r < 1; r += 0.12)
      for (let a = 0, n = Math.max(1, Math.round((TAU * r) / 0.12)); a < n; a++) {
        const t = (a / n) * TAU;
        L.push([Math.cos(t) * r, 0.008, Math.sin(t) * r, 0.11, 0.004, 0.11, PACK[0], 0.3 * (1 - r * 0.7)]);
      }
    return L;
  },
  { crudo: true, choque: false }
);

/* ---------------- el mob ---------------- */
const slimeAzar = (a, b) => a + Math.random() * (b - a);
function slimeSonido(m, f0, f1, dur, vol) {
  const d = Math.hypot(m.pos[0] - hero.x, m.pos[2] - hero.z);
  if (d > 9 || G.now - (SLIME_SON.t || 0) < 0.05) return;
  SLIME_SON.t = G.now;
  Snd.tone(f0, f1, dur, vol * (1 - d / 9), 'sine');
}
const SLIME_SON = { t: 0 };
mobTipo('slime', {
  props: [
    { k: 'color', nombre: 'color', opciones: Object.keys(SLIME_COL).map(c => [c, c]) },
    {
      k: 'tam',
      nombre: 'tamaño',
      opciones: [
        ['g', 'grande'],
        ['m', 'mediano'],
        ['p', 'pequeño']
      ]
    }
  ],
  crear(m, { color, tam = 'g' } = {}) {
    if (!SLIME_COL[color]) color = Object.keys(SLIME_COL)[(Math.random() * 4) | 0];
    if (!SLIME_TAM[tam]) throw new Error('Tamaño: g, m o p.');
    const T = SLIME_TAM[tam];
    Object.assign(m, {
      color,
      tam,
      vida: T.vida,
      vidaMax: T.vida,
      est: 'quieto',
      t: slimeAzar(0.2, 1),
      sq: 0,
      sqV: 0,
      fase: Math.random() * TAU,
      destello: 0
    });
    m.sombra = mobPieza(m, 'sombra', { escala: T.r * 1.1 });
    m.sombra.noElegir = true;
    m.cuerpo = mobPieza(m, `slime_${color}_${tam}`);
  },
  radio: m => SLIME_TAM[m.tam].r,
  alto: m => SLIME_TAM[m.tam].r * 1.25 * (1 + m.sq),
  paso(m, dt, t) {
    const T = SLIME_TAM[m.tam],
      p = m.pos,
      suelo = groundAt(p[0], p[2], p[1] + 0.3) ?? p[1];
    // el cerebro: quieto → coge impulso → salta → cae
    if (m.est === 'quieto') {
      if (p[1] > suelo + 0.02) m.est = 'aire';
      else if ((m.t -= dt) <= 0) {
        m.est = 'carga';
        m.t = 0.22;
        const J = jugadorCerca(p[0], p[2], m.mapa), // (va a por el jugador más cercano)
          dx = J ? J.j.x - p[0] : 0,
          dz = J ? J.j.z - p[2] : 0,
          d = J ? J.d : Infinity;
        let ox, oz;
        if (d < SLIME_VE) {
          // hacia ti (si ya está encima, un saltito en el sitio)
          const paso = Math.min(Math.max(0, d - T.r - 0.35), 1.6);
          ox = p[0] + (dx / (d || 1)) * paso;
          oz = p[2] + (dz / (d || 1)) * paso;
        } else {
          // por su zona
          const a = Math.random() * TAU,
            r = Math.random() * 3.5;
          ox = m.casa[0] + Math.cos(a) * r;
          oz = m.casa[2] + Math.sin(a) * r;
          const ex = ox - p[0],
            ez = oz - p[2],
            l = Math.hypot(ex, ez),
            max = 0.6 + T.r * 2;
          if (l > max) [ox, oz] = [p[0] + (ex / l) * max, p[2] + (ez / l) * max];
        }
        m.destino = [ox, oz];
      }
    } else if (m.est === 'carga') {
      if ((m.t -= dt) <= 0) {
        const [ox, oz] = m.destino,
          dx = ox - p[0],
          dz = oz - p[2],
          d = Math.hypot(dx, dz),
          vy = T.salto * slimeAzar(0.85, 1.1),
          vuelo = (2 * vy) / SLIME_G;
        m.vel = [dx / vuelo, vy, dz / vuelo];
        if (d > 0.05) m.giroObj = Math.atan2(dx, dz);
        m.est = 'aire';
        m.sqV += 3;
        slimeSonido(m, 260 / T.r ** 0.3, 420 / T.r ** 0.3, 0.09, 0.025);
      }
    }
    if (m.est === 'aire') {
      m.vel[1] -= SLIME_G * dt;
      const nx = p[0] + m.vel[0] * dt,
        nz = p[2] + m.vel[2] * dt,
        delante = groundAt(nx, nz, p[1] + 0.3);
      // una pared o un borde sin suelo: no avanza
      if (delante === null || delante > p[1] + 0.15) m.vel[0] = m.vel[2] = 0;
      else {
        p[0] = nx;
        p[2] = nz;
      }
      p[1] += m.vel[1] * dt;
      const s2 = groundAt(p[0], p[2], p[1] + 0.3);
      if (s2 !== null && p[1] <= s2 && m.vel[1] <= 0) {
        // aterriza: aplastón según lo fuerte que cae, y a temblar
        p[1] = s2;
        m.sqV += m.vel[1] * 1.1;
        m.vel = [0, 0, 0];
        m.est = 'quieto';
        m.t = slimeAzar(...T.espera);
        slimeSonido(m, 170 / T.r ** 0.3, 90 / T.r ** 0.3, 0.12, 0.035);
      }
      if (p[1] < -200) return mobBorrar(m); // se cayó del mundo
    }
    // el muelle: hacia dónde tira según lo que hace (respira quieto, se aplasta al cargar, se estira al subir)
    const obj =
      m.est === 'carga'
        ? -0.3
        : m.est === 'aire'
          ? clamp(Math.abs(m.vel[1]) * 0.05, 0.03, 0.22)
          : 0.035 * Math.sin(t * 2.6 + m.fase);
    m.sqV += (150 * (obj - m.sq) - 7 * m.sqV) * dt;
    m.sq = clamp(m.sq + m.sqV * dt, -0.45, 0.55);
    if (m.giroObj !== undefined) {
      let dg = ((m.giroObj - m.giro + Math.PI) % TAU) - Math.PI;
      if (dg < -Math.PI) dg += TAU;
      m.giro += dg * Math.min(1, dt * 10);
    }
    // dibujar: el cuerpo deformado (volumen constante), inclinado hacia donde va, y la sombra en el suelo
    const sy = 1 + m.sq,
      sxz = 1 / Math.sqrt(sy),
      hv = Math.hypot(m.vel[0], m.vel[2]),
      inclina = m.est === 'aire' ? clamp(hv * 0.05, 0, 0.22) * (m.vel[1] > 0 ? 1 : -0.4) : 0;
    m.destello = Math.max(0, m.destello - dt);
    m.cuerpo.capa = m.destello > 0 ? 2 : 0;
    entPose(m.cuerpo, p, m.giro, [sxz, sy, sxz], inclina);
    const alto = Math.max(0, p[1] - suelo);
    m.sombra.escala = T.r * 1.15 * sxz * (1 - Math.min(0.6, alto / 1.5));
    entPose(m.sombra, [p[0], suelo, p[2]], 0, null);
  },
  golpe(m, dir, empuje) {
    const T = SLIME_TAM[m.tam],
      k = 0.6 / Math.sqrt(T.r); // los pequeños salen más lejos
    m.destello = 0.12;
    m.vel = [dir[0] * empuje * k * 0.5, 2 + Math.abs(empuje) * 0.15, dir[1] * empuje * k * 0.5];
    m.est = 'aire';
    m.sqV -= 4;
    m.t = 0;
    const col = SLIME_COL[m.color];
    burst([m.pos[0], m.pos[1] + T.r, m.pos[2]], 6 + T.r * 20, 1.6, [col[1], col[2], col[3]], 0, 0.35, 6, 1);
    slimeSonido(m, 520, 240, 0.1, 0.05);
  },
  morir(m) {
    const T = SLIME_TAM[m.tam],
      col = SLIME_COL[m.color],
      c = [m.pos[0], m.pos[1] + T.r * 0.6, m.pos[2]];
    burst(c, 18 + T.r * 60, 2.4, [col[0], col[1], col[2], col[3]], 1, 0.55, 7, 1.5);
    slimeSonido(m, 300, 80, 0.25, 0.06);
    if (!T.hijo) return;
    // se parte: 2 o 3 más pequeños que salen despedidos en abanico
    const n = Math.random() < 0.5 ? 2 : 3,
      a0 = Math.random() * TAU;
    for (let k = 0; k < n; k++) {
      const a = a0 + (k / n) * TAU;
      let h;
      try {
        h = mobCrear('slime', m.pos, { color: m.color, tam: T.hijo, giro: a });
      } catch (e) {
        return; // no queda espacio para más entidades: los que no caben no salen
      }
      h.vel = [Math.sin(a) * 2.2, 3.4, Math.cos(a) * 2.2];
      h.est = 'aire';
      h.sq = -0.3;
      h.casa = [...m.casa];
      h.ult = { ...m.ult }; // lo que acaba de golpear al grande no golpea también a los hijos
      h.inmune = 0.3;
    }
  }
});
