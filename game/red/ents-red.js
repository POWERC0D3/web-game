/* ---- las entidades en el online: lo que pones, mueves o borras a mano se ve en tu sala ----
   Solo el resultado, no la edición en curso: lo que hace el editor (cada paso de deshacer: edApuntar, edDeshacer) y
   /entity (spawn, delete, rotate, scale, layer) marca sus entidades (entRedMarcar); cuando llevan ENTR_QUIETA ms sin
   cambiar y no estás arrastrando, se mandan a la sala (TXT.ent: sus datos, o que se ha borrado). El servidor las guarda
   en el estado de la sala (ents) mientras dure la sala.
   Lo de los demás (cada ENTR_CADA fotogramas): cada entidad del estado se pone igual aquí. Si ya existe (una del mapa o
   de una celda del terreno), se cambia; si no, se crea aparte («red:<id>», que no se guarda); si está borrada, se quita.
   Nada de eso se guarda en tu partida: de cada una se apunta cómo era (ENTR.orig), lo que se guarda es eso
   (entRedOriginal, entRedBorradas, desde entDatos) y al salir de la sala vuelve a como era.
   El terreno esculpido y el pincel no se mandan (de momento). Los mobs van aparte (mobs-red.js). */
const ENTR_QUIETA = 300, // ms sin cambiar antes de mandarla
  ENTR_CADA = 20; // cada cuántos fotogramas se mira el estado de la sala
const ENTR = {
  sala: null,
  pend: new Map(), // id → cuándo se cambió por última vez aquí (sin mandar aún)
  enviado: new Map(), // id → cuándo se mandó (mientras no vuelve del servidor, no se toca)
  orig: new Map(), // id → cómo era antes de lo de los demás (null: no existía)
  datos: new Map(), // (lo último leído del estado: texto → datos, para no volver a leerlo)
  malas: new Set(), // las que no se han podido crear (prototipo que no existe, sin sitio)
  vez: 0
};
// (para entDatos) lo que se guarda de una entidad cambiada por otros: como era antes
const entRedOriginal = id => {
  const o = ENTR.orig.get(id);
  return o ? o.datos : undefined;
};
// (para entDatos) las de este mapa que otros han borrado: se guardan como estaban
const entRedBorradas = mapa =>
  [...ENTR.orig].filter(([id, o]) => o && o.guardar && o.mapa === mapa && !ENTS.has(id)).map(([, o]) => o.datos);
// lo que viaja de una entidad
const entRedSer = e => ({
  proto: e.proto,
  pos: e.pos.map(r3),
  giro: r3(e.giro || 0),
  giroX: r3(e.giroX || 0),
  giroZ: r3(e.giroZ || 0),
  escala: r3(e.escala ?? 1),
  eje: e.eje ? e.eje.map(r3) : null,
  capa: e.capa || 0,
  visible: e.visible !== false
});
// (desde /entity y desde entRedPaso) una entidad cambiada a mano: se manda cuando se quede quieta
function entRedMarcar(id) {
  if (!id || !mobsRedOn()) return;
  ENTR.pend.set(id, performance.now());
  ENTR.orig.delete(id); // (ahora es tuya: lo tuyo sí se guarda)
}
// (desde edApuntar y edDeshacer) las entidades de un paso del editor (no los mobs, el terreno ni el pincel)
function entRedPaso(paso) {
  if (!paso || !mobsRedOn()) return;
  if (paso.tipo === 'grupo') for (const p of paso.pasos) entRedPaso(p);
  else if (['cambiar', 'crear', 'borrar', 'cosa'].includes(paso.tipo) && !paso.mob) entRedMarcar(paso.id);
}
// ¿está la entidad como dicen estos datos?
const entRedIgual = (e, d) =>
  e.proto === d.proto &&
  e.pos.every((v, k) => Math.abs(v - d.pos[k]) < 2e-3) &&
  Math.abs((e.giro || 0) - (d.giro || 0)) < 2e-3 &&
  Math.abs((e.giroX || 0) - (d.giroX || 0)) < 2e-3 &&
  Math.abs((e.giroZ || 0) - (d.giroZ || 0)) < 2e-3 &&
  Math.abs((e.escala ?? 1) - (d.escala ?? 1)) < 2e-3 &&
  (e.capa || 0) === (d.capa || 0) &&
  (e.visible !== false) === (d.visible !== false) &&
  JSON.stringify(e.eje ? e.eje.map(r3) : null) === JSON.stringify(d.eje ?? null);
function entRedApuntar(id) {
  if (ENTR.orig.has(id)) return;
  const e = ENTS.get(id);
  ENTR.orig.set(
    id,
    e
      ? {
          datos: { id, ...entRedSer(e), mapa: e.mapa },
          mapa: e.mapa,
          guardar: e.guardar,
          cosa: !!e.cosa
        }
      : null
  );
}
// cambiar una de aquí sin que cuente como tuya (ni se guarde ni toque los datos de su celda)
function entRedPoner(id, d) {
  const e = ENTS.get(id);
  e.sinSync = true;
  try {
    entCambiar(id, { ...d, eje: d.eje ?? null });
  } finally {
    e.sinSync = false;
  }
}

// cada fotograma (desde redPaso)
function entRedPasoFotograma() {
  const sala = mobsRedOn() ? RED.sala : null;
  if (sala !== ENTR.sala) {
    entRedVolver();
    ENTR.sala = sala;
    ENTR.pend.clear();
    ENTR.enviado.clear();
    ENTR.malas.clear();
  }
  if (!sala || RED.estado !== 'conectado') return;
  const ahora = performance.now();
  // lo tuyo, al quedarse quieto
  if (!ED.arr)
    for (const [id, t] of ENTR.pend) {
      if (ahora - t < ENTR_QUIETA) continue;
      ENTR.pend.delete(id);
      const e = ENTS.get(id) ?? null;
      if (e?.mob) continue;
      const rid = id.startsWith('red:') ? id.slice(4) : id;
      redEnviar(PROTOCOLO.TXT.ent, e ? { id: rid, datos: entRedSer(e) } : { id: rid, borrar: true });
      ENTR.enviado.set(rid, ahora);
    }
  // lo de los demás
  const S = sala.state?.ents;
  if (!S || ++ENTR.vez % ENTR_CADA) return;
  for (const [id, E] of S) {
    if (ENTR.pend.has(id) || ENTR.pend.has('red:' + id) || ahora - (ENTR.enviado.get(id) ?? -1e9) < 3000) continue;
    if (ED.sel === id || ED.sel === 'red:' + id) continue;
    if (ENTS.has(id) && ENTS.has('red:' + id)) entBorrar('red:' + id, false); // (ya está la de verdad)
    const aqui = ENTS.has(id) ? id : ENTS.has('red:' + id) ? 'red:' + id : null;
    if (E.borrada) {
      if (aqui) {
        if (aqui === id) entRedApuntar(id);
        entBorrar(aqui, false);
      }
      continue;
    }
    let d = ENTR.datos.get(E.datos);
    if (!d) {
      try {
        d = JSON.parse(E.datos);
      } catch (e) {
        continue;
      }
      ENTR.datos.set(E.datos, d);
      if (ENTR.datos.size > 2000) ENTR.datos.clear();
    }
    if (aqui) {
      if (entRedIgual(ENTS.get(aqui), d)) continue;
      if (aqui === id) entRedApuntar(id);
      try {
        entRedPoner(aqui, d);
      } catch (e) {
        /* (otro prototipo sin sitio) */
      }
    } else if (!ENTR.malas.has(E.datos)) {
      // una que aquí no está: nueva, aparte (si luego sale la de verdad, con su celda, se quita esta: ver arriba)
      try {
        entCrear({ ...d, id: 'red:' + id, guardar: false });
      } catch (e) {
        ENTR.malas.add(E.datos);
      }
    }
  }
}
// al salir de la sala: todo como estaba (lo de los demás se va)
function entRedVolver() {
  for (const id of [...ENTS.keys()]) if (id.startsWith('red:')) entBorrar(id, false);
  for (const [id, o] of ENTR.orig) {
    try {
      if (!o) entBorrar(id, false);
      else if (ENTS.has(id)) entRedPoner(id, o.datos);
      else if (!o.cosa) entCrear({ ...o.datos, guardar: o.guardar });
    } catch (e) {
      /* (sin sitio) */
    }
  }
  ENTR.orig.clear();
}
