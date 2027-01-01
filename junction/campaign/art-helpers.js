// Shared Canvas2D visual primitives that degrade cleanly under Node's
// minimal mock context used by render.test.mjs (no createLinearGradient/etc.).

const glowCache = new Map();

export function linGrad(c, x0, y0, x1, y1, stops, fallback) {
  if (typeof c.createLinearGradient !== 'function') return fallback;
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  return g;
}

export function radGrad(c, x0, y0, r0, x1, y1, r1, stops, fallback) {
  if (typeof c.createRadialGradient !== 'function') return fallback;
  const g = c.createRadialGradient(x0, y0, r0, x1, y1, r1);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  return g;
}

// Pre-bake soft radial glow sprites once per color to avoid per-frame
// CanvasGradient allocations on mobile GPUs and software renderers.
export function glow(c, x, y, r, color, edge = 'transparent') {
  if (typeof c.createRadialGradient !== 'function') return;
  if (typeof document !== 'undefined') {
    const key = `${color}|${edge}`;
    let sprite = glowCache.get(key);
    if (!sprite) {
      sprite = document.createElement('canvas');
      sprite.width = sprite.height = 48;
      const gctx = sprite.getContext('2d');
      const g = gctx.createRadialGradient(24, 24, 0, 24, 24, 24);
      g.addColorStop(0, color);
      g.addColorStop(1, edge);
      gctx.fillStyle = g;
      gctx.fillRect(0, 0, 48, 48);
      glowCache.set(key, sprite);
    }
    c.drawImage(sprite, x - r, y - r, r * 2, r * 2);
    return;
  }
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, edge);
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

export function pill(c, x, y, w, h, r, fill, stroke = null, lw = 1.5) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = lw;
    c.stroke();
  }
}

// Flush docked sub-bar directly below the top status strip (no side-wall overlap)
export function statusStrip(c, y, fill, edge) {
  c.fillStyle = fill;
  c.fillRect(0, y - 9, 360, 18);
  c.fillStyle = edge;
  c.fillRect(0, y + 8, 360, 1);
}

export function edgeVignette(c, w = 360, h = 414, color = '#060a14') {
  if (typeof c.createLinearGradient !== 'function') return;
  const left = c.createLinearGradient(0, 0, 28, 0);
  left.addColorStop(0, color + 'aa');
  left.addColorStop(1, color + '00');
  c.fillStyle = left;
  c.fillRect(0, 0, 28, h);
  const right = c.createLinearGradient(w, 0, w - 28, 0);
  right.addColorStop(0, color + 'aa');
  right.addColorStop(1, color + '00');
  c.fillStyle = right;
  c.fillRect(w - 28, 0, 28, h);
}
