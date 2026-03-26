import { createSnakeGame } from "./src/game.js";
import { createSnakeUI } from "./src/ui.js";

const game = createSnakeGame();
const ui = createSnakeUI({ game });
ui.mount(document);
ui.newGame(4);

