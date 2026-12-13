/* ---- vida y PvP en el online ----
   - La vida de cada uno la lleva el servidor (Jugador.vida en el estado de la sala; servidor/salas/mundo.js: combate).
     Lo que te quita un mob lo calcula tu juego y se lo dice (pvpRedDano); lo que quitas a otro jugador también lo
     calcula tu juego, igual que con los mobs (mobGolpe en mundo/mobs.js: pvpGolpe), y va en tandas cada PVP_CADA s.
     El servidor solo lo acepta donde hay PvP (no en las islas) y si estáis cerca.
   - Al golpeado le llega { golpe, dano, d, emp } (vidaQuitar: el empujón, el número y el borde rojo) y, si cae, a todos
     { muere, por }: el que cae vuelve a su isla (vidaMorir) y los demás lo leen en el chat.
   - Tu vida en la barra es la del servidor (pvpPaso), salvo mientras estás caído. Al cambiar de sala llevas la que
     tenías (opción vida al entrar: el servidor solo la acepta si es menos que la llena). */
const PVP = { cola: [], envT: 0, vista: null, sala: null },
  PVP_CADA = 0.1;

// lo que te ha quitado un mob (desde vidaQuitar)
function pvpRedDano(dano) {
  redEnviar(PROTOCOLO.TXT.jug, { dano: Math.round(dano * 100) / 100 });
}
// le has dado a otro jugador (desde mobGolpe): se ve ya, y el servidor lo sabrá en la siguiente tanda
function pvpGolpe(r, dano, dir, empuje) {
  PVP.cola.push([r.id, dano, +dir[0].toFixed(2), +dir[1].toFixed(2), empuje]);
  const p = r.tit.pos;
  danoNumero([p[0], p[1] + 0.95, p[2]], dano, 'jug');
  burst([p[0], p[1] + 0.5, p[2]], 6, 1.2, [53, 4], 1, 0.35, -2);
}
// la vida con la que entras en una sala (redUnirse)
const pvpVidaAlEntrar = () => (VIDA.muerto ? VIDA_MAX : Math.max(1, Math.ceil(VIDA.v)));

// cada fotograma (desde updateAttacks): mandar la tanda y seguir la vida que dice el servidor
function pvpPaso() {
  if (RED.estado !== 'conectado') {
    PVP.cola.length = 0;
    PVP.sala = null;
    return;
  }
  if (PVP.cola.length && G.now - PVP.envT >= PVP_CADA) {
    redEnviar(PROTOCOLO.TXT.jug, { golpes: PVP.cola.splice(0, 16) });
    PVP.envT = G.now;
  }
  const j = RED.sala.state?.jugadores?.get(RED.sala.sessionId);
  if (!j) return;
  if (PVP.sala !== RED.sala) {
    PVP.sala = RED.sala;
    PVP.vista = null;
  }
  if (j.vida === PVP.vista) return; // (solo cuando cambia: entre medias manda lo de aquí, que se nota al momento)
  PVP.vista = j.vida;
  if (!VIDA.muerto && j.vida > 0) vidaDelServidor(j.vida);
}

// quien recibe un golpe de otro jugador
redAlRecibir(PROTOCOLO.TXT.jug, m => {
  if (!m) return;
  const nombre = id => redJugadores().find(([, j]) => j.id === id)?.[1].nombre || 'alguien';
  if (typeof m.golpe === 'number') {
    const d = Array.isArray(m.d) ? m.d : null;
    vidaQuitar(m.dano, { dir: d, empuje: m.emp || 0, de: nombre(m.golpe), red: true });
    return;
  }
  if (typeof m.muere !== 'number') return;
  if (m.muere === redMiId()) {
    if (!VIDA.muerto) vidaMorir(m.por ? nombre(m.por) : '');
    return;
  }
  const quien = nombre(m.muere);
  if (m.por === redMiId()) chatLinea(`Has derrotado a ${quien}.`, 'sis');
  else chatLinea(m.por ? `${nombre(m.por)} ha derrotado a ${quien}.` : `${quien} ha caído.`, 'sis');
  if (OBJ.o?.rem && OBJ.o.rem.id === m.muere) objQuitar();
});
