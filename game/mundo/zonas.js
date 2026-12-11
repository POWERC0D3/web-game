/* ---- zonas: tu isla y los continentes, cada uno por separado ----
   Una zona es un mapa de MAPAS: «isla» (tu isla propia), cada mundo (un continente, ver mundo/mundos.js) y los de
   pruebas. Dentro de una zona todo es continuo (celdas que se cargan solas alrededor); entre zonas se viaja con una
   pantalla de carga (ui/viaje.js) y la zona que dejas se quita entera: su terreno, sus entidades, sus mobs y sus
   cosas vivas (lo editado de un mundo se queda en sus datos, en memoria, hasta que se guarde).
   Tu isla propia = la plantilla (la isla de siempre, construida al arrancar) + tus entidades encima, guardadas en el
   navegador (isla-ents1-isla, como las de cualquier mapa: ver mundo/entidades.js) y puestas al arrancar.
   Se viaja con zonaIr(nombre): desde el portal (F junto a él), /tp world, /world go. Si se cambia de zona de otra
   forma (volver a base con B, /tp a unas coordenadas), zonaPaso lo nota y quita la zona de antes igual. */
const ZONA = {
  actual: 'isla',
  msCarga: 0, // lo que tardó la última llegada en estar lista
  viaje: null // { destino, sitio, fase: 'tapa' | 'carga' | 'destapa', t, k (0–1: lo tapada que está la pantalla), … }
};
const ZONA_TAPA = 0.35, // s en taparse la pantalla
  ZONA_DESTAPA = 0.6, // y en destaparse al llegar
  ZONA_ESPERA = 20; // s como mucho esperando a que esté listo lo de alrededor

// la lista de fábrica de tu isla: el portal (en el claro al este de la plaza, mirando hacia ella)
const ZONA_PORTAL_ISLA = [7.4, 1.4, -1.46];
MAPAS.isla.entidades = () => [
  {
    id: 'isla-portal',
    proto: 'portal',
    pos: [ZONA_PORTAL_ISLA[0], GY, ZONA_PORTAL_ISLA[1]],
    giro: ZONA_PORTAL_ISLA[2],
    escala: 1.2
  }
];
// al arrancar: tus entidades sobre la plantilla
function zonasArrancar() {
  try {
    entCargarMapa('isla', MAPAS.isla.entidades());
  } catch (e) {
    console.warn('Entidades de la isla:', e);
  }
  ZONA.actual = mapaEn(hero.x, hero.z);
  bajadaPrecalentar(); // (aún bajo la pantalla de carga: lo que el mundo de abajo hace solo la primera vez)
  instPrecalentar(); // (y lo de las instancias)
}

// quitar una zona entera (la isla no: es la plantilla, siempre está)
function zonaQuitar(nombre) {
  const m = MAPAS[nombre];
  if (!m || nombre === 'isla') return;
  if (m.quitar && m.cargado && m.cargado()) m.quitar();
  mobBorrarTodos(nombre);
  entBorrarMapa(nombre);
  if (MM.T && !TERRENOS.includes(MM.T)) Object.assign(MM, { T: null, img: null, ctx: null, hecha: null, cola: [] }); // (la imagen del mapa)
  G.marks = null;
  if (m.temporal) instDejar(nombre); // (una instancia no se guarda: se borra al quedar vacía, ver mundo/instancias.js)
}
// cada fotograma: si has cambiado de zona sin pasar por zonaIr, se quita la de antes (y se genera la nueva si hace falta)
function zonaPaso(dt) {
  if (ZONA.viaje) return zonaViajePaso(dt);
  const aqui = mapaEn(hero.x, hero.z);
  if (aqui === ZONA.actual) return;
  const antes = ZONA.actual;
  ZONA.actual = aqui;
  zonaQuitar(antes);
  const m = MAPAS[aqui];
  if (m.generar && !m.cargado()) m.generar();
}

/* ---------------- el viaje ---------------- */
// ir a una zona (o a un sitio [x, y, z] de ella): pantalla de carga, se quita la de ahora, se pone la nueva y, cuando
// lo de alrededor está listo, bajas del cielo como al empezar. En la misma zona, sin pantalla
function zonaIr(nombre, sitio = null) {
  const m = MAPAS[nombre];
  if (!m) throw new Error(`No hay ninguna zona «${nombre}».`);
  if (ZONA.viaje) return false;
  if (nombre === ZONA.actual && nombre === mapaEn(hero.x, hero.z) && (!m.cargado || m.cargado())) {
    const [x, y, z] = sitio || m.aparicion();
    irA(x, y, z);
    return false;
  }
  if (ED.on) edCerrar();
  if (MAP.on) mapaSalir(performance.now() + 1e4);
  closeMenu(false);
  vbCancelar(true);
  keys.clear();
  ZONA.viaje = { destino: nombre, sitio, fase: 'tapa', t: 0, k: 0, desde: [hero.x, hero.y, hero.z], huecos: 0 };
  viajeMostrar(m.nombre);
  Snd.tone(300, 900, 0.6, 0.025, 'sine');
  return true;
}
function zonaViajePaso(dt) {
  const V = ZONA.viaje;
  V.t += dt;
  // quieto mientras tanto (donde estaba al salir y, ya en la nueva, en su sitio)
  const [x, y, z] = V.fase === 'tapa' ? V.desde : V.llegada || V.desde;
  if (V.fase !== 'destapa') Object.assign(hero, { x, y, z, vx: 0, vy: 0, vz: 0, gliding: false });
  if (V.fase === 'tapa') {
    V.k = Math.min(1, V.t / ZONA_TAPA);
    viajeDibujar(V.k, 0, '');
    if (V.k < 1) return;
    // tapada: fuera la de ahora, dentro la nueva
    const m = MAPAS[V.destino],
      antes = ZONA.actual;
    ZONA.actual = V.destino;
    zonaQuitar(antes);
    try {
      if (m.generar && !m.cargado()) m.generar();
    } catch (e) {
      // (si no se puede abrir, se avisa en la pantalla de carga)
      viajeDibujar(1, 0, e.message || String(e));
      ZONA.viaje = null;
      return;
    }
    const [sx, sy, sz] = V.sitio || m.aparicion();
    irA(sx, sy, sz);
    V.llegada = [hero.x, hero.y, hero.z];
    Object.assign(V, { fase: 'carga', t: 0, listos: 0 });
    return;
  }
  if (V.fase === 'carga') {
    // listo cuando no queda ningún hueco a la vista y hay suelo bajo los pies (y unos fotogramas más, para que se
    // ordene lo nuevo)
    const T = TERRENOS.find(
        T => T.limites && terDentro(T, Math.floor((hero.x - T.x) / TER_CELDA), Math.floor((hero.z - T.z) / TER_CELDA))
      ),
      huecos = T ? T.huecos : 0;
    V.huecos = Math.max(V.huecos, huecos);
    const f = T ? (V.huecos ? 1 - huecos / V.huecos : 0) : 1,
      listo = (!T || (T.anillado && huecos === 0 && !terrenoEsperando(hero.x, hero.z))) && V.t > 0.15;
    V.listos = listo ? V.listos + 1 : 0;
    viajeDibujar(1, f, '');
    if (V.listos < 4 && V.t < ZONA_ESPERA) return;
    // llegas: la pantalla se destapa con el mundo en un radio de 1 y bajas del cielo; luego se abre hasta tu radio
    const suelo = groundAt(hero.x, hero.z, hero.y + 2);
    if (suelo !== null) hero.y = suelo;
    Object.assign(ENTRADA, { fase: 'espera', r: 1, t: 0 });
    entradaEmpezar();
    ZONA.msCarga = Math.round(V.t * 1000); // (lo que tardó en estar listo, ya tapada la pantalla)
    Object.assign(V, { fase: 'destapa', t: 0 });
    Snd.chime();
    return;
  }
  V.k = 1 - Math.min(1, V.t / ZONA_DESTAPA);
  viajeDibujar(V.k, 1, '');
  if (V.k > 0) return;
  viajeOcultar();
  ZONA.viaje = null;
}
