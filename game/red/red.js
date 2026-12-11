/* ---- red: la única parte del juego que conoce Colyseus ----
   Sin servidor el juego va solo, como siempre (RED.estado 'solo'). Se conecta si se pide (/online; ?servidor=… en la
   dirección) o, sin pedirlo, en la web del juego (RED_POR_DEFECTO). El cliente de Colyseus (vendor/colyseus.js, que
   copia scripts/build.mjs) se carga solo al conectar.
   El resto del juego habla con funciones propias: redEnviar(tipo, datos), redBytes(tipo, bytes),
   redAlRecibir(tipo, fn), redJugadores(); así, si un día se cambia de librería, solo cambia este archivo.
   Al entrar en una sala: la hora común (RELOJ.muestra, cada 10 s); si se cae la conexión, Colyseus reintenta solo y,
   si no vuelve, se sigue en solitario sin parar el juego. */
const RED = {
  estado: 'solo', // 'solo' | 'conectando' | 'conectado' | 'reconectando'
  url: null,
  cliente: null,
  sala: null,
  mapa: null,
  oyentes: new Map(), // tipo de mensaje → [funciones]
  horaT: 0,
  ping: null
};
const RED_POR_DEFECTO = { 'game.alvaro.cloud': 'wss://ws.game.alvaro.cloud' };
const redAhora = () => performance.timeOrigin + performance.now(); // (la misma base que RELOJ)
// a qué servidor: el de la dirección (?servidor=), el que se eligió con /online, o el de la web del juego
function redUrl() {
  const q = new URLSearchParams(location.search).get('servidor');
  return q || guardadoLeer('servidor') || RED_POR_DEFECTO[location.hostname] || null;
}
// el servidor de este mismo equipo (para /online sin más, al probar en casa)
const redUrlLocal = () => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.hostname || 'localhost'}:2567`;
function redNombre() {
  let n = guardadoLeer('nombre');
  if (!PROTOCOLO.nombreValido(n)) {
    n = 'Viajero_' + (1000 + Math.floor(Math.random() * 9000));
    guardadoPoner('nombre', n);
  }
  return n;
}
const redMapa = () => ZONA.actual;
async function redSdk() {
  if (globalThis.Colyseus) return globalThis.Colyseus;
  await new Promise((ok, mal) => {
    const s = document.createElement('script');
    s.src = './vendor/colyseus.js';
    s.onload = ok;
    s.onerror = () => mal(new Error('falta vendor/colyseus.js'));
    document.head.appendChild(s);
  });
  return globalThis.Colyseus;
}
const redConTiempo = (p, ms) =>
  Promise.race([p, new Promise((_, mal) => setTimeout(() => mal(new Error('no responde')), ms))]);

async function redConectar(url = redUrl(), mapa = redMapa()) {
  if (!url || RED.estado === 'conectando') return false;
  if (RED.sala) await redSalir();
  RED.estado = 'conectando';
  try {
    const { Client } = await redSdk();
    if (!RED.cliente || RED.url !== url) RED.cliente = new Client(url);
    RED.url = url;
    const sala = await redConTiempo(
      RED.cliente.joinOrCreate('mundo', { mapa, nombre: redNombre(), proto: PROTOCOLO.PROTO, pj: CHI }),
      8000
    );
    redSala(sala, mapa);
    const n = sala.state?.jugadores?.size ?? 1;
    chatLinea(`Online: en «${mapa}»${n > 1 ? ` con ${n - 1} más` : ''}.`, 'sis');
    return true;
  } catch (e) {
    RED.estado = 'solo';
    RED.sala = null;
    chatLinea(`Sin conexión con el servidor (${e.message}). Sigues en solitario.`, 'error');
    return false;
  }
}
function redSala(sala, mapa) {
  remotosQuitarTodos(); // (los ids cortos son de cada sala)
  RED.sala = sala;
  RED.mapa = mapa;
  RED.estado = 'conectado';
  sala.onMessage('*', (tipo, datos) => {
    for (const f of RED.oyentes.get(tipo) || []) f(datos);
  });
  sala.onDrop(() => {
    if (RED.sala !== sala) return;
    RED.estado = 'reconectando';
    chatLinea('Conexión perdida: reconectando…', 'error');
  });
  sala.onReconnect(() => {
    if (RED.sala !== sala) return;
    RED.estado = 'conectado';
    chatLinea('De vuelta online.', 'sis');
    redHora();
  });
  sala.onLeave(code => {
    if (RED.sala !== sala) return;
    RED.sala = null;
    RED.estado = 'solo';
    if (code !== 4000) chatLinea('Fuera del servidor: sigues en solitario.', 'error');
  });
  sala.onError((code, msg) => chatLinea(`Error del servidor (${code}${msg ? ': ' + msg : ''}).`, 'error'));
  redHora();
}
async function redSalir() {
  const s = RED.sala;
  RED.sala = null;
  RED.estado = 'solo';
  if (s)
    try {
      await s.leave(true);
    } catch {
      /* ya estaba cerrada */
    }
}
function redHora() {
  RED.horaT = 0;
  RED.sala?.send(PROTOCOLO.TXT.hora, { t: redAhora() });
}
// cada fotograma (desde bucle.js)
function redPaso(dt) {
  remotosPaso(dt);
  if (RED.estado !== 'conectado') return;
  if ((RED.horaT += dt) > 10) redHora();
}
// al arrancar: solo si hay a dónde (si no, el juego sigue en solitario sin intentar nada)
function redArrancar() {
  if (redUrl()) redConectar();
}

/* ---------------- lo que usa el resto del juego ---------------- */
const redEnviar = (tipo, datos) => RED.estado === 'conectado' && RED.sala.send(tipo, datos);
const redBytes = (tipo, bytes) => RED.estado === 'conectado' && RED.sala.sendBytes(tipo, bytes);
function redAlRecibir(tipo, fn) {
  if (!RED.oyentes.has(tipo)) RED.oyentes.set(tipo, []);
  RED.oyentes.get(tipo).push(fn);
}
const redJugadores = () => (RED.sala?.state?.jugadores ? [...RED.sala.state.jugadores.entries()] : []);
redAlRecibir(PROTOCOLO.TXT.hora, m => RELOJ.muestra(m.t, m.s, redAhora()));

/* ---------------- comandos ---------------- */
cmd(
  ['online', 'servidor'],
  '/online [on | off | ws://…]',
  'el online: cómo está, conectar (al servidor de este equipo, o a una dirección) o volver a jugar en solitario',
  async ([a]) => {
    if (!a) {
      if (RED.estado === 'solo')
        return `En solitario.${redUrl() ? ` Servidor: ${redUrl()}.` : ''} /online on para conectar.`;
      const n = redJugadores().length;
      return `${RED.estado === 'conectado' ? 'Online' : 'Online (' + RED.estado + ')'} en «${RED.mapa}», ${n} jugador${n === 1 ? '' : 'es'}: ${redJugadores()
        .map(([, j]) => j.nombre)
        .join(
          ', '
        )}. Servidor: ${RED.url}. Reloj: ${RELOJ.sincronizado ? `desfase ${Math.round(RELOJ.desfase)} ms` : 'sin hora'}.`;
    }
    const s = sinTilde(a);
    if (s === 'off' || s === 'no' || s === 'solo') {
      guardadoQuitar('servidor');
      await redSalir();
      return 'En solitario.';
    }
    const url = s === 'on' || s === 'si' ? redUrl() || redUrlLocal() : a;
    if (!/^wss?:\/\//.test(url)) throw new Error('La dirección empieza por ws:// o wss://.');
    guardadoPoner('servidor', url);
    redConectar(url);
    return `Conectando con ${url}…`;
  },
  () => ['on', 'off']
);
cmd(['nombre', 'name'], '/nombre [nuevo]', 'tu nombre en el online (3–16 letras, números o _)', ([a]) => {
  if (!a) return `Te llamas ${redNombre()}.`;
  if (!PROTOCOLO.nombreValido(a)) throw new Error('Nombre: de 3 a 16 letras, números o _.');
  guardadoPoner('nombre', a);
  if (RED.sala) redConectar(RED.url, RED.mapa);
  return `Ahora te llamas ${a}.`;
});
cmd(['ping'], '/ping', 'lo que tarda en ir y volver un mensaje al servidor', () => {
  if (RED.estado !== 'conectado') return 'En solitario: no hay servidor.';
  RED.sala.ping(ms => chatLinea(`Ping: ${Math.round(ms)} ms.`, 'sis'));
  return 'Midiendo…';
});
