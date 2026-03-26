import { createHillClimbGame } from "./src/game.js";
import { createHillClimbUI } from "./src/ui.js";

const game = createHillClimbGame();
const ui = createHillClimbUI({ game });
ui.mount(document);
ui.render();

