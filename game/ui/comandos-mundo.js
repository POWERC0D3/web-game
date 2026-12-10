/* ---- /mundo: crear, abrir, guardar y cambiar el generador de los mundos (mundo/mundos.js) ---- */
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
  ['mundo', 'mundos'],
  '/mundo [nuevo|ir|guardar|gen|recetas]',
  'los mundos grandes: crear (nuevo <nombre> [lado] [receta] [param=valor]), ir, guardar y cambiar el generador',
  args => {
    const [a = '', ...rest] = args,
      op = sinTilde(a);
    if (!op) {
      const L = Object.values(MUNDOS);
      if (!L.length) return 'No hay mundos. Crea uno: /mundo nuevo <nombre> [lado] [receta].';
      const W = mundoAqui();
      return (W ? `Estás en el mundo «${W.meta.nombre}».\n` : '') + L.map(mundoLinea).join('\n');
    }
    if (op === 'recetas')
      return (
        'Recetas: ' +
        Object.keys(GEN_RECETAS).join(', ') +
        '.\nParámetros: ' +
        Object.entries(GEN_PARAMS)
          .map(([k, v]) => `${k} (${v})`)
          .join(', ') +
        `.\nLados: ${MUNDO_LADOS.join(', ')} m.`
      );
    if (op === 'nuevo') {
      const { params, resto } = mundoArgs(rest),
        [nombre, ...otros] = resto;
      if (!nombre) throw new Error('Pon un nombre: /mundo nuevo <nombre> [lado] [receta] [param=valor…]');
      const lado = +otros.find(x => /^\d+$/.test(x)) || 320,
        receta = otros.find(x => GEN_RECETAS[sinTilde(x)]) || 'colinas';
      const W = mundoNuevo(sinTilde(nombre), { lado, receta: sinTilde(receta), ...params });
      if (TER_RESERVA.n < TER_ANILLO.celdas * BANCO_POR_CELDA) {
        // (hay que recargar para reservar su espacio: antes se guarda, para que siga ahí)
        mundoGuardar(W).then(
          () => {
            try {
              irAMapa(W.meta.nombre);
            } catch (err) {
              chatLinea(err.message, 'sis');
            }
          },
          err => chatLinea(err.message, 'error')
        );
        return `Mundo «${W.meta.nombre}» creado (${W.meta.lado} m, ${receta}). Se guarda y el juego se recarga para reservar su espacio.`;
      }
      zonaIr(W.meta.nombre);
      return `Mundo «${W.meta.nombre}» creado (${W.meta.lado} m, ${receta}) y abierto. Se guarda con /mundo guardar (o con «guardar mundo» en el editor, T).`;
    }
    if (op === 'ir') {
      const W = MUNDOS[sinTilde(rest[0] || '')];
      if (!W) throw new Error(`¿Qué mundo? Hay: ${Object.keys(MUNDOS).join(', ') || 'ninguno'}.`);
      zonaIr(W.meta.nombre);
      return `Vas al mundo «${W.meta.nombre}».`;
    }
    if (op === 'guardar') {
      const W = rest[0] ? MUNDOS[sinTilde(rest[0])] : mundoAqui();
      if (!W) throw new Error('No estás en ningún mundo (o di cuál: /mundo guardar <nombre>).');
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
          .join(' ')}. Cambia con /mundo gen param=valor (lo editado a mano se queda).`;
      mundoGenerador(W, params);
      return `Generador cambiado: ${Object.entries(params)
        .map(([k, v]) => `${k}=${v}`)
        .join(' ')}. Lo no editado sale de nuevo.`;
    }
    throw new Error(`No entiendo «${a}». Usa /mundo, /mundo nuevo, ir, guardar, gen o recetas.`);
  },
  prev =>
    !prev.length
      ? ['nuevo', 'ir', 'guardar', 'gen', 'recetas']
      : sinTilde(prev[0]) === 'ir' || sinTilde(prev[0]) === 'guardar'
        ? Object.keys(MUNDOS)
        : sinTilde(prev[0]) === 'nuevo' && prev.length > 1
          ? [...MUNDO_LADOS.map(String), ...Object.keys(GEN_RECETAS)]
          : sinTilde(prev[0]) === 'gen'
            ? Object.keys(GEN_PARAMS).map(k => k + '=')
            : []
);

/* ---- /isla: los trozos de tu isla (mundo/isla-propia.js) ---- */
cmd(
  ['isla'],
  '/isla [abrir|cerrar <trozo|todo>] [nueva]',
  'los trozos de tu isla: cuáles están desbloqueados; abrir o cerrar uno (o todos); «nueva»: como al empezar, solo la principal',
  ([a = '', ...rest]) => {
    const op = sinTilde(a),
      islitas = TROZOS.filter(t => t.islita >= 0),
      lista = () =>
        TROZOS.map(t => `${t.nombre}: ${t.islita < 0 || islitaAbierta(t.islita) ? 'desbloqueado' : 'bloqueado'}`).join(
          '\n'
        );
    if (!op) return 'Tu isla:\n' + lista();
    if (op === 'nueva') {
      trozosCambiar(
        islitas.map(t => t.id),
        false
      );
      return 'Tu isla como al empezar: solo la principal. /isla abrir todo para volver a tenerlo todo.';
    }
    if (op !== 'abrir' && op !== 'cerrar')
      throw new Error('Usa /isla, /isla abrir <trozo|todo>, /isla cerrar <trozo|todo> o /isla nueva.');
    const q = sinTilde(rest.join(' '));
    if (!q) throw new Error(`¿Qué trozo? Hay: ${islitas.map(t => t.id).join(', ')} (o todo).`);
    const ids =
      q === 'todo' || q === 'todos'
        ? islitas.map(t => t.id)
        : islitas.filter(t => t.id === q || sinTilde(t.nombre).includes(q)).map(t => t.id);
    if (!ids.length) throw new Error(`No hay ningún trozo «${q}». Hay: ${islitas.map(t => t.id).join(', ')}.`);
    trozosCambiar(ids, op === 'abrir');
    return (op === 'abrir' ? 'Desbloqueado: ' : 'Bloqueado: ') + ids.join(', ') + '.';
  },
  prev => (prev.length ? ['todo', ...TROZOS.filter(t => t.islita >= 0).map(t => t.id)] : ['abrir', 'cerrar', 'nueva'])
);
