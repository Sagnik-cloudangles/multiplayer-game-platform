export function createDeck(rngSeed = null) {
    const suits = ["S", "H", "D", "C"];
    const cards = [];
    for (const s of suits) {
        for (let r = 2; r <= 14; r++)
            cards.push({ rank: r, suit: s });
    }
    const rand = rngSeed == null ? Math.random : mulberry32(hashSeed(String(rngSeed)));
    shuffle(cards, rand);
    return {
        draw() {
            const c = cards.pop();
            if (!c)
                throw new Error("Deck empty");
            return c;
        },
        remaining() {
            return cards.length;
        },
    };
}
function shuffle(arr, rand) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
    }
}
function hashSeed(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
        h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
        h = (h << 13) | (h >>> 19);
    }
    return (h >>> 0) || 1;
}
function mulberry32(a) {
    return function () {
        let t = (a += 0x6d2b79f5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
//# sourceMappingURL=deck.js.map