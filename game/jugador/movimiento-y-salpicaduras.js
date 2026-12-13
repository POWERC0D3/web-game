/* estamina, posiciones de las hogueras, constantes de movimiento y efectos de pisar agua */
/* Movimiento al estilo Source: fricción en suelo, aceleración en aire con tope (air-strafe),
   salto mantenido = bunny hop (sin fricción el fotograma en que tocas el suelo) y dash con Shift. */
/* ---- la estamina: la gasta moverse (salto, dash, voltereta, planear, las técnicas de Shift); los hechizos gastan
   maná (jugador/mana.js). Si se acaba, quedas agotado (ST.agot): no puedes gastarla hasta que vuelva a ST.vuelve
   (una parte de la llena) */
const ST = {
  v: 100,
  max: 100,
  jump: 12,
  wall: 18,
  glide: 5.5,
  regen: 38,
  wait: 0,
  agot: false,
  vuelve: 0.3,
  faltaT: -99
};
// ¿hay n? (y si no, se apunta para que la interfaz lo enseñe)
function stHay(n) {
  if (ST.inf || (!ST.agot && ST.v >= n)) return true;
  ST.faltaT = G.now;
  return false;
}
function stPagar(n, espera = 0.35) {
  if (ST.inf) return;
  ST.v -= n;
  ST.wait = espera;
  if (ST.v <= 0.5) ST.agot = true;
}
const GEYSERS = ISLETS.map(([x, z, r, y]) => [x - r * 0.5, z + r * 0.35, y]);
const MV = {
  max: 2.4,
  accel: 10,
  fric: 5.2,
  stop: 0.8,
  air: 12,
  airCap: 0.3,
  jump: 3.3,
  grav: 9.5,
  dash: 4.2,
  dashCD: 0.75,
  top: 11
};
let jumpHeld = false,
  dashQ = false,
  rollQ = false;
function accelerate(dx, dz, wishSpeed, accel, cap, dt) {
  const cur = hero.vx * dx + hero.vz * dz,
    add = Math.min(wishSpeed, cap) - cur;
  if (add <= 0) return;
  const acc = Math.min(accel * dt * wishSpeed, add);
  hero.vx += acc * dx;
  hero.vz += acc * dz;
}
const DRING = [];
function dropRing(x, z) {
  DRING.push({ x, z, t: G.now });
  if (DRING.length > 40) DRING.shift();
}
function ring(x, z, amp, sp, life) {
  const r = G.rings;
  r.push({ x, z, amp, sp, life, t0: G.now });
  if (r.length > 26) r.shift();
}
function splashFx(n) {
  for (let k = 0; k < n; k++) {
    const s = G.sparks.find(s => s.life <= 0);
    if (!s) break;
    s.x = hero.x + (Math.random() - 0.5) * 0.3;
    s.z = hero.z + (Math.random() - 0.5) * 0.3;
    s.y = hero.y + 0.02;
    s.vy = 0.8 + Math.random() * 1.2;
    s.life = 0.35 + Math.random() * 0.25;
  }
}
function footprint(ph) {
  const f = G.feet[(G.footI = ((G.footI || 0) + 1) % G.feet.length)],
    side = ph % 2 ? 1 : -1;
  f.x = hero.x + Math.cos(hero.face) * 0.05 * side;
  f.z = hero.z - Math.sin(hero.face) * 0.05 * side;
  f.t = G.now;
  f.w = Math.min(1, hero.wetT / 5);
}
const BURST = [];
function impact(x, y, z, nx, nz) {
  for (let k = 0; k < 26; k++) {
    const a = Math.random() * TAU,
      u = Math.random();
    BURST.push({
      x,
      y,
      z,
      vx: nx * (1 + Math.random() * 2) + Math.cos(a) * 1.4 * u,
      vy: (Math.random() - 0.3) * 2.6,
      vz: nz * (1 + Math.random() * 2) + Math.sin(a) * 1.4 * u,
      life: 0.35 + Math.random() * 0.3
    });
  }
  if (BURST.length > 60) BURST.splice(0, BURST.length - 60);
  Snd.burst(1200, 0.12, 0.25, 'bandpass');
  Snd.tone(320, 90, 0.16, 0.12, 'triangle', false);
}
