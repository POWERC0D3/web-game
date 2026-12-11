/* ---- las islas en el online: tu isla es una sala; los demás pueden visitarla ----
   - Con el online, estar en tu isla es estar en su sala («isla:<dueño>», redSalaDe): la creas tú con tu secreto
     (islaSecreto, solo en tu navegador; lo que ven los demás es duenoDe(secreto)). Al entrar mandas su ficha (tus
     entidades y los trozos bloqueados). Ves el ping, el chat de quien te visite, a ellos, y la hora y el clima los
     pones tú. Solo tú cambias cosas (el servidor no deja a los demás).
   - Visitar (/visit <jugador>): se mira en el servidor quién está en su isla (GET /islas) y, si está abierta, se entra
     en su sala: tu isla se monta con su ficha (islaMontar: sus entidades y sus trozos) sin guardar nada (entGuardarLuego
     e islaPropiaGuardar no guardan mientras tanto); lo que él cambie llega por las entidades de la sala. Al acabar (se
     va él: código 4100; /visit home; sales de la isla) vuelve la tuya tal cual.
   - /island private on|off: cerrarla a visitas. */
const ISLA_RED = {
  visita: null, // { dueno, nombre }: la isla que quieres visitar
  montada: null, // el dueño de la isla montada ahora (null: la tuya)
  propia: null, // tus trozos bloqueados (mientras está montada otra)
  enviada: null, // la sala a la que ya se mandó la ficha
  nombres: [] // (los de la última lista: para el Tab de /visit)
};
// tu secreto de dueño y lo que ven los demás
function islaSecreto() {
  let s = guardadoLeer('islaSecreto');
  if (!s || !/^[0-9a-f]{32}$/.test(s)) {
    s = [...globalThis.crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
    guardadoPoner('islaSecreto', s);
  }
  return s;
}
let islaMiaCache = null;
const islaMia = () => (islaMiaCache ??= PROTOCOLO.duenoDe(islaSecreto()));
// (¿está montada la isla de otro? Se mira al guardar: puede llamarse antes de que exista ISLA_RED)
function islaVisitando() {
  try {
    return !!ISLA_RED.montada;
  } catch (e) {
    return false;
  }
}
const islaPrivada = () => guardadoLeer('islaPrivada') === '1';
// la sala de tu isla o la de la que visitas
const islaSala = () => 'isla:' + (ISLA_RED.visita?.dueno ?? islaMia());
// (desde redUnirse) entrar en la sala de una isla: la tuya (la creas si no está) o la de otro (solo si está él)
function islaUnirse(clave, opc) {
  const dueno = clave.slice(5);
  return dueno === islaMia()
    ? RED.cliente.joinOrCreate('isla', { ...opc, dueno, secreto: islaSecreto() })
    : RED.cliente.join('isla', { ...opc, dueno });
}
const islaNombreSala = clave =>
  clave.slice(5) === islaMia() ? 'tu isla' : `la isla de ${ISLA_RED.visita?.nombre ?? 'otro'}`;
// la dirección http del servidor (para /islas)
const islaHttp = () => RED.url.replace(/^ws/, 'http').replace(/\/$/, '');
async function islasLista() {
  const r = await redConTiempo(fetch(islaHttp() + '/islas'), 5000);
  const L = await r.json();
  ISLA_RED.nombres = L.filter(i => i.dueno !== islaMia()).map(i => i.nombre);
  return L;
}

// montar la isla de otro con su ficha (sin guardar nada) y volver a la tuya
function islaMontar(f, dueno) {
  if (!ISLA_RED.montada) ISLA_RED.propia = [...ISLA_PROPIA.bloqueados];
  ISLA_RED.montada = dueno;
  const ids = new Set(TROZOS.filter(t => t.islita >= 0).map(t => t.id));
  ISLA_PROPIA.bloqueados = new Set((f.bloqueados || []).filter(id => ids.has(id)));
  G.marks = null;
  try {
    entCargar('isla', f.ents);
  } catch (e) {
    chatLinea('No se pudo montar su isla: ' + e.message, 'error');
  }
}
function islaDesmontar() {
  ISLA_PROPIA.bloqueados = new Set(ISLA_RED.propia || []);
  ISLA_RED.propia = null;
  G.marks = null;
  try {
    entCargarMapa('isla', MAPAS.isla.entidades());
  } catch (e) {
    console.warn('Entidades de la isla:', e);
  }
  ISLA_RED.montada = null; // (después: mientras se monta la tuya, no se guarda nada)
}
// (desde redSala, al echarte del servidor) se ha ido el dueño de la isla que visitabas
function islaRedEchado() {
  if (ISLA_RED.visita) chatLinea(`${ISLA_RED.visita.nombre} se ha ido de su isla: vuelves a la tuya.`, 'sis');
  ISLA_RED.visita = null;
}
// (desde redConectar) no se ha podido entrar en la isla que querías visitar
function islaRedFallo(mapa, e) {
  if (!ISLA_RED.visita || mapa !== islaSala()) return false;
  chatLinea(`No se puede visitar la isla de ${ISLA_RED.visita.nombre}: ${e.message}`, 'error');
  ISLA_RED.visita = null;
  return true;
}

// cada fotograma (desde redPaso)
function islasRedPaso() {
  // la visita se acaba al salir de la isla
  if (ISLA_RED.visita && ZONA.actual !== 'isla' && !ZONA.viaje) ISLA_RED.visita = null;
  const sala = RED.sala && RED.mapa?.startsWith('isla:') ? RED.sala : null,
    dueno = sala ? RED.mapa.slice(5) : null;
  // en la tuya: su ficha, una vez por sala
  if (sala && dueno === islaMia() && RED.estado === 'conectado' && ISLA_RED.enviada !== sala && !ISLA_RED.montada) {
    ISLA_RED.enviada = sala;
    let ficha = JSON.stringify({ ents: entDatos('isla'), bloqueados: [...ISLA_PROPIA.bloqueados] });
    if (ficha.length > PROTOCOLO.LIMITES.fichaMax)
      ficha = JSON.stringify({ ents: { version: 1, entidades: [] }, bloqueados: [...ISLA_PROPIA.bloqueados] });
    redEnviar(PROTOCOLO.TXT.isla, { ficha, privada: islaPrivada() });
  }
  // en la de otro: montarla con su ficha; fuera de ella, la tuya otra vez
  const otra = dueno && dueno !== islaMia() ? dueno : null;
  if (otra && ISLA_RED.montada !== otra && sala.state?.ficha) {
    try {
      islaMontar(JSON.parse(sala.state.ficha), otra);
    } catch (e) {
      ISLA_RED.montada = otra; // (ficha rota: se queda la tuya a la vista, pero sin guardar)
    }
  } else if (!otra && ISLA_RED.montada) islaDesmontar();
}

/* ---------------- comandos ---------------- */
cmd(
  ['visit'],
  '/visit [jugador | home]',
  'visitar la isla de otro jugador del online (si está en ella y la tiene abierta); «home»: volver a la tuya',
  async args => {
    if (!RED.quiere || !RED.url) throw new Error('Hace falta el online (/online on).');
    const q = args.join(' ');
    if (sinTilde(q) === 'home') {
      ISLA_RED.visita = null;
      return 'De vuelta a tu isla.';
    }
    const otras = (await islasLista()).filter(i => i.dueno !== islaMia());
    if (!q)
      return otras.length
        ? 'Islas con su dueño dentro: ' +
            otras.map(i => `${i.nombre}${i.privada ? ' (cerrada)' : ''} · ${i.jugadores}`).join(', ') +
            '.'
        : 'Ahora mismo no hay nadie en su isla.';
    const nom = buscar(
      otras.map(i => i.nombre),
      q
    );
    if (!nom) throw new Error(`«${q}» no está en su isla. /visit para ver quién está.`);
    const I = otras.find(i => i.nombre === nom);
    if (I.privada) throw new Error(`La isla de ${nom} está cerrada.`);
    ISLA_RED.visita = { dueno: I.dueno, nombre: I.nombre };
    if (ZONA.actual !== 'isla') zonaIr('isla');
    return `Visitando la isla de ${nom}…`;
  },
  prev => (prev.length ? [] : ['home', ...ISLA_RED.nombres])
);
