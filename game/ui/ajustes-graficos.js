/* ---------------- panel de gráficos ---------------- */
const gfxEl = document.getElementById('gfx');
var gfxUI = function () {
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
        localStorage.setItem('isla-gfx4', JSON.stringify(GFX));
      } catch (e) {}
      if (k === 'res') size();
      gfxUI();
    })
);
gfxUI();
// interruptores de efectos y restablecer
gfxEl.querySelectorAll('[data-tog]').forEach(
  b =>
    (b.onclick = () => {
      const k = b.dataset.tog;
      GFX[k] = !GFX[k];
      try {
        localStorage.setItem('isla-gfx4', JSON.stringify(GFX));
      } catch (e) {}
      gfxUI();
    })
);
document.getElementById('mReset').onclick = () => {
  Object.assign(GFX, {
    res: 0,
    radius: 14,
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
    localStorage.setItem('isla-gfx4', JSON.stringify(GFX));
  } catch (e) {}
  size();
  gfxUI();
  for (const f of distShow) f();
};
// copia al portapapeles todos los ajustes guardados (imagen, estilo, sonido...), para pasarlos o guardarlos
document.getElementById('mCopiar').onclick = async e => {
  const b = e.currentTarget,
    todo = {};
  for (let k = 0; k < localStorage.length; k++) {
    const n = localStorage.key(k);
    if (!n.startsWith('isla-')) continue;
    const v = localStorage.getItem(n);
    try {
      todo[n] = JSON.parse(v);
    } catch (er) {
      todo[n] = v;
    }
  }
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
      localStorage.setItem('isla-gfx4', JSON.stringify(GFX));
    } catch (e) {}
  };
  show();
  return show;
});
