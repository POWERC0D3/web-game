/* ---- mundos: terrenos grandes guardados en archivos del proyecto ----
   Un mundo es un terreno por celdas con su generador base (mundo/generador.js) y lo que se ha editado a mano encima,
   que se guarda por regiones de MUNDO_REGION × MUNDO_REGION celdas (128 m). En la carpeta del proyecto:
     mundos/indice.json                 ["nombre", …]: los mundos que hay
     mundos/<nombre>/mundo.json         { version, nombre, x, z (el centro), y, lado (m), gen (parámetros del
                                          generador), regiones (las que tienen archivo: "rx,rz") }
     mundos/<nombre>/r<rx>_<rz>.icr     'ICR1', cuántas (uint32) y cada celda editada: largo (uint32) + celda ICE2
                                          (ver celdaABinario en mundo/terreno.js)
   Al jugar, una celda sale de su región si está editada y si no del generador; las regiones se leen al acercarse
   (T.listo: mientras tanto el personaje espera sin caerse). Guardar (mundoGuardar) escribe las regiones cambiadas con
   el servidor de desarrollo (npm run serve: scripts/servir.mjs) o, si no está, en una carpeta que se elige (Chrome).
   Cada mundo es un mapa más (MAPAS[nombre]: /tp mapa <nombre>). El espacio para sus celdas se reserva al construir
   (como el del banco: TER_RESERVA), así que la primera vez el juego se recarga solo y te lleva al mundo. */
const MUNDO_VERSION = 1,
  MUNDO_REGION = 8,
  MUNDO_RUTA = 'mundos/',
  MUNDO_LADOS = [160, 320, 640, 1280, 2000];
const MUNDOS = {};
// el espacio de los anillos de terreno: el del banco, o el de un mundo si se ha pedido alguna vez (isla-terreno)
const TER_RESERVA = (() => {
  let mundos = false;
  try {
    mundos = localStorage.getItem('isla-terreno') === '1';
  } catch (e) {}
  return { n: Math.max(BANCO.n, mundos ? TER_ANILLO.celdas * BANCO_POR_CELDA : 0) };
})();
function terReservar() {
  try {
    localStorage.setItem('isla-terreno', '1');
  } catch (e) {}
}
const mundoRegion = (cx, cz) => [Math.floor(cx / MUNDO_REGION), Math.floor(cz / MUNDO_REGION)];
const mundoNombreValido = n => /^[a-z0-9][a-z0-9_-]{0,31}$/.test(n) && !['isla', 'prueba', 'banco'].includes(n);

/* ---------------- crear y registrar ---------------- */
// un mundo a partir de su mundo.json (o de uno nuevo): su generador y su entrada en MAPAS
function mundoRegistrar(meta) {
  const W = {
    meta,
    gen: genNuevo({ ...meta.gen, x: meta.x, z: meta.z, y: meta.y, lado: meta.lado }),
    T: null,
    regiones: new Map(), // "rx,rz" → null (tiene archivo, sin leer) | Map(clave de celda → celda editada)
    leyendo: new Set(), // regiones cuyo archivo se está leyendo
    cambiadas: new Set(), // regiones con algo sin guardar
    guardando: false
  };
  for (const k of meta.regiones || []) W.regiones.set(k, null); // (null: tiene archivo, sin leer)
  MUNDOS[meta.nombre] = W;
  const L = meta.lado / 2,
    alt = (x, z) => (W.T && terrenoAltura(W.T, x, z)) ?? genAltura(W.gen, x, z);
  MAPAS[meta.nombre] = {
    nombre: `Mundo «${meta.nombre}»`,
    mundo: W,
    dentro: (x, z) => Math.abs(x - meta.x) < L + 40 && Math.abs(z - meta.z) < L + 40,
    aparicion: () => [meta.x, alt(meta.x, meta.z + 1), meta.z + 1],
    sitios: () => {
      const q = meta.lado * 0.35,
        s = (dx, dz) => [meta.x + dx, alt(meta.x + dx, meta.z + dz) + 0.1, meta.z + dz];
      return { centro: s(0, 1), norte: s(0, -q), sur: s(0, q), este: s(q, 0), oeste: s(-q, 0) };
    },
    ruta: () => {
      const q = Math.min(meta.lado * 0.35, 80);
      return [
        [0, 0],
        [-q, -q],
        [q, -q],
        [q, q],
        [-q, q],
        [-q, -q],
        [0, 0]
      ].map(([dx, dz]) => [meta.x + dx, meta.z + dz]);
    },
    // un portal junto a la aparición, mirando hacia ella (para volver a tu isla o ir a otro continente: mundo/zonas.js)
    entidades: () => [
      {
        id: `${meta.nombre}-portal`,
        proto: 'portal',
        pos: [meta.x, alt(meta.x, meta.z - 3), meta.z - 3],
        giro: 0,
        escala: 1.2
      }
    ],
    generar: () => mundoAbrir(W),
    quitar: () => mundoCerrar(W),
    cargado: () => !!W.T
  };
  return W;
}
// uno nuevo, sin guardar todavía: lejos de todo (cada uno en su sitio, a 2,5 km del anterior)
function mundoNuevo(nombre, { lado = 320, receta = 'colinas', ...params } = {}) {
  if (!mundoNombreValido(nombre))
    throw new Error('Nombre no válido: minúsculas, números, - y _ (hasta 32), y no isla, prueba ni banco.');
  if (MUNDOS[nombre]) throw new Error(`Ya hay un mundo «${nombre}».`);
  if (!GEN_RECETAS[receta]) throw new Error(`No hay receta «${receta}». Hay: ${Object.keys(GEN_RECETAS).join(', ')}.`);
  lado = MUNDO_LADOS.reduce((a, b) => (Math.abs(b - lado) < Math.abs(a - lado) ? b : a));
  const k = Object.keys(MUNDOS).length,
    gen = { ...GEN_RECETAS[receta] };
  for (const p in params) if (p in GEN_PARAMS) gen[p] = +params[p];
  return mundoRegistrar({
    version: MUNDO_VERSION,
    nombre,
    x: 4000 + 2500 * k,
    z: 0,
    y: GY,
    lado,
    gen,
    regiones: [],
    nuevo: true
  });
}
// cambiar parámetros del generador (lo no editado sale de nuevo con ellos)
function mundoGenerador(W, params) {
  for (const p in params) {
    if (!(p in GEN_PARAMS)) throw new Error(`No hay parámetro «${p}». Hay: ${Object.keys(GEN_PARAMS).join(', ')}.`);
    W.meta.gen[p] = +params[p];
  }
  W.gen = genNuevo({ ...W.meta.gen, x: W.meta.x, z: W.meta.z, y: W.meta.y, lado: W.meta.lado });
  W.metaCambiada = true;
  if (W.T) {
    mundoCerrar(W);
    mundoAbrir(W);
  }
}

/* ---------------- abrir: el terreno y sus regiones ---------------- */
function mundoAbrir(W) {
  if (TER_RESERVA.n < TER_ANILLO.celdas * BANCO_POR_CELDA) {
    // (sin espacio: se pide para la próxima vez y se recarga; al volver, se va al mundo: ver mundosLeer)
    terReservar();
    try {
      globalThis.sessionStorage.setItem('isla-mundo-ir', W.meta.nombre);
    } catch (e) {}
    setTimeout(() => location.reload(), 800);
    throw new Error('Reservando espacio para los mundos: el juego se recarga y te lleva allí.');
  }
  const { meta } = W,
    n = meta.lado / TER_CELDA;
  W.T = terrenoNuevo(meta.nombre, meta.x - meta.lado / 2, meta.z - meta.lado / 2, {
    fuente: (T, c) => mundoFuente(W, T, c),
    limites: [0, 0, n, n],
    listo: (T, cx, cz) => mundoListo(W, cx, cz),
    alEditar: (T, c) => mundoEditada(W, c)
  });
  W.T.mundo = W;
  entCargarMapa(meta.nombre, MAPAS[meta.nombre].entidades());
}
function mundoCerrar(W) {
  entBorrarMapa(W.meta.nombre);
  if (W.T) terrenoQuitar(W.T);
  W.T = null;
}
// ¿se puede dar ya esta celda? Si su región tiene archivo y no se ha leído, se empieza a leer
function mundoListo(W, cx, cz) {
  const k = mundoRegion(cx, cz).join(',');
  if (!W.regiones.has(k)) return true; // (sin archivo: todo del generador)
  const r = W.regiones.get(k);
  if (r === null) mundoLeerRegion(W, k);
  return r instanceof Map && !W.leyendo.has(k);
}
async function mundoLeerRegion(W, k) {
  if (W.leyendo.has(k)) return;
  W.leyendo.add(k);
  const [rx, rz] = k.split(','),
    celdas = new Map();
  try {
    const r = await fetch(`${MUNDO_RUTA}${W.meta.nombre}/r${rx}_${rz}.icr`, { cache: 'no-store' });
    if (r.ok) for (const c of regionDeBinario(await r.arrayBuffer())) celdas.set(terClave(c.cx, c.cz), c);
    else W.fallos = (W.fallos || 0) + 1;
  } catch (e) {
    W.fallos = (W.fallos || 0) + 1;
  }
  // (si ya se editó algo de esta región mientras se leía, lo editado manda)
  const antes = W.regiones.get(k);
  if (antes instanceof Map) for (const [ck, c] of antes) celdas.set(ck, c);
  W.regiones.set(k, celdas);
  W.leyendo.delete(k);
}
// los datos de una celda: los editados (de su región) o los del generador
function mundoFuente(W, T, c) {
  const r = W.regiones.get(mundoRegion(c.cx, c.cz).join(',')),
    e = r instanceof Map && r.get(terClave(c.cx, c.cz));
  if (!e) return genCelda(W.gen, T, c);
  c.alt.set(e.alt);
  c.mat.set(e.mat);
  c.agua = e.agua ? e.agua.slice() : null;
  c.piezas = e.piezas.map(p => ({ ...p }));
  c.cosas = e.cosas.map(d => JSON.parse(JSON.stringify(d)));
  c.editada = true;
  r.set(terClave(c.cx, c.cz), c); // (desde ahora, lo que se edite es esta)
}
// una celda editada: pasa a su región (si la región no estaba, se crea; si tenía archivo sin leer, se lee igual)
function mundoEditada(W, c) {
  const k = mundoRegion(c.cx, c.cz).join(',');
  let r = W.regiones.get(k);
  if (!(r instanceof Map)) {
    const leer = r === null;
    r = new Map();
    W.regiones.set(k, r);
    if (leer) mundoLeerRegion(W, k);
  }
  r.set(terClave(c.cx, c.cz), c);
  c.editada = true;
  W.cambiadas.add(k);
}
// cuántas celdas editadas y cuántas regiones sin guardar
function mundoInfo(W) {
  let ed = 0;
  for (const r of W.regiones.values()) if (r instanceof Map) ed += r.size;
  return { editadas: ed, sinGuardar: W.cambiadas.size + (W.metaCambiada || W.meta.nuevo ? 1 : 0) };
}

/* ---------------- archivos ---------------- */
function regionABinario(celdas) {
  const bs = celdas.map(c => new Uint8Array(celdaABinario(c))),
    largo = 8 + bs.reduce((s, b) => s + 4 + b.length, 0),
    buf = new Uint8Array(largo),
    dv = new DataView(buf.buffer);
  [73, 67, 82, 49].forEach((b, k) => dv.setUint8(k, b));
  dv.setUint32(4, bs.length, true);
  let o = 8;
  for (const b of bs) {
    dv.setUint32(o, b.length, true);
    buf.set(b, o + 4);
    o += 4 + b.length;
  }
  return buf;
}
function regionDeBinario(buf) {
  const dv = new DataView(buf);
  if (String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3)) !== 'ICR1')
    throw new Error('No es una región de mundo (ICR1).');
  const n = dv.getUint32(4, true),
    L = [];
  let o = 8;
  for (let k = 0; k < n; k++) {
    const l = dv.getUint32(o, true);
    L.push(celdaDeBinario(buf.slice(o + 4, o + 4 + l)));
    o += 4 + l;
  }
  return L;
}
// escribir un archivo de la carpeta mundos/: con el servidor de desarrollo o, si no está, en la carpeta elegida
let mundoCarpeta = null;
async function mundoEscribir(ruta, datos) {
  try {
    const r = await fetch('/__guardar/' + MUNDO_RUTA + ruta, { method: 'PUT', body: datos });
    if (r.ok) return 'servidor';
  } catch (e) {}
  if (!globalThis.showDirectoryPicker)
    throw new Error(
      'No se puede guardar aquí: abre el juego con «npm run serve» (o en Chrome, para elegir la carpeta).'
    );
  if (!mundoCarpeta) mundoCarpeta = await globalThis.showDirectoryPicker({ id: 'isla-mundos', mode: 'readwrite' });
  let dir = mundoCarpeta;
  const partes = ruta.split('/');
  for (const p of partes.slice(0, -1)) dir = await dir.getDirectoryHandle(p, { create: true });
  const w = await (await dir.getFileHandle(partes.at(-1), { create: true })).createWritable();
  await w.write(datos);
  await w.close();
  return 'carpeta';
}
// guardar lo cambiado de un mundo: sus regiones cambiadas, su mundo.json y el índice
async function mundoGuardar(W) {
  if (W.guardando) throw new Error('Ya se está guardando.');
  W.guardando = true;
  try {
    const n = W.meta.nombre,
      hechas = [...W.cambiadas];
    let como = '';
    if (hechas.some(k => W.leyendo.has(k))) throw new Error('Aún se está leyendo una región: prueba en un momento.');
    for (const k of hechas) {
      const r = W.regiones.get(k);
      if (!(r instanceof Map)) continue;
      const [rx, rz] = k.split(',');
      como = await mundoEscribir(`${n}/r${rx}_${rz}.icr`, regionABinario([...r.values()]));
      W.cambiadas.delete(k);
    }
    const meta = { ...W.meta, regiones: [...W.regiones.keys()] };
    delete meta.nuevo;
    como = await mundoEscribir(`${n}/mundo.json`, JSON.stringify(meta, null, 1));
    W.meta.nuevo = false;
    W.metaCambiada = false;
    W.meta.regiones = meta.regiones;
    await mundoEscribir('indice.json', JSON.stringify(Object.keys(MUNDOS).filter(k => !MUNDOS[k].meta.nuevo)));
    return { regiones: hechas.length, como };
  } finally {
    W.guardando = false;
  }
}
// al empezar: los mundos que hay en mundos/indice.json (sin archivo, ninguno)
async function mundosLeer() {
  let lista = [];
  try {
    const r = await fetch(MUNDO_RUTA + 'indice.json', { cache: 'no-store' });
    if (r.ok) lista = await r.json();
  } catch (e) {}
  for (const nombre of lista)
    try {
      const r = await fetch(`${MUNDO_RUTA}${nombre}/mundo.json`, { cache: 'no-store' });
      if (!r.ok) continue;
      const meta = await r.json();
      if (meta.version === MUNDO_VERSION && !MUNDOS[nombre]) mundoRegistrar(meta);
    } catch (e) {}
  // tras recargar para reservar espacio: al acabar la entrada, al mundo que se pidió
  let ir = null;
  try {
    ir = globalThis.sessionStorage.getItem('isla-mundo-ir');
    globalThis.sessionStorage.removeItem('isla-mundo-ir');
  } catch (e) {}
  if (!ir || !MUNDOS[ir]) return;
  const t = setInterval(() => {
    if (!G || ENTRADA.fase !== '') return;
    clearInterval(t);
    try {
      zonaIr(ir);
    } catch (e) {}
  }, 300);
}
mundosLeer();
// el mundo en el que está un punto (o null)
function mundoEn(x, z) {
  const k = mapaEn(x, z);
  return (MAPAS[k] && MAPAS[k].mundo) || null;
}
