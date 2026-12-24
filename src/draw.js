// Shared canvas primitives. The stage is always 1200 × 700 logical pixels.
(() => {
  'use strict';
  const W = 1200, H = 700;
  function surface(w = W, h = H) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas.getContext('2d');
  }
  function gradient(ctx, y, bottom, stops) {
    const g = ctx.createLinearGradient(0, y, 0, bottom);
    stops.forEach(([fraction, colour]) => g.addColorStop(fraction, colour));
    return g;
  }
  function poly(c, fill, pts, stroke, width = 1) {
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    if (fill) {
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
  }
  function disk(c, x, y, r, fill) {
    c.fillStyle = fill;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  function label(c, text, x, y, colour = '#ced3d7', size = 18, align = 'left') {
    c.font = '500 ' + size + 'px monospace';
    c.textAlign = align;
    c.fillStyle = colour;
    c.fillText(text, x, y);
  }
  function glow(c, x, y, r, colour) {
    const halo = c.createRadialGradient(x, y, 0, x, y, r);
    halo.addColorStop(0, colour);
    halo.addColorStop(1, colour.slice(0, 7) + '00');
    disk(c, x, y, r, halo);
  }
  Object.assign(GameTricks, { W, H, surface, gradient, poly, disk, label, glow, scenes: {} });
})();
