/* ---------------- entrada ---------------- */
addEventListener('keydown', e => {
  if (!G) return; // aún construyendo la isla (la pantalla de carga sigue delante)
  if (ED.on) return; // el editor tiene sus propias teclas (editor/editor.js)
  // con el panel de admin abierto se puede seguir andando (para ver los ajustes en movimiento), salvo escribiendo en él
  if (menuOpen && !(panelEl === adminEl && !/^(SELECT|TEXTAREA)$/.test(e.target.tagName))) return;
  if (
    e.code === 'KeyV' &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    !e.target.closest?.('input,textarea,select,[contenteditable]')
  ) {
    if (!e.repeat) lumbreElegir(!LUMBRE.on, true);
    return;
  }
  if (e.code === 'Tab') e.preventDefault();
  // Shift: la habilidad de movilidad equipada (un dash o un esquive)
  if (!e.repeat && (e.code === 'ShiftLeft' || e.code === 'ShiftRight')) moveKey();
  if (e.ctrlKey) e.preventDefault();
  keys.add(e.code);
  persActividad();
  // durmiendo: cualquier tecla le despierta (menos la F con la que se acaba de acostar) y no hace nada más
  if (DORM.on) {
    if (!e.repeat && !(e.code === 'KeyF' && DORM.fase === 'sube')) dormDespertar();
    return;
  }
  if (!Snd.ctx) startAudio();
  if (e.code === 'Space') {
    if (!e.repeat) jumpQ = true;
    jumpHeld = true;
    e.preventDefault();
  }
  // B: volver a base (canalizando); moverse, saltar o usar una habilidad lo cancela
  if (e.code === 'KeyB' && !e.repeat) vbTecla();
  else if (VB.on && VB_CANCELA.test(e.code)) vbCancelar();
  if (!e.repeat) techKey(e.code, true);
});
addEventListener('keyup', e => {
  if (!G) return;
  keys.delete(e.code);
  if (e.code === 'Space') jumpHeld = false;
  techKey(e.code, false);
});
addEventListener('blur', () => {
  keys.clear();
  jumpHeld = false;
});
function nextView() {
  cam.view = (cam.view + 1) % VIEWS.length;
  cam.pitchT = VIEWS[cam.view].pitch;
  cam.distT = VIEWS[cam.view].dist;
}
// ratón bloqueado dentro de la pantalla: con un clic, el ratón gira la cámara sin mantener pulsado (Esc lo suelta)
let lockOk = true;
function lockMouse() {
  skipMenu = false;
  if (ED.on) return; // en el editor el ratón va suelto
  if (!canvas.requestPointerLock) {
    lockOk = false;
    return;
  }
  try {
    const p = canvas.requestPointerLock();
    if (p && p.catch)
      p.catch(() => {
        lockOk = false;
        showLockHint();
      });
  } catch (er) {
    lockOk = false;
    showLockHint();
  }
}
function showLockHint() {
  const h = document.getElementById('help');
  if (h && !h.dataset.lock) {
    h.dataset.lock = 1;
    h.textContent +=
      ' · Aquí el navegador no deja bloquear el ratón (pasa dentro de la vista de Claude): arrastra para girar, o abre el archivo .html en Chrome.';
  }
}
document.addEventListener('pointerlockerror', () => {
  lockOk = false;
  showLockHint();
});
const joyEl = document.getElementById('joy'),
  knob = document.getElementById('knob');
let camDrag = null;
canvas.addEventListener('pointerdown', e => {
  if (ED.on) return;
  if (!Snd.ctx) startAudio();
  if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.5 && !joy) {
    joy = { id: e.pointerId, x: e.clientX, y: e.clientY };
    joyEl.style.display = 'block';
    joyEl.style.left = e.clientX - 66 + 'px';
    joyEl.style.top = e.clientY - 66 + 'px';
    joyEl.style.bottom = 'auto';
  } else if (e.pointerType === 'mouse') {
    if (MAP.on) return;
    if (document.pointerLockElement !== canvas) lockMouse();
    if (lockOk) return;
    camDrag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  } else camDrag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  // (falla si el puntero ya no está activo, p. ej. al capturar el ratón justo en ese clic: no pasa nada)
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch (err) {}
});
canvas.addEventListener('pointermove', e => {
  if (joy && e.pointerId === joy.id) {
    let dx = e.clientX - joy.x,
      dy = e.clientY - joy.y;
    const l = Math.hypot(dx, dy),
      m = 56;
    if (l > m) {
      dx *= m / l;
      dy *= m / l;
    }
    jx = dx / m;
    jy = -dy / m;
    knob.style.left = 43 + dx + 'px';
    knob.style.top = 43 + dy + 'px';
  } else if (camDrag && e.pointerId === camDrag.id && document.pointerLockElement !== canvas) {
    cam.yawT -= (e.clientX - camDrag.x) * 0.007;
    if (ADM.cam) inclinarCamara((e.clientY - camDrag.y) * 0.007);
    camDrag.x = e.clientX;
    camDrag.y = e.clientY;
  }
});
const endPtr = e => {
  if (joy && e.pointerId === joy.id) {
    joy = null;
    jx = jy = 0;
    joyEl.style.display = 'none';
    knob.style.left = knob.style.top = '43px';
  }
  if (camDrag && e.pointerId === camDrag.id) camDrag = null;
};
document.addEventListener('mousedown', e => {
  if (MAP.on || ED.on) return;
  if (e.target === canvas || document.pointerLockElement === canvas) {
    vbCancelar();
    persActividad();
    if (DORM.on) return dormDespertar();
    attackDown(e.button);
  }
});
document.addEventListener('mouseup', e => attackUp(e.button));
canvas.addEventListener('contextmenu', e => e.preventDefault());
// Chrome en Windows, con el ratón capturado, a veces manda un movimiento enorme y falso cuando se mueve muy deprisa (y el
// primero tras capturarlo puede venir con el salto acumulado): la cámara saltaba de golpe. Esos se ignoran: un movimiento
// de verdad crece poco a poco de un evento al siguiente, el falso aparece de repente
const RATON = { ultimo: 0, saltar: true };
document.addEventListener('pointerlockchange', () => {
  RATON.saltar = true;
  RATON.ultimo = 0;
});
addEventListener('mousemove', e => {
  if (document.pointerLockElement !== canvas || MAP.on) return;
  const dx = e.movementX,
    dy = e.movementY,
    m = Math.max(Math.abs(dx), Math.abs(dy));
  if (RATON.saltar) {
    RATON.saltar = false;
    return;
  }
  if (m > 150 && m > RATON.ultimo * 3 + 60) return;
  RATON.ultimo = m;
  cam.yawT -= dx * 0.0032;
  cam.yaw = cam.yawT;
  if (ADM.cam) inclinarCamara(dy * 0.0032);
});
// admin → cámara libre: de casi cenital a mirar desde debajo de las islas
function inclinarCamara(d) {
  cam.pitchT = clamp(cam.pitchT + d, -1.4, 1.5);
}
// volver a capturar el ratón sin clic (vale porque lo soltó el propio juego, no el usuario con Esc)
function relock() {
  try {
    const p = canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  } catch (e) {}
}
// mapa: con el ratón suelto, al pasar por encima de algo aparece su nombre
const mapTag = document.getElementById('maptag');
canvas.addEventListener('mousemove', e => {
  if (document.pointerLockElement !== canvas) {
    MAP.mx = e.clientX;
    MAP.my = e.clientY;
  }
});
function mapHover() {
  if (MAP.e < 0.85 || MAP.mx === undefined || MM.on) {
    if (MAP.hov) {
      MAP.hov = null;
      mapTag.style.display = 'none';
    }
    return;
  }
  let best = null,
    bd = 70 * 70;
  for (const L of landmarks()) {
    const p = project(L.p);
    if (!p[2]) continue;
    const dx = p[0] * innerWidth - MAP.mx,
      dy = p[1] * innerHeight - MAP.my,
      d = dx * dx + dy * dy;
    if (d < bd) {
      bd = d;
      best = { L, p };
    }
  }
  MAP.hov = best;
  if (!best) {
    mapTag.style.display = 'none';
    return;
  }
  mapTag.innerHTML = best.L.n + (best.L.d ? `<br><span style="color:#c9bfa0;font-size:10px">${best.L.d}</span>` : '');
  mapTag.style.display = 'block';
  mapTag.style.left = best.p[0] * 100 + '%';
  mapTag.style.top = best.p[1] * 100 + '%';
}
function landmarks() {
  if (!G.marks) {
    G.marks = [
      { n: 'Isla principal', d: 'donde empieza todo', p: [0, GY, 0.5] },
      { n: 'Capilla en ruinas', d: 'vidriera y haz de luz', p: [C[0], GY + 0.8, C[2]] },
      { n: 'Santuario del teseracto', d: 'el dado que gira', p: [TESS_O[0], GY + 0.8, TESS_O[2]] },
      { n: 'Estanque', d: 'hondo, se puede nadar', p: [POND[0], GY, POND[1]] },
      { n: 'Río', d: 'acaba en cascada', p: [RIV[(RIV.length / 2) | 0][0], GY, RIV[(RIV.length / 2) | 0][1]] },
      ...ISLETS.filter((_, k) => islitaAbierta(k)).map(([x, z, r, y, th]) => ({
        n: ISLE_NAME[th],
        d: ISLE_DESC[th],
        p: [x, y + 0.6, z]
      })),
      ...GEYSERS.filter((_, k) => islitaAbierta(k)).map(([x, z, y]) => ({
        n: 'Hoguera',
        d: 'con el planeador abierto, te sube',
        p: [x, y + 0.3, z]
      })),
      ...marcasPrueba()
    ];
  }
  return [{ n: 'Tú · ' + CH.name, d: CH.title.toLowerCase(), p: [hero.x, hero.y + 0.6, hero.z] }, ...G.marks];
}
// salir del mapa (rueda hacia delante; también desde el mapa del mundo: ui/mapa-mundo.js)
function mapaSalir(now = performance.now()) {
  if (!MAP.on || now - MAP.t <= 250) return;
  MAP.on = false;
  MAP.t = now;
  mapTag.style.display = 'none';
  MAP.hov = null;
  if (MAP.hadLock && !matchMedia('(pointer:coarse)').matches) relock();
}
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener(
  'wheel',
  e => {
    e.preventDefault();
    if (ED.on) return;
    const now = performance.now();
    if (MAP.on) {
      if (e.deltaY < 0) mapaSalir(now);
      return;
    }
    if (ADM.cam) {
      cam.zoom = clamp(cam.zoom * (e.deltaY > 0 ? 1.08 : 0.92), 0.12, 6);
      return;
    }
    if (e.deltaY > 0 && cam.zoom >= ZMAX - 1e-3) {
      if (now - MAP.t > 250) {
        MAP.on = true;
        MAP.t = now;
        ATK.lDown = ATK.rDown = false;
        MAP.mx = undefined;
        if (document.pointerLockElement) {
          skipMenu = true;
          MAP.hadLock = true;
          document.exitPointerLock();
        } else MAP.hadLock = false;
      }
      return;
    }
    // primer plano, como el mapa: al cruzar ZCERCA la cámara va sola hasta el encuadre del personaje; un paso de rueda
    // hacia fuera la devuelve al zoom de antes (y un momento sin hacer caso a la rueda, para que la inercia no rebote)
    if (now - (cam.saltoT || 0) < 350) return;
    if (cam.zoom < ZCERCA) {
      if (e.deltaY > 0) {
        cam.zoom = Math.max(cam.zoomAntes || ZFOCUS, ZCERCA * 1.12);
        cam.saltoT = now;
      }
      MAP.t = now;
      return;
    }
    const nz = clamp(cam.zoom * (e.deltaY > 0 ? 1.06 : 0.94), ZMIN, ZMAX);
    if (nz < ZCERCA) {
      cam.zoomAntes = cam.zoom;
      cam.zoom = ZMIN;
      cam.saltoT = now;
    } else cam.zoom = nz;
    MAP.t = now;
  },
  { passive: false }
);
const hold = (el, on, off) => {
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (!Snd.ctx) startAudio();
    on();
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(ev, off);
};
hold(
  document.getElementById('bL'),
  () => (rotHeld = 1),
  () => (rotHeld = 0)
);
hold(
  document.getElementById('bR'),
  () => (rotHeld = -1),
  () => (rotHeld = 0)
);
hold(
  document.getElementById('bJump'),
  () => {
    jumpQ = true;
    jumpHeld = true;
  },
  () => {
    jumpHeld = false;
  }
);
hold(
  document.getElementById('bDash'),
  () => moveKey(),
  () => {}
);
if (matchMedia('(pointer:coarse)').matches)
  document.getElementById('help').textContent =
    'Joystick: mitad izquierda · Arrastra a la derecha: cámara · Mantén Saltar para encadenar saltos · Dash: impulso';
function lockKeys() {
  try {
    navigator.keyboard
      ?.lock?.([
        'KeyW',
        'KeyA',
        'KeyS',
        'KeyD',
        'KeyQ',
        'KeyE',
        'KeyB',
        'KeyT',
        'KeyN',
        'Tab',
        'Space',
        'ControlLeft',
        'ControlRight',
        'ShiftLeft',
        'KeyF',
        'KeyG',
        'KeyH',
        'Escape'
      ])
      .catch(() => {});
  } catch (e) {}
}
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement) lockKeys();
});
let audioOn = false;
function startAudio() {
  if (audioOn) return;
  audioOn = true;
  try {
    Snd.init();
  } catch (e) {
    console.warn(e);
  }
  started = true;
  try {
    const fs = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    fs && fs.then(lockKeys).catch(() => {});
  } catch (e) {}
  if (!matchMedia('(pointer:coarse)').matches) setTimeout(lockMouse, 150);
}
// sin pantalla de inicio: el primer clic o tecla enciende el sonido, pone pantalla completa y captura el ratón
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, startAudio, { capture: true });
