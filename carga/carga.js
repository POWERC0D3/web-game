/* Pantalla de carga: un mosaico de píxeles con los colores de la isla que se va afinando con la carga real y acaba
   resolviéndose en el primer fotograma del juego.
   El dibujo va en un Worker con OffscreenCanvas porque el juego deja ocupado el hilo principal varios segundos
   seguidos mientras hornea la isla; así la animación no se congela. Si el navegador no tiene eso, se dibuja aquí mismo
   (se verá a saltos, pero se ve). Este mismo archivo hace de página y de Worker.
   Desde el juego: CARGA.listo() → promesa; CARGA.paso(0..1, frase); CARGA.final(ImageBitmap); CARGA.error(texto). */
(() => {
  const PX = 3; // píxeles de pantalla por píxel del mosaico
  const CARGANDO = [40, 32, 24, 16, 12, 8, 6]; // tamaños de bloque mientras carga (en píxeles del mosaico)
  const REAL = [6, 4, 3, 2, 1]; // y al resolverse en el fotograma real
  const FONDO = [5, 4, 10];
  const FUENTE = 'https://cdn.jsdelivr.net/npm/@fontsource/pixelify-sans@5/files/pixelify-sans-latin-';

  /* ---------------- dibujo (igual en el Worker que en la página) ---------------- */
  function motor(mos, txt, op, avisar, fuentes) {
    const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const PAL = {
      cielo: ['#3f6f8c', '#4f84a0', '#6699b2', '#80adc0', '#9cc2cc', '#bcd7d8', '#dce9e4'].map(hex),
      nube: ['#c9dcdc', '#e4efec', '#f6faf6'].map(hex),
      hierba: ['#22402b', '#2e5930', '#43733a', '#5e8f42', '#84ae4f'].map(hex),
      tierra: ['#33251f', '#4d3429', '#6b4833', '#8a6446'].map(hex),
      piedra: ['#57536a', '#77738a', '#9a96a8', '#c2bfcb'].map(hex),
      agua: ['#2f5566', '#4d7f8f', '#79a9b2', '#c4dcdc'].map(hex),
      pino: ['#13241c', '#1b3424', '#27482d'].map(hex)
    };
    const mc = mos.getContext('2d'),
      tc = txt.getContext('2d');
    let W = 0,
      H = 0,
      dpr = 1,
      niveles = [], // por tamaño: { s, cw, ch, col: Uint8ClampedArray (rgb por celda) }
      reales = null,
      obj = 0, // progreso pedido
      vis = 0, // progreso mostrado (lo sigue suave)
      frase = 'Preparando…',
      t0 = -1,
      tFinal = -1,
      ultimo = 0,
      pintado = false,
      fin = false,
      textoHecho = '';
    const peq = new OffscreenCanvasOrCanvas(1, 1),
      pc = peq.getContext('2d');

    function OffscreenCanvasOrCanvas(w, h) {
      if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c;
    }
    const hash = (i, j, k) => {
      let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647);
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
    const ruido = (x, y) => {
      const xi = Math.floor(x),
        yi = Math.floor(y),
        fx = x - xi,
        fy = y - yi,
        sx = fx * fx * (3 - 2 * fx),
        sy = fy * fy * (3 - 2 * fy),
        a = hash(xi, yi, 7),
        b = hash(xi + 1, yi, 7),
        c = hash(xi, yi + 1, 7),
        d = hash(xi + 1, yi + 1, 7);
      return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    };

    /* La isla soñada: cielo, nubes, la isla con sus pinos, la capilla, el río y la cascada, y dos islitas.
       x en alturas de pantalla desde el centro, y de 0 (arriba) a 1 (abajo). Devuelve [familia, tono]. */
    function escena(x, y) {
      const n = ruido(x * 9 + 3, y * 9) * 0.6 + ruido(x * 23, y * 23 + 5) * 0.4;
      // pinos
      for (const [px, base, h] of [
        [-0.24, 0.6, 0.17],
        [-0.17, 0.585, 0.21],
        [-0.29, 0.62, 0.13],
        [0.19, 0.585, 0.19],
        [0.26, 0.605, 0.15],
        [0.12, 0.6, 0.12]
      ]) {
        const top = base - h;
        if (y > top && y < base) {
          const hw = ((y - top) / h) * h * 0.22;
          if (Math.abs(x - px) < hw) return ['pino', y - top < h * 0.35 ? 2 : x < px ? 0 : 1];
        }
      }
      // capilla
      if (Math.abs(x + 0.02) < 0.045 && y > 0.5 && y < 0.585) return ['piedra', x < -0.02 ? 2 : 1];
      if (y > 0.445 && y <= 0.5 && Math.abs(x + 0.02) < (y - 0.445) * 1.1) return ['tierra', 2];
      // cascada
      if (Math.abs(x - 0.36 - Math.sin(y * 30) * 0.004) < 0.012 && y > 0.62 && y < 0.93)
        return ['agua', n > 0.55 ? 3 : 2];
      // la isla: su cara de arriba
      const rx = 0.46,
        ry = 0.075,
        dx = x / rx,
        dy = (y - 0.615) / ry;
      if (dx * dx + dy * dy < 1 + (n - 0.5) * 0.25) {
        if (Math.abs(dy + 0.15 + dx * 0.6) < 0.16 && dx > -0.2) return ['agua', dx > 0.5 ? 2 : 1];
        return ['hierba', Math.max(0, Math.min(4, Math.round(3.4 - (dy + 1) * 1.6 + (n - 0.5) * 2)))];
      }
      // y su panza de roca
      if (y > 0.615 && y < 0.98) {
        const f = (y - 0.615) / 0.365,
          hw = rx * Math.pow(1 - f, 1.35) * (0.9 + n * 0.25);
        if (Math.abs(x) < hw) {
          const capa = Math.floor(f * 6 + n * 1.6);
          return capa % 3 === 2 ? ['piedra', 0] : ['tierra', Math.max(0, 3 - Math.floor(f * 3.5 + n))];
        }
      }
      // islitas
      for (const [ix, iy, r] of [
        [-0.72, 0.43, 0.1],
        [0.78, 0.36, 0.08]
      ]) {
        const ex = (x - ix) / r,
          ey = (y - iy) / (r * 0.28);
        if (ex * ex + ey * ey < 1) return ['hierba', ey < 0 ? 3 : 2];
        if (y > iy && y < iy + r * 0.9 && Math.abs(x - ix) < r * Math.pow(1 - (y - iy) / (r * 0.9), 1.4))
          return ['tierra', 1];
      }
      // nubes
      const nb = ruido(x * 4.2 + 11, y * 10) * 0.7 + ruido(x * 11, y * 22) * 0.3;
      if (y > 0.1 && y < 0.42 && nb > 0.66 - Math.abs(y - 0.26) * 0.4)
        return ['nube', nb > 0.74 ? 2 : nb > 0.7 ? 1 : 0];
      return ['cielo', Math.max(0, Math.min(6, Math.floor((y / 0.62) * 6.5 + (n - 0.5) * 1.2)))];
    }
    function nivel(s) {
      const cw = Math.ceil(W / s),
        ch = Math.ceil(H / s),
        col = new Uint8ClampedArray(cw * ch * 3);
      for (let j = 0; j < ch; j++)
        for (let i = 0; i < cw; i++) {
          const x = ((i + 0.5) * s - W / 2) / H,
            y = ((j + 0.5) * s) / H,
            [fam, k] = escena(x, y),
            pal = PAL[fam],
            r = hash(i, j, s),
            kk = Math.max(0, Math.min(pal.length - 1, k + (s >= 12 ? (r < 0.18 ? -1 : r > 0.84 ? 1 : 0) : 0))),
            c = pal[kk],
            o = (j * cw + i) * 3;
          col[o] = c[0];
          col[o + 1] = c[1];
          col[o + 2] = c[2];
        }
      return { s, cw, ch, col };
    }
    function tamano(o) {
      dpr = o.dpr;
      W = Math.max(8, o.w);
      H = Math.max(8, o.h);
      mos.width = W;
      mos.height = H;
      txt.width = Math.round(o.tw * dpr);
      txt.height = Math.round(o.th * dpr);
      niveles = CARGANDO.map(nivel);
      textoHecho = '';
      if (reales && reales.bmp) reales = desdeFoto(reales.bmp);
    }
    function desdeFoto(bmp) {
      const out = { bmp, lv: [] };
      for (const s of REAL) {
        const cw = Math.ceil(W / s),
          ch = Math.ceil(H / s),
          c = new OffscreenCanvasOrCanvas(cw, ch),
          x = c.getContext('2d', { willReadFrequently: true });
        x.imageSmoothingEnabled = s > 1;
        x.imageSmoothingQuality = 'high';
        // la foto ocupa la pantalla entera: (cw·s, ch·s) es algo más que W×H, así que se encaja en W×H
        x.drawImage(bmp, 0, 0, cw, ch); // (las celdas del borde quedan algo más anchas: así no hay franja vacía)
        const d = x.getImageData(0, 0, cw, ch).data,
          col = new Uint8ClampedArray(cw * ch * 3);
        for (let p = 0, q = 0; p < d.length; p += 4, q += 3) {
          col[q] = d[p];
          col[q + 1] = d[p + 1];
          col[q + 2] = d[p + 2];
        }
        out.lv.push({ s, cw, ch, col });
      }
      return out;
    }

    /* Un paso del mosaico: el nivel grueso A y el fino B; cada celda fina pasa de A a B cuando su turno (al azar)
       queda por debajo de f, con un destello al cambiar. aparece: las celdas del principio surgen de la nada. */
    let img = null;
    function componer(A, B, f, t, aparece, onda) {
      const { cw, ch, s } = B;
      if (peq.width !== cw || peq.height !== ch) {
        peq.width = cw;
        peq.height = ch;
        img = null;
      }
      if (!img) img = pc.createImageData(cw, ch);
      const d = img.data,
        k = A.s / s;
      for (let j = 0; j < ch; j++) {
        const ja = Math.min(A.ch - 1, Math.floor((j + 0.5) / k));
        for (let i = 0; i < cw; i++) {
          const ia = Math.min(A.cw - 1, Math.floor((i + 0.5) / k)),
            turno = onda
              ? Math.min(
                  0.999,
                  Math.hypot((i + 0.5) / cw - 0.5, ((j + 0.5) / ch - 0.5) * (ch / cw)) * 1.25 +
                    hash(i, j, s * 31 + 7) * 0.3
                )
              : hash(i, j, s * 31 + 7),
            fino = turno < f,
            src = fino ? B : A,
            o = fino ? (j * cw + i) * 3 : (ja * A.cw + ia) * 3,
            p = (j * cw + i) * 4;
          let r = src.col[o],
            g = src.col[o + 1],
            b = src.col[o + 2];
          // destello: las que acaban de cambiar brillan un momento
          const dd = f - turno;
          if (fino && dd < 0.07) {
            const w = (1 - dd / 0.07) * (onda ? 0.22 : 0.55);
            r += (255 - r) * w;
            g += (250 - g) * w;
            b += (235 - b) * w;
          }
          // un titileo suave en unas pocas
          const ta = hash(ia, ja, A.s);
          if (ta < 0.12) {
            const w = 0.07 * Math.sin(t * 2.4 + ta * 52);
            r *= 1 + w;
            g *= 1 + w;
            b *= 1 + w;
          }
          if (aparece < 1) {
            const ap = hash(ia, ja, 3) - aparece;
            if (ap > 0) {
              r = FONDO[0];
              g = FONDO[1];
              b = FONDO[2];
            } else if (ap > -0.08) {
              const w = 1 + ap / 0.08;
              r += (255 - r) * w * 0.6;
              g += (250 - g) * w * 0.6;
              b += (235 - b) * w * 0.6;
            }
          }
          d[p] = r;
          d[p + 1] = g;
          d[p + 2] = b;
          d[p + 3] = 255;
        }
      }
      pc.putImageData(img, 0, 0);
      mc.imageSmoothingEnabled = false;
      mc.drawImage(peq, 0, 0, cw * s, ch * s);
    }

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
      tc.lineJoin = 'round';
      const fam = fuentes.ok ? '"Pixelify Sans", monospace' : 'monospace',
        cx = tw / 2,
        u = Math.min(tw / 14, th / 9, 72 * dpr);
      const linea = (s, y, tam, peso, color) => {
        tc.font = `${peso} ${Math.round(tam)}px ${fam}`;
        tc.lineWidth = Math.max(3, tam * 0.22);
        tc.strokeStyle = 'rgba(5,4,10,0.82)';
        tc.strokeText(s, cx, y);
        tc.fillStyle = color;
        tc.fillText(s, cx, y);
      };
      const ZWNJ = String.fromCharCode(0x200c); // entre la f y la l: sin la ligadura «fl» de la fuente
      linea('Isla f' + ZWNJ + 'lotante', th * 0.24, u, 700, '#fbf3dc');
      linea(frase, th * 0.24 + u * 0.95, u * 0.36, 500, '#ece8fa');
      linea(pct + ' %', th * 0.24 + u * 1.45, u * 0.3, 500, '#c9c3f2');
      tc.globalAlpha = 1;
    }

    function dibujar(ahora) {
      if (fin) return;
      if (t0 < 0) t0 = ahora;
      const dt = Math.min(0.1, (ahora - (ultimo || ahora)) / 1000),
        t = (ahora - t0) / 1000;
      ultimo = ahora;
      vis += (obj - vis) * Math.min(1, dt * (tFinal >= 0 ? 9 : 3.5));
      if (obj - vis < 0.002) vis = obj;
      if (!W) return;
      if (tFinal < 0) {
        // cargando: de bloques grandes a pequeños según el progreso
        const L = niveles.length - 1,
          pos = Math.min(L, vis * L * 1.04),
          li = Math.min(L - 1, Math.floor(pos));
        componer(niveles[li], niveles[li + 1], pos - li, t, Math.min(1, t / 0.9));
        texto(1);
      } else {
        // el fotograma real: primero cada bloque toma su color de verdad y luego se afina hasta el píxel
        const e = (ahora - tFinal) / 1000,
          lv = reales.lv,
          ultimoGrueso = niveles[niveles.length - 1];
        if (e < 0.5) componer(ultimoGrueso, lv[0], (e / 0.5) * 1.3, t, 1, true);
        else {
          const pasos = lv.length - 1,
            pos = Math.min(pasos, ((e - 0.5) / 0.85) * pasos),
            li = Math.min(pasos - 1, Math.floor(pos));
          if (e < 1.35) componer(lv[li], lv[li + 1], (pos - li) * 1.3, t, 1, true);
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
        texto(Math.max(0, 1 - e / 0.4));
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
          if (d.x) frase = d.x;
        } else if (d.t === 'tam') tamano(d);
        else if (d.t === 'final') {
          reales = desdeFoto(d.bmp);
          obj = 1;
          frase = '¡Listo!';
          // espera a que el mosaico llegue al final antes de empezar a resolverse
          const esperar = () =>
            vis >= 0.985 ? ((vis = obj = 1), (tFinal = performance.now())) : setTimeout(esperar, 16);
          esperar();
        }
      }
    };
  }

  /* ---------------- dentro del Worker ---------------- */
  if (typeof window === 'undefined') {
    const fuentes = { ok: false };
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
        m = motor(d.mos, d.txt, d, x => self.postMessage(x), fuentes);
        raf(bucle);
        try {
          const ff = [
            new FontFace('Pixelify Sans', `url(${FUENTE}700-normal.woff2)`, { weight: '700' }),
            new FontFace('Pixelify Sans', `url(${FUENTE}500-normal.woff2)`, { weight: '500' })
          ];
          Promise.all(ff.map(f => f.load())).then(
            fs => {
              for (const f of fs) self.fonts.add(f);
              fuentes.ok = true;
            },
            () => {}
          );
        } catch {
          /* sin fuentes en el Worker: monospace */
        }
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
    const [m, t] = lienzos(),
      fuentes = { ok: false };
    document.fonts &&
      document.fonts.load('700 20px "Pixelify Sans"').then(
        () => (fuentes.ok = true),
        () => {}
      );
    local = motor(m, t, tam(), alAviso, fuentes);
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
  addEventListener('resize', () => {
    const d = { t: 'tam', ...tam() };
    if (worker) worker.postMessage(d);
    else if (local) local.msg(d);
  });
  const enviar = d => (worker ? worker.postMessage(d) : local && local.msg(d));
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
