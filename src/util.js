export function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

export function formatChips(n) {
  return Number(n).toLocaleString(undefined, { maximumFractionDigits: 0 });
}

