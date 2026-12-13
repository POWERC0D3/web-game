/* mano izquierda (donde va el mini candelabro) y parpadeo de su llamita */
function handPos(y = 0.3) {
  const c = Math.cos(hero.face),
    s = Math.sin(hero.face);
  return [hero.x - 0.128 * c + 0.075 * s, hero.y + y, hero.z + 0.128 * s + 0.075 * c];
}
const FL = { t: -1, v: 1, dip: 0, d: null };
function flicker(t, dt) {
  if (FL.t === t) return FL.v;
  FL.t = t;
  if (Math.random() < dt * 0.9) FL.dip = 0.2 + Math.random() * 0.25;
  FL.dip = Math.max(0, FL.dip - dt * 1.6);
  FL.v = clamp(
    0.8 +
      0.09 * Math.sin(t * 13.1) +
      0.06 * Math.sin(t * 23.7 + 1.3) +
      0.05 * Math.sin(t * 6.3 + 0.4) +
      (Math.random() - 0.5) * 0.08 -
      FL.dip,
    0.35,
    1
  );
  return FL.v;
}
function updateAttacks(t, dt) {
  objPaso(dt); // (tu objetivo, el de Tab: combate/objetivo.js)
  danosPaso(dt); // (los números de daño: combate/danos.js)
  lanzadorPaso(t, dt);
  habRemotosPaso(t, dt); // (lo que tienen en marcha los demás del online: red/habilidades-red.js)
  pvpPaso(); // (tu vida y tus golpes a otros jugadores en el online: red/pvp-red.js)
  persEstela(); // estela del personaje: la propia de cada uno (personajes/personalidad.js)
  trazosFin();
  fxUpdate(dt);
  mobActualizar(t, dt);
}
// lo que tiene en marcha el que lanza (LZ: tú o, un momento, otro jugador; combate/lanzador.js)
function lanzadorPaso(t, dt) {
  updateHollow(t, dt);
  habPaso(t, dt);
  ataquesPaso(t, dt);
}
function ataquesPaso(t, dt) {
  const D = G.D;
  if (ATK.lDown) {
    ATK.lT += dt;
    if (ATK.lT > 0.12 && !Snd.ch) Snd.charge(true);
  }
  const f = ATK.rDown ? fwd() : [Math.sin(LZ.face), Math.cos(LZ.face)]; // (el torbellino, hacia tu objetivo)
  // tajo: ola de viento horizontal delante del mago
  const se = (G.now - ATK.slash) / 0.45,
    side = ATK.slashSide || 1,
    sa = Math.atan2(ATK.slashDir[0], ATK.slashDir[1]);
  if (ATK.lunge > 0) {
    ATK.lunge -= dt;
    if (ATK.lunge <= 0) ATK.tunnel = 1.5;
  } else if (ATK.tunnel > 0) ATK.tunnel -= dt;
  // (los ataques ya no apartan ni abren túneles en el mundo: solo partículas)
  // torbellino delante del mago mientras se mantiene
  ATK.vortex = clamp(ATK.vortex + (ATK.rDown ? dt * 1.8 : -dt * 1.2), 0, 1);
  if (ATK.vortex > 0) {
    const c = [LZ.x + f[0] * 2.0, LZ.y + 0.2, LZ.z + f[1] * 2.0];
    ATK.vc = c;
  }
  if (G.atk0 < 0) return; // (otro jugador sin reserva de splats libre)
  // partículas: arco del tajo, estela de la estocada, espiral del torbellino
  let id = G.atk0;
  for (let n = 0; n < 40; n++, id++) {
    const o = id * 16;
    if (se < 0.75) {
      const u = n / 39,
        head = Math.min(1, se / 0.55),
        a = sa + (u - 0.5) * 2.6 * side,
        r = 0.6 + se * 0.15,
        vis = u <= head && u >= head - 0.5;
      D[o] = LZ.x + Math.sin(a) * r;
      D[o + 1] = LZ.y + 0.32 + Math.sin(u * Math.PI) * 0.06;
      D[o + 2] = LZ.z + Math.cos(a) * r;
      D[o + 3] = vis ? 3 * (1 - (head - u) / 0.5) * (1 - Math.max(0, se - 0.55) / 0.2) : 0;
    } else if (ATK.lunge > 0) {
      const u = n / 39;
      D[o] = LZ.x - ATK.lungeDir[0] * u * 1.2 + (Math.random() - 0.5) * 0.05;
      D[o + 1] = LZ.y + 0.3 + (Math.random() - 0.5) * 0.06;
      D[o + 2] = LZ.z - ATK.lungeDir[1] * u * 1.2;
      D[o + 3] = 3 * (1 - u);
    } else if (ATK.lDown && ATK.lT > 0.05 && n < 14) {
      // carga de maná: motas que llegan desde alrededor y acaban formando un círculo
      const k = n,
        NM = 14,
        h2 = hash(k, 23),
        h3 = hash(k, 37),
        at = 0.05 + (((k * 5) % NM) / NM) * 0.3,
        pr = clamp((ATK.lT - at) / 0.3, 0, 1),
        e = pr * pr * (3 - 2 * pr),
        full = ATK.lT > 0.45;
      const sa = h2 * TAU,
        sr = 0.9 + h3 * 0.5,
        sy = -0.1 + hash(k, 41) * 0.8;
      const oa = (k / NM) * TAU + G.now * (full ? 6 : 2.5),
        orr = 0.3,
        oy = 0.3;
      const x0 = Math.cos(sa) * sr,
        z0 = Math.sin(sa) * sr,
        x1 = Math.cos(oa) * orr,
        z1 = Math.sin(oa) * orr;
      D[o] = LZ.x + x0 + (x1 - x0) * e;
      D[o + 1] = LZ.y + sy + (oy - sy) * e;
      D[o + 2] = LZ.z + z0 + (z1 - z0) * e;
      const caught = pr >= 1 ? Math.exp(-(ATK.lT - at - 0.3) * 9) : 0;
      D[o + 3] = pr <= 0 ? 0 : pr < 1 ? 0.5 + 1.3 * pr : full ? 3.2 + 0.6 * Math.sin(G.now * 16) : 1.9 + 2 * caught;
    } else D[o + 3] = 0;
  }
  for (let n = 0; n < 140; n++, id++) {
    const o = id * 16;
    if (ATK.vortex > 0.02) {
      const h = (n * 0.618 + t * 0.9) % 1,
        a = n * 2.4 + t * (7 + h * 4),
        r = (0.2 + h * 1.1) * ATK.vortex,
        c = ATK.vc;
      D[o] = c[0] + Math.cos(a) * r;
      D[o + 1] = c[1] + h * 1.8;
      D[o + 2] = c[2] + Math.sin(a) * r;
      D[o + 3] = 2.2 * ATK.vortex * (1 - h * 0.6);
    } else D[o + 3] = 0;
  }
  for (let r = G.atk0 >> 9; r <= (id - 1) >> 9; r++) G.stage.rows[r] = 1;
}
// estela del dash (de quien lo hace: tú desde mundo/actualizar/17-estela-del-dash.part.js, los demás desde
// red/habilidades-red.js)
function dashEstela(L) {
  if (L.dashFx > 0)
    for (let n = 0; n < 4; n++) {
      const s = G.sparks.find(s => s.life <= 0);
      if (!s) break;
      s.x = L.x + (Math.random() - 0.5) * 0.2;
      s.z = L.z + (Math.random() - 0.5) * 0.2;
      s.y = L.y + 0.1 + Math.random() * 0.35;
      s.vy = 0.2;
      s.life = 0.35 + Math.random() * 0.2;
    }
}
// lo que se ve y se oye del dash y de la voltereta (del que lanza: igual para los demás del online)
function dashEfecto() {
  LZ.dashFx = 0.25;
  Snd.dash();
}
function rollEfecto(dx, dz) {
  LZ.rollDir = [dx, dz];
  LZ.roll = 0.45;
  Snd.swish();
  Snd.burst(300, 0.18, 0.1, 'lowpass');
}
function respawn() {
  vbCancelar(true);
  if (instMorir()) return; // (caerte dentro de una instancia te saca: mundo/instancias.js)
  // en otro mapa, a su punto de aparición
  if (mapaEn(hero.x, hero.z) !== 'isla') {
    irAMapa(mapaEn(hero.x, hero.z));
    Snd.chime();
    return;
  }
  Object.assign(hero, { x: SPAWN[0], y: GY + 1.2, z: SPAWN[1], vx: 0, vz: 0, vy: 0, ground: false, gliding: false });
  cam.tx = hero.x;
  cam.tz = hero.z;
  Snd.chime();
}
/* La orden de cada fotograma: lo que quiere hacer el jugador, sacado de las teclas, el mando táctil y la cámara. La
   física (stepHero) solo lee la orden: así la puede dar un bot, una repetición o, con el online, el servidor. Lo que
   va en cola (saltar, dash, voltereta) se gasta aquí. */
function ordenDeTeclas() {
  const k = (...c) => (c.some(x => keys.has(x)) ? 1 : 0),
    O = {
      ix: k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + jx, // (sin normalizar: el mando táctil da menos de 1)
      iz: k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + jy,
      giro: cam.yaw, // (desde dónde mira la cámara: delante es hacia allí)
      salto: jumpHeld,
      saltoYa: jumpQ,
      bajar: keys.has('KeyC'),
      dash: dashQ,
      voltereta: rollQ
    };
  jumpQ = dashQ = rollQ = false;
  return O;
}
// aturdido: un corro de estrellas que gira sobre la cabeza (se encoge al acabarse) y un pitido de vez en cuando
const ATURDIDO = { pio: 0 };
function heroAturdido(dt) {
  const k = Math.min(1, hero.aturdido / 0.3),
    r = 0.12 + 0.12 * k,
    a0 = G.now * 5;
  for (let j = 0; j < 4; j++) {
    const a = a0 + (j / 4) * TAU;
    fx(
      [hero.x + Math.cos(a) * r, hero.y + 0.78 + 0.04 * Math.sin(a * 2 + a0), hero.z + Math.sin(a) * r],
      [0, 0, 0],
      0.2,
      [47, 48, 49],
      j % 2,
      0,
      0,
      2.8,
      0,
      1.4
    );
  }
  if ((ATURDIDO.pio -= dt) <= 0) {
    ATURDIDO.pio = 0.42;
    Snd.tone(1500 + Math.random() * 300, 1900 + Math.random() * 300, 0.12, 0.022 * k, 'sine');
  }
}
function stepHero(dt, t, O = ordenDeTeclas()) {
  vidaPaso(dt); // (tu vida: jugador/vida.js)
  manaPaso(dt); // (tu maná: jugador/mana.js)
  // aturdido (un golpe fuerte de un mob) o caído: sin moverse, saltar ni esquivar
  if (hero.aturdido > 0 || VIDA.muerto) {
    if (hero.aturdido > 0) {
      hero.aturdido -= dt;
      heroAturdido(dt);
    }
    O = { ...O, ix: 0, iz: 0, salto: false, saltoYa: false, dash: false, voltereta: false };
  }
  let ix = O.ix,
    iz = O.iz;
  const il = Math.min(1, Math.hypot(ix, iz));
  if (il > 0) {
    const l = Math.hypot(ix, iz);
    ix /= l;
    iz /= l;
  }
  const sy = Math.sin(O.giro),
    cy = Math.cos(O.giro);
  const wx = ix * cy - iz * sy,
    wz = -ix * sy - iz * cy;
  const pvx = hero.vx,
    pvz = hero.vz,
    wet =
      hero.ground &&
      (inWater(hero.x, hero.z) || inLagoon(hero.x, hero.z) || inMud(hero.x, hero.z) || terrenoMojado(hero.x, hero.z));
  if (wet !== hero.inW) {
    hero.inW = wet;
    if (wet) {
      Snd.splash(1);
      if (inWater(hero.x, hero.z) || terrenoMojado(hero.x, hero.z)) {
        ring(hero.x, hero.z, 2, 0.9, 1.4);
        ring(hero.x, hero.z, 1.2, 0.55, 1.0);
      }
      splashFx(14);
    } else hero.wetT = 5;
  }
  const mx =
    (wet ? 1.45 : MV.max) * (ATK.rDown || ABX.hold ? 0.55 : 1) * (ADM.fast ? 2.2 : 1) * (ABX.shadow > 0 ? 1.8 : 1);
  hero.dashT = Math.max(0, (hero.dashT || 0) - dt);
  const wish = mx * il;
  // salto (mantener = bhop): se salta ANTES de aplicar fricción
  let jumped = false;
  if ((O.salto || O.saltoYa) && hero.ground && stHay(ST.jump)) {
    stPagar(ST.jump);
    hero.vy = wet ? 2.6 : MV.jump;
    if (wet) {
      Snd.splash(0.6);
      splashFx(8);
    }
    hero.ground = false;
    jumped = true;
    Snd.jump();
  }
  if (O.saltoYa && !jumped && !hero.ground) {
    hero.jbuf = G.now;
    hero.jbufF = G.fr;
  }
  const jb = G.now - (hero.jbuf ?? -9) < 0.18 || G.fr - (hero.jbufF ?? -9) <= 2;
  if (!jumped && jb && !hero.ground && hero.wallN && (G.now - hero.wallT < 0.25 || G.fr - hero.wallF <= 2)) {
    const [ex, ez] = hero.wallN,
      vn = hero.vx * ex + hero.vz * ez;
    hero.vx += ex * (5.0 - Math.min(0, vn)) + wx * 0.9;
    hero.vz += ez * (5.0 - Math.min(0, vn)) + wz * 0.9;
    hero.vy = Math.max(hero.vy, 5.6);
    impact(hero.x - ex * 0.16, hero.y + 0.3, hero.z - ez * 0.16, ex, ez);
    hero.wallJumped = true;
    hero.airDashed = false;
    hero.dashT = 0;
    hero.wallT = -9;
    hero.wallF = -9;
    hero.jbuf = -9;
    hero.jbufF = -9;
    Snd.jump();
    Snd.burst(900, 0.12, 0.2);
  }
  if (hero.ground) {
    const spd = Math.hypot(hero.vx, hero.vz);
    if (spd > 0) {
      const drop = Math.max(spd, MV.stop) * (wet ? 3.2 : MV.fric) * dt,
        ns = Math.max(spd - drop, 0) / spd;
      hero.vx *= ns;
      hero.vz *= ns;
    }
    if (il > 0) accelerate(wx, wz, wish, wet ? 6 : MV.accel, 99, dt);
    if (wet && spd > 0.3) {
      hero.ringT = (hero.ringT || 0) - dt;
      if (hero.ringT <= 0) {
        hero.ringT = 0.17;
        ring(hero.x - hero.vx * 0.05, hero.z - hero.vz * 0.05, 1, 0.75, 1.1);
        if (Math.random() < 0.35) Snd.swish();
      }
    }
  } else if (hero.gliding) {
    // con el planeador, atrás no tira hacia atrás (frena: ver más abajo); solo cuentan los lados y delante
    const giz = Math.max(0, iz),
      gil = Math.hypot(ix, giz);
    if (gil > 0.01)
      accelerate((ix * cy - giz * sy) / gil, (-ix * sy - giz * cy) / gil, mx * Math.min(1, gil), MV.air, MV.airCap, dt);
  } else if (il > 0) accelerate(wx, wz, wish, MV.air, MV.airCap, dt);
  // dash (o la técnica que haya en Shift)
  if (O.dash && EQUIP.Shift && EQUIP.Shift !== 'dash') {
    castDash(EQUIP.Shift, il > 0 ? [wx, wz] : null);
    O.dash = false;
  }
  if (ABX.comet > 0) {
    ABX.comet -= dt;
    hero.vx = ABX.cdir[0] * 13;
    hero.vz = ABX.cdir[1] * 13;
    if (!hero.ground) hero.vy = Math.max(hero.vy, 0);
  }
  if (O.dash && hero.dashT <= 0 && (hero.ground || !hero.airDashed)) {
    let dx = wx,
      dz = wz;
    if (il === 0) {
      dx = Math.sin(hero.face);
      dz = Math.cos(hero.face);
    }
    hero.vx += dx * MV.dash;
    hero.vz += dz * MV.dash;
    if (!hero.ground) {
      hero.airDashed = true;
      hero.vy = Math.max(hero.vy, 0.6);
    }
    hero.dashT = MV.dashCD;
    habAviso('dash', 'ya', [dx, dz]);
    dashEfecto();
  }
  O.dash = false;
  // voltereta (Ctrl): rueda hacia donde vas, rápida y corta
  hero.rollCD = Math.max(0, (hero.rollCD || 0) - dt);
  if (O.voltereta && hero.ground && !(hero.roll > 0) && hero.rollCD <= 0 && stHay(10)) {
    let dx = wx,
      dz = wz;
    if (il === 0) {
      dx = Math.sin(hero.face);
      dz = Math.cos(hero.face);
    }
    hero.rollCD = 0.65;
    habAviso('roll', 'ya', [dx, dz]);
    stPagar(10);
    hero.face = Math.atan2(dx, dz);
    rollEfecto(dx, dz);
  }
  if (O.voltereta && EQUIP.Shift && EQUIP.Shift !== 'roll') {
    castDodge(EQUIP.Shift, il > 0 ? [wx, wz] : null);
    O.voltereta = false;
  }
  O.voltereta = false;
  if (hero.roll > 0) {
    hero.roll -= dt;
    if (hero.ground) {
      const u = clamp(hero.roll / 0.45, 0, 1),
        rs = 2.6 + 2.6 * u;
      hero.vx = hero.rollDir[0] * rs;
      hero.vz = hero.rollDir[1] * rs;
    }
  }
  hero.dashFx = Math.max(0, (hero.dashFx || 0) - dt);
  const hs = Math.hypot(hero.vx, hero.vz),
    tp = ATK.lunge > 0 ? 13 : ABX.comet > 0 ? 14 : MV.top;
  if (hs > tp) {
    hero.vx *= tp / hs;
    hero.vz *= tp / hs;
  }
  // colisiones con deslizamiento (y contacto con pared para el wall jump)
  const tx = hero.x + hero.vx * dt,
    tz = hero.z + hero.vz * dt;
  let nx = tx,
    nz = tz;
  if (hero.y > GY - 0.6 && !(ATK.lunge > 0)) {
    [nx, nz] = collide(tx, tz);
    if (nx !== tx || nz !== tz) {
      let ex = nx - tx,
        ez = nz - tz;
      const el = Math.hypot(ex, ez);
      if (el > 1e-5) {
        ex /= el;
        ez /= el;
        hero.wallN = [ex, ez];
        hero.wallT = G.now;
        hero.wallF = G.fr;
        const vn = hero.vx * ex + hero.vz * ez;
        if (vn < 0) {
          hero.vx -= vn * ex;
          hero.vz -= vn * ez;
        }
      }
    }
  }
  [nx, nz] = chocarCanto(nx, nz);
  hero.x = nx;
  hero.z = nz;
  // suelo, caída fuera del mapa y planeador
  const fy = groundAt(hero.x, hero.z, hero.y),
    JH = (MV.jump * MV.jump) / (2 * MV.grav);
  if (hero.ground && (fy === null || fy < hero.y - 0.3)) hero.ground = false;
  if (!hero.ground) {
    const below = fy === null ? 99 : hero.y - fy;
    const overFire = GEYSERS.some(
      ([gx, gz, gy], k) => islitaAbierta(k) && Math.hypot(hero.x - gx, hero.z - gz) < 0.75 && hero.y < gy + 9
    );
    if (
      !ADM.fly &&
      !(ABX.phoenix > 0) &&
      !hero.gliding &&
      O.salto &&
      (below > 2 * JH || (overFire && below > 0.3)) &&
      hero.vy < 0.6 &&
      !ST.agot &&
      ST.v > 5
    ) {
      hero.gliding = true;
      Snd.glide();
    }
    // (planeoAuto: abierto a la fuerza en las nubes y en las corrientes, sin gastar aguante: mundo/bajada.js)
    if (hero.gliding && !hero.inGeyserNow && !hero.planeoAuto) {
      stPagar(ST.glide * dt);
    }
    if (hero.gliding && (below < 0.2 || (!hero.planeoAuto && (!O.salto || ST.v <= 0)))) hero.gliding = false;
    // hoguera: el aire caliente solo te sube si llevas el planeador abierto encima
    hero.inGeyserNow = overFire && hero.gliding;
    for (const [k, [gx, gz, gy]] of GEYSERS.entries()) {
      if (!islitaAbierta(k)) continue;
      const d = Math.hypot(hero.x - gx, hero.z - gz);
      if (d < 0.75 && hero.y < gy + 9) {
        if (!hero.gliding) continue;
        const k = (1 - d / 0.75) * 1.7 + 0.3;
        hero.vy += 16 * k * dt;
        if (hero.vy > 6.5) hero.vy = 6.5;
        hero.inGeyser = 1;
        hero.liftT = G.now;
        ST.v = Math.min(ST.max, ST.v + 32 * dt);
      }
    }
    if (hero.gliding) {
      const pin = clamp(O.iz, -1, 1),
        gs0 = Math.hypot(hero.vx, hero.vz),
        // atrás (S) no da la vuelta: levanta el morro como un ala delta, cambia velocidad por algo de altura y frena;
        // ya lento, cae despacio (casi en pérdida)
        flare = Math.max(0, -pin),
        tvy =
          hero.planeoAuto && hero.planeoVy != null
            ? hero.planeoVy // (lo que marca la bajada o la corriente)
            : pin > 0
              ? -0.7 - 2.6 * pin
              : flare > 0
                ? gs0 > 1.3
                  ? Math.min(2.4, 0.62 * gs0) * flare
                  : -0.5
                : -0.7,
        maxG = 3.6 + 2.4 * Math.max(0, pin);
      hero.flare = lerp(hero.flare || 0, flare > 0 && gs0 > 1.3 ? flare : 0, 1 - Math.exp(-6 * dt));
      hero.vy += (tvy - hero.vy) * (1 - Math.exp(-(flare > 0 ? 5 : 3.5) * dt));
      const fx = Math.sin(hero.face),
        fz = Math.cos(hero.face);
      if (pin > 0) {
        hero.vx += fx * 3.2 * pin * dt;
        hero.vz += fz * 3.2 * pin * dt;
      } else if (flare === 0 && gs0 < 3) {
        // tras frenar, la vela vuelve a coger velocidad poco a poco
        hero.vx += fx * 1.3 * dt;
        hero.vz += fz * 1.3 * dt;
      }
      // dirección: sin la parte de atrás (A/D giran, W empuja; S solo frena)
      const giz = Math.max(0, iz),
        gil = Math.hypot(ix, giz);
      if (gil > 0.01) accelerate((ix * cy - giz * sy) / gil, (-ix * sy - giz * cy) / gil, maxG, 2.2, 99, dt);
      const gs = Math.hypot(hero.vx, hero.vz);
      // frenando: la velocidad se gasta en subir (más deprisa cuanto más rápido vas)
      if (flare > 0 && gs > 1.2) {
        const k = Math.max(1.2, gs - (2 + 0.45 * gs) * flare * dt) / gs;
        hero.vx *= k;
        hero.vz *= k;
      } else if (gs > maxG) {
        const k = Math.max(maxG, gs - 0.35 * dt) / gs;
        hero.vx *= k;
        hero.vz *= k;
      }
    } else if (ABX.phoenix > 0) {
      const up = (O.salto ? 1 : 0) - (O.bajar ? 1 : 0);
      hero.vy += ((up ? up * 5 : 0.6) - hero.vy) * (1 - Math.exp(-4 * dt));
      if (il > 0) accelerate(wx, wz, 7.5, 6, 99, dt);
      const fs = Math.hypot(hero.vx, hero.vz);
      if (fs > 7.5) {
        hero.vx *= 7.5 / fs;
        hero.vz *= 7.5 / fs;
      }
    } else if (ADM.fly) {
      hero.vy = ((O.salto ? 1 : 0) - (O.bajar ? 1 : 0)) * 4.5;
      if (il > 0) accelerate(wx, wz, mx * 1.6, MV.accel, 99, dt);
      const fs = Math.hypot(hero.vx, hero.vz);
      if (fs > 0) {
        const ns = Math.max(0, fs - 6 * dt) / fs;
        hero.vx *= ns;
        hero.vz *= ns;
      }
    } else if (!ABX.grap) hero.vy -= MV.grav * dt;
    const py = hero.y;
    hero.y += hero.vy * dt;
    chocarPanza(py);
    const f2 = groundAt(hero.x, hero.z, py);
    if (f2 !== null && hero.y <= f2) {
      hero.y = f2;
      hero.ground = true;
      hero.gliding = false;
      hero.planeoAuto = false;
      hero.planeoVy = null;
      hero.airDashed = false;
      hero.wallJumped = false;
      hero.land = Math.min(1, -hero.vy / 5);
      hero.vy = 0;
      if (!O.salto) Snd.land();
    }
    if (hero.y < -14 && !bajadaActiva()) respawn();
  } else hero.y = lerp(hero.y, fy, 1 - Math.exp(-20 * dt));
  const sp = Math.hypot(hero.vx, hero.vz),
    mira = objMirar(); // (con objetivo, el cuerpo hacia él, ande hacia donde ande: combate/objetivo.js)
  if (mira !== null || sp > 0.25) {
    let tf = mira ?? Math.atan2(hero.vx, hero.vz),
      d = tf - hero.face;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    hero.face += d * (1 - Math.exp(-(mira !== null ? 14 : hero.ground ? 12 : 5) * dt));
  }
  // andando hacia atrás (mirando al objetivo), las piernas también van hacia atrás
  const atras = hero.vx * Math.sin(hero.face) + hero.vz * Math.cos(hero.face) < -0.3 * sp ? -1 : 1;
  hero.phase += atras * Math.min(sp, 4) * dt * 5.2;
  if (hero.ground && sp > 0.4) {
    const ph = Math.floor(hero.phase / Math.PI);
    if (ph !== hero.lastStep) {
      hero.lastStep = ph;
      if (!hero.inW) {
        Snd.step(sp > 3);
        if (hero.wetT > 0) footprint(ph);
        persPisada(ph, sp);
      }
    }
  }
  hero.wetT = Math.max(0, (hero.wetT || 0) - dt);
  if (hero.ground) {
    ST.wait -= dt;
    if (ST.wait <= 0) ST.v = Math.min(ST.max, ST.v + ST.regen * dt);
  }
  if (ST.v < 0) ST.v = 0;
  if (ST.agot && ST.v >= ST.max * ST.vuelve) ST.agot = false;
  if (ST.inf) ST.v = ST.max;
  // aceleración en ejes locales (para inclinar el cuerpo y mover la capa)
  const ax = (hero.vx - pvx) / Math.max(dt, 1e-3),
    az = (hero.vz - pvz) / Math.max(dt, 1e-3);
  const fx = Math.sin(hero.face),
    fz = Math.cos(hero.face),
    rxv = fz,
    rzv = -fx;
  hero.lf = hero.vx * fx + hero.vz * fz;
  hero.ls = hero.vx * rxv + hero.vz * rzv;
  hero.af = clamp(ax * fx + az * fz, -30, 30);
  hero.as = clamp(ax * rxv + az * rzv, -30, 30);
  hero.land = Math.max(0, (hero.land || 0) - dt * 4);
  return sp;
}
