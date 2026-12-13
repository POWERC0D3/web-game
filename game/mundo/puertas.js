/* ---- puertas de instancia: una puerta grande con candado que, con una llave, abre una instancia ----
   La puerta es una entidad como cualquiera (proto 'puerta_instancia': el marco): se pone, se mueve y se guarda con el
   mapa. Lo que se mueve lo pone este archivo a su lado, sin guardar: dos hojas, el candado y, al abrirla, la llave y
   la luz de dentro (ids «<marco>~hoja-i», …). Cada medio segundo se buscan los marcos de lo cargado (puertasBuscar).
   Con una llave, F delante: la llave va al candado y gira, el candado cae, las hojas se abren hacia dentro y sale la
   luz; en ese momento se crea la instancia (puertaAbrir). Abierta, cruzar la luz por delante te mete en ella; sigue
   abierta mientras la instancia viva (cualquiera que la encuentre abierta entra en la misma) y se cierra sola cuando
   se borra. Las llaves (LLAVES.n) se guardan en el navegador y se ven arriba a la derecha (llavesHud). */
const LLAVES = { n: 0, el: null };
try {
  LLAVES.n = Math.max(0, +guardadoLeer('llaves') || 0);
} catch (e) {}
const PUERTAS = new Map(); // id del marco → { id, e, estado: 'cerrada' | 'abriendo' | 'abierta' | 'cerrando', t, inst, … }
const PUERTA_T = { llave: 0.8, gira: 0.5, cae: 0.6, abre: 1.2, cierra: 1.0 },
  PUERTA_ABRE = 1.75; // lo que giran las hojas (rad)
let puertasT = 0;

/* ---------------- llaves ---------------- */
function llavesCambiar(d) {
  LLAVES.n = Math.max(0, LLAVES.n + d);
  try {
    guardadoPoner('llaves', String(LLAVES.n));
  } catch (e) {}
  llavesHud(true);
}
function llavesHud(destello = false) {
  if (!LLAVES.el) {
    LLAVES.el = document.createElement('div');
    LLAVES.el.id = 'llaves';
    document.body.appendChild(LLAVES.el);
  }
  const gemas = Number(guardadoJSON('meridiano', null)?.n) || 0;
  const html = `<i></i>${LLAVES.n}` + (gemas ? ' · ◆ ' + gemas : '');
  LLAVES.el.title = 'Llaves · Gemas del Meridiano';
  if (LLAVES.html !== html) LLAVES.el.innerHTML = LLAVES.html = html;
  LLAVES.el.classList.toggle('on', gemas > 0 || LLAVES.n > 0 || !!G.zone?.startsWith?.('inst:puerta'));
  if (destello) {
    LLAVES.el.classList.remove('brilla');
    void LLAVES.el.offsetWidth;
    LLAVES.el.classList.add('brilla');
  }
}

/* ---------------- montar las piezas ---------------- */
// un punto de la puerta (x a la derecha, y arriba, z hacia delante) en el mundo
function puertaMundo(e, x, y, z) {
  const c = Math.cos(e.giro),
    s = Math.sin(e.giro),
    k = e.escala;
  return [e.pos[0] + (c * x + s * z) * k, e.pos[1] + y * k, e.pos[2] + (-s * x + c * z) * k];
}
// y al revés: (x, z) de un punto del mundo respecto a la puerta
function puertaLocal(e, x, z) {
  const c = Math.cos(e.giro),
    s = Math.sin(e.giro),
    dx = (x - e.pos[0]) / e.escala,
    dz = (z - e.pos[2]) / e.escala;
  return [c * dx - s * dz, s * dx + c * dz];
}
const puertaParte = (P, n) => ENTS.get(`${P.id}~${n}`);
function puertaPoner(P, nombre, proto, pos, giro, extra = {}) {
  const id = `${P.id}~${nombre}`;
  if (ENTS.has(id)) entBorrar(id, false);
  return entCrear({ proto, pos, giro, escala: P.e.escala, id, mapa: P.e.mapa, guardar: false, ...extra });
}
// las hojas a un ángulo de apertura (0 cerrada)
function puertaHojas(P, a, formar = false) {
  const { e } = P;
  for (const [n, g] of [
    ['hoja-i', e.giro + a],
    ['hoja-d', e.giro + Math.PI - a]
  ]) {
    const h = puertaParte(P, n);
    if (!h) continue;
    if (formar) entCambiar(h.id, { giro: g });
    else {
      h.giro = g;
      entEstampar(h);
    }
  }
}
function puertaMontar(e) {
  const P = PUERTAS.get(e.id) || { id: e.id, estado: 'cerrada', t: 0, inst: null };
  P.e = e;
  P.firma = puertaFirma(e);
  PUERTAS.set(e.id, P);
  const { hw } = PUERTA_DIM;
  puertaPoner(P, 'hoja-i', 'puerta_hoja', puertaMundo(e, -hw, 0, 0), e.giro);
  puertaPoner(P, 'hoja-d', 'puerta_hoja', puertaMundo(e, hw, 0, 0), e.giro + Math.PI);
  puertaPoner(P, 'candado', 'candado', puertaMundo(e, 0, 1.0, 0.1), e.giro, { choca: false });
  // ¿sigue viva su instancia? Abierta. Si se acaba de borrar (vuelves de ella), se cierra delante de ti
  const viva = P.inst && INST.lista.has(P.inst);
  if (viva || P.estado === 'abierta' || P.estado === 'abriendo') {
    puertaAbierta(P);
    if (!viva) Object.assign(P, { estado: 'abierta', t: -1.2, cerrar: true });
  } else P.estado = 'cerrada';
  return P;
}
function puertaAbierta(P) {
  P.estado = 'abierta';
  puertaHojas(P, PUERTA_ABRE, true);
  const c = puertaParte(P, 'candado');
  if (c) entCambiar(c.id, { visible: false });
  puertaPoner(P, 'luz', 'puerta_luz', puertaMundo(P.e, 0, 0, 0), P.e.giro, { choca: false });
}
function puertaDesmontar(P) {
  for (const n of ['hoja-i', 'hoja-d', 'candado', 'llave', 'luz'])
    if (puertaParte(P, n)) entBorrar(`${P.id}~${n}`, false);
  P.e = null;
}
// los marcos de lo cargado (cada medio segundo): montar los nuevos (o los movidos) y desmontar los que ya no están
const puertaFirma = e => [...e.pos, e.giro, e.escala].map(v => v.toFixed(3)).join(',');
function puertasBuscar() {
  for (const e of ENTS.values())
    if (e.proto === 'puerta_instancia') {
      const P = PUERTAS.get(e.id);
      if (P?.e !== e || P.firma !== puertaFirma(e)) puertaMontar(e);
    }
  for (const P of PUERTAS.values()) if (P.e && ENTS.get(P.id) !== P.e) puertaDesmontar(P);
}

/* ---------------- abrir, entrar, cerrar ---------------- */
// el tipo de instancia de una puerta y su semilla: con azar propio de la puerta (por su id, el tramo de 10 minutos del
// reloj común y cuántas veces se ha abierto; compartido/instancias.js). Con el online lo sortea el servidor con la
// misma cuenta (red/instancias-red.js); más adelante, que lo pueda decir la puerta
const PUERTA_TIPOS = TIPOS_PUERTA;
function puertaSorteo(P) {
  P.veces = (P.veces || 0) + 1;
  return sorteoPuerta(MUNDO_SEMILLA, P.id, ahoraComun(), P.veces);
}
function puertaAbrir(P) {
  if (P.estado !== 'cerrada') return;
  if (LLAVES.n <= 0) {
    toast('Cerrada con candado: hace falta una llave.');
    Snd.tone(160, 120, 0.18, 0.05, 'square');
    return;
  }
  llavesCambiar(-1);
  Object.assign(P, { estado: 'abriendo', t: 0, fase: 'llave', desde: [hero.x, hero.y + 0.55, hero.z] });
  // con el online la instancia la sortea y la crea el servidor (llega por el estado: puertasRed); sin él, aquí
  if (!redPuertaAbrir(P)) {
    const { tipo, semilla } = puertaSorteo(P);
    puertaInstancia(P, tipo, semilla);
  }
  puertaPoner(P, 'llave', 'llave', P.desde, P.e.giro + Math.PI / 2, { choca: false });
  Snd.tone(600, 900, 0.25, 0.03, 'triangle');
}
// la instancia de una puerta (sala: la del online, si la tiene)
function puertaInstancia(P, tipo, semilla, sala = null) {
  const I = instCrear(tipo, semilla);
  I.puerta = P.id;
  I.sala = sala;
  P.inst = I.id;
  // (se empieza a generar ya, alrededor de su entrada: al cruzar, casi todo está hecho)
  const [ex, ez] = INST_TIPOS[I.tipo].entrada(I);
  instPreparar(I.id, ex, ez);
  return I;
}
// la abre otro (llega por el online): sin llave, el candado cae y las hojas se abren
function puertaAbrirOtro(P) {
  if (P.estado === 'cerrada')
    Object.assign(P, { estado: 'abriendo', t: PUERTA_T.llave + PUERTA_T.gira + PUERTA_T.cae });
  else if (P.estado === 'cerrando') puertaAbierta(P);
  P.t = Math.max(P.t, 0);
}
// el sitio delante de la puerta, mirando a ella (donde vuelves al salir)
const puertaDelante = P => {
  const [x, y, z] = puertaMundo(P.e, 0, 0, 1.6);
  return [x, Math.max(y, groundAt(x, z, y + 2) ?? y), z];
};
function puertaEntrar(P) {
  const I = INST.lista.get(P.inst);
  if (!I) return;
  I.vuelta = { zona: P.e.mapa, pos: puertaDelante(P) };
  instEntrar(I, I.vuelta);
}

/* ---------------- cada fotograma ---------------- */
function puertasPaso(dt) {
  puertasRed();
  puertasT -= dt;
  if (puertasT <= 0) {
    puertasT = 0.5;
    puertasBuscar();
  }
  for (const P of PUERTAS.values()) {
    if (!P.e) continue;
    P.t += dt;
    if (P.estado === 'abriendo') puertaAnimar(P, dt);
    else if (P.estado === 'abierta') {
      if (P.cerrar && P.t > 0) Object.assign(P, { estado: 'cerrando', t: 0, cerrar: false });
      else if (P.inst && !INST.lista.has(P.inst) && !P.cerrar) Object.assign(P, { estado: 'cerrando', t: 0 });
      else puertaCruzar(P);
    } else if (P.estado === 'cerrando') {
      const f = Math.min(1, P.t / PUERTA_T.cierra);
      puertaHojas(P, PUERTA_ABRE * (1 - f * f));
      if (f >= 1) {
        puertaHojas(P, 0, true);
        if (puertaParte(P, 'luz')) entBorrar(`${P.id}~luz`, false);
        const c = puertaParte(P, 'candado');
        if (c) entCambiar(c.id, { visible: true, pos: puertaMundo(P.e, 0, 1.0, 0.1), giroZ: 0 });
        Object.assign(P, { estado: 'cerrada', inst: null });
        Snd.tone(140, 90, 0.3, 0.06, 'sine');
      }
    }
  }
  llavesHud();
}
// abierta: cruzar el hueco de delante hacia dentro te mete en la instancia
function puertaCruzar(P) {
  if (ZONA.viaje || !P.inst || hero.y > P.e.pos[1] + 1.5) return;
  const [u, v] = puertaLocal(P.e, hero.x, hero.z),
    antes = P.v;
  P.v = Math.abs(u) < PUERTA_DIM.hw ? v : null;
  if (antes != null && P.v != null && antes > 0.05 && P.v <= 0.05) puertaEntrar(P);
}
function puertaAnimar(P, dt) {
  const { e } = P,
    T = PUERTA_T,
    t = P.t,
    llave = puertaParte(P, 'llave'),
    candado = puertaParte(P, 'candado'),
    ojo = puertaMundo(e, 0, 1.0, 0.42); // (delante del candado: de ahí entra la llave)
  if (t < T.llave) {
    // la llave vuela de tu mano al candado, girando
    const f = t / T.llave,
      u = f * f * (3 - 2 * f);
    if (llave) {
      llave.pos = [
        lerp(P.desde[0], ojo[0], u),
        lerp(P.desde[1], ojo[1], u) + Math.sin(f * Math.PI) * 0.4,
        lerp(P.desde[2], ojo[2], u)
      ];
      llave.giro = e.giro + Math.PI / 2 + (1 - u) * TAU;
      entEstampar(llave);
    }
  } else if (t < T.llave + T.gira) {
    // entra y gira
    const f = (t - T.llave) / T.gira;
    if (llave) {
      const p = puertaMundo(e, 0, 1.0, 0.42 - Math.min(1, f * 2) * 0.22);
      llave.pos = p;
      llave.giro = e.giro + Math.PI / 2;
      llave.giroX = Math.max(0, f * 2 - 1) * (Math.PI / 2);
      entEstampar(llave);
    }
    if (!P.clic && f > 0.5) {
      P.clic = true;
      Snd.tone(1200, 700, 0.08, 0.06, 'square');
    }
  } else if (t < T.llave + T.gira + T.cae) {
    // el candado (con la llave puesta) cae
    const f = (t - T.llave - T.gira) / T.cae,
      dy = -4.9 * (f * T.cae) ** 2;
    if (!P.cayendo) {
      P.cayendo = true;
      Snd.tone(300, 160, 0.2, 0.05, 'triangle');
    }
    for (const [x, n, y0] of [
      [candado, 'candado', 1.0],
      [llave, 'llave', 1.0]
    ]) {
      if (!x) continue;
      const p = puertaMundo(e, 0, Math.max(0.08, y0 + dy), n === 'llave' ? 0.2 : 0.1);
      x.pos = p;
      x.giroZ = f * 1.4;
      entEstampar(x);
    }
  } else if (t < T.llave + T.gira + T.cae + T.abre) {
    // las hojas se abren y sale la luz
    if (!P.luz) {
      P.luz = true;
      if (candado) entCambiar(candado.id, { visible: false });
      if (llave) entBorrar(llave.id, false);
      puertaPoner(P, 'luz', 'puerta_luz', puertaMundo(e, 0, 0, 0), e.giro, { choca: false });
      Snd.tone(200, 400, 1.0, 0.05, 'sine');
      const c = puertaMundo(e, 0, 1.0, 0.2);
      for (let q = 0; q < 40; q++)
        fx(
          c,
          [(Math.random() - 0.5) * 3, Math.random() * 2, 1 + Math.random() * 2.5],
          1.3,
          [39, 38, 62, 58],
          0,
          -1,
          0.8,
          2.2,
          FXM.TITILA,
          1.2
        );
    }
    const f = (t - T.llave - T.gira - T.cae) / T.abre;
    puertaHojas(P, PUERTA_ABRE * (1 - (1 - f) ** 3));
  } else {
    puertaHojas(P, PUERTA_ABRE, true);
    Object.assign(P, { estado: 'abierta', t: 0, clic: false, cayendo: false, luz: false, v: null });
    Snd.chime();
  }
}

/* ---------------- F delante ---------------- */
function puertaZona() {
  if (ZONA.viaje || ED.on) return null;
  for (const P of PUERTAS.values()) {
    if (!P.e || P.estado !== 'cerrada') continue;
    const [u, v] = puertaLocal(P.e, hero.x, hero.z);
    if (Math.abs(u) < PUERTA_DIM.hw + 0.3 && v > 0.2 && v < 1.8 && Math.abs(hero.y - P.e.pos[1]) < 1.5)
      return 'inst:puerta:' + P.id;
  }
  return null;
}
const puertaTexto = () =>
  LLAVES.n > 0
    ? `<kbd>F</kbd> Abrir con la llave (${LLAVES.n})`
    : '<kbd>F</kbd> Cerrada con candado: hace falta una llave';
