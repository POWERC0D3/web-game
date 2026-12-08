/* Pantalla de carga: un cielo oscuro con alguna estrella y una marea que sube según avanza la carga real. El agua tiene
   física sencilla (una fila de muelles, uno por columna de píxeles, que se contagian el movimiento): las gotas que
   caen y el ratón la agitan. Al llegar al final se resuelve en el primer fotograma del juego.
   El dibujo va en un Worker con OffscreenCanvas, así la animación no se congela aunque el juego esté ocupado
   construyendo la isla. Si el navegador no tiene eso, se dibuja aquí mismo. Este mismo archivo hace de página y de
   Worker. Desde el juego: CARGA.listo() → promesa; CARGA.paso(0..1, frase); CARGA.final(ImageBitmap);
   CARGA.error(texto). */
(() => {
  const PX = 4; // píxeles de pantalla por píxel del dibujo
  const CELDA = 5; // bloques con los que entra el fotograma real (en píxeles del dibujo)
  const REAL = [CELDA, 4, 3, 2, 1]; // y cómo se afina hasta el píxel
  const FUENTE = 'https://cdn.jsdelivr.net/npm/@fontsource/quicksand@5/files/quicksand-latin-';
  const FAMILIA = 'Quicksand';

  /* ---------------- dibujo (igual en el Worker que en la página) ---------------- */
  function motor(mos, txt, op, avisar, fuentes) {
    // la paleta: pocos colores, mezclados con tramado ordenado (como en el pixel art de siempre)
    const P = {
      cielo: [
        [6, 6, 13],
        [9, 9, 19],
        [13, 12, 26],
        [18, 17, 34]
      ],
      estrella: [205, 210, 245],
      estrellaT: [86, 90, 134],
      luna: [238, 234, 214],
      lunaS: [182, 178, 168],
      halo: [26, 26, 48],
      fondo: [26, 33, 64],
      fondoC: [46, 58, 102],
      agua: [
        [84, 128, 190],
        [64, 104, 168],
        [49, 82, 142],
        [37, 62, 116],
        [28, 46, 92],
        [21, 33, 71],
        [15, 23, 52]
      ],
      cresta: [198, 222, 252],
      espuma: [246, 250, 255],
      brillo: [118, 160, 214],
      destello: [176, 210, 248],
      reflejo: [222, 228, 238],
      burbuja: [150, 192, 238]
    };
    const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(q => (q + 0.5) / 16),
      bayer = (x, y) => B4[(y & 3) * 4 + (x & 3)];
    const mc = mos.getContext('2d'),
      tc = txt.getContext('2d');
    let W = 0,
      H = 0,
      dpr = 1,
      N = 0,
      h = null, // cuánto se aparta el agua de su nivel en cada columna (px, hacia abajo)
      v = null, // y a qué velocidad
      ld = null,
      rd = null,
      estrellas = [],
      gotas = [],
      burbujas = [],
      destellos = [],
      marco = null, // la imagen entera, píxel a píxel
      ys = null, // dónde queda la superficie de delante en cada columna
      yb = null, // y la de la ola de detrás
      burbujaT = 0.5,
      cw = 0,
      ch = 0,
      ondas = null, // en qué punto de la onda final entra cada bloque del fotograma real (de dentro afuera)
      reales = null,
      obj = 0, // progreso pedido
      vis = 0, // progreso mostrado (lo sigue suave)
      frase = 'Preparando…',
      t0 = -1,
      tFinal = -1,
      ultimo = 0,
      resto = 0,
      lluvia = 1.2,
      raton = null,
      pintado = false,
      fin = false,
      textoHecho = '';
    const peq = new OffscreenCanvasOrCanvas(1, 1),
      pc = peq.getContext('2d');
    let img = null;

    function OffscreenCanvasOrCanvas(w, h) {
      if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c;
    }
    const hash = (i, j, k) => {
      let x = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647);
      x = Math.imul(x ^ (x >>> 13), 1274126177);
      return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
    };

    function tamano(o) {
      dpr = o.dpr;
      W = Math.max(8, o.w);
      H = Math.max(8, o.h);
      mos.width = W;
      mos.height = H;
      txt.width = Math.round(o.tw * dpr);
      txt.height = Math.round(o.th * dpr);
      N = W;
      marco = mc.createImageData(W, H);
      ys = new Int16Array(N);
      yb = new Int16Array(N);
      destellos = [];
      for (let k = 0; k < Math.round((W * H) / 1400); k++)
        destellos.push({
          x: hash(k, 4, 9) * W,
          dy: 4 + hash(k, 5, 9) * H * 0.45,
          n: 2 + ((hash(k, 6, 9) * 4) | 0),
          f: hash(k, 7, 9) * 60,
          vel: 0.6 + hash(k, 8, 9) * 1.4
        });
      h = new Float32Array(N);
      v = new Float32Array(N);
      ld = new Float32Array(N);
      rd = new Float32Array(N);
      estrellas = [];
      const n = Math.round((W * H) / 2600);
      for (let k = 0; k < n; k++) estrellas.push([hash(k, 1, 9) * W, hash(k, 2, 9) * H * 0.9, hash(k, 3, 9)]);
      cw = Math.ceil(W / CELDA);
      ch = Math.ceil(H / CELDA);
      ondas = new Float32Array(cw * ch);
      for (let j = 0; j < ch; j++)
        for (let i = 0; i < cw; i++)
          ondas[j * cw + i] = Math.min(
            0.999,
            Math.hypot((i + 0.5) / cw - 0.5, ((j + 0.5) / ch - 0.5) * (ch / cw)) * 1.25 + hash(i, j, 37) * 0.3
          );
      textoHecho = '';
      if (reales && reales.bmp) reales = desdeFoto(reales.bmp);
    }

    /* ---- el agua ---- */
    const nivel = () => H * (1 - vis) + 2; // dónde está la superficie en calma (al 100 %, justo arriba)
    const superficie = x => nivel() + h[Math.max(0, Math.min(N - 1, x | 0))];
    function empujar(x, r, fuerza) {
      const a = Math.max(0, Math.floor(x - r)),
        b = Math.min(N - 1, Math.ceil(x + r));
      for (let i = a; i <= b; i++) {
        const d = Math.abs(i - x) / r;
        if (d < 1) v[i] += fuerza * (0.5 + 0.5 * Math.cos(d * Math.PI));
      }
    }
    function salpicar(x, y, n, fuerza, vx = 0) {
      for (let k = 0; k < n && gotas.length < 160; k++)
        gotas.push({
          x: x + (Math.random() - 0.5) * 4,
          y: y - 1,
          vx: vx * 0.25 + (Math.random() - 0.5) * fuerza * 0.6,
          vy: -fuerza * (0.5 + Math.random() * 0.7),
          chica: true
        });
    }
    // un paso de 1/60 s: cada columna vuelve a su nivel como un muelle y contagia su movimiento a las de al lado
    function simular() {
      const K = 0.018,
        D = 0.022,
        S = 0.2;
      for (let i = 0; i < N; i++) {
        v[i] += -K * h[i] - D * v[i];
        h[i] += v[i];
      }
      for (let p = 0; p < 4; p++) {
        for (let i = 0; i < N; i++) {
          if (i > 0) {
            ld[i] = S * (h[i] - h[i - 1]);
            v[i - 1] += ld[i];
          }
          if (i < N - 1) {
            rd[i] = S * (h[i] - h[i + 1]);
            v[i + 1] += rd[i];
          }
        }
        for (let i = 0; i < N; i++) {
          if (i > 0) h[i - 1] += ld[i];
          if (i < N - 1) h[i + 1] += rd[i];
        }
      }
      // burbujas: suben con un vaivén y, al llegar arriba, revientan y levantan un poquito el agua
      for (let k = burbujas.length - 1; k >= 0; k--) {
        const b = burbujas[k];
        b.y -= b.vy;
        b.x += Math.sin(b.y * 0.2 + b.f) * 0.15;
        if (b.y <= superficie(b.x) + 1) {
          empujar(b.x, 2, -0.5 - b.g * 0.4);
          burbujas.splice(k, 1);
        }
      }
      // gotas: caen con gravedad y, al tocar el agua, la hunden un poco
      for (let k = gotas.length - 1; k >= 0; k--) {
        const g = gotas[k];
        g.vy += 0.16;
        g.x += g.vx;
        g.y += g.vy;
        if (g.x < 0 || g.x >= W || g.y > H + 4) {
          gotas.splice(k, 1);
          continue;
        }
        if (g.vy > 0 && g.y >= superficie(g.x)) {
          empujar(g.x, g.chica ? 2.5 : 4, Math.min(5, g.vy * (g.chica ? 0.18 : 0.55)));
          if (!g.chica && g.vy > 2.5) salpicar(g.x, superficie(g.x), 3 + ((Math.random() * 3) | 0), 2.2);
          gotas.splice(k, 1);
        }
      }
    }
    function gota(x) {
      if (gotas.length < 160) gotas.push({ x: x ?? 8 + Math.random() * (W - 16), y: -2, vx: 0, vy: 0.5, chica: false });
    }
    // el ratón: rozando la superficie la arrastra; atravesándola deprisa, salpica
    function moverRaton(x, y, ahora) {
      if (raton && ahora - raton.t < 200) {
        const dx = x - raton.x,
          dy = y - raton.y,
          ys = superficie(x),
          rapido = Math.hypot(dx, dy);
        if (Math.abs(y - ys) < 9 || raton.y < ys !== y < ys) {
          empujar(x, 7, Math.max(-6, Math.min(6, dy * 0.45 + Math.abs(dx) * 0.12)));
          if (raton.y < ys !== y < ys && rapido > 3) salpicar(x, ys, Math.min(9, rapido | 0), 2 + rapido * 0.12, dx);
        }
      }
      raton = { x, y, t: ahora };
    }
    function clic(x) {
      empujar(x, 12, 7);
      salpicar(x, superficie(x), 12, 3.4);
    }

    function pintarAgua(t) {
      const n0 = nivel(),
        d = marco.data,
        hondo = Math.max(24, H - n0);
      for (let x = 0; x < N; x++) {
        ys[x] = Math.round(n0 + h[x] + Math.sin(x * 0.07 + t * 1.1) * 0.6);
        yb[x] = Math.round(n0 - 4 + h[x] * 0.5 + Math.sin(x * 0.045 + t * 0.8) * 2.2 + Math.sin(x * 0.11 - t * 0.5));
      }
      // la luna y su reflejo (si el agua aún no la ha tapado)
      const lr = Math.max(4, Math.round(H * 0.032)),
        lx = Math.round(W * 0.78),
        ly = Math.round(H * 0.19),
        conLuna = ly + lr + 4 < n0,
        fila = Math.floor(t * 5);
      for (let y = 0; y < H; y++) {
        const cielo = (y / H) * 3.3,
          prof = Math.sqrt(Math.max(0, y - n0) / hondo) * 6.2,
          // el reflejo de la luna: rayitas que tiemblan, más anchas cuanto más cerca de ti
          rx = lx + Math.sin(y * 0.35 + t * 2.2) * 1.5,
          rw =
            conLuna && y > n0 + 2 && y < n0 + hondo * 0.55 && (y & 1) === 0 && hash(y, fila, 3) > 0.3
              ? 1 + hash(y, fila, 5) * (2 + (y - n0) * 0.08)
              : -1;
        for (let x = 0; x < W; x++) {
          const sx = ys[x],
            b = bayer(x, y);
          let c;
          if (y < sx) {
            if (y >= yb[x]) c = y === yb[x] ? P.fondoC : P.fondo;
            else {
              let k = cielo | 0;
              if (cielo - k > b) k++;
              c = P.cielo[k > 3 ? 3 : k];
            }
          } else {
            const dd = y - sx;
            if (dd === 0) c = Math.abs(v[x]) > 0.8 ? P.espuma : P.cresta;
            else if (dd === 1 || (dd === 2 && b < 0.5)) c = P.brillo;
            else if (rw > 0 && Math.abs(x - rx) < rw) c = dd < hondo * 0.25 ? P.reflejo : P.brillo;
            else {
              let k = prof | 0;
              if (prof - k > b) k++;
              c = P.agua[k > 6 ? 6 : k];
            }
          }
          const o = (y * W + x) * 4;
          d[o] = c[0];
          d[o + 1] = c[1];
          d[o + 2] = c[2];
          d[o + 3] = 255;
        }
      }
      const px = (x, y, c) => {
        x |= 0;
        y |= 0;
        if (x < 0 || y < 0 || x >= W || y >= H) return;
        const o = (y * W + x) * 4;
        d[o] = c[0];
        d[o + 1] = c[1];
        d[o + 2] = c[2];
      };
      const cielo = (x, y) => x >= 0 && x < W && y < yb[x | 0] && y < ys[x | 0];
      // la luna: un disco con algún cráter y un halo tramado
      if (conLuna)
        for (let y = ly - lr - 3; y <= ly + lr + 3; y++)
          for (let x = lx - lr - 3; x <= lx + lr + 3; x++) {
            if (!cielo(x, y)) continue;
            const r = Math.hypot(x - lx, y - ly);
            if (r <= lr) {
              const u = (x - lx) / lr,
                w = (y - ly) / lr,
                crater =
                  Math.hypot(u + 0.3, w + 0.25) < 0.26 ||
                  Math.hypot(u - 0.15, w - 0.35) < 0.2 ||
                  Math.hypot(u + 0.05, w - 0.05) < 0.13;
              px(x, y, crater || r > lr - 1.2 + u * 1.5 ? P.lunaS : P.luna);
            } else if (r <= lr + 3 && bayer(x, y) < (1 - (r - lr) / 3) * 0.55) px(x, y, P.halo);
          }
      // estrellas que titilan (de dos tonos, sin transparencias)
      for (const [x, y, sv] of estrellas)
        if (cielo(x, y)) px(x, y, Math.sin(t * (0.6 + sv * 1.6) + sv * 40) > 0.1 ? P.estrella : P.estrellaT);
      // destellos bajo la superficie: rayitas que aparecen y se apagan
      for (const g of destellos) {
        if (Math.sin(t * g.vel + g.f) < 0.6) continue;
        const x0 = (g.x + t * g.vel * 2) % W,
          y = Math.round(n0 + g.dy + h[x0 | 0] * 0.4);
        if (y > ys[x0 | 0] + 2) for (let k = 0; k < g.n; k++) px(x0 + k, y, P.destello);
      }
      // burbujas y gotas
      for (const b of burbujas) {
        px(b.x, b.y, P.burbuja);
        if (b.g) {
          px(b.x - 1, b.y + 1, P.burbuja);
          px(b.x + 1, b.y + 1, P.burbuja);
          px(b.x, b.y + 2, P.burbuja);
        }
      }
      for (const g of gotas) {
        px(g.x, g.y, P.cresta);
        if (!g.chica) px(g.x, g.y - 1, P.cresta);
      }
      mc.putImageData(marco, 0, 0);
    }

    /* ---- el final: el fotograma real ---- */
    function desdeFoto(bmp) {
      const out = { bmp, lv: [] };
      for (const s of REAL) {
        const w = Math.ceil(W / s),
          hh = Math.ceil(H / s),
          c = new OffscreenCanvasOrCanvas(w, hh),
          x = c.getContext('2d', { willReadFrequently: true });
        x.imageSmoothingEnabled = s > 1;
        x.imageSmoothingQuality = 'high';
        x.drawImage(bmp, 0, 0, w, hh); // (las celdas del borde quedan algo más anchas: así no hay franja vacía)
        const d = x.getImageData(0, 0, w, hh).data,
          col = new Uint8ClampedArray(w * hh * 3);
        for (let p = 0, q = 0; p < d.length; p += 4, q += 3) {
          col[q] = d[p];
          col[q + 1] = d[p + 1];
          col[q + 2] = d[p + 2];
        }
        out.lv.push({ s, cw: w, ch: hh, col });
      }
      return out;
    }
    function lienzoPeq(w, hh) {
      if (peq.width !== w || peq.height !== hh) {
        peq.width = w;
        peq.height = hh;
        img = null;
      }
      if (!img) img = pc.createImageData(w, hh);
      return img.data;
    }
    // sobre el agua, los bloques del fotograma real van entrando en una onda desde el centro
    function entrarFoto(f) {
      const A = reales.lv[0],
        d = lienzoPeq(cw, ch);
      for (let c = 0; c < cw * ch; c++) {
        const p = c * 4,
          o = c * 3;
        if (ondas[c] >= f) {
          d[p + 3] = 0;
          continue;
        }
        const w = Math.max(0, 1 - (f - ondas[c]) / 0.07) * 0.22;
        d[p] = A.col[o] + (255 - A.col[o]) * w;
        d[p + 1] = A.col[o + 1] + (250 - A.col[o + 1]) * w;
        d[p + 2] = A.col[o + 2] + (235 - A.col[o + 2]) * w;
        d[p + 3] = 255;
      }
      pc.putImageData(img, 0, 0);
      mc.imageSmoothingEnabled = false;
      mc.drawImage(peq, 0, 0, cw * CELDA, ch * CELDA);
    }
    // de un nivel de bloques al siguiente, más fino, también en onda
    function componer(A, B, f, t) {
      const { cw: w, ch: hh, s } = B,
        d = lienzoPeq(w, hh),
        k = A.s / s;
      for (let j = 0; j < hh; j++) {
        const ja = Math.min(A.ch - 1, Math.floor((j + 0.5) / k));
        for (let i = 0; i < w; i++) {
          const ia = Math.min(A.cw - 1, Math.floor((i + 0.5) / k)),
            turno = Math.min(
              0.999,
              Math.hypot((i + 0.5) / w - 0.5, ((j + 0.5) / hh - 0.5) * (hh / w)) * 1.25 + hash(i, j, s * 31 + 7) * 0.3
            ),
            fino = turno < f,
            src = fino ? B : A,
            o = fino ? (j * w + i) * 3 : (ja * A.cw + ia) * 3,
            p = (j * w + i) * 4;
          let r = src.col[o],
            g = src.col[o + 1],
            b = src.col[o + 2];
          const dd = f - turno;
          if (fino && dd < 0.07) {
            const q = (1 - dd / 0.07) * 0.22;
            r += (255 - r) * q;
            g += (250 - g) * q;
            b += (235 - b) * q;
          }
          const ta = hash(ia, ja, A.s);
          if (ta < 0.12) {
            const q = 0.07 * Math.sin(t * 2.4 + ta * 52);
            r *= 1 + q;
            g *= 1 + q;
            b *= 1 + q;
          }
          d[p] = r;
          d[p + 1] = g;
          d[p + 2] = b;
          d[p + 3] = 255;
        }
      }
      pc.putImageData(img, 0, 0);
      mc.imageSmoothingEnabled = false;
      mc.drawImage(peq, 0, 0, w * s, hh * s);
    }

    /* ---- texto: el porcentaje y, debajo, qué se está haciendo ---- */
    function texto(alfa) {
      const pct = Math.min(100, Math.floor(vis * 100)),
        clave = frase + '|' + pct + '|' + alfa.toFixed(2) + '|' + fuentes.ok;
      if (clave === textoHecho) return;
      textoHecho = clave;
      const tw = txt.width,
        th = txt.height;
      tc.clearRect(0, 0, tw, th);
      if (alfa <= 0) return;
      tc.globalAlpha = alfa;
      tc.textAlign = 'center';
      tc.textBaseline = 'middle';
      const fam = fuentes.ok ? `"${FAMILIA}", system-ui, sans-serif` : 'system-ui, sans-serif',
        cx = tw / 2,
        u = Math.min(tw / 22, th / 13, 44 * dpr),
        y = th * 0.42;
      tc.shadowColor = 'rgba(4,4,10,0.55)';
      tc.shadowBlur = 12 * dpr;
      tc.font = `300 ${Math.round(u * 1.5)}px ${fam}`;
      tc.fillStyle = '#eef0fb';
      if ('letterSpacing' in tc) tc.letterSpacing = `${Math.round(u * 0.04)}px`;
      tc.fillText(pct + '%', cx, y);
      tc.font = `500 ${Math.round(u * 0.42)}px ${fam}`;
      tc.fillStyle = '#a9aed2';
      if ('letterSpacing' in tc) tc.letterSpacing = `${Math.round(u * 0.06)}px`;
      tc.fillText(frase, cx, y + u * 1.15);
      tc.shadowBlur = 0;
      tc.globalAlpha = 1;
    }

    function dibujar(ahora) {
      if (fin) return;
      if (t0 < 0) t0 = ahora;
      const dt = Math.min(0.1, (ahora - (ultimo || ahora)) / 1000),
        t = (ahora - t0) / 1000;
      ultimo = ahora;
      vis += (obj - vis) * Math.min(1, dt * (tFinal >= 0 ? 9 : 2.5));
      if (obj - vis < 0.002) vis = obj;
      if (!W) return;
      // la física a paso fijo, para que vaya igual a 60 que a 144 Hz
      resto = Math.min(0.1, resto + dt);
      while (resto >= 1 / 60) {
        resto -= 1 / 60;
        simular();
      }
      // burbujas que suben desde el fondo
      burbujaT -= dt;
      if (burbujaT <= 0 && tFinal < 0 && nivel() < H - 12) {
        burbujaT = 0.25 + Math.random() * 0.6;
        if (burbujas.length < 40)
          burbujas.push({
            x: Math.random() * W,
            y: H + 2,
            vy: 0.25 + Math.random() * 0.35,
            f: Math.random() * 6,
            g: Math.random() < 0.25
          });
      }
      // de vez en cuando cae una gota sola
      lluvia -= dt;
      if (lluvia <= 0 && tFinal < 0) {
        lluvia = 1.4 + Math.random() * 2.2;
        gota();
      }
      // el texto aparece cuando ya hay fuente (o tras un momento, con la del sistema)
      const entra = fuentes.ok || t > 1.2 ? Math.min(1, Math.max(0, (t - 0.15) / 0.6)) : 0;
      if (tFinal < 0) {
        pintarAgua(t);
        texto(entra);
      } else {
        // el fotograma real: los bloques entran en onda sobre el agua y luego se afinan hasta el píxel
        const e = (ahora - tFinal) / 1000,
          lv = reales.lv;
        if (e < 0.5) {
          pintarAgua(t);
          entrarFoto((e / 0.5) * 1.3);
        } else {
          const pasos = lv.length - 1,
            pos = Math.min(pasos, ((e - 0.5) / 0.85) * pasos),
            li = Math.min(pasos - 1, Math.floor(pos));
          if (e < 1.35) componer(lv[li], lv[li + 1], (pos - li) * 1.3, t);
          else {
            // ya es la imagen: se desvanece y debajo queda el juego, que es lo mismo pero vivo
            const a = Math.max(0, 1 - (e - 1.35) / 0.35);
            mc.clearRect(0, 0, W, H);
            mc.globalAlpha = a;
            mc.imageSmoothingEnabled = false;
            mc.drawImage(peq, 0, 0, lv[pasos].cw, lv[pasos].ch);
            mc.globalAlpha = 1;
            if (a <= 0) {
              fin = true;
              avisar({ t: 'fin' });
              return;
            }
          }
        }
        texto(entra * Math.max(0, 1 - e / 0.4));
      }
      if (!pintado) {
        pintado = true;
        avisar({ t: 'pintado' });
      }
    }

    tamano(op);
    return {
      dibujar,
      msg(d) {
        if (d.t === 'p') {
          obj = Math.max(obj, Math.min(1, d.f));
          if (d.x) {
            if (d.x !== frase && tFinal < 0) gota(); // cada paso nuevo deja caer una gota
            frase = d.x;
          }
        } else if (d.t === 'raton') moverRaton(d.x, d.y, performance.now());
        else if (d.t === 'clic') clic(d.x);
        else if (d.t === 'tam') tamano(d);
        else if (d.t === 'final') {
          reales = desdeFoto(d.bmp);
          obj = 1;
          frase = '¡Listo!';
          // espera a que la marea llegue arriba antes de empezar a resolverse
          const esperar = () =>
            vis >= 0.985 ? ((vis = obj = 1), (tFinal = performance.now())) : setTimeout(esperar, 16);
          esperar();
        }
      }
    };
  }

  const fuentesDe = destino => {
    const fuentes = { ok: false };
    try {
      const ff = [300, 500].map(p => new FontFace(FAMILIA, `url(${FUENTE}${p}-normal.woff2)`, { weight: String(p) }));
      Promise.all(ff.map(f => f.load())).then(
        fs => {
          for (const f of fs) destino.add(f);
          fuentes.ok = true;
        },
        () => {}
      );
    } catch {
      /* sin FontFace: la fuente del sistema */
    }
    return fuentes;
  };

  /* ---------------- dentro del Worker ---------------- */
  if (typeof window === 'undefined') {
    let m = null;
    const raf = self.requestAnimationFrame
      ? f => self.requestAnimationFrame(f)
      : f => setTimeout(() => f(performance.now()), 16);
    const bucle = ahora => {
      m.dibujar(ahora);
      self.__fotos = (self.__fotos || 0) + 1;
      raf(bucle);
    };
    self.onmessage = e => {
      const d = e.data;
      if (d.t === 'init') {
        m = motor(d.mos, d.txt, d, x => self.postMessage(x), self.fonts ? fuentesDe(self.fonts) : { ok: false });
        raf(bucle);
      } else if (m) m.msg(d);
    };
    return;
  }

  /* ---------------- en la página ---------------- */
  const load = document.getElementById('load'),
    src = document.currentScript && document.currentScript.src;
  if (!load) return;
  load.classList.add('mosaico');
  const lienzos = () => {
    load.innerHTML = '<canvas id="loadm"></canvas><canvas id="loadt"></canvas>';
    return [load.querySelector('#loadm'), load.querySelector('#loadt')];
  };
  const tam = () => ({
    w: Math.ceil(innerWidth / PX),
    h: Math.ceil(innerHeight / PX),
    tw: innerWidth,
    th: innerHeight,
    dpr: Math.min(2, devicePixelRatio || 1)
  });
  let worker = null,
    local = null,
    listoYa = false,
    alListo = [],
    terminado = false;
  const marcarListo = () => {
    if (listoYa) return;
    listoYa = true;
    // dos fotogramas de la página para que el lienzo ya esté en pantalla antes de que el juego la ocupe
    requestAnimationFrame(() => requestAnimationFrame(() => alListo.splice(0).forEach(f => f())));
  };
  const alAviso = d => {
    if (d.t === 'pintado') marcarListo();
    else if (d.t === 'fin') cerrar();
  };
  function cerrar() {
    if (terminado) return;
    terminado = true;
    if (worker) worker.terminate();
    if (load.isConnected) load.remove();
  }
  function enLocal() {
    if (worker) worker.terminate();
    worker = null;
    const [m, t] = lienzos();
    local = motor(m, t, tam(), alAviso, fuentesDe(document.fonts));
    const bucle = ahora => {
      if (terminado) return;
      local.dibujar(ahora);
      requestAnimationFrame(bucle);
    };
    requestAnimationFrame(bucle);
  }
  try {
    const [m, t] = lienzos();
    if (!src || !m.transferControlToOffscreen || typeof Worker === 'undefined') throw 0;
    worker = new Worker(src);
    worker.onmessage = e => alAviso(e.data);
    worker.onerror = e => {
      e.preventDefault && e.preventDefault();
      if (!listoYa && !terminado) enLocal();
    };
    const om = m.transferControlToOffscreen(),
      ot = t.transferControlToOffscreen();
    worker.postMessage({ t: 'init', mos: om, txt: ot, ...tam() }, [om, ot]);
  } catch {
    enLocal();
  }
  setTimeout(marcarListo, 1500); // por si el Worker no llega a avisar
  const enviar = d => (worker ? worker.postMessage(d) : local && local.msg(d));
  addEventListener('resize', () => enviar({ t: 'tam', ...tam() }));
  // el ratón (o el dedo) sobre la pantalla de carga mueve el agua
  load.addEventListener('pointermove', e => enviar({ t: 'raton', x: e.clientX / PX, y: e.clientY / PX }));
  load.addEventListener('pointerdown', e => enviar({ t: 'clic', x: e.clientX / PX, y: e.clientY / PX }));
  let ultimaFrase = '';
  globalThis.CARGA = {
    listo: () => new Promise(r => (listoYa ? requestAnimationFrame(() => r()) : alListo.push(r))),
    paso(f, frase) {
      const x = frase && frase !== ultimaFrase ? frase : undefined;
      if (x) ultimaFrase = x;
      enviar({ t: 'p', f, x });
    },
    final(bmp) {
      if (terminado) return;
      load.style.background = 'transparent';
      if (!bmp) return cerrar();
      if (worker) worker.postMessage({ t: 'final', bmp }, [bmp]);
      else if (local) local.msg({ t: 'final', bmp });
      setTimeout(cerrar, 6000); // pase lo que pase, que no se quede tapando el juego
    },
    error(texto) {
      if (worker) worker.terminate();
      worker = null;
      terminado = true;
      load.classList.remove('mosaico');
      load.style.background = '';
      load.textContent = texto;
    }
  };
})();
