import { idx, xy, pieceColor, pieceType } from "./util.js";

export function createChessUI({ game }) {
  const els = {};
  let canvas = null;
  let ctx = null;
  let dpr = 1;
  let flip = false;

  let selected = null;
  let legalFrom = [];
  let hintMoveList = [];

  // Only show the onboarding hint until the first successful move.
  let hasPlayedMove = false;

  function mount(doc) {
    canvas = doc.querySelector("#board");
    ctx = canvas.getContext("2d");
    els.hint = doc.querySelector("#hint");
    els.turn = doc.querySelector("#turn");
    els.state = doc.querySelector("#state");
    els.btnNew = doc.querySelector("#btnNew");
    els.btnUndo = doc.querySelector("#btnUndo");
    els.toggleFlip = doc.querySelector("#toggleFlip");
    els.promo = doc.querySelector("#promo");
    els.result = doc.querySelector("#result");

    els.btnNew.addEventListener("click", () => {
      game.newGame();
      selected = null;
      hasPlayedMove = false;
      render();
    });
    els.btnUndo.addEventListener("click", () => {
      game.undo();
      selected = null;
      // If you undo back to the initial position, show the hint again.
      hasPlayedMove = false;
      render();
    });
    els.toggleFlip.addEventListener("change", () => {
      flip = els.toggleFlip.checked;
      render();
    });

    canvas.addEventListener("pointerdown", (ev) => {
      const s = game.getPublicState();
      if (s.pendingPromotion) return;
      const sq = hitSquare(ev);
      onSquareClick(sq);
    });

    doc.querySelectorAll(".promo__btn").forEach((b) => {
      b.addEventListener("click", () => {
        const pt = b.getAttribute("data-piece");
        game.promote(pt);
        hidePromo();
        render();
      });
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
    const xx = flip ? 7 - file : file;
    const yy = flip ? rank : 7 - rank;
    return idx(xx, yy);
  }

  function onSquareClick(square) {
    const s = game.getPublicState();
    const p = s.board[square];
    const my = s.turn;

    const moves = game.getLegalMoves();
    const possible = moves.filter((m) => m.from === square);

    if (p && pieceColor(p) === my) {
      selected = square;
      legalFrom = possible;
      render();
      return;
    }

    if (selected != null) {
      const m = moves.find((mm) => mm.from === selected && mm.to === square);
      if (m) {
        const res = game.playMove(m);
        selected = null;
        legalFrom = [];
        if (res.promotionRequired) showPromo();
        else if (res.ok) hasPlayedMove = true;
        render();
        return;
      }
    }

    selected = null;
    legalFrom = [];
    render();
  }

  function showPromo() {
    els.promo.hidden = false;
  }

  function hidePromo() {
    els.promo.hidden = true;
  }

  function render() {
    const s = game.getPublicState();
    els.turn.textContent = s.turn === "w" ? "White" : "Black";
    els.state.textContent = s.status || "—";

    // Hint logic:
    // - show onboarding hint only until the first move
    // - always show promotion hint
    // - otherwise keep the hint bar empty (CSS hides it when empty)
    if (s.pendingPromotion) {
      els.hint.textContent = "Promotion: choose a piece.";
    } else if (!hasPlayedMove) {
      els.hint.textContent = "Click a piece, then a destination.";
    } else {
      els.hint.textContent = "";
    }
    if (s.pendingPromotion) showPromo();
    else hidePromo();

    // End-state overlay
    if (s.status === "Checkmate." || s.status === "Stalemate.") {
      const title = s.status === "Checkmate." ? "Checkmate" : "Stalemate";
      const sub = s.status === "Checkmate." ? "New game to play again." : "Draw — New game to play again.";
      els.result.innerHTML = `<div><div class="result__title">${title}</div><div class="result__sub">${sub}</div></div>`;
      els.result.hidden = false;
      els.result.classList.remove("flash");
      // restart animation
      // eslint-disable-next-line no-unused-expressions
      els.result.offsetHeight;
      els.result.classList.add("flash");
    } else {
      els.result.hidden = true;
    }

    drawBoard(ctx, s, { selected, legalFrom, flip });
  }

  return { mount, render };
}

function drawBoard(ctx, s, { selected, legalFrom, flip }) {
  const W = ctx.canvas.width;
  const cell = W / 8;
  ctx.clearRect(0, 0, W, W);

  // squares
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const xx = flip ? 7 - x : x;
      const yy = flip ? y : 7 - y;
      const i = idx(xx, yy);
      const light = (x + y) % 2 === 0;
      ctx.fillStyle = light ? "rgba(242,234,219,0.18)" : "rgba(31,47,107,0.22)";
      ctx.fillRect(x * cell, y * cell, cell, cell);
      if (i === selected) {
        ctx.fillStyle = "rgba(243,154,43,0.22)";
        ctx.fillRect(x * cell, y * cell, cell, cell);
      }
    }
  }

  // legal moves indicators
  if (selected != null) {
    for (const m of legalFrom) {
      const { x, y } = xy(m.to);
      const sx = flip ? 7 - x : x;
      const sy = flip ? (7 - y) : (7 - y); // handled by yy mapping below
      // map properly using helper
      const draw = squareToCanvas(m.to, cell, flip);
      ctx.beginPath();
      ctx.fillStyle = "rgba(15,106,98,0.55)";
      ctx.arc(draw.cx, draw.cy, cell * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // pieces
  ctx.font = `${Math.floor(cell * 0.62)}px "Noto Serif Devanagari", Inter, system-ui`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let sq = 0; sq < 64; sq++) {
    const p = s.board[sq];
    if (!p) continue;
    const pos = squareToCanvas(sq, cell, flip);
    const glyph = pieceGlyph(p);
    // subtle drop shadow
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillText(glyph, pos.cx + cell * 0.03, pos.cy + cell * 0.04);
    ctx.fillStyle = pieceColor(p) === "w" ? "rgba(242,234,219,0.92)" : "rgba(7,10,18,0.82)";
    ctx.fillText(glyph, pos.cx, pos.cy);
  }

  // border
  ctx.strokeStyle = "rgba(243,154,43,0.38)";
  ctx.lineWidth = Math.max(2, cell * 0.08);
  ctx.strokeRect(0, 0, W, W);
}

function squareToCanvas(square, cell, flip) {
  const { x, y } = xy(square);
  // canvas coords: x increases right, y increases down.
  const cx = flip ? 7 - x : x;
  const cy = flip ? y : 7 - y;
  return { cx: (cx + 0.5) * cell, cy: (cy + 0.5) * cell };
}

function pieceGlyph(p) {
  const c = pieceColor(p);
  const t = pieceType(p);
  const mapW = { K: "♔", Q: "♕", R: "♖", B: "♗", N: "♘", P: "♙" };
  const mapB = { K: "♚", Q: "♛", R: "♜", B: "♝", N: "♞", P: "♟" };
  return (c === "w" ? mapW : mapB)[t] ?? "?";
}
