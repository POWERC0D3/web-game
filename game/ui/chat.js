/* ---- chat (abajo a la izquierda) ----
   Enter abre la caja (o «/», que ya empieza un comando); Enter envía y Esc cierra. Mientras escribes el juego no recibe
   las teclas. Lo que escribes lo dice el personaje: sale en un bocadillo encima de su cabeza, letra a letra, y cada
   letra suena con su voz (al estilo de los juegos de animalitos; ver Snd.voz). Lo que empieza por «/» es un comando
   (ui/comandos.js). ↑/↓ recorren lo último que escribiste; Tab completa. */
const VOZ = { on: true, tono: 1 };
try {
  Object.assign(VOZ, JSON.parse(guardadoLeer('voz') || '{}'));
} catch (e) {}
const vozGuardar = () => {
  try {
    guardadoPoner('voz', JSON.stringify(VOZ));
  } catch (e) {}
};
const CHAT_MAX = 50, // líneas que se recuerdan para ↑/↓
  CHAT_LETRAS = 22, // letras por segundo en el bocadillo
  CHAT_VIDA = 12; // segundos que se ve una línea con la caja cerrada
const CHAT = { abierto: false, hist: [], hi: -1, borrador: '', raton: false, dice: null };
try {
  const h = JSON.parse(guardadoLeer('chat') || '[]');
  if (Array.isArray(h)) CHAT.hist = h.slice(-CHAT_MAX);
} catch (e) {}
// el personaje habla: la cabeza y el cuerpo se mueven un poco con cada sílaba (lo lee personajes/personalidad.js)
const HABLA = { k: 0 };

const chatEl = document.createElement('div');
chatEl.id = 'chat';
chatEl.innerHTML =
  '<div id="chatLog" aria-live="polite"></div><div id="chatSug"></div>' +
  '<div id="chatFila"><span>›</span><input id="chatIn" maxlength="160" autocomplete="off" spellcheck="false" ' +
  'placeholder="Escribe algo… o /help"></div>';
document.body.appendChild(chatEl);
const chatLog = chatEl.querySelector('#chatLog'),
  chatSug = chatEl.querySelector('#chatSug'),
  chatIn = chatEl.querySelector('#chatIn');
const bocaEl = document.createElement('div');
bocaEl.id = 'bocadillo';
document.body.appendChild(bocaEl);

// una línea en el chat: 'yo' (lo que dices), 'sis' (respuesta de un comando), 'error' o 'cmd' (el comando que pusiste)
function chatLinea(txt, tipo = 'sis', quien) {
  const d = document.createElement('div');
  d.className = 'cl ' + tipo;
  if (quien) {
    const b = document.createElement('b');
    b.textContent = quien + ' ';
    d.appendChild(b);
  }
  d.appendChild(document.createTextNode(txt));
  chatLog.appendChild(d);
  while (chatLog.children.length > 80) chatLog.firstChild.remove();
  // con la caja cerrada, las líneas se apagan solas (más tarde si son largas, como la ayuda)
  setTimeout(() => d.classList.add('vieja'), (CHAT_VIDA + Math.min(20, txt.length / 25)) * 1000);
  chatLog.scrollTop = chatLog.scrollHeight;
}
function chatAbrir(pre = '') {
  if (CHAT.abierto) return;
  CHAT.abierto = true;
  if (!Snd.ctx) startAudio(); // (la tecla que abre el chat no llega al juego: el sonido se enciende aquí)
  CHAT.hi = -1;
  CHAT.borrador = '';
  keys.clear();
  jumpHeld = false;
  ATK.lDown = ATK.rDown = false;
  CHAT.raton = document.pointerLockElement === canvas;
  if (CHAT.raton) document.exitPointerLock();
  chatEl.classList.add('on');
  chatIn.value = pre;
  chatIn.focus();
  chatLog.scrollTop = chatLog.scrollHeight;
  chatSugerir();
}
function chatCerrar() {
  if (!CHAT.abierto) return;
  CHAT.abierto = false;
  chatEl.classList.remove('on');
  chatIn.blur();
  chatSug.textContent = '';
  // vuelve a capturar el ratón si lo estaba (y si el comando no ha abierto un panel)
  if (CHAT.raton && !menuOpen && !invOpen && !MAP.on && !matchMedia('(pointer:coarse)').matches) lockMouse();
}
function chatEnviar() {
  const v = chatIn.value.trim();
  chatIn.value = '';
  if (!v) return chatCerrar();
  if (CHAT.hist[CHAT.hist.length - 1] !== v) CHAT.hist.push(v);
  CHAT.hist = CHAT.hist.slice(-CHAT_MAX);
  try {
    guardadoPoner('chat', JSON.stringify(CHAT.hist));
  } catch (e) {}
  const cmd = v[0] === '/';
  // primero se cierra la caja; luego el comando (que puede abrir un panel: entonces el ratón se queda suelto)
  if (cmd) {
    chatLinea(v, 'cmd');
    const r = CHAT.raton;
    CHAT.raton = false;
    chatCerrar();
    comandoEjecutar(v);
    if (r && !menuOpen && !invOpen && !MAP.on && !PERF.bench) lockMouse();
  } else {
    chatLinea(v, 'yo', CH.name + ':');
    chatCerrar();
    chatDecir(v);
    redChat(v); // (con el online, también a los demás)
  }
}
// ↑/↓: lo último que escribiste (con lo que estabas escribiendo guardado como borrador)
function chatHistoria(d) {
  if (!CHAT.hist.length) return;
  if (CHAT.hi < 0) {
    if (d > 0) return;
    CHAT.borrador = chatIn.value;
    CHAT.hi = CHAT.hist.length;
  }
  CHAT.hi = clamp(CHAT.hi + d, 0, CHAT.hist.length);
  chatIn.value = CHAT.hi === CHAT.hist.length ? CHAT.borrador : CHAT.hist[CHAT.hi];
  if (CHAT.hi === CHAT.hist.length) CHAT.hi = -1;
  requestAnimationFrame(() => chatIn.setSelectionRange(chatIn.value.length, chatIn.value.length));
  chatSugerir();
}
function chatSugerir() {
  const v = chatIn.value;
  chatSug.textContent = '';
  if (v[0] !== '/') return;
  for (const s of comandoSugerencias(v).slice(0, 5)) {
    const d = document.createElement('div');
    const b = document.createElement('b');
    b.textContent = s.uso;
    d.appendChild(b);
    if (s.ayuda) d.appendChild(document.createTextNode(' — ' + s.ayuda));
    chatSug.appendChild(d);
  }
}
chatIn.addEventListener('input', () => {
  CHAT.hi = -1;
  chatSugerir();
});
// la caja se queda con las teclas mientras está abierta: se registra antes que las del juego y los menús
addEventListener(
  'keydown',
  e => {
    if (NOMBRE.abierta) return; // (la ventana del nombre se queda con las teclas: red/nombre.js)
    if (CHAT.abierto) {
      e.stopImmediatePropagation();
      if (document.activeElement !== chatIn) chatIn.focus();
      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        chatEnviar();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        chatCerrar();
      } else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
        e.preventDefault();
        chatHistoria(e.code === 'ArrowUp' ? -1 : 1);
      } else if (e.code === 'Tab') {
        e.preventDefault();
        const c = comandoTab(chatIn.value);
        if (c) chatIn.value = c;
        chatSugerir();
      }
      return;
    }
    if (!G || e.repeat || menuOpen || invOpen || e.ctrlKey || e.altKey || e.metaKey) return;
    const abre = e.code === 'Enter' || e.code === 'NumpadEnter' ? '' : e.key === '/' ? '/' : null;
    if (abre === null) return;
    if (abre === '' && ED.on && ED.arr) return; // (en el editor, Intro confirma lo que se está moviendo)
    e.preventDefault();
    e.stopImmediatePropagation();
    chatAbrir(abre);
  },
  true
);
addEventListener(
  'keyup',
  e => {
    if (CHAT.abierto) e.stopImmediatePropagation();
  },
  true
);
chatIn.addEventListener('blur', () => {
  // un clic fuera de la caja la cierra (sin perder lo escrito: queda como borrador en ↑)
  setTimeout(() => {
    if (CHAT.abierto && document.activeElement !== chatIn) {
      if (chatIn.value.trim()) CHAT.borrador = chatIn.value;
      CHAT.raton = false;
      chatCerrar();
    }
  }, 0);
});

/* ---- el bocadillo y la voz ---- */
function chatDecir(txt) {
  CHAT.dice = { txt, n: 0, t: 0, fin: -1 };
  bocaEl.textContent = '';
  bocaEl.classList.add('on');
  persActividad();
}
function chatPaso(dt) {
  HABLA.k = Math.max(0, HABLA.k - dt * 7);
  const D = CHAT.dice;
  if (!D) return;
  D.t += dt;
  // letra a letra; los signos de puntuación hacen una pausa
  while (D.n < D.txt.length && D.t >= 1 / CHAT_LETRAS) {
    const ch = D.txt[D.n++];
    D.t -= 1 / CHAT_LETRAS;
    if (/[.,;:!?¡¿…]/.test(ch)) D.t -= 0.16;
    if (/[\p{L}\p{N}]/u.test(ch)) {
      if (VOZ.on && Snd.ctx) Snd.as('ply', () => Snd.voz(ch));
      HABLA.k = 1;
    }
    bocaEl.textContent = D.txt.slice(0, D.n);
  }
  if (D.n >= D.txt.length && D.fin < 0) D.fin = 2.2 + D.txt.length * 0.045;
  if (D.fin >= 0 && (D.fin -= dt) <= 0) {
    CHAT.dice = null;
    bocaEl.classList.remove('on');
    return;
  }
  const p = project([hero.x, hero.y + 0.82, hero.z]);
  bocaEl.style.left = p[0] * 100 + '%';
  bocaEl.style.top = p[1] * 100 + '%';
  bocaEl.style.visibility = p[2] && !MAP.on ? 'visible' : 'hidden';
}
