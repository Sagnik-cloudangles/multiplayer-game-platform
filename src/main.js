import { createGame } from "./game/engine.js";
import { createUI } from "./ui.js";
import { createSound } from "./sound.js";

// Boot
const sound = createSound();
const game = createGame({
  players: [
    { id: "p0", name: "You", isAI: false },
    { id: "p1", name: "Kōji", isAI: true },
  ],
  blinds: { sb: 10, bb: 20 },
  startingStack: 1000,
  rngSeed: null,
});

const ui = createUI({ game, sound });
ui.mount(document);

game.startNewHand();
ui.render();

// If AI acts first (heads-up dealer), let it play its turn after initial render.
game.maybeRunAI().then(() => ui.render());
