import { Application, Entity, FILLMODE_FILL_WINDOW, RESOLUTION_AUTO } from "playcanvas";
import { CarnivalCrackshot } from "./carnival-crackshot.mjs";

const canvas = document.querySelector("canvas");
const app = new Application(canvas);
app.setCanvasFillMode(FILLMODE_FILL_WINDOW);
app.setCanvasResolution(RESOLUTION_AUTO);
const resize = () => app.resizeCanvas(window.innerWidth, window.innerHeight);
window.addEventListener("resize", resize);
resize();
const game = new Entity("Carnival Crackshot");
game.addComponent("script");
app.root.addChild(game);
game.script.create(CarnivalCrackshot);
app.start();

app.on("destroy", () => window.removeEventListener("resize", resize));

