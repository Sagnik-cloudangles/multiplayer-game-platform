export function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

export function fitCanvasSquare(canvas, dpr = 1) {
  const rect = canvas.getBoundingClientRect();
  const w = rect.width;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(w * dpr);
}

export function fitCanvasWell(canvas, dpr = 1) {
  const rect = canvas.getBoundingClientRect();
  const w = rect.width;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(w * 2 * dpr); // 10x20 well ratio
}
