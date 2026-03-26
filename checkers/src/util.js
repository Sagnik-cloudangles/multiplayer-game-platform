export function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

export function inBounds(x, y) {
  return x >= 0 && x < 8 && y >= 0 && y < 8;
}

export function idx(x, y) {
  return y * 8 + x;
}

export function xy(i) {
  return { x: i % 8, y: Math.floor(i / 8) };
}

export function opposite(color) {
  return color === "w" ? "b" : "w";
}

export function pieceColor(p) {
  return p ? p[0] : null;
}

export function pieceType(p) {
  return p ? p[1] : null;
}

