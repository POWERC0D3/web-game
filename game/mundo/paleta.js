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
