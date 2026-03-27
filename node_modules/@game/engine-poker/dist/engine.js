import { createDeck } from "./deck.js";
import { evaluate7, describeHand } from "./evaluate.js";
import { chooseAIAction } from "./ai.js";
/**
 * Heads-up Texas Hold’em engine.
 * Ported from legacy [`src/game/engine.js`](../../../../src/game/engine.js:1).
 */
export function createGame({ players, blinds, startingStack, rngSeed = null }) {
    const state = {
        handId: 0,
        blinds,
        dealerIndex: 0,
        players: players.map((p) => ({
            id: p.id,
            name: p.name,
            isAI: !!p.isAI,
            stack: startingStack,
            bet: 0,
            contributed: 0,
            hole: [],
            folded: false,
            allIn: false,
            acted: false,
        })),
        board: [],
        deck: null,
        pot: { total: 0 },
        street: "idle",
        currentBet: 0,
        minRaiseTo: 0,
        toAct: null,
        showOpponentHole: false,
        log: [],
        rngSeed,
        lastShowdown: null,
        _status: "",
    };
    function startNewHand() {
        state.handId++;
        state.street = "preflop";
        state.board = [];
        state.deck = createDeck(state.rngSeed);
        state.pot.total = 0;
        state.currentBet = 0;
        state.minRaiseTo = 0;
        state.showOpponentHole = false;
        state.lastShowdown = null;
        state.dealerIndex = (state.dealerIndex + 1) % state.players.length;
        for (const p of state.players) {
            p.bet = 0;
            p.contributed = 0;
            p.hole = [];
            p.folded = false;
            p.allIn = false;
            p.acted = false;
        }
        dealHoleCards();
        postBlinds();
        state.toAct = state.players[state.dealerIndex].id;
        setStatus("Preflop — act");
    }
    function dealHoleCards() {
        for (let r = 0; r < 2; r++)
            for (let i = 0; i < state.players.length; i++)
                state.players[i].hole.push(state.deck.draw());
    }
    function postBlinds() {
        const sbIndex = state.dealerIndex;
        const bbIndex = (state.dealerIndex + 1) % state.players.length;
        const sb = state.players[sbIndex];
        const bb = state.players[bbIndex];
        commitBet(sb, state.blinds.sb);
        commitBet(bb, state.blinds.bb);
        state.currentBet = Math.max(sb.bet, bb.bet);
        state.minRaiseTo = state.currentBet + state.blinds.bb;
        sb.acted = false;
        bb.acted = false;
        log(`${sb.name} posts SB ${state.blinds.sb}`);
        log(`${bb.name} posts BB ${state.blinds.bb}`);
    }
    function commitBet(player, amount) {
        const a = Math.max(0, Math.min(amount, player.stack));
        player.stack -= a;
        player.bet += a;
        player.contributed += a;
        state.pot.total = state.players.reduce((sum, p) => sum + p.contributed, 0);
        if (player.stack === 0)
            player.allIn = true;
    }
    function playerAction(playerId, type, payload = {}) {
        const canAct = state.street !== "handOver" && state.street !== "idle" && state.toAct === playerId;
        if (!canAct)
            return { ok: false, error: "Not your turn." };
        const p = state.players.find((x) => x.id === playerId);
        if (!p || p.folded || p.allIn)
            return { ok: false, error: "Cannot act." };
        const toCall = Math.max(0, state.currentBet - p.bet);
        if (type === "fold") {
            p.folded = true;
            p.acted = true;
            log(`${p.name} folds`);
            endHandByFold();
            return { ok: true };
        }
        if (type === "check") {
            if (toCall !== 0)
                return { ok: false, error: "Cannot check: there is a bet." };
            p.acted = true;
            log(`${p.name} checks`);
            advanceIfRoundComplete();
            return { ok: true };
        }
        if (type === "call") {
            if (toCall === 0)
                return { ok: false, error: "Nothing to call." };
            commitBet(p, toCall);
            p.acted = true;
            log(`${p.name} calls ${toCall}`);
            advanceIfRoundComplete();
            return { ok: true };
        }
        if (type === "bet" || type === "raise") {
            const amount = Number(payload.amount ?? 0);
            if (!Number.isFinite(amount) || amount <= 0)
                return { ok: false, error: "Invalid amount." };
            if (toCall === 0 && type === "raise")
                return { ok: false, error: "Cannot raise: no bet. Use Bet." };
            if (toCall > 0 && type === "bet")
                return { ok: false, error: "Cannot bet: facing a bet. Use Raise." };
            if (toCall === 0) {
                const minBet = Math.min(state.blinds.bb, p.stack);
                if (amount < minBet && amount !== p.stack)
                    return { ok: false, error: `Minimum bet is ${minBet}.` };
                commitBet(p, amount);
                state.currentBet = p.bet;
                state.minRaiseTo = state.currentBet + state.blinds.bb;
            }
            else {
                const targetTo = state.currentBet + amount;
                const isAllIn = targetTo - p.bet >= p.stack;
                if (targetTo < state.minRaiseTo && !isAllIn)
                    return { ok: false, error: `Minimum raise-to is ${state.minRaiseTo}.` };
                const delta = Math.max(0, targetTo - p.bet);
                commitBet(p, delta);
                const newBet = p.bet;
                const raiseSize = newBet - state.currentBet;
                state.currentBet = newBet;
                state.minRaiseTo = state.currentBet + Math.max(state.blinds.bb, raiseSize);
            }
            for (const pl of state.players)
                if (!pl.folded && !pl.allIn)
                    pl.acted = false;
            p.acted = true;
            log(`${p.name} ${toCall === 0 ? "bets" : "raises"} to ${p.bet}`);
            advanceTurn();
            return { ok: true };
        }
        return { ok: false, error: "Unknown action." };
    }
    function endHandByFold() {
        const winner = state.players.find((p) => !p.folded);
        if (!winner)
            return;
        winner.stack += state.pot.total;
        log(`${winner.name} wins ${state.pot.total}`);
        state.street = "handOver";
        state.toAct = null;
        state.showOpponentHole = true;
        setStatus(`Hand over — ${winner.name} wins`);
    }
    function advanceTurn() {
        const idx = state.players.findIndex((p) => p.id === state.toAct);
        const next = state.players[(idx + 1) % state.players.length];
        state.toAct = next.id;
        setStatus(`${streetLabel(state.street)} — ${next.name} to act`);
    }
    function advanceIfRoundComplete() {
        const active = state.players.filter((p) => !p.folded);
        if (active.length === 1)
            return endHandByFold();
        const roundDone = state.players.every((p) => {
            if (p.folded)
                return true;
            if (p.allIn)
                return true;
            const matched = p.bet === state.currentBet;
            return matched && p.acted;
        });
        if (!roundDone)
            return advanceTurn();
        nextStreet();
    }
    function nextStreet() {
        for (const p of state.players)
            p.acted = false;
        state.currentBet = 0;
        state.minRaiseTo = state.blinds.bb;
        for (const p of state.players)
            p.bet = 0;
        const active = state.players.filter((p) => !p.folded);
        if (active.every((p) => p.allIn))
            return runoutToShowdown();
        if (state.street === "preflop") {
            burn();
            state.board.push(state.deck.draw(), state.deck.draw(), state.deck.draw());
            state.street = "flop";
        }
        else if (state.street === "flop") {
            burn();
            state.board.push(state.deck.draw());
            state.street = "turn";
        }
        else if (state.street === "turn") {
            burn();
            state.board.push(state.deck.draw());
            state.street = "river";
        }
        else if (state.street === "river") {
            state.street = "showdown";
            showdown();
            return;
        }
        const firstIndex = (state.dealerIndex + 1) % state.players.length;
        state.toAct = state.players[firstIndex].id;
        setStatus(`${streetLabel(state.street)} — act`);
        log(`— ${streetLabel(state.street)} —`);
    }
    function runoutToShowdown() {
        while (state.board.length < 5) {
            burn();
            state.board.push(state.deck.draw());
        }
        state.street = "showdown";
        showdown();
    }
    function burn() {
        state.deck.draw();
    }
    function showdown() {
        state.showOpponentHole = true;
        const contenders = state.players.filter((p) => !p.folded);
        if (contenders.length < 2)
            return endHandByFold();
        const pA = contenders[0];
        const pB = contenders[1];
        const minC = Math.min(pA.contributed, pB.contributed);
        const mainPot = minC * 2;
        const sidePot = Math.abs(pA.contributed - pB.contributed);
        const sideWinner = pA.contributed > pB.contributed ? pA : pB;
        const evals = contenders.map((p) => ({
            player: p,
            value: evaluate7([...p.hole, ...state.board]),
        }));
        evals.sort((a, b) => compareHandValue(b.value, a.value));
        const best = evals[0];
        const tied = evals.filter((e) => compareHandValue(e.value, best.value) === 0);
        const showdownLines = [];
        for (const e of evals)
            showdownLines.push(`${e.player.name}: ${describeHand(e.value)}`);
        if (tied.length === 1) {
            best.player.stack += mainPot;
            if (sidePot > 0)
                sideWinner.stack += sidePot;
            log(`${best.player.name} wins ${mainPot} with ${describeHand(best.value)}`);
            if (sidePot > 0)
                log(`${sideWinner.name} wins side pot ${sidePot}`);
            setStatus(`Showdown — ${best.player.name} wins`);
            state.lastShowdown = { result: "win", winnerId: best.player.id, mainPot, sidePot, sideWinnerId: sidePot > 0 ? sideWinner.id : null, lines: showdownLines };
        }
        else {
            const share = Math.floor(mainPot / tied.length);
            let remainder = mainPot - share * tied.length;
            for (const t of tied) {
                t.player.stack += share;
                if (remainder > 0) {
                    t.player.stack += 1;
                    remainder--;
                }
            }
            if (sidePot > 0)
                sideWinner.stack += sidePot;
            log(`Split main pot ${mainPot} — ${tied.map((x) => x.player.name).join(" & ")}`);
            if (sidePot > 0)
                log(`${sideWinner.name} wins side pot ${sidePot}`);
            setStatus("Showdown — split pot");
            state.lastShowdown = { result: "split", winnerId: null, mainPot, sidePot, sideWinnerId: sidePot > 0 ? sideWinner.id : null, lines: showdownLines };
        }
        state.street = "handOver";
        state.toAct = null;
    }
    function compareHandValue(a, b) {
        const len = Math.max(a.rank.length, b.rank.length);
        for (let i = 0; i < len; i++) {
            const av = a.rank[i] ?? 0;
            const bv = b.rank[i] ?? 0;
            if (av !== bv)
                return av - bv;
        }
        return 0;
    }
    function streetLabel(street) {
        if (street === "preflop")
            return "Preflop";
        if (street === "flop")
            return "Flop";
        if (street === "turn")
            return "Turn";
        if (street === "river")
            return "River";
        if (street === "showdown")
            return "Showdown";
        return "";
    }
    function log(msg) {
        state.log.push({ t: Date.now(), msg });
        if (state.log.length > 200)
            state.log.shift();
    }
    function setStatus(msg) {
        state._status = msg;
    }
    function getPublicState() {
        const canPlayerAct = state.street !== "handOver" && state.street !== "idle" && state.toAct === "p0";
        const p0 = state.players[0];
        const toCall = Math.max(0, state.currentBet - p0.bet);
        const raiseExtraMin = Math.max(0, state.minRaiseTo - state.currentBet);
        const minBet = toCall === 0
            ? Math.min(state.blinds.bb, p0.stack)
            : Math.min(raiseExtraMin, Math.max(0, p0.stack - toCall));
        const maxBet = Math.max(0, p0.stack - toCall);
        const actions = {
            fold: canPlayerAct && !p0.folded,
            check: canPlayerAct && toCall === 0,
            call: canPlayerAct && toCall > 0,
            bet: canPlayerAct && toCall === 0 && p0.stack > 0,
            raise: canPlayerAct && toCall > 0 && p0.stack > 0,
        };
        return {
            handId: state.handId,
            blinds: state.blinds,
            street: state.street,
            currentBet: state.currentBet,
            minRaiseTo: state.minRaiseTo,
            board: state.board,
            pot: { ...state.pot },
            lastShowdown: state.lastShowdown,
            players: state.players.map((p) => ({
                id: p.id,
                name: p.name,
                isAI: p.isAI,
                stack: p.stack,
                bet: p.bet,
                contributed: p.contributed,
                hole: p.hole,
                folded: p.folded,
                allIn: p.allIn,
            })),
            ui: {
                canPlayerAct,
                showOpponentHole: state.showOpponentHole,
                status: state._status ?? "",
                toCall,
                minBet,
                maxBet,
                pot: state.pot.total,
                actions,
            },
        };
    }
    function getPublicStateFor(playerId) {
        // Same shape as legacy, but computed for the requested seat.
        const canPlayerAct = state.street !== "handOver" && state.street !== "idle" && state.toAct === playerId;
        const me = state.players.find((p) => p.id === playerId) ?? state.players[0];
        const toCall = Math.max(0, state.currentBet - (me?.bet ?? 0));
        const raiseExtraMin = Math.max(0, state.minRaiseTo - state.currentBet);
        const minBet = toCall === 0
            ? Math.min(state.blinds.bb, me.stack)
            : Math.min(raiseExtraMin, Math.max(0, me.stack - toCall));
        const maxBet = Math.max(0, me.stack - toCall);
        const actions = {
            fold: canPlayerAct && !me.folded,
            check: canPlayerAct && toCall === 0,
            call: canPlayerAct && toCall > 0,
            bet: canPlayerAct && toCall === 0 && me.stack > 0,
            raise: canPlayerAct && toCall > 0 && me.stack > 0,
        };
        // Hide opponents' hole cards unless showdown/fold reveals.
        const showOpponentHole = state.showOpponentHole;
        const players = state.players.map((p) => {
            const isSelf = p.id === playerId;
            return {
                id: p.id,
                name: p.name,
                isAI: p.isAI,
                stack: p.stack,
                bet: p.bet,
                contributed: p.contributed,
                hole: isSelf || showOpponentHole ? p.hole : [],
                folded: p.folded,
                allIn: p.allIn,
            };
        });
        return {
            handId: state.handId,
            blinds: state.blinds,
            street: state.street,
            currentBet: state.currentBet,
            minRaiseTo: state.minRaiseTo,
            board: state.board,
            pot: { ...state.pot },
            lastShowdown: state.lastShowdown,
            players,
            ui: {
                canPlayerAct,
                showOpponentHole,
                status: state._status ?? "",
                toCall,
                minBet,
                maxBet,
                pot: state.pot.total,
                actions,
            },
        };
    }
    async function maybeRunAI() {
        if (state.toAct === null)
            return;
        const p = state.players.find((x) => x.id === state.toAct);
        if (!p || !p.isAI)
            return;
        if (state.street === "handOver")
            return;
        await sleep(420);
        const action = chooseAIAction({ state: getPublicState(), seatId: p.id });
        playerAction(p.id, action.type, action.payload);
    }
    function sleep(ms) {
        return new Promise((r) => setTimeout(r, ms));
    }
    return { startNewHand, playerAction, maybeRunAI, getPublicState, getPublicStateFor };
}
//# sourceMappingURL=engine.js.map