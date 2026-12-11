/* ---- instancia «Orbes en el cielo»: un minijuego de plataformas sobre el vacío ----
   Sin terreno (sinTerreno): un camino de plataformas flotantes (entidades: se está de pie encima) que sale de la de
   entrada y se aleja serpenteando, con un par de ramales. En ORB.orbes de ellas hay un orbe; al salir de la primera
   plataforma empieza la cuenta (ORB.tiempo s). Cogerlos todos saca un cofre con la llave en la última plataforma
   (instCofreMostrar); si se acaba el tiempo, los que quedan se deshacen. Caer al vacío te saca (como morir). */
const ORB = { plataformas: 15, ramales: 2, orbes: 10, tiempo: 75, el: null };

function orbPlan(I) {
  const rnd = instAzar(I.semilla),
    plats = [],
    sitio = (x, z, y, e) => ({ x, z, y, e, top: y + 0.25 * e }),
    libre = (x, z, e) => plats.every(p => Math.hypot(p.x - x, p.z - z) > 1.3 * (p.e + e) + 0.4),
    siguiente = (p, a, rama) => {
      for (let intento = 0; intento < 30; intento++) {
        const aa = a + (rnd() - 0.5) * (intento < 10 ? 1.2 : 2.4),
          e = 0.8 + rnd() * 0.35,
          d = 1.25 * (p.e + e) + 1.0 + rnd() * 1.4,
          x = p.x + Math.cos(aa) * d,
          z = p.z + Math.sin(aa) * d,
          y = clamp(p.y + (rnd() - 0.45) * 1.1, I.y - 1.5, I.y + 4);
        if (Math.hypot(x - I.x, z - I.z) > 70 || !libre(x, z, e)) continue;
        const q = sitio(x, z, Math.min(y, p.y + 0.7), e);
        q.a = aa;
        q.rama = rama;
        plats.push(q);
        return q;
      }
      return null;
    };
  const inicio = sitio(I.x, I.z + 30, I.y, 1.35);
  inicio.a = -Math.PI / 2;
  plats.push(inicio);
  let p = inicio;
  for (let k = 1; k < ORB.plataformas; k++) {
    // (hacia -z, dando bandazos pero sin volver atrás)
    const a = clamp(p.a + (rnd() - 0.5) * 0.9, -Math.PI / 2 - 1.1, -Math.PI / 2 + 1.1),
      q = siguiente(p, a, 0);
    if (q) p = q;
  }
  const camino = plats.length;
  for (let r = 0; r < ORB.ramales; r++) {
    let q = plats[2 + Math.floor(rnd() * (camino - 5))];
    const a = q.a + (rnd() < 0.5 ? -1 : 1) * Math.PI * 0.5;
    for (let k = 0; k < 2 + Math.floor(rnd() * 2) && q; k++) q = siguiente(q, k ? q.a : a, r + 1);
  }
  // la última del camino: grande, con el cofre de la llave (sale al coger todos los orbes)
  const final = plats[camino - 1];
  final.e = 2;
  final.top = final.y + 0.25 * final.e;
  // los orbes: en las puntas de los ramales y repartidos por el camino (ni en la primera ni en la última)
  const candidatas = plats.filter(q => q !== inicio && q !== final),
    orden = candidatas.map(q => [q.rama ? 0 : 1 + rnd(), q]).sort((a, b) => a[0] - b[0]),
    orbes = orden.slice(0, ORB.orbes).map(([, q]) => [q.x, q.top + 0.9, q.z]);
  return {
    plats,
    inicio,
    final,
    orbes,
    cofres: [{ x: final.x, z: final.z - 0.6, giro: 0, premio: 'llave', oculto: true }]
  };
}
// la cara de arriba de la plataforma que hay en (x, z), o la de la primera
function orbAltura(I, x, z) {
  for (const p of I.plan.plats) if (Math.hypot(p.x - x, p.z - z) < 1.25 * p.e) return p.top;
  return I.plan.inicio.top;
}

/* ---------------- el juego ---------------- */
function orbPaso(I, dt) {
  const J = (I.juego ||= { t: 0, cogidos: 0, empezado: false, fin: null, cogido: new Set() }),
    P = I.plan,
    total = P.orbes.length;
  // empieza al dejar la primera plataforma
  if (!J.empezado && Math.hypot(hero.x - P.inicio.x, hero.z - P.inicio.z) > 1.25 * P.inicio.e + 0.3) {
    J.empezado = true;
    Snd.tone(500, 900, 0.2, 0.04, 'triangle');
  }
  if (J.empezado && !J.fin) J.t += dt;
  const ahora = performance.now() / 1000;
  for (const [k, [x, y, z]] of P.orbes.entries()) {
    if (J.cogido.has(k)) continue;
    const e = ENTS.get(`${I.id}-orbe-${k}`);
    if (!e) continue;
    entPose(e, [x, y + Math.sin(ahora * 2.2 + k) * 0.12, z], ahora * 1.5 + k, null);
    if (J.fin) continue;
    if (Math.hypot(hero.x - x, hero.z - z) < 0.85 && Math.abs(hero.y + 0.4 - y) < 1.1) {
      J.cogido.add(k);
      J.cogidos++;
      entBorrar(e.id, false);
      for (let q = 0; q < 18; q++)
        fx(
          [x, y, z],
          [(Math.random() - 0.5) * 3, Math.random() * 2.5, (Math.random() - 0.5) * 3],
          0.8,
          [38, 49, 48],
          0,
          -3,
          0.5,
          2.4,
          FXM.TITILA,
          1
        );
      Snd.tone(500 + J.cogidos * 60, 900 + J.cogidos * 60, 0.15, 0.04, 'sine');
      if (J.cogidos === total) {
        J.fin = 'ganado';
        instCofreMostrar(I, 0);
        Snd.chime();
        toast('¡Todos los orbes! Ha salido un cofre en la última plataforma.');
      }
    }
  }
  if (!J.fin && J.t >= ORB.tiempo) {
    J.fin = 'tiempo';
    for (const [k, p] of P.orbes.entries())
      if (!J.cogido.has(k) && ENTS.get(`${I.id}-orbe-${k}`)) {
        entBorrar(`${I.id}-orbe-${k}`, false);
        for (let q = 0; q < 8; q++)
          fx(
            p,
            [(Math.random() - 0.5) * 2, Math.random(), (Math.random() - 0.5) * 2],
            0.7,
            [55, 58],
            0,
            -1,
            0.5,
            2,
            FXM.HUMO,
            1
          );
      }
    Snd.tone(300, 150, 0.5, 0.05, 'triangle');
    toast('Se acabó el tiempo… Los orbes que quedaban se han deshecho.');
  }
  orbReloj(I);
}
function orbReloj(I) {
  if (!ORB.el) {
    ORB.el = document.createElement('div');
    ORB.el.id = 'instReloj';
    document.body.appendChild(ORB.el);
  }
  const J = I.juego,
    resto = Math.max(0, ORB.tiempo - J.t),
    mm = Math.floor(resto / 60),
    ss = String(Math.floor(resto % 60)).padStart(2, '0'),
    txt =
      J.fin === 'ganado'
        ? `¡Todos los orbes! (${Math.round(J.t)} s)`
        : J.fin === 'tiempo'
          ? `Se acabó el tiempo · ${J.cogidos}/${I.plan.orbes.length}`
          : `Orbes ${J.cogidos}/${I.plan.orbes.length} · ${J.empezado ? `${mm}:${ss}` : 'salta para empezar'}`;
  if (ORB.el.textContent !== txt) ORB.el.textContent = txt;
  ORB.el.style.display = 'block';
  ORB.el.classList.toggle('poco', !J.fin && J.empezado && resto < 15);
}

instTipo('orbes', {
  protos: ['inst_salida', 'plataforma', 'orbe', 'cofre', 'cofre_tapa'],
  nombre: 'Orbes en el cielo',
  lado: 160,
  sinTerreno: true,
  plan: orbPlan,
  altura: orbAltura,
  entrada: I => [I.plan.inicio.x, I.plan.inicio.z + 0.5],
  sitios: I => ({ final: [I.plan.final.x, I.plan.final.top, I.plan.final.z] }),
  ruta: I => I.plan.plats.filter(p => !p.rama).map(p => [p.x, p.z]),
  paso: orbPaso,
  salir: () => {
    if (ORB.el) ORB.el.style.display = 'none';
  },
  entidades: I => [
    ...I.plan.plats.map((p, k) => ({
      id: `${I.id}-plat-${k}`,
      proto: 'plataforma',
      pos: [p.x, p.y, p.z],
      giro: k * 1.7,
      escala: p.e
    })),
    // (los ya cogidos no vuelven si sales y entras otra vez)
    ...I.plan.orbes.flatMap((p, k) =>
      I.juego && (I.juego.fin || I.juego.cogido.has(k))
        ? []
        : [{ id: `${I.id}-orbe-${k}`, proto: 'orbe', pos: p, giro: 0, escala: 1 }]
    ),
    {
      id: `${I.id}-salida`,
      proto: 'inst_salida',
      pos: [I.plan.inicio.x, I.plan.inicio.top, I.plan.inicio.z - 0.5],
      giro: 0,
      escala: 0.8
    }
  ]
});
