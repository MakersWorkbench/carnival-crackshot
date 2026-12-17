// The Hall of Fame: a lit billboard at the east end of the midway showing every game's top
// three players and the overall board. The face is canvas textures, redrawn only when new
// scores arrive; the game panels page eight at a time, sliding left every ten seconds.
// Walk up and press E for the full tables.
import { ADDRESS_CLAMP_TO_EDGE, Color, Texture, StandardMaterial } from "playcanvas";
import { boardPanels } from "./scorecard.js";
import { liveCanvas } from "./memory-trim.js";

// The east arch's fence is at x 40.7; the board sits behind it, facing the avenue.
export const hallFenceX = 40.7, hallX = 43.024, hallZ = 10.75, hallW = 6.4;
const hallH = 4.4, hallY = 1.05 + hallH / 2;
const W = 2048, H = Math.round(W * hallH / hallW);

function fit(ctx, text, width) {
    if (ctx.measureText(text).width <= width) return text;
    while (text.length > 1 && ctx.measureText(text + "…").width > width) text = text.slice(0, -1);
    return text + "…";
}

// Eight game panels fit on the face (four across, two down); with more games they page
// as a slideshow, the next eight sliding in from the right every ten seconds.
const PER_PAGE = 8, HOLD = 10, SLIDE = .8;
const gold = "#f3c25a", cream = "#ffe7b8";
const left = 60, gap = 28, bannerY = 246, bannerH = 176, top = bannerY + bannerH + gap;
const cw = (W - left * 2 - gap * 3) / 4, ch = (H - top - 60 - gap) / 2;

function panel(ctx, x, y, w, h, name) {
    ctx.fillStyle = "#1c0907"; ctx.strokeStyle = "#b8893e"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill(); ctx.stroke();
    // Long game names step the title down from 50px until they fit; only past 30px do they trim.
    const title = name.toUpperCase();
    const font = size => (ctx.font = "900 " + size + "px Rockwell, Georgia, serif");
    for (let size = 50; size > 30 && (font(size), ctx.measureText(title).width > w - 52); size--) font(size - 1);
    ctx.textAlign = "left"; ctx.fillStyle = gold;
    ctx.fillText(fit(ctx, title, w - 52), x + 28, y + 66);
}
function row(ctx, r, handle, text, x, w, by) {
    ctx.font = "700 44px Georgia, serif"; ctx.fillStyle = r === 0 ? gold : cream;
    ctx.textAlign = "right"; ctx.fillText(text, x + w, by);
    const rank = (r + 1) + "  ", room = w - ctx.measureText(text).width - ctx.measureText(rank).width - 24;
    ctx.textAlign = "left"; ctx.fillText(rank + fit(ctx, handle, room), x, by);
}
function note(ctx, text, x, by) { ctx.textAlign = "left"; ctx.fillStyle = "#a98a63"; ctx.font = "italic 31px Georgia, serif"; ctx.fillText(text, x, by); }
const emptyNote = board => board ? "No scores yet. Be the first!" : "Waiting for scores…";

// Everything that stays put: background, bulbs, title, status line and the overall banner.
function paintBase(ctx, board, status) {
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
    // Overall points: a full-width banner with the top three side by side.
    const overall = (board?.overall || []).slice(0, 3), inner = W - left * 2 - 56;
    if (import.meta.env.VITE_RELEASE_PREVIEW === "1") {   // preview: no lifetime-points board, just a caption over the per-game tops
        panel(ctx, left, bannerY, W - left * 2, bannerH, "Midway leaders");
        note(ctx, board ? "The three best scores in every game on the midway" : emptyNote(board), left + 28, bannerY + 138);
        return;
    }
    panel(ctx, left, bannerY, W - left * 2, bannerH, "Overall points");
    if (!overall.length) note(ctx, emptyNote(board), left + 28, bannerY + 138);
    const third = (inner - 2 * 70) / 3;
    overall.forEach((p, r) => row(ctx, r, p.handle, p.points.toLocaleString("en-US"), left + 28 + r * (third + 70), third, bannerY + 140));
}
// One page of up to eight game panels on a transparent canvas the size of the face.
function paintPage(ctx, games, board) {
    ctx.clearRect(0, 0, W, H);
    ctx.textBaseline = "alphabetic";
    games.forEach((game, i) => {
        const x = left + (i % 4) * (cw + gap), y = top + Math.floor(i / 4) * (ch + gap);
        panel(ctx, x, y, cw, ch, game.name);
        if (!game.top.length) { note(ctx, emptyNote(board), x + 28, y + 150); return; }
        game.top.forEach((p, r) => row(ctx, r, p.handle, p.text, x + 28, cw - 56, y + 146 + r * 76));
    });
}
function bulb(ctx, x, y) {
    ctx.fillStyle = "#c9782a"; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff0b8"; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
}

// The face texture is the still part (base) and is uploaded only when scores change. Each page
// is its own texture, cut to the slide window with the background baked in, and two quads in
// front of the face show the pages. A slide only moves those quads and their texture crop, so
// no texture is uploaded while it plays (re-uploading the 2048px face every frame of the slide
// cost ~60 ms a frame, a visible hitch every ten seconds anywhere on the midway).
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
    const sized = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
    // The panels slide inside this window, clear of the bulbs at the edges.
    const clipX = 40, clipY = top - 8, clipW = W - 80, clipH = H - 44 - clipY;
    // The status line ("… · page 2 of 3") sits in this strip, one small texture per page.
    const stripX = 40, stripY = 174, stripW = W - 80, stripH = 60;
    const texture = new Texture(app.graphicsDevice, { name: "Hall of Fame", mipmaps: true, srgb: true });
    texture.setSource(liveCanvas(canvas));
    const faceMaterial = lit(texture);
    // A plane faces +Y; stood up (X 90) it reads from +Z, and turned a quarter about Y it faces -X, toward the avenue.
    const face = solid(root, "Hall of Fame face", "plane", faceMaterial, [-.065, hallY, 0], [hallW, 1, hallH]);
    face.setLocalEulerAngles(90, -90, 0);
    face.render.castShadows = false;
    // Overlays are children of the face, so their units are fractions of it: canvas x maps to
    // local x - .5 and canvas y to local z - .5. They sit 1 cm proud of the face.
    function overlay(name, material, x, y, w, h) {
        const e = solid(face, name, "plane", material, [(x + w / 2) / W - .5, .045, (y + h / 2) / H - .5], [w / W, 1, h / H]);
        e.render.castShadows = false;
        return e;
    }
    // Every overlay keeps a non-identity UV transform (the offset nudge is far below a texel),
    // so a crop of exactly the whole page never switches the material to another shader.
    const NUDGE = 1e-6;
    const crop = (material, u, w) => {
        for (const map of ["diffuse", "emissive"]) {
            material[map + "MapTiling"].set(w, 1);
            material[map + "MapOffset"].set(u, NUDGE);
        }
        material.update();
    };
    const pageMats = [lit(null), lit(null)];
    const quads = pageMats.map((m, i) => overlay("Hall of Fame page " + (i ? "next" : "current"), m, clipX, clipY, clipW, clipH));
    const stripMat = lit(null);
    for (const m of [...pageMats, stripMat]) crop(m, 0, 1);
    const strip = overlay("Hall of Fame status", stripMat, stripX, stripY, stripW, stripH);
    const light = group(root, "Hall of Fame footlight");
    light.setLocalPosition(-2.2, 5.6, 0);
    light.addComponent("light", { type: "omni", color: new Color(1, .85, .65), range: 9, intensity: 1.2 });

    let pages = [], strips = [], page = 0, clock = 0, board = null, drawn = "", status = "Connecting to the leaderboard…";
    const scratch = sized(W, H), sctx = scratch.getContext("2d");
    function canvasTexture(name, c) {
        const t = new Texture(app.graphicsDevice, { name, mipmaps: true, srgb: true, addressU: ADDRESS_CLAMP_TO_EDGE, addressV: ADDRESS_CLAMP_TO_EDGE });
        t.setSource(liveCanvas(c));
        return t;
    }
    function build() {
        const games = boardPanels(board), count = Math.max(1, Math.ceil(games.length / PER_PAGE));
        // Scores refresh while you stand at the board; skip the uploads when nothing changed.
        const key = JSON.stringify([games, board?.overall?.slice(0, 3), status]);
        if (key === drawn) return;
        drawn = key;
        while (pages.length < count) {
            const n = pages.length, pc = sized(clipW, clipH), sc = sized(stripW, stripH);
            pages.push({ canvas: pc, tex: canvasTexture("Hall of Fame page " + (n + 1), pc) });
            strips.push({ canvas: sc, tex: canvasTexture("Hall of Fame status " + (n + 1), sc) });
        }
        for (const p of pages.splice(count)) p.tex.destroy();
        for (const s of strips.splice(count)) s.tex.destroy();
        page %= count;
        // The face: everything that stays put, with the plain status line under the strip.
        paintBase(ctx, board, status);
        texture.upload();
        pages.forEach((p, i) => {
            const c = p.canvas.getContext("2d");
            c.clearRect(0, 0, clipW, clipH);
            c.drawImage(canvas, clipX, clipY, clipW, clipH, 0, 0, clipW, clipH);
            sctx.clearRect(0, 0, W, H);
            paintPage(sctx, games.slice(i * PER_PAGE, (i + 1) * PER_PAGE), board);
            c.drawImage(scratch, clipX, clipY, clipW, clipH, 0, 0, clipW, clipH);
            p.tex.upload();
        });
        strips.forEach((s, i) => {
            paintBase(sctx, board, count > 1 ? status + "  ·  page " + (i + 1) + " of " + count : status);
            const c = s.canvas.getContext("2d");
            c.clearRect(0, 0, stripW, stripH);
            c.drawImage(scratch, stripX, stripY, stripW, stripH, 0, 0, stripW, stripH);
            s.tex.upload();
        });
        show(0);
    }
    function setMap(material, tex) {
        if (material.diffuseMap === tex) return;
        material.diffuseMap = material.emissiveMap = tex;
        material.update();
    }
    // t runs 0..1 across a slide: the current page leaves to the left as the next comes in from the right.
    function show(t) {
        const next = (page + 1) % pages.length;
        setMap(pageMats[0], pages[page].tex);
        setMap(stripMat, strips[page].tex);
        setMap(pageMats[1], pages[next].tex);
        const w = clipW * (1 - t);
        quads[0].setLocalPosition((clipX + w / 2) / W - .5, .045, (clipY + clipH / 2) / H - .5);
        quads[0].setLocalScale(Math.max(w, 1e-3) / W, 1, clipH / H);
        crop(pageMats[0], t, 1 - t);
        quads[1].enabled = t > 0;
        if (t > 0) {
            const x = clipX + w, wn = clipW * t;
            quads[1].setLocalPosition((x + wn / 2) / W - .5, .045, (clipY + clipH / 2) / H - .5);
            quads[1].setLocalScale(wn / W, 1, clipH / H);
            crop(pageMats[1], 0, t);
        }
    }
    build();
    const ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    function tick(dt) {
        if (pages.length < 2) { clock = 0; return; }
        clock += Math.min(dt, .1);
        if (clock < HOLD) return;
        const t = (clock - HOLD) / SLIDE;
        if (t >= 1) { clock = 0; page = (page + 1) % pages.length; show(0); }
        else show(ease(t));
    }
    app.on("update", tick);
    return {
        /** board: server tables or null; online: false shows the offline note. */
        update(next, online) {
            board = next;
            status = board ? "Every handle on the midway" : online === false ? "Leaderboard offline · play on, scores are saved here" : "Connecting to the leaderboard…";
            // A slide in progress restarts from the hold on the new pages.
            clock = Math.min(clock, HOLD - .01);
            build();
        },
        destroy() {
            app.off("update", tick); root.destroy(); wood.destroy(); brass.destroy();
            for (const m of [faceMaterial, stripMat, ...pageMats]) m.destroy();
            texture.destroy();
            for (const p of [...pages, ...strips]) p.tex.destroy();
        }
    };
}
// The face's look: the canvas lights itself (emissive) and also takes the footlight.
function lit(texture) {
    const material = new StandardMaterial();
    material.diffuseMap = material.emissiveMap = texture;
    material.emissive.set(.9, .9, .9);
    material.update();
    return material;
}
