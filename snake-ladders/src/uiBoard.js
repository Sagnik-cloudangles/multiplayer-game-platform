/**
 * Snake & Ladders canvas renderer.
 * Board: 10x10 serpentine numbering.
 */
export function drawSnakeBoard(ctx, s, { dpr, pawnAnims } = {}) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const N = 10;
  const cell = W / N;

  ctx.clearRect(0, 0, W, H);

  // Parchment-like base
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "rgba(242,234,219,0.18)");
  bg.addColorStop(1, "rgba(15,106,98,0.08)");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle grid
  ctx.strokeStyle = "rgba(243,154,43,0.22)";
  ctx.lineWidth = Math.max(1, cell * 0.03);
  for (let i = 0; i <= N; i++) {
    ctx.beginPath();
    ctx.moveTo(i * cell, 0);
    ctx.lineTo(i * cell, H);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * cell);
    ctx.lineTo(W, i * cell);
    ctx.stroke();
  }

  // Cell numbering
  ctx.fillStyle = "rgba(7,10,18,0.62)";
  ctx.font = `${Math.max(10, cell * 0.18)}px Inter`;
  for (let n = 1; n <= 100; n++) {
    const { x, y } = numberToCell(n);
    ctx.fillText(String(n), x * cell + cell * 0.10, y * cell + cell * 0.24);
  }

  // Ladders & snakes (stylized)
  for (const j of s.jumps) {
    const a = cellCenter(numberToCell(j.from), cell);
    const b = cellCenter(numberToCell(j.to), cell);
    if (j.to > j.from) drawLadder(ctx, a.x, a.y, b.x, b.y, cell);
  }
  for (const j of s.jumps) {
    const a = cellCenter(numberToCell(j.from), cell);
    const b = cellCenter(numberToCell(j.to), cell);
    if (j.to < j.from) drawSnake(ctx, a.x, a.y, b.x, b.y, cell);
  }

  // Players
  drawPlayers(ctx, s.players, cell, { pawnAnims });
}

function numberToCell(n) {
  // n=1 at bottom-left, serpentine rows.
  const nn = Math.max(1, Math.min(100, n));
  const idx = nn - 1;
  const rowFromBottom = (idx / 10) | 0;
  const col = idx % 10;
  const y = 9 - rowFromBottom;
  const leftToRight = rowFromBottom % 2 === 0;
  const x = leftToRight ? col : 9 - col;
  return { x, y };
}

function cellCenter(cell, size) {
  return { x: (cell.x + 0.5) * size, y: (cell.y + 0.5) * size };
}

function drawLadder(ctx, x1, y1, x2, y2, cell) {
  ctx.save();
  ctx.strokeStyle = "rgba(243,154,43,0.75)";
  ctx.lineWidth = cell * 0.08;
  ctx.lineCap = "round";

  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const w = cell * 0.22;

  // rails
  ctx.beginPath();
  ctx.moveTo(x1 + nx * w, y1 + ny * w);
  ctx.lineTo(x2 + nx * w, y2 + ny * w);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x1 - nx * w, y1 - ny * w);
  ctx.lineTo(x2 - nx * w, y2 - ny * w);
  ctx.stroke();

  // rungs
  ctx.strokeStyle = "rgba(15,106,98,0.65)";
  ctx.lineWidth = cell * 0.06;
  const steps = 6;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = x1 + dx * t;
    const y = y1 + dy * t;
    ctx.beginPath();
    ctx.moveTo(x + nx * w * 0.85, y + ny * w * 0.85);
    ctx.lineTo(x - nx * w * 0.85, y - ny * w * 0.85);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSnake(ctx, x1, y1, x2, y2, cell) {
  ctx.save();
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  ctx.strokeStyle = "rgba(209,74,47,0.65)";
  ctx.lineWidth = cell * 0.10;
  ctx.lineCap = "round";

  ctx.beginPath();
  const segs = 10;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const wobble = Math.sin(t * Math.PI * 4) * cell * 0.12;
    const x = x1 + dx * t + nx * wobble;
    const y = y1 + dy * t + ny * wobble;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // head accent
  ctx.fillStyle = "rgba(7,10,18,0.40)";
  ctx.beginPath();
  ctx.arc(x1, y1, cell * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlayers(ctx, players, cell, { pawnAnims } = {}) {
  // players stack at (roughly) the same cell. We bucket by nearest cell-number,
  // but draw each pawn at its animated pixel position.
  const groups = new Map();
  for (const p of players) {
    const disp = animatedPixelPos(p, pawnAnims, cell);
    const k = String(disp.bucket);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push({ p, disp });
  }

  for (const [k, ps] of groups.entries()) {
    ps.sort((a, b) => a.p.color.localeCompare(b.p.color));
    ps.forEach((wrap, i) => {
      const dx = (i % 2) * 0.18 - 0.09;
      const dy = ((i / 2) | 0) * 0.18 - 0.09;
      drawPawn(ctx, wrap.p, wrap.disp.x + dx * cell, wrap.disp.y + dy * cell, cell);
    });
  }
}

function animatedPixelPos(player, pawnAnims, cell) {
  // returns {x, y, bucket}
  if (!pawnAnims) {
    const c = cellCenter(numberToCell(player.pos || 1), cell);
    return { x: c.x, y: c.y, bucket: Math.max(1, player.pos || 1) };
  }
  const anim = pawnAnims.get(player.id);
  if (!anim || !anim.path || anim.path.length < 2) {
    const c = cellCenter(numberToCell(player.pos || 1), cell);
    return { x: c.x, y: c.y, bucket: Math.max(1, player.pos || 1) };
  }

  const t = (performance.now() - anim.t0) / anim.dur;
  const u = Math.max(0, Math.min(1, t));
  const segs = anim.path.length - 1;
  const prog = u * segs;
  const i = Math.min(segs - 1, Math.floor(prog));
  const localT = prog - i;
  const e = easeInOutCubic(localT);
  const aNum = anim.path[i];
  const bNum = anim.path[i + 1];
  const a = cellCenter(numberToCell(aNum), cell);
  const b = cellCenter(numberToCell(bNum), cell);

  const x = a.x + (b.x - a.x) * e;
  const y = a.y + (b.y - a.y) * e;
  const bucket = Math.round(aNum + (bNum - aNum) * e);
  return { x, y, bucket: Math.max(1, Math.min(100, bucket)) };
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function drawPawn(ctx, p, x, y, cell) {
  const r = cell * 0.18;
  const fill = pawnColor(p.color);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r * 1.25, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(7,10,18,0.42)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.2, x, y, r * 1.2);
  g.addColorStop(0, "rgba(255,255,255,0.22)");
  g.addColorStop(0.25, fill);
  g.addColorStop(1, "rgba(0,0,0,0.25)");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(7,10,18,0.34)";
  ctx.lineWidth = cell * 0.05;
  ctx.stroke();
  ctx.restore();
}

function pawnColor(color) {
  if (color === "red") return "rgba(209,74,47,0.95)";
  if (color === "green") return "rgba(26,160,107,0.95)";
  if (color === "yellow") return "rgba(240,184,62,0.95)";
  if (color === "blue") return "rgba(43,111,227,0.95)";
  return "rgba(243,154,43,0.9)";
}
