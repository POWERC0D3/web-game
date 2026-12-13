/* grimorio y selector de personajes (se abren con F en su zona), zonas de interacción y avisos */
const invEl = document.getElementById('inv');
let invOpen = false,
  invSel = null,
  invRaf = 0,
  invMode = 'abil',
  charSel = 0;
const iconCanvases = [];
function buildInv() {
  invEl.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === invMode));
  if (invMode === 'char') return buildChars();
  // por tipos: cada tecla con todas sus habilidades; la equipada va marcada. Clic para equipar (o quitar la equipada)
  const host = document.getElementById('invCats');
  let html = '';
  for (const sl of SLOTS) {
    const opts = Object.keys(ABIL).filter(k => ABIL[k].slot === sl.k);
    html +=
      `<section class="icat"><h5><span class="ikey">${sl.key}</span>${sl.cap}<em>${sl.sub}</em></h5><div class="icards">` +
      opts
        .map(k => {
          const a = ABIL[k],
            on = EQUIP[sl.k] === k;
          return `<button class="icard${on ? ' on' : ''}" data-ab="${k}" data-slot="${sl.k}" style="--rar:${RAR[a.rar][1]}"><canvas width="104" height="104"></canvas><span class="iname">${a.name}</span>${a.kind ? `<span class="ikind">${a.kind}</span>` : ''}${on ? '<span class="ion">equipada</span>' : ''}</button>`;
        })
        .join('') +
      `</div></section>`;
  }
  host.innerHTML = html;
  iconCanvases.length = 0;
  host.querySelectorAll('.icard').forEach((b, n) => {
    const ab = b.dataset.ab,
      sl = b.dataset.slot;
    iconCanvases.push({ ctx: b.querySelector('canvas').getContext('2d'), m: VOX[ab], ph: n * 0.7 });
    b.onmouseenter = () => showInv(ab, sl);
    b.onclick = () => {
      if (EQUIP[sl] === ab) {
        EQUIP[sl] = null;
        Snd.tone(500, 250, 0.12, 0.03, 'triangle');
      } else {
        EQUIP[sl] = ab;
        Snd.tone(400, 800, 0.12, 0.03, 'triangle');
      }
      saveInv();
      const sc = host.scrollTop;
      buildInv();
      host.scrollTop = sc;
      showInv(ab, sl);
    };
  });
}
function buildChars() {
  const host = document.getElementById('invCats');
  host.innerHTML =
    `<section class="icat"><h5>Personajes<em>Cambian el aspecto, las animaciones, los sonidos, la estela y la luz de la mano. Cada uno lleva su propio grimorio, y lo que cambies en él se queda con ese personaje.</em></h5><div class="icards">` +
    CHARS.map(
      (c, i) =>
        `<button class="icard cchar${i === CHI ? ' on' : ''}" data-ch="${i}" style="--rar:rgb(${c.glow})"><canvas width="104" height="104"></canvas><span class="iname">${c.name}</span><span class="ikind">${c.title.replace(/^(El|La) /, '')}</span>${i === CHI ? '<span class="ion">elegido</span>' : ''}</button>`
    ).join('') +
    `</div></section>`;
  iconCanvases.length = 0;
  host.querySelectorAll('.icard').forEach((b, n) => {
    const i = +b.dataset.ch;
    iconCanvases.push({ ctx: b.querySelector('canvas').getContext('2d'), m: VOX['char_' + CHARS[i].id], ph: n * 0.9 });
    b.onmouseenter = () => showChar(i);
    b.onclick = () => {
      if (i !== CHI) setChar(i);
      buildChars();
      showChar(i);
    };
  });
}
function showChar(i) {
  charSel = i;
  invSel = null;
  const c = CHARS[i];
  document.getElementById('invName').textContent = c.name;
  const r = document.getElementById('invRar');
  r.textContent = c.title;
  r.style.color = `rgb(${c.glow})`;
  document.getElementById('invDesc').textContent = c.desc;
  document.getElementById('invSlot').innerHTML =
    `<ul class="itraits">${c.traits.map(t => `<li>${t}</li>`).join('')}</ul>`;
  const st = document.getElementById('invState');
  st.textContent = i === CHI ? 'Es tu personaje' : 'Clic para elegirlo';
  st.className = i === CHI ? 'on' : '';
}
function showInv(ab, slot) {
  invSel = ab;
  const a = ab && ABIL[ab];
  document.getElementById('invName').textContent = a ? a.name : '—';
  const r = document.getElementById('invRar');
  r.textContent = a ? RAR[a.rar][0] + (a.kind ? ' · ' + a.kind : '') : '';
  r.style.color = a ? RAR[a.rar][1] : '';
  document.getElementById('invDesc').textContent = a ? a.desc : '';
  const sk = SLOTS.find(s => s.k === (a ? a.slot : slot));
  document.getElementById('invSlot').innerHTML = sk
    ? `<span class="ikey">${sk.key}</span> ${sk.cap}${a && a.cost ? ` · ${a.cost} de estamina` : ''}`
    : '';
  const st = document.getElementById('invState');
  st.textContent = a ? (EQUIP[a.slot] === ab ? 'Equipada · clic para quitarla' : 'Clic para equipar') : '';
  st.className = a && EQUIP[a.slot] === ab ? 'on' : '';
}
function invLoop(now) {
  if (!invOpen) return;
  const t = now / 1000;
  for (const ic of iconCanvases) drawVox(ic.ctx, ic.m, t * 1.1 + ic.ph);
  const big = document.getElementById('invBig').getContext('2d');
  if (invMode === 'char') drawVox(big, VOX['char_' + CHARS[charSel].id], t * 0.8, -0.2);
  else if (invSel) drawVox(big, VOX[invSel], t * 0.8, -0.38);
  else big.clearRect(0, 0, big.canvas.width, big.canvas.height);
  invRaf = requestAnimationFrame(invLoop);
}
// el grimorio solo se abre junto al dado y los personajes ante la vidriera
function zoneAt() {
  if (DORM.on) return null;
  if (Math.hypot(hero.x - DC[0], hero.z - DC[2]) < 2.3 && hero.y < GY + 2) return 'abil';
  if (Math.hypot(hero.x - C[0], hero.z - (C[2] - 0.55)) < 1.35 && hero.y < GY + 1.5) return 'char';
  return manoZona() || rinZona() || viajeZona() || instZona();
}
// usar la zona en la que se está (F o tocar el aviso)
function usarZona(z) {
  if (z === 'abil' || z === 'char') openInv(z);
  else if (z === 'meridiano') manoExtraer();
  else if (z === 'portal') viajeMenu();
  else if (z && z.startsWith('inst:')) instUsar(z);
  else if (z) rinUsar(z);
}
const zoneEl = document.getElementById('zonep'),
  glowEl = document.getElementById('glowl');
function updateZone() {
  const z = MAP.on || menuOpen ? null : zoneAt();
  if (z !== G.zone) {
    G.zone = z;
    if (z) {
      zoneEl.innerHTML =
        z === 'abil'
          ? '<kbd>F</kbd> Abrir el grimorio'
          : z === 'char'
            ? '<kbd>F</kbd> Cambiar de personaje'
            : z === 'portal'
              ? '<kbd>F</kbd> Viajar'
              : z === 'meridiano'
                ? '<kbd>F</kbd> Extraer la gema del Meridiano'
                : z.startsWith('inst:')
                  ? instTexto(z)
                  : rinTexto(z);
      zoneEl.classList.add('on');
      if (z === 'musica') rinCampanita();
      else Snd.tone(500, 800, 0.15, 0.025, 'triangle');
    } else zoneEl.classList.remove('on');
  }
}
zoneEl.style.pointerEvents = 'auto';
zoneEl.onclick = () => {
  usarZona(G.zone);
};
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.style.opacity = 1;
  clearTimeout(toastT);
  toastT = setTimeout(() => {
    toastEl.style.opacity = 0;
  }, 2800);
}
function openInv(mode) {
  invMode = mode || 'abil';
  if (invOpen || menuOpen) return;
  invOpen = true;
  menuOpen = true;
  keys.clear();
  jumpHeld = false;
  ATK.lDown = ATK.rDown = false;
  HOL.q = HOL.e = false;
  skipMenu = true;
  if (document.pointerLockElement) document.exitPointerLock();
  else skipMenu = false;
  buildInv();
  if (invMode === 'char') showChar(CHI);
  else showInv(EQUIP.X || 'purple', 'X');
  invEl.querySelectorAll('.itabs [data-tab]').forEach(b => {
    b.style.display = b.dataset.tab === invMode ? '' : 'none';
    b.setAttribute('aria-pressed', 'true');
  });
  document.getElementById('invClose').textContent = 'Cerrar · F';
  invEl.classList.add('open');
  Snd.tone(300, 600, 0.18, 0.03, 'triangle');
  invRaf = requestAnimationFrame(invLoop);
}
function closeInv() {
  if (!invOpen) return;
  invOpen = false;
  menuOpen = false;
  invEl.classList.remove('open');
  cancelAnimationFrame(invRaf);
  Snd.tone(600, 300, 0.15, 0.025, 'triangle');
  if (!matchMedia('(pointer:coarse)').matches) lockMouse();
}
invEl.querySelectorAll('[data-tab]').forEach(
  b =>
    (b.onclick = () => {
      invMode = b.dataset.tab;
      buildInv();
      if (invMode === 'char') showChar(CHI);
      else showInv(EQUIP.X || 'purple', 'X');
    })
);
addEventListener(
  'keydown',
  e => {
    if (NOMBRE.abierta) return; // (la ventana del nombre se queda con las teclas)
    // F con el menú de música (desde la cajita) o el del portal abiertos lo cierra
    if (e.code === 'KeyF' && !e.repeat && (panelEl === musicEl || panelEl === viajeMenuEl)) {
      e.preventDefault();
      closeMenu(true);
    } else if (e.code === 'KeyF' && !e.repeat && !(menuOpen && !invOpen)) {
      e.preventDefault();
      if (invOpen) closeInv();
      else usarZona(zoneAt());
    } else if (e.code === 'Escape' && invOpen) {
      e.stopImmediatePropagation();
      closeInv();
    }
  },
  true
);
document.getElementById('invClose').onclick = closeInv;
invEl.addEventListener('pointerdown', e => {
  if (e.target === invEl) closeInv();
});
