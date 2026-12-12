/* ---------------- personaje legible (admin → Estilo) ----------------
   Para que el personaje se lea bien sobre cualquier fondo:
   - Contorno claro de 1 píxel por fuera de su silueta. Cada píxel toma el color del fondo que tiene al lado y lo aclara hacia
     un tono cálido, así que cambia con el fondo por el que pasa. Se marca más donde el fondo se parece al personaje y nada
     donde algo lo tapa por delante (islaContorno en engine/src/webgl/shaders.mjs).
   - Luz con dirección: el lado del personaje que da a la luz sube de brillo y el contrario baja. De día la luz es el sol (la
     misma dirección con la que está sombreado el mundo); de noche, la luz fuerte más cercana (farolillos, hogueras, velas) o
     la luna. Contraluz suave en el borde de la silueta del lado contrario.
   - Sombra de contacto bajo los pies y la hierba más apartada a su paso. */
const HEROE_BASE = {
  on: true,
  contorno: 0.2,
  calidez: 0.75,
  adapta: 0.9,
  luz: 0.55,
  contraluz: 0.3,
  sombra: 0.4,
  ancho: 0.4,
  hierba: 0.5
};
ESTILO.heroe = { ...HEROE_BASE };
try {
  const s = JSON.parse(guardadoLeer('estilo1') || 'null');
  if (s && s.heroe) Object.assign(ESTILO.heroe, s.heroe);
} catch (e) {}

// Sol histórico para comparar. De día la opción de luz comparte SOL_MAPA con el escultor.
const HEROE_SOL = norm([-0.52, 0.64, 0.57]);
// la luz del personaje se mueve despacio hacia la que toca: al pasar junto a un farolillo gira suave, sin saltos
const HL = { dir: [...HEROE_SOL], col: [1, 0.95, 0.85] };
function heroeLuz(nw) {
  const cx = hero.x,
    cy = hero.y + 0.45,
    cz = hero.z;
  const sol = GFX.sol ? SOL_MAPA : HEROE_SOL;
  let dx = sol[0] * (1 - nw),
    dy = sol[1] * (1 - nw),
    dz = sol[2] * (1 - nw),
    r = (1 - nw) * 1,
    g = (1 - nw) * 0.95,
    b = (1 - nw) * 0.85,
    w = 1 - nw;
  // la luna: la misma dirección, fría y más débil
  const lu = nw * 0.35;
  dx += HEROE_SOL[0] * lu;
  dy += HEROE_SOL[1] * lu;
  dz += HEROE_SOL[2] * lu;
  r += lu * 0.6;
  g += lu * 0.7;
  b += lu * 1;
  w += lu;
  // luces de verdad cercanas (de noche): las que llegan al personaje, más cuanto más cerca. La suya propia no cuenta
  for (const [x, y, z, rad, c, k] of ESTILO.luz.on ? estiloFuentes : []) {
    const vx = x - cx,
      vy = y - cy,
      vz = z - cz,
      d = Math.hypot(vx, vy, vz),
      alcance = rad * 1.3;
    if (Math.hypot(vx, vz) < 0.5 || d >= alcance) continue;
    const f = nw * k * 2 * (1 - d / alcance) ** 2;
    dx += (vx / d) * f;
    dy += (vy / d) * f;
    dz += (vz / d) * f;
    r += c[0] * f;
    g += c[1] * f;
    b += c[2] * f;
    w += f;
  }
  const n = norm([dx, dy + 0.15 * w, dz]),
    a = 0.08;
  HL.dir = norm(HL.dir.map((v, i) => v + (n[i] - v) * a));
  const cm = Math.max(r, g, b, 1e-3);
  HL.col = HL.col.map((v, i) => v + ([r, g, b][i] / cm - v) * a);
}
// lo que va al render (frame.style) para el personaje
function heroeFrame(nw) {
  const E = ESTILO.heroe;
  if (!E.on || MAP.e > 0.5) return {};
  heroeLuz(nw);
  const suelo = groundAt(hero.x, hero.z, hero.y + 0.05),
    alto = suelo === null ? 9 : hero.y - suelo;
  return {
    hol: [E.contorno, E.calidez, E.adapta],
    hl: [...HL.dir, E.luz],
    hlc: [...HL.col, E.contraluz],
    hs: [E.sombra * clamp(1 - alto / 1.5, 0, 1), E.ancho, 0.55 + 0.25 * E.hierba, 0.22 + 0.4 * E.hierba],
    hg: [suelo === null ? -99 : suelo, hero.y + 0.45, 0, 0]
  };
}
// Pliegues en el espacio local de los dos huesos del mago. Se aplican solo al cambiar
// el ajuste, conservando el molde original y los índices de red y animación.
function capaMago(on) {
  if (G.telaActiva === on) return;
  G.telaActiva = on;
  const R = G.rig,
    B = G.base,
    D = G.D;
  if (!G.telaBase) {
    G.telaBase = [];
    for (const tag of ['cape1', 'cape2'])
      for (const i of R.list[R.names.indexOf(tag)]) {
        const o = i * 16;
        G.telaBase.push([o, B[o], B[o + 1], B[o + 2], D[o + 7]]);
      }
  }
  for (const [o, x, y, z, c] of G.telaBase) {
    const t = clamp((0.385 - y) / 0.3, 0, 1),
      u = x / (y > 0.235 ? 0.12 : 0.13),
      onda = Math.cos(u * 8.1 + 0.38 * t),
      f = t * t,
      borde = Math.abs(u);
    B[o] = on ? x * (0.78 + 0.34 * t) : x;
    B[o + 1] = on ? y + f * (0.023 * borde + 0.009 * onda) : y;
    B[o + 2] = on ? z - 0.017 * t * (1 + onda) + 0.022 * borde * borde : z;
    const estrella = Math.abs(x) * 1.48 + Math.abs(y - 0.285);
    const oro = (t > 0.89 && t < 0.96) || estrella < 0.032;
    B[o + 7] = D[o + 7] = on ? PACK[oro ? 50 : onda < -0.5 ? 26 : onda > 0.63 ? 28 : 27] : c;
    G.stage.rows[o >> 13] = 1;
  }
}
function heroeMenu() {
  const el = document.getElementById('estilo');
  const box = document.createElement('div');
  const slider = (k, nombre, ayuda, min = 0, max = 1, step = 0.05) =>
    `<div class="opt"><div class="ol"><b>${nombre}</b><i>${ayuda}</i></div><div class="sl"><input type="range" data-heroe="${k}" min="${min}" max="${max}" step="${step}"><span class="val"></span></div></div>`;
  box.innerHTML =
    `<h4 class="esth">Personaje legible</h4>` +
    `<div class="opt"><div class="ol"><b>Personaje legible</b><i>Contorno claro que sigue al fondo, luz con dirección y sombra bajo los pies</i></div><div class="seg"><button data-heroeon="0">Apagado</button><button data-heroeon="1">Encendido</button></div></div>` +
    slider('contorno', 'Contorno', 'Línea clara de un píxel alrededor del personaje, del color del fondo que pisa') +
    slider('calidez', 'Calidez del contorno', '0 = solo más claro que el fondo; 1 = tirando a crema cálido') +
    slider('adapta', 'Contorno según el fondo', 'Cuánto se suaviza donde el fondo ya contrasta con el personaje') +
    slider('luz', 'Luz con dirección', 'Más brillo del lado que da al sol (o a la luz más cercana de noche)') +
    slider('contraluz', 'Contraluz', 'Borde suave y frío en el lado contrario a la luz') +
    slider('sombra', 'Sombra de contacto', 'Sombra suave en el suelo, bajo los pies (lo oscura que es)') +
    slider('ancho', 'Tamaño de la sombra', 'Lo ancha que es la sombra de contacto', 0.15, 0.8, 0.01) +
    slider('hierba', 'Hierba apartada', 'Cuánto se aparta la hierba a su paso');
  el.insertBefore(box, el.lastElementChild);
  const pinta = () => {
    const E = ESTILO.heroe;
    box.querySelectorAll('input[data-heroe]').forEach(r => {
      r.value = E[r.dataset.heroe];
      r.nextElementSibling.textContent = (+E[r.dataset.heroe]).toFixed(2);
      r.closest('.opt').classList.toggle('off', !E.on);
    });
    box
      .querySelectorAll('[data-heroeon]')
      .forEach(b => b.setAttribute('aria-pressed', String(+E.on === +b.dataset.heroeon)));
  };
  box.querySelectorAll('input[data-heroe]').forEach(
    r =>
      (r.oninput = () => {
        ESTILO.heroe[r.dataset.heroe] = +r.value;
        estiloGuardar();
        pinta();
      })
  );
  box.querySelectorAll('[data-heroeon]').forEach(
    b =>
      (b.onclick = () => {
        ESTILO.heroe.on = b.dataset.heroeon === '1';
        estiloGuardar();
        pinta();
      })
  );
  document.getElementById('estReset').addEventListener('click', () => {
    Object.assign(ESTILO.heroe, HEROE_BASE);
    estiloGuardar();
    pinta();
  });
  pinta();
}
heroeMenu();
