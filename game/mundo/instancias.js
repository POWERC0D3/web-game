/* ---- instancias: salas temporales que se generan al entrar y se borran al salir ----
   Una instancia es una zona más (MAPAS[id], temporal: true), pero sin archivo ni nada guardado: todo sale de su tipo
   (INST_TIPOS) y de una semilla. Con la misma semilla sale siempre lo mismo (con el online, el servidor solo tendría
   que repartir la semilla). Cada una ocupa un hueco lejos de todo (INST_Z0 + hueco × INST_PASO), así que no se pisan.
   - instCrear(tipo, semilla) la apunta (su plan: lo que decide la semilla) y la registra en MAPAS; aún no hay nada.
   - instEntrar(I) guarda por dónde has entrado (I.vuelta) y viaja a ella: al abrirla (instAbrir) se crea su terreno
     por celdas (la fuente de su tipo, en los hilos como los mundos) y sus entidades.
   - instSalir() te devuelve a donde entraste. Al quitarse la zona (zonaQuitar → instDejar) sales de I.dentro (quién
     está dentro); si no queda nadie, la instancia se borra entera (instOlvidar): terreno, entidades, mobs y su entrada
     en MAPAS. Si queda alguien, solo se descarga lo tuyo y sigue viva (su puerta abierta: puedes volver a la misma).
     Caerte o morir dentro también te saca.
   Para el online (aún no hay): instFicha(I) es lo que habría que repartir (tipo, semilla, quién está, cofres abiertos)
   e instDesdeFicha(f) la monta igual en el hueco que quede libre; todo sale de la semilla y de posiciones dentro de la
   instancia (instMancha), no del hueco. instHuella(I) resume lo generado para comprobarlo (/instancia igual).
   Un tipo: instTipo(clave, { nombre, lado (m, múltiplo de 16), plan(I) → lo que decide la semilla, fuente(I, T, c) →
   los datos de una celda (como genCelda), altura(I, x, z) (antes de que haya celdas), entrada(I) → [x, z],
   entidades(I) → [{ id, proto, pos, giro, escala }], sitios(I) → { nombre: [x, y, z] }, y para precalentarlas:
   protos (los de sus entidades y mobs) y piezas (los de las piezas de sus celdas) }). */
const INST = { lista: new Map(), sig: 1, huecos: 8, ultima: null, invitados: 0 };
const INST_Z0 = 6000,
  INST_PASO = 1000;
const INST_TIPOS = {};
function instTipo(clave, def) {
  INST_TIPOS[clave] = { clave, ...def };
}
const instSemilla = () => 1 + Math.floor(Math.random() * 99998);
// la instancia en la que estás (o null)
const instAqui = () => (MAPAS[ZONA.actual] && MAPAS[ZONA.actual].inst) || null;

/* ---------------- ayudas para los tipos ---------------- */
// azar con semilla (mulberry32): para el plan, que se hace de una vez y siempre en el mismo orden
function instAzar(semilla) {
  let s = (semilla | 0) * 2654435761;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// piezas (prototipos) repartidas por casillas de un lado fijo, contadas desde la esquina de la instancia: como mucho
// ruido suave (tpMancha) con la posición dentro de la instancia, no la del mundo: así sale igual en cualquier hueco
// (con el online, cada uno la tendría en el hueco que le quede libre)
const instMancha = (I, x, z, escala, k) => tpMancha(x - I.x, z - I.z, escala, k);
// una por casilla, en un sitio al azar de ella (fijo para la semilla). Cada celda se queda con las que caen dentro
// (cosa: 'nombre' → van como cosas de la celda, entidades con su id, para lo que da luz o se mueve)
function instPiezas(I, c, x0, z0, { casilla, prob, protos, escala = [0.8, 1.3], ok = () => true, sal = 0, cosa = '' }) {
  const X = I.x - I.lado / 2,
    Z = I.z - I.lado / 2,
    k = I.semilla * 31 + sal * 977,
    i0 = Math.floor((x0 - X) / casilla),
    i1 = Math.floor((x0 + TER_CELDA - X) / casilla),
    j0 = Math.floor((z0 - Z) / casilla),
    j1 = Math.floor((z0 + TER_CELDA - Z) / casilla);
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      if (tpAzar(i, j, k) > prob) continue;
      const x = X + (i + 0.15 + 0.7 * tpAzar(i, j, k + 1)) * casilla,
        z = Z + (j + 0.15 + 0.7 * tpAzar(i, j, k + 2)) * casilla;
      if (x < x0 || x >= x0 + TER_CELDA || z < z0 || z >= z0 + TER_CELDA || !ok(x, z)) continue;
      (cosa ? c.cosas : c.piezas).push({
        ...(cosa ? { tipo: 'ent', id: `${cosa}-${i}-${j}` } : {}),
        proto: protos[Math.floor(tpAzar(i, j, k + 3) * protos.length)],
        x,
        z,
        dy: -0.02,
        giro: Math.round(tpAzar(i, j, k + 4) * TAU * 1000) / 1000,
        escala: Math.round((escala[0] + (escala[1] - escala[0]) * tpAzar(i, j, k + 5)) * 1000) / 1000
      });
    }
}

/* ---------------- crear y borrar ---------------- */
function instCrear(tipo, semilla = instSemilla()) {
  const D = INST_TIPOS[tipo];
  if (!D) throw new Error(`No hay ningún tipo de instancia «${tipo}». Hay: ${Object.keys(INST_TIPOS).join(', ')}.`);
  const usados = new Set([...INST.lista.values()].map(I => I.hueco));
  let hueco = 0;
  while (usados.has(hueco)) hueco++;
  if (hueco >= INST.huecos) throw new Error('No caben más instancias a la vez.');
  const id = `inst-${INST.sig++}`,
    I = {
      id,
      tipo,
      semilla: semilla | 0,
      hueco,
      x: 0,
      z: INST_Z0 + hueco * INST_PASO,
      y: GY,
      lado: D.lado,
      T: null,
      plan: null,
      vuelta: null, // { zona, pos: [x, y, z] }: a dónde vuelves al salir
      abiertos: new Set(), // los cofres ya abiertos (por su número en plan.cofres)
      vistos: new Set(), // los cofres ocultos que ya han salido
      dentro: new Set(), // quién está dentro (yo, de nucleo/estado.js, y con el online los demás)
      anim: [], // lo que se está moviendo (la tapa de un cofre al abrirse…)
      creada: performance.now(),
      ms: { plan: 0 }
    };
  const t0 = performance.now();
  I.plan = D.plan ? D.plan(I) : null;
  I.ms.plan = Math.round((performance.now() - t0) * 10) / 10;
  INST.lista.set(id, I);
  const L = I.lado / 2;
  MAPAS[id] = {
    nombre: D.nombre,
    inst: I,
    temporal: true,
    dentro: (x, z) => Math.abs(x - I.x) < L + 40 && Math.abs(z - I.z) < L + 40,
    aparicion: () => instSitio(I, ...D.entrada(I)),
    sitios: () => ({ entrada: instSitio(I, ...D.entrada(I)), ...(D.sitios ? D.sitios(I) : {}) }),
    ruta: () => (D.ruta ? D.ruta(I) : [D.entrada(I)]),
    entidades: () => (D.entidades ? D.entidades(I) : []),
    generar: () => instAbrir(I),
    quitar: () => instCerrar(I),
    cargado: () => !!I.abierta
  };
  return I;
}
// la altura del suelo en un punto (de sus celdas si ya están; si no, del tipo)
function instAltura(I, x, z) {
  return (I.T && terrenoAltura(I.T, x, z)) ?? INST_TIPOS[I.tipo].altura(I, x, z);
}
const instSitio = (I, x, z) => [x, instAltura(I, x, z), z];
// abrirla: su terreno (celdas alrededor de ti, como un mundo) y sus entidades (sin guardar nada: son de paso)
function instAbrir(I) {
  const D = INST_TIPOS[I.tipo],
    n = I.lado / TER_CELDA,
    t0 = performance.now();
  I.abierta = true;
  // (sinTerreno: todo son entidades, como las plataformas sobre el vacío de «Orbes en el cielo»)
  if (!D.sinTerreno) {
    I.T = terrenoNuevo(I.id, I.x - I.lado / 2, I.z - I.lado / 2, {
      fuente: (T, c) => D.fuente(I, T, c),
      limites: [0, 0, n, n]
    });
    I.T.inst = I;
  }
  entCargar(I.id, {
    version: ENT_VERSION,
    entidades: [...MAPAS[I.id].entidades(), ...instCofresEnts(I)].map(d => ({ ...d, guardar: false }))
  });
  I.ms.abrir = Math.round((performance.now() - t0) * 10) / 10;
}
function instCerrar(I) {
  entBorrarMapa(I.id);
  if (I.T) terrenoQuitar(I.T);
  I.T = null;
  I.abierta = false;
}
// al irte (se quita su zona: mundo/zonas.js): si no queda nadie dentro se borra; si queda, solo se descarga lo tuyo
function instDejar(id) {
  const I = INST.lista.get(id);
  if (!I) return;
  I.dentro.delete(yo);
  if (!I.dentro.size) return instOlvidar(id);
  if (I.abierta) instCerrar(I);
  const D = INST_TIPOS[I.tipo];
  if (D.salir) D.salir(I);
}
// otros dentro, de mentira (para probar sin online: /instancia gente +n|-n). Si se van todos y tú no estás, se borra
function instGente(I, n) {
  if (n > 0) for (let k = 0; k < n; k++) I.dentro.add(`invitado-${++INST.invitados}`);
  else for (const q of [...I.dentro].filter(q => q !== yo).slice(0, -n)) I.dentro.delete(q);
  if (!I.dentro.size) instOlvidar(I.id);
}
// borrarla del todo
function instOlvidar(id) {
  const I = INST.lista.get(id);
  if (!I) return;
  if (I.abierta) instCerrar(I);
  const D = INST_TIPOS[I.tipo];
  if (D.salir) D.salir(I); // (lo suyo que no sea del mapa: su marcador en pantalla…)
  INST.lista.delete(id);
  delete MAPAS[id];
  INST.ultima = { id, tipo: I.tipo, semilla: I.semilla, s: Math.round((performance.now() - I.creada) / 100) / 10 };
}

/* ---------------- entrar y salir: sin pantalla de carga, por la luz ----------------
   La instancia se empieza a generar antes de entrar (instPreparar: al meter la llave en la puerta), alrededor de su
   entrada. Al cruzar, la pantalla se llena de luz (INST_LUZ.tapa), se cambia de zona, se espera a que lo de alrededor
   esté (normalmente ya está) y la luz se va. Salir es igual, hacia delante de la puerta. */
const INST_LUZ = { tapa: 0.35, destapa: 0.7, espera: 12, el: null };
// generar ya una zona alrededor del sitio al que vas (si otro terreno está cargado, solo lo de muy cerca: no se
// quitan sitio el uno al otro)
function instPreparar(nombre, x, z) {
  const m = MAPAS[nombre];
  if (!m) return;
  if (m.generar && !m.cargado()) m.generar();
  const T = (m.inst && m.inst.T) || (m.mundo && m.mundo.T);
  if (!T) return;
  T.foco = [x, z];
  T.radio = TERRENOS.some(o => o !== T) ? 4 : undefined;
}
function instSinFoco(nombre) {
  const m = MAPAS[nombre],
    T = m && ((m.inst && m.inst.T) || (m.mundo && m.mundo.T));
  if (T) (delete T.foco, delete T.radio);
}
function instViajar(destino, pos) {
  if (INST.viaje || ZONA.viaje || !MAPAS[destino]) return false;
  if (ED.on) edCerrar();
  if (MAP.on) mapaSalir(performance.now() + 1e4);
  closeMenu(false);
  vbCancelar(true);
  keys.clear();
  instPreparar(destino, pos[0], pos[2]);
  redPreparar(destino); // (y la sala del online a la que vas, si tiene)
  INST.viaje = { destino, pos, fase: 'tapa', t: 0, desde: [hero.x, hero.y, hero.z], listos: 0 };
  Snd.tone(300, 1200, 0.5, 0.03, 'sine');
  return true;
}
// (vuelta: a dónde se vuelve al salir; si no, adonde estás ahora o, desde otra instancia, a donde se entró a la primera)
function instEntrar(I, vuelta = null) {
  if (ZONA.viaje || INST.viaje) return false;
  const aqui = instAqui();
  I.vuelta = vuelta || (aqui ? aqui.vuelta : { zona: ZONA.actual, pos: [hero.x, hero.y, hero.z] });
  return instViajar(I.id, instSitio(I, ...INST_TIPOS[I.tipo].entrada(I)));
}
function instSalir() {
  const I = instAqui();
  if (!I || ZONA.viaje || INST.viaje) return false;
  const v = I.vuelta || { zona: 'isla', pos: null };
  if (!MAPAS[v.zona]) v.zona = 'isla';
  return instViajar(v.zona, v.pos || MAPAS[v.zona].aparicion());
}
function instLuz(k) {
  if (!INST_LUZ.el) {
    INST_LUZ.el = document.createElement('div');
    INST_LUZ.el.id = 'instLuz';
    document.body.appendChild(INST_LUZ.el);
  }
  INST_LUZ.el.style.opacity = k;
  INST_LUZ.el.style.display = k > 0 ? 'block' : 'none';
}
function instViajePaso(dt) {
  const V = INST.viaje;
  V.t += dt;
  // quieto mientras tanto
  if (V.fase !== 'destapa') {
    const [x, y, z] = V.fase === 'tapa' ? V.desde : V.llegada;
    Object.assign(hero, { x, y, z, vx: 0, vy: 0, vz: 0, gliding: false });
  }
  if (V.fase === 'tapa') {
    const k = Math.min(1, V.t / INST_LUZ.tapa);
    instLuz(k * k);
    if (k < 1) return;
    // todo luz: se cambia de zona (la de antes se quita; si era una instancia, se borra)
    const antes = ZONA.actual;
    ZONA.actual = V.destino;
    zonaQuitar(antes);
    instSinFoco(V.destino);
    const I = instAqui();
    if (I) {
      I.dentro.add(yo);
      if (I.dentro.size > 1)
        toast(I.dentro.size === 2 ? 'Hay alguien más dentro.' : `Hay ${I.dentro.size - 1} más dentro.`);
    }
    const [x, y, z] = V.pos;
    irA(x, (groundAt(x, z, y + 2) ?? y) - 0.4, z);
    cam.ty = hero.y;
    V.llegada = [hero.x, hero.y, hero.z];
    Object.assign(V, { fase: 'espera', t: 0 });
    return;
  }
  if (V.fase === 'espera') {
    const T = TERRENOS.find(
        T => T.limites && terDentro(T, Math.floor((hero.x - T.x) / TER_CELDA), Math.floor((hero.z - T.z) / TER_CELDA))
      ),
      listo = !T || (T.anillado && T.huecos === 0 && !terrenoEsperando(hero.x, hero.z));
    V.listos = listo ? V.listos + 1 : 0;
    if ((V.listos < 3 || V.t < 0.08) && V.t < INST_LUZ.espera) return;
    const g = groundAt(hero.x, hero.z, hero.y + 2);
    if (g !== null) hero.y = g;
    V.ms = Math.round(V.t * 1000);
    INST.msUltima = V.ms;
    Object.assign(V, { fase: 'destapa', t: 0 });
    Snd.chime();
    return;
  }
  const k = 1 - Math.min(1, V.t / INST_LUZ.destapa);
  instLuz(k * k);
  if (k <= 0) INST.viaje = null;
}
// caerte (o morir) dentro te saca (jugador/jugador.js: respawn)
function instMorir() {
  if (!instAqui()) return false;
  if (INST.viaje) return true;
  hero.vx = hero.vy = hero.vz = 0;
  instSalir();
  return true;
}

/* ---------------- cofres ----------------
   Los pone el plan de cada tipo (plan.cofres: [{ x, z, giro, premio }]): una caja y su tapa, que se abre con F. */
const INST_COFRE_ABRE = 0.7, // s en abrirse
  INST_COFRE_ANG = -1.95; // lo que gira la tapa (hacia atrás)
// dónde va la tapa de un cofre: en la bisagra, arriba y detrás de la caja
function instTapaPos(I, k) {
  const C = I.plan.cofres[k],
    y = instAltura(I, C.x, C.z);
  return [C.x - Math.sin(C.giro) * COFRE.fondo, y + COFRE.alto, C.z - Math.cos(C.giro) * COFRE.fondo];
}
function instCofresEnts(I) {
  const L = [];
  for (const [k, C] of ((I.plan && I.plan.cofres) || []).entries()) {
    if (C.oculto && !I.vistos.has(k)) continue; // (aún no ha salido: instCofreMostrar)
    const abierto = I.abiertos.has(k);
    L.push(
      { id: `${I.id}-cofre-${k}`, proto: 'cofre', pos: instSitio(I, C.x, C.z), giro: C.giro, escala: 1 },
      {
        id: `${I.id}-cofre-${k}-tapa`,
        proto: 'cofre_tapa',
        pos: instTapaPos(I, k),
        giro: C.giro,
        giroX: abierto ? INST_COFRE_ANG : 0,
        escala: 1
      }
    );
  }
  return L;
}
function instCofreCerca(I) {
  const L = (I.plan && I.plan.cofres) || [];
  for (let k = 0; k < L.length; k++)
    if (
      !I.abiertos.has(k) &&
      (!L[k].oculto || I.vistos.has(k)) &&
      Math.hypot(hero.x - L[k].x, hero.z - L[k].z) < 1.4 &&
      Math.abs(hero.y - instAltura(I, L[k].x, L[k].z)) < 1.5
    )
      return k;
  return -1;
}
// sacar un cofre oculto (un premio que se gana: «Orbes en el cielo»)
function instCofreMostrar(I, k) {
  if (I.vistos.has(k)) return;
  I.vistos.add(k);
  const ids = new Set([`${I.id}-cofre-${k}`, `${I.id}-cofre-${k}-tapa`]);
  for (const d of instCofresEnts(I)) if (ids.has(d.id)) entCrear({ ...d, mapa: I.id, guardar: false });
  const C = I.plan.cofres[k],
    p = [C.x, instAltura(I, C.x, C.z) + 0.3, C.z];
  for (let q = 0; q < 30; q++)
    fx(
      p,
      [(Math.random() - 0.5) * 3, Math.random() * 3, (Math.random() - 0.5) * 3],
      1,
      [39, 38, 49],
      0,
      -2,
      0.6,
      2.4,
      FXM.TITILA,
      1.2
    );
}
// (mio: lo abres tú y te llevas el premio; si no, lo ha abierto otro del online y solo se ve abrirse)
function instCofreAbrir(I, k, mio = true) {
  if (I.abiertos.has(k)) return;
  I.abiertos.add(k);
  if (mio) redCofre(I, k);
  I.anim.push({ tipo: 'cofre', k, t: 0, mio });
  Snd.tone(220, 330, 0.35, 0.04, 'triangle');
}
// lo que da un cofre al acabar de abrirse
function instPremio(I, k) {
  const C = I.plan.cofres[k],
    p = [C.x, instAltura(I, C.x, C.z) + 0.45, C.z];
  for (let q = 0; q < 26; q++)
    fx(
      p,
      [(Math.random() - 0.5) * 2, 2 + Math.random() * 2.5, (Math.random() - 0.5) * 2],
      1.1,
      [38, 48, 49],
      0,
      -5,
      0.5,
      2.4,
      FXM.TITILA,
      1.2
    );
  Snd.chime();
  if (C.premio === 'llave') llavesCambiar(1);
  toast(C.premio === 'llave' ? '¡Una llave!' : '¡Un puñado de cristales brillantes!');
}
// cada fotograma: lo que se mueve dentro (tapas que se abren)
function instPaso(dt) {
  if (INST.viaje) instViajePaso(dt);
  const I = instAqui();
  if (!I) return;
  const D = INST_TIPOS[I.tipo];
  if (D.paso && I.abierta) D.paso(I, dt);
  if (!I.anim.length) return;
  for (const a of I.anim) {
    a.t += dt;
    if (a.tipo === 'cofre') {
      const e = ENTS.get(`${I.id}-cofre-${a.k}-tapa`),
        f = Math.min(1, a.t / INST_COFRE_ABRE),
        u = 1 - (1 - f) ** 3;
      if (e) {
        e.giroX = INST_COFRE_ANG * u;
        entEstampar(e);
      }
      if (f >= 1) {
        a.fin = true;
        if (a.mio) instPremio(I, a.k);
      }
    }
  }
  I.anim = I.anim.filter(a => !a.fin);
}

/* ---------------- F dentro: la salida y los cofres ---------------- */
function instZona() {
  if (ZONA.viaje || ED.on) return null;
  const I = instAqui();
  if (!I) return puertaZona();
  const k = instCofreCerca(I);
  if (k >= 0) return 'inst:cofre:' + k;
  for (const e of ENTS.values())
    if (
      e.mapa === ZONA.actual &&
      e.proto === 'inst_salida' &&
      Math.hypot(hero.x - e.pos[0], hero.z - e.pos[2]) < 1.3 * e.escala &&
      Math.abs(hero.y - e.pos[1]) < 1.5
    )
      return 'inst:salir';
  return null;
}
const instTexto = z =>
  z === 'inst:salir'
    ? '<kbd>F</kbd> Salir de aquí'
    : z.startsWith('inst:cofre:')
      ? '<kbd>F</kbd> Abrir el cofre'
      : z.startsWith('inst:puerta:')
        ? puertaTexto()
        : '';
function instUsar(z) {
  const I = instAqui();
  if (z === 'inst:salir') instSalir();
  else if (I && z.startsWith('inst:cofre:')) instCofreAbrir(I, +z.split(':')[2]);
  else if (z.startsWith('inst:puerta:')) {
    const P = PUERTAS.get(z.split(':').slice(2).join(':'));
    if (P) puertaAbrir(P);
  }
}

/* ---------------- precalentar ---------------- */
// lo que una instancia hace solo la primera vez (hornear sus prototipos: protos en el principal, piezas en los hilos)
// se hace al arrancar, bajo la pantalla de carga (desde zonasArrancar). «nombre_*»: todos los que empiezan así
function instPrecalentar() {
  const t0 = performance.now(),
    D = Object.values(INST_TIPOS),
    nombres = L =>
      L.flatMap(n => (n.endsWith('*') ? Object.keys(PROTOS).filter(p => p.startsWith(n.slice(0, -1))) : [n])).filter(
        n => PROTOS[n]
      );
  for (const n of nombres([...D.flatMap(d => d.protos || []), 'llave', 'puerta_luz'])) protoDatos(n);
  const H = terHilos();
  if (H) for (const h of H) for (const n of nombres(D.flatMap(d => d.piezas || []))) terHiloProto(h, n);
  INST.msPrecalentar = Math.round(performance.now() - t0);
}

/* ---------------- para el online ---------------- */
// lo que habría que repartir de una instancia viva (lo demás sale de la semilla)
const instFicha = I => ({
  id: I.id,
  tipo: I.tipo,
  semilla: I.semilla,
  puerta: I.puerta || null,
  dentro: [...I.dentro],
  abiertos: [...I.abiertos],
  vistos: [...I.vistos]
});
// montarla igual a partir de su ficha (en el hueco libre que toque: da igual cuál)
function instDesdeFicha(f) {
  const I = instCrear(f.tipo, f.semilla);
  I.puerta = f.puerta;
  for (const k of f.abiertos) I.abiertos.add(k);
  for (const k of f.vistos) I.vistos.add(k);
  for (const q of f.dentro) if (q !== yo) I.dentro.add(q);
  return I;
}
// un resumen de todo lo que sale de la semilla: el plan y los datos de cada celda (alturas, materiales, piezas, cosas),
// con las posiciones respecto a la instancia. Dos instancias con la misma semilla deben dar la misma huella. (Los
// huecos solo se separan en z, muy lejos de todo: cualquier número dentro de la franja de la suya es una z)
function instHuella(I) {
  const D = INST_TIPOS[I.tipo],
    nums = [],
    txt = [],
    andar = v => {
      if (typeof v === 'number') nums.push(Math.round((Math.abs(v - I.z) < I.lado ? v - I.z : v) * 1000));
      else if (typeof v === 'string') txt.push(v.split(I.id).join('#'));
      else if (Array.isArray(v) || ArrayBuffer.isView(v)) v.forEach(w => andar(w));
      else if (v && typeof v === 'object') for (const k of Object.keys(v).sort()) andar(v[k]);
    };
  andar(I.plan);
  if (!D.sinTerreno) {
    const n = I.lado / TER_CELDA,
      T = { x: I.x - I.lado / 2, z: I.z - I.lado / 2 },
      M = (TER_N + 1) ** 2;
    for (let cz = 0; cz < n; cz++)
      for (let cx = 0; cx < n; cx++) {
        const c = { cx, cz, alt: new Float32Array(M), mat: new Uint8Array(M), piezas: [], cosas: [] };
        D.fuente(I, T, c);
        andar(c);
      }
  }
  andar(D.entidades ? D.entidades(I) : []);
  let h = 2166136261;
  for (const v of [
    ...nums,
    ...txt
      .join('|')
      .split('')
      .map(ch => ch.charCodeAt(0))
  ])
    h = Math.imul(h ^ (v | 0), 16777619);
  return { n: nums.length, huella: (h >>> 0).toString(16) };
}

/* ---------------- para medir (/instancia estado) ---------------- */
function instEstado() {
  const libres = espacioHuecos().reduce((s, [, n]) => s + n, 0);
  return {
    instancias: INST.lista.size,
    mapas: Object.keys(MAPAS).length,
    terrenos: TERRENOS.length,
    entidades: ENTS.size,
    mobs: MOBS.size,
    espacioLibre: libres,
    hilosEnCurso: TER_HILOS.enCurso.size
  };
}

/* ---------------- tipo de prueba: una llanura con pinos y rocas ---------------- */
// (la F0 del plan: probar crear, entrar, salir y borrar con el generador base)
instTipo('prueba', {
  nombre: 'Llanura de prueba',
  lado: 64,
  plan: I => ({
    gen: genNuevo({
      ...GEN_RECETAS.llano,
      pinos: 0.5,
      rocas: 0.4,
      semilla: I.semilla % 997,
      x: I.x,
      z: I.z,
      y: I.y,
      lado: I.lado
    })
  }),
  fuente: (I, T, c) => genCelda(I.plan.gen, T, c),
  altura: (I, x, z) => genAltura(I.plan.gen, x, z),
  entrada: I => [I.x, I.z + 1],
  entidades: I => [{ id: `${I.id}-salida`, proto: 'inst_salida', pos: instSitio(I, I.x, I.z - 3), giro: 0, escala: 1 }]
});
