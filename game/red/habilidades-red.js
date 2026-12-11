/* ---- las habilidades en el online: los demás ven lo que lanzas ----
   - Lo tuyo: habAviso(id, fase, dir) sale de los sitios por los que pasa toda habilidad: la recarga (cdOk: cualquier
     habilidad con recarga se avisa sola, también las nuevas), mantener y soltar (holdStart/holdEnd, el torbellino),
     el dash, la voltereta, el tajo y rojo, azul y púrpura. Va a la sala (TXT.hab) con dónde estabas, hacia dónde
     mirabas y la hora común; el servidor lo vigila (vigilarHab) y lo reparte.
   - Lo de los demás: no se repite la habilidad entera (sería otro jugador moviendo tus cosas), sino un efecto
     aproximado con las partículas del juego, según su forma (HAB_FORMA: por hueco, o la suya si la tiene) y sus
     colores (HAB_COL: los suyos, o los de su rareza). Sale cuando su títere llega a ese momento (su colchón).
     «mantener» deja un aura delante del títere hasta «soltar» (o HAB_AURA_MAX s).
   Una habilidad nueva se ve sola; para afinarla, una línea en HAB_FORMA o HAB_COL. */
const HAB_FORMA_HUECO = { Shift: 'estela', LMB: 'disparo', RMB: 'aura', Q: 'zona', E: 'zona', X: 'gran' },
  HAB_FORMA = { bolt: 'rayo', slash: 'tajo', storm: 'tormenta', red: 'disparo', blink: 'estela' },
  HAB_COL_RAREZA = { comun: [39, 58, 55], raro: [39, 57, 34], epico: [53, 4, 1], leg: [32, 31, 46, 30] },
  HAB_COL = {
    blink: [36, 62, 39],
    grapple: [33, 13, 12],
    ascend: [39, 58, 55],
    shadow: [53, 4, 1],
    backflip: [55, 58, 39],
    bolt: [39, 57, 34],
    phoenix: [32, 31, 46, 30],
    fireball: [32, 31, 46],
    meteor: [32, 31, 46],
    frost: [39, 62, 36],
    frostnova: [39, 62, 36],
    roots: [33, 13, 12],
    leafstorm: [33, 13, 12],
    red: [32, 31, 46],
    blue: [39, 57, 34],
    purple: [53, 4, 1, 62]
  },
  HAB_AURA_MAX = 4;
const HAB_AURAS = new Map(); // id del remoto → { hab, hasta, t }

function habAviso(id, fase = 'ya', dir = null) {
  if (RED.estado !== 'conectado') return;
  const o = redOrigen(),
    m = { h: id, x: hero.x - o[0], y: hero.y, z: hero.z - o[1], a: +hero.face.toFixed(3), t: ahoraComun() };
  if (fase !== 'ya') m.f = fase;
  if (dir) m.d = [+dir[0].toFixed(3), +dir[1].toFixed(3)];
  redEnviar(PROTOCOLO.TXT.hab, m);
}

const habCol = id => HAB_COL[id] || HAB_COL_RAREZA[ABIL[id]?.rar] || HAB_COL_RAREZA.comun;
const habForma = id => HAB_FORMA[id] || HAB_FORMA_HUECO[ABIL[id]?.slot] || 'zona';
// el efecto aproximado de una habilidad de otro, en p (sus pies), mirando a ang
function habEfecto(id, fase, p, ang, dir) {
  const col = habCol(id),
    f = dir || [Math.sin(ang), Math.cos(ang)],
    l = Math.hypot(f[0], f[1]) || 1,
    d = [f[0] / l, f[1] / l],
    mano = [p[0] + d[0] * 0.25, p[1] + 0.48, p[2] + d[1] * 0.25],
    delante = k => [p[0] + d[0] * k, p[1] + 0.4, p[2] + d[1] * k],
    forma = habForma(id);
  if (forma === 'estela') {
    burst([p[0], p[1] + 0.35, p[2]], 16, 2, col, 0, 0.45);
    for (let k = 0; k < 10; k++) fx(delante(k * 0.3), [0, 0.3, 0], 0.3 + k * 0.03, col, 1);
  } else if (forma === 'rayo') {
    const e = delante(5.5);
    bolt(mano, e, col);
    burst(e, 14, 2.6, col, 0, 0.35);
  } else if (forma === 'tajo') {
    if (fase === 'fuerte') for (let k = 0; k < 14; k++) fx(delante(k * 0.25), [d[0] * 2, 0.1, d[1] * 2], 0.3, col, 1);
    else
      for (let k = 0; k < 14; k++) {
        const a = ang - 1.1 + (k / 13) * 2.2;
        fx([p[0] + Math.sin(a) * 0.8, p[1] + 0.45, p[2] + Math.cos(a) * 0.8], [0, 0.2, 0], 0.25, col, k % 3 ? 0 : 1);
      }
  } else if (forma === 'disparo') {
    for (const sp of [-0.2, 0, 0.2]) {
      const a = ang + sp;
      fx(mano.slice(), [Math.sin(a) * 8, 0.3, Math.cos(a) * 8], 0.6, col, 1);
    }
  } else if (forma === 'zona' || forma === 'tormenta' || forma === 'gran') {
    const c = forma === 'zona' ? delante(3) : [p[0], p[1] + 0.4, p[2]],
      n = forma === 'zona' ? 26 : 46;
    burst(c, n, forma === 'zona' ? 2.4 : 3.4, col, 1, 0.7);
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * TAU;
      fx([c[0], c[1] - 0.3, c[2]], [Math.cos(a) * 3, 0.3, Math.sin(a) * 3], 0.5, col, 0);
    }
    if (forma !== 'zona' && Math.hypot(p[0] - hero.x, p[2] - hero.z) < 15) flash(0.15, 50);
    if (forma === 'tormenta')
      for (let k = 0; k < 6; k++)
        setTimeout(() => {
          const a = Math.random() * TAU,
            r = 1.5 + Math.random() * 3,
            s = [p[0] + Math.cos(a) * r, p[1], p[2] + Math.sin(a) * r];
          bolt([s[0], s[1] + 8, s[2]], s, col);
        }, k * 300);
  }
}

// alguien de la sala lanzó algo: cuando su títere llega a ese momento, su efecto
redAlRecibir(PROTOCOLO.TXT.hab, m => {
  if (!m || typeof m.h !== 'string' || !ABIL[m.h]) return;
  const r = REMOTOS.get(m.id);
  if (!r) return; // (lejos: no se ve)
  const o = redOrigen(),
    p = [m.x + o[0], m.y, m.z + o[1]],
    espera = clamp(m.t + r.ret - ahoraComun(), 0, 600);
  setTimeout(() => {
    if (!REMOTOS.has(m.id)) return;
    if (m.f === 'mantener') HAB_AURAS.set(m.id, { hab: m.h, hasta: performance.now() + HAB_AURA_MAX * 1000, t: 0 });
    else if (m.f === 'soltar') HAB_AURAS.delete(m.id);
    else habEfecto(m.h, m.f, p, m.a, m.d);
  }, espera);
});

// las auras de lo que los demás mantienen (desde redPaso)
function habRedPaso(dt) {
  if (!HAB_AURAS.size) return;
  const ahora = performance.now();
  for (const [id, A] of HAB_AURAS) {
    const r = REMOTOS.get(id);
    if (!r?.tit || ahora > A.hasta) {
      HAB_AURAS.delete(id);
      continue;
    }
    if ((A.t -= dt) > 0) continue;
    A.t = 0.12;
    const t = r.tit,
      d = [Math.sin(t.face), Math.cos(t.face)],
      c = [t.pos[0] + d[0] * 1.1, t.pos[1] + 0.45, t.pos[2] + d[1] * 1.1];
    burst(c, 5, 1.6, habCol(A.hab), 1, 0.35, 0, 0.6);
  }
}
