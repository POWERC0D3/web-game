// Una muestra por dirección. punto debe parametrizar una piel cerrada desde el centro.
// El área local ajusta el tamaño de los discos sin depender del ángulo de cámara.
function superficieRadial(cantidad, punto, emitir) {
  const paso = Math.sqrt((4 * Math.PI) / cantidad),
    h = 0.012;
  for (let i = 0; i < cantidad; i++) {
    const y = 1 - (2 * (i + 0.5)) / cantidad,
      a = i * Math.PI * (3 - Math.sqrt(5)),
      r = Math.sqrt(1 - y * y),
      c = Math.cos(a),
      s = Math.sin(a);
    const d = [r * c, y, r * s];
    function derivada(t) {
      const muestra = k => punto(...d.map((v, j) => (v + k * t[j]) / Math.sqrt(1 + k * k)));
      const p = muestra(h),
        m = muestra(-h);
      return p.map((v, j) => (v - m[j]) / (2 * h));
    }
    const [x1, y1, z1] = derivada([-s, 0, c]),
      [x2, y2, z2] = derivada([y * c, -r, y * s]);
    const n = [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2],
      area = Math.hypot(...n);
    if (!(area > 0)) throw new Error('Superficie radial degenerada');
    emitir(
      punto(...d),
      n.map(v => v / area),
      0.64 * paso * Math.sqrt(area),
      d
    );
  }
}
