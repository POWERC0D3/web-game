/* ataques: clic izq = tajo (mantener = estocada de esgrima que atraviesa), clic der = torbellino mientras lo mantienes */
const ATK = {
  lDown: false,
  lT: 0,
  rDown: false,
  slash: -9,
  slashDir: [0, 1],
  lunge: 0,
  lungeDir: [0, 1],
  vortex: 0
};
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
      ATK.lDown = true;
      ATK.lT = 0;
    } else castBasic(EQUIP.LMB);
  }
  if (btn === 2 && EQUIP.RMB) {
    if (EQUIP.RMB === 'vortex') {
      ATK.rDown = true;
      habAviso('vortex', 'mantener');
      Snd.vortexOn?.(true);
    } else holdStart(EQUIP.RMB);
  }
}
function attackUp(btn) {
  if (btn === 0 && ATK.lDown) {
    ATK.lDown = false;
    const f = [Math.sin(hero.face), Math.cos(hero.face)];
    Snd.charge(false);
    if (ATK.lT > 0.45) {
      ATK.lunge = 0.5;
      ATK.lungeDir = f;
      habAviso('slash', 'fuerte');
      ATK.tunnel = 0;
      hero.vx = f[0] * 12 + hero.vx * 0.2;
      hero.vz = f[1] * 12 + hero.vz * 0.2;
      Snd.dash();
      Snd.tone(700, 1400, 0.2, 0.05, 'square');
    } else {
      ATK.slash = G.now;
      ATK.slashDir = f;
      habAviso('slash');
      ATK.slashSide = (ATK.slashSide || 1) * -1;
      Snd.burst(2600, 0.16, 0.18, 'bandpass');
      Snd.tone(900, 300, 0.12, 0.03, 'triangle');
    }
  }
  if (btn === 2) {
    if (ATK.rDown) {
      ATK.rDown = false;
      habAviso('vortex', 'soltar');
      Snd.vortexOn?.(false);
    }
    if (ABX.hold) holdEnd();
  }
}
