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
  shader: { on: false, sep: 0.22, hero: 0.18 },
  luz: { on: false, noche: 0.55 }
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
// lo que va al render cada fotograma (frame.style), o nada si todo está como siempre
function estiloFrame() {
  const P = ESTILO.pal,
    S = ESTILO.shader,
    L = ESTILO.luz;
  if (estiloPaletaOriginal() && !S.on && !L.on && !ESTILO.capas) return undefined;
  if (!G.estiloFondo) G.estiloFondo = estiloMarcarFondo();
  estiloTramosHeroe();
  const noche = L.on ? L.noche * clamp(G.nightWas ?? 0, 0, 1) : 0;
  return {
    s0: [1, P.satFondo, P.satObj, P.satHero],
    s1: [P.bri, P.con, P.warm, S.on ? 1 + S.hero : 1],
    s2: [S.on ? S.sep : 0, S.on ? S.sep * 0.5 : 0, noche, P.pastel],
    s3: [1, 0.93, 0.97, ESTILO.capas ? 1 : 0],
    hero: estiloHero
  };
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
    `<h4 class="esth">Iluminación</h4>` +
    `<div class="opt"><div class="ol"><b>Iluminación</b><i>Vieja = la de siempre</i></div><div class="seg"><button data-on="luz" data-v="0">Vieja</button><button data-on="luz" data-v="1">Nueva</button></div></div>` +
    slider(
      'luz',
      'noche',
      'Oscuridad de la noche',
      'Menos luz ambiente de noche y al atardecer; las luces se respetan',
      0,
      0.9,
      0.01
    ) +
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
