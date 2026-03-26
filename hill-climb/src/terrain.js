import { lerp, smoothstep, rand01 } from "./util.js";

/**
 * Endless rolling terrain via value-noise samples.
 */
export function createTerrain() {
  const spacing = 8; // world units between samples
  const amp = 10;
  const base = 0;

  function sampleHeight(x) {
    const xi = Math.floor(x / spacing);
    const t = (x - xi * spacing) / spacing;
    const a = noise(xi);
    const b = noise(xi + 1);
    const u = smoothstep(t);
    return base + lerp(a, b, u) * amp;
  }

  function sampleSlope(x) {
    const eps = 0.8;
    return (sampleHeight(x + eps) - sampleHeight(x - eps)) / (2 * eps);
  }

  function noise(i) {
    // blend a couple of octaves
    const n1 = rand01(i * 977);
    const n2 = rand01(i * 3677);
    return (n1 * 0.75 + n2 * 0.25) * 2 - 1;
  }

  return { sampleHeight, sampleSlope };
}

