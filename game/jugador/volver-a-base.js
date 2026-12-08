/* ======================= volver a base (B) y guardar dónde estabas =======================
   B canaliza 3 s: un círculo de runas bajo los pies, chispas que suben en espiral y una nota más aguda cada poco; al
   acabar, un destello, una columna de luz y apareces en la base. En el aire te quedas flotando mientras canalizas.
   Se cancela al moverte, saltar o usar una habilidad, o pulsando B otra vez.
   Además se guarda (cada 2 s y al cerrar) la última posición pisando suelo, y al cargar el juego apareces ahí. */
const VB = { on: false, t: 0, aire: false, y0: 0, spin: 0, nota: 0, chispa: 0, guardar: 0 },
  VB_DUR = 3,
  VB_COLS = [39, 57, 34, 25], // de blanco a cian y a azul a lo largo de la vida de cada chispa
  VB_NOTAS = [392, 440, 523.3, 587.3, 659.3, 784, 880, 1046.5],
  VB_CANCELA = /^(Key[WASDQEX]|Arrow|Space|Shift|Control)/,
  VB_POS = 'isla-pos';

function vbTecla() {
  if (VB.on) vbCancelar();
  else vbEmpezar();
}
function vbEmpezar() {
  if (MAP.on) return;
  Object.assign(VB, { on: true, t: 0, aire: !hero.ground, y0: hero.y, spin: 0, nota: 0, chispa: 0 });
  hero.vx = hero.vz = 0;
  hero.vy = 0;
  hero.gliding = false;
  document.getElementById('vbar').style.display = 'block';
}
function vbCancelar(silencio = false) {
  if (!VB.on) return;
  VB.on = false;
  document.getElementById('vbar').style.display = 'none';
  if (silencio) return;
  burst([hero.x, hero.y + 0.3, hero.z], 10, 1.2, [34, 25, 53], 0, 0.35);
  Snd.tone(420, 160, 0.22, 0.03, 'triangle');
}
// un anillo de chispas quietas y cortas: dibujado cada fotograma parece un círculo que gira
function vbAnillo(y, r, n, giro, k, cols) {
  for (let i = 0; i < n; i++) {
    if (Math.random() > k) continue;
    const a = giro + (i / n) * TAU;
    fx([hero.x + Math.cos(a) * r, y, hero.z + Math.sin(a) * r], [0, 0.05, 0], 0.07, cols, 0, 0, 0, 2.2);
  }
}
function vbPaso(dt) {
  // guardar la posición de vez en cuando
  VB.guardar -= dt;
  if (VB.guardar <= 0) {
    VB.guardar = 2;
    vbGuardar();
  }
  if (!VB.on) return;
  if (jx || jy) return vbCancelar();
  VB.t += dt;
  const k = Math.min(1, VB.t / VB_DUR);
  if (VB.aire) {
    // flotando: sube un poco y se mece
    hero.vx = hero.vz = hero.vy = 0;
    hero.y = VB.y0 + 0.25 * (1 - Math.pow(1 - k, 2)) + Math.sin(VB.t * 2.6) * 0.05 * Math.min(1, VB.t * 2);
    hero.ground = false;
  }
  const pie = VB.aire ? hero.y - 0.05 : hero.y + 0.03;
  VB.spin += dt * (1.2 + k * 4);
  // runas bajo los pies: dos anillos que giran en sentidos contrarios, cada vez más llenos
  vbAnillo(pie, 0.62, 18, VB.spin, 0.35 + k * 0.65, [57, 34]);
  vbAnillo(pie, 0.36, 10, -VB.spin * 1.4, 0.2 + k * 0.6, [58, 57]);
  // chispas que suben en espiral, más y más deprisa
  VB.chispa -= dt;
  while (VB.chispa <= 0) {
    VB.chispa += 0.05 - k * 0.035;
    const a = VB.spin * 2 + Math.random() * 0.6,
      r = 0.5 - k * 0.2;
    fx(
      [hero.x + Math.cos(a) * r, pie + Math.random() * 0.2, hero.z + Math.sin(a) * r],
      [-Math.sin(a) * 1.1, 1 + k * 1.6, Math.cos(a) * 1.1],
      0.7,
      VB_COLS,
      Math.random() < 0.25 ? 1 : 0,
      0,
      1.2
    );
  }
  // el último medio segundo: la columna de luz
  if (k > 0.83)
    for (let i = 0; i < 3; i++)
      fx(
        [hero.x + rr(0.12), pie + Math.random() * 0.3, hero.z + rr(0.12)],
        [0, 4 + Math.random() * 3, 0],
        0.5,
        [39, 58, 57],
        1,
        0,
        0.5,
        3
      );
  // una nota más aguda cada poco
  while (VB.nota < VB_NOTAS.length && VB.t >= VB.nota * (VB_DUR / VB_NOTAS.length)) {
    const f = VB_NOTAS[VB.nota++];
    Snd.tone(f, f * 1.003, 0.5, 0.022, 'sine');
  }
  document.getElementById('vbarv').style.width = k * 100 + '%';
  if (k >= 1) vbLlegar();
}
function vbLlegar() {
  const de = [hero.x, hero.y + 0.4, hero.z];
  vbCancelar(true);
  burst(de, 40, 3, [39, 57, 34, 25], 1, 0.7, 0, 1.5);
  flash(0.45, 90);
  Object.assign(hero, { x: SPAWN[0], y: GY, z: SPAWN[1], vx: 0, vz: 0, vy: 0, ground: true, gliding: false });
  cam.tx = hero.x;
  cam.tz = hero.z;
  cam.ty = hero.y + 0.35;
  // al llegar: estallido hacia arriba y un acorde
  burst([hero.x, hero.y + 0.2, hero.z], 36, 2.4, [39, 58, 57, 34], 1, 0.8, 1.5, 2);
  vbAnillo(hero.y + 0.03, 0.7, 24, 0, 1, [39, 57]);
  Snd.tone(523.3, 1046.5, 0.7, 0.03, 'sine');
  Snd.tone(659.3, 1318.5, 0.7, 0.022, 'sine');
  Snd.chime();
  VB.guardar = 0;
}
// la posición se guarda solo pisando suelo (así nunca apareces sobre el vacío)
function vbGuardar() {
  if (!G || !hero.ground || VB.on || !(hero.y > -5)) return;
  try {
    localStorage.setItem(
      VB_POS,
      JSON.stringify({ x: +hero.x.toFixed(3), y: +hero.y.toFixed(3), z: +hero.z.toFixed(3), yaw: +cam.yawT.toFixed(3) })
    );
  } catch {
    /* sin almacenamiento: no se guarda */
  }
}
addEventListener('pagehide', vbGuardar);
// al arrancar: vuelve a donde estabas si el sitio sigue siendo suelo firme
function vbCargar() {
  let p = null;
  try {
    p = JSON.parse(localStorage.getItem(VB_POS) || 'null');
  } catch {
    p = null;
  }
  if (!p || ![p.x, p.y, p.z].every(Number.isFinite)) return;
  const suelo = groundAt(p.x, p.z, p.y + 0.5);
  if (suelo === null || Math.abs(suelo - p.y) > 1) return;
  Object.assign(hero, { x: p.x, y: suelo, z: p.z, vx: 0, vz: 0, vy: 0, ground: true });
  cam.tx = hero.x;
  cam.tz = hero.z;
  cam.ty = hero.y + 0.35;
  if (Number.isFinite(p.yaw)) cam.yaw = cam.yawT = p.yaw;
}
