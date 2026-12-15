// Pictures for the arcade machines' painted signs: the prize art (prize-art.mjs, by prize id) and the TMWB emblem
// ("tmwb"). pic(id, then) starts the load once and calls each `then` when the picture is ready, so a machine can
// repaint its art; drawPic() draws the picture, or a faint star until it has loaded.
import { artSvg } from "./prize-art.mjs";
import { star } from "./big-top-print.js";
import emblemUrl from "./tmwb-emblem.png?url";

const pics = new Map(), waits = new Map();
const source = id => {
    if (id === "tmwb") return emblemUrl;
    const svg = artSvg(id);
    return svg ? "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.replace("<svg ", '<svg width="256" height="256" ')) : null;
};
export function pic(id, then) {
    if (pics.has(id)) { if (then) then(); return pics.get(id); }
    let w = waits.get(id);
    if (!w) waits.set(id, w = {calls: [], started: false});
    if (then) w.calls.push(then);
    if (w.started || typeof Image === "undefined") return null;
    const src = source(id);
    if (!src) return null;
    w.started = true;
    const img = new Image();
    img.onload = () => {
        try {
            // a browser that taints a canvas with the picture would break the sign's upload: test on a scrap canvas first
            const c = document.createElement("canvas"); c.width = c.height = 2;
            const g = c.getContext("2d"); g.drawImage(img, 0, 0, 2, 2); g.getImageData(0, 0, 1, 1);
            pics.set(id, img);
            for (const f of w.calls.splice(0)) f();
        } catch { /* the signs go without this picture */ }
    };
    img.src = src;
    return null;
}
export function drawPic(g, id, x, y, size) {
    const img = pics.get(id);
    if (img) g.drawImage(img, x - size / 2, y - size / 2, size, size);
    else star(g, x, y, size * .2, "#ffffff33");
}
