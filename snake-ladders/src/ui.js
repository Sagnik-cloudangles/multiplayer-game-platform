import { drawSnakeBoard } from "./uiBoard.js";

export function createSnakeUI({ game }) {
  const els = {};
  let canvas = null;
  let ctx = null;
  let dpr = 1;
  let last = null;
  let diceInterval = 0;

  // Pawn animation: playerId -> { path:number[], t0:number, dur:number }
  const pawnAnims = new Map();
  let raf = 0;

  function mount(doc) {
    canvas = doc.querySelector("#board");
    ctx = canvas.getContext("2d");
    els.hint = doc.querySelector("#hint");
    els.btnNew = doc.querySelector("#btnNew");
    els.playerCount = doc.querySelector("#playerCount");

    els.btnRoll = doc.querySelector("#btnRoll");
    els.diceFace = doc.querySelector("#diceFace");
    els.turnText = doc.querySelector("#turnText");
    els.turnDot = doc.querySelector("#turnDot");

    els.btnNew.addEventListener("click", () => {
      newGame(Number(els.playerCount.value));
    });
    els.btnRoll.addEventListener("click", () => {
      const before = new Map(game.getPublicState().players.map((p) => [p.id, p.pos]));
      animateDiceRoll();
      const res = game.rollDice();
      render();
      if (!res.ok) announce(res.error);

      // Animate the moving pawn (if any)
      const after = game.getPublicState();
      const step = after.lastStep;
      if (step && typeof step.from === "number" && typeof step.to === "number") {
        const from = before.get(step.playerId) ?? step.from;
        const path = computePath({ from, to: step.to, jumpTo: step.jumpTo ?? null });
        if (path.length > 1) {
          const steps = Math.max(1, Math.abs(step.to - from));
          const dur = 120 * steps + (step.jumpTo ? 380 : 0);
          pawnAnims.set(step.playerId, { path, t0: performance.now(), dur });
          if (!raf) raf = requestAnimationFrame(tick);
        }
      }
    });

    window.addEventListener("resize", () => {
      resize();
      render();
    });
    resize();
  }

  function newGame(n) {
    game.newGame(n);
    resize();
    render();
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.width * dpr);
  }

  function render() {
    const s = game.getPublicState();
    last = s;
    drawSnakeBoard(ctx, s, { dpr, pawnAnims });

    const current = s.players.find((p) => p.id === s.turnPlayerId);
    els.turnText.textContent = current ? `${current.name} (${current.color})` : "—";
    els.turnDot.style.background = colorDot(current?.color);
    const shown = s.dice ?? s.lastRoll;
    els.diceFace.setAttribute("data-value", String(shown ?? 0));
    if (diceInterval) {
      window.clearInterval(diceInterval);
      diceInterval = 0;
    }
    els.btnRoll.disabled = !(s.phase === "roll");
    announce(s.message);
  }

  function tick() {
    raf = 0;
    const t = performance.now();
    for (const [id, a] of pawnAnims.entries()) {
      if (t - a.t0 >= a.dur) pawnAnims.delete(id);
    }
    drawOnly();
    if (pawnAnims.size > 0) raf = requestAnimationFrame(tick);
  }

  function drawOnly() {
    const s = game.getPublicState();
    last = s;
    drawSnakeBoard(ctx, s, { dpr, pawnAnims });
  }

  function animateDiceRoll() {
    els.diceFace.classList.remove("rolling");
    // eslint-disable-next-line no-unused-expressions
    els.diceFace.offsetHeight;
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
    els.hint.textContent = text;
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

function computePath({ from, to, jumpTo }) {
  const path = [from];
  if (to > from) {
    for (let n = from + 1; n <= to; n++) path.push(n);
  } else if (to < from) {
    for (let n = from - 1; n >= to; n--) path.push(n);
  }
  if (jumpTo != null) path.push(jumpTo);
  return path;
}
