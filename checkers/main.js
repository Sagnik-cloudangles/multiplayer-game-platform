import { createCheckersGame } from "./src/game.js";
import { createCheckersUI } from "./src/ui.js";

const game = createCheckersGame();
const ui = createCheckersUI({ game });
ui.mount(document);
ui.render();

