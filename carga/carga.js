/* Pantalla de carga: un cielo oscuro con alguna estrella y una marea que sube según avanza la carga real. El agua tiene
   física sencilla (una fila de muelles, uno por columna de píxeles, que se contagian el movimiento): las gotas que
   caen y el ratón la agitan. Al llegar al final se resuelve en el primer fotograma del juego.
   El dibujo va en un Worker con OffscreenCanvas, así la animación no se congela aunque el juego esté ocupado
   construyendo la isla. Si el navegador no tiene eso, se dibuja aquí mismo. En el agua flota un barquito con uno, dos o
   tres personajes (al azar) y de vez en cuando pasa algo: ver «el barquito». Este mismo archivo hace de página y de
   Worker. Desde el juego: CARGA.listo() → promesa; CARGA.paso(0..1, frase); CARGA.final(ImageBitmap);
   CARGA.error(texto). */
(() => {
  const PX = 4; // píxeles de pantalla por píxel del dibujo
  const CELDA = 5; // bloques con los que entra el fotograma real (en píxeles del dibujo)
  const REAL = [CELDA, 4, 3, 2, 1]; // y cómo se afina hasta el píxel
  // letra: Pixelify Sans (la de la interfaz del juego), en sus pesos más finos: pixelada pero limpia
  const FUENTE = 'https://cdn.jsdelivr.net/npm/@fontsource/pixelify-sans@5/files/pixelify-sans-latin-';
  const FAMILIA = 'Pixelify Sans';
  // novedades: se leen bajo el agua mientras carga. Salen solas de los commits y del CHANGELOG (estilo notas de
  // parche): scripts/novedades.mjs las deja en carga/novedades.json en cada build
  const ETIQUETA = {
    New: '#7fc79a',
    Fix: '#e08a8a',
    Buff: '#8fd0c6',
    Nerf: '#d6a0b8',
    Change: '#d9b46a',
    Visual: '#b49ae0',
    Perf: '#8ab4e6',
    Audio: '#8ab4e6',
    UI: '#8ab4e6'
  };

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
      sol: [255, 244, 200],
      solS: [255, 208, 120],
      solH: [255, 226, 150],
      solH2: [236, 200, 150],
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
    // el día: el cielo, el agua y el reflejo pasan de los tonos de noche (los de P) a estos; al amanecer y al atardecer
    // el horizonte se tiñe de OCASO. Se mezclan una vez por fotograma y el tramado sigue siendo el mismo
    const NOCHE = {
        cielo: P.cielo,
        agua: P.agua,
        fondo: P.fondo,
        fondoC: P.fondoC,
        brillo: P.brillo,
        reflejo: P.reflejo
      },
      DIA = {
        cielo: [
          [78, 132, 204],
          [98, 152, 218],
          [124, 176, 230],
          [160, 202, 240]
        ],
        agua: [
          [118, 178, 226],
          [92, 152, 210],
          [72, 128, 192],
          [56, 104, 168],
          [42, 82, 140],
          [30, 60, 108],
          [20, 40, 80]
        ],
        fondo: [64, 106, 160],
        fondoC: [92, 136, 188],
        brillo: [156, 200, 240],
        reflejo: [255, 232, 166]
      },
      OCASO = [236, 146, 112],
      mezcla = (a, b, k) =>
        [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k].map(Math.round),
      CICLO = 40; // segundos que dura un día entero en la pantalla de carga
    // en qué momento del día empieza: la hora real del ordenador (0 = medianoche, 0,5 = mediodía)
    const ahoraR = new Date();
    let fase0 = (ahoraR.getHours() + ahoraR.getMinutes() / 60) / 24,
      dia = 0, // 0 noche … 1 día
      sol = null, // dónde están el sol y la luna: { x, y, alto } (alto < 0: bajo el horizonte)
      luna = null;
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
      textoHecho = '',
      nov = null;
    const peq = new OffscreenCanvasOrCanvas(1, 1),
      pc = peq.getContext('2d');
    let img = null;

    /* ---- el barquito: 1, 2 o 3 personajes de la isla (al azar en cada carga: un pequeño huevo de pascua) que suben
       con la marea; y de vez en cuando pasa algo (saludan, salta un pez, una estrella fugaz, una gaviota, alguien se
       tira al agua, un farolillo que sube) ---- */
    const K0 = [30, 26, 40];
    const PJ = {
      mago: {
        f: ['..h..', '.hhh.', 'yyyyy', '.fff.', '.rrr.', 'rrrrr'],
        c: { h: [74, 42, 116], y: [238, 196, 84], f: [236, 200, 168], r: [184, 38, 72] },
        m: 'f'
      },
      kitsune: {
        f: ['o...o', 'ow.wo', 'wwwww', 'wkwkw', '.www.', 'bbbbb'],
        c: { o: [236, 140, 70], w: [240, 240, 246], k: K0, b: [110, 170, 230] },
        m: 'w'
      },
      caballero: {
        f: ['..rr.', '.ggg.', 'ggggg', 'gGGGg', '.ggg.', 'bbbbb'],
        c: { r: [214, 64, 64], g: [172, 180, 194], G: [84, 90, 108], b: [72, 104, 196] },
        m: 'g'
      },
      seta: {
        f: ['.rrr.', 'rwrrw', 'rrrrr', 'ckckc', '.ccc.', '.ccc.'],
        c: { r: [214, 62, 62], w: [246, 240, 230], c: [238, 222, 190], k: K0 },
        m: 'c'
      },
      bruja: {
        f: ['..nn.', '.nnn.', 'nnnnn', '.kfk.', '.ppp.', 'ppppp'],
        c: { n: [44, 32, 62], f: [214, 224, 200], k: K0, p: [134, 72, 176] },
        m: 'f'
      },
      rana: {
        f: ['.....', 'ww.ww', 'wkgkw', 'ggggg', 'glllg', '.ggg.'],
        c: { w: [246, 246, 240], k: K0, g: [92, 178, 82], l: [192, 228, 142] },
        m: 'g'
      },
      golem: {
        f: ['.....', '.sss.', 'sssss', 'sosos', 'ssoss', 'SSSSS'],
        c: { s: [116, 100, 104], S: [74, 62, 68], o: [255, 152, 60] },
        m: 's'
      },
      polilla: {
        f: ['a...a', '.a.a.', '.lll.', 'vklkv', 'vlllv', '.lll.'],
        c: { a: [204, 192, 232], l: [238, 232, 248], v: [184, 162, 224], k: K0 },
        m: 'l'
      }
    };
    const PB = {
      borda: [178, 120, 76],
      madera: [116, 72, 48],
      oscura: [72, 44, 34],
      mastil: [92, 60, 44],
      vela: [236, 228, 206],
      velaS: [196, 186, 166],
      remo: [196, 150, 96],
      remoP: [150, 106, 66],
      motor: [70, 72, 86],
      motorT: [204, 66, 70],
      franja: [232, 226, 214],
      bandera: [228, 84, 98],
      pez: [242, 152, 92],
      pezC: [196, 98, 70],
      gaviota: [216, 220, 234],
      gaviotaS: [150, 156, 184],
      farol: [255, 204, 112],
      farolB: [214, 122, 62],
      farolH: [70, 48, 52],
      farolC: [255, 238, 186],
      fugaz: [
        [236, 240, 255],
        [176, 182, 230],
        [120, 126, 186],
        [86, 90, 134]
      ]
    };
    const barco = (() => {
      const ids = Object.keys(PJ),
        n = 1 + ((Math.random() * 3) | 0),
        q = [];
      while (q.length < n) {
        const id = ids[(Math.random() * ids.length) | 0];
        if (!q.includes(id)) q.push(id);
      }
      // tres barcos (uno al azar en cada carga): a remos, de vela o lancha con motor fueraborda
      const tipo = ['remos', 'vela', 'motor'][(Math.random() * 3) | 0];
      return {
        gente: q.map((id, k) => ({ id, k, est: 'sentado', x: 0, y: 0, vx: 0, vy: 0, t: 0, saluda: 0 })),
        tipo,
        ancho: n * 6 + (tipo === 'vela' ? 10 : 8),
        x: -999,
        y: -1,
        incl: 0,
        ph: 0, // fase de la remada
        golpe: 0,
        hinche: 0.4, // cuánto se hincha la vela
        tAnt: -1
      };
    })();
    const sucesos = { peces: [], fugaces: [], gaviotas: [], farolillos: [] };
    let sucesoT = 1.3,
      primero = true;
    const asiento = g => barco.x - barco.ancho / 2 + 3 + g.k * 6; // x de la izquierda de cada personaje (proa a la derecha)
    // un paso de 1/60 s de todo lo que se mueve por su cuenta
    function pasoSucesos() {
      for (let k = sucesos.peces.length - 1; k >= 0; k--) {
        const f = sucesos.peces[k];
        f.vy += 0.09;
        f.x += f.vx;
        f.y += f.vy;
        const s = superficie(f.x);
        if (!f.fuera && f.y < s) {
          f.fuera = true;
          salpicar(f.x, s, 4, 1.6);
        } else if (f.fuera && f.vy > 0 && f.y >= s) {
          salpicar(f.x, s, 5, 1.9);
          empujar(f.x, 3, 2.2);
          sucesos.peces.splice(k, 1);
        } else if (f.y > H + 6) sucesos.peces.splice(k, 1);
      }
      for (const g of barco.gente) {
        if (g.est === 'aire') {
          g.vy += 0.12;
          g.x += g.vx;
          g.y += g.vy;
          if (g.vy > 0 && g.y + 4 >= superficie(g.x + 2)) {
            g.est = 'agua';
            g.t = 1.4;
            salpicar(g.x + 2, superficie(g.x + 2), 12, 3);
            empujar(g.x + 2, 6, 4.5);
          }
        } else if (g.est === 'agua') {
          g.t -= 1 / 60;
          g.x += (asiento(g) - g.x) * 0.02; // nada de vuelta al barco
          if (g.t <= 0) {
            g.est = 'sentado';
            salpicar(asiento(g) + 2, superficie(asiento(g) + 2), 4, 1.4);
          }
        }
        g.saluda = Math.max(0, g.saluda - 1 / 60);
      }
      for (let k = sucesos.fugaces.length - 1; k >= 0; k--) {
        const f = sucesos.fugaces[k];
        f.x += f.vx;
        f.y += f.vy;
        if ((f.vida -= 1 / 60) <= 0) sucesos.fugaces.splice(k, 1);
      }
      for (let k = sucesos.gaviotas.length - 1; k >= 0; k--) {
        const g = sucesos.gaviotas[k];
        g.x += g.vx;
        g.t += 1 / 60;
        if (g.x < -12 || g.x > W + 12) sucesos.gaviotas.splice(k, 1);
      }
      for (let k = sucesos.farolillos.length - 1; k >= 0; k--) {
        const f = sucesos.farolillos[k];
        f.t += 1 / 60;
        f.y -= 0.11;
        f.x += Math.sin(f.t * 1.3 + f.f) * 0.07;
        if (f.y < -6) sucesos.farolillos.splice(k, 1);
      }
    }
    // de vez en cuando, algo
    function suceso(forzado) {
      const n0 = nivel(),
        cieloAlto = Math.min(n0 - 24, H * 0.45),
        sentados = barco.gente.filter(g => g.est === 'sentado'),
        visible = barco.y > 8 && barco.y < H - 3;
      const tipos = [];
      if (sentados.length && visible) tipos.push('saludo', 'saludo');
      tipos.push('pez');
      if (cieloAlto > H * 0.12) tipos.push(dia < 0.3 ? 'fugaz' : 'gaviota', 'gaviota');
      if (sentados.length && visible && barco.y > 22) tipos.push('chapuzon');
      if (visible) tipos.push('farolillo');
      const tipo = forzado || (primero && sentados.length ? 'saludo' : tipos[(Math.random() * tipos.length) | 0]);
      primero = false;
      if (tipo === 'saludo') {
        // saludan uno o todos
        const quien = Math.random() < 0.5 ? sentados : [sentados[(Math.random() * sentados.length) | 0]];
        for (const g of quien) g.saluda = 1.6;
      } else if (tipo === 'pez') {
        let x = 10 + Math.random() * (W - 20);
        if (Math.abs(x - barco.x) < barco.ancho) x = (x + W / 2) % W;
        sucesos.peces.push({
          x,
          y: superficie(x) + 3,
          vx: (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.3),
          vy: -1.5 - Math.random() * 0.45,
          fuera: false
        });
      } else if (tipo === 'fugaz') {
        const d = Math.random() < 0.5 ? -1 : 1;
        sucesos.fugaces.push({
          x: d > 0 ? Math.random() * W * 0.6 : W * (0.4 + Math.random() * 0.6),
          y: 4 + Math.random() * cieloAlto * 0.6,
          vx: d * (2.2 + Math.random()),
          vy: 0.8 + Math.random() * 0.6,
          vida: 0.45 + Math.random() * 0.2
        });
      } else if (tipo === 'gaviota') {
        const d = Math.random() < 0.5 ? -1 : 1,
          y = H * 0.1 + Math.random() * (cieloAlto - H * 0.1),
          vx = d * (0.32 + Math.random() * 0.25);
        sucesos.gaviotas.push({ x: d > 0 ? -8 : W + 8, y, vx, t: 0 });
        if (Math.random() < 0.4) sucesos.gaviotas.push({ x: (d > 0 ? -8 : W + 8) - d * 9, y: y + 4, vx, t: 0.3 });
      } else if (tipo === 'chapuzon') {
        const g = sentados[(Math.random() * sentados.length) | 0],
          d = barco.x < W / 2 ? 1 : -1;
        Object.assign(g, {
          est: 'aire',
          x: asiento(g),
          y: barco.y - 9,
          vx: d * (0.55 + Math.random() * 0.3),
          vy: -2.3
        });
      } else if (tipo === 'farolillo')
        sucesos.farolillos.push({
          x: barco.x + (Math.random() - 0.5) * barco.ancho * 0.5,
          y: barco.y - 8,
          t: 0,
          f: Math.random() * 6
        });
    }
    // el barco va en la superficie (suave), se inclina con las olas y va y viene despacio
    // el barco avanza de izquierda a derecha (y vuelve a entrar por la izquierda), cada tipo a su manera: a remos va a
    // tirones, la vela según se hincha con las rachas y la lancha recta y deprisa, con estela
    function colocarBarco(t) {
      const B = barco,
        dt = B.tAnt < 0 ? 0 : Math.min(0.1, t - B.tAnt),
        a = B.ancho / 2;
      B.tAnt = t;
      let v;
      if (B.tipo === 'remos') {
        const antes = Math.sin(B.ph * Math.PI * 2);
        B.ph += dt * 0.75;
        B.golpe = Math.max(0, Math.sin(B.ph * Math.PI * 2));
        v = 2 + 10 * B.golpe;
        // la pala entra en el agua: salpica un poco
        if (antes <= 0 && B.golpe > 0 && tFinal < 0)
          for (const g of B.gente)
            if (g.est === 'sentado') {
              const xs = asiento(g) - 2;
              salpicar(xs, superficie(xs), 2, 1.2, -1);
              empujar(xs, 2, 1.2);
            }
      } else if (B.tipo === 'vela') {
        const racha = 0.55 + 0.3 * Math.sin(t * 0.37) + 0.2 * Math.sin(t * 1.3 + 2);
        B.hinche += (Math.max(0.1, Math.min(1, racha)) - B.hinche) * Math.min(1, dt * 1.5);
        v = 2.5 + 10 * B.hinche;
      } else {
        v = 13 + Math.sin(t * 3) * 0.8;
        // estela: espuma y el agua revuelta detrás del motor
        const xs = B.x - a - 3;
        if (tFinal < 0 && Math.random() < dt * 14) salpicar(xs, superficie(xs), 2, 1.3, -6);
        if (Math.random() < dt * 20) empujar(xs, 3, 0.9);
      }
      // avanza con la carga: del 12 % del ancho (0 %) al 88 % (100 %). Persigue ese punto con el ritmo de cada barco
      // (los tirones de los remos, las rachas de la vela, el motor parejo): cuanto más deprisa carga, más deprisa va
      const x0 = W * 0.12,
        meta = x0 + (W * 0.88 - x0) * vis,
        ritmo = B.tipo === 'remos' ? 0.25 + 1.5 * B.golpe : B.tipo === 'vela' ? 0.35 + 1.3 * B.hinche : 1;
      if (B.x < -900) B.x = x0;
      B.x += Math.max(0, meta - B.x) * Math.min(1, dt * 2.2 * ritmo) + v * dt * 0.04;
      B.x = Math.min(B.x, Math.max(meta, x0));
      const cx = Math.round(B.x),
        l = Math.max(0, Math.min(N - 1, Math.round(cx - a))),
        r = Math.max(0, Math.min(N - 1, Math.round(cx + a)));
      let sm = 0;
      for (let x = l; x <= r; x++) sm += ys[x];
      const yo = sm / (r - l + 1) + Math.sin(t * 1.7) * 0.4,
        ola = Math.max(-0.08, Math.min(0.08, (ys[r] - ys[l]) / Math.max(1, r - l))),
        // la proa (derecha) se levanta al acelerar: la lancha siempre, a remos en cada tirón
        morro = B.tipo === 'motor' ? -0.08 : B.tipo === 'remos' ? -0.04 * B.golpe : -0.02 * B.hinche,
        inc = ola + morro + Math.sin(t * 1.3) * 0.02;
      if (B.y < 0) B.y = yo;
      B.y += (yo - B.y) * 0.3;
      B.incl += (inc - B.incl) * 0.2;
    }
    function pintarBarco(px, cielo, t) {
      const B = barco,
        a = B.ancho,
        x0 = Math.round(B.x - a / 2),
        base = Math.round(B.y) - 2, // la borda; dos filas más abajo, el agua
        dy = x => Math.round(B.incl * (x - B.x)),
        pj = (g, x, y, filas = 6) => {
          const s = PJ[g.id];
          for (let r = 0; r < filas; r++)
            for (let c = 0; c < 5; c++) {
              const ch = s.f[r][c];
              if (ch !== '.') px(x + c, y + r, s.c[ch]);
            }
          // saludando: el brazo arriba, moviéndose
          if (g.saluda > 0 && filas === 6) {
            const m = s.c[s.m],
              fr = ((t * 7) | 0) & 1;
            px(x + 5, y + 3, m);
            px(x + 5 + fr, y + 2, m);
            px(x + 5 + fr, y + 1, m);
          }
        };
      // el cielo: estrellas fugaces, gaviotas
      for (const f of sucesos.fugaces)
        for (let k = 7; k >= 0; k--) {
          const x = f.x - f.vx * k * 0.45,
            y = f.y - f.vy * k * 0.45;
          if (cielo(x, y)) px(x, y, PB.fugaz[Math.min(3, k >> 1)]);
        }
      for (const g of sucesos.gaviotas) {
        const fr = ((g.t * 5) | 0) & 1,
          y = g.y + Math.sin(g.t * 2) * 1.2,
          pts = fr
            ? [
                [-2, 0],
                [-1, 1],
                [0, 2],
                [1, 1],
                [2, 0]
              ]
            : [
                [-2, 1],
                [-1, 1],
                [0, 2],
                [1, 1],
                [2, 1]
              ];
        for (const [u, w] of pts) if (cielo(g.x + u, y + w)) px(g.x + u, y + w, u === 0 ? PB.gaviotaS : PB.gaviota);
      }
      // peces fuera del agua
      for (const f of sucesos.peces)
        if (f.fuera && f.y < superficie(f.x)) {
          // tres píxeles de cuerpo y la cola, en la dirección en la que va
          const l = Math.hypot(f.vx, f.vy) || 1,
            u = f.vx / l,
            w = f.vy / l;
          px(f.x + u, f.y + w, PB.pez);
          px(f.x, f.y, PB.pez);
          px(f.x - u, f.y - w, PB.pez);
          px(f.x - 2 * u, f.y - 2 * w, PB.pezC);
        }
      if (B.y < H + 8) {
        const linea = (xa, ya, xb, yb, c) => {
          const n = Math.max(Math.abs(xb - xa), Math.abs(yb - ya)) | 0;
          for (let k = 0; k <= n; k++) px(xa + ((xb - xa) * k) / (n || 1), ya + ((yb - ya) * k) / (n || 1), c);
        };
        if (B.tipo === 'vela') {
          // mástil cerca de la proa y la vela hacia popa, por encima de las cabezas; se hincha con las rachas
          const mx = x0 + a - 4,
            my = base + dy(mx),
            h = 15,
            on = ((t * 4) | 0) & 1,
            alto = 8,
            ancho = a - 7;
          for (let k = 1; k <= h; k++) px(mx, my - k, PB.mastil);
          px(mx - 1, my - h, PB.bandera);
          px(mx - 2, my - h + on, PB.bandera);
          for (let r = 0; r <= alto; r++) {
            const yv = my - h + 2 + r,
              w = Math.round((r / alto) * ancho),
              panza = Math.round(Math.sin((r / alto) * Math.PI) * (1 + 2 * B.hinche));
            for (let u = 0; u <= w; u++) px(mx - 1 - u + panza, yv, u > w - 2 ? PB.velaS : PB.vela);
          }
          linea(mx, my - 5, mx - ancho, my - 5, PB.mastil); // botavara
        } else if (B.tipo === 'motor') {
          // fueraborda en la popa y un banderín corto
          const mx = x0 - 1,
            my = base + dy(mx),
            fx = x0 + 2,
            fy = base + dy(fx),
            on = ((t * 8) | 0) & 1;
          px(mx, my - 1, PB.motorT);
          px(mx - 1, my - 1, PB.motorT);
          px(mx, my, PB.motor);
          px(mx - 1, my, PB.motor);
          px(mx - 1, my + 1, PB.motor);
          px(mx - 1, my + 2, PB.motor);
          for (let k = 1; k <= 4; k++) px(fx, fy - k, PB.mastil);
          px(fx - 1, fy - 4, PB.bandera);
          px(fx - 2, fy - 4 + on, PB.bandera);
        }
        // la gente sentada (la última fila queda tapada por la borda); a remos se echan atrás en cada tirón
        for (const g of B.gente)
          if (g.est === 'sentado') {
            const sx = asiento(g) - (B.tipo === 'remos' ? Math.round(B.golpe) : 0),
              sy = base - 5 + dy(asiento(g) + 2);
            pj(g, sx, sy);
            if (B.tipo === 'remos') {
              // el remo: de las manos al agua; empuja hacia atrás (pala abajo) y vuelve por el aire
              const c = Math.cos(B.ph * Math.PI * 2),
                dentro = Math.sin(B.ph * Math.PI * 2) > 0,
                hx = sx + 3,
                hy = sy + 3,
                tx = hx - 3 + Math.round(c * 3),
                ty = base + (dentro ? 3 : 1);
              linea(hx, hy, tx, ty, PB.remo);
              px(tx, ty, PB.remoP);
              px(tx - 1, ty, PB.remoP);
            }
          }
        // el casco, con la proa (derecha) levantada
        for (let x = 0; x < a; x++) {
          const X = x0 + x,
            Y = base + dy(X);
          if (x === 0 || x >= a - 2) px(X, Y - 1, PB.borda);
          if (x === a - 1) px(X, Y - 2, PB.borda);
          px(X, Y, PB.borda);
          if (x >= 1 && x <= a - 2) px(X, Y + 1, B.tipo === 'motor' && x % 3 === 1 ? PB.franja : PB.madera);
          if (x >= 2 && x <= a - 3) px(X, Y + 2, PB.oscura);
        }
      }
      // quien salta y quien nada (solo asoma la cabeza)
      for (const g of B.gente)
        if (g.est === 'aire') pj(g, g.x, g.y);
        else if (g.est === 'agua') pj(g, g.x, superficie(g.x + 2) - 2, 3);
      // farolillos que suben, con su halo
      for (const f of sucesos.farolillos) {
        const x = Math.round(f.x),
          y = Math.round(f.y),
          bri = 0.75 + 0.25 * Math.sin(f.t * 9 + f.f);
        for (let v = -3; v <= 4; v++)
          for (let u = -3; u <= 3; u++) {
            const r = Math.hypot(u, (v - 0.5) * 0.9);
            if (r > 1.6 && r < 3.6 && bayer(x + u, y + v) < (1 - (r - 1.6) / 2) * 0.5 * bri)
              px(x + u, y + v, PB.farolH);
          }
        px(x, y - 1, PB.farolB);
        px(x - 1, y, PB.farol);
        px(x, y, PB.farol);
        px(x + 1, y, PB.farol);
        px(x - 1, y + 1, PB.farol);
        px(x, y + 1, bri > 0.8 ? PB.farolC : PB.farol);
        px(x + 1, y + 1, PB.farol);
        px(x, y + 2, PB.farolB);
      }
    }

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
      pasoSucesos();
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

    /* ---- el ciclo de día y noche: el sol y la luna cruzan el cielo en arco, uno enfrente del otro ---- */
    function ciclo(t) {
      const fase = (((fase0 + t / CICLO) % 1) + 1) % 1,
        astro = f => {
          // f: 0 sale por la izquierda, 0,5 en lo alto, 1 se pone por la derecha (fuera de 0..1, bajo el horizonte)
          const alto = Math.sin(f * Math.PI);
          return { x: W * (0.08 + 0.84 * f), y: H * 0.66 - alto * H * 0.54, alto: f > 0 && f < 1 ? alto : -1 };
        };
      sol = astro(fase * 2 - 0.5); // sale a las 6 y se pone a las 18
      luna = astro(((fase + 0.5) % 1) * 2 - 0.5);
      const e = Math.sin((fase - 0.25) * 2 * Math.PI); // altura del sol, de -1 a 1
      dia = Math.min(1, Math.max(0, (e + 0.12) / 0.42));
      const ocaso = Math.max(0, 1 - Math.abs(e) / 0.32) * 0.75;
      P.cielo = NOCHE.cielo.map((c, k) => mezcla(mezcla(c, DIA.cielo[k], dia), OCASO, ocaso * (k / 3) ** 1.5));
      P.agua = NOCHE.agua.map((c, k) => mezcla(c, DIA.agua[k], dia));
      for (const k of ['fondo', 'fondoC', 'brillo']) P[k] = mezcla(NOCHE[k], DIA[k], dia);
      P.fondo = mezcla(P.fondo, OCASO, ocaso * 0.35);
      P.reflejo = mezcla(NOCHE.reflejo, DIA.reflejo, sol.alto > 0 ? 1 : 0);
      P.halo = mezcla(P.cielo[1], P.luna, 0.12);
    }

    function pintarAgua(t) {
      const n0 = nivel(),
        d = marco.data,
        hondo = Math.max(24, H - n0);
      for (let x = 0; x < N; x++) {
        ys[x] = Math.round(n0 + h[x] + Math.sin(x * 0.07 + t * 1.1) * 0.6);
        yb[x] = Math.round(n0 - 4 + h[x] * 0.5 + Math.sin(x * 0.045 + t * 0.8) * 2.2 + Math.sin(x * 0.11 - t * 0.5));
      }
      colocarBarco(t);
      ciclo(t);
      // la luna (o el sol) y su reflejo; el agua los tapa píxel a píxel al subir, igual que a las estrellas
      const lr = Math.max(4, Math.round(H * 0.032)),
        arriba = sol.alto > 0 ? sol : luna,
        lx = Math.round(luna.x),
        ly = Math.round(luna.y),
        conLuna = arriba.alto > 0.05 && arriba.y + lr < n0,
        fila = Math.floor(t * 5);
      for (let y = 0; y < H; y++) {
        const cielo = (y / H) * 3.3,
          prof = Math.sqrt(Math.max(0, y - n0) / hondo) * 6.2,
          // el reflejo de la luna: rayitas que tiemblan, más anchas cuanto más cerca de ti
          rx = arriba.x + Math.sin(y * 0.35 + t * 2.2) * 1.5,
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
      // el sol: un disco con el borde más cálido y un halo tramado en dos anillos
      if (sol.alto > -0.1) {
        const sr = Math.round(lr * 1.15),
          sx = Math.round(sol.x),
          sy = Math.round(sol.y);
        for (let y = sy - sr - 5; y <= sy + sr + 5; y++)
          for (let x = sx - sr - 5; x <= sx + sr + 5; x++) {
            if (!cielo(x, y)) continue;
            const r = Math.hypot(x - sx, y - sy);
            if (r <= sr) px(x, y, r > sr - 1.3 ? P.solS : P.sol);
            else if (r <= sr + 2 && bayer(x, y) < 0.7) px(x, y, P.solH);
            else if (r <= sr + 5 && bayer(x, y) < (1 - (r - sr - 2) / 3) * 0.4) px(x, y, P.solH2);
          }
      }
      // la luna: un disco con algún cráter y un halo tramado
      if (luna.alto > -0.1)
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
        if (cielo(x, y) && sv > dia * 1.25)
          px(x, y, Math.sin(t * (0.6 + sv * 1.6) + sv * 40) > 0.1 ? P.estrella : P.estrellaT);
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
      pintarBarco(px, cielo, t);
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

    /* ---- novedades: una columna bajo el agua con chapitas de color por etiqueta; las más hondas, más apagadas.
       Solo se ve lo que ya ha cubierto la marea ---- */
    function novedades(alfa, fam, u, ya) {
      const tw = txt.width,
        th = txt.height,
        fz = Math.max(10 * dpr, Math.round(u * 0.28)),
        lh = Math.round(fz * 1.75),
        y0 = Math.round(th * 0.61),
        n = Math.min(nov.lineas.length, Math.floor((th - y0 - lh * 2.2) / lh));
      if (n <= 0 || ya > th) return;
      const pad = Math.round(fz * 0.4),
        sep = Math.round(fz * 0.7),
        r = Math.max(1, Math.round(fz / 10)); // un «píxel» de la chapita
      tc.save();
      tc.beginPath();
      tc.rect(0, ya, tw, th - ya);
      tc.clip();
      tc.shadowBlur = 0;
      tc.textAlign = 'left';
      if ('letterSpacing' in tc) tc.letterSpacing = `${Math.round(fz * 0.06)}px`;
      tc.font = `500 ${Math.round(fz * 0.8)}px ${fam}`;
      const chapa = Math.max(...Object.keys(ETIQUETA).map(e => tc.measureText(e.toUpperCase()).width)) + pad * 2;
      tc.font = `400 ${fz}px ${fam}`;
      const lineas = nov.lineas.slice(0, n),
        ancho = Math.min(tw * 0.92, chapa + sep + Math.max(...lineas.map(l => tc.measureText(l.t).width))),
        x0 = Math.round((tw - ancho) / 2);
      // título y una rayita
      tc.globalAlpha = alfa;
      tc.font = `500 ${Math.round(fz * 1.05)}px ${fam}`;
      tc.fillStyle = '#dce7fa';
      tc.fillText('Novedades', x0, y0);
      const tt = tc.measureText('Novedades ').width;
      tc.font = `400 ${fz}px ${fam}`;
      tc.fillStyle = '#a3b8dc';
      tc.fillText('v' + nov.version, x0 + tt, y0);
      tc.globalAlpha = alfa * 0.5;
      tc.fillStyle = '#8fa9d2';
      tc.fillRect(x0, Math.round(y0 + fz * 0.75), Math.round(ancho), r);
      lineas.forEach((l, i) => {
        const y = Math.round(y0 + lh * (i + 1.5)),
          c = ETIQUETA[l.e] || ETIQUETA.UI,
          k = alfa * (1 - 0.4 * (i / Math.max(1, n - 1)));
        // la chapita: un rectángulo con las esquinas mordidas (pixel art) y la etiqueta en mayúsculas
        const hy = Math.round(fz * 0.62),
          cy = y - hy;
        tc.globalAlpha = k * 0.32;
        tc.fillStyle = c;
        tc.fillRect(x0 + r, cy, chapa - 2 * r, hy * 2);
        tc.fillRect(x0, cy + r, chapa, hy * 2 - 2 * r);
        tc.globalAlpha = k;
        tc.font = `500 ${Math.round(fz * 0.8)}px ${fam}`;
        tc.textAlign = 'center';
        tc.fillText(l.e.toUpperCase(), x0 + chapa / 2, y + r);
        tc.textAlign = 'left';
        tc.font = `400 ${fz}px ${fam}`;
        tc.fillStyle = '#d0ddf3';
        let t = l.t.charAt(0).toUpperCase() + l.t.slice(1);
        const max = ancho - chapa - sep;
        if (tc.measureText(t).width > max) {
          while (t.length > 4 && tc.measureText(t + '…').width > max) t = t.slice(0, -1);
          t += '…';
        }
        tc.fillText(t, x0 + chapa + sep, y + r);
      });
      tc.restore();
    }

    /* ---- texto: el porcentaje y, debajo, qué se está haciendo ---- */
    function texto(alfa) {
      const pct = Math.min(100, Math.floor(vis * 100)),
        agua = Math.round(nivel()),
        clave =
          frase +
          '|' +
          pct +
          '|' +
          agua +
          '|' +
          alfa.toFixed(2) +
          '|' +
          fuentes.ok +
          '|' +
          (nov ? nov.lineas.length : 0) +
          '|' +
          dia.toFixed(1);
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
      tc.shadowColor = `rgba(4,8,24,${0.55 + dia * 0.25})`;
      tc.shadowBlur = (12 + dia * 6) * dpr;
      tc.font = `400 ${Math.round(u * 1.35)}px ${fam}`;
      tc.fillStyle = '#eef0fb';
      if ('letterSpacing' in tc) tc.letterSpacing = `${Math.round(u * 0.04)}px`;
      tc.fillText(pct + '%', cx, y);
      tc.font = `400 ${Math.round(u * 0.42)}px ${fam}`;
      tc.fillStyle = dia > 0.5 ? '#eef2fc' : '#a9aed2';
      if ('letterSpacing' in tc) tc.letterSpacing = `${Math.round(u * 0.06)}px`;
      tc.fillText(frase, cx, y + u * 1.15);
      tc.shadowBlur = 0;
      if (nov && nov.lineas.length) novedades(alfa, fam, u, (agua + 3) * (th / H));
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
      // y, cada pocos segundos, algún suceso
      sucesoT -= dt;
      if (sucesoT <= 0 && tFinal < 0) {
        sucesoT = 2.6 + Math.random() * 3.4;
        suceso();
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
        // (para probar: CARGA.suceso('pez'), CARGA.barco('vela'))
        else if (d.t === 'suceso') suceso(d.tipo);
        else if (d.t === 'barco')
          Object.assign(barco, { tipo: d.tipo, ancho: barco.gente.length * 6 + (d.tipo === 'vela' ? 10 : 8) });
        else if (d.t === 'hora') fase0 = d.h / 24 - (performance.now() - t0) / 1000 / CICLO;
        else if (d.t === 'nov') {
          nov = d.v && Array.isArray(d.v.lineas) ? d.v : null;
          textoHecho = '';
        } else if (d.t === 'tam') tamano(d);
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
      const ff = [400, 500].map(p => new FontFace(FAMILIA, `url(${FUENTE}${p}-normal.woff2)`, { weight: String(p) }));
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
    novedadesV = null,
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
    if (novedadesV) local.msg({ t: 'nov', v: novedadesV });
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
  // las novedades (generadas en el build); si no están, la pantalla sale igual sin ellas

  fetch(src ? new URL('novedades.json', src) : 'carga/novedades.json', { cache: 'no-cache' })
    .then(r => (r.ok ? r.json() : null))
    .then(v => {
      novedadesV = v;
      if (v) enviar({ t: 'nov', v });
    })
    .catch(() => {});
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
    suceso: tipo => enviar({ t: 'suceso', tipo }),
    barco: tipo => enviar({ t: 'barco', tipo }),
    hora: h => enviar({ t: 'hora', h }),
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
