/* ---- comandos del chat («/algo»): para controlar cosas sin llenar la pantalla de botones ----
   Añadir uno: cmd(['nombre', 'alias'], '/name <arg>', 'qué hace', args => 'respuesta', () => [opciones para Tab]).
   La función recibe las palabras que van detrás; lo que devuelva (texto) sale en el chat. Un error, con throw. */
const COMANDOS = [];
function cmd(nombres, uso, ayuda, fn, opciones) {
  COMANDOS.push({ n: nombres, uso, ayuda, fn, opciones });
}
// sin tildes ni mayúsculas, para comparar lo que se escribe
const sinTilde = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const buscar = (lista, q, clave = x => x) => {
  const n = sinTilde(q);
  return (
    lista.find(x => sinTilde(clave(x)) === n) ||
    lista.find(x => sinTilde(clave(x)).startsWith(n)) ||
    lista.find(x => sinTilde(clave(x)).includes(n)) // («molino» → «isla del molino»)
  );
};
const cmdDe = nombre => COMANDOS.find(c => c.n.includes(sinTilde(nombre)));
const si = v => (v ? 'activado' : 'desactivado');
const horaTexto = () => {
  const hr = ((((WX.day - 0.3) * 24 + 12) % 24) + 24) % 24,
    hh = Math.floor(hr),
    mm = Math.floor((hr - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} (${PHASE(WX.day)})`;
};
function irA(x, y, z) {
  Object.assign(hero, { x, y: y + 0.4, z, vx: 0, vy: 0, vz: 0, ground: false });
  cam.tx = hero.x;
  cam.tz = hero.z;
}
const guardarGfx = () => {
  try {
    guardadoPoner('gfx4', JSON.stringify(GFX));
  } catch (e) {}
  distShow.forEach(f => f());
};

function comandoEjecutar(linea) {
  const [cab = '', ...args] = linea.slice(1).trim().split(/\s+/);
  const c = cmdDe(cab);
  depAviso('comando', linea);
  if (!c) return chatLinea(`No conozco «/${cab}». Escribe /help para ver la lista.`, 'error');
  try {
    const r = c.fn(args.filter(Boolean));
    // (un comando puede esperar algo, como el online: entonces responde al acabar)
    if (r instanceof Promise)
      r.then(x => x && chatLinea(x, 'sis')).catch(err => chatLinea(err.message || String(err), 'error'));
    else if (r) chatLinea(r, 'sis');
  } catch (err) {
    chatLinea(err.message || String(err), 'error');
  }
}
// lo que encaja con lo escrito (para la lista bajo la caja)
function comandoSugerencias(v) {
  const partes = v.slice(1).split(/\s+/),
    cab = sinTilde(partes[0] || '');
  if (partes.length > 1) {
    const c = cmdDe(cab);
    return c ? [c] : [];
  }
  return COMANDOS.filter(c => c.n.some(n => n.startsWith(cab)));
}
// Tab: completa el comando o, si ya está, su primera palabra
function comandoCompletar(v) {
  if (v[0] !== '/') return null;
  const partes = v.slice(1).split(' ');
  if (partes.length === 1) {
    const c = COMANDOS.find(c => c.n.some(n => n.startsWith(sinTilde(partes[0]))));
    if (!c) return null;
    return '/' + c.n.find(n => n.startsWith(sinTilde(partes[0]))) + ' ';
  }
  const c = cmdDe(partes[0]);
  if (!c || !c.opciones) return null;
  const ult = partes[partes.length - 1],
    o = c.opciones(partes.slice(1, -1)).find(x => sinTilde(x).startsWith(sinTilde(ult)));
  if (!o) return null;
  partes[partes.length - 1] = o;
  return '/' + partes.join(' ') + ' ';
}
// Tab: con letras, completa (comandoCompletar); sin ninguna en la última palabra, cada Tab pone la siguiente opción
const TABC = { texto: null, base: '', ops: [], i: 0 };
function comandoTab(v) {
  if (v[0] !== '/') return null;
  if (TABC.texto !== null && v === TABC.texto) {
    TABC.i = (TABC.i + 1) % TABC.ops.length;
    return (TABC.texto = TABC.base + TABC.ops[TABC.i]);
  }
  TABC.texto = null;
  const partes = v.slice(1).split(' ');
  if (partes[partes.length - 1] !== '') return comandoCompletar(v);
  let ops = [];
  if (partes.length === 1) ops = COMANDOS.map(c => c.n[0]);
  else {
    const c = cmdDe(partes[0]);
    if (c && c.opciones) ops = c.opciones(partes.slice(1, -1).filter(Boolean));
  }
  if (!ops.length) return null;
  Object.assign(TABC, { base: v, ops, i: 0 });
  return (TABC.texto = v + ops[0]);
}

/* ---------------- la lista ---------------- */
// los comandos que llevan un texto en su nombre, su uso o su descripción (sin tildes ni mayúsculas)
function cmdBuscar(texto) {
  const n = sinTilde(texto.trim()),
    hay = COMANDOS.filter(c => sinTilde([...c.n, c.uso, c.ayuda].join(' ')).includes(n));
  if (!hay.length) return `Ningún comando habla de «${texto}».`;
  return `Comandos con «${texto}»:\n` + hay.map(c => `${c.uso} — ${c.ayuda}`).join('\n');
}
cmd(['help', '?'], '/help [comando | "texto"]', 'esta lista, la ayuda de un comando o buscar por texto', args => {
  const todo = args.join(' '),
    cita = todo.match(/^["'«“](.+?)["'»”]?$/); // entre comillas: buscar ese texto (/help "rendimiento")
  if (cita) return cmdBuscar(cita[1]);
  const q = args[0];
  if (q) {
    const c = cmdDe(q.replace(/^\//, ''));
    if (!c) return cmdBuscar(todo); // (si no es un comando, se busca como texto)
    if (c.n[0] === 'admin') return cmdDe('admin').fn(['help']);
    return (
      `${c.uso} — ${c.ayuda}` +
      (c.n.length > 1
        ? `\nTambién: ${c.n
            .slice(1)
            .map(n => '/' + n)
            .join(', ')}`
        : '')
    );
  }
  return (
    'Comandos (Tab completa, ↑/↓ recupera lo último):\n' +
    COMANDOS.map(c => `${c.uso} — ${c.ayuda}`).join('\n') +
    '\nSin «/», lo que escribas lo dice tu personaje.'
  );
});

// los interruptores de admin: [ayuda, ¿encendido?, botón, texto]. Con on|off se dejan así; sin nada, se cambian
const interruptor = (ayuda, est, boton, texto) => [
  ayuda + ' [on|off]',
  b => {
    const quiero = b === undefined ? !est() : onOff(b);
    if (quiero === null) throw new Error('Pon on u off (o nada, para cambiarlo).');
    if (quiero !== est()) document.getElementById(boton).click();
    return texto + ' ' + si(est()) + '.';
  }
];
const ADMIN_SUB = {
  panel: ['abre el panel de admin (P)', () => (openPanel(adminEl), 'Panel de admin abierto.')],
  fly: interruptor('volar (Espacio sube, C baja)', () => ADM.fly, 'aFly', 'Vuelo'),
  fast: interruptor('correr mucho más', () => ADM.fast, 'aFast', 'Modo rápido'),
  freecam: interruptor('cámara libre (sin límites de zoom ni ángulo)', () => ADM.cam, 'aCam', 'Cámara libre'),
  pixel: interruptor('filtro píxel (también /toggle pixel)', () => !ADM.nopix, 'aPix', 'Pixelado'),
  hitbox: interruptor('ver las colisiones (también /toggle hitbox)', () => ADM.hit, 'aHit', 'Colisiones visibles'),
  stamina: interruptor('estamina y maná infinitos', () => ST.inf, 'mStam', 'Estamina y maná infinitos')
};
cmd(
  ['admin'],
  '/admin <panel|help|fly|…>',
  'el panel de admin y sus opciones',
  ([s, b]) => {
    if (!s || sinTilde(s) === 'help')
      return (
        'Admin:\n' +
        Object.entries(ADMIN_SUB)
          .map(([k, [a]]) => `/admin ${k} — ${a}`)
          .join('\n')
      );
    const k = buscar(Object.keys(ADMIN_SUB), s);
    if (!k) throw new Error(`/admin no tiene «${s}». Mira /admin help.`);
    return ADMIN_SUB[k][1](b);
  },
  prev => (prev.length ? ['on', 'off'] : ['help', ...Object.keys(ADMIN_SUB)])
);
/* /toggle: encender y apagar lo que se ve. Cada capa: [grupo, qué es, ¿encendida?, ponerla(on)]. Casi todas pulsan el
   mismo botón del panel, así se guardan igual y el panel se queda al día. Añadir una: una línea en VER. */
const pulsa = sel => document.querySelector(sel)?.click();
const VER = {
  hitbox: ['Depuración', 'colisiones', () => ADM.hit, () => pulsa('#aHit')],
  pixel: ['Depuración', 'filtro píxel', () => !ADM.nopix, () => pulsa('#aPix')],
  layers: [
    'Depuración',
    'comprobar capas (fondo azul, objetos gris, personaje rojo, luces amarillo)',
    () => !!ESTILO.capas,
    () => pulsa('#estCapas')
  ],
  heatmap: [
    'Depuración',
    'mapa de calor de splats (cuántos hay por m³: azul pocos, rojo muchos)',
    () => CALOR.on,
    on => calorPoner(on)
  ],
  profiler: ['Depuración', 'desglose de rendimiento', () => !!GFX.prof, () => pulsa('#aProf')],
  rain: ['Efectos', 'lluvia', () => !!GFX.rain, () => pulsa('[data-tog="rain"]')],
  wind: ['Efectos', 'viento', () => !!GFX.wind, () => pulsa('[data-tog="wind"]')],
  clouds: ['Efectos', 'nubes', () => !!GFX.clouds, () => pulsa('[data-tog="clouds"]')],
  lights: ['Efectos', 'luces', () => !!GFX.lights, () => pulsa('[data-tog="lights"]')],
  newstyle: [
    'Estilo',
    'estilo nuevo (una sola pasada)',
    () => estiloNuevo(),
    on => {
      ESTILO.nuevo.on = on;
      estiloGuardar();
    }
  ],
  pixelart: ['Estilo', 'pixel art 3D', () => !!ESTILO.t3.on, on => pulsa(`[data-t3on="${on ? 1 : 0}"]`)],
  stable: ['Estilo', 'imagen estable', () => !!ESTILO.calma.on, on => pulsa(`[data-calmaon="${on ? 1 : 0}"]`)],
  outline: [
    'Estilo',
    'contorno de objetos',
    () => !!ESTILO.objetos.on,
    on => pulsa(`[data-objb="objetos.on"][data-v="${on ? 1 : 0}"]`)
  ],
  blur: [
    'Estilo',
    'desenfoque de lo lejano',
    () => !!ESTILO.lejos.on,
    on => pulsa(`[data-objb="lejos.on"][data-v="${on ? 1 : 0}"]`)
  ],
  hero: ['Estilo', 'personaje legible', () => !!ESTILO.heroe.on, on => pulsa(`[data-heroeon="${on ? 1 : 0}"]`)],
  lighting: [
    'Estilo',
    'iluminación nueva',
    () => !!ESTILO.luz.on,
    on => pulsa(`[data-on="luz"][data-v="${on ? 1 : 0}"]`)
  ],
  vignette: ['Estilo', 'viñeta de los bordes', () => GFX.vineta !== false, on => ((GFX.vineta = on), guardarGfx())],
  hud: [
    'Pantalla',
    'la interfaz (para capturas limpias; el chat se queda)',
    () => !document.body.classList.contains('sinhud'),
    on => document.body.classList.toggle('sinhud', !on)
  ],
  fadein: [
    'Pantalla',
    'aparecer poco a poco (como /renderdistance on|off)',
    () => GFX.gradual !== false,
    on => ((GFX.gradual = on), guardarGfx())
  ]
};
const onOff = a =>
  /^(on|si|1|encender)$/.test(sinTilde(a)) ? true : /^(off|no|0|apagar)$/.test(sinTilde(a)) ? false : null;
cmd(
  ['toggle'],
  '/toggle [capa] [on|off]',
  'encender y apagar capas: colisiones, filtro píxel, efectos, estilo, interfaz… (sin nada, la lista)',
  ([a, b]) => {
    if (!a) {
      const grupos = {};
      for (const [k, [g, , est]] of Object.entries(VER)) (grupos[g] ||= []).push(`${k} ${est() ? 'on' : 'off'}`);
      return (
        Object.entries(grupos)
          .map(([g, l]) => `${g}: ${l.join(' · ')}`)
          .join('\n') + '\n/toggle <capa> [on|off]'
      );
    }
    const k = buscar(Object.keys(VER), a);
    if (!k) throw new Error(`No hay ninguna capa «${a}». Capas: ${Object.keys(VER).join(', ')}.`);
    const [, que, est, poner] = VER[k],
      quiero = b === undefined ? !est() : onOff(b);
    if (quiero === null) throw new Error('Pon on u off (o nada, para cambiarla).');
    if (quiero !== est()) poner(quiero);
    const q = que.replace(/ \(.*\)$/, ''); // (sin la aclaración entre paréntesis)
    return `${q[0].toUpperCase() + q.slice(1)}: ${est() ? 'encendido' : 'apagado'}.`;
  },
  prev => (prev.length ? ['on', 'off'] : Object.keys(VER))
);
/* el tiempo del juego: pausa, velocidad y reiniciar. Arriba en el centro sale «PAUSA» o «×0,25» mientras no sea normal */
const tiempoTag = document.createElement('div');
tiempoTag.id = 'tiempoTag';
document.body.appendChild(tiempoTag);
function tiempoEtiqueta() {
  const txt = TIEMPO.pausa ? 'PAUSA' : TIEMPO.escala !== 1 ? '×' + String(TIEMPO.escala).replace('.', ',') : '';
  tiempoTag.textContent = txt;
  tiempoTag.style.display = txt ? 'block' : 'none';
}
cmd(
  ['pause'],
  '/pause [on|off]',
  'congela el juego (la cámara y el chat siguen)',
  ([a]) => {
    const q = a === undefined ? !TIEMPO.pausa : onOff(a);
    if (q === null) throw new Error('Pon on u off (o nada, para cambiarla).');
    TIEMPO.pausa = q;
    tiempoEtiqueta();
    return TIEMPO.pausa ? 'En pausa. /pause para seguir.' : 'Sigue el juego.';
  },
  () => ['on', 'off']
);
cmd(
  ['timescale', 'speed'],
  '/timescale [x]',
  'el juego a otra velocidad: 0.25 cámara lenta, 2 el doble, 1 normal',
  ([a]) => {
    if (a === undefined) return 'Velocidad: ×' + TIEMPO.escala + (TIEMPO.pausa ? ' (en pausa).' : '.');
    const v = +String(a).replace(',', '.').replace(/^x/i, '');
    if (!(v >= 0.05 && v <= 4)) throw new Error('De 0.05 a 4 (1 = normal).');
    TIEMPO.escala = v;
    TIEMPO.pausa = false;
    tiempoEtiqueta();
    return 'Velocidad ×' + v + (v < 1 ? ' (cámara lenta).' : v > 1 ? '.' : ' (normal).');
  },
  () => ['0.1', '0.25', '0.5', '1', '2']
);
cmd(['reload', 'restart'], '/reload', 'vuelve a cargar el juego entero', () => {
  setTimeout(() => location.reload(), 150);
  return 'Reiniciando…';
});
/* /sort: cómo se ordenan los splats antes de pintarlos. «parallel» (lo normal) lo reparte entre varios núcleos y el
   orden llega un fotograma o dos tarde; «normal» lo hace aquí mismo, cada vez. Para descartar fallos (no se guarda) */
let ORDEN_PAR = true;
cmd(
  ['sort'],
  '/sort [parallel|normal]',
  'ordenación de splats: repartida entre núcleos (paralelo) o en el hilo principal (normal)',
  ([a]) => {
    const modo = () => (G.world && G.world.sortMode) || (ORDEN_PAR ? 'paralelo' : 'normal');
    if (a === undefined) return 'Ordenación: ' + modo() + (ORDEN_PAR ? '' : ' (forzada)') + '.';
    const s = sinTilde(a);
    if (s.startsWith('par')) ORDEN_PAR = true;
    else if (s.startsWith('nor')) ORDEN_PAR = false;
    else throw new Error('Pon parallel o normal.');
    return ORDEN_PAR
      ? 'Ordenación en paralelo.'
      : 'Ordenación normal, en el hilo principal (puede bajar los fps). /sort parallel para volver.';
  },
  () => ['parallel', 'normal']
);
cmd(
  ['perf', 'performance'],
  '/perf [copy|passes]',
  'muestra u oculta el panel de rendimiento; «copy» copia su resumen; «passes», GPU de cada pasada del motor',
  ([a]) => {
    if (a && sinTilde(a).startsWith('cop')) {
      perfCopiar();
      return '';
    }
    if (a && sinTilde(a).startsWith('pas')) {
      perfPasos(!globalThis.__inkPasos);
      return 'GPU por pasada ' + si(!!globalThis.__inkPasos) + ' (en el resumen de /perf copy).';
    }
    document.getElementById('aProf').click();
    return 'Rendimiento ' + si(GFX.prof) + (GFX.prof ? ' (arriba a la izquierda).' : '.');
  },
  () => ['copy', 'passes']
);
cmd(['bench'], '/bench', 'prueba de rendimiento automática (~1 min, no toques nada)', () => {
  if (PERF.bench) throw new Error('Ya hay una prueba en marcha.');
  document.getElementById('aBench').click();
  return 'Midiendo… al acabar, el resultado está en /admin panel.';
});
cmd(
  ['heatmap'],
  '/heatmap [on|off|scale <n|auto>]',
  'mapa de calor de splats: cuántos hay por m³ a tu alrededor (azul pocos, rojo muchos)',
  ([a, b]) => {
    if (a === 'scale') {
      const v = b === 'auto' ? 'auto' : +b;
      if (v !== 'auto' && !(v > 0)) return 'Uso: /heatmap scale <splats por m³ que son rojo del todo | auto>';
      CALOR.escala = v;
      calorPoner(true);
      return `Mapa de calor: rojo del todo a ${v === 'auto' ? 'lo más caliente de alrededor (auto)' : v + ' splats por m³'}.`;
    }
    calorPoner(a === 'on' ? true : a === 'off' ? false : !CALOR.on);
    return CALOR.on
      ? `Mapa de calor puesto (escala ${CALOR.escala === 'auto' ? 'auto' : CALOR.escala + ' por m³'}). /heatmap scale <n|auto> para cambiarla.`
      : 'Mapa de calor quitado.';
  },
  () => ['on', 'off', 'scale']
);
cmd(['fps'], '/fps', 'fotogramas por segundo y splats en pantalla', () => statsEl.textContent || '…');
// /tp: a otro mundo (mapa), a un jugador de tu sala del online o a unas coordenadas
const tpMundos = () => Object.keys(MAPAS).filter(k => !INST.lista.has(k)); // (a las instancias se entra por su puerta)
const TP_USO = '/tp world <mundo> · /tp player <jugador> · /tp <x> <z>';
cmd(
  ['tp', 'teleport'],
  '/tp <world <mundo> | player <jugador> | x z>',
  'teletransporte: a otro mundo, a un jugador del online o a unas coordenadas',
  args => {
    const sub = sinTilde(args[0] || ''),
      otros = redOtros();
    if (!sub)
      return (
        `Mundos: ${tpMundos().join(', ')}. Jugadores: ${otros.map(o => o.nombre).join(', ') || 'nadie en tu sala'}.\n` +
        TP_USO
      );
    if (sub === 'world') {
      const mundos = tpMundos();
      if (!args[1]) return 'Mundos: ' + mundos.map(k => `${k} (${MAPAS[k].nombre})`).join(', ') + '.';
      const k = buscar(mundos, args[1]);
      if (!k) throw new Error(`No hay ningún mundo «${args[1]}». Mundos: ${mundos.join(', ')}.`);
      return zonaIr(k) ? `Viajando a ${MAPAS[k].nombre}…` : `Ahora en ${MAPAS[k].nombre}.`;
    }
    if (sub === 'player') {
      const q = args.slice(1).join(' ');
      if (!q)
        return otros.length ? 'Jugadores: ' + otros.map(o => o.nombre).join(', ') + '.' : 'No hay nadie en tu sala.';
      const nom = buscar(
        otros.map(o => o.nombre),
        q
      );
      if (!nom) throw new Error(`No hay ningún jugador «${q}» en tu sala.`);
      // (aunque esté lejos: se le pregunta al servidor dónde está)
      const o = otros.find(o => o.nombre === nom);
      return redDonde(o).then(([x, y, z]) => (irA(x + 0.4, y, z + 0.4), 'Junto a ' + o.nombre + '.'));
    }
    if (args.length >= 2 && !isNaN(+args[0]) && !isNaN(+args[1])) {
      const x = +args[0],
        z = +args[1],
        y = groundAt(x, z, GY + 30);
      irA(x, y ?? GY + 2, z);
      return `Ahora en ${x.toFixed(1)}, ${z.toFixed(1)}` + (y === null ? ' (no hay suelo: cayendo…).' : '.');
    }
    throw new Error('Uso: ' + TP_USO);
  },
  prev =>
    !prev.length
      ? ['world', 'player']
      : prev.length === 1 && sinTilde(prev[0]) === 'world'
        ? tpMundos()
        : prev.length === 1 && sinTilde(prev[0]) === 'player'
          ? redOtros().map(o => o.nombre)
          : []
);
// /prototypes: los moldes de las entidades (game/mundo/prototipos.js)
cmd(
  ['prototypes', 'protos'],
  '/prototypes [build]',
  'los prototipos (moldes de las entidades) por categoría; «build» los hace todos ya',
  ([a]) => {
    const todos = Object.values(PROTOS);
    if (a && sinTilde(a) === 'build') for (const p of todos) protoDatos(p.nombre);
    return PROTO_CATS.filter(c => todos.some(p => p.cat === c))
      .map(
        c =>
          `${c[0].toUpperCase() + c.slice(1)}: ` +
          todos
            .filter(p => p.cat === c)
            .map(p => (p.datos ? `${p.nombre} (${p.n} splats, ${p.ms.toFixed(0)} ms)` : p.nombre))
            .join(' · ')
      )
      .join('\n');
  },
  () => ['build']
);
// /entity: crear, borrar y ver entidades (game/mundo/entidades.js)
const ENT_SUB = ['list', 'spawn', 'delete', 'near', 'rotate', 'scale', 'layer', 'copy', 'paste', 'reset'];
cmd(
  ['entity', 'ent'],
  '/entity [list | spawn <proto> [escala] [giro°] | delete [id] | near | rotate <grados> | scale <x> | layer <n> | copy | paste | reset]',
  'entidades: copias de los prototipos colocadas en el mundo (sin id, la más cercana)',
  ([a = 'list', b, c, d]) => {
    const sub = buscar(ENT_SUB, a);
    if (!sub) throw new Error('Mira /help entity: ' + ENT_SUB.join(', ') + '.');
    const cerca = () => {
      const e = entCerca(hero.x, hero.z, 6);
      if (!e) throw new Error('No hay ninguna entidad a menos de 6 m.');
      return e;
    };
    const num = v => +String(v).replace(',', '.');
    const info = e =>
      `${e.id}: ${e.proto} en ${e.pos.map(v => v.toFixed(1)).join(', ')} · giro ${Math.round((e.giro * 180) / Math.PI)}° · escala ${e.escala}`;
    if (sub === 'list') {
      const por = {};
      for (const e of ENTS.values()) por[e.proto] = (por[e.proto] || 0) + 1;
      const usados = entSplats();
      return (
        `${ENTS.size} entidades · ${usados} splats (quedan ${espacioLibre()} libres en el espacio)` +
        (ENTS.size
          ? '\n' +
            Object.entries(por)
              .map(([p, n]) => `${p} ×${n}`)
              .join(' · ')
          : '')
      );
    }
    if (sub === 'spawn') {
      const nombre = b && buscar(Object.keys(PROTOS), b);
      if (!nombre) throw new Error('¿Qué prototipo? ' + Object.keys(PROTOS).join(', '));
      const f = [Math.sin(hero.face), Math.cos(hero.face)],
        e = entCrear({
          proto: nombre,
          pos: [hero.x + f[0] * 2, groundAt(hero.x + f[0] * 2, hero.z + f[1] * 2), hero.z + f[1] * 2],
          escala: c ? num(c) : 1,
          giro: d ? (num(d) * Math.PI) / 180 : Math.random() * TAU
        });
      entRedMarcar(e.id);
      return 'Creada ' + info(e);
    }
    if (sub === 'delete') {
      const e = b ? ENTS.get(b) : cerca();
      if (!e) throw new Error(`No hay ninguna entidad «${b}».`);
      entBorrar(e.id);
      entRedMarcar(e.id);
      return 'Borrada ' + e.id + '.';
    }
    if (sub === 'near') return info(cerca());
    // las de este mapa: se guardan solas; copiar/pegar las pasa de un sitio a otro; reiniciar vuelve a las de fábrica
    const aqui = mapaEn(hero.x, hero.z);
    if (sub === 'copy') {
      const txt = JSON.stringify(entDatos(aqui));
      navigator.clipboard.writeText(txt).then(
        () => chatLinea('Entidades copiadas al portapapeles.', 'sis'),
        () => depVentana(txt)
      );
      return '';
    }
    if (sub === 'paste') {
      navigator.clipboard.readText().then(
        txt => {
          try {
            const f = entCargar(aqui, JSON.parse(txt));
            entGuardarLuego(aqui);
            chatLinea(
              `Entidades pegadas en ${MAPAS[aqui].nombre}` + (f ? ` (${f} no cabían o no existen).` : '.'),
              'sis'
            );
          } catch (err) {
            chatLinea(err.message, 'error');
          }
        },
        () => chatLinea('No se pudo leer el portapapeles.', 'error')
      );
      return '';
    }
    if (sub === 'reset') {
      entReiniciar(aqui, MAPAS[aqui].entidades ? MAPAS[aqui].entidades() : []);
      return `Entidades de ${MAPAS[aqui].nombre} como de fábrica.`;
    }
    const e = cerca();
    if (sub === 'rotate') entCambiar(e.id, { giro: e.giro + (num(b || 45) * Math.PI) / 180 });
    else if (sub === 'layer') {
      const n = Math.round(num(b ?? 0));
      if (!(n >= 0 && n <= 15)) throw new Error('Las capas van de 0 a 15 (mira /appearance).');
      entCambiar(e.id, { capa: n });
      entRedMarcar(e.id);
      return `${e.id} en la capa ${n} (${CAPAS[n].nombre}).`;
    } else entCambiar(e.id, { escala: Math.max(0.1, Math.min(5, num(b || 1))) });
    entRedMarcar(e.id);
    return info(e);
  },
  prev =>
    !prev.length
      ? ENT_SUB
      : sinTilde(prev[0]) === 'spawn' && prev.length === 1
        ? Object.keys(PROTOS)
        : sinTilde(prev[0]) === 'delete'
          ? [...ENTS.keys()]
          : []
);
// /mob: crear, quitar y mirar mobs (game/mundo/mobs.js). Los colores y tamaños son los del slime (en el comando, en
// inglés: MOB_COLOR y MOB_TAM los pasan a los del juego)
const MOB_COLOR = { green: 'verde', blue: 'azul', pink: 'rosa', amber: 'ambar' },
  MOB_TAM = { l: 'g', m: 'm', s: 'p' };
cmd(
  ['mob', 'mobs', 'slime'],
  '/mob [slime [color] [l|m|s] [cuántos] | custodio | clear | health]',
  'mobs: los crea delante de ti (color: green, blue, pink, amber; tamaño: l, m, s; un número: cuántos, hasta 40), los quita o dice su vida',
  ([a, ...mas]) => {
    const s = sinTilde(a || '');
    if (!a)
      return MOBS.size
        ? `${MOBS.size} mobs. /mob slime [color] [l|m|s] para crear, /mob clear para quitarlos.`
        : 'No hay mobs. /mob slime [color] [l|m|s] para crear uno.';
    if (s === 'clear') {
      const n = MOBS.size;
      for (const m of MOBS.values()) if (m.red) mobsRedBorrar(m); // (los del servidor, también allí)
      mobBorrarTodos();
      return `Quitados ${n} mobs.`;
    }
    if (s === 'health')
      return MOBS.size
        ? [...MOBS.values()]
            .map(m => `${m.id}${m.color ? ` (${m.color} ${m.tam})` : ''}: ${m.vida}/${m.vidaMax}`)
            .join('\n')
        : 'No hay mobs.';
    const tipo = MOB_TIPOS[s] ? s : 'slime';
    // «/mob blue s 5» también vale (sin decir «slime»), y en cualquier orden
    const resto = tipo === s ? mas : [a, ...mas];
    let color,
      tam,
      cuantos = 1;
    for (const x of resto.filter(Boolean).map(sinTilde))
      if (/^\d+$/.test(x)) cuantos = +x;
      else if (MOB_COLOR[x]) color = MOB_COLOR[x];
      else if (MOB_TAM[x]) tam = MOB_TAM[x];
      else
        throw new Error(
          `«${x}» no es un color (${Object.keys(MOB_COLOR).join(', ')}), un tamaño (l, m, s) ni un número.`
        );
    if (cuantos < 1 || cuantos > 40) throw new Error('Cuántos: de 1 a 40.');
    // en corro delante de ti: el primero en el centro y los demás en anillos alrededor
    const f = [Math.sin(hero.face), Math.cos(hero.face)],
      cx = hero.x + f[0] * (2.5 + Math.min(3, Math.sqrt(cuantos) * 0.4)),
      cz = hero.z + f[1] * (2.5 + Math.min(3, Math.sqrt(cuantos) * 0.4)),
      hechos = [];
    try {
      for (let k = 0; k < cuantos; k++) {
        const r = k ? 0.8 * Math.sqrt(k) : 0,
          ang = k * 2.39996,
          x = cx + Math.cos(ang) * r,
          z = cz + Math.sin(ang) * r,
          y = groundAt(x, z, hero.y + 1) ?? hero.y,
          m = mobCrear(tipo, [x, y + 0.6 + Math.random() * 0.5, z], { color, tam, giro: hero.face + Math.PI });
        if (tipo === 'slime') m.est = 'aire';
        hechos.push(m);
      }
    } catch (e) {
      if (!hechos.length) throw e;
      return `Solo caben ${hechos.length} (no queda espacio para más entidades).`;
    }
    const m = hechos[0];
    return cuantos === 1
      ? `${m.id}${m.color ? ` (${m.color} ${m.tam})` : ''} · vida ${m.vida}.`
      : `${cuantos} ${tipo}s${color ? ' ' + color : ' de colores'}${tam ? ' (' + tam + ')' : ''}.`;
  },
  prev =>
    !prev.length
      ? ['slime', 'custodio', 'clear', 'health', ...Object.keys(MOB_COLOR)]
      : [...Object.keys(MOB_COLOR), 'l', 'm', 's', '5', '10']
);
// /appearance: los ajustes de aspecto de cada capa (game/visual/capas.js)
cmd(
  ['appearance'],
  '/appearance [n] [tint #rrggbb [cuánto]] [brightness x] [opacity x] [pulse x] [name …] [reset]',
  'las capas de las entidades: sin nada, la lista; con un número, cambia sus ajustes',
  args => {
    const f = c =>
      `${c.nombre}` +
      (c.cuanto
        ? ` · tinte #${c.tinte
            .map(v =>
              Math.round(v * 255)
                .toString(16)
                .padStart(2, '0')
            )
            .join('')} ${c.cuanto}`
        : '') +
      (c.brillo !== 1 ? ` · brillo ${c.brillo}` : '') +
      (c.opacidad !== 1 ? ` · opacidad ${c.opacidad}` : '') +
      (c.pulso ? ` · pulso ${c.pulso}` : '');
    if (!args.length) return CAPAS.map((c, n) => `${n}: ${f(c)}`).join('\n');
    const n = +args[0],
      cambio = {};
    for (let k = 1; k < args.length; k++) {
      const a = sinTilde(args[k]),
        v = +String(args[k + 1]).replace(',', '.'),
        ajuste = { brightness: 'brillo', opacity: 'opacidad', pulse: 'pulso' }[a];
      if (a === 'reset') Object.assign(cambio, { ...CAPA_NORMAL, nombre: CAPAS[n]?.nombre });
      else if (a === 'tint') {
        const h = /^#?([0-9a-f]{6})$/i.exec(args[++k] || '');
        if (!h) throw new Error('El tinte va como #rrggbb.');
        const x = parseInt(h[1], 16);
        cambio.tinte = [(x >> 16) / 255, ((x >> 8) & 255) / 255, (x & 255) / 255];
        const q = +String(args[k + 1]).replace(',', '.');
        cambio.cuanto = isFinite(q) && args[k + 1] !== undefined ? (k++, q) : 0.5;
      } else if (a === 'name') {
        cambio.nombre = args.slice(k + 1).join(' ');
        break;
      } else if (ajuste && isFinite(v)) {
        cambio[ajuste] = v;
        k++;
      } else throw new Error(`No entiendo «${args[k]}».`);
    }
    return `${n}: ${f(capaPoner(n, cambio))}`;
  },
  prev => (prev.length ? ['tint', 'brightness', 'opacity', 'pulse', 'name', 'reset'] : CAPAS.map((c, n) => String(n)))
);
cmd(
  ['instance', 'inst'],
  '/instance [create <tipo> [semilla] | leave | list | status | types | players <+n|-n> | info | same [tipo] [semilla]]',
  'salas temporales: se generan al entrar y se borran al quedar vacías (mundo/instancias.js). «players» mete o saca ' +
    'jugadores de mentira en la tuya (o la última), «info» es lo que se repartiría con el online y «same» comprueba ' +
    'que la misma semilla da lo mismo en dos huecos',
  ([a, b, c]) => {
    if (a === 'create') {
      const I = instCrear(b || 'prueba', c ? +c : undefined);
      instEntrar(I);
      return `Entrando en «${MAPAS[I.id].nombre}» (${I.id}, semilla ${I.semilla}).`;
    }
    if (a === 'leave') return instSalir() ? 'Saliendo…' : 'No estás en ninguna instancia.';
    if (a === 'types') return 'Tipos: ' + Object.keys(INST_TIPOS).join(', ');
    if (a === 'status') return JSON.stringify(instEstado());
    const I = instAqui() || [...INST.lista.values()].pop();
    if (a === 'players' || a === 'info') {
      if (!I) return 'No hay ninguna instancia.';
      if (a === 'info') return JSON.stringify(instFicha(I));
      if (!Number.isFinite(+b) || !+b) return 'Uso: /instance players <+n|-n>';
      instGente(I, Math.round(+b));
      return INST.lista.has(I.id)
        ? `Dentro de ${I.id}: ${[...I.dentro].join(', ')}.`
        : `${I.id} se ha quedado vacía: borrada.`;
    }
    if (a === 'same') {
      const tipo = b || 'canones',
        sem = c ? +c : instSemilla(),
        A = instCrear(tipo, sem),
        B = instCrear(tipo, sem),
        t0 = performance.now(),
        [ha, hb] = [instHuella(A), instHuella(B)],
        ms = Math.round(performance.now() - t0);
      instOlvidar(A.id);
      instOlvidar(B.id);
      return `${tipo} ${sem}, huecos ${A.hueco} y ${B.hueco}: ${ha.huella} / ${hb.huella} (${ha.n} números, ${ms} ms) → ${ha.huella === hb.huella ? 'iguales' : 'DISTINTAS'}`;
    }
    const L = [...INST.lista.values()].map(
      I =>
        `${I.id}: ${I.tipo}, semilla ${I.semilla}, hueco ${I.hueco}, dentro ${I.dentro.size}${I.id === ZONA.actual ? ' (aquí)' : ''}`
    );
    return L.length ? L.join('\n') : 'No hay ninguna instancia. /instance create <tipo> [semilla]';
  },
  prev =>
    !prev.length
      ? ['create', 'leave', 'list', 'status', 'types', 'players', 'info', 'same']
      : ['create', 'same'].includes(sinTilde(prev[0])) && prev.length === 1
        ? Object.keys(INST_TIPOS)
        : []
);
cmd(['keys', 'key'], '/keys [n]', 'cuántas llaves tienes; con un número, te da (o quita) esas', ([n]) => {
  if (n !== undefined) {
    if (!Number.isFinite(+n)) return 'Uso: /keys [n]';
    llavesCambiar(Math.round(+n));
  }
  return `Tienes ${LLAVES.n} llave${LLAVES.n === 1 ? '' : 's'}.`;
});
cmd(['map'], '/map [unload]', 'en qué mapa estás y qué hay cargado; «unload» vacía el de prueba', ([a]) => {
  if (a && sinTilde(a) === 'unload') {
    if (mapaEn(hero.x, hero.z) === 'prueba') irAMapa('isla');
    if (PRUEBA.hecho) quitarPrueba();
    return 'Mapa de prueba quitado: su espacio queda libre.';
  }
  const aqui = mapaEn(hero.x, hero.z);
  return (
    `Estás en ${MAPAS[aqui].nombre}.
` +
    `Espacio libre: ${espacioLibre()} de ${ESPACIO.n} splats.
` +
    (PRUEBA.hecho
      ? `Mapa de prueba: ${PRUEBA.n} splats, ${PRUEBA.trozos.length} trozos de ${TROZO}×${TROZO}, generado en ${PRUEBA.ms.toFixed(0)} ms.`
      : 'Mapa de prueba: sin cargar (/tp world prueba).')
  );
});
cmd(['pos', 'where'], '/pos', 'tus coordenadas', () => {
  const near = landmarks()
    .slice(1)
    .filter(L => mapaEn(L.p[0], L.p[2]) === mapaEn(hero.x, hero.z))
    .map(L => [L, Math.hypot(L.p[0] - hero.x, L.p[2] - hero.z)])
    .sort((a, b) => a[1] - b[1])[0];
  return (
    `x ${hero.x.toFixed(2)} · y ${hero.y.toFixed(2)} · z ${hero.z.toFixed(2)}` +
    (near ? ` · cerca de ${near[0].n}` : '')
  );
});
cmd(
  ['time'],
  '/time [0–24|hh:mm|pause|resume]',
  'la hora del día, o cambiarla / congelarla',
  ([a]) => {
    if (!a) return 'Son las ' + horaTexto() + (WX.stopDay ? ', con la hora parada.' : '.');
    if (/^(pause|stop|resume)$/.test(sinTilde(a))) {
      WX.stopDay = sinTilde(a) === 'resume' ? false : !WX.stopDay;
      refreshMenu();
      return WX.stopDay ? 'Hora parada.' : 'La hora vuelve a correr.';
    }
    const m = /^(\d{1,2})(?:[:.](\d{1,2}))?$/.exec(a);
    if (!m || +m[1] > 24) throw new Error('Pon una hora de 0 a 24 (por ejemplo /time 21 o /time 6:30).');
    const h = +m[1] + (+m[2] || 0) / 60;
    WX.day = ((((h - 12) / 24 + 0.3) % 1) + 1) % 1;
    refreshMenu();
    return 'Ahora son las ' + horaTexto() + '.';
  },
  () => ['pause', 'resume', '6', '12', '19', '0']
);
cmd(['day'], '/day', 'mediodía', () => cmdDe('time').fn(['12']));
cmd(['night'], '/night', 'medianoche', () => cmdDe('time').fn(['0']));
cmd(
  ['daylength'],
  '/daylength <1|5|20>',
  'velocidad del ciclo del día',
  ([a]) => {
    const n = +a;
    if (!(n >= 0.1 && n <= 200)) return `El día va a ×${ADM.ts}. Pon /daylength 1, 5, 20…`;
    ADM.ts = n;
    WX.len = DAY_LEN / n;
    refreshMenu();
    return `El día va ahora a ×${n}.`;
  },
  () => ['1', '5', '20']
);
// los climas en el comando, en inglés → los del juego (WEATHERS)
const CLIMA_EN = {
  auto: 'auto',
  clear: 'despejado',
  cloudy: 'nublado',
  partlycloudy: 'claros',
  fog: 'niebla',
  rain: 'lluvia',
  storm: 'tormenta'
};
cmd(
  ['weather'],
  '/weather <auto|clear|rain|…>',
  'cambia el tiempo',
  ([a]) => {
    const op = Object.keys(CLIMA_EN);
    if (!a) return `Ahora: ${WX.state}${WX.lock ? ' (fijo)' : ' (va cambiando)'}. Opciones: ${op.join(', ')}.`;
    const w = buscar(op, a);
    if (!w) throw new Error('Clima: ' + op.join(', ') + '.');
    adminEl.querySelector(`[data-w="${CLIMA_EN[w]}"]`).click();
    return w === 'auto' ? 'El tiempo vuelve a cambiar solo.' : 'Clima: ' + CLIMA_EN[w] + '.';
  },
  () => Object.keys(CLIMA_EN)
);
cmd(
  ['character', 'char'],
  '/character <nombre|1–8>',
  'cambia de personaje',
  args => {
    const lista = CHARS.map((c, i) => `${i + 1} ${c.name}`).join(', ');
    if (!args.length) return `Llevas a ${CH.name}. Personajes: ${lista}.`;
    const q = args.join(' ');
    let i = +q - 1;
    if (!(i >= 0 && i < CHARS.length)) {
      const c = buscar(CHARS, q, c => c.name) || buscar(CHARS, q, c => c.id);
      i = c ? CHARS.indexOf(c) : -1;
    }
    if (i < 0) throw new Error('Personajes: ' + lista + '.');
    if (i !== CHI) setChar(i);
    return 'Ahora llevas a ' + CH.name + '.';
  },
  () => CHARS.map(c => c.name)
);
let musicaAntes = 60; // el volumen de la música antes de /music off
const TECLA = { x: 'X', q: 'Q', e: 'E', lmb: 'LMB', rmb: 'RMB', shift: 'Shift' };
cmd(
  ['abilities'],
  '/abilities [tecla habilidad|reset]',
  'mira o cambia las habilidades equipadas',
  ([t, ...h]) => {
    const nom = k => (EQUIP[k] ? ABIL[EQUIP[k]].name : '—');
    if (!t) return 'Equipado: ' + SLOTS.map(s => `${s.key} ${nom(s.k)}`).join(' · ') + '.';
    if (sinTilde(t) === 'reset') {
      grimReiniciar(CH.id);
      return 'Grimorio de ' + CH.name + ' como al principio.';
    }
    const k = TECLA[sinTilde(t)];
    if (!k) throw new Error('Teclas: x, q, e, lmb, rmb, shift.');
    const ops = Object.keys(ABIL).filter(a => ABIL[a].slot === k);
    if (!h.length) return `${k}: ${nom(k)}. Opciones: ${ops.map(a => ABIL[a].name).join(', ')}.`;
    const q = h.join(' ');
    if (/^(none|clear)$/.test(sinTilde(q))) {
      EQUIP[k] = null;
      saveInv();
      return k + ' vacío.';
    }
    const a = buscar(ops, q, a => ABIL[a].name) || buscar(ops, q);
    if (!a) throw new Error(`Para ${k}: ${ops.map(a => ABIL[a].name).join(', ')}.`);
    EQUIP[k] = a;
    saveInv();
    return `${k}: ${ABIL[a].name}.`;
  },
  prev => {
    if (!prev.length) return ['reset', ...Object.keys(TECLA)];
    const k = TECLA[sinTilde(prev[0])];
    return k
      ? Object.keys(ABIL)
          .filter(a => ABIL[a].slot === k)
          .map(a => ABIL[a].name.split(' ')[0])
      : [];
  }
);
cmd(
  ['renderdistance', 'rd'],
  '/renderdistance [on|off|n] [islands n]',
  'aparecer poco a poco: encenderlo, apagarlo o su radio (y la distancia de las islitas)',
  ([a, b, c]) => {
    const estado = () =>
      (GFX.gradual === false ? 'Aparecer poco a poco: apagado (todo entero)' : `Radio de carga: ${GFX.radius} u`) +
      ` · islas: ${GFX.pop} u.`;
    if (!a) return estado();
    if (/^(on|off|si|no)$/.test(sinTilde(a))) {
      GFX.gradual = /^(on|si)$/.test(sinTilde(a));
      guardarGfx();
      return estado();
    }
    if (sinTilde(a) === 'islands') {
      const n = +b;
      if (!(n >= 6 && n <= 99)) throw new Error('Islas: de 6 a 99.');
      GFX.pop = n;
    } else {
      const n = +a;
      if (!(n >= 4 && n <= 99)) throw new Error('Radio: de 4 a 99 (99 = todo el mapa).');
      GFX.radius = n;
      GFX.gradual = true;
      if (sinTilde(b || '') === 'islands' && +c >= 6) GFX.pop = Math.min(99, +c);
    }
    guardarGfx();
    return estado();
  },
  () => ['on', 'off', '14', '20', '99', 'islands']
);
cmd(
  ['music'],
  '/music [next|nombre|off|on]',
  'la música',
  args => {
    const q = args.join(' ');
    if (!q) return `Suena «${SONGS[MUS.idx].name}». Canciones: ${SONGS.map(s => s.name).join(', ')}.`;
    if (sinTilde(q) === 'next') {
      document.getElementById('aMusNext').click();
      return 'Siguiente: «' + SONGS[MUS.idx].name + '».';
    }
    if (/^(off|on)$/.test(sinTilde(q))) {
      const on = sinTilde(q) === 'on';
      if (!on && +volMu.value > 0) musicaAntes = +volMu.value;
      volMu.value = on ? Math.max(30, musicaAntes) : 0;
      volMu.oninput();
      return on ? 'Música encendida.' : 'Música apagada.';
    }
    const s = buscar(SONGS, q, s => s.name);
    if (!s) throw new Error('Canciones: ' + SONGS.map(s => s.name).join(', ') + '.');
    MUS.idx = MUS.pending = SONGS.indexOf(s);
    saveMus();
    refreshMenu();
    return 'Suena «' + s.name + '».';
  },
  () => ['next', 'off', 'on', ...SONGS.map(s => s.name.split(' ')[0])]
);
cmd(
  ['volume', 'vol'],
  '/volume [0–100] | /volume music 0–100',
  'volumen general o de la música',
  ([a, b]) => {
    if (!a) return `General ${Math.round(volM.value)} % · música ${Math.round(volMu.value)} %.`;
    const mus = sinTilde(a).startsWith('mus'),
      n = +(mus ? b : a);
    if (!(n >= 0 && n <= 100)) throw new Error('Un número de 0 a 100.');
    (mus ? volMu : volM).value = n;
    volM.oninput();
    return (mus ? 'Música' : 'Volumen general') + ' al ' + n + ' %.';
  },
  () => ['music', '50', '100']
);
cmd(
  ['voice'],
  '/voice [on|off|pitch 0.5–2]',
  'la voz del personaje al hablar',
  ([a, b]) => {
    if (!a) return `Voz ${VOZ.on ? 'activada' : 'desactivada'}, tono ×${VOZ.tono}.`;
    if (sinTilde(a) === 'pitch') {
      const n = +b;
      if (!(n >= 0.5 && n <= 2)) throw new Error('Tono de 0.5 (grave) a 2 (agudo).');
      VOZ.tono = n;
    } else VOZ.on = sinTilde(a) === 'on';
    vozGuardar();
    return `Voz ${VOZ.on ? 'activada' : 'desactivada'}, tono ×${VOZ.tono}.`;
  },
  () => ['on', 'off', 'pitch']
);
cmd(['pitch'], '/pitch <0.5–2>', 'tono de la voz (atajo de /voice pitch)', ([n]) => cmdDe('voice').fn(['pitch', n]));
cmd(['say'], '/say <texto>', 'tu personaje lo dice (sin salir en el chat como mensaje)', args => {
  if (!args.length) throw new Error('¿Qué digo?');
  chatDecir(args.join(' '));
});
cmd(['sleep'], '/sleep', 'a la cama del rincón del descanso', () => {
  if (Math.hypot(hero.x - CAMA[0], hero.z - CAMA[1]) > 2.5) {
    irA(CAMA[0] + 0.2, GY, CAMA[1] + 0.9);
    hero.ground = true;
    hero.y = GY;
  }
  setTimeout(dormEmpezar, 120);
  return 'A dormir…';
});
cmd(['respawn', 'spawn'], '/respawn', 'vuelve al punto de inicio', () => {
  respawn();
  return 'De vuelta al inicio.';
});
cmd(
  ['style'],
  '/style [new|old] | /style set <outline|rim|light> <0–1> | gap <metros> | bands <2–6> | dither on|off',
  'estilo de dibujo: el nuevo (una sola pasada, contorno y brillos del filtro final) o el de siempre',
  ([a, b, c]) => {
    const N = ESTILO.nuevo;
    if (a === 'new' || a === 'old') N.on = a === 'new';
    else if (a === 'set' && b === 'dither') {
      if (c !== 'on' && c !== 'off') throw new Error('/style set dither on|off');
      N.trama = c === 'on';
    } else if (a === 'set') {
      const k = { outline: 'contorno', rim: 'brillos', gap: 'salto', light: 'luz', bands: 'bandas' }[b],
        v = +c;
      if (!k || !(v >= 0 && v <= (k === 'salto' ? 5 : k === 'bandas' ? 6 : 1) && (k !== 'bandas' || v >= 2)))
        throw new Error('/style set outline|rim|light <0–1> | gap <0–5> | bands <2–6>');
      N[k] = v;
    } else if (a) throw new Error('/style new | old | set …');
    estiloGuardar();
    return `Estilo: ${N.on ? 'nuevo' : 'el de siempre'} · contorno ${N.contorno} · brillos ${N.brillos} · salto ${N.salto} m · luz ${N.luz} · bandas ${N.bandas} · tramado ${N.trama ? 'sí' : 'no'}`;
  },
  () => ['new', 'old', 'set']
);
cmd(['clear', 'cls'], '/clear', 'limpia el chat', () => {
  chatLog.textContent = '';
});
cmd(
  ['clones'],
  '/clones [cuántos | clear] [personaje]',
  'títeres que andan, saltan y planean solos a tu alrededor, con su nombre encima (los futuros jugadores del online), hasta 30',
  ([a, b]) => {
    if (!a)
      return `${CLONES.size} clones (${TITERES.size} títeres). /clones 15 para poner 15, /clones clear para quitarlos.`;
    const s = sinTilde(a);
    if (s === 'clear' || s === '0') {
      const n = CLONES.size;
      clonesPoner(0);
      return `Quitados ${n} clones.`;
    }
    if (!/^\d+$/.test(s) || +s > 30) throw new Error('Cuántos: de 0 a 30.');
    let pj = null;
    if (b) {
      const c = buscar(CHARS, b, c => c.name) || buscar(CHARS, b, c => c.id);
      if (!c) throw new Error(`Personajes: ${CHARS.map(c => c.name).join(', ')}.`);
      pj = CHARS.indexOf(c);
    }
    clonesPoner(+s, pj);
    return `${CLONES.size} clones a tu alrededor.`;
  },
  () => ['5', '10', '15', 'clear']
);
