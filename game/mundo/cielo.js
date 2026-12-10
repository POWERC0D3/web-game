/* tinte del cielo, niebla y estrellas según la hora y el clima (barato: se hace en la composición de la página) */
const hudClock = document.getElementById('hudclock'),
  skyEl = document.getElementById('sky'),
  tintEl = document.getElementById('tint'),
  fogEl = document.getElementById('fog'),
  clockEl = document.getElementById('clock');
function applySky(t) {
  const k = skyAt(WX.day),
    dark = 1 - WX.rain * 0.25 - WX.fog * 0.1,
    m = k.mul.map(v => Math.round(v * dark));
  G.tintM = m;
  // iluminación nueva (admin → Estilo): la luz la ponen los shaders; aquí no se pinta tinte ni charcos de luz encima
  const luzNueva = ESTILO.luz.on;
  {
    const nw = clamp(G.nightWas ?? 0, 0, 1),
      lamp = nw > 0.15 && GFX.lights && MAP.e < 0.5 && !luzNueva,
      spots = [],
      glows = [];
    // de noche, farolillos, hogueras y velas del altar abren un charco de luz cálida en el tinte (se ve claramente lo que tienen alrededor)
    if (lamp) {
      const LS = [
        ...DEAD_TIPS.map((d, k) => [d[0], d[1] - 0.26, d[2], 2.8, [255, 196, 120], k]),
        ...GEYSERS.map(([gx, gz, gy], k) => [gx, gy + 0.3, gz, 2.0, [255, 160, 90], k + 9]),
        [C[0], GY + 0.7, C[2] - 0.9, 1.5, [255, 205, 140], 20]
      ];
      for (const [x, y, z, rad, col, k] of LS) {
        // las hogueras alumbran mientras su isla esté cargada; lo de la isla principal, según la distancia
        if (k >= 9 && k < 20 ? ISL[k - 8].st === 'hidden' : Math.hypot(x - RC.tx, z - RC.tz) > radioCarga() + 2)
          continue;
        const a = project([x, y, z]);
        if (!a[2] || a[0] < -0.4 || a[0] > 1.4 || a[1] < -0.4 || a[1] > 1.4) continue;
        const b = project([x, y + 0.75, z]),
          ppu = (Math.abs(a[1] - b[1]) * innerHeight) / 0.75,
          fl = 0.86 + 0.1 * Math.sin(t * 9 + k * 2.3) + 0.05 * Math.sin(t * 23 + k),
          kk = nw * 0.9 * fl,
          R = rad * ppu * (0.95 + 0.05 * fl);
        if (R < 4) continue;
        glows.push(
          `radial-gradient(circle ${(R * 0.85).toFixed(0)}px at ${(a[0] * innerWidth).toFixed(0)}px ${(a[1] * innerHeight).toFixed(0)}px, rgba(${col},${(0.62 * kk).toFixed(3)}) 0%, rgba(${col},${(0.26 * kk).toFixed(3)}) 45%, rgba(${col},0) 100%)`
        );
        const w = [255, 238, 210].map((v, i) => Math.round(lerp(m[i], v, kk))),
          w2 = [255, 170, 110].map((v, i) => Math.round(lerp(m[i], v, kk * 0.45)));
        spots.push(
          `radial-gradient(circle ${R.toFixed(0)}px at ${(a[0] * innerWidth).toFixed(0)}px ${(a[1] * innerHeight).toFixed(0)}px, rgba(${w},1) 0%, rgba(${w2},0.75) 40%, rgba(${m},0) 100%)`
        );
      }
    }
    if (lamp) {
      const a = project([hero.x, hero.y + 0.3, hero.z]),
        b = project([hero.x, hero.y + 1.05, hero.z]),
        ppu = (Math.abs(a[1] - b[1]) * innerHeight) / 0.75,
        fl = FL.v ?? 1;
      const R = (1.5 + 0.25 * fl) * ppu,
        k = nw * (0.55 + 0.45 * fl),
        w = CH.glow.map((v, i) => Math.round(lerp(m[i], v, k))),
        w2 = [255, 190, 140].map((v, i) => Math.round(lerp(m[i], v, k * 0.45)));
      spots.push(
        `radial-gradient(circle ${R.toFixed(0)}px at ${(a[0] * innerWidth).toFixed(0)}px ${(a[1] * innerHeight).toFixed(0)}px, rgb(${w}) 0%, rgb(${w2}) 45%, rgb(${m}) 100%)`
      );
      tintEl.style.background = spots.join(',');
    } else tintEl.style.background = luzNueva ? '#fff' : `rgb(${m[0]},${m[1]},${m[2]})`;
    const gs = glows.join(',');
    if (gs !== G.glowBg) {
      G.glowBg = gs;
      glowEl.style.background = gs || 'none';
    }
  }
  // (dentro de la capa de nubes de la bajada, del color de la nube: mundo/bajada.js)
  G.sky = bajadaCielo(k.bg.map((v, i) => (v / 255) * (1 - WX.rain * 0.3) * (luzNueva ? m[i] / 255 : 1)));
  const sunny = clamp(1 - Math.abs(WX.day - 0.3) / 0.16, 0, 1) * (1 - WX.rain) * (1 - WX.fog);
  canvas.style.filter = `brightness(${(k.lum * (1 - WX.rain * 0.12) * (1 + sunny * 0.06) * bajadaLuz()).toFixed(3)}) saturate(${(1 - WX.fog * 0.35 + sunny * 0.08).toFixed(3)}) contrast(${(1 + sunny * 0.06).toFixed(3)})`;
  fogEl.style.opacity = (WX.fog * 0.55).toFixed(3);
  if (G.fr % 20 === 0) {
    const night =
        WX.day > 0.6 || WX.day < 0.1
          ? 1
          : WX.day > 0.52
            ? (WX.day - 0.52) / 0.08
            : WX.day < 0.16
              ? 1 - (WX.day - 0.1) / 0.06
              : 0,
      D = G.D;
    if (G.starForce || Math.abs(night - (G.nightWas ?? -1)) > 0.02) {
      G.starForce = 0;
      G.nightWas = night;
      for (let k = 0; k < G.moonA.length; k++) {
        const o = (G.moon0 + k) * 16;
        D[o + 7] = hash(k, 5) < night ? G.moonB[k] : G.moonA[k];
      }
      for (let r = G.moon0 >> 9; r <= (G.moon0 + G.moonA.length) >> 9; r++) G.stage.rows[r] = 1;
      for (let i = G.star0; i < G.sea0; i++)
        D[i * 16 + 3] = G.starA[i - G.star0] * night * (1 - WX.fog * 0.8) * (1 - MAP.e);
      for (let i = G.sea0; i < G.sea1; i++) D[i * 16 + 3] = G.seaA[i - G.sea0] * (0.22 + 0.78 * (1 - night));
      for (let r = G.star0 >> 9; r <= (G.sea1 - 1) >> 9; r++) G.stage.rows[r] = 1;
    }
    /* las nubes de abajo derivan despacio */
    {
      const cl = G.sea,
        dx = Math.sin(t * 0.013) * 1.2 + t * 0.04;
      for (let k = 0; k < cl.length; k++) {
        const o = (G.sea0 + k) * 16,
          c = cl[k];
        let x = c[0] + dx;
        x = ((((x + 34) % 68) + 68) % 68) - 34;
        D[o] = x;
      }
      for (let r = G.sea0 >> 9; r <= (G.sea1 - 1) >> 9; r++) G.stage.rows[r] = 1;
    }
  }
  clockEl.textContent = `Ahora: ${PHASE(WX.day)} · ${WX.state}`;
  hudClock.textContent = `${PHASE(WX.day)} · ${WX.state} · ${biomeAt(hero.x, hero.z)}`;
}
