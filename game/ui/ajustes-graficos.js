/* ---------------- panel de gráficos ---------------- */
const gfxEl = document.getElementById('gfx');
const aspectoOpciones = [
  'sol',
  'prado',
  'perales',
  'capaMago',
  'giroEstable',
  'giroVertical',
  'giroPreciso',
  'rejillaLocal',
  'destellos'
];
// La geometría del Huerto comparte el espacio con las entidades. Soltar las celdas primero
// permite volver a la versión densa sin reservar dos huertos ni cambiar la posición del jugador.
function aspectoReconstruir() {
  const T = ARTE.actual?.T;
  if (ARTE.actual?.clave !== 'huerto' || !T) return;
  for (const c of T.celdas.values()) terrenoDescargar(T, c);
}
var gfxUI = function () {
  for (const b of gfxEl.querySelectorAll('[data-aspecto]'))
    b.setAttribute(
      'aria-pressed',
      aspectoOpciones.every(k => GFX[k] === (b.dataset.aspecto === '1'))
    );
  gfxEl.querySelectorAll('[data-k]').forEach(el => {
    const k = el.dataset.k,
      v = el.dataset.v;
    const val = typeof GFX[k] === 'boolean' ? String(GFX[k]) : String(GFX[k]);
    el.setAttribute('aria-pressed', val === v);
  });
  gfxEl.querySelectorAll('[data-tog]').forEach(el => el.setAttribute('aria-pressed', !!GFX[el.dataset.tog]));
};
gfxEl.querySelectorAll('[data-k]').forEach(
  el =>
    (el.onclick = () => {
      const k = el.dataset.k,
        v = el.dataset.v;
      GFX[k] = v === 'true' ? true : v === 'false' ? false : +v;
      try {
        guardadoPoner('gfx4', JSON.stringify(GFX));
      } catch (e) {}
      if (k === 'res') size();
      gfxUI();
    })
);
gfxUI();
for (const b of gfxEl.querySelectorAll('[data-aspecto]'))
  b.onclick = () => {
    const on = b.dataset.aspecto === '1',
      cambiar = GFX.perales !== on;
    for (const k of aspectoOpciones) GFX[k] = on;
    GFX.colorEstable = GFX.nucleos = GFX.pares = false;
    if (cambiar) aspectoReconstruir();
    gfxUI();
    try {
      guardadoPoner('gfx4', JSON.stringify(GFX));
    } catch (e) {}
  };
// interruptores de efectos y restablecer
gfxEl.querySelectorAll('[data-tog]').forEach(
  b =>
    (b.onclick = () => {
      const k = b.dataset.tog;
      GFX[k] = !GFX[k];
      if (k === 'perales') aspectoReconstruir();
      try {
        guardadoPoner('gfx4', JSON.stringify(GFX));
      } catch (e) {}
      gfxUI();
    })
);
document.getElementById('mReset').onclick = () => {
  const cambiar = !GFX.perales;
  Object.assign(GFX, {
    sol: true,
    prado: true,
    perales: true,
    capaMago: true,
    giroEstable: true,
    giroVertical: true,
    giroPreciso: true,
    rejillaLocal: true,
    destellos: true,
    nucleos: false,
    pares: false,
    colorEstable: false,
    res: 0,
    radius: 35,
    gradual: true,
    pop: 18,
    outline: 60,
    rain: true,
    wind: true,
    clouds: true,
    lights: true,
    sort: 3
  });
  try {
    guardadoPoner('gfx4', JSON.stringify(GFX));
  } catch (e) {}
  if (cambiar) aspectoReconstruir();
  size();
  gfxUI();
  for (const f of distShow) f();
};
// copia al portapapeles todos los ajustes guardados (imagen, estilo, sonido...), para pasarlos o guardarlos
document.getElementById('mCopiar').onclick = async e => {
  const b = e.currentTarget,
    todo = { equipo: guardadoGrupo('equipo'), progreso: guardadoGrupo('progreso') };
  const txt = JSON.stringify(todo, null, 1);
  try {
    await navigator.clipboard.writeText(txt);
  } catch (er) {
    const t = document.createElement('textarea');
    t.value = txt;
    document.body.appendChild(t);
    t.select();
    document.execCommand('copy');
    t.remove();
  }
  b.textContent = '¡Copiado!';
  setTimeout(() => (b.textContent = 'Copiar mis ajustes'), 1600);
};
// las dos distancias de carga: la isla en la que estás (radius) y las demás islas (pop)
const distShow = [
  ['vRad', 'radius'],
  ['vPop', 'pop'],
  ['vOut', 'outline']
].map(([id, k]) => {
  const vr = document.getElementById(id),
    vl = document.getElementById(id + 'L'),
    show = () => {
      vr.value = GFX[k];
      vl.textContent = (+GFX[k]).toFixed(2).replace(/\.?0+$/, '') + ' u';
    };
  vr.oninput = () => {
    GFX[k] = +vr.value;
    show();
    try {
      guardadoPoner('gfx4', JSON.stringify(GFX));
    } catch (e) {}
  };
  show();
  return show;
});
