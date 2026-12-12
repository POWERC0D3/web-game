/* ---------------- bruma en el borde de lo que se ve (admin → Estilo) ----------------
   En los terrenos por celdas (los mundos y el banco) solo se dibuja lo que hay hasta el radio (radioCarga): sin nada
   más se vería un disco flotando en el cielo. Cerca del borde todo se funde con el color del cielo (en el shader de los
   splats: u_islaBr en engine/src/webgl/shaders.mjs), así que el borde no se ve y lo lejano se pierde en la bruma; la
   profundidad se va con él al fondo, para que la última pasada no le ponga contorno. En la isla no hace falta (su borde
   es el de la isla), salvo que se pida. Entra y sale suave al cambiar de mapa; con el editor abierto no hay radio. */
const BRUMA_BASE = { on: true, isla: false, desde: 0.85, hasta: 1 }; // (solo el último trozo antes del borde: se ve lejos)
ESTILO.bruma = { ...BRUMA_BASE };
try {
  const s = JSON.parse(guardadoLeer('estilo1') || 'null');
  if (s && s.bruma) Object.assign(ESTILO.bruma, s.bruma);
  // la bruma de antes empezaba a media distancia y tapaba lo lejano: a quien la tenga guardada se le pone la nueva una vez
  if (!guardadoLeer('bruma2')) {
    Object.assign(ESTILO.bruma, { desde: BRUMA_BASE.desde, hasta: BRUMA_BASE.hasta });
    guardadoPoner('bruma2', '1');
  }
} catch (e) {}
const BRUMA = { k: 0, t: 0 };
// ¿toca bruma aquí? (en un terreno por celdas, o en la isla si se pide; nunca sin radio)
function brumaQuiere() {
  const E = ESTILO.bruma;
  if (!E.on || ED.on || radioCarga() >= 99) return 0;
  return E.isla || (TERRENOS.length && terrenoEn(hero.x, hero.z)) ? 1 : 0;
}
// lo que va en frame.style: br = [fuerza, centro x, z, desde, hasta] (en metros)
function brumaFrame(t) {
  const dt = clamp(t - BRUMA.t, 0, 0.1);
  BRUMA.t = t;
  const q = brumaQuiere();
  BRUMA.k = q > BRUMA.k ? Math.min(q, BRUMA.k + dt / 0.6) : Math.max(q, BRUMA.k - dt / 0.6);
  // (entre las nubes de la bajada se cierra hasta casi tocarte: mundo/bajada.js)
  const nb = bajadaBruma();
  if (BRUMA.k < 0.005 && !nb) return null;
  const E = ESTILO.bruma,
    R = Math.min(lerp(radioCarga(), 40, MAP.e), 200),
    d0 = R * E.desde,
    d1 = R * Math.max(E.hasta, E.desde + 0.02);
  if (nb) return [Math.max(smooth01(BRUMA.k), nb[0]), hero.x, hero.z, lerp(d0, nb[1], nb[0]), lerp(d1, nb[2], nb[0])];
  return [smooth01(BRUMA.k), hero.x, hero.z, d0, d1];
}
function brumaMenu() {
  const el = document.getElementById('estilo');
  const box = document.createElement('div');
  const slider = (k, nombre, ayuda, min = 0, max = 1, step = 0.01) =>
    `<div class="opt"><div class="ol"><b>${nombre}</b><i>${ayuda}</i></div><div class="sl"><input type="range" data-bruma="${k}" min="${min}" max="${max}" step="${step}"><span class="val"></span></div></div>`;
  box.innerHTML =
    `<h4 class="esth">Bruma en el borde</h4>` +
    `<div class="opt"><div class="ol"><b>Bruma en el borde</b><i>En los mundos grandes, lo cercano al borde de lo que se ve se funde con el cielo</i></div><div class="seg"><button data-brumaon="0">Apagada</button><button data-brumaon="1">Encendida</button></div></div>` +
    `<div class="opt"><div class="ol"><b>También en la isla</b><i>La isla tiene su propio borde; aquí, si se quiere, también se funde</i></div><div class="seg"><button data-brumaisla="0">No</button><button data-brumaisla="1">Sí</button></div></div>` +
    slider('desde', 'Empieza', 'Dónde empieza la bruma (parte del radio de lo que se ve)', 0.1, 0.95) +
    slider('hasta', 'Cierra', 'Dónde ya no se ve nada (parte del radio)', 0.3, 1);
  el.insertBefore(box, el.lastElementChild);
  const pinta = () => {
    const E = ESTILO.bruma;
    box.querySelectorAll('input[data-bruma]').forEach(r => {
      r.value = E[r.dataset.bruma];
      r.nextElementSibling.textContent = (+E[r.dataset.bruma]).toFixed(2);
      r.closest('.opt').classList.toggle('off', !E.on);
    });
    box
      .querySelectorAll('[data-brumaon]')
      .forEach(b => b.setAttribute('aria-pressed', String(+E.on === +b.dataset.brumaon)));
    box
      .querySelectorAll('[data-brumaisla]')
      .forEach(b => b.setAttribute('aria-pressed', String(+E.isla === +b.dataset.brumaisla)));
  };
  box.querySelectorAll('input[data-bruma]').forEach(
    r =>
      (r.oninput = () => {
        ESTILO.bruma[r.dataset.bruma] = +r.value;
        estiloGuardar();
        pinta();
      })
  );
  box.querySelectorAll('[data-brumaon]').forEach(
    b =>
      (b.onclick = () => {
        ESTILO.bruma.on = b.dataset.brumaon === '1';
        estiloGuardar();
        pinta();
      })
  );
  box.querySelectorAll('[data-brumaisla]').forEach(
    b =>
      (b.onclick = () => {
        ESTILO.bruma.isla = b.dataset.brumaisla === '1';
        estiloGuardar();
        pinta();
      })
  );
  document.getElementById('estReset').addEventListener('click', () => {
    Object.assign(ESTILO.bruma, BRUMA_BASE);
    estiloGuardar();
    pinta();
  });
  pinta();
}
brumaMenu();
