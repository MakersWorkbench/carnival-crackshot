// The Hall of Fame: a lit billboard at the east end of the midway showing every game's top
// three players and the overall board. The face is one canvas texture, redrawn when new
// scores arrive. Walk up and press E for the full tables.
import { Color, Texture, StandardMaterial } from "playcanvas";
import { boardPanels } from "./scorecard.js";

// Centred on the walkway (the avenue runs down z 10.75), just inside the east arch.
export const hallX = 36.8, hallZ = 10.75, hallW = 6.4;
const hallH = 4.4, hallY = 1.05 + hallH / 2;
const W = 2048, H = Math.round(W * hallH / hallW);

function fit(ctx, text, width) {
    if (ctx.measureText(text).width <= width) return text;
    while (text.length > 1 && ctx.measureText(text + "…").width > width) text = text.slice(0, -1);
    return text + "…";
}

function paint(ctx, board, status) {
    const gold = "#f3c25a", cream = "#ffe7b8";
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#6b1d17"); bg.addColorStop(1, "#2a0b09");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // Marquee bulbs round the edge.
    for (let x = 18; x < W; x += 36) for (const y of [18, H - 18]) bulb(ctx, x, y);
    for (let y = 54; y < H - 30; y += 36) for (const x of [18, W - 18]) bulb(ctx, x, y);
    ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    ctx.font = "900 132px Rockwell, 'Rockwell Extra Bold', Georgia, serif";
    ctx.lineWidth = 14; ctx.strokeStyle = "#2a0b09"; ctx.strokeText("HALL OF FAME", W / 2, 158);
    ctx.fillStyle = gold; ctx.fillText("HALL OF FAME", W / 2, 158);
    ctx.font = "italic 40px Georgia, serif"; ctx.fillStyle = cream;
    ctx.fillText(status, W / 2, 214);
    const empty = board ? "No scores yet. Be the first!" : "Waiting for scores…";
    const panel = (x, y, w, h, name) => {
        ctx.fillStyle = "#1c0907"; ctx.strokeStyle = "#b8893e"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill(); ctx.stroke();
        ctx.textAlign = "left"; ctx.font = "900 50px Rockwell, Georgia, serif"; ctx.fillStyle = gold;
        ctx.fillText(fit(ctx, name.toUpperCase(), w - 52), x + 28, y + 66);
    };
    const row = (r, handle, text, x, w, by) => {
        ctx.font = "700 44px Georgia, serif"; ctx.fillStyle = r === 0 ? gold : cream;
        ctx.textAlign = "right"; ctx.fillText(text, x + w, by);
        const rank = (r + 1) + "  ", room = w - ctx.measureText(text).width - ctx.measureText(rank).width - 24;
        ctx.textAlign = "left"; ctx.fillText(rank + fit(ctx, handle, room), x, by);
    };
    const note = (x, by) => { ctx.textAlign = "left"; ctx.fillStyle = "#a98a63"; ctx.font = "italic 42px Georgia, serif"; ctx.fillText(empty, x, by); };
    const left = 60, gap = 28;
    // Overall points: a full-width banner with the top three side by side.
    const overall = (board?.overall || []).slice(0, 3);
    const bannerY = 246, bannerH = 176, inner = W - left * 2 - 56;
    panel(left, bannerY, W - left * 2, bannerH, "Overall points");
    if (!overall.length) note(left + 28, bannerY + 138);
    const third = (inner - 2 * 70) / 3;
    overall.forEach((p, r) => row(r, p.handle, p.points.toLocaleString("en-US"), left + 28 + r * (third + 70), third, bannerY + 140));
    // Every game's top three, three across and two down.
    const games = boardPanels(board), top = bannerY + bannerH + gap;
    const cw = (W - left * 2 - gap * 2) / 3, ch = (H - top - 60 - gap) / 2;
    games.forEach((game, i) => {
        const x = left + (i % 3) * (cw + gap), y = top + Math.floor(i / 3) * (ch + gap);
        panel(x, y, cw, ch, game.name);
        if (!game.top.length) { note(x + 28, y + 150); return; }
        game.top.forEach((p, r) => row(r, p.handle, p.text, x + 28, cw - 56, y + 146 + r * 76));
    });
}
function bulb(ctx, x, y) {
    ctx.fillStyle = "#c9782a"; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff0b8"; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
}

export function mountHallBoard(app, world, group, solid, finish) {
    const root = group(world, "Hall of Fame board");
    root.setLocalPosition(hallX, 0, hallZ);
    const wood = finish("Hall board posts", "#4a2a1a"), brass = finish("Hall board frame", "#c9964a");
    const postH = hallY + hallH / 2 - .3;
    for (const z of [-1, 1]) solid(root, "Hall board post", "box", wood, [.3, postH / 2, z * (hallW / 2 - .6)], [.26, postH, .26]);
    solid(root, "Hall board frame", "box", brass, [.07, hallY, 0], [.14, hallH + .26, hallW + .26]);
    const canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    paint(ctx, null, "Connecting to the leaderboard…");
    const texture = new Texture(app.graphicsDevice, { name: "Hall of Fame", mipmaps: true, srgb: true });
    texture.setSource(canvas);
    const material = new StandardMaterial();
    material.diffuseMap = material.emissiveMap = texture;
    material.emissive.set(.9, .9, .9);
    material.update();
    // A plane faces +Y; stood up (X 90) it reads from +Z, and turned a quarter about Y it faces -X, toward the avenue.
    const face = solid(root, "Hall of Fame face", "plane", material, [-.02, hallY, 0], [hallW, 1, hallH]);
    face.setLocalEulerAngles(90, -90, 0);
    face.render.castShadows = false;
    const light = group(root, "Hall of Fame footlight");
    light.setLocalPosition(-2.2, 5.6, 0);
    light.addComponent("light", { type: "omni", color: new Color(1, .85, .65), range: 9, intensity: 1.2 });
    return {
        /** board: server tables or null; online: false shows the offline note. */
        update(board, online) {
            paint(ctx, board, board ? "Every handle on the midway" : online === false ? "Leaderboard offline · play on, scores are saved here" : "Connecting to the leaderboard…");
            texture.upload();
        },
        destroy() { root.destroy(); material.destroy(); texture.destroy(); wood.destroy(); brass.destroy(); }
    };
}
