/**
 * Canvas renderer for Ludo.
 * Uses a 15x15 logical grid.
 */
export function drawBoard(ctx, s, { dpr, tokenAnims } = {}) {
  const b = s.board;
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const cell = W / b.size;

  ctx.clearRect(0, 0, W, H);

  // Background (parchment + rangoli-ish glow)
  ctx.fillStyle = "rgba(7,10,18,0.0)";
  ctx.fillRect(0, 0, W, H);

  const g = ctx.createRadialGradient(W * 0.5, H * 0.45, W * 0.12, W * 0.5, H * 0.45, W * 0.75);
  g.addColorStop(0, "rgba(243,154,43,0.12)");
  g.addColorStop(0.45, "rgba(15,106,98,0.10)");
  g.addColorStop(1, "rgba(31,47,107,0.06)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  drawGrid(ctx, b, cell);
  drawZones(ctx, cell);
  drawTrack(ctx, b, cell);
  drawHomeLanes(ctx, b, cell);
  drawCenter(ctx, cell);
  drawTokens(ctx, s, cell, { tokenAnims });
  drawHighlights(ctx, s, cell);
}

function drawGrid(ctx, b, cell) {
  ctx.save();
  ctx.strokeStyle = "rgba(243,154,43,0.14)";
  ctx.lineWidth = Math.max(1, cell * 0.03);
  for (let i = 0; i <= b.size; i++) {
    ctx.beginPath();
    ctx.moveTo(i * cell, 0);
    ctx.lineTo(i * cell, b.size * cell);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * cell);
    ctx.lineTo(b.size * cell, i * cell);
    ctx.stroke();
  }
  ctx.restore();
}

function drawZones(ctx, cell) {
  // Corner homes (subtle, not harsh)
  drawRect(ctx, 0, 0, 6, 6, cell, "rgba(209,74,47,0.10)"); // red TL
  drawRect(ctx, 9, 0, 6, 6, cell, "rgba(26,160,107,0.10)"); // green TR
  drawRect(ctx, 9, 9, 6, 6, cell, "rgba(240,184,62,0.11)"); // yellow BR
  drawRect(ctx, 0, 9, 6, 6, cell, "rgba(43,111,227,0.10)"); // blue BL
}

function drawRect(ctx, gx, gy, gw, gh, cell, fill) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.fillRect(gx * cell, gy * cell, gw * cell, gh * cell);
  ctx.restore();
}

function drawTrack(ctx, b, cell) {
  ctx.save();
  ctx.fillStyle = "rgba(242,234,219,0.10)";
  for (const c of b.track) {
    ctx.fillRect(c.x * cell, c.y * cell, cell, cell);
  }

  // Safe squares
  for (const col of b.colors) {
    const s = b.startCoord(col.id);
    drawStar(ctx, (s.x + 0.5) * cell, (s.y + 0.5) * cell, cell * 0.22, col.css);
  }

  // Extra safe markers
  drawStar(ctx, (6 + 0.5) * cell, (1 + 0.5) * cell, cell * 0.16, "rgba(242,234,219,0.75)");
  drawStar(ctx, (13 + 0.5) * cell, (6 + 0.5) * cell, cell * 0.16, "rgba(242,234,219,0.75)");
  drawStar(ctx, (8 + 0.5) * cell, (13 + 0.5) * cell, cell * 0.16, "rgba(242,234,219,0.75)");
  drawStar(ctx, (1 + 0.5) * cell, (8 + 0.5) * cell, cell * 0.16, "rgba(242,234,219,0.75)");
  ctx.restore();
}

function drawHomeLanes(ctx, b, cell) {
  ctx.save();
  const lanes = {
    red: { fill: "rgba(209,74,47,0.18)", pts: [1, 7, 6, 1] },
    green: { fill: "rgba(26,160,107,0.18)", pts: [7, 1, 1, 6] },
    yellow: { fill: "rgba(240,184,62,0.20)", pts: [8, 7, 6, 1] },
    blue: { fill: "rgba(43,111,227,0.18)", pts: [7, 8, 1, 6] },
  };
  // Explicit squares from board.homeCoord
  for (const col of b.colors) {
    ctx.fillStyle = lanes[col.id]?.fill ?? "rgba(242,234,219,0.10)";
    for (let i = 0; i < 6; i++) {
      const c = b.homeCoord(col.id, i);
      ctx.fillRect(c.x * cell, c.y * cell, cell, cell);
    }
  }
  ctx.restore();
}

function drawCenter(ctx, cell) {
  ctx.save();
  const cx = (7.5) * cell;
  const cy = (7.5) * cell;
  const r = cell * 1.35;
  const g = ctx.createRadialGradient(cx, cy, cell * 0.2, cx, cy, r);
  g.addColorStop(0, "rgba(243,154,43,0.20)");
  g.addColorStop(1, "rgba(7,10,18,0.0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // small mandala ring
  ctx.strokeStyle = "rgba(243,154,43,0.35)";
  ctx.lineWidth = cell * 0.06;
  ctx.beginPath();
  ctx.arc(cx, cy, cell * 0.75, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawTokens(ctx, s, cell, { tokenAnims } = {}) {
  // Stack tokens on same square with small offsets.
  const groups = new Map();
  for (const t of s.tokens) {
    if (!t.coord) continue;
    const pos = animatedCoord(t, tokenAnims);
    const k = `${pos.x},${pos.y}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push({ token: t, pos });
  }

  for (const [k, ts] of groups.entries()) {
    ts.sort((a, b) => a.token.color.localeCompare(b.token.color));
    ts.forEach((wrap, i) => {
      const t = wrap.token;
      const pos = wrap.pos;
      const dx = (i % 2) * 0.18 - 0.09;
      const dy = ((i / 2) | 0) * 0.18 - 0.09;
      drawToken(ctx, t, (pos.x + 0.5 + dx) * cell, (pos.y + 0.5 + dy) * cell, cell);
    });
  }
}

function animatedCoord(token, tokenAnims) {
  if (!tokenAnims) return token.coord;
  const anim = tokenAnims.get(token.id);
  if (!anim) return token.coord;

  // Path-based movement (box-by-box): interpolate segment-by-segment.
  const path = anim.path;
  if (!path || path.length < 2) return token.coord;
  const t = (performance.now() - anim.t0) / anim.dur;
  const u = Math.max(0, Math.min(1, t));
  const segs = path.length - 1;
  const p = u * segs;
  const i = Math.min(segs - 1, Math.floor(p));
  const localT = p - i;
  const e = easeInOutCubic(localT);
  const a = path[i];
  const b = path[i + 1];
  return { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e) };
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function drawToken(ctx, t, x, y, cell) {
  const r = cell * 0.26;
  const fill = colorFill(t.color);
  ctx.save();
  // lacquer-like rim
  ctx.beginPath();
  ctx.arc(x, y, r * 1.12, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(7,10,18,0.55)";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.2, x, y, r * 1.2);
  g.addColorStop(0, "rgba(255,255,255,0.20)");
  g.addColorStop(0.25, fill);
  g.addColorStop(1, "rgba(0,0,0,0.25)");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = cell * 0.05;
  ctx.stroke();
  ctx.restore();
}

function drawHighlights(ctx, s, cell) {
  if (s.phase !== "move") return;
  const movable = new Set(s.movableTokenIds);
  ctx.save();
  for (const t of s.tokens) {
    if (!movable.has(t.id)) continue;
    if (!t.coord) continue;
    const x = (t.coord.x + 0.5) * cell;
    const y = (t.coord.y + 0.5) * cell;
    ctx.strokeStyle = "rgba(242,234,219,0.85)";
    ctx.lineWidth = cell * 0.07;
    ctx.beginPath();
    ctx.arc(x, y, cell * 0.34, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStar(ctx, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i;
    const rr = i % 2 === 0 ? r : r * 0.45;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function colorFill(color) {
  if (color === "red") return "rgba(209,74,47,0.95)";
  if (color === "green") return "rgba(26,160,107,0.95)";
  if (color === "yellow") return "rgba(240,184,62,0.95)";
  if (color === "blue") return "rgba(43,111,227,0.95)";
  return "rgba(243,154,43,0.9)";
}
