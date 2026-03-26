import { evaluate7 } from "./evaluate.js";

/**
 * Simple, readable rule-based AI.
 * Intended as an approachable opponent, not a solver.
 */
export function chooseAIAction({ state, seatId }) {
  const me = state.players.find((p) => p.id === seatId);
  const opp = state.players.find((p) => p.id !== seatId);
  // IMPORTANT: do NOT use state.ui.toCall here (it is computed for the human seat).
  // Compute toCall for this seat from public fields.
  const toCall = Math.max(0, (state.currentBet ?? 0) - (me?.bet ?? 0));
  const pot = state.pot.total;

  // If hand is over or cannot act, do nothing.
  if (!me || state.street === "handOver") return { type: "check" };

  const street = state.street;
  const hole = me.hole;
  const board = state.board;

  // crude strength heuristic by street
  const strength = estimateStrength(hole, board, street);

  // Very small randomness to avoid robotic repetition
  const r = Math.random();

  // Facing a bet
  if (toCall > 0) {
    const potOdds = toCall / Math.max(1, pot + toCall);
    if (strength < potOdds * 0.9 && r > 0.12) return { type: "fold" };
    if (strength < potOdds * 1.1) return { type: "call" };

    // Occasional raise with strong hands
    if (strength > 0.78 && me.stack > 0) {
      // Engine semantics: raise payload is EXTRA beyond the current bet (targetTo = currentBet + extra).
      const currentBet = state.currentBet ?? 0;
      const minRaiseTo = state.minRaiseTo ?? (currentBet + 20);
      const minExtra = Math.max(1, minRaiseTo - currentBet);
      const desiredExtra = Math.round(Math.max(minExtra, (pot + toCall) * 0.75));
      const maxExtra = Math.max(0, me.stack - toCall);
      const extra = Math.min(maxExtra, desiredExtra);
      return { type: "raise", payload: { amount: extra } };
    }
    return { type: "call" };
  }

  // No bet to face
  if (strength > 0.72 && me.stack > 0 && r > 0.25) {
    const bet = Math.min(me.stack, Math.max(20, Math.round(pot * 0.66)));
    return { type: "bet", payload: { amount: bet } };
  }

  if (strength > 0.58 && me.stack > 0 && r > 0.55) {
    const bet = Math.min(me.stack, Math.max(20, Math.round(pot * 0.42)));
    return { type: "bet", payload: { amount: bet } };
  }

  return { type: "check" };
}

function estimateStrength(hole, board, street) {
  // Preflop: use a compact starting hand heuristic.
  if (street === "preflop") return preflopStrength(hole);

  // Postflop: quick Monte Carlo vs random hand (heads-up)
  // Keep it light: 140 samples.
  const samples = 140;
  let wins = 0;
  let ties = 0;
  const deck = makeDeckExcluding([...hole, ...board]);
  for (let i = 0; i < samples; i++) {
    shuffleInPlace(deck);
    const oppHole = [deck[0], deck[1]];
    const remainingBoard = fillBoard(board, deck.slice(2));
    const myV = evaluate7([...hole, ...remainingBoard]);
    const oppV = evaluate7([...oppHole, ...remainingBoard]);
    const cmp = compareRank(myV.rank, oppV.rank);
    if (cmp > 0) wins++;
    else if (cmp === 0) ties++;
  }
  return (wins + ties * 0.5) / samples;
}

function preflopStrength(hole) {
  const [a, b] = hole;
  const hi = Math.max(a.rank, b.rank);
  const lo = Math.min(a.rank, b.rank);
  const suited = a.suit === b.suit;
  const pair = a.rank === b.rank;
  const gap = hi - lo;

  // Baseline
  let s = 0.35;
  if (pair) s = 0.62 + (hi - 2) * 0.02;
  else {
    s += (hi - 8) * 0.03;
    if (suited) s += 0.06;
    if (gap === 1) s += 0.05;
    if (gap === 2) s += 0.03;
    if (hi >= 13 && lo >= 10) s += 0.08; // broadways
    if (hi === 14 && lo >= 10) s += 0.06;
  }
  return clamp01(s);
}

function makeDeckExcluding(exclude) {
  const ex = new Set(exclude.map((c) => c.suit + c.rank));
  const suits = ["S", "H", "D", "C"];
  const cards = [];
  for (const s of suits) {
    for (let r = 2; r <= 14; r++) {
      const key = s + r;
      if (!ex.has(key)) cards.push({ suit: s, rank: r });
    }
  }
  return cards;
}

function fillBoard(board, deckCards) {
  const b = [...board];
  let i = 0;
  while (b.length < 5) {
    b.push(deckCards[i++]);
  }
  return b;
}

function shuffleInPlace(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

function compareRank(a, b) {
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (av !== bv) return av - bv;
  }
  return 0;
}

function clamp01(x) {
  return Math.max(0, Math.min(1, x));
}
