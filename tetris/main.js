import { createTetrisGame } from "./src/game.js";
import { createTetrisUI } from "./src/ui.js";

const game = createTetrisGame();
const ui = createTetrisUI({ game });
ui.mount(document);
ui.render();

