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

// Screenshot mode: H hides every overlay (HUD, prompts, touch controls, cursor) and leaves only the 3D view.
const hideStyle = document.createElement("style");
hideStyle.textContent = "html.ui-hidden body > :not(canvas){display:none!important}html.ui-hidden canvas{cursor:none!important}";
document.head.append(hideStyle);
const toggleUi = e => {
    if (e.code !== "KeyH" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.composedPath()[0];
    if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
    document.documentElement.classList.toggle("ui-hidden");
};
window.addEventListener("keydown", toggleUi);

app.on("destroy", () => {
    window.removeEventListener("resize", resize);
    window.removeEventListener("keydown", toggleUi);
});

