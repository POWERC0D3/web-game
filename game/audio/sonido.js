/* ======================= sonido: efectos y reproductor de canciones (WebAudio) ======================= */
// volúmenes (0–1): general, música, ambiente (viento, lluvia, río, cascada…), animales y jugador (pasos, saltos, habilidades…)
const SND = { master: 1, music: 0.4, amb: 0.4, anim: 0.4, ply: 0.8 };
try {
  // (los volúmenes por defecto cambiaron: los guardados antes de eso se olvidan una vez)
  if (guardadoLeer('snd-v2')) Object.assign(SND, JSON.parse(guardadoLeer('snd') || '{}'));
  else guardadoPoner('snd-v2', '1');
} catch (e) {}
// voces del chat: tono base (Hz), forma de onda, cuánto sube o baja cada sílaba, filtro (boca) y volumen
const VOCES = {
  mago: { f: 330, w: 'triangle', g: 1.06, b: 1.2, v: 0.09 },
  kitsune: { f: 640, w: 'triangle', g: 1.12, b: 1.6, v: 0.07 },
  caballero: { f: 210, w: 'square', g: 0.95, b: 1, v: 0.035 },
  seta: { f: 470, w: 'sine', g: 1.1, b: 1.2, v: 0.11 },
  bruja: { f: 380, w: 'sawtooth', g: 0.93, b: 0.9, v: 0.035 },
  rana: { f: 250, w: 'square', g: 1.18, b: 0.8, v: 0.045 },
  golem: { f: 120, w: 'sawtooth', g: 0.97, b: 0.6, v: 0.07 },
  polilla: { f: 900, w: 'sine', g: 1.03, b: 2, v: 0.07 }
};
const Snd = {
  on: false,
  ctx: null,
  init() {
    if (this.ctx) {
      this.ctx.resume();
      this.on = true;
      this.master.gain.setTargetAtTime(0.9, this.ctx.currentTime, 0.3);
      return;
    }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    const c = (this.ctx = new A()),
      now = c.currentTime;
    this.master = c.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(c.destination);
    const ir = c.createBuffer(2, c.sampleRate * 2.6, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.6);
    }
    this.rev = c.createConvolver();
    this.rev.buffer = ir;
    const wet = c.createGain();
    wet.gain.value = 0.5;
    this.rev.connect(wet);
    wet.connect(this.master);
    // un canal por tipo de sonido, cada uno con su envío a la reverberación
    this.bus = {};
    this.busRev = {};
    for (const k of ['amb', 'anim', 'ply']) {
      (this.bus[k] = c.createGain()).connect(this.master);
      (this.busRev[k] = c.createGain()).connect(this.rev);
      this.bus[k].gain.value = this.busRev[k].gain.value = SND[k];
    }
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate),
      nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const bb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate),
      bd = bb.getChannelData(0);
    let l = 0;
    for (let i = 0; i < bd.length; i++) {
      l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      bd[i] = l * 3.5;
    }
    this.noise = nb;
    const loop = (buf, ...nodes) => {
      const s = c.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      let n = s;
      for (const x of nodes) {
        n.connect(x);
        n = x;
      }
      s.start();
      return n;
    };
    // lluvia
    const rbp = c.createBiquadFilter();
    rbp.type = 'bandpass';
    rbp.frequency.value = 2600;
    rbp.Q.value = 0.5;
    const rhp = c.createBiquadFilter();
    rhp.type = 'highpass';
    rhp.frequency.value = 700;
    this.gRain = c.createGain();
    this.gRain.gain.value = 0.015;
    loop(nb, rbp, rhp, this.gRain).connect(this.bus.amb);
    // viento
    this.wlp = c.createBiquadFilter();
    this.wlp.type = 'lowpass';
    this.wlp.frequency.value = 400;
    this.wlp.Q.value = 2;
    this.gWind = c.createGain();
    this.gWind.gain.value = 0.02;
    loop(bb, this.wlp, this.gWind).connect(this.bus.amb);
    // pad ambiental
    const plp = c.createBiquadFilter();
    plp.type = 'lowpass';
    plp.frequency.value = 900;
    this.plp = plp;
    const gp = c.createGain();
    gp.gain.value = 0.0;
    gp.gain.linearRampToValueAtTime(0.05, now + 4);
    plp.connect(gp);
    gp.connect(this.bus.amb);
    gp.connect(this.busRev.amb);
    if (false)
      for (const [f, ty] of [
        [110, 'triangle'],
        [164.8, 'sine'],
        [196, 'sine'],
        [246.9, 'triangle'],
        [329.6, 'sine']
      ])
        for (const dt of [-3, 3]) {
          const o = c.createOscillator();
          o.type = ty;
          o.frequency.value = f;
          o.detune.value = dt;
          const g = c.createGain();
          g.gain.value = 0.18;
          o.connect(g);
          g.connect(plp);
          o.start();
        }
    // zumbido del agujero negro
    this.gHole = c.createGain();
    this.gHole.gain.value = 0;
    const hl = c.createBiquadFilter();
    hl.type = 'lowpass';
    hl.frequency.value = 160;
    for (const f of [41, 61.5, 82.4]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.connect(hl);
      o.start();
    }
    hl.connect(this.gHole);
    this.gHole.connect(this.bus.amb);
    // cristal del teseracto
    this.gTess = c.createGain();
    this.gTess.gain.value = 0;
    const trem = c.createGain();
    trem.gain.value = 0.5;
    const lfo = c.createOscillator();
    lfo.frequency.value = 5.5;
    const lg = c.createGain();
    lg.gain.value = 0.5;
    lfo.connect(lg);
    lg.connect(trem.gain);
    lfo.start();
    for (const f of [659.3, 987.8, 1318.5]) {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = c.createGain();
      g.gain.value = 0.25;
      o.connect(g);
      g.connect(trem);
      o.start();
    }
    trem.connect(this.gTess);
    this.gTess.connect(this.bus.amb);
    this.gTess.connect(this.rev);
    // coro de la capilla
    this.gChoir = c.createGain();
    this.gChoir.gain.value = 0;
    for (const f of [220, 261.6, 329.6, 392, 440]) {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const v = c.createOscillator();
      v.frequency.value = 4 + Math.random();
      const vg = c.createGain();
      vg.gain.value = 3;
      v.connect(vg);
      vg.connect(o.detune);
      v.start();
      const g = c.createGain();
      g.gain.value = 0.16;
      o.connect(g);
      g.connect(this.gChoir);
      o.start();
    }
    this.gChoir.connect(this.rev);
    this.gChoir.connect(this.bus.amb);
    // río y cascada
    const fbp = c.createBiquadFilter();
    fbp.type = 'lowpass';
    fbp.frequency.value = 1400;
    this.gRiver = c.createGain();
    this.gRiver.gain.value = 0;
    loop(nb, fbp, this.gRiver).connect(this.bus.amb);
    this.on = true;
    this.startMusic();
  },
  // Música instrumental de exploración y combate.
  startMusic() {
    const c = this.ctx;
    if (this.mus) return;
    const mg = (this.mus = c.createGain());
    mg.gain.value = SND.music * 0.11 * this.musK;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2400;
    mg.connect(lp);
    lp.connect(this.master);
    const sd = c.createGain();
    sd.gain.value = 0.35;
    mg.connect(sd);
    sd.connect(this.rev);
    // Seis corcheas por compás. El motivo re–la–mi pasa de la madera al arco al despertar la Mano.
    const timbre = parciales => c.createPeriodicWave(new Float32Array(parciales.length), Float32Array.from(parciales));
    const cuerda = timbre([0, 1, 0.42, 0.23, 0.16, 0.07, 0.04, 0.018]),
      madera = timbre([0, 1, 0.13, 0.08, 0.04, 0.015]),
      aire = timbre([0, 1, 0.18, 0.045, 0.02]);
    const nota = (onda, n, t, dur, v, ataque = 0.012) => {
      const o = c.createOscillator(),
        g = c.createGain(),
        f = 440 * 2 ** ((n - 69) / 12);
      if (!onda) {
        o.frequency.setValueAtTime(131, t);
        o.frequency.exponentialRampToValueAtTime(49, t + 0.102);
      } else {
        o.setPeriodicWave(onda);
        o.frequency.setValueAtTime(f * (onda === cuerda ? 0.992 : 1.002), t);
        o.frequency.linearRampToValueAtTime(f, t + 0.075);
      }
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + ataque);
      if (onda === aire || onda === cuerda) g.gain.linearRampToValueAtTime(v * 0.71, t + dur * 0.66);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(mg);
      o.start(t);
      o.stop(t + dur + 0.01);
    };
    // Bajo, quinta y voz interior. La última vuelta deja respirar la melodía.
    const prado = [
      [38, 57, 66],
      [35, 54, 62],
      [31, 55, 59],
      [33, 52, 62],
      [38, 57, 64],
      [30, 54, 61],
      [31, 50, 59],
      [33, 52, 61]
    ];
    const duelo = [
      [38, 57, 65],
      [38, 55, 64],
      [34, 53, 62],
      [33, 52, 61],
      [38, 57, 65],
      [36, 55, 64],
      [31, 50, 58],
      [33, 52, 61]
    ];
    const canto = [[74, 69, 76], [74], [71, 69], [64], [66, 69, 76], [73], [71, 66], [64, 61]];
    const llamada = [[62, 69, 76], [74, 72], [70, 65, 62], [64], [65, 69, 76], [79, 76], [74, 70], [69, 64, 61]];
    let proximo = c.currentTime + 0.09,
      paso = 0,
      modo = '';
    this.musTimer = setInterval(() => {
      if (!this.on || c.state !== 'running') return;
      const m = ZONA.actual === 'huerto' ? ARTE.mapas.huerto?.jefe : null;
      const cerca = m && Math.hypot(m.pos[0] - hero.x, m.pos[2] - hero.z) < 26;
      const ahora = cerca && m.est === 'derrumbe' ? 'final' : cerca && m.est !== 'quieto' ? 'duelo' : 'prado';
      if (modo !== ahora || proximo < c.currentTime - 0.35) {
        modo = ahora;
        paso = 0;
        proximo = c.currentTime + 0.05;
      }
      const pelea = modo === 'duelo',
        fase = pelea ? MOBC.manoFase(m) : 0;
      const pulso = pelea ? 0.295 - 0.018 * fase : 0.415;
      while (proximo < c.currentTime + 0.185) {
        const t = Math.max(proximo, c.currentTime + 0.008),
          b = Math.floor(paso / 6) % 8,
          i = paso % 6;
        if (modo === 'final') {
          if (paso === 0) nota(cuerda, 38, t, 3.8, 0.46, 0.13);
          if (paso >= 8 && paso <= 12) nota(madera, [50, 57, 64, 66, 74][paso - 8], t, 3, 0.36);
          if (paso === 18) nota(aire, 76, t, 2.4, 0.22, 0.28);
        } else {
          const [raiz, quinta, voz] = (pelea ? duelo : prado)[b];
          const melodia = (pelea ? llamada : canto)[b];
          if (!i) nota(cuerda, raiz, t, pulso * 5.8, pelea ? 0.52 : 0.25, pelea ? 0.055 : 0.29);
          if (i === 0 || i === 3 || (i === 4 && b % 2 === 0))
            nota(madera, i === 0 ? raiz + 12 : i === 3 ? quinta : voz, t, 1.94, i === 4 ? 0.18 : 0.34);
          const n = melodia[[0, 2, 4].indexOf(i)];
          if (n && (pelea || Math.floor(paso / 48) % 2 === 0 || b % 2 === 0)) {
            nota(
              pelea ? cuerda : aire,
              n,
              t,
              pulso * (melodia.length === 1 ? 4.6 : 2.1),
              pelea ? 0.21 : 0.178,
              pelea ? 0.05 : 0.133
            );
          }
          if (pelea) {
            if (i === 0 || i === 3 || (i === 5 && fase > 1)) nota(null, 0, t, 0.56, i === 0 ? 0.85 : 0.43, 0.008);
            if (i === 2 || i === 5 || (fase === 3 && i === 1)) nota(madera, quinta - 12, t, 0.61, 0.41);
          }
        }
        proximo += pulso;
        paso++;
      }
    }, 75);
  },
  // categoría de los sonidos sueltos que se disparan ahora: 'ply' (jugador, por defecto), 'anim' o 'amb'
  cat: 'ply',
  k: 1, // volumen de los que se disparan ahora (lo de otro jugador del online, menos cuanto más lejos: combate/lanzador.js)
  out(cat = this.cat) {
    return this.bajar(this.bus ? this.bus[cat] : this.master);
  },
  outRev(cat = this.cat) {
    return this.bajar(this.busRev ? this.busRev[cat] : this.rev);
  },
  bajar(b) {
    if (this.k >= 1 || !b) return b;
    const g = this.ctx.createGain();
    g.gain.value = this.k;
    g.connect(b);
    return g;
  },
  as(cat, fn) {
    const k = this.cat;
    this.cat = cat;
    try {
      fn();
    } finally {
      this.cat = k;
    }
  },
  setVolumes() {
    if (!this.ctx) return;
    const c = this.ctx.currentTime;
    if (this.bus)
      for (const k of ['amb', 'anim', 'ply'])
        for (const n of [this.bus[k], this.busRev[k]]) n.gain.setTargetAtTime(SND[k], c, 0.1);
    this.master.gain.setTargetAtTime(this.on ? SND.master : 0, c, 0.1);
    if (this.mus) this.mus.gain.setTargetAtTime(SND.music * 0.11 * this.musK, c, 0.1);
  },
  // la música sube (k = 2: el doble) en primer plano del personaje y vuelve al alejarse, poco a poco
  musK: 1,
  musica(k) {
    this.musK = k;
    if (this.mus) this.mus.gain.setTargetAtTime(SND.music * 0.11 * k, this.ctx.currentTime, 0.5);
  },
  toggle() {
    if (!this.ctx) return this.init();
    this.on = !this.on;
    this.master.gain.setTargetAtTime(this.on ? SND.master : 0, this.ctx.currentTime, 0.2);
  },
  burst(freq, dur, vol, type = 'lowpass', toRev = false, cat = this.cat) {
    if (!this.on) return;
    const c = this.ctx,
      s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = c.createGain(),
      t = c.currentTime;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(this.out(cat));
    if (toRev) g.connect(this.outRev(cat));
    s.start(t, Math.random() * 1.5);
    s.stop(t + dur + 0.05);
  },
  tone(f0, f1, dur, vol, type = 'sine', toRev = true, cat = this.cat) {
    if (!this.on) return;
    const c = this.ctx,
      o = c.createOscillator(),
      g = c.createGain(),
      t = c.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.out(cat));
    if (toRev) g.connect(this.outRev(cat));
    o.start(t);
    o.stop(t + dur + 0.05);
  },
  dash() {
    if (!this.on) return;
    const c = this.ctx,
      s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.2;
    const g = c.createGain(),
      t = c.currentTime;
    f.frequency.setValueAtTime(600, t);
    f.frequency.exponentialRampToValueAtTime(3200, t + 0.18);
    g.gain.setValueAtTime(0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    s.connect(f);
    f.connect(g);
    g.connect(this.out());
    g.connect(this.outRev());
    s.start(t, Math.random());
    s.stop(t + 0.3);
  },
  charge(on) {
    if (!this.ctx || !this.on) return;
    const c = this.ctx;
    if (on) {
      if (this.ch) return;
      const o = c.createOscillator(),
        o2 = c.createOscillator(),
        f = c.createBiquadFilter(),
        g = c.createGain();
      o.type = 'sawtooth';
      o2.type = 'triangle';
      f.type = 'lowpass';
      f.Q.value = 6;
      const t = c.currentTime;
      o.frequency.setValueAtTime(140, t);
      o.frequency.exponentialRampToValueAtTime(520, t + 0.45);
      o2.frequency.setValueAtTime(280, t);
      o2.frequency.exponentialRampToValueAtTime(1040, t + 0.45);
      f.frequency.setValueAtTime(400, t);
      f.frequency.exponentialRampToValueAtTime(2600, t + 0.45);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05, t + 0.12);
      o.connect(f);
      o2.connect(f);
      f.connect(g);
      g.connect(this.out());
      g.connect(this.outRev());
      o.start();
      o2.start();
      this.ch = { o, o2, g };
      const l = c.createOscillator(),
        lg = c.createGain();
      l.frequency.value = 11;
      lg.gain.value = 18;
      l.connect(lg);
      lg.connect(o2.frequency);
      l.start(t + 0.45);
      this.ch.l = l;
    } else if (this.ch) {
      const { o, o2, g, l } = this.ch,
        t = c.currentTime;
      g.gain.setTargetAtTime(0.0001, t, 0.04);
      o.stop(t + 0.2);
      o2.stop(t + 0.2);
      l.stop(t + 0.2);
      this.ch = null;
    }
  },
  vortexOn(on) {
    if (!this.ctx || !this.on) return;
    const c = this.ctx;
    if (!this.vx) {
      const s = c.createBufferSource();
      s.buffer = this.noise;
      s.loop = true;
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 2;
      f.frequency.value = 500;
      const g = c.createGain();
      g.gain.value = 0;
      s.connect(f);
      f.connect(g);
      g.connect(this.out());
      g.connect(this.outRev());
      s.start();
      const l = c.createOscillator(),
        lg = c.createGain();
      l.frequency.value = 3;
      lg.gain.value = 250;
      l.connect(lg);
      lg.connect(f.frequency);
      l.start();
      this.vx = g;
      g.fuentes = [s, l]; // (para pararlo del todo: el de otro jugador, al irse)
    }
    this.vx.gain.setTargetAtTime(on ? 0.12 : 0, c.currentTime, on ? 0.15 : 0.3);
  },
  // agua: un «plop» redondo, un lavado suave y burbujitas que suben (nada de golpe seco)
  splash(k) {
    if (!this.on) return;
    k = Math.min(1, k);
    this.tone(380, 820, 0.11, 0.05 * k, 'sine', true);
    this.burst(1300, 0.32, 0.05 * k, 'lowpass', true);
    setTimeout(() => this.burst(2600, 0.22, 0.018 * k, 'bandpass', true), 40);
    for (let n = 0; n < 3 + k * 5; n++)
      setTimeout(
        () => {
          const f = 650 + Math.random() * 1000;
          this.tone(f, f * 1.7, 0.04 + Math.random() * 0.04, 0.014 * k, 'sine', true);
        },
        70 + Math.random() * 520
      );
  },
  glide() {
    this.burst(400, 0.5, 0.25, 'bandpass', true);
    this.tone(300, 520, 0.3, 0.05, 'triangle');
  },
  swish() {
    this.burst(900 + Math.random() * 600, 0.22, 0.08, 'bandpass');
  },
  step(run) {
    const id = CH.id,
      v = run ? 1.3 : 1;
    if (id === 'kitsune') this.burst(2600 + Math.random() * 900, 0.04, 0.1 * v, 'bandpass');
    else if (id === 'caballero') {
      this.tone(190 + Math.random() * 30, 120, 0.09, 0.05 * v, 'square', false);
      this.burst(3500, 0.05, 0.08 * v, 'highpass');
    } else if (id === 'seta') this.tone(330 + Math.random() * 60, 200, 0.08, 0.06 * v, 'sine', false);
    else if (id === 'bruja') this.burst(400 + Math.random() * 200, 0.12, 0.06 * v, 'lowpass');
    else if (id === 'rana') {
      this.burst(650 + Math.random() * 300, 0.07, 0.16 * v, 'bandpass');
    } else if (id === 'golem') {
      this.tone(85 + Math.random() * 20, 45, 0.18, 0.16 * v, 'sine', false);
      this.burst(260, 0.12, 0.16 * v, 'lowpass');
    } else if (id === 'polilla') this.burst(5200 + Math.random() * 1500, 0.03, 0.025 * v, 'highpass');
    else this.burst(700 + Math.random() * 500, run ? 0.09 : 0.07, run ? 0.22 : 0.15);
  },
  jump() {
    const id = CH.id;
    if (id === 'kitsune') {
      this.tone(900, 1500, 0.12, 0.05, 'triangle');
      this.tone(1300, 1900, 0.08, 0.03, 'sine');
    } else if (id === 'caballero') {
      this.tone(260, 200, 0.14, 0.06, 'square');
      this.burst(2800, 0.1, 0.1, 'bandpass');
    } else if (id === 'seta') this.tone(180, 620, 0.2, 0.09, 'sine');
    else if (id === 'bruja') {
      this.tone(620, 280, 0.35, 0.05, 'sine');
      this.burst(900, 0.35, 0.08, 'bandpass', true);
    } else if (id === 'rana') {
      this.tone(290, 420, 0.07, 0.07, 'square');
      setTimeout(() => this.tone(260, 380, 0.08, 0.06, 'square'), 85);
    } else if (id === 'golem') {
      this.tone(110, 190, 0.22, 0.08, 'sawtooth');
      this.burst(200, 0.2, 0.18, 'lowpass');
    } else if (id === 'polilla') {
      this.tone(1320, 1330, 0.4, 0.03, 'sine', true);
      setTimeout(() => this.tone(1760, 1770, 0.45, 0.025, 'sine', true), 70);
    } else {
      this.tone(220, 440, 0.18, 0.08, 'triangle');
      this.burst(1800, 0.12, 0.06, 'bandpass');
    }
  },
  // voz al hablar en el chat (al estilo de los juegos de animalitos): un «bip» por letra con el tono y el timbre del
  // personaje; cada vocal abre el filtro de otra manera, como una boca, y cada consonante suena algo distinta
  // (los demás jugadores del online, con su personaje, su tono y más bajito si están lejos)
  voz(letra, pj = CH.id, tono = VOZ.tono, vol = 1) {
    if (!this.on || !this.ctx) return;
    const V = VOCES[pj] || VOCES.mago,
      c = this.ctx,
      t = c.currentTime,
      l = letra.toLowerCase().normalize('NFD')[0],
      vo = 'aeiou'.indexOf(l),
      cod = l.charCodeAt(0),
      f = V.f * tono * (vo >= 0 ? [1, 1.12, 1.25, 0.94, 0.86][vo] : 0.9 + (cod % 7) * 0.035),
      dur = vo >= 0 ? 0.085 : 0.055,
      o = c.createOscillator(),
      fl = c.createBiquadFilter(),
      g = c.createGain();
    o.type = V.w;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * V.g, t + dur);
    fl.type = 'lowpass';
    fl.frequency.value = (vo >= 0 ? [1300, 1900, 2400, 900, 700][vo] : 1500) * V.b;
    fl.Q.value = 5;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, V.v * vol), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(fl);
    fl.connect(g);
    g.connect(this.out());
    o.start(t);
    o.stop(t + dur + 0.03);
  },
  land() {
    const id = CH.id;
    if (id === 'caballero') {
      this.tone(110, 45, 0.25, 0.25, 'sine', false);
      this.tone(820, 760, 0.25, 0.03, 'square');
      this.burst(400, 0.15, 0.25);
    } else if (id === 'seta') {
      this.burst(300, 0.15, 0.2, 'lowpass');
      this.tone(240, 120, 0.12, 0.06, 'sine', false);
    } else if (id === 'rana') {
      this.burst(500, 0.12, 0.25, 'bandpass');
      this.tone(200, 90, 0.1, 0.08, 'sine', false);
    } else if (id === 'golem') {
      this.tone(70, 30, 0.4, 0.3, 'sine', false);
      this.burst(300, 0.3, 0.3, 'lowpass');
      this.burst(2400, 0.15, 0.06, 'bandpass');
    } else if (id === 'polilla') this.burst(1600, 0.1, 0.05, 'lowpass');
    else if (id === 'bruja' || id === 'kitsune') this.burst(700, 0.08, 0.08);
    else {
      this.tone(140, 55, 0.22, 0.2, 'sine', false);
      this.burst(500, 0.12, 0.2);
    }
  },
  oink(v, f = 1) {
    this.tone(230 * f, 170 * f, 0.11, 0.07 * v, 'sawtooth', true, 'anim');
    setTimeout(() => this.tone(210 * f, 150 * f, 0.1, 0.06 * v, 'sawtooth', true, 'anim'), 140);
    this.burst(500 * f, 0.15, 0.06 * v, 'lowpass', false, 'anim');
  },
  squeal(v, f = 1) {
    this.tone(750 * f, 1200 * f, 0.22, 0.05 * v, 'square', true, 'anim');
    setTimeout(() => this.tone(1100 * f, 800 * f, 0.18, 0.04 * v, 'square', true, 'anim'), 200);
  },
  cluck(v) {
    for (let k = 0; k < 3; k++)
      setTimeout(() => this.tone(900 + Math.random() * 200, 650, 0.05, 0.04 * v, 'square', true, 'anim'), k * 110);
  },
  caw(v) {
    this.burst(900, 0.28, 0.12 * v, 'bandpass', false, 'anim');
    this.tone(520, 380, 0.28, 0.05 * v, 'sawtooth', true, 'anim');
  },
  croak(v) {
    this.tone(150, 110, 0.12, 0.08 * v, 'square', true, 'anim');
    setTimeout(() => this.tone(140, 100, 0.12, 0.07 * v, 'square', true, 'anim'), 160);
  },
  quack(v) {
    this.tone(540, 420, 0.13, 0.05 * v, 'sawtooth', true, 'anim');
    this.burst(1400, 0.1, 0.05 * v, 'bandpass', false, 'anim');
  },
  plop(v) {
    this.tone(700, 240, 0.12, 0.07 * v, 'sine', true, 'anim');
    this.burst(2200, 0.18, 0.06 * v, 'bandpass', false, 'anim');
  },
  chime() {
    const n = [523.3, 587.3, 659.3, 784, 880, 1046.5, 1174.7][(Math.random() * 7) | 0];
    this.tone(n, n * 1.002, 0.9, 0.025, 'sine');
  },
  drop() {
    this.burst(3000 + Math.random() * 4000, 0.03, 0.03 + Math.random() * 0.03, 'bandpass', false, 'amb');
  },
  update(t, hero, speed) {
    if (!this.ctx || !this.on) return;
    const c = this.ctx.currentTime,
      d = p => Math.hypot(hero.x - p[0], hero.z - p[2]);
    this.gTess.gain.setTargetAtTime(0, c, 0.2);
    this.gChoir.gain.setTargetAtTime(0, c, 0.3);
    // ambiente suelto y variado: pájaros de día, grillos y algún búho de noche, gotas cerca del agua
    this.amb = (this.amb ?? 2) - 1 / 60;
    if (this.amb <= 0) {
      const night = WX.day > 0.6 || WX.day < 0.08;
      if (!night && WX.rain < 0.5) {
        this.amb = 1.5 + Math.random() * 4;
        const f = 2200 + Math.random() * 1800,
          n = 2 + ((Math.random() * 4) | 0);
        for (let k = 0; k < n; k++)
          setTimeout(
            () =>
              this.tone(
                f * (0.9 + Math.random() * 0.25),
                f * (1.1 + Math.random() * 0.3),
                0.07 + Math.random() * 0.05,
                0.012,
                'sine',
                true,
                'anim'
              ),
            k * (90 + Math.random() * 60)
          );
      } else if (night) {
        this.amb = 0.6 + Math.random() * 2.5;
        if (Math.random() < 0.15) {
          this.tone(420, 380, 0.35, 0.02, 'sine', true, 'anim');
          setTimeout(() => this.tone(400, 360, 0.5, 0.018, 'sine', true, 'anim'), 420);
        } else
          for (let k = 0; k < 3; k++)
            setTimeout(() => this.burst(4800 + Math.random() * 900, 0.04, 0.012, 'bandpass', false, 'anim'), k * 70);
      } else this.amb = 2 + Math.random() * 3;
    }
    const gust = 0.5 + 0.5 * Math.sin(t * 0.37) * Math.sin(t * 0.13 + 1);
    // (más viento en las nubes y en la tormenta de la bajada: mundo/bajada.js)
    this.wlp.frequency.setTargetAtTime(260 + gust * 650 + BAJADA.viento * 1400, c, 0.3);
    this.gWind.gain.setTargetAtTime(
      (0.012 + gust * 0.03) * (0.5 + WX.wind) + (hero.gliding || hero.inGeyser ? 0.07 : 0) + BAJADA.viento * 0.25,
      c,
      0.4
    );
    hero.inGeyser = 0;
    const rv = river(hero.x, hero.z),
      dfall = Math.hypot(hero.x - LIP[0], hero.z - LIP[1]),
      // los sonidos del mundo (celdas del terreno, entidades que suenan: ver mundo/vivos.js)
      vv = VIVOS.sonidos.size ? vivosSonidos(hero.x, hero.y, hero.z) : null;
    this.gRiver.gain.setTargetAtTime(
      0.07 * smooth(3.5, 0.3, Math.max(0, rv.d - rv.hw)) + 0.045 * smooth(5, 1, dfall) + (vv ? 0.05 * vv.agua : 0),
      c,
      0.3
    );
    // fuego: chasquidos sueltos, más seguidos y fuertes cuanto más cerca
    if (vv && vv.fuego > 0.02) {
      this.crk = (this.crk ?? 0) - 1 / 60;
      if (this.crk <= 0) {
        this.crk = 0.04 + (Math.random() * 0.22) / (0.4 + vv.fuego);
        this.burst(
          1200 + Math.random() * 3000,
          0.015 + Math.random() * 0.03,
          (0.02 + Math.random() * 0.04) * vv.fuego,
          'bandpass',
          false,
          'amb'
        );
        if (Math.random() < 0.08) this.tone(180, 90, 0.08, 0.03 * vv.fuego, 'triangle', false, 'amb');
      }
    }
    this.gRain.gain.setTargetAtTime((0.014 + 0.006 * Math.sin(t * 0.2)) * WX.rain, c, 0.5);
  }
};
