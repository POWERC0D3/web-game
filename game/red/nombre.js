/* ---- la ventana del nombre: cómo te ven los demás en el online ----
   Sale sola la primera vez (cuando ya se ve el juego), hasta que eliges uno; luego, con /name. El nombre se comprueba
   como en el servidor (PROTOCOLO.nombreValido: de 3 a 16 letras, números o _). Escape la cierra y te quedas con el
   que tenías (al principio, uno temporal: Viajero_1234), y no vuelve a salir sola. Mientras está abierta, las teclas
   son suyas (como en el chat). */
const NOMBRE = { abierta: false };
const nombreEl = document.createElement('div');
nombreEl.id = 'nombreVentana';
nombreEl.innerHTML =
  '<div class="nv-caja"><div class="nv-tit">¿Cómo te llamas?</div>' +
  '<div class="nv-txt">Así te verán los demás en el online. Lo puedes cambiar cuando quieras con /name.</div>' +
  '<input class="nv-in" maxlength="16" spellcheck="false" autocomplete="off">' +
  '<div class="nv-err"></div><button class="nv-ok">Aceptar</button></div>';
document.body.appendChild(nombreEl);
const nombreIn = nombreEl.querySelector('.nv-in'),
  nombreErr = nombreEl.querySelector('.nv-err');

function nombreAbrir() {
  NOMBRE.abierta = true;
  nombreIn.value = redNombre();
  nombreErr.textContent = '';
  nombreEl.classList.add('on');
  if (document.pointerLockElement) document.exitPointerLock();
  keys.clear(); // (para que no siga andando con la tecla que estaba pulsada)
  setTimeout(() => (nombreIn.focus(), nombreIn.select()), 30);
}
function nombreCerrar() {
  NOMBRE.abierta = false;
  nombreEl.classList.remove('on');
  guardadoPoner('nombreElegido', '1');
  nombreIn.blur();
}
// poner un nombre (desde la ventana o /name <nuevo>); si hay sala, se vuelve a entrar con él
async function nombrePoner(n) {
  if (!PROTOCOLO.nombreValido(n)) throw new Error('Nombre: de 3 a 16 letras, números o _.');
  guardadoPoner('nombre', n);
  guardadoPoner('nombreElegido', '1');
  if (RED.sala || RED.prep) await redSalir(); // (redPaso vuelve a entrar con el nombre nuevo)
  return `Ahora te llamas ${n}.`;
}
function nombreAceptar() {
  const n = nombreIn.value.trim();
  if (!PROTOCOLO.nombreValido(n)) {
    nombreErr.textContent = 'De 3 a 16 letras, números o _ (sin espacios).';
    return;
  }
  const antes = redNombre();
  nombreCerrar();
  if (n !== antes) nombrePoner(n).then(t => chatLinea(t, 'sis'));
}
nombreEl.querySelector('.nv-ok').onclick = nombreAceptar;
addEventListener(
  'keydown',
  e => {
    if (!NOMBRE.abierta) return;
    e.stopImmediatePropagation();
    if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      e.preventDefault();
      nombreAceptar();
    } else if (e.code === 'Escape') {
      e.preventDefault();
      nombreCerrar();
    } else if (document.activeElement !== nombreIn) nombreIn.focus();
  },
  true
);
// la primera vez: en cuanto se quite la pantalla de carga
if (guardadoLeer('nombreElegido') !== '1') {
  const esperar = setInterval(() => {
    if (document.getElementById('load') || !G) return;
    clearInterval(esperar);
    if (guardadoLeer('nombreElegido') !== '1') nombreAbrir();
  }, 500);
}
