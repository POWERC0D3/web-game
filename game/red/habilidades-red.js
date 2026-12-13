/* ---- las habilidades en el online: los demás ven exactamente lo que lanzas ----
   - Lo tuyo: habAviso(id, fase, dir) sale de los sitios por los que pasa toda habilidad: la recarga (cdOk: cualquier
     habilidad con recarga se avisa sola, también las nuevas), mantener y soltar (holdStart/holdEnd, el torbellino),
     el dash, la voltereta, el tajo (cargar, ya o fuerte) y rojo, azul (cargar, ya o soltar) y púrpura. Va a la sala
     (TXT.hab) con dónde estabas, hacia dónde mirabas, la dirección si la hay y la hora común; el servidor lo vigila
     (vigilarHab) y lo reparte.
   - Lo de los demás: cuando su títere llega a ese momento (su colchón), se lanza la misma habilidad con las mismas
     funciones, como si la lanzara él (combate/lanzador.js: lzComo con su juego de estados), desde donde estaba y hacia
     donde miraba. Mientras tenga algo en marcha, cada fotograma se actualiza igual que lo tuyo (habRemotosPaso),
     siguiendo a su títere: proyectiles, campos, estelas, sonidos que duran, voltereta, mortal y sombra (su títere
     medio invisible). Solo cambia el azar de cada partícula. Sus golpes a los mobs no cuentan aquí (los cuenta su
     juego), y el sonido y los destellos bajan con la distancia (HAB_OIR).
   Una habilidad nueva se ve sola, si pasa por cdOk o por uno de esos sitios. */
const HAB_LZ = new Map(), // id del remoto → su juego de estados (lzNuevo)
  HAB_OIR = 30, // m: desde aquí ya no se oye ni deslumbra
  HAB_SOLTAR = 20, // s sin avisos con algo mantenido (se le cerró un menú, se fue): se suelta solo
  HAB_RESERVA = new Set(['slash', 'vortex', 'red', 'blue', 'purple']); // (las que pintan en una reserva de splats)

function habAviso(id, fase = 'ya', dir = null) {
  if (RED.estado !== 'conectado' || !lzYo()) return;
  const o = redOrigen(),
    m = { h: id, x: hero.x - o[0], y: hero.y, z: hero.z - o[1], a: +hero.face.toFixed(3), t: ahoraComun() };
  if (fase !== 'ya') m.f = fase;
  if (dir) m.d = [+dir[0].toFixed(3), +dir[1].toFixed(3)];
  if (OBJ.o && hero.obj) {
    // (a quién apuntas: así los demás ven ir lo tuyo hacia el mismo, aunque se mueva)
    m.o = objClave(OBJ.o);
    m.p = [+(hero.obj[0] - o[0]).toFixed(2), +hero.obj[1].toFixed(2), +(hero.obj[2] - o[1]).toFixed(2)];
  }
  redEnviar(PROTOCOLO.TXT.hab, m);
}
// mi id corto en la sala (el que ven los demás)
const redMiId = () => RED.sala?.state?.jugadores?.get(RED.sala.sessionId)?.id;
// el punto al que apunta otro con una clave suya ('m' + id del mob en el servidor, 'j' + id corto): null si no está
function objDeClave(k) {
  if (typeof k !== 'string') return null;
  const n = Number(k.slice(1));
  if (k[0] === 'm') {
    const m = MOBR.porId.get(n);
    return m && MOBS.has(m.id) && !m.muerto ? objPunto({ mob: m }) : null;
  }
  if (n === redMiId()) return [hero.x, hero.y + 0.4, hero.z];
  const r = REMOTOS.get(n);
  return r?.tit ? objPunto({ rem: r }) : null;
}

// cuánto se oye y deslumbra lo de alguien (1 cerca, 0 desde HAB_OIR)
const habCerca = L => clamp(1 - (Math.hypot(L.x - hero.x, L.y - hero.y, L.z - hero.z) - 4) / (HAB_OIR - 4), 0, 1);

// lo que lanzó otro: la misma entrada que usarías tú (dentro de lzComo, con su juego)
function habRemoto(m) {
  const id = m.h,
    f = m.f || 'ya',
    d = m.d || null;
  if (id === 'dash') return dashEfecto();
  if (id === 'roll') return rollEfecto(...(d || [Math.sin(LZ.face), Math.cos(LZ.face)]));
  if (id === 'slash') return f === 'cargar' ? ataqueCargar() : ataqueSoltar(f === 'fuerte');
  if (id === 'vortex') return torbellino(f === 'mantener');
  if (id === 'red' || id === 'blue') {
    if (f === 'cargar' || f === 'soltar') return orbeCargar(id === 'red' ? 'q' : 'e', f === 'cargar');
    return id === 'red' ? fireRed() : fireBlue();
  }
  if (id === 'purple') {
    const fw = [Math.sin(LZ.face), Math.cos(LZ.face)];
    HOL.from = [handPt(1, fw), handPt(-1, fw)];
    return purpleStart();
  }
  if (f === 'mantener') return holdStart(id);
  if (f === 'soltar') return holdEnd();
  const A = ABIL[id];
  if (A.slot === 'Shift') return A.kind === 'Esquive' ? castDodge(id, d) : castDash(id, d);
  if (A.slot === 'LMB') return castBasic(id);
  if (A.slot === 'Q' || A.slot === 'E') return castMagic(id);
  if (A.slot === 'X') return castUlt(id);
}

// alguien de la sala lanzó algo: cuando su títere llega a ese momento, lo mismo, desde allí
redAlRecibir(PROTOCOLO.TXT.hab, m => {
  if (!m || typeof m.h !== 'string' || !ABIL[m.h]) return;
  if (!REMOTOS.get(m.id)) return; // (lejos: no se ve)
  const o = redOrigen(),
    p = [m.x + o[0], m.y, m.z + o[1]],
    espera = clamp(m.t + REMOTOS.get(m.id).ret - ahoraComun(), 0, 600);
  setTimeout(() => {
    if (!REMOTOS.has(m.id)) return;
    let c = HAB_LZ.get(m.id);
    if (!c) HAB_LZ.set(m.id, (c = lzNuevo()));
    if (HAB_RESERVA.has(m.h)) lzReservar(c);
    Object.assign(c.lz, { x: p[0], y: p[1], z: p[2], face: m.a, ground: true, rid: m.id }); // (si lo lanzó, podía: en el suelo)
    c.oc = m.o ?? null;
    c.op = Array.isArray(m.p) ? [m.p[0] + o[0], m.p[1], m.p[2] + o[1]] : null;
    // Las marcas fijas se dibujan donde se apuntó, aunque el rival ya se haya movido.
    c.lz.obj = ABIL[m.h].tinte && c.op ? c.op : (objDeClave(c.oc) ?? c.op);
    c.k = habCerca(c.lz);
    c.ult = performance.now();
    lzComo(c, () => habRemoto(m));
  }, espera);
});

// cada fotograma: lo que tienen en marcha los demás, siguiendo a su títere (desde updateAttacks)
function habRemotosPaso(t, dt) {
  if (!HAB_LZ.size) return;
  const ahora = performance.now();
  for (const [id, c] of HAB_LZ) {
    const tt = REMOTOS.get(id)?.tit,
      L = c.lz;
    if (tt) {
      if (!c.abx.grap) [L.x, L.y, L.z] = tt.pos; // (la enredadera lo lleva ella, como a ti)
      L.face = tt.face;
      [L.vx, L.vy, L.vz] = tt.vel;
      L.ground = tt.suelo;
      L.gliding = tt.planea;
      if (c.oc) L.obj = objDeClave(c.oc) ?? L.obj; // (su objetivo, donde esté ahora)
      c.k = habCerca(L);
      lzComo(c, () => {
        if (ahora - c.ult > HAB_SOLTAR * 1000) {
          if (ATK.lDown) ataqueSoltar(false);
          if (ATK.rDown) torbellino(false);
          if (ABX.hold) holdEnd();
          HOL.q = HOL.e = false;
        }
        lanzadorPaso(t, dt);
        if (ABX.comet > 0) ABX.comet -= dt; // (el tuyo lo gasta jugador.js, con el impulso)
        dashEstela(L);
        L.dashFx = Math.max(0, L.dashFx - dt);
        if (L.roll > 0) L.roll -= dt;
      });
      tt.roll = L.roll;
      tt.flip = L.flip;
      const al = c.abx.shadow > 0 ? 0.12 : 1; // (la sombra: casi invisible, como tú)
      for (const e of Object.values(tt.piezas)) e.alfa = al;
    }
    if (!tt || !lzActivo(c)) {
      if (tt) {
        tt.roll = tt.flip = 0;
        for (const e of Object.values(tt.piezas)) e.alfa = 1;
      }
      lzSoltar(c);
      HAB_LZ.delete(id);
    }
  }
}
