/* ---------------- objetos legibles y desenfoque de lo lejano (admin → Estilo) ----------------
   - Contorno de objetos: una línea en el borde de la silueta de árboles, capilla, rocas, cristales... (no en el suelo ni en la
     hierba). Se elige el tono (oscuro de su propio color, tinta o claro), el grosor, si va solo por fuera o también en las
     aristas de dentro, un brillo en las aristas que dan a la luz y hasta qué distancia se dibuja (islaObjContorno en
     engine/src/webgl/shaders.mjs).
   - Sombras en masas: cada splat de un objeto toma el tono que domina entre sus vecinos del mismo color, así las sombritas
     sueltas (la rugosidad de los pinos, las juntas de los sillares) pasan a ser manchas limpias. Se calcula una vez, al
     cambiar el ajuste; no cuesta nada por fotograma.
   - Desenfoque de lo lejano: lo que queda más allá de la distancia nítida (contada desde el personaje) se suaviza poco a
     poco, a la resolución interna (islaLejos en el shader). */
const OBJ_BASE = {
  on: true,
  fuerza: 0.6,
  tono: 0,
  grosor: 1,
  limpiar: 1,
  silueta: 1,
  aristas: 0.4,
  brillo: 0.25,
  separa: 0.3,
  alcance: 25
};
const MASAS_BASE = { on: true, fuerza: 0.7, radio: 0.1, pinos: 0.3 };
const LEJOS_BASE = { on: true, fuerza: 0.5, nitida: 8 };
ESTILO.objetos = { ...OBJ_BASE };
ESTILO.masas = { ...MASAS_BASE };
ESTILO.lejos = { ...LEJOS_BASE };
try {
  const s = JSON.parse(localStorage.getItem('isla-estilo1') || 'null');
  if (s && s.objetos) Object.assign(ESTILO.objetos, s.objetos);
  if (s && s.masas) Object.assign(ESTILO.masas, s.masas);
  if (s && s.lejos) Object.assign(ESTILO.lejos, s.lejos);
} catch (e) {}

function objetosFrame() {
  if (MASAS.sucio || ++MASAS.reloj % 30 === 0) masasAplicar(); // (también si el ajuste cambia por otro lado)
  if (MAP.e > 0.5) return {};
  const O = ESTILO.objetos,
    L = ESTILO.lejos;
  return {
    oo: O.on ? [O.fuerza, O.tono, O.grosor, O.limpiar, O.silueta, O.aristas, O.brillo, O.separa, O.alcance] : undefined,
    bl: L.on && L.fuerza > 0 ? [L.fuerza * 4 * (1 - MAP.e), L.nitida, 4 + L.nitida * 0.6] : undefined
  };
}

/* ---- sombras en masas ---- */
const MASAS = { idx: null, orig: null, pino: null, pos: null, tinte: null, sucio: true, ultimo: '', reloj: 0 };
function masasPreparar() {
  const D = G.D,
    N = G.grassStart,
    idx = [];
  for (let i = 0; i < N; i++) {
    const o = i * 16,
      k = D[o + 11] % 16;
    if (D[o + 3] <= 0.05 || D[o + 12] === -71 || D[o + 12] === -72 || D[o + 11] & 32 || (k !== 0 && k !== 14)) continue;
    idx.push(i);
  }
  MASAS.idx = Int32Array.from(idx);
  MASAS.orig = Float64Array.from(idx, i => D[i * 16 + 7]);
  const pinos = new Set(G.treeIdx || []);
  MASAS.pino = Uint8Array.from(idx, i => (pinos.has(i) ? 1 : 0));
  MASAS.pos = Float32Array.from({ length: idx.length * 3 }, (_, k) => D[idx[(k / 3) | 0] * 16 + (k % 3)]);
  // "mismo material" = mismo tinte (el color sin su luz y sombra), en tramos
  MASAS.tinte = Int32Array.from(MASAS.orig, v => {
    const r = v & 255,
      g = (v >> 8) & 255,
      b = (v >> 16) & 255,
      t = r + g + b + 30;
    return Math.floor((r / t) * 28) * 64 + Math.floor((g / t) * 28);
  });
}
// cada celda de la rejilla (del tamaño de las manchas) guarda cuánto pesa cada color de cada tinte; cada splat mira las 8
// celdas que lo rodean, con más peso cuanto más cerca está de su centro, y se queda con el color que más pesa en su tinte
function masasModa(R) {
  const P = MASAS.pos,
    n = MASAS.idx.length,
    cel = new Map(),
    clave = (x, y, z) => (x * 73856093) ^ (y * 19349663) ^ (z * 83492791),
    moda = new Float64Array(n),
    cols = new Float64Array(32),
    pes = new Float64Array(32);
  for (let k = 0; k < n; k++) {
    const kk = clave(Math.floor(P[k * 3] / R), Math.floor(P[k * 3 + 1] / R), Math.floor(P[k * 3 + 2] / R));
    let l = cel.get(kk);
    if (!l) cel.set(kk, (l = []));
    const t = MASAS.tinte[k],
      c = MASAS.orig[k];
    let j = 0;
    while (j < l.length && (l[j] !== t || l[j + 1] !== c)) j += 3;
    if (j < l.length) l[j + 2]++;
    else l.push(t, c, 1);
  }
  for (let k = 0; k < n; k++) {
    const fx = P[k * 3] / R - 0.5,
      fy = P[k * 3 + 1] / R - 0.5,
      fz = P[k * 3 + 2] / R - 0.5,
      x0 = Math.floor(fx),
      y0 = Math.floor(fy),
      z0 = Math.floor(fz),
      t = MASAS.tinte[k];
    let nc = 0;
    for (let q = 0; q < 8; q++) {
      const dx = q & 1,
        dy = (q >> 1) & 1,
        dz = q >> 2,
        w = (dx ? fx - x0 : 1 - fx + x0) * (dy ? fy - y0 : 1 - fy + y0) * (dz ? fz - z0 : 1 - fz + z0),
        l = cel.get(clave(x0 + dx, y0 + dy, z0 + dz));
      if (!l || w <= 0) continue;
      for (let j = 0; j < l.length; j += 3) {
        if (l[j] !== t) continue;
        let h = 0;
        while (h < nc && cols[h] !== l[j + 1]) h++;
        if (h === nc) {
          if (nc === 32) continue;
          cols[nc] = l[j + 1];
          pes[nc++] = 0;
        }
        pes[h] += w * l[j + 2];
      }
    }
    let best = MASAS.orig[k],
      bw = -1;
    for (let h = 0; h < nc; h++)
      if (pes[h] > bw) {
        bw = pes[h];
        best = cols[h];
      }
    moda[k] = best;
  }
  return moda;
}
function masasAplicar() {
  MASAS.sucio = false;
  const E = ESTILO.masas,
    firma = JSON.stringify(E);
  if (!G || !G.D || firma === MASAS.ultimo) return;
  if (!G.estiloFondo) G.estiloFondo = estiloMarcarFondo();
  if (!E.on && !MASAS.idx) return;
  if (!MASAS.idx) {
    masasPreparar();
  }
  MASAS.ultimo = firma;
  const D = G.D,
    B = G.base,
    s = E.on ? E.fuerza : 0,
    R = E.radio,
    sube = E.on ? E.pinos : 0,
    filas = new Set(),
    moda = s > 0 ? masasModa(R) : null;
  for (let n = 0; n < MASAS.idx.length; n++) {
    const i = MASAS.idx[n],
      v0 = MASAS.orig[n];
    let r = v0 & 255,
      g = (v0 >> 8) & 255,
      b = (v0 >> 16) & 255;
    if (s > 0) {
      const best = moda[n];
      r += ((best & 255) - r) * s;
      g += (((best >> 8) & 255) - g) * s;
      b += (((best >> 16) & 255) - b) * s;
    }
    if (sube > 0 && MASAS.pino[n]) {
      // los pinos, un punto más claros: que no se lean como agujeros
      const f = 1 + sube * 0.45;
      r = Math.min(255, r * f + sube * 6);
      g = Math.min(255, g * f + sube * 6);
      b = Math.min(255, b * f + sube * 6);
    }
    const v = Math.round(r) + Math.round(g) * 256 + Math.round(b) * 65536,
      o = i * 16;
    if (D[o + 7] !== v) {
      D[o + 7] = v;
      if (B) B[o + 7] = v;
      filas.add(i >> 9);
    }
  }
  for (const f of filas) G.stage.rows[f] = 1;
}

/* ---- menú ---- */
function objetosMenu() {
  const el = document.getElementById('estilo'),
    box = document.createElement('div');
  const slider = (grupo, k, nombre, ayuda, min = 0, max = 1, step = 0.05) =>
    `<div class="opt" data-g="${grupo}"><div class="ol"><b>${nombre}</b><i>${ayuda}</i></div><div class="sl"><input type="range" data-obj="${grupo}.${k}" min="${min}" max="${max}" step="${step}"><span class="val"></span></div></div>`;
  const botones = (grupo, k, nombre, ayuda, ops) =>
    `<div class="opt"${k === 'on' ? '' : ` data-g="${grupo}"`}><div class="ol"><b>${nombre}</b><i>${ayuda}</i></div><div class="seg">${ops
      .map(([v, t]) => `<button data-objb="${grupo}.${k}" data-v="${v}">${t}</button>`)
      .join('')}</div></div>`;
  const onoff = [
    [0, 'Apagado'],
    [1, 'Encendido']
  ];
  box.innerHTML =
    `<h4 class="esth">Contorno de objetos</h4>` +
    botones('objetos', 'on', 'Contorno de objetos', 'Línea en el borde de árboles, capilla, rocas y cristales', onoff) +
    slider('objetos', 'fuerza', 'Fuerza', 'Cuánto se marca la línea') +
    botones('objetos', 'tono', 'Tono', 'Oscuro de su propio color, tinta casi negra, o claro', [
      [0, 'Oscuro'],
      [1, 'Tinta'],
      [2, 'Claro']
    ]) +
    botones('objetos', 'grosor', 'Grosor', 'En píxeles de la imagen', [
      [1, '1 px'],
      [2, '2 px']
    ]) +
    slider('objetos', 'silueta', 'Silueta exterior', 'Borde contra el cielo, el suelo o la hierba de detrás') +
    slider(
      'objetos',
      'aristas',
      'Aristas interiores',
      'Donde una parte tapa a otra: pisos del pino, columnas, sillares'
    ) +
    slider(
      'objetos',
      'brillo',
      'Brillo de aristas',
      'Borde claro en las esquinas que dan a la luz (arriba e izquierda)'
    ) +
    slider(
      'objetos',
      'separa',
      'Separación',
      'Cuánto tiene que haber detrás para contar como arista (poco = más líneas)',
      0.05,
      1,
      0.05
    ) +
    slider('objetos', 'alcance', 'Hasta dónde', 'Distancia, desde el personaje, a la que la línea se apaga', 3, 60, 1) +
    botones('objetos', 'limpiar', 'Limpiar picos', 'Sin línea en los píxeles sueltos de la silueta (hojas, puntas)', [
      [0, 'No'],
      [1, 'Sí']
    ]) +
    `<h4 class="esth">Sombras en masas</h4>` +
    botones(
      'masas',
      'on',
      'Sombras en masas',
      'Cada objeto con manchas de luz y sombra limpias, sin motas sueltas',
      onoff
    ) +
    slider('masas', 'fuerza', 'Fuerza', 'Cuánto toma cada punto el tono de sus vecinos') +
    slider('masas', 'radio', 'Tamaño de las manchas', 'Hasta dónde mira cada punto', 0.04, 0.2, 0.01) +
    slider('masas', 'pinos', 'Pinos más claros', 'Sube el valor de los pinos para que no se lean como agujeros') +
    `<h4 class="esth">Desenfoque de lo lejano</h4>` +
    botones('lejos', 'on', 'Desenfoque de lo lejano', 'Lo cercano al personaje nítido; lo lejano, suave', onoff) +
    slider('lejos', 'fuerza', 'Desenfoque de lo lejano', 'Cuánto se suaviza lo de lejos') +
    slider('lejos', 'nitida', 'Distancia nítida', 'Hasta dónde, detrás del personaje, se ve todo nítido', 1, 40, 1);
  el.insertBefore(box, el.lastElementChild);
  const val = s => {
    const [g, k] = s.split('.');
    return [ESTILO[g], k];
  };
  const pinta = () => {
    box.querySelectorAll('input[data-obj]').forEach(r => {
      const [o, k] = val(r.dataset.obj);
      r.value = o[k];
      r.nextElementSibling.textContent = (+o[k]).toFixed(k === 'alcance' || k === 'nitida' ? 0 : 2);
    });
    box.querySelectorAll('[data-objb]').forEach(b => {
      const [o, k] = val(b.dataset.objb);
      b.setAttribute('aria-pressed', String(+o[k] === +b.dataset.v));
    });
    box.querySelectorAll('.opt[data-g]').forEach(d => d.classList.toggle('off', !ESTILO[d.dataset.g].on));
  };
  let espera = 0;
  const cambio = g => {
    estiloGuardar();
    pinta();
    if (g === 'masas') {
      clearTimeout(espera);
      espera = setTimeout(() => (MASAS.sucio = true), 120);
    }
  };
  box.querySelectorAll('input[data-obj]').forEach(r => {
    r.oninput = () => {
      const [o, k] = val(r.dataset.obj);
      o[k] = +r.value;
      cambio(r.dataset.obj.split('.')[0]);
    };
  });
  box.querySelectorAll('[data-objb]').forEach(b => {
    b.onclick = () => {
      const [o, k] = val(b.dataset.objb);
      o[k] = k === 'on' ? b.dataset.v === '1' : +b.dataset.v;
      cambio(b.dataset.objb.split('.')[0]);
    };
  });
  document.getElementById('estReset').addEventListener('click', () => {
    Object.assign(ESTILO.objetos, OBJ_BASE);
    Object.assign(ESTILO.masas, MASAS_BASE);
    Object.assign(ESTILO.lejos, LEJOS_BASE);
    estiloGuardar();
    pinta();
    MASAS.sucio = true;
  });
  pinta();
}
objetosMenu();
