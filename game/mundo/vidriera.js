/* la vidriera: color por anillo y sector (también lo usan el haz y la proyección en el suelo) */
function glassAt(r, th) {
  const a = (th / TAU + 1) % 1;
  if (r < 0.17) return { c: r < 0.08 ? 45 : 39, lead: false };
  const rings = [0.17, 0.48, 0.78, 1.0];
  let ring = 0;
  while (ring < 3 && r > rings[ring + 1]) ring++;
  const nearRing = rings.some(b => Math.abs(r - b) < 0.035);
  const ns = ring === 0 ? 8 : ring === 1 ? 12 : 18,
    f = a * ns,
    sec = Math.floor(f),
    fr = f - sec;
  const lead = nearRing || fr < 0.08 || fr > 0.92 || r > 0.96;
  return { c: GLASS[(sec * 3 + ring * 5) % 8], lead };
}

