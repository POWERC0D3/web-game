/* ---------------- estilo visual (admin → Estilo) ----------------
   Bloques para probar el aspecto del juego sin perder el de siempre:
   - Paleta: no cambia qué color tiene cada cosa, solo cómo se ve (saturación de fondo, objetos y personaje; brillo,
     contraste, calidez y un toque pastel). "Original" = como siempre.
   - Iluminación nueva (interruptor vieja/nueva): menos luz ambiente de noche, respetando luces y zonas iluminadas.
   Todo se aplica en la pasada de píxel del motor (islaEstilo en engine/src/webgl/shaders.mjs). Con la paleta en
   Original y la iluminación en vieja no se toca ni un píxel. Se guarda en el navegador (isla-estilo1). */
const ESTILO_BASE = {
  pal: { satFondo: 0.5, satObj: 0.8, satHero: 1, bri: 0.97, con: 0.83, warm: 0, pastel: 0 },
  luz: { on: true, noche: 0.8, luces: 1, personaje: 1.6, reflejos: 1.2, causticas: 0.45, haces: 0.3, brillo: 0.35 }
};
const ESTILO_PALETAS = {
  Original: { satFondo: 1, satObj: 1, satHero: 1, bri: 1, con: 1, warm: 0, pastel: 0 },
  Apagada: { satFondo: 0.6, satObj: 0.8, satHero: 1, bri: 1, con: 0.95, warm: 0, pastel: 0 },
  Pastel: { satFondo: 0.65, satObj: 0.75, satHero: 0.9, bri: 1.03, con: 0.85, warm: 0.1, pastel: 0.22 },
  Cálida: { satFondo: 0.8, satObj: 0.95, satHero: 1, bri: 1, con: 1, warm: 0.7, pastel: 0 },
  Fría: { satFondo: 0.8, satObj: 0.95, satHero: 1, bri: 1, con: 1, warm: -0.7, pastel: 0 },
  Cine: { satFondo: 0.55, satObj: 0.8, satHero: 1.1, bri: 0.97, con: 1.15, warm: 0.15, pastel: 0 },
  'Alto contraste': { satFondo: 0.7, satObj: 1.1, satHero: 1.2, bri: 1, con: 1.25, warm: 0, pastel: 0 }
};
const ESTILO = JSON.parse(JSON.stringify(ESTILO_BASE));
try {
  const s = JSON.parse(guardadoLeer('estilo1') || 'null');
  if (s) for (const k of ['pal', 'luz']) Object.assign(ESTILO[k], s[k] || {});
} catch (e) {}
function estiloGuardar() {
  try {
    guardadoPoner('estilo1', JSON.stringify(ESTILO));
  } catch (e) {}
}
const estiloPaletaOriginal = () =>
  Object.keys(ESTILO_PALETAS.Original).every(k => ESTILO.pal[k] === ESTILO_PALETAS.Original[k]);

// fondo = suelo, hierba y base de las islas: se marcan con -71 en el campo 12 (libre en los splats quietos de tipo 0)
function estiloMarcarFondo() {
  const D = G.D,
    B = G.base,
    tops = [[GY, -1], ...ISLETS.map(([x, z, r, y]) => [y, [x, z, r]])];
  let n = 0;
  for (let i = 0; i < G.staticEnd; i++) {
    const o = i * 16;
    if (D[o + 11] % 16 !== 0) continue;
    const x = D[o],
      y = D[o + 1],
      z = D[o + 2];
    let fondo = (i >= G.grassStart && i < G.staticEnd) || (i >= G.base0 && i < G.base1);
    if (!fondo)
      for (const [top, isl] of tops) {
        if (y > top + 0.05 || y < top - 0.8) continue;
        const dentro =
          isl === -1
            ? inIsland(x, z, 1.02)
            : ((x - isl[0]) / isl[2]) ** 2 + ((z - isl[1]) / (isl[2] * 0.9)) ** 2 < 1.05;
        if (dentro) {
          fondo = true;
          break;
        }
      }
    if (fondo) {
      D[o + 12] = B[o + 12] = -71;
      n++;
    }
  }
  // agua (río, estanque, charcos): -72, para sus reflejos y cáusticas
  for (const w of G.water || []) D[w.i * 16 + 12] = B[w.i * 16 + 12] = -72;
  // las gotas de la cascada también son agua: mismo trato (color, reflejos) que el río
  for (let k = 0; k < (G.falls || []).length; k++) D[(G.fall0 + k) * 16 + 12] = B[(G.fall0 + k) * 16 + 12] = -72;
  campoIsla(D, B);
  for (let r = 0; r < G.stage.rows.length; r++) G.stage.rows[r] = 1;
  return n;
}
// tramos de splats del personaje (hasta 8): se recalculan al cambiar de personaje
let estiloHeroDe = null;
const estiloHero = new Float32Array(16);
function estiloTramosHeroe() {
  if (G.heroIdx === estiloHeroDe) return;
  estiloHeroDe = G.heroIdx;
  const idx = Array.from(G.heroIdx || []).sort((a, b) => a - b),
    tr = [];
  for (const i of idx) {
    const t = tr[tr.length - 1];
    if (t && i <= t[1] + 1) t[1] = i;
    else tr.push([i, i]);
  }
  // más de 8: se juntan los tramos con menos hueco entre ellos (lo de en medio son splats ocultos de otros personajes)
  while (tr.length > 8) {
    let best = 0;
    for (let k = 1; k < tr.length - 1; k++) if (tr[k + 1][0] - tr[k][1] < tr[best + 1][0] - tr[best][1]) best = k;
    tr[best][1] = tr[best + 1][1];
    tr.splice(best + 1, 1);
  }
  estiloHero.fill(0);
  tr.forEach(([a, b], k) => {
    estiloHero[k * 2] = a;
    estiloHero[k * 2 + 1] = b + 1;
  });
}
// luces de verdad para la iluminación nueva: farolillos, hogueras, velas del altar, la luz del personaje y las del mundo
// (celdas y entidades: VIVOS.luces) (hasta 12, las más cercanas a la cámara), y los haces bajo los farolillos (hasta 8, en píxeles de la imagen)
let estiloFuentes = [];
const estiloL = new Float32Array(48),
  estiloLc = new Float32Array(48),
  estiloR = new Float32Array(32);
function estiloLuces(t, nw) {
  const L = ESTILO.luz,
    // parpadeo lento y pequeño: si es rápido, la imagen con paleta y tramado salta de color en cada fotograma (puntos que parpadean)
    fl = k => (ESTILO.calma.on ? 1 : 0.95 + 0.05 * Math.sin(t * 1.3 + k * 2.3)),
    src = [
      ...DEAD_TIPS.map((d, k) => [d[0], d[1] - 0.26, d[2], 4.2, [1, 0.74, 0.45], 1.6 * fl(k), true]),
      ...GEYSERS.map(([gx, gz, gy], k) =>
        ISL[k + 1] && ISL[k + 1].st === 'hidden'
          ? null
          : [gx, gy + 0.3, gz, 2.6, [1, 0.55, 0.28], 1.4 * fl(k + 9), false]
      ),
      [C[0], GY + 0.7, C[2] - 0.9, 2, [1, 0.78, 0.5], 1.1 * fl(20), false],
      [CAMA[0], GY + 1.1, CAMA[1] + 0.2, 2.2, [1, 0.8, 0.62], 1.2 * fl(21), false],
      [CAMA[0] + 0.82, GY + 0.52, CAMA[1] - 0.1, 1.1, [1, 0.7, 0.4], 0.8 * fl(22), false]
    ].filter(Boolean);
  const hp = calmaLuzHeroe(handPos(0.34)),
    hc = (CH.glow || [255, 190, 140]).map(v => v / 255);
  src.push([hp[0], hp[1], hp[2], 2.2, hc, L.personaje * (GFX.sol ? 0.86 : 1), false]);
  // Rebote de la vidriera sobre el marco y la proyección en las losas. Reutiliza el límite de doce luces.
  if (GFX.sol && nw > 0 && ZONA.actual === 'isla') {
    src.push(
      [WIN[0], WIN[1], WIN[2] + 0.24, 2.95, [0.65, 0.54, 1], 1.13, false],
      [FLOOR[0], FLOOR[1] + 0.27, FLOOR[2], 2.65, [1, 0.58, 0.36], 0.97, false]
    );
  }
  // las de las celdas del terreno y las entidades que dan luz (mundo/vivos.js), las que estén cerca
  if (VIVOS.luces.size) src.push(...vivosLuces(RC.tx, RC.tz, t));
  // Para ordenar, medir hasta la zona que ilumina cada foco. No depender del parpadeo de la llama.
  const distancia = a => Math.hypot(a[0] - RC.tx, a[2] - RC.tz) - (GFX.sol ? a[3] * 0.64 : 0);
  src.sort((a, b) => distancia(a) - distancia(b));
  estiloFuentes = src;
  estiloL.fill(0);
  estiloLc.fill(0);
  estiloR.fill(0);
  let nr = 0;
  src.slice(0, 12).forEach(([x, y, z, r, c, k, haz], n) => {
    const potencia = k * L.luces * nw;
    // Un radio cero evita calcular distancias y reflejos para fuentes apagadas.
    if (potencia > 0) {
      estiloL.set([x, y, z, r], n * 4);
      estiloLc.set([c[0], c[1], c[2], potencia], n * 4);
    }
    if (haz && nr < 8 && L.haces > 0) {
      const a = project([x, y, z]),
        b = project([x, y - 1.6, z]);
      if (a[2] && a[0] > -0.2 && a[0] < 1.2 && a[1] > -0.2 && a[1] < 1.2) {
        estiloR.set(
          [a[0] * AW, (1 - a[1]) * AH, Math.abs(b[1] - a[1]) * AH, nw * (0.35 + WX.fog + WX.rain * 0.8)],
          nr * 4
        );
        nr++;
      }
    }
  });
}
// lo que va al render cada fotograma (frame.style), o nada si todo está como siempre
function estiloFrame(t) {
  const P = ESTILO.pal,
    L = ESTILO.luz;
  vinetaPaso();
  t3Hierba(!!(ESTILO.t3 && ESTILO.t3.on && ESTILO.t3.hierba > 0.5));
  const br = brumaFrame(t); // (la bruma del borde va aunque lo demás esté apagado: ver visual/bruma.js)
  if (
    estiloPaletaOriginal() &&
    !L.on &&
    !GFX.sol &&
    !GFX.prado &&
    !ESTILO.capas &&
    !CALOR.on &&
    !ESTILO.t3.on &&
    !estiloNuevo() &&
    !ESTILO.calma.on &&
    !ESTILO.heroe.on &&
    !ESTILO.objetos.on &&
    !ESTILO.lejos.on
  )
    return br ? { br } : undefined;
  if (!G.estiloFondo) G.estiloFondo = estiloMarcarFondo();
  estiloTramosHeroe();
  const nw = clamp(G.nightWas ?? 0, 0, 1),
    m = G.tintM || [255, 255, 255];
  if (L.on) estiloLuces(t, nw);
  const cp = Math.cos(RC.pitch),
    eye = [
      RC.tx + Math.sin(RC.yaw) * cp * RC.dist,
      RC.ty + Math.sin(RC.pitch) * RC.dist,
      RC.tz + Math.cos(RC.yaw) * cp * RC.dist,
      calmaReloj(t)
    ],
    oscuro = 1 - L.noche * nw * 0.55,
    luna = GFX.sol ? nw * L.noche : 0;
  return t3Frame(
    {
      campo: [+GFX.sol, +GFX.prado, 1 - nw],
      s0: [1, P.satFondo, P.satObj, P.satHero],
      s1: [P.bri, P.con, P.warm, 1],
      s2: [0, 0, 0, P.pastel],
      s3: [1, 0.93, 0.97, CALOR.on ? 2 : ESTILO.capas ? 1 : 0], // (2: mapa de calor, visual/calor.js)
      hero: estiloHero,
      // iluminación nueva: la luz ambiente es el tinte del cielo (que entonces ya no se pinta encima), algo más oscuro de noche
      amb: L.on
        ? calmaAmbiente([
            (m[0] / 255) * oscuro + 0.026 * luna,
            (m[1] / 255) * oscuro + 0.055 * luna,
            (m[2] / 255) * oscuro + 0.125 * luna,
            1
          ])
        : [1, 1, 1, 0],
      L: estiloL,
      Lc: estiloLc,
      fx: [L.on ? L.reflejos : 0, clamp(WX.rain * 1.4, 0, 1), L.on ? L.causticas : 0, 0],
      eye,
      R: estiloR,
      Rc: L.on ? [1, 0.82, 0.55, L.haces * 0.35] : [0, 0, 0, 0],
      bloom: L.on ? L.brillo : 0,
      dith: calmaTramado(),
      paso: calmaPasos(),
      ...heroeFrame(nw),
      ...objetosFrame(),
      ...(br ? { br } : {})
    },
    t
  );
}

function estiloAntesDeDibujar() {
  t3Ajustar();
}
function estiloDespuesDeDibujar() {
  t3Lienzo();
}

/* ---- el menú ---- */
function estiloMenu() {
  const el = document.getElementById('estilo');
  if (!el) return;
  const slider = (grupo, k, nombre, ayuda, min, max, step) =>
    `<div class="opt"><div class="ol"><b>${nombre}</b><i>${ayuda}</i></div><div class="sl"><input type="range" data-g="${grupo}" data-k="${k}" min="${min}" max="${max}" step="${step}"><span class="val"></span></div></div>`;
  el.innerHTML =
    `<h4 class="esth">Paleta</h4>` +
    `<div class="opt"><div class="ol"><b>Paletas</b><i>Para probar de un clic; luego ajusta abajo</i></div><div class="chips">${Object.keys(
      ESTILO_PALETAS
    )
      .map(n => `<button data-pal="${n}">${n}</button>`)
      .join('')}</div></div>` +
    slider('pal', 'satFondo', 'Saturación del fondo', 'Suelo, hierba y base de las islas', 0, 1.5, 0.05) +
    slider('pal', 'satObj', 'Saturación de los objetos', 'Árboles, rocas, edificios, luces…', 0, 1.5, 0.05) +
    slider('pal', 'satHero', 'Saturación del personaje', '', 0, 1.6, 0.05) +
    slider('pal', 'bri', 'Brillo', '', 0.6, 1.4, 0.01) +
    slider('pal', 'con', 'Contraste', '', 0.6, 1.5, 0.01) +
    slider('pal', 'warm', 'Calidez', 'Fría ← → cálida', -1, 1, 0.05) +
    slider('pal', 'pastel', 'Pastel', 'Aclara las sombras hacia un tono suave', 0, 0.6, 0.02) +
    `<h4 class="esth">Iluminación</h4>` +
    `<div class="opt"><div class="ol"><b>Iluminación</b><i>Vieja = la de siempre</i></div><div class="seg"><button data-on="luz" data-v="0">Vieja</button><button data-on="luz" data-v="1">Nueva</button></div></div>` +
    slider('luz', 'noche', 'Oscuridad de la noche', 'Menos luz ambiente de noche y al atardecer', 0, 0.9, 0.01) +
    slider(
      'luz',
      'luces',
      'Luces que tiñen',
      'Fuerza de farolillos, hogueras y velas sobre lo que tienen alrededor',
      0,
      2.5,
      0.05
    ) +
    slider('luz', 'personaje', 'Luz del personaje', '', 0, 2, 0.05) +
    slider('luz', 'reflejos', 'Reflejos', 'Las luces en el agua y, con lluvia, en el suelo mojado', 0, 1.5, 0.05) +
    slider('luz', 'causticas', 'Cáusticas', 'Manchas de luz moviéndose en el agua', 0, 1, 0.05) +
    slider('luz', 'haces', 'Haces de luz', 'Conos bajo los farolillos (más con niebla o lluvia)', 0, 1.5, 0.05) +
    slider('luz', 'brillo', 'Brillo suave', 'Halo leve en lo que brilla', 0, 1, 0.05) +
    `<div class="opt"><div class="ol"><b>Comprobar</b><i>Ver capas: fondo azul, objetos gris, personaje rojo, luces amarillo</i></div><div class="chips"><button class="tog" id="estCapas">Ver capas</button><button class="tog" id="estCalor">Mapa de calor</button><button id="estReset">Por defecto</button></div></div>`;
  const pinta = () => {
    el.querySelectorAll('input[data-g]').forEach(r => {
      const v = ESTILO[r.dataset.g][r.dataset.k];
      r.value = v;
      r.nextElementSibling.textContent = (+v).toFixed(2);
      r.closest('.opt').classList.toggle('off', r.dataset.g !== 'pal' && !ESTILO[r.dataset.g].on);
    });
    el.querySelectorAll('[data-on]').forEach(b =>
      b.setAttribute('aria-pressed', String(+ESTILO[b.dataset.on].on === +b.dataset.v))
    );
    document.getElementById('estCapas').setAttribute('aria-pressed', String(!!ESTILO.capas));
    document.getElementById('estCalor').setAttribute('aria-pressed', String(CALOR.on));
    el.querySelectorAll('[data-pal]').forEach(b =>
      b.setAttribute(
        'aria-pressed',
        String(
          Object.keys(ESTILO_PALETAS[b.dataset.pal]).every(k => ESTILO.pal[k] === ESTILO_PALETAS[b.dataset.pal][k])
        )
      )
    );
  };
  el.querySelectorAll('input[data-g]').forEach(
    r =>
      (r.oninput = () => {
        ESTILO[r.dataset.g][r.dataset.k] = +r.value;
        estiloGuardar();
        pinta();
      })
  );
  el.querySelectorAll('[data-on]').forEach(
    b =>
      (b.onclick = () => {
        ESTILO[b.dataset.on].on = b.dataset.v === '1';
        estiloGuardar();
        pinta();
      })
  );
  el.querySelectorAll('[data-pal]').forEach(
    b =>
      (b.onclick = () => {
        Object.assign(ESTILO.pal, ESTILO_PALETAS[b.dataset.pal]);
        estiloGuardar();
        pinta();
      })
  );
  document.getElementById('estCapas').onclick = () => {
    ESTILO.capas = !ESTILO.capas;
    pinta();
  };
  document.getElementById('estCalor').onclick = () => {
    calorPoner(!CALOR.on);
    pinta();
  };
  document.getElementById('estReset').onclick = () => {
    for (const k of ['pal', 'luz']) Object.assign(ESTILO[k], JSON.parse(JSON.stringify(ESTILO_BASE[k])));
    estiloGuardar();
    pinta();
  };
  pinta();
}
estiloMenu();

/* ---- pixel art 3D (estilo t3ssel8r), opcional y aparte ----
   Basado en el artículo de David Holland ("3D Pixel Art Rendering"), el shader de contorno y brillos de godotshaders y el
   vídeo de Dylearn sobre el estilo de t3ssel8r:
   - cámara pixel-perfect: el objetivo de la cámara se ajusta a la rejilla de píxeles (no "nadan" al moverte) y la imagen se
     desplaza la fracción que falta, para que el movimiento siga siendo suave;
   - contorno de un píxel en el borde exterior de cada cosa (tono oscuro de su color) y brillo en las aristas convexas;
   - hierba con su color en manchas grandes por zonas (más clara en la punta) en vez de un verde al azar por brizna;
   - olas del agua, brillo del personaje y sombras de nubes de día.
   La viñeta (bordes y esquinas oscurecidos, sobre todo de noche) va aparte, en #vineta, y sale siempre. */
const T3_BASE = {
  on: true,
  snap: true,
  contorno: 0,
  brillos: 0.5,
  hierba: 0,
  nubes: 0.2,
  olas: 0,
  heroe: 0,
  vinNoche: 0.75,
  vinDia: 0.06
};
ESTILO.t3 = { ...T3_BASE, ...(ESTILO.t3 || {}) };
try {
  const s = JSON.parse(guardadoLeer('estilo1') || 'null');
  if (s && s.t3) Object.assign(ESTILO.t3, s.t3);
} catch (e) {}
// hierba en manchas: se recolorea una vez (y se puede deshacer: se guardan los colores de antes)
function t3Ruido(x, z) {
  const h = (a, b) => {
    const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const n = (x, z) => {
    const ix = Math.floor(x),
      iz = Math.floor(z),
      fx = x - ix,
      fz = z - iz,
      ux = fx * fx * (3 - 2 * fx),
      uz = fz * fz * (3 - 2 * fz);
    return lerp(lerp(h(ix, iz), h(ix + 1, iz), ux), lerp(h(ix, iz + 1), h(ix + 1, iz + 1), ux), uz);
  };
  return n(x * 0.45, z * 0.45) * 0.7 + n(x * 1.3 + 7, z * 1.3 + 3) * 0.3;
}
function t3Hierba(on) {
  const D = G.D,
    B = G.base;
  if (on === !!G.t3Hierba) return;
  G.t3Hierba = on;
  if (!G.t3Orig) {
    G.t3Orig = new Float64Array(G.staticEnd - G.grassStart);
    for (let i = G.grassStart; i < G.staticEnd; i++) G.t3Orig[i - G.grassStart] = D[i * 16 + 7];
  }
  const inv = new Map(PACK.map((v, k) => [v, k]));
  for (let i = G.grassStart; i < G.staticEnd; i++) {
    const o = i * 16,
      orig = G.t3Orig[i - G.grassStart];
    let col = orig;
    if (on) {
      const k = inv.get(orig);
      if (k !== undefined && k >= 9 && k <= 14) {
        const f = Math.sqrt(Math.max(0, G.gwA[i - G.grassStart])),
          n = t3Ruido(D[o], D[o + 2]),
          idx = clamp(Math.round((k - 10 + clamp(Math.round((n - 0.5) * 3.2 + 2.4 + f * 1.2), 0, 4)) / 2 + 0.25), 0, 4);
        col = PACK[10 + idx];
      }
    }
    D[o + 7] = B[o + 7] = col;
  }
  for (let r = G.grassStart >> 9; r <= (G.staticEnd - 1) >> 9; r++) G.stage.rows[r] = 1;
}
// cámara pixel-perfect: ajusta el objetivo a la rejilla de píxeles y devuelve cuánto hay que desplazar la imagen (en píxeles)
const T3 = { dx: 0, dy: 0, fase: null };
// Acumular solo traslación en el plano de la cámara. Proyectar el origen global
// en cada giro amplificaba el error según la distancia de la zona al (0,0,0).
function faseDePixel(prev, c, px, zona) {
  const x = c.tx,
    y = c.ty,
    z = c.tz;
  const next = { x, y, z, px, zona, a: 0, b: 0 };
  if (!prev || prev.zona !== zona || px <= 0 || Math.abs(prev.px / px - 1) > 0.1) return next;
  const dx = x - prev.x,
    dy = y - prev.y,
    dz = z - prev.z;
  if (dx * dx + dy * dy + dz * dz > 4) return next;
  const cy = Math.cos(c.yaw),
    sy = Math.sin(c.yaw),
    sp = Math.sin(c.pitch);
  next.a = (prev.a + (dx * cy - dz * sy) / px) % 4;
  next.b = (prev.b + (dy * Math.cos(c.pitch) - sp * (dx * sy + dz * cy)) / px) % 4;
  return next;
}
function t3Ajustar() {
  const E = ESTILO.t3;
  T3.dx = T3.dy = 0;
  T3.fase =
    GFX.rejillaLocal && !ED.on && MAP.e <= 0.01
      ? faseDePixel(T3.fase, RC, (2 * RC.dist * Math.tan(0.31)) / AH, ZONA.actual)
      : null;
  if (!E.on || !E.snap || MAP.e > 0.01) return;
  const px = (2 * RC.dist * Math.tan(0.31)) / AH,
    cy = Math.cos(RC.yaw),
    sy = Math.sin(RC.yaw),
    sp = Math.sin(RC.pitch),
    cpp = Math.cos(RC.pitch),
    r = [cy, 0, -sy],
    u = [-sp * sy, cpp, -sp * cy],
    a = T3.fase ? T3.fase.a * px : RC.tx * r[0] + RC.tz * r[2],
    b = T3.fase ? T3.fase.b * px : RC.tx * u[0] + RC.ty * u[1] + RC.tz * u[2],
    ea = Math.round(a / px) * px - a,
    eb = Math.round(b / px) * px - b;
  RC = { ...RC, tx: RC.tx + r[0] * ea + u[0] * eb, ty: RC.ty + u[1] * eb, tz: RC.tz + r[2] * ea + u[2] * eb };
  // la imagen se ha corrido -ea/-eb píxeles: se devuelve a su sitio desplazando el lienzo
  // (en píxeles CSS, redondeado a píxeles reales de pantalla: así el lienzo nunca cae entre dos y no se re-muestrea)
  T3.dx = Math.round((ea / px) * PRES.k) / PRES.dpr;
  T3.dy = Math.round(-(eb / px) * PRES.k) / PRES.dpr;
}
function t3Lienzo() {
  const tr = T3.dx || T3.dy ? `translate(${T3.dx.toFixed(4)}px,${T3.dy.toFixed(4)}px)` : '';
  if (canvas.style.transform !== tr) canvas.style.transform = tr;
}
// viñeta: una capa encima del juego (#vineta) que oscurece bordes y esquinas; su opacidad sigue a la oscuridad (casi
// nada de día, sube al atardecer, lo más de noche o con lluvia fuerte)
const vinetaEl = document.getElementById('vineta');
let vinetaVa = -1;
function vinetaPaso() {
  const E = ESTILO.t3,
    nw = clamp(G.nightWas ?? 0, 0, 1),
    osc = clamp(nw + (WX.rain || 0) * 0.35 * (1 - nw), 0, 1),
    v = GFX.vineta === false ? 0 : Math.round((E.vinDia + (E.vinNoche - E.vinDia) * smooth01(osc)) * 100) / 100;
  if (v !== vinetaVa) vinetaEl.style.opacity = String((vinetaVa = v));
}
/* ---- estilo nuevo (/style new|old), a prueba ----
   Una sola pasada de splats a la resolución de los píxeles (sin la de 2×2, que daba el borde oscuro contra el cielo):
   el contorno sale del filtro final (saltos de profundidad y cielo) y las aristas que miran a la luz se aclaran. */
const NUEVO_BASE = { on: false, contorno: 0.55, brillos: 0.6, salto: 0.8, luz: 0.7, bandas: 3, trama: false }; // (salto: metros de profundidad para que haya contorno; trama: alfa con tramado Bayer, todo o nada)
ESTILO.nuevo = { ...NUEVO_BASE, ...(ESTILO.nuevo || {}) };
try {
  const s = JSON.parse(guardadoLeer('estilo1') || 'null');
  if (s && s.nuevo) Object.assign(ESTILO.nuevo, s.nuevo);
} catch (e) {}
const estiloNuevo = () => !!ESTILO.nuevo.on;
// hacia dónde está el sol (de día) o la luna (de noche), con la hora: sale por +x a las 6, arriba a las 12, se pone por -x a las 18
function estiloNuevoSol() {
  const h = ((((WX.day - 0.3) * 24 + 12) % 24) + 24) % 24,
    a = (((h + 18) % 12) / 12) * Math.PI,
    y = Math.max(Math.sin(a), 0.3),
    x = Math.cos(a) * 0.8,
    z = 0.45,
    l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l, 0];
}
function t3Frame(st, t) {
  const E = ESTILO.t3,
    nw = clamp(G.nightWas ?? 0, 0, 1);
  if (!E.on && !estiloNuevo()) return st;
  if (estiloNuevo()) {
    st.sol = estiloNuevoSol();
    st.sol2 = [ESTILO.nuevo.luz * (1 - 0.5 * nw), ESTILO.nuevo.bandas, 0, 0];
  }
  st.t3a = estiloNuevo()
    ? [2, ESTILO.nuevo.contorno, ESTILO.nuevo.brillos, ESTILO.nuevo.salto]
    : [1, E.contorno, E.brillos, 0];
  st.t3b = [0, E.nubes * (1 - nw) * (1 - WX.rain), E.olas, E.heroe];
  // (sin grano: parpadeaba en el suelo; la viñeta del motor no se usa: va en #vineta)
  st.t3c = [0, 0, 0, 0];
  return st;
}
function t3Menu() {
  const el = document.getElementById('estilo');
  const box = document.createElement('div');
  const slider = (k, nombre, ayuda, min, max, step) =>
    `<div class="opt"><div class="ol"><b>${nombre}</b><i>${ayuda}</i></div><div class="sl"><input type="range" data-t3="${k}" min="${min}" max="${max}" step="${step}"><span class="val"></span></div></div>`;
  box.innerHTML =
    `<h4 class="esth">Pixel art 3D (estilo t3ssel8r)</h4>` +
    `<div class="opt"><div class="ol"><b>Pixel art 3D</b><i>Aparte de lo anterior; se suma a la paleta, el shader y la luz que elijas</i></div><div class="seg"><button data-t3on="0">Apagado</button><button data-t3on="1">Encendido</button></div></div>` +
    `<div class="opt"><div class="ol"><b>Cámara pixel-perfect</b><i>Los píxeles no "nadan" al moverte</i></div><div class="chips"><button class="tog" data-t3tog="snap">Ajustar</button><button class="tog" data-t3tog="hierba">Hierba en manchas</button></div></div>` +
    slider(
      'contorno',
      'Contorno',
      'Línea de un píxel en el borde de cada cosa, en un tono oscuro de su color',
      0,
      1,
      0.01
    ) +
    slider('brillos', 'Brillos de borde', 'Aristas que miran a la luz, un punto más claras', 0, 1, 0.01) +
    slider('olas', 'Olas del agua', 'Líneas horizontales que se mueven', 0, 1.5, 0.05) +
    slider('heroe', 'Brillo del personaje', '', 0, 0.8, 0.01) +
    slider('nubes', 'Sombras de nubes', 'De día, manchas de sombra que pasan por el suelo', 0, 0.6, 0.01) +
    slider('vinNoche', 'Viñeta de noche', 'Bordes y esquinas oscurecidos de noche (y con tormenta)', 0, 1, 0.01) +
    slider('vinDia', 'Viñeta de día', 'Lo que queda a pleno día; sube al oscurecer', 0, 0.4, 0.01);
  el.insertBefore(box, el.lastElementChild);
  const pinta = () => {
    const E = ESTILO.t3;
    box.querySelectorAll('input[data-t3]').forEach(r => {
      r.value = E[r.dataset.t3];
      r.nextElementSibling.textContent = (+E[r.dataset.t3]).toFixed(2);
      r.closest('.opt').classList.toggle('off', !E.on && !r.dataset.t3.startsWith('vin'));
    });
    box.querySelectorAll('[data-t3on]').forEach(b => b.setAttribute('aria-pressed', String(+E.on === +b.dataset.t3on)));
    box.querySelectorAll('[data-t3tog]').forEach(b => b.setAttribute('aria-pressed', String(!!E[b.dataset.t3tog])));
  };
  box.querySelectorAll('input[data-t3]').forEach(
    r =>
      (r.oninput = () => {
        ESTILO.t3[r.dataset.t3] = +r.value;
        estiloGuardar();
        pinta();
      })
  );
  box.querySelectorAll('[data-t3on]').forEach(
    b =>
      (b.onclick = () => {
        ESTILO.t3.on = b.dataset.t3on === '1';
        estiloGuardar();
        pinta();
      })
  );
  box.querySelectorAll('[data-t3tog]').forEach(
    b =>
      (b.onclick = () => {
        const k = b.dataset.t3tog;
        ESTILO.t3[k] = typeof ESTILO.t3[k] === 'boolean' ? !ESTILO.t3[k] : ESTILO.t3[k] > 0.5 ? 0 : 1;
        estiloGuardar();
        pinta();
      })
  );
  document.getElementById('estReset').addEventListener('click', () => {
    Object.assign(ESTILO.t3, T3_BASE);
    estiloGuardar();
    pinta();
  });
  pinta();
}
t3Menu();

/* ---- imagen estable (legibilidad, fase 1): menos píxeles que cambian solos, quieto y en movimiento ----
   - el tramado acompaña a la cámara (se desplaza los mismos píxeles enteros que la imagen: no "repta" al caminar);
   - las luces no parpadean, y la luz ambiente (que sigue la hora) solo se actualiza cuando cambia de verdad (o te mueves);
   - la luz del personaje sigue su posición con un margen, no cada vaivén;
   - el viento mueve menos la hierba y los pinos, y el agua va más despacio.
   Cada píxel que cambia de color sin que nada se mueva es un salto entre dos colores de la paleta: eso es lo que cansa. */
const CALMA_BASE = { on: true, viento: 0.45, agua: 0.5, pasos: 12 };
ESTILO.calma = { ...CALMA_BASE };
try {
  const s = JSON.parse(guardadoLeer('estilo1') || 'null');
  if (s && s.calma) Object.assign(ESTILO.calma, s.calma);
} catch (e) {}
// cuánto se mueve la hierba con el viento (u_grass.x en el shader: 0 quieta, 1 como siempre)
const calmaHierba = () => (!GFX.wind ? 0 : ESTILO.calma.on ? ESTILO.calma.viento : 1);
// los pinos se mecen desde el pie (tipo 14): amplitud en el campo 14 de cada splat de copa (0,032 como siempre)
function calmaPinos() {
  const amp = 0.032 * (ESTILO.calma.on ? ESTILO.calma.viento : 1);
  if ((G.pinoAmp === amp && G.pinoSol === GFX.sol) || !G.treeIdx) return;
  G.pinoSol = GFX.sol;
  G.pinoAmp = amp;
  const D = G.D,
    B = G.base;
  let j = GFX.sol ? 1 : 0;
  for (const i of G.treeIdx) {
    D[i * 16 + 7] = B[i * 16 + 7] = G.tintesPino[j];
    j += 2;
    D[i * 16 + 14] = B[i * 16 + 14] = amp;
    G.stage.rows[i >> 9] = 1;
  }
}
// reloj del agua (destellos, espuma, cáusticas y sombras de nubes): más lento y a pasos con la imagen estable. A pasos = el
// dibujo cambia unas pocas veces por segundo, como una animación de pixel art hecha a mano, en vez de en cada fotograma
const calmaPasos = () => (ESTILO.calma.on ? ESTILO.calma.pasos : 0);
function calmaReloj(t) {
  if (!ESTILO.calma.on) return t;
  const f = calmaPasos();
  return (f > 0 ? Math.floor(t * f) / f : t) * ESTILO.calma.agua;
}
// cámara moviéndose este fotograma (o el personaje): mientras, los cambios de luz se disimulan con el movimiento
const CALMA = { last: null, mov: 0, amb: null, luz: null };
function calmaMovimiento() {
  const k = [RC.yaw, RC.pitch, RC.dist, RC.tx, RC.ty, RC.tz],
    mov = !CALMA.last || k.some((v, i) => Math.abs(v - CALMA.last[i]) > 1e-4) || Math.hypot(hero.vx, hero.vz) > 0.05;
  CALMA.last = k;
  CALMA.mov = mov ? 0.4 : Math.max(0, CALMA.mov - 1 / 60);
  return CALMA.mov > 0;
}
// luz ambiente: se mantiene hasta que cambie más de un 3 % (quieto) o un 0,4 % (moviéndote)
function calmaAmbiente(a) {
  if (!ESTILO.calma.on || !CALMA.amb) return (CALMA.amb = a);
  const tol = calmaMovimiento() ? 0.004 : 0.03;
  if (a.some((v, i) => Math.abs(v - CALMA.amb[i]) > tol)) CALMA.amb = a;
  return CALMA.amb;
}
// luz del personaje: no se mueve hasta que la mano se aleje más de 0,06 de donde estaba
function calmaLuzHeroe(p) {
  if (
    !ESTILO.calma.on ||
    !CALMA.luz ||
    Math.hypot(p[0] - CALMA.luz[0], p[1] - CALMA.luz[1], p[2] - CALMA.luz[2]) > 0.06
  )
    CALMA.luz = p;
  return CALMA.luz;
}
// el tramado se desplaza con la cámara: los píxeles enteros que se ha movido el objetivo en el plano de la imagen
function calmaTramado() {
  if (!ESTILO.calma.on) return [0, 0];
  if (T3.fase) return [Math.round(T3.fase.a) * CALMA_SIGNO[0], Math.round(T3.fase.b) * CALMA_SIGNO[1]];
  const px = (2 * RC.dist * Math.tan(0.31)) / AH,
    cy = Math.cos(RC.yaw),
    sy = Math.sin(RC.yaw),
    sp = Math.sin(RC.pitch),
    a = RC.tx * cy - RC.tz * sy,
    b = -RC.tx * sp * sy + RC.ty * Math.cos(RC.pitch) - RC.tz * sp * cy,
    m = n => ((n % 4) + 4) % 4;
  return [m(Math.round(a / px) * CALMA_SIGNO[0]), m(Math.round(b / px) * CALMA_SIGNO[1])];
}
const CALMA_SIGNO = [1, 1];
function calmaMenu() {
  const el = document.getElementById('estilo');
  const box = document.createElement('div');
  const slider = (k, nombre, ayuda, min = 0, max = 1, step = 0.05) =>
    `<div class="opt"><div class="ol"><b>${nombre}</b><i>${ayuda}</i></div><div class="sl"><input type="range" data-calma="${k}" min="${min}" max="${max}" step="${step}"><span class="val"></span></div></div>`;
  box.innerHTML =
    `<h4 class="esth">Imagen estable</h4>` +
    `<div class="opt"><div class="ol"><b>Imagen estable</b><i>Menos píxeles que cambian solos: tramado que acompaña a la cámara, luces sin parpadeo, viento y agua más tranquilos</i></div><div class="seg"><button data-calmaon="0">Apagada</button><button data-calmaon="1">Encendida</button></div></div>` +
    slider('viento', 'Viento', 'Cuánto se mueven la hierba y los pinos (1 = como antes)') +
    slider('agua', 'Agua', 'Velocidad de destellos, espuma y cáusticas (1 = como antes)') +
    slider(
      'pasos',
      'Animación a pasos',
      'Veces por segundo que cambian viento y agua, como el pixel art a mano (0 = en cada fotograma)',
      0,
      30,
      1
    );
  el.insertBefore(box, el.lastElementChild);
  const pinta = () => {
    const E = ESTILO.calma;
    box.querySelectorAll('input[data-calma]').forEach(r => {
      r.value = E[r.dataset.calma];
      r.nextElementSibling.textContent = (+E[r.dataset.calma]).toFixed(2);
      r.closest('.opt').classList.toggle('off', !E.on);
    });
    box
      .querySelectorAll('[data-calmaon]')
      .forEach(b => b.setAttribute('aria-pressed', String(+E.on === +b.dataset.calmaon)));
  };
  box.querySelectorAll('input[data-calma]').forEach(
    r =>
      (r.oninput = () => {
        ESTILO.calma[r.dataset.calma] = +r.value;
        estiloGuardar();
        pinta();
      })
  );
  box.querySelectorAll('[data-calmaon]').forEach(
    b =>
      (b.onclick = () => {
        ESTILO.calma.on = b.dataset.calmaon === '1';
        estiloGuardar();
        pinta();
      })
  );
  document.getElementById('estReset').addEventListener('click', () => {
    Object.assign(ESTILO.calma, CALMA_BASE);
    estiloGuardar();
    pinta();
  });
  pinta();
}
calmaMenu();
