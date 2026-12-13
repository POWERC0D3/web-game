/* ---- tu maná: lo gastan los hechizos ----
   - MANA.v, de MANA.max. Cada habilidad dice lo suyo en el catálogo (combate/catalogo-habilidades.js): mana, lo que
     cuesta lanzarla, y manaS, lo que gasta por segundo mientras la mantienes (aliento de dragón, escarcha, barrera).
     Moverse (salto, dash, voltereta, planear y las técnicas de Shift) gasta estamina, no maná (ST: stHay/stPagar).
   - Todo lanzamiento pasa por cdOk (combate/efectos.js), que mira a la vez recarga, maná y estamina y, si hay de todo,
     lo cobra; rojo, azul y púrpura, por manaOk. Si no llega, no sale: suena un aviso y la barra parpadea (MANA.faltaT).
   - Se recupera MANA.regen por segundo cuando llevas MANA.espera s sin gastar. Al caer vuelves con él lleno.
   - Es de tu partida, como la estamina: en el online lo de los demás no gasta nada aquí (lzYo). */
const MANA = { v: 100, max: 100, regen: 11, espera: 0.9, wait: 0, inf: false, faltaT: -99, gastoT: -99 };

// ¿hay n? (si no, el aviso, salvo callado)
function manaHay(n, callado = false) {
  if (MANA.inf || MANA.v >= n) return true;
  if (!callado && G.now - MANA.faltaT > 0.3) Snd.tone(260, 130, 0.12, 0.025, 'square');
  MANA.faltaT = G.now;
  return false;
}
function manaPagar(n) {
  if (!(n > 0) || MANA.inf) return;
  MANA.v = Math.max(0, MANA.v - n);
  MANA.wait = MANA.espera;
  MANA.gastoT = G.now;
}
// mirar y cobrar a la vez (lo que no pasa por cdOk: rojo, azul, púrpura)
function manaOk(n) {
  if (!lzYo()) return true;
  if (!manaHay(n)) return false;
  manaPagar(n);
  return true;
}
// cada fotograma (desde stepHero): lo que gasta lo que mantienes y recuperarse
function manaPaso(dt) {
  const s = ABX.hold && ABIL[ABX.hold]?.manaS;
  if (s && !MANA.inf) {
    if (MANA.v <= 0) {
      holdEnd(); // (sin maná, se apaga)
      MANA.faltaT = G.now;
      Snd.tone(260, 130, 0.12, 0.025, 'square');
    } else {
      MANA.v = Math.max(0, MANA.v - s * dt);
      MANA.wait = MANA.espera;
      MANA.gastoT = G.now;
    }
  } else if ((MANA.wait -= dt) <= 0) MANA.v = Math.min(MANA.max, MANA.v + MANA.regen * dt);
  if (MANA.inf) MANA.v = MANA.max;
}
