/* ---- editor: modo editor, cámara libre, elegir, mover, girar, escalar, copiar y borrar entidades ----
   /editor o F2. El personaje se queda quieto, el ratón queda libre y la cámara orbita un punto (ED.foco):
   clic derecho y arrastrar = orbitar (y, con él pulsado, WASD/QE = volar), rueda = acercar, clic central o Shift + clic
   derecho = desplazar, F = centrar en lo seleccionado. Clic = elegir lo que hay bajo el ratón (un rayo contra la caja
   de cada entidad; también las piezas de los mobs).
   Herramientas (barra de arriba a la izquierda): mover (flechas por eje y marco por el suelo), girar (tres anillos:
   rojo X, verde Y, azul Z; el giro es Ry·Rx·Rz, ver entRot) y escalar
   (ejes con un cubo en la punta, por eje; el cubo del centro, todo). G, R y S hacen lo mismo sin el gizmo, siguiendo
   al ratón como en Blender (X/Y/Z: ese eje; clic o Intro: vale; Esc o clic derecho: cancela). Ctrl = imán.
   Ctrl+C / Ctrl+V copian y pegan bajo el ratón, Supr borra, Ctrl+Z deshace y Ctrl+Shift+Z rehace.
   El aspecto es «pixel 3D»: los gizmos, las esquinas de la selección y la rejilla son prototipos hechos de vóxeles
   (splats cúbicos que brillan solos) colocados como entidades que no se guardan; se dibujan cada fotograma a un tamaño
   fijo en pantalla. La biblioteca y el panel de propiedades están en editor-paneles.js. */
const ED = {
  on: false,
  foco: [0, 0, 0],
  yaw: 0,
  pitch: 0.75,
  dist: 9,
  sel: null, // id de la entidad seleccionada (de un mob: la de su cuerpo)
  modo: 'mover', // la herramienta: 'mover', 'girar' o 'escalar'
  eje: null, // el asa del gizmo bajo el ratón: x, y, z, c (mover), rx, ry, rz (girar), ex, ey, ez, ec (escalar) o null
  arr: null, // cambiando algo con el ratón (arrastrando un asa o con G/R/S): ver edOpEmpezar
  orb: null, // orbitando o desplazando con el ratón: { x, y, mover }
  raton: [0, 0],
  cam: null, // la cámara de este fotograma (ojo, ejes, campo de visión) para el rayo y para proyectar
  piezas: null, // las entidades de los gizmos
  multi: new Set(), // las demás elegidas con Shift+clic (sel es la principal: la del gizmo y el panel)
  copia: null, // lo copiado con Ctrl+C
  deshacer: [],
  rehacer: []
};
const ED_VOX = 0.035; // lado de un vóxel de los gizmos (a escala 1)

/* ---------------- los gizmos: prototipos de vóxeles ---------------- */
// un vóxel: un splat casi cúbico, opaco y que brilla solo (tipo 32)
const edVox = (x, y, z, c, s = ED_VOX) => [x, y, z, s * 0.55, s * 0.55, s * 0.55, PACK[c], 2.6, 32];
// una flecha a lo largo de +x (largo 1) con la punta en escalera; d reordena los ejes para y y z
function edFlecha(c, d) {
  const L = [],
    v = ED_VOX,
    p = (a, b, e) => L.push(edVox(...d(a, b, e), c));
  for (let a = v * 3; a < 0.95; a += v) p(a, 0, 0);
  // punta: capas cuadradas que se estrechan (3×3, 3×3, 1×1…), como una pirámide de vóxeles
  [1, 1, 1, 0, 0].forEach((m, k) => {
    for (let b = -m; b <= m; b++) for (let e = -m; e <= m; e++) p(0.95 + k * v, b * v, e * v);
  });
  return L;
}
const ED_EJES = {
  x: [28, (a, b, e) => [a, b, e]],
  y: [33, (a, b, e) => [b, a, e]],
  z: [25, (a, b, e) => [b, e, a]]
};
for (const k in ED_EJES) proto(`ed_eje_${k}`, 'editor', () => edFlecha(...ED_EJES[k]), { crudo: true, choque: false });
// el asa del centro: un marco cuadrado plano (en el suelo) para moverlo por x y z a la vez
proto(
  'ed_centro',
  'editor',
  () => {
    const L = [],
      n = 5;
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++)
        if (Math.abs(i) === n || Math.abs(j) === n) L.push(edVox(i * ED_VOX, 0, j * ED_VOX, 50));
    return L;
  },
  { crudo: true, choque: false }
);
// una esquina de la selección: tres brazos cortos en +x, +y y +z (se refleja con la escala para cada esquina)
proto(
  'ed_esquina',
  'editor',
  () => {
    const L = [];
    for (let k = 0; k < 6; k++) {
      L.push(edVox(k * ED_VOX, 0, 0, 38));
      if (k) L.push(edVox(0, k * ED_VOX, 0, 38), edVox(0, 0, k * ED_VOX, 38));
    }
    return L;
  },
  { crudo: true, choque: false }
);
// girar: un anillo plano de vóxeles (radio 0,9) en el plano xz, a rayas, uno por eje con su color; los de x y z se
// ponen de canto al dibujarlos (edDibujarPiezas)
for (const k in ED_EJES)
  proto(
    `ed_anillo_${k}`,
    'editor',
    () => {
      const L = [],
        n = Math.round((TAU * 0.9) / ED_VOX);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        L.push(edVox(Math.sin(a) * 0.9, 0, Math.cos(a) * 0.9, i % 10 < 7 ? ED_EJES[k][0] : 50));
      }
      return L;
    },
    { crudo: true, choque: false }
  );
// escalar: una línea con un cubo de 3×3×3 en la punta, y un cubo solo para el centro
function edCubo(L, x, y, z, c) {
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++)
      for (let k = -1; k <= 1; k++) L.push(edVox(x + i * ED_VOX, y + j * ED_VOX, z + k * ED_VOX, c));
}
for (const k in ED_EJES)
  proto(
    `ed_esc_${k}`,
    'editor',
    () => {
      const [c, d] = ED_EJES[k],
        L = [];
      for (let a = ED_VOX * 3; a < 0.9; a += ED_VOX) L.push(edVox(...d(a, 0, 0), c));
      edCubo(L, ...d(0.95, 0, 0), c);
      return L;
    },
    { crudo: true, choque: false }
  );
proto(
  'ed_esc_c',
  'editor',
  () => {
    const L = [];
    edCubo(L, 0, 0, 0, 50);
    return L;
  },
  { crudo: true, choque: false }
);
// la rejilla del suelo: puntos cada 0,5 que se desvanecen hacia fuera (radio 6)
proto(
  'ed_rejilla',
  'editor',
  () => {
    const L = [];
    for (let x = -6; x <= 6; x += 0.5)
      for (let z = -6; z <= 6; z += 0.5) {
        const d = Math.hypot(x, z);
        if (d > 6) continue;
        const fuerte = x % 2 === 0 && z % 2 === 0;
        L.push([x, 0.004, z, 0.018, 0.004, 0.018, PACK[fuerte ? 58 : 61], (fuerte ? 1 : 0.6) * (1 - d / 6.3)]);
      }
    return L;
  },
  { crudo: true, choque: false }
);
PROTO_CATS.push('editor');

/* ---------------- entrar y salir ---------------- */
function edAbrir() {
  if (ED.on) return;
  ED.on = true;
  keys.clear();
  jumpHeld = false;
  ATK.lDown = ATK.rDown = false;
  if (document.pointerLockElement) document.exitPointerLock();
  ED.foco = [hero.x, hero.y + 0.3, hero.z];
  ED.yaw = cam.yaw;
  ED.pitch = clamp(cam.pitch, 0.2, 1.3);
  ED.dist = clamp(cam.dist, 3, 30);
  terMarcas(true); // (las luces, los sonidos y los focos de las celdas cargadas: una marca que se puede elegir)
  edHud(true);
}
function edCerrar() {
  if (!ED.on) return;
  if (ED.arr) edOpCancelar();
  if (ED.ter.trazo) terEdRaton('soltar');
  edSeleccionar(null);
  edPiezasQuitar();
  terMarcas(false);
  edCapasVer(false);
  ED.on = false;
  ED.arr = ED.orb = null;
  ED.eje = null;
  edHud(false);
}
// la cámara del editor (sustituye a la del juego en bucle.js)
const edCamara = () => ({
  yaw: ED.yaw,
  pitch: ED.pitch,
  dist: ED.dist,
  tx: ED.foco[0],
  ty: ED.foco[1],
  tz: ED.foco[2]
});

/* ---------------- la cámara del último fotograma: rayo y proyección ---------------- */
function edCamaraLeer(frame) {
  const L = globalThis[Symbol.for('ink-studio.camera-lens')];
  if (!L || !G.world) return;
  try {
    const s = L.frame(G.world, frame, AW, AH);
    ED.cam = { eye: s.pose.eye, right: s.pose.right, up: s.pose.up, back: s.pose.back, tan: s.tangent, asp: AW / AH };
  } catch (e) {}
}
// el rayo que sale de un punto de la pantalla (en píxeles del lienzo en la página)
function edRayo(mx, my) {
  const C = ED.cam,
    r = canvas.getBoundingClientRect();
  if (!C) return null;
  const sx = ((mx - r.left) / r.width) * 2 - 1,
    sy = 1 - ((my - r.top) / r.height) * 2,
    d = [0, 1, 2].map(i => -C.back[i] + C.right[i] * sx * C.tan * C.asp + C.up[i] * sy * C.tan);
  return { o: C.eye, d: norm(d) };
}
// un punto del mundo en la pantalla (píxeles de la página), o null si queda detrás
function edPantalla(p) {
  const C = ED.cam,
    r = canvas.getBoundingClientRect();
  if (!C) return null;
  const v = [p[0] - C.eye[0], p[1] - C.eye[1], p[2] - C.eye[2]],
    z = -(v[0] * C.back[0] + v[1] * C.back[1] + v[2] * C.back[2]);
  if (z < 0.05) return null;
  const sx = (v[0] * C.right[0] + v[1] * C.right[1] + v[2] * C.right[2]) / (z * C.tan * C.asp),
    sy = (v[0] * C.up[0] + v[1] * C.up[1] + v[2] * C.up[2]) / (z * C.tan);
  return [r.left + (sx * 0.5 + 0.5) * r.width, r.top + (0.5 - sy * 0.5) * r.height];
}

/* ---------------- elegir con el rayo ---------------- */
// se pueden elegir las entidades del mundo y las piezas de los mobs (no la sombra ni los gizmos)
const edEditable = e =>
  e &&
  (e.visible || e.cosa) &&
  !e.noElegir &&
  (e.guardar || e.mob || e.cosa) &&
  !(e.mob && e.mob.foco) && // (los de un foco vienen y van: se edita el foco)
  PROTOS[e.proto].cat !== 'pincel'; // (lo pintado, con el pincel)
// la caja de una entidad en su espacio (la del prototipo), algo holgada
function edCaja(e) {
  const { min, max } = protoDatos(e.proto).caja,
    h = 0.04;
  return [min.map(v => v - h), max.map(v => v + h)];
}
// la entidad más cercana que toca el rayo, o null
function edElegir(ray) {
  let mejor = null,
    tMejor = Infinity;
  for (const e of ENTS.values()) {
    if (!edEditable(e)) continue;
    // al espacio de la entidad: con la inversa de su matriz (giro, escala…)
    const I = edInversa(entMatriz(e));
    if (!I) continue;
    const o = edPorMat(I, [ray.o[0] - e.pos[0], ray.o[1] - e.pos[1], ray.o[2] - e.pos[2]]),
      d = edPorMat(I, ray.d),
      [lo, hi] = edCaja(e);
    let t0 = -Infinity,
      t1 = Infinity;
    for (let a = 0; a < 3; a++) {
      if (Math.abs(d[a]) < 1e-9) {
        if (o[a] < lo[a] || o[a] > hi[a]) t0 = Infinity;
        continue;
      }
      let u = (lo[a] - o[a]) / d[a],
        w = (hi[a] - o[a]) / d[a];
      if (u > w) [u, w] = [w, u];
      t0 = Math.max(t0, u);
      t1 = Math.min(t1, w);
    }
    if (t0 <= t1 && t1 > 0 && Math.max(t0, 0) < tMejor) {
      tMejor = Math.max(t0, 0);
      mejor = e;
    }
  }
  return mejor;
}

/* ---------------- selección ---------------- */
// el centro de la caja de una entidad en el mundo (donde va el gizmo)
function edCentro(e) {
  const [lo, hi] = edCaja(e);
  return edAlMundo(e, [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]);
}
function edAlMundo(e, p) {
  const q = edPorMat(entMatriz(e), p);
  return [e.pos[0] + q[0], e.pos[1] + q[1], e.pos[2] + q[2]];
}
// matrices 3×3 por filas
const edPorMat = (M, v) => [
  M[0] * v[0] + M[1] * v[1] + M[2] * v[2],
  M[3] * v[0] + M[4] * v[1] + M[5] * v[2],
  M[6] * v[0] + M[7] * v[1] + M[8] * v[2]
];
function edInversa(M) {
  const [a, b, c, d, e, f, g, h, i] = M,
    A = e * i - f * h,
    B = f * g - d * i,
    C = d * h - e * g,
    det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-12) return null;
  const k = 1 / det;
  return [
    A * k,
    (c * h - b * i) * k,
    (b * f - c * e) * k,
    B * k,
    (a * i - c * g) * k,
    (c * d - a * f) * k,
    C * k,
    (b * g - a * h) * k,
    (a * e - b * d) * k
  ];
}
// resaltar (o no) una elegida: con la capa «seleccionada» (no se guarda: es solo lo que se ve); un mob, quieto
function edResaltar(e, on) {
  if (!e) return;
  if (on) e.capaVer = 1;
  else delete e.capaVer;
  entEstampar(e);
  if (e.mob) e.mob.congelado = on;
}
// elegir una (o ninguna); sin mantener, las demás elegidas se sueltan
function edSeleccionar(id, mantener = false) {
  if (!mantener) edMultiLimpiar();
  if (ED.sel !== id) edResaltar(ENTS.get(ED.sel), ED.multi.has(ED.sel));
  ED.sel = id;
  ED.multi.delete(id);
  edResaltar(ENTS.get(id), true);
  edHudInfo();
}
function edMultiLimpiar() {
  for (const id of ED.multi) edResaltar(ENTS.get(id), false);
  ED.multi.clear();
}
// Shift+clic: añadir o quitar de lo elegido (la que se añade pasa a ser la principal)
function edMultiCambiar(id) {
  if (!id) return;
  if (id === ED.sel) {
    edResaltar(ENTS.get(id), false);
    const otra = ED.multi.values().next().value ?? null;
    ED.sel = null;
    if (otra) ED.multi.delete(otra);
    ED.sel = otra;
    return edHudInfo();
  }
  if (ED.multi.has(id)) {
    ED.multi.delete(id);
    edResaltar(ENTS.get(id), false);
    return edHudInfo();
  }
  if (ED.sel) ED.multi.add(ED.sel);
  ED.sel = id;
  edResaltar(ENTS.get(id), true);
  edHudInfo();
}
// todas las elegidas (la principal la primera)
const edElegidas = () => [ED.sel, ...ED.multi].map(id => ENTS.get(id)).filter(Boolean);

/* ---------------- las piezas del gizmo (entidades que no se guardan) ---------------- */
const ED_PIEZAS = { x: 'ed_eje_x', y: 'ed_eje_y', z: 'ed_eje_z', c: 'ed_centro' };
for (const k of ['x', 'y', 'z', 'c']) ED_PIEZAS['e' + k] = `ed_esc_${k}`;
for (const k of ['x', 'y', 'z']) ED_PIEZAS['r' + k] = `ed_anillo_${k}`;
// qué asas tiene cada herramienta (un mob solo se mueve)
const ED_ASAS = { mover: ['x', 'y', 'z', 'c'], girar: ['rx', 'ry', 'rz'], escalar: ['ex', 'ey', 'ez', 'ec'] };
const edModo = e => (e && e.mob ? 'mover' : ED.modo);
function edPiezas() {
  const ok = ED.piezas && Object.values(ED.piezas).every(e => ENTS.has(e.id));
  if (ok) return ED.piezas;
  edPiezasQuitar();
  const crea = proto => entCrear({ proto, pos: [hero.x, -500, hero.z], guardar: false, choca: false, visible: false });
  ED.piezas = { rejilla: crea('ed_rejilla') };
  for (const k in ED_PIEZAS) ED.piezas[k] = crea(ED_PIEZAS[k]);
  for (let i = 0; i < 8; i++) ED.piezas['q' + i] = crea('ed_esquina');
  ED.piezas.pincel = crea('ed_pincel');
  for (let i = 0; i < TER_ED_ANILLO; i++) ED.piezas['t' + i] = crea('ed_punto');
  return ED.piezas;
}
function edPiezasQuitar() {
  if (ED.piezas) for (const e of Object.values(ED.piezas)) entBorrar(e.id, false);
  ED.piezas = null;
}
// tamaño en el mundo para que algo mida lo mismo en pantalla esté donde esté
function edTamPantalla(p, k = 0.09) {
  const C = ED.cam;
  if (!C) return 1;
  return Math.max(0.05, Math.hypot(p[0] - C.eye[0], p[1] - C.eye[1], p[2] - C.eye[2]) * k);
}
// «siempre delante»: lo mismo visto desde la cámara, pero acercado a ella (y encogido en proporción): en pantalla se ve
// igual y queda por delante de todo lo demás (los splats se pintan de atrás adelante). Devuelve [posición, escala]
function edDelante(p, s) {
  const C = ED.cam;
  if (!C) return [p, s];
  const v = [p[0] - C.eye[0], p[1] - C.eye[1], p[2] - C.eye[2]],
    d = Math.hypot(...v),
    D = Math.max(0.4, 0.15 * ED.dist) + 0.5, // justo pasado el plano cercano de la cámara
    k = Math.min(1, D / (d || 1));
  return [[C.eye[0] + v[0] * k, C.eye[1] + v[1] * k, C.eye[2] + v[2] * k], s * k];
}
function edDibujarPiezas() {
  const P = edPiezas(),
    pon = (e, vis, pos, giro = 0, eje = null, escala = 1, capa = 0, gx = 0, gz = 0) => {
      if (!vis) {
        if (e.visible) {
          e.visible = false;
          entEstampar(e);
        }
        return;
      }
      e.visible = true;
      e.escala = escala;
      e.capa = capa;
      e.giroX = gx;
      e.giroZ = gz;
      entPose(e, pos, giro, eje);
    };
  // rejilla: bajo el foco, encajada a 1 m
  const gy = groundAt(ED.foco[0], ED.foco[2], ED.foco[1] + 2) ?? ED.foco[1];
  pon(P.rejilla, true, [Math.round(ED.foco[0]), gy, Math.round(ED.foco[2])]);
  // el círculo del pincel, en el suelo bajo el ratón
  const pp = ED.modo === 'pincel' && !ED.orb && ED.pincel.pos;
  pon(P.pincel, !!pp, pp || ED.foco, 0, null, ED.pincel.r, ED.pincel.borrar || ED.pincel.trazo?.borrar ? 2 : 0);
  terEdDibujar(P, pon);
  const e = ENTS.get(ED.sel);
  if (!e) {
    for (const k in ED_PIEZAS) pon(P[k], false);
    for (let i = 0; i < 8; i++) pon(P['q' + i], false);
    return;
  }
  const c = edCentro(e),
    [cd, td] = edDelante(c, edTamPantalla(c)),
    asas = ED_ASAS[edModo(e)],
    activa = ED.arr ? ED.arr.asa || (ED.arr.tipo === 'girar' ? 'r' + ED.arr.eje : null) : ED.eje;
  // las asas de escalar van giradas con la entidad (escalan en sus ejes); las de mover, en los del mundo; los anillos,
  // cada uno en el marco de su ángulo (y: el suelo; x: tras el giro en y; z: tras el giro en y y en x)
  const gx = e.giroX || 0,
    gz = e.giroZ || 0,
    ROT = { rx: [e.giro, 0, -Math.PI / 2], ry: [0, 0, 0], rz: [e.giro, gx + Math.PI / 2, 0] };
  for (const k in ED_PIEZAS) {
    const r = ROT[k] || (k[0] === 'e' ? [e.giro, gx, gz] : [0, 0, 0]);
    pon(P[k], asas.includes(k), cd, r[0], null, td, activa === k ? 2 : 0, r[1], r[2]);
  }
  // las 8 esquinas de la caja, con los brazos hacia dentro
  const [lo, hi] = edCaja(e);
  for (let i = 0; i < 8; i++) {
    const s = [i & 1, (i >> 1) & 1, (i >> 2) & 1],
      q = edAlMundo(
        e,
        s.map((b, a) => (b ? hi[a] : lo[a]))
      ),
      [p, tq] = edDelante(q, edTamPantalla(q, 0.05));
    pon(
      P['q' + i],
      true,
      p,
      e.giro,
      s.map(b => (b ? -1 : 1)),
      tq,
      0,
      gx,
      gz
    );
  }
}
// los ejes de una entidad en el mundo (girados con ella)
const edEjeLocal = (e, k) => {
  const R = entRot(e),
    a = ['x', 'y', 'z'].indexOf(k);
  return [R[a], R[3 + a], R[6 + a]];
};
// un anillo de girar: su eje n y la base (u, v) de su plano en el mundo; girar en + lleva u hacia v (como entRot)
function edAnillo(e, k) {
  const F = k === 'y' ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : entRot({ giro: e.giro, giroX: k === 'z' ? e.giroX || 0 : 0 }),
    col = i => [F[i], F[3 + i], F[6 + i]];
  if (k === 'y') return { n: col(1), u: col(2), v: col(0) };
  if (k === 'x') return { n: col(0), u: col(1), v: col(2) };
  return { n: col(2), u: col(0), v: col(1) };
}
const ED_GIRO = { x: 'giroX', y: 'giro', z: 'giroZ' };
const edVec = k => (k === 'x' ? [1, 0, 0] : k === 'y' ? [0, 1, 0] : [0, 0, 1]);
const edMas = (c, a, t) => [c[0] + a[0] * t, c[1] + a[1] * t, c[2] + a[2] * t];
// el asa del gizmo bajo el ratón (mirando en pantalla), o null
function edAsa(mx, my) {
  const e = ENTS.get(ED.sel);
  if (!e || !ED.cam) return null;
  const c = edCentro(e),
    t = edTamPantalla(c),
    pc = edPantalla(c),
    modo = edModo(e);
  if (!pc) return null;
  let mejor = null,
    dMejor = 9;
  const tramo = (k, p1, p2) => {
    if (!p1 || !p2) return;
    const d = edDistSeg(mx, my, p1, p2);
    if (d < dMejor) [mejor, dMejor] = [k, d];
  };
  if (modo === 'girar') {
    for (const k of ['x', 'y', 'z']) {
      const { u, v } = edAnillo(e, k);
      let a = null;
      for (let n = 0; n <= 48; n++) {
        const w = (n / 48) * TAU,
          b = edPantalla(edMas(edMas(c, u, Math.cos(w) * t * 0.9), v, Math.sin(w) * t * 0.9));
        if (n) tramo('r' + k, a, b);
        a = b;
      }
    }
    return mejor;
  }
  for (const k of ['x', 'y', 'z']) {
    const a = modo === 'escalar' ? edEjeLocal(e, k) : edVec(k);
    tramo(modo === 'escalar' ? 'e' + k : k, edPantalla(edMas(c, a, t * 0.25)), edPantalla(edMas(c, a, t * 1.15)));
  }
  if (Math.hypot(mx - pc[0], my - pc[1]) < 11) return modo === 'escalar' ? 'ec' : 'c';
  return mejor;
}
function edDistSeg(x, y, a, b) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    l = dx * dx + dy * dy,
    u = l ? clamp(((x - a[0]) * dx + (y - a[1]) * dy) / l, 0, 1) : 0;
  return Math.hypot(x - a[0] - u * dx, y - a[1] - u * dy);
}

/* ---------------- mover, girar y escalar (con el gizmo o con G/R/S) ---------------- */
// dónde corta el rayo la recta del eje (devuelve cuánto se ha avanzado por el eje desde p)
function edEnEje(ray, p, a) {
  const w = [p[0] - ray.o[0], p[1] - ray.o[1], p[2] - ray.o[2]],
    b = a[0] * ray.d[0] + a[1] * ray.d[1] + a[2] * ray.d[2],
    den = 1 - b * b;
  if (den < 1e-4) return null;
  const dw = ray.d[0] * w[0] + ray.d[1] * w[1] + ray.d[2] * w[2],
    aw = a[0] * w[0] + a[1] * w[1] + a[2] * w[2];
  return (b * dw - aw) / den;
}
// dónde corta el rayo el plano horizontal y = h
function edEnSuelo(ray, h) {
  if (Math.abs(ray.d[1]) < 1e-5) return null;
  const t = (h - ray.o[1]) / ray.d[1];
  return t > 0 ? [ray.o[0] + ray.d[0] * t, h, ray.o[2] + ray.d[2] * t] : null;
}
// el suelo bajo el ratón (lo más alto: el terreno o lo que haya encima), o null
function edSueloRaton(mx, my) {
  const ray = edRayo(mx, my),
    gy = groundAt(ED.foco[0], ED.foco[2], ED.foco[1] + 2) ?? ED.foco[1],
    q = ray && edEnSuelo(ray, gy);
  if (!q) return null;
  return [q[0], groundAt(q[0], q[2], q[1] + 3) ?? gy, q[2]];
}
// lo que el editor puede cambiar de una entidad (de un mob, solo dónde está)
const edEstado = e =>
  e.mob
    ? { pos: [...e.pos] }
    : {
        proto: e.proto, // (la variante)
        pos: [...e.pos],
        giro: e.giro,
        giroX: e.giroX || 0,
        giroZ: e.giroZ || 0,
        escala: e.escala,
        eje: e.eje ? [...e.eje] : null,
        capa: e.capa,
        visible: e.visible
      };
// ponerle un estado a una entidad (o mover el mob al que pertenece)
function edPoner(e, est) {
  if (!e.mob) return entCambiar(e.id, est);
  const m = e.mob,
    d = [0, 1, 2].map(i => est.pos[i] - e.pos[i]); // (la pieza puede no estar en el centro del mob)
  mobMover(m, [m.pos[0] + d[0], m.pos[1] + d[1], m.pos[2] + d[2]]);
  e.pos = [...est.pos];
}
const edIman = v => Math.round(v * 4) / 4;
// girar: el ángulo del ratón alrededor del centro en pantalla, y hacia qué lado gira el anillo visto desde aquí
const edAnguloPantalla = A => Math.atan2(ED.raton[1] - A.p0[1], ED.raton[0] - A.p0[0]);
function edGiroEmpezar(A, e, k) {
  const { u, v } = edAnillo(e, k),
    a = edPantalla(edMas(A.c0, u, 1)),
    b = edPantalla(edMas(edMas(A.c0, u, Math.cos(0.2)), v, Math.sin(0.2)));
  if (!A.p0 || !a || !b) return false;
  const da = Math.atan2(b[1] - A.p0[1], b[0] - A.p0[0]) - Math.atan2(a[1] - A.p0[1], a[0] - A.p0[0]);
  A.eje = k;
  A.signo = Math.sin(da) >= 0 ? 1 : -1;
  A.a0 = edAnguloPantalla(A);
  return true;
}
// empezar a cambiar la entidad elegida. tipo: 'mover', 'girar' o 'escalar'; asa: la del gizmo (o null con G/R/S);
// modal: con G/R/S (sigue al ratón sin botón pulsado hasta clic o Intro)
function edOpEmpezar(tipo, asa, modal = false) {
  const e = ENTS.get(ED.sel),
    ray = edRayo(...ED.raton);
  if (!e || !ray || ED.arr) return false;
  if (e.mob && tipo !== 'mover') return (edAviso('Un mob solo se puede mover.'), false);
  const c = edCentro(e),
    A = { tipo, asa, eje: null, id: e.id, antes: edEstado(e), c0: c, modal, p0: edPantalla(c) };
  // las demás elegidas se mueven con ella (y giran alrededor de ella; escalan cada una en su sitio)
  A.otros = [...ED.multi].filter(id => ENTS.has(id)).map(id => ({ id, antes: edEstado(ENTS.get(id)) }));
  if (tipo === 'mover') {
    A.eje = asa && asa !== 'c' ? asa : null;
    A.t0 = A.eje ? edEnEje(ray, c, edVec(A.eje)) : edEnSuelo(ray, c[1]);
    if (A.t0 === null) return false;
  } else if (tipo === 'girar') {
    if (!edGiroEmpezar(A, e, asa ? asa[1] : 'y')) return false;
  } else {
    A.eje = asa && asa !== 'ec' ? asa[1] : null;
    if (A.eje) {
      A.t0 = edEnEje(ray, c, edEjeLocal(e, A.eje));
      if (A.t0 === null || Math.abs(A.t0) < 1e-3) return false;
    } else if (A.p0) A.d0 = Math.max(20, Math.hypot(ED.raton[0] - A.p0[0], ED.raton[1] - A.p0[1]));
    else return false;
  }
  ED.arr = A;
  return true;
}
function edOpMover(iman) {
  const A = ED.arr,
    e = ENTS.get(A.id),
    ray = edRayo(...ED.raton);
  if (!e) return (ED.arr = null);
  if (!ray) return;
  const est = { ...A.antes, pos: [...A.antes.pos] };
  if (A.tipo === 'mover') {
    const p = est.pos;
    if (!A.eje) {
      const q = edEnSuelo(ray, A.c0[1]);
      if (!q) return;
      p[0] += q[0] - A.t0[0];
      p[2] += q[2] - A.t0[2];
      if (iman) [p[0], p[2]] = [edIman(p[0]), edIman(p[2])];
    } else {
      const t = edEnEje(ray, A.c0, edVec(A.eje));
      if (t === null) return;
      const a = ['x', 'y', 'z'].indexOf(A.eje);
      p[a] += t - A.t0;
      if (iman) p[a] = edIman(p[a]);
    }
  } else if (A.tipo === 'girar') {
    const campo = ED_GIRO[A.eje];
    let g = A.antes[campo] + A.signo * (edAnguloPantalla(A) - A.a0);
    if (iman) g = Math.round(g / (Math.PI / 12)) * (Math.PI / 12); // imán: de 15 en 15 grados
    est[campo] = ((g % TAU) + TAU) % TAU;
  } else if (A.eje) {
    const t = edEnEje(ray, A.c0, edEjeLocal(e, A.eje));
    if (t === null) return;
    const a = ['x', 'y', 'z'].indexOf(A.eje),
      q = [...(A.antes.eje || UNO3)];
    q[a] = clamp(q[a] * (t / A.t0), 0.05, 20);
    if (iman) q[a] = Math.max(0.1, Math.round(q[a] * 10) / 10);
    est.eje = q;
  } else {
    const d = Math.hypot(ED.raton[0] - A.p0[0], ED.raton[1] - A.p0[1]);
    let k = clamp(A.antes.escala * (d / A.d0), 0.05, 20);
    if (iman) k = Math.max(0.1, Math.round(k * 10) / 10);
    est.escala = k;
  }
  edPoner(e, est);
  if (A.otros.length) edOpOtros(A, est);
  edHudInfo();
}
// lo mismo para las demás elegidas
function edOpOtros(A, est) {
  const dp = [0, 1, 2].map(a => est.pos[a] - A.antes.pos[a]),
    campo = A.tipo === 'girar' && ED_GIRO[A.eje],
    R = campo === 'giro' ? entRot({ giro: est.giro - A.antes.giro }) : null,
    f = A.tipo === 'escalar' && !A.eje ? est.escala / A.antes.escala : 1;
  for (const o of A.otros) {
    const e = ENTS.get(o.id);
    if (!e) continue;
    const b = o.antes,
      n = { ...b, pos: b.pos.map((v, a) => v + dp[a]) };
    if (R) {
      // girar en y: también su sitio, alrededor de la principal
      const v = [b.pos[0] - A.c0[0], b.pos[1] - A.c0[1], b.pos[2] - A.c0[2]];
      n.pos = [0, 1, 2].map(a => A.c0[a] + R[a * 3] * v[0] + R[a * 3 + 1] * v[1] + R[a * 3 + 2] * v[2]);
    }
    if (!e.mob) {
      if (campo) n[campo] = (((b[campo] + est[campo] - A.antes[campo]) % TAU) + TAU) % TAU;
      if (f !== 1) n.escala = clamp(b.escala * f, 0.05, 20);
      if (A.tipo === 'escalar' && A.eje) {
        const a = ['x', 'y', 'z'].indexOf(A.eje),
          q = [...(b.eje || UNO3)];
        q[a] = clamp(q[a] * ((est.eje || UNO3)[a] / (A.antes.eje || UNO3)[a]), 0.05, 20);
        n.eje = q;
      }
    }
    edPoner(e, n);
  }
}
// con G: X, Y o Z dejan moverlo solo por ese eje (otra vez la misma tecla: libre), sin saltos
function edOpEje(k) {
  const A = ED.arr,
    e = A && ENTS.get(A.id),
    ray = edRayo(...ED.raton);
  if (!e || !ray || A.tipo === 'escalar') return;
  // con R: girar sobre otro eje (vuelve a como estaba y empieza a medir desde aquí)
  if (A.tipo === 'girar') {
    if (A.eje === k) return;
    edPoner(e, A.antes);
    if (edGiroEmpezar(A, e, k)) edAviso('Girar en ' + k.toUpperCase());
    return;
  }
  const d = [0, 1, 2].map(i => e.pos[i] - A.antes.pos[i]);
  if (A.eje === k) {
    const q = edEnSuelo(ray, A.c0[1]);
    if (!q) return;
    A.eje = null;
    A.t0 = [q[0] - d[0], q[1], q[2] - d[2]];
  } else {
    const t = edEnEje(ray, A.c0, edVec(k));
    if (t === null) return;
    A.eje = k;
    A.t0 = t - d[['x', 'y', 'z'].indexOf(k)];
  }
  edOpMover(false);
  edAviso(A.eje ? 'Solo por ' + A.eje.toUpperCase() : 'Libre');
}
function edOpAcabar() {
  const A = ED.arr,
    e = A && ENTS.get(A.id);
  ED.arr = null;
  if (!e) return;
  const pasos = [{ id: e.id, antes: A.antes }, ...A.otros]
    .filter(o => ENTS.has(o.id))
    .map(o => ({ tipo: 'cambiar', id: o.id, antes: o.antes, despues: edEstado(ENTS.get(o.id)) }))
    .filter(p => JSON.stringify(p.despues) !== JSON.stringify(p.antes));
  if (pasos.length === 1) edApuntar(pasos[0]);
  else if (pasos.length) edApuntar({ tipo: 'grupo', id: pasos.length + ' cosas', pasos });
}
function edOpCancelar() {
  const A = ED.arr,
    e = A && ENTS.get(A.id);
  ED.arr = null;
  if (e) edPoner(e, A.antes);
  if (A) for (const o of A.otros) if (ENTS.has(o.id)) edPoner(ENTS.get(o.id), o.antes);
  edHudInfo();
}

/* ---------------- crear, borrar, copiar y pegar ---------------- */
// lo necesario para volver a crear una entidad (o el mob al que pertenece)
function edDatos(e) {
  // una cosa de una celda del terreno: sus datos (con su id, para volver a ponerla igual al deshacer) y su sitio
  if (e.cosa)
    return { cosa: JSON.parse(JSON.stringify(e.cosa.it.d)), datos: { id: e.id, proto: e.proto, pos: [...e.pos] } };
  if (e.mob) {
    const m = e.mob;
    return {
      mob: {
        tipo: m.tipo,
        pos: [...m.pos],
        opc: { ...edMobOpc(m), giro: m.giro },
        vida: m.vida,
        vidaMax: m.vidaMax,
        id: e.id, // (el de la entidad del cuerpo y el del mob, para volver a crearlo igual)
        mid: m.id
      }
    };
  }
  return {
    datos: {
      id: e.id,
      proto: e.proto,
      pos: [...e.pos],
      giro: e.giro,
      giroX: e.giroX || 0,
      giroZ: e.giroZ || 0,
      escala: e.escala,
      eje: e.eje ? [...e.eje] : null,
      capa: e.capa,
      visible: e.visible,
      mapa: e.mapa
    }
  };
}
// las características de un mob que se eligen en el editor (las de su tipo: color, tamaño…)
const edMobProps = m => MOB_TIPOS[m.tipo].props || [];
const edMobOpc = m => Object.fromEntries(edMobProps(m).map(p => [p.k, m[p.k]]));
// lo de un mob que cambia el panel: sus características y su vida
const edMobEstado = m => ({ opc: edMobOpc(m), vida: m.vida, vidaMax: m.vidaMax });
// ponérselo: si cambia una característica se rehace en el mismo sitio (otras piezas); devuelve la entidad del cuerpo
function edMobPoner(e, est) {
  let m = e.mob;
  if (edMobProps(m).some(p => est.opc[p.k] !== m[p.k])) {
    const d = edDatos(e),
      vida = est.vida !== m.vida || est.vidaMax !== m.vidaMax; // (si no se pide otra, la vida del nuevo tamaño)
    Object.assign(d.mob.opc, est.opc);
    if (!vida) delete d.mob.vidaMax;
    const era = ED.sel === e.id;
    edQuitar(e);
    e = edPonerDatos(d); // (con los mismos ids: lo apuntado para deshacer sigue valiendo)
    m = e.mob;
    if (era) edSeleccionar(e.id);
    if (!vida) return e;
  }
  m.vidaMax = Math.max(1, est.vidaMax);
  m.vida = clamp(est.vida, 1, m.vidaMax);
  return e;
}
// la entidad de un mob que se elige (la primera que no sea la sombra)
const edCuerpo = m => m.piezas.find(p => !p.noElegir) || m.piezas[0];
// crear desde edDatos; devuelve la entidad que se elige
function edPonerDatos(d) {
  if (d.cosa) return terCosaCrear(d.cosa, d.datos.pos);
  // en un terreno por celdas, lo nuevo es una cosa de su celda: una entidad, o un mob como foco (uno que vuelve)
  const pos = (d.mob || d.datos).pos,
    T = TERRENOS.length && terrenoEn(pos[0], pos[2]);
  if (T) {
    const o = d.datos;
    return terCosaCrear(
      d.mob
        ? { tipo: 'mobs', mob: d.mob.tipo, opc: { ...d.mob.opc }, max: 1, r: 2, cada: 30 }
        : {
            tipo: 'ent',
            proto: o.proto,
            giro: o.giro || 0,
            ...(o.giroX ? { giroX: o.giroX } : {}),
            ...(o.giroZ ? { giroZ: o.giroZ } : {}),
            escala: o.escala || 1,
            ...(o.eje ? { eje: o.eje } : {}),
            ...(o.capa ? { capa: o.capa } : {})
          },
      pos
    );
  }
  if (d.mob) {
    const m = mobCrear(d.mob.tipo, d.mob.pos, d.mob.opc),
      e = edCuerpo(m);
    if (d.mob.vidaMax) [m.vida, m.vidaMax] = [d.mob.vida, d.mob.vidaMax];
    // los ids de antes (al deshacer o al cambiarle el color…), si están libres
    if (d.mob.id && !ENTS.has(d.mob.id)) {
      ENTS.delete(e.id);
      e.id = d.mob.id;
      ENTS.set(e.id, e);
    }
    if (d.mob.mid && !MOBS.has(d.mob.mid)) {
      MOBS.delete(m.id);
      m.id = d.mob.mid;
      MOBS.set(m.id, m);
    }
    return e;
  }
  return entCrear({ ...d.datos, mapa: mapaEn(d.datos.pos[0], d.datos.pos[2]) });
}
function edQuitar(e) {
  if (ED.sel === e.id) edSeleccionar(null);
  ED.multi.delete(e.id);
  if (e.mob?.red) mobsRedBorrar(e.mob); // (uno del servidor: también allí)
  if (e.mob) mobBorrar(e.mob);
  else entBorrar(e.id);
}
// crear algo nuevo (biblioteca, pegar) y apuntarlo para deshacer
function edCrear(d, avisar = true) {
  let e;
  try {
    e = edPonerDatos(d);
  } catch (err) {
    edAviso(err.message);
    return null;
  }
  edApuntar({ tipo: 'crear', id: e.id, ...edDatos(e) });
  edSeleccionar(e.id);
  if (avisar) edAviso('Creado ' + (e.mob ? e.mob.id : e.id));
  return e;
}
function edBorrarSel() {
  const L = edElegidas();
  if (!L.length || ED.arr) return;
  if (L.length === 1) {
    const e = L[0],
      n = e.mob ? e.mob.id : e.id;
    edApuntar({ tipo: 'borrar', id: e.id, ...edDatos(e) });
    edQuitar(e);
    return edAviso('Borrado ' + n + ' (Ctrl+Z para recuperarlo).');
  }
  const pasos = L.map(e => ({ tipo: 'borrar', id: e.id, ...edDatos(e) }));
  edSeleccionar(null);
  for (const e of L) if (ENTS.has(e.id)) edQuitar(e);
  edApuntar({ tipo: 'grupo', id: pasos.length + ' cosas', pasos });
  edAviso(`Borradas ${pasos.length} cosas (Ctrl+Z para recuperarlas).`);
}
function edCopiar() {
  const L = edElegidas();
  if (!L.length) return edAviso('Nada que copiar.');
  ED.copia = L.map(edDatos);
  edAviso(
    (L.length > 1 ? `Copiadas ${L.length} cosas` : 'Copiado ' + (L[0].mob ? L[0].mob.id : L[0].id)) +
      ' (Ctrl+V para pegar bajo el ratón).'
  );
}
// pegar lo copiado bajo el ratón (varias: como estaban entre ellas, con la principal bajo el ratón)
function edPegar() {
  if (!ED.copia) return edAviso('Nada copiado (Ctrl+C).');
  const L = JSON.parse(JSON.stringify(ED.copia)),
    o0 = L[0].mob || L[0].datos,
    p = edSueloRaton(...ED.raton) || [o0.pos[0] + 0.6, o0.pos[1], o0.pos[2] + 0.6],
    dp = [0, 1, 2].map(a => p[a] - o0.pos[a]);
  if (L.length === 1) {
    o0.pos = p;
    delete o0.id; // (uno nuevo: ids nuevos)
    delete o0.mid;
    if (L[0].cosa) delete L[0].cosa.id;
    return edCrear(L[0]);
  }
  const pasos = [];
  edSeleccionar(null);
  for (const d of L) {
    const o = d.mob || d.datos;
    o.pos = o.pos.map((v, a) => v + dp[a]);
    if (!d.mob) o.pos[1] = groundAt(o.pos[0], o.pos[2], o.pos[1] + 2) ?? o.pos[1];
    delete o.id;
    delete o.mid;
    if (d.cosa) delete d.cosa.id;
    try {
      const e = edPonerDatos(d);
      pasos.push({ tipo: 'crear', id: e.id, ...edDatos(e) });
      if (pasos.length === 1) edSeleccionar(e.id);
      else edMultiCambiar(e.id);
    } catch (err) {
      edAviso(err.message);
    }
  }
  if (pasos.length) edApuntar({ tipo: 'grupo', id: pasos.length + ' cosas', pasos });
}

/* ---------------- deshacer y rehacer ---------------- */
function edApuntar(paso) {
  entRedPaso(paso); // (con online, lo que cambia se manda a la sala: ents-red.js)
  ED.deshacer.push(paso);
  if (ED.deshacer.length > 100) ED.deshacer.shift();
  ED.rehacer.length = 0;
}
function edAplicar(paso, alReves) {
  if (paso.tipo === 'cambiar') {
    const e = ENTS.get(paso.id);
    if (e) edPoner(e, alReves ? paso.antes : paso.despues);
  } else if (paso.tipo === 'trazo') {
    pincelAplicar(paso, alReves);
  } else if (paso.tipo === 'terreno') {
    terEdAplicar(paso, alReves);
  } else if (paso.tipo === 'cosa') {
    const e = ENTS.get(paso.id);
    if (e && e.cosa) terCosaCambiar(e, alReves ? paso.antes : paso.despues);
  } else if (paso.tipo === 'grupo') {
    for (const p of alReves ? [...paso.pasos].reverse() : paso.pasos) edAplicar(p, alReves);
  } else if (paso.tipo === 'mob') {
    const e = ENTS.get(paso.id);
    if (e && e.mob) edMobPoner(e, alReves ? paso.antes : paso.despues);
  } else {
    // crear y borrar son lo mismo al revés
    const quitar = (paso.tipo === 'borrar') !== alReves;
    if (quitar) {
      const e = ENTS.get(paso.id);
      if (!e) return;
      if (paso.mob && e.mob) paso.mob.pos = [...e.mob.pos]; // (al volver, sale donde estaba)
      edQuitar(e);
    } else {
      try {
        edPonerDatos(paso);
      } catch (err) {
        edAviso(err.message);
      }
    }
  }
  if (ED.sel && ENTS.has(ED.sel)) edSeleccionar(ED.sel, true);
}
function edDeshacer(rehacer) {
  if (ED.arr) return;
  const de = rehacer ? ED.rehacer : ED.deshacer,
    a = rehacer ? ED.deshacer : ED.rehacer,
    paso = de.pop();
  if (!paso) return edAviso(rehacer ? 'Nada que rehacer.' : 'Nada que deshacer.');
  edAplicar(paso, !rehacer);
  entRedPaso(paso);
  a.push(paso);
  edAviso(
    (rehacer ? 'Rehecho: ' : 'Deshecho: ') +
      {
        cambiar: 'cambiar ',
        mob: 'cambiar ',
        crear: 'crear ',
        borrar: 'borrar ',
        trazo: 'pincel ',
        terreno: 'terreno ',
        cosa: 'cambiar ',
        grupo: ''
      }[paso.tipo] +
      paso.id
  );
}

/* ---------------- cada fotograma ---------------- */
// (bucle.js) mueve el foco (WASD/QE con el clic derecho pulsado), lee la cámara de este fotograma, coloca los gizmos y
// devuelve la cámara
function edPaso(dtR, t) {
  if (ED.orb) {
    const v = ED.dist * 0.9 * dtR,
      f = [-Math.sin(ED.yaw), -Math.cos(ED.yaw)],
      r = [Math.cos(ED.yaw), -Math.sin(ED.yaw)],
      T = ED.teclas;
    let mx = 0,
      mz = 0;
    if (T.has('KeyW')) [mx, mz] = [mx + f[0], mz + f[1]];
    if (T.has('KeyS')) [mx, mz] = [mx - f[0], mz - f[1]];
    if (T.has('KeyD')) [mx, mz] = [mx + r[0], mz + r[1]];
    if (T.has('KeyA')) [mx, mz] = [mx - r[0], mz - r[1]];
    if (T.has('KeyE')) ED.foco[1] += v;
    if (T.has('KeyQ')) ED.foco[1] -= v;
    ED.foco[0] += mx * v;
    ED.foco[2] += mz * v;
  }
  const rc = edCamara();
  edCamaraLeer({ yaw: rc.yaw, pitch: rc.pitch, dist: rc.dist, target: [rc.tx, rc.ty, rc.tz], time: t });
  if (ED.sel && !ENTS.has(ED.sel)) edSeleccionar(null, true);
  for (const id of ED.multi) if (!ENTS.has(id)) ED.multi.delete(id); // (se fue con su celda)
  terEdPaso(dtR);
  edListaPaso();
  if (!ED.arr && !ED.orb) ED.eje = edAsa(...ED.raton);
  canvas.style.cursor =
    (ED.modo === 'pincel' || ED.modo === 'terreno') && !ED.orb
      ? 'crosshair'
      : ED.arr
        ? ED.arr.modal
          ? 'move'
          : 'grabbing'
        : ED.orb
          ? 'grabbing'
          : ED.eje
            ? 'grab'
            : 'default';
  edDibujarPiezas();
  return rc;
}
ED.teclas = new Set();

/* ---------------- ratón y teclado (los del juego no hacen nada con el editor abierto) ---------------- */
const ED_OP_ASA = { x: 'mover', y: 'mover', z: 'mover', c: 'mover', rx: 'girar', ry: 'girar', rz: 'girar' };
canvas.addEventListener('pointerdown', e => {
  if (!ED.on) return;
  ED.raton = [e.clientX, e.clientY];
  // con G/R/S: clic izquierdo = vale, derecho = cancelar
  if (ED.arr && ED.arr.modal) {
    if (e.button === 0) edOpAcabar();
    else edOpCancelar();
    return;
  }
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch (err) {}
  if (e.button === 1 || (e.button === 2 && e.shiftKey)) ED.orb = { x: e.clientX, y: e.clientY, mover: true };
  else if (e.button === 2) ED.orb = { x: e.clientX, y: e.clientY, mover: false };
  else if (e.button === 0) {
    if (ED.modo === 'pincel') return void pincelRaton('bajar', e);
    if (ED.modo === 'terreno') return void terEdRaton('bajar', e);
    const asa = !e.shiftKey && edAsa(e.clientX, e.clientY);
    if (asa && edOpEmpezar(ED_OP_ASA[asa] || 'escalar', asa)) return;
    const ray = edRayo(e.clientX, e.clientY),
      ent = ray && edElegir(ray);
    if (e.shiftKey) edMultiCambiar(ent ? ent.id : null);
    else edSeleccionar(ent ? ent.id : null);
  }
});
canvas.addEventListener('pointermove', e => {
  if (!ED.on) return;
  ED.raton = [e.clientX, e.clientY];
  if (ED.orb) {
    const dx = e.clientX - ED.orb.x,
      dy = e.clientY - ED.orb.y;
    ED.orb.x = e.clientX;
    ED.orb.y = e.clientY;
    if (ED.orb.mover) {
      // desplazar: el foco se mueve con el ratón, por el plano de la pantalla
      const C = ED.cam,
        k = (ED.dist * 2 * (C ? C.tan : 0.4)) / canvas.getBoundingClientRect().height;
      if (C) for (let i = 0; i < 3; i++) ED.foco[i] += (-C.right[i] * dx + C.up[i] * dy) * k;
    } else {
      ED.yaw -= dx * 0.006;
      ED.pitch = clamp(ED.pitch + dy * 0.006, 0.05, 1.5);
    }
    return;
  }
  if (ED.modo === 'pincel') return void pincelRaton('mover', e);
  if (ED.modo === 'terreno') return void terEdRaton('mover', e);
  if (ED.arr) edOpMover(e.ctrlKey);
});
const edSoltar = () => {
  if (!ED.on) return;
  if (ED.arr && !ED.arr.modal) edOpAcabar();
  if (ED.pincel.trazo) pincelRaton('soltar');
  if (ED.ter.trazo) terEdRaton('soltar');
  ED.orb = null;
};
canvas.addEventListener('pointerup', edSoltar);
canvas.addEventListener('pointercancel', edSoltar);
canvas.addEventListener(
  'wheel',
  e => {
    if (!ED.on) return;
    e.preventDefault();
    ED.dist = clamp(ED.dist * (e.deltaY > 0 ? 1.12 : 0.89), 1.5, 80);
  },
  { passive: false }
);
const ED_TECLA_OP = { KeyG: 'mover', KeyR: 'girar', KeyS: 'escalar' };
addEventListener('keydown', e => {
  if (e.code === 'F2') {
    e.preventDefault();
    if (G) ED.on ? edCerrar() : edAbrir();
    return;
  }
  if (!ED.on || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  ED.teclas.add(e.code);
  const A = ED.arr;
  if (e.ctrlKey || e.metaKey) {
    if (e.code === 'KeyZ') edDeshacer(e.shiftKey);
    else if (e.code === 'KeyC' && !A) edCopiar();
    else if (e.code === 'KeyV' && !A) edPegar();
    else return;
    e.preventDefault();
    return;
  }
  if (e.code === 'Escape') {
    if (A) edOpCancelar();
    else if (ED.sel) edSeleccionar(null);
    else edCerrar();
    return;
  }
  if (ED.orb || e.repeat) return; // (con el clic derecho pulsado, WASD/QE mueven la cámara)
  if (A) {
    if (A.modal && /^Key[XYZ]$/.test(e.code)) edOpEje(e.code[3].toLowerCase());
    else if (A.modal && (e.code === 'Enter' || e.code === 'NumpadEnter')) edOpAcabar();
    return;
  }
  if (ED.modo === 'terreno' && terEdTecla(e.code)) return;
  if (ED_TECLA_OP[e.code] && !(e.code === 'KeyS' && ED.modo === 'terreno')) {
    const op = ED_TECLA_OP[e.code];
    if (!ENTS.get(ED.sel)?.mob) edHerramienta(op);
    if (ED.sel && edOpEmpezar(op, null, true))
      edAviso(
        { mover: 'Mover', girar: 'Girar', escalar: 'Escalar' }[op] +
          ': clic o Intro = vale · Esc = cancelar' +
          (op !== 'escalar' ? ' · X/Y/Z = eje' : '')
      );
  } else if (e.code === 'Delete' || e.code === 'Backspace') edBorrarSel();
  else if (e.code === 'KeyF') {
    const s = ENTS.get(ED.sel);
    if (s) ED.foco = edCentro(s);
  } else if (e.code === 'KeyB') edBiblioteca();
  else if (e.code === 'KeyP') edHerramienta('pincel');
  else if (e.code === 'KeyT') edHerramienta('terreno');
  else if (e.code === 'KeyL') edPanelIzq('lista');
  else if (e.code === 'KeyK') edPanelIzq('capas');
});
addEventListener('keyup', e => ED.teclas.delete(e.code));
addEventListener('blur', () => ED.teclas.clear());
// cambiar de herramienta (barra de arriba o G/R/S)
function edHerramienta(modo) {
  ED.modo = modo;
  if (modo === 'pincel' || modo === 'terreno') edSeleccionar(null); // (con el pincel no se elige: se pinta)
  if (ED.ter.trazo && modo !== 'terreno') terEdRaton('soltar');
  edBarra();
  edProps();
}

/* ---------------- textos en pantalla ---------------- */
const edHudEl = document.createElement('div');
edHudEl.id = 'edHud';
edHudEl.innerHTML =
  '<div class="ed-cab"><b>EDITOR</b> <span id="edInfo"></span></div>' +
  '<div class="ed-ayuda">clic: elegir · G/R/S: mover/girar/escalar (X/Y/Z: eje) · Ctrl: imán · clic der.: orbitar (+WASD/QE: volar) · Shift+clic der.: desplazar · rueda: zoom · F: centrar · Ctrl+C/V · Supr · Ctrl+Z / Ctrl+Shift+Z · Shift+clic: elegir varias · P: pincel · T: terreno · B: biblioteca · L: lista · K: capas · F2: salir</div>' +
  '<div class="ed-aviso" id="edAviso"></div>';
document.body.appendChild(edHudEl);
function edHud(on) {
  edHudEl.style.display = on ? 'block' : 'none';
  document.body.classList.toggle('editando', on);
  if (on) edPaneles();
  edHudInfo();
}
function edHudInfo() {
  const el = document.getElementById('edInfo'),
    e = ENTS.get(ED.sel);
  if (!el) return;
  const m = e && e.mob,
    pos = p => p.map(v => v.toFixed(2)).join(', ');
  el.textContent = m
    ? `${m.id} · ${m.tipo}${m.color ? ` ${m.color} ${m.tam}` : ''} · vida ${m.vida}/${m.vidaMax} · ${pos(m.pos)}`
    : e
      ? `${e.id} · ${e.proto} · ${pos(e.pos)}`
      : 'nada seleccionado';
  edProps();
}
let edAvisoT = 0;
function edAviso(txt) {
  const el = document.getElementById('edAviso');
  el.textContent = txt;
  el.style.opacity = 1;
  clearTimeout(edAvisoT);
  edAvisoT = setTimeout(() => (el.style.opacity = 0), 2600);
}

cmd(['editor', 'edit'], '/editor', 'abre o cierra el editor (también F2)', () => {
  if (ED.on) {
    edCerrar();
    return 'Editor cerrado.';
  }
  edAbrir();
  return 'Editor abierto. F2 o Esc para salir.';
});
