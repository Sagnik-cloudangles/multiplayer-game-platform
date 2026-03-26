import { clamp } from "./util.js";
import { createTerrain } from "./terrain.js";

/**
 * Hill climb: simple 2D car physics with two suspension points.
 * World units are abstract; renderer handles scaling.
 */
export function createHillClimbGame() {
  const terrain = createTerrain();

  // Physics tuning constants (chosen for stability / "not flying")
  const MASS = 140;
  const INERTIA = 1700;

  const state = {
    running: false,
    paused: false,
    gameOver: false,
    t: 0,
    // car body
    x: 0,
    y: 8,
    vx: 0,
    vy: 0,
    angle: 0,
    angV: 0,
    // suspension offsets in body space
    ax: -3.2,
    bx: 3.2,
    // fuel
    fuel: 1,
    // scoring
    dist: 0,
    score: 0,
    // pickups
    pickups: [],
    nextPickupX: 30,
    message: "Press Start. Use ←/→.",
    input: { throttle: 0, brake: 0 },
  };

  function reset() {
    state.running = false;
    state.paused = false;
    state.gameOver = false;
    state.t = 0;
    state.x = 0;
    state.y = 10;
    state.vx = 0;
    state.vy = 0;
    state.angle = 0;
    state.angV = 0;
    state.fuel = 1;
    state.dist = 0;
    state.score = 0;
    state.pickups = [];
    state.nextPickupX = 26;
    state.message = "Use → to accelerate, ← to brake.";
    spawnAhead();
  }

  function start() {
    reset();
    state.running = true;
    state.message = "";
  }

  function pause() {
    if (!state.running) return;
    state.paused = !state.paused;
    state.message = state.paused ? "Paused" : "";
  }

  function setInput({ throttle, brake }) {
    state.input.throttle = clamp(throttle, 0, 1);
    state.input.brake = clamp(brake, 0, 1);
  }

  function step(dt) {
    if (!state.running || state.paused || state.gameOver) return;
    const dtS = dt / 1000;
    state.t += dtS;

    // Fuel burn: higher with speed and throttle
    const speed = Math.abs(state.vx);
    state.fuel -= dtS * (0.008 + 0.010 * state.input.throttle + 0.0035 * speed);
    state.fuel = clamp(state.fuel, 0, 1);
    if (state.fuel <= 0) {
      state.gameOver = true;
      state.message = "Out of fuel — Start to try again.";
      return;
    }

    // Engine force along x
    const engine = 26 * state.input.throttle;
    const braking = 22 * state.input.brake;

    // Gravity (y is up)
    const g = -30;

    // Integrate forces
    state.vx += dtS * (engine - braking * Math.sign(state.vx));
    state.vx *= Math.pow(0.985, dtS * 60); // drag
    state.vy += dtS * g;

    // Update positions
    state.x += state.vx * dtS;
    state.y += state.vy * dtS;

    // Suspension constraint at two contact points.
    applySuspension(dtS);

    // Score
    state.dist = Math.max(state.dist, state.x);
    state.score = Math.floor(state.dist * 10);

    // pickups
    updatePickups();

    // Game over if flipped too far
    if (Math.abs(state.angle) > Math.PI * 0.62) {
      state.gameOver = true;
      state.message = "Flipped — Start to try again.";
    }
  }

  function applySuspension(dtS) {
    // Compute world positions of contact points A and B
    const ca = bodyPointWorld(state.ax);
    const cb = bodyPointWorld(state.bx);

    // Terrain heights at contact x
    const ha = terrain.sampleHeight(ca.x);
    const hb = terrain.sampleHeight(cb.x);

    // Penetration (positive means below ground)
    const pa = ha - ca.y;
    const pb = hb - cb.y;

    // Spring force (mass-scaled, clamped) to avoid catapulting.
    const k = 120;
    const damp = 34;
    const maxF = 2400;

    let fy = 0;
    let torque = 0;

    // Approximate contact vertical velocity: body vy + rotational component.
    const vRelA = state.vy + state.angV * state.ax;
    const vRelB = state.vy + state.angV * state.bx;

    if (pa > 0) {
      let f = k * pa - damp * vRelA;
      f = Math.max(0, Math.min(maxF, f));
      fy += f;
      torque += f * state.ax;
    }
    if (pb > 0) {
      let f = k * pb - damp * vRelB;
      f = Math.max(0, Math.min(maxF, f));
      fy += f;
      torque += f * state.bx;
    }

    // Apply accelerations
    state.vy += (fy / MASS) * dtS;
    state.angV += (torque / INERTIA) * dtS;

    state.angV *= Math.pow(0.985, dtS * 60);
    state.angle += state.angV * dtS;

    // Keep body above average ground (safety clamp)
    const ground = Math.max(terrain.sampleHeight(state.x), (ha + hb) * 0.5);
    if (state.y < ground + 5) {
      state.y = ground + 5;
      if (state.vy < 0) state.vy = 0;
    }

    // Align slightly with terrain slope (helps stability; small so it doesn't inject energy)
    const slope = terrain.sampleSlope(state.x);
    const target = Math.atan2(slope, 1);
    state.angle += (target - state.angle) * dtS * 0.28;
  }

  function bodyPointWorld(localX) {
    // rotate around body center; localY approximated at wheel height
    const localY = -2.2;
    const c = Math.cos(state.angle);
    const si = Math.sin(state.angle);
    return {
      x: state.x + localX * c - localY * si,
      y: state.y + localX * si + localY * c,
    };
  }

  function spawnAhead() {
    // Ensure there are always a few pickups ahead
    while (state.nextPickupX < state.x + 220) {
      const px = state.nextPickupX;
      const py = terrain.sampleHeight(px) + 9 + Math.random() * 3;
      state.pickups.push({ x: px, y: py, r: 2.2, taken: false });
      state.nextPickupX += 36 + Math.random() * 26;
    }
  }

  function updatePickups() {
    spawnAhead();
    // Collect if close to body
    for (const p of state.pickups) {
      if (p.taken) continue;
      if (p.x < state.x - 40) {
        p.taken = true;
        continue;
      }
      const dx = p.x - state.x;
      const dy = p.y - state.y;
      if (dx * dx + dy * dy < 42) {
        p.taken = true;
        state.fuel = clamp(state.fuel + 0.38, 0, 1);
      }
    }
  }

  // (no other public methods)

  function getPublicState() {
    return {
      running: state.running,
      paused: state.paused,
      gameOver: state.gameOver,
      message: state.message,
      x: state.x,
      y: state.y,
      vx: state.vx,
      vy: state.vy,
      angle: state.angle,
      fuel: state.fuel,
      dist: state.dist,
      score: state.score,
      pickups: state.pickups.filter((p) => !p.taken),
      terrain,
    };
  }

  return { start, pause, setInput, step, getPublicState };
}
