/* el canto de las islas es sólido: si vuelas o caes contra el lateral (por debajo del suelo de la isla) chocas con él,
   y si subes desde debajo te das con la panza de la isla. Desde arriba se sigue pudiendo saltar fuera. */
const ISLA_SOLIDA = [
  { main: true, top: GY, bottom: GY - 1.8 },
  ...ISLETS.map(([x, z, r, y]) => ({ x, z, rx: r * 0.985, rz: r * 0.9 * 0.985, top: y, bottom: y - 1.5 }))
];
const CUERPO = 0.5; // alto del personaje
const dentroDeHuella = (s, x, z) =>
  s.main ? inIsland(x, z, 0.985) : ((x - s.x) / s.rx) ** 2 + ((z - s.z) / s.rz) ** 2 < 1;
// ¿el cuerpo del personaje (de y a y + CUERPO) estaría metido dentro de la roca de alguna isla?
function dentroDeRoca(x, z, y) {
  for (const s of ISLA_SOLIDA) if (y < s.top - 0.08 && y + CUERPO > s.bottom && dentroDeHuella(s, x, z)) return true;
  return false;
}
// paso horizontal: si el movimiento mete al personaje en la roca desde fuera, desliza por el canto o se para
function chocarCanto(nx, nz) {
  if (ADM.fly || dentroDeRoca(hero.x, hero.z, hero.y) || !dentroDeRoca(nx, nz, hero.y)) return [nx, nz];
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
