/* ---- guardar: el único sitio que lee y escribe lo guardado ----
   Dos grupos:
   - equipo: lo de este navegador (gráficos, sonido, música, voz, estilo, chat, depurar, el banco del editor). Se queda
     aquí.
   - progreso: lo de tu partida (personaje, grimorio, llaves, tu isla, las entidades de cada mapa y dónde estabas). Con
     el online irá al servidor; de momento también va en el navegador, detrás de esta misma interfaz.
   Cada clave va en localStorage como «isla-<grupo>.<clave>» y cada grupo lleva su versión en «isla-<grupo>» ({ v }).
   Al arrancar se lee todo de una vez (GUARDADO, en memoria) y se pasan a su grupo las claves sueltas de antes
   («isla-gfx4» → «isla-equipo.gfx4»). Si un grupo sube de versión, su arreglo va en GUARDADO_MIGRAR.
   guardadoLeer(clave) (texto o null), guardadoJSON(clave, porDefecto), guardadoPoner(clave, valor) (texto u objeto;
   lanza el error del navegador si no cabe, como localStorage), guardadoQuitar(clave), guardadoClaves(prefijo) y
   guardadoGrupo(grupo) (todo un grupo como objeto: lo que se mandará al servidor). */
const GUARDADO_VERSION = { equipo: 1, progreso: 1 };
const GUARDADO_PROGRESO = [
    'char2',
    'inv3',
    'llaves',
    'meridiano',
    'propia1',
    'pos',
    'nombre',
    'nombreElegido',
    'islaSecreto',
    'islaPrivada'
  ],
  GUARDADO_PROGRESO_PRE = ['ents1-'];
// arreglos al subir de versión: GUARDADO_MIGRAR[grupo][versión nueva](claves de ese grupo, Map clave → texto)
const GUARDADO_MIGRAR = { equipo: {}, progreso: {} };
const GUARDADO = new Map(); // clave → texto
const GUARDADO_INFO = { almacen: true, migradas: 0 };
const guardadoGrupoDe = k =>
  GUARDADO_PROGRESO.includes(k) || GUARDADO_PROGRESO_PRE.some(p => k.startsWith(p)) ? 'progreso' : 'equipo';
const guardadoNombre = k => `isla-${guardadoGrupoDe(k)}.${k}`;
function guardadoArrancar() {
  let ls;
  try {
    ls = localStorage;
    ls.getItem('isla-equipo');
  } catch {
    GUARDADO_INFO.almacen = false; // (sin almacenamiento: se juega igual, sin guardar)
    return;
  }
  const todas = () => Array.from({ length: ls.length }, (_, i) => ls.key(i)).filter(n => n && n.startsWith('isla-'));
  // de antes (sin grupos): cada clave suelta a su grupo
  if (ls.getItem('isla-progreso') === null)
    for (const n of todas()) {
      if (/^isla-(equipo|progreso)(\.|$)/.test(n)) continue;
      const k = n.slice(5);
      try {
        if (ls.getItem(guardadoNombre(k)) === null) ls.setItem(guardadoNombre(k), ls.getItem(n));
        ls.removeItem(n);
        GUARDADO_INFO.migradas++;
      } catch {
        /* no cabe: se queda como estaba */
      }
    }
  for (const n of todas()) {
    const m = n.match(/^isla-(equipo|progreso)\.(.+)$/);
    if (m) GUARDADO.set(m[2], ls.getItem(n));
  }
  // la versión de cada grupo (y sus arreglos, si sube)
  for (const [g, v] of Object.entries(GUARDADO_VERSION)) {
    let antes = 0;
    try {
      antes = JSON.parse(ls.getItem('isla-' + g) || '{}').v || 0;
    } catch {
      antes = 0;
    }
    for (let k = Math.max(antes, 1) + 1; k <= v; k++)
      GUARDADO_MIGRAR[g][k]?.(
        [...GUARDADO.keys()].filter(c => guardadoGrupoDe(c) === g),
        GUARDADO
      );
    if (antes !== v)
      try {
        ls.setItem('isla-' + g, JSON.stringify({ v }));
      } catch {
        /* sin sitio */
      }
  }
}
const guardadoLeer = k => GUARDADO.get(k) ?? null;
function guardadoJSON(k, porDefecto = null) {
  const t = GUARDADO.get(k);
  if (t == null) return porDefecto;
  try {
    return JSON.parse(t);
  } catch {
    return porDefecto;
  }
}
function guardadoPoner(k, valor) {
  const t = typeof valor === 'string' ? valor : JSON.stringify(valor);
  if (GUARDADO_INFO.almacen) localStorage.setItem(guardadoNombre(k), t); // (si no cabe, lanza: como antes)
  GUARDADO.set(k, t);
}
function guardadoQuitar(k) {
  GUARDADO.delete(k);
  if (GUARDADO_INFO.almacen)
    try {
      localStorage.removeItem(guardadoNombre(k));
    } catch {
      /* nada */
    }
}
const guardadoClaves = (prefijo = '') => [...GUARDADO.keys()].filter(k => k.startsWith(prefijo));
// todo un grupo: { v, datos: { clave: valor } } (los textos JSON, ya leídos)
function guardadoGrupo(g) {
  const datos = {};
  for (const [k, t] of GUARDADO)
    if (guardadoGrupoDe(k) === g)
      try {
        datos[k] = JSON.parse(t);
      } catch {
        datos[k] = t;
      }
  return { v: GUARDADO_VERSION[g], datos };
}
guardadoArrancar();
