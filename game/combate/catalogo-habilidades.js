/* ---------------- catálogo de habilidades: huecos del grimorio, rarezas, todas las habilidades y lo equipado ---------------- */
const SLOTS = [
  { k: 'X', key: 'X', cap: 'Definitiva', sub: 'Tu golpe más fuerte. Se recarga solo.' },
  { k: 'Q', key: 'Q', cap: 'Magia · mano izquierda', sub: 'Técnicas que se cargan en la mano izquierda.' },
  { k: 'E', key: 'E', cap: 'Magia · mano derecha', sub: 'Técnicas que se cargan en la mano derecha.' },
  { k: 'LMB', key: 'Clic izq.', cap: 'Ataque básico', sub: 'Lo que haces con el clic izquierdo.' },
  { k: 'RMB', key: 'Clic der.', cap: 'Ataque sostenido', sub: 'Lo que haces mientras mantienes el clic derecho.' },
  { k: 'Shift', key: 'Shift', cap: 'Movilidad', sub: 'Un dash o un esquive: solo puedes llevar uno.' }
];
const RAR = {
  comun: ['Común', '#cfc6ee'],
  raro: ['Raro', '#6fb4ff'],
  epico: ['Épico', '#c77dff'],
  leg: ['Legendario', '#ffb84a']
};
const ABIL = {
  red: {
    slot: 'Q',
    name: 'Rojo',
    rar: 'raro',
    desc: 'Inversión. Mantén para cargar en la mano izquierda; al soltar sale disparado y estalla repeliendo todo lo que hay alrededor.',
    cost: 15
  },
  blue: {
    slot: 'E',
    name: 'Azul',
    rar: 'raro',
    desc: 'Atracción. Mantén para cargar en la mano derecha; al soltar abre un punto delante que lo arrastra todo hacia su centro y lo aplasta.',
    cost: 15
  },
  purple: {
    slot: 'X',
    name: 'Púrpura hueco',
    rar: 'leg',
    desc: 'Rojo y azul a la vez. Una esfera que avanza despacio y borra todo a su paso. También sale manteniendo Q y E juntas. No gasta estamina: se recarga sola.',
    cost: 0
  },
  slash: {
    slot: 'LMB',
    name: 'Corte de viento',
    rar: 'comun',
    desc: 'Clic: un tajo de viento que barre de lado a lado. Mantén y suelta: estocada que atraviesa paredes.',
    cost: 0
  },
  vortex: {
    slot: 'RMB',
    name: 'Torbellino',
    rar: 'comun',
    desc: 'Mantén: un remolino delante de ti que levanta y hace girar lo que toca. Te mueves más despacio.',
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
    desc: 'Sales disparado envuelto en fuego, apartando todo lo que encuentras a tu paso.',
    cost: 10
  },
  ascend: {
    slot: 'Shift',
    kind: 'Dash',
    name: 'Corriente ascendente',
    rar: 'raro',
    desc: 'Una ráfaga de viento te lanza hacia arriba y adelante. Perfecta para abrir el planeador.',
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
    desc: 'Un rayo sale de tu mano hasta lo primero que toca y lo sacude.',
    cost: 0
  },
  arcane: {
    slot: 'LMB',
    name: 'Proyectiles arcanos',
    rar: 'comun',
    desc: 'Tres orbes rosados que zigzaguean hacia delante y estallan al chocar.',
    cost: 0
  },
  barrier: {
    slot: 'RMB',
    name: 'Barrera',
    rar: 'raro',
    desc: 'Mantén: una esfera de energía te rodea y aparta todo lo que tienes cerca. Te mueves más despacio.',
    cost: 0
  },
  frost: {
    slot: 'RMB',
    name: 'Aliento helado',
    rar: 'epico',
    desc: 'Mantén: un chorro de escarcha que abre un pasillo delante de ti.',
    cost: 0
  },
  meteor: {
    slot: 'Q',
    name: 'Meteoro',
    rar: 'epico',
    desc: 'Una roca en llamas cae del cielo delante de ti, revienta el suelo y deja un cráter un par de segundos.',
    cost: 20
  },
  geyser: {
    slot: 'E',
    name: 'Géiser arcano',
    rar: 'raro',
    desc: 'Abre una columna de energía delante de ti que lo levanta todo. Si te metes dentro, te lanza hacia arriba.',
    cost: 15
  },
  storm: {
    slot: 'X',
    name: 'Tormenta',
    rar: 'leg',
    desc: 'Durante unos segundos caen rayos a tu alrededor sin parar.',
    cost: 0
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
    desc: 'Mantén: un chorro de fuego en cono que empuja y aparta todo lo que tienes delante.',
    cost: 0
  },
  boomerang: {
    slot: 'LMB',
    name: 'Bumerán arcano',
    rar: 'raro',
    desc: 'Lanzas una cuchilla de luz que gira, va hasta lejos y vuelve a tu mano.',
    cost: 0
  },
  stars: {
    slot: 'LMB',
    name: 'Lluvia de estrellas',
    rar: 'comun',
    desc: 'Un abanico de cinco estrellitas que estallan al chocar.',
    cost: 0
  },
  singularity: {
    slot: 'X',
    name: 'Singularidad',
    rar: 'leg',
    desc: 'Abres un agujero negro delante de ti que lo arrastra todo durante unos segundos y luego estalla.',
    cost: 0
  },
  fireball: {
    slot: 'Q',
    name: 'Bola de fuego',
    rar: 'raro',
    desc: 'Una bola de fuego que vuela recta y explota al chocar, empujando todo lo que pilla.',
    cost: 15
  },
  roots: {
    slot: 'Q',
    name: 'Raíces',
    rar: 'comun',
    desc: 'Una fila de raíces brota del suelo delante de ti, una tras otra, levantándolo todo.',
    cost: 12
  },
  frostnova: {
    slot: 'E',
    name: 'Nova de escarcha',
    rar: 'raro',
    desc: 'Un anillo de hielo sale de ti en todas direcciones y aparta lo que hay alrededor.',
    cost: 15
  },
  leafstorm: {
    slot: 'E',
    name: 'Torbellino de hojas',
    rar: 'epico',
    desc: 'Un remolino de hojas avanza delante de ti y levanta todo lo que encuentra.',
    cost: 15
  },
  phoenix: {
    slot: 'X',
    name: 'Alas de fénix',
    rar: 'leg',
    desc: 'Te crecen alas de fuego y vuelas libremente unos segundos: Espacio sube, C baja.',
    cost: 0
  }
};
const EQUIP = { Q: 'meteor', E: 'geyser', LMB: 'arcane', RMB: 'dragon', Shift: 'ascend', X: 'purple' };
try {
  const sv = JSON.parse(localStorage.getItem('isla-inv2') || 'null');
  if (sv && 'Ctrl' in sv) {
    sv.Shift = sv.Shift === 'dash' && sv.Ctrl ? sv.Ctrl : sv.Shift;
    delete sv.Ctrl;
  }
  if (sv) for (const k in EQUIP) EQUIP[k] = sv[k] === null ? null : ABIL[sv[k]] ? sv[k] : EQUIP[k];
} catch (e) {}
const saveInv = () => {
  try {
    localStorage.setItem('isla-inv2', JSON.stringify(EQUIP));
  } catch (e) {}
};
