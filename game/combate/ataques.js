/* ataques: clic izq = tajo (mantener = estocada de esgrima que atraviesa), clic der = torbellino mientras lo mantienes.
   ATK es el estado del que lanza (combate/lanzador.js): el tuyo (ATK_YO) o, un momento, el de otro jugador del online. */
const atkNuevo = () => ({
  lDown: false,
  lT: 0,
  rDown: false,
  slash: -9,
  slashDir: [0, 1],
  lunge: 0,
  lungeDir: [0, 1],
  vortex: 0
});
let ATK = atkNuevo();
const ATK_YO = ATK;
function moveKey() {
  const m = EQUIP.Shift;
  if (!m || planeoForzado()) return;
  if (ABIL[m]?.kind === 'Esquive') rollQ = true;
  else dashQ = true;
}
function attackDown(btn) {
  if (menuOpen || planeoForzado()) return; // (con el planeador abierto a la fuerza, solo moverse: mundo/bajada.js)
  if (btn === 0 && EQUIP.LMB) {
    if (EQUIP.LMB === 'slash') {
      ataqueCargar();
      habAviso('slash', 'cargar');
    } else castBasic(EQUIP.LMB);
  }
  if (btn === 2 && EQUIP.RMB) {
    if (EQUIP.RMB === 'vortex') {
      torbellino(true);
      habAviso('vortex', 'mantener');
    } else holdStart(EQUIP.RMB);
  }
}
function attackUp(btn) {
  if (btn === 0 && ATK.lDown) {
    const fuerte = ATK.lT > 0.45;
    habAviso('slash', fuerte ? 'fuerte' : 'ya');
    ataqueSoltar(fuerte);
  }
  if (btn === 2) {
    if (ATK.rDown) {
      torbellino(false);
      habAviso('vortex', 'soltar');
    }
    if (ABX.hold) holdEnd();
  }
}
// lo que hace cada ataque, para el que lanza (LZ): tú o, en el online, otro jugador (red/habilidades-red.js)
function ataqueCargar() {
  ATK.lDown = true;
  ATK.lT = 0;
}
function ataqueSoltar(fuerte) {
  ATK.lDown = false;
  const f = [Math.sin(LZ.face), Math.cos(LZ.face)];
  Snd.charge(false);
  if (fuerte) {
    ATK.lunge = 0.5;
    ATK.lungeDir = f;
    ATK.tunnel = 0;
    LZ.vx = f[0] * 12 + LZ.vx * 0.2;
    LZ.vz = f[1] * 12 + LZ.vz * 0.2;
    Snd.dash();
    Snd.tone(700, 1400, 0.2, 0.05, 'square');
  } else {
    ATK.slash = G.now;
    ATK.slashDir = f;
    ATK.slashSide = (ATK.slashSide || 1) * -1;
    Snd.burst(2600, 0.16, 0.18, 'bandpass');
    Snd.tone(900, 300, 0.12, 0.03, 'triangle');
  }
}
function torbellino(on) {
  ATK.rDown = on;
  Snd.vortexOn?.(on);
}
