/* ---------------- catálogo de habilidades: huecos del grimorio, rarezas, todas las habilidades y lo equipado ---------------- */
const SLOTS = [
  { k: 'X', key: 'X', cap: 'Definitiva', sub: 'Tu golpe más fuerte. Se recarga solo.' },
  { k: 'Q', key: 'Q', cap: 'Magia · mano izquierda', sub: 'Técnicas que se cargan en la mano izquierda.' },
  { k: 'E', key: 'E', cap: 'Magia · mano derecha', sub: 'Técnicas que se cargan en la mano derecha.' },
  { k: 'LMB', key: 'Clic izq.', cap: 'Ataque básico', sub: 'Lo que haces con el clic izquierdo.' },
  { k: 'RMB', key: 'Clic der.', cap: 'Ataque sostenido', sub: 'Lo que haces mientras mantienes el clic derecho.' },
  { k: 'Shift', key: 'Shift', cap: 'Movilidad', sub: 'Un dash o un esquive: solo puedes llevar uno.' }
];
// lo que cuesta una habilidad, para el grimorio (cost: estamina; mana: maná al lanzarla; manaS: maná por segundo)
const habCosteTxt = a =>
  a.mana
    ? ` · ${a.mana} de maná`
    : a.manaS
      ? ` · ${a.manaS} de maná por segundo`
      : a.cost
        ? ` · ${a.cost} de estamina`
        : '';
const RAR = {
  comun: ['Común', '#cfc6ee'],
  raro: ['Raro', '#6fb4ff'],
  epico: ['Épico', '#c77dff'],
  leg: ['Legendario', '#ffb84a']
};
const ABIL = {
  zenit: {
    name: 'Cenit',
    slot: 'X',
    rar: 'leg',
    desc: 'Un astrolabio fija el lugar y cae una columna de sol. 7 de daño en 2 m. Recarga de 12 s.',
    cost: 0,
    mana: 48,
    recarga: 12,
    tinte: 0xffac38,
    nota: 294
  },
  cristal: {
    name: 'Tres inviernos',
    slot: 'X',
    rar: 'leg',
    desc: 'Tres tajos de cristal cruzan la marca. 3 de daño por corte. El centro recibe los tres. Recarga de 13 s.',
    cost: 0,
    mana: 48,
    recarga: 13,
    tinte: 0x58dfff,
    nota: 440
  },
  ariete: {
    name: 'Puerta del alba',
    slot: 'X',
    rar: 'leg',
    desc: 'Proyecta un ariete de luz a 8 m. Inflige 6 de daño y aparta a quienes sigan en su camino. Recarga de 10 s.',
    cost: 0,
    mana: 40,
    recarga: 10,
    tinte: 0xff9137,
    nota: 147
  },
  micelio: {
    name: 'Bosque de bolsillo',
    slot: 'X',
    rar: 'leg',
    desc: 'Tres sombreros brotan alrededor de la marca. Cada uno estalla por 3 de daño en 1,7 m. Recarga de 13 s.',
    cost: 0,
    mana: 46,
    recarga: 13,
    tinte: 0x96ed57,
    nota: 330
  },
  ocaso: {
    name: 'Eclipse de tinta',
    slot: 'X',
    rar: 'leg',
    desc: 'Dos tirones de 1 de daño en 3 m. Al cerrarse, el eclipse inflige 6 en el centro. Recarga de 12 s.',
    cost: 0,
    mana: 46,
    recarga: 12,
    tinte: 0xb769ff,
    nota: 165
  },
  charcos: {
    name: 'Piedra saltarina',
    slot: 'X',
    rar: 'leg',
    desc: 'Tres rebotes sobre el suelo, cada uno de 4 de daño en 1,65 m. El segundo apunta a la marca. Recarga de 10 s.',
    cost: 0,
    mana: 38,
    recarga: 10,
    tinte: 0x27e1bd,
    nota: 392
  },
  falla: {
    name: 'Falla de basalto',
    slot: 'X',
    rar: 'leg',
    desc: 'Cuatro crestas de roca cada vez más anchas. 5 de daño por cresta. Un mismo enemigo solo recibe un golpe de la falla. Recarga de 10 s.',
    cost: 0,
    mana: 39,
    recarga: 10,
    tinte: 0xff4821,
    nota: 98
  },
  aurora: {
    name: 'Telar de aurora',
    slot: 'X',
    rar: 'leg',
    desc: 'Las dos alas trazan haces convergentes. 4 de daño por ala. Coloca al rival en la unión para acertar ambas. Recarga de 12 s.',
    cost: 0,
    mana: 44,
    recarga: 12,
    tinte: 0xff8ace,
    nota: 494
  },
  burbuja: {
    name: 'Burbuja de río',
    slot: 'Q',
    rar: 'epico',
    desc: 'Una burbuja crece bajo la marca y estalla. 3 de daño en 1,25 m y empuje. Recarga de 1,8 s.',
    cost: 0,
    mana: 14,
    recarga: 1.8,
    tinte: 0x3cdaf5,
    nota: 523
  },
  ascua: {
    name: 'Horno de piedra',
    slot: 'E',
    rar: 'epico',
    desc: 'Alza una corona de roca incandescente a tus pies. 3 de daño en 2 m. Recarga de 2,7 s.',
    cost: 0,
    mana: 18,
    recarga: 2.7,
    tinte: 0xff6623,
    nota: 123
  },
  seda: {
    name: 'Hilo de seda',
    slot: 'E',
    rar: 'epico',
    desc: 'Tensa una hebra hasta 6 m. Tira hacia ti de lo que toque e inflige 2 de daño. Recarga de 2,1 s.',
    cost: 0,
    mana: 14,
    recarga: 2.1,
    tinte: 0xffb3ee,
    nota: 587
  },
  red: {
    slot: 'Q',
    name: 'Rojo',
    rar: 'raro',
    desc: 'Inversión. Mantén para cargar en la mano izquierda; al soltar sale disparado y estalla en una onda roja.',
    cost: 0,
    mana: 15
  },
  blue: {
    slot: 'E',
    name: 'Azul',
    rar: 'raro',
    desc: 'Atracción. Mantén para cargar en la mano derecha; al soltar abre delante un punto azul con un remolino de luz que gira hacia su centro.',
    cost: 0,
    mana: 15
  },
  purple: {
    slot: 'X',
    name: 'Púrpura hueco',
    rar: 'leg',
    desc: 'Rojo y azul a la vez. Una esfera que avanza despacio y borra todo a su paso. También sale manteniendo Q y E juntas. Gasta mucho maná y tarda en recargarse.',
    cost: 0,
    mana: 50
  },
  slash: {
    slot: 'LMB',
    name: 'Corte de viento',
    rar: 'comun',
    desc: 'Clic: un tajo de viento que barre de lado a lado. Mantén y suelta: una estocada rápida que atraviesa paredes.',
    cost: 0
  },
  vortex: {
    slot: 'RMB',
    name: 'Torbellino',
    rar: 'comun',
    desc: 'Mantén: un remolino de viento delante de ti. Te mueves más despacio.',
    cost: 0
  },
  dash: {
    slot: 'Shift',
    kind: 'Dash',
    name: 'Impulso',
    rar: 'comun',
    desc: 'Un empujón rápido hacia donde vas. Uno en el aire; el wall jump lo recarga.',
    cost: 0
  },
  roll: {
    slot: 'Shift',
    kind: 'Esquive',
    name: 'Voltereta',
    rar: 'comun',
    desc: 'Ruedas hacia delante, rápido y corto, encogido.',
    cost: 10
  },
  blink: {
    slot: 'Shift',
    kind: 'Dash',
    name: 'Parpadeo',
    rar: 'raro',
    desc: 'Te teletransportas unos metros hacia donde vas, dejando una estela violeta. No atraviesa paredes.',
    cost: 0
  },
  comet: {
    slot: 'Shift',
    kind: 'Dash',
    name: 'Cometa',
    rar: 'epico',
    desc: 'Sales disparado envuelto en fuego.',
    cost: 10
  },
  ascend: {
    slot: 'Shift',
    kind: 'Dash',
    name: 'Corriente ascendente',
    rar: 'raro',
    desc: 'Una ráfaga de viento te lanza hacia arriba y adelante. Aparta un poco lo que tienes cerca. Perfecta para abrir el planeador.',
    cost: 12
  },
  shadow: {
    slot: 'Shift',
    kind: 'Esquive',
    name: 'Paso de sombra',
    rar: 'epico',
    desc: 'Te vuelves casi invisible un instante y corres mucho más rápido, dejando humo.',
    cost: 10
  },
  backflip: {
    slot: 'Shift',
    kind: 'Esquive',
    name: 'Mortal atrás',
    rar: 'comun',
    desc: 'Un salto mortal hacia atrás para salir de un apuro.',
    cost: 10
  },
  bolt: {
    slot: 'LMB',
    name: 'Rayo',
    rar: 'raro',
    desc: 'Un rayo sale de tu mano hasta lo primero que toca.',
    cost: 0,
    mana: 4
  },
  arcane: {
    slot: 'LMB',
    name: 'Proyectiles arcanos',
    rar: 'comun',
    desc: 'Tres orbes rosados que zigzaguean hacia delante y estallan al chocar.',
    cost: 0,
    mana: 5
  },
  barrier: {
    slot: 'RMB',
    name: 'Barrera',
    rar: 'raro',
    desc: 'Mantén: una esfera de energía reduce el daño y el empuje un 40 %. Te mueves más despacio.',
    cost: 0,
    manaS: 6
  },
  frost: {
    slot: 'RMB',
    name: 'Aliento helado',
    rar: 'epico',
    desc: 'Mantén: un chorro de escarcha delante de ti.',
    cost: 0,
    manaS: 10
  },
  meteor: {
    slot: 'Q',
    name: 'Meteoro',
    rar: 'epico',
    desc: 'Una roca en llamas cae del cielo delante de ti, revienta el suelo y deja un hueco un par de segundos.',
    cost: 0,
    mana: 25
  },
  geyser: {
    slot: 'E',
    name: 'Géiser arcano',
    rar: 'raro',
    desc: 'Abre una columna de energía delante de ti. Al brotar inflige 2 de daño. Si te metes dentro, te lanza hacia arriba.',
    cost: 0,
    mana: 18
  },
  storm: {
    slot: 'X',
    name: 'Tormenta',
    rar: 'leg',
    desc: 'Durante unos segundos caen rayos a tu alrededor sin parar.',
    cost: 0,
    mana: 45
  },
  grapple: {
    slot: 'Shift',
    kind: 'Dash',
    name: 'Enredadera',
    rar: 'raro',
    desc: 'Lanzas una enredadera hacia delante y te arrastra por el aire hasta donde se engancha.',
    cost: 10
  },
  dragon: {
    slot: 'RMB',
    name: 'Aliento de dragón',
    rar: 'epico',
    desc: 'Mantén: un chorro de fuego en cono delante de ti.',
    cost: 0,
    manaS: 12
  },
  boomerang: {
    slot: 'LMB',
    name: 'Bumerán arcano',
    rar: 'raro',
    desc: 'Lanzas una cuchilla de luz que gira, va hasta lejos y vuelve a tu mano.',
    cost: 0,
    mana: 4
  },
  stars: {
    slot: 'LMB',
    name: 'Lluvia de estrellas',
    rar: 'comun',
    desc: 'Un abanico de cinco estrellitas que estallan al chocar.',
    cost: 0,
    mana: 5
  },
  singularity: {
    slot: 'X',
    name: 'Singularidad',
    rar: 'leg',
    desc: 'Abres un agujero negro delante de ti que gira unos segundos y luego estalla.',
    cost: 0,
    mana: 50
  },
  fireball: {
    slot: 'Q',
    name: 'Bola de fuego',
    rar: 'raro',
    desc: 'Una bola de fuego que vuela recta y explota al chocar.',
    cost: 0,
    mana: 15
  },
  roots: {
    slot: 'Q',
    name: 'Raíces',
    rar: 'comun',
    desc: 'Una fila de raíces brota del suelo delante de ti, una tras otra.',
    cost: 0,
    mana: 15
  },
  frostnova: {
    slot: 'E',
    name: 'Nova de escarcha',
    rar: 'raro',
    desc: 'Un anillo de hielo sale de ti en todas direcciones.',
    cost: 0,
    mana: 18
  },
  leafstorm: {
    slot: 'E',
    name: 'Torbellino de hojas',
    rar: 'epico',
    desc: 'Un remolino de hojas avanza delante de ti.',
    cost: 0,
    mana: 18
  },
  phoenix: {
    slot: 'X',
    name: 'Alas de fénix',
    rar: 'leg',
    desc: 'Te crecen alas de fuego y vuelas libremente unos segundos: Espacio sube, C baja.',
    cost: 0,
    mana: 45
  }
};
// cada personaje lleva su propio grimorio: de salida, uno a su estilo (esto); lo que cambies se guarda para ese personaje
const PRESETS_ANTERIORES = {
  mago: { X: 'purple', Q: 'meteor', E: 'geyser', LMB: 'arcane', RMB: 'barrier', Shift: 'blink' },
  kitsune: { X: 'storm', Q: 'fireball', E: 'frostnova', LMB: 'stars', RMB: 'frost', Shift: 'shadow' },
  caballero: { X: 'purple', Q: 'red', E: 'blue', LMB: 'slash', RMB: 'barrier', Shift: 'dash' },
  seta: { X: 'storm', Q: 'roots', E: 'leafstorm', LMB: 'stars', RMB: 'vortex', Shift: 'roll' },
  bruja: { X: 'singularity', Q: 'roots', E: 'frostnova', LMB: 'boomerang', RMB: 'frost', Shift: 'shadow' },
  rana: { X: 'storm', Q: 'roots', E: 'leafstorm', LMB: 'bolt', RMB: 'vortex', Shift: 'grapple' },
  golem: { X: 'phoenix', Q: 'meteor', E: 'geyser', LMB: 'slash', RMB: 'dragon', Shift: 'comet' },
  polilla: { X: 'storm', Q: 'fireball', E: 'geyser', LMB: 'stars', RMB: 'barrier', Shift: 'ascend' }
};
const PRESETS = Object.fromEntries(Object.entries(PRESETS_ANTERIORES).map(([id, ficha]) => [id, { ...ficha }]));
PRESETS.mago.X = 'zenit';
PRESETS.kitsune.X = 'cristal';
PRESETS.caballero.X = 'ariete';
PRESETS.seta.X = 'micelio';
PRESETS.bruja.X = 'ocaso';
PRESETS.rana.X = 'charcos';
PRESETS.golem.X = 'falla';
PRESETS.polilla.X = 'aurora';
PRESETS.rana.Q = 'burbuja';
PRESETS.golem.E = 'ascua';
PRESETS.polilla.E = 'seda';
PRESETS.rana.E = 'geyser';
const presetDe = id => PRESETS[id] || PRESETS.mago;
// lo guardado, limpio: cada hueco con una habilidad de su tipo (o vacío); lo que falte, del preset del personaje
function grimLimpio(sv, id) {
  const r = { ...presetDe(id) };
  if (sv) for (const k in r) r[k] = sv[k] === null ? null : ABIL[sv[k]] && ABIL[sv[k]].slot === k ? sv[k] : r[k];
  return r;
}
const GRIM = {};
try {
  const s3 = JSON.parse(guardadoLeer('inv3') || 'null');
  if (s3) Object.assign(GRIM, s3);
} catch (e) {}
// Actualizar solo configuraciones idénticas a las de fábrica de la versión anterior.
for (const [id, antiguo] of Object.entries(PRESETS_ANTERIORES)) {
  if (GRIM[id] && Object.keys(antiguo).every(k => GRIM[id][k] === antiguo[k])) delete GRIM[id];
}
const EQUIP = grimLimpio(GRIM[CHARS[CHI].id], CHARS[CHI].id);
// al cambiar de personaje, su grimorio
function grimCargar(id) {
  Object.assign(EQUIP, grimLimpio(GRIM[id], id));
}
function grimReiniciar(id) {
  delete GRIM[id];
  grimCargar(id);
  saveInv();
}
const saveInv = () => {
  GRIM[CHARS[CHI].id] = { ...EQUIP };
  try {
    guardadoPoner('inv3', JSON.stringify(GRIM));
  } catch (e) {}
};
