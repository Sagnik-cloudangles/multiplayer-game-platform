// Port of [`src/game/evaluate.js`](../../../../src/game/evaluate.js:1)
export function evaluate7(seven) {
    if (seven.length !== 7)
        throw new Error("evaluate7 expects 7 cards");
    let best = null;
    for (let a = 0; a < 3; a++) {
        for (let b = a + 1; b < 4; b++) {
            for (let c = b + 1; c < 5; c++) {
                for (let d = c + 1; d < 6; d++) {
                    for (let e = d + 1; e < 7; e++) {
                        const hand = [seven[a], seven[b], seven[c], seven[d], seven[e]];
                        const v = evaluate5(hand);
                        if (!best || compareValue(v, best) > 0)
                            best = v;
                    }
                }
            }
        }
    }
    return best;
}
export function describeHand(v) {
    return v.category;
}
export function evaluate5(cards) {
    if (cards.length !== 5)
        throw new Error("evaluate5 expects 5 cards");
    const ranks = cards.map((c) => c.rank).sort((a, b) => b - a);
    const suits = cards.map((c) => c.suit);
    const isFlush = suits.every((s) => s === suits[0]);
    const straightHigh = straightHighRank(ranks);
    const isStraight = straightHigh > 0;
    const counts = countRanks(ranks);
    const groups = [...counts.entries()].map(([r, n]) => ({ r: Number(r), n }));
    groups.sort((a, b) => b.n - a.n || b.r - a.r);
    if (isFlush && isStraight)
        return { category: "Straight flush", rank: [8, straightHigh] };
    if (groups[0].n === 4)
        return { category: "Four of a kind", rank: [7, groups[0].r, groups[1].r] };
    if (groups[0].n === 3 && groups[1].n === 2)
        return { category: "Full house", rank: [6, groups[0].r, groups[1].r] };
    if (isFlush)
        return { category: "Flush", rank: [5, ...ranks] };
    if (isStraight)
        return { category: "Straight", rank: [4, straightHigh] };
    if (groups[0].n === 3) {
        const kickers = groups.slice(1).map((g) => g.r).sort((a, b) => b - a);
        return { category: "Three of a kind", rank: [3, groups[0].r, ...kickers] };
    }
    if (groups[0].n === 2 && groups[1].n === 2) {
        const highPair = Math.max(groups[0].r, groups[1].r);
        const lowPair = Math.min(groups[0].r, groups[1].r);
        return { category: "Two pair", rank: [2, highPair, lowPair, groups[2].r] };
    }
    if (groups[0].n === 2) {
        const kickers = groups.slice(1).map((g) => g.r).sort((a, b) => b - a);
        return { category: "One pair", rank: [1, groups[0].r, ...kickers] };
    }
    return { category: "High card", rank: [0, ...ranks] };
}
function compareValue(a, b) {
    const len = Math.max(a.rank.length, b.rank.length);
    for (let i = 0; i < len; i++) {
        const av = a.rank[i] ?? 0;
        const bv = b.rank[i] ?? 0;
        if (av !== bv)
            return av - bv;
    }
    return 0;
}
function countRanks(ranksDesc) {
    const m = new Map();
    for (const r of ranksDesc)
        m.set(r, (m.get(r) ?? 0) + 1);
    return m;
}
function straightHighRank(ranksDesc) {
    const uniq = [...new Set(ranksDesc)];
    if (uniq.length !== 5)
        return 0;
    const high = uniq[0];
    const low = uniq[4];
    if (high - low === 4)
        return high;
    if (uniq[0] === 14 && uniq[1] === 5 && uniq[2] === 4 && uniq[3] === 3 && uniq[4] === 2)
        return 5;
    return 0;
}
//# sourceMappingURL=evaluate.js.map