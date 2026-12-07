/* admin: dibuja encima del juego las cajas de colisión (rojo), el sólido de cada isla (cian) y al personaje (amarillo) */
const hitCv = document.getElementById('hitv'),
  hitCtx = hitCv.getContext('2d');
let hitOn = false;
const contornoPrincipal = (() => {
  const L = [];
  for (let k = 0; k < 96; k++) {
    const a = (k / 96) * TAU,
      ca = Math.cos(a),
      sa = Math.sin(a);
    let r = 0;
    for (let d = 12; d > 0; d -= 0.05)
      if (inIsland(ca * d, sa * d, 0.985)) {
        r = d;
        break;
      }
    L.push([ca * r, sa * r]);
  }
  return L;
})();
function dibujarHitboxes() {
  if (!ADM.hit) {
    if (hitOn) {
      hitCtx.clearRect(0, 0, hitCv.width, hitCv.height);
      hitCv.style.display = 'none';
      hitOn = false;
    }
    return;
  }
  if (!hitOn) {
    hitCv.style.display = 'block';
    hitOn = true;
  }
  const W = (hitCv.width = innerWidth),
    H = (hitCv.height = innerHeight),
    c = hitCtx,
    lejos = GFX.pop + 8;
  c.clearRect(0, 0, W, H);
  c.lineWidth = 1.5;
  const linea = pts => {
    let on = false;
    c.beginPath();
    for (const p of pts) {
      const s = project(p);
      if (!s[2]) {
        on = false;
        continue;
      }
      const x = s[0] * W,
        y = s[1] * H;
      if (on) c.lineTo(x, y);
      else (c.moveTo(x, y), (on = true));
    }
    c.stroke();
  };
  const anillo = (cx, cz, rx, rz, y) => {
    const P = [];
    for (let k = 0; k <= 32; k++) {
      const a = (k / 32) * TAU;
      P.push([cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz]);
    }
    linea(P);
  };
  const cerca = (x, z, r = 0) => Math.hypot(x - hero.x, z - hero.z) - r < lejos;
  // objetos con colisión
  c.strokeStyle = 'rgba(255,70,70,.95)';
  for (const k of COLL) {
    const top = Math.min(k.top, GY + 4),
      bot = top - 0.45;
    if (k.c) {
      if (!cerca(k.c[0], k.c[1])) continue;
      anillo(k.c[0], k.c[1], k.c[2], k.c[2], top);
      anillo(k.c[0], k.c[1], k.c[2], k.c[2], bot);
    } else {
      const [x0, x1, z0, z1] = k.box;
      if (!cerca((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0))) continue;
      for (const y of [top, bot])
        linea([
          [x0, y, z0],
          [x1, y, z0],
          [x1, y, z1],
          [x0, y, z1],
          [x0, y, z0]
        ]);
      for (const [x, z] of [
        [x0, z0],
        [x1, z0],
        [x1, z1],
        [x0, z1]
      ])
        linea([
          [x, top, z],
          [x, bot, z]
        ]);
    }
  }
  // sólido de las islas (canto y panza)
  c.strokeStyle = 'rgba(90,230,255,.9)';
  for (const s of ISLA_SOLIDA) {
    if (s.main) {
      for (const y of [s.top - 0.08, s.bottom])
        linea(contornoPrincipal.concat([contornoPrincipal[0]]).map(([x, z]) => [x, y, z]));
      for (let k = 0; k < contornoPrincipal.length; k += 8) {
        const [x, z] = contornoPrincipal[k];
        linea([
          [x, s.top - 0.08, z],
          [x, s.bottom, z]
        ]);
      }
    } else {
      if (!cerca(s.x, s.z, s.rx)) continue;
      anillo(s.x, s.z, s.rx, s.rz, s.top - 0.08);
      anillo(s.x, s.z, s.rx, s.rz, s.bottom);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU,
          x = s.x + Math.cos(a) * s.rx,
          z = s.z + Math.sin(a) * s.rz;
        linea([
          [x, s.top - 0.08, z],
          [x, s.bottom, z]
        ]);
      }
    }
  }
  // el personaje
  c.strokeStyle = 'rgba(255,230,80,1)';
  anillo(hero.x, hero.z, 0.14, 0.14, hero.y);
  anillo(hero.x, hero.z, 0.14, 0.14, hero.y + CUERPO);
}
