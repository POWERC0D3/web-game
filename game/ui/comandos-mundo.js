/* ---- /world: crear, abrir, guardar y cambiar el generador de los mundos (mundo/mundos.js) ---- */
// «clave=valor» de una lista de palabras (lo demás, aparte)
function mundoArgs(args) {
  const params = {},
    resto = [];
  for (const a of args) {
    const m = /^([a-z]+)=(-?[\d.]+)$/i.exec(a);
    if (m) params[m[1].toLowerCase()] = +m[2];
    else resto.push(a);
  }
  return { params, resto };
}
const mundoAqui = () => mundoEn(hero.x, hero.z);
const mundoLinea = W => {
  const i = mundoInfo(W);
  return (
    `${W.meta.nombre}: ${W.meta.lado} m, ${i.editadas} celdas editadas` +
    (i.sinGuardar ? `, ${i.sinGuardar} cosas sin guardar` : '') +
    (W.meta.nuevo ? ' (nuevo: aún sin archivo)' : '') +
    (W.T ? ' · abierto' : '')
  );
};
cmd(
  ['world', 'worlds'],
  '/world [new|go|save|gen|recipes]',
  'los mundos grandes: crear (new <nombre> [lado] [receta] [param=valor]), ir, guardar y cambiar el generador',
  args => {
    const [a = '', ...rest] = args,
      op = sinTilde(a);
    if (!op) {
      const L = Object.values(MUNDOS);
      if (!L.length) return 'No hay mundos. Crea uno: /world new <nombre> [lado] [receta].';
      const W = mundoAqui();
      return (W ? `Estás en el mundo «${W.meta.nombre}».\n` : '') + L.map(mundoLinea).join('\n');
    }
    if (op === 'recipes')
      return (
        'Recetas: ' +
        Object.keys(GEN_RECETAS).join(', ') +
        '.\nParámetros: ' +
        Object.entries(GEN_PARAMS)
          .map(([k, v]) => `${k} (${v})`)
          .join(', ') +
        `.\nLados: ${MUNDO_LADOS.join(', ')} m.`
      );
    if (op === 'new') {
      const { params, resto } = mundoArgs(rest),
        [nombre, ...otros] = resto;
      if (!nombre) throw new Error('Pon un nombre: /world new <nombre> [lado] [receta] [param=valor…]');
      const lado = +otros.find(x => /^\d+$/.test(x)) || 320,
        receta = otros.find(x => GEN_RECETAS[sinTilde(x)]) || 'colinas';
      const W = mundoNuevo(sinTilde(nombre), { lado, receta: sinTilde(receta), ...params });
      zonaIr(W.meta.nombre);
      return `Mundo «${W.meta.nombre}» creado (${W.meta.lado} m, ${receta}) y abierto. Se guarda con /world save (o con «guardar mundo» en el editor, T).`;
    }
    if (op === 'go') {
      const W = MUNDOS[sinTilde(rest[0] || '')];
      if (!W) throw new Error(`¿Qué mundo? Hay: ${Object.keys(MUNDOS).join(', ') || 'ninguno'}.`);
      zonaIr(W.meta.nombre);
      return `Vas al mundo «${W.meta.nombre}».`;
    }
    if (op === 'save') {
      const W = rest[0] ? MUNDOS[sinTilde(rest[0])] : mundoAqui();
      if (!W) throw new Error('No estás en ningún mundo (o di cuál: /world save <nombre>).');
      mundoGuardar(W).then(
        r =>
          chatLinea(
            `Mundo «${W.meta.nombre}» guardado: ${r.regiones} regiones${r.como === 'carpeta' ? ' (en la carpeta elegida)' : ''}.`,
            'sis'
          ),
        err => chatLinea(err.message, 'error')
      );
      return `Guardando «${W.meta.nombre}»…`;
    }
    if (op === 'gen') {
      const W = mundoAqui();
      if (!W) throw new Error('Ponte en un mundo para cambiar su generador.');
      const { params } = mundoArgs(rest);
      if (!Object.keys(params).length)
        return `Generador de «${W.meta.nombre}»: ${Object.entries(W.meta.gen)
          .map(([k, v]) => `${k}=${v}`)
          .join(' ')}. Cambia con /world gen param=valor (lo editado a mano se queda).`;
      mundoGenerador(W, params);
      return `Generador cambiado: ${Object.entries(params)
        .map(([k, v]) => `${k}=${v}`)
        .join(' ')}. Lo no editado sale de nuevo.`;
    }
    throw new Error(`No entiendo «${a}». Usa /world, /world new, go, save, gen o recipes.`);
  },
  prev =>
    !prev.length
      ? ['new', 'go', 'save', 'gen', 'recipes']
      : sinTilde(prev[0]) === 'go' || sinTilde(prev[0]) === 'save'
        ? Object.keys(MUNDOS)
        : sinTilde(prev[0]) === 'new' && prev.length > 1
          ? [...MUNDO_LADOS.map(String), ...Object.keys(GEN_RECETAS)]
          : sinTilde(prev[0]) === 'gen'
            ? Object.keys(GEN_PARAMS).map(k => k + '=')
            : []
);

/* ---- /island: los trozos de tu isla (mundo/isla-propia.js) ---- */
cmd(
  ['island'],
  '/island [unlock|lock <trozo|all>] [reset] [private on|off]',
  'los trozos de tu isla: cuáles están desbloqueados; abrir o cerrar uno (o todos); «reset»: como al empezar, solo la principal; «private»: cerrarla a visitas del online',
  ([a = '', ...rest]) => {
    const op = sinTilde(a),
      islitas = TROZOS.filter(t => t.islita >= 0),
      lista = () =>
        TROZOS.map(t => `${t.nombre}: ${t.islita < 0 || islitaAbierta(t.islita) ? 'desbloqueado' : 'bloqueado'}`).join(
          '\n'
        );
    if (op === 'private') {
      const v = sinTilde(rest[0] || '');
      if (v !== 'on' && v !== 'off')
        return `Tu isla está ${islaPrivada() ? 'cerrada' : 'abierta'} a visitas. /island private on|off.`;
      guardadoPoner('islaPrivada', v === 'on' ? '1' : '0');
      if (RED.mapa === 'isla:' + islaMia()) redEnviar(PROTOCOLO.TXT.isla, { privada: v === 'on' });
      return v === 'on' ? 'Tu isla, cerrada a visitas.' : 'Tu isla, abierta a visitas.';
    }
    if (islaVisitando()) throw new Error('Estás de visita: esta isla no es tuya (/visit home).');
    if (!op) return 'Tu isla:\n' + lista();
    if (op === 'reset') {
      trozosCambiar(
        islitas.map(t => t.id),
        false
      );
      return 'Tu isla como al empezar: solo la principal. /island unlock all para volver a tenerlo todo.';
    }
    if (op !== 'unlock' && op !== 'lock')
      throw new Error('Usa /island, /island unlock <trozo|all>, /island lock <trozo|all> o /island reset.');
    const q = sinTilde(rest.join(' '));
    if (!q) throw new Error(`¿Qué trozo? Hay: ${islitas.map(t => t.id).join(', ')} (o all).`);
    const ids =
      q === 'all'
        ? islitas.map(t => t.id)
        : islitas.filter(t => t.id === q || sinTilde(t.nombre).includes(q)).map(t => t.id);
    if (!ids.length) throw new Error(`No hay ningún trozo «${q}». Hay: ${islitas.map(t => t.id).join(', ')}.`);
    trozosCambiar(ids, op === 'unlock');
    return (op === 'unlock' ? 'Desbloqueado: ' : 'Bloqueado: ') + ids.join(', ') + '.';
  },
  prev =>
    prev.length
      ? sinTilde(prev[0]) === 'private'
        ? ['on', 'off']
        : ['all', ...TROZOS.filter(t => t.islita >= 0).map(t => t.id)]
      : ['unlock', 'lock', 'reset', 'private']
);
