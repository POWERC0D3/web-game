/* ---------------- menú (Esc) ---------------- */
const menuEl = document.getElementById('menu');
let menuOpen = false,
  skipMenu = false;
const adminEl = document.getElementById('admin'),
  musicEl = document.getElementById('musicp');
let panelEl = null;
function openPanel(el) {
  if (menuOpen) {
    if (panelEl === el) closeMenu(true);
    return;
  }
  menuOpen = true;
  panelEl = el;
  keys.clear();
  jumpHeld = false;
  ATK.lDown = ATK.rDown = false;
  skipMenu = true;
  if (document.pointerLockElement) document.exitPointerLock();
  else skipMenu = false;
  el.classList.add('open');
  refreshMenu();
}
const openMenu = () => openPanel(menuEl);
function closeMenu(lock) {
  if (!panelEl) return;
  menuOpen = false;
  panelEl.classList.remove('open');
  panelEl = null;
  if (lock && !matchMedia('(pointer:coarse)').matches && !MAP.on) lockMouse();
}
document.addEventListener('pointerlockchange', () => {
  skipMenu = false;
});
addEventListener(
  'keydown',
  e => {
    if (invOpen || NOMBRE.abierta) return;
    if (e.code === 'Escape' && panelEl) {
      e.preventDefault();
      closeMenu(false);
      return;
    }
    if (ED.on && e.code === 'KeyP') return; // (en el editor, P es el pincel)
    if ((e.code === 'KeyO' || e.code === 'KeyP' || e.code === 'KeyM') && !e.repeat) {
      const el = e.code === 'KeyO' ? menuEl : e.code === 'KeyP' ? adminEl : musicEl;
      if (panelEl === el) closeMenu(true);
      else if (!menuOpen) openPanel(el);
    }
  },
  true
);
document.getElementById('mResume').onclick = () => closeMenu(true);
// en el admin, al soltar un botón o un deslizador se le quita el foco: así las teclas (andar, saltar) van al juego y no al panel
adminEl.addEventListener('pointerup', () => setTimeout(() => document.activeElement?.blur?.(), 0));
document.getElementById('aClose').onclick = () => closeMenu(true);
document.getElementById('mMenu').onclick = () => openMenu();
[menuEl, adminEl, musicEl].forEach(el =>
  el.addEventListener('pointerdown', e => {
    if (e.target === el) closeMenu(true);
  })
);
const volM = document.getElementById('vMaster'),
  volMu = document.getElementById('vMusic'),
  dayIn = document.getElementById('vDay');
// volúmenes por tipo de sonido: ambiente, animales y jugador
const VOL_CAT = [
  ['amb', document.getElementById('vAmb')],
  ['anim', document.getElementById('vAnim')],
  ['ply', document.getElementById('vPly')]
];
for (const [k, el] of VOL_CAT) {
  el.value = SND[k] * 100;
  el.oninput = () => {
    saveSnd();
    refreshMenu();
  };
}
volM.value = SND.master * 100;
volMu.value = SND.music * 100;
const saveSnd = () => {
  SND.master = volM.value / 100;
  SND.music = volMu.value / 100;
  for (const [k, el] of VOL_CAT) SND[k] = el.value / 100;
  try {
    guardadoPoner('snd', JSON.stringify(SND));
  } catch (e) {}
  Snd.setVolumes();
};
volM.oninput = volMu.oninput = () => {
  saveSnd();
  refreshMenu();
};
dayIn.oninput = () => {
  WX.day = dayIn.value / 1000;
  refreshMenu();
};
document.getElementById('vStopDay').onclick = () => {
  WX.stopDay = !WX.stopDay;
  refreshMenu();
};
adminEl.querySelectorAll('[data-w]').forEach(
  b =>
    (b.onclick = () => {
      const w = b.dataset.w;
      if (w === 'auto') {
        WX.lock = false;
        WX.next = 1;
      } else {
        const q = WEATHERS.find(x => x[0] === w);
        WX.lock = true;
        WX.state = q[0];
        WX.tgt = { rain: q[1], fog: q[2], wind: q[3] };
      }
      refreshMenu();
    })
);
const TPS = {
  inicio: [SPAWN[0], GY, SPAWN[1]],
  teseracto: [TESS_O[0] - 1.6, GY, TESS_O[2] + 1.4],
  capilla: [C[0], GY, C[2] + 1.6],
  ...Object.fromEntries(ISLETS.map(([x, z, r, y, th]) => [ISLE_NAME[th], [x, y, z]]))
};
{
  const TPD = {
    inicio: 'donde empieza todo',
    teseracto: 'el dado del tercer acto · grimorio',
    capilla: 'vidriera y altar · personajes'
  };
  for (const [x, z, r, y, th] of ISLETS) TPD[ISLE_NAME[th]] = ISLE_DESC[th];
  document.getElementById('tpRow').innerHTML = Object.keys(TPS)
    .map(k => `<button data-tp="${k}">${k[0].toUpperCase() + k.slice(1)}<small>${TPD[k] || ''}</small></button>`)
    .join('');
}
adminEl.querySelectorAll('[data-tp]').forEach(
  b =>
    (b.onclick = () => {
      if (sitioBloqueado(b.dataset.tp)) return toast('Ese trozo de tu isla aún está bloqueado (/island).');
      const [x, y, z] = TPS[b.dataset.tp];
      Object.assign(hero, { x: x + 0.3, y: y + 0.4, z: z + 0.3, vx: 0, vy: 0, vz: 0, ground: false });
      cam.tx = hero.x;
      cam.tz = hero.z;
      closeMenu(true);
    })
);
document.getElementById('mFull').onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => {});
};
document.getElementById('mStam').onclick = () => {
  ST.inf = MANA.inf = !ST.inf;
  refreshMenu();
};
document.getElementById('aFly').onclick = () => {
  ADM.fly = !ADM.fly;
  refreshMenu();
};
document.getElementById('aFast').onclick = () => {
  ADM.fast = !ADM.fast;
  refreshMenu();
};
document.getElementById('aSpawn').onclick = () => {
  respawn();
  closeMenu(true);
};
document.getElementById('aInv').onclick = () => {
  grimReiniciar(CH.id);
  toast('Grimorio de ' + CH.name + ' reiniciado');
};
// música: elegir canción, rotación automática y siguiente
const saveMus = () => {
  try {
    guardadoPoner('mus', JSON.stringify({ idx: MUS.idx, auto: MUS.auto }));
  } catch (e) {}
};
adminEl.querySelectorAll('[data-song]').forEach(
  b =>
    (b.onclick = () => {
      MUS.pending = +b.dataset.song;
      MUS.idx = +b.dataset.song;
      saveMus();
      refreshMenu();
    })
);
document.getElementById('aMusAuto').onclick = () => {
  MUS.auto = !MUS.auto;
  saveMus();
  refreshMenu();
};
document.getElementById('aMusNext').onclick = () => {
  MUS.pending = (MUS.idx + 1) % SONGS.length;
  MUS.idx = MUS.pending;
  saveMus();
  refreshMenu();
};
// menú de música (M)
document.getElementById('mpSongs').innerHTML = SONGS.map(
  (g, i) =>
    `<button data-song="${i}">${g.name}<small>${g.bpm} ppm · ${g.drums ? 'con percusión' : 'tranquila'}</small></button>`
).join('');
musicEl.querySelectorAll('[data-song]').forEach(
  b =>
    (b.onclick = () => {
      MUS.pending = +b.dataset.song;
      MUS.idx = +b.dataset.song;
      saveMus();
      refreshMenu();
    })
);
document.getElementById('mpAuto').onclick = () => {
  MUS.auto = !MUS.auto;
  saveMus();
  refreshMenu();
};
document.getElementById('mpNext').onclick = () => {
  MUS.pending = (MUS.idx + 1) % SONGS.length;
  MUS.idx = MUS.pending;
  saveMus();
  refreshMenu();
};
document.getElementById('mpMute').onclick = () => {
  Snd.toggle();
  refreshMenu();
};
document.getElementById('mpClose').onclick = () => closeMenu(true);
const mpVol = document.getElementById('mpVol');
mpVol.oninput = () => {
  volMu.value = mpVol.value;
  saveSnd();
};
const toastEl = document.getElementById('toast');
let toastT = 0;
MUS.onChange = name => {
  toastEl.textContent = '♪ ' + name;
  toastEl.style.opacity = 1;
  clearTimeout(toastT);
  toastT = setTimeout(() => {
    toastEl.style.opacity = 0;
  }, 3200);
  if (panelEl === adminEl || panelEl === musicEl) refreshMenu();
};
adminEl.querySelectorAll('[data-hr]').forEach(
  b =>
    (b.onclick = () => {
      WX.day = +b.dataset.hr;
      refreshMenu();
    })
);
adminEl.querySelectorAll('[data-ts]').forEach(
  b =>
    (b.onclick = () => {
      ADM.ts = +b.dataset.ts;
      WX.len = DAY_LEN / ADM.ts;
      refreshMenu();
    })
);
document.getElementById('aPix').onclick = () => {
  ADM.nopix = !ADM.nopix;
  canvas.style.imageRendering = ADM.nopix ? 'auto' : 'pixelated';
  size();
  refreshMenu();
};
document.getElementById('aCam').onclick = () => {
  ADM.cam = !ADM.cam;
  if (!ADM.cam) {
    cam.pitchT = VIEWS[cam.view].pitch;
    cam.zoom = clamp(cam.zoom, ZMIN, ZMAX);
  }
  refreshMenu();
};
document.getElementById('aHit').onclick = () => {
  ADM.hit = !ADM.hit;
  refreshMenu();
};
document.getElementById('aProf').onclick = () => {
  GFX.prof = !GFX.prof;
  if (!PERF.bench) perfSet(GFX.prof);
  refreshMenu();
};
// prueba automática de rendimiento: ~55 s con la escena fija; al acabar, la tabla en el panel y el informe para copiar
const benchOut = document.getElementById('aBenchOut');
document.getElementById('aBench').onclick = () => {
  if (PERF.bench) return;
  benchOut.style.display = 'block';
  benchOut.textContent =
    'Midiendo… (unos ' + Math.round(BENCH_PHASES.length * (BENCH_WARM + BENCH_MEASURE)) + ' s, no toques nada)';
  closeMenu();
  benchStart(R => {
    if (!GFX.prof) perfSet(false);
    benchOut.textContent = benchTable(R);
    document.getElementById('aBenchCopy').disabled = false;
  });
};
document.getElementById('aBenchCopy').onclick = async () => {
  if (!PERF.report) return;
  const txt = JSON.stringify(PERF.report, null, 1);
  try {
    await navigator.clipboard.writeText(txt);
    document.getElementById('aBenchCopy').textContent = 'Copiado ✓';
  } catch (e) {
    benchOut.textContent = txt; // sin portapapeles: el informe a la vista para copiarlo a mano
  }
};
// pestañas de los paneles
document.querySelectorAll('.mtabs').forEach(nav => {
  const box = nav.closest('.mbox'),
    show = id => {
      nav.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === id));
      box.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.dataset.pane === id));
    };
  nav.querySelectorAll('[data-tab]').forEach(b => (b.onclick = () => show(b.dataset.tab)));
  show(nav.querySelector('[data-tab]').dataset.tab);
});
const toMusic = () => {
  closeMenu(false);
  setTimeout(() => {
    openPanel(musicEl);
    refreshMenu();
  }, 0);
};
document.getElementById('mMusOpen').onclick = toMusic;
document.getElementById('aMusOpen').onclick = toMusic;
addEventListener('fullscreenchange', () => menuOpen && refreshMenu());
function refreshMenu() {
  dayIn.value = WX.day * 1000;
  musicEl.querySelectorAll('[data-song]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.song === MUS.idx));
  document.getElementById('mpAuto').setAttribute('aria-pressed', MUS.auto);
  document.getElementById('mpMute').setAttribute('aria-pressed', !!(Snd.ctx && !Snd.on));
  document.getElementById('mpNow').textContent = '♪ sonando: ' + SONGS[MUS.idx].name;
  document.getElementById('mpVol').value = SND.music * 100;
  adminEl.querySelectorAll('[data-song]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.song === MUS.idx));
  document.getElementById('aMusAuto').setAttribute('aria-pressed', MUS.auto);
  document.getElementById('aMusNow').textContent = '♪ ' + SONGS[MUS.idx].name;
  adminEl.querySelectorAll('[data-hr]').forEach(b => b.removeAttribute('aria-pressed'));
  adminEl.querySelectorAll('[data-ts]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.ts === ADM.ts));
  for (const [id, v] of [
    ['aFly', ADM.fly],
    ['aFast', ADM.fast]
  ])
    document.getElementById(id).setAttribute('aria-pressed', v);
  adminEl
    .querySelectorAll('[data-a=prof]')
    .forEach(b => b.setAttribute('aria-pressed', String(GFX.prof) === b.dataset.v));
  adminEl
    .querySelectorAll('[data-w]')
    .forEach(b => b.setAttribute('aria-pressed', b.dataset.w === (WX.lock ? WX.state : 'auto')));
  document.getElementById('mStam').setAttribute('aria-pressed', !!ST.inf);
  gfxUI && gfxUI();
  document.getElementById('vStopDay').setAttribute('aria-pressed', !!WX.stopDay);
  document.getElementById('aProf').setAttribute('aria-pressed', !!GFX.prof);
  document.getElementById('aPix').setAttribute('aria-pressed', !ADM.nopix);
  document.getElementById('aHit').setAttribute('aria-pressed', !!ADM.hit);
  document.getElementById('aCam').setAttribute('aria-pressed', !!ADM.cam);
  document.getElementById('mFull').setAttribute('aria-pressed', !!document.fullscreenElement);
  {
    const hr = ((WX.day - 0.3) * 24 + 12 + 48) % 24,
      hh = Math.floor(hr),
      mm = Math.floor((hr - hh) * 60);
    document.getElementById('aTime').textContent =
      `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · ${PHASE(WX.day)}`;
  }
  document.getElementById('vMasterL').textContent = Math.round(volM.value) + '%';
  document.getElementById('vMusicL').textContent = Math.round(volMu.value) + '%';
  for (const [k, el] of VOL_CAT) document.getElementById(el.id + 'L').textContent = Math.round(el.value) + '%';
}
