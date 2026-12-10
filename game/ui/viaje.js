/* ---- viajar entre zonas: el portal, su menú y la pantalla de viaje ----
   Junto a un portal (entidad del prototipo «portal»: uno en tu isla y otro en la aparición de cada continente), F abre
   el menú de destinos: tu isla, los continentes (MUNDOS) y, aparte, los mapas de pruebas. Elegir uno llama a zonaIr
   (mundo/zonas.js). Mientras se viaja, la pantalla se tapa con un cielo de noche en pixel art con nubes que pasan, el
   nombre del destino y una barra con lo que falta por cargar alrededor de donde llegas. */
const VIAJE_UI = { el: null, cv: null, ctx: null, nombre: '', t0: 0, frase: 0, portales: [], tPortales: 0 };
const VIAJE_FRASES = ['Cruzando las nubes…', 'Siguiendo el viento…', 'Buscando dónde posarte…', 'Ya casi…'];
const VIAJE_PX = 4; // píxeles de pantalla por píxel del dibujo

/* ---------------- la pantalla ---------------- */
{
  const el = document.createElement('div');
  el.id = 'viaje';
  el.innerHTML =
    '<canvas></canvas><div class="vj-txt"><i>Viajando a</i><b></b><span class="vj-barra"><span></span></span><em></em></div>';
  document.body.appendChild(el);
  VIAJE_UI.el = el;
  VIAJE_UI.cv = el.querySelector('canvas');
  VIAJE_UI.ctx = VIAJE_UI.cv.getContext('2d');
}
function viajeMostrar(nombre) {
  VIAJE_UI.nombre = nombre;
  VIAJE_UI.t0 = performance.now();
  VIAJE_UI.el.querySelector('b').textContent = nombre;
  VIAJE_UI.el.querySelector('em').textContent = VIAJE_FRASES[0];
  VIAJE_UI.el.style.display = 'block';
}
function viajeOcultar() {
  VIAJE_UI.el.style.display = 'none';
  VIAJE_UI.el.style.opacity = 0;
}
// k: lo tapada que está (0–1); f: lo cargado (0–1); aviso: un texto en lugar de la frase (un error)
function viajeDibujar(k, f, aviso) {
  const U = VIAJE_UI,
    t = (performance.now() - U.t0) / 1000,
    w = Math.ceil(innerWidth / VIAJE_PX),
    h = Math.ceil(innerHeight / VIAJE_PX);
  U.el.style.opacity = k;
  U.el.querySelector('.vj-barra span').style.width = Math.round(Math.max(0.04, f) * 100) + '%';
  U.el.querySelector('em').textContent = aviso || VIAJE_FRASES[Math.min(VIAJE_FRASES.length - 1, Math.floor(t / 1.6))];
  if (U.cv.width !== w || U.cv.height !== h) {
    U.cv.width = w;
    U.cv.height = h;
  }
  const X = U.ctx;
  // el cielo: cuatro bandas mezcladas con tramado
  const CIELO = ['#06060d', '#0a0a17', '#0e0d1f', '#141228'],
    img = X.createImageData(w, h),
    o = img.data,
    rgb = CIELO.map(mmHex);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = (y / h) * (CIELO.length - 1) + (MM_BAYER[(x & 3) + (y & 3) * 4] / 16 - 0.5) * 0.9,
        c = rgb[Math.max(0, Math.min(CIELO.length - 1, Math.round(v)))],
        q = (x + y * w) * 4;
      o[q] = c[0];
      o[q + 1] = c[1];
      o[q + 2] = c[2];
      o[q + 3] = 255;
    }
  X.putImageData(img, 0, 0);
  // estrellas que titilan (fijas: salen siempre en el mismo sitio)
  for (let n = 0; n < 70; n++) {
    const x = Math.floor(sueloAzar(n * 1.7, 3.1) * w),
      y = Math.floor(sueloAzar(n * 0.9, 7.7) * h * 0.75),
      b = 0.5 + 0.5 * Math.sin(t * (1.5 + sueloAzar(n, 1) * 2) + n);
    X.fillStyle = b > 0.6 ? '#cdd2f5' : '#565a86';
    X.fillRect(x, y, 1, 1);
  }
  // nubes: tres capas que pasan a distinta velocidad (las de delante, más rápidas, más claras y más abajo)
  const CAPAS = [
    ['#1a2140', 6, 0.42, 0.55],
    ['#232c52', 11, 0.6, 0.7],
    ['#2e3a66', 20, 0.78, 0.9]
  ];
  CAPAS.forEach(([col, vel, alto, tam], c) => {
    X.fillStyle = col;
    for (let n = 0; n < 6; n++) {
      const ancho = (26 + sueloAzar(n, c * 5.3) * 30) * tam,
        x0 = ((n / 6) * (w + 80) + t * vel + sueloAzar(c, n) * 40) % (w + 80),
        cx = x0 - 40,
        cy = h * alto + (sueloAzar(n * 3.3, c) - 0.5) * h * 0.18;
      // una nube: unos cuantos óvalos juntos, a píxeles
      for (let b = 0; b < 4; b++) {
        const bx = cx + (b - 1.5) * ancho * 0.28,
          by = cy - (b === 1 || b === 2 ? ancho * 0.12 : 0),
          r = ancho * (b === 1 || b === 2 ? 0.26 : 0.18);
        for (let yy = -r; yy <= r * 0.5; yy++) {
          const hw = Math.sqrt(Math.max(0, r * r - yy * yy)) * 1.6;
          X.fillRect(Math.round(bx - hw), Math.round(by + yy), Math.round(hw * 2), 1);
        }
      }
    }
  });
}

/* ---------------- el menú de destinos ---------------- */
const viajeMenuEl = document.createElement('div');
viajeMenuEl.id = 'viajep';
viajeMenuEl.className = 'mpanel';
viajeMenuEl.innerHTML =
  '<div class="mbox"><div class="mhead"><b>Portal</b><span class="asub">¿adónde quieres ir?</span><button id="vjClose">Cerrar · F</button></div><div id="vjLista"></div><small>Al viajar, lo de aquí se queda guardado y se quita hasta que vuelvas. B te devuelve siempre a tu isla.</small></div>';
document.body.appendChild(viajeMenuEl);
viajeMenuEl.querySelector('#vjClose').onclick = () => closeMenu(true);
function viajeDestinos() {
  const aqui = ZONA.actual,
    fila = (k, titulo, sub) =>
      `<button class="vj-dest" data-zona="${k}" ${k === aqui ? 'disabled' : ''}><b>${titulo}</b><small>${k === aqui ? 'estás aquí' : sub}</small></button>`,
    mundos = Object.keys(MUNDOS).map(n =>
      fila(n, MAPAS[n].nombre, `${MUNDOS[n].meta.lado} × ${MUNDOS[n].meta.lado} m`)
    ),
    pruebas = Object.keys(MAPAS)
      .filter(k => k !== 'isla' && !MAPAS[k].mundo)
      .map(k => fila(k, MAPAS[k].nombre, 'para probar cosas'));
  return (
    '<h4>Tu isla</h4>' +
    fila('isla', 'Tu isla', 'tu casa: lo que pongas aquí se queda') +
    '<h4>Continentes</h4>' +
    (mundos.length ? mundos.join('') : '<small>Aún no hay ninguno (/mundo nuevo).</small>') +
    (pruebas.length ? '<h4>Pruebas</h4>' + pruebas.join('') : '')
  );
}
function viajeMenu() {
  const lista = viajeMenuEl.querySelector('#vjLista');
  lista.innerHTML = viajeDestinos();
  lista.querySelectorAll('[data-zona]').forEach(
    b =>
      (b.onclick = () => {
        closeMenu(true);
        zonaIr(b.dataset.zona);
      })
  );
  openPanel(viajeMenuEl);
  Snd.tone(700, 1400, 0.4, 0.02, 'sine');
}

/* ---------------- el portal en el mundo ---------------- */
// los portales puestos (se buscan cada poco: son pocos)
function viajePortales() {
  const ahora = performance.now();
  if (ahora - VIAJE_UI.tPortales > 500) {
    VIAJE_UI.tPortales = ahora;
    VIAJE_UI.portales = [...ENTS.values()].filter(e => e.proto === 'portal' && e.visible !== false);
  }
  return VIAJE_UI.portales;
}
// ¿estás junto a un portal? (delante o detrás del arco, a menos de 1,5 m)
function viajeZona() {
  if (ZONA.viaje || ED.on) return null;
  for (const e of viajePortales())
    if (Math.hypot(hero.x - e.pos[0], hero.z - e.pos[2]) < 1.5 * e.escala && Math.abs(hero.y - e.pos[1]) < 1.5)
      return 'portal';
  return null;
}
// chispas que suben del remolino de los portales cercanos
function viajePaso() {
  if (ZONA.viaje || !G) return;
  for (const e of viajePortales()) {
    if (Math.hypot(hero.x - e.pos[0], hero.z - e.pos[2]) > 14) continue;
    const c = Math.cos(e.giro),
      s = Math.sin(e.giro),
      k = e.escala;
    for (let n = 0; n < 2; n++) {
      const a = Math.random() * TAU,
        r = Math.sqrt(Math.random()) * 0.4,
        lx = Math.cos(a) * r * k,
        ly = (0.72 + Math.sin(a) * r * 1.1) * k;
      fx(
        [e.pos[0] + c * lx, e.pos[1] + ly, e.pos[2] - s * lx],
        [-c * lx * 0.6, 0.25 + Math.random() * 0.2, s * lx * 0.6],
        0.6 + Math.random() * 0.4,
        [39, 57, 34, 25],
        Math.random() < 0.25 ? 1 : 0,
        0,
        0.2,
        2.2
      );
    }
  }
}
