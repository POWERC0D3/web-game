/* efectos compartidos por las habilidades: partículas, pulsos de fuerza en la GPU, destellos, rayos y estallidos */
// comportamientos de las partículas (se combinan sumándolos; 0 = la bolita de siempre)
const FXM = {
  ESTELA: 1, // se estira en la dirección en que va (chispas, gotas)
  REBOTE: 2, // rebota en el suelo
  DERIVA: 4, // va dando bandazos (a = frecuencia, b = fuerza)
  ESPIRAL: 8, // gira alrededor de p (v = [radio, subida, ángulo]; a = giro, b = cuánto se abre)
  HUMO: 16, // crece al envejecer
  HOJA: 32, // cae meciéndose como una hoja (a = frecuencia, b = amplitud)
  TITILA: 64, // brilla y se apaga despacio
  GOTA: 128, // al tocar el suelo salpica y se acaba
  CHISPEA: 256 // parpadea a saltos, como una brasa
};
function fx(p, v, life, cols, tier = 0, g = 0, drag = 0, dens = 2.6, mo = 0, sz = 1, a = 0, b = 0) {
  if (!FXP.life) fxInit();
  const [i0, i1] = FXP.tiers[tier];
  let i = -1;
  for (let k = 0; k < 24; k++) {
    const j = i0 + ((Math.random() * (i1 - i0)) | 0);
    if (FXP.life[j] <= 0) {
      i = j;
      break;
    }
  }
  if (i < 0)
    for (let j = i0; j < i1; j++)
      if (FXP.life[j] <= 0) {
        i = j;
        break;
      }
  if (i < 0) return;
  const q = FXP.st[i];
  q.x = p[0];
  q.y = p[1];
  q.z = p[2];
  q.vx = v[0];
  q.vy = v[1];
  q.vz = v[2];
  q.max = life;
  q.cols = cols;
  q.g = g;
  q.drag = drag;
  q.dens = dens;
  q.mo = mo;
  q.r = FXP.rad[tier] * sz;
  q.a = a;
  q.b = b;
  q.age = 0;
  q.ph = FXP.fase >= 0 ? FXP.fase : Math.random() * TAU;
  q.gy = FXP.gy;
  q.tag = FXP.tag;
  if (mo & FXM.ESPIRAL) {
    q.cx = p[0];
    q.cz = p[2];
    q.rad = v[0];
    q.ang = v[2];
    q.x = p[0] + Math.cos(q.ang) * q.rad;
    q.z = p[2] + Math.sin(q.ang) * q.rad;
  }
  FXP.life[i] = life;
}
// borra (con un fundido corto) las partículas marcadas con una etiqueta
function fxApagar(tag, t = 0.25) {
  if (!FXP.life) return;
  for (let i = 0; i < FXP.n; i++)
    if (FXP.life[i] > t && FXP.st[i].tag === tag) {
      const q = FXP.st[i];
      q.max = t / 0.4; // entra ya en el tramo en que se apaga
      FXP.life[i] = t;
    }
}
function fxUpdate(dt) {
  if (!FXP.life) fxInit();
  const D = G.D,
    i0 = G.fx0;
  for (let i = 0; i < FXP.n; i++) {
    const o = (i0 + i) * 16,
      L = FXP.life[i];
    if (L <= 0) {
      if (D[o + 3] !== 0) D[o + 3] = 0;
      continue;
    }
    const q = FXP.st[i],
      m = q.mo;
    FXP.life[i] = L - dt;
    q.age += dt;
    if (m & FXM.ESPIRAL) {
      q.ang += q.a * dt;
      q.rad = Math.max(0, q.rad + q.b * dt);
      q.vy -= q.g * dt;
      q.vy *= Math.exp(-q.drag * dt);
      q.y += q.vy * dt;
      const nx = q.cx + Math.cos(q.ang) * q.rad,
        nz = q.cz + Math.sin(q.ang) * q.rad;
      if (dt > 0) {
        q.vx = (nx - q.x) / dt;
        q.vz = (nz - q.z) / dt;
      }
      q.x = nx;
      q.z = nz;
    } else {
      q.vy -= q.g * dt;
      const dr = Math.exp(-q.drag * dt);
      q.vx *= dr;
      q.vy *= dr;
      q.vz *= dr;
      if (m & FXM.DERIVA) {
        const w = q.age * q.a + q.ph;
        q.vx += Math.sin(w) * q.b * dt;
        q.vz += Math.cos(w * 1.31 + 1.7) * q.b * dt;
        q.vy += Math.sin(w * 0.77 + 0.4) * q.b * 0.5 * dt;
      }
      let dx = q.vx * dt,
        dz = q.vz * dt;
      if (m & FXM.HOJA) {
        // el vaivén de la hoja: va y viene de lado y frena al cambiar de sentido
        const w = q.age * q.a + q.ph,
          s = Math.cos(w) * q.b * q.a * dt;
        dx += s * Math.cos(q.ph);
        dz += s * Math.sin(q.ph);
      }
      q.x += dx;
      q.y += q.vy * dt;
      q.z += dz;
      if (m & (FXM.REBOTE | FXM.GOTA) && q.y < q.gy && q.vy < 0) {
        q.y = q.gy;
        if (m & FXM.GOTA) {
          FXP.life[i] = 0;
          for (let k = 0; k < 3; k++) {
            const an = Math.random() * TAU,
              s = 0.35 + Math.random() * 0.35;
            fx(
              [q.x, q.gy + 0.01, q.z],
              [Math.cos(an) * s, 0.7 + Math.random() * 0.6, Math.sin(an) * s],
              0.22 + Math.random() * 0.1,
              q.cols,
              0,
              7,
              0,
              q.dens,
              0,
              0.35
            );
          }
          D[o + 3] = 0;
          continue;
        } else {
          q.vy = -q.vy * 0.42;
          q.vx *= 0.62;
          q.vz *= 0.62;
          if (q.vy < 0.25) q.vy = 0;
        }
      }
    }
    const u = 1 - Math.max(0, FXP.life[i]) / q.max,
      c = q.cols[Math.min(q.cols.length - 1, (u * q.cols.length) | 0)];
    let al = FXP.life[i] > 0 ? q.dens * (u < 0.15 ? 0.6 + u * 2.7 : 1 - Math.max(0, u - 0.6) / 0.4) : 0;
    if (m & FXM.TITILA) {
      const s = 0.5 + 0.5 * Math.sin(q.age * (6 + (q.ph % 1) * 5) + q.ph);
      al *= 0.25 + 0.95 * s * s * s;
    }
    if (m & FXM.CHISPEA) al *= Math.random() < 0.18 ? 0.25 : 0.8 + Math.random() * 0.45;
    D[o] = q.x;
    D[o + 1] = q.y;
    D[o + 2] = q.z;
    D[o + 3] = al;
    D[o + 7] = PACK_TODO[c]; // (también los colores de los mapas de arte: PA)
    // forma: bolita (la de siempre), bolita que crece (humo) o estirada en la dirección en que va (chispas, gotas)
    let r = q.r;
    if (m & FXM.HUMO) r *= 1 + 2.2 * u;
    const r2 = r * r;
    let c00 = r2,
      c01 = 0,
      c02 = 0,
      c11 = r2,
      c12 = 0,
      c22 = r2;
    if (m & FXM.ESTELA) {
      const sv = Math.hypot(q.vx, q.vy, q.vz);
      if (sv > 1e-3) {
        const len = r + sv * 0.022,
          k = len * len - r2,
          ux = q.vx / sv,
          uy = q.vy / sv,
          uz = q.vz / sv;
        c00 += k * ux * ux;
        c01 = k * ux * uy;
        c02 = k * ux * uz;
        c11 += k * uy * uy;
        c12 = k * uy * uz;
        c22 += k * uz * uz;
      }
    }
    D[o + 4] = c00;
    D[o + 5] = c01;
    D[o + 6] = c02;
    D[o + 8] = c11;
    D[o + 9] = c12;
    D[o + 10] = c22;
  }
  for (let r = i0 >> 9; r <= (i0 + FXP.n - 1) >> 9; r++) G.stage.rows[r] = 1;
}
// hacia dónde va lo que lanza: hacia su objetivo si lo tiene (LZ.obj; el tuyo, el de Tab: combate/objetivo.js), y
// entonces se gira hacia él; si no, hacia donde mira
function fwd() {
  const o = LZ.obj;
  if (o) {
    const dx = o[0] - LZ.x,
      dz = o[2] - LZ.z,
      l = Math.hypot(dx, dz);
    if (l > 0.05) {
      LZ.face = Math.atan2(dx, dz);
      return [dx / l, dz / l];
    }
  }
  return [Math.sin(LZ.face), Math.cos(LZ.face)];
}
// apuntar en altura: lo que sale hacia delante va también a la altura del objetivo (su centro: LZ.obj).
// objPend(p): cuánto tiene que subir (o bajar) por cada metro en horizontal para llegar desde p (0 sin objetivo; como
// mucho OBJ_PEND, unos 50°). objSube(p, v): la velocidad hacia arriba de algo que va a v m/s en horizontal. Los
// proyectiles la recalculan cada fotograma (si se lanzaron con objetivo: apunta), así que aciertan aunque salte, esté
// en una cuesta o sea más alto o más bajo que tú
const OBJ_PEND = 1.2;
function objPend(p) {
  const o = LZ.obj;
  if (!o) return 0;
  const l = Math.hypot(o[0] - p[0], o[2] - p[2]);
  return l > 0.25 ? clamp((o[1] - p[1]) / l, -OBJ_PEND, OBJ_PEND) : 0;
}
const objSube = (p, v) => objPend(p) * v;
const rr = (a = 1) => (Math.random() - 0.5) * 2 * a;
// ¿se puede lanzar? La recarga (t s), el maná (el de su ficha en el catálogo) y la estamina (st), todo a la vez; si hay
// de todo, lo cobra. Así ninguna se queda a medias (recarga gastada sin maná, o al revés)
function cdOk(id, t, dir = null, st = 0) {
  if (!lzYo()) return true; // (lo de otro jugador: su recarga ya la miró su juego)
  if (G.now < (ABX.cd[id] || 0)) {
    if (G.now - (ABX.fz || -9) > 0.3) {
      ABX.fz = G.now;
      Snd.tone(300, 150, 0.1, 0.02, 'square');
    }
    return false;
  }
  const mana = ABIL[id]?.mana || 0;
  if (!manaHay(mana)) return false;
  if (st && !stHay(st)) {
    Snd.tone(300, 150, 0.1, 0.02, 'square');
    return false;
  }
  manaPagar(mana);
  if (st) stPagar(st, 0.5);
  ABX.cd[id] = G.now + t;
  ABX.cdT[id] = t;
  habAviso(id, 'ya', dir); // (a los demás del online: así toda habilidad con recarga se ve sola en red/habilidades-red.js)
  return true;
}
// pulsos de fuerza en la GPU: tipo 0 empujón, 1 torbellino (levanta), 2 túnel, 3 borrar esfera (cráter)
function pulse(slot, p, R, k, type, dur, dir = [0, 0]) {
  ABX_YO[slot] = { p, R, k: k * LZ_K, type, dur, t: 0, dir }; // (los campos de la GPU son uno: también los de los demás)
}
function flash(a = 0.35, ms = 70) {
  a *= LZ_K; // (el de otro jugador, menos cuanto más lejos)
  if (a < 0.02) return;
  const fl = document.getElementById('flash');
  fl.style.transition = 'none';
  fl.style.opacity = a;
  setTimeout(() => {
    fl.style.transition = 'opacity .25s';
    fl.style.opacity = 0;
  }, ms);
}
function bolt(a, b, cols = [39, 57, 34], n = 26, jag = 0.35) {
  // un rayo hecho de partículas entre dos puntos
  let prev = a;
  for (let k = 1; k <= n; k++) {
    const u = k / n,
      j = Math.sin(u * Math.PI) * jag,
      q = [a[0] + (b[0] - a[0]) * u + rr(j), a[1] + (b[1] - a[1]) * u + rr(j * 0.6), a[2] + (b[2] - a[2]) * u + rr(j)];
    for (let s2 = 0; s2 < 2; s2++) {
      const v = s2 / 2;
      fx(
        [prev[0] + (q[0] - prev[0]) * v, prev[1] + (q[1] - prev[1]) * v, prev[2] + (q[2] - prev[2]) * v],
        [0, 0, 0],
        0.16 + Math.random() * 0.08,
        cols,
        k % 5 ? 0 : 1,
        0,
        0,
        3.2
      );
    }
    prev = q;
  }
}
function burst(p, n, speed, cols, tier = 0, life = 0.6, g = 0, up = 0) {
  for (let k = 0; k < n; k++) {
    const a = Math.random() * TAU,
      e = rr(1),
      s2 = speed * (0.4 + Math.random() * 0.6);
    fx(
      p,
      [Math.cos(a) * s2 * Math.sqrt(1 - e * e), e * s2 * 0.6 + up, Math.sin(a) * s2 * Math.sqrt(1 - e * e)],
      life * (0.6 + Math.random() * 0.6),
      cols,
      tier,
      g,
      1.5
    );
  }
}
