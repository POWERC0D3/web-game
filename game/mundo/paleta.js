/* ---------------- paleta ---------------- */
const PAL = [
  0x000000,
  0x15121f,
  0x221d33,
  0x2f2947,
  0x3e375c,
  0x524a73,
  0x6a628c,
  0x857ea6,
  0x0d1f3a, // 1-8 (8 = agua) piedra índigo
  0x0b1416,
  0x102020,
  0x162c27,
  0x1e3a2e,
  0x2a4a34,
  0x3a5e3c,
  0x16365a, // 9-15 (15 = agua) hierba nocturna
  0x1a1218,
  0x2a1c22,
  0x3d2a2c,
  0x553a36, // 16-19 tierra
  0x2b1a14,
  0x45281a, // 20-21 madera
  0x141c46,
  0x1f2f7a,
  0x2d47b0,
  0x4f74e0, // 22-25 capucha
  0x5a1228,
  0x9a2235,
  0xd84448, // 26-28 capa
  0x0c0814, // 29 cara
  0xff3b5c,
  0xffb02e,
  0xffe94a,
  0x3cdc6e,
  0x2ec8ff,
  0x5a6bff,
  0xb04dff,
  0xff5ad6, // 30-37 vidriera
  0xfff6d8,
  0xffffff, // 38-39
  0x4a0c3a,
  0x6e1044,
  0x24608a,
  0xc4204a,
  0xe23c48,
  0xf05a3c,
  0xf8823a,
  0xffa83e,
  0xffcc55,
  0xfff0b0, // 40-49 disco
  0xffc94a,
  0xff4fd8,
  0x4aa3c4, // 50-52 oro, magenta, violeta
  0x2e2b48,
  0x4a4670,
  0x7c78a6, // 53-55 nubes y lluvia
  0x1f8fb0,
  0x5ee6ff, // 56-57 cristal
  0xd8ccff, // 58 lavanda
  0x9a5a32,
  0xffc070, // 59-60 farol
  0x6a2a8a,
  0xb88ae8, // 61-62 violeta
  0xf09ab2 // 63 rosa cerdito
];
const GLASS = [30, 31, 32, 33, 34, 35, 36, 37];
const WATER = [1, 8, 15, 42, 52, 57, 39];
// el agua de día: azules suaves y claros, poco saturados (agua de verdad, no azul intenso). Del fondo a la espuma
const AGUA_DIA = [0x2f5566, 0x3f6e80, 0x5a8c9a, 0x79a9b2, 0x9cc3c7, 0xc4dcdc, 0xeef6f2].map(
  h => ((h >> 16) & 255) + ((h >> 8) & 255) * 256 + (h & 255) * 65536
);
const PACK = PAL.map(h => ((h >> 16) & 255) + ((h >> 8) & 255) * 256 + (h & 255) * 65536);
const DR = [40, 40, 41, 41, 43, 44, 45, 46, 47, 48, 49, 38, 39, 39];

/* ---- colores de los mapas de arte (mundo/mapas-arte.js) ----
   Van detrás de los 64 de siempre: PA.nombre es su índice en PAL_TODO (64, 65…), y se usan igual que los de PAL en
   las rampas de los prototipos y de los materiales del terreno. El juego no los ve tal cual: cada píxel acaba en el
   color más cercano de la paleta con la que se dibuja (64 colores); la de cada mapa de arte la elige el mapa
   (arte.paleta, en mapas-arte.js). Los nuevos, siempre al final (no se mueven los índices de los que ya hay). */
const PAL_ARTE = {
  // cielo del alba: azules hondos, nubes azuladas y rosas
  cieloNoche: 0x101a3e,
  cieloHondo: 0x2c3c8e,
  cieloAzul: 0x3e55b4,
  cieloMedio: 0x5671cc,
  cieloClaro: 0x7e98de,
  nubeAzul: 0xa9b8ea,
  nubeRosa: 0xf2a6ba,
  nubeRosaClara: 0xf9cfd6,
  nubeRosaHonda: 0xd97f9c,
  // castillo: piedra blanca y crema con sombra rosada, tejados azules, ventanas y banderín
  muroLuz: 0xfffaf2,
  muro: 0xf6e6dc,
  muroSombra: 0xe4c6c0,
  muroHondo: 0xc19aa6,
  muroOscuro: 0x8e6f86,
  tejado1: 0x1e2266,
  tejado2: 0x2f3590,
  tejado3: 0x4a50b8,
  tejado4: 0x7276d6,
  ventana: 0x9c3e3a,
  ventanaLuz: 0xffc46a,
  banderin: 0xf07a92,
  // peñasco y agujas rosas
  rocaRosaLuz: 0xfbdcd2,
  rocaRosa: 0xefbcb6,
  rocaRosaMedia: 0xdc9ea2,
  rocaRosaSombra: 0xb87c8c,
  rocaRosaHonda: 0x8a5872,
  // prado del castillo: verdes vivos, musgo, arbustos oscuros, camino claro y flores
  cesped1: 0x1c4a34,
  cesped2: 0x2b6a3a,
  cesped3: 0x438c3c,
  cesped4: 0x67ac42,
  cesped5: 0x94c84e,
  cesped6: 0xc2e06a,
  musgo1: 0x7fb63a,
  musgo2: 0xb4d852,
  arbusto1: 0x12302c,
  arbusto2: 0x1d4436,
  arbusto3: 0x2d5c42,
  arbusto4: 0x4a7a4a,
  camino1: 0xf4ead4,
  camino2: 0xe0cfb2,
  camino3: 0xc4ae94,
  florAmarilla: 0xf8cc3a,
  florAmarillaLuz: 0xffe68a,
  florBlanca: 0xfff8ee,
  florAzul: 0x9ec4f4,
  florRojo: 0xd8343a,
  // amapolas: rojos, tallos, cielo de verano, cúmulos y la casita
  amapola1: 0x6e0812,
  amapola2: 0xa80e1c,
  amapola3: 0xd81c26,
  amapola4: 0xf4422e,
  amapola5: 0xff7a5a,
  tallo1: 0x1a3018,
  tallo2: 0x2c4a22,
  tallo3: 0x48682c,
  tallo4: 0x6e8a36,
  veranoHondo: 0x1e4f78,
  veranoAzul: 0x2f6c98,
  veranoMedio: 0x4a8ab4,
  veranoClaro: 0x78acd0,
  cumulo1: 0xffffff,
  cumulo2: 0xeef2f8,
  cumulo3: 0xd2dcea,
  cumulo4: 0xa9b8cc,
  cumulo5: 0x7e90aa,
  casaLuz: 0xfbf7f0,
  casa: 0xe8e0d6,
  casaSombra: 0xb8aea6,
  tejaGris1: 0x6c6a6c,
  tejaGris2: 0x98969a,
  tejaGris3: 0xc6c4c6,
  ocaso1: 0xf6b27a,
  ocaso2: 0xe0846a,
  ocaso3: 0xa86486,
  // templo colgante: roca parda, musgo, laca roja, tejas de pizarra, piedra gris, cascadas y niebla del abismo
  pardo1: 0x2a2224,
  pardo2: 0x44342e,
  pardo3: 0x64503f,
  pardo4: 0x8a6e54,
  pardo5: 0xb09272,
  liquen1: 0x3c6a2a,
  liquen2: 0x5e9630,
  liquen3: 0x8cbe3e,
  liquen4: 0xc4e060,
  laca1: 0x5a1416,
  laca2: 0x8e2420,
  laca3: 0xbc3a2c,
  laca4: 0xe0644a,
  pizarra1: 0x1a1e28,
  pizarra2: 0x2c3240,
  pizarra3: 0x48505e,
  losa1: 0x5e5c58,
  losa2: 0x86847c,
  losa3: 0xaeaaa0,
  losa4: 0xd4d0c4,
  niebla1: 0x16243a,
  niebla2: 0x2a3e5a,
  niebla3: 0x4a6684,
  niebla4: 0x7c98b4,
  niebla5: 0xb4c8da,
  espuma: 0xeef6fa,
  oroTemplo: 0xe8b84a,
  estanque1: 0x1e4e5a,
  estanque2: 0x2f7280,
  estanque3: 0x58a0a8,
  nenufar: 0x4e9640,
  florRosa: 0xf08cc0,
  // huerto de la mano: verdes salvia apagados, mármol crema, latón y verdín, peras, corteza y un cielo de pergamino
  salvia1: 0x18221c,
  salvia2: 0x27352a,
  salvia3: 0x3b4c39,
  salvia4: 0x55684a,
  salvia5: 0x7a8a5e,
  salvia6: 0xa8b07c,
  marmol1: 0x5e554c,
  marmol2: 0x8c8272,
  marmol3: 0xb8ad98,
  marmol4: 0xdcd2bc,
  marmol5: 0xf4ecda,
  laton1: 0x4e3212,
  laton2: 0x86591e,
  laton3: 0xc08c34,
  laton4: 0xeccb6e,
  verdin1: 0x1a3232,
  verdin2: 0x2b4f4a,
  verdin3: 0x4c7a70,
  pera1: 0x7c6e28,
  pera2: 0xb89e3e,
  pera3: 0xe2cc74,
  peraRosa: 0xd27c66,
  corteza1: 0x241c16,
  corteza2: 0x3e3226,
  corteza3: 0x63523f,
  corteza4: 0x8e7b62,
  perg1: 0xece2c4,
  perg2: 0xcfc6a2,
  perg3: 0xa7a684,
  // el Custodio velado (mob de élite): túnica de hueso y rosa con sombras azul violeta, acero oscuro, ojos verdes
  velo1: 0x1e1a34,
  velo2: 0x3e3658,
  velo3: 0x6e5f84,
  velo4: 0xa48ca6,
  velo5: 0xd2b4be,
  velo6: 0xf0d8d4,
  velo7: 0xfff2ea,
  acero1: 0x0e1016,
  acero2: 0x1e222c,
  acero3: 0x383e4c,
  acero4: 0x68707e,
  craneo1: 0x141218,
  craneo2: 0x2c2832,
  craneo3: 0x58525e,
  ojo1: 0x5cf08a,
  ojo2: 0xc6ffd2
};
const PA = {};
const PAL_TODO = PAL.slice();
for (const [k, h] of Object.entries(PAL_ARTE)) {
  PA[k] = PAL_TODO.length;
  PAL_TODO.push(h);
}
const PACK_TODO = PAL_TODO.map(h => ((h >> 16) & 255) + ((h >> 8) & 255) * 256 + (h & 255) * 65536);
