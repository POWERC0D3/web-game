/* ---- los mobs en el online: los mueve el servidor ----
   En una sala del mundo (no en tu isla ni en las instancias) los mobs son del servidor (servidor/mobs.js), con el
   mismo cerebro que sin online (compartido/mobs.js):
   - Al entrar en la sala se quitan los mobs de aquí y se avisa al servidor de los focos que se conocen (los del
     terreno cargado y los fijos del mapa, MOB_FIJOS), cada uno con la rejilla de alturas de alrededor (el servidor no
     tiene el terreno). Él los llena y los mueve.
   - Llegan ~10 fotos por segundo con los cercanos que han cambiado (los quietos, una vez por segundo). Cada mob del servidor es un mob de aquí
     (m.red, con sus piezas de siempre) que se dibuja ~MOBR_RETRASO ms en el pasado, entre dos fotos (mobRedMover, desde
     el paso de su tipo: así el aplastón, los sonidos y la sombra son los de siempre). Su tipo, opciones y vida, del
     estado de la sala.
   - Los golpes (mobDano) se mandan en grupo cada MOBR_COLA ms; aquí solo el destello. El servidor quita la vida y
     empuja; al morir avisa a todos (muere: las chispas y el slime partido, que sale de allí).
   - A mano: un mob de aquí que aparezca con la sala puesta (/mob, el editor) se manda al servidor (crear, con el suelo
     de alrededor) y se quita: vuelve como uno del servidor. Mover uno del servidor en el editor (mobMover) se manda al
     soltarlo; borrarlo (edQuitar, /mob clear), también.
   - Al salir de la sala (o perder la conexión) se quitan los del servidor y vuelven los de aquí. */
const MOBR_RETRASO = 160, // ms en el pasado a los que se dibujan (las fotos van cada 100 ms)
  MOBR_COLA = 100; // ms entre dos envíos de golpes
const MOBR = {
  sala: null, // la sala con la que van los mobs de ahora (null: los de aquí)
  porId: new Map(), // id del servidor → mob
  avisados: new Set(), // claves de los focos ya avisados en esta sala
  muertos: new Map(), // id → cuándo (los que acaban de morir: que una foto atrasada no los vuelva a crear)
  cola: [],
  mover: new Map(), // id del servidor → { t, pos }: movido a mano (se manda al quedarse quieto)
  colaT: 0,
  vez: 0,
  fotos: 0,
  bytes: 0
};
function mobsRedOn() {
  return !!RED.sala && (RED.estado === 'conectado' || RED.estado === 'reconectando') && !RED.mapa?.startsWith('inst:');
}

// la rejilla de alturas alrededor de un punto (lo que el servidor sabe del suelo): centímetros, null sin suelo o con agua
function mobsRejilla(p, r) {
  const R = MOBC.rejillaRadio(r),
    paso = MOBC.REJILLA_PASO,
    n = Math.round((2 * R) / paso) + 1,
    x0 = p[0] - R,
    z0 = p[2] - R,
    h = new Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = x0 + i * paso,
        z = z0 + j * paso,
        y = groundAt(x, z, p[1] + 2);
      h[j * n + i] = y === null || terrenoMojado(x, z) ? null : Math.round(y * 100);
    }
  return { x0, z0, paso, n, h };
}
// los focos que se conocen ahora: los del terreno cargado y los fijos de los mapas cargados
function mobsFocos() {
  const L = [];
  for (const f of VIVOS.focos)
    L.push({
      clave: `ter:${f.T.nombre}/${f.d.id ?? `${f.p[0]},${f.p[2]}`}`,
      mob: f.d.mob,
      opc: f.d.opc || {},
      p: f.p,
      r: f.d.r ?? 3,
      max: f.d.max ?? 3,
      cada: f.d.cada ?? 30
    });
  for (const [clave, F] of MOB_FIJOS)
    if (MAPAS[F.mapa]?.cargado?.() ?? true)
      L.push({ clave, mob: F.tipo, opc: F.opc, p: F.pos, r: 0, max: 1, cada: 30 });
  return L;
}
// sin online otra vez: los focos de aquí se vuelven a llenar y los fijos vuelven a su sitio
function mobsLocalesVolver() {
  for (const f of VIVOS.focos) {
    f.mobs.clear();
    f.espera = 0;
    f.lleno = false;
  }
  const hay = new Set([...MOBS.values()].map(m => m.fijo));
  for (const [clave, F] of MOB_FIJOS)
    if (!hay.has(clave) && (MAPAS[F.mapa]?.cargado?.() ?? true))
      try {
        mobCrear(F.tipo, F.pos, F.opc).fijo = clave;
      } catch (e) {
        /* sin sitio en el búfer */
      }
}

// cada fotograma (desde redPaso)
function mobsRedPaso(dt) {
  const sala = mobsRedOn() ? RED.sala : null;
  if (sala !== MOBR.sala) {
    // al entrar en una sala se van los de aquí; al salir, los del servidor
    for (const m of [...MOBS.values()]) if (m.red || sala) mobBorrar(m);
    MOBR.sala = sala;
    MOBR.porId.clear();
    MOBR.avisados.clear();
    MOBR.muertos.clear();
    MOBR.cola.length = 0;
    if (!sala) mobsLocalesVolver();
  }
  if (!sala || RED.estado !== 'conectado') return;
  // los focos nuevos (como mucho dos por fotograma: cada uno lleva su rejilla)
  let n = 0;
  for (const F of mobsFocos()) {
    if (MOBR.avisados.has(F.clave)) continue;
    if (n++ >= 2) break;
    MOBR.avisados.add(F.clave);
    redEnviar(PROTOCOLO.TXT.mob, { foco: { ...F, p: [...F.p], rej: mobsRejilla(F.p, F.r) } });
  }
  // los puestos a mano (los de aquí con la sala puesta), al servidor; como mucho 4 por fotograma (cada uno, su rejilla)
  let k = 0;
  for (const m of [...MOBS.values()]) {
    if (m.red || m.congelado || m.muerto || !MOBC.MOB_TIPOS_RED.includes(m.tipo)) continue;
    if (k++ >= 4) break;
    const o = mobsRedOpc(m);
    if (o)
      redEnviar(PROTOCOLO.TXT.mob, {
        crear: { tipo: m.tipo, opc: o, pos: [...m.pos], rej: mobsRejilla(m.pos, m.tipo === 'custodio' ? 12 : 0) }
      });
    if (ED.sel && m.piezas.some(e => e.id === ED.sel)) edSeleccionar(null);
    mobBorrar(m);
  }
  // los movidos a mano, al soltarlos
  for (const [rid, { t, pos }] of MOBR.mover) {
    const m = MOBR.porId.get(rid);
    if (!m || !MOBS.has(m.id)) MOBR.mover.delete(rid);
    else if (performance.now() - t > 300 && !ED.arr) {
      MOBR.mover.delete(rid);
      redEnviar(PROTOCOLO.TXT.mob, { mover: { id: rid, pos, rej: mobsRejilla(pos, 0) } });
      m.buf.length = 0;
      m.pos = [...pos];
      m.esperar = ahoraComun() + (RED.ping ?? 100) / 2 + 80; // (las fotos de antes de que llegue, no)
    }
  }
  // los golpes
  if ((MOBR.colaT -= dt * 1000) <= 0 && MOBR.cola.length) {
    MOBR.colaT = MOBR_COLA;
    redEnviar(PROTOCOLO.TXT.mob, { golpes: MOBR.cola.splice(0, 16) });
  }
  // los que ya no están en el estado de la sala, fuera; la vida, la del estado
  const E = sala.state?.mobs;
  if (E && ++MOBR.vez % 10 === 0)
    for (const [id, m] of MOBR.porId) {
      const M = E.get(String(id));
      if (!M || !MOBS.has(m.id)) {
        // (uno que muere despacio, como el custodio, acaba de morir aquí: lo quita su paso)
        if (MOBS.has(m.id) && !(m.muerto && MOB_TIPOS[m.tipo].muerteLarga)) mobBorrar(m);
        MOBR.porId.delete(id);
      } else [m.vida, m.vidaMax] = [M.vida, M.vidaMax];
    }
  const ahora = performance.now();
  for (const [id, t] of MOBR.muertos) if (ahora - t > 3000) MOBR.muertos.delete(id);
}

// una foto de los mobs cercanos
function mobsRedFoto(b) {
  const bytes = b instanceof Uint8Array ? b : new Uint8Array(b),
    f = PROTOCOLO.decodificarMobs(bytes),
    E = MOBR.sala?.state?.mobs;
  if (!f || !E || RED.sala !== MOBR.sala) return;
  MOBR.fotos++;
  MOBR.bytes += bytes.byteLength;
  const t = PROTOCOLO.hora32(f.t32, ahoraComun());
  for (const o of f.lista) {
    let m = MOBR.porId.get(o.id);
    const giro = CUANT.descuantGiro(o.giro),
      est = MOBC.MOB_ESTADOS[o.est] ?? 'quieto';
    if (!m || !MOBS.has(m.id)) {
      const M = E.get(String(o.id));
      if (!M || MOBR.muertos.has(o.id)) continue;
      try {
        m = mobCrear(M.tipo, [o.x, o.y, o.z], { ...JSON.parse(M.opc), giro });
      } catch (e) {
        continue; // (sin sitio en el búfer, o un tipo que este juego no tiene)
      }
      MOBS.delete(m.id);
      m.id = `red-${o.id}`;
      MOBS.set(m.id, m);
      Object.assign(m, { red: true, rid: o.id, buf: [], est, vida: M.vida, vidaMax: M.vidaMax });
      MOBR.porId.set(o.id, m);
    }
    const B = m.buf;
    if (B.length && t - B[B.length - 1].t > 1600) B.length = 0; // (estuvo fuera de la vista: de golpe)
    // (quieto, el servidor no lo manda: que siga quieto hasta justo antes de esta, no que se mueva despacio desde allí)
    const u = B[B.length - 1];
    if ((u && t <= u.t) || t < (m.esperar ?? 0)) continue;
    if (u && t - u.t > 150) B.push({ ...u, t: t - 100 });
    B.push({ t, x: o.x, y: o.y, z: o.z, giro, est });
    if (B.length > 12) B.shift();
  }
}
redAlRecibir(PROTOCOLO.BYTES.mobs, mobsRedFoto);

// (desde el paso de su tipo) dónde está ahora un mob del servidor: entre las dos fotos de hace MOBR_RETRASO ms. Pone
// pos, vel, giroObj, est y v (lo rápido que va) y devuelve lo que ha pasado ('salta', 'cae' o '')
function mobRedMover(m, dt) {
  m.inmune = Math.max(0, m.inmune - dt);
  if (m.congelado) return ''; // (elegido en el editor: donde lo pongas)
  const B = m.buf;
  if (!B.length) return '';
  const tr = ahoraComun() - MOBR_RETRASO;
  while (B.length > 2 && B[1].t <= tr) B.shift();
  const a = B[0],
    b = B[1] ?? a,
    u = b.t > a.t ? clamp((tr - a.t) / (b.t - a.t), 0, 1) : 1,
    seg = Math.max(0.02, (b.t - a.t) / 1000);
  m.pos[0] = a.x + (b.x - a.x) * u;
  m.pos[1] = a.y + (b.y - a.y) * u;
  m.pos[2] = a.z + (b.z - a.z) * u;
  m.vel = b === a ? [0, 0, 0] : [(b.x - a.x) / seg, (b.y - a.y) / seg, (b.z - a.z) / seg];
  m.v = Math.hypot(m.vel[0], m.vel[2]);
  m.giroObj = b.giro;
  const antes = m.est;
  m.est = u >= 1 ? b.est : a.est;
  if (antes !== 'aire' && m.est === 'aire') return 'salta';
  if (antes === 'aire' && m.est !== 'aire') return 'cae';
  return '';
}

// (desde mobDano) un golpe a un mob del servidor: a la cola, y aquí solo el destello
function mobsRedGolpe(m, dano, dir, empuje) {
  MOBR.cola.push([m.rid, dano, Math.round(dir[0] * 1000) / 1000, Math.round(dir[1] * 1000) / 1000, empuje]);
  MOB_TIPOS[m.tipo].golpe?.(m, dir, empuje, dano);
}
redAlRecibir(PROTOCOLO.TXT.mob, d => {
  const m = MOBR.porId.get(d?.golpe ?? d?.muere);
  if (d?.muere !== undefined && d.largo) {
    // (el custodio: muere despacio; se va cuando el servidor lo quite de la sala)
    if (m && MOBS.has(m.id) && !m.muerto) {
      m.muerto = true;
      MOB_TIPOS[m.tipo].morir?.(m);
    }
  } else if (d?.muere !== undefined) {
    MOBR.muertos.set(d.muere, performance.now());
    MOBR.porId.delete(d.muere);
    if (!m || !MOBS.has(m.id)) return;
    m.muerto = true;
    mobBorrar(m);
    MOB_TIPOS[m.tipo].morir?.(m);
  } else if (m && MOBS.has(m.id)) MOB_TIPOS[m.tipo].golpe?.(m, [0, 0], 0, 0);
});

// las opciones de un mob de aquí, como las entiende el servidor (null si su tipo no va por la red)
function mobsRedOpc(m) {
  if (m.tipo === 'slime') return { color: m.color, tam: m.tam };
  if (m.tipo === 'animal') return { especie: m.especie };
  if (m.tipo === 'custodio') return {};
  return null;
}
// (desde mobMover) uno del servidor movido a mano: se manda al soltarlo
function mobsRedMovido(m, pos) {
  MOBR.mover.set(m.rid, { t: performance.now(), pos: [...pos] });
}
// (desde edQuitar y /mob clear) uno del servidor borrado a mano
function mobsRedBorrar(m) {
  MOBR.mover.delete(m.rid);
  MOBR.muertos.set(m.rid, performance.now());
  MOBR.porId.delete(m.rid);
  redEnviar(PROTOCOLO.TXT.mob, { borrar: m.rid });
}
