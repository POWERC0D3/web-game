
/* ======================= sonido ======================= */
/* ---- personajes: solo cambian lo estético (forma, colores, animación, sonidos, estela y luz de la mano) ---- */
const CHARS = [
  {
    id: 'mago',
    name: 'Power',
    title: 'El mago del candelabro',
    desc: 'Aprendiz de la capilla en ruinas. Nunca suelta su mini candelabro, y su capa granate se agita con cualquier soplo de viento.',
    traits: [
      'Paso: suave, de tela',
      'Salto: un silbido mágico',
      'Estela: ninguna, va discreto',
      'Luz: llama cálida de vela'
    ],
    anim: { bob: 0.03, hop: 0, lean: 1, sway: 0, float: 0, squash: 1 },
    flame: [
      [31, 46],
      [49, 48, 31],
      [39, 49]
    ],
    ramp: [21, 59, 46, 31, 60],
    glow: [255, 214, 168],
    trail: null
  },
  {
    id: 'kitsune',
    name: 'Yuki',
    title: 'La zorra de nieve',
    desc: 'Un espíritu del bosque que baja de las cumbres. Va dando saltitos, mueve las orejas con todo y lleva un fuego fatuo azul flotando en la mano.',
    traits: ['Paso: golpecitos ligeros', 'Salto: un gritito agudo', 'Estela: chispas azules', 'Luz: fuego fatuo frío'],
    anim: { bob: 0.03, hop: 0.05, lean: 1.3, sway: 0, float: 0, squash: 1.2 },
    flame: [
      [34, 35],
      [57, 34, 35],
      [39, 57]
    ],
    ramp: [8, 23, 35, 34, 57],
    glow: [190, 220, 255],
    trail: { cols: [57, 34, 39], rate: 0.35, up: 0.6 }
  },
  {
    id: 'caballero',
    name: 'Clank',
    title: 'El caballero de hojalata',
    desc: 'Una armadura vieja que despertó sola. Camina tieso y pesado, suena a lata en cada paso y su visor brilla como un farol.',
    traits: [
      'Paso: metal contra piedra',
      'Salto: un ¡clonk! oxidado',
      'Estela: chispas al caer',
      'Luz: farolillo de aceite'
    ],
    anim: { bob: 0.022, hop: 0, lean: 0.35, sway: 0, float: 0, squash: 0.5, stiff: true },
    flame: [
      [31, 46],
      [49, 48, 31],
      [39, 49]
    ],
    ramp: [21, 59, 46, 31, 60],
    glow: [255, 205, 150],
    trail: { cols: [32, 31, 39], rate: 0, land: true }
  },
  {
    id: 'seta',
    name: 'Moko',
    title: 'El champiñón curioso',
    desc: 'Brotó en la isla del pantano y se fue a ver mundo. Rebota al andar, se tambalea a los lados y suelta esporas cuando corre.',
    traits: [
      'Paso: ¡pop!, ¡pop!',
      'Salto: un ¡boing! blandito',
      'Estela: esporas que flotan',
      'Luz: setita que brilla'
    ],
    anim: { bob: 0.04, hop: 0.02, lean: 0.8, sway: 0.14, float: 0, squash: 2.2 },
    flame: [
      [33, 57],
      [57, 33, 34],
      [39, 57]
    ],
    ramp: [9, 12, 33, 57, 39],
    glow: [190, 255, 215],
    trail: { cols: [58, 62, 39], rate: 0.25, up: 0.3, slow: true }
  },
  {
    id: 'bruja',
    name: 'Nox',
    title: 'La bruja de la ceniza',
    desc: 'Nadie sabe cuántos siglos tiene. Casi no toca el suelo: flota, deja humo al pasar y sus ojos brillan en la oscuridad.',
    traits: ['Paso: un susurro', 'Salto: un soplo hueco', 'Estela: humo oscuro', 'Luz: cristal violeta'],
    anim: { bob: 0.012, hop: 0, lean: 1.4, sway: 0, float: 0.045, squash: 0.6 },
    flame: [
      [36, 61],
      [62, 36, 61],
      [39, 62]
    ],
    ramp: [1, 40, 61, 36, 62],
    glow: [225, 190, 255],
    trail: { cols: [53, 4, 2], rate: 0.45, up: 0.25, smoke: true }
  },
  {
    id: 'rana',
    name: 'Pip',
    title: 'La rana del chubasquero',
    desc: 'Exploradora incansable con su chubasquero amarillo y su mochila. Va a saltos, croa al saltar y salpica gotitas por donde pasa.',
    traits: ['Paso: chof, chof', 'Salto: un ¡croac!', 'Estela: gotitas de agua', 'Luz: tarro de luciérnagas'],
    anim: { bob: 0.02, hop: 0.075, lean: 1, sway: 0, float: 0, squash: 1.8 },
    flame: [
      [33, 32],
      [32, 49, 33],
      [39, 49]
    ],
    ramp: [9, 33, 32, 49, 39],
    glow: [235, 255, 170],
    trail: { cols: [57, 15, 39], rate: 0.3, up: 1.2, drop: true }
  },
  {
    id: 'golem',
    name: 'Brasa',
    title: 'El gólem de carbón',
    desc: 'Un pedrusco que se despertó dentro de una hoguera y nunca se apagó del todo. Pisa fuerte, tiembla el suelo y por sus grietas se escapan brasas.',
    traits: [
      'Paso: piedra que retumba',
      'Salto: un gruñido de roca',
      'Estela: brasas encendidas',
      'Luz: carbón al rojo'
    ],
    anim: { bob: 0.016, hop: 0, lean: 0.45, sway: 0.03, float: 0, squash: 0.4, stiff: true },
    flame: [
      [46, 31],
      [31, 47, 46],
      [49, 32]
    ],
    ramp: [20, 21, 46, 31, 48],
    glow: [255, 165, 105],
    trail: { cols: [31, 46, 47], rate: 0.35, up: 0.9 }
  },
  {
    id: 'polilla',
    name: 'Lumi',
    title: 'La polilla lunar',
    desc: 'Sale solo cuando la isla se queda en silencio. Revolotea a un palmo del suelo, bate sus alas lavanda y va dejando polvo de luna.',
    traits: ['Paso: casi no se oye', 'Salto: campanillas', 'Estela: polvo de luna', 'Luz: farolillo de luna'],
    anim: { bob: 0.018, hop: 0, lean: 1.2, sway: 0.05, float: 0.06, squash: 0.8 },
    flame: [
      [57, 34],
      [58, 57, 62],
      [39, 58]
    ],
    ramp: [61, 62, 58, 57, 39],
    glow: [215, 205, 255],
    trail: { cols: [39, 58, 62, 32], rate: 0.4, up: 0.35, slow: true }
  }
];
let CHI = 4;
try {
  const sv = localStorage.getItem('isla-char2');
  if (sv !== null) CHI = clamp(+sv | 0, 0, CHARS.length - 1);
} catch (e) {}
let CH = CHARS[CHI];
const CH_PARTS = ['hero', 'face', 'skirt', 'hood', 'legL', 'legR', 'cape1', 'cape2'];
