/* ---- modo depuración (/debug o F8): el juego apunta siempre lo que pasa en los últimos segundos ----
   10 veces por segundo guarda una foto pequeña del estado (jugador, cámara, teclas, fps…), y también los errores de
   la consola y los comandos escritos. Al pedirlo, monta un texto con todo eso y lo copia al portapapeles, para
   pegárselo a Claude junto con la descripción del fallo. Añadir un dato: una línea en DEP_SONDAS. */
const DEP = {
  on: true,
  seg: 15, // cuántos segundos se guardan
  cada: 0.1,
  acum: 0,
  fotos: [], // [segundos reales, valores de DEP_SONDAS en el mismo orden]
  avisos: [], // errores, avisos y comandos: [segundos, tipo, texto]
  dtMax: 0, // el fotograma más lento desde la última foto (los tirones)
  nF: 0,
  sF: 0,
  grabar: 0 // /debug 10: hora (en segundos) a la que se copia solo
};
const depAhora = () => performance.now() / 1000;
const r2 = v => Math.round(v * 100) / 100;
// [nombre, qué devuelve]: lo que se apunta en cada foto. Solo sale en el texto cuando cambia
const DEP_SONDAS = [
  ['pos', () => [r2(hero.x), r2(hero.y), r2(hero.z)].join(',')],
  ['vel', () => [r2(hero.vx), r2(hero.vy), r2(hero.vz)].join(',')],
  [
    'estado',
    () =>
      [
        hero.ground ? 'suelo' : 'aire',
        hero.gliding && 'parapente',
        hero.inW && 'agua',
        hero.roll > 0 && 'rueda',
        hero.dashT > 0 && 'dash',
        hero.wallT > 0 && 'pared',
        ADM.fly && 'vuelo'
      ]
        .filter(Boolean)
        .join('+')
  ],
  ['teclas', () => [...keys].join(' ') || '-'],
  ['estamina', () => Math.round(ST.v)],
  ['hab', () => (ABX.hold ? String(ABX.hold) : '-')],
  ['isla', () => islaActual],
  ['mapa', () => mapaEn(hero.x, hero.z)],
  ['cam', () => [r2(cam.yaw), r2(cam.pitch), r2(cam.zoom), MAP.on ? 'mapa' : ''].join(',')],
  [
    'especial',
    () =>
      [
        VB.on && 'volverBase:' + (VB.fase || '-'),
        ENTRADA.fase && 'entrada:' + ENTRADA.fase,
        DORM.on && 'durmiendo',
        menuOpen && 'menu',
        TIEMPO.pausa && 'pausa'
      ]
        .filter(Boolean)
        .join(' ') || '-'
  ],
  ['clima', () => WX.state],
  ['hora', () => horaTexto().slice(0, 4) + '0'] // (de 10 en 10 minutos de juego, si no cambiaría siempre)
];
// los errores y avisos de la consola, con su hora
function depAviso(tipo, txt) {
  DEP.avisos.push([depAhora(), tipo, String(txt).slice(0, 400)]);
  if (DEP.avisos.length > 60) DEP.avisos.shift();
}
for (const k of ['error', 'warn']) {
  const orig = console[k].bind(console);
  console[k] = (...a) => {
    depAviso(k === 'error' ? 'error' : 'aviso', a.map(x => (x && x.stack) || x).join(' '));
    orig(...a);
  };
}
addEventListener('error', e => depAviso('error', (e.error && e.error.stack) || e.message));
addEventListener('unhandledrejection', e => depAviso('error', (e.reason && e.reason.stack) || e.reason));

// desde el bucle, cada fotograma (dtR: el tiempo real, también en pausa)
function depPaso(dtR) {
  if (!DEP.on) return;
  DEP.dtMax = Math.max(DEP.dtMax, dtR);
  DEP.nF++;
  DEP.sF += dtR;
  DEP.acum += dtR;
  if (DEP.acum >= DEP.cada) {
    DEP.acum = 0;
    const ahora = depAhora(),
      v = DEP_SONDAS.map(([, f]) => {
        try {
          return f();
        } catch (e) {
          return '?';
        }
      });
    v.push(Math.round(DEP.nF / DEP.sF), Math.round(DEP.dtMax * 1000));
    DEP.fotos.push([ahora, v]);
    DEP.nF = DEP.sF = DEP.dtMax = 0;
    const desde = ahora - Math.max(DEP.seg, DEP.grabar ? DEP.grabarSeg : 0) - 1;
    while (DEP.fotos.length && DEP.fotos[0][0] < desde) DEP.fotos.shift();
    if (DEP.grabar && ahora >= DEP.grabar) {
      const s = DEP.grabarSeg;
      DEP.grabar = 0;
      depCopiar(s);
    }
  }
}

// el texto para pegar: la situación ahora, la línea de tiempo (solo lo que cambia) y los errores
function depTexto(seg) {
  const ahora = depAhora(),
    desde = ahora - seg,
    t = s => (s - ahora).toFixed(1).padStart(6),
    hw = (() => {
      try {
        return perfHardware();
      } catch (e) {
        return {};
      }
    })(),
    ver = Object.entries(VER)
      .map(([k, [, , est]]) => k + (est() ? '' : ':off'))
      .join(' '),
    L = [
      `DEBUG isla flotante v${VERSION_JUEGO} (${COMMIT_JUEGO}) · ${new Date().toLocaleString('es-ES')}`,
      `equipo: ${hw.browser} · ${hw.platform} · GPU ${hw.gpu} · pantalla ${hw.screen} · ventana ${hw.window} · interno ${hw.internal} · ${hw.splats} splats`,
      `personaje: ${CHARS[CHI].id} · mapa ${mapaEn(hero.x, hero.z)} · isla ${islaActual} · hora ${horaTexto()} · clima ${WX.state}`,
      `tiempo: ${TIEMPO.pausa ? 'PAUSA' : '×' + TIEMPO.escala} · radio ${GFX.radius} (efectivo ${radioCarga()}) · ${statsEl.textContent}`,
      `admin: ${JSON.stringify(ADM)} · estamina infinita ${!!ST.inf}`,
      `ver: ${ver}`,
      `gfx: ${JSON.stringify(GFX)}`,
      `hero: ${JSON.stringify(hero, (k, v) => (typeof v === 'number' ? r2(v) : v))}`,
      '',
      `--- línea de tiempo: últimos ${seg} s, cada ${DEP.cada} s; solo lo que cambia ---`
    ],
    nombres = [...DEP_SONDAS.map(([n]) => n), 'fps', 'msMax'];
  // (los fps solo salen si cambian más de un 25 % desde los últimos apuntados; el fotograma lento, si pasa de 40 ms)
  const nS = DEP_SONDAS.length;
  let antes = [],
    fpsVisto = 0;
  for (const [s, v] of DEP.fotos) {
    if (s < desde) continue;
    const cambia = v.slice(0, nS).flatMap((x, i) => (x !== antes[i] ? [`${nombres[i]}=${x}`] : []));
    if (!fpsVisto || Math.abs(v[nS] - fpsVisto) > fpsVisto * 0.25) cambia.push('fps=' + (fpsVisto = v[nS]));
    if (v[nS + 1] > 40) cambia.push(`TIRÓN=${v[nS + 1]}ms`);
    if (cambia.length) L.push(t(s) + '  ' + cambia.join(' '));
    antes = v;
  }
  const av = DEP.avisos.filter(([s]) => s >= ahora - Math.max(seg, 60));
  L.push('', `--- errores, avisos y comandos (último minuto): ${av.length || 'ninguno'} ---`);
  for (const [s, tipo, txt] of av) L.push(`${t(s)}  ${tipo}: ${txt}`);
  return L.join('\n');
}
async function depCopiar(seg = DEP.seg) {
  if (!DEP.on && !DEP.fotos.length) return chatLinea('El modo debug está apagado (/debug on).', 'error');
  const txt = depTexto(seg);
  try {
    await navigator.clipboard.writeText(txt);
    chatLinea(`Debug copiado (${seg} s): pégaselo a Claude con lo que ha pasado.`, 'sis');
  } catch (e) {
    depVentana(txt); // sin portapapeles: el texto a la vista, ya seleccionado, para copiarlo a mano
  }
}
function depVentana(txt) {
  const a = document.createElement('textarea');
  a.id = 'depTexto';
  a.value = txt;
  a.readOnly = true;
  document.body.appendChild(a);
  a.focus();
  a.select();
  const fuera = () => a.remove();
  a.addEventListener('blur', fuera);
  a.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape') fuera();
  });
  chatLinea('No se pudo copiar solo: copia el texto (Ctrl+C) y pulsa Esc.', 'error');
}
addEventListener('keydown', e => {
  if (e.key !== 'F8') return;
  e.preventDefault();
  depCopiar();
});
cmd(
  ['debug', 'depurar', 'bug'],
  '/debug [segundos|on|off]',
  `copia lo que ha pasado en los últimos ${DEP.seg} s (también F8); con un número, graba los próximos segundos`,
  ([a]) => {
    if (a === undefined) {
      depCopiar();
      return '';
    }
    const q = onOff(a);
    if (q !== null) {
      DEP.on = q;
      if (!q) DEP.fotos.length = 0;
      return 'Modo debug ' + si(q) + (q ? '.' : ' (no se apunta nada).');
    }
    const s = +String(a).replace(',', '.');
    if (!(s >= 1 && s <= 60)) throw new Error('Pon de 1 a 60 segundos, u on/off.');
    DEP.on = true;
    DEP.grabarSeg = s;
    DEP.grabar = depAhora() + s;
    return `Grabando ${s} s… haz que pase el fallo. Al acabar se copia solo.`;
  },
  () => ['on', 'off', '5', '10', '30']
);
