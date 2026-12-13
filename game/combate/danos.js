/* ---- números de daño: suben y se desvanecen sobre quien recibe el golpe ----
   danoNumero(p, n, tipo): 'mob' (lo que quitas a un mob), 'jug' (a otro jugador), 'yo' (lo que te quitan). Son
   textos del DOM que siguen su punto del mundo (DANOS_VIDA s), de un montón fijo que se reutiliza. */
const DANOS = { lista: [], cont: null },
  DANOS_VIDA = 0.9,
  DANOS_MAX = 24;

function danoNumero(p, n, tipo = 'mob') {
  if (!DANOS.cont) DANOS.cont = document.getElementById('danos');
  if (!DANOS.cont || !(n > 0)) return;
  let d = DANOS.lista.find(x => x.t >= DANOS_VIDA);
  if (!d) {
    if (DANOS.lista.length >= DANOS_MAX) d = DANOS.lista.reduce((a, b) => (a.t > b.t ? a : b));
    else {
      d = { el: document.createElement('div'), t: DANOS_VIDA };
      DANOS.cont.appendChild(d.el);
      DANOS.lista.push(d);
    }
  }
  d.p = [p[0] + rr(0.15), p[1], p[2] + rr(0.15)];
  d.t = 0;
  d.el.className = 'dano ' + tipo;
  d.el.textContent = String(Math.round(n * 10) / 10);
  d.el.style.display = 'block';
}
// cada fotograma (desde updateAttacks)
function danosPaso(dt) {
  for (const d of DANOS.lista) {
    if (d.t >= DANOS_VIDA) continue;
    d.t += dt;
    const u = d.t / DANOS_VIDA,
      s = project([d.p[0], d.p[1] + u * 0.6, d.p[2]]);
    if (d.t >= DANOS_VIDA || !s[2]) {
      d.t = DANOS_VIDA;
      d.el.style.display = 'none';
      continue;
    }
    d.el.style.left = (s[0] * 100).toFixed(2) + '%';
    d.el.style.top = (s[1] * 100).toFixed(2) + '%';
    d.el.style.opacity = u < 0.6 ? 1 : (1 - u) / 0.4;
  }
}
