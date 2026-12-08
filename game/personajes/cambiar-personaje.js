/* ---- cambiar de personaje: se ocultan las piezas del anterior y se activan las del nuevo ---- */
function heroIndices() {
  const R = G.rig,
    L = [];
  for (const nm of CH_PARTS) {
    const b = R.names.indexOf(nm + CH.sfx);
    if (b > 0 && R.list[b]) for (const i of R.list[b]) L.push(i);
  }
  return Int32Array.from(L);
}
function setChar(i, quiet) {
  const D = G.D;
  if (G.heroD && G.heroIdx) for (let n = 0; n < G.heroIdx.length; n++) D[G.heroIdx[n] * 16 + 3] = G.heroD[n];
  for (let k = 0; k < CHARS.length; k++)
    if (k !== i)
      for (const nm of CH_PARTS)
        rig0().set(nm + sfxOf(k), [0.001, 0, 0, 0, 0.001, 0, 0, 0, 0.001], [0, 0.3, 0], [hero.x, -200, hero.z]);
  CHI = i;
  CH = CHARS[i];
  CH.sfx = sfxOf(i);
  grimCargar(CH.id);
  const fl = G.charFl[i];
  G.flame0 = fl[0];
  G.flame1 = fl[1];
  FL.d = null;
  G.heroIdx = heroIndices();
  G.heroD = Float32Array.from(G.heroIdx, k => D[k * 16 + 3]);
  ABX.shW = 1;
  paintGlider();
  if (G.lamp) {
    G.lamp.ramp = CH.ramp.slice();
    G.litH && G.litH.touch();
  }
  tagEl.textContent = `0${i + 1} / ${CH.name.toUpperCase()}`;
  G.marks = null;
  try {
    localStorage.setItem('isla-char2', String(i));
  } catch (e) {}
  if (!quiet) {
    Snd.jump();
    burst([hero.x, hero.y + 0.35, hero.z], 30, 2.2, CH.flame.flat(), 0, 0.6);
  }
}
const rig0 = () => G.rig;
for (let i = 0; i < CHARS.length; i++) CHARS[i].sfx = sfxOf(i);
