/* ---------------- objetos legibles y desenfoque de lo lejano (admin → Estilo) ----------------
   - Contorno de objetos: una línea en el borde de la silueta de árboles, capilla, rocas, cristales... (no en el suelo ni en la
     hierba). Se elige el tono (oscuro de su propio color, tinta o claro), el grosor, si va solo por fuera o también en las
     aristas de dentro, un brillo en las aristas que dan a la luz y hasta qué distancia se dibuja (islaObjContorno en
     engine/src/webgl/shaders.mjs).
   - Desenfoque de lo lejano: lo que queda más allá de la distancia nítida, contada desde el personaje hacia el fondo y hacia
     los lados (una media luna), se suaviza poco a poco a la resolución interna (islaLejos en el shader). */
const OBJ_BASE = {
  on: true,
  fuerza: 1,
  tono: 0,
  grosor: 1,
  limpiar: 1,
  silueta: 0.45,
  aristas: 0.5,
  brillo: 0,
  separa: 0.7,
  alcance: 46
};
const LEJOS_BASE = { on: true, fuerza: 0.6, nitida: 8, lados: 1 };
ESTILO.objetos = { ...OBJ_BASE };
ESTILO.lejos = { ...LEJOS_BASE };
try {
  const s = JSON.parse(localStorage.getItem('isla-estilo1') || 'null');
  if (s && s.objetos) Object.assign(ESTILO.objetos, s.objetos);
  if (s && s.lejos) Object.assign(ESTILO.lejos, s.lejos);
} catch (e) {}
delete ESTILO.masas; // (las "sombras en masas" y "menos tonos" de antes ya no existen)
delete ESTILO.tonos;
delete ESTILO.shader;

function objetosFrame() {
  const O = ESTILO.objetos,
    L = ESTILO.lejos;
  if (MAP.e > 0.5) return {};
  return {
    oo: O.on ? [O.fuerza, O.tono, O.grosor, O.limpiar, O.silueta, O.aristas, O.brillo, O.separa, O.alcance] : undefined,
    bl: L.on && L.fuerza > 0 ? [L.fuerza * 4, L.nitida, 4 + L.nitida * 0.6, L.lados] : undefined
  };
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
    `<h4 class="esth">Desenfoque de lo lejano</h4>` +
    botones('lejos', 'on', 'Desenfoque de lo lejano', 'Lo cercano al personaje nítido; lo lejano, suave', onoff) +
    slider('lejos', 'fuerza', 'Desenfoque de lo lejano', 'Cuánto se suaviza lo de lejos') +
    slider('lejos', 'nitida', 'Distancia nítida', 'Hasta dónde, desde el personaje, se ve todo nítido', 1, 40, 1) +
    slider(
      'lejos',
      'lados',
      'Hacia los lados',
      'Cuánto se desenfoca también lo lejano a izquierda y derecha (0 = solo el fondo)'
    );
  el.insertBefore(box, el.lastElementChild);
  const val = s => {
    const [g, k] = s.split('.');
    return [ESTILO[g], k];
  };
  const pinta = () => {
    box.querySelectorAll('input[data-obj]').forEach(r => {
      const [o, k] = val(r.dataset.obj);
      r.value = o[k];
      r.nextElementSibling.textContent = (+o[k]).toFixed(['alcance', 'nitida'].includes(k) ? 0 : 2);
    });
    box.querySelectorAll('[data-objb]').forEach(b => {
      const [o, k] = val(b.dataset.objb);
      b.setAttribute('aria-pressed', String(+o[k] === +b.dataset.v));
    });
    box.querySelectorAll('.opt[data-g]').forEach(d => d.classList.toggle('off', !ESTILO[d.dataset.g].on));
  };
  const cambio = () => {
    estiloGuardar();
    pinta();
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
    Object.assign(ESTILO.lejos, LEJOS_BASE);
    estiloGuardar();
    pinta();
  });
  pinta();
}
objetosMenu();
