/* ---------------- bucle ---------------- */
let AW = 384,
  AH = 240;
// resolución automática (GFX.res = 0): sigue al zoom. Cámara pegada al personaje → 300; alejada del todo o en el mapa
// → 480 (un 20 % más que las fijas de 250 y 400). Va de 10 en 10 para no cambiar cada fotograma.
let resAhora = 0;
function resAuto() {
  const z = clamp(cam.dist / cam.distT, ZMIN, ZMAX),
    k = Math.max(Math.log(z / ZMIN) / Math.log(ZMAX / ZMIN), MAP.e);
  return Math.round(lerp(300, 480, k) / 10) * 10;
}
// el lienzo se muestra a una escala entera de píxeles de pantalla (cada píxel del juego, k×k píxeles reales). Con una
// escala no entera unas filas salían de 2 píxeles y otras de 3, y al mover la cámara (que desplaza el lienzo fracciones
// de píxel) esas filas dobles corrían por la pantalla como líneas finas. Se elige la k que deja la resolución más cerca
// de la pedida; el lienzo se centra y lo que sobra (menos de k píxeles reales) queda fuera de la ventana.
const PRES = { k: 1, w: innerWidth, h: innerHeight, l: 0, t: 0, dpr: 1 };
function size() {
  resAhora = GFX.res || resAuto();
  const dpr = devicePixelRatio || 1,
    W = Math.round(innerWidth * dpr),
    H = Math.round(innerHeight * dpr),
    S = Math.min(W, H),
    r = ADM.nopix ? Math.min(S, 900) : resAhora; // sin filtro: casi a resolución de pantalla
  let k = Math.max(1, Math.floor(S / r));
  if (Math.abs(Math.log(S / (k + 1) / r)) < Math.abs(Math.log(S / k / r))) k++;
  AW = Math.ceil(W / k);
  AH = Math.ceil(H / k);
  Object.assign(PRES, {
    k,
    dpr,
    w: (AW * k) / dpr,
    h: (AH * k) / dpr,
    l: -Math.floor((AW * k - W) / 2) / dpr,
    t: -Math.floor((AH * k - H) / 2) / dpr
  });
  for (const c of [canvas, document.getElementById('herov')]) {
    c.style.width = PRES.w + 'px';
    c.style.height = PRES.h + 'px';
    c.style.left = PRES.l + 'px';
    c.style.top = PRES.t + 'px';
  }
}
addEventListener('resize', size);
size();
const tagEl = document.getElementById('ptag'),
  stamEl = document.getElementById('stamv');
function project(p) {
  const c = RC,
    cp = Math.cos(c.pitch),
    eye = [
      c.tx + Math.sin(c.yaw) * cp * c.dist,
      c.ty + Math.sin(c.pitch) * c.dist,
      c.tz + Math.cos(c.yaw) * cp * c.dist
    ];
  const f = norm([c.tx - eye[0], c.ty - eye[1], c.tz - eye[2]]),
    r = norm(cross(f, [0, 1, 0])),
    u = cross(r, f),
    v = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]],
    z = v[0] * f[0] + v[1] * f[1] + v[2] * f[2];
  const k = 1 / Math.tan(0.31);
  return [
    0.5 + ((v[0] * r[0] + v[1] * r[1] + v[2] * r[2]) / z) * k * 0.5 * (AH / AW),
    0.5 - ((v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / z) * k * 0.5,
    z > 0.2
  ];
}
const statsEl = document.getElementById('stats'),
  speedEl = document.getElementById('speed'),
  mapEl = document.getElementById('maplbl'),
  blurCv = document.getElementById('blurv'),
  heroCv = document.getElementById('herov'),
  hctx = heroCv.getContext('2d'),
  maskCv = document.createElement('canvas'),
  mctx = maskCv.getContext('2d');
let last = performance.now(),
  fc = 0,
  fts = 0;
const prediccionGiro = { duracion: 0, espera: 0, giro: 0, factor: 1.5 };
function frame(now) {
  const rawDt = (now - last) / 1000, // el de verdad, para medir; el juego usa dt, con tope
    dtR = Math.min(0.05, rawDt), // (la cámara y la interfaz van con este, el real)
    esc = TIEMPO.pausa ? 0 : TIEMPO.escala,
    dt = dtR * esc;
  last = now;
  TIEMPO.reloj += dt;
  const t = TIEMPO.reloj;
  perfStart();
  depPaso(dtR);
  cam.yawT += rotHeld * 1.8 * dtR;
  G.now = t;
  // durmiendo en la cama del rincón del descanso, el personaje lo mueve dormPaso (en pausa, nadie se mueve)
  const sp = esc === 0 ? 0 : RUTA.on ? rutaPaso(dt) : DORM.on ? dormPaso(dt) : stepHero(dt, t);
  if (esc > 0) {
    vbPaso(dt);
    entradaPaso(dt);
    bajadaPaso(dt); // (entre tu isla y el mundo principal, por las nubes: mundo/bajada.js)
    calorPaso(dt); // (el mapa de calor de splats, si está puesto: visual/calor.js)
    instPaso(dt); // (lo que se mueve dentro de una instancia: mundo/instancias.js)
    puertasPaso(dt); // (las puertas con candado que llevan a ellas: mundo/puertas.js)
    persPaso(dt, sp);
    rinconPaso(t, dt);
  }
  const look = 0.35;
  cam.tx = lerp(cam.tx, hero.x + hero.vx * look, 1 - Math.exp(-4 * dtR));
  cam.tz = lerp(cam.tz, hero.z + hero.vz * look, 1 - Math.exp(-4 * dtR));
  cam.ty = lerp(cam.ty, hero.y + 0.35 + DORM.alto, 1 - Math.exp(-4 * dtR));
  cam.yaw = lerp(cam.yaw, cam.yawT, 1 - Math.exp(-6 * dtR));
  cam.pitch = lerp(
    cam.pitch,
    hero.y < GY - 0.6 && !ADM.cam ? Math.min(cam.pitchT, 0.42) : cam.pitchT,
    1 - Math.exp(-(ADM.cam ? 8 : 3) * dtR)
  );
  // al andar, el zoom vuelve poco a poco a la distancia de siempre (ZSTART, algo menos que lo más lejos); la rueda manda
  // mientras se usa (MAP.t: el último paso de rueda) y en el mapa, el editor o la cámara libre no se toca
  if (
    !ADM.cam &&
    !ED.on &&
    !MAP.on &&
    MAP.e < 0.01 &&
    Math.hypot(hero.vx, hero.vz) > 0.6 &&
    performance.now() - (MAP.t || 0) > 1200
  )
    cam.zoom = lerp(cam.zoom, ZSTART, 1 - Math.exp(-1.3 * dtR));
  cam.dist = lerp(cam.dist, cam.distT * cam.zoom, 1 - Math.exp(-4 * dtR));
  MAP.k = clamp(MAP.k + (MAP.on ? dtR : -dtR) / 0.9, 0, 1);
  MAP.e = smooth01(MAP.k);
  // primer plano: al acercar del todo la cámara baja, se centra en el personaje (sin adelantarse) y se acerca más
  {
    const e = MAP.e,
      ck = ADM.cam ? 0 : smooth01((ZCERCA - 0.09 - cam.dist / cam.distT) / 0.26) * (1 - e),
      cp = lerp(cam.pitch, 0.3, ck),
      ctx = lerp(cam.tx, hero.x, ck),
      cty = lerp(cam.ty, hero.y + 0.34, ck),
      ctz = lerp(cam.tz, hero.z, ck);
    RC = {
      yaw: cam.yaw,
      pitch: lerp(cp, 1.22, e),
      dist: lerp(cam.dist, 40, e),
      tx: lerp(ctx, hero.x, e),
      ty: lerp(cty, hero.y - 1.0, e),
      tz: lerp(ctz, hero.z, e)
    };
  }
  // (la resolución automática solo cambia con el zoom ya quieto, o en el mapa: si cambiara durante el zoom, todos los píxeles
  // se recolocarían a saltos)
  if (
    !GFX.res &&
    resAuto() !== resAhora &&
    (MAP.e > 0.01 || Math.abs(cam.dist - cam.distT * cam.zoom) < 0.01 * cam.dist)
  )
    size();
  // el editor lleva su propia cámara; sus gizmos se colocan ya con la de este fotograma (y antes de juntar las filas
  // cambiadas: si no, irían un fotograma por detrás y, como van pegados a la cámara, se descolocarían al girar)
  manoCamara(RC, dtR);
  if (ED.on) RC = edPaso(dtR, t);
  pincelAgua(t); // (el agua pintada con el pincel, también con el editor abierto)
  if (HOL.shake > 0.01) {
    const a = HOL.shake * HOL.shake * 0.12;
    RC.tx += (Math.random() - 0.5) * a;
    RC.ty += (Math.random() - 0.5) * a;
    RC.tz += (Math.random() - 0.5) * a;
  }
  bajadaSacudir(RC, t); // (la tormenta de la subida: mundo/bajada.js)
  mapEl.style.opacity = MAP.e > 0.6 ? 1 : 0;
  document.body.classList.toggle('enmapa', MAP.e > 0.3); // en el mapa, sin interfaz (ver base.css)
  mapHover();
  mapaMundoPaso(); // (en un mundo, el mapa es una imagen 2D: ui/mapa-mundo.js)
  zonaPaso(dtR); // (cambiar de zona: mundo/zonas.js)
  artePaso(dt); // (la dirección de arte de los mapas de arte: mundo/mapas-arte.js; lo que se mueve va con el reloj del juego)
  viajePaso();
  {
    const show =
      started &&
      !menuOpen &&
      !MAP.on &&
      !ED.on &&
      !document.pointerLockElement &&
      !matchMedia('(pointer:coarse)').matches;
    if (show !== G.phint) {
      G.phint = show;
      phintEl.style.display = show ? 'block' : 'none';
    }
  }
  perfMark('jugador');
  stepWeather(dt);
  perfMark('m:clima');
  redPaso(dt);
  titeresPaso(t, dt);
  perfMark('titeres');
  updateWorld(t, dt, sp);
  updateIslandLoad(dt, !G.islInit);
  if (TERRENOS.length) terrenoPaso();
  perfMark('carga');
  G.islInit = true;
  applySky(t);
  perfMark('cielo');
  G.stage.update(dt, t);
  perfMark('escena');
  {
    const R = ED.on || radioCarga() >= 99 || MAP.e > 0.02 ? 0 : radioCarga() + 0.4, // (en el editor, sin radio: se ve todo)
      ty = 0.37;
    G.world.cull = {
      tx: (ty * AW) / AH,
      ty,
      mg: 0.9,
      hx: ED.on ? ED.foco[0] : hero.x, // (con el editor, lo que se ve alrededor del foco)
      hz: ED.on ? ED.foco[2] : hero.z,
      r2: R * R,
      islets: ISL_CULL,
      main: ISL_MAIN,
      ranges: entLejosRangos([
        [0, G.staticEnd],
        [G.die0, G.moon0],
        [G.dyn0, G.star0]
      ])
    };
  }
  const rows = G.stage.rows,
    changed = [];
  for (let r = 0; r < rows.length; r++)
    if (rows[r]) {
      changed.push(r);
      rows[r] = 0;
    }
  // enfoque según el zoom: cerca → solo el mago nítido; muy lejos → la isla se desenfoca y lo lejano queda nítido
  G.dof = [0, 0, 0, 0];
  // mapa: luna y estrellas fuera, marcador sobre el mago
  if (Math.abs(MAP.e - MAP.lastE) > 0.02 || (MAP.e === 0) !== (MAP.lastE === 0)) {
    MAP.lastE = MAP.e;
    const D = G.D;
    for (let i = G.moon0; i < G.dyn0; i++) D[i * 16 + 3] = G.moonD[i - G.moon0] * (1 - MAP.e);
    for (let r = G.moon0 >> 9; r <= (G.dyn0 - 1) >> 9; r++) G.stage.rows[r] = 1;
    G.starForce = 1;
  }
  {
    const D = G.D,
      e = MAP.e;
    for (let n = 0; n < 48; n++) {
      const o = (G.mark0 + n) * 16;
      if (e < 0.05) {
        D[o + 3] = 0;
        continue;
      }
      if (n < 32) {
        const a = (n / 32) * TAU + t * 1.5,
          r = 0.55 + 0.12 * Math.sin(t * 4);
        D[o] = hero.x + Math.cos(a) * r;
        D[o + 1] = hero.y + 0.1;
        D[o + 2] = hero.z + Math.sin(a) * r;
        D[o + 3] = 2.6 * e;
      } else D[o + 3] = 0;
    }
    for (let r = G.mark0 >> 9; r <= (G.mark0 + 47) >> 9; r++) G.stage.rows[r] = 1;
  }
  dibujarHitboxes();
  // el motor guarda la profundidad en un margen de ±radius alrededor del objetivo de la cámara: más allá todo cuenta
  // como cielo y no lleva contorno. Este ajuste lo amplía (en el mapa, lo bastante para verlo todo)
  G.world.radius = Math.max(GFX.outline, lerp(0, 90, MAP.e));
  calmaPinos();
  estiloAntesDeDibujar();
  perfMark('prep');
  const gq = perfGpuBegin(),
    dq = gq ? null : depGpuBegin();
  const giroOrden = RC.yaw - (G.yawAntes ?? RC.yaw);
  G.yawAntes = RC.yaw;
  const vertical = RC.pitch - (G.pitchAntes ?? RC.pitch);
  G.pitchAntes = RC.pitch;
  const velocidadAngular = Math.hypot(giroOrden, vertical);
  const focoPrevio = G.focoLento;
  G.focoLento = [RC.tx, RC.ty, RC.tz, RC.dist];
  const giroLento =
    GFX.destellos &&
    velocidadAngular > 0.000001 &&
    velocidadAngular < 0.0031 &&
    focoPrevio &&
    G.focoLento.every((v, i) => Math.abs(v - focoPrevio[i]) < 0.002) &&
    !ED.on &&
    !MAP.e &&
    !ADM.nopix &&
    !estiloNuevo();
  const inclina = GFX.giroVertical && Math.abs(vertical) > 1e-4 && Math.abs(vertical) < 0.08;
  const gira = Math.abs(giroOrden) > 1e-4 || inclina;
  const adelanto = adelantoGiro(
    prediccionGiro,
    inclina && Math.abs(vertical) > Math.abs(giroOrden) ? vertical : giroOrden,
    G.world.sortAge === 0,
    GFX.giroEstable && G.world.sortMode === 'paralelo' && rawDt < 0.1,
    GFX.giroPreciso
  );
  const fr = {
    raw: ADM.nopix,
    width: AW,
    height: AH,
    time: t,
    yaw: RC.yaw,
    pitch: RC.pitch,
    dist: RC.dist,
    target: [RC.tx, RC.ty, RC.tz],
    changedRows: changed,
    sky: G.sky,
    dof: ED.on ? null : G.dof, // (en el editor, sin desenfoque: los gizmos van muy cerca de la cámara)
    // mientras la cámara gira: reordenar en cada fotograma y con la cámara adelantada a donde estará cuando llegue el orden
    sortHold: gira ? 1 : GFX.sort,
    sortFast: GFX.giroPreciso,
    sortPitch: inclina ? clamp(vertical * adelanto, -0.08, 0.08) : 0,
    islaColor: GFX.colorEstable && gira && !ED.on && !MAP.e && !ADM.nopix && Math.abs(giroOrden) < 0.06,
    sortTurn: giroOrden * (globalThis.__inkAdelanto ?? -prediccionLimitada(giroOrden, adelanto, GFX.giroPreciso)),
    sortKey: 'distancia', // (el orden de los splats, por distancia a la cámara y con tramos fijos: no se recolocan al girar)
    nativeOnly: estiloNuevo(), // (estilo nuevo: sin la pasada 2×2; visual/estilo.js)
    trama: estiloNuevo() && ESTILO.nuevo.trama, // (estilo nuevo: lo transparente, con tramado en vez de mezcla)
    islaSlow: giroLento && (velocidadAngular < 0.00055 ? 5 : 3),
    islaPares: GFX.pares && !ED.on && !MAP.e && !ADM.nopix && !estiloNuevo(),
    islaNucleos: GFX.nucleos && !estiloNuevo() && !ED.on && !ADM.nopix,
    edgeSamples: true, // (la pasada 2×2 solo cerca de las siluetas contra el cielo, que es donde se usa)
    softSkip: 2, // (lo blando y transparente de más de 2 px, como nubes y niebla, no va en la pasada de 2×2)
    prepass: true, // (el motor calcula cada splat una vez por fotograma y las dos pasadas lo leen: engine/src/webgl/pipeline.mjs)
    parallelSort: ORDEN_PAR,
    isle: [
      ED.on ? ED.foco[0] : hero.x,
      ED.on ? ED.foco[2] : hero.z,
      ED.on || radioCarga() >= 99 ? 999 : lerp(radioCarga(), 40, MAP.e),
      G.staticEnd
    ],
    f3: HOL.f3,
    f3d: HOL.f3d,
    f4: ABX.f4,
    f4d: ABX.f4d,
    f5: ABX.f5,
    f5d: ABX.f5d,
    base: [G.base0, G.base1, 0, 0],
    islets: ISL_U,
    capas: CAPAS_U,
    main: ISL_MAIN,
    isle2: [G.die0, G.moon0, G.dyn0, G.star0],
    isleFar: ENT_LEJOS_U, // (lo que se ve desde lejos: lo rellena entLejosRangos, más arriba)
    actor: [hero.x, hero.z, GFX.wind ? 0.45 : 0, hero.y],
    grass: [calmaHierba(), 0.7 + WX.wind, G.grassStart, G.staticEnd],
    style: estiloFrame(t),
    dens: calorFrame()
  };
  renderer.render(G.world, fr);
  perfGpuEnd(gq);
  depGpuEnd(dq);
  depDibujo(changed.length);
  cargaTrasDibujar();
  estiloDespuesDeDibujar();
  perfMark('render');
  // fotograma de impacto del púrpura: blanco, blanco y negro, negativo y vuelta al color
  {
    const ft = (now - HOL.flashT) / 1000,
      fl = document.getElementById('flash');
    if (ft >= 0 && ft < 0.62) {
      let fx = '';
      if (ft < 0.06) {
        fl.style.opacity = 1;
      } else {
        fl.style.opacity = 0;
        fx =
          ft < 0.2
            ? 'grayscale(1) contrast(3.2) brightness(1.15)'
            : ft < 0.34
              ? 'grayscale(1) invert(1) contrast(3.5)'
              : ft < 0.42
                ? 'grayscale(1) contrast(2.4)'
                : `grayscale(${(1 - (ft - 0.42) / 0.2).toFixed(2)})`;
      }
      document.body.style.filter = fx;
      HOL.fxOn = true;
    } else if (HOL.fxOn) {
      HOL.fxOn = false;
      fl.style.opacity = 0;
      document.body.style.filter = '';
    }
  }
  // zoom muy cerca: desenfoque gaussiano de todo menos el mago (capa borrosa con un hueco en él)
  {
    const z = cam.dist / cam.distT,
      bk = GFX.dof ? smooth01((ZCERCA - z) / 0.22) * (1 - MAP.e) : 0;
    if (bk > 0.02) {
      // capa borrosa encima de todo y, por encima, el mago nítido recortado por su propia silueta (sus splats proyectados)
      blurCv.style.display = 'block';
      const f = `blur(${(1.5 + 9 * bk).toFixed(1)}px)`;
      blurCv.style.backdropFilter = f;
      blurCv.style.webkitBackdropFilter = f;
      blurCv.style.opacity = Math.min(1, bk * 1.6).toFixed(2);
      if (!G.heroIdx) G.heroIdx = heroIndices();
      if (heroCv.width !== AW || heroCv.height !== AH) {
        heroCv.width = AW;
        heroCv.height = AH;
      }
      const a = project([hero.x, hero.y, hero.z]),
        b2 = project([hero.x, hero.y + 0.75, hero.z]),
        ppu = (Math.abs(a[1] - b2[1]) * AH) / 0.75,
        rad = Math.max(0.8, 0.03 * ppu);
      const c = RC,
        cp = Math.cos(c.pitch),
        eye = [
          c.tx + Math.sin(c.yaw) * cp * c.dist,
          c.ty + Math.sin(c.pitch) * c.dist,
          c.tz + Math.cos(c.yaw) * cp * c.dist
        ];
      const fw = norm([c.tx - eye[0], c.ty - eye[1], c.tz - eye[2]]),
        rt = norm(cross(fw, [0, 1, 0])),
        up = cross(rt, fw),
        k = 1 / Math.tan(0.31),
        D = G.D,
        HI = G.heroIdx;
      if (maskCv.width !== AW || maskCv.height !== AH) {
        maskCv.width = AW;
        maskCv.height = AH;
      }
      mctx.clearRect(0, 0, AW, AH);
      mctx.fillStyle = '#fff';
      mctx.beginPath();
      for (let n = 0; n < HI.length; n++) {
        const o = HI[n] * 16;
        if (D[o + 1] < -50 || D[o + 3] <= 0) continue;
        const vx = D[o] - eye[0],
          vy = D[o + 1] - eye[1],
          vz = D[o + 2] - eye[2],
          zz = vx * fw[0] + vy * fw[1] + vz * fw[2];
        if (zz < 0.2) continue;
        const sx = (0.5 + ((vx * rt[0] + vy * rt[1] + vz * rt[2]) / zz) * k * 0.5 * (AH / AW)) * AW,
          sy = (0.5 - ((vx * up[0] + vy * up[1] + vz * up[2]) / zz) * k * 0.5) * AH;
        mctx.moveTo(sx + rad * 1.25, sy);
        mctx.arc(sx, sy, rad * 1.25, 0, TAU);
      }
      mctx.fill();
      // el mago nítido con el borde suavizado (máscara de su silueta, difuminada)
      hctx.clearRect(0, 0, AW, AH);
      hctx.globalCompositeOperation = 'source-over';
      hctx.filter = 'none';
      hctx.drawImage(canvas, 0, 0);
      hctx.globalCompositeOperation = 'destination-in';
      hctx.filter = `blur(${Math.max(0.6, rad * 0.9).toFixed(2)}px)`;
      hctx.drawImage(maskCv, 0, 0);
      hctx.filter = 'none';
      hctx.globalCompositeOperation = 'source-over';
      // el desenfoque va creciendo desde el mago hacia fuera
      {
        const hx = (a[0] + b2[0]) * 0.5 * innerWidth,
          hy = (a[1] + b2[1]) * 0.5 * innerHeight,
          Hs = Math.abs(a[1] - b2[1]) * innerHeight;
        const m = `radial-gradient(ellipse ${(Hs * 1.5).toFixed(0)}px ${(Hs * 1.7).toFixed(0)}px at ${hx.toFixed(0)}px ${hy.toFixed(0)}px, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0.55) 30%, black 100%)`;
        blurCv.style.maskImage = m;
        blurCv.style.webkitMaskImage = m;
      }
      heroCv.style.display = 'block';
      heroCv.style.filter = canvas.style.filter || '';
      heroCv.style.opacity = blurCv.style.opacity;
    } else if (blurCv.style.display !== 'none') {
      blurCv.style.display = 'none';
      heroCv.style.display = 'none';
    }
  }
  Snd.update(t, hero, sp);
  {
    const p = project([hero.x, hero.y + 0.85, hero.z]);
    tagEl.style.left = p[0] * 100 + '%';
    tagEl.style.top = p[1] * 100 + '%';
    tagEl.style.display = p[2] && keys.has('Tab') ? 'block' : 'none';
    chatPaso(dt);
    stamEl.style.width = ((ST.v / ST.max) * 100).toFixed(1) + '%';
    stamEl.style.background = ST.v < ST.wall ? '#e05a5a' : '#ffd166';
  }
  speedEl.style.display = GFX.prof ? 'block' : 'none';
  speedEl.textContent = (sp * 50).toFixed(0) + ' u/s';
  speedEl.style.color = sp > MV.max * 1.15 ? '#ffd166' : '#e8e2ff';
  fc++;
  fts += Math.min(1, (now - (G.lastNow ?? now)) / 1000);
  G.lastNow = now;
  perfMark('despues');
  perfEnd(rawDt);
  if (fts > 0.5) {
    statsEl.style.display = PERF.on ? 'none' : ''; // (con el rendimiento abierto, ya lo dice su panel)
    if (!PERF.on)
      statsEl.textContent = `${Math.round(fc / fts)} fps · ${(G.world.drawn ?? G.world.count).toLocaleString('es-ES')} splats en pantalla · x ${hero.x.toFixed(1)} y ${hero.y.toFixed(1)} z ${hero.z.toFixed(1)}${redMedidor()}`;
    fc = 0;
    fts = 0;
  }
  requestAnimationFrame(frame);
}
// la pantalla de carga (carga/carga.js) avisa cuando ya se ve; entonces se construye la isla, que deja ocupado el
// hilo principal unos segundos, y la pantalla se quita sola al resolverse en el primer fotograma (cargaTrasDibujar)
(globalThis.CARGA ? globalThis.CARGA.listo() : Promise.resolve()).then(async () => {
  try {
    await setup();
    vbCargar(); // vuelve a donde lo dejaste
    zonasArrancar(); // (tus entidades sobre la isla)
    redArrancar(); // (el online, si hay a dónde conectar)
    started = true;
    requestAnimationFrame(frame);
    globalThis.__ok = 'ok';
  } catch (e) {
    const msg = 'Error: ' + e.message;
    if (globalThis.CARGA) globalThis.CARGA.error(msg);
    else document.getElementById('load').textContent = msg;
    globalThis.__ok = 'ERR ' + e.stack;
    console.error(e);
  }
});
// gancho para las pruebas automáticas (tests/humo.py)
globalThis.__game = {
  hero,
  depTexto,
  perfResumen,
  PROTOS,
  protoDatos,
  MAPA_POOL,
  PRUEBA,
  irAMapa,
  ESPACIO,
  TERRENOS,
  ENTS,
  MOBS,
  ED,
  edPantalla,
  edSeleccionar,
  edCentro,
  mobCrear,
  mobGolpe,
  entCrear,
  entBorrar,
  entCambiar,
  entDatos,
  CAPAS,
  capaPoner,
  groundAt,
  collide,
  cam,
  keys,
  ISLA_SOLIDA,
  chocarCanto,
  GFX,
  ADM,
  G: () => G,
  mirar: s => eval(s), // (depuración: leer cualquier cosa del juego desde la consola)
  WX,
  HOL,
  techKey,
  ABX,
  EQUIP,
  saveInv,
  castDash,
  castDodge,
  castBasic,
  castMagic,
  castUlt,
  holdStart,
  holdEnd,
  MUS,
  setChar,
  PERS,
  DORM,
  RIN,
  dormEmpezar,
  dormDespertar,
  POSE,
  persEmpezar,
  FXP,
  ST,
  ISL,
  ABIL,
  CHARS,
  MAP,
  zoneAt,
  updateWorld,
  ESTILO,
  PERF,
  perfSet,
  perfSummary,
  RUTA,
  BANCO,
  CARGA_MED,
  streamInfo,
  get menuOpen() {
    return menuOpen;
  },
  get invOpen() {
    return invOpen;
  }
};
globalThis.__setDay = d => {
  WX.day = d;
};
