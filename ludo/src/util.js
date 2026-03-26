export function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

export function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

