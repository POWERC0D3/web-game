/* Todas son del que lanza (LZ, ABX: combate/lanzador.js): tu personaje o, en el online, otro jugador, que las
   repite igual en tu pantalla (red/habilidades-red.js). */
/* --- Shift --- */
function castDash(id, dir) {
  const f = (id === 'grapple' && LZ.obj) || !dir ? fwd() : dir, // (la enredadera, a tu objetivo si lo tienes)
    l = Math.hypot(f[0], f[1]) || 1,
    d = [f[0] / l, f[1] / l];
  if (id === 'blink') {
    if (!cdOk('blink', 0.9, d)) return;
    const a = [LZ.x, LZ.y + 0.35, LZ.z];
    let x = LZ.x,
      z = LZ.z;
    for (let k = 0; k < 16; k++) {
      const tx = x + d[0] * 0.2,
        tz = z + d[1] * 0.2,
        [cx, cz] = collide(tx, tz);
      if (Math.hypot(cx - tx, cz - tz) > 1e-4) break;
      x = tx;
      z = tz;
    }
    burst(a, 22, 2.5, [36, 62, 39], 0, 0.5);
    LZ.x = x;
    LZ.z = z;
    LZ.face = Math.atan2(d[0], d[1]);
    const b = [x, LZ.y + 0.35, z];
    burst(b, 22, 2.2, [39, 62, 36], 0, 0.5);
    for (let k = 0; k < 14; k++) {
      const u = k / 13;
      fx([a[0] + (b[0] - a[0]) * u, a[1], a[2] + (b[2] - a[2]) * u], [0, 0.3, 0], 0.35 + u * 0.2, [62, 36, 61], 1);
    }
    Snd.tone(1600, 300, 0.18, 0.04, 'sine');
    Snd.burst(4000, 0.12, 0.08, 'highpass');
  }
  if (id === 'comet') {
    if (!cdOk('comet', 1.2, d, 10)) return;
    ABX.comet = 0.32;
    ABX.cdir = d;
    LZ.face = Math.atan2(d[0], d[1]);
    Snd.burst(500, 0.5, 0.25, 'lowpass');
    Snd.tone(200, 900, 0.3, 0.05, 'sawtooth');
  }
  if (id === 'grapple') {
    if (!cdOk('grapple', 1.2, d, 10)) return;
    let L = 6.5;
    for (let s2 = 0.4; s2 < 6.5; s2 += 0.2) {
      const x = LZ.x + d[0] * s2,
        z = LZ.z + d[1] * s2,
        [cx, cz] = collide(x, z);
      if (Math.hypot(cx - x, cz - z) > 1e-4) {
        L = s2 - 0.3;
        break;
      }
    }
    const tx = LZ.x + d[0] * L,
      tz = LZ.z + d[1] * L,
      ty = Math.max(LZ.y, groundAt(tx, tz, LZ.y + 3) ?? LZ.y) + 0.35;
    ABX.grap = { a: [LZ.x, LZ.y, LZ.z], b: [tx, ty, tz], t: 0, dur: 0.42 };
    LZ.face = Math.atan2(d[0], d[1]);
    for (let k = 0; k < 24; k++) {
      const u = k / 23;
      fx(
        [LZ.x + d[0] * L * u, LZ.y + 0.5 + Math.sin(u * Math.PI) * 0.4, LZ.z + d[1] * L * u],
        [0, 0, 0],
        0.4 + u * 0.15,
        [33, 13, 12],
        k % 3 ? 0 : 1
      );
    }
    Snd.tone(300, 900, 0.18, 0.05, 'triangle');
    Snd.burst(2200, 0.15, 0.08, 'bandpass');
  }
  if (id === 'ascend') {
    if (!cdOk('ascend', 1.4, d, 12)) return;
    LZ.vy = 6.4;
    LZ.vx += d[0] * 2.5;
    LZ.vz += d[1] * 2.5;
    LZ.ground = false;
    for (let k = 0; k < 30; k++) {
      const a = (k / 30) * TAU;
      fx(
        [LZ.x + Math.cos(a) * 0.3, LZ.y + 0.05, LZ.z + Math.sin(a) * 0.3],
        [Math.cos(a) * 3, 0.4, Math.sin(a) * 3],
        0.45,
        [39, 58, 55],
        0,
        0,
        3
      );
    }
    pulse('p4', [LZ.x, LZ.y + 0.2, LZ.z], 1.2, 0.5, 0, 0.35); // aparta un poco (sin torbellino), lo más flojo
    Snd.burst(1200, 0.4, 0.15, 'bandpass');
    Snd.tone(300, 1200, 0.35, 0.04, 'triangle');
  }
}
/* --- Ctrl --- */
function castDodge(id, dir) {
  const f = fwd();
  if (id === 'shadow') {
    if (!cdOk('shadow', 1.3, null, 10)) return;
    ABX.shadow = 0.75;
    burst([LZ.x, LZ.y + 0.3, LZ.z], 26, 1.4, [53, 4, 1], 1, 0.7, -0.4);
    Snd.burst(300, 0.5, 0.2, 'lowpass');
    Snd.tone(500, 120, 0.4, 0.03, 'sine');
  }
  if (id === 'backflip') {
    if (!LZ.ground || !cdOk('backflip', 0.8, null, 10)) return;
    LZ.flip = 0.55;
    LZ.vy = 4.3;
    LZ.vx = -f[0] * 4.6;
    LZ.vz = -f[1] * 4.6;
    LZ.ground = false;
    burst([LZ.x, LZ.y + 0.05, LZ.z], 12, 1.5, [55, 58, 39], 0, 0.4);
    Snd.swish();
    Snd.jump();
  }
}
/* --- clic izquierdo --- */
function castBasic(id) {
  const f = fwd(),
    h = [LZ.x + f[1] * 0.12 + f[0] * 0.25, LZ.y + 0.48, LZ.z - f[0] * 0.12 + f[1] * 0.25];
  if (id === 'bolt') {
    if (!cdOk('bolt', 0.35)) return;
    let L = 5.5;
    for (let s2 = 0.3; s2 < 5.5; s2 += 0.2) {
      const x = LZ.x + f[0] * s2,
        z = LZ.z + f[1] * s2,
        [cx, cz] = collide(x, z);
      if (Math.hypot(cx - x, cz - z) > 1e-4) {
        L = s2;
        break;
      }
    }
    const o = LZ.obj,
      e = [LZ.x + f[0] * L, LZ.y + 0.4, LZ.z + f[1] * L];
    if (o) {
      // (hacia su altura; y si está más cerca que el alcance, acaba en él)
      const lo = Math.hypot(o[0] - LZ.x, o[2] - LZ.z);
      if (lo < L) e.splice(0, 3, o[0], o[1], o[2]);
      else e[1] = lerp(h[1], o[1], L / lo);
    }
    ABX.relampago = { a: h, b: e, t: 0 };
    mobGolpeLinea(h, e, 0.3, 2, { empuje: 3 });
    setTimeout(() => bolt(h, e, [57, 39, 34], 20, 0.45), 60);
    burst(e, 18, 2.8, [39, 57, 34], 0, 0.35);
    flash(0.18, 40);
    Snd.burst(3200, 0.25, 0.25, 'bandpass');
    Snd.burst(120, 0.35, 0.25, 'lowpass');
    Snd.tone(1800, 200, 0.15, 0.03, 'square');
  }
  if (id === 'boomerang') {
    if (ABX.boom || !cdOk('boomerang', 0.3)) return;
    ABX.boom = { p: h.slice(), d: f, t: 0, apunta: !!LZ.obj };
    Snd.tone(600, 1200, 0.25, 0.04, 'triangle');
  }
  if (id === 'stars') {
    if (!cdOk('stars', 0.5)) return;
    // (en arco: con objetivo, el arco que cae en él)
    const o = LZ.obj,
      tv = o ? clamp(Math.hypot(o[0] - h[0], o[2] - h[2]) / 9, 0.08, 0.8) : 0,
      vy = o ? clamp((o[1] - h[1] + 1.5 * tv * tv) / tv, -6, 6) : 0.6;
    for (const sp of [-0.36, -0.18, 0, 0.18, 0.36]) {
      const a = LZ.face + sp;
      ABX.proj.push({
        p: h.slice(),
        v: [Math.sin(a) * 9, vy, Math.cos(a) * 9],
        t: 0,
        ph: Math.random() * TAU,
        star: true
      });
    }
    Snd.tone(1200, 2000, 0.12, 0.03, 'sine');
    Snd.tone(1500, 2400, 0.1, 0.02, 'sine');
  }
  if (id === 'arcane') {
    if (!cdOk('arcane', 0.45)) return;
    for (const sp of [-0.28, 0, 0.28]) {
      const a = LZ.face + sp;
      ABX.proj.push({
        p: h.slice(),
        v: [Math.sin(a) * 7, objSube(h, 7), Math.cos(a) * 7],
        t: 0,
        ph: Math.random() * TAU,
        apunta: !!LZ.obj
      });
    }
    Snd.tone(700, 1400, 0.12, 0.04, 'triangle');
    Snd.tone(900, 1800, 0.12, 0.03, 'triangle');
  }
}
/* --- clic derecho (mantener) --- */
function holdStart(id) {
  if (lzYo() && !manaHay((ABIL[id]?.manaS || 0) * 0.25)) return; // (sin maná para un momento, ni empieza)
  ABX.hold = id;
  habAviso(id, 'mantener');
  ABX.holdT = 0;
  if (id === 'dragon') Snd.burst(400, 0.6, 0.18, 'lowpass');
  if (id === 'barrier') Snd.tone(220, 440, 0.4, 0.04, 'sine');
  if (id === 'frost') Snd.burst(5000, 0.5, 0.1, 'highpass');
}
function holdEnd() {
  if (ABX.hold) habAviso(ABX.hold, 'soltar');
  if (ABX.hold === 'barrier') Snd.tone(440, 220, 0.25, 0.03, 'sine');
  ABX.hold = null;
}
/* --- Q / E --- */
function castMagic(id) {
  if (ABIL[id]?.tinte) return magiaLanzar(id);
  const f = fwd();
  if (id === 'meteor') {
    if (!cdOk('meteor', 2.2)) return;
    const [tx, tz] = objDestino(4.5, 12),
      ty = groundAt(tx, tz, LZ.y + 3) ?? LZ.y;
    ABX.meteors.push({ t: 0, a: [tx - f[0] * 3 - 2, ty + 10, tz - f[1] * 3 - 1.5], b: [tx, ty, tz] });
    Snd.tone(1200, 200, 0.8, 0.04, 'sawtooth');
  }
  if (id === 'fireball') {
    if (!cdOk('fireball', 0.9)) return;
    const h = [LZ.x + f[0] * 0.4, LZ.y + 0.45, LZ.z + f[1] * 0.4];
    ABX.fball = { p: h, v: [f[0] * 8, objSube(h, 8), f[1] * 8], t: 0, apunta: !!LZ.obj };
    Snd.burst(500, 0.4, 0.2, 'lowpass');
    Snd.tone(200, 400, 0.3, 0.05, 'sawtooth');
  }
  if (id === 'roots') {
    if (!cdOk('roots', 1.6)) return;
    ABX.roots = { o: [LZ.x, LZ.y, LZ.z], d: f, t: 0, n: 0 };
  }
  if (id === 'frostnova') {
    if (!cdOk('frostnova', 2)) return;
    ABX.nova = { p: [LZ.x, LZ.y, LZ.z], t: 0 };
    Snd.burst(5000, 0.6, 0.12, 'highpass', true);
    Snd.tone(1800, 600, 0.5, 0.04, 'sine');
  }
  if (id === 'leafstorm') {
    if (!cdOk('leafstorm', 2.6)) return;
    ABX.leaf = { p: [LZ.x + f[0], LZ.y, LZ.z + f[1]], d: f, t: 0 };
    Snd.burst(1400, 1.2, 0.12, 'bandpass', true);
  }
  if (id === 'geyser') {
    if (!cdOk('geyser', 2.5)) return;
    const [gx, gz] = objDestino(2.2, 8);
    ABX.geys.push({ t: 0, p: [gx, groundAt(gx, gz, LZ.y + 3) ?? LZ.y, gz] });
    Snd.burst(900, 0.8, 0.2, 'bandpass');
    Snd.tone(150, 600, 0.6, 0.05, 'sine');
  }
}
/* --- X --- */
function castUlt(id) {
  if (ABIL[id]?.tinte) return magiaLanzar(id);
  if (id === 'storm') {
    if (!cdOk('storm', 10)) return;
    ABX.storm = 6.5;
    ABX.stormT = 0;
    flash(0.4, 80);
    Snd.burst(80, 2.5, 0.35, 'lowpass', true);
    Snd.tone(110, 55, 2, 0.06, 'sawtooth');
  }
  if (id === 'singularity') {
    if (!cdOk('singularity', 12)) return;
    const [x, z] = objDestino(4, 10);
    ABX.sing = { p: [x, (groundAt(x, z, LZ.y + 3) ?? LZ.y) + 1.1, z], t: 0 };
    flash(0.25, 60);
    Snd.tone(90, 40, 2.5, 0.12, 'sine', false);
    Snd.burst(120, 2.5, 0.2, 'lowpass', true);
  }
  if (id === 'phoenix') {
    if (!cdOk('phoenix', 12)) return;
    ABX.phoenix = 7.5;
    LZ.vy = Math.max(LZ.vy, 4.5);
    LZ.ground = false;
    LZ.gliding = false;
    flash(0.3, 60);
    burst([LZ.x, LZ.y + 0.4, LZ.z], 50, 3.5, [32, 31, 46, 30], 1, 0.8);
    Snd.tone(300, 1200, 0.6, 0.06, 'sawtooth');
    Snd.burst(600, 1, 0.3, 'bandpass', true);
  }
}
