/* el canto de las islas es sólido: si vuelas o caes contra el lateral (por debajo del suelo de la isla) chocas con él,
   y si subes desde debajo te das con la panza de la isla. Desde arriba se sigue pudiendo saltar fuera. */
const ISLA_SOLIDA = [
  { main: true, top: GY, bottom: GY - 1.8 },
  ...ISLETS.map(([x, z, r, y], k) => ({ x, z, rx: r * 0.985, rz: r * 0.9 * 0.985, top: y, bottom: y - 1.5, k }))
];
const CUERPO = 0.5; // alto del personaje
const dentroDeHuella = (s, x, z) =>
  s.main ? inIsland(x, z, 0.985) : ((x - s.x) / s.rx) ** 2 + ((z - s.z) / s.rz) ** 2 < 1;
// ¿el cuerpo del personaje (de y a y + CUERPO) estaría metido dentro de la roca de alguna isla?
function dentroDeRoca(x, z, y) {
  for (const s of ISLA_SOLIDA)
    if ((s.main || islitaAbierta(s.k)) && y < s.top - 0.08 && y + CUERPO > s.bottom && dentroDeHuella(s, x, z))
      return true;
  return false;
}
// hacia fuera de la roca en (x, z): la normal del canto (para resbalar y para el wall jump)
function normalCanto(x, z) {
  let best = null,
    bd = 1e9;
  for (const s of ISLA_SOLIDA) {
    if (!s.main && !islitaAbierta(s.k)) continue;
    if (s.main) {
      for (const [cx, cz, rx, rz] of LOBES) {
        const q = Math.hypot((x - cx) / rx, (z - cz) / rz);
        if (Math.abs(q - 1) < bd) ((bd = Math.abs(q - 1)), (best = [(x - cx) / (rx * rx), (z - cz) / (rz * rz)]));
      }
    } else {
      const q = Math.hypot((x - s.x) / s.rx, (z - s.z) / s.rz);
      if (Math.abs(q - 1) < bd)
        ((bd = Math.abs(q - 1)), (best = [(x - s.x) / (s.rx * s.rx), (z - s.z) / (s.rz * s.rz)]));
    }
  }
  const l = Math.hypot(best[0], best[1]) || 1;
  return [best[0] / l, best[1] / l];
}
// paso horizontal: si el movimiento mete al personaje en la roca desde fuera, desliza por el canto o se para;
// y apunta el contacto con la pared, así el canto vale para el wall jump como cualquier otro muro
function chocarCanto(nx, nz) {
  if (ADM.fly || dentroDeRoca(hero.x, hero.z, hero.y) || !dentroDeRoca(nx, nz, hero.y)) return [nx, nz];
  const n = normalCanto(nx, nz);
  hero.wallN = n;
  hero.wallT = G.now;
  hero.wallF = G.fr;
  if (!dentroDeRoca(nx, hero.z, hero.y)) {
    hero.vz = 0;
    return [nx, hero.z];
  }
  if (!dentroDeRoca(hero.x, nz, hero.y)) {
    hero.vx = 0;
    return [hero.x, nz];
  }
  hero.vx = hero.vz = 0;
  return [hero.x, hero.z];
}
// paso vertical: subiendo desde debajo de una isla, la cabeza choca con su panza
function chocarPanza(py) {
  if (ADM.fly || hero.vy <= 0) return;
  for (const s of ISLA_SOLIDA)
    if (py + CUERPO <= s.bottom + 0.01 && hero.y + CUERPO > s.bottom && dentroDeHuella(s, hero.x, hero.z)) {
      hero.y = s.bottom - CUERPO;
      hero.vy = 0;
    }
}
