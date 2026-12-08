/* Pantalla de carga: una rejilla oscura de píxeles en la que sube una marea tramada según avanza la carga real;
   al llegar al final se resuelve en el primer fotograma del juego.
   El dibujo va en un Worker con OffscreenCanvas porque el juego deja ocupado el hilo principal varios segundos
   seguidos mientras hornea la isla; así la animación no se congela. Si el navegador no tiene eso, se dibuja aquí mismo
   (se verá a saltos, pero se ve). Este mismo archivo hace de página y de Worker.
   Desde el juego: CARGA.listo() → promesa; CARGA.paso(0..1, frase); CARGA.final(ImageBitmap); CARGA.error(texto). */
(() => {
  const PX = 3; // píxeles de pantalla por píxel del mosaico
  const CELDA = 6; // lado de cada píxel de la rejilla (en píxeles del mosaico); es también el primer nivel de REAL
  const REAL = [CELDA, 4, 3, 2, 1]; // tamaños al resolverse en el fotograma real
  const FONDO = [11, 10, 18],
    APAGADO = [16, 15, 25], // la rejilla vacía, apenas se ve
    ESTRELLA = [70, 66, 104],
    MAREA_ARRIBA = [62, 56, 104], // la marea, de arriba (índigo) a abajo (azul verdoso)
    MAREA_ABAJO = [44, 88, 104],
    CRESTA = [150, 160, 206],
    DESTELLO = [226, 230, 250];
  const FUENTE = 'https://cdn.jsdelivr.net/npm/@fontsource/pixelify-sans@5/files/pixelify-sans-latin-';

  /* ---------------- dibujo (igual en el Worker que en la página) ---------------- */
  function motor(mos, txt, op, avisar, fuentes) {
    const mc = mos.getContext('2d'),
      tc = txt.getContext('2d');
    let W = 0,
      H = 0,
      dpr = 1,
      cw = 0,
      ch = 0,
      encendida = null, // cuándo se encendió cada celda (s), o -1
      turnos = null, // en qué punto del progreso se enciende cada una (tramado de Bayer 8×8 con algo de azar)
      ondas = null, // y en cuál pasa al fotograma real (de dentro afuera)
      rejilla = null, // la máscara de huecos entre celdas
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
    let img = null;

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
    // tramado ordenado: los 64 niveles de una matriz de Bayer 8×8 reparten el encendido por toda la pantalla
    const bayer = (x, y) => {
      let v = 0;
      for (let b = 0; b < 3; b++) {
        const xb = (x >> b) & 1,
          yb = (y >> b) & 1;
        v = v * 4 + (((xb ^ yb) << 1) | yb);
      }
      return v;
    };
    function preparar() {
      cw = Math.ceil(W / CELDA);
      ch = Math.ceil(H / CELDA);
      const n = cw * ch,
        viejas = encendida;
      encendida = new Float32Array(n).fill(-1);
      if (viejas) encendida.fill(0); // (al cambiar de tamaño, las ya encendidas siguen encendidas, sin destello)
      turnos = new Float32Array(n);
      ondas = new Float32Array(n);
      for (let j = 0; j < ch; j++)
        for (let i = 0; i < cw; i++) {
          const c = j * cw + i;
          turnos[c] = (bayer(i & 7, j & 7) + 0.5) / 64;
          ondas[c] = Math.min(
            0.999,
            Math.hypot((i + 0.5) / cw - 0.5, ((j + 0.5) / ch - 0.5) * (ch / cw)) * 1.25 + hash(i, j, 37) * 0.3
          );
        }
      rejilla = new OffscreenCanvasOrCanvas(CELDA, CELDA);
      const g = rejilla.getContext('2d');
      g.fillStyle = `rgb(${FONDO})`;
      g.fillRect(0, 0, CELDA, CELDA);
      g.clearRect(1, 1, CELDA - 2, CELDA - 2);
    }
    /* La rejilla: arriba un cielo casi negro con alguna estrella; desde abajo sube una marea de píxeles con el progreso
       (cada celda destella un poco la primera vez que la alcanza); al final, cada celda toma el color del fotograma real. f: hasta dónde ha llegado la onda del final. */
    function pintarRejilla(t, f) {
      if (peq.width !== cw || peq.height !== ch) {
        peq.width = cw;
        peq.height = ch;
        img = null;
      }
      if (!img) img = pc.createImageData(cw, ch);
      const d = img.data,
        real = f >= 0 ? reales.lv[0] : null;
      for (let j = 0; j < ch; j++)
        for (let i = 0; i < cw; i++) {
          const c = j * cw + i,
            p = c * 4;
          let r, g, b;
          if (real && ondas[c] < f) {
            const o = c * 3,
              w = Math.max(0, 1 - (f - ondas[c]) / 0.07) * 0.22;
            r = real.col[o] + (255 - real.col[o]) * w;
            g = real.col[o + 1] + (250 - real.col[o + 1]) * w;
            b = real.col[o + 2] + (235 - real.col[o + 2]) * w;
          } else {
            /* la marea: sube con el progreso, con el borde ondulado y tramado (Bayer) */
            const x = i / cw,
              v = (j + 0.5) / ch,
              nivel = 1.04 - vis * 1.12 + Math.sin(x * 7 + t * 1.1) * 0.018 + Math.sin(x * 15 - t * 0.7) * 0.01,
              q = (v - nivel) / 0.1, // 0 en la línea, 1 ya dentro
              dentro = q > turnos[c];
            if (dentro && encendida[c] < 0) encendida[c] = t;
            if (!dentro) {
              // cielo: la rejilla casi invisible (surge desde el centro al principio) y alguna estrella que titila
              const a = Math.min(1, Math.max(0, (t - ondas[c] * 0.6) / 0.35)),
                h = hash(i, j, 23);
              let k = 0;
              if (h < 0.022) k = 0.5 + 0.5 * Math.sin(t * (0.8 + h * 40) + h * 300);
              r = (FONDO[0] + (APAGADO[0] - FONDO[0]) * a + (ESTRELLA[0] - APAGADO[0]) * k) * a;
              g = (FONDO[1] + (APAGADO[1] - FONDO[1]) * a + (ESTRELLA[1] - APAGADO[1]) * k) * a;
              b = (FONDO[2] + (APAGADO[2] - FONDO[2]) * a + (ESTRELLA[2] - APAGADO[2]) * k) * a;
              if (a < 1) {
                r = Math.max(r, FONDO[0]);
                g = Math.max(g, FONDO[1]);
                b = Math.max(b, FONDO[2]);
              }
            } else {
              const cresta = Math.max(0, 1 - q / 1.6) * 0.45,
                fl = Math.exp(-(t - encendida[c]) * 3.5) * 0.4;
              r = MAREA_ARRIBA[0] + (MAREA_ABAJO[0] - MAREA_ARRIBA[0]) * v;
              g = MAREA_ARRIBA[1] + (MAREA_ABAJO[1] - MAREA_ARRIBA[1]) * v;
              b = MAREA_ARRIBA[2] + (MAREA_ABAJO[2] - MAREA_ARRIBA[2]) * v;
              r += (CRESTA[0] - r) * cresta;
              g += (CRESTA[1] - g) * cresta;
              b += (CRESTA[2] - b) * cresta;
              r += (DESTELLO[0] - r) * fl;
              g += (DESTELLO[1] - g) * fl;
              b += (DESTELLO[2] - b) * fl;
            }
          }
          d[p] = r;
          d[p + 1] = g;
          d[p + 2] = b;
          d[p + 3] = 255;
        }
      pc.putImageData(img, 0, 0);
      mc.imageSmoothingEnabled = false;
      mc.fillStyle = `rgb(${FONDO})`;
      mc.fillRect(0, 0, W, H);
      mc.drawImage(peq, 0, 0, cw * CELDA, ch * CELDA);
      // los huecos entre celdas; al final se cierran mientras entra la imagen
      const hueco = (f >= 0 ? Math.max(0, 1 - f) : 1) * 0.45;
      if (hueco > 0) {
        mc.globalAlpha = hueco;
        mc.fillStyle = mc.createPattern(rejilla, 'repeat');
        mc.fillRect(0, 0, W, H);
        mc.globalAlpha = 1;
      }
    }
    function tamano(o) {
      dpr = o.dpr;
      W = Math.max(8, o.w);
      H = Math.max(8, o.h);
      mos.width = W;
      mos.height = H;
      txt.width = Math.round(o.tw * dpr);
      txt.height = Math.round(o.th * dpr);
      preparar();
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
       queda por debajo de f, con un destello al cambiar. onda: de dentro afuera en vez de al azar. */
    function componer(A, B, f, t, onda) {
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
        u = Math.min(tw / 18, th / 11, 54 * dpr);
      const linea = (s, y, tam, peso, color) => {
        tc.font = `${peso} ${Math.round(tam)}px ${fam}`;
        tc.lineWidth = tam * 0.55; // un halo del color del fondo: el texto queda recortado en la rejilla
        tc.strokeStyle = `rgb(${FONDO})`;
        tc.strokeText(s, cx, y);
        tc.fillStyle = color;
        tc.fillText(s, cx, y);
      };
      const ZWNJ = String.fromCharCode(0x200c); // entre la f y la l: sin la ligadura «fl» de la fuente
      linea('Isla f' + ZWNJ + 'lotante', th * 0.44, u, 700, '#ece9f6');
      linea(frase, th * 0.44 + u * 1.0, u * 0.38, 500, '#a39ebf');
      linea(pct + ' %', th * 0.44 + u * 1.55, u * 0.34, 500, '#7d78a2');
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
        pintarRejilla(t, -1);
        texto(1);
      } else {
        // el fotograma real: primero cada bloque toma su color de verdad y luego se afina hasta el píxel
        const e = (ahora - tFinal) / 1000,
          lv = reales.lv;
        if (e < 0.5) pintarRejilla(t, (e / 0.5) * 1.3);
        else {
          const pasos = lv.length - 1,
            pos = Math.min(pasos, ((e - 0.5) / 0.85) * pasos),
            li = Math.min(pasos - 1, Math.floor(pos));
          if (e < 1.35) componer(lv[li], lv[li + 1], (pos - li) * 1.3, t, true);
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
