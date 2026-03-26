import { createChessGame } from "./src/game.js";
import { createChessUI } from "./src/ui.js";

const game = createChessGame();
const ui = createChessUI({ game });
ui.mount(document);
ui.render();

