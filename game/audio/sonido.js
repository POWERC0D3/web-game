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
  /* música de fondo: chiptune tranquilo de bosque estilo Game Boy, con melodía generada que va cambiando */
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
    const pw = d => {
      const n = 32,
        re = new Float32Array(n),
        im = new Float32Array(n);
      for (let k = 1; k < n; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * d);
      return c.createPeriodicWave(re, im);
    };
    const W = { p12: pw(0.125), p25: pw(0.25) },
      mtof = m => 440 * Math.pow(2, (m - 69) / 12);
    const note = (wave, m, t, dur, vol) => {
      const o = c.createOscillator(),
        g = c.createGain();
      if (wave.length) o.type = wave;
      else o.setPeriodicWave(wave);
      o.frequency.value = mtof(m);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(vol * 0.55, t + dur * 0.4);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(mg);
      o.start(t);
      o.stop(t + dur + 0.02);
    };
    const tick = (t, v) => {
      const s = c.createBufferSource();
      s.buffer = this.noise;
      const f = c.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 6000;
      const g = c.createGain();
      g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      s.connect(f);
      f.connect(g);
      g.connect(mg);
      s.start(t, Math.random());
      s.stop(t + 0.06);
    };
    // canciones: cada una con su tempo, escala, progresiones, timbres y batería; van rotando (o eliges una en el menú de admin)
    const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    const chord = n => {
      let r = SEMI[n[0]],
        i = 1;
      if (n[1] === 'b') {
        r--;
        i++;
      } else if (n[1] === '#') {
        r++;
        i++;
      }
      r = 48 + (((r % 12) + 12) % 12);
      if (r > 55) r -= 12;
      return n.slice(i) === 'm' ? [r, r + 3, r + 7] : [r, r + 4, r + 7];
    };
    const RHY = [
      [1, 0, 1, 1, 0, 1, 1, 0],
      [1, 0, 0, 1, 1, 0, 1, 0],
      [1, 1, 0, 1, 0, 0, 1, 0],
      [1, 0, 1, 0, 1, 1, 0, 0],
      [0, 0, 1, 1, 1, 0, 1, 0]
    ];
    let motif = null,
      prog = null,
      bar = 0,
      cur = -1,
      S = null;
    const kick = (t, v) => {
      const o = c.createOscillator(),
        g = c.createGain();
      o.frequency.setValueAtTime(130, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g);
      g.connect(mg);
      o.start(t);
      o.stop(t + 0.2);
    };
    const snare = (t, v) => {
      const s2 = c.createBufferSource();
      s2.buffer = this.noise;
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1900;
      const g = c.createGain();
      g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
      s2.connect(f);
      f.connect(g);
      g.connect(mg);
      s2.start(t, Math.random());
      s2.stop(t + 0.15);
    };
    const wave = w => W[w] || w;
    const newMotif = () => {
      let d = 2 + ((Math.random() * 3) | 0);
      const r = RHY[(Math.random() * RHY.length) | 0],
        out = [];
      for (let k = 0; k < 8; k++) {
        if (r[k]) {
          d = clamp(d + [-2, -1, -1, 0, 1, 1, 2][(Math.random() * 7) | 0], -1, 7);
          out.push([k, d, r[k + 1] ? 1 : 2]);
        }
      }
      return out;
    };
    const scheduleBar = t => {
      if (MUS.pending !== null || cur < 0 || (MUS.auto && bar >= 32)) {
        cur = MUS.pending !== null ? MUS.pending : cur < 0 ? MUS.idx : (cur + 1) % SONGS.length;
        MUS.pending = null;
        MUS.idx = cur;
        S = SONGS[cur];
        bar = 0;
        lp.frequency.setTargetAtTime(S.cut, t, 0.3);
        MUS.onChange && MUS.onChange(S.name);
      }
      const step8 = 60 / S.bpm / 2,
        sec = Math.floor(bar / 4) % 4,
        inSec = bar % 4,
        n = S.scale.length;
      const scaleNote = d => S.lead0 + S.scale[((d % n) + n) % n] + 12 * Math.floor(d / n);
      if (bar % 16 === 0) {
        prog = S.progs[(Math.random() * S.progs.length) | 0].map(chord);
        motif = [newMotif(), newMotif()];
      }
      const ch = prog[inSec],
        root = ch[0] - 24,
        rest = bar % 16 === 15,
        sw = k => (k % 2 ? step8 * S.swing : 0);
      if (S.bass === 'eighths')
        for (let k = 0; k < 8; k++) note(wave(S.bassW), root + (k % 4 === 2 ? 7 : 0), t + k * step8, step8 * 0.8, 0.32);
      else if (S.bass === 'whole') note(wave(S.bassW), root, t, step8 * 7.5, 0.45);
      else {
        note(wave(S.bassW), root, t, step8 * 3.5, 0.5);
        note(wave(S.bassW), root + 7, t + step8 * 4, step8 * 3, 0.38);
      }
      if (S.arp)
        for (let k = 0; k < 8; k += S.arpStep)
          note(
            wave(S.arp),
            ch[S.arpPat[(k / S.arpStep) % S.arpPat.length]] + S.arpOct,
            t + k * step8 + sw(k),
            step8 * S.arpStep * 0.9,
            S.arpVol * (k % 2 ? 1 : 1.4)
          );
      if (!rest) {
        const m = sec === 2 ? motif[1] : motif[0],
          shift = sec === 3 ? 1 : 0;
        for (const [k, d, len] of m) {
          const v = inSec === 3 && k > 4 ? d - 1 : d + shift;
          note(wave(S.lead), scaleNote(v), t + k * step8 + sw(k), step8 * len * 0.95 * S.legato, S.leadVol);
          if (S.bell && Math.random() < 0.3) note('sine', scaleNote(v) + 12, t + k * step8, step8 * 2.5, 0.06);
        }
      }
      if (S.drums)
        for (let k = 0; k < 8; k++) {
          const tk = t + k * step8 + sw(k);
          if (S.drums.k[k]) kick(tk, 0.55);
          if (S.drums.s[k]) snare(tk, 0.22);
          if (S.drums.h[k]) tick(tk, S.drums.h[k] * 0.04);
        }
      bar++;
      MUS.bar = bar;
      return step8;
    };
    let t0 = c.currentTime + 0.3;
    this.musTimer = setInterval(() => {
      if (!this.on || this.ctx.state !== 'running') return;
      while (t0 < c.currentTime + 0.6) {
        const st = scheduleBar(t0);
        t0 += st * 8;
      }
    }, 120);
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
