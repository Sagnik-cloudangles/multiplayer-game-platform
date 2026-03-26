export function opposite(c: "w" | "b"): "w" | "b" {
  return c === "w" ? "b" : "w";
}

export function idx(x: number, y: number): number {
  return y * 8 + x;
}

export function xy(i: number): { x: number; y: number } {
  return { x: i % 8, y: Math.floor(i / 8) };
}

export function inBounds(x: number, y: number): boolean {
  return x >= 0 && x < 8 && y >= 0 && y < 8;
}

export function pieceColor(p: string): "w" | "b" {
  return p[0] as "w" | "b";
}

export function pieceType(p: string): string {
  return p[1] ?? "";
}

