/* texturas pixel art hechas por código (madera, cuero, pergamino, latón) para que los menús parezcan objetos del mundo */
(function () {
  const R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const px = (d, w, x, y, c, a = 255) => { const i = (y * w + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a; };
  const WOOD = ['#3a2216', '#4a2c1c', '#5a3722', '#6b4229', '#7a4c2c'].map(hex), WOODHI = hex('#9a6a3e'), INK = hex('#140a06');
  const DWOOD = ['#22140e', '#2c1a12', '#352016', '#40281a', '#4a2e1e'].map(hex);
  const LEA = ['#2a0f24', '#3a1430', '#4a1838', '#5a2044', '#6e2a52'].map(hex);
  const PAR = ['#cdb98f', '#d8c59c', '#e2d1aa', '#eadbb6', '#f1e4c2'].map(hex);
  const BRASS = ['#5a3510', '#7a4a1a', '#a8692a', '#c98a3a', '#e8b25a', '#ffd98a'].map(hex);
  function woodTile(P, w = 64, h = 32) { const [c, g] = cv(w, h), im = g.createImageData(w, h), d = im.data;
    for (let y = 0; y < h; y++) { const plank = (y / 8) | 0, base = 1 + ((plank * 7 + 3) % 3), seamX = (plank * 23 + 11) % w;
      for (let x = 0; x < w; x++) { let k = base; const gr = Math.sin(x * 0.18 + plank * 3 + Math.sin(x * 0.05 + plank) * 2) + (R() - 0.5) * 0.9;
        if (gr > 0.95) k++; else if (gr < -1.05) k--; if (y % 8 === 7) k = 0; else if (y % 8 === 0) k = Math.min(4, k + 1); if (x === seamX) k = 0;
        px(d, w, x, y, P[Math.max(0, Math.min(4, k))]); } }
    g.putImageData(im, 0, 0); return c.toDataURL(); }
  function noiseTile(P, w, h, blot) { const [c, g] = cv(w, h), im = g.createImageData(w, h), d = im.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const lf = Math.sin(x * 0.11 + Math.sin(y * 0.07) * 2) * Math.cos(y * 0.09 + x * 0.03) * blot, r = R(); let k = 3 + (lf > 0.5 ? -1 : lf < -0.6 ? 1 : 0); if (r < 0.06) k--; else if (r > 0.95) k++; px(d, w, x, y, P[Math.max(0, Math.min(4, k))]); }
    g.putImageData(im, 0, 0); return c.toDataURL(); }
  // marco 9-slice de 48x48: borde de 16 (madera o cuero con bisel) y esquinas de latón con remache
  function frame(kind) { const S = 48, B = 16, [c, g] = cv(S, S), im = g.createImageData(S, S), d = im.data, P = kind === 'leather' ? LEA : kind === 'dark' ? DWOOD : WOOD;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const e = Math.min(x, y, S - 1 - x, S - 1 - y); if (e >= B) continue;
      let col; if (e === 0) col = INK; else if (e >= B - 2) col = e === B - 1 ? INK : P[0];
      else { const horiz = Math.min(y, S - 1 - y) < Math.min(x, S - 1 - x), gr = horiz ? Math.sin(x * 0.4 + y) : Math.sin(y * 0.4 + x); let k = 2 + (gr > 0.6 ? 1 : gr < -0.7 ? -1 : 0) + (R() < 0.05 ? -1 : 0);
        if (e === 1) k = 4; else if (e === 2) k = 3; else if (e === B - 3) k = 1; if (kind === 'leather' && (e === 5 || e === B - 6) && ((horiz ? x : y) % 4 < 2)) col = BRASS[3]; else col = P[Math.max(0, Math.min(4, k))]; }
      px(d, S, x, y, col); }
    for (const [cx, cy] of [[0, 0], [S - 14, 0], [0, S - 14], [S - 14, S - 14]]) for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) { const ex = Math.min(x, 13 - x), ey = Math.min(y, 13 - y); if (ex + ey < 3) continue;
      const e2 = Math.min(ex, ey); let k = e2 === 0 ? 0 : e2 === 1 ? 4 : 3; if (x === 13 || y === 13) k = 1; const rv = (x === 6 || x === 7) && (y === 6 || y === 7); if (rv) k = x === 6 && y === 6 ? 5 : 1; if (e2 === 0) { px(d, S, cx + x, cy + y, INK); continue; } px(d, S, cx + x, cy + y, BRASS[k]); }
    g.putImageData(im, 0, 0); return c.toDataURL(); }
  const st = document.documentElement.style;
  st.setProperty('--tx-wood', `url(${woodTile(WOOD)})`); st.setProperty('--tx-dwood', `url(${woodTile(DWOOD)})`);
  st.setProperty('--tx-leather', `url(${noiseTile(LEA, 32, 32, 0.4)})`); st.setProperty('--tx-parch', `url(${noiseTile(PAR, 64, 64, 0.55)})`);
  st.setProperty('--fr-wood', `url(${frame('wood')})`); st.setProperty('--fr-dark', `url(${frame('dark')})`); st.setProperty('--fr-leather', `url(${frame('leather')})`);
})();
