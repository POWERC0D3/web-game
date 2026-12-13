// Reserva compartida, escrita primero por el jugador local. Cada segmento es un elipsoide
// orientado con covarianza r² I + d dᵀ. No depende del ritmo de emisión de partículas.
const TRAZOS_MAX = 3072;
let trazosN = 0,
  trazosAntes = 0;
function trazosFin() {
  const base = G.fx0 - TRAZOS_MAX;
  for (let i = trazosN; i < trazosAntes; i++) G.D[(base + i) * 16 + 3] = 0;
  const n = Math.max(trazosAntes, trazosN);
  if (n) for (let f = base >> 9; f <= (base + n - 1) >> 9; f++) G.stage.rows[f] = 1;
  trazosAntes = trazosN;
  trazosN = 0;
}
function trazo(a, b, r, color, dens = 2.2) {
  if (trazosN >= TRAZOS_MAX || r < 0.002 || dens <= 0) return;
  const D = G.D,
    i = (G.fx0 - TRAZOS_MAX + trazosN++) * 16;
  const x = (b[0] - a[0]) * 0.42,
    y = (b[1] - a[1]) * 0.42,
    z = (b[2] - a[2]) * 0.42,
    s = r * r;
  D[i] = (a[0] + b[0]) * 0.5;
  D[i + 1] = (a[1] + b[1]) * 0.5;
  D[i + 2] = (a[2] + b[2]) * 0.5;
  D[i + 3] = dens;
  D[i + 4] = s + x * x;
  D[i + 5] = x * y;
  D[i + 6] = x * z;
  D[i + 7] = (color >> 16) | (color & 0xff00) | ((color & 255) << 16);
  D[i + 8] = s + y * y;
  D[i + 9] = y * z;
  D[i + 10] = s + z * z;
}
function hazMagico(a, b, r, color, k = 1) {
  const longitud = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const n = Math.max(1, Math.min(32, Math.ceil(longitud / Math.max(0.45, 3.8 * r))));
  let p = a;
  for (let j = 1; j <= n; j++) {
    const q = magiaEntre(a, b, j / n);
    trazo(p, q, r * 1.67, color, 0.16 * k);
    trazo(p, q, r, color, 2.4 * k);
    trazo(p, q, r * 0.39, 0xfff9d9, 3 * k);
    p = q;
  }
}
const magiaEntre = (p, q, u) => [lerp(p[0], q[0], u), lerp(p[1], q[1], u), lerp(p[2], q[2], u)];
const altoMagico = (p, h) => [p[0], p[1] + h, p[2]];
const polarMagico = (p, a, r, h = 0) => [p[0] + Math.cos(a) * r, p[1] + h, p[2] + Math.sin(a) * r];
function aroMagico(p, r, color, grosor = 0.035, k = 1, onda = 0, fase = 0, n = 28) {
  let a = polarMagico(p, 0, r, onda * Math.sin(fase));
  for (let j = 1; j <= n; j++) {
    const ang = (TAU * j) / n,
      b = polarMagico(p, ang, r, onda * Math.sin(fase + 2 * ang));
    trazo(a, b, grosor, color, 2 * k);
    a = b;
  }
}
function magiaSuelo(x, z, y) {
  return [x, (groundAt(x, z, y + 3) ?? y) + 0.13, z];
}
function magiaLanzar(id) {
  const ficha = ABIL[id],
    f = fwd();
  if (!cdOk(id, ficha.recarga)) return;
  const [x, z] = objDestino(4.5, 9),
    o = [LZ.x, LZ.y, LZ.z],
    p = magiaSuelo(x, z, LZ.y);
  const local = (lado, avance) =>
    magiaSuelo(o[0] + lado * f[1] + avance * f[0], o[2] - lado * f[0] + avance * f[1], o[1]);
  const eventos = [];
  const zona = (centro, radio, t, dano, empuje, fin = null) => {
    const a = fin ? altoMagico(centro, 0.3) : centro,
      b = fin ? altoMagico(fin, 0.3) : null;
    const borde = [];
    if (!b)
      for (let j = 0; j < 32; j++) {
        const q = polarMagico(a, (j * TAU) / 32, radio);
        borde.push(magiaSuelo(q[0], q[2], a[1] - 0.13));
      }
    eventos.push({ a, b, radio, t, dano, empuje, borde });
  };
  switch (id) {
    case 'zenit':
      zona(p, 2, 1.14, 7, 5);
      break;
    case 'cristal':
      for (let j = 0; j < 3; j++) {
        const ang = Math.atan2(f[1], f[0]) + (j * Math.PI) / 3;
        zona(polarMagico(p, ang, -2.8), 0.44, 0.63 + j * 0.32, 3, 0, polarMagico(p, ang, 2.8));
      }
      break;
    case 'ariete':
      zona(local(0, 0), 0.82, 0.64, 6, 6, local(0, 8));
      break;
    case 'micelio':
      for (let j = 0; j < 3; j++) {
        const a = (j * TAU) / 3 + 0.4;
        zona(magiaSuelo(p[0] + 1.28 * Math.cos(a), p[2] + 1.28 * Math.sin(a), o[1]), 1.7, 0.76 + j * 0.4, 3, 0.4);
      }
      break;
    case 'ocaso':
      zona(p, 3, 0.48, 1, -3);
      zona(p, 3, 1.05, 1, -3);
      zona(p, 1.6, 1.74, 6, 4);
      break;
    case 'charcos': {
      const d = Math.hypot(p[0] - o[0], p[2] - o[2]);
      for (let j = -1; j <= 1; j++) zona(local(0, Math.max(0.5, d + j * 2.6)), 1.65, 0.46 + (j + 1) * 0.39, 4, 1.4);
      break;
    }
    case 'falla':
      for (let j = 0; j < 4; j++) zona(local(0, 1.35 + j * 1.7), 1 + j * 0.41, 0.52 + j * 0.19, 5, 4);
      break;
    case 'aurora':
      for (const s of [-1, 1]) zona(local(s * 2.4, 0.15), 0.53, 0.81, 4, 1, p);
      break;
    case 'burbuja':
      zona(p, 1.25, 0.56, 3, 4);
      break;
    case 'ascua':
      zona(local(0, 0), 2, 0.46, 3, 4);
      break;
    case 'seda':
      zona(local(0, 0), 0.34, 0.32, 2, -3, local(0, 6));
      break;
  }
  (ABX.conjuros ??= []).push({ id, o, p, f, eventos, t: 0, color: ficha.tinte });
  Snd.tone(ficha.nota, 2 * ficha.nota, eventos[0].t, 0.065, 'sine');
}
function magiaPaso(dt) {
  const lista = ABX.conjuros;
  if (!lista) return;
  for (let i = lista.length - 1; i >= 0; i--) {
    const c = lista[i],
      antes = c.t;
    c.t += dt;
    for (const [j, g] of c.eventos.entries()) {
      const u = c.t - g.t;
      if (u >= 0 && antes < g.t) {
        const opciones = { empuje: g.empuje };
        if (c.id === 'ariete' || c.id === 'seda') opciones.direccion = c.f;
        if (c.id === 'falla') Object.assign(opciones, { fuente: 'falla', cada: 1 });
        if (g.b) mobGolpeLinea(g.a, g.b, g.radio, g.dano, opciones);
        else mobGolpe(g.a, g.radio, g.dano, opciones);
        if (['falla', 'ascua', 'zenit'].includes(c.id))
          pulse('p5', altoMagico(g.a, -0.28), g.radio * 0.76, 0.82, 3, 0.87);
        else if (!g.b) pulse('p4', g.a, g.radio, 0.48, 1, 0.43);
        const tono = ABIL[c.id].nota;
        Snd.tone(tono * (1 + j * 0.25), tono * 0.46, 0.42, 0.09, 'triangle');
        Snd.burst(c.id === 'cristal' ? 2400 : 280, 0.25, 0.13, 'bandpass');
        HOL.shake = Math.max(HOL.shake, 0.052 * g.dano);
      }
      if (u < 0.44 && LZ_K > 0) magiaFigura(c, g, j, u);
    }
    if (c.t >= c.eventos.at(-1).t + 0.44) lista.splice(i, 1);
  }
}
function magiaFigura(c, g, j, u) {
  const { id, color, t, o, f } = c,
    { a, b, radio: r, borde } = g;
  const k = 1 - smooth01(u / 0.44),
    sube = smooth01(t / g.t),
    fuego = u >= 0;
  const blanco = 0xfff8d5;
  if (b) {
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      l = Math.hypot(dx, dz) || 1;
    for (const lado of [-1, 1]) {
      const extremo = q => [q[0] + (lado * r * dz) / l, q[1] - 0.23, q[2] - (lado * r * dx) / l];
      const A = extremo(a),
        B = extremo(b);
      trazo(A, B, 0.048, color, k * 1.7);
      trazo(A, magiaEntre(A, B, sube), 0.023, blanco, k * 2);
    }
    if (id === 'aurora') {
      const lado = j ? 1 : -1;
      const pecho = altoMagico(o, 0.49);
      for (let h = 0; h < 8; h++) {
        const w = h / 7,
          ancho = (2.87 - 1.23 * w) * (0.48 + 0.52 * sube);
        const v = -0.7 + 1.5 * w;
        const punta = [
          o[0] + lado * f[1] * ancho + f[0] * v,
          o[1] + 0.5 + (1.93 - 1.79 * w) * sube,
          o[2] - lado * f[0] * ancho + f[1] * v
        ];
        const medio = altoMagico(magiaEntre(pecho, punta, 0.63), 0.21 * (1 - w));
        trazo(pecho, medio, 0.073, 0x9660d8, 1.35 * k);
        trazo(medio, punta, 0.05, h % 2 ? 0xa295ff : color, 1.7 * k);
        trazo(magiaEntre(medio, punta, 0.72), punta, 0.024, blanco, k);
      }
    }
    if (id === 'cristal') {
      const centro = magiaEntre(a, b, 0.5);
      for (const lado of [-1, 1]) {
        const q = magiaEntre(centro, lado === 1 ? a : b, 1 - 0.75 * sube);
        trazo(q, altoMagico(q, 0.58), 0.092, color, 2 * k);
      }
    }
    if (fuego) {
      hazMagico(a, b, r * (0.29 + 0.19 * k), color, k);
      if (id === 'ariete')
        for (let n = 0; n < 6; n++) {
          const q = magiaEntre(a, b, (n + 1) / 7);
          trazo(q, altoMagico(q, 1.45 * k), 0.23, n % 2 ? color : blanco, k * 1.8);
        }
    } else trazo(a, b, 0.065, color, 0.66 + sube);
    return;
  }
  // El borde sigue la altura del terreno y se va iluminando hasta el golpe.
  for (let h = 0; h < borde.length; h++)
    trazo(
      borde[h],
      borde[(h + 1) % borde.length],
      fuego ? 0.078 : 0.041,
      h / 32 < sube ? color : blanco,
      k * (h / 32 < sube ? 2.6 : 0.97)
    );
  if (fuego) aroMagico(altoMagico(a, 0.13), r * (1 - 0.82 * k), blanco, 0.09 * k, k);
  if (id === 'zenit') {
    for (let h = 0; h < 8; h++) {
      const v = (h * TAU) / 8 + t;
      trazo(polarMagico(a, v, 1.51), polarMagico(a, v, 1.92), 0.062, color, k * 2);
    }
    const sol = altoMagico(a, 3.8 - 0.9 * sube);
    aroMagico(sol, 0.95, color, 0.055, k, 0.37, t * 3);
    aroMagico(sol, 0.77, blanco, 0.039, k, -0.37, t * 3);
    trazo(sol, sol, 0.32 * sube, blanco, 3 * k);
    if (fuego) {
      const cima = altoMagico(a, 5.6);
      trazo(a, cima, 0.71 * k, color, 0.48 * k);
      trazo(a, cima, 0.39 * k, 0xffbb39, 1.54 * k);
      trazo(a, cima, 0.17 * k, blanco, 3 * k);
      for (let n = 0; n < 6; n++) {
        const q = polarMagico(a, (n * TAU) / 6 + t, 0.81);
        trazo(q, altoMagico(q, 2.7 + 0.53 * (n % 2)), 0.037 * k, blanco, k);
      }
    }
  } else if (id === 'micelio') {
    const h = (0.3 + 0.89 * sube) * k,
      centro = altoMagico(a, h);
    trazo(a, centro, 0.18, blanco, k * 3);
    for (let n = 0; n < 14; n++) {
      const q = polarMagico(centro, (n * TAU) / 14, h * 0.61, -h * 0.19);
      trazo(altoMagico(centro, 0.17 * h), q, 0.126, n % 2 ? 0x329e71 : color, k * 1.74);
      if (n % 2 === 0) trazo(q, q, 0.079, blanco, k * 3);
    }
  } else if (id === 'ocaso') {
    if (j === 2) {
      const q = altoMagico(a, 1.12),
        radio = (0.44 + sube * 0.61) * k;
      trazo(q, q, 0.57 * radio, 0x211638, 4);
      for (const s of [-1, 1]) aroMagico(q, radio * 1.31, s === 1 ? color : 0xf779ce, 0.078, k, s * 0.48, t * 3);
    } else if (fuego) aroMagico(altoMagico(a, 0.46), 3 * k, color, 0.102, k);
  } else if (id === 'charcos' || id === 'burbuja') {
    if (!fuego) {
      const desde = j ? c.eventos[j - 1].a : o,
        v = clamp(1 + u / (j ? 0.39 : 0.46), 0, 1);
      if (id === 'charcos' && v === 0) return;
      const q =
        id === 'charcos'
          ? altoMagico(magiaEntre(desde, a, v), 0.37 + 1.4 * Math.sin(v * Math.PI))
          : altoMagico(a, 0.55);
      const radio = id === 'charcos' ? 0.32 : 0.56 * sube;
      trazo(q, q, radio, color, 0.87);
      aroMagico(q, radio * 1.48, blanco, 0.034, 0.93, 0.21, t * 6, 18);
    } else
      for (let h = 0; h < 10; h++) {
        const v = (h * TAU) / 10;
        trazo(polarMagico(a, v, 0.42), polarMagico(a, v, r, 1.58 * k), 0.114, color, 2 * k);
      }
  } else if (fuego) {
    for (let h = 0; h < 11; h++) {
      const v = (h * TAU) / 11;
      const roca = polarMagico(a, v, r * 0.56);
      const cima = polarMagico(a, v, r * 0.82, k * (1.24 + 0.52 * Math.sin(5 * v)));
      const punta = altoMagico(cima, 0.35 * k);
      for (let n = 0; n < 5; n++) {
        const inicio = magiaEntre(roca, punta, n / 5),
          fin = magiaEntre(roca, punta, (n + 1) / 5);
        trazo(
          inicio,
          fin,
          (0.203 - 0.041 * n) * k,
          n === 4 ? 0xffab47 : n === 3 ? color : h % 2 ? 0x622945 : 0x40263b,
          k * 2.35
        );
      }
      trazo(polarMagico(a, v, r * 0.72), punta, 0.026 * k, 0xff9f33, 1.75 * k);
      trazo(roca, altoMagico(a, 0.15), 0.066, 0xffbb39, k * 2);
    }
  }
}

// El cuerpo del hechizo persiste entre fotogramas. Las partículas solo quedan en la estela.
function formasDeCombate(t, dt) {
  if (LZ_K <= 0) {
    ABX.relampago = null;
    return;
  }
  const origen = [LZ.x, LZ.y + 0.35, LZ.z];
  if (ABX.relampago) {
    const q = ABX.relampago;
    hazMagico(q.a, q.b, 0.133, 0x24dbff, 1 - q.t / 0.22);
    q.t += dt;
    if (q.t >= 0.22) ABX.relampago = null;
  }
  for (const q of ABX.proj) {
    const p = q.p,
      c = q.star ? 0xffbe47 : 0x985aff;
    const cola = [p[0] - 0.071 * q.v[0], p[1] - 0.071 * q.v[1], p[2] - 0.071 * q.v[2]];
    trazo(cola, p, 0.082, c);
    trazo(p, p, 0.087, 0xfff8d1);
    if (q.star) for (let i = 0; i < 4; i++) trazo(p, polarMagico(p, (i * TAU) / 4 + q.t * 9, 0.23), 0.038, c);
  }
  if (ABX.boom) {
    const { p } = ABX.boom;
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 9; i++) {
        const a = t * 14 + j * Math.PI + i * 0.22;
        trazo(polarMagico(p, a, 0.31), polarMagico(p, a + 0.25, 0.31), 0.084 - i * 0.007, j ? 0xcd78ff : 0x76ecff);
      }
  }
  if (ABX.fball) {
    const { p, v } = ABX.fball;
    trazo(p, p, 0.215, 0xff4a12);
    trazo(p, p, 0.114, 0xffeb78);
    for (let j = 0; j < 4; j++)
      trazo(
        p,
        [
          p[0] - v[0] * 0.105 + 0.14 * Math.cos(t * 14 + j * 1.57),
          p[1] - v[1] * 0.105 + 0.14 * Math.sin(t * 14 + j * 1.57),
          p[2] - v[2] * 0.105
        ],
        0.082,
        j % 2 ? 0xff8430 : 0xff360e
      );
  }
  if (ABX.hold === 'barrier') {
    trazo(origen, origen, 0.56, 0x73caff, 0.19);
    for (let j = 0; j < 3; j++) aroMagico(origen, 0.87, 0x97eaff, 0.023, 0.8, 0.41, t * 2 + (j * TAU) / 3, 18);
  }
  if (ABX.hold === 'dragon' || ABX.hold === 'frost') {
    const fuego = ABX.hold === 'dragon',
      l = fuego ? 3.4 : 5.5,
      f = fwd(),
      pend = objPend(origen);
    const eje = u => [origen[0] + u * l * f[0], origen[1] + u * l * pend, origen[2] + u * l * f[1]];
    const color = fuego ? 0xff591e : 0x52dfff;
    hazMagico(eje(0.09), eje(1), 0.124, color);
    for (let j = 0; j < 3; j++) {
      let a = eje(0.07);
      for (let i = 1; i <= 16; i++) {
        const u = i / 16,
          q = eje(u),
          v = t * 9 + (j * TAU) / 3 - u * 7,
          r = 0.045 + u * 0.32;
        q[0] += f[1] * Math.cos(v) * r;
        q[1] += Math.sin(v) * r;
        q[2] -= f[0] * Math.cos(v) * r;
        trazo(a, q, 0.043 + 0.065 * u, j === 0 ? (fuego ? 0xffc634 : 0xd9fbff) : color, 1.42);
        a = q;
      }
    }
  }
  for (const g of ABX.geys) {
    const h = 3.1 * smooth01(g.t / 0.26) * smooth01((2.6 - g.t) / 0.32);
    aroMagico(altoMagico(g.p, 0.12), 0.9, 0x32baff);
    if (h > 0.02) {
      trazo(g.p, altoMagico(g.p, h), 0.37, 0x42caff, 0.94);
      for (let i = 0; i < 4; i++)
        aroMagico(altoMagico(g.p, h * ((t * 1.27 + i / 4) % 1)), 0.47, 0xbefaff, 0.044, 0.85, 0.07, t * 8, 16);
    }
  }
  if (ABX.nova) {
    const { p, t: edad } = ABX.nova,
      r = 0.3 + 3.2 * Math.min(1, edad / 0.55);
    aroMagico(altoMagico(p, 0.18), r, 0x75eeff, 0.079);
    for (let i = 0; i < 18; i++)
      trazo(polarMagico(p, (i * TAU) / 18, r, 0.1), polarMagico(p, (i * TAU) / 18, r + 0.21, 0.58), 0.074, 0xbdfbff);
  }
  if (ABX.roots) {
    const { o, d, n, t: edad } = ABX.roots;
    for (let j = 0; j < n; j++) {
      const h = smooth01((edad - j * 0.08) / 0.16) * smooth01((1 - edad) / 0.21);
      const p = magiaSuelo(o[0] + d[0] * (1 + j * 0.75), o[2] + d[1] * (1 + j * 0.75), o[1]);
      for (const s of [-1, 1]) {
        const q = [p[0] + d[1] * s * 0.31, p[1] + h * 0.52, p[2] - d[0] * s * 0.31];
        trazo(p, q, 0.117 * h, 0x609237);
        trazo(q, altoMagico(p, h * 1.05), 0.074 * h, 0xadee58);
      }
    }
  }
  if (ABX.leaf || ABX.sing) {
    for (const q of [ABX.leaf, ABX.sing]) {
      if (!q) continue;
      const negro = q === ABX.sing;
      if (negro) trazo(q.p, q.p, 0.5, 0x231635, 4);
      for (let j = 0; j < 3; j++)
        aroMagico(
          altoMagico(q.p, negro ? 0 : 0.32 + j * 0.52),
          negro ? 2.45 - j * 0.65 : 0.49 + j * 0.166,
          negro ? 0xc593ff : 0x98ed55,
          0.049,
          1,
          0.32,
          t * 6 + j * 2
        );
    }
  }
}
