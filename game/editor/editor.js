/* ---- editor (fase 6A): modo editor, cámara libre, seleccionar y mover entidades ----
   /editor o F2. El personaje se queda quieto, el ratón queda libre y la cámara orbita un punto (ED.foco):
   clic derecho y arrastrar = orbitar, rueda = acercar, clic central o Shift + clic derecho = desplazar, WASD = mover
   el foco, F = centrar en lo seleccionado. Clic = seleccionar la entidad bajo el ratón (un rayo contra la caja de
   cada una). Arrastrar un eje del gizmo mueve solo por ese eje; el cuadradito del centro, por el suelo. Ctrl = imán a
   0,25. Supr borra, Ctrl+Z deshace y Ctrl+Shift+Z rehace.
   El aspecto es «pixel 3D»: los gizmos, las esquinas de la selección y la rejilla son prototipos hechos de vóxeles
   (splats cúbicos que brillan solos) colocados como entidades que no se guardan; se dibujan cada fotograma a un tamaño
   fijo en pantalla. Solo se editan las entidades del mundo (las de los mobs y las del editor no). */
const ED = {
  on: false,
  foco: [0, 0, 0],
  yaw: 0,
  pitch: 0.75,
  dist: 9,
  sel: null, // id de la entidad seleccionada
  eje: null, // el asa del gizmo bajo el ratón: 'x', 'y', 'z', 'c' (centro) o null
  arr: null, // arrastrando un asa: { eje, id, pos0, t0 }
  orb: null, // orbitando o desplazando con el ratón: { x, y, mover }
  raton: [0, 0],
  cam: null, // la cámara del último fotograma (ojo, ejes, campo de visión) para el rayo y para proyectar
  piezas: null, // las entidades de los gizmos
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
  edHud(true);
}
function edCerrar() {
  if (!ED.on) return;
  edSeleccionar(null);
  edPiezasQuitar();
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
const edEditable = e => e && e.visible && !e.noElegir && (e.guardar || e.mob);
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
    const c = Math.cos(e.giro),
      s = Math.sin(e.giro),
      k = e.eje || UNO3,
      kx = e.escala * k[0],
      ky = e.escala * k[1],
      kz = e.escala * k[2],
      ox = ray.o[0] - e.pos[0],
      oy = ray.o[1] - e.pos[1],
      oz = ray.o[2] - e.pos[2],
      // al espacio de la entidad: girar al revés y deshacer la escala
      o = [(c * ox - s * oz) / kx, oy / ky, (s * ox + c * oz) / kz],
      d = [(c * ray.d[0] - s * ray.d[2]) / kx, ray.d[1] / ky, (s * ray.d[0] + c * ray.d[2]) / kz],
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
  const c = Math.cos(e.giro),
    s = Math.sin(e.giro),
    k = e.eje || UNO3,
    x = p[0] * e.escala * k[0],
    y = p[1] * e.escala * k[1],
    z = p[2] * e.escala * k[2];
  return [e.pos[0] + c * x + s * z, e.pos[1] + y, e.pos[2] - s * x + c * z];
}
function edSeleccionar(id) {
  const antes = ENTS.get(ED.sel);
  if (antes) {
    delete antes.capaVer;
    entEstampar(antes);
    if (antes.mob) antes.mob.congelado = false;
  }
  ED.sel = id;
  const e = ENTS.get(id);
  if (e) {
    e.capaVer = 1; // resaltada con la capa «seleccionada» (no se guarda: es solo lo que se ve)
    entEstampar(e);
    if (e.mob) e.mob.congelado = true; // quieto mientras está elegido
  }
  edHudInfo();
}

/* ---------------- las piezas del gizmo (entidades que no se guardan) ---------------- */
function edPiezas() {
  const ok = ED.piezas && Object.values(ED.piezas).every(e => ENTS.has(e.id));
  if (ok) return ED.piezas;
  edPiezasQuitar();
  const crea = proto => entCrear({ proto, pos: [hero.x, -500, hero.z], guardar: false, choca: false, visible: false });
  ED.piezas = { rejilla: crea('ed_rejilla'), c: crea('ed_centro') };
  for (const k in ED_EJES) ED.piezas[k] = crea(`ed_eje_${k}`);
  for (let i = 0; i < 8; i++) ED.piezas['q' + i] = crea('ed_esquina');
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
    pon = (e, vis, pos, giro = 0, eje = null, escala = 1, capa = 0) => {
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
      entPose(e, pos, giro, eje);
    };
  // rejilla: bajo el foco, encajada a 1 m
  const gy = groundAt(ED.foco[0], ED.foco[2], ED.foco[1] + 2) ?? ED.foco[1];
  pon(P.rejilla, true, [Math.round(ED.foco[0]), gy, Math.round(ED.foco[2])]);
  const e = ENTS.get(ED.sel);
  if (!e) {
    for (const k in P) if (k !== 'rejilla') pon(P[k], false);
    return;
  }
  const c = edCentro(e),
    [cd, td] = edDelante(c, edTamPantalla(c));
  for (const k in ED_EJES) pon(P[k], true, cd, 0, null, td, ED.eje === k ? 2 : 0);
  pon(P.c, true, cd, 0, null, td, ED.eje === 'c' ? 2 : 0);
  // las 8 esquinas de la caja, con los brazos hacia dentro
  const [lo, hi] = edCaja(e);
  for (let i = 0; i < 8; i++) {
    const s = [i & 1, (i >> 1) & 1, (i >> 2) & 1],
      [p, tq] = edDelante(
        ...(q => [q, edTamPantalla(q, 0.05)])(
          edAlMundo(
            e,
            s.map((b, a) => (b ? hi[a] : lo[a]))
          )
        )
      );
    pon(
      P['q' + i],
      true,
      p,
      e.giro,
      s.map(b => (b ? -1 : 1)),
      tq
    );
  }
}
// el asa del gizmo bajo el ratón (mirando en pantalla), o null
function edAsa(mx, my) {
  const e = ENTS.get(ED.sel);
  if (!e || !ED.cam) return null;
  const c = edCentro(e),
    t = edTamPantalla(c),
    pc = edPantalla(c);
  if (!pc) return null;
  let mejor = null,
    dMejor = 9;
  for (const k of ['x', 'y', 'z']) {
    const a = k === 'x' ? [1, 0, 0] : k === 'y' ? [0, 1, 0] : [0, 0, 1],
      p1 = edPantalla([c[0] + a[0] * t * 0.25, c[1] + a[1] * t * 0.25, c[2] + a[2] * t * 0.25]),
      p2 = edPantalla([c[0] + a[0] * t * 1.15, c[1] + a[1] * t * 1.15, c[2] + a[2] * t * 1.15]);
    if (!p1 || !p2) continue;
    const d = edDistSeg(mx, my, p1, p2);
    if (d < dMejor) [mejor, dMejor] = [k, d];
  }
  if (Math.hypot(mx - pc[0], my - pc[1]) < 11) return 'c';
  return mejor;
}
function edDistSeg(x, y, a, b) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    l = dx * dx + dy * dy,
    u = l ? clamp(((x - a[0]) * dx + (y - a[1]) * dy) / l, 0, 1) : 0;
  return Math.hypot(x - a[0] - u * dx, y - a[1] - u * dy);
}

/* ---------------- arrastrar ---------------- */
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
const edVec = k => (k === 'x' ? [1, 0, 0] : k === 'y' ? [0, 1, 0] : [0, 0, 1]);
function edArrastreEmpezar(eje, ray) {
  const e = ENTS.get(ED.sel),
    c = edCentro(e);
  const t0 = eje === 'c' ? edEnSuelo(ray, c[1]) : edEnEje(ray, c, edVec(eje));
  if (t0 === null) return false;
  ED.arr = { eje, id: e.id, pos0: [...e.pos], c0: c, t0 };
  return true;
}
function edArrastreMover(ray, iman) {
  const A = ED.arr,
    e = ENTS.get(A.id);
  if (!e) return (ED.arr = null);
  const p = [...A.pos0];
  if (A.eje === 'c') {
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
  edPoner(e, p);
  edHudInfo();
}
// poner una entidad (o el mob al que pertenece) en otra posición
function edPoner(e, p) {
  if (!e.mob) return entCambiar(e.id, { pos: p });
  const m = e.mob,
    d = [0, 1, 2].map(i => p[i] - e.pos[i]); // (la pieza puede no estar en el centro del mob)
  mobMover(m, [m.pos[0] + d[0], m.pos[1] + d[1], m.pos[2] + d[2]]);
  e.pos = [...p];
}
const edIman = v => Math.round(v * 4) / 4;
function edArrastreAcabar() {
  const A = ED.arr,
    e = A && ENTS.get(A.id);
  ED.arr = null;
  if (!e || e.pos.every((v, i) => v === A.pos0[i])) return;
  edApuntar({ tipo: 'cambiar', id: e.id, antes: { pos: A.pos0 }, despues: { pos: [...e.pos] } });
}

/* ---------------- deshacer y rehacer ---------------- */
function edApuntar(paso) {
  ED.deshacer.push(paso);
  if (ED.deshacer.length > 100) ED.deshacer.shift();
  ED.rehacer.length = 0;
}
function edAplicar(paso, alReves) {
  if (paso.tipo === 'cambiar') {
    const e = ENTS.get(paso.id);
    if (e) edPoner(e, (alReves ? paso.antes : paso.despues).pos);
  } else if (paso.tipo === 'mob-borrar') {
    if (alReves) {
      const m = mobCrear(paso.mt, paso.pos, paso.opc);
      paso.id = m.piezas[m.piezas.length - 1].id;
    } else {
      const e = ENTS.get(paso.id);
      if (ED.sel === paso.id) edSeleccionar(null);
      if (e && e.mob) mobBorrar(e.mob);
    }
  } else if (paso.tipo === 'borrar') {
    if (alReves) entCrear(paso.datos);
    else {
      if (ED.sel === paso.id) edSeleccionar(null);
      entBorrar(paso.id);
    }
  }
  if (ED.sel && ENTS.has(ED.sel)) edSeleccionar(ED.sel);
}
function edDeshacer(rehacer) {
  const de = rehacer ? ED.rehacer : ED.deshacer,
    a = rehacer ? ED.deshacer : ED.rehacer,
    paso = de.pop();
  if (!paso) return edAviso(rehacer ? 'Nada que rehacer.' : 'Nada que deshacer.');
  edAplicar(paso, !rehacer);
  a.push(paso);
  edAviso(
    (rehacer ? 'Rehecho: ' : 'Deshecho: ') +
      ({ borrar: 'borrar ', 'mob-borrar': 'borrar ' }[paso.tipo] || 'mover ') +
      paso.id
  );
}
function edBorrarSel() {
  const e = ENTS.get(ED.sel);
  if (!e) return;
  if (e.mob) {
    const m = e.mob;
    edSeleccionar(null);
    mobBorrar(m);
    edApuntar({ tipo: 'mob-borrar', id: e.id, mt: m.tipo, pos: [...m.pos], opc: { color: m.color, tam: m.tam } });
    return edAviso('Borrado ' + m.id + ' (Ctrl+Z para recuperarlo).');
  }
  const datos = {
    id: e.id,
    proto: e.proto,
    pos: [...e.pos],
    giro: e.giro,
    escala: e.escala,
    capa: e.capa,
    mapa: e.mapa
  };
  edSeleccionar(null);
  entBorrar(e.id);
  edApuntar({ tipo: 'borrar', id: e.id, datos });
  edAviso('Borrado ' + e.id + ' (Ctrl+Z para recuperarlo).');
}

/* ---------------- cada fotograma ---------------- */
// (bucle.js) mueve el foco con WASD, lee la cámara de este fotograma, coloca los gizmos y devuelve la cámara
function edPaso(dtR, t) {
  const v = ED.dist * 0.9 * dtR,
    f = [-Math.sin(ED.yaw), -Math.cos(ED.yaw)],
    r = [Math.cos(ED.yaw), -Math.sin(ED.yaw)];
  let mx = 0,
    mz = 0;
  if (ED.teclas.has('KeyW')) [mx, mz] = [mx + f[0], mz + f[1]];
  if (ED.teclas.has('KeyS')) [mx, mz] = [mx - f[0], mz - f[1]];
  if (ED.teclas.has('KeyD')) [mx, mz] = [mx + r[0], mz + r[1]];
  if (ED.teclas.has('KeyA')) [mx, mz] = [mx - r[0], mz - r[1]];
  if (ED.teclas.has('KeyE')) ED.foco[1] += v;
  if (ED.teclas.has('KeyQ')) ED.foco[1] -= v;
  ED.foco[0] += mx * v;
  ED.foco[2] += mz * v;
  const rc = edCamara();
  edCamaraLeer({ yaw: rc.yaw, pitch: rc.pitch, dist: rc.dist, target: [rc.tx, rc.ty, rc.tz], time: t });
  if (ED.sel && !ENTS.has(ED.sel)) edSeleccionar(null);
  if (!ED.arr && !ED.orb) ED.eje = edAsa(...ED.raton);
  canvas.style.cursor = ED.arr || ED.orb ? 'grabbing' : ED.eje ? 'grab' : 'default';
  edDibujarPiezas();
  return rc;
}
ED.teclas = new Set();

/* ---------------- ratón y teclado (los del juego no hacen nada con el editor abierto) ---------------- */
canvas.addEventListener('pointerdown', e => {
  if (!ED.on) return;
  ED.raton = [e.clientX, e.clientY];
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch (err) {}
  if (e.button === 1 || (e.button === 2 && e.shiftKey)) ED.orb = { x: e.clientX, y: e.clientY, mover: true };
  else if (e.button === 2) ED.orb = { x: e.clientX, y: e.clientY, mover: false };
  else if (e.button === 0) {
    const ray = edRayo(e.clientX, e.clientY);
    if (!ray) return;
    const asa = edAsa(e.clientX, e.clientY);
    if (asa && edArrastreEmpezar(asa, ray)) return;
    const ent = edElegir(ray);
    edSeleccionar(ent ? ent.id : null);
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
  if (ED.arr) {
    const ray = edRayo(e.clientX, e.clientY);
    if (ray) edArrastreMover(ray, e.ctrlKey);
  }
});
const edSoltar = () => {
  if (!ED.on) return;
  if (ED.arr) edArrastreAcabar();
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
addEventListener('keydown', e => {
  if (e.code === 'F2') {
    e.preventDefault();
    if (G) ED.on ? edCerrar() : edAbrir();
    return;
  }
  if (!ED.on || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  ED.teclas.add(e.code);
  if (e.ctrlKey && e.code === 'KeyZ') {
    e.preventDefault();
    edDeshacer(e.shiftKey);
  } else if (e.code === 'Delete' || e.code === 'Backspace') edBorrarSel();
  else if (e.code === 'KeyF') {
    const s = ENTS.get(ED.sel);
    if (s) ED.foco = edCentro(s);
  } else if (e.code === 'Escape') {
    if (ED.arr) {
      // cancelar el arrastre: vuelve a donde estaba
      entCambiar(ED.arr.id, { pos: ED.arr.pos0 });
      ED.arr = null;
    } else if (ED.sel) edSeleccionar(null);
    else edCerrar();
  }
});
addEventListener('keyup', e => ED.teclas.delete(e.code));
addEventListener('blur', () => ED.teclas.clear());

/* ---------------- textos en pantalla ---------------- */
const edHudEl = document.createElement('div');
edHudEl.id = 'edHud';
edHudEl.innerHTML =
  '<div class="ed-cab"><b>EDITOR</b> <span id="edInfo"></span></div>' +
  '<div class="ed-ayuda">clic: elegir · arrastra un eje: mover (Ctrl: imán) · clic der.: orbitar · Shift+clic der.: desplazar · rueda: zoom · WASD/QE: cámara · F: centrar · Supr: borrar · Ctrl+Z / Ctrl+Shift+Z · Esc · F2: salir</div>' +
  '<div class="ed-aviso" id="edAviso"></div>';
document.body.appendChild(edHudEl);
function edHud(on) {
  edHudEl.style.display = on ? 'block' : 'none';
  document.body.classList.toggle('editando', on);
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
}
let edAvisoT = 0;
function edAviso(txt) {
  const el = document.getElementById('edAviso');
  el.textContent = txt;
  el.style.opacity = 1;
  clearTimeout(edAvisoT);
  edAvisoT = setTimeout(() => (el.style.opacity = 0), 2200);
}

cmd(['editor', 'edit'], '/editor', 'abre o cierra el editor (también F2)', () => {
  if (ED.on) {
    edCerrar();
    return 'Editor cerrado.';
  }
  edAbrir();
  return 'Editor abierto. F2 o Esc para salir.';
});
