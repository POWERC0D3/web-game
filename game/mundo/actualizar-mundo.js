/* animación del mundo cada fotograma; cada parte está en mundo/actualizar/ */
const spring = (o, k, target, stiff, damp, dt) => {
  const a = stiff * (target - o[k]) - damp * o[k + 'v'];
  o[k + 'v'] += a * dt;
  o[k] += o[k + 'v'] * dt;
};
const CP = {
  giro: 0,
  girov: 0,
  rumbo: null,
  gr: 0,
  grv: 0,
  gq: 0,
  gqv: 0,
  gt: 0,
  gtv: 0,
  sk: 0,
  skv: 0,
  sr: 0,
  srv: 0,
  hp: 0,
  hpv: 0,
  hr: 0,
  hrv: 0,
  p1: 0,
  p1v: 0,
  r1: 0,
  r1v: 0,
  p2: 0,
  p2v: 0,
  r2: 0,
  r2v: 0,
  lf: 0,
  lfv: 0,
  ls: 0,
  lsv: 0
};
function updateWorld(t, dt, sp) {
  const { D, base, stage, rig } = G,
    rows = stage.rows,
    N = G.staticEnd,
    S = G.st,
    W = G.w;
  const hx = hero.x,
    hz = hero.z,
    R1 = radioCarga(),
    R0 = R1 - BAND,
    R0q = R0 * R0,
    R1q = (R1 + 0.3) ** 2,
    WINDQ = GFX.wind ? 30 : -1;
  const gust = 0.5 + 0.5 * Math.sin(t * 0.37) * Math.sin(t * 0.13 + 1),
    wdx = 0.92,
    wdz = 0.38,
    WS = 0.7 + WX.wind;
  //@include actualizar/01-chispas-al-aparecer.part.js
  perfMark('m:chispas');
  //@include actualizar/02-viento.part.js
  perfMark('m:viento');
  //@include actualizar/03-agua.part.js
  perfMark('m:agua');
  //@include actualizar/04-cascada.part.js
  perfMark('m:cascada');
  //@include actualizar/05-sombra.part.js
  perfMark('m:sombra');
  //@include actualizar/06-brillo-del-farolillo.part.js
  perfMark('m:farolillo');
  //@include actualizar/07-anillos-de-gotas.part.js
  perfMark('m:gotas');
  //@include actualizar/08-ataques-y-wall-jump.part.js
  perfMark('m:ataques');
  //@include actualizar/09-hogueras.part.js
  perfMark('m:hogueras');
  //@include actualizar/10-huellas.part.js
  perfMark('m:huellas');
  //@include actualizar/11-niebla.part.js
  perfMark('m:niebla');
  //@include actualizar/12-lluvia.part.js
  perfMark('m:lluvia');
  //@include actualizar/13-nubes.part.js
  perfMark('m:nubes');
  //@include actualizar/14-motas-y-luciernagas.part.js
  perfMark('m:motas');
  //@include actualizar/15-isla-teseracto.part.js
  perfMark('m:teseracto');
  //@include actualizar/16-personaje.part.js
  perfMark('m:personaje');
  //@include actualizar/17-estela-del-dash.part.js
  perfMark('m:estela');
  //@include actualizar/18-sol-luna.part.js
  perfMark('m:sol y luna');
  //@include actualizar/19-luces.part.js
  perfMark('m:luces');
}
