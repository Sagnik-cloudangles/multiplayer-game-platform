import { createLudoGame } from "./src/game.js";
import { createLudoUI } from "./src/ui.js";

const game = createLudoGame();
const ui = createLudoUI({ game });
ui.mount(document);
ui.newGame(4);

