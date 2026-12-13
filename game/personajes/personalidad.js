/* ---- personalidad: cada personaje saluda a su manera al acercar la cámara, se aburre a su manera si lo dejas quieto y
   deja su propio rastro al andar (partículas con su forma y su física, y huellas propias) ---- */

// pose que se suma a la animación normal del personaje (la lee mundo/actualizar/16-personaje.part.js)
const POSE0 = {
  dy: 0, // sube o baja el cuerpo
  ox: 0, // lo desplaza de lado (x) y hacia delante (z), en su propio marco
  oz: 0,
  pitch: 0, // se inclina hacia delante (+) o hacia atrás (−), desde los pies
  roll: 0, // se ladea
  yaw: 0, // gira sobre sí mismo
  sx: 1, // se ensancha
  sy: 1, // se estira
  legL: 0, // piernas: + hacia atrás, − hacia delante (−1,35 = sentado)
  legR: 0,
  hood: 0, // capucha, orejas, sombrero o antenas: + hacia delante
  hoodR: 0,
  cape: 0, // capa, cola, mochila o alas: + se levanta hacia atrás
  capeR: 0,
  capeS: 1, // ancho de la capa (las alas de Lumi se pliegan al estrecharla)
  skirt: 0,
  flame: 1, // tamaño de la llama de la mano
  flot: 1 // cuánto flota (Nox y Lumi)
};
const POSE = { ...POSE0 },
  PT = { ...POSE0 }; // a lo que va la pose en este fotograma
const PERS = {
  quieto: 0, // segundos sin tocar nada
  acc: null, // 'saludo' o 'aburre'
  at: 0, // segundos desde que empezó la acción
  prev: 0,
  cerca: false, // cámara en primer plano
  salioT: -99, // cuándo salió del primer plano (para no repetir el saludo nada más volver)
  resaludo: 0, // segundos quieto en primer plano desde el último saludo
  pend: -1, // saludo pendiente (espera a que el personaje esté quieto en el suelo)
  giro: null, // giro de la cámara hacia la cara
  ojo: 0, // ojos: 0 abiertos, 1 cerrados, 2 brillando
  ojoAhora: -1,
  ojosL: null,
  grieta: 1, // grietas de Brasa: 0 apagadas, 1 normales, 2 encendidas
  grietaAhora: -1,
  grietasL: null,
  parpadeo: 3,
  chi: -1,
  suelo: true,
  mosca: null,
  raiz: null,
  zetas: 0,
  pasos: 0
};
const PERS_ABURRE = 20, // segundos quieto hasta que se aburre
  PERS_PAUSA = 3, // segundos fuera del primer plano antes de volver a saludar
  PERS_RESALUDO = 8; // quieto en primer plano, vuelve a saludar cada tantos segundos

/* ---------- ayudas ---------- */
const pSuave = u => {
  u = clamp(u, 0, 1);
  return u * u * (3 - 2 * u);
};
// sube entre a y b, se mantiene y baja entre c y d (segundos de la acción)
const pTramo = (t, a, b, c, d) =>
  t <= a || t >= d ? 0 : t < b ? pSuave((t - a) / (b - a)) : t <= c ? 1 : 1 - pSuave((t - c) / (d - c));
// un arco de 0 a 1 y vuelta a 0 entre a y b (saltos)
const pArco = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin((Math.PI * (t - a)) / (b - a)));
// una vez, justo cuando la acción pasa por el segundo x
const pCruza = x => PERS.prev < x && PERS.at >= x;
// cada T segundos a partir de off
const pCada = (T, off = 0) => PERS.at >= off && Math.floor((PERS.at - off) / T) !== Math.floor((PERS.prev - off) / T);
const pAzar = (a = 1) => (Math.random() - 0.5) * 2 * a;
const pGira = a => Math.atan2(Math.sin(a), Math.cos(a));
// un punto del modelo (en reposo) llevado a donde está ahora, con la pose: el cuerpo o la mano
const pCuerpo = (x, y, z) => G.rig.at('hero' + CH.sfx, [x, y, z]);
const pMano = () => G.rig.at('face' + CH.sfx, [-0.128, 0.27, 0.075]);
// del marco del personaje (x a su lado, z hacia delante) al mundo
const pMundo = (x, z, f = hero.face) => [Math.cos(f) * x + Math.sin(f) * z, -Math.sin(f) * x + Math.cos(f) * z];
// derecha de la pantalla (para dibujar letras de cara a la cámara)
const pDerecha = () => [Math.cos(RC.yaw), 0, -Math.sin(RC.yaw)];
// partículas que se borran al acabar la acción (etiqueta 1)
function pEtiqueta(fn) {
  FXP.tag = 1;
  try {
    fn();
  } finally {
    FXP.tag = 0;
  }
}
// sentarse: baja el cuerpo y echa las piernas hacia delante
function pSentar(P, k, baja = -0.1) {
  P.dy += baja * k;
  P.legL -= 1.35 * k;
  P.legR -= 1.35 * k;
  P.pitch -= 0.06 * k;
}
// una «Z» de partículas de cara a la cámara que sube y se desvanece
function pZeta(p, h, cols, vida = 2.6, sz = 0.42) {
  const [rx, , rz] = pDerecha(),
    w = h * 0.45,
    v = [rx * 0.05, 0.13, rz * 0.05],
    pts = [];
  for (let k = 0; k < 4; k++) pts.push([-w + (k / 3) * 2 * w, h / 2]);
  for (let k = 1; k < 4; k++) pts.push([w - (k / 4) * 2 * w, h / 2 - (k / 4) * h]);
  for (let k = 0; k < 4; k++) pts.push([-w + (k / 3) * 2 * w, -h / 2]);
  pEtiqueta(() => {
    for (const [u, y] of pts) fx([p[0] + rx * u, p[1] + y, p[2] + rz * u], v, vida, cols, 0, 0, 0, 2.6, 0, sz);
  });
}
// varias «Z» seguidas, cada una un poco más grande
function pZetas(P, cols, T = 2.6, off = 2.5, alto = 0.6) {
  if (!pCada(T, off)) return;
  const n = PERS.zetas++ % 3,
    c = pCuerpo(0.05, alto + 0.08, 0);
  pZeta([c[0], c[1] + n * 0.05, c[2]], 0.045 + n * 0.018, cols);
}

/* ---------- ojos: se cierran al dormir, parpadean y brillan en los gestos (se cambia el color de sus splats) ---------- */
const OJOS = {
  mago: { y: [0.43, 0.46], c: { 32: 29 }, b: { 32: 39 } },
  kitsune: { y: [0.43, 0.46], c: { 57: 55 }, b: { 57: 39 } },
  caballero: { y: [0.44, 0.46], c: { 50: 21 }, b: { 50: 39 } },
  seta: { y: [0.33, 0.36], c: { 29: 59, 39: 21 }, b: {} },
  bruja: { y: [0.48, 0.5], c: { 51: 1 }, b: { 51: 39 } },
  rana: { y: [0.47, 0.53], c: { 39: 13, 29: 12 }, b: {} },
  golem: { y: [0.45, 0.47], c: { 31: 2, 49: 2 }, b: { 31: 32, 49: 39 } },
  polilla: { y: [0.42, 0.45], c: { 29: 58, 39: 29 }, b: {} }
};
function pLista(y0, y1, mapas, zMin = -1) {
  const R = G.rig,
    L = R.list[R.names.indexOf('face' + CH.sfx)],
    B = G.base,
    D = G.D,
    out = [];
  if (!L) return out;
  for (const i of L) {
    if (i >= G.flame0 && i < G.flame1) continue;
    const o = i * 16,
      y = B[o + 1];
    if (y < y0 || y > y1 || Math.abs(B[o]) > 0.11 || B[o + 2] < zMin) continue;
    const k = PACK.indexOf(D[o + 7]),
      c = mapas.map(m => (m[k] !== undefined ? PACK[m[k]] : D[o + 7]));
    if (c.some(v => v !== D[o + 7])) out.push({ i, c: [D[o + 7], ...c] });
  }
  return out;
}
function pPintar(L, e) {
  if (!L) return;
  const D = G.D;
  for (const s of L) {
    D[s.i * 16 + 7] = s.c[e];
    G.stage.rows[s.i >> 9] = 1;
  }
}
// deja los ojos (y las grietas de Brasa) como estaban y prepara los del personaje actual
function pOjosPreparar() {
  pPintar(PERS.ojosL, 0);
  pPintar(PERS.grietasL, 0);
  const O = OJOS[CH.id];
  PERS.ojosL = O ? pLista(O.y[0], O.y[1], [O.c, O.b]) : null;
  PERS.grietasL =
    CH.id === 'golem'
      ? pLista(
          0.2,
          0.34,
          [
            { 46: 21, 32: 46 },
            { 46: 32, 32: 39 }
          ],
          0.11
        )
      : null;
  PERS.ojoAhora = PERS.grietaAhora = -1;
}

/* ---------- huellas propias: cada pisada son hasta HUELLA_K manchas planas ([x, z, ancho, largo, giro]) ---------- */
// (el juego se dibuja a poca resolución: una mancha de menos de ~0,015 de radio no llega a un píxel)
const HUELLAS = {
  mago: { f: [[0, 0, 0.032, 0.05, 0]], cols: [60, 59, 21, 20], vida: 4.5, a: 1.5 },
  kitsune: {
    f: [
      [0, -0.008, 0.024, 0.022, 0],
      [-0.022, 0.028, 0.011, 0.012, -0.3],
      [0, 0.038, 0.011, 0.012, 0],
      [0.022, 0.028, 0.011, 0.012, 0.3]
    ],
    cols: [39, 58, 57, 55],
    vida: 5,
    a: 2.2
  },
  caballero: {
    f: [
      [0, 0.022, 0.034, 0.045, 0],
      [0, -0.05, 0.03, 0.02, 0]
    ],
    cols: [2, 3, 4, 5],
    vida: 5,
    a: 1.9
  },
  seta: { f: [[0, 0, 0.03, 0.03, 0]], cols: [33, 13, 12, 11], vida: 3, a: 1.7 },
  rana: {
    f: [
      [0, 0, 0.022, 0.02, 0],
      [-0.026, 0.032, 0.009, 0.02, -0.55],
      [0, 0.042, 0.009, 0.02, 0],
      [0.026, 0.032, 0.009, 0.02, 0.55]
    ],
    cols: [56, 15, 8],
    vida: 3.5,
    a: 2
  },
  golem: {
    f: [
      [0, 0, 0.046, 0.055, 0],
      [-0.032, 0.052, 0.015, 0.015, 0],
      [0, 0.062, 0.015, 0.015, 0],
      [0.032, 0.052, 0.015, 0.015, 0]
    ],
    cols: [48, 46, 21, 2, 1],
    vida: 5.5,
    a: 2.3
  }
};
const HU = Array.from({ length: HUELLA_N }, () => ({ t: -99, x: 0, y: 0, z: 0, f: 0, H: null }));
const HUELLA_ADELANTE = 0.12; // cuánto se acercan a la cámara (ver persHuellas)
let HU_I = 0,
  HU_VIVAS = true;
function pHuella(lado) {
  const H = HUELLAS[CH.id];
  if (!H) return null;
  const s = HU[(HU_I = (HU_I + 1) % HUELLA_N)],
    [dx, dz] = pMundo(lado * 0.06, 0);
  s.t = G.now;
  s.x = hero.x + dx;
  s.z = hero.z + dz;
  s.y = hero.y + 0.008;
  s.f = hero.face;
  s.H = H;
  HU_VIVAS = true;
  return s;
}
// cada fotograma (desde updateWorld): coloca, gira, colorea y apaga las huellas
function persHuellas() {
  if (!HU_VIVAS || G.huella0 === undefined) return;
  const D = G.D,
    now = G.now,
    cp = Math.cos(RC.pitch),
    ojo = [
      RC.tx + Math.sin(RC.yaw) * cp * RC.dist,
      RC.ty + Math.sin(RC.pitch) * RC.dist,
      RC.tz + Math.cos(RC.yaw) * cp * RC.dist
    ];
  let vivas = false;
  for (let n = 0; n < HUELLA_N; n++) {
    const s = HU[n],
      H = s.H,
      age = now - s.t,
      vivo = H && age < H.vida;
    if (vivo) vivas = true;
    for (let k = 0; k < HUELLA_K; k++) {
      const o = (G.huella0 + n * HUELLA_K + k) * 16;
      if (!vivo || k >= H.f.length) {
        D[o + 3] = 0;
        continue;
      }
      const [lx, lz, rx, rz, an] = H.f[k],
        [wx, wz] = pMundo(lx, lz, s.f),
        u = age / H.vida,
        fa = s.f + an,
        fx0 = Math.sin(fa),
        fz0 = Math.cos(fa),
        A = rz * rz,
        Bq = rx * rx;
      // el motor compara la profundidad del centro de cada mancha con la del suelo: una mancha plana sobre el suelo se
      // queda medio enterrada (la mitad más cercana a la cámara). Se acerca a la cámara por su misma visual (en pantalla
      // queda igual: misma posición y, encogida en proporción, mismo tamaño) para que salga entera
      const px = s.x + wx,
        pz = s.z + wz,
        vx = ojo[0] - px,
        vy = ojo[1] - s.y,
        vz = ojo[2] - pz,
        L = Math.hypot(vx, vy, vz) || 1,
        dl = Math.min(HUELLA_ADELANTE, L * 0.5),
        e = ((L - dl) / L) ** 2;
      D[o] = px + (vx / L) * dl;
      D[o + 1] = s.y + (vy / L) * dl;
      D[o + 2] = pz + (vz / L) * dl;
      D[o + 3] = H.a * Math.min(1, age / 0.08) * (1 - pSuave((u - 0.45) / 0.55));
      D[o + 7] = PACK[H.cols[Math.min(H.cols.length - 1, (u * H.cols.length) | 0)]];
      // elipse plana: largo hacia donde mira la pisada, ancho de lado
      D[o + 4] = (A * fx0 * fx0 + Bq * fz0 * fz0) * e;
      D[o + 5] = 0;
      D[o + 6] = (A * fx0 * fz0 - Bq * fx0 * fz0) * e;
      D[o + 8] = 0.000004 * e;
      D[o + 9] = 0;
      D[o + 10] = (A * fz0 * fz0 + Bq * fx0 * fx0) * e;
    }
  }
  const a = G.huella0,
    b = a + HUELLA_N * HUELLA_K - 1;
  for (let r = a >> 9; r <= b >> 9; r++) G.stage.rows[r] = 1;
  HU_VIVAS = vivas;
}

/* ---------- rastros al andar, al pisar, al saltar y al caer ---------- */
const RASTRO = {
  mago: {
    pisada(s) {
      if (s && PERS.pasos % 3 === 0)
        fx(
          [s.x, s.y + 0.02, s.z],
          [pAzar(0.03), 0.18, pAzar(0.03)],
          1.1,
          [48, 31, 46],
          0,
          0,
          0.6,
          2.2,
          FXM.TITILA,
          0.35
        );
    },
    salto() {
      // gotas de cera de la vela
      const m = pMano();
      for (let k = 0; k < 5; k++)
        fx(
          m,
          [pAzar(0.35), 0.4 + Math.random() * 0.6, pAzar(0.35)],
          1.4,
          [49, 48, 31],
          0,
          7,
          0.4,
          2.6,
          FXM.GOTA | FXM.ESTELA,
          0.42
        );
    }
  },
  kitsune: {
    andar(sp) {
      // fuegos fatuos que suben haciendo ondas
      if (Math.random() < 0.4 * Math.min(1, sp / 2.5))
        fx(
          [hero.x + pAzar(0.1), hero.y + 0.1 + Math.random() * 0.2, hero.z + pAzar(0.1)],
          [-hero.vx * 0.08, 0.45 + Math.random() * 0.3, -hero.vz * 0.08],
          0.95,
          [39, 57, 34, 35],
          0,
          0,
          1.1,
          2.6,
          FXM.DERIVA | FXM.TITILA,
          0.55,
          9,
          2.2
        );
    },
    aterriza(k) {
      if (k > 0.3)
        for (let n = 0; n < 10; n++) {
          const a = (n / 10) * TAU;
          fx(
            [hero.x, hero.y + 0.03, hero.z],
            [Math.cos(a) * 0.9, 0.15, Math.sin(a) * 0.9],
            0.5,
            [39, 58, 57],
            0,
            0,
            3.5,
            2.4,
            FXM.TITILA,
            0.45
          );
        }
    }
  },
  caballero: {
    pisada(s, sp) {
      // chispas de metal que rebotan (sobre todo corriendo)
      if (!s || Math.random() > (sp > 2.6 ? 0.6 : 0.2)) return;
      for (let k = 0; k < 3; k++) {
        const a = Math.random() * TAU,
          v = 0.5 + Math.random() * 0.7;
        fx(
          [s.x, s.y + 0.02, s.z],
          [Math.cos(a) * v, 0.9 + Math.random() * 0.9, Math.sin(a) * v],
          0.75,
          [39, 32, 31, 46],
          0,
          7,
          0.5,
          2.8,
          FXM.ESTELA | FXM.REBOTE | FXM.CHISPEA,
          0.38
        );
      }
    },
    aterriza(k) {
      if (k < 0.3) return;
      for (let n = 0; n < 14; n++) {
        const a = Math.random() * TAU,
          v = 0.8 + Math.random() * 1.4;
        fx(
          [hero.x, hero.y + 0.03, hero.z],
          [Math.cos(a) * v, 0.8 + Math.random() * 1.5, Math.sin(a) * v],
          0.9,
          [39, 32, 31, 46],
          0,
          7,
          0.4,
          2.8,
          FXM.ESTELA | FXM.REBOTE | FXM.CHISPEA,
          0.38
        );
      }
      // a veces se le cae una tuerca
      if (Math.random() < 0.3) {
        const c = pCuerpo(0.06, 0.3, 0);
        fx(c, [pAzar(0.6), 1.3, pAzar(0.6)], 2.2, [6, 5, 4], 0, 8, 0.3, 3, FXM.REBOTE, 0.5);
        setTimeout(() => Snd.tone(2300, 2200, 0.06, 0.02, 'square'), 380);
      }
    }
  },
  seta: {
    andar(sp) {
      // musgo: motas verdes que se quedan pegadas al suelo y se apagan despacio; de vez en cuando, un brote que crece
      if (Math.random() < 0.6 * Math.min(1, sp / 2.5)) {
        const x = hero.x - Math.sin(hero.face) * 0.06 + pAzar(0.13),
          z = hero.z - Math.cos(hero.face) * 0.06 + pAzar(0.13);
        fx([x, hero.y + 0.03, z], [0, 0, 0], 2.6 + Math.random(), [33, 14, 13, 12, 11], 0, 0, 0, 2.6, 0, 0.85);
        if (Math.random() < 0.15)
          for (let k = 0; k < 3; k++)
            fx([x, hero.y + 0.04 + k * 0.022, z], [0, 0.03, 0], 2.2, [33, 33, 14, 13], 0, 0, 0, 2.6, 0, 0.5);
      }
    },
    pisada(s) {
      // cada pisada deja una mata de musgo (y, alguna vez, una setita)
      if (!s) return;
      for (let n = 0; n < 8; n++) {
        const a = (n / 8) * TAU + Math.random() * 0.6,
          d = 0.025 + Math.random() * 0.04;
        fx(
          [s.x + Math.cos(a) * d, s.y + 0.03, s.z + Math.sin(a) * d],
          [0, 0, 0],
          3 + Math.random() * 1.2,
          n % 3 ? [14, 13, 12, 11] : [33, 14, 13, 12],
          0,
          0,
          0,
          2.6,
          0,
          0.65
        );
      }
      if (Math.random() < 0.12) {
        fx([s.x, s.y + 0.04, s.z], [0, 0.02, 0], 3, [38, 58, 55], 0, 0, 0, 2.6, 0, 0.45);
        fx([s.x, s.y + 0.075, s.z], [0, 0.02, 0], 3, [28, 27, 26], 0, 0, 0, 2.6, 0, 0.7);
      }
    }
  },
  bruja: {
    andar(sp) {
      // humo que se queda girando en espiral, crece y se oscurece
      if (Math.random() < 0.5 * Math.min(1, sp / 2.5))
        fx(
          [
            hero.x - Math.sin(hero.face) * 0.08,
            hero.y + 0.06 + Math.random() * 0.1,
            hero.z - Math.cos(hero.face) * 0.08
          ],
          [0.04 + Math.random() * 0.04, 0.16 + Math.random() * 0.1, Math.random() * TAU],
          1.5,
          [62, 55, 61, 54, 40],
          0,
          0,
          0.5,
          1.4,
          FXM.ESPIRAL | FXM.HUMO,
          0.75,
          (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 2),
          0.06
        );
    }
  },
  rana: {
    andar(sp) {
      // gotitas que salen en arco y salpican al caer
      if (Math.random() < 0.3 * Math.min(1, sp / 2.5))
        fx(
          [hero.x + pAzar(0.08), hero.y + 0.15, hero.z + pAzar(0.08)],
          [pAzar(0.55) - hero.vx * 0.1, 1.1 + Math.random() * 0.6, pAzar(0.55) - hero.vz * 0.1],
          1.3,
          [57, 34, 39],
          0,
          7,
          0.3,
          2.4,
          FXM.GOTA | FXM.ESTELA,
          0.45
        );
    },
    aterriza(k) {
      if (k < 0.3) return;
      for (let n = 0; n < 10; n++) {
        const a = (n / 10) * TAU;
        fx(
          [hero.x, hero.y + 0.05, hero.z],
          [Math.cos(a) * 0.8, 1.2 + Math.random() * 0.5, Math.sin(a) * 0.8],
          1,
          [57, 34, 39],
          0,
          7,
          0.3,
          2.4,
          FXM.GOTA | FXM.ESTELA,
          0.45
        );
      }
    }
  },
  golem: {
    andar(sp) {
      // chispas de fuego: suben, se apagan de amarillo a rojo y caen
      if (Math.random() < 0.35 * Math.min(1, sp / 2.5))
        fx(
          [hero.x + pAzar(0.1), hero.y + 0.15 + Math.random() * 0.2, hero.z + pAzar(0.1)],
          [pAzar(0.45) - hero.vx * 0.1, 1 + Math.random() * 0.8, pAzar(0.45) - hero.vz * 0.1],
          0.95,
          [49, 32, 31, 46, 30],
          0,
          3.2,
          0.8,
          2.8,
          FXM.ESTELA | FXM.CHISPEA,
          0.36
        );
    },
    pisada(s) {
      // la huella queda al rojo un momento
      if (s) fx([s.x, s.y + 0.01, s.z], [0, 0.015, 0], 1.3, [32, 31, 46, 30], 0, 0, 0, 2, FXM.CHISPEA, 0.75);
    },
    aterriza(k) {
      if (k < 0.3) return;
      HOL.shake = Math.max(HOL.shake, 0.18 * k);
      for (let n = 0; n < 12; n++) {
        const a = Math.random() * TAU,
          v = 0.6 + Math.random();
        fx(
          [hero.x, hero.y + 0.04, hero.z],
          [Math.cos(a) * v, 1 + Math.random() * 1.2, Math.sin(a) * v],
          1,
          [49, 32, 31, 46, 30],
          0,
          5,
          0.5,
          2.8,
          FXM.ESTELA | FXM.CHISPEA | FXM.REBOTE,
          0.36
        );
      }
    }
  },
  polilla: {
    andar(sp) {
      // polvo de luna que cae meciéndose y titila
      if (Math.random() < 0.45 * Math.min(1, sp / 2.5))
        fx(
          [hero.x + pAzar(0.15), hero.y + 0.22 + Math.random() * 0.25, hero.z + pAzar(0.15)],
          [pAzar(0.08) - hero.vx * 0.05, 0.04, pAzar(0.08) - hero.vz * 0.05],
          2.4,
          [39, 58, 62, 58],
          0,
          0.12,
          1.4,
          2.4,
          FXM.HOJA | FXM.TITILA,
          0.42,
          3 + Math.random() * 2,
          0.06
        );
    }
  }
};
// desde jugador.js en cada paso
function persPisada(ph, sp) {
  PERS.pasos++;
  const s = pHuella(ph % 2 ? 1 : -1),
    R = RASTRO[CH.id];
  if (R && R.pisada) R.pisada(s, sp);
}
// desde efectos-de-habilidades.js, en lugar de la estela de antes
function persEstela() {
  const R = RASTRO[CH.id],
    sp = Math.hypot(hero.vx, hero.vz);
  if (R && R.andar && sp > 0.8 && !VB.on) R.andar(sp);
}

/* ---------- saludos (al entrar en primer plano) y aburrimiento (tras 20 s quieto): uno propio para cada uno ---------- */
const GESTOS = {
  // Power: levanta la vela, que se aviva y suelta chispas en espiral, y hace una reverencia de mago con floritura de capa
  mago: {
    cabeza: 0.5,
    saludo: {
      dur: 2.3,
      f(t, P) {
        P.flame = 1 + 1.4 * pTramo(t, 0.05, 0.4, 0.75, 1.05);
        if (pCruza(0.3)) {
          const m = pMano();
          for (let k = 0; k < 16; k++)
            fx(
              m,
              [0.03 + Math.random() * 0.04, 0.5 + Math.random() * 0.4, Math.random() * TAU],
              1,
              [39, 49, 48, 31],
              0,
              0,
              0.6,
              2.6,
              FXM.ESPIRAL | FXM.TITILA,
              0.45,
              6 * (k % 2 ? 1 : -1),
              0.09
            );
          Snd.tone(660, 1320, 0.35, 0.05, 'triangle');
          Snd.tone(990, 1980, 0.45, 0.025, 'sine');
        }
        const r = pTramo(t, 0.75, 1.15, 1.7, 2.2);
        P.pitch += 0.5 * r;
        P.legR += 0.45 * r;
        P.legL -= 0.12 * r;
        P.dy -= 0.025 * r;
        P.hood += 0.35 * r;
        P.cape += 0.9 * pArco(t, 0.7, 1.3) - 0.4 * r;
        P.capeR += 0.5 * pArco(t, 0.7, 1.4);
        if (pCruza(0.8)) Snd.burst(900, 0.3, 0.06, 'bandpass');
      }
    },
    // se sienta, da cabezadas (y de vez en cuando se despierta de golpe), la vela se queda en una brasita y echa humo
    aburre(t, P) {
      const s = pSuave(t / 1.4);
      pSentar(P, s);
      P.hood += 0.3 * s;
      const T = 7,
        c = t > 2 ? (t - 2) % T : 0,
        cae = c < 5 ? pSuave((c - 2) / 3) * 0.28 : 0;
      P.pitch += (0.12 + 0.06 * Math.sin(t * 1.3) + cae) * s;
      if (pCada(T, 7)) Snd.tone(320, 430, 0.12, 0.025, 'triangle');
      PERS.ojo = t > 1.5 && !(c > 5 && c < 5.8) ? 1 : 0;
      P.flame = lerp(1, 0.35, s) * (0.88 + 0.12 * Math.sin(t * 7));
      if (pCada(0.7, 1.5)) {
        const m = pMano();
        pEtiqueta(() =>
          fx(
            [m[0], m[1] + 0.03, m[2]],
            [pAzar(0.02), 0.16, pAzar(0.02)],
            2.2,
            [55, 54, 53],
            0,
            0,
            0.3,
            0.9,
            FXM.HUMO | FXM.DERIVA,
            0.35,
            2,
            0.1
          )
        );
      }
      pZetas(P, [58, 55, 54, 53], 2.6, 3, 0.5);
    }
  },
  // Yuki: se agacha, salta girando una vuelta entera entre fuegos fatuos, cae, mueve las orejas, menea la cola y ladea la cabeza
  kitsune: {
    cabeza: 0.45,
    saludo: {
      dur: 1.95,
      f(t, P) {
        const ag = pTramo(t, 0, 0.15, 0.18, 0.26),
          j = pArco(t, 0.22, 0.8),
          ca = pTramo(t, 0.8, 0.84, 0.9, 1.05);
        P.sy += -0.16 * ag + 0.06 * j - 0.14 * ca;
        P.sx += 0.08 * ag + 0.08 * ca;
        P.dy += -0.02 * ag + 0.3 * j;
        P.yaw = TAU * pSuave((t - 0.22) / 0.58);
        P.legL += 0.5 * j;
        P.legR += 0.5 * j;
        P.cape += 0.6 * j;
        if (pCruza(0.22)) {
          Snd.tone(1200, 1800, 0.1, 0.05, 'triangle');
          for (let k = 0; k < 16; k++)
            fx(
              [hero.x, hero.y + 0.15 + k * 0.012, hero.z],
              [0.2, 0.45 + Math.random() * 0.3, (k / 16) * TAU],
              0.9,
              [39, 57, 34, 35],
              0,
              0,
              0.5,
              2.6,
              FXM.ESPIRAL | FXM.TITILA,
              0.5,
              7,
              0.06
            );
        }
        if (pCruza(0.82)) RASTRO.kitsune.aterriza(1);
        const e = t > 1 ? t - 1 : 0;
        P.hoodR += 0.35 * Math.sin(e * 22) * Math.exp(-e * 3) * (t > 1 ? 1 : 0);
        P.hood -= 0.25 * pTramo(t, 1, 1.1, 1.5, 1.7);
        P.roll += 0.2 * pTramo(t, 1.05, 1.25, 1.6, 1.85);
        P.capeR += 0.5 * Math.sin(t * 14) * pTramo(t, 1, 1.1, 1.6, 1.85);
        if (pCruza(1.05)) {
          Snd.tone(1500, 2100, 0.07, 0.04, 'triangle');
          setTimeout(() => Snd.tone(1600, 2300, 0.07, 0.035, 'triangle'), 100);
        }
      }
    },
    // se hace un ovillo, se tapa con la cola, respira despacio y suelta «z» azules; de vez en cuando mueve una oreja
    aburre(t, P) {
      const s = pSuave(t / 1.6),
        b = Math.sin((t * TAU) / 3.2);
      P.dy -= 0.13 * s;
      P.sy += (-0.28 + 0.025 * b) * s;
      P.sx += (0.16 - 0.012 * b) * s;
      P.pitch += 0.3 * s;
      P.legL -= 1.2 * s;
      P.legR -= 1.2 * s;
      P.cape -= 0.6 * s;
      P.capeR += 1 * s;
      P.hood += 0.5 * s;
      const c = t % 5.3;
      if (t > 3 && c < 0.5) P.hoodR += 0.3 * Math.sin(c * 30) * (1 - c / 0.5);
      PERS.ojo = t > 1 ? 1 : 0;
      pZetas(P, [39, 57, 34, 35], 2.4, 2.5, 0.35);
    }
  },
  // Clank: se pone firme de puntillas, ¡clonk!, el visor destella y hace una reverencia tiesa que chirría
  caballero: {
    cabeza: 0.55,
    saludo: {
      dur: 2,
      f(t, P) {
        P.dy += 0.04 * pTramo(t, 0, 0.18, 0.22, 0.3);
        if (pCruza(0.3)) {
          Snd.tone(190, 120, 0.09, 0.07, 'square', false);
          Snd.burst(3500, 0.06, 0.12, 'highpass');
          Snd.tone(1250, 1200, 0.35, 0.02, 'square');
          for (let k = 0; k < 6; k++) {
            const a = Math.random() * TAU,
              v = 0.5 + Math.random() * 0.6;
            fx(
              [hero.x, hero.y + 0.02, hero.z],
              [Math.cos(a) * v, 0.8 + Math.random() * 0.8, Math.sin(a) * v],
              0.7,
              [39, 32, 31, 46],
              0,
              7,
              0.5,
              2.8,
              FXM.ESTELA | FXM.REBOTE | FXM.CHISPEA,
              0.38
            );
          }
        }
        const f = pTramo(t, 0.3, 0.4, 0.9, 1);
        P.pitch -= 0.08 * f;
        P.sy += 0.03 * f;
        if (t > 0.35 && t < 0.62) PERS.ojo = 2;
        if (pCruza(0.35)) Snd.tone(2400, 2390, 0.15, 0.02, 'sine');
        const r = pTramo(t, 1, 1.12, 1.45, 1.6);
        P.pitch += 0.4 * r;
        P.hood += 0.6 * r;
        if (pCruza(1)) Snd.tone(420, 380, 0.25, 0.018, 'sawtooth');
        if (pCruza(1.45)) Snd.tone(380, 450, 0.2, 0.015, 'sawtooth');
        if (pCruza(1.7)) {
          const c = pCuerpo(0, 0.56, 0);
          for (let k = 0; k < 5; k++)
            fx(c, [pAzar(0.1), 0.35, pAzar(0.1)], 1.1, [39, 58, 55], 0, 0, 0.8, 1.2, FXM.HUMO, 0.55);
        }
      }
    },
    // se duerme de pie: el visor se apaga (y parpadea), el penacho se cae, ronca a lata y suelta vapor
    aburre(t, P) {
      const s = pSuave(t / 1.2),
        b = Math.sin((t * TAU) / 3.6);
      P.pitch += (0.14 + 0.02 * b) * s;
      P.roll += 0.05 * s;
      P.hood += 0.5 * s;
      P.dy -= 0.01 * s;
      P.sy += 0.01 * b * s;
      const c = t % 6.5;
      PERS.ojo = t > 1 && !(t > 2 && ((c > 6 && c < 6.08) || (c > 6.18 && c < 6.26))) ? 1 : 0;
      if (pCada(3.6, 2)) {
        Snd.tone(95, 80, 0.9, 0.04, 'square', false);
        Snd.burst(500, 0.6, 0.025, 'bandpass');
      }
      if (pCada(3.6, 3.5)) {
        const p = pCuerpo(0, 0.5, 0.1);
        pEtiqueta(() => {
          for (let k = 0; k < 5; k++)
            fx(
              p,
              [pAzar(0.06), 0.25 + Math.random() * 0.1, 0.05 + pAzar(0.05)],
              1.6,
              [39, 58, 55],
              0,
              0,
              0.6,
              1,
              FXM.HUMO | FXM.DERIVA,
              0.55,
              2,
              0.15
            );
        });
        Snd.tone(1800, 1500, 0.25, 0.006, 'sine');
      }
    }
  },
  // Moko: tres botes blanditos cada vez más altos, con un ¡pop! de esporas al caer, y ladea el sombrero contento
  seta: {
    cabeza: 0.55,
    saludo: {
      dur: 2.1,
      f(t, P) {
        for (let k = 0; k < 3; k++) {
          const t0 = 0.1 + k * 0.45,
            sq = pTramo(t, t0, t0 + 0.07, t0 + 0.09, t0 + 0.16),
            j = pArco(t, t0 + 0.14, t0 + 0.42);
          P.sy += -0.25 * sq + 0.12 * j;
          P.sx += 0.18 * sq - 0.06 * j;
          P.dy += (0.08 + 0.03 * k) * j;
          if (pCruza(t0 + 0.14)) Snd.tone(180 + k * 90, 520 + k * 160, 0.18, 0.07, 'sine');
          if (pCruza(t0 + 0.42)) {
            RASTRO.seta.pisada({ x: hero.x, y: hero.y, z: hero.z });
            for (let n = 0; n < 4; n++)
              fx(
                [hero.x + pAzar(0.1), hero.y + 0.4, hero.z + pAzar(0.1)],
                [pAzar(0.15), 0.25, pAzar(0.15)],
                1.6,
                [58, 62, 39],
                0,
                -0.02,
                0.9,
                2.4,
                FXM.DERIVA | FXM.TITILA,
                0.5,
                3,
                0.6
              );
            Snd.tone(330 + k * 110, 200, 0.06, 0.05, 'sine', false);
          }
        }
        const w = pTramo(t, 0.1, 0.2, 1.3, 1.6);
        P.hoodR += 0.25 * Math.sin(t * 12) * w;
        P.hood += 0.15 * Math.sin(t * 14 + 1) * w;
        P.roll += 0.18 * pTramo(t, 1.45, 1.6, 1.85, 2.1);
        P.hoodR += 0.15 * pTramo(t, 1.45, 1.6, 1.85, 2.1);
      }
    },
    // echa raíces: se hunde un poco, le salen raicitas, se mece, suelta esporas y tararea
    aburre(t, P) {
      const s = pSuave(t / 2);
      P.dy -= 0.04 * s;
      P.sy -= 0.07 * s;
      P.sx += 0.06 * s;
      P.hood += 0.12 * s;
      P.roll += 0.07 * Math.sin((t * TAU) / 3.4) * s;
      P.pitch += 0.03 * Math.sin((t * TAU) / 6.8) * s;
      PERS.ojo = t > 1.2 ? 1 : 0;
      if (!PERS.raiz) PERS.raiz = { n: 0, a0: Math.random() * TAU };
      const R = PERS.raiz;
      if (t > 0.3 && R.n < 42 && pCada(0.09, 0.3)) {
        const k = R.n % 6,
          seg = (R.n / 6) | 0,
          a = R.a0 + (k / 6) * TAU + Math.sin(seg * 0.9 + k) * 0.25,
          d = 0.07 + seg * 0.022;
        pEtiqueta(() =>
          fx(
            [hero.x + Math.cos(a) * d, hero.y + 0.008, hero.z + Math.sin(a) * d],
            [0, 0, 0],
            9999,
            [seg > 4 ? 13 : 21],
            0,
            0,
            0,
            3.2,
            0,
            0.42 - seg * 0.03
          )
        );
        R.n++;
      }
      if (pCada(0.45, 1)) {
        const c = pCuerpo(pAzar(0.15), 0.52, pAzar(0.15));
        pEtiqueta(() =>
          fx(
            c,
            [pAzar(0.05), 0.12, pAzar(0.05)],
            3.5,
            [58, 62, 39, 33],
            0,
            -0.01,
            0.3,
            2,
            FXM.DERIVA | FXM.TITILA,
            0.5,
            1.8,
            0.25
          )
        );
      }
      if (pCada(5.5, 3)) {
        Snd.tone(330, 332, 0.24, 0.016, 'sine');
        setTimeout(() => Snd.tone(392, 394, 0.24, 0.016, 'sine'), 260);
        setTimeout(() => Snd.tone(294, 296, 0.34, 0.016, 'sine'), 520);
      }
    }
  },
  // Nox: sube flotando, gira con elegancia entre humo, se toca el sombrero, hace una reverencia y se ríe bajito
  bruja: {
    cabeza: 0.62,
    saludo: {
      dur: 2.3,
      f(t, P) {
        P.dy += 0.12 * pTramo(t, 0, 0.45, 1.5, 2);
        P.yaw = TAU * pSuave((t - 0.4) / 1);
        P.cape += 0.7 * pArco(t, 0.4, 1.4);
        P.skirt += 0.2 * pArco(t, 0.4, 1.4);
        const r = pTramo(t, 1.45, 1.6, 1.9, 2.2);
        P.hood += 0.45 * r;
        P.pitch += 0.28 * r;
        if (t > 0.4 && t < 1.4) PERS.ojo = 2;
        if (pCruza(0.4)) {
          for (let k = 0; k < 22; k++)
            fx(
              [hero.x, hero.y + 0.1 + Math.random() * 0.4, hero.z],
              [0.22 + Math.random() * 0.06, 0.2, Math.random() * TAU],
              1.4,
              [55, 53, 4, 2, 1],
              0,
              0,
              0.5,
              1.3,
              FXM.ESPIRAL | FXM.HUMO,
              0.6,
              5,
              0.1
            );
          const m = pMano();
          for (let k = 0; k < 10; k++)
            fx(
              m,
              [0.04, 0.3 + Math.random() * 0.3, Math.random() * TAU],
              1,
              [39, 62, 36, 61],
              0,
              0,
              0.5,
              2.6,
              FXM.ESPIRAL | FXM.TITILA,
              0.4,
              -6,
              0.12
            );
          Snd.burst(700, 0.9, 0.05, 'bandpass', true);
          Snd.tone(330, 660, 0.8, 0.025, 'triangle');
        }
        if (pCruza(1.55))
          [0, 120, 240].forEach((d, k) =>
            setTimeout(() => Snd.tone(820 - k * 70, 760 - k * 70, 0.07, 0.018, 'triangle'), d)
          );
      }
    },
    // medita sentada en el aire con las piernas cruzadas, el sombrero sobre los ojos, y echa anillos de humo
    aburre(t, P) {
      const s = pSuave(t / 1.8);
      P.dy += (0.07 + 0.015 * Math.sin(t * 1.6)) * s;
      P.legL -= 1.35 * s;
      P.legR -= 1.35 * s;
      P.pitch -= 0.06 * s;
      P.hood += 0.22 * s;
      P.skirt -= 0.4 * s; // la túnica se recoge sobre las piernas cruzadas
      P.sx += 0.05 * s;
      PERS.ojo = t > 1 ? 1 : 0;
      if (pCada(2.8, 2)) {
        const c = pCuerpo(0, 0.7, 0.05);
        pEtiqueta(() => {
          for (let k = 0; k < 14; k++) {
            const a = (k / 14) * TAU;
            fx(
              [c[0] + Math.cos(a) * 0.04, c[1], c[2] + Math.sin(a) * 0.04],
              [Math.cos(a) * 0.12, 0.22, Math.sin(a) * 0.12],
              2.2,
              [58, 55, 54, 53],
              0,
              0,
              0.6,
              1.1,
              FXM.HUMO,
              0.5
            );
          }
        });
        Snd.burst(300, 0.8, 0.02, 'lowpass');
      }
      if (pCada(0.9, 1)) {
        const m = pMano();
        pEtiqueta(() =>
          fx(m, [pAzar(0.03), 0.1, pAzar(0.03)], 1.6, [62, 36, 61], 0, 0, 0.5, 2, FXM.TITILA | FXM.DERIVA, 0.4, 2, 0.1)
        );
      }
    }
  },
  // Pip: se agacha, da un salto enorme con las patas estiradas, croa hinchando el buche, cae salpicando y asiente
  rana: {
    cabeza: 0.55,
    saludo: {
      dur: 2.1,
      f(t, P) {
        const ag = pTramo(t, 0, 0.2, 0.22, 0.3),
          j = pArco(t, 0.28, 0.9),
          ca = pTramo(t, 0.88, 0.92, 0.95, 1.1);
        P.sy += -0.2 * ag + 0.12 * j - 0.2 * ca;
        P.sx += 0.12 * ag + 0.14 * ca + 0.14 * pTramo(t, 0.5, 0.56, 0.7, 0.8);
        P.dy += -0.02 * ag + 0.42 * j;
        P.legL += -0.4 * ag + 0.9 * j;
        P.legR += -0.4 * ag + 0.9 * j;
        if (pCruza(0.55)) {
          Snd.tone(180, 140, 0.12, 0.08, 'square');
          setTimeout(() => Snd.tone(220, 160, 0.14, 0.07, 'square'), 130);
        }
        if (pCruza(0.9)) {
          RASTRO.rana.aterriza(1);
          Snd.splash(0.7);
        }
        P.cape += 0.5 * pArco(t, 0.88, 1.2);
        P.pitch += 0.18 * Math.sin((t - 1.15) * TAU * 2.2) * pTramo(t, 1.15, 1.2, 1.75, 1.95);
      }
    },
    // no se duerme: le ronda una luciérnaga, la sigue con la mirada y salta a comérsela; al rato viene otra
    aburre(t, P) {
      const s = pSuave(t / 0.8);
      P.dy -= 0.025 * s;
      P.sy -= 0.05 * s;
      P.legL -= 0.3 * s;
      P.legR -= 0.3 * s;
      const T = 7,
        c = t < 1 ? -1 : (t - 1) % T;
      // dónde está la luciérnaga (en el marco de Pip: x de lado, z delante)
      let ang = 0.9 * Math.sin(t * 0.7) + 0.3 * Math.sin(t * 1.9),
        dist = 0.42 + 0.08 * Math.sin(t * 1.1),
        h = 0.42 + 0.1 * Math.sin(t * 1.7) + 0.04 * Math.sin(t * 5.3);
      if (c > 6.1) dist += (1 - pSuave((c - 6.1) / 0.9)) * 1.4; // llega una nueva desde lejos
      const visible = c >= 0 && (c < 5.12 || c > 6.1);
      if (c >= 4.6 && c < 5.5 && PERS.mosca) ang = PERS.mosca.ang; // la que va a cazar se queda quieta
      PERS.mosca = { ang, dist, h };
      // la mira (y se inclina para mirar arriba)
      P.yaw = clamp(ang, -1.1, 1.1) * s;
      P.pitch -= clamp((h - 0.4) * 0.6, -0.1, 0.15) * s;
      if (visible) {
        const [wx, wz] = pMundo(Math.sin(ang) * dist, Math.cos(ang) * dist),
          on = Math.sin(t * 5) > -0.2;
        pEtiqueta(() =>
          fx(
            [hero.x + wx, hero.y + h, hero.z + wz],
            [pAzar(0.02), 0.02, pAzar(0.02)],
            0.3,
            on ? [49, 32, 33] : [33, 12],
            0,
            0,
            0,
            on ? 2.8 : 1.2,
            0,
            on ? 0.5 : 0.3
          )
        );
      }
      if (c >= 4.6 && c < 5.5) {
        const ag = pTramo(c, 4.6, 4.8, 4.86, 4.92),
          j = pArco(c, 4.88, 5.4),
          L = dist * 0.55 * j;
        P.sy += -0.18 * ag + 0.1 * j;
        P.sx += 0.1 * ag;
        P.dy += 0.22 * j;
        P.legL += 0.8 * j;
        P.legR += 0.8 * j;
        P.ox += Math.sin(ang) * L;
        P.oz += Math.cos(ang) * L;
      }
      if (pCada(T, 5.12)) {
        Snd.tone(600, 200, 0.1, 0.05, 'sine');
        setTimeout(() => Snd.tone(250, 120, 0.12, 0.05, 'triangle'), 160);
      }
      P.sx += 0.12 * (c > 5.4 && c < 6.2 ? pArco(c, 5.4, 6.2) : 0);
      if (pCada(T, 5.6)) {
        const p = pCuerpo(0, 0.62, 0.05);
        pEtiqueta(() => {
          for (let k = 0; k < 3; k++)
            fx(p, [pAzar(0.1), 0.15, pAzar(0.1)], 1, [49, 32], 0, 0, 0.5, 2.6, FXM.TITILA, 0.4);
        });
      }
      if (pCada(T, 3)) {
        Snd.tone(200, 160, 0.1, 0.035, 'square');
        setTimeout(() => Snd.tone(230, 170, 0.1, 0.03, 'square'), 120);
      }
    }
  },
  // Brasa: levanta un pie, ¡pisotón! que hace temblar el suelo y salta brasas, y saca pecho con las grietas al rojo
  golem: {
    cabeza: 0.58,
    saludo: {
      dur: 2,
      f(t, P) {
        const l = pTramo(t, 0.05, 0.4, 0.42, 0.5);
        P.legL -= 0.7 * l;
        P.roll += 0.1 * l;
        P.dy += 0.02 * l;
        if (pCruza(0.5)) {
          HOL.shake = Math.max(HOL.shake, 0.3);
          Snd.tone(70, 30, 0.5, 0.3, 'sine', false);
          Snd.burst(250, 0.4, 0.3, 'lowpass');
          RASTRO.golem.aterriza(1);
          for (let n = 0; n < 10; n++) {
            const a = (n / 10) * TAU;
            fx(
              [hero.x, hero.y + 0.03, hero.z],
              [Math.cos(a) * 0.7, 0.08, Math.sin(a) * 0.7],
              0.8,
              [5, 4, 3],
              0,
              0,
              3,
              1.2,
              FXM.HUMO,
              0.6
            );
          }
        }
        const q = pTramo(t, 0.5, 0.53, 0.58, 0.75);
        P.sy -= 0.08 * q;
        P.sx += 0.05 * q;
        P.hood += 0.3 * pArco(t, 0.5, 0.7);
        const f = pTramo(t, 0.85, 1.05, 1.55, 1.8);
        P.sy += 0.07 * f;
        P.sx += 0.1 * f;
        P.pitch -= 0.08 * f;
        if (f > 0.3) {
          PERS.ojo = 2;
          PERS.grieta = 2;
        }
        if (pCruza(0.9)) {
          Snd.tone(110, 80, 0.5, 0.08, 'sawtooth');
          Snd.burst(200, 0.4, 0.12, 'lowpass');
        }
      }
    },
    // se sienta como una roca, se va apagando (las grietas respiran), ronca hondo y suelta brasas despacio
    aburre(t, P) {
      const s = pSuave(t / 1.8),
        b = Math.sin((t * TAU) / 4.4);
      pSentar(P, s, -0.085);
      P.sy += (-0.07 + 0.015 * b) * s;
      P.sx += (0.05 + 0.025 * b) * s;
      P.pitch += 0.22 * s;
      P.flame = lerp(1, 0.6, s);
      PERS.ojo = t > 1.2 ? 1 : 0;
      if (t > 1.5) PERS.grieta = b > 0.2 ? 1 : 0;
      if (pCada(4.4, 2.2)) {
        Snd.tone(52, 44, 1.3, 0.11, 'sine', false);
        Snd.burst(160, 1, 0.05, 'lowpass');
      }
      if (pCada(0.55, 1)) {
        const c = pCuerpo(pAzar(0.1), 0.3 + Math.random() * 0.25, pAzar(0.1));
        pEtiqueta(() =>
          fx(
            c,
            [pAzar(0.05), 0.25 + Math.random() * 0.15, pAzar(0.05)],
            2.4,
            [32, 31, 46, 21],
            0,
            -0.02,
            0.4,
            2.6,
            FXM.CHISPEA | FXM.DERIVA,
            0.45,
            1.2,
            0.15
          )
        );
      }
    }
  },
  // Lumi: revolotea en un círculo dejando polvo de luna, vuelve a su sitio y hace una reverencia con las antenas
  polilla: {
    cabeza: 0.5,
    saludo: {
      dur: 2.5,
      f(t, P) {
        P.dy += 0.14 * pTramo(t, 0, 0.35, 1.5, 1.8);
        P.capeS -= 0.45 * Math.abs(Math.sin(t * 26)) * pTramo(t, 0, 0.1, 1.7, 1.9);
        const a = TAU * pSuave((t - 0.35) / 1.15),
          r = 0.13 * pTramo(t, 0.3, 0.5, 1.3, 1.5);
        P.ox += Math.sin(a) * r;
        P.oz += (Math.cos(a) - 1) * r;
        P.yaw += 0.5 * Math.sin(a);
        P.roll -= 0.2 * Math.sin(a);
        if (t > 0.35 && t < 1.5 && Math.random() < 0.6) {
          const c = pCuerpo(pAzar(0.08), 0.3, -0.1);
          fx(
            c,
            [pAzar(0.1), -0.05, pAzar(0.1)],
            1.6,
            [39, 58, 62],
            0,
            0.15,
            0.8,
            2.4,
            FXM.HOJA | FXM.TITILA,
            0.42,
            4,
            0.05
          );
        }
        const r2 = pTramo(t, 1.85, 2, 2.25, 2.5);
        P.pitch += 0.3 * r2;
        P.hood += 0.4 * r2;
        P.dy -= 0.02 * r2;
        if (pCruza(0.05)) Snd.tone(1320, 1330, 0.4, 0.03, 'sine');
        if (pCruza(0.2)) Snd.tone(1760, 1770, 0.4, 0.025, 'sine');
        if (pCruza(0.35)) Snd.tone(2093, 2100, 0.5, 0.02, 'sine');
        if (pCruza(1.9)) Snd.tone(1568, 1570, 0.6, 0.025, 'sine');
      }
    },
    // se posa en el suelo, pliega las alas, baja las antenas y duerme con estrellitas encima; a veces tiembla un ala
    aburre(t, P) {
      const s = pSuave(t / 2),
        b = Math.sin((t * TAU) / 3.6);
      P.flot = 1 - s;
      P.dy -= 0.01 * s;
      P.sy += (-0.05 + 0.02 * b) * s;
      P.capeS -= 0.15 * s;
      P.cape -= 0.35 * s;
      P.hood += 0.45 * s;
      P.pitch += 0.12 * s;
      const c = t % 8;
      if (t > 4 && c > 6 && c < 6.4) P.capeS -= 0.3 * Math.sin(((c - 6) / 0.4) * Math.PI);
      PERS.ojo = t > 1.5 ? 1 : 0;
      if (pCada(0.45, 2)) {
        const p = pCuerpo(pAzar(0.12), 0.6 + Math.random() * 0.12, pAzar(0.12));
        pEtiqueta(() => fx(p, [0, 0.04, 0], 1.8, [49, 32, 39], 0, 0, 0, 2.8, FXM.TITILA, 0.45));
      }
    }
  }
};

/* ---------- control ---------- */
function persEmpezar(acc) {
  PERS.acc = acc;
  PERS.at = 0;
  PERS.prev = -1e-6;
  PERS.zetas = 0;
}
function persParar() {
  if (!PERS.acc) return;
  PERS.acc = null;
  PERS.mosca = null;
  PERS.raiz = null;
  fxApagar(1);
}
// cualquier tecla, clic o movimiento: lo despierta o le corta el gesto
function persActividad() {
  PERS.quieto = 0;
  PERS.pend = -1;
  persParar();
}
function pRetrato() {
  // la cámara gira a su cara (un poco de lado: tres cuartos) por el camino más corto
  const d1 = pGira(hero.face + 0.3 - cam.yawT),
    d2 = pGira(hero.face - 0.3 - cam.yawT),
    d = Math.abs(d1) < Math.abs(d2) ? d1 : d2;
  if (Math.abs(d) > 0.12) PERS.giro = { t: 0, y0: cam.yawT, d, last: cam.yawT };
  if (G.now - PERS.salioT > PERS_PAUSA && PERS.acc !== 'aburre') PERS.pend = 0;
}
// cada fotograma, después de mover al personaje y antes de colocar la cámara
function persPaso(dt, sp) {
  if (!G || !G.rig) return;
  if (PERS.chi !== CHI) {
    PERS.chi = CHI;
    persParar();
    pOjosPreparar();
  }
  FXP.gy = hero.ground ? hero.y : (groundAt(hero.x, hero.z, hero.y) ?? -99);
  // saltos y caídas (para los rastros)
  const R = RASTRO[CH.id];
  if (PERS.suelo && !hero.ground && hero.vy > 0.5 && R && R.salto) R.salto();
  if (!PERS.suelo && hero.ground && R && R.aterriza) R.aterriza(hero.land || 0);
  PERS.suelo = hero.ground;
  // ¿está quieto?
  const mueve = !DORM.on && (keys.size > 0 || jx || jy || sp > 0.2 || !hero.ground || VB.on || ATK.lDown || ATK.rDown);
  if (mueve) {
    if (PERS.quieto > 0 || PERS.acc) persActividad();
  } else PERS.quieto += dt;
  // primer plano: al cruzar el zoom en que empieza el desenfoque
  const z = cam.dist / cam.distT,
    puede = started && !ADM.cam && MAP.e < 0.01,
    cerca = puede && !DORM.on && (PERS.cerca ? z < ZCERCA + 0.03 : z < ZCERCA);
  if (cerca !== PERS.cerca) {
    PERS.cerca = cerca;
    if (cerca) pRetrato();
    else {
      PERS.salioT = G.now;
      PERS.giro = null;
      PERS.pend = -1;
    }
    Snd.musica(cerca ? 2 : 1);
  }
  // giro de la cámara (si el jugador la mueve, se deja de girar)
  const g = PERS.giro;
  if (g) {
    if (Math.abs(cam.yawT - g.last) > 1e-6) PERS.giro = null;
    else {
      g.t += dt;
      const u = Math.min(1, g.t / 1.3);
      cam.yawT = g.y0 + g.d * u * u * u * (u * (u * 6 - 15) + 10);
      g.last = cam.yawT;
      if (u >= 1) PERS.giro = null;
    }
  }
  // saludo pendiente: cuando esté quieto en el suelo (si no lo está en 3,5 s, no saluda)
  const G0 = GESTOS[CH.id];
  // quieto en primer plano: vuelve a saludar cada PERS_RESALUDO segundos
  if (PERS.cerca && !mueve && !PERS.acc && PERS.pend < 0 && !DORM.on) {
    PERS.resaludo += dt;
    if (PERS.resaludo > PERS_RESALUDO) PERS.pend = 0.45;
  } else if (PERS.acc || mueve || !PERS.cerca) PERS.resaludo = 0;
  if (PERS.pend >= 0) {
    PERS.pend += dt;
    if (PERS.pend > 3.5) PERS.pend = -1;
    else if (PERS.pend > 0.45 && !mueve && !PERS.acc && G0) {
      PERS.pend = -1;
      persEmpezar('saludo');
    }
  }
  if (!DORM.on && !PERS.acc && PERS.quieto > PERS_ABURRE && hero.ground && G0) persEmpezar('aburre');
  // la acción en marcha
  Object.assign(PT, POSE0);
  PERS.ojo = 0;
  PERS.grieta = 1;
  // hablando (chat): la cabeza y el sombrero se mueven con cada sílaba
  if (HABLA.k > 0 && !DORM.on) {
    PT.hood += HABLA.k * 0.16;
    PT.dy += HABLA.k * 0.012;
    PT.sy *= 1 + HABLA.k * 0.025;
  }
  if (DORM.on) dormPose(PT);
  else if (PERS.acc && G0) {
    PERS.prev = PERS.at;
    PERS.at += dt;
    if (PERS.acc === 'saludo') {
      G0.saludo.f(PERS.at, PT);
      if (PERS.at > G0.saludo.dur) persParar();
    } else G0.aburre(PERS.at, PT);
  }
  // caído (sin vida: jugador/vida.js): de bruces en el suelo, con los ojos cerrados
  if (VIDA.muerto) {
    const k = Math.min(1, VIDA.muerteT / 0.35);
    PT.pitch += 1.3 * k;
    PT.dy -= 0.16 * k;
    PT.hood += 0.5 * k;
    PT.legL += 0.4 * k;
    PT.legR -= 0.2 * k;
    PERS.ojo = 1;
  }
  // aturdido (un golpe fuerte de un mob): se ladea, se balancea y cabecea, encogido y con los ojos cerrados; se le va
  // pasando al final (la pose se suaviza sola, ver más abajo)
  if (hero.aturdido > 0) {
    const k = Math.min(1, hero.aturdido / 0.35),
      t = G.now;
    PT.roll += (0.2 * Math.sin(t * 6.5) + 0.06 * Math.sin(t * 11)) * k;
    PT.pitch += (-0.1 + 0.07 * Math.sin(t * 4.3)) * k;
    PT.yaw += 0.22 * Math.sin(t * 3.7) * k;
    PT.hood += (0.35 + 0.2 * Math.sin(t * 6.5 + 1)) * k;
    PT.sy *= 1 - 0.07 * k;
    PT.dy -= 0.02 * k;
    PERS.ojo = 1;
  }
  // parpadeo de vez en cuando (si nadie le pide otra cosa a los ojos)
  PERS.parpadeo -= dt;
  if (PERS.parpadeo < 0) {
    if (PERS.ojo === 0 && PERS.parpadeo > -0.13) PERS.ojo = 1;
    else if (PERS.parpadeo <= -0.13) PERS.parpadeo = 2.5 + Math.random() * 3.5;
  }
  if (PERS.ojo !== PERS.ojoAhora) {
    PERS.ojoAhora = PERS.ojo;
    pPintar(PERS.ojosL, PERS.ojo);
  }
  if (PERS.grieta !== PERS.grietaAhora) {
    PERS.grietaAhora = PERS.grieta;
    pPintar(PERS.grietasL, PERS.grieta === 1 ? 0 : PERS.grieta === 0 ? 1 : 2);
  }
  // la pose sigue a su objetivo (rápido en los gestos, más suave al volver)
  const k = 1 - Math.exp(-(PERS.acc || DORM.on ? 20 : 9) * dt);
  for (const n in POSE0)
    if (n === 'yaw') POSE.yaw = pGira(POSE.yaw + pGira(PT.yaw - POSE.yaw) * k);
    else POSE[n] += (PT[n] - POSE[n]) * k;
}
