/* ---------------- estilo visual (admin → Estilo) ----------------
   Tres bloques para probar el aspecto del juego sin perder el de siempre:
   - Paleta: no cambia qué color tiene cada cosa, solo cómo se ve (saturación de fondo, objetos y personaje; brillo,
     contraste, calidez y un toque pastel). "Original" = como siempre.
   - Shader nuevo (interruptor viejo/nuevo): separa por brillo el fondo de los objetos y destaca al personaje.
   - Iluminación nueva (interruptor vieja/nueva): menos luz ambiente de noche, respetando luces y zonas iluminadas.
   Todo se aplica en la pasada de píxel del motor (islaEstilo en engine/src/webgl/shaders.mjs). Con la paleta en
   Original y los dos interruptores en viejo no se toca ni un píxel. Se guarda en el navegador (isla-estilo1). */
const ESTILO_BASE = {
  pal: { satFondo: 1, satObj: 1, satHero: 1, bri: 1, con: 1, warm: 0, pastel: 0 },
  shader: { on: false, sep: 0.22, hero: 0.18, dureza: 0.5, bandas: 0, contorno: 0.25 },
  luz: { on: false, noche: 0.55, luces: 1, personaje: 0.8, reflejos: 0.6, causticas: 0.35, haces: 0.5, brillo: 0.35 }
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
  const s = JSON.parse(localStorage.getItem('isla-estilo1') || 'null');
  if (s) for (const k of ['pal', 'shader', 'luz']) Object.assign(ESTILO[k], s[k] || {});
} catch (e) {}
function estiloGuardar() {
  try {
    localStorage.setItem('isla-estilo1', JSON.stringify(ESTILO));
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
// luces de verdad para la iluminación nueva: farolillos, hogueras, velas del altar y la luz del personaje (hasta 12, las más
// cercanas a la cámara), y los haces bajo los farolillos (hasta 8, en píxeles de la imagen)
const estiloL = new Float32Array(48),
  estiloLc = new Float32Array(48),
  estiloR = new Float32Array(32);
function estiloLuces(t, nw) {
  const L = ESTILO.luz,
    fl = k => 0.86 + 0.1 * Math.sin(t * 9 + k * 2.3) + 0.05 * Math.sin(t * 23 + k),
    src = [
      ...DEAD_TIPS.map((d, k) => [d[0], d[1] - 0.26, d[2], 4.2, [1, 0.74, 0.45], 1.6 * fl(k), true]),
      ...GEYSERS.map(([gx, gz, gy], k) =>
        ISL[k + 1] && ISL[k + 1].st === 'hidden'
          ? null
          : [gx, gy + 0.3, gz, 2.6, [1, 0.55, 0.28], 1.4 * fl(k + 9), false]
      ),
      [C[0], GY + 0.7, C[2] - 0.9, 2, [1, 0.78, 0.5], 1.1 * fl(20), false]
    ].filter(Boolean);
  const hp = handPos(0.34),
    hc = (CH.glow || [255, 190, 140]).map(v => v / 255);
  src.push([hp[0], hp[1], hp[2], 2.2, hc, L.personaje * (FL.v ?? 1), false]);
  src.sort((a, b) => Math.hypot(a[0] - RC.tx, a[2] - RC.tz) - Math.hypot(b[0] - RC.tx, b[2] - RC.tz));
  estiloL.fill(0);
  estiloLc.fill(0);
  estiloR.fill(0);
  let nr = 0;
  src.slice(0, 12).forEach(([x, y, z, r, c, k, haz], n) => {
    estiloL.set([x, y, z, r], n * 4);
    estiloLc.set([c[0], c[1], c[2], k * L.luces * nw], n * 4);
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
    S = ESTILO.shader,
    L = ESTILO.luz;
  if (estiloPaletaOriginal() && !S.on && !L.on && !ESTILO.capas) return undefined;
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
      t
    ],
    oscuro = 1 - L.noche * nw * 0.55;
  return {
    s0: [1, P.satFondo, P.satObj, P.satHero],
    s1: [P.bri, P.con, P.warm, S.on ? 1 + S.hero : 1],
    s2: [S.on ? S.sep : 0, S.on ? S.sep * 0.5 : 0, 0, P.pastel],
    s3: [1, 0.93, 0.97, ESTILO.capas ? 1 : 0],
    hero: estiloHero,
    // iluminación nueva: la luz ambiente es el tinte del cielo (que entonces ya no se pinta encima), algo más oscuro de noche
    amb: L.on ? [(m[0] / 255) * oscuro, (m[1] / 255) * oscuro, (m[2] / 255) * oscuro, 1] : [1, 1, 1, 0],
    L: estiloL,
    Lc: estiloLc,
    fx: [L.on ? L.reflejos : 0, clamp(WX.rain * 1.4, 0, 1), L.on ? L.causticas : 0, S.on ? S.bandas : 0],
    eye,
    R: estiloR,
    Rc: L.on ? [1, 0.82, 0.55, L.haces * 0.35] : [0, 0, 0, 0],
    bloom: L.on ? L.brillo : 0,
    ol: S.on ? S.contorno : 0
  };
}

/* ---- punto intermedio entre quieto y en movimiento (shader nuevo, "dureza del píxel") ----
   Quieto, cada fotograma se dibuja con la cámara movida una fracción de píxel y se mezcla con los anteriores en una capa
   aparte (#accv): es lo que hace tu vista cuando te mueves, pero estable. Al moverte se vuelve a la imagen de siempre. */
const accCv = document.createElement('canvas'),
  accCtx = accCv.getContext('2d');
accCv.id = 'accv';
canvas.after(accCv);
const ACC = { n: 0, last: null, on: false };
const HALTON = [
  [0.5, 0.333],
  [0.25, 0.667],
  [0.75, 0.111],
  [0.125, 0.444],
  [0.625, 0.778],
  [0.375, 0.222],
  [0.875, 0.556],
  [0.0625, 0.889]
];
function estiloAntesDeDibujar() {
  const S = ESTILO.shader,
    activo = S.on && S.dureza < 0.99 && MAP.e < 0.01;
  const k = [RC.yaw, RC.pitch, RC.dist, RC.tx, RC.ty, RC.tz],
    quieto =
      activo && ACC.last && k.every((v, i) => Math.abs(v - ACC.last[i]) < 1e-4) && Math.hypot(hero.vx, hero.vz) < 0.05;
  ACC.last = k;
  ACC.n = quieto ? ACC.n + 1 : 0;
  ACC.on = activo;
  if (!quieto) return;
  // desplazamiento subpíxel de la cámara (en unidades del mundo: lo que mide un píxel a la distancia del objetivo)
  const [jx, jy] = HALTON[ACC.n % 8],
    px = (2 * RC.dist * Math.tan(0.31)) / AH,
    a = (1 - S.dureza) * px,
    cy = Math.cos(RC.yaw),
    sy = Math.sin(RC.yaw),
    sp = Math.sin(RC.pitch),
    ox = (jx - 0.5) * a,
    oy = (jy - 0.5) * a;
  // derecha = (cos yaw, 0, −sin yaw); arriba = (−sin pitch · sin yaw, cos pitch, −sin pitch · cos yaw)
  RC = {
    ...RC,
    tx: RC.tx + cy * ox - sp * sy * oy,
    ty: RC.ty + Math.cos(RC.pitch) * oy,
    tz: RC.tz - sy * ox - sp * cy * oy
  };
}
function estiloDespuesDeDibujar() {
  if (!ACC.on || ACC.n === 0) {
    if (accCv.style.display !== 'none') accCv.style.display = 'none';
    return;
  }
  if (accCv.width !== canvas.width || accCv.height !== canvas.height) {
    accCv.width = canvas.width;
    accCv.height = canvas.height;
    ACC.n = 1;
  }
  const max = Math.round(1 + (1 - ESTILO.shader.dureza) * 7);
  accCtx.globalAlpha = ACC.n === 1 ? 1 : 1 / Math.min(ACC.n, max);
  accCtx.drawImage(canvas, 0, 0);
  accCv.style.filter = canvas.style.filter;
  if (accCv.style.display !== 'block') accCv.style.display = 'block';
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
    `<h4 class="esth">Shader de píxel</h4>` +
    `<div class="opt"><div class="ol"><b>Shader</b><i>Viejo = el de siempre</i></div><div class="seg"><button data-on="shader" data-v="0">Viejo</button><button data-on="shader" data-v="1">Nuevo</button></div></div>` +
    slider('shader', 'sep', 'Separación por brillo', 'El fondo baja y los objetos suben', 0, 0.5, 0.01) +
    slider('shader', 'hero', 'Realce del personaje', 'Más brillo en el personaje', 0, 0.6, 0.01) +
    slider(
      'shader',
      'dureza',
      'Dureza del píxel',
      '1 = pixel art literal (como ahora quieto) · 0 = suave, como al moverte',
      0,
      1,
      0.01
    ) +
    slider(
      'shader',
      'bandas',
      'Colores por material',
      'Bandas de brillo por objeto (0 = sin agrupar; 3–5 = manchas limpias)',
      0,
      8,
      1
    ) +
    slider(
      'shader',
      'contorno',
      'Contorno por objeto',
      'Borde de cada objeto en un tono oscuro de su color',
      0,
      0.7,
      0.01
    ) +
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
    `<div class="opt"><div class="ol"><b>Comprobar</b><i>Ver capas: fondo azul, objetos gris, personaje rojo, luces amarillo</i></div><div class="chips"><button class="tog" id="estCapas">Ver capas</button><button id="estReset">Original</button></div></div>`;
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
  document.getElementById('estReset').onclick = () => {
    for (const k of ['pal', 'shader', 'luz']) Object.assign(ESTILO[k], JSON.parse(JSON.stringify(ESTILO_BASE[k])));
    estiloGuardar();
    pinta();
  };
  pinta();
}
estiloMenu();
