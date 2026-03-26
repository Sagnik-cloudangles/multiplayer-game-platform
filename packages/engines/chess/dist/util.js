export function opposite(c) {
    return c === "w" ? "b" : "w";
}
export function idx(x, y) {
    return y * 8 + x;
}
export function xy(i) {
    return { x: i % 8, y: Math.floor(i / 8) };
}
export function inBounds(x, y) {
    return x >= 0 && x < 8 && y >= 0 && y < 8;
}
export function pieceColor(p) {
    return p[0];
}
export function pieceType(p) {
    return p[1] ?? "";
}
//# sourceMappingURL=util.js.map