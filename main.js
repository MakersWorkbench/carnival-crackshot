import { Application, Entity, FILLMODE_FILL_WINDOW, RESOLUTION_AUTO } from "playcanvas";
import { CarnivalCrackshot } from "./carnival-crackshot.mjs";
import { installSharedTextures } from "./shared-textures.js";
import { installPlushFur } from "./plush-fur.js";

const canvas = document.querySelector("canvas");
const app = new Application(canvas);
installSharedTextures(app);
app.setCanvasFillMode(FILLMODE_FILL_WINDOW);
app.setCanvasResolution(RESOLUTION_AUTO);
const resize = () => app.resizeCanvas(window.innerWidth, window.innerHeight);
window.addEventListener("resize", resize);
resize();
const game = new Entity("Carnival Crackshot");
game.addComponent("script");
app.root.addChild(game);
// Building the booths holds the main thread for a few seconds, so let the browser paint the
// loading art (#boot in index.html) first; the booth loader takes over on top of it. A background
// tab gets no animation frames, so a timer lets loading carry on there.
await new Promise(resolve => { requestAnimationFrame(() => setTimeout(resolve, 0)); setTimeout(resolve, 250); });
game.script.create(CarnivalCrackshot);
document.getElementById("boot")?.remove();
app.start();
installPlushFur(app);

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

