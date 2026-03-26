import { fitCanvasSquare, fitCanvasWell } from "./util.js";

export function createTetrisUI({ game }) {
  const els = {};
  let well = null;
  let next = null;
  let wctx = null;
  let nctx = null;
  let dpr = 1;
  let raf = 0;
  let lastT = 0;

  function mount(doc) {
    well = doc.querySelector("#well");
    next = doc.querySelector("#next");
    wctx = well.getContext("2d");
    nctx = next.getContext("2d");

    els.hint = doc.querySelector("#hint");
    els.score = doc.querySelector("#score");
    els.lines = doc.querySelector("#lines");
    els.level = doc.querySelector("#level");
    els.btnStart = doc.querySelector("#btnStart");
    els.btnPause = doc.querySelector("#btnPause");
    els.btnReset = doc.querySelector("#btnReset");

    els.btnStart.addEventListener("click", () => {
      game.start();
      pump();
      render();
    });
    els.btnPause.addEventListener("click", () => {
      game.pause();
      render();
    });
    els.btnReset.addEventListener("click", () => {
      game.reset();
      render();
    });

    window.addEventListener("resize", () => {
      resize();
      render();
    });
    window.addEventListener("keydown", onKeyDown);

    resize();
  }

  function onKeyDown(e) {
    const k = e.key;
    if (k === "ArrowLeft") {
      e.preventDefault();
      game.moveLeft();
      render();
    } else if (k === "ArrowRight") {
      e.preventDefault();
      game.moveRight();
      render();
    } else if (k === "ArrowDown") {
      e.preventDefault();
      game.softDrop();
      render();
    } else if (k === "ArrowUp") {
      e.preventDefault();
      game.rotateCW();
      render();
    } else if (k === " ") {
      e.preventDefault();
      game.hardDrop();
      render();
    } else if (k.toLowerCase() === "p") {
      e.preventDefault();
      const s = game.getPublicState();
      if (s.running) game.pause();
      else game.start();
      pump();
      render();
    }
  }

  function resize() {
    dpr = window.devicePixelRatio || 1;
    fitCanvasWell(well, dpr);
    fitCanvasSquare(next, dpr);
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
    game.tick(dt);
    render();
    const s = game.getPublicState();
    if (s.running && !s.over) {
      raf = requestAnimationFrame(loop);
    }
  }

  function render() {
    const s = game.getPublicState();
    els.score.textContent = String(s.score);
    els.lines.textContent = String(s.lines);
    els.level.textContent = String(s.level);
    els.hint.textContent = s.message;

    drawWell(wctx, s, { dpr });
    drawNext(nctx, s.next, { dpr });
  }

  return { mount, render };
}

function drawWell(ctx, s) {
  const W = s.W;
  const H = s.H;
  const hidden = s.hidden;
  const cw = ctx.canvas.width / W;
  const ch = ctx.canvas.height / H;

  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  // Background glow
  const g = ctx.createRadialGradient(ctx.canvas.width * 0.5, ctx.canvas.height * 0.25, 40, ctx.canvas.width * 0.5, ctx.canvas.height * 0.55, ctx.canvas.width * 0.9);
  g.addColorStop(0, "rgba(243,154,43,0.10)");
  g.addColorStop(0.55, "rgba(15,106,98,0.08)");
  g.addColorStop(1, "rgba(7,10,18,0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  // Grid lines
  ctx.strokeStyle = "rgba(243,154,43,0.16)";
  ctx.lineWidth = Math.max(1, cw * 0.05);
  for (let x = 0; x <= W; x++) {
    ctx.beginPath();
    ctx.moveTo(x * cw, 0);
    ctx.lineTo(x * cw, ctx.canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * ch);
    ctx.lineTo(ctx.canvas.width, y * ch);
    ctx.stroke();
  }

  // Locked blocks
  for (let y = hidden; y < s.grid.length; y++) {
    for (let x = 0; x < W; x++) {
      const v = s.grid[y][x];
      if (!v) continue;
      drawBlock(ctx, x, y - hidden, cw, ch, colorFor(v));
    }
  }

  // Active piece
  if (s.active) {
    for (const c of cellsOf(s.active)) {
      if (c.y < hidden) continue;
      drawBlock(ctx, c.x, c.y - hidden, cw, ch, colorFor(s.active.type));
    }
  }

  // Border
  ctx.strokeStyle = "rgba(243,154,43,0.38)";
  ctx.lineWidth = Math.max(2, cw * 0.08);
  ctx.strokeRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}

function drawNext(ctx, piece) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  if (!piece) return;
  const size = ctx.canvas.width;
  const cell = size / 6;
  const offX = cell * 1;
  const offY = cell * 1;
  const col = colorFor(piece.type);
  for (const c of cellsOf({ ...piece, x: 1, y: 1 })) {
    drawBlock(ctx, c.x, c.y, cell, cell, col, { ox: offX, oy: offY });
  }
}

function drawBlock(ctx, gx, gy, cw, ch, col, { ox = 0, oy = 0 } = {}) {
  const x = ox + gx * cw;
  const y = oy + gy * ch;
  ctx.save();
  ctx.fillStyle = col.fill;
  ctx.fillRect(x + 1, y + 1, cw - 2, ch - 2);

  // highlight
  const grad = ctx.createLinearGradient(x, y, x + cw, y + ch);
  grad.addColorStop(0, "rgba(255,255,255,0.20)");
  grad.addColorStop(1, "rgba(0,0,0,0.25)");
  ctx.fillStyle = grad;
  ctx.fillRect(x + 1, y + 1, cw - 2, ch - 2);

  ctx.strokeStyle = col.stroke;
  ctx.lineWidth = Math.max(1, cw * 0.08);
  ctx.strokeRect(x + 1, y + 1, cw - 2, ch - 2);
  ctx.restore();
}

function colorFor(type) {
  // Indian jewel tones
  const map = {
    I: { fill: "rgba(15,106,98,0.90)", stroke: "rgba(242,234,219,0.55)" },
    O: { fill: "rgba(243,154,43,0.92)", stroke: "rgba(242,234,219,0.55)" },
    T: { fill: "rgba(31,47,107,0.92)", stroke: "rgba(242,234,219,0.55)" },
    S: { fill: "rgba(26,160,107,0.92)", stroke: "rgba(242,234,219,0.55)" },
    Z: { fill: "rgba(209,74,47,0.90)", stroke: "rgba(242,234,219,0.55)" },
    J: { fill: "rgba(43,111,227,0.90)", stroke: "rgba(242,234,219,0.55)" },
    L: { fill: "rgba(240,184,62,0.92)", stroke: "rgba(242,234,219,0.55)" },
  };
  return map[type] ?? { fill: "rgba(242,234,219,0.22)", stroke: "rgba(242,234,219,0.45)" };
}

function cellsOf(p) {
  const shape = SHAPES[p.type][p.rot];
  return shape.map((c) => ({ x: p.x + c[0], y: p.y + c[1] }));
}

const SHAPES = {
  I: [
    [
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 1],
    ],
    [
      [2, 0],
      [2, 1],
      [2, 2],
      [2, 3],
    ],
    [
      [0, 2],
      [1, 2],
      [2, 2],
      [3, 2],
    ],
    [
      [1, 0],
      [1, 1],
      [1, 2],
      [1, 3],
    ],
  ],
  O: [
    [
      [1, 1],
      [2, 1],
      [1, 2],
      [2, 2],
    ],
    [
      [1, 1],
      [2, 1],
      [1, 2],
      [2, 2],
    ],
    [
      [1, 1],
      [2, 1],
      [1, 2],
      [2, 2],
    ],
    [
      [1, 1],
      [2, 1],
      [1, 2],
      [2, 2],
    ],
  ],
  T: [
    [
      [1, 1],
      [0, 2],
      [1, 2],
      [2, 2],
    ],
    [
      [1, 1],
      [1, 2],
      [2, 2],
      [1, 3],
    ],
    [
      [0, 2],
      [1, 2],
      [2, 2],
      [1, 3],
    ],
    [
      [1, 1],
      [0, 2],
      [1, 2],
      [1, 3],
    ],
  ],
  S: [
    [
      [1, 1],
      [2, 1],
      [0, 2],
      [1, 2],
    ],
    [
      [1, 1],
      [1, 2],
      [2, 2],
      [2, 3],
    ],
    [
      [1, 2],
      [2, 2],
      [0, 3],
      [1, 3],
    ],
    [
      [0, 1],
      [0, 2],
      [1, 2],
      [1, 3],
    ],
  ],
  Z: [
    [
      [0, 1],
      [1, 1],
      [1, 2],
      [2, 2],
    ],
    [
      [2, 1],
      [1, 2],
      [2, 2],
      [1, 3],
    ],
    [
      [0, 2],
      [1, 2],
      [1, 3],
      [2, 3],
    ],
    [
      [1, 1],
      [0, 2],
      [1, 2],
      [0, 3],
    ],
  ],
  J: [
    [
      [0, 1],
      [0, 2],
      [1, 2],
      [2, 2],
    ],
    [
      [1, 1],
      [2, 1],
      [1, 2],
      [1, 3],
    ],
    [
      [0, 2],
      [1, 2],
      [2, 2],
      [2, 3],
    ],
    [
      [1, 1],
      [1, 2],
      [0, 3],
      [1, 3],
    ],
  ],
  L: [
    [
      [2, 1],
      [0, 2],
      [1, 2],
      [2, 2],
    ],
    [
      [1, 1],
      [1, 2],
      [1, 3],
      [2, 3],
    ],
    [
      [0, 2],
      [1, 2],
      [2, 2],
      [0, 3],
    ],
    [
      [0, 1],
      [1, 1],
      [1, 2],
      [1, 3],
    ],
  ],
};
