/* ---- la interfaz de combate: vida, maná, estamina y habilidades ----
   - Abajo en el centro (#hudBarras), vida y maná: dos barras finas del mismo ancho, con su número al lado. Lo que
     pierdes se queda un momento en claro y luego baja (HUD.fv, HUD.fm: el rastro, como en un MMO). Con poca vida la
     barra late y se oye un latido suave; sin maná para lo que querías, la de maná parpadea (MANA.faltaT).
   - La estamina, un arco junto a tu personaje (#stArco), como en un Zelda: solo se ve cuando no está llena; rojo si
     estás agotado (ST.agot).
   - Abajo a la derecha (#habBar), un cuadrado por hueco del grimorio (HAB_BARRA): su icono, su tecla, la recarga que
     se vacía como un reloj (con los segundos si queda más de uno), en gris si no llega el maná o la estamina y con
     borde claro mientras la mantienes. Al acabar una recarga larga, un destello.
   hudPaso() va cada fotograma, desde el bucle; solo toca el DOM cuando algo cambia. */
const HUD = { el: null, fv: VIDA_MAX, fm: 100, t: 0, latido: 0, celdas: [], vista: {} },
  HAB_BARRA = [
    ['LMB', 'Izq'],
    ['RMB', 'Der'],
    ['Q', 'Q'],
    ['E', 'E'],
    ['X', 'X'],
    ['Shift', 'Shift']
  ],
  HUD_RASTRO = 0.45; // s que se queda quieto el rastro antes de bajar

function hudMontar() {
  const $ = id => document.getElementById(id);
  HUD.el = {
    vida: $('hudBarras').querySelector('.vida'),
    mana: $('hudBarras').querySelector('.mana'),
    arco: $('stArco'),
    arcoV: $('stArco').querySelector('.v'),
    bar: $('habBar')
  };
  for (const k of ['vida', 'mana']) {
    const b = HUD.el[k];
    b.v = b.querySelector('.v');
    b.g = b.querySelector('.g');
    b.n = b.querySelector('b');
  }
  HUD.el.bar.innerHTML = HAB_BARRA.map(
    ([, tecla]) =>
      `<div class="hc"><canvas width="64" height="64"></canvas><div class="cd"></div><div class="t"></div><div class="k">${tecla}</div></div>`
  ).join('');
  HUD.celdas = [...HUD.el.bar.children].map((el, i) => ({
    el,
    slot: HAB_BARRA[i][0],
    ctx: el.querySelector('canvas').getContext('2d'),
    cd: el.querySelector('.cd'),
    t: el.querySelector('.t'),
    ab: undefined,
    clase: '',
    p: -1,
    txt: '',
    listaT: -9,
    resto: 0
  }));
}
// lo que se ve de una barra: el valor, el rastro y el número
function hudBarra(b, v, max, rastro, n) {
  const w = (clamp(v / max, 0, 1) * 100).toFixed(1) + '%',
    g = (clamp(rastro / max, 0, 1) * 100).toFixed(1) + '%';
  if (b.v.style.width !== w) b.v.style.width = w;
  if (b.g.style.width !== g) b.g.style.width = g;
  if (b.n.textContent !== n) b.n.textContent = n;
}
// el rastro: quieto un momento después de perder, y luego baja hasta el valor; si sube, lo sigue
function hudRastro(r, v, desdeT, dt) {
  if (v >= r) return v;
  if (G.now - desdeT < HUD_RASTRO) return r;
  return Math.max(v, r - Math.max(6, (r - v) * 4) * dt);
}
function hudPaso() {
  if (!HUD.el) {
    if (!document.getElementById('hudBarras')) return;
    hudMontar();
  }
  const dt = clamp(G.now - HUD.t, 0, 0.1);
  HUD.t = G.now;
  const E = HUD.el;
  // vida
  HUD.fv = hudRastro(HUD.fv, VIDA.v, VIDA.golpeT, dt);
  hudBarra(E.vida, VIDA.v, VIDA_MAX, HUD.fv, String(Math.ceil(VIDA.v)));
  const baja = VIDA.v <= VIDA_MAX * 0.3 && !VIDA.muerto;
  E.vida.classList.toggle('baja', baja);
  if (baja && G.now - HUD.latido > 1.05) {
    HUD.latido = G.now;
    Snd.tone(74, 52, 0.1, 0.045, 'sine');
    setTimeout(() => Snd.tone(66, 48, 0.12, 0.035, 'sine'), 170);
  }
  // maná
  HUD.fm = hudRastro(HUD.fm, MANA.v, MANA.gastoT, dt);
  hudBarra(E.mana, MANA.v, MANA.max, HUD.fm, String(Math.floor(MANA.v)));
  E.mana.classList.toggle('falta', G.now - MANA.faltaT < 0.4);
  hudEstamina();
  hudHabilidades();
}
// el arco de la estamina, a la derecha de tu personaje
function hudEstamina() {
  const E = HUD.el,
    k = ST.v / ST.max,
    ver = (k < 0.999 || ST.agot) && !MAP.on;
  if (ver !== HUD.vista.arco) {
    HUD.vista.arco = ver;
    E.arco.classList.toggle('on', ver);
  }
  if (!ver && E.arco.style.opacity === '0') return;
  const p = project([hero.x, hero.y + 0.55, hero.z]);
  E.arco.style.left = (p[0] * innerWidth + 34).toFixed(0) + 'px';
  E.arco.style.top = (p[1] * innerHeight).toFixed(0) + 'px';
  const dash = (k * 56.55).toFixed(2) + ' 56.55'; // (2π · 9)
  if (E.arcoV.getAttribute('stroke-dasharray') !== dash) E.arcoV.setAttribute('stroke-dasharray', dash);
  E.arco.classList.toggle('agot', ST.agot);
  E.arco.classList.toggle('falta', G.now - ST.faltaT < 0.4);
}
// la recarga de lo que hay en un hueco: [lo que falta, lo que dura] en segundos
function hudRecarga(slot, ab) {
  if (slot === 'Shift' && ab === 'dash') return [hero.dashT || 0, MV.dashCD];
  if (slot === 'Shift' && ab === 'roll') return [hero.rollCD || 0, 0.65];
  if (ab === 'purple') return [Math.max(0, (HOL.cd || 0) - G.now), HOL.cdT || 1];
  return [Math.max(0, (ABX.cd[ab] || 0) - G.now), ABX.cdT[ab] || 1];
}
// ¿la estás usando ahora? (mantener, cargar)
function hudActiva(slot, ab) {
  if (ABX.hold && ABX.hold === ab) return true;
  if (ab === 'vortex') return ATK.rDown;
  if (ab === 'slash') return ATK.lDown;
  if (ab === 'red') return HOL.q;
  if (ab === 'blue') return HOL.e;
  if (ab === 'purple') return HOL.on;
  if (ABX.conjuros?.some(c => c.id === ab)) return true;
  return false;
}
function hudHabilidades() {
  for (const c of HUD.celdas) {
    const ab = EQUIP[c.slot] || null,
      a = ab && ABIL[ab];
    if (ab !== c.ab) {
      c.ab = ab;
      c.ctx.clearRect(0, 0, 64, 64);
      if (a && VOX[ab]) drawVox(c.ctx, VOX[ab], 0.75);
    }
    let clase = 'hc',
      p = 0,
      txt = '';
    if (!a) clase += ' vacia';
    else {
      const [resto, total] = hudRecarga(c.slot, ab);
      if (resto > 0) {
        p = clamp(resto / total, 0, 1);
        if (resto >= 1) txt = String(Math.ceil(resto));
      } else if (c.resto > 0 && total >= 1.5) c.listaT = G.now;
      c.resto = resto;
      const mana = a.mana || (a.manaS || 0) * 0.25;
      if (mana && MANA.v < mana && !MANA.inf) clase += ' sinmana';
      else if (a.cost && (ST.agot || ST.v < a.cost) && !ST.inf) clase += ' sinst';
      if (hudActiva(c.slot, ab)) clase += ' activa';
      if (G.now - c.listaT < 0.3) clase += ' lista';
    }
    if (clase !== c.clase) c.el.className = c.clase = clase;
    const pp = Math.round(p * 360);
    if (pp !== c.p) {
      c.p = pp;
      c.cd.style.setProperty('--p', pp + 'deg');
    }
    if (txt !== c.txt) c.t.textContent = c.txt = txt;
  }
}
