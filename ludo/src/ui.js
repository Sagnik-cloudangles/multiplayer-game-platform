import { drawBoard } from "./uiBoard.js";

export function createLudoUI({ game }) {
  const els = {};
  let canvas = null;
  let ctx = null;
  let dpr = 1;
  let lastState = null;

  // Token animation: id -> { from:{x,y}, to:{x,y}, t0, dur }
  const tokenAnims = new Map();
  let raf = 0;
  let diceInterval = 0;

  function mount(doc) {
    canvas = doc.querySelector("#board");
    ctx = canvas.getContext("2d");
    els.boardHint = doc.querySelector("#boardHint");
    els.btnNew = doc.querySelector("#btnNew");
    els.playerCount = doc.querySelector("#playerCount");

    els.btnRoll = doc.querySelector("#btnRoll");
    els.diceFace = doc.querySelector("#diceFace");
    els.turnText = doc.querySelector("#turnText");
    els.turnDot = doc.querySelector("#turnDot");
    els.turnHint = doc.querySelector("#turnHint");

    els.btnNew.addEventListener("click", () => {
      const n = Number(els.playerCount.value);
      newGame(n);
    });

    els.btnRoll.addEventListener("click", () => {
      animateDiceRoll();
      const res = game.rollDice();
      render();
      if (!res.ok) {
        announce(res.error);
        return;
      }
    });

    canvas.addEventListener("pointerdown", (ev) => {
      const s = game.getPublicState();
      if (s.phase !== "move") return;
      const p = canvasToGrid(ev);
      const hit = hitTestToken(s, p);
      if (!hit) return;
      // Capture coords for animation
      const beforeToken = s.tokens.find((t) => t.id === hit.id);
      const before = beforeToken?.coord;
      const dice = s.dice;
      game.moveToken(hit.id);
      const afterState = game.getPublicState();
      const after = afterState.tokens.find((t) => t.id === hit.id)?.coord;
      if (before && after && beforeToken && dice != null) {
        const path = computeTokenPath({ token: beforeToken, dice, board: s.board, fromCoord: before, toCoord: after });
        const steps = Math.max(1, path.length - 1);
        tokenAnims.set(hit.id, { path, t0: performance.now(), dur: 160 * steps + 140 });
      }
      render();
    });

    window.addEventListener("resize", () => {
      resizeCanvasToCSS();
      render();
    });

    resizeCanvasToCSS();
  }

  function newGame(n) {
    game.newGame(n);
    resizeCanvasToCSS();
    render();
  }

  function resizeCanvasToCSS() {
    const rect = canvas.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.width * dpr);
  }

  function render() {
    const s = game.getPublicState();
    lastState = s;
    drawBoard(ctx, s, { dpr, tokenAnims });

    const current = s.players.find((p) => p.id === s.turnPlayerId);
    els.turnText.textContent = current ? `${current.name} (${current.color})` : "—";
    els.turnDot.style.background = colorDot(current?.color);

    // Show the last roll even if the turn auto-passed (no legal moves).
    const shown = s.dice ?? s.lastRoll;
    els.diceFace.setAttribute("data-value", String(shown ?? 0));
    // Stop dice randomizer so final face stays stable.
    if (diceInterval) {
      window.clearInterval(diceInterval);
      diceInterval = 0;
    }
    els.btnRoll.disabled = !(s.phase === "roll");
    els.turnHint.textContent = s.phase === "move" ? "Click a highlighted token to move." : "";
    announce(s.message);

    // Keep repainting while animations are active.
    if (tokenAnims.size > 0 && !raf) {
      raf = requestAnimationFrame(tick);
    }
  }

  function tick() {
    raf = 0;
    // expire finished animations
    const t = performance.now();
    for (const [id, a] of tokenAnims.entries()) {
      if (t - a.t0 >= a.dur) tokenAnims.delete(id);
    }
    // repaint with interpolated positions
    drawOnly();
    if (tokenAnims.size > 0) raf = requestAnimationFrame(tick);
  }

  function drawOnly() {
    const s = game.getPublicState();
    lastState = s;
    drawBoard(ctx, s, { dpr, tokenAnims });
  }

  function animateDiceRoll() {
    els.diceFace.classList.remove("rolling");
    // force reflow so animation restarts reliably
    // eslint-disable-next-line no-unused-expressions
    els.diceFace.offsetHeight;
    // during rolling, randomize face quickly to feel like a real die
    let i = 0;
    if (diceInterval) window.clearInterval(diceInterval);
    diceInterval = window.setInterval(() => {
      i++;
      els.diceFace.setAttribute("data-value", String(1 + ((Math.random() * 6) | 0)));
      if (i > 12) {
        window.clearInterval(diceInterval);
        diceInterval = 0;
      }
    }, 35);

    els.diceFace.classList.add("rolling");
    window.setTimeout(() => {
      els.diceFace.classList.remove("rolling");
    }, 520);
  }

  function announce(text) {
    els.boardHint.textContent = text;
  }

  function canvasToGrid(ev) {
    const rect = canvas.getBoundingClientRect();
    const x = (ev.clientX - rect.left) / rect.width;
    const y = (ev.clientY - rect.top) / rect.height;
    const b = lastState.board;
    return {
      x: Math.max(0, Math.min(b.size - 1, Math.floor(x * b.size))),
      y: Math.max(0, Math.min(b.size - 1, Math.floor(y * b.size))),
    };
  }

  function hitTestToken(s, gridPt) {
    // if multiple tokens are near, pick a movable one on same square
    const onSquare = s.tokens.filter((t) => t.coord && t.coord.x === gridPt.x && t.coord.y === gridPt.y);
    const movableSet = new Set(s.movableTokenIds);
    return onSquare.find((t) => movableSet.has(t.id)) ?? null;
  }

  function colorDot(color) {
    if (color === "red") return "#d14a2f";
    if (color === "green") return "#1aa06b";
    if (color === "yellow") return "#f0b83e";
    if (color === "blue") return "#2b6fe3";
    return "rgba(243,154,43,0.8)";
  }

  return { mount, render, newGame };
}

function computeTokenPath({ token, dice, board, fromCoord, toCoord }) {
  // Returns a list of grid coords to traverse, including fromCoord.
  // For track/home moves, we generate per-step coords so movement is box-by-box.
  const path = [{ x: fromCoord.x, y: fromCoord.y }];

  if (token.state === "yard") {
    // entering from yard is a single hop to start.
    path.push(board.startCoord(token.color));
    return path;
  }

  if (token.state === "track") {
    const start = token.trackIndex;
    const target = start + dice;
    if (target < 52) {
      for (let i = start + 1; i <= target; i++) {
        path.push(board.trackCoord(token.color, i));
      }
      return path;
    }

    const homeStep = target - 52;
    // finish line crosses into home lane
    for (let i = start + 1; i <= 51; i++) {
      path.push(board.trackCoord(token.color, i));
    }
    if (homeStep === 6) {
      path.push(board.center);
      return path;
    }
    for (let i = 0; i <= homeStep; i++) {
      path.push(board.homeCoord(token.color, i));
    }
    return path;
  }

  if (token.state === "home") {
    const start = token.homeIndex;
    const target = start + dice;
    if (target === 6) {
      path.push(board.center);
      return path;
    }
    for (let i = start + 1; i <= target; i++) {
      path.push(board.homeCoord(token.color, i));
    }
    return path;
  }

  // Fallback: direct
  path.push({ x: toCoord.x, y: toCoord.y });
  return path;
}
