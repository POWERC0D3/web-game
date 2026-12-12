// Lumbre se aplica a los datos del fotograma. Nunca sobrescribe la paleta,
// las luces de cada zona ni los ajustes del estilo original.
const LUMBRE = { on: guardadoLeer('arte1') === 'lumbre', bordado: null };
const lumbreActiva = () => LUMBRE.on && !CALOR.on && !ESTILO.capas;
function lumbreBotones() {
  for (const b of document.querySelectorAll('[data-arte]'))
    b.setAttribute('aria-pressed', (b.dataset.arte === 'lumbre') === LUMBRE.on);
}
function lumbreElegir(on, avisar = false) {
  LUMBRE.on = on;
  lumbreBotones();
  try {
    guardadoPoner('arte1', on ? 'lumbre' : 'original');
  } catch {
    toast('Estilo aplicado solo en esta sesión');
    return;
  }
  if (avisar) toast(on ? 'Lumbre · V para comparar' : 'Original · V para comparar');
}
for (const b of document.querySelectorAll('[data-arte]')) b.onclick = () => lumbreElegir(b.dataset.arte === 'lumbre');
lumbreBotones();

function lumbreFrame(st, noche) {
  // Tres valores de luz. Conservamos el color de la zona y reducimos
  // el contraste del sol con lluvia. El sol describe un arco continuo.
  const a = (WX.day - 0.3) * TAU,
    lluvia = clamp(WX.rain, 0, 1);
  const sol = norm([-0.65 + 0.55 * Math.sin(a), 0.4 + 0.48 * Math.max(0, Math.cos(a)), 0.48]);
  st.sol = [...sol, 0];
  st.sol2 = [0.85 - 0.36 * lluvia, 3, 1, noche];
  st.s0 = [2, 0.88, 0.97, 1.08];
  st.s1 = [1, 1, 0, 1.18];
  st.s2 = [0, 0.05, 0, 0];
  st.t3a = [3, 0.48, 0.34, 0.66];
  st.t3b = [0, 0.24 * (1 - noche) * (1 - lluvia), 0.39, 0.1];
  // Última pasada: viñeta, noche, distancia de enfoque y altura del horizonte.
  st.t3c = [0.1, noche, RC.dist, RC.pitch];
  st.oo = st.bl = undefined;
  if (st.hol) st.hol = [0.58, 0.85, 0.88];
  if (st.hs) st.hs[0] *= 1.28;
  if (st.amb[3]) {
    const [r, g, b] = st.amb;
    st.amb = [0.89 * r + 0.11, 0.88 * g + 0.12, 0.78 * b + 0.22, 1];
    st.bloom = 0.09 + 0.18 * noche;
    st.fx[0] = 1.5;
    st.fx[2] = 0.28;
  }
  return st;
}

const lumbrePinoColor = c => c === PACK[9] || c === PACK[10] || c === PACK[11] || c === PACK[12];
// Una segunda silueta para la misma nube. Las puntas se abren en grupos
// radiales, con los pisos alternos desfasados. El eje y las raíces no se mueven.
function lumbreRama(D, o, x, z, h, pisos) {
  const fase = ((h - 0.18) * pisos) / 0.7;
  const a = Math.atan2(z, x) * 7 + Math.floor(fase) * 2.4;
  const abanico = 0.5 + 0.5 * Math.cos(a);
  const borde = 1 - smooth01(fase - Math.floor(fase));
  const vuelo = 0.06 + 0.24 * abanico * borde;
  D[o + 12] = -77 - clamp(h, 0, 1);
  D[o + 13] = x * vuelo;
  D[o + 14] = -Math.hypot(x, z) * abanico * borde * 0.16;
  D[o + 15] = z * vuelo;
}

// La altura dentro de la copa viaja en el campo de marca de cada splat
// fijo. Se conserva al colocar, girar y escalar copias en cualquier celda.
function lumbreMaterial(p) {
  const material = p.opc.material ?? (p.cat === 'árbol' ? 'follaje' : p.cat === 'roca' ? 'piedra' : '');
  if (!material || p.opc.marca || p.opc.copia) return;
  const D = p.datos,
    y = p.caja.min[1],
    h = Math.max(0.01, p.caja.max[1] - y);
  for (let i = 0; i < p.n * 16; i += 16) {
    if (material === 'conífera' && lumbrePinoColor(D[i + 7])) lumbreRama(D, i, D[i], D[i + 2], (D[i + 1] - y) / h, 5);
    if (material === 'piedra') D[i + 12] = -75;
    if (material === 'latón') D[i + 12] = -76;
    if (material === 'follaje') {
      const col = D[i + 7],
        verde = (col >> 8) & 255;
      if (verde > (col & 255) && verde > col >> 16) D[i + 12] = -73 - clamp((D[i + 1] - y) / h, 0, 1);
    }
  }
}

// Adornos en coordenadas del hueso. Una única malla de splats por
// prototipo; la copia local no participa en colisiones, edición ni red.
proto(
  'lumbre_sol',
  'vestuario',
  () => {
    const L = [];
    const hilo = (x, y, k = 48, r = 0.008) => L.push([x, y, -0.021, r, r, 0.006, PACK[k], 1, 0]);
    for (let i = -12; i <= 12; i++) {
      const x = i * 0.0105;
      hilo(x, -0.136, Math.abs(i) % 4 === 0 ? 38 : 48);
      if (Math.abs(i) > 10) for (let j = 0; j < 12; j++) hilo(x, -j * 0.011, Math.abs(i) === 12 ? 48 : 27);
    }
    for (let i = 0; i < 24; i++) {
      const a = (TAU * i) / 24;
      hilo(Math.cos(a) * 0.035, -0.065 + Math.sin(a) * 0.035, 49);
      if (i % 3 === 0) hilo(Math.cos(a) * 0.054, -0.065 + Math.sin(a) * 0.054);
    }
    hilo(0, -0.065, 38, 0.015);
    return L;
  },
  { crudo: true, choque: false }
);
function lumbreBordado(on, A, p, t, mov) {
  let e = LUMBRE.bordado;
  if (!on) {
    if (e) espacioSoltar(e.i, e.n);
    LUMBRE.bordado = null;
    return;
  }
  if (!e) {
    const modelo = protoDatos('lumbre_sol'),
      i = espacioPedir(modelo.n);
    if (i < 0) return;
    e = LUMBRE.bordado = { i, n: modelo.n, modelo };
  }
  // Ligera apertura del bajo con el viento. La costura superior queda fija.
  const ancho = 1 + mov * 0.055 * (0.6 + 0.4 * Math.sin(t * 5));
  const forma = mul(A, [ancho, 0, 0, 0, 1, 0, 0, 0, 1]);
  splatsEstampar(e.modelo, e.i, forma, p);
  espacioMarcar(e.i, e.n);
}

// Rampa común de 48 tintas. Las otras 16 las aporta cada bioma.
// Las tintas se usan para resolver el píxel, sin recolorear los modelos fuente.
const LUMBRE_TINTAS = [
  // carbón, tinta, pizarra y cal
  0x090b1a, 0x15162b, 0x23233e, 0x333354, 0x474866, 0x696987, 0x9796ac, 0xc0c1cf, 0xede6d7, 0xfff8de,
  // pino, jade y brotes
  0x0d1d25, 0x142f35, 0x20463f, 0x305b48, 0x457850, 0x67904e, 0x91ac5a, 0xc4cd73,
  // agua y cielo
  0x102642, 0x16465b, 0x246574, 0x39888c, 0x61b6ae, 0x98dad0, 0xccf5e7,
  // tierra, arcilla y cobre
  0x271922, 0x41282b, 0x5b3931, 0x88503a, 0xb67a51, 0xd7a774, 0xf5ce98,
  // carmín, coral y miel
  0x491c35, 0x7d263c, 0xb03742, 0xdf5144, 0xf48550, 0xffb450, 0xffdc77, 0xffefb4,
  // cobalto y malva
  0x1c244b, 0x293d7a, 0x405eac, 0x799ae3, 0x493460, 0x85598b, 0xc584a5, 0xf6bdb0
];
const lumbrePaletas = new WeakMap();
function lumbrePaleta(pal) {
  if (lumbrePaletas.has(pal)) return lumbrePaletas.get(pal);
  const salida = LUMBRE_TINTAS.slice();
  // Elegir primero los acentos peor representados. Una vez por paleta.
  const diferencia = (a, b) =>
    2 * ((a >> 16) - (b >> 16)) ** 2 + 3 * (((a >> 8) & 255) - ((b >> 8) & 255)) ** 2 + ((a & 255) - (b & 255)) ** 2;
  const margen = pal.map(c => Math.min(...salida.map(t => diferencia(c, t))));
  while (salida.length < 64) {
    const mejor = Math.max(...margen);
    if (!(mejor > 0)) break;
    const c = pal[margen.indexOf(mejor)];
    salida.push(c);
    for (let i = 0; i < pal.length; i++) margen[i] = Math.min(margen[i], diferencia(c, pal[i]));
  }
  lumbrePaletas.set(pal, salida);
  return salida;
}
function lumbreDibujar(motor, mundo, frame) {
  if (!lumbreActiva()) return motor.render(mundo, frame);
  const pal = mundo.pal;
  try {
    mundo.pal = lumbrePaleta(pal);
    return motor.render(mundo, frame);
  } finally {
    mundo.pal = pal;
  }
}
