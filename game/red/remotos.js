/* ---- remotos: los otros jugadores del online ----
   - Lo tuyo: 20 veces por segundo (PROTOCOLO.HZ) se manda tu estado (ESTADO, 22 bytes: hora común, posición, giro,
     animación, fase); hasta tener la hora común, nada. Si te mueves más de LIMITES.saltoMax de golpe (portal, volver a base), va con la bandera tp, para que el
     servidor no lo tome por trampa y los demás no te vean cruzar volando.
   - Lo de los demás: el servidor manda 20 veces por segundo una FOTO con los cercanos (id corto, hora, pose). Cada
     remoto guarda las últimas en un búfer con la hora en que las mandó él (así se mueve a su ritmo y no al de la red;
     las que se repiten porque no ha llegado otra se tiran), y se dibuja en el pasado, entre las dos que lo rodean;
     si faltan, se sigue en línea recta como mucho REM_EXTRA ms.
   - Cuánto en el pasado (el colchón) lo decide cada remoto: lo que han tardado en llegar sus últimas posiciones
     (desde la hora de la anterior, que es lo que hay que aguantar sin quedarse sin ninguna por delante), más un margen,
     entre REM_MIN y REM_MAX. Cambia poco a poco: el títere va un poco más lento o más rápido un momento, sin saltos.
   - Si lo que se dibujó resulta equivocado (se siguió en línea recta y luego giró), la diferencia no se salta de
     golpe: se va comiendo en unas décimas (REM_SUAVE). Un salto de más de saltoMax (o con
     tp) no se interpola: aparece allí.
   - Cada remoto es un títere (personajes/titeres.js) con su personaje y su nombre (gris si se le ha caído la
     conexión), y está en jugadores (mobs: el jugador más cercano). Si deja de venir en las fotos (ya no es de los
     cercanos, sale), se quita; si dejan de llegar fotos, a los REM_OLVIDO ms. Como mucho LIMITES.cercanos (el servidor ya manda solo esos). */
const REM_RETRASO = 120, // (el colchón de partida)
  REM_MIN = 60,
  REM_MAX = 400,
  REM_MARGEN = 15,
  REM_EXTRA = 250,
  REM_SUAVE = 8, // (lo rápido que se come un error)
  REM_OLVIDO = 1200;
const REMOTOS = new Map(); // id corto → { id, buf, tit, obj, visto, jug, ret, nec, err, base, rt, nuevo }
const REM = { sec: 0, t: 0, ult: null, bytes: 0, fotos: 0 };

// tu estado, cuantizado como lo mandas
function remPoseMia() {
  const sp = Math.hypot(hero.vx, hero.vz),
    anim = hero.gliding ? 'planea' : !hero.ground ? (hero.vy > 0 ? 'salta' : 'cae') : sp > 0.3 ? 'anda' : 'quieto',
    tp = REM.ult && Math.hypot(hero.x - REM.ult[0], hero.z - REM.ult[2]) > PROTOCOLO.LIMITES.saltoMax;
  REM.ult = [hero.x, hero.y, hero.z];
  const o = redOrigen(); // (dentro de una instancia, respecto a su centro)
  return {
    x: hero.x - o[0],
    y: hero.y,
    z: hero.z - o[1],
    giro: CUANT.cuantGiro(hero.face),
    estado: CUANT.cuantEstado(anim, { suelo: hero.ground, tp }),
    fase: CUANT.cuantFase(hero.phase || 0)
  };
}
function remMandar(dt) {
  if ((REM.t += dt) < 1 / PROTOCOLO.HZ || !RELOJ.sincronizado) return;
  REM.t = Math.min(REM.t - 1 / PROTOCOLO.HZ, 1 / PROTOCOLO.HZ); // (sin acumular si un fotograma fue largo)
  redBytes(PROTOCOLO.BYTES.estado, PROTOCOLO.codificarEstado(REM.sec++, remPoseMia(), ahoraComun()));
}

// una foto del servidor: cada pose al búfer de su remoto
function remFoto(b) {
  const bytes = b instanceof Uint8Array ? b : new Uint8Array(b),
    f = PROTOCOLO.decodificarFoto(bytes);
  if (!f) return;
  REM.fotos++;
  REM.bytes += bytes.byteLength;
  const ahora = ahoraComun(),
    tf = PROTOCOLO.hora32(f.t32, ahora),
    porId = new Map(redJugadores().map(([, j]) => [j.id, j])),
    o = redOrigen();
  for (const p of f.lista) {
    p.x += o[0];
    p.z += o[1];
    const jug = porId.get(p.id);
    if (!jug) continue; // (aún no ha llegado al estado de la sala)
    let r = REMOTOS.get(p.id);
    if (!r) {
      r = {
        id: p.id,
        buf: [],
        tit: null,
        obj: { x: p.x, y: p.y, z: p.z, remoto: true },
        jug,
        ret: REM_RETRASO,
        nec: [],
        err: [0, 0, 0],
        base: null,
        rt: 0,
        nuevo: false
      };
      REMOTOS.set(p.id, r);
    }
    r.jug = jug;
    r.visto = ahora;
    r.foto = REM.fotos;
    const e = CUANT.descuantEstado(p.estado),
      prev = r.buf[r.buf.length - 1],
      t = tf - p.antes; // (cuándo estaba ahí)
    if (prev && t <= prev.t) continue; // (repetida o desordenada)
    const salto = e.tp || (prev && Math.hypot(p.x - prev.x, p.z - prev.z) > PROTOCOLO.LIMITES.saltoMax);
    // lo que hay que aguantar con la anterior como la última (para el colchón)
    if (prev && !salto) {
      r.nec.push(ahora - prev.t);
      if (r.nec.length > 40) r.nec.shift();
    }
    r.nuevo = true;
    r.buf.push({
      t,
      x: p.x,
      y: p.y,
      z: p.z,
      face: CUANT.descuantGiro(p.giro),
      anim: e.anim,
      suelo: e.suelo,
      salto
    });
    if (r.buf.length > 30) r.buf.splice(0, r.buf.length - 30);
  }
}
redAlRecibir(PROTOCOLO.BYTES.foto, remFoto);

// dónde se ve un remoto en la hora rt: entre las dos fotos que la rodean (o un poco más allá de la última); con su
// velocidad en ese tramo (v, m/s), para la animación
const remVel = (a, b) => {
  const s = (b.t - a.t) / 1000 || 1;
  return [(b.x - a.x) / s, (b.y - a.y) / s, (b.z - a.z) / s];
};
function remDonde(buf, rt) {
  let i = buf.length - 1;
  while (i > 0 && buf[i].t > rt) i--;
  const a = buf[i],
    b = buf[i + 1];
  if (!b) {
    const p = buf[i - 1];
    if (!p || a.salto) return { ...a, v: [0, 0, 0] };
    const v = remVel(p, a);
    if (rt <= a.t) return { ...a, v };
    const k = Math.min(rt - a.t, REM_EXTRA) / (a.t - p.t || 1);
    if (rt - a.t > REM_EXTRA) v.fill(0); // (ya no se sigue: quieto)
    return { ...a, x: a.x + (a.x - p.x) * k, y: a.y + (a.y - p.y) * k, z: a.z + (a.z - p.z) * k, v };
  }
  if (rt <= a.t) return { ...a, v: i > 0 && !a.salto ? remVel(buf[i - 1], a) : [0, 0, 0] };
  if (b.salto) return { ...a, v: [0, 0, 0] };
  const k = (rt - a.t) / (b.t - a.t || 1),
    dg = ((((b.face - a.face + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
  return {
    ...(k < 0.5 ? a : b),
    x: lerp(a.x, b.x, k),
    y: lerp(a.y, b.y, k),
    z: lerp(a.z, b.z, k),
    face: a.face + dg * k,
    v: remVel(a, b)
  };
}
function remQuitar(r) {
  chatRedQuitar(r);
  if (r.tit && TITERES.has(r.tit.id)) titereBorrar(r.tit);
  jugadores.delete('r' + r.id);
  REMOTOS.delete(r.id);
}
function remotosQuitarTodos() {
  for (const r of [...REMOTOS.values()]) remQuitar(r);
}

// cada fotograma (desde redPaso): mandar lo tuyo y mover a los demás
function remotosPaso(dt) {
  if (RED.estado !== 'conectado') {
    if (RED.estado !== 'reconectando' && REMOTOS.size) remotosQuitarTodos();
    return;
  }
  remMandar(dt);
  if (!REMOTOS.size) return;
  const ahora = ahoraComun(),
    ks = Math.exp(-REM_SUAVE * dt);
  for (const r of [...REMOTOS.values()]) {
    // (fuera de la última foto: ya no es de los cercanos; sin fotos un rato: se ha ido o se ha cortado)
    if (REM.fotos - r.foto > 2 || ahora - r.visto > REM_OLVIDO || !r.buf.length) {
      remQuitar(r);
      continue;
    }
    // el colchón, hacia lo que piden sus últimas posiciones (más deprisa al crecer que al menguar)
    const quiere = clamp((r.nec.length ? Math.max(...r.nec) : REM_RETRASO) + REM_MARGEN, REM_MIN, REM_MAX);
    r.ret += clamp(quiere - r.ret, -dt * 1000 * 0.05, dt * 1000 * 0.2);
    const rt = ahora - r.ret;
    // si ha llegado algo que cambia lo que se dibujó el fotograma anterior, esa diferencia pasa al error, que se come
    // poco a poco (un salto de sitio, en cambio, se ve de golpe)
    if (r.nuevo && r.base) {
      const b = remDonde(r.buf, r.rt);
      for (let a = 0; a < 3; a++) r.err[a] += r.base[a] - [b.x, b.y, b.z][a];
      if (Math.hypot(r.err[0], r.err[2]) > PROTOCOLO.LIMITES.saltoMax) r.err = [0, 0, 0];
    }
    r.nuevo = false;
    const d = remDonde(r.buf, rt);
    r.base = [d.x, d.y, d.z];
    r.rt = rt;
    for (let a = 0; a < 3; a++) r.err[a] *= ks;
    const pos = [d.x + r.err[0], d.y + r.err[1], d.z + r.err[2]];
    // (si ha cambiado de personaje, su títere se rehace con el nuevo)
    if (r.tit && TITERES.has(r.tit.id) && r.tit.pjN !== r.jug.pj) {
      titereBorrar(r.tit);
      r.tit = null;
    }
    if (!r.tit || !TITERES.has(r.tit.id)) {
      r.tit = titereCrear({ pj: r.jug.pj, pos, face: d.face, nombre: r.jug.nombre });
      jugadores.set('r' + r.id, r.obj);
    }
    const t = r.tit;
    // un salto de sitio no deja velocidad (si no, el títere se inclinaría como si corriera)
    if (Math.hypot(pos[0] - t.pos[0], pos[2] - t.pos[2]) > PROTOCOLO.LIMITES.saltoMax) t.prev = [...pos];
    t.pos = pos;
    t.faceObj = d.face;
    t.velObj = d.v;
    t.suelo = d.suelo;
    t.planea = d.anim === 'planea';
    r.obj.x = pos[0];
    r.obj.y = pos[1];
    r.obj.z = pos[2];
    const gris = !r.jug.conectado;
    if (gris !== t.gris) {
      t.gris = gris;
      t.el.classList.toggle('gris', gris);
    }
    if (t.nombre !== r.jug.nombre) t.el.textContent = t.nombre = r.jug.nombre;
    chatRedPaso(r, dt);
  }
}
