/* ---- la hora y el clima de la sala del online ----
   En una sala, la hora y el clima son de la sala (su estado: horaDesfase, horaParada, horaDia, clima): todos ven lo
   mismo. Lo que cambies aquí a mano (/time, /day, /night, /weather, el menú de admin) se nota de un fotograma a otro
   y se manda a la sala, que lo cambia para todos; mientras llega, se ve ya lo tuyo (CIELO.pend). A los demás les sale
   en el chat quién lo cambió. La duración del día (/daylength) y dormir siguen siendo cosa tuya: en una sala no
   cuentan. Sin sala (en solitario, en tu isla), todo como siempre: cieloRed devuelve false. */
const CIELO = { ult: null, pend: null, cola: null, enviado: 0 };

// desde stepWeather, cada fotograma: si hay sala, pone WX.day, la hora parada y el clima de la sala y devuelve true
function cieloRed(base) {
  const s = RED.estado === 'conectado' ? RED.sala?.state : null;
  if (!s || typeof s.clima !== 'string') {
    CIELO.ult = CIELO.pend = CIELO.cola = null;
    return false;
  }
  const ahora = performance.now(),
    ult = CIELO.ult;
  // lo cambiado a mano desde el fotograma anterior (no lo que pone la prueba de rendimiento)
  if (ult && !PERF.bench) {
    const m = {},
      clima = WX.lock ? WX.state : '';
    if (WX.day !== ult.day) m.dia = WX.day;
    if (!!WX.stopDay !== ult.parada) m.parada = !!WX.stopDay;
    if (clima !== ult.clima) m.clima = clima;
    if (Object.keys(m).length) {
      CIELO.cola = { ...CIELO.cola, ...m };
      // (con la hora de ahora: el desfase si la hora corre, la hora misma si se para)
      const p = { ...CIELO.pend, ...m, vez: s.cieloVez, t: ahora };
      if ('dia' in m || 'parada' in m) Object.assign(p, { dia: WX.day, des: WX.day - base });
      CIELO.pend = p;
    }
  }
  // (como mucho dos por segundo, como deja el servidor: lo que se junte entretanto va en el siguiente)
  if (CIELO.cola && ahora - CIELO.enviado > 550) {
    redEnviar(PROTOCOLO.TXT.cielo, CIELO.cola);
    CIELO.cola = null;
    CIELO.enviado = ahora;
    if (CIELO.pend) CIELO.pend.t = ahora;
  }
  // lo de la sala, con lo tuyo encima hasta que la sala cambie (o 2 s, si no llegó)
  let { horaDesfase: desfase, horaParada: parada, horaDia: dia, clima } = s;
  const p = CIELO.pend;
  if (p && (CIELO.cola || (s.cieloVez === p.vez && ahora - p.t < 2000))) {
    if ('parada' in p) parada = p.parada;
    if ('dia' in p && parada) dia = p.dia;
    else if ('dia' in p) desfase = p.des;
    if ('clima' in p) clima = p.clima;
  } else CIELO.pend = null;
  WX.stopDay = parada;
  WX.day = parada ? dia : (((base + desfase) % 1) + 1) % 1;
  WX.desfase = (((WX.day - base) % 1) + 1) % 1;
  WX.lock = !!clima;
  if (clima && clima !== WX.state) {
    const w = WEATHERS.find(q => q[0] === clima);
    if (w) {
      WX.state = w[0];
      WX.tgt = { rain: w[1], fog: w[2], wind: w[3] };
    }
  }
  CIELO.ult = { day: WX.day, parada: !!WX.stopDay, clima: WX.lock ? WX.state : '' };
  return true;
}

// alguien de la sala cambió la hora o el clima: se dice en el chat
redAlRecibir(PROTOCOLO.TXT.cielo, m => {
  const j = redJugadores().find(([, j]) => j.id === m?.id)?.[1],
    quien = j ? j.nombre : 'Alguien',
    que = [];
  if (m.parada !== undefined) que.push(m.parada ? 'ha parado la hora' : 'ha vuelto a poner la hora en marcha');
  if (m.dia !== undefined) que.push('ha cambiado la hora');
  if (m.clima !== undefined) que.push(m.clima ? `ha puesto el clima en ${m.clima}` : 'ha devuelto el clima a su ritmo');
  if (que.length) chatLinea(`${quien} ${que.join(' y ')}.`, 'sis');
});
