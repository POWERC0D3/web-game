/* ---- el chat del online ----
   Lo que dices en el chat (no los comandos: esos son siempre solo tuyos) va a tu sala; el servidor lo vigila (una
   línea por segundo, LIMITES.chatMax letras) y se lo manda a los demás. Lo de los demás sale en tu chat con su nombre
   y, si lo tienes a la vista, en un bocadillo encima de su títere, letra a letra y con la voz de su personaje (más
   bajita cuanto más lejos). Todo se pinta como texto (textContent), nunca como HTML: viene de otros jugadores.
   /mute nombre: no ves lo que dice (solo en tu equipo). */
let CHAT_SILENCIO = new Set();
try {
  CHAT_SILENCIO = new Set(JSON.parse(guardadoLeer('silenciados') || '[]'));
} catch (e) {}
const CHAT_RED_VOZ = 14; // m: más lejos, su voz no se oye

// tú dices algo (desde chatEnviar)
function redChat(txt) {
  if (RED.estado === 'conectado') redEnviar(PROTOCOLO.TXT.chat, { txt: txt.slice(0, PROTOCOLO.LIMITES.chatMax) });
}
redAlRecibir(PROTOCOLO.TXT.chat, m => {
  const jug = redJugadores().find(([, j]) => j.id === m?.id)?.[1],
    txt = String(m?.txt ?? '');
  if (!jug || !txt || CHAT_SILENCIO.has(sinTilde(jug.nombre))) return;
  chatLinea(txt, 'otro', jug.nombre + ':');
  const r = REMOTOS.get(m.id);
  if (r) chatRedBocadillo(r, txt);
});
redAlRecibir(PROTOCOLO.TXT.aviso, m => chatLinea(String(m?.txt ?? ''), 'error'));

function chatRedBocadillo(r, txt) {
  if (!r.dice) {
    const el = document.createElement('div');
    el.className = 'boca';
    document.body.appendChild(el);
    r.dice = { el };
  }
  Object.assign(r.dice, { txt, n: 0, t: 0, fin: -1 });
  r.dice.el.textContent = '';
  r.dice.el.classList.add('on');
}
function chatRedQuitar(r) {
  r.dice?.el.remove();
  r.dice = null;
}
// cada fotograma (desde remotosPaso), para cada remoto con bocadillo: como el tuyo (ui/chat.js, chatPaso)
function chatRedPaso(r, dt) {
  const D = r.dice,
    t = r.tit;
  if (!D || !D.txt || !t) return;
  D.t += dt;
  const d = Math.hypot(t.pos[0] - hero.x, t.pos[1] - hero.y, t.pos[2] - hero.z);
  while (D.n < D.txt.length && D.t >= 1 / CHAT_LETRAS) {
    const ch = D.txt[D.n++];
    D.t -= 1 / CHAT_LETRAS;
    if (/[.,;:!?¡¿…]/.test(ch)) D.t -= 0.16;
    if (/[\p{L}\p{N}]/u.test(ch) && VOZ.on && Snd.ctx && d < CHAT_RED_VOZ && t.elVer)
      Snd.as('ply', () => Snd.voz(ch, t.pj, 1, 1 - d / CHAT_RED_VOZ));
    D.el.textContent = D.txt.slice(0, D.n);
  }
  if (D.n >= D.txt.length && D.fin < 0) D.fin = 2.2 + D.txt.length * 0.045;
  const habla = !(D.fin >= 0 && (D.fin -= dt) <= 0);
  if (!habla) {
    D.txt = '';
    D.el.classList.remove('on');
  }
  t.el.classList.toggle('habla', habla && !!t.elVer); // (el bocadillo va donde el nombre)
  const p = project([t.pos[0], t.pos[1] + 0.82, t.pos[2]]);
  D.el.style.left = p[0] * 100 + '%';
  D.el.style.top = p[1] * 100 + '%';
  D.el.style.visibility = t.elVer ? 'visible' : 'hidden';
}

cmd(
  ['mute'],
  '/mute [nombre]',
  'no ver lo que dice alguien en el chat del online (otra vez para volver a verlo; sin nombre, la lista)',
  ([n]) => {
    if (!n) return CHAT_SILENCIO.size ? `Silenciados: ${[...CHAT_SILENCIO].join(', ')}.` : 'No has silenciado a nadie.';
    const k = sinTilde(n),
      quita = CHAT_SILENCIO.delete(k);
    if (!quita) CHAT_SILENCIO.add(k);
    try {
      guardadoPoner('silenciados', JSON.stringify([...CHAT_SILENCIO]));
    } catch (e) {}
    return quita ? `Vuelves a ver lo que dice ${n}.` : `Ya no ves lo que dice ${n}.`;
  }
);

/* ---- quién entra y sale de tu sala: avisos en el chat ----
   Se compara la lista de jugadores del estado de la sala con la de antes (cada cuarto de segundo): entra, se va (a otra
   zona o sale del online), se desconecta (se le cae o cierra el juego: le guardan el sitio 20 s) o vuelve. Al llegar a una sala, la primera lista se toma tal cual, sin avisar
   de cada uno; de uno mismo, nunca. */
const CHAT_GENTE = { sala: null, antes: null, t: 0 };
function chatRedGente() {
  const sala = RED.estado === 'conectado' || RED.estado === 'reconectando' ? RED.sala : null;
  if (!sala?.state?.jugadores) return (CHAT_GENTE.sala = CHAT_GENTE.antes = null);
  if ((CHAT_GENTE.t += 1) % 15 && CHAT_GENTE.sala === sala) return;
  const ahora = new Map();
  for (const [sid, j] of sala.state.jugadores.entries())
    if (sid !== sala.sessionId) ahora.set(sid, { nombre: j.nombre, conectado: j.conectado });
  const antes = CHAT_GENTE.sala === sala ? CHAT_GENTE.antes : null;
  CHAT_GENTE.sala = sala;
  CHAT_GENTE.antes = ahora;
  if (!antes) return;
  const decir = t => chatLinea(t, 'sis');
  for (const [sid, j] of ahora) {
    const a = antes.get(sid);
    if (!a) decir(`${j.nombre} ha entrado.`);
    else if (a.conectado && !j.conectado) decir(`${j.nombre} se ha desconectado.`);
    else if (!a.conectado && j.conectado) decir(`${j.nombre} ha vuelto.`);
  }
  // (si se fue sin despedirse ya se dijo que se desconectó; si no, se ha ido a otra zona o ha salido del online)
  for (const [sid, a] of antes) if (!ahora.has(sid) && a.conectado) decir(`${a.nombre} se ha ido.`);
}
