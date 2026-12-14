// Knock-Out, the paper punch board (wallet id "punch"): a 3.7 m stand-up board of 20 paper seals on a back-lit
// panel. Model: Assets/Ticket Arcade/build_punch.py. The player stakes 3 tickets and picks a seal (point at it, or
// the arrow keys). A red boxing glove on a gantry rides over to it, winds up and punches the paper through: the seal
// bursts into six petals that fold into the cup, and the slip at the bottom of the cup shows what it held. Then the
// panel lights every other square with what its seal hid. The value comes from the wallet (big-top.mjs "punch"):
// 10 blanks, 6 × 2, 3 × 6, 1 × 24 on each fresh board.
import modelUrl from "./models/arcade-punch.glb?url";
import { Quat, Vec3 } from "playcanvas";
import { lettering, star } from "./big-top-print.js";

// ---- numbers mirrored from build_punch.py
const P = .30, R = .105, Y_TOP = 2.1, PAPER_Z = -.004, PR = R * .95;
const PX0 = -.81, PX1 = .81, PY0 = .99, PY1 = 2.31;
const RAIL_Y = 2.5, PARK_X = .78, PARK_Y = 2.12, MAST0 = .22, SPRING_L = .1;
const STAKE = 3, PUNCH = -.18, WIND = .06;
const cell = k => [(k % 5 - 2) * P, Y_TOP - Math.floor(k / 5) * P];
const BOARD = [...Array(10).fill(0), ...Array(6).fill(2), ...Array(3).fill(6), 24];
const VAL = {0: {bg: "#3a3550", ink: "#c9c4e0", word: "SO CLOSE"}, 2: {bg: "#1f5fd6", ink: "#ffffff", word: "WIN 2"}, 6: {bg: "#8a2ad6", ink: "#fff2a0", word: "WIN 6"}, 24: {bg: "#ffc21a", ink: "#7a1a00", word: "JACKPOT"}};
const ICON = ["#d6202e", "#1c3fae", "#e08a00", "#138a4a", "#b0208a"];
const SANS = "system-ui, sans-serif";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = u => u * u * (3 - 2 * u);
const lerp = (a, b, u) => a + (b - a) * u;

// ---- painted art
// the 20 paper seals (cells 0..19 of a 5 x 5 atlas) and the torn paper of the petals (cell 20)
function seals(g, w, h) {
    const cw = w / 5, ch = h / 5;
    for (let k = 0; k < 21; k++) {
        const x0 = (k % 5) * cw, y0 = Math.floor(k / 5) * ch, cx = x0 + cw / 2, cy = y0 + ch / 2;
        const grd = g.createRadialGradient(cx, cy, cw * .05, cx, cy, cw * .55);
        grd.addColorStop(0, "#fffaf0"); grd.addColorStop(1, "#efe4cc");
        g.fillStyle = grd; g.fillRect(x0, y0, cw, ch);
        g.fillStyle = "#b8a07a18";                             // paper fibres
        for (let i = 0; i < 30; i++) g.fillRect(x0 + (i * 37 + k * 11) % cw, y0 + (i * 53 + k * 7) % ch, 6 + i % 9, 1.4);
        if (k === 20) continue;
        const col = ICON[k % 5];
        g.strokeStyle = col; g.lineWidth = cw * .035; g.beginPath(); g.arc(cx, cy, cw * .42, 0, 7); g.stroke();
        g.lineWidth = cw * .012; g.beginPath(); g.arc(cx, cy, cw * .36, 0, 7); g.stroke();
        star(g, cx, cy - ch * .06, cw * .22, col);
        g.font = "900 " + Math.round(cw * .2) + "px " + SANS; g.textAlign = "center"; g.textBaseline = "middle";
        g.lineWidth = cw * .03; g.strokeStyle = "#fffaf0"; g.strokeText(String(k + 1), cx, cy + ch * .23);
        g.fillStyle = "#2a1a10"; g.fillText(String(k + 1), cx, cy + ch * .23);
    }
}
// the slip at the bottom of each cup (cell k of a 5 x 4 atlas): vals[k] is its value, or -1 while it is hidden
function slips(g, w, h, site, vals = null) {
    const cw = w / 5, ch = h / 4;
    for (let k = 0; k < 20; k++) {
        const x0 = (k % 5) * cw, y0 = Math.floor(k / 5) * ch, cx = x0 + cw / 2, cy = y0 + ch / 2;
        const v = vals ? vals[k] : -1;
        if (v < 0) { g.fillStyle = "#1a1830"; g.fillRect(x0, y0, cw, ch); continue; }
        const V = VAL[v];
        g.fillStyle = V.bg; g.fillRect(x0, y0, cw, ch);
        if (v === 24) for (let i = 0; i < 16; i++) {          // a sunburst behind the jackpot
            g.fillStyle = i % 2 ? "#ff8a00" : "#fff0a0"; g.beginPath(); g.moveTo(cx, cy);
            g.arc(cx, cy, cw * .7, i * Math.PI / 8, (i + 1) * Math.PI / 8); g.fill();
        }
        g.textAlign = "center"; g.textBaseline = "middle";
        if (v) {
            g.font = "900 " + Math.round(cw * (v === 24 ? .4 : .5)) + "px " + SANS;
            g.lineWidth = cw * .05; g.strokeStyle = v === 24 ? "#7a1a00" : "#10183a"; g.strokeText(String(v), cx, cy - ch * .07);
            g.fillStyle = V.ink; g.fillText(String(v), cx, cy - ch * .07);
            g.font = "900 " + Math.round(cw * .12) + "px " + SANS; g.fillStyle = V.ink; g.fillText(v === 24 ? "JACKPOT" : "TICKETS", cx, cy + ch * .28, cw * .8);
        } else {
            g.strokeStyle = "#8a84aa"; g.lineWidth = cw * .05; g.beginPath(); g.arc(cx, cy - ch * .06, cw * .2, .3, Math.PI - .3); g.stroke();   // a little frown
            g.fillStyle = "#8a84aa"; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * cw * .1, cy - ch * .2, cw * .035, 0, 7); g.fill(); }
            g.font = "900 " + Math.round(cw * .12) + "px " + SANS; g.fillStyle = V.ink; g.fillText("SO CLOSE", cx, cy + ch * .3, cw * .84);
        }
    }
}
// the back-lit blue panel round the holes: a lit square behind each seal, the cursor, chases, and after a punch
// what every other seal hid. hover: the seal under the cursor (-1 none); mode: "idle" | "aim" | "show";
// step: the chase step; hit: the punched seal; vals: the board's 20 values once known
function panel(g, w, h, site, hover = -1, mode = "idle", step = 0, hit = -1, vals = null) {
    const sx = w / (PX1 - PX0), sy = h / (PY1 - PY0);
    const X = x => (x - PX0) * sx, Y = y => (PY1 - y) * sy;
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, "#1438b8"); grd.addColorStop(1, "#0a1e70");
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) star(g, (i * 97) % w, (i * 61) % h, 3 + i % 3, "#ffffff18");
    for (let k = 0; k < 20; k++) {
        const [cx, cy] = cell(k), x = X(cx), y = Y(cy), half = P / 2 * sx - 4;
        let fill = "#163ea8", glow = 0;
        if (mode === "idle") glow = (k + step) % 4 === 0 ? 1 : 0;
        else if (mode === "aim") glow = k === hover ? 1 : (k % 5 + Math.floor(k / 5) + step) % 6 === 0 ? .35 : 0;
        if (mode === "show" && vals) { fill = k === hit ? VAL[vals[k]].bg : VAL[vals[k]].bg + "99"; glow = k === hit ? 1 : 0; }
        else if (glow) fill = k === hover ? "#ffe25a" : glow > .5 ? "#4fa8ff" : "#2a64d8";
        g.fillStyle = "#06103a"; g.fillRect(x - half - 3, y - half - 3, half * 2 + 6, half * 2 + 6);
        g.fillStyle = fill; g.fillRect(x - half, y - half, half * 2, half * 2);
        if (glow) { const r = g.createRadialGradient(x, y, half * .3, x, y, half * 1.1); r.addColorStop(0, "#ffffff66"); r.addColorStop(1, "#ffffff00"); g.fillStyle = r; g.fillRect(x - half, y - half, half * 2, half * 2); }
        // the corner number, and once the board is shown, what this seal hid
        g.textAlign = "left"; g.textBaseline = "top"; g.font = "800 " + Math.round(half * .26) + "px " + SANS;
        g.fillStyle = k === hover && mode === "aim" ? "#3a1a00" : "#ffffffcc"; g.fillText(String(k + 1), x - half + 4, y - half + 3);
        if (mode === "show" && vals) {
            g.textAlign = "center"; g.textBaseline = "bottom"; g.font = "900 " + Math.round(half * .27) + "px " + SANS;
            g.fillStyle = k === hit ? "#ffffff" : "#ffffffdd";
            g.fillText(vals[k] ? vals[k] + (vals[k] === 24 ? " ★" : "") : "—", x, y + half - 2);
        }
    }
}
function title(g, w, h) {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, "#e02a2a"); grd.addColorStop(1, "#9a0e18");
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) { g.fillStyle = i % 2 ? "#ffffff14" : "#00000010"; g.beginPath(); g.moveTo(w / 2, h * 1.4); g.arc(w / 2, h * 1.4, w, Math.PI + i * Math.PI / 18, Math.PI + (i + 1) * Math.PI / 18); g.fill(); }
    g.strokeStyle = "#ffd760"; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    for (const s of [-1, 1]) star(g, w / 2 + s * w * .41, h * .44, h * .24, "#ffd760");
    lettering(g, "KNOCK-OUT!", w / 2, h * .43, h * .56, w * .7, "#fff2a0");
    g.font = "900 " + Math.round(h * .15) + "px " + SANS; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffffff";
    g.fillText("PICK A SEAL · WE PUNCH IT · WIN WHAT'S INSIDE", w / 2, h * .84, w * .86);
}
function legend(g, w, h) {
    g.fillStyle = "#0e1a5a"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#ffd760"; g.lineWidth = 5; g.strokeRect(7, 7, w - 14, h - 14);
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffffff";
    g.font = "900 " + Math.round(h * .17) + "px " + SANS; g.fillText(STAKE + " TICKETS A PUNCH  ·  EVERY BOARD HOLDS", w / 2, h * .17, w * .9);
    [[24, "× 1"], [6, "× 3"], [2, "× 6"], [0, "× 10"]].forEach(([v, n], i) => {
        const cx = w * (.14 + i * .24), cy = h * .6, V = VAL[v];
        g.fillStyle = V.bg; g.fillRect(cx - w * .1, cy - h * .25, w * .2, h * .5);
        g.strokeStyle = "#ffffff55"; g.lineWidth = 3; g.strokeRect(cx - w * .1, cy - h * .25, w * .2, h * .5);
        g.fillStyle = V.ink; g.font = "900 " + Math.round(h * .22) + "px " + SANS;
        g.fillText(v ? String(v) : "BLANK", cx, cy - h * .06, w * .18);
        g.font = "800 " + Math.round(h * .11) + "px " + SANS; g.fillText(n + (v ? " · WIN " + v : ""), cx, cy + h * .15, w * .18);
    });
}
function sign(g, w, h) {
    g.fillStyle = "#b3141c"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#ffd760"; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18);
    lettering(g, "KNOCK-OUT", w / 2, h * .09, w * .13, w * .86, "#fff2a0");
    g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = "#ffffff";
    g.font = "900 " + Math.round(w * .14) + "px " + SANS; g.fillText(STAKE + " TICKETS", w / 2, h * .26);
    g.font = "700 " + Math.round(w * .055) + "px " + SANS; g.fillText("ONE PUNCH · FRESH BOARD EVERY PLAY", w / 2, h * .33, w * .86);
    [[24, "1 in 20"], [6, "3 in 20"], [2, "6 in 20"], [0, "10 in 20"]].forEach(([v, odds], i) => {
        const y = h * (.45 + i * .115), V = VAL[v];
        g.fillStyle = V.bg; g.fillRect(w * .08, y - w * .07, w * .08, w * .09);
        g.textAlign = "left"; g.fillStyle = "#ffffff"; g.font = "800 " + Math.round(w * .064) + "px " + SANS;
        g.fillText(v === 24 ? "JACKPOT" : v ? v + " SLIP" : "BLANK", w * .2, y - w * .015, w * .44);
        g.fillStyle = "#ffd0c8"; g.font = "600 " + Math.round(w * .046) + "px " + SANS; g.fillText(odds, w * .2, y + w * .04);
        g.textAlign = "right"; g.fillStyle = v ? "#fff2a0" : "#ffd0c8"; g.font = "900 " + Math.round(w * .075) + "px " + SANS; g.fillText(v ? "WIN " + v : "—", w * .92, y);
    });
    g.textAlign = "center"; g.fillStyle = "#fff2a0"; g.font = "italic 700 " + Math.round(w * .055) + "px Georgia, serif";
    g.fillText("Point at a seal to pick it", w / 2, h * .93);
}

export const punchBoard = {
    id: "punch", model: "arcade-punch", url: modelUrl,
    boxes: [[-1.25, 1.25, -.42, .78]],
    zone: [-1.1, 1.1, .78, 2.1],
    shared: {"Art seals": [640, 640, seals, .35], "Art title": [1024, 228, title, 1.0], "Art legend": [1024, 290, legend, .8], "Art sign": [330, 468, sign, .8]},
    own: {"Art panel": [648, 528, panel, .9], "Art slips": [480, 384, slips, 1.1]},
    make: rigPunch
};

function rigPunch(ctx) {
    const node = n => ctx.node(n);
    const sealNodes = [...Array(20)].map((_, k) => node("Seal " + k));
    const tear = node("Tear"), petals = [...Array(6)].map((_, j) => node("Petal " + j));
    const trolley = node("Trolley"), mast = node("Mast"), carriage = node("Carriage"), spring = node("Spring"), glove = node("Glove");
    const tearHome = tear.getLocalPosition().clone(), trolleyHome = trolley.getLocalPosition().clone();
    const carHome = carriage.getLocalPosition().clone(), gloveHome = glove.getLocalPosition().clone();
    const slipArt = ctx.art("Art slips"), panelArt = ctx.art("Art panel");
    // the petals' hinge axes, along the rim's tangent in the tear's frame
    const axes = petals.map((_, j) => { const a = (j + .5) * Math.PI / 3; return new Vec3(-Math.sin(a), Math.cos(a), 0); });
    const q = new Quat();

    // mode: idle (the board chases) → aim (pick a seal) → travel (the gantry rides over) → wind (the glove draws
    // back, and holds there until the wallet answers) → punch → reveal (the slip shows) → shown (the board tells
    // what the other seals hid) ; leave or the next start brings the glove home and a fresh board
    let mode = "idle", modeT = 0, out = null, show = null, hover = -1, pick = -1, hit = -1, vals = null;
    let gx = PARK_X, gy = PARK_Y, fromX = PARK_X, fromY = PARK_Y, dz = 0, tearAng = 0, tearVel = 0, tearOn = false, lastCol = -1;
    const set = m => { mode = m; modeT = 0; };
    const paint = (key, name, ...args) => { const k = JSON.stringify(args); if (key.v !== k) { key.v = k; ctx.repaint(name, ...args); } };
    const panelKey = {v: ""}, slipKey = {v: ""};

    function freshBoard() {
        sealNodes.forEach(s => s.setLocalScale(1, 1, 1));
        tear.setLocalPosition(tearHome); tearOn = false; tearAng = 0; tearVel = 0;
        petals.forEach(p => p.setLocalRotation(Quat.IDENTITY));
        hit = -1; vals = null;
        paint(slipKey, "Art slips", null);
    }
    function boardFor(k, n) {                                  // the other 19 values: the board's mix less the one punched
        const rest = BOARD.slice(); rest.splice(rest.indexOf(n), 1);
        for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
        rest.splice(k, 0, n);
        return rest;
    }
    function choose(k) {
        if (mode !== "aim" || k < 0 || k > 19) return;
        if (k !== hover) { hover = k; ctx.sound("tick", {vel: .25, pitch: 1 + (k % 5) * .06}); }
    }
    function punch() {
        if (mode !== "aim") return null;
        if (hover < 0) hover = 7;                               // nobody chose: the middle of the board
        pick = hover; fromX = gx; fromY = gy; set("travel"); lastCol = -1;
        ctx.sound("buttonPress", {vel: .5}); ctx.sound("clawWinch", {vel: .5, dur: 1.1});
        return {choice: pick};
    }
    function cellAt(ray) {                                      // the seal under a ray through the board's face
        const {o, d} = ray;
        if (Math.abs(d.z) < 1e-4) return -1;
        const t = (PAPER_Z - o.z) / d.z; if (t < 0) return -1;
        const x = o.x + d.x * t, y = o.y + d.y * t;
        let best = -1, bd = R * 1.45;
        for (let k = 0; k < 20; k++) { const [cx, cy] = cell(k), e = Math.hypot(x - cx, y - cy); if (e < bd) { bd = e; best = k; } }
        return best;
    }

    freshBoard();
    return {
        movers: [...sealNodes, tear, ...petals, trolley, mast, carriage, spring, glove],
        light: [0, 2.0, 1.4],
        action: "Punch it!",
        camera(aspect) {
            const vf = 44, t = Math.tan(vf * Math.PI / 360);
            const d = Math.max(2.35, 1.3 / (t * aspect));
            const z = mode === "reveal" || mode === "shown" ? clamp(modeT * 1.5, 0, 1) * (mode === "shown" ? 1 : .6) : 0;
            const [hx, hy] = hit >= 0 ? cell(hit) : [0, 1.65];
            return {eye: [lerp(0, hx * .5, z), lerp(1.7, hy + .1, z * .6), d - .9 * z], target: [lerp(0, hx * .7, z), lerp(1.66, hy, z * .7), 0], fov: vf};
        },
        start() {
            out = null; show = null; freshBoard(); set("aim"); hover = -1; pick = -1;
            ctx.sound("roundStart", {vel: .5}); ctx.sound("paperTear", {vel: .2, delay: .15});
            for (let i = 0; i < 5; i++) ctx.sound("paperDing", {vel: .18, step: i, delay: .25 + i * .07});
        },
        ready: () => mode === "aim",
        say(p) {
            if (p.phase === "aim") return hover < 0 ? "Point at a seal — or use the arrow keys" : "Seal #" + (hover + 1) + " — hit Punch it!";
            if (p.phase === "sending" || p.phase === "show") return mode === "travel" ? "The glove is on its way…" : mode === "wind" ? "Wind up…" : "KNOCK-OUT!";
            if (p.phase === "result" && out) return out.tickets >= 24 ? "JACKPOT! 24 tickets!" : out.tickets ? "Seal #" + (hit + 1) + " held " + out.tickets + " tickets!" : "Blank slip. So close — punch again?";
            return "";
        },
        choose,
        act: punch,
        key(code, p) {
            if (p.phase !== "aim" || mode !== "aim") return;
            const k = hover < 0 ? 7 : hover, c = k % 5, r = Math.floor(k / 5);
            if (code === "ArrowLeft") choose(r * 5 + (c + 4) % 5);
            else if (code === "ArrowRight") choose(r * 5 + (c + 1) % 5);
            else if (code === "ArrowUp") choose(((r + 3) % 4) * 5 + c);
            else if (code === "ArrowDown") choose(((r + 1) % 4) * 5 + c);
            else if (code === "Space" || code === "Enter" || code === "KeyF") { if (hover < 0) choose(7); else { const i = punch(); if (i) ctx.commit(i); } }
        },
        pointer(type, ray) {
            if (ray.phase !== "aim" || mode !== "aim") return;
            const k = cellAt(ray);
            if (type === "pointermove" && k >= 0) choose(k);
            if (type === "pointerdown" && k >= 0) {
                if (k !== hover) choose(k);
                const i = punch(); if (i) ctx.commit(i);
            }
        },
        result(o) { out = o; },
        done: () => mode === "shown" && modeT > .6,
        celebrate(n) {
            show = {t: 0, n};
            if (n >= 24) { ctx.sound("goldBell", {delay: .1}); ctx.sound("starFlourish", {delay: .45}); }
            else if (n > 0) ctx.sound("bonusPing", {delay: .1});
        },
        leave() { out = null; show = null; set("idle"); hover = -1; },
        update(dt, time, active) {
            modeT += dt;
            const phase = time + ctx.site.x * .37;
            if (mode === "aim" && modeT > 45 && ctx.playing?.phase === "aim") { const i = punch(); if (i) ctx.commit(i); }   // nobody leaves a stake hanging

            // ---- the gantry: where the glove wants to be in x, y and its punch stroke
            const [px, py] = pick >= 0 ? cell(pick) : [PARK_X, PARK_Y];
            if (mode === "travel") {
                const u = clamp(modeT / 1.1, 0, 1), e = ease(u);
                gx = lerp(fromX, px, e); gy = lerp(fromY, py, ease(clamp(modeT / 1.0, 0, 1)));
                const col = Math.round((gx + 2 * P) / P);
                if (col !== lastCol) { if (lastCol >= 0) ctx.sound("tick", {vel: .2, pitch: 1.2}); lastCol = col; }
                dz = 0;
                if (u >= 1) { set("wind"); ctx.sound("malletSwing", {vel: .4}); }
            } else if (mode === "wind") {
                gx = px; gy = py;
                dz = WIND * ease(clamp(modeT / .35, 0, 1)) + (modeT > .35 ? .004 * Math.sin(modeT * 40) : 0);   // a quiver while it waits
                if (out && modeT > .4) {
                    set("punch");
                    ctx.sound("sealPunch", {vel: .9}); ctx.sound("paperPunch", {vel: 1, p: 1});
                }
            } else if (mode === "punch") {
                const u = clamp(modeT / .09, 0, 1);
                dz = lerp(WIND, PUNCH, u * u);
                if (u >= .55 && !tearOn) {                       // the fist breaks the paper
                    hit = pick; vals = boardFor(hit, out.tickets);
                    sealNodes[hit].setLocalScale(0, 0, 0);
                    const [cx, cy] = cell(hit);
                    tear.setLocalPosition(cx, cy, PAPER_Z); tearOn = true; tearAng = 0; tearVel = -2400;
                    paint(slipKey, "Art slips", vals.map((v, k) => k === hit ? v : -1));
                    ctx.sound("paperTear", {vel: .9});
                }
                if (u >= 1) set("retract");
            } else if (mode === "retract") {
                dz = lerp(PUNCH, 0, ease(clamp(modeT / .45, 0, 1)));
                if (modeT > .55) {
                    set("reveal");
                    const n = out.tickets;
                    ctx.sound(n >= 24 ? "goldBell" : n ? "comboPing" : "paperDing", {vel: n ? .6 : .35, streak: n >= 6 ? 3 : 1, step: 0});
                    if (n >= 6) ctx.sound("starFlourish", {vel: .5, delay: .2});
                }
            } else if (mode === "reveal") {
                gx = lerp(px, PARK_X, ease(clamp((modeT - .3) / 1.1, 0, 1))); gy = lerp(py, PARK_Y, ease(clamp((modeT - .3) / 1.1, 0, 1)));
                if (modeT > .3 && modeT - dt <= .3) ctx.sound("clawWinch", {vel: .3, up: true, dur: 1});
                if (modeT > 1.3) {
                    set("shown");
                    for (let i = 0; i < 6; i++) ctx.sound("paperDing", {vel: .16, step: i, delay: i * .06});
                }
            } else if (mode === "idle" || mode === "aim" || mode === "shown") {
                // home to the park and a gentle bob
                const k = Math.min(1, dt * 2.5);
                if (mode !== "shown") { gx += (PARK_X - gx) * k; gy += (PARK_Y - gy) * k; }
                dz += (0 - dz) * k;
            }
            const bob = mode === "aim" || mode === "idle" ? .006 * Math.sin(phase * 2.1) : 0;
            trolley.setLocalPosition(trolleyHome.x + gx - PARK_X, trolleyHome.y, trolleyHome.z);
            carriage.setLocalPosition(carHome.x, carHome.y + gy - PARK_Y + bob, carHome.z);
            mast.setLocalScale(1, Math.max(.05, (RAIL_Y - .16 - (gy + bob)) / MAST0), 1);
            glove.setLocalPosition(gloveHome.x, gloveHome.y, gloveHome.z + dz);
            spring.setLocalScale(1, 1, Math.max(.2, (SPRING_L - dz) / SPRING_L));
            if (mode === "punch" || mode === "retract") glove.setLocalEulerAngles(0, 0, -12 * Math.sin(clamp(modeT / .3, 0, 1) * Math.PI));
            else glove.setLocalEulerAngles(0, 0, 0);

            // ---- the torn paper: the petals fly in, bounce back and settle open, hanging into the cup
            if (tearOn) {
                const target = -72;
                tearVel += ((target - tearAng) * 260 - tearVel * 16) * dt;
                tearAng = clamp(tearAng + tearVel * dt, -88, 0);
                petals.forEach((p, j) => { q.setFromAxisAngle(axes[j], tearAng * (1 - .08 * (j % 3))); p.setLocalRotation(q); });
            }

            // ---- the panel: chases idle, the cursor while aiming, the board's secrets once shown
            if (active || panelKey.v === "") {
                const step = Math.floor(phase * (mode === "idle" ? 3 : 4));
                const pm = mode === "idle" ? "idle" : mode === "shown" || mode === "reveal" ? "show" : "aim";
                paint(panelKey, "Art panel", mode === "aim" ? hover : pick, pm, pm === "show" ? 0 : step % 12, hit, pm === "show" && mode === "shown" ? vals : null);
            }
            if (panelArt) panelArt.lit = show && show.n >= 24 ? (Math.floor(time * 10) % 2 ? 1.6 : .7) : .9;
            if (slipArt) slipArt.lit = mode === "reveal" || mode === "shown" ? 1.2 + .5 * Math.max(0, Math.sin(time * 9)) : 1.1;

            // ---- the payout show
            if (show) { show.t += dt; if (show.t > 3.2) show = null; }

            // ---- bulbs: a slow chase idle, quick while aiming, racing as the glove travels, a strobe for a win
            if (show && show.n > 0) { const s = Math.floor(phase * (show.n >= 24 ? 16 : 10)) % 2; ctx.bulbs(s ? 2.8 : .2, s ? .2 : 2.8); }
            else if (mode === "travel" || mode === "wind") { const s = Math.floor(phase * 9) % 2; ctx.bulbs(s ? 1.9 : .3, s ? .3 : 1.9); }
            else if (mode === "punch" || mode === "retract") ctx.bulbs(3, 3);
            else if (show) ctx.bulbs(.3, .3);
            else if (mode === "aim") { const s = Math.floor(phase * 3) % 2; ctx.bulbs(s ? 1.4 : .5, s ? .5 : 1.4); }
            else { const s = Math.floor(phase * 1.2) % 2; ctx.bulbs(s ? 1.2 : .4, s ? .4 : 1.2); }
        }
    };
}
