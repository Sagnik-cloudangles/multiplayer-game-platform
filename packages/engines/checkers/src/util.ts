export function inBounds(x: number, y: number) {
  return x >= 0 && x < 8 && y >= 0 && y < 8;
}

export function idx(x: number, y: number) {
  return y * 8 + x;
}

export function xy(i: number) {
  return { x: i % 8, y: Math.floor(i / 8) };
}

export function opposite(color: "w" | "b"): "w" | "b" {
  return color === "w" ? "b" : "w";
}

export function pieceColor(p: string | null): "w" | "b" | null {
  return p ? (p[0] as any) : null;
}

export function pieceType(p: string | null): "M" | "K" | null {
  return p ? (p[1] as any) : null;
}

