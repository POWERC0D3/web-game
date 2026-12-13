/* ---- el objetivo (Tab): a quién apuntan tus habilidades ----
   - Tab, como en un MMO: el primero, el enemigo más cercano de los que se ven (en pantalla y a menos de OBJ_LEJOS m);
     los siguientes, el más cercano de los que aún no has elegido en esta vuelta (OBJ.ciclo), así que van por distancia
     aunque te muevas y nunca rebota entre dos. La vuelta empieza de nuevo al pasar por todos o tras OBJ_VUELTA s sin
     pulsar Tab. Esc lo quita, y Tab sin nadie a la vista también.
   - Con objetivo, tu personaje lo mira siempre, ande hacia donde ande (objMirar, desde stepHero), como en un Zelda:
     solo cambia hacia dónde mira el cuerpo, no cómo te mueves.
   - Enemigos: los mobs vivos (no los animales: OBJ_PASIVOS) y, donde hay PvP (pvpAqui: en el mundo y las instancias
     con online, nunca en una isla), los demás jugadores.
   - Se pierde solo si muere o se va, si se aleja más de OBJ_PIERDE m o si deja de verse OBJ_OLVIDO s.
   - Se ve (objAnillo, objMarcas) con cuatro marcas que giran a sus pies, cuatro esquinas que lo enmarcan en pantalla y,
     encima, su nombre, su vida y una flecha; al elegirlo se cierran sobre él (OBJ_ENTRA s). Arriba del todo, su ficha
     (objFicha). hero.obj lleva el punto al que apuntar
     (su centro): las habilidades lo usan con fwd() y objDestino() (combate/lanzador.js, lanzar-habilidades.js).
   - objClave() es cómo se dice en la red quién es ('m' + id del mob en el servidor, 'j' + id corto del jugador): así
     los demás ven tus habilidades ir hacia el mismo (red/habilidades-red.js: objDeClave). */
const OBJ = {
    o: null,
    ciclo: new Set(),
    tabT: -99,
    fueraT: 0,
    el: null,
    nom: null,
    barra: null,
    vidaTxt: null,
    ver: false,
    ponT: -99,
    marca: null,
    mira: null,
    marcaVer: false,
    marcaJug: null,
    mNom: null,
    mVida: null,
    tag: null
  },
  OBJ_ENTRA = 0.22,
  OBJ_LEJOS = 30,
  OBJ_PIERDE = 40,
  OBJ_OLVIDO = 3,
  OBJ_VUELTA = 3,
  OBJ_PASIVOS = new Set(['animal']),
  OBJ_NOMBRES = { slime: 'Slime', custodio: 'Custodio velado', mano: 'La Mano del Meridiano' },
  VIDA_MAX = PROTOCOLO.COMBATE.vida,
  OBJ_COL = [30, 44], // (rojos: mobs; rosas: jugadores; como sus marcas en pantalla)
  OBJ_COL_JUG = [37, 51];

const pvpAqui = () => RED.estado === 'conectado' && !String(RED.mapa || '').startsWith('isla:');

// un objetivo: { mob } o { rem } (un remoto); lo que hace falta saber de cada uno
const objVivo = o =>
  o.mob
    ? MOBS.has(o.mob.id) && !o.mob.muerto
    : REMOTOS.get(o.rem.id) === o.rem && !!o.rem.tit && pvpAqui() && (o.rem.jug?.vida ?? 1) > 0;
function objPunto(o) {
  if (o.mob) {
    const m = o.mob;
    return [m.pos[0], m.pos[1] + MOB_TIPOS[m.tipo].alto(m) * 0.5, m.pos[2]];
  }
  const p = o.rem.tit.pos;
  return [p[0], p[1] + 0.4, p[2]];
}
const objRadio = o => (o.mob ? MOB_TIPOS[o.mob.tipo].radio(o.mob) : 0.3);
const objNombre = o =>
  o.mob?.tipo === 'mano' && o.mob.vida < o.mob.vidaMax
    ? OBJ_NOMBRES.mano + ' · ' + ['', 'I', 'II', 'III'][MOBC.manoFase(o.mob)]
    : o.mob
      ? (OBJ_NOMBRES[o.mob.tipo] ?? o.mob.tipo)
      : o.rem.jug?.nombre || 'Jugador';
const objVida = o => (o.mob ? [o.mob.vida, o.mob.vidaMax] : [o.rem.jug?.vida ?? VIDA_MAX, VIDA_MAX]);
const objClave = o => (o.mob ? 'm' + (o.mob.rid ?? o.mob.id) : 'j' + o.rem.id);
const objMismo = (a, b) => !!a && !!b && (a.mob ? a.mob === b.mob : a.rem === b.rem);
const objDist = o => {
  const p = objPunto(o);
  return Math.hypot(p[0] - hero.x, p[1] - hero.y - 0.4, p[2] - hero.z);
};
// ¿se ve? (delante de la cámara y dentro de la pantalla)
function objSeVe(p) {
  const s = project(p);
  return !!s[2] && s[0] > 0 && s[0] < 1 && s[1] > 0 && s[1] < 1;
}

// los que se pueden elegir ahora, del más cercano al más lejano
function objCandidatos() {
  const L = [];
  for (const m of MOBS.values()) if (!m.muerto && !OBJ_PASIVOS.has(m.tipo) && !m.congelado) L.push({ mob: m });
  if (pvpAqui()) for (const r of REMOTOS.values()) if (r.tit && (r.jug?.vida ?? 1) > 0) L.push({ rem: r });
  return L.map(o => ({ o, d: objDist(o) }))
    .filter(({ o, d }) => d <= OBJ_LEJOS && objSeVe(objPunto(o)))
    .sort((a, b) => a.d - b.d)
    .map(x => x.o);
}
// Tab: el más cercano de los que no has elegido en esta vuelta (ver arriba)
function objTab() {
  const L = objCandidatos();
  if (!L.length) return objQuitar();
  if (G.now - OBJ.tabT > OBJ_VUELTA) OBJ.ciclo.clear();
  OBJ.tabT = G.now;
  if (OBJ.o) OBJ.ciclo.add(objClave(OBJ.o));
  let o = L.find(x => !OBJ.ciclo.has(objClave(x)));
  if (!o) {
    // (ya has pasado por todos: otra vuelta, desde el más cercano que no sea el de ahora)
    OBJ.ciclo.clear();
    if (OBJ.o) OBJ.ciclo.add(objClave(OBJ.o));
    o = L.find(x => !objMismo(x, OBJ.o)) ?? L[0];
  }
  objPoner(o);
}
function objPoner(o) {
  OBJ.o = o;
  OBJ.fueraT = 0;
  hero.obj = objPunto(o); // (ya: por si se lanza algo antes del siguiente fotograma)
  OBJ.ponT = G.now;
  Snd.tone(880, 1320, 0.07, 0.025, 'triangle');
}
function objQuitar() {
  if (!OBJ.o) return;
  OBJ.o = hero.obj = null;
  Snd.tone(660, 440, 0.06, 0.015, 'triangle');
}

// cada fotograma (desde updateAttacks): ¿sigue valiendo?, a dónde apuntar, el anillo y la ficha
function objPaso(dt) {
  const o = OBJ.o;
  if (o && (!objVivo(o) || objDist(o) > OBJ_PIERDE)) OBJ.o = null;
  else if (o) {
    OBJ.fueraT = objSeVe(objPunto(o)) ? 0 : OBJ.fueraT + dt;
    if (OBJ.fueraT > OBJ_OLVIDO) OBJ.o = null;
  }
  hero.obj = OBJ.o ? objPunto(OBJ.o) : null;
  if (OBJ.o) objAnillo(OBJ.o);
  objFicha();
  objMarcas();
}
// cuánto le falta a la señal para cerrarse sobre él al elegirlo (1: recién elegido; 0: ya fijado)
const objEntra = () => 1 - smooth01(clamp((G.now - OBJ.ponT) / OBJ_ENTRA, 0, 1));
// a sus pies: cuatro marcas en arco que giran despacio (chispas quietas y cortas, dibujadas cada fotograma); al
// elegirlo, se cierran sobre él desde lejos
function objAnillo(o) {
  const p = o.mob ? o.mob.pos : o.rem.tit.pos,
    r = (objRadio(o) + 0.22) * (1 + objEntra() * 1.6),
    a0 = G.now * 1.3,
    col = o.rem ? OBJ_COL_JUG : OBJ_COL;
  for (let q = 0; q < 4; q++)
    for (let k = 0; k < 6; k++) {
      const a = a0 + (q / 4) * TAU + (k / 5 - 0.5) * 0.8;
      fx([p[0] + Math.cos(a) * r, p[1] + 0.05, p[2] + Math.sin(a) * r], [0, 0, 0], 0.05, col, 1, 0, 0, 3, 0, 0.7);
    }
}
// en pantalla (DOM): cuatro esquinas que lo enmarcan (#objMira) y, encima, su cartel: nombre, vida y la flecha que lo
// señala (#objMarca). Al elegirlo, se cierran sobre él (objEntra). Rojo los mobs, rosa los jugadores
function objMarcas() {
  const el = (OBJ.marca ??= document.getElementById('objMarca')),
    mira = (OBJ.mira ??= document.getElementById('objMira'));
  if (!el || !mira) return;
  const o = OBJ.o;
  let ver = false;
  if (o && !MAP.on) {
    const p = o.mob ? o.mob.pos : o.rem.tit.pos,
      alto = o.mob ? MOB_TIPOS[o.mob.tipo].alto(o.mob) : 0.95,
      sa = project([p[0], p[1] + alto, p[2]]),
      sb = project(p);
    ver = !!sa[2] && !!sb[2];
    if (ver) {
      const W = innerWidth,
        H = innerHeight,
        e = objEntra(),
        // (lo que ocupa: de su cabeza a sus pies y su ancho; la cámara mira desde arriba, así que su base, un disco de
        // su radio, asoma por debajo de los pies y un poco por encima de la cabeza)
        inc = Math.abs(Math.sin(RC.pitch)),
        pxm = Math.max(8, (sb[1] - sa[1]) * H) / (alto * Math.max(0.3, Math.cos(RC.pitch))),
        rad = objRadio(o) * pxm,
        w = Math.max(18, rad * 2.8),
        y0 = sa[1] * H - rad * inc * 0.4,
        y1 = Math.max(y0 + 18, sb[1] * H + rad * inc),
        pad = 5 + e * 40 + Math.sin(G.now * 5) * 1.5,
        cx = ((sa[0] + sb[0]) / 2) * W;
      mira.style.left = (cx - w / 2 - pad).toFixed(1) + 'px';
      mira.style.top = (y0 - pad).toFixed(1) + 'px';
      mira.style.width = (w + pad * 2).toFixed(1) + 'px';
      mira.style.height = (y1 - y0 + pad * 2).toFixed(1) + 'px';
      mira.style.opacity = (1 - e * 0.6).toFixed(2);
      el.style.left = cx.toFixed(1) + 'px';
      el.style.top = Math.max(92, y0 - pad - 3).toFixed(1) + 'px'; // (sin taparse con la ficha de arriba)
      el.style.transform = `translate(-50%,-100%) scale(${(1 + e * 0.5).toFixed(3)})`;
      el.style.opacity = (1 - e).toFixed(2);
      const jug = !!o.rem;
      if (jug !== OBJ.marcaJug) {
        OBJ.marcaJug = jug;
        el.classList.toggle('jugador', jug);
        mira.classList.toggle('jugador', jug);
      }
      const nombre = objNombre(o),
        [v, max] = objVida(o),
        ancho = (clamp(v / max, 0, 1) * 100).toFixed(1) + '%';
      OBJ.mNom ??= el.querySelector('.om-n');
      OBJ.mVida ??= el.querySelector('.om-b i');
      if (OBJ.mNom.textContent !== nombre) OBJ.mNom.textContent = nombre; // (como texto: puede venir de otro jugador)
      if (OBJ.mVida.style.width !== ancho) OBJ.mVida.style.width = ancho;
    }
  }
  // (el nombre de su títere sobra mientras está su cartel)
  const tag = ver && o.rem ? o.rem.tit.el : null;
  if (tag !== OBJ.tag) {
    if (OBJ.tag) OBJ.tag.style.visibility = '';
    if (tag) tag.style.visibility = 'hidden';
    OBJ.tag = tag;
  }
  if (ver !== OBJ.marcaVer) {
    OBJ.marcaVer = ver;
    el.style.display = mira.style.display = ver ? 'block' : 'none';
  }
}
// la ficha de arriba: nombre y vida (solo se toca el DOM cuando cambia algo)
function objFicha() {
  if (!OBJ.el) {
    OBJ.el = document.getElementById('objetivo');
    if (!OBJ.el) return;
    OBJ.nom = OBJ.el.querySelector('.on');
    OBJ.barra = OBJ.el.querySelector('.ov');
    OBJ.vidaTxt = OBJ.el.querySelector('.ox');
  }
  const ver = !!OBJ.o;
  if (ver !== OBJ.ver) {
    OBJ.ver = ver;
    OBJ.el.style.display = ver ? 'block' : 'none';
  }
  if (!ver) return;
  const nombre = objNombre(OBJ.o),
    [v, max] = objVida(OBJ.o),
    txt = `${Math.max(0, Math.ceil(v))} / ${max}`;
  if (OBJ.nom.textContent !== nombre) OBJ.nom.textContent = nombre; // (como texto: puede venir de otro jugador)
  if (OBJ.vidaTxt.textContent !== txt) {
    OBJ.vidaTxt.textContent = txt;
    OBJ.barra.style.width = (clamp(v / max, 0, 1) * 100).toFixed(1) + '%';
  }
  OBJ.el.classList.toggle('jugador', !!OBJ.o.rem);
}
// hacia dónde tiene que mirar tu cuerpo: hacia el objetivo (o null: hacia donde vas, como siempre). Al planear, al
// rodar, con el cometa o la enredadera, caído o volviendo a base, como siempre
function objMirar() {
  const o = hero.obj;
  if (!o || hero.gliding || hero.roll > 0 || ABX.comet > 0 || ABX.grap || VIDA.muerto || VB.fase) return null;
  const dx = o[0] - hero.x,
    dz = o[2] - hero.z;
  return Math.hypot(dx, dz) > 0.3 ? Math.atan2(dx, dz) : null;
}
// el destino de una habilidad que cae en un sitio (meteoro, géiser…): en el objetivo si está a menos de alcance; si
// no, a d metros hacia donde mira (como siempre)
function objDestino(d, alcance) {
  const o = LZ.obj;
  if (o && Math.hypot(o[0] - LZ.x, o[2] - LZ.z) <= alcance) return [o[0], o[2]];
  const f = fwd();
  return [LZ.x + f[0] * d, LZ.z + f[1] * d];
}
