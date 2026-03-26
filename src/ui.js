import { formatChips, clamp } from "./util.js";

/**
 * UI layer: DOM rendering, animations, input mapping.
 * Game state lives in the engine; UI is a pure-ish projection.
 */
export function createUI({ game, sound }) {
  const els = {};
  let mounted = false;
  let lastHandId = null;
  let lastStreet = null;

  let aiLoopScheduled = false;

  let lastPot = 0;
  let lastBets = new Map();

  function mount(doc) {
    els.statusText = doc.querySelector("#statusText");
    els.communityCards = doc.querySelector("#communityCards");
    els.potValue = doc.querySelector("#potValue");

    els.p0Cards = doc.querySelector("#p0Cards");
    els.p1Cards = doc.querySelector("#p1Cards");

    els.p0Stack = doc.querySelector("#p0Stack");
    els.p1Stack = doc.querySelector("#p1Stack");
    els.p0Bet = doc.querySelector("#p0Bet");
    els.p1Bet = doc.querySelector("#p1Bet");

    els.btnNewHand = doc.querySelector("#btnNewHand");
    els.btnSound = doc.querySelector("#btnSound");

    els.btnFold = doc.querySelector("#btnFold");
    els.btnCheckCall = doc.querySelector("#btnCheckCall");
    els.btnBetRaise = doc.querySelector("#btnBetRaise");

    els.betAmount = doc.querySelector("#betAmount");
    els.betAmountValue = doc.querySelector("#betAmountValue");
    els.betHint = doc.querySelector("#betHint");

    els.blindText = doc.querySelector("#blindText");
    els.toggleHighContrast = doc.querySelector("#toggleHighContrast");
    els.toggleReduceMotion = doc.querySelector("#toggleReduceMotion");

    els.fxLayer = doc.querySelector("#fxLayer");

    doc.querySelectorAll(".presets [data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const preset = btn.getAttribute("data-preset");
        applyPreset(preset);
      });
    });

    els.btnNewHand.addEventListener("click", () => {
      game.startNewHand();
      sound.uiConfirm();
      render({ freshDeal: true });

       // If AI is first to act this hand, trigger it (previously could stall).
      scheduleAIActions();
    });

    els.btnSound.addEventListener("click", async () => {
      const on = !sound.isEnabled();
      if (on) await sound.enable();
      else sound.disable();

      els.btnSound.setAttribute("aria-pressed", String(on));
      sound.uiToggle();
    });

    els.toggleHighContrast.addEventListener("change", () => {
      doc.body.classList.toggle("hc", els.toggleHighContrast.checked);
    });
    els.toggleReduceMotion.addEventListener("change", () => {
      doc.body.classList.toggle("rm", els.toggleReduceMotion.checked);
    });

    els.betAmount.addEventListener("input", () => {
      els.betAmountValue.textContent = String(els.betAmount.value);
      updateBetHint();
    });

    els.btnFold.addEventListener("click", () => {
      act("fold");
    });
    els.btnCheckCall.addEventListener("click", () => {
      const label = els.btnCheckCall.textContent?.toLowerCase();
      act(label === "check" ? "check" : "call");
    });
    els.btnBetRaise.addEventListener("click", () => {
      const label = els.btnBetRaise.textContent?.toLowerCase();
      const amount = Number(els.betAmount.value);
      if (label === "bet") act("bet", { amount });
      else act("raise", { amount });
    });

    mounted = true;
  }

  function act(type, payload = {}) {
    const res = game.playerAction("p0", type, payload);
    if (!res.ok) {
      sound.uiDeny();
      setStatus(res.error);
      return;
    }

    // Sound + visuals follow intent.
    if (type === "fold") sound.fold();
    else if (type === "check") sound.check();
    else if (type === "call") sound.call();
    else sound.bet();

    render();

    // Let engine schedule/perform AI; loop in case multiple AI actions are needed
    // (e.g., AI acts, advances street, AI acts again).
    scheduleAIActions();
  }

  function scheduleAIActions() {
    if (aiLoopScheduled) return;
    aiLoopScheduled = true;
    // allow UI to update first
    queueMicrotask(() => {
      runAIActions().finally(() => {
        aiLoopScheduled = false;
      });
    });
  }

  async function runAIActions() {
    // small guard to avoid concurrent loops
    if (runAIActions._running) return;
    runAIActions._running = true;
    try {
      for (let i = 0; i < 8; i++) {
        const before = stateKey(game.getPublicState());
        await game.maybeRunAI();
        const after = stateKey(game.getPublicState());
        render();
        // If AI bet/raised, chip sound is handled by FX; ensure at least one "decision" cue.
        if (before !== after) {
          // Subtle paper tick to mark AI thinking/acting.
          sound.deal?.();
        }
        // if no change, stop.
        if (before === after) break;
      }
    } finally {
      runAIActions._running = false;
    }
  }

  function stateKey(s) {
    // Lightweight signature to detect progression.
    const bets = s.players.map((p) => `${p.id}:${p.bet}:${p.stack}:${p.folded ? 1 : 0}:${p.allIn ? 1 : 0}`).join("|");
    return `${s.handId}|${s.street}|${s.board.length}|${s.pot.total}|${s.currentBet}|${s.ui.canPlayerAct ? 1 : 0}|${bets}`;
  }

  function setStatus(text) {
    els.statusText.textContent = text;
  }

  function applyPreset(preset) {
    const s = game.getPublicState();
    const me = s.players.find((p) => p.id === "p0");
    const max = me?.stack ?? 0;
    const { minBet, maxBet, pot } = s.ui;

    let amt = minBet;
    if (preset === "allin") amt = max;
    else {
      const frac = Number(preset);
      amt = Math.round(clamp(pot * frac, minBet, maxBet));
    }

    els.betAmount.value = String(amt);
    els.betAmountValue.textContent = String(amt);
    updateBetHint();
  }

  function updateBetHint() {
    const s = game.getPublicState();
    const toCall = s.ui.toCall;
    const amt = Number(els.betAmount.value);
    if (toCall > 0) {
      els.betHint.textContent = `To call: ${formatChips(toCall)} · Total: ${formatChips(toCall + amt)}`;
    } else {
      els.betHint.textContent = `Bet: ${formatChips(amt)}`;
    }
  }

  function render({ freshDeal = false } = {}) {
    if (!mounted) return;
    const s = game.getPublicState();

    // Initialize baselines on first render to avoid false FX.
    if (lastBets.size === 0) {
      lastPot = s.pot.total;
      lastBets = new Map(s.players.map((p) => [p.id, p.bet]));
    }

    // Detect street/hand transitions for small audio cues.
    const handChanged = lastHandId !== s.handId;
    const streetChanged = lastStreet !== s.street;
    lastHandId = s.handId;
    lastStreet = s.street;

    els.potValue.textContent = formatChips(s.pot.total);
    els.blindText.textContent = `${formatChips(s.blinds.sb)} / ${formatChips(s.blinds.bb)}`;

    const p0 = s.players[0];
    const p1 = s.players[1];

    els.p0Stack.textContent = formatChips(p0.stack);
    els.p1Stack.textContent = formatChips(p1.stack);
    els.p0Bet.textContent = formatChips(p0.bet);
    els.p1Bet.textContent = formatChips(p1.bet);

    setStatus(s.ui.status);

    // Cards
    renderCards(els.communityCards, s.board, { hide: false, freshDeal });
    renderCards(els.p0Cards, p0.hole, { hide: false, freshDeal });
    renderCards(els.p1Cards, p1.hole, { hide: !s.ui.showOpponentHole, freshDeal });

    // Chip movement FX when bets/pot change
    maybeSpawnChipFX(s);

    // Controls availability
    const canAct = s.ui.canPlayerAct;
    els.btnFold.disabled = !canAct || !s.ui.actions.fold;
    els.btnCheckCall.disabled = !canAct || !(s.ui.actions.check || s.ui.actions.call);
    els.btnBetRaise.disabled = !canAct || !(s.ui.actions.bet || s.ui.actions.raise);

    els.btnCheckCall.textContent = s.ui.actions.call ? `Call ${formatChips(s.ui.toCall)}` : "Check";
    els.btnBetRaise.textContent = s.ui.actions.raise ? "Raise" : "Bet";

    // Bet slider bounds
    els.betAmount.min = String(s.ui.minBet);
    els.betAmount.max = String(s.ui.maxBet);
    const current = clamp(Number(els.betAmount.value), s.ui.minBet, s.ui.maxBet);
    els.betAmount.value = String(current);
    els.betAmountValue.textContent = String(current);
    updateBetHint();

    // Lightweight deal sounds on street changes (only if user enabled sound)
    if (handChanged || freshDeal) sound.shuffle();
    if (streetChanged) {
      if (s.street === "flop") {
        sound.deal();
        setTimeout(() => sound.deal(), 90);
        setTimeout(() => sound.deal(), 180);
      } else if (s.street === "turn" || s.street === "river") {
        sound.deal();
      }
    }

    // Update baselines
    lastPot = s.pot.total;
    lastBets = new Map(s.players.map((p) => [p.id, p.bet]));
  }

  function maybeSpawnChipFX(s) {
    if (!els.fxLayer) return;
    const reduceMotion = document.body.classList.contains("rm");
    if (reduceMotion) return;

    const potUp = s.pot.total > lastPot;
    if (!potUp) return;

    // Determine which player increased bet the most this tick.
    let who = null;
    let deltaMax = 0;
    for (const p of s.players) {
      const prev = lastBets.get(p.id) ?? 0;
      const d = p.bet - prev;
      if (d > deltaMax) {
        deltaMax = d;
        who = p.id;
      }
    }
    if (!who) return;

    // Sound cue for chips moving into pot
    sound.chip?.();

    const fromEl = who === "p0" ? els.p0Cards : els.p1Cards;
    const toEl = els.potValue;
    if (!fromEl || !toEl) return;

    const a = fromEl.getBoundingClientRect();
    const b = toEl.getBoundingClientRect();
    const parent = els.fxLayer.getBoundingClientRect();

    const x1 = a.left + a.width * 0.5 - parent.left;
    const y1 = a.top + a.height * 0.5 - parent.top;
    const x2 = b.left + b.width * 0.5 - parent.left;
    const y2 = b.top + b.height * 0.5 - parent.top;

    const chip = document.createElement("div");
    chip.className = "chip-fly";
    chip.style.left = `${x1}px`;
    chip.style.top = `${y1}px`;
    chip.animate(
      [
        { transform: "translate(-50%, -50%) scale(0.88)", opacity: 0 },
        { transform: `translate(${x2 - x1}px, ${y2 - y1}px) translate(-50%, -50%) scale(1.02)`, opacity: 1 },
        { transform: `translate(${x2 - x1}px, ${y2 - y1}px) translate(-50%, -50%) scale(0.92)`, opacity: 0 },
      ],
      { duration: 520, easing: "cubic-bezier(0.2, 0.9, 0.2, 1)" }
    );

    els.fxLayer.appendChild(chip);
    window.setTimeout(() => chip.remove(), 620);
  }

  function renderCards(container, cards, { hide, freshDeal }) {
    container.innerHTML = "";
    for (const c of cards) {
      const el = document.createElement("div");
      el.className = `card ${hide ? "card--back" : cardColorClass(c)}`;
      if (freshDeal) el.classList.add("deal");

      if (!hide && c) {
        el.appendChild(renderCardFace(c));
      }
      container.appendChild(el);
    }
  }

  function renderCardFace(card) {
    const face = document.createElement("div");
    face.className = "card__face";
    const top = document.createElement("div");
    top.className = "card__corner";
    top.textContent = `${rankToGlyph(card.rank)}${suitToGlyph(card.suit)}`;
    const pip = document.createElement("div");
    pip.className = "card__pip";
    pip.textContent = suitToGlyph(card.suit);
    const bottom = document.createElement("div");
    bottom.className = "card__corner card__corner--bottom";
    bottom.textContent = `${rankToGlyph(card.rank)}${suitToGlyph(card.suit)}`;
    face.append(top, pip, bottom);
    return face;
  }

  function rankToGlyph(r) {
    if (r <= 10) return String(r);
    if (r === 11) return "J";
    if (r === 12) return "Q";
    if (r === 13) return "K";
    return "A";
  }

  function suitToGlyph(s) {
    if (s === "S") return "♠";
    if (s === "H") return "♥";
    if (s === "D") return "♦";
    return "♣";
  }

  function cardColorClass(c) {
    return c.suit === "H" || c.suit === "D" ? "card--red" : "card--black";
  }

  return { mount, render };
}
