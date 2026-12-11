/* ---- remotos: los otros jugadores del online ----
   - Lo tuyo: 20 veces por segundo (PROTOCOLO.HZ) se manda tu estado (ESTADO, 22 bytes: hora común, posición, giro,
     animación, fase); hasta tener la hora común, nada. Si te mueves más de LIMITES.saltoMax de golpe (portal, volver a base), va con la bandera tp, para que el
     servidor no lo tome por trampa y los demás no te vean cruzar volando.
   - Lo de los demás: el servidor manda 20 veces por segundo una FOTO con los cercanos (id corto, hora, pose). Cada
     remoto guarda las últimas en un búfer con la hora en que las mandó él (así se mueve a su ritmo y no al de la red;
     las que se repiten porque no ha llegado otra se tiran), y se dibuja REM_RETRASO ms en el pasado, entre las
     dos que lo rodean; si faltan, se sigue en línea recta como mucho REM_EXTRA ms. Un salto de más de saltoMax (o con
     tp) no se interpola: aparece allí.
   - Cada remoto es un títere (personajes/titeres.js) con su personaje y su nombre (gris si se le ha caído la
     conexión), y está en jugadores (mobs: el jugador más cercano). Si deja de venir en las fotos (ya no es de los
     cercanos, sale), se quita; si dejan de llegar fotos, a los REM_OLVIDO ms. Como mucho LIMITES.cercanos (el servidor ya manda solo esos). */
const REM_RETRASO = 100,
  REM_EXTRA = 250,
  REM_OLVIDO = 1200;
const REMOTOS = new Map(); // id corto → { id, buf, tit, obj, visto, jug }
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
      r = { id: p.id, buf: [], tit: null, obj: { x: p.x, y: p.y, z: p.z, remoto: true }, jug };
      REMOTOS.set(p.id, r);
    }
    r.jug = jug;
    r.visto = ahora;
    r.foto = REM.fotos;
    const e = CUANT.descuantEstado(p.estado),
      prev = r.buf[r.buf.length - 1],
      t = tf - p.antes; // (cuándo estaba ahí)
    if (prev && t <= prev.t) continue; // (repetida o desordenada)
    r.buf.push({
      t,
      x: p.x,
      y: p.y,
      z: p.z,
      face: CUANT.descuantGiro(p.giro),
      anim: e.anim,
      suelo: e.suelo,
      salto: e.tp || (prev && Math.hypot(p.x - prev.x, p.z - prev.z) > PROTOCOLO.LIMITES.saltoMax)
    });
    if (r.buf.length > 30) r.buf.splice(0, r.buf.length - 30);
  }
}
redAlRecibir(PROTOCOLO.BYTES.foto, remFoto);

// dónde se ve un remoto en la hora rt: entre las dos fotos que la rodean (o un poco más allá de la última)
function remDonde(buf, rt) {
  let i = buf.length - 1;
  while (i > 0 && buf[i].t > rt) i--;
  const a = buf[i],
    b = buf[i + 1];
  if (!b) {
    const p = buf[i - 1];
    if (!p || a.salto || rt <= a.t) return { ...a };
    const k = Math.min(rt - a.t, REM_EXTRA) / (a.t - p.t || 1);
    return { ...a, x: a.x + (a.x - p.x) * k, y: a.y + (a.y - p.y) * k, z: a.z + (a.z - p.z) * k };
  }
  if (rt <= a.t) return { ...a };
  if (b.salto) return { ...a };
  const k = (rt - a.t) / (b.t - a.t || 1),
    dg = ((((b.face - a.face + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
  return {
    ...(k < 0.5 ? a : b),
    x: lerp(a.x, b.x, k),
    y: lerp(a.y, b.y, k),
    z: lerp(a.z, b.z, k),
    face: a.face + dg * k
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
    rt = ahora - REM_RETRASO;
  for (const r of [...REMOTOS.values()]) {
    // (fuera de la última foto: ya no es de los cercanos; sin fotos un rato: se ha ido o se ha cortado)
    if (REM.fotos - r.foto > 2 || ahora - r.visto > REM_OLVIDO || !r.buf.length) {
      remQuitar(r);
      continue;
    }
    const d = remDonde(r.buf, rt),
      pos = [d.x, d.y, d.z];
    if (!r.tit || !TITERES.has(r.tit.id)) {
      r.tit = titereCrear({ pj: r.jug.pj, pos, face: d.face, nombre: r.jug.nombre });
      jugadores.set('r' + r.id, r.obj);
    }
    const t = r.tit;
    // un salto de sitio no deja velocidad (si no, el títere se inclinaría como si corriera)
    if (Math.hypot(pos[0] - t.pos[0], pos[2] - t.pos[2]) > PROTOCOLO.LIMITES.saltoMax) t.prev = [...pos];
    t.pos = pos;
    t.faceObj = d.face;
    t.suelo = d.suelo;
    t.planea = d.anim === 'planea';
    r.obj.x = d.x;
    r.obj.y = d.y;
    r.obj.z = d.z;
    const gris = !r.jug.conectado;
    if (gris !== t.gris) {
      t.gris = gris;
      t.el.classList.toggle('gris', gris);
    }
    if (t.nombre !== r.jug.nombre) t.el.textContent = t.nombre = r.jug.nombre;
    chatRedPaso(r, dt);
  }
}
