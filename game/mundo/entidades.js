/* ---- entidades: copias de los prototipos colocadas en el mundo ----
   Una entidad es { id, proto, pos, giro, escala, capa, visible } más sus datos de juego. Se dibuja copiando el
   prototipo (girado sobre el eje vertical, escalado y movido) a su tramo: un trozo del espacio que se reparte al jugar
   (ver mundo/espacio.js; e.i es su primer splat en el búfer).
   Uso: entCrear({ proto: 'pino_2', pos: [x, y, z], giro, escala }) → entidad; entCambiar(id, { pos, giro… });
   entBorrar(id). Las entidades nunca escriben fuera de su tramo.
   Cada una choca con la forma de su prototipo (girada, escalada y movida con ella) y se puede estar de pie encima
   (entSuelo, entChocar, desde suelo-y-colisiones.js): para no mirarlas todas, cada forma se apunta en las casillas
   de ENT_REJA que toca. Si su prototipo trae luz o sonido (opc.luz, opc.sonido), la entidad los pone en el mundo
   (mundo/vivos.js) mientras está visible. Las de cada mapa se guardan solas en el navegador. */
const ENTS = new Map();
let entSig = 1;
const ENT_REJA = new Map(),
  ENT_REJA_LADO = 8, // m
  entRejaClave = (i, j) => i * 65536 + j;
// el número de splats que ocupan ahora las entidades
const entSplats = () => {
  let n = 0;
  for (const e of ENTS.values()) n += e.n;
  return n;
};

/* ---------------- dibujar ---------------- */
// el giro de una entidad: R = Ry(giro)·Rx(giroX)·Rz(giroZ) (primero se tumba hacia los lados o hacia delante, luego se
// orienta en el suelo), en una matriz 3×3 por filas
function entRot(e) {
  const c = Math.cos(e.giro),
    s = Math.sin(e.giro),
    ca = Math.cos(e.giroX || 0),
    sa = Math.sin(e.giroX || 0),
    cb = Math.cos(e.giroZ || 0),
    sb = Math.sin(e.giroZ || 0),
    // Rx·Rz
    m = [cb, -sb, 0, ca * sb, ca * cb, -sa, sa * sb, sa * cb, ca];
  // Ry·(Rx·Rz), con Ry = [[c,0,s],[0,1,0],[-s,0,c]]
  return [
    c * m[0] + s * m[6],
    c * m[1] + s * m[7],
    c * m[2] + s * m[8],
    m[3],
    m[4],
    m[5],
    -s * m[0] + c * m[6],
    -s * m[1] + c * m[7],
    -s * m[2] + c * m[8]
  ];
}
// A = R·M: M escala (escala × eje [x, y, z], para aplastar y estirar) e inclina hacia delante con la altura (z += inclina·y)
function entMatriz(e) {
  const R = entRot(e),
    k = e.escala,
    ej = e.eje || UNO3,
    kx = k * ej[0],
    ky = k * ej[1],
    kz = k * ej[2],
    sh = k * (e.inclina || 0);
  // M = [[kx,0,0],[0,ky,0],[0,sh,kz]]
  return [
    R[0] * kx,
    R[1] * ky + R[2] * sh,
    R[2] * kz,
    R[3] * kx,
    R[4] * ky + R[5] * sh,
    R[5] * kz,
    R[6] * kx,
    R[7] * ky + R[8] * sh,
    R[8] * kz
  ];
}
// copia el prototipo a su tramo (capaVer: solo cómo se ve; el editor resalta así lo seleccionado)
function entEstampar(e) {
  const p = protoDatos(e.proto);
  splatsEstampar(p, e.i, entMatriz(e), e.pos, e.visible ? 1 : 0, (e.capaVer ?? e.capa) * 65536);
  espacioMarcar(e.i, p.n);
}
// copia los splats de un prototipo a partir del splat q0 de G.D (ver splatsCopiar en mundo/terreno-puro.js). No marca
// las filas
function splatsEstampar(p, q0, A, pos, vis = 1, capa = 0) {
  splatsCopiar(p.datos, p.n, G.D, q0, A, pos, vis, capa);
}
const UNO3 = [1, 1, 1];
function entApagar(e) {
  const D = G.D;
  for (let j = 0; j < e.n; j++) D[(e.i + j) * 16 + 3] = 0;
  espacioMarcar(e.i, e.n);
}

/* ---------------- crear, cambiar, borrar ---------------- */
function entCrear({
  proto: nombre,
  pos,
  giro = 0,
  giroX = 0,
  giroZ = 0,
  escala = 1,
  capa = 0,
  visible = true,
  id,
  mapa = mapaEn(pos[0], pos[2]),
  eje = null,
  inclina = 0,
  guardar = true,
  choca = true
}) {
  const p = protoDatos(nombre);
  if (id && ENTS.has(id)) throw new Error(`Ya hay una entidad «${id}».`);
  // (las que se ven desde lejos van en filas propias: así se pueden sacar del radio, ver entLejosRangos)
  const i = espacioPedir(p.n, { fila: !!p.opc.lejos });
  if (i < 0) throw new Error(`No queda espacio para «${nombre}» (${p.n} splats; libres ${espacioLibre()}).`);
  const e = {
    // (con online, las que se guardan llevan además algo al azar: así no coinciden con las que pongan otros)
    id: id || `${nombre}-${entSig++}` + (guardar && mobsRedOn() ? '-' + Math.random().toString(36).slice(2, 6) : ''),
    proto: nombre,
    pos: [...pos],
    giro,
    giroX, // (tumbada hacia un lado o hacia delante; los choques siguen siendo los de su huella en el suelo)
    giroZ,
    escala,
    capa,
    visible,
    mapa,
    i,
    n: p.n,
    eje,
    inclina,
    guardar, // false: no va a lo guardado del mapa (los mobs)
    choca
  };
  ENTS.set(e.id, e);
  if (p.opc.lejos) ENT_LEJOS.add(e);
  entEstampar(e);
  entFormar(e);
  entVivos(e);
  G.marks = null;
  if (guardar) entGuardarLuego(e.mapa);
  return e;
}
// moverla y deformarla cada fotograma (mobs): solo se vuelve a dibujar, sin choques ni guardar
function entPose(e, pos, giro, eje, inclina = 0) {
  e.pos[0] = pos[0];
  e.pos[1] = pos[1];
  e.pos[2] = pos[2];
  e.giro = giro;
  e.eje = eje;
  e.inclina = inclina;
  entEstampar(e);
}
const ENT_CAMPOS = ['proto', 'pos', 'giro', 'giroX', 'giroZ', 'escala', 'eje', 'capa', 'visible'];
function entCambiar(id, cambio) {
  const e = ENTS.get(id);
  if (!e) throw new Error(`No hay ninguna entidad «${id}».`);
  // otro prototipo (otra variante): otro tramo del tamaño del nuevo; el resto (sitio, giro, escala…) se queda
  if (cambio.proto !== undefined && cambio.proto !== e.proto) {
    const p = protoDatos(cambio.proto),
      i = espacioPedir(p.n);
    if (i < 0) throw new Error(`No queda espacio para «${cambio.proto}» (${p.n} splats; libres ${espacioLibre()}).`);
    entApagar(e);
    espacioDevolver(e.i, e.n);
    Object.assign(e, { proto: cambio.proto, i, n: p.n });
  }
  // solo la capa: basta con reescribir el tipo de cada splat (no hace falta volver a colocarlo)
  if (Object.keys(cambio).every(k => k === 'capa')) {
    e.capa = cambio.capa;
    const S = protoDatos(e.proto).datos,
      D = G.D;
    for (let j = 0; j < e.n; j++) D[(e.i + j) * 16 + 11] = S[j * 16 + 11] + e.capa * 65536;
    espacioMarcar(e.i, e.n);
    if (e.guardar) entGuardarLuego(e.mapa);
    if (e.cosa && !e.sinSync) terCosaSync(e);
    return e;
  }
  for (const k of ENT_CAMPOS) if (cambio[k] !== undefined) e[k] = Array.isArray(cambio[k]) ? [...cambio[k]] : cambio[k];
  entEstampar(e);
  entFormar(e);
  entVivos(e);
  G.marks = null;
  if (e.guardar) entGuardarLuego(e.mapa);
  if (e.cosa && !e.sinSync) terCosaSync(e); // (una cosa de una celda del terreno: sus datos, al día)
  return e;
}
function entBorrar(id, guardar = true) {
  const e = ENTS.get(id);
  if (!e) return false;
  entApagar(e);
  espacioDevolver(e.i, e.n);
  entRejaQuitar(e);
  entVivosQuitar(e);
  if (e.cosa && guardar) terCosaQuitar(e); // (borrada a mano: también de su celda)
  ENTS.delete(id);
  ENT_LEJOS.delete(e);
  G.marks = null;
  if (guardar && e.guardar) entGuardarLuego(e.mapa);
  return true;
}
// los tramos que se recortan por el radio de lo que se ve, sin los de las entidades que se ven desde lejos
// (prototipos con opc.lejos, como la columna de una corriente)
const ENT_LEJOS = new Set(),
  ENT_LEJOS_U = new Float32Array(8); // (u_isleFar del motor: hasta cuatro tramos [a, b) seguidos)
function entLejosRangos(rangos) {
  ENT_LEJOS_U.fill(0);
  if (!ENT_LEJOS.size) return rangos;
  let r = rangos,
    k = 0;
  for (const e of ENT_LEJOS) {
    if (e.visible === false) continue;
    const a = e.i,
      b = e.i + e.n;
    if (k < 4) {
      ENT_LEJOS_U[k * 2] = a;
      ENT_LEJOS_U[k * 2 + 1] = b;
      k++;
    }
    r = r.flatMap(([x, y]) => (b <= x || a >= y ? [[x, y]] : [...(a > x ? [[x, a]] : []), ...(b < y ? [[b, y]] : [])]));
  }
  return r;
}
// las de un mapa, sin tocar lo guardado (al quitar el mapa)
function entBorrarMapa(mapa) {
  for (const e of [...ENTS.values()]) if (e.mapa === mapa) entBorrar(e.id, false);
}
// la más cercana a un punto (en el suelo), o null
function entCerca(x, z, max = 99) {
  let mejor = null,
    d0 = max;
  for (const e of ENTS.values()) {
    const d = Math.hypot(e.pos[0] - x, e.pos[2] - z);
    if (d < d0) [mejor, d0] = [e, d];
  }
  return mejor;
}

/* ---------------- choques ---------------- */
// la forma de la entidad en el mundo: cilindro { c: [x, z, r] } o caja girada { o: [x, z, cos, sen, hx, hz] }, con
// y0 (pie) y top (arriba); también un radio para descartar rápido
function entFormar(e) {
  const ch = e.choca ? protoDatos(e.proto).choque : null;
  e.formas = null;
  if (ch && ch.cajas) {
    // varias cajas: cada una su forma; la de la reja las abarca todas
    e.formas = ch.cajas.map(caja => formaDe({ caja, alto: ch.alto }, e.pos, e.giro, e.escala, e.eje));
    e.forma = {
      rad: Math.max(...e.formas.map(f => Math.hypot(f.o[0] - e.pos[0], f.o[1] - e.pos[2]) + f.rad)),
      px: e.pos[0],
      pz: e.pos[2]
    };
  } else e.forma = ch ? formaDe(ch, e.pos, e.giro, e.escala, e.eje) : null;
  entRejaPoner(e);
}
// apuntarla en las casillas que toca su forma (con medio metro de más: el radio del personaje y algo)
function entRejaPoner(e) {
  entRejaQuitar(e);
  const f = e.forma;
  if (!f) return;
  const m = f.rad + 0.5,
    i0 = Math.floor((f.px - m) / ENT_REJA_LADO),
    i1 = Math.floor((f.px + m) / ENT_REJA_LADO),
    j0 = Math.floor((f.pz - m) / ENT_REJA_LADO),
    j1 = Math.floor((f.pz + m) / ENT_REJA_LADO);
  e.reja = [];
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const k = entRejaClave(i, j);
      let s = ENT_REJA.get(k);
      if (!s) ENT_REJA.set(k, (s = new Set()));
      s.add(e);
      e.reja.push(k);
    }
}
function entRejaQuitar(e) {
  if (!e.reja) return;
  for (const k of e.reja) {
    const s = ENT_REJA.get(k);
    if (s && s.delete(e) && !s.size) ENT_REJA.delete(k);
  }
  e.reja = null;
}
// las entidades que pueden chocar en (x, z)
const entRejaEn = (x, z) => ENT_REJA.get(entRejaClave(Math.floor(x / ENT_REJA_LADO), Math.floor(z / ENT_REJA_LADO)));
// la forma de choque de una copia de un prototipo (choque: la del prototipo) puesta en pos, girada y escalada. También
// la usan las piezas del terreno (mundo/terreno.js)
function formaDe(f, pos, giro, escala, eje) {
  if (!f) return null;
  const c = Math.cos(giro),
    s = Math.sin(giro),
    q = eje || UNO3, // (escala por ejes)
    kx = escala * q[0],
    kz = escala * q[2],
    mundo = (x, z) => [pos[0] + c * x * kx + s * z * kz, pos[2] - s * x * kx + c * z * kz],
    y0 = pos[1],
    top = pos[1] + f.alto * escala * q[1];
  if (f.cil) {
    const [x, z] = mundo(f.cil[0], f.cil[1]),
      r = f.cil[2] * Math.max(kx, kz);
    return { c: [x, z, r], y0, top, rad: r, px: pos[0], pz: pos[2] };
  }
  const [x0, x1, z0, z1] = f.caja,
    [x, z] = mundo((x0 + x1) / 2, (z0 + z1) / 2),
    hx = ((x1 - x0) / 2) * kx,
    hz = ((z1 - z0) / 2) * kz;
  return { o: [x, z, c, s, hx, hz], y0, top, rad: Math.hypot(hx, hz), px: pos[0], pz: pos[2] };
}
// un punto del mundo en el espacio de la caja girada
const entLocal = (o, x, z) => {
  const dx = x - o[0],
    dz = z - o[1];
  return [o[2] * dx - o[3] * dz, o[3] * dx + o[2] * dz];
};
const entDentro = (f, x, z) => {
  if (f.c) return Math.hypot(x - f.c[0], z - f.c[1]) < f.c[2] * 0.9;
  const [u, v] = entLocal(f.o, x, z);
  return Math.abs(u) < f.o[4] && Math.abs(v) < f.o[5];
};
// lo más alto sobre lo que se puede estar de pie en (x, z), o null
function entSuelo(x, z, y) {
  let top = null;
  const s = entRejaEn(x, z);
  if (!s) return null;
  for (const e of s) {
    if (!e.visible) continue;
    for (const f of e.formas || [e.forma]) {
      const t = formaSobre(f, x, z, y);
      if (t !== null && (top === null || t > top)) top = t;
    }
  }
  return top;
}
// empuja fuera de las entidades (r: el radio del personaje). Por encima (o por debajo) de una, no choca
function entChocar(nx, nz, y, r = 0.14) {
  const s = entRejaEn(nx, nz);
  if (s)
    for (const e of s) if (e.visible) for (const f of e.formas || [e.forma]) [nx, nz] = formaEmpujar(f, nx, nz, y, r);
  return [nx, nz];
}

/* ---------------- luz y sonido del prototipo ---------------- */
// opc.luz: { y, r, color: [r, g, b] (0–1), k, haz, parpadeo }; opc.sonido: { clase, y, r, vol } (ver mundo/vivos.js).
// Van en el origen del prototipo, a la altura y (escalada), mientras la entidad está visible
function entVivos(e) {
  entVivosQuitar(e);
  const o = protoDatos(e.proto).opc;
  if (!e.visible || (!o.luz && !o.sonido)) return;
  const k = e.escala * (e.eje ? e.eje[1] : 1),
    en = d => [e.pos[0], e.pos[1] + (d.y || 0) * k, e.pos[2]];
  e.vivos = [];
  if (o.luz) e.vivos.push(vivoLuz(en(o.luz), { ...o.luz, r: (o.luz.r || 2) * e.escala }));
  if (o.sonido) e.vivos.push(vivoSonido(en(o.sonido), o.sonido));
}
function entVivosQuitar(e) {
  if (e.vivos) for (const v of e.vivos) vivoQuitar(v);
  e.vivos = null;
}
// lo alto de una forma si (x, z) está encima y se puede subir desde y; si no, null
function formaSobre(f, x, z, y) {
  if (!f || Math.abs(x - f.px) > f.rad + 2 || Math.abs(z - f.pz) > f.rad + 2) return null;
  return y > f.top - 0.35 && entDentro(f, x, z) ? f.top : null;
}
// saca (nx, nz) de una forma (r: el radio del personaje). Por encima (o por debajo) de ella, no choca
function formaEmpujar(f, nx, nz, y, r = 0.14) {
  if (!f || Math.abs(nx - f.px) > f.rad + 2 || Math.abs(nz - f.pz) > f.rad + 2) return [nx, nz];
  if (y >= f.top - 0.15 || y + 0.45 < f.y0) return [nx, nz];
  if (f.c) {
    const dx = nx - f.c[0],
      dz = nz - f.c[1],
      d = Math.hypot(dx, dz),
      m = f.c[2] + r;
    return d < m && d > 1e-4 ? [f.c[0] + (dx / d) * m, f.c[1] + (dz / d) * m] : [nx, nz];
  }
  const o = f.o,
    [u, v] = entLocal(o, nx, nz),
    hx = o[4] + r,
    hz = o[5] + r;
  if (Math.abs(u) >= hx || Math.abs(v) >= hz) return [nx, nz];
  // sale por el lado más cercano y vuelve al mundo
  let a = u,
    b = v;
  if (hx - Math.abs(u) < hz - Math.abs(v)) a = Math.sign(u || 1) * hx;
  else b = Math.sign(v || 1) * hz;
  return [o[0] + o[2] * a + o[3] * b, o[1] - o[3] * a + o[2] * b];
}

/* ---------------- guardar y cargar ---------------- */
// cada mapa guarda su lista en el navegador (isla-ents1-<mapa>). Formato con versión, para poder cambiarlo sin perderla
const ENT_VERSION = 1,
  entClave = mapa => 'ents1-' + mapa,
  entGuardando = {};
let entCargando = false;
const r3 = v => Math.round(v * 1000) / 1000;
function entDatos(mapa) {
  return {
    version: ENT_VERSION,
    mapa,
    entidades: [...ENTS.values()]
      .filter(e => e.mapa === mapa && e.guardar)
      .map(
        e =>
          entRedOriginal(e.id) ?? {
            id: e.id,
            proto: e.proto,
            pos: e.pos.map(r3),
            giro: r3(e.giro),
            ...(e.giroX ? { giroX: r3(e.giroX) } : {}),
            ...(e.giroZ ? { giroZ: r3(e.giroZ) } : {}),
            escala: r3(e.escala),
            capa: e.capa,
            visible: e.visible,
            ...(e.eje ? { eje: e.eje.map(r3) } : {})
          }
      )
      .concat(entRedBorradas(mapa)), // (lo que cambiaron otros en la sala del online no se guarda: va lo de antes)
    // los ids de la lista de fábrica de ahora: al cargar, lo que se haya añadido a la fábrica después también sale
    fabrica: MAPAS[mapa] && MAPAS[mapa].entidades ? MAPAS[mapa].entidades().map(d => d.id) : undefined
  };
}
function entGuardarLuego(mapa) {
  if (entCargando || entGuardando[mapa] || (mapa === 'isla' && islaVisitando())) return; // (de visita: no es tuya)
  entGuardando[mapa] = setTimeout(() => {
    entGuardando[mapa] = 0;
    try {
      guardadoPoner(entClave(mapa), JSON.stringify(entDatos(mapa)));
    } catch (e) {}
  }, 500);
}
// al cerrar la página, lo que estuviera pendiente se guarda ya
addEventListener('pagehide', () => {
  for (const mapa in entGuardando)
    if (entGuardando[mapa]) {
      clearTimeout(entGuardando[mapa]);
      entGuardando[mapa] = 0;
      try {
        guardadoPoner(entClave(mapa), JSON.stringify(entDatos(mapa)));
      } catch (e) {}
    }
});
// pone las entidades de una lista (lo guardado o la de fábrica). Las que no se pueden poner se cuentan y se saltan
function entCargar(mapa, datos) {
  if (!datos || datos.version !== ENT_VERSION || !Array.isArray(datos.entidades))
    throw new Error('Eso no es una lista de entidades (versión ' + ENT_VERSION + ').');
  entBorrarMapa(mapa);
  entCargando = true;
  let fallos = 0;
  try {
    for (const d of datos.entidades)
      try {
        entCrear({ ...d, mapa });
        const n = +String(d.id).split('-').pop();
        if (n >= entSig) entSig = n + 1;
      } catch (e) {
        fallos++;
      }
  } finally {
    entCargando = false;
  }
  return fallos;
}
// al generar un mapa: lo guardado si lo hay; si no, la lista de fábrica
function entCargarMapa(mapa, fabrica) {
  let datos = null;
  try {
    datos = JSON.parse(guardadoLeer(entClave(mapa)) || 'null');
  } catch (e) {}
  if (datos && datos.version === ENT_VERSION) {
    const vistas = new Set(datos.fabrica || datos.entidades.map(d => d.id));
    datos.entidades.push(...fabrica.filter(d => !vistas.has(d.id)));
    return entCargar(mapa, datos);
  }
  return entCargar(mapa, { version: ENT_VERSION, entidades: fabrica });
}
// vuelve a la lista de fábrica y olvida lo guardado
function entReiniciar(mapa, fabrica) {
  clearTimeout(entGuardando[mapa]); // (un guardado pendiente lo volvería a escribir)
  entGuardando[mapa] = 0;
  try {
    guardadoQuitar(entClave(mapa));
  } catch (e) {}
  entCargar(mapa, { version: ENT_VERSION, entidades: fabrica });
}
