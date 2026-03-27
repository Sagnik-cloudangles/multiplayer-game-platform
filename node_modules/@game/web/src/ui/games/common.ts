export function idx(x: number, y: number) {
  return y * 8 + x;
}

export function xy(i: number) {
  return { x: i % 8, y: Math.floor(i / 8) };
}

export function inBounds(x: number, y: number) {
  return x >= 0 && x < 8 && y >= 0 && y < 8;
}
