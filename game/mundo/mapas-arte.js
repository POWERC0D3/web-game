/* ---- mapas de arte: islas flotantes de prueba, cada una hecha a partir de una imagen de referencia ----
   Cada una es una zona fija (MAPAS[clave], `/tp world <clave>`) con:
   - su terreno por celdas, con su propia fuente (arteCelda): alturas, materiales, agua, piezas y cosas, todo con
     coordenadas de la isla (u, v: de -lado/2 a lado/2 alrededor de su centro). Donde la altura es null no hay isla:
     el material «vacío» no se dibuja ni se pisa (el borde de la isla), y se cae al cielo;
   - sus entidades (lo grande: el castillo, el templo, la panza de roca de la isla, las nubes de alrededor…), sin guardar;
   - su dirección de arte (arte), que se pone al entrar y se quita al salir (artePaso): la paleta con la que se dibuja
     (64 colores: nombres de PAL_ARTE o índices de PAL; se le suman los del personaje), su cielo por horas (como
     SKY_BASE de dia-y-clima.js), el estilo (saturación, brillo… de ESTILO.pal; y ESTILO.luz), el radio de lo que se ve
     (opcional; sin él, el de los ajustes, por celdas como el resto de mapas) y la bruma.
   Un mapa: mapaArte(clave, { nombre, x, z, y, lado (múltiplo de 16), semilla, altura(u, v) → metros sobre y o null,
   material(u, v, h, ny) → número de material (TER_MAT), agua(u, v) → altura del agua sobre y o NaN (opcional),
   piezas(M, c, x0, z0) y cosas(M, c, x0, z0) (opcionales: como en una instancia, con instPiezas), entidades(M) →
   [{ id, proto, pos (del mundo), giro, escala }], aparicion: [u, v], sitios: { nombre: [u, v] }, ruta: [[u, v], …],
   arte, paso(M, dt) (opcional: lo que se mueve) }). Ayudas: arteSitio(M, u, v) → [x, y, z] del mundo. */
const ARTE = { mapas: {}, actual: null, antes: null };
// los colores que siempre hacen falta en la paleta de un mapa: el personaje (capucha, capa, cara), luces y efectos
const ARTE_PAL_PERSONAJE = [0, 3, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 38, 39, 48, 57];
// el material sin suelo: el borde de las islas
const TER_VACIO = terMaterial({ nombre: 'vacio', nada: true, suelo: [0], hierba: 0, hierbaRampa: [0], florRampa: [0] });

function mapaArte(clave, def) {
  const M = {
    clave,
    def,
    id: clave,
    x: def.x,
    z: def.z,
    y: def.y ?? 10,
    lado: def.lado,
    semilla: def.semilla ?? 1,
    T: null,
    abierta: false,
    t: 0
  };
  ARTE.mapas[clave] = M;
  const L = M.lado / 2;
  MAPAS[clave] = {
    nombre: def.nombre,
    arte: M,
    dentro: (x, z) => Math.abs(x - M.x) < L + 40 && Math.abs(z - M.z) < L + 40,
    aparicion: () => arteSitio(M, ...def.aparicion),
    sitios: () =>
      Object.fromEntries(
        Object.entries({ inicio: def.aparicion, ...(def.sitios || {}) }).map(([k, [u, v]]) => [k, arteSitio(M, u, v)])
      ),
    ruta: () => (def.ruta || [def.aparicion]).map(([u, v]) => [M.x + u, M.z + v]),
    entidades: () => (def.entidades ? def.entidades(M) : []),
    generar: () => arteAbrir(M),
    quitar: () => arteCerrar(M),
    cargado: () => M.abierta
  };
  return M;
}
// la altura del suelo en un punto de la isla (de sus celdas si ya están; si no, de su forma), o null si no hay isla
function arteAltura(M, u, v) {
  const x = M.x + u,
    z = M.z + v;
  if (M.T) {
    const h = terrenoAltura(M.T, x, z);
    if (h !== null) return h;
  }
  const h = M.def.altura(u, v);
  return h === null ? null : terCuantizar(M.y + h);
}
const arteSitio = (M, u, v) => [M.x + u, arteAltura(M, u, v) ?? M.y, M.z + v];

/* ---------------- el terreno ---------------- */
function arteCelda(M, T, c) {
  const D = M.def,
    P = TER_N + 1,
    Q = P + 2,
    h = new Float32Array(Q * Q),
    hay = new Uint8Array(Q * Q),
    x0 = T.x + c.cx * TER_CELDA,
    z0 = T.z + c.cz * TER_CELDA;
  // (con un punto de margen, para las normales). Fuera de la isla, un poco por debajo del borde: los discos del
  // canto se tumban hacia abajo y el borde sale redondeado
  for (let b = 0; b < Q; b++)
    for (let a = 0; a < Q; a++) {
      const u = x0 + (a - 1) * TER_PASO - M.x,
        v = z0 + (b - 1) * TER_PASO - M.z,
        y = D.altura(u, v);
      hay[a + b * Q] = y === null ? 0 : 1;
      h[a + b * Q] = y === null ? NaN : y;
    }
  // el vacío toma la altura de la isla más cercana (en un radio de 3 puntos) menos el canto
  const canto = D.canto ?? 1.2;
  for (let k = 0; k < Q * Q; k++) {
    if (hay[k]) continue;
    const a = k % Q,
      b = (k / Q) | 0;
    let m = Infinity;
    for (let db = -3; db <= 3; db++)
      for (let da = -3; da <= 3; da++) {
        const aa = a + da,
          bb = b + db;
        if (aa < 0 || bb < 0 || aa >= Q || bb >= Q || !hay[aa + bb * Q]) continue;
        m = Math.min(m, h[aa + bb * Q] + Math.hypot(da, db) * TER_PASO * 1.6);
      }
    h[k] = m === Infinity ? -canto * 4 : Math.min(m, Infinity) - canto;
  }
  let agua = null;
  for (let b = 0; b < P; b++)
    for (let a = 0; a < P; a++) {
      const k = a + 1 + (b + 1) * Q,
        u = x0 + a * TER_PASO - M.x,
        v = z0 + b * TER_PASO - M.z,
        gx = (h[k + 1] - h[k - 1]) / (2 * TER_PASO),
        gz = (h[k + Q] - h[k - Q]) / (2 * TER_PASO),
        ny = 1 / Math.sqrt(1 + gx * gx + gz * gz);
      c.alt[a + b * P] = terCuantizar(M.y + h[k]);
      c.mat[a + b * P] = hay[k] ? D.material(u, v, h[k], ny) : TER_VACIO;
      if (D.agua && hay[k]) {
        const w = D.agua(u, v);
        if (w === w) {
          if (!agua) agua = new Float32Array(P * P).fill(NaN);
          agua[a + b * P] = terCuantizar(M.y + w);
        }
      }
    }
  c.agua = agua;
  if (D.piezas) D.piezas(M, c, x0, z0);
  if (D.cosas) D.cosas(M, c, x0, z0);
}
// ¿hay isla en (u, v), con margen m hasta el borde?
function arteDentro(M, u, v, m = 0) {
  const A = M.def.altura;
  if (A(u, v) === null) return false;
  if (!m) return true;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    if (A(u + Math.cos(a) * m, v + Math.sin(a) * m) === null) return false;
  }
  return true;
}

/* ---------------- abrir y cerrar ---------------- */
function arteAbrir(M) {
  const n = M.lado / TER_CELDA,
    t0 = performance.now();
  M.abierta = true;
  M.T = terrenoNuevo(M.clave, M.x - M.lado / 2, M.z - M.lado / 2, {
    fuente: (T, c) => arteCelda(M, T, c),
    limites: [0, 0, n, n],
    lat: M.def.lat || 1 / 6, // (algo menos denso que el de los mundos: la isla se ve entera)
    hierba: M.def.hierba || 0.22
  });
  M.T.arte = M;
  entCargar(M.clave, {
    version: ENT_VERSION,
    entidades: MAPAS[M.clave].entidades().map(d => ({ ...d, guardar: false }))
  });
  M.msAbrir = Math.round((performance.now() - t0) * 10) / 10;
}
function arteCerrar(M) {
  entBorrarMapa(M.clave);
  if (M.T) terrenoQuitar(M.T);
  M.T = null;
  M.abierta = false;
  if (M.def.cerrar) M.def.cerrar(M);
}

/* ---------------- la dirección de arte de la zona ---------------- */
// la paleta de un mapa: sus colores (nombres de PAL_ARTE o índices de PAL) + los del personaje, 64 como mucho
function artePaleta(lista) {
  const L = [];
  for (const c of [...lista, ...ARTE_PAL_PERSONAJE]) {
    const h = typeof c === 'number' ? PAL[c] : PAL_ARTE[c];
    if (h === undefined) throw new Error(`Color desconocido en una paleta de arte: ${c}`);
    if (!L.includes(h)) L.push(h);
  }
  if (L.length > 64) console.warn(`Paleta de arte con ${L.length} colores: solo valen los 64 primeros.`);
  return L.slice(0, 64);
}
function arteAplicar(M) {
  const A = M.def.arte || {};
  if (!M.paleta && A.paleta) M.paleta = artePaleta(A.paleta);
  ARTE.antes = {
    pal: G.world ? G.world.pal : null,
    estilo: { ...ESTILO.pal },
    luz: { ...ESTILO.luz },
    bruma: { ...ESTILO.bruma }
  };
  if (M.paleta && G.world) G.world.pal = M.paleta;
  Object.assign(ESTILO.pal, A.estilo || {});
  Object.assign(ESTILO.luz, A.luz || {});
  Object.assign(ESTILO.bruma, A.bruma || {});
  SKY_ZONA = A.cielo || null;
  ZONA_VISTA.radio = A.radio || 0;
  ARTE.actual = M;
  if (M.def.llegada) {
    M.vista = { mezcla: 1, yaw: cam.yawT, pitch: cam.pitchT, zoom: cam.zoom };
  }
}
// Plano de presentación opcional. Se mezcla solo la cámara de dibujo, sin tocar los controles.
function arteLlegada(M, dt) {
  const v = M.vista,
    a = M.def.llegada;
  if (
    ADM.cam ||
    ED.on ||
    MAP.on ||
    cam.yawT !== v.yaw ||
    cam.pitchT !== v.pitch ||
    cam.zoom !== v.zoom ||
    Math.hypot(hero.vx, hero.vz) > 0.2
  )
    v.salir = true;
  if (v.salir) v.mezcla = Math.max(0, v.mezcla - dt * 1.25);
  if (!v.mezcla) {
    M.vista = null;
    return;
  }
  const k = smooth01(v.mezcla);
  RC.pitch = lerp(RC.pitch, a.pitch, k);
  RC.yaw = lerp(RC.yaw, Math.round(RC.yaw / TAU) * TAU, k);
  RC.dist = lerp(RC.dist, a.dist, k);
  RC.ty += a.alto * k;
  RC.tz -= a.avance * k;
}
function arteQuitar() {
  const B = ARTE.antes;
  if (B) {
    if (B.pal && G.world) G.world.pal = B.pal;
    Object.assign(ESTILO.pal, B.estilo);
    Object.assign(ESTILO.luz, B.luz);
    Object.assign(ESTILO.bruma, B.bruma);
  }
  SKY_ZONA = null;
  ZONA_VISTA.radio = 0;
  ARTE.actual = null;
  ARTE.antes = null;
}
// cada fotograma (nucleo/bucle.js): pone o quita la dirección de arte al cambiar de zona, y mueve lo del mapa
function artePaso(dt) {
  const m = MAPAS[ZONA.actual],
    M = (m && m.arte) || null;
  if (M !== ARTE.actual) {
    if (ARTE.actual) arteQuitar();
    if (M) arteAplicar(M);
  }
  if (M && M.abierta && M.def.paso) {
    M.t += dt;
    M.def.paso(M, dt);
  }
}

/* ---------------- ayudas para hacer los mapas ---------------- */
// ruido suave en coordenadas de la isla (fijo para la semilla del mapa)
const arteMancha = (M, u, v, escala, k) => tpMancha(u + 5000, v + 5000, escala, M.semilla * 131 + k);
// fbm: varias capas de ruido suave, de -0.5 a 0.5
function arteRuido(M, u, v, escala, k, capas = 3) {
  let s = 0,
    a = 1,
    t = 0,
    e = escala;
  for (let i = 0; i < capas; i++) {
    s += (arteMancha(M, u, v, e, k + i * 17) - 0.5) * a;
    t += a;
    a *= 0.5;
    e *= 0.5;
  }
  return s / t;
}
// el contorno de una isla redondeada: radio en cada dirección (r0 ± ruido), para altura() y para la panza
function arteContorno(M, r0, ruido = 0.18, k = 3) {
  return a =>
    r0 *
    (1 +
      ruido *
        (2 * (tpMancha(Math.cos(a) * 3 + 50, Math.sin(a) * 3 + 50, 1.1, M.semilla * 7 + k) - 0.5) +
          0.6 * (tpMancha(Math.cos(a) * 9 + 50, Math.sin(a) * 9 + 50, 1, M.semilla * 7 + k + 1) - 0.5)));
}

/* La panza de roca de una isla flotante: baja desde el borde estrechándose hasta una punta, con bultos, como la de tu
   isla. Prototipo crudo (los splats calculados aquí, con su luz): con el escultor saldrían cientos de miles. Se ve de
   lejos y por debajo. Con su contorno R(a), su alto (m hasta la punta), los colores de arriba abajo (capas: rampas
   de oscuro a claro) y lo que cuelga del borde (cuelga: { n, largo: [min, max], cols }). Sin choque. */
function arteProtoPanza(nombre, { R, alto, capas, cuelga = null, paso = 0.3, bulto = 1.2, puntas = 5 }) {
  proto(
    nombre,
    'roca',
    ({ azar }) => {
      const L = [],
        sol = norm([-0.35, 0.55, -0.5]),
        semilla = (azar() * 1e6) | 0,
        forma = t => Math.pow(Math.max(0, 1 - t), 0.72) * (1 - 0.05 * t),
        // un punto de la panza: a (ángulo) y t (0 arriba, 1 en la punta)
        punto = (a, t) => {
          const R0 = R(a),
            lado = R0 * a,
            b = (tpMancha(lado / 2.6, t * alto * 0.45, 1, semilla) - 0.5) * 2 * bulto,
            c = (tpMancha(lado / 0.9, t * alto * 1.2, 1, semilla + 1) - 0.5) * 0.35,
            r = Math.max(0, R0 * forma(t) + (b + c) * (0.35 + 0.65 * forma(t)) - (t < 0.04 ? 0 : 0.2));
          return [Math.cos(a) * r, -t * alto + b * 0.25, Math.sin(a) * r];
        },
        filas = Math.ceil(Math.hypot(alto, R(0)) / paso);
      for (let f = 0; f < filas; f++) {
        const t = (f + 0.5) / filas,
          rm = R(0) * forma(t),
          n = Math.max(6, Math.round((TAU * rm) / paso)),
          capa = capas[Math.min(capas.length - 1, Math.floor(Math.pow(t, 0.8) * capas.length))];
        for (let i = 0; i < n; i++) {
          const a = ((i + (f % 2) * 0.5) / n) * TAU,
            p = punto(a, t),
            pa = punto(a + 0.01, t),
            pt = punto(a, t + 0.004),
            u = [pa[0] - p[0], pa[1] - p[1], pa[2] - p[2]],
            v = [pt[0] - p[0], pt[1] - p[1], pt[2] - p[2]];
          let nr = norm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
          if (nr[0] * p[0] + nr[2] * p[2] < 0) nr = nr.map(x => -x);
          const l =
              0.22 +
              0.62 * Math.max(0, nr[0] * sol[0] + nr[1] * sol[1] + nr[2] * sol[2]) +
              0.12 * Math.max(0, -nr[1]) +
              (azar() - 0.5) * 0.18,
            col = capa[Math.max(0, Math.min(capa.length - 1, Math.floor(l * capa.length)))],
            s = paso * (0.62 + azar() * 0.2);
          L.push([p[0], p[1], p[2], s, s * 0.9, s, PACK_TODO[col], 1, 0]);
        }
      }
      // puntas que cuelgan por debajo
      for (let k = 0; k < puntas; k++) {
        const a = azar() * TAU,
          t0 = 0.55 + azar() * 0.3,
          p0 = punto(a, t0),
          largo = alto * (0.25 + azar() * 0.3),
          capa = capas[capas.length - 1];
        for (let y = 0; y < largo; y += paso * 0.8) {
          const g = y / largo,
            r = (1 - g) * (1.4 + azar() * 0.4),
            n = Math.max(3, Math.round((TAU * r) / paso));
          for (let i = 0; i < n; i++) {
            const b = (i / n) * TAU,
              l = 0.3 + 0.5 * Math.max(0, Math.cos(b - 2.3)) + (azar() - 0.5) * 0.2;
            L.push([
              p0[0] * 0.92 + Math.cos(b) * r,
              p0[1] - y,
              p0[2] * 0.92 + Math.sin(b) * r,
              paso * 0.7,
              paso * 0.7,
              paso * 0.7,
              PACK_TODO[capa[Math.max(0, Math.min(capa.length - 1, Math.floor(l * capa.length)))]],
              1,
              0
            ]);
          }
        }
      }
      // lo que cuelga del borde: hilos de puntos que bajan (hierba, musgo, raíces), con alguno largo
      if (cuelga)
        for (let i = 0; i < cuelga.n; i++) {
          const a = (i / cuelga.n) * TAU + azar() * 0.02,
            r = R(a) * (0.99 + azar() * 0.02),
            largo = cuelga.largo[0] + Math.pow(azar(), 2.2) * (cuelga.largo[1] - cuelga.largo[0]),
            seg = Math.max(2, Math.round(largo / 0.09)),
            col = cuelga.cols;
          for (let s = 0; s < seg; s++) {
            const g = s / seg,
              w = 0.04 * (1 - g * 0.5);
            L.push([
              Math.cos(a) * (r + 0.08 + g * 0.1),
              0.1 - g * largo,
              Math.sin(a) * (r + 0.08 + g * 0.1),
              w,
              w * 1.3,
              w,
              PACK_TODO[col[Math.min(col.length - 1, Math.floor(g * col.length + azar() * 0.8))]],
              1,
              0
            ]);
          }
        }
      return L;
    },
    { crudo: true, choque: false }
  );
}

// un marco que gira lo local (x radial, y arriba, z tangente) hacia el ángulo a (para S.box y demás con o.ax)
const arteEje = a => [
  [Math.cos(a), 0, Math.sin(a)],
  [0, 1, 0],
  [-Math.sin(a), 0, Math.cos(a)]
];

/* Nubes de verdad (cúmulos): un montón de bolas ([x, y, z, r]) rellenas de splats blandos y medio transparentes, más
   juntos hacia la superficie, con la luz del sol (más claro arriba y del lado del sol, gris azulado abajo). Lo que
   queda muy dentro de otra bola no se pone. rampa: de sombra a luz; paso: tamaño de los splats (m); den: splats por m²
   de superficie; alfa: opacidad; abajo: lo que se oscurece la base. */
function arteProtoCumulo(
  nombre,
  { bolas, rampa, paso = 0.9, den = 0.9, alfa = 0.5, sol = [-0.45, 0.7, 0.35], abajo = 0.45 }
) {
  proto(
    nombre,
    'decoración',
    ({ azar }) => {
      const L = [],
        S = norm(sol),
        B = typeof bolas === 'function' ? bolas(azar) : bolas;
      let y0 = Infinity,
        y1 = -Infinity;
      for (const [, y, , r] of B) {
        y0 = Math.min(y0, y - r);
        y1 = Math.max(y1, y + r);
      }
      for (let j = 0; j < B.length; j++) {
        const [bx, by, bz, br] = B[j],
          n = Math.ceil(4 * Math.PI * br * br * den);
        for (let i = 0; i < n; i++) {
          const yy = azar() * 2 - 1,
            q = Math.sqrt(1 - yy * yy),
            a = azar() * TAU,
            nx = q * Math.cos(a),
            nz = q * Math.sin(a),
            d = br * (1 - Math.pow(azar(), 3) * 0.35),
            x = bx + nx * d,
            y = by + yy * d * 0.9,
            z = bz + nz * d;
          // (lo que queda muy dentro de otra bola no se ve)
          if (B.some((o, k) => k !== j && Math.hypot(x - o[0], y - o[1], z - o[2]) < o[3] * 0.8)) continue;
          const alto = (y - y0) / Math.max(1, y1 - y0),
            l = clamp(
              0.38 + 0.42 * (nx * S[0] + yy * S[1] + nz * S[2]) + (alto - 0.4) * abajo + (azar() - 0.5) * 0.14,
              0,
              0.999
            ),
            s = paso * (0.7 + azar() * 0.5);
          L.push([x, y, z, s, s * 0.8, s, PACK_TODO[rampa[Math.floor(l * rampa.length)]], alfa, 0]);
        }
      }
      return L;
    },
    { crudo: true, choque: false }
  );
}
// bolas para un cúmulo: una base ancha y torres que suben (ancho, alto en m; centrado, la base en y = 0)
function arteBolasCumulo(ancho, alto, { torres = 4, base = 7 } = {}) {
  return azar => {
    const B = [];
    for (let k = 0; k < base; k++) {
      const t = k / (base - 1) - 0.5,
        r = ancho * (0.11 + azar() * 0.06);
      B.push([t * ancho * 0.85, r * 0.55, (azar() - 0.5) * ancho * 0.25, r]);
    }
    for (let k = 0; k < torres; k++) {
      const t = (azar() - 0.5) * 0.6,
        h = alto * (0.4 + azar() * 0.6);
      for (let y = 0; y < h; y += ancho * 0.07) {
        const f = y / h,
          r = ancho * (0.13 + azar() * 0.05) * (1 - f * 0.45);
        B.push([t * ancho + (azar() - 0.5) * ancho * 0.08, y + r * 0.6, (azar() - 0.5) * ancho * 0.18, r]);
      }
    }
    return B;
  };
}
// estrellas en una cúpula alrededor del mapa (crudo; se encienden de noche desde el paso del mapa): cols = colores
function arteProtoEstrellas(nombre, cols, { n = 300, R = 110 } = {}) {
  proto(
    nombre,
    'decoración',
    ({ azar }) => {
      const L = [];
      for (let k = 0; k < n; k++) {
        const a = azar() * TAU,
          e = 0.2 + azar() * 1.2,
          x = Math.cos(a) * Math.cos(e) * R,
          y = Math.sin(e) * R * 0.8,
          z = Math.sin(a) * Math.cos(e) * R,
          s = 0.12 + azar() * 0.2,
          c = PACK_TODO[cols[Math.floor(Math.pow(azar(), 3) * cols.length)]];
        L.push([x, y, z, s, s, s, c, 1, 32]);
        if (azar() < 0.1) {
          L.push([x, y, z, s * 5, s * 0.6, s * 0.6, c, 0.9, 32]);
          L.push([x, y, z, s * 0.6, s * 5, s * 0.6, c, 0.9, 32]);
        }
      }
      return L;
    },
    { crudo: true, choque: false }
  );
}
