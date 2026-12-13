/* ---- red: la única parte del juego que conoce Colyseus ----
   Sin servidor el juego va solo, como siempre (RED.estado 'solo'). El online se enciende si se pide (/online;
   ?servidor=… en la dirección) o, sin pedirlo, en la web del juego (RED_POR_DEFECTO): RED.quiere. El cliente de
   Colyseus (vendor/colyseus.js, que copia scripts/build.mjs) se carga solo al conectar.
   - Cada mapa del mundo tiene su sala (redSalaDe); tu isla es privada, sin sala (RED.estado 'privado'). Cada fotograma
     (redPaso) se mira si la zona en la que estás pide otra sala, y se cambia sola.
   - Sin pantalla de carga: mientras bajas por las nubes ya se entra en la sala de abajo, en segundo plano
     (redPreparar, desde bajada.js); al cambiar de zona (bajadaTraspaso) solo hay que empezar a usarla.
   - Al entrar en una sala: la hora común (RELOJ.muestra, cada 10 s). Si se cae la conexión, Colyseus reintenta solo
     y, si no vuelve, se sigue en solitario sin parar el juego (y se vuelve a probar cada RED_REINTENTO ms).
   El resto del juego habla con funciones propias: redEnviar(tipo, datos), redBytes(tipo, bytes),
   redAlRecibir(tipo, fn), redJugadores(); así, si un día se cambia de librería, solo cambia este archivo. */
const RED = {
  estado: 'solo', // 'solo' | 'privado' | 'conectando' | 'conectado' | 'reconectando'
  quiere: false, // el online encendido (aunque ahora mismo no haya sala)
  url: null,
  cliente: null,
  sala: null,
  mapa: null,
  prep: null, // la sala que se va preparando: { mapa, promesa, sala, t }
  fallo: null, // { mapa, t }: el último intento que no salió (para no reintentar en cada fotograma)
  oyentes: new Map(), // tipo de mensaje → [funciones]
  horaT: 0,
  ping: null, // ms (cada 2 s, con una sala)
  paq: { dentro: 0, fuera: 0, t: 0, pingT: 0, tasaDentro: 0, tasaFuera: 0 } // mensajes que llegan y salen (por segundo)
};
const RED_POR_DEFECTO = { 'game.alvaro.cloud': 'wss://ws-game.alvaro.cloud' },
  RED_REINTENTO = 15000,
  RED_PREP_DURA = 60000; // una sala preparada que no se usa en este tiempo se deja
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
// la sala de cada zona: un mapa del mundo, su nombre; una instancia abierta con el online, «inst:<id de su sala>»; tu
// isla, «isla:<dueño>»; lo de pruebas (el banco de terreno) y las instancias solo tuyas (sin online o de /instance),
// ninguna
function redSalaDe(mapa) {
  const m = mapa && MAPAS[mapa];
  if (mapa === 'isla') return islaSala(); // (tu isla, o la que visitas: islas-red.js)
  if (!m || mapa === 'banco') return null;
  if (m.temporal) return m.inst?.sala ? 'inst:' + m.inst.sala : null;
  return mapa;
}
const redNombreSala = clave =>
  clave.startsWith('isla:')
    ? islaNombreSala(clave)
    : ((clave.startsWith('inst:') ? MAPAS[ZONA.actual]?.nombre : MAPAS[clave]?.nombre) ?? clave);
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
async function redUnirse(clave) {
  const { Client } = await redSdk();
  if (!RED.cliente || RED.clienteUrl !== RED.url) {
    RED.cliente = new Client(RED.url);
    RED.clienteUrl = RED.url;
  }
  const opc = {
    mapa: clave,
    nombre: redNombre(),
    proto: PROTOCOLO.PROTO,
    pj: CHI,
    isla: islaMia(),
    vida: pvpVidaAlEntrar()
  };
  return redConTiempo(
    clave.startsWith('inst:')
      ? RED.cliente.joinById(clave.slice(5), opc)
      : clave.startsWith('isla:')
        ? islaUnirse(clave, opc)
        : RED.cliente.joinOrCreate('mundo', opc),
    8000
  );
}
const redDejar = async s => {
  try {
    await s?.leave(true);
  } catch {
    /* ya estaba cerrada */
  }
};

// entrar en la sala de un mapa (la preparada, si es esa)
async function redConectar(mapa) {
  if (!RED.url || RED.estado === 'conectando') return false;
  const vieja = RED.sala;
  RED.sala = null;
  RED.estado = 'conectando';
  redDejar(vieja);
  try {
    const p = RED.prep;
    let sala = null;
    if (p && p.mapa === mapa) {
      RED.prep = null;
      sala = await p.promesa;
    }
    sala = sala || (await redUnirse(mapa));
    if (!RED.quiere || redSalaDe(ZONA.actual) !== mapa) {
      // (mientras entraba se apagó el online o se cambió de zona: el siguiente redPaso decide)
      redDejar(sala);
      RED.estado = RED.quiere ? 'privado' : 'solo';
      return false;
    }
    redSala(sala, mapa);
    RED.fallo = null;
    const n = sala.state?.jugadores?.size ?? 1;
    chatLinea(`Online: en «${redNombreSala(mapa)}»${n > 1 ? ` con ${n - 1} más` : ''}.`, 'sis');
    return true;
  } catch (e) {
    RED.estado = 'solo';
    if (islaRedFallo(mapa, e)) return false; // (la isla que querías visitar: vuelves a la tuya)
    if (RED.fallo?.mapa !== mapa)
      chatLinea(`Sin conexión con el servidor (${e.message}). Sigues en solitario.`, 'error');
    RED.fallo = { mapa, t: performance.now() };
    return false;
  }
}
// ir entrando ya en la sala de un mapa, en segundo plano (cada fotograma de la bajada: solo hace algo la primera vez)
function redPreparar(mapa) {
  mapa = redSalaDe(mapa);
  if (!RED.quiere || !RED.url || !mapa || (RED.sala && RED.mapa === mapa) || RED.prep?.mapa === mapa) return;
  if (RED.prep) redDejar(RED.prep.sala);
  const p = { mapa, sala: null, t: performance.now() };
  p.promesa = redUnirse(mapa).then(
    s => {
      if (RED.prep === p) return (p.sala = s);
      redDejar(s);
      return null;
    },
    () => null
  );
  RED.prep = p;
}
function redSala(sala, mapa) {
  remotosQuitarTodos(); // (los ids cortos son de cada sala)
  RED.sala = sala;
  RED.mapa = mapa;
  RED.estado = 'conectado';
  sala.onMessage('*', (tipo, datos) => {
    if (RED.sala !== sala) return;
    RED.paq.dentro++;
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
    RED.fallo = { mapa, t: performance.now() };
    if (code === 4100) return islaRedEchado(); // (se fue el dueño de la isla que visitabas)
    if (code !== 4000) chatLinea('Fuera del servidor: sigues en solitario.', 'error');
  });
  sala.onError((code, msg) => chatLinea(`Error del servidor (${code}${msg ? ': ' + msg : ''}).`, 'error'));
  redHora();
}
// salir de la sala (y de la preparada); con el online encendido se queda en 'privado' hasta la siguiente sala
async function redSalir() {
  const s = RED.sala,
    p = RED.prep;
  RED.sala = null;
  RED.prep = null;
  RED.estado = RED.quiere ? 'privado' : 'solo';
  await Promise.all([redDejar(s), p && p.promesa.then(redDejar)]);
}
function redHora() {
  RED.horaT = 0;
  RED.sala?.send(PROTOCOLO.TXT.hora, { t: redAhora() });
}
// cada fotograma (desde bucle.js): la sala que toca según la zona, la hora común y los remotos
function redPaso(dt) {
  remotosPaso(dt);
  mobsRedPaso(dt);
  entRedPasoFotograma();
  if (!RED.quiere) return;
  if (RED.estado !== 'conectando' && RED.estado !== 'reconectando') {
    const toca = redSalaDe(ZONA.actual),
      hay = RED.sala ? RED.mapa : null;
    if (toca !== hay) {
      if (!toca) redSalir();
      else if (!(RED.fallo?.mapa === toca && performance.now() - RED.fallo.t < RED_REINTENTO)) redConectar(toca);
    } else if (!toca && RED.estado !== 'privado') RED.estado = 'privado';
  }
  if (RED.prep && performance.now() - RED.prep.t > RED_PREP_DURA) {
    RED.prep.promesa.then(redDejar);
    RED.prep = null;
  }
  if (RED.estado === 'conectado' && (RED.horaT += dt) > 10) redHora();
  chatRedGente();
  gestosRedPaso();
  islasRedPaso();
  // para el medidor de arriba a la izquierda: ping y paquetes por segundo
  const P = RED.paq;
  if ((P.t += dt) >= 1) {
    P.tasaDentro = Math.round(P.dentro / P.t);
    P.tasaFuera = Math.round(P.fuera / P.t);
    P.dentro = P.fuera = P.t = 0;
  }
  if (RED.estado === 'conectado' && (P.pingT -= dt) <= 0) {
    P.pingT = 2;
    const s = RED.sala;
    s.ping(ms => RED.sala === s && (RED.ping = Math.round(ms)));
  } else if (RED.estado !== 'conectado') RED.ping = null;
}
// encender el online con un servidor (desde redArrancar o /online)
function redEncender(url) {
  if (RED.url !== url && (RED.sala || RED.prep)) redSalir();
  RED.url = url;
  RED.quiere = true;
  RED.fallo = null;
  if (RED.estado === 'solo') RED.estado = 'privado'; // (redPaso entra en la sala de la zona, si tiene)
}
// al arrancar: solo si hay a dónde (si no, el juego sigue en solitario sin intentar nada)
// lo que se añade al medidor de arriba a la izquierda (fps y splats): ping y paquetes que llegan y salen por segundo
const redMedidor = () =>
  RED.estado === 'conectado'
    ? ` · ping ${RED.ping ?? '…'} ms · ↓${RED.paq.tasaDentro} ↑${RED.paq.tasaFuera} paq/s`
    : '';
function redArrancar() {
  if (redUrl()) redEncender(redUrl());
}

/* ---------------- lo que usa el resto del juego ---------------- */
// (true si se ha mandado)
function redEnviar(tipo, datos) {
  if (RED.estado !== 'conectado') return false;
  RED.sala.send(tipo, datos);
  RED.paq.fuera++;
  return true;
}
function redBytes(tipo, bytes) {
  if (RED.estado !== 'conectado') return false;
  RED.sala.sendBytes(tipo, bytes);
  RED.paq.fuera++;
  return true;
}
function redAlRecibir(tipo, fn) {
  if (!RED.oyentes.has(tipo)) RED.oyentes.set(tipo, []);
  RED.oyentes.get(tipo).push(fn);
}
const redJugadores = () => (RED.sala?.state?.jugadores ? [...RED.sala.state.jugadores.entries()] : []);
redAlRecibir(PROTOCOLO.TXT.hora, m => RELOJ.muestra(m.t, m.s, redAhora()));

/* ---------------- comandos ---------------- */
cmd(
  ['online'],
  '/online [on | off | ws://…]',
  'el online: cómo está, conectar (al servidor de este equipo, o a una dirección) o volver a jugar en solitario',
  async ([a]) => {
    if (!a) {
      if (!RED.quiere) return `En solitario.${redUrl() ? ` Servidor: ${redUrl()}.` : ''} /online on para conectar.`;
      if (RED.estado === 'privado')
        return `Online, en tu isla (es solo tuya: los demás se ven abajo). Servidor: ${RED.url}.`;
      if (RED.estado === 'solo') return `Online, pero sin conexión (se vuelve a probar sola). Servidor: ${RED.url}.`;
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
      RED.quiere = false;
      await redSalir();
      return 'En solitario.';
    }
    const url = s === 'on' || s === 'si' ? redUrl() || redUrlLocal() : a;
    if (!/^wss?:\/\//.test(url)) throw new Error('La dirección empieza por ws:// o wss://.');
    guardadoPoner('servidor', url);
    redEncender(url);
    return redSalaDe(ZONA.actual)
      ? `Conectando con ${url}…`
      : `Online con ${url}. Tu isla es solo tuya: a los demás los verás al bajar.`;
  },
  () => ['on', 'off']
);
cmd(
  ['name', 'setname'],
  '/name [nuevo]',
  'tu nombre en el online (3–16 letras, números o _); sin nada, abre la ventana del nombre',
  ([a]) => {
    if (!a) {
      setTimeout(nombreAbrir, 0); // (después de que se cierre el chat)
      return `Te llamas ${redNombre()}.`;
    }
    return nombrePoner(a);
  }
);
cmd(['ping'], '/ping', 'lo que tarda en ir y volver un mensaje al servidor', () => {
  if (RED.estado !== 'conectado') return 'Ahora no hay sala: no hay a quién medir.';
  RED.sala.ping(ms => chatLinea(`Ping: ${Math.round(ms)} ms.`, 'sis'));
  return 'Midiendo…';
});

/* ---------------- en la pantalla de carga: ¿hay servidor? ----------------
   Mientras carga se pregunta al servidor (/salud) si está encendido, y abajo se dice si vas a jugar online u offline.
   Se quita sola cuando acaba la carga. */
async function redAvisoCarga() {
  const el = document.createElement('div');
  el.id = 'loadRed';
  document.body.appendChild(el);
  const poner = (txt, cls) => {
    el.textContent = txt;
    el.className = cls;
  };
  const quitar = setInterval(() => {
    if (!document.getElementById('load')) (el.remove(), clearInterval(quitar));
  }, 500);
  const url = redUrl();
  if (!url) return poner('Offline · sin servidor del online (/online on para conectar)', 'off');
  poner('Buscando el servidor del online…', '');
  try {
    const r = await redConTiempo(
      fetch(url.replace(/^ws/, 'http').replace(/\/$/, '') + '/salud').then(r => r.json()),
      5000
    );
    if (!r.ok) throw new Error();
    if (r.proto !== PROTOCOLO.PROTO)
      return poner('Servidor encendido, pero con otra versión: recarga la página', 'mal');
    poner(
      `Servidor encendido · entrarás online${r.jugadores ? ` (${r.jugadores} conectado${r.jugadores === 1 ? '' : 's'})` : ''}`,
      'on'
    );
  } catch {
    poner('Servidor apagado · jugarás offline (se conecta solo si se enciende)', 'mal');
  }
}
redAvisoCarga();

/* ---------------- los demás de la sala (para /tp) ---------------- */
// los jugadores de tu sala, sin ti
function redOtros() {
  const yo = RED.sala?.sessionId;
  return redJugadores()
    .filter(([sid]) => sid !== yo)
    .map(([, j]) => j);
}
// dónde está uno de ellos (se le pregunta al servidor: puede estar lejos, fuera de lo que llega en las fotos)
function redDonde(j) {
  return new Promise((ok, mal) => {
    if (!redEnviar(PROTOCOLO.TXT.donde, { id: j.id })) return mal(new Error('Sin conexión con el servidor.'));
    const fin = () => {
        clearTimeout(t);
        RED.oyentes.set(
          PROTOCOLO.TXT.donde,
          RED.oyentes.get(PROTOCOLO.TXT.donde).filter(g => g !== f)
        );
      },
      t = setTimeout(() => (fin(), mal(new Error('El servidor no contesta.'))), 3000),
      f = m => {
        if (m?.id !== j.id) return;
        fin();
        if (m.nada) return mal(new Error(`${j.nombre} aún no se ha movido.`));
        const o = redOrigen(); // (dentro de una instancia, respecto a su centro)
        ok([m.x + o[0], m.y, m.z + o[1]]);
      };
    redAlRecibir(PROTOCOLO.TXT.donde, f);
  });
}
