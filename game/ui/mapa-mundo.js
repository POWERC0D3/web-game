/* ---- mapa del mundo: en un terreno grande, el mapa es una imagen 2D ----
   Un mundo (o el banco) no se puede dibujar entero en 3D: al abrir el mapa estando en uno, encima de la vista sale una
   imagen hecha desde los datos del terreno, un píxel por metro. Cada celda se pinta con su material (en rampas de la
   paleta, con sombreado por la pendiente y tramado), el agua por su hondo, los pinos, las rocas y las cosas con luz.
   Los datos salen de la celda cargada, de su región si está editada (se leen las que falten al abrir el mapa) o del
   generador. Se va dibujando poco a poco, desde donde estás hacia fuera, y se guarda: lo que se edita
   (T.mapaCambios, lo apunta terAvisar en mundo/terreno.js) se vuelve a pintar al abrir el mapa otra vez.
   Gira con la cámara (arriba es hacia donde mira), como la vista 3D de la que sale. Arrastrar lo mueve, la rueda hacia
   atrás aleja hasta ver el mundo entero y hacia delante acerca; ya en el zoom de partida, cierra el mapa. Doble clic:
   volver a ti. */
const MM = {
  on: false, // la imagen 2D se está viendo (MAP.e alto y en un terreno con límites)
  T: null, // el terreno del que es la imagen
  img: null, // su lienzo: un píxel cada MM.s metros
  ctx: null,
  s: 1,
  N: 0, // celdas por lado
  P: 16, // píxeles por celda
  hecha: null, // Uint8Array: celda ya pintada
  cola: [],
  hechas: 0,
  vx: 0, // centro de la vista (m)
  vz: 0,
  z: 1, // píxeles de pantalla por metro
  z0: 1,
  abierto: false, // (para saber cuándo se abre)
  arr: null, // arrastre en curso
  cel: null // celda de trabajo para el generador
};
const MM_RAMPAS = {
  hierba: ['#1e3a2e', '#28492f', '#325a36', '#3e6b3e', '#4c7c46'],
  prado: ['#294b33', '#38603b', '#477343', '#57864c', '#6a9a56'],
  tierra: ['#3d2a2c', '#4f3632', '#634538', '#785640'],
  roca: ['#3e375c', '#4e466e', '#625a84', '#7a7299', '#948db0'],
  camino: ['#4e466e', '#645c86', '#7d76a0', '#9c95bb'],
  arenisca: ['#553a36', '#784a34', '#9a5a32', '#b87848']
};
const MM_AGUA = ['#16365a', '#1f4a78', '#2c6194'],
  MM_FONDO = '#121c28',
  MM_BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const mmHex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const MM_RGB = {
  rampas: TER_MATS.map(m => (MM_RAMPAS[m.nombre] || MM_RAMPAS.hierba).map(mmHex)),
  agua: MM_AGUA.map(mmHex)
};

// el lienzo de la pantalla (encima de la vista; el letrero del mapa queda por encima)
const mmLienzo = document.createElement('canvas');
mmLienzo.id = 'mapam';
mmLienzo.style.cssText =
  'position:fixed;inset:0;width:100%;height:100%;z-index:4;opacity:0;pointer-events:none;image-rendering:pixelated;cursor:grab';
document.body.appendChild(mmLienzo);
const mmCtx = mmLienzo.getContext('2d');

// el terreno con límites en el que estás (o null)
function mmTerreno() {
  const T = terrenoEn(hero.x, hero.z);
  return T && T.limites ? T : null;
}
function mmGenerador(T) {
  if (T.mundo) return T.mundo.gen;
  return typeof BANCO !== 'undefined' && T === BANCO.T ? BANCO.gen : null;
}
// empezar la imagen de un terreno
function mmPreparar(T) {
  const [i0, j0, i1, j1] = T.limites,
    N = Math.max(i1 - i0, j1 - j0),
    lado = N * TER_CELDA;
  MM.T = T;
  MM.N = N;
  MM.s = lado > 2048 ? 2 : 1;
  MM.P = TER_CELDA / MM.s;
  MM.img = document.createElement('canvas');
  MM.img.width = MM.img.height = N * MM.P;
  MM.ctx = MM.img.getContext('2d');
  MM.ctx.fillStyle = MM_FONDO;
  MM.ctx.fillRect(0, 0, MM.img.width, MM.img.height);
  MM.hecha = new Uint8Array(N * N);
  MM.hechas = 0;
  MM.cola = [];
  T.mapaCambios = new Set();
}
// la cola: todas las celdas sin pintar (y las cambiadas), de la más cercana a ti a la más lejana
function mmOrdenar() {
  const T = MM.T,
    [i0, j0] = T.limites,
    hx = (hero.x - T.x) / TER_CELDA - i0,
    hz = (hero.z - T.z) / TER_CELDA - j0;
  for (const k of T.mapaCambios) {
    const [cx, cz] = k.split(',').map(Number),
      q = cx - i0 + (cz - j0) * MM.N;
    if (q >= 0 && q < MM.hecha.length && MM.hecha[q]) {
      MM.hecha[q] = 0;
      MM.hechas--;
    }
  }
  T.mapaCambios.clear();
  const L = [];
  for (let q = 0; q < MM.hecha.length; q++) if (!MM.hecha[q]) L.push(q);
  const d = q => ((q % MM.N) + 0.5 - hx) ** 2 + (Math.floor(q / MM.N) + 0.5 - hz) ** 2;
  L.sort((a, b) => d(a) - d(b));
  MM.cola = L;
}
// los datos de una celda para pintarla: la cargada, la editada de su región o la del generador. 'espera' si su región
// aún se está leyendo; null si no hay de dónde sacarla
function mmDatos(T, cx, cz) {
  const k = terClave(cx, cz),
    c = T.celdas.get(k);
  if (c) return c;
  const W = T.mundo;
  if (W) {
    const rk = mundoRegion(cx, cz).join(','),
      r = W.regiones.get(rk);
    if (r === null || W.leyendo.has(rk)) {
      if (r === null) mundoLeerRegion(W, rk);
      return 'espera';
    }
    const e = r instanceof Map && r.get(k);
    if (e) return e;
  }
  const g = mmGenerador(T);
  if (!g) return null;
  const P = (TER_N + 1) * (TER_N + 1);
  const w = (MM.cel ||= { alt: new Float32Array(P), mat: new Uint8Array(P), agua: null, piezas: [], cosas: [] });
  Object.assign(w, { cx, cz, agua: null, piezas: [], cosas: [] });
  genCelda(g, T, w);
  return w;
}
// pintar una celda en la imagen
function mmPintar(T, cx, cz, c) {
  const P = MM.P,
    s = MM.s,
    Q = TER_N + 1,
    px0 = (cx - T.limites[0]) * P,
    pz0 = (cz - T.limites[1]) * P,
    im = MM.ctx.createImageData(P, P),
    o = im.data,
    A = c.alt,
    G = (a, b) => A[Math.min(TER_N, Math.max(0, a)) + Math.min(TER_N, Math.max(0, b)) * Q],
    y0 = (MM.T.mundo && MM.T.mundo.meta.y) || GY;
  for (let j = 0; j < P; j++)
    for (let i = 0; i < P; i++) {
      const a = Math.min(TER_N, Math.round(((i + 0.5) * s) / TER_PASO)),
        b = Math.min(TER_N, Math.round(((j + 0.5) * s) / TER_PASO)),
        h = A[a + b * Q],
        gx = (G(a + 1, b) - G(a - 1, b)) / (2 * TER_PASO),
        gz = (G(a, b + 1) - G(a, b - 1)) / (2 * TER_PASO),
        ag = c.agua ? c.agua[a + b * Q] : NaN,
        u = (i + px0) & 3,
        v = (j + pz0) & 3,
        dith = (MM_BAYER[u + v * 4] + 0.5) / 16 - 0.5;
      let col;
      if (ag > h + 0.02) {
        const hondo = ag - h;
        col = MM_RGB.agua[hondo > 0.28 ? 0 : hondo > 0.12 ? 1 : 2];
      } else {
        // (luz de arriba a la izquierda de la imagen: lo que sube hacia +x o +z la mira)
        const R = MM_RGB.rampas[c.mat[a + b * Q]] || MM_RGB.rampas[0],
          sh = 0.5 + (gx + gz) * 0.75 + (h - y0) * 0.035;
        col = R[Math.max(0, Math.min(R.length - 1, Math.floor(sh * R.length + dith * 0.9)))];
      }
      const k = (i + j * P) * 4;
      o[k] = col[0];
      o[k + 1] = col[1];
      o[k + 2] = col[2];
      o[k + 3] = 255;
    }
  MM.ctx.putImageData(im, px0, pz0);
  // las piezas y las cosas con luz, encima (solo dentro de su celda)
  const x0 = T.x + cx * TER_CELDA,
    z0 = T.z + cz * TER_CELDA,
    X = MM.ctx;
  X.save();
  X.beginPath();
  X.rect(px0, pz0, P, P);
  X.clip();
  const punto = (x, z, col, r) => {
    const u = px0 + Math.floor((x - x0) / s),
      v = pz0 + Math.floor((z - z0) / s);
    X.fillStyle = col;
    X.fillRect(u - r, v - r, 2 * r + 1, 2 * r + 1);
  };
  for (const p of c.piezas || []) {
    const n = p.proto || '';
    if (n.startsWith('pino')) {
      punto(p.x, p.z, '#0f1d17', 1);
      punto(p.x - 0.5, p.z - 0.5, '#21392a', 0);
    } else if (n.startsWith('roca')) punto(p.x, p.z, '#8b84a8', 0);
    else punto(p.x, p.z, '#c9a27a', 0);
  }
  for (const d of c.cosas || [])
    if (d.tipo === 'ent' && (d.proto === 'farol' || d.proto === 'hoguera'))
      punto(d.x, d.z, d.proto === 'farol' ? '#ffd27a' : '#ff8a3a', 0);
  X.restore();
}
// pintar celdas de la cola durante unos ms
function mmAvanzar(ms) {
  const T = MM.T,
    t0 = performance.now();
  let esperas = 0;
  while (MM.cola.length && performance.now() - t0 < ms && esperas < MM.cola.length) {
    const q = MM.cola.shift(),
      cx = T.limites[0] + (q % MM.N),
      cz = T.limites[1] + Math.floor(q / MM.N),
      c = mmDatos(T, cx, cz);
    if (c === 'espera') {
      MM.cola.push(q); // (su región aún se lee: luego)
      esperas++;
      continue;
    }
    if (c) mmPintar(T, cx, cz, c);
    MM.hecha[q] = 1;
    MM.hechas++;
  }
}

/* ---------------- la vista ---------------- */
function mapaMundoPaso() {
  const T = MAP.e > 0.3 && !ED.on ? mmTerreno() : null;
  if (!T) {
    if (MM.on || MM.abierto) mmLienzo.style.opacity = 0;
    mmLienzo.style.pointerEvents = 'none';
    MM.on = MM.abierto = false;
    MM.arr = null;
    return;
  }
  const W = innerWidth,
    H = innerHeight;
  if (!MM.abierto) {
    // se abre: imagen del terreno (nueva si es otro), lo cambiado otra vez a la cola y la vista en ti
    if (MM.T !== T || !MM.img) mmPreparar(T);
    mmOrdenar();
    MM.abierto = true;
    MM.vx = hero.x;
    MM.vz = hero.z;
    MM.z0 = MM.z = Math.min(W, H) / 150;
  }
  mmAvanzar(MAP.e > 0.9 ? 10 : 6);
  const a = smooth01((MAP.e - 0.55) / 0.35);
  MM.on = a > 0.5;
  mmLienzo.style.opacity = a;
  mmLienzo.style.pointerEvents = a > 0.5 ? 'auto' : 'none';
  if (a <= 0) return;
  const dpr = Math.min(2, devicePixelRatio || 1);
  if (mmLienzo.width !== Math.round(W * dpr) || mmLienzo.height !== Math.round(H * dpr)) {
    mmLienzo.width = Math.round(W * dpr);
    mmLienzo.height = Math.round(H * dpr);
  }
  const X = mmCtx,
    yaw = RC.yaw,
    [i0, j0] = T.limites,
    ox = T.x + i0 * TER_CELDA,
    oz = T.z + j0 * TER_CELDA,
    lado = MM.N * TER_CELDA;
  X.setTransform(dpr, 0, 0, dpr, 0, 0);
  X.imageSmoothingEnabled = false;
  X.fillStyle = MM_FONDO;
  X.fillRect(0, 0, W, H);
  // (pantalla = girar por yaw lo relativo al centro: arriba es hacia donde mira la cámara)
  X.save();
  X.translate(W / 2, H / 2);
  X.scale(MM.z, MM.z);
  X.rotate(yaw);
  X.translate(ox - MM.vx, oz - MM.vz);
  X.drawImage(MM.img, 0, 0, lado, lado);
  X.strokeStyle = 'rgba(244,230,200,.35)';
  X.lineWidth = 1.5 / MM.z;
  X.strokeRect(0, 0, lado, lado);
  X.restore();
  const aPantalla = (x, z) => {
    const dx = x - MM.vx,
      dz = z - MM.vz,
      c = Math.cos(yaw),
      s = Math.sin(yaw);
    return [W / 2 + (dx * c - dz * s) * MM.z, H / 2 + (dx * s + dz * c) * MM.z];
  };
  // tú: una flecha hacia donde miras
  {
    const [x, y] = aPantalla(hero.x, hero.z),
      f = hero.face,
      dx = Math.sin(f),
      dz = Math.cos(f),
      c = Math.cos(yaw),
      s = Math.sin(yaw),
      ux = dx * c - dz * s,
      uy = dx * s + dz * c,
      r = 9;
    X.beginPath();
    X.moveTo(x + ux * r, y + uy * r);
    X.lineTo(x - ux * r * 0.6 - uy * r * 0.65, y - uy * r * 0.6 + ux * r * 0.65);
    X.lineTo(x - ux * r * 0.25, y - uy * r * 0.25);
    X.lineTo(x - ux * r * 0.6 + uy * r * 0.65, y - uy * r * 0.6 - ux * r * 0.65);
    X.closePath();
    X.fillStyle = '#ffd98a';
    X.strokeStyle = '#2a1a12';
    X.lineWidth = 2;
    X.stroke();
    X.fill();
  }
  // el nombre, la escala, el norte y lo que falta por dibujar
  X.font = "13px 'Pixelify Sans', ui-monospace, monospace";
  X.textBaseline = 'top';
  const texto = (t, x, y, col = '#f4e6c8') => {
    X.fillStyle = 'rgba(18,12,10,.75)';
    const w = X.measureText(t).width;
    X.fillRect(x - 6, y - 4, w + 12, 21);
    X.fillStyle = col;
    X.fillText(t, x, y);
  };
  const nombre = (MAPAS[mapaEn(hero.x, hero.z)] || {}).nombre || T.nombre;
  texto(nombre, 20, 20, '#ffd98a');
  const falta = MM.cola.length;
  if (falta) texto(`Dibujando el mapa… ${Math.floor((MM.hechas / MM.hecha.length) * 100)} %`, 20, 48);
  {
    const objetivo = 140 / MM.z,
      m = [5, 10, 20, 50, 100, 200, 500, 1000, 2000].find(v => v >= objetivo * 0.6) || 2000,
      w = m * MM.z,
      x = W - 26 - w,
      y = H - 40;
    X.fillStyle = 'rgba(18,12,10,.75)';
    X.fillRect(x - 6, y - 22, w + 12, 34);
    X.fillStyle = '#f4e6c8';
    X.fillRect(x, y + 2, w, 3);
    X.fillRect(x, y - 2, 2, 8);
    X.fillRect(x + w - 2, y - 2, 2, 8);
    X.fillText(m >= 1000 ? `${m / 1000} km` : `${m} m`, x, y - 18);
  }
  {
    // el norte (−z): una aguja en la esquina
    const cx = W - 40,
      cy = 44,
      nx = Math.sin(yaw),
      ny = -Math.cos(yaw);
    X.fillStyle = 'rgba(18,12,10,.75)';
    X.beginPath();
    X.arc(cx, cy, 20, 0, TAU);
    X.fill();
    X.strokeStyle = '#f4e6c8';
    X.lineWidth = 2;
    X.beginPath();
    X.moveTo(cx - nx * 12, cy - ny * 12);
    X.lineTo(cx + nx * 12, cy + ny * 12);
    X.stroke();
    X.fillStyle = '#ffd98a';
    X.textAlign = 'center';
    X.textBaseline = 'middle';
    X.fillText('N', cx + nx * 15, cy + ny * 15 - 1);
    X.textAlign = 'left';
    X.textBaseline = 'top';
  }
}
// arrastrar mueve la vista; la rueda acerca y aleja (y cierra en el zoom de partida); doble clic, volver a ti
mmLienzo.addEventListener('pointerdown', e => {
  if (!MM.on) return;
  e.preventDefault();
  MM.arr = { x: e.clientX, y: e.clientY };
  mmLienzo.setPointerCapture(e.pointerId);
  mmLienzo.style.cursor = 'grabbing';
});
mmLienzo.addEventListener('pointermove', e => {
  if (!MM.arr) return;
  const sx = (e.clientX - MM.arr.x) / MM.z,
    sy = (e.clientY - MM.arr.y) / MM.z,
    c = Math.cos(RC.yaw),
    s = Math.sin(RC.yaw);
  MM.vx -= sx * c + sy * s;
  MM.vz -= -sx * s + sy * c;
  MM.arr = { x: e.clientX, y: e.clientY };
});
const mmSoltar = () => {
  MM.arr = null;
  mmLienzo.style.cursor = 'grab';
};
mmLienzo.addEventListener('pointerup', mmSoltar);
mmLienzo.addEventListener('pointercancel', mmSoltar);
mmLienzo.addEventListener('dblclick', () => {
  MM.vx = hero.x;
  MM.vz = hero.z;
  MM.z = MM.z0;
});
mmLienzo.addEventListener(
  'wheel',
  e => {
    e.preventDefault();
    if (!MM.on || !MM.T) return;
    const now = performance.now(),
      zMin = Math.min(innerWidth, innerHeight) / (MM.N * TER_CELDA * 1.15);
    if (e.deltaY < 0) {
      if (MM.z >= MM.z0 * 0.999) mapaSalir(now);
      else {
        MM.z = Math.min(MM.z0, MM.z * 1.2);
        MAP.t = now;
      }
    } else {
      MM.z = Math.max(Math.min(zMin, MM.z0), MM.z / 1.2);
      MAP.t = now;
    }
  },
  { passive: false }
);
