/* ---- pincel: los materiales que se pintan en el editor (hierba y agua) ----
   Cada material es una familia de prototipos «manchas» pequeñas (categoría 'pincel'); el pincel del editor
   (editor/editor-pincel.js) las pone como entidades en una rejilla de PINCEL_PASO, una por celda, así que tapan sin
   huecos ni montones. Se guardan con el mapa como el resto de entidades.
   Hierba: briznas como las de la isla (13-hierba.part.js). Agua: discos planos como los charcos, con la marca -72 (los
   reflejos y las cáusticas del río) y el color animado cada fotograma (pincelAgua: el destello de los charcos).
   Añadir un material: sus prototipos «nombre_1…» en la categoría 'pincel' y una entrada en PINCEL_MAT. */
const PINCEL_PASO = 0.5;
const PINCEL_MAT = {
  hierba: { nombre: 'hierba', variantes: 4, salto: 0.08 },
  agua: { nombre: 'agua', variantes: 3, salto: 0 }
};
// hierba: briznas en un círculo de 0,34 (cubre su celda y un poco de las de al lado), alguna flor
for (let v = 1; v <= PINCEL_MAT.hierba.variantes; v++)
  proto(
    `hierba_${v}`,
    'pincel',
    ({ B, P, azar }) => {
      for (let n = 0; n < 26; n++) {
        const a = azar() * TAU,
          r = 0.34 * Math.sqrt(azar()),
          x = Math.cos(a) * r,
          z = Math.sin(a) * r,
          h = 0.1 + azar() * 0.2 + (azar() < 0.08 ? 0.12 : 0),
          segs = h > 0.22 ? 4 : 3,
          flor = azar() < 0.015;
        for (let s = 0; s < segs; s++) {
          const f = (s + 1) / segs,
            top = s === segs - 1,
            col =
              top && flor
                ? [58, 32, 37, 58][(azar() * 4) | 0]
                : [10, 11, 12, 13, 14][Math.min(4, Math.floor(f * 3.2 + azar() * 1.4))];
          B.iso(
            x + (azar() - 0.5) * 0.02 * f,
            -0.02 + h * f,
            z + (azar() - 0.5) * 0.02 * f,
            top && flor ? 0.034 : 0.03,
            P(col),
            2.6,
            {}
          );
        }
      }
    },
    { choque: false }
  );
// agua: un disco de 0,42 (en la rejilla de 0,5 cubre también las esquinas) hecho de discos planos a 4 cm del suelo
// (como los charcos: más abajo se mezcla con los splats del suelo), a mano (crudo: el
// constructor se come filas de discos tan finos); el color lo pone pincelAgua
for (let v = 1; v <= PINCEL_MAT.agua.variantes; v++)
  proto(
    `agua_${v}`,
    'pincel',
    ({ azar }) => {
      const L = [];
      for (let z = -0.42; z <= 0.42; z += 0.045)
        for (let x = -0.42; x <= 0.42; x += 0.045) {
          const jx = x + (azar() - 0.5) * 0.01,
            jz = z + (azar() - 0.5) * 0.01;
          if (Math.hypot(jx, jz) <= 0.42) L.push([jx, 0.042, jz, 0.05, 0.006, 0.05, PACK[WATER[2]], 2.8, 0]);
        }
      return L;
    },
    { crudo: true, choque: false, marca: -72 }
  );
PROTO_CATS.push('pincel');
const pincelMat = proto => (PROTOS[proto] && PROTOS[proto].cat === 'pincel' ? proto.replace(/_\d+$/, '') : null);

// el color del agua pintada: como los charcos (más clara en el borde) con destellos que se mueven; cada 2 fotogramas,
// solo cerca de lo que se mira
function pincelAgua(t) {
  if (!G || G.fr % 2) return;
  const D = G.D,
    tw = calmaReloj(t),
    ad = G.aguaDia ?? 2,
    cx = ED.on ? ED.foco[0] : hero.x,
    cz = ED.on ? ED.foco[2] : hero.z;
  for (const e of ENTS.values()) {
    if (!e.visible || e.proto[0] !== 'a' || pincelMat(e.proto) !== 'agua') continue;
    if (Math.abs(e.pos[0] - cx) > 30 || Math.abs(e.pos[2] - cz) > 30) continue;
    const S = protoDatos(e.proto).datos,
      c = Math.cos(e.giro),
      s = Math.sin(e.giro),
      k = e.escala;
    let cambio = false;
    for (let j = 0; j < e.n; j++) {
      const o = j * 16,
        lx = S[o],
        lz = S[o + 2],
        x = e.pos[0] + (c * lx + s * lz) * k,
        z = e.pos[2] + (-s * lx + c * lz) * k,
        h = (j * 0.618) % 1,
        gl = Math.sin(x * 5.3 + tw * 1.7 + h * 6) * Math.sin(z * 4.1 - tw * 1.3),
        fl = Math.sin(x * 2.1 + z * 1.7 - tw * 1.1 + h * 3);
      let lv = 1 + (ad === 1 ? 1 : 0) + (gl > 0.9 ? 1 : 0) + (fl > 0.97 ? 1 : 0);
      if (lv > 6) lv = 6;
      const col = ad === 2 ? AGUA_DIA[lv] : PACK[WATER[lv]],
        q = (ENT_POOL.i0 + e.i + j) * 16 + 7;
      if (D[q] !== Math.fround(col)) {
        D[q] = col;
        cambio = true;
      }
    }
    if (cambio) tramoMarcar(e.i, e.n);
  }
}
