// Prize Counter: the ticket redemption booth at the west end of Midway 2's walk, behind the end fence and between
// Dine & Dash and Axe Marks The Spot. Walk up, browse the shelves and trade tickets for the counter prizes
// (prizes.mjs COUNTER): the same trade, the same wallet and the same rules as the Prize Locker's Prizes tab.
//
// The booth shell is models/prize-booth.glb (Assets/Booth/Prize Counter/build.py). The 38 prizes are
// models/counter-prizes.glb (Assets/Booth/Prize Counter/prizes.py): one node "Prize <id>" each, real size, base at
// y 0, facing +z. This file stands one of each on the shelves, crates and the glass case's plinths (the "heroes"),
// stocks the shelves deep, the stock cabinet, the plush risers, the case's back step and the side pegboards, prints the
// price tags and the bulb-ringed ticket-price signs, runs the marquee's chase lamps, dresses the booth (midway-dress.js
// BOOTHS.prizes: hanging plush, bunting, posters, lamps) and runs the trade view and its HUD.
//
// Draw calls: stock and heroes are merged by material (static-batch.js) into two sets. While the trade view is open
// the hero set is swapped for the single heroes, so the chosen prize can lift off its shelf and turn.
//
// Booth frame: x across (+x on the visitor's right), y up, +z out to the walk; the counter front is z 0.
// World: the root stands at PRIZE_SITE turned 90°, so the front looks east down the walk and local +x is world -z.
import { Asset, Color, Entity, Quat, StandardMaterial, Texture, Vec3, ADDRESS_CLAMP_TO_EDGE } from "playcanvas";
import boothUrl from "./models/prize-booth.glb?url";
import prizesUrl from "./models/counter-prizes.glb?url";
import { Kit, mulberry } from "./darts-pub.js";
import { BOOTHS as DRESS, dressBooth } from "./midway-dress.js";
import { COUNTER, COUNTER_BY_ID, cannotBuy } from "./prizes.mjs";
import { artUrl } from "./prize-art.mjs";
import { batchStatic } from "./static-batch.js";
import { instanceRenders } from "./instance-draw.js";

export const PRIZE_SITE = Object.freeze({ x: -45.5, z: 49.8, yaw: 90 });
// Keep in step with build.py.
const SHELF_Y = [1.35, 1.95, 2.55, 3.15, 3.8], STOCK_Y = [.16, .74], SHELF_BACK = -4.38, SHELF_FRONT = -3.94, SHELF_X = 4.45;
const SHOW_X = 5.4, CASE_Y = .34, CASE_Z = -.54, CASE_TOP = 1.14, CASE_STEP = [-.99, .56], PLINTH = 1.08;
const RISER_X = [1.9, 4.1], RISER = [[-1.8, .42], [-2.5, .72]];
const CRATE_X = 5, CRATE_Z = -3.55, CRATE_TOP = .67, PEG_X = 6.0;
const ROOM = .5;    // clear height over every shelf
// Bottom to top: the glass case (the top prizes, one on each gilt plinth), the two jumbo crates, then the five
// shelves. Cheapest on the visitor's left.
const CASE_IDS = ["walkie_talkies", "game_cartridge", "boombox", "skateboard", "tabletop_pinball", "leather_jacket", "extra_bbs", "arcade_cabinet", "top_hat", "bb_gun"];
const ROWS = [
    CASE_IDS,
    ["jumbo_panda", "jumbo_bear"],
    ...[[0, 6], [6, 11], [11, 16], [16, 21], [21, 26]].map(([a, b]) => COUNTER.slice(a, b).map(p => p.id))
];
const CASE = 0, CRATES = 1, kindOf = row => row === CASE ? "case" : row === CRATES ? "crate" : "shelf";
// Stock: the step at the back of the glass case, the cabinet under the shelves, the side pegboards, the risers.
const CASE_STOCK = ["kaleidoscope", "joy_buzzer", "mixtape", "snow_globe", "lava_lamp", "transistor_radio", "bobblehead", "fortune_ball", "puzzle_cube", "mood_ring", "glow_yoyo", "pet_rock"];
const CABINET_STOCK = ["lunchbox", "transistor_radio", "snow_globe", "coonskin_cap", "rubber_chicken", "mixtape", "puzzle_cube", "pet_rock", "whoopee_cushion", "bobblehead", "lava_lamp", "candy_apple", "stretch_doll", "kazoo"];
const PEG_STOCK = ["rubber_chicken", "sticky_hand", "foam_finger", "paddle_ball", "slap_bracelet", "coonskin_cap", "kazoo", "finger_trap", "whoopee_cushion", "candy_necklace", "wax_lips", "glow_yoyo"];
const RISER_FRONT = ["jumbo_panda", "lunchbox", "jumbo_bear", "coonskin_cap", "jumbo_panda", "stretch_doll"];
const n = v => Number(v).toLocaleString("en-US");

export function mountPrizeCounter(app, world, group, solid, finish, audio, fetchModel, getScores = () => null) {
    const device = app.graphicsDevice, rng = mulberry(38);
    const owned = { materials: [], textures: [], meshes: [] };
    const scores = () => { try { return getScores() || null; } catch { return null; } };
    const wallet = () => scores()?.account?.wallet || null;

    const root = group(world, "Prize Counter");
    root.setLocalPosition(PRIZE_SITE.x, 0, PRIZE_SITE.z);
    root.setLocalEulerAngles(0, PRIZE_SITE.yaw, 0);
    const stock = new Entity("Prize Counter stock"), heroes = new Entity("Prize Counter heroes");
    root.addChild(stock); root.addChild(heroes);
    const dress = dressBooth(app, root, DRESS.prizes, fetchModel);

    // ---- Price tags: one canvas, one mesh -------------------------------------------------------------------
    const TAG_W = 256, TAG_H = 96, TAG_COLS = 4, slots = [];
    const tagCanvas = document.createElement("canvas");
    tagCanvas.width = TAG_W * TAG_COLS; tagCanvas.height = TAG_H * Math.ceil(COUNTER.length / TAG_COLS);
    const tagTex = new Texture(device, { name: "Prize Counter tags", srgb: true, anisotropy: 8, addressU: ADDRESS_CLAMP_TO_EDGE, addressV: ADDRESS_CLAMP_TO_EDGE });
    owned.textures.push(tagTex);
    function drawTags() {
        const g = tagCanvas.getContext("2d");
        COUNTER.forEach((p, i) => {
            const x = (i % TAG_COLS) * TAG_W, y = Math.floor(i / TAG_COLS) * TAG_H, rare = p.price >= 1000;
            g.fillStyle = rare ? "#14203d" : "#f6ecd2"; g.fillRect(x, y, TAG_W, TAG_H);
            g.strokeStyle = rare ? "#ffd760" : "#c8202a"; g.lineWidth = 8; g.strokeRect(x + 6, y + 6, TAG_W - 12, TAG_H - 12);
            g.fillStyle = rare ? "#ffd760" : "#7d1420"; g.textAlign = "center"; g.textBaseline = "middle";
            g.font = "400 56px Sancreek, Georgia, serif"; g.fillText(n(p.price), x + TAG_W / 2 - 22, y + TAG_H / 2 + 2, TAG_W - 80);
            g.font = "bold 20px Georgia"; g.save(); g.translate(x + TAG_W - 34, y + TAG_H / 2); g.rotate(-Math.PI / 2); g.fillText("TIX", 0, 0); g.restore();
        });
        tagTex.setSource(tagCanvas);
    }
    drawTags();
    document.fonts?.load?.("400 56px Sancreek").then(drawTags, () => {});
    const tagMat = new StandardMaterial();
    tagMat.name = "Prize Counter tag"; tagMat.diffuseMap = tagTex; tagMat.emissiveMap = tagTex; tagMat.emissive.set(1, 1, 1); tagMat.emissiveIntensity = .35; tagMat.gloss = .3;
    tagMat.update(); owned.materials.push(tagMat);
    const brass = new StandardMaterial();
    brass.name = "Prize Counter peg"; brass.diffuse.fromString("#b8913e"); brass.useMetalness = true; brass.metalness = .9; brass.gloss = .7;
    brass.update(); owned.materials.push(brass);

    // ---- Ticket-price signs: one canvas, lettered from the prize list, framed in gilt and ringed with bulbs ---------
    const byPrice = [...COUNTER].sort((a, b) => a.price - b.price), caseIds = new Set(CASE_IDS);
    const casePrices = COUNTER.filter(p => caseIds.has(p.id)).map(p => p.price), grand = byPrice[byPrice.length - 1];
    const SIGN_W = 1024, SIGN_H = 1024;
    // [canvas cell x, y, w, h], colours, lines (big, small, small)
    const SIGNS = [
        { cell: [0, 0, 508, 475], field: "#c8202a", ink: "#fff3d0", trim: "#ffd760", lines: ["PRIZES", "FROM " + n(byPrice[0].price), "TICKETS"] },
        { cell: [516, 0, 508, 475], field: "#14203d", ink: "#ffd760", trim: "#ffd760", lines: ["RARE PRIZES", n(Math.min(...casePrices)) + " TO " + n(Math.max(...casePrices)), "TICKETS"] },
        { cell: [0, 480, 512, 280], field: "#2a3f72", ink: "#ffd760", trim: "#f3e3c3", lines: ["JUMBO PANDA", n(COUNTER_BY_ID.jumbo_panda?.price ?? 0) + " TICKETS"] },
        { cell: [512, 480, 512, 280], field: "#c8202a", ink: "#fff3d0", trim: "#ffd760", lines: ["JUMBO BEAR", n(COUNTER_BY_ID.jumbo_bear?.price ?? 0) + " TICKETS"] },
        { cell: [0, 770, 512, 240], field: "#f3e3c3", ink: "#7d1420", trim: "#c8202a", lines: ["GRAND PRIZE", grand.name, n(grand.price) + " TICKETS"] },
        { cell: [512, 770, 512, 240], field: "#f3e3c3", ink: "#7d1420", trim: "#c8202a", lines: ["START HERE", byPrice[0].name, n(byPrice[0].price) + " TICKETS"] }
    ];
    const signCanvas = document.createElement("canvas");
    signCanvas.width = SIGN_W; signCanvas.height = SIGN_H;
    const signTex = new Texture(device, { name: "Prize Counter signs", srgb: true, anisotropy: 8, addressU: ADDRESS_CLAMP_TO_EDGE, addressV: ADDRESS_CLAMP_TO_EDGE });
    owned.textures.push(signTex);
    function drawSigns() {
        const g = signCanvas.getContext("2d");
        for (const { cell: [x, y, w, h], field, ink, trim, lines } of SIGNS) {
            g.fillStyle = field; g.fillRect(x, y, w, h);
            g.strokeStyle = trim; g.lineWidth = 10; g.strokeRect(x + 12, y + 12, w - 24, h - 24);
            g.lineWidth = 3; g.strokeRect(x + 26, y + 26, w - 52, h - 52);
            // Corner stars.
            g.fillStyle = trim;
            for (const [sx, sy] of [[x + 50, y + 50], [x + w - 50, y + 50], [x + 50, y + h - 50], [x + w - 50, y + h - 50]]) {
                g.beginPath();
                for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 7 : 16; g.lineTo(sx + r * Math.cos(a), sy + r * Math.sin(a)); }
                g.fill();
            }
            g.textAlign = "center"; g.textBaseline = "middle";
            const big = lines.length > 2 ? h * .28 : h * .36, rows = lines.length > 2 ? [.3, .56, .78] : [.4, .73];
            lines.forEach((t, i) => {
                g.font = (i ? "700 " + Math.round(big * (lines.length > 2 && i === 1 ? .58 : .5)) + "px Georgia, serif" : "400 " + Math.round(big) + "px Sancreek, Georgia, serif");
                g.fillStyle = i ? trim === "#c8202a" ? "#7d1420" : trim : ink;
                if (!i) { g.fillStyle = "rgba(0,0,0,.35)"; g.fillText(t, x + w / 2 + 3, y + h * rows[i] + 4, w - 120); g.fillStyle = ink; }
                g.fillText(t, x + w / 2, y + h * rows[i], w - 120);
            });
        }
        signTex.setSource(signCanvas);
    }
    drawSigns();
    document.fonts?.load?.("400 56px Sancreek").then(drawSigns, () => {});
    const signMat = new StandardMaterial();
    signMat.name = "Prize Counter sign"; signMat.diffuseMap = signTex; signMat.emissiveMap = signTex; signMat.emissive.set(1, 1, 1); signMat.emissiveIntensity = .3; signMat.gloss = .35;
    signMat.update(); owned.materials.push(signMat);
    const paint = (name, hex, glow = 0) => {
        const m = new StandardMaterial(); m.name = "Prize Counter " + name; m.diffuse.fromString(hex); m.gloss = .45;
        if (glow) { m.emissive.fromString(hex); m.emissiveIntensity = glow; }
        m.update(); owned.materials.push(m); return m;
    };
    const signBack = paint("sign back", "#2a1a12"), gilt = paint("sign gilt", "#d8aa3c"), bulbMat = paint("sign bulbs", "#ffdf98", 3.2);
    gilt.useMetalness = true; gilt.metalness = .85; gilt.update();
    const cellUv = ([x, y, w, h]) => [[x / SIGN_W, (y + h) / SIGN_H], [(x + w) / SIGN_W, (y + h) / SIGN_H], [(x + w) / SIGN_W, y / SIGN_H], [x / SIGN_W, y / SIGN_H]];
    // A board facing the walk, centred at (cx, cy, z), leaning back by tilt degrees; bulbs every ~.16 round its frame.
    function board(kit, sign, cx, cy, z, w, h, { tilt = 0, bulbs = true } = {}) {
        const t = tilt * Math.PI / 180, at = (dx, dy, dz = 0) => [cx + dx, cy + dy * Math.cos(t), z + dz - dy * Math.sin(t)];
        kit.add(signBack, "box", at(0, 0, -.03), [w + .1, h + .1, .04], [-tilt, 0, 0]);
        kit.quad(signMat, [at(-w / 2, -h / 2, -.005), at(w / 2, -h / 2, -.005), at(w / 2, h / 2, -.005), at(-w / 2, h / 2, -.005)], cellUv(sign.cell));
        for (const sy of [-1, 1]) kit.add(gilt, "box", at(0, sy * (h / 2 + .03), 0), [w + .12, .05, .03], [-tilt, 0, 0]);
        for (const sx of [-1, 1]) kit.add(gilt, "box", at(sx * (w / 2 + .03), 0, 0), [.05, h + .1, .03], [-tilt, 0, 0]);
        if (bulbs) {
            const nx = Math.round(w / .16), ny = Math.round(h / .16);
            for (let i = 0; i <= nx; i++) for (const sy of [-1, 1]) kit.add(bulbMat, "ball", at(-w / 2 - .03 + i * (w + .06) / nx, sy * (h / 2 + .03), .03), [.042, .042, .042]);
            for (let i = 1; i < ny; i++) for (const sx of [-1, 1]) kit.add(bulbMat, "ball", at(sx * (w / 2 + .03), -h / 2 - .03 + i * (h + .06) / ny, .03), [.042, .042, .042]);
        }
    }
    function signs(kit) {
        // Two bulb-rimmed A-frames on the walk, just outside the ends of the case (Dine & Dash's board stands at x 6..6.9).
        for (const [sign, x] of [[SIGNS[0], -5.45], [SIGNS[1], 5.45]]) {
            const w = .95, h = w * sign.cell[3] / sign.cell[2], t = 12 * Math.PI / 180, leg = .3, z = .8;
            const cy = (h / 2 + leg) * Math.cos(t), top = h / 2 + .055, full = top + leg + h / 2;
            board(kit, sign, x, cy, z, w, h, { tilt: 12 });
            for (const sx of [-1, 1]) kit.add(signBack, "box", [x + sx * (w / 2 + .03), cy - (h / 2 + leg / 2) * Math.cos(t), z + (h / 2 + leg / 2) * Math.sin(t)], [.05, leg, .05], [-12, 0, 0]);
            // The back leaf, hinged at the top and splayed the other way.
            const hx = cy + top * Math.cos(t), hz = z - top * Math.sin(t);
            kit.add(signBack, "box", [x, hx - full / 2 * Math.cos(t), hz - full / 2 * Math.sin(t)], [w + .1, full, .03], [12, 0, 0]);
            kit.add(gilt, "cylinder", [x, hx + .01, hz], [.03, w + .14, .03], [0, 0, 90]);
        }
        board(kit, SIGNS[2], -5.24, 2.55, -4.36, 1.05, .57);
        board(kit, SIGNS[3], 5.24, 2.55, -4.36, 1.05, .57);
        // Two easel cards standing on the glass, either end of the case.
        for (const [sign, x] of [[SIGNS[4], 4.35], [SIGNS[5], -4.35]]) {
            const w = .62, h = w * sign.cell[3] / sign.cell[2];
            board(kit, sign, x, CASE_TOP + .05 + h / 2, -.55, w, h, { tilt: 12, bulbs: false });
            kit.add(signBack, "box", [x, CASE_TOP + .012, -.5], [w * .9, .024, .16]);
            kit.add(signBack, "box", [x, CASE_TOP + .05 + h * .4, -.55 - h * .5], [.03, h * .8, .03], [20, 0, 0]);
        }
    }
    // The marquee's six chase-lamp materials, run round the plaque in tick().
    const chase = [], steady = matchMedia("(prefers-reduced-motion: reduce)");
    let chaseTime = 0;

    // ---- Load the shell and the prizes ------------------------------------------------------------------------
    function container(name, url, filename) {
        const asset = new Asset(name, "container", { url, filename });
        const ready = fetchModel(url).then(blob => new Promise((resolve, reject) => {
            asset.file = { url: blob, filename };
            asset.once("error", reject);
            asset.once("load", () => resolve(asset.resource));
            app.assets.add(asset);
            app.assets.load(asset);
        }));
        return { asset, ready };
    }
    const shellAsset = container("Prize booth shell", boothUrl, "prize-booth.glb");
    const prizeAsset = container("Counter prizes", prizesUrl, "counter-prizes.glb");
    let heroSet = [], heroParts = [], live = false;
    const toyModels = {};
    const loaded = Promise.all([shellAsset.ready, prizeAsset.ready]).then(([shell, prizes]) => {
        if (!root.parent) return;
        const model = shell.instantiateRenderEntity();
        root.addChild(model);
        for (const r of model.findComponents("render")) r.receiveShadows = true;
        batchStatic(app, "Prize booth shell", [model]);

        // Each prize's own bounds, taken once from a template that never enters the scene.
        const tpl = prizes.instantiateRenderEntity(), info = {};
        for (const p of COUNTER) {
            const node = tpl.findByName("Prize " + p.id);
            if (!node) { console.warn("Prize Counter: no model for", p.id); continue; }
            // The nodes carry only a translation, so the meshes' own bounds are the prize's bounds about its base.
            const lo = new Vec3(Infinity, Infinity, Infinity), hi = new Vec3(-Infinity, -Infinity, -Infinity);
            for (const r of node.findComponents("render")) for (const mi of r.meshInstances) {
                lo.min(mi.mesh.aabb.getMin()); hi.max(mi.mesh.aabb.getMax());
            }
            info[p.id] = { node, lo, w: hi.x - lo.x, h: hi.y - lo.y, d: hi.z - lo.z, cx: (lo.x + hi.x) / 2, cz: (lo.z + hi.z) / 2 };
        }
        // One placed copy: a holder at the spot (base centre), turned and scaled, the model centred under it.
        function place(parent, id, pos, yaw, s) {
            const b = info[id];
            if (!b) return null;
            const holder = new Entity("Prize " + id);
            holder.setLocalPosition(...pos); holder.setLocalEulerAngles(0, yaw, 0); holder.setLocalScale(s, s, s);
            const e = b.node.clone();
            e.setLocalPosition(-b.cx, -b.lo.y, -b.cz); e.setLocalEulerAngles(0, 0, 0); e.setLocalScale(1, 1, 1);
            for (const r of e.findComponents("render")) { r.castShadows = false; r.receiveShadows = true; }
            holder.addChild(e); parent.addChild(holder);
            return holder;
        }
        // How big each prize stands: real size, but the small ones on the shelves are brought up to read from the walk,
        // and nothing outgrows its plinth, crate or shelf.
        function fit(b, kind, span) {
            const big = Math.max(b.w, b.h, b.d);
            if (kind === "case") return Math.min(Math.min(1.8, Math.max(1, .36 / big)), .62 / b.w, .64 / b.h, .5 / b.d);
            if (kind === "crate") return Math.min(1, 1.4 / b.h, .84 / b.d);
            return Math.min(Math.max(1, .3 / big), span * .8 / b.w, ROOM / b.h, .4 / b.d);
        }
        const tagUv = k => {
            const u0 = (k % TAG_COLS) / TAG_COLS, v1 = Math.floor(k / TAG_COLS) * TAG_H / tagCanvas.height;
            return [[u0, v1 + TAG_H / tagCanvas.height], [u0 + 1 / TAG_COLS, v1 + TAG_H / tagCanvas.height], [u0 + 1 / TAG_COLS, v1], [u0, v1]];
        };
        const pegs = new Kit(), tagQuads = [];

        // Heroes: one of each prize, priced. The small ones on the shelves are stocked deep around their hero.
        ROWS.forEach((ids, row) => {
            const kind = kindOf(row), span = kind === "shelf" ? 2 * SHELF_X / ids.length : kind === "case" ? PLINTH : 1;
            ids.forEach((id, i) => {
                const b = info[id], p = COUNTER_BY_ID[id];
                if (!b) return;
                const s = fit(b, kind, span), d = b.d * s;
                let x, y, z;
                if (kind === "case") { x = -SHOW_X + PLINTH * (i + .5); y = CASE_Y; z = CASE_Z; }
                else if (kind === "crate") { x = (i ? 1 : -1) * CRATE_X; y = CRATE_TOP; z = CRATE_Z + .05; }
                else { x = -SHELF_X + span * (i + .5); y = SHELF_Y[row - 2]; z = Math.max(SHELF_BACK + d / 2 + .01, SHELF_FRONT - .025 - d / 2); }
                const holder = place(heroes, id, [x, y, z], 0, s);
                const slot = { id, p, row, kind, i, x, y, z, s, h: b.h * s, holder, home: new Vec3(x, y, z), lift: 0 };
                slots.push(slot);
                // The price tag: on the shelf's cream strip, on the crate's front, or on a brass easel before the plinth.
                const uv = tagUv(COUNTER.indexOf(p));
                if (kind === "case") {
                    const tw = .22, th = tw * TAG_H / TAG_W;
                    tagQuads.push([[[x - tw / 2, .295, -.115], [x + tw / 2, .295, -.115], [x + tw / 2, .295 + th, -.14], [x - tw / 2, .295 + th, -.14]], uv]);
                    pegs.add(brass, "box", [x, .29, -.13], [tw + .02, .012, .05]);
                    pegs.add(brass, "box", [x, .295 + th / 2, -.147], [.012, th, .008], [-17, 0, 0]);
                } else {
                    const tw = kind === "shelf" ? .15 : .26, th = tw * TAG_H / TAG_W;
                    const ty = kind === "shelf" ? y - .04 : .3, tz = kind === "shelf" ? SHELF_FRONT + .033 : CRATE_Z + .425;
                    tagQuads.push([[[x - tw / 2, ty - th / 2, tz], [x + tw / 2, ty - th / 2, tz], [x + tw / 2, ty + th / 2, tz], [x - tw / 2, ty + th / 2, tz]], uv]);
                }
                if (kind !== "shelf") return;
                // Deep stock: a front rank either side of the hero, then full ranks behind it to the back of the shelf.
                const w = b.w * s, gap = Math.max(w * 1.08, .07), per = Math.max(1, Math.min(9, Math.floor(span * .94 / gap)));
                for (let j = 1; j <= (per - 1) >> 1; j++) for (const side of [-1, 1])
                    place(stock, id, [x + side * j * gap, y, z], (rng() - .5) * 22, s);
                const depth = d + .03, ranks = Math.min(2, Math.floor((z - d / 2 - SHELF_BACK) / depth));
                for (let r = 1; r <= ranks; r++) {
                    const off = r % 2 ? .5 : 0, m = per - (off ? 1 : 0);
                    for (let j = 0; j < m; j++) place(stock, id, [x + (j - (m - 1) / 2) * gap, y, z - r * depth], (rng() - .5) * 30, s);
                }
            });
        });

        // The step at the back of the glass case: a long run of the middling prizes, small and close together.
        for (let x = -SHOW_X + .16, c = 0; x < SHOW_X - .12; c++) {
            const id = CASE_STOCK[c % CASE_STOCK.length], b = info[id];
            if (!b) { x += .2; continue; }
            const s = Math.min(.16 / Math.max(b.w, b.d), .2 / b.h, 2.4);
            place(stock, id, [x + b.w * s / 2, CASE_STEP[1], CASE_STEP[0] + (c % 2) * .05], (rng() - .5) * 40, s);
            x += b.w * s + .06;
        }
        // The stock cabinet under the shelves: prizes in threes, all the way along both boards.
        STOCK_Y.forEach((y, k) => {
            for (let x = -SHELF_X + .08, c = k * 5; x < SHELF_X - .2; c++) {
                const id = CABINET_STOCK[c % CABINET_STOCK.length], b = info[id];
                if (!b) { x += .2; continue; }
                const s = Math.min(Math.max(1, .26 / Math.max(b.w, b.h)), .42 / b.h, .36 / b.d, .3 / b.w), w = b.w * s;
                for (let j = 0; j < 3 && x + w < SHELF_X - .05; j++, x += w + .02)
                    place(stock, id, [x + w / 2, y, SHELF_FRONT - .04 - b.d * s / 2 - (j % 2) * .06], (rng() - .5) * 26, s);
                x += .1;
            }
        });
        // The plush risers either side of the middle: a front step of plush and boxed prizes, a back step piled with plush.
        for (const side of [-1, 1]) RISER.forEach(([zc, top], k) => {
            const line = k ? ["jumbo_bear", "jumbo_panda", "jumbo_bear", "jumbo_panda", "jumbo_bear"] : RISER_FRONT;
            const pitch = (RISER_X[1] - RISER_X[0]) / line.length;
            line.forEach((id, i) => {
                const b = info[id];
                if (!b) return;
                const plush = id.startsWith("jumbo"), s = plush ? (k ? .47 : .35) * (.92 + rng() * .16) : Math.min(.3 / b.w, .42 / b.h, 1.6);
                const x = side * (RISER_X[0] + pitch * (side > 0 ? i + .5 : line.length - i - .5));
                place(stock, id, [x, top, zc + (plush ? .02 : .12)], -side * 14 + (rng() - .5) * 26, s);
            });
        });

        // The side pegboards: six columns of hung stock on brass pegs, four rows up, facing the middle of the booth.
        let q = 0;
        for (const side of [-1, 1]) for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
            const id = PEG_STOCK[q++ % PEG_STOCK.length], b = info[id];
            if (!b) continue;
            const s = Math.min(.34 / Math.max(b.w, b.h), .44 / b.h, 2.2), y = 1.05 + j * .6, z = -4.08 + i * .52 + (j % 2) * .07;
            const x = side * (PEG_X - .02 - b.d * s / 2);
            place(stock, id, [x, y, z], -side * 90, s);
            pegs.add(brass, "cylinder", [side * (PEG_X - .04), y + b.h * s + .02, z], [.014, .09, .014], [0, 0, 90]);
        }
        for (const [pts, uv] of tagQuads) pegs.quad(tagMat, pts, uv);
        signs(pegs);
        pegs.build(device, stock, "Prize Counter pegs, tags and signs", owned.meshes, false);

        // The marquee's chase lamps run round the plaque, as on the other booths.
        for (const entry of shell.materials ?? []) {
            const m = entry?.resource ?? entry, name = m?.name ?? "";
            if (name.startsWith("Marquee chase lamps ")) chase.push([Number(name.slice(-1)), m]);
            else if (name === "Marquee letter lamps") { m.emissive.set(1, .71, .33); m.emissiveIntensity = 5; m.update(); }
        }

        batchStatic(app, "Prize Counter stock", [...stock.children]);
        // Prizes with a glass or clear part (mixtapes, kaleidoscopes, lava lamps, snow globes) can't merge, so
        // each copy drew every part on its own, over 500 draws. They are repeats of a few models: draw each
        // part of all copies at once. The stock never moves, so the copies are written once, not every frame.
        instanceRenders(app, "Prize Counter stock", stock,
            stock.find(e => e.render?.enabled && e.render.meshInstances.length > 0)).destroy();
        heroSet = heroes.children.slice();
        batchStatic(app, "Prize Counter heroes", heroSet);
        heroParts = heroes.children.filter(e => !heroSet.includes(e));
        // The single heroes stay enabled but unseen: memory-trim frees the meshes of renders that are
        // switched off, and these come back whenever the player trades.
        for (const h of heroSet) for (const r of h.findComponents("render")) {
            r.enabled = true;
            for (const mi of r.meshInstances) mi.visible = false;
        }
        // Loose copies of the two prizes you can use on the midway (midway-toys.js), centred on their bounds,
        // taken before the template goes.
        for (const id of ["skateboard", "bb_gun"]) {
            const b = info[id];
            if (!b) continue;
            const e = b.node.clone();
            e.setLocalPosition(-b.cx, -(b.lo.y + b.h / 2), -b.cz); e.setLocalEulerAngles(0, 0, 0); e.setLocalScale(1, 1, 1);
            for (const r of e.findComponents("render")) { r.castShadows = false; r.receiveShadows = true; }
            toyModels[id] = { entity: e, w: b.w, h: b.h, d: b.d };
        }
        tpl.destroy();
    });
    // While trading the merged heroes give way to the single ones, so the chosen prize can move.
    function showSingles(on) {
        if (live === on || !heroParts.length) return;
        live = on;
        for (const e of heroParts) e.enabled = !on;
        for (const h of heroSet) for (const r of h.findComponents("render")) for (const mi of r.meshInstances) mi.visible = on;
        if (!on) for (const s of slots) { s.lift = 0; s.holder.setLocalPosition(s.home); s.holder.setLocalEulerAngles(0, 0, 0); }
    }

    // ---- HUD ---------------------------------------------------------------------------------------------
    const host = document.createElement("div");
    document.body.append(host);
    const ui = host.attachShadow({ mode: "open" });
    ui.innerHTML = `<style>
        :host{all:initial}
        [hidden]{display:none!important}
        .wrap{position:fixed;inset:0;pointer-events:none;font:600 15px/1.35 system-ui,Segoe UI,sans-serif;color:#fff3d0;z-index:40}
        .panel{position:absolute;left:18px;top:18px;width:280px;background:rgba(14,20,51,.88);border:2px solid #e8b64a;border-radius:10px;padding:12px 16px;box-shadow:0 6px 24px rgba(0,0,0,.45);pointer-events:auto}
        h2{margin:0 0 2px;font:400 26px/1 Sancreek,Georgia,serif;color:#ffd760;letter-spacing:.5px}
        .tag{font-size:11px;letter-spacing:1.5px;color:#f39a9a;margin-bottom:8px}
        .row{display:flex;justify-content:space-between;gap:16px}
        .row b{color:#fff;font-variant-numeric:tabular-nums}
        .card{display:flex;gap:12px;align-items:center;margin:10px 0 6px;padding:8px;background:rgba(255,255,255,.06);border-radius:8px}
        .card img{width:84px;height:84px;object-fit:contain;flex:none}
        .name{font:400 20px/1.1 Sancreek,Georgia,serif;color:#ffd760}
        .price{margin-top:4px;color:#fff}
        .blurb{font-size:12px;font-weight:500;color:#d9d2bb;margin:2px 0 8px;min-height:2.6em}
        .why{font-size:12px;color:#f39a9a;min-height:1.3em}
        .mine{color:#5cf08a}
        .btns{display:flex;gap:6px;margin-top:8px}
        button{font:700 14px system-ui,Segoe UI,sans-serif;border-radius:6px;border:2px solid #e8b64a;background:#1e2a55;color:#ffd760;padding:7px 10px;cursor:pointer}
        button.go{flex:1;background:#c8202a;color:#fff3d0;border-color:#ffd760}
        button.go.confirm{background:#e8b64a;color:#3a0c10}
        button:disabled{opacity:.45;cursor:default}
        .help{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);background:rgba(14,20,51,.82);border-radius:8px;padding:8px 16px;white-space:nowrap;font-size:14px}
        .toast{position:absolute;left:50%;top:16%;transform:translateX(-50%);font:400 44px/1 Sancreek,Georgia,serif;color:#ffd760;text-shadow:0 3px 0 #7a1010,0 0 18px rgba(0,0,0,.6);opacity:0;transition:opacity .25s;white-space:nowrap}
        .toast.show{opacity:1}
    </style>
    <div class="wrap" id="wrap" hidden>
        <div class="panel">
            <h2>Prize Counter</h2>
            <div class="tag">TRADE YOUR TICKETS FOR PRIZES</div>
            <div class="row">Your tickets <b id="bank"></b></div>
            <div class="card"><img id="img" alt=""><div><div class="name" id="name"></div><div class="price" id="price"></div></div></div>
            <div class="blurb" id="blurb"></div>
            <div class="why" id="why"></div>
            <div class="btns"><button id="prev" title="Previous prize">◀</button><button class="go" id="go"></button><button id="next" title="Next prize">▶</button></div>
            <div class="btns"><button id="leave" style="flex:1">Leave the counter</button></div>
        </div>
        <div class="help" id="help">A / D browse  ·  W / S shelf up or down  ·  Click a prize to pick it  ·  Enter to trade  ·  Esc to step away</div>
        <div class="toast" id="toast"></div>
    </div>`;
    const $ = id => ui.getElementById(id);
    const hud = { wrap: $("wrap"), bank: $("bank"), img: $("img"), name: $("name"), price: $("price"), blurb: $("blurb"), why: $("why"),
        go: $("go"), prev: $("prev"), next: $("next"), leave: $("leave"), toast: $("toast") };
    hud.prev.addEventListener("click", () => step(-1));
    hud.next.addEventListener("click", () => step(1));
    hud.go.addEventListener("click", () => trade());
    hud.leave.addEventListener("click", () => leave());
    let toastTimer = 0;
    function toast(text, seconds = 2) { hud.toast.textContent = text; hud.toast.classList.add("show"); toastTimer = seconds; }
    const last = {};
    function setText(el, v) { const s = String(v); if (last[el.id] !== s) { last[el.id] = s; el.textContent = s; } }
    function paintHud() {
        const sl = cur, w = wallet();
        setText(hud.bank, w ? n(w.balance ?? 0) + (busy ? " …" : "") : "…");
        if (!sl) return;
        const p = sl.p, items = w?.items || {}, have = items[p.id] || 0;
        if (last.img !== p.id) { last.img = p.id; hud.img.src = artUrl(p.id); }
        setText(hud.name, p.name);
        setText(hud.price, n(p.price) + " tickets" + (p.price >= 1000 ? " · RARE" : ""));
        setText(hud.blurb, p.blurb || "");
        const why = !scores()?.buy ? "The Prize Counter opens once the scoreboard is up" : !w ? "Fetching your locker…" : cannotBuy(p.id, items, w.balance ?? 0);
        const mine = have > 0 && !p.repeat;
        setText(hud.why, mine ? (p.usable ? "Yours · use it from your Prize Locker" : "Yours · it's in your Prize Locker") : p.repeat && have ? "You have " + have + " · " + (why || "") : why || "");
        hud.why.classList.toggle("mine", mine);
        setText(hud.go, busy ? "Trading…" : mine ? "Owned" : confirm === p.id ? "Trade " + n(p.price) + "? Click again" : "Trade " + n(p.price));
        hud.go.disabled = busy || !!why;
        hud.go.classList.toggle("confirm", confirm === p.id);
    }

    // ---- Browse and trade --------------------------------------------------------------------------------
    let active = false, blend = 0, cur = null, confirm = null, busy = false, mouse = null, spin = 0, standing = false;
    const rowOf = r => slots.filter(s => s.row === r);
    function select(sl) {
        if (!sl || sl === cur) return;
        cur = sl; confirm = null; spin = 0;
        audio.sfx("cardClick", { vel: .35 });
        paintHud();
    }
    function step(dir) {
        if (!cur) return;
        const row = rowOf(cur.row), i = row.indexOf(cur);
        if (row[i + dir]) return select(row[i + dir]);
        for (let r = cur.row + dir; r >= 0 && r < ROWS.length; r += dir) {
            const next = rowOf(r);
            if (next.length) return select(dir > 0 ? next[0] : next[next.length - 1]);
        }
    }
    function climb(dir) {
        if (!cur) return;
        for (let r = cur.row + dir; r >= 0 && r < ROWS.length; r += dir) {
            const next = rowOf(r);
            if (next.length) return select(next.reduce((a, b) => Math.abs(b.x - cur.x) < Math.abs(a.x - cur.x) ? b : a));
        }
    }
    async function trade() {
        if (!active || !cur || busy) return;
        const sb = scores(), w = wallet(), p = cur.p;
        const why = !sb?.buy ? "Scoreboard not ready" : !w ? "Fetching your locker" : cannotBuy(p.id, w.items || {}, w.balance ?? 0);
        if (why) { toast(why.length > 34 ? "Not yet" : why, 1.8); paintHud(); return; }
        if (confirm !== p.id) { confirm = p.id; paintHud(); return; }
        confirm = null; busy = true; paintHud();
        const r = await Promise.resolve(sb.buy(p.id)).catch(() => ({ ok: false, error: "The counter can't reach your locker" }));
        busy = false;
        if (r?.ok) {
            audio.sfx("ticketPrint");
            toast("You got the " + p.name + "!", 2.6);
        } else toast(r?.error || "Trade didn't go through", 2.4);
        scores()?.refreshAccount?.().then(paintHud, () => {});
        paintHud();
    }

    // ---- Per frame ---------------------------------------------------------------------------------------
    const tmp = new Vec3();
    function tick(dt, player) {
        dt = Math.min(dt, .1);
        if (chase.length) {
            chaseTime = (chaseTime + dt) % 1.55;
            for (const [phase, m] of chase) {
                const wave = .5 + .5 * Math.cos(2 * Math.PI * (phase / 6 - chaseTime / 1.55));
                m.emissiveIntensity = steady.matches ? 2.4 : .52 + 4.4 * wave * wave; m.update();
            }
        }
        blend = Math.max(0, Math.min(1, blend + (active ? dt : -dt) / .45));
        showSingles(blend > 0);
        if (live) for (const s of slots) {
            const want = active && s === cur ? 1 : 0;
            s.lift += (want - s.lift) * Math.min(1, dt * 7);
            const k = s.lift;
            tmp.copy(s.home); tmp.y += (s.kind === "case" ? .06 : .035) * k; tmp.z += (s.kind === "shelf" ? .1 : s.kind === "case" ? .08 : .25) * k;
            s.holder.setLocalPosition(tmp);
            if (s === cur && active) { spin += dt * .9; s.holder.setLocalEulerAngles(0, Math.sin(spin) * 38, 0); }
            else if (k < .02) s.holder.setLocalEulerAngles(0, 0, 0);
        }
        if (toastTimer > 0 && (toastTimer -= dt) <= 0) hud.toast.classList.remove("show");
        if (active && (pollIn -= dt) <= 0) { pollIn = .5; paintHud(); }
    }
    let pollIn = 0;

    // ---- Camera ------------------------------------------------------------------------------------------
    const eye = new Vec3(), at = new Vec3(), p0 = new Vec3(), q0 = new Quat(), q1 = new Quat(), lookEye = new Vec3(), lookAt = new Vec3();
    const toWorld = (x, y, z, out) => root.getWorldTransform().transformPoint(tmp.set(x, y, z), out);
    function view(camera) {
        if (blend <= 0 || !cur) return;
        const k = blend * blend * (3 - 2 * blend), kind = cur.kind;
        // The glass case: crouched at the glass, looking down onto the plinth. The shelves and crates: leaning in over
        // the case, a little to the prize's side, raised for the high shelves.
        if (kind === "case") toWorld(cur.x * .9, 1.25, .9, eye);
        else toWorld(Math.max(-4, Math.min(4, cur.x * .8)), kind === "crate" ? 1.7 : Math.min(cur.y + .5, 3.4), -.35, eye);
        // Aim a little left of the prize so it sits clear of the trade panel on the left.
        toWorld(cur.x - (kind === "shelf" ? .34 : kind === "case" ? .3 : .5), cur.y + Math.min(cur.h, .5) * .5, cur.z + .1, at);
        if (blend >= 1) { lookEye.lerp(lookEye, eye, .12); lookAt.lerp(lookAt, at, .12); }
        else { lookEye.copy(eye); lookAt.copy(at); }
        p0.copy(camera.getPosition()); q0.copy(camera.getRotation());
        const fov0 = camera.camera.fov;
        camera.setPosition(lookEye); camera.lookAt(lookAt);
        q1.copy(camera.getRotation());
        p0.lerp(p0, lookEye, k);
        q0.slerp(q0, q1, k);
        camera.setPosition(p0); camera.setRotation(q0);
        camera.camera.fov = fov0 + ((kind === "crate" ? 42 : 34) - fov0) * k;
        // A click picks the prize nearest the cursor on screen.
        if (active && pick && mouse) {
            let best = null, bd = 70 * 70;
            for (const s of slots) {
                const sp = camera.camera.worldToScreen(toWorld(s.home.x, s.home.y + s.h * .5, s.home.z, tmp), new Vec3());
                if (sp.z <= 0) continue;
                const dd = (sp.x - mouse.x) ** 2 + (sp.y - mouse.y) ** 2;
                if (dd < bd) { bd = dd; best = s; }
            }
            if (best) select(best);
            pick = false;
        }
    }
    let pick = false;

    // ---- What booth.js calls -----------------------------------------------------------------------------
    // On the walk just in front of the counter (the walker is held at x ≥ -45, about half a metre off the glass),
    // between Dine & Dash's walk-up and Axe Marks'.
    const near = player => !active && player.x < PRIZE_SITE.x + 3.2 && player.z > 47.15 && player.z < 53.15;
    function enter() {
        if (active) return;
        if (!slots.length) { toast("Stocking the shelves…", 1.2); return; }
        active = true; confirm = null; busy = false;
        if (!cur) cur = slots.find(s => s.row === 2) ?? slots[0];
        if (document.pointerLockElement) document.exitPointerLock?.();
        hud.wrap.hidden = false; paintHud();
        scores()?.refreshAccount?.().then(paintHud, () => {});
        audio.sfx("cardClick", { vel: .5 });
    }
    function leave() {
        if (!active) return;
        active = false; confirm = null; hud.wrap.hidden = true; toastTimer = 0; hud.toast.classList.remove("show");
    }
    function key(e) {
        if (!active) return false;
        const c = e.code;
        if (c === "Escape" || c === "KeyQ") { leave(); e.preventDefault(); return true; }
        if (c === "KeyA" || c === "ArrowLeft") { step(-1); e.preventDefault(); return true; }
        if (c === "KeyD" || c === "ArrowRight") { step(1); e.preventDefault(); return true; }
        if (c === "KeyW" || c === "ArrowUp") { climb(1); e.preventDefault(); return true; }
        if (c === "KeyS" || c === "ArrowDown") { climb(-1); e.preventDefault(); return true; }
        if (c === "Enter" || c === "Space" || c === "KeyE") { if (!e.repeat) trade(); e.preventDefault(); return true; }
        if (["KeyR", "ShiftLeft", "ShiftRight"].includes(c)) { e.preventDefault(); return true; }
        return false;   // M (music), Tab (locker) and the rest stay with the midway
    }
    function pointer(e) {
        if (!active) return;
        const b = device.canvas.getBoundingClientRect();
        mouse = { x: e.clientX - b.left, y: e.clientY - b.top };
    }
    function click() { if (active) pick = true; }
    function destroy() {
        host.remove();
        dress.destroy();
        root.destroy();
        for (const t of Object.values(toyModels)) t.entity.destroy();
        for (const a of [shellAsset.asset, prizeAsset.asset]) { app.assets.remove(a); a.unload(); }
        owned.meshes.forEach(m => m.destroy());
        owned.materials.forEach(m => m.destroy());
        owned.textures.forEach(t => t.destroy());
    }
    return {
        title: "Prize Counter", stationTitle: "Prize Counter", blockBoxes: [], loaded,
        get active() { return active; }, get blend() { return blend; }, get selected() { return cur?.id ?? null; },
        get slots() { return slots; },
        near, enter, leave, key, pointer, click, tick, view, destroy, select: id => select(slots.find(s => s.id === id)),
        /** A fresh copy of a usable prize, centred on its bounds, with its size: { entity, w, h, d }, or null before it loads. */
        toyModel: id => toyModels[id] ? { ...toyModels[id], entity: toyModels[id].entity.clone() } : null
    };
}
