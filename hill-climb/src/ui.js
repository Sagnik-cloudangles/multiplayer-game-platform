export function createHillClimbUI({ game }) {
  const els = {};
  let canvas = null;
  let ctx = null;
  let dpr = 1;
  let raf = 0;
  let lastT = 0;
  const keys = { left: false, right: false };

  function mount(doc) {
    canvas = doc.querySelector("#scene");
    ctx = canvas.getContext("2d");
    els.hint = doc.querySelector("#hint");
    els.dist = doc.querySelector("#dist");
    els.score = doc.querySelector("#score");
    els.fuelBar = doc.querySelector("#fuelBar");
    els.btnStart = doc.querySelector("#btnStart");
    els.btnPause = doc.querySelector("#btnPause");

    els.btnStart.addEventListener("click", () => {
      game.start();
      pump();
      render();
    });
    els.btnPause.addEventListener("click", () => {
      game.pause();
      render();
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") {
        keys.left = true;
        e.preventDefault();
      }
      if (e.key === "ArrowRight") {
        keys.right = true;
        e.preventDefault();
      }
      if (e.key.toLowerCase() === "p") {
        game.pause();
        render();
      }
    });
    window.addEventListener("keyup", (e) => {
      if (e.key === "ArrowLeft") keys.left = false;
      if (e.key === "ArrowRight") keys.right = false;
    });

    window.addEventListener("resize", () => {
      resize();
      render();
    });
    resize();
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.width * 0.58 * dpr);
  }

  function pump() {
    if (raf) return;
    lastT = performance.now();
    raf = requestAnimationFrame(loop);
  }

  function loop(t) {
    raf = 0;
    const dt = t - lastT;
    lastT = t;

    const throttle = keys.right ? 1 : 0;
    const brake = keys.left ? 1 : 0;
    game.setInput({ throttle, brake });
    game.step(dt);
    render();

    const s = game.getPublicState();
    if (s.running && !s.paused && !s.gameOver) {
      raf = requestAnimationFrame(loop);
    }
  }

  function render() {
    const s = game.getPublicState();
    els.hint.textContent = s.message;
    els.dist.textContent = `${Math.floor(s.dist)}m`;
    els.score.textContent = String(s.score);
    els.fuelBar.style.width = `${Math.round(s.fuel * 100)}%`;
    els.fuelBar.style.background = s.fuel < 0.22
      ? "linear-gradient(90deg, rgba(209,74,47,0.92), rgba(243,154,43,0.85))"
      : "linear-gradient(90deg, rgba(15,106,98,0.8), rgba(243,154,43,0.85))";

    draw(ctx, s);
  }

  return { mount, render };
}

function draw(ctx, s) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  ctx.clearRect(0, 0, W, H);

  // Camera
  const camX = s.x - 18;
  const scale = W / 70;
  const baseY = H * 0.72;

  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "rgba(31,47,107,0.55)");
  sky.addColorStop(0.6, "rgba(7,10,18,0.0)");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Terrain
  ctx.beginPath();
  const x0 = camX;
  const x1 = camX + 80;
  const step = 0.7;
  for (let x = x0; x <= x1; x += step) {
    const y = s.terrain.sampleHeight(x);
    const sx = (x - camX) * scale;
    const sy = baseY - y * scale;
    if (x === x0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  const ground = ctx.createLinearGradient(0, baseY - 30, 0, H);
  ground.addColorStop(0, "rgba(15,106,98,0.28)");
  ground.addColorStop(1, "rgba(7,10,18,0.85)");
  ctx.fillStyle = ground;
  ctx.fill();
  ctx.strokeStyle = "rgba(243,154,43,0.35)";
  ctx.lineWidth = Math.max(2, scale * 0.12);
  ctx.stroke();

  // Fuel pickups (earthen pots)
  for (const p of s.pickups) {
    const sx = (p.x - camX) * scale;
    const sy = baseY - p.y * scale;
    drawPot(ctx, sx, sy, scale);
  }

  // Car
  const carX = (s.x - camX) * scale;
  const carY = baseY - s.y * scale;
  drawCar(ctx, carX, carY, s.angle, scale);

  // vignette
  const vg = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.2, W * 0.5, H * 0.5, W * 0.75);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0,0.35)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

function drawCar(ctx, x, y, a, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-a);

  // chassis
  ctx.fillStyle = "rgba(243,154,43,0.85)";
  ctx.strokeStyle = "rgba(242,234,219,0.55)";
  ctx.lineWidth = Math.max(2, scale * 0.10);
  roundRect(ctx, -7 * scale * 0.25, -2.8 * scale * 0.25, 14 * scale * 0.25, 4.6 * scale * 0.25, 8);
  ctx.fill();
  ctx.stroke();

  // cabin
  ctx.fillStyle = "rgba(31,47,107,0.82)";
  roundRect(ctx, -2.2 * scale * 0.25, -5.2 * scale * 0.25, 6.2 * scale * 0.25, 3.1 * scale * 0.25, 7);
  ctx.fill();

  // wheels
  drawWheel(ctx, -3.2 * scale * 0.25, 2.0 * scale * 0.25, scale);
  drawWheel(ctx, 3.2 * scale * 0.25, 2.0 * scale * 0.25, scale);

  ctx.restore();
}

function drawWheel(ctx, x, y, scale) {
  const r = 2.0 * scale * 0.25;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.15, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(7,10,18,0.85)";
  ctx.fill();
  ctx.strokeStyle = "rgba(242,234,219,0.18)";
  ctx.lineWidth = Math.max(1, scale * 0.06);
  ctx.stroke();
}

function drawPot(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  const r = 1.6 * scale * 0.25;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.2, r * 0.95, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(209,74,47,0.85)";
  ctx.fill();
  ctx.strokeStyle = "rgba(242,234,219,0.45)";
  ctx.lineWidth = Math.max(1, scale * 0.06);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.55, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(243,154,43,0.75)";
  ctx.fill();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

