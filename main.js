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

// Opt-in check for the device actually backing this game's WebGL context.
if (new URLSearchParams(location.search).has("fps")) {
    const gl = app.graphicsDevice.gl;
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    const renderer = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "Renderer unavailable";
    const software = /Basic Render Driver|WARP|SwiftShader|llvmpipe/i.test(renderer);
    const name = software ? "Software rendering" : renderer.match(/(?:GeForce|Radeon|Intel)[^(),]+/)?.[0]?.trim() || renderer;
    const meter = document.createElement("div");
    meter.style.cssText = "position:fixed;left:12px;bottom:10px;z-index:10000;pointer-events:none;background:#171226eb;color:#fff4d8;padding:5px 9px;border-radius:4px;font:600 13px/1.35 system-ui;font-variant-numeric:tabular-nums";
    if (software) meter.style.color = "#ffad78";
    meter.textContent = name;
    document.body.append(meter);
    let start = performance.now(), frames = 0;
    const reset = () => { start = performance.now(); frames = 0; };
    const toggle = e => { if (e.code === "F8" && !e.repeat) { meter.hidden = !meter.hidden; reset(); } };
    const handle = app.on("frameend", () => {
        if (meter.hidden || document.hidden) return;
        const now = performance.now();
        frames++;
        if (now - start < 1000) return;
        meter.textContent = Math.round(frames * 1000 / (now - start)) + " FPS   ·   " + name + "   ·   F8 hide";
        reset();
    });
    document.addEventListener("visibilitychange", reset);
    window.addEventListener("keydown", toggle);
    app.on("destroy", () => {
        handle.off();
        window.removeEventListener("keydown", toggle);
        document.removeEventListener("visibilitychange", reset);
        meter.remove();
    });
}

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

