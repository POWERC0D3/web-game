/* ---- tu vida ----
   - VIDA.v, de VIDA_MAX (COMBATE.vida, en las mismas unidades que el daño a los mobs: un rayo quita 2). La quitan los
     mobs (vidaQuitar: los golpes del Custodio, el contacto de los slimes: mobTocarte en mundo/mobs.js) y, con online,
     los demás jugadores (red/pvp-red.js). Se cura sola tras COMBATE.curaEspera s sin recibir daño.
   - Con online la lleva el servidor (Jugador.vida en el estado de la sala): aquí se resta al momento para que se note,
     se le avisa (pvpRedDano) y luego manda lo que diga él (vidaDelServidor). Sin online, se cura aquí.
   - A 0 caes (vidaMorir): te quedas en el suelo con la pantalla apagándose, sin poder hacer nada, y a los
     VIDA_CAIDA s un haz de luz te devuelve a tu isla (como volver a base) con la vida llena. */
const VIDA = { v: VIDA_MAX, golpeT: -99, muerto: false, muerteT: 0, el: null, num: null, herida: null, vista: -1 },
  VIDA_CAIDA = 2.4;

// un golpe: dano, desde dónde (dir: hacia dónde te empuja) y quién (para el aviso); red: ya lo sabe el servidor
function vidaQuitar(dano, { dir = null, empuje = 0, de = '', red = false } = {}) {
  if (VIDA.muerto || !(dano > 0)) return;
  VIDA.v = Math.max(0, VIDA.v - dano);
  VIDA.golpeT = G.now;
  if (dir && empuje) {
    hero.vx += dir[0] * empuje;
    hero.vz += dir[1] * empuje;
  }
  danoNumero([hero.x, hero.y + 0.9, hero.z], dano, 'yo');
  vidaHerida(Math.min(1, 0.35 + dano / 10));
  HOL.shake = Math.max(HOL.shake, Math.min(0.6, 0.15 + dano * 0.05));
  Snd.tone(180, 90, 0.18, 0.07, 'triangle');
  if (!red) pvpRedDano(dano); // (online: al servidor, que lleva la vida)
  if (VIDA.v <= 0 && !(red && RED.estado === 'conectado')) vidaMorir(de);
}
// lo que dice el servidor (con online): manda él. Caer, no: eso llega con su aviso (red/pvp-red.js), con quién fue
function vidaDelServidor(v) {
  VIDA.v = v;
}
function vidaMorir(de) {
  VIDA.v = 0;
  VIDA.muerto = true;
  VIDA.muerteT = 0;
  if (OBJ.o) objQuitar();
  vbCancelar(true);
  ATK.lDown = ATK.rDown = false;
  if (ABX.hold) holdEnd();
  Snd.charge(false);
  Snd.vortexOn?.(false);
  document.body.classList.add('caido');
  chatLinea(de ? `Te ha derrotado ${de}. Vuelves a tu isla.` : 'Has caído. Vuelves a tu isla.', 'sis');
  Snd.tone(220, 55, 1.2, 0.09, 'sawtooth');
  Snd.burst(120, 0.8, 0.25, 'lowpass');
  burst([hero.x, hero.y + 0.4, hero.z], 24, 1.6, [53, 4, 1], 1, 0.8, -0.5);
}
// cada fotograma (desde stepHero): curarse, la caída, la barra
function vidaPaso(dt) {
  if (VIDA.muerto) {
    VIDA.muerteT += dt;
    if (VIDA.muerteT >= VIDA_CAIDA) vidaVolver();
  } else if (RED.estado !== 'conectado' && VIDA.v < VIDA_MAX && G.now - VIDA.golpeT > PROTOCOLO.COMBATE.curaEspera)
    VIDA.v = Math.min(VIDA_MAX, VIDA.v + PROTOCOLO.COMBATE.curaPorSeg * dt);
  vidaBarra();
}
// de vuelta a tu isla, con la vida llena: por el haz de luz de volver a base (o saliendo de la instancia)
function vidaVolver() {
  VIDA.muerto = false;
  VIDA.v = VIDA_MAX;
  VIDA.golpeT = -99;
  MANA.v = MANA.max;
  ST.v = ST.max;
  ST.agot = false;
  document.body.classList.remove('caido');
  if (instAqui()) instViajar('isla', MAPAS.isla.aparicion());
  else if (!VB.fase) {
    Object.assign(VB, { fase: 'sube', ft: 0, px: hero.x, pz: hero.z, y0: hero.y, pie: hero.y + 0.03, chispa: 0 });
    Snd.tone(330, 990, VB_SUBE, 0.03, 'triangle');
  }
}
function vidaBarra() {
  if (!VIDA.el) {
    VIDA.el = document.getElementById('vidav');
    VIDA.num = document.getElementById('vidan');
    VIDA.herida = document.getElementById('herida');
    if (!VIDA.el) return;
  }
  const n = Math.ceil(VIDA.v);
  if (n === VIDA.vista) return;
  VIDA.vista = n;
  VIDA.el.style.width = ((VIDA.v / VIDA_MAX) * 100).toFixed(1) + '%';
  VIDA.num.textContent = `${n} / ${VIDA_MAX}`;
  VIDA.el.parentNode.classList.toggle('baja', VIDA.v <= VIDA_MAX * 0.3);
}
// el borde rojo de la pantalla al recibir un golpe
function vidaHerida(k) {
  const el = VIDA.herida ?? document.getElementById('herida');
  if (!el) return;
  el.style.transition = 'none';
  el.style.opacity = k;
  requestAnimationFrame(() => {
    el.style.transition = 'opacity .6s';
    el.style.opacity = 0;
  });
}
