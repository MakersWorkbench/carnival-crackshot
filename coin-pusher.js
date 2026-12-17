// CC Token Pusher: a four-player token pusher machine, one standing in the middle of each midway's walkway.
// Two stations face the front and two the back, under one leaning glass cabin; players spend tickets on tokens
// and win tickets back from a dispenser under their station.
//
// The physics and the payout rules live in coin-pusher-sim.mjs (pure, tested in tests/coin-pusher.test.mjs).
// The cabinet shell (base, glass frame, art wall, header, canopy, sign) is models/circus-pusher.glb, built by
// Assets/Booth/Circus Pusher/build.py. This file adds what moves or plays: each station's playfield, pusher,
// chute, bonus gate and wheel, the instanced tokens, the glass, the art, the play view and its HUD.
//
// Tickets are the player's real wallet (scoreboard.js, or og-scoreboard.js in the OpenGame build): a ticket buys
// four tokens only once the wallet has taken it, and what the dispenser prints is paid into the wallet a few at a
// time (wallet.mjs pusherBuy / pusherCashout, which also cap what the pusher can ever pay one player).
//
// Cabinet frame (no rotation in the world): x across, y up, z out of the front face (the back face looks down -z).
// Station frame: origin under the station's centre at cabinet (sx*ST_X, 0, s*ST_Z), turned to face its side,
//   so +z is always toward that station's player. Board frame (the sim): x across, d back from the front edge,
//   y up from the lower floor:  station x = x,  station y = FLOOR + y,  station z = FRONT - d
import {
    Asset, BLEND_NORMAL, BUFFER_DYNAMIC, Color, Entity, Mat4, Mesh, MeshInstance, Quat, SEMANTIC_TANGENT,
    StandardMaterial, Texture, Vec3, VertexBuffer, VertexFormat, calculateTangents
} from "playcanvas";
import {
    PRIZES, RULES, SPEC, collectTickets, createMachine, dropToken, gateAt, insertTicket, loadMachine, pusherAt,
    refillStacks, refillGold, returnRate, runMachine, saveMachine, blockersUp
} from "./coin-pusher-sim.mjs";
import { inks, marquee, midwayPrint, payPanel, sidePrint } from "./pusher-trim.js";
import primedBoards from "./coin-pusher-primed.json";
import modelUrl from "./models/circus-pusher.glb?url";
import { batchStatic } from "./static-batch.js";
import { PUSHER } from "./wallet.mjs";
import { liveCanvas } from "./memory-trim.js";

// One machine in the middle of each midway's walkway (Midway 1 runs z 3.9..17.6; Midway 2's open walk lies
// between the ring booths' counters and the fourth row's, z 47.1..53.2).
export const PUSHER_SITES = Object.freeze([
    Object.freeze({ id: "m1", x: 9.5, z: 10.75 }),
    Object.freeze({ id: "m2", x: -9, z: 50.3 })
]);
// [face, side] per station; the index is its art quarter, the number on its plate is index + 1.
// Station 1 is on each face's viewer's left: front left, front right, back left, back right.
const STATIONS = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
const ST_X = .36, ST_Z = .38;                      // keep in step with build.py
const FLOOR = 1.03, FRONT = .22;                   // lower floor height; where the board's front edge (d = 0) sits
const BASE_TOP = .90, HEAD_Y = 1.78, PT = .05;     // the base's deck, the top of the glass, the corner posts
const fx = y => .70 - .10 * (y - BASE_TOP) / (HEAD_Y - BASE_TOP);   // the cabin frame's half width at height y
const HALF_BASE = .72, BLOCK = 1.0;                // the base's half size; players are held this far from centre
const SAVE_PREFIX = "crackshot.pusher.v2.", OWED_PREFIX = "crackshot.pusher.owed.";
const MAX_PER = { silver: 640, half: 48, gold: 48, star: 48, 3: 48, 5: 48, 10: 48 };   // tokens of each kind one station can show
const DETAIL_RANGE = 16, SIM_RANGE = 12, LIGHT_RANGE = 22;
const WHEEL_TIME = RULES.wheelTime;                            // seconds the bonus wheel spins
const DROP_GAP = .5;                               // the chute takes this long to reload

const toLocal = (x, d, y) => [x, FLOOR + y, FRONT - d];

// getScores() returns booth.js's scoreboard (it is made after the midway, so it is looked up when needed).
export function mountCoinPusher(app, world, group, solid, finish, audio, fetchModel, getScores = () => null) {
    const device = app.graphicsDevice, S = SPEC, R = RULES;
    const owned = { materials: [], textures: [], meshes: [] };
    const keepMat = m => (owned.materials.push(m), m);
    const steady = window.matchMedia?.("(prefers-reduced-motion: reduce)");

    // ---- Materials ---------------------------------------------------------------------------------------
    function metal(name, hex, gloss = .8, metalness = 1) {
        const m = new StandardMaterial();
        m.name = name; m.diffuse.fromString(hex); m.useMetalness = true; m.metalness = metalness; m.gloss = gloss;
        m.update();
        return keepMat(m);
    }
    function glow(name, hex, intensity = 1) {
        const m = new StandardMaterial();
        m.name = name; m.diffuse.set(0, 0, 0); m.emissive.fromString(hex); m.emissiveIntensity = intensity;
        m.update();
        return keepMat(m);
    }
    // A canvas texture; drawn again once the sign font has loaded.
    const redraws = [];
    function canvasTex(name, w, h, draw, srgb = true) {
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        const g = c.getContext("2d");
        draw(g, w, h);
        const t = new Texture(device, { name, mipmaps: true, srgb, anisotropy: 4 });
        t.setSource(liveCanvas(c));
        owned.textures.push(t);
        redraws.push(() => { g.clearRect(0, 0, w, h); draw(g, w, h); t.upload(); });
        return t;
    }
    // Art: lit from inside (emissive) over its own colour.
    function artMat(name, tex, lit, alpha = false) {
        const m = new StandardMaterial();
        m.name = name; m.diffuseMap = tex; m.emissiveMap = tex; m.emissive.set(1, 1, 1); m.emissiveIntensity = lit; m.gloss = .45;
        if (alpha) { m.opacityMap = tex; m.opacityMapChannel = "a"; m.alphaTest = .5; }
        m.update();
        return keepMat(m);
    }
    const chrome = metal("Pusher chrome", "#dfe3e8", .86);
    const steel = metal("Pusher playfield steel", "#b4bac2", .6, .45);
    const darkSteel = metal("Pusher dark steel", "#3c4148", .5);
    const red = keepMat(finish("Pusher cabinet red", "#b3141c", .55));
    const cream = keepMat(finish("Pusher ticket cream", "#f3e6c4", .45));
    const black = keepMat(finish("Pusher shadow black", "#0b0b0d", .2));
    const pusherRed = keepMat(finish("Pusher block red", "#c8202a", .7));
    const turquoise = glow("Chute turquoise","#00d9e5",1.25);
    const gateGlow = glow("Pusher gate light", "#ffd23a", 2.2);
    const bulbOn = glow("Pusher bulb lit", "#ffe7a0", 3);
    const wallsGlow = glow("Pusher walls-up light", "#5cf08a", 2);
    const indicatorBlue = glow("Walls up blue bulb", "#00b7ff", 7);
    const indicatorGreen = glow("Wheel spin green bulb", "#22ff38", 7);
    const indicatorCase = metal("Indicator burgundy enamel", "#782535", .7, .15);
    const indicatorTrim = metal("Indicator warm brass", "#d4a447", .7, .65);
    const indicatorOff = keepMat(finish("Indicator frosted glass", "#dce4db", .55));
    const bulbA = glow("Pusher chase bulbs A", "#ffe2a0", 3), bulbB = glow("Pusher chase bulbs B", "#ffe2a0", 3);

    const glass = new StandardMaterial();
    glass.name = "Pusher glass"; glass.diffuse.set(.78, .86, .9); glass.opacity = .07; glass.blendType = BLEND_NORMAL;
    glass.depthWrite = false; glass.gloss = .95; glass.useMetalness = true; glass.metalness = .2; glass.cull = 0;
    glass.update();
    keepMat(glass);

    // ---- Art (all original: no outside names or characters) --------------------------------------------
    const SIGN_FONT = "Sancreek, Georgia, serif";
    function star5(g, x, y, r0, r1, rot = -Math.PI / 2) {
        g.beginPath();
        for (let i = 0; i < 10; i++) { const r = i % 2 ? r1 : r0, a = rot + i * Math.PI / 5; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
        g.closePath();
    }
    function rays(g, x, y, r, n, a, b, turn = 0) {
        for (let i = 0; i < n; i++) {
            const a0 = turn + i * 2 * Math.PI / n, a1 = a0 + Math.PI / n;
            g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a0, a1); g.closePath(); g.fillStyle = i % 2 ? a : b; g.fill();
        }
    }
    function outlined(g, text, x, y, font, fill, line, width) {
        g.font = font; g.lineJoin = "round"; g.lineWidth = width; g.strokeStyle = line; g.strokeText(text, x, y);
        g.fillStyle = fill; g.fillText(text, x, y);
    }
    // Each station's back panel: a quarter of a 4-wide atlas. The bottom third sits behind the playfield's back
    // wall; the wheel turns over the sunburst (centre at v .55); the top band names the game.
    const QW = 256, QH = 404;
    const sideTex = canvasTex("Pusher back panels", QW * 4, QH, g => {
        for (let q = 0; q < 4; q++) {
            g.save(); g.translate(q * QW, 0);
            g.beginPath(); g.rect(0, 0, QW, QH); g.clip();
            const bg = g.createLinearGradient(0, 0, 0, QH);
            bg.addColorStop(0, "#1d2c66"); bg.addColorStop(1, "#0d1433");
            g.fillStyle = bg; g.fillRect(0, 0, QW, QH);
            const cx = QW / 2, cy = QH * .53;
            rays(g, cx, cy, 260, 24, "#24367a", "#2f4590", q * .2);
            g.beginPath(); g.arc(cx, cy, 69, 0, 7); g.fillStyle = "#e8b64a"; g.fill();
            g.beginPath(); g.arc(cx, cy, 64, 0, 7); g.fillStyle = "#b3141c"; g.fill();
            // Top band: the game's name and the station number.
            g.fillStyle = "#b3141c"; g.fillRect(0, 0, QW, 88);
            g.fillStyle = "#e8b64a"; g.fillRect(0, 84, QW, 5);
            g.textAlign = "center"; g.textBaseline = "middle";
            outlined(g, "CC TOKENS", cx, 34, `40px ${SIGN_FONT}`, "#ffd760", "#5a0b0b", 7);
            g.font = "bold 17px Georgia, serif"; g.fillStyle = "#fff3d0"; g.fillText(`★  STATION ${q + 1}  ★`, cx, 70);
            g.restore();
        }
    });
    const sideMat = artMat("Pusher back panel art", sideTex, .45);
    // The number plates in each window's top corner.
    const plateTex = canvasTex("Pusher number plates", 512, 128, g => {
        g.textAlign = "center"; g.textBaseline = "middle";
        for (let q = 0; q < 4; q++) {
            const cx = q * 128 + 64;
            g.fillStyle = "#14204a"; g.fillRect(q * 128, 0, 128, 128);
            g.beginPath(); g.arc(cx, 64, 58, 0, 7); g.fillStyle = "#e8b64a"; g.fill();
            g.beginPath(); g.arc(cx, 64, 49, 0, 7); g.fillStyle = "#b3141c"; g.fill();
            outlined(g, String(q + 1), cx, 70, `72px ${SIGN_FONT}`, "#fff3d0", "#5a0b0b", 6);
        }
    });
    const plateMat = artMat("Pusher number plate art", plateTex, .9);
    // The lit tower between each face's two stations.
    const towerTex = canvasTex("Pusher jackpot tower", 128, 560, (g, w, h) => {
        g.fillStyle = "#b3141c"; g.fillRect(0, 0, w, h);
        for (let y = -40; y < h; y += 36) { g.save(); g.translate(0, y); g.transform(1, .5, 0, 1, 0, 0); g.fillStyle = "#c92a30"; g.fillRect(0, 0, w, 16); g.restore(); }
        g.strokeStyle = "#e8b64a"; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
        g.textAlign = "center"; g.textBaseline = "middle";
        const word = "JACKPOT";
        for (let i = 0; i < word.length; i++) outlined(g, word[i], w / 2, 70 + i * 58, `52px ${SIGN_FONT}`, "#ffd760", "#14204a", 6);
        for (const y of [26, h - 26]) { star5(g, w / 2, y, 16, 7); g.fillStyle = "#fff3d0"; g.fill(); }
    });
    const towerMat = artMat("Pusher jackpot tower art", towerTex, .9);
    // The topper sign: a peaked board over each face.
    const signTex = canvasTex("Pusher topper sign", 512, 620, (g, w, h) => {
        const bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, "#2b3f8f"); bg.addColorStop(1, "#101a48");
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        rays(g, w / 2, h * .62, 520, 28, "#1d2c66", "#30489a");
        marquee(g,w,h);
        // Balloons up in the peak.
        for (const [x, y, c] of [[120, 120, "#d92b2b"], [196, 70, "#ffd23a"], [316, 70, "#2bb35a"], [392, 120, "#e88a1c"]]) {
            g.strokeStyle = "#e8e2cc"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + 34); g.quadraticCurveTo(x + 8, y + 70, w / 2, 200); g.stroke();
            g.beginPath(); g.ellipse(x, y, 27, 33, 0, 0, 7); g.fillStyle = c; g.fill();
            g.beginPath(); g.ellipse(x - 9, y - 12, 6, 9, -.5, 0, 7); g.fillStyle = "rgba(255,255,255,.45)"; g.fill();
        }
        g.textAlign = "center"; g.textBaseline = "middle";
        g.beginPath(); g.arc(w / 2, 280, 92, 0, 7); g.fillStyle = "#e8b64a"; g.fill();
        g.beginPath(); g.arc(w / 2, 280, 82, 0, 7); g.fillStyle = "#b3141c"; g.fill();
        outlined(g, "CC", w / 2, 288, `110px ${SIGN_FONT}`, "#ffd760", "#5a0b0b", 10);
        outlined(g, "TOKEN", w / 2, 418, `76px ${SIGN_FONT}`, "#fff3d0", "#7a1010", 10);
        outlined(g, "PUSHER", w / 2, 500, `70px ${SIGN_FONT}`, "#ffd760", "#7a1010", 10);
        for (const x of [44, w - 44]) { star5(g, x, 460, 26, 11); g.fillStyle = "#ffd760"; g.fill(); }
        g.fillStyle = "#e8b64a"; g.fillRect(0, h - 40, w, 40);
        g.font = "bold 24px Georgia, serif"; g.fillStyle = "#14204a"; g.fillText("4 PLAYERS · WIN TICKETS", w / 2, h - 20);
    });
    const signMat = artMat("Pusher topper sign art", signTex, 1.1);

    // Bonus wheel: one face for all stations.
    const segColors = ["#d92b2b", "#f3e6c4", "#2b62d9", "#008999", "#f3e6c4", "#2bb35a", "#e88a1c", "#ffd23a", "#7d2bd9"];
    const wheelTex = canvasTex("Pusher wheel", 256, 256, (g, w) => {
        const c = w / 2, n = R.wheel.length;
        for (let i = 0; i < n; i++) {
            const a0 = -Math.PI / 2 + (i - .5) * 2 * Math.PI / n, a1 = a0 + 2 * Math.PI / n;
            g.beginPath(); g.moveTo(c, c); g.arc(c, c, 120, a0, a1); g.closePath();
            g.fillStyle = segColors[i]; g.fill(); g.lineWidth = 3; g.strokeStyle = "#14204a"; g.stroke();
            g.save(); g.translate(c, c); g.rotate(i * 2 * Math.PI / n);
            g.fillStyle = segColors[i] === "#f3e6c4" || segColors[i] === "#ffd23a" ? "#14204a" : "#ffffff";
            g.textAlign = "center"; g.textBaseline = "middle";
            const v = R.wheel[i];
            g.font = v === "50¢" ? "900 27px Arial" : typeof v === "string" ? "bold 17px Arial" : "bold 38px Georgia, serif";
            g.fillText(String(v), 0, -83, 51);
            g.restore();
        }
        g.beginPath(); g.arc(c, c, 122, 0, 7); g.lineWidth = 6; g.strokeStyle = "#e8b64a"; g.stroke();
        g.beginPath(); g.arc(c, c, 22, 0, 7); g.fillStyle = "#e8b64a"; g.fill();
    });
    const wheelMat = artMat("Pusher wheel face", wheelTex, .35, true);
    if (document.fonts?.load) document.fonts.load(`40px ${SIGN_FONT}`).then(() => redraws.forEach(f => f()), () => {});

    // ---- Tokens: one disc mesh, instanced; silver, gold and star -----------------------------------------
    const TEX_W = 256, TEX_H = 320, FACE = 256;      // the face fills the top 256 rows, the reeded edge the strip under it
    function tokenMaps(name, base, rim, deep, stamp) {
        // Height field, also used to paint the colour so the stamp and the shading agree.
        const hc = document.createElement("canvas");
        hc.width = TEX_W; hc.height = TEX_H;
        const h = hc.getContext("2d"), c = FACE / 2;
        h.fillStyle = "#000"; h.fillRect(0, 0, TEX_W, TEX_H);
        const ring = (r0, r1, v) => { h.beginPath(); h.arc(c, c, r1, 0, 7); h.arc(c, c, r0, 0, 7, true); h.fillStyle = `rgb(${v},${v},${v})`; h.fill(); };
        h.beginPath(); h.arc(c, c, 128, 0, 7); h.fillStyle = "rgb(120,120,120)"; h.fill();   // field
        ring(108, 124, 240); ring(104, 108, 180); ring(124, 128, 170);                         // raised rim and its bevels
        for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * Math.PI; h.beginPath(); h.arc(c + Math.cos(a) * 95, c + Math.sin(a) * 95, 3.2, 0, 7); h.fillStyle = "rgb(200,200,200)"; h.fill(); }
        stamp(h, c);
        for (let x = 0; x < TEX_W; x += 3) { h.fillStyle = x % 6 ? "rgb(70,70,70)" : "rgb(210,210,210)"; h.fillRect(x, FACE, 3, TEX_H - FACE); }
        const hd = h.getImageData(0, 0, TEX_W, TEX_H).data;
        const height = (x, y) => hd[(Math.max(0, Math.min(TEX_H - 1, y)) * TEX_W + Math.max(0, Math.min(TEX_W - 1, x))) * 4] / 255;
        const nc = document.createElement("canvas"), cc = document.createElement("canvas");
        nc.width = cc.width = TEX_W; nc.height = cc.height = TEX_H;
        const n = nc.getContext("2d"), col = cc.getContext("2d");
        const ni = n.createImageData(TEX_W, TEX_H), ci = col.createImageData(TEX_W, TEX_H);
        const A = new Color().fromString(base), B = new Color().fromString(rim), D = new Color().fromString(deep);
        for (let y = 0; y < TEX_H; y++) for (let x = 0; x < TEX_W; x++) {
            const k = (y * TEX_W + x) * 4, edge = y >= FACE, strength = edge ? 3 : 4;
            const dx = (height(x + 1, y) - height(x - 1, y)) * strength, dy = edge ? 0 : (height(x, y + 1) - height(x, y - 1)) * strength;
            const len = Math.hypot(dx, dy, 1);
            ni.data[k] = (-dx / len * .5 + .5) * 255; ni.data[k + 1] = (dy / len * .5 + .5) * 255; ni.data[k + 2] = (1 / len * .5 + .5) * 255; ni.data[k + 3] = 255;
            const v = height(x, y), m = v < .3 ? D : v > .6 ? B : A;
            ci.data[k] = m.r * 255; ci.data[k + 1] = m.g * 255; ci.data[k + 2] = m.b * 255; ci.data[k + 3] = 255;
        }
        n.putImageData(ni, 0, 0); col.putImageData(ci, 0, 0);
        const tex = (label, src, srgb) => { const t = new Texture(device, { name: label, mipmaps: true, srgb, anisotropy: 4 }); t.setSource(src); owned.textures.push(t); return t; };
        return { color: tex(name + " colour", cc, true), normal: tex(name + " normal", nc, false) };
    }
    const stampCC = (h, c) => { h.fillStyle = "rgb(40,40,40)"; h.font = "bold 92px Georgia, serif"; h.textAlign = "center"; h.textBaseline = "middle"; h.fillText("CC", c, c + 6); };
    const stampStar = (h, c) => { star5(h, c, c + 4, 78, 32); h.fillStyle = "rgb(210,210,210)"; h.fill(); };
    function tokenMaterial(name, maps, gloss, metalness = .7) {
        const m = new StandardMaterial();
        m.name = name; m.useMetalness = true; m.metalness = metalness; m.gloss = gloss;
        m.diffuseMap = maps.color; m.normalMap = maps.normal; m.bumpiness = 1;
        m.update();
        return keepMat(m);
    }
    const silverMat = tokenMaterial("CC token silver", tokenMaps("CC token silver", "#c9ced5", "#eef1f4", "#7d848c", stampCC), .69);
    const prizeMat = value => {
        const name = "CC token " + value;
        const maps = tokenMaps(name, inks[value], value === 20 ? "#ffea66" : "#ffffff", "#321438", (h,c) => {
            h.font = "900 128px Arial"; h.textAlign = "center"; h.textBaseline = "middle";
            h.fillStyle = value === 20 ? "#111111" : "#ffffff"; h.fillText(value,c,c+7);
        });
        const m = tokenMaterial(name,maps,.63,.25);
        m.emissiveMap=maps.color; m.emissive.set(1,1,1); m.emissiveIntensity=.32; m.update();
        return m;
    };
    const goldMat = prizeMat(R.goldPays);
    const halfMat = tokenMaterial("CC half-dollar", tokenMaps("CC half-dollar", "#66eeff", "#f7ffff", "#081555", (h,c)=>{
        h.fillStyle="#111111"; h.font="900 94px Arial"; h.textAlign="center"; h.textBaseline="middle";
        h.fillText("50¢",c,c+5,164);
    }),.64,.3);
    halfMat.emissiveMap=halfMat.diffuseMap; halfMat.emissive.set(1,1,1); halfMat.emissiveIntensity=.25; halfMat.update();
    const starMat = tokenMaterial("CC token star", tokenMaps("CC token star", "#c4262e", "#f0cf6e", "#1d2d6b", stampStar), .75, .35);

    function discMesh() {
        const n = 28, r = S.r, h = S.t / 2, pos = [], nor = [], uv = [], idx = [];
        const faceV = v => v * FACE / TEX_H;
        for (const side of [1, -1]) {            // caps: centre then ring
            const c = pos.length / 3;
            pos.push(0, side * h, 0); nor.push(0, side, 0); uv.push(.5, faceV(.5));
            for (let i = 0; i < n; i++) {
                const a = i / n * 2 * Math.PI, x = Math.cos(a), z = Math.sin(a);
                pos.push(x * r, side * h, z * r); nor.push(0, side, 0);
                uv.push(.5 + x * .5 * (side > 0 ? 1 : -1), faceV(.5 + z * .5));
            }
            for (let i = 0; i < n; i++) {
                const a = c + 1 + i, b = c + 1 + (i + 1) % n;
                if (side > 0) idx.push(c, b, a); else idx.push(c, a, b);
            }
        }
        const e = pos.length / 3;                // reeded edge
        for (let i = 0; i <= n; i++) {
            const a = i / n * 2 * Math.PI, x = Math.cos(a), z = Math.sin(a);
            pos.push(x * r, h, z * r, x * r, -h, z * r); nor.push(x, 0, z, x, 0, z);
            uv.push(i / n, FACE / TEX_H, i / n, 1);
        }
        for (let i = 0; i < n; i++) {
            const t0 = e + i * 2, b0 = t0 + 1, t1 = t0 + 2, b1 = t0 + 3;
            idx.push(t0, b1, b0, t0, t1, b1);
        }
        const mesh = new Mesh(device);
        mesh.setPositions(pos); mesh.setNormals(nor); mesh.setUvs(0, uv); mesh.setIndices(idx);
        mesh.setVertexStream(SEMANTIC_TANGENT, calculateTangents(pos, nor, uv, idx), 4);
        mesh.update();
        owned.meshes.push(mesh);
        return mesh;
    }
    const disc = discMesh();
    const KINDS = ["silver", "gold", "half", "star", ...PRIZES];
    function instanced(name, material, max) {
        const vb = new VertexBuffer(device, VertexFormat.getDefaultInstancingFormat(device), max, { usage: BUFFER_DYNAMIC });
        const mi = new MeshInstance(disc, material);
        mi.setInstancing(vb);
        mi.cull = false;
        mi.instancingCount = 0;
        const e = new Entity(name);
        e.addComponent("render", { meshInstances: [mi], castShadows: false, receiveShadows: true });
        e.enabled = false;
        world.addChild(e);
        return { e, mi, vb, max, data: new Float32Array(max * 16), count: 0 };
    }
    // Two cabinets' worth of stations can be close enough to draw.
    const shared = {
        ...Object.fromEntries(PRIZES.map(v => [v,instanced("CC tokens "+v,prizeMat(v),MAX_PER[v]*8)])),
        half: instanced("50 cent pieces",halfMat,MAX_PER.half * 8),
        silver: instanced("CC tokens silver", silverMat, MAX_PER.silver * 8),
        gold: instanced("CC tokens gold", goldMat, MAX_PER.gold * 8),
        star: instanced("CC tokens star", starMat, MAX_PER.star * 8)
    };

    // ---- A few hand-made meshes: glass panes -------------------------------------------------------------
    function quads(parent, name, mat, list) {
        const pos = [], nor = [], uv = [], idx = [];
        const a = new Vec3(), b = new Vec3(), n = new Vec3();
        for (const q of list) {
            const base = pos.length / 3;
            a.set(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]);
            b.set(q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]);
            n.cross(a, b).normalize();
            q.forEach((p, i) => { pos.push(...p); nor.push(n.x, n.y, n.z); uv.push(i === 1 || i === 2 ? 1 : 0, i >= 2 ? 1 : 0); });
            idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
        const mesh = new Mesh(device);
        mesh.setPositions(pos); mesh.setNormals(nor); mesh.setUvs(0, uv); mesh.setIndices(idx);
        mesh.update();
        owned.meshes.push(mesh);
        const e = new Entity(name);
        e.addComponent("render", { meshInstances: [new MeshInstance(mesh, mat)], castShadows: false });
        parent.addChild(e);
        return e;
    }

    // ---- Cabinets and stations ---------------------------------------------------------------------------
    const half = S.W / 2, backZ = FRONT - S.wall, lim = half - S.r;
    const chuteY = FLOOR + S.H + .18, dropZ = FRONT - (S.wall - S.r - .01), gateY = FLOOR + S.H + .085;
    const wheelR = .074, wheelY = FLOOR + .383, wheelZ = backZ + .006;
    const SLOT_Z = HALF_BASE + .058 - ST_Z, SLOT_Y = .266;   // the dispenser's ticket slot, in station space
    const box = (parent, name, mat, x0, x1, y0, y1, z0, z1) =>
        solid(parent, name, "box", mat, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [x1 - x0, y1 - y0, z1 - z0]);

    const marker = artMat("Chute coin",canvasTex("Drop pointer",192,256,g=>{
        g.beginPath(); g.moveTo(25,140); g.lineTo(96,252); g.lineTo(167,140);
        g.fillStyle="#00f6ff"; g.strokeStyle="#071938"; g.lineWidth=8; g.closePath(); g.stroke(); g.fill();
        for (const [r,c] of [[94,"#09194b"],[87,"#00faff"],[75,"#77360d"],[69,"#fff186"],[59,"#e99909"]]) {
            g.beginPath(); g.arc(96,96,r,0,Math.PI*2); g.fillStyle=c; g.fill();
        }
        g.textAlign="center"; g.textBaseline="middle";
        outlined(g,"CC",96,101,"900 67px Georgia","#fff7bc","#8f3a05",9);
    }),.7,true);
    const indicator = (name, lines, color) => artMat(name,canvasTex(name,256,256,g=>{
        g.fillStyle="#20143c"; g.fillRect(0,0,256,256);
        g.strokeStyle="#eab95a"; g.lineWidth=10; g.strokeRect(7,7,242,242);
        g.fillStyle=color; g.fillRect(18,18,220,10); g.fillRect(18,228,220,10);
        g.textAlign="center"; g.textBaseline="middle";
        g.font="900 69px Georgia, serif"; g.lineWidth=8; g.strokeStyle="#160b27"; g.fillStyle="#fff0bc";
        lines.forEach((line,i)=>{g.strokeText(line,128,82+i*88,216);g.fillText(line,128,82+i*88,216);});
        for(const x of [29,227]) {g.fillStyle="#ffd760"; g.beginPath();g.arc(x,128,6,0,Math.PI*2);g.fill();}
    }),.8);
    const wallsSign = indicator("Walls up indicator", ["WALLS","UP"], "#3fcfff");
    const spinSign = indicator("Wheel spin indicator", ["WHEEL","SPIN"], "#78ed72");
    const print = artMat("Pusher star enamel", canvasTex("Side stars",512,512,sidePrint),.32);
    const midway = artMat("Pusher twilight circus",canvasTex("Bigtop panorama",1024,576,midwayPrint),.45);
    const pay = artMat("Pusher prize board", canvasTex("Prize legend",288,996,payPanel),.52);
    const lens = canvasTex("Cabochon lens",64,64,g => {
        const grad = g.createRadialGradient(30,26,2,32,32,32);
        for (const [t,c] of [[0,"#ffffff"],[.45,"#dedede"],[.62,"#777777"],[.68,"#ffffff"],[.72,"#343434"],[1,"#00000000"]]) grad.addColorStop(t,c);
        g.fillStyle=grad; g.fillRect(0,0,64,64);
    });
    function dressStation(root,side,mover) {
        const face = solid(root,"Prize enamel","plane",pay,[side*.302,FLOOR+.237,FRONT+.002],[.094,1,.32]);
        face.setLocalEulerAngles(90,0,0);
        mover(face);
        face.render.castShadows=false;
        const mural=solid(root,"Pusher big top","plane",midway,[0,FLOOR+.183,backZ+.004],[.377,1,.212]);
        mural.setLocalEulerAngles(90,0,0);
        mural.render.castShadows=false;
        const banks = Array.from({length:6},()=>[]);
        for (const e of [-1,1]) {
            const x=e*(half-.001);
            const panel=solid(root,"Star enamel","plane",print,[x,FLOOR+.21,.03],[.38,1,.42]);
            panel.setLocalEulerAngles(90,-90*e,0);
            panel.render.castShadows=false;
            for (const z of [backZ+.028,FRONT-.028]) {
                for(let i=0;i<15;i++) {
                    const y=FLOOR+.021+i*.027, r=.014;
                    const pt=(u,v)=>[x-e*.001,y+r*v,z+e*r*u];
                    banks[i%6].push([pt(-1,-1),pt(1,-1),pt(1,1),pt(-1,1)]);
                }
            }
        }
        for(let i=0;i<30;i++) {
            if (i === 0) continue; // Leave room for the fixed pointer.
            const a=i*Math.PI/15,x=.086*Math.sin(a),y=wheelY+.086*Math.cos(a),z=wheelZ+.002,r=.009;
            banks[i%6].push([[x-r,y-r,z],[x+r,y-r,z],[x+r,y+r,z],[x-r,y+r,z]]);
        }
        for(let i=0;i<24;i++) {
            const x=(i-11.5)*.018,y=FLOOR+.01,z=FRONT+.036,r=.008;
            banks[Math.min(i,23-i)%6].push([[x-r,y-r,z],[x+r,y-r,z],[x+r,y+r,z],[x-r,y+r,z]]);
        }
        const lights = banks.map((list,i)=>{
            const mat=glow("Pusher chase "+i,"#ffc444");
            mat.emissiveMap=lens; mat.opacityMap=lens; mat.opacityMapChannel="a"; mat.alphaTest=.28; mat.update();
            quads(root,"Pusher chase lenses",mat,list);
            return mat;
        });
        return { lights, payTable: face };
    }
    function chase(st,dt) {
        st.win=Math.max(0,st.win-dt);
        const mode=st.wheelT<1?2:st.win>0?1:0;
        const phase=steady?.matches ? 0 : Math.floor(bulbClock*[6,12,16][mode])%6;
        const key=mode*6+phase+(steady?.matches?18:0);
        if(st.pattern===key) return;
        st.pattern=key;
        const palette=[["#ffbb28","#ff3445"],["#ffdb42","#42ffaa"],["#27eaff","#ff3da9"]][mode];
        st.lights.forEach((m,i)=>{
            const d=(i-phase+6)%6;
            m.emissive.fromString(palette[i%2]);
            m.emissiveIntensity=steady?.matches?1.6:[4,.28,.26,.36,.7,2][d]*(mode?1.55:1);
            m.update();
        });
    }
    const beaconRed=glow("Ruby beacon","#ff0816",1.25);
    const beaconHot=glow("Beacon reflector","#ffb290",4);
    const backing = artMat("Pusher drum wings",canvasTex("Gold star wings",512,620,g=>{
        g.beginPath(); g.ellipse(256,219,254,216,0,Math.PI,2*Math.PI);
        g.lineTo(510,620); g.lineTo(2,620); g.closePath(); g.clip();
        rays(g,256,320,520,32,"#bd0826","#ef2331");
        for(const x of [92,420]) for(let y=176;y<610;y+=102) {
            star5(g,x,y,40,18); g.fillStyle="#ffe27a"; g.fill();
        }
        g.lineWidth=10; g.strokeStyle="#ffbb34"; g.beginPath();
        g.ellipse(256,219,245,207,0,Math.PI,2*Math.PI); g.lineTo(501,620); g.stroke();
    }),.65,true);
    function beacon(root) {
        const base=group(root,"Drum beacon");
        for(const side of [-1,1]) {
            const wing=solid(root,"Star wing","plane",backing,[side*.24,2.355,side*-.246],[.8,1,.97]);
            wing.setLocalEulerAngles(90,side===1?0:180,0);
            wing.render.castShadows=false;
        }
        base.setLocalPosition(.229,2.64,.119);
        solid(base,"Beacon mount","cylinder",chrome,[0,0,0],[.15,.034,.15]);
        solid(base,"Ruby glass","cylinder",beaconRed,[0,.064,0],[.122,.094,.122]);
        solid(base,"Ruby crown","sphere",beaconRed,[0,.106,0],[.122,.075,.122]);
        const rotor=group(base,"Rotating reflector");
        solid(rotor,"Reflector","sphere",beaconHot,[0,.07,.057],[.046,.091,.024]).render.castShadows=false;
        return rotor;
    }

    function buildStation(cab, q) {
        const [s, sx] = STATIONS[q];
        const root = group(cab.root, `CC Token Pusher station ${q + 1}`);
        root.setLocalPosition(sx * ST_X, 0, s * ST_Z);
        root.setLocalEulerAngles(0, s > 0 ? 0 : 180, 0);
        const movers = [];
        const mover = e => (movers.push(e), e);
        // Under the playfield, and the drop well its front edge spills into.
        box(root, "Pusher under-body", red, -.245, .245, BASE_TOP, FLOOR - .012, backZ, FRONT - .002);
        box(root, "Pusher drop face", darkSteel, -.245, .245, BASE_TOP, FLOOR - .012, FRONT - .002, FRONT);
        box(root, "Pusher drop well", black, -.245, .245, BASE_TOP, BASE_TOP + .002, FRONT, FRONT + .025);
        box(root, "Pusher front lip", chrome, -.245, .245, BASE_TOP, FLOOR + .02, FRONT + .025, FRONT + .035);
        for (const e of [-1, 1]) {
            box(root, "Pusher inner wall", steel, e * half, e * .245, FLOOR - .012, FLOOR + .42, backZ - .02, FRONT);
            box(root, "Pusher wall cap", chrome, e * (half - .002), e * .247, FLOOR + .42, FLOOR + .428, backZ - .02, FRONT + .002);
            box(root, "Pusher gutter", black, e * (half - S.slot), e * half, FLOOR - .013, FLOOR - .011, FRONT - S.slotTo, FRONT);
        }
        // Walls Up rails: low green-lit guards that rise over the side slots.
        const rails = [-1, 1].map(e => mover(box(root, "Pusher walls-up rail", wallsGlow, e * (half - S.slot), e * (half - S.slot * .4), FLOOR - .02, FLOOR + .012, FRONT - S.slotTo, FRONT)));
        // Lower floor: solid except the side slots at the front (the house's gutters).
        box(root, "Pusher lower floor", steel, -half + S.slot, half - S.slot, FLOOR - .01, FLOOR, backZ, FRONT);
        for (const e of [-1, 1]) box(root, "Pusher floor edge", steel, e * (half - S.slot), e * half, FLOOR - .01, FLOOR, backZ, FRONT - S.slotTo);
        box(root, "Pusher front edge trim", chrome, -half, half, FLOOR - .012, FLOOR + .001, FRONT - .006, FRONT);
        // Pusher block: slides under the back wall. Its top is the upper tier.
        const pusher = mover(group(root, "Pusher block"));
        solid(pusher, "Pusher block body", "box", pusherRed, [0, (S.H - .002) / 2, -S.L / 2], [S.W - .004, S.H - .002, S.L]);
        solid(pusher, "Pusher block top", "box", steel, [0, S.H - .001, -S.L / 2], [S.W - .004, .002, S.L]);
        solid(pusher, "Pusher block face plate", "box", chrome, [0, S.H / 2, 0], [S.W - .004, S.H * .5, .002]);
        solid(pusher,"Pusher edge light","box",bulbA,[0,S.H*.5,.0015],[S.W-.012,.003,.001]).render.castShadows=false;
        box(root, "Pusher back wall", steel, -half, half, FLOOR + S.H + .004, FLOOR + .3, backZ - .02, backZ);
        box(root, "Pusher back wall trim", chrome, -half, half, FLOOR + .3, FLOOR + .308, backZ - .02, backZ + .004);
        // Chute carriage on its rail, and the bonus gate below it.
        box(root, "Pusher chute rail", chrome, -half, half, chuteY + .03, chuteY + .036, dropZ - .012, dropZ + .012);
        const chute = mover(group(root, "Pusher chute"));
        chute.setLocalPosition(0, chuteY, dropZ);
        solid(chute, "Pusher chute body", "box", turquoise, [0, .015, 0], [.05, .03, .04]);
        const badge = solid(chute,"Pusher drop pointer","plane",marker,[0,.008,.023],[.058,1,.077]);
        badge.setLocalEulerAngles(90,0,0);
        badge.render.castShadows=false;
        // Fixed housings sit on the back panel, with separate 3D lenses that light independently.
        function wheelIndicator(x, name, label, litMaterial) {
            solid(root, name + " brass surround", "box", indicatorTrim, [x,wheelY-.01,wheelZ+.003], [.087,.154,.012]);
            solid(root, name + " enamel housing", "box", indicatorCase, [x,wheelY-.01,wheelZ+.010], [.079,.146,.006]);
            const text = solid(root, name + " lettering", "plane", label, [x,wheelY-.036,wheelZ+.014], [.073,1,.073]);
            text.setLocalEulerAngles(90,0,0); text.render.castShadows = false;
            solid(root, name + " lens bezel", "sphere", indicatorTrim, [x,wheelY+.046,wheelZ+.018], [.04,.04,.022]);
            solid(root, name + " unlit lens", "sphere", indicatorOff, [x,wheelY+.046,wheelZ+.029], [.031,.031,.027]);
            const lit = mover(solid(root, name + " illuminated lens", "sphere", litMaterial, [x,wheelY+.046,wheelZ+.035], [.034,.034,.034]));
            lit.render.castShadows = false; lit.enabled = false;
            return lit;
        }
        const wallsIndicator = wheelIndicator(-.16, "Walls up", wallsSign, indicatorBlue);
        const spinIndicator = wheelIndicator(.16, "Wheel spin", spinSign, indicatorGreen);
        box(root, "Pusher gate track", darkSteel, -R.gate.range - .03, R.gate.range + .03, gateY - .016, gateY - .012, dropZ - .015, dropZ + .015);
        const gate = mover(group(root, "Pusher gate"));
        gate.setLocalPosition(0, gateY, dropZ);
        for (const e of [-1, 1]) solid(gate, "Pusher gate post", "box", gateGlow, [e * (R.gate.width / 2 + .003), 0, 0], [.006, .03, .03]);
        solid(gate, "Pusher gate cup", "box", gateGlow, [0, -.012, 0], [R.gate.width + .012, .006, .03]);
        solid(gate, "Pusher gate pocket", "box", black, [0, 0, -.012], [R.gate.width, .024, .004]).render.castShadows = false;
        // Bonus wheel on the back panel, over its sunburst.
        const wheelPivot = mover(group(root, "Pusher wheel pivot"));
        wheelPivot.setLocalPosition(0, wheelY, wheelZ);
        const wheelFace = solid(wheelPivot, "Pusher wheel face", "plane", wheelMat, [0, 0, 0], [wheelR * 2, 1, wheelR * 2]);
        wheelFace.setLocalEulerAngles(90, 0, 0);
        wheelFace.render.castShadows = false;
        const pointer = solid(root, "Pusher wheel pointer", "box", gateGlow, [0, wheelY + wheelR + .006, wheelZ + .006], [.014, .014, .006]);
        pointer.setLocalEulerAngles(0, 0, 45);
        for (const e of [-1, 1]) solid(root, "Pusher wheel light", "sphere", bulbOn, [e * (wheelR + .03), wheelY, wheelZ + .006], [.016, .016, .016]).render.castShadows = false;
        // The ticket strip that feeds out of the dispenser's slot below.
        const strip = mover(box(root, "Pusher ticket strip", cream, -.035, .035, SLOT_Y - .002, SLOT_Y + .002, SLOT_Z, SLOT_Z + .001));
        strip.enabled = false;

        const k = PUSHER_SITES.indexOf(cab.site) * 4 + q;
        const m = createMachine({ seed: 7 + k, primed: primedBoards[k % primedBoards.length] });
        const saveKey = SAVE_PREFIX + cab.site.id + "." + (q + 1);
        try { loadMachine(m, JSON.parse(localStorage.getItem(saveKey) || "null")); } catch {}
        const cache = {};
        for (const kind of KINDS) cache[kind] = { data: new Float32Array(MAX_PER[kind] * 16), count: 0 };
        return {
            cab, q, s, sx, num: q + 1, root, movers, rails, pusher, chute, gate, wheelPivot, strip, m, saveKey, cache, wallsIndicator, spinIndicator, wallsLit: false,
            ...dressStation(root,-s*sx,mover), pattern: -1, win: 0,
            dirty: false, stale: true, restock: true, aim: 0, ghosts: [],
            wheelAngle: 0, wheelFrom: 0, wheelTo: 0, wheelT: 1, wheelResult: null, lastTickSeg: 0, spins: [],
            stripOut: 0, stripHold: 0
        };
    }

    const cabinets = PUSHER_SITES.map(site => {
        const root = group(world, `CC Token Pusher ${site.id}`);
        root.setLocalPosition(site.x, 0, site.z);
        const cab = { site, x: site.x, z: site.z, root, dist: Infinity, stations: [] };
        // The glass: a clear pane leaning in on every side, just inside the frame.
        const y0 = BASE_TOP + .03, y1 = HEAD_Y, o = .025;
        const panes = [];
        for (const s of [1, -1]) {
            const a0 = fx(y0) - PT, a1 = fx(y1) - PT, z0 = s * (fx(y0) - o), z1 = s * (fx(y1) - o);
            panes.push([[-a0, y0, z0], [a0, y0, z0], [a1, y1, z1], [-a1, y1, z1]]);
            panes.push([[z0, y0, -a0], [z0, y0, a0], [z1, y1, a1], [z1, y1, -a1]]);
        }
        cab.glass = quads(root, "Pusher glass", glass, panes);
        // Between each face's two stations: a divider up to the walls' height.
        for (const s of [1, -1]) {
            const z0 = s * (ST_Z + backZ), z1 = s * (ST_Z + FRONT);
            box(root, "Pusher centre divider", red, -.115, .115, BASE_TOP, FLOOR + .42, Math.min(z0, z1), Math.max(z0, z1));
            box(root, "Pusher divider cap", chrome, -.117, .117, FLOOR + .42, FLOOR + .428, Math.min(z0, z1), Math.max(z0, z1));
        }
        // Lights under the header, one over each face, on for the nearest machine only.
        cab.lamps = [1, -1].map(s => {
            const lamp = new Entity("Pusher interior light");
            lamp.addComponent("light", { type: "omni", color: new Color(1, .93, .82), range: 1.5, intensity: 2.6, castShadows: false });
            lamp.setLocalPosition(0, HEAD_Y - .12, s * .42);
            lamp.enabled = false;
            root.addChild(lamp);
            return lamp;
        });
        cab.rotor = beacon(root);
        cab.stations = STATIONS.map((_, q) => buildStation(cab, q));
        return cab;
    });
    const stations = cabinets.flatMap(c => c.stations);
    const fill = new Entity("Pusher playfield fill light");
    fill.addComponent("light", { type: "omni", color: new Color(1, .96, .9), range: 1, intensity: 2.2, castShadows: false });
    fill.enabled = false;
    world.addChild(fill);

    // ---- The shell model: loaded once, placed at each site, its art swapped for ours, then merged ---------
    const asset = new Asset("CC Token Pusher cabinet", "container", { url: modelUrl, filename: "circus-pusher.glb" });
    const artFor = { "Art side": sideMat, "Art header": plateMat, "Art tower": towerMat, "Art jackpot": signMat, "Bulbs A": bulbA, "Bulbs B": bulbB };
    const loaded = fetchModel(modelUrl).then(blob => new Promise((resolve, reject) => {
        asset.file = { url: blob, filename: "circus-pusher.glb" };
        asset.once("error", reject);
        asset.once("load", () => {
            for (const cab of cabinets) {
                const model = asset.resource.instantiateRenderEntity();
                cab.root.addChild(model);
                for (const r of model.findComponents("render")) {
                    for (const mi of r.meshInstances) {
                        const art = artFor[mi.material?.name];
                        if (art) { mi.material = art; if (art !== signMat) r.castShadows = false; }
                    }
                }
                const keep = new Set(cab.stations.flatMap(st => st.movers));
                batchStatic(app, `CC Token Pusher ${cab.site.id} static`, [model, ...cab.stations.map(st => st.root)], e => keep.has(e));
            }
            resolve();
        });
        app.assets.add(asset);
        app.assets.load(asset);
    }));

    // ---- Saves --------------------------------------------------------------------------------------------
    let saveIn = 4;
    try { localStorage.removeItem("crackshot.pusher.testTickets"); } catch {}   // the prototype's test bank
    function save(all = false) {
        try {
            for (const st of stations) if (st.dirty || all && st.m.played) { st.dirty = false; localStorage.setItem(st.saveKey, JSON.stringify(saveMachine(st.m))); }
        } catch {}
    }

    // ---- Ticket wallet ------------------------------------------------------------------------------------
    // Printed tickets not yet paid in wait in `owed`, kept on this device per handle, so a closed tab or a dropped
    // connection loses none: they are paid the next time the wallet can be reached.
    let buying = false, paying = false, owed = 0, payIn = 0, capNoted = false;
    const scores = () => { try { return getScores() || null; } catch { return null; } };
    const balance = () => scores()?.account?.wallet?.balance ?? 0;
    const owedKey = () => OWED_PREFIX + (scores()?.handle || "").toLowerCase();
    function readOwed() {
        try { const n = Number(localStorage.getItem(owedKey())); owed = Number.isSafeInteger(n) && n > 0 ? n : 0; } catch { owed = 0; }
    }
    function setOwed(n) {
        owed = Math.max(0, n);
        try { if (owed) localStorage.setItem(owedKey(), String(owed)); else localStorage.removeItem(owedKey()); } catch {}
    }
    async function payOwed() {
        const sb = scores();
        if (paying || owed <= 0 || !sb?.handle || !sb.pusher) return;
        paying = true;
        const n = Math.min(owed, PUSHER.maxCashout);
        const r = await sb.pusher("cashout", n).catch(() => ({ ok: false, offline: true }));
        paying = false;
        if (r.offline) { payIn = 10; return; }        // try again later; nothing is lost
        setOwed(owed - n);
        if (!r.ok) console.warn("Pusher tickets were not paid:", r.error);
        else if (r.result?.outcome?.refused && !capNoted) { capNoted = true; if (active) toast("Pusher payout limit reached", 2.4); }
        paintHud();
    }
    const onHide = () => save();
    window.addEventListener("pagehide", onHide);

    // ---- HUD ---------------------------------------------------------------------------------------------
    const host = document.createElement("div");
    document.body.append(host);
    const ui = host.attachShadow({ mode: "open" });
    ui.innerHTML = `<style>
        :host{all:initial}
        [hidden]{display:none!important}
        .wrap{position:fixed;inset:0;pointer-events:none;font:600 15px/1.35 system-ui,Segoe UI,sans-serif;color:#fff3d0;z-index:40}
        .panel{position:absolute;left:18px;top:18px;background:rgba(14,20,51,.86);border:2px solid #e8b64a;border-radius:10px;padding:12px 16px;min-width:230px;box-shadow:0 6px 24px rgba(0,0,0,.45)}
        .mirror .panel{left:auto;right:18px;transform-origin:top right}
        h2{margin:0 0 2px;font:400 26px/1 Sancreek,Georgia,serif;color:#ffd760;letter-spacing:.5px}
        .tag{font-size:11px;letter-spacing:1.5px;color:#f39a9a;margin-bottom:8px}
        .row{display:flex;justify-content:space-between;gap:16px}
        .row b{color:#fff;font-variant-numeric:tabular-nums}
        .pips{display:inline-flex;gap:5px;vertical-align:middle}
        .pip{width:12px;height:12px;border-radius:50%;border:2px solid #cfd4da;box-sizing:border-box}
        .pip.on{background:#e8eef4;box-shadow:0 0 6px #fff}
        .walls{color:#5cf08a}
        .help{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);background:rgba(14,20,51,.82);border-radius:8px;padding:8px 16px;white-space:nowrap;font-size:14px}
        .toast{max-width:230px;text-align:center;font:400 21px/1.2 Sancreek,Georgia,serif;color:#ffd760;text-shadow:0 3px 0 #7a1010,0 0 18px rgba(0,0,0,.6);opacity:0;transition:opacity .25s;overflow-wrap:anywhere}
        .toast.show{opacity:1;margin-top:8px}
        @media(max-aspect-ratio: 17/10){.panel{transform:scale(.72);transform-origin:top left}}
        @media(max-width:850px){.help{width:90%;text-align:center;white-space:normal;font-size:12px;bottom:5px}.panel{left:5px;top:5px;transform:scale(.6)}}
    </style>
    <div class="wrap" id="wrap" hidden>
        <div class="panel">
            <h2>CC Token Pusher</h2>
            <div class="tag" id="tag"></div>
            <div class="row">Your tickets <b id="bank"></b></div>
            <div class="row">Tokens in hand <b id="hand"></b></div>
            <div class="row">Payout <span class="pips" id="pips"></span></div>
            <div class="row">Won this visit <b id="won"></b></div>
            <div class="row">Jackpot <b id="jackpot"></b></div>
            <div class="row walls" id="wallsRow" hidden>Walls Up <b id="walls"></b></div>
            <div class="row">Payout this session <b id="sessRate"></b></div>
            <div class="row">Payout lifetime <b id="rate"></b></div>
            <div class="toast" id="toast"></div>
        </div>
        <div class="help" id="help"></div>
    </div>`;
    const $ = id => ui.getElementById(id);
    const hud = { wrap: $("wrap"), tag: $("tag"), bank: $("bank"), hand: $("hand"), pips: $("pips"), won: $("won"), jackpot: $("jackpot"),
        wallsRow: $("wallsRow"), walls: $("walls"), rate: $("rate"), sessRate: $("sessRate"), help: $("help"), toast: $("toast") };
    hud.pips.innerHTML = "<i class=pip></i>".repeat(R.perTicket);
    hud.help.textContent = "A / D or mouse to aim  ·  Space or click to drop a token  ·  T puts a ticket in  ·  Esc to step away";
    let toastTimer = 0;
    function toast(text, seconds = 1.8) { hud.toast.textContent = text; hud.toast.classList.add("show"); toastTimer = seconds; }
    const last = {};
    function setText(el, v) { const s = String(v); if (last[el.id] !== s) { last[el.id] = s; el.textContent = s; } }
    function paintHud() {
        if (!cur) return;
        const m = cur.m;
        setText(hud.tag, `STATION ${cur.num} · 1 TICKET = ${R.perTicket} TOKENS`);
        setText(hud.bank, (balance() + owed).toLocaleString("en-US") + (buying ? " …" : ""));
        setText(hud.hand, m.tokens);
        setText(hud.won, won + (won === 1 ? " ticket" : " tickets"));
        setText(hud.jackpot, m.jackpot + " tickets");
        // Tickets back per ticket in: since the player stepped up (the session), and over the station's whole life.
        const pct = (out, inn) => inn ? Math.round(out / inn * 100) + "%" : "–";
        setText(hud.sessRate, pct(m.ticketsOut - sessOut, m.ticketsIn - sessIn));
        setText(hud.rate, pct(m.ticketsOut, m.ticketsIn));
        hud.wallsRow.hidden = !blockersUp(m.board);
        if (blockersUp(m.board)) setText(hud.walls, m.board.wallsUp ? m.board.wallsUp + " drops" : Math.ceil(m.board.wallsUntil - m.board.time) + "s");
        if (last.pips !== m.pips) { last.pips = m.pips; [...hud.pips.children].forEach((p, i) => p.classList.toggle("on", i < m.pips)); }
    }

    // ---- Play state --------------------------------------------------------------------------------------
    let active = false, blend = 0, aimVel = 0, mouseAim = false, mouse = null, dropWait = 0, won = 0, sessIn = 0, sessOut = 0;
    let cur = null, nearSt = null, bulbClock = 0, bulbPhase = -2;
    const held = new Set();
    const keyAbort = new AbortController();
    window.addEventListener("keyup", e => held.delete(e.code), { signal: keyAbort.signal });
    window.addEventListener("blur", () => held.clear(), { signal: keyAbort.signal });
    const sfxGap = { prize: 0, drive: 0, slot: 0, land: 0, tray: 0, ticket: 0 };

    // A ticket in: the wallet takes it first, then the tokens drop into the hand. `then` runs after, if still playing.
    function insert(then = null) {
        const sb = scores(), st = cur;
        if (buying || !st) return;
        const no = text => { audio.sfx("buzzer", { vel: .4 }); toast(text, 2); paintHud(); };
        if (!sb?.handle || !sb.pusher) return no("Pick a handle to play for tickets");
        if (balance() < 1) return no("No tickets · win some at the booths");
        buying = true; paintHud();
        sb.pusher("buy").catch(() => ({ ok: false, offline: true })).then(r => {
            buying = false;
            if (!r.ok) return no(r.offline ? "The ticket counter can't be reached" : r.error || "That didn't go through");
            insertTicket(st.m); st.dirty = true;
            audio.sfx("cardClick", { vel: .6 });
            paintHud();
            if (then && active && cur === st) then();
        });
    }
    // The wheel spins first; the bonus tokens it pays wait until it stops. A spin while one is turning waits.
    function startWheel(st, spin) {
        st.m.queueWait = Math.max(st.m.queueWait, WHEEL_TIME + .2);
        if (st.wheelT < 1) { st.spins.push(spin); return; }
        const n = R.wheel.length, step = 360 / n;
        const now = ((st.wheelAngle % 360) + 360) % 360, target = spin.seg * step;
        st.wheelFrom = st.wheelAngle; st.wheelTo = st.wheelAngle + 3 * 360 + ((target - now + 360) % 360); st.wheelT = 0;
        if (st === cur && active) audio.sfx("pusherWheel");
        st.wheelResult = spin; st.lastTickSeg = Math.floor(st.wheelAngle / step);
    }
    function dropOne() {
        if (dropWait > 0 || !cur) return;
        if (cur.m.tokens <= 0) return insert(dropOne);
        const res = dropToken(cur.m, cur.aim);
        if (!res) return;
        dropWait = DROP_GAP; cur.dirty = true;
        audio.sfx("pusherFeed");
        if (res.gate) {
            cur.ghosts.push({ x: res.x, y: chuteY - FLOOR - .01, vy: 0 });
            audio.sfx("bonusPing", { vel: .8, delay: .12 });
            startWheel(cur, res.spin);
        }
        paintHud();
    }
    function announce(spin) {
        const v = spin.value;
        const big = spin.jackpot || v === "50¢" || v === "GOLD" || v >= 5;
        const label = v === "WALLS" ? "WALLS UP!" : v === "50¢" ? "50¢ DROP · 10 AT THE EDGE" :
            v === "GOLD" ? "GOLD TOKEN!" : v + (v === 1 ? " BONUS TOKEN" : " BONUS TOKENS");
        toast(spin.jackpot ? "JACKPOT · " + spin.tickets + " TICKETS! " + label : label, big ? 3 : 1.8);
        if (big) audio.sfx("pusherFanfare", { vel: .85, jackpot: spin.jackpot });
        else audio.sfx(v === "WALLS" ? "raceBell" : "winSmall", { vel: .7 });
    }

    // ---- Tokens to the instance buffers ------------------------------------------------------------------
    const local = new Mat4(), out = new Mat4(), q = new Quat(), qs = new Quat(), qt = new Quat();
    const p = new Vec3(), axis = new Vec3(), ONE = new Vec3(1, 1, 1), DOUBLE = new Vec3(2, 1, 2);
    function put(buf, max, world, x, y, z, spin, tilt, tiltAxis, scale = ONE) {
        if (buf.count >= max) return;
        qs.setFromAxisAngle(Vec3.UP, spin * 57.29578);
        if (tilt) { axis.set(Math.cos(tiltAxis), 0, -Math.sin(tiltAxis)); qt.setFromAxisAngle(axis, tilt * 57.29578); q.mul2(qt, qs); }
        else q.copy(qs);
        p.set(x, y, z);
        local.setTRS(p, q, scale);
        out.mul2(world, local);
        buf.data.set(out.data, buf.count * 16);
        buf.count++;
    }
    // A station's tokens in world space; kept until its board moves again.
    function cacheStation(st) {
        const w = st.root.getWorldTransform(), c = st.cache, ht = S.t / 2;
        for (const kind of KINDS) c[kind].count = 0;
        for (const k of st.m.board.tokens) {
            if (k.state === 2 || k.y < -.14) continue;
            const edgeLift = k.edge ? (S.r - ht) * Math.sin(Math.abs(k.tilt)) : 0;
            const [x, y, z] = toLocal(k.x, k.d, k.y + ht + edgeLift), kind = k.half ? "half" : k.gold ? "gold" : k.star ? "star" : k.prize || "silver";
            put(c[kind], MAX_PER[kind], w, x, y, z, k.half ? 0 : k.spin, k.tilt, k.tiltAxis, k.half ? DOUBLE : ONE);
        }
        for (const g of st.ghosts) { const [x, y, z] = toLocal(g.x, S.wall - S.r - .01, g.y); put(c.silver, MAX_PER.silver, w, x, y, z, 0, 0, 0); }
        st.stale = false;
    }
    let shownKey = "", chuteShown = false;
    function drawTokens(shown) {
        const chuteOn = active && (cur.m.tokens > 0 || balance() > 0) && dropWait <= 0;
        let changed = chuteOn || chuteShown;
        for (const st of shown) if (st.stale) { cacheStation(st); changed = true; }
        const key = shown.map(st => st.cab.site.id + st.q).join();
        if (key !== shownKey) { shownKey = key; changed = true; }
        chuteShown = chuteOn;
        if (!changed) return;
        for (const kind of KINDS) {
            const b = shared[kind];
            b.count = 0;
            for (const st of shown) {
                const c = st.cache[kind], n = Math.min(c.count, b.max - b.count);
                if (n > 0) { b.data.set(c.data.subarray(0, n * 16), b.count * 16); b.count += n; }
            }
        }
        // The next token waits in the chute while there is one to drop.
        if (chuteOn) put(shared.silver, shared.silver.max, cur.root.getWorldTransform(), cur.aim, chuteY - .006, dropZ, 0, 0, 0);
        for (const kind of KINDS) {
            const b = shared[kind];
            b.mi.instancingCount = b.count;
            if (b.count) b.vb.setData(b.data);
            b.e.enabled = b.count > 0;
        }
    }

    // ---- Per frame ---------------------------------------------------------------------------------------
    const ran = new Set();
    function tick(dt, player) {
        dt = Math.min(dt, .1);
        blend = Math.max(0, Math.min(1, blend + (active ? dt : -dt) / .45));
        let nearest = null;
        for (const c of cabinets) {
            c.dist = Math.hypot(player.x - c.x, player.z - c.z);
            if (!nearest || c.dist < nearest.dist) nearest = c;
        }
        for (const c of cabinets) { const on = c === nearest && c.dist < LIGHT_RANGE; c.lamps.forEach(l => { if (l.enabled !== on) l.enabled = on; }); }
        if (fill.enabled !== active) fill.enabled = active;

        // Aim: keys glide the chute, the mouse puts it under the cursor.
        if (active) {
            const dir = (held.has("KeyD") || held.has("ArrowRight") ? 1 : 0) - (held.has("KeyA") || held.has("ArrowLeft") ? 1 : 0);
            if (dir) { mouseAim = false; aimVel = Math.max(-.5, Math.min(.5, aimVel + dir * dt * 2.2)); }
            else aimVel *= Math.exp(-dt * 14);
            cur.aim = Math.max(-lim, Math.min(lim, cur.aim + aimVel * dt));
            if (Math.abs(cur.aim) >= lim) aimVel = 0;
            if (held.has("Space") || held.has("Enter")) dropOne();
        }
        dropWait -= dt;

        // Which boards run: the one being played; else the two on the face of the nearest machine that the
        // player is looking at. The rest hold still until someone comes by.
        ran.clear();
        if (active) ran.add(cur);
        else if (nearest && nearest.dist < SIM_RANGE) {
            const face = player.z >= nearest.z ? 1 : -1;
            for (const st of nearest.stations) if (st.s === face) ran.add(st);
        }
        sfxGap.prize -= dt;
        sfxGap.drive -= dt; sfxGap.slot -= dt;
        sfxGap.land -= dt; sfxGap.tray -= dt; sfxGap.ticket -= dt;
        for (const st of ran) {
            const o = runMachine(st.m, dt);
            const walls = blockersUp(st.m.board);
            if (walls !== st.wallsLit) {
                st.wallsLit = walls; st.wallsIndicator.enabled = walls;
                if (walls && active && st === cur) audio.sfx("raceBell", {vel: .7});
            }
            st.stale = true;
            if (o.tray) st.win = o.tickets ? 1.6 : .7;
            if (o.tray || o.slot || o.bonusDrops) st.dirty = true;
            for (const spin of o.spins) startWheel(st, spin);
            if (st === cur && active) {
                const stroke = st.m.board.time * 2 / S.period;
                const speed = Math.abs(Math.sin(Math.PI * stroke));
                if (sfxGap.drive <= 0) {
                    audio.sfx("pusherDrive", { vel: .18 + .44 * speed, pitch: .75 + speed * .45 });
                    sfxGap.drive = .26;
                }
                if (Math.floor(stroke) !== st.stroke) {
                    if (st.stroke != null) audio.sfx("pusherStop", { vel: .55 });
                    st.stroke = Math.floor(stroke);
                }
                if (o.bonusDrops) audio.sfx("pusherFeed", { vel: .5 });
                if (o.slot && sfxGap.slot <= 0) { audio.sfx("pusherSlot"); sfxGap.slot = .16; }
                if (o.lands && sfxGap.land <= 0) { audio.sfx("pusherCoin", { vel: .56 }); sfxGap.land = .09; }
                if (o.tray && sfxGap.tray <= 0) { audio.sfx("pusherTray", { vel: Math.min(.85,.48+.09*o.tray) }); sfxGap.tray = .13; }
                const prize = o.gold * R.goldPays + o.halves * R.halfPays + o.colored;
                if (prize) {
                    toast((o.halves ? "50¢ · " : "") + "+" + prize + " TICKETS");
                    if (sfxGap.prize <= 0) {
                        audio.sfx("pusherPrize", { vel: .9, big: prize >= 10 });
                        sfxGap.prize = .42;
                    }
                }
                if (o.stars) audio.sfx("bonusPing", { vel: .7 });
            }
        }
        // Tickets come out of the dispenser for whoever is playing; a station holds what it won until then.
        if (active) {
            const got = collectTickets(cur.m);
            if (got) {
                setOwed(owed + got); won += got; cur.dirty = true; payIn = Math.min(payIn, 1.5);
                cur.stripOut = Math.min(.09, cur.stripOut + .03 * got); cur.stripHold = 1.4;
                if (sfxGap.ticket <= 0) { audio.sfx("ticketPrint", { vel: .6 }); sfxGap.ticket = .35; }
            }
        }

        // Moving parts of the stations close enough to see.
        const shown = [];
        for (const c of cabinets) {
            if (c.dist > DETAIL_RANGE && !(active && cur.cab === c)) continue;
            if (!steady?.matches) c.rotor.rotateLocal(0,dt*(c.stations.some(st=>st.win>0 || st.wheelT<1)?420:125),0);
            for (const st of c.stations) {
                chase(st,dt);
                shown.push(st);
                for (let i = st.ghosts.length - 1; i >= 0; i--) {
                    const g = st.ghosts[i];
                    g.vy -= 9.81 * dt; g.y += g.vy * dt; st.stale = true;
                    if (g.y < gateY - FLOOR - .012) st.ghosts.splice(i, 1);
                }
                if (st.wheelT < 1) {
                    st.wheelT = Math.min(1, st.wheelT + dt / WHEEL_TIME);
                    const e = 1 - Math.pow(1 - st.wheelT, 3), stepDeg = 360 / R.wheel.length;
                    st.wheelAngle = st.wheelFrom + (st.wheelTo - st.wheelFrom) * e;
                    const seg = Math.floor(st.wheelAngle / stepDeg);
                    if (seg !== st.lastTickSeg) { st.lastTickSeg = seg; if (st === cur && active) audio.sfx("tick", { vel: .25 }); }
                    st.wheelPivot.setLocalEulerAngles(0, 0, st.wheelAngle);
                    if (st.wheelT === 1) {
                        st.win = 1.6;
                        if (st.wheelResult && st === cur && active) announce(st.wheelResult);
                        st.wheelResult = null;
                        if (st.spins.length) startWheel(st, st.spins.shift());
                    }
                }
                st.spinIndicator.enabled = st.wheelT < 1;
                if (ran.has(st)) {
                    const push = pusherAt(S, st.m.board.time);
                    st.pusher.setLocalPosition(0, FLOOR, FRONT - push.face);
                    st.gate.setLocalPosition(gateAt(R, st.m.board.time), gateY, dropZ);
                    const up = blockersUp(st.m.board);
                    for (const r of st.rails) if (r.enabled !== up) r.enabled = up;
                }
                if (st === cur) st.chute.setLocalPosition(st.aim, chuteY, dropZ);
                if (st.stripOut > 0) {
                    st.stripHold -= dt;
                    if (st.stripHold <= 0) st.stripOut = Math.max(0, st.stripOut - dt * .08);
                    st.strip.enabled = st.stripOut > 0;
                    st.strip.setLocalScale(.07, .004, Math.max(.001, st.stripOut));
                    st.strip.setLocalPosition(0, SLOT_Y, SLOT_Z + st.stripOut / 2);
                }
            }
        }
        // The window bulbs chase in two sets (all lit for players who asked for less motion).
        bulbClock += dt;
        const phase = steady?.matches ? -1 : Math.floor(bulbClock / .4) % 2;
        if (phase !== bulbPhase && nearest && nearest.dist < LIGHT_RANGE) {
            bulbPhase = phase;
            bulbA.emissiveIntensity = phase === 1 ? .5 : 3; bulbB.emissiveIntensity = phase === 0 ? .5 : 3;
            bulbA.update(); bulbB.update();
        }
        drawTokens(shown);
        if (toastTimer > 0 && (toastTimer -= dt) <= 0) hud.toast.classList.remove("show");
        if (owed > 0 && !paying && (payIn -= dt) <= 0) { payIn = 1.5; payOwed(); }
        if (active) paintHud();
        if ((saveIn -= dt) <= 0) { saveIn = 4; save(); }
    }

    // ---- Camera ------------------------------------------------------------------------------------------
    const eye = new Vec3(), at = new Vec3(), p0 = new Vec3(), q0 = new Quat(), q1 = new Quat(), tmp = new Vec3();
    let viewSt = null;
    const worldOf = (st, x, y, z, outV) => st.root.getWorldTransform().transformPoint(tmp.set(x, y, z), outV);
    // The attendant restocks a board once nobody is watching: after the player leaves it (or loads the page),
    // the first frame it is out of sight, a board down to fewer than 3 prize stacks is built back up to 5,
    // and one down to fewer than 4 gold coins has plain coins on the pile turned gold until it has 4.
    const toBoard = new Vec3();
    function restock(camera) {
        const cam = camera.getPosition(), fwd = camera.forward;
        for (const st of stations) {
            if (!st.restock || active && st === cur) continue;
            worldOf(st, 0, FLOOR, 0, toBoard).sub(cam);
            const dist = toBoard.length();
            if (dist < DETAIL_RANGE && toBoard.dot(fwd) > .25 * dist) continue;     // still in view
            st.restock = false;
            const built = refillStacks(st.m.board), gilded = refillGold(st.m.board);
            if (built || gilded) { st.stale = true; st.dirty = true; }
        }
    }
    function view(camera) {
        restock(camera);
        if (blend <= 0 || !viewSt) return;
        const k = blend * blend * (3 - 2 * blend);
        p0.copy(camera.getPosition()); q0.copy(camera.getRotation());
        const fov0 = camera.camera.fov;
        worldOf(viewSt, 0, FLOOR + .52, .82, eye);
        worldOf(viewSt, 0, FLOOR + .15, -.01, at);
        camera.setPosition(eye); camera.lookAt(at);
        q1.copy(camera.getRotation());
        p0.lerp(p0, eye, k);
        q0.slerp(q0, q1, k);
        camera.setPosition(p0); camera.setRotation(q0);
        camera.camera.fov = fov0 + (44 - fov0) * k;
        // The mouse puts the chute under the cursor: project the rail's ends to the screen.
        if (active && mouseAim && mouse) {
            const sl = camera.camera.worldToScreen(worldOf(cur, -lim, chuteY, dropZ, eye), new Vec3());
            const sr = camera.camera.worldToScreen(worldOf(cur, lim, chuteY, dropZ, eye), new Vec3());
            if (Math.abs(sr.x - sl.x) > 4) cur.aim = Math.max(-lim, Math.min(lim, -lim + 2 * lim * (mouse.x - sl.x) / (sr.x - sl.x)));
        }
    }

    // ---- What booth.js calls -----------------------------------------------------------------------------
    // Standing on the walkway in front of a station's glass, about an arm's length back.
    function pick(player) {
        let best = null, bd = Infinity;
        for (const c of cabinets) {
            if (c.dist > 4 && Math.hypot(player.x - c.x, player.z - c.z) > 4) continue;
            for (const st of c.stations) {
                const across = Math.abs(player.x - (c.x + st.sx * ST_X)), out = st.s * (player.z - c.z);
                if (across < ST_X && out > BLOCK - .05 && out < 2.4 && across + out < bd) { bd = across + out; best = st; }
            }
        }
        return best;
    }
    const near = player => !active && !!(nearSt = pick(player));
    function enter() {
        if (active || !nearSt) return;
        hud.wrap.classList.toggle("mirror",nearSt.s*nearSt.sx>0);
        for (const st of nearSt.cab.stations) st.payTable.enabled = st === nearSt || st.s !== nearSt.s;
        nearSt.stroke = null;
        cur = viewSt = nearSt; active = true; won = 0; sessIn = cur.m.ticketsIn; sessOut = cur.m.ticketsOut; aimVel = 0; mouseAim = false;
        if (document.pointerLockElement) document.exitPointerLock?.();
        held.clear(); hud.wrap.hidden = false; readOwed(); paintHud();
        scores()?.refreshAccount?.().then(paintHud, () => {});
        audio.sfx("cardClick", { vel: .5 });
    }
    function leave() {
        if (!active) return;
        for (const st of cur.cab.stations) st.payTable.enabled = true;
        active = false; held.clear(); hud.wrap.hidden = true; toastTimer = 0; hud.toast.classList.remove("show");
        cur.dirty = true; cur.restock = true; save(); payOwed();
    }
    function key(e) {
        if (!active) return false;
        const c = e.code;
        if (c === "Escape" || c === "KeyQ") { leave(); e.preventDefault(); return true; }
        if (["KeyA", "KeyD", "ArrowLeft", "ArrowRight", "Space", "Enter"].includes(c)) {
            held.add(c); e.preventDefault();
            if ((c === "Space" || c === "Enter") && !e.repeat) dropOne();
            return true;
        }
        if (c === "KeyT" && !e.repeat) { insert(); return true; }
        if (["KeyW", "KeyS", "ArrowUp", "ArrowDown", "KeyE", "KeyR", "ShiftLeft", "ShiftRight"].includes(c)) { e.preventDefault(); return true; }
        return false;   // M (music), Tab (locker) and the rest stay with the midway
    }
    function pointer(e) {
        if (!active) return;
        const b = device.canvas.getBoundingClientRect();
        mouse = { x: e.clientX - b.left, y: e.clientY - b.top };
        mouseAim = true;
    }
    function click() { if (active) dropOne(); }

    const blockBoxes = cabinets.map(c => [c.x - BLOCK, c.x + BLOCK, c.z - BLOCK, c.z + BLOCK]);
    function destroy() {
        save();
        window.removeEventListener("pagehide", onHide);
        keyAbort.abort();
        host.remove();
        for (const b of Object.values(shared)) { b.e.destroy(); b.vb.destroy(); }
        for (const c of cabinets) c.root.destroy();
        fill.destroy();
        app.assets.remove(asset); asset.unload();
        owned.meshes.forEach(mesh => mesh.destroy());
        owned.materials.forEach(mat => mat.destroy());
        owned.textures.forEach(t => t.destroy());
    }
    return {
        title: "CC Token Pusher",
        get stationTitle() { return nearSt ? `CC Token Pusher · Station ${nearSt.num}` : "CC Token Pusher"; },
        blockBoxes, sites: PUSHER_SITES, cabinets, stations, loaded,
        get active() { return active; }, get blend() { return blend; }, get station() { return cur; },
        near, enter, leave, key, pointer, click, tick, view, destroy,
        get machine() { return cur?.m ?? null; }, get bank() { return balance(); }, get owed() { return owed; }
    };
}
