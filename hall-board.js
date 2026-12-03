// The Hall of Fame: a lit billboard at the east end of the midway showing every game's top
// three players and the overall board. The face is one canvas texture, redrawn when new
// scores arrive. Walk up and press E for the full tables.
import { Color, Texture, StandardMaterial } from "playcanvas";
import { boardPanels } from "./scorecard.js";

export const hallX = 35.9, hallZ = 14.2;
const hallY = 2.55, hallW = 4.6, hallH = 3.9;
const W = 1536, H = Math.round(W * hallH / hallW);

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
    ctx.font = "900 112px Rockwell, 'Rockwell Extra Bold', Georgia, serif";
    ctx.lineWidth = 12; ctx.strokeStyle = "#2a0b09"; ctx.strokeText("HALL OF FAME", W / 2, 146);
    ctx.fillStyle = gold; ctx.fillText("HALL OF FAME", W / 2, 146);
    ctx.font = "italic 34px Georgia, serif"; ctx.fillStyle = cream;
    ctx.fillText(status, W / 2, 196);
    const cells = [{ name: "Overall points", rows: (board?.overall || []).slice(0, 3).map(p => ({ handle: p.handle, text: p.points.toLocaleString("en-US") })) },
        ...boardPanels(board).map(panel => ({ name: panel.name, rows: panel.top }))];
    const left = 54, top = 224, gap = 24, cw = (W - left * 2 - gap) / 2, ch = (H - top - 58 - gap * 2) / 3;
    cells.forEach((cell, i) => {
        const x = left + (i % 2) * (cw + gap), y = top + Math.floor(i / 2) * (ch + gap);
        ctx.fillStyle = "#1c0907"; ctx.strokeStyle = "#b8893e"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 18); ctx.fill(); ctx.stroke();
        ctx.textAlign = "left"; ctx.font = "900 40px Rockwell, Georgia, serif"; ctx.fillStyle = gold;
        ctx.fillText(fit(ctx, cell.name.toUpperCase(), cw - 48), x + 26, y + 56);
        ctx.font = "700 38px Georgia, serif";
        if (!cell.rows.length) { ctx.fillStyle = "#a98a63"; ctx.font = "italic 34px Georgia, serif"; ctx.fillText(board ? "No scores yet. Be the first!" : "Waiting for scores…", x + 26, y + 120); return; }
        cell.rows.forEach((row, r) => {
            const by = y + 108 + r * 52;
            ctx.fillStyle = r === 0 ? gold : cream;
            ctx.textAlign = "left"; ctx.fillText((r + 1) + "  " + fit(ctx, row.handle, cw - 290), x + 26, by);
            ctx.textAlign = "right"; ctx.fillText(row.text, x + cw - 26, by);
        });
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
    for (const z of [-1.9, 1.9]) solid(root, "Hall board post", "box", wood, [.3, 1.4, z], [.24, 2.8, .24]);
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
    light.setLocalPosition(-1.6, 4.3, 0);
    light.addComponent("light", { type: "omni", color: new Color(1, .85, .65), range: 7, intensity: 1.2 });
    return {
        /** board: server tables or null; online: false shows the offline note. */
        update(board, online) {
            paint(ctx, board, board ? "Every handle on the midway" : online === false ? "Leaderboard offline · play on, scores are saved here" : "Connecting to the leaderboard…");
            texture.upload();
        },
        destroy() { root.destroy(); material.destroy(); texture.destroy(); wood.destroy(); brass.destroy(); }
    };
}
