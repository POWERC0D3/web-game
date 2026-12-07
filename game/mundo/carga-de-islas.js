/* carga de las islas: dos efectos distintos
   - la isla en la que estás aparece a tu alrededor según te mueves (por distancia, en el shader)
   - las demás, al entrar en la distancia de carga, suben enteras desde abajo con un rebote; al salir se hunden.
     La animación tiene su propio reloj: una vez empieza, termina aunque te pares o des la vuelta. */
const CARGA = { dur: 0.8, hondo: 4.5, base: 5.0 }; // segundos, cuánto baja, y desplazamiento fijo que espera el shader
const MAIN_REGION = [0, -0.6, 10.8]; // centro x, z y radio de la zona de la isla principal (en z se usa ×0.9)
// isla 0 = la principal; 1… = las islitas en el orden de ISLETS
const ISL = [{ st: 'shown', p: 1 }, ...ISLETS.map(() => ({ st: 'hidden', p: 0 }))];
let islaActual = 0;
const ISL_U = new Float32Array(32),
  ISL_MAIN = [-1, MAIN_REGION[0], MAIN_REGION[1], MAIN_REGION[2]],
  ISL_CULL = ISLETS.map(([x, z, r]) => [x, z, r, (r * 1.35) ** 2, -2]);
const easeOutBack = p => 1 + 2.70158 * (p - 1) ** 3 + 1.70158 * (p - 1) ** 2,
  easeInBack = p => 2.70158 * p ** 3 - 1.70158 * p ** 2;
// distancia del personaje al borde de cada isla (0 si estás encima)
function bordeIsla(k) {
  if (k > 0) {
    const [x, z, r] = ISLETS[k - 1];
    return Math.max(0, Math.hypot(hero.x - x, hero.z - z) - r);
  }
  let d = 1e9;
  for (const [cx, cz, rx, rz] of LOBES)
    d = Math.min(d, Math.max(0, (Math.hypot((hero.x - cx) / rx, (hero.z - cz) / rz) - 1) * Math.min(rx, rz)));
  return d;
}
function islaBajoElPersonaje() {
  for (let k = 0; k < ISLETS.length; k++) {
    const [x, z, r] = ISLETS[k];
    if (Math.hypot(hero.x - x, hero.z - z) < r * 1.05) return k + 1;
  }
  return inIsland(hero.x, hero.z, 1.02) ? 0 : islaActual; // en el aire entre islas: sigue siendo la última
}
function updateIslandLoad(dt, primera) {
  islaActual = islaBajoElPersonaje();
  const R = GFX.radius >= 99 ? 1e9 : lerp(GFX.radius, 40, MAP.e);
  for (let k = 0; k < ISL.length; k++) {
    const s = ISL[k],
      dentro = bordeIsla(k) < R;
    let v;
    if (k === islaActual) {
      s.st = 'shown';
      s.p = 1;
      v = -1;
    } else {
      if (primera) s.st = dentro ? 'shown' : 'hidden';
      if (s.st === 'hidden' && dentro) ((s.st = 'rising'), (s.p = 0));
      else if (s.st === 'shown' && !dentro) ((s.st = 'sinking'), (s.p = 0));
      if (s.st === 'rising' || s.st === 'sinking') {
        s.p += dt / CARGA.dur;
        if (s.p >= 1) ((s.st = s.st === 'rising' ? 'shown' : 'hidden'), (s.p = 1));
      }
      v =
        s.st === 'hidden'
          ? -2
          : s.st === 'shown'
            ? CARGA.base
            : CARGA.base + CARGA.hondo * (s.st === 'rising' ? 1 - easeOutBack(s.p) : easeInBack(s.p));
    }
    if (k === 0) ISL_MAIN[0] = v;
    else {
      const [x, z, r] = ISLETS[k - 1];
      if (k <= 8) ISL_U.set([x, z, r, v], (k - 1) * 4);
      ISL_CULL[k - 1][4] = v;
    }
  }
}
