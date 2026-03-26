import { idx, xy, pieceColor, pieceType } from "./util.js";

export function createCheckersUI({ game }) {
  const els = {};
  let canvas = null;
  let ctx = null;
  let dpr = 1;

  let selected = null;
  let movesFrom = [];

  function mount(doc) {
    canvas = doc.querySelector("#board");
    ctx = canvas.getContext("2d");
    els.hint = doc.querySelector("#hint");
    els.turn = doc.querySelector("#turn");
    els.state = doc.querySelector("#state");
    els.btnNew = doc.querySelector("#btnNew");
    els.btnUndo = doc.querySelector("#btnUndo");
    els.result = doc.querySelector("#result");

    els.btnNew.addEventListener("click", () => {
      game.newGame();
      selected = null;
      movesFrom = [];
      render();
    });
    els.btnUndo.addEventListener("click", () => {
      game.undo();
      selected = null;
      movesFrom = [];
      render();
    });

    canvas.addEventListener("pointerdown", (ev) => {
      const s = game.getPublicState();
      const sq = hitSquare(ev);
      onClickSquare(s, sq);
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
    canvas.height = Math.floor(rect.width * dpr);
  }

  function hitSquare(ev) {
    const rect = canvas.getBoundingClientRect();
    const x = (ev.clientX - rect.left) / rect.width;
    const y = (ev.clientY - rect.top) / rect.height;
    const file = Math.max(0, Math.min(7, Math.floor(x * 8)));
    const rank = Math.max(0, Math.min(7, Math.floor(y * 8)));
    // White at bottom => y=0 bottom in engine, but canvas y increases down.
    const yy = 7 - rank;
    return idx(file, yy);
  }

  function onClickSquare(s, square) {
    const p = s.board[square];
    const my = s.turn;

    // if forced capture chain, only forced piece can be selected
    if (s.forcedPiece != null && square !== s.forcedPiece && selected == null) {
      // allow selecting forced piece only
    }

    const allMoves = game.getLegalMoves();
    const fromMoves = allMoves.filter((m) => m.path[0] === square);

    if (p && pieceColor(p) === my && (s.forcedPiece == null || square === s.forcedPiece)) {
      selected = square;
      movesFrom = fromMoves;
      render();
      return;
    }

    if (selected != null) {
      // find move matching this destination as next step
      const candidates = movesFrom.filter((m) => m.path[1] === square);
      if (candidates.length > 0) {
        // For multi-jump, the engine expects full path; provide the first candidate.
        game.playMove(candidates[0]);
        selected = null;
        movesFrom = [];
        render();
        return;
      }
    }

    selected = null;
    movesFrom = [];
    render();
  }

  function render() {
    const s = game.getPublicState();
    els.turn.textContent = s.turn === "w" ? "White" : "Black";
    els.state.textContent = s.status || "—";
    els.hint.textContent = s.forcedPiece != null ? "Capture chain: move highlighted piece." : "Click a piece, then a destination.";

    // End overlay when a winner is declared in status.
    if (s.status && s.status.includes("wins")) {
      els.result.innerHTML = `<div><div class="result__title">Game over</div><div class="result__sub">${escapeHtml(s.status)}</div></div>`;
      els.result.hidden = false;
      els.result.classList.remove("flash");
      // eslint-disable-next-line no-unused-expressions
      els.result.offsetHeight;
      els.result.classList.add("flash");
    } else {
      els.result.hidden = true;
    }
    draw(ctx, s, { selected, movesFrom });
  }

  return { mount, render };
}

function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function draw(ctx, s, { selected, movesFrom }) {
  const W = ctx.canvas.width;
  const cell = W / 8;
  ctx.clearRect(0, 0, W, W);

  // squares
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const light = (x + y) % 2 === 0;
      ctx.fillStyle = light ? "rgba(242,234,219,0.16)" : "rgba(31,47,107,0.26)";
      ctx.fillRect(x * cell, (7 - y) * cell, cell, cell);
    }
  }

  // selected highlight
  if (selected != null) {
    const { x, y } = xy(selected);
    ctx.fillStyle = "rgba(243,154,43,0.20)";
    ctx.fillRect(x * cell, (7 - y) * cell, cell, cell);
  }

  // move dots
  for (const m of movesFrom) {
    const to = m.path[1];
    const { x, y } = xy(to);
    ctx.beginPath();
    ctx.fillStyle = "rgba(15,106,98,0.55)";
    ctx.arc((x + 0.5) * cell, (7 - y + 0.5) * cell, cell * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  // pieces
  for (let sq = 0; sq < 64; sq++) {
    const p = s.board[sq];
    if (!p) continue;
    const { x, y } = xy(sq);
    drawPiece(ctx, p, (x + 0.5) * cell, (7 - y + 0.5) * cell, cell);
  }

  // border
  ctx.strokeStyle = "rgba(243,154,43,0.38)";
  ctx.lineWidth = Math.max(2, cell * 0.08);
  ctx.strokeRect(0, 0, W, W);
}

function drawPiece(ctx, p, cx, cy, cell) {
  const col = pieceColor(p);
  const king = pieceType(p) === "K";
  const r = cell * 0.33;
  ctx.save();
  // shadow
  ctx.beginPath();
  ctx.arc(cx + cell * 0.03, cy + cell * 0.04, r * 1.05, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  const fill = col === "w" ? "rgba(242,234,219,0.92)" : "rgba(7,10,18,0.82)";
  const grad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.2, cx, cy, r * 1.2);
  grad.addColorStop(0, "rgba(255,255,255,0.18)");
  grad.addColorStop(0.25, fill);
  grad.addColorStop(1, "rgba(0,0,0,0.22)");
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = col === "w" ? "rgba(15,106,98,0.38)" : "rgba(243,154,43,0.28)";
  ctx.lineWidth = cell * 0.06;
  ctx.stroke();

  if (king) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
    ctx.strokeStyle = col === "w" ? "rgba(243,154,43,0.55)" : "rgba(242,234,219,0.45)";
    ctx.lineWidth = cell * 0.06;
    ctx.stroke();
  }
  ctx.restore();
}
