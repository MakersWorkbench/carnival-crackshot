// Knock-Out, the paper punch board (wallet id "punch"): a 3.7 m stand-up board of 20 tissue-paper seals on a
// back-lit panel. Model: Assets/Ticket Arcade/build_punch.py. The player stakes 3 tickets and picks a seal (point at
// it, or the arrow keys), steps up to it, draws back their own fist and punches it through: the tissue bursts into
// six ragged petals that fold into the cup, scraps of paper fly, and the slip at the bottom of the cup shows what it
// held. Then the panel lights every other square with what its seal hid. The value comes from the wallet (big-top.mjs "punch"):
// 10 blanks, 6 × 2, 3 × 6, 1 × 24 on each fresh board.
import modelUrl from "./models/arcade-punch.glb?url";
import { Quat, Vec3 } from "playcanvas";
import { lettering, star } from "./big-top-print.js";

// ---- numbers mirrored from build_punch.py
const P = .30, R = .105, Y_TOP = 2.1, PAPER_Z = -.004, PR = R * .95;
const PX0 = -.81, PX1 = .81, PY0 = .99, PY1 = 2.31;
const STAKE = 3, THROUGH = .06;                         // the knuckles finish 6 cm through the paper
const SHOULDER = [.2, -.3, -.08];                       // the player's right shoulder from the camera's eye
const cell = k => [(k % 5 - 2) * P, Y_TOP - Math.floor(k / 5) * P];
const BOARD = [...Array(10).fill(0), ...Array(6).fill(2), ...Array(3).fill(6), 24];
const VAL = {0: {bg: "#3a3550", ink: "#c9c4e0", word: "SO CLOSE"}, 2: {bg: "#1f5fd6", ink: "#ffffff", word: "WIN 2"}, 6: {bg: "#8a2ad6", ink: "#fff2a0", word: "WIN 6"}, 24: {bg: "#ffc21a", ink: "#7a1a00", word: "JACKPOT"}};
const ICON = ["#d6202e", "#1c3fae", "#e08a00", "#138a4a", "#b0208a"];
const SANS = "system-ui, sans-serif";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = u => u * u * (3 - 2 * u);
const lerp = (a, b, u) => a + (b - a) * u;

// ---- painted art
// one tissue seal in the box x0, y0, cw, ch: soft crinkles and fibres, the printed ring, star and number
function sealArt(g, x0, y0, cw, ch, k) {
    const cx = x0 + cw / 2, cy = y0 + ch / 2;
    g.save(); g.beginPath(); g.rect(x0, y0, cw, ch); g.clip();
    const grd = g.createRadialGradient(cx, cy, cw * .05, cx, cy, cw * .6);
    grd.addColorStop(0, "#fffcf4"); grd.addColorStop(1, "#ece0c6");
    g.fillStyle = grd; g.fillRect(x0, y0, cw, ch);
    // crinkles: long soft light and shadow creases, the way slack tissue folds
    for (let i = 0; i < 14; i++) {
        const a = (i * 2.399 + k * .7) % Math.PI, r = cw * (.08 + (i * .137 + k * .05) % .5), l = cw * (.25 + (i % 4) * .1);
        const px = cx + Math.cos(i * 1.7 + k) * r, py = cy + Math.sin(i * 2.3 + k) * r;
        g.strokeStyle = i % 2 ? "#ffffffaa" : "#a8906a30"; g.lineWidth = cw * (i % 2 ? .012 : .008);
        g.beginPath(); g.moveTo(px - Math.cos(a) * l / 2, py - Math.sin(a) * l / 2);
        g.quadraticCurveTo(px + Math.sin(a) * cw * .03, py - Math.cos(a) * cw * .03, px + Math.cos(a) * l / 2, py + Math.sin(a) * l / 2); g.stroke();
    }
    g.fillStyle = "#b8a07a22";                                  // paper fibres
    for (let i = 0; i < 46; i++) { g.save(); g.translate(x0 + (i * 37 + k * 11) % cw, y0 + (i * 53 + k * 7) % ch); g.rotate(i * 1.3); g.fillRect(0, 0, 4 + i % 9, 1.2); g.restore(); }
    const col = ICON[k % 5];
    g.globalAlpha = .9;                                         // ink soaked into tissue, not printed on card
    g.strokeStyle = col; g.lineWidth = cw * .035; g.beginPath(); g.arc(cx, cy, cw * .42, 0, 7); g.stroke();
    g.lineWidth = cw * .012; g.beginPath(); g.arc(cx, cy, cw * .36, 0, 7); g.stroke();
    star(g, cx, cy - ch * .06, cw * .22, col);
    g.font = "900 " + Math.round(cw * .2) + "px " + SANS; g.textAlign = "center"; g.textBaseline = "middle";
    g.lineWidth = cw * .03; g.strokeStyle = "#fffaf0"; g.strokeText(String(k + 1), cx, cy + ch * .23);
    g.fillStyle = "#2a1a10"; g.fillText(String(k + 1), cx, cy + ch * .23);
    g.globalAlpha = 1; g.restore();
}
// the 20 tissue seals (cells 0..19 of a 5 x 5 atlas)
function seals(g, w, h) {
    g.fillStyle = "#efe4cc"; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 20; k++) sealArt(g, (k % 5) * w / 5, Math.floor(k / 5) * h / 5, w / 5, h / 5, k);
}
// the punched seal's torn tissue (the petals and scraps map the whole seal over this canvas)
function tearArt(g, w, h, site, k = 0) { sealArt(g, 0, 0, w, h, k); }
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
    g.fillText("PICK A SEAL · PUNCH IT THROUGH · WIN WHAT'S INSIDE", w / 2, h * .84, w * .86);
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
    g.fillText("Pick a seal · punch it through", w / 2, h * .93);
}

export const punchBoard = {
    id: "punch", model: "arcade-punch", url: modelUrl,
    boxes: [[-1.25, 1.25, -.42, .78]],
    zone: [-1.1, 1.1, .78, 2.1],
    shared: {"Art seals": [640, 640, seals, .35], "Art title": [1024, 228, title, 1.0], "Art legend": [1024, 290, legend, .8], "Art sign": [330, 468, sign, .8]},
    own: {"Art panel": [648, 528, panel, .9], "Art slips": [480, 384, slips, 1.1], "Art tear": [256, 256, tearArt, .35]},
    make: rigPunch
};

function rigPunch(ctx) {
    const node = n => ctx.node(n);
    const sealNodes = [...Array(20)].map((_, k) => node("Seal " + k));
    const tear = node("Tear"), petals = [...Array(6)].map((_, j) => node("Petal " + j));
    const scraps = [...Array(8)].map((_, j) => node("Scrap " + j));
    const fist = node("Fist"), root = fist.parent;
    const tearHome = tear.getLocalPosition().clone();
    const slipArt = ctx.art("Art slips"), panelArt = ctx.art("Art panel");
    // the petals' hinge axes, along the rim's tangent in the tear's frame
    const axes = petals.map((_, j) => { const a = (j + .5) * Math.PI / 3; return new Vec3(-Math.sin(a), Math.cos(a), 0); });
    const q = new Quat(), va = new Vec3(), vb = new Vec3();
    const fly = scraps.map(() => ({p: [0, 0, 0], v: [0, 0, 0], s: [0, 0, 0], t: 9}));

    // mode: idle (the board chases) → aim (pick a seal) → travel (the player steps up to it and raises a fist) →
    // wind (the fist draws back, and holds there until the wallet answers) → punch → retract → reveal (the slip
    // shows) → shown (the board tells what the other seals hid) ; leave or the next start brings a fresh board
    let mode = "idle", modeT = 0, out = null, show = null, hover = -1, pick = -1, hit = -1, vals = null;
    let tearAng = 0, tearVel = 0, tearOn = false, near = 0, shake = 0, clock = 0, eye = [0, 1.7, 2.35];
    const set = m => { mode = m; modeT = 0; };
    const paint = (key, name, ...args) => { const k = JSON.stringify(args); if (key.v !== k) { key.v = k; ctx.repaint(name, ...args); } };
    const panelKey = {v: ""}, slipKey = {v: ""}, tearKey = {v: ""};

    function freshBoard() {
        sealNodes.forEach(s => s.setLocalScale(1, 1, 1));
        tear.setLocalPosition(tearHome); tearOn = false; tearAng = 0; tearVel = 0;
        petals.forEach(p => p.setLocalRotation(Quat.IDENTITY));
        fly.forEach(f => { f.t = 9; }); scraps.forEach(n => n.setLocalScale(0, 0, 0));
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
        pick = hover; set("travel");
        ctx.sound("buttonPress", {vel: .5});
        paint(tearKey, "Art tear", pick);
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
    function burst() {                                          // the fist breaks the paper: petals and scraps
        hit = pick; vals = boardFor(hit, out.tickets);
        sealNodes[hit].setLocalScale(0, 0, 0);
        const [cx, cy] = cell(hit);
        tear.setLocalPosition(cx, cy, PAPER_Z); tearOn = true; tearAng = 0; tearVel = -2400;
        fly.forEach((f, j) => {
            const a = j * Math.PI / 4 + Math.random() * .6, sp = .35 + Math.random() * .55;
            f.p = [Math.cos(a) * R * .5, Math.sin(a) * R * .5, .01];
            f.v = [Math.cos(a) * sp, Math.sin(a) * sp + .5, .8 + Math.random() * .9];
            f.s = [300 + Math.random() * 500, 200 + Math.random() * 400, 100 + Math.random() * 300]; f.t = 0;
        });
        paint(slipKey, "Art slips", vals.map((v, k) => k === hit ? v : -1));
        shake = 1;
        ctx.sound("paperTear", {vel: .9});
    }

    freshBoard();
    return {
        movers: [...sealNodes, tear, ...petals, ...scraps, fist],
        light: [0, 2.0, 1.4],
        action: "Punch it!",
        camera(aspect) {
            // the whole board while picking; stepped right up to the seal for the punch; back a little to show
            const vf = 44, t = Math.tan(vf * Math.PI / 360);
            const d = Math.max(2.35, 1.3 / (t * aspect));
            const k = pick >= 0 ? pick : hit, [hx, hy] = k >= 0 ? cell(k) : [0, 1.65], u = ease(clamp(near, 0, 1));
            const farEye = [0, 1.7, d], farAt = [0, 1.66, 0];
            const nearEye = [hx * .7 + .03, hy + .05, 1.05], nearAt = [hx - .03, hy - .02, 0];
            const j = .007 * shake;
            eye = farEye.map((v, i) => lerp(v, nearEye[i], u));
            eye[0] += j * Math.sin(clock * 93); eye[1] += j * Math.cos(clock * 71);
            return {eye, target: farAt.map((v, i) => lerp(v, nearAt[i], u)), fov: vf};
        },
        start() {
            out = null; show = null; freshBoard(); set("aim"); hover = -1; pick = -1;
            ctx.sound("roundStart", {vel: .5}); ctx.sound("paperTear", {vel: .2, delay: .15});
            for (let i = 0; i < 5; i++) ctx.sound("paperDing", {vel: .18, step: i, delay: .25 + i * .07});
        },
        ready: () => mode === "aim",
        say(p) {
            if (p.phase === "aim") return hover < 0 ? "Point at a seal — or use the arrow keys" : "Seal #" + (hover + 1) + " — hit Punch it!";
            if (p.phase === "sending" || p.phase === "show") return mode === "travel" ? "Step up… make a fist" : mode === "wind" ? "Wind up…" : "KNOCK-OUT!";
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
        leave() { out = null; show = null; set("idle"); hover = -1; pick = -1; },
        update(dt, time, active) {
            modeT += dt; clock = time; shake = Math.max(0, shake - dt * 5);
            const phase = time + ctx.site.x * .37;
            if (mode === "aim" && modeT > 45 && ctx.playing?.phase === "aim") { const i = punch(); if (i) ctx.commit(i); }   // nobody leaves a stake hanging

            // ---- the round's beats
            if (mode === "travel") {
                if (modeT > .2 && modeT - dt <= .2) ctx.sound("malletSwing", {vel: .18, p: .7});
                if (modeT > .8) set("wind");
            } else if (mode === "wind") {
                if (out && modeT > .45) {
                    set("punch");
                    ctx.sound("malletSwing", {vel: .55, p: 1.3});
                    ctx.sound("sealPunch", {vel: .9, delay: .06}); ctx.sound("paperPunch", {vel: 1, p: 1, delay: .06});
                }
            } else if (mode === "punch") {
                if (modeT >= .065 && !tearOn) burst();
                if (modeT > .2) set("retract");
            } else if (mode === "retract") {
                if (modeT > .75) {
                    set("reveal");
                    const n = out.tickets;
                    ctx.sound(n >= 24 ? "goldBell" : n ? "comboPing" : "paperDing", {vel: n ? .6 : .35, streak: n >= 6 ? 3 : 1, step: 0});
                    if (n >= 6) ctx.sound("starFlourish", {vel: .5, delay: .2});
                }
            } else if (mode === "reveal") {
                if (modeT > 1.3) {
                    set("shown");
                    for (let i = 0; i < 6; i++) ctx.sound("paperDing", {vel: .16, step: i, delay: i * .06});
                }
            }
            const nearTo = {travel: 1, wind: 1, punch: 1, retract: 1, reveal: .85, shown: .3}[mode] || 0;
            near += (nearTo - near) * Math.min(1, dt * (mode === "travel" ? 4.5 : 2.2));

            // ---- the player's fist: up from below into a guard, drawn back, straight through the paper, back out
            const arm = pick >= 0 && (mode === "travel" || mode === "wind" || mode === "punch" || mode === "retract");
            if (fist.enabled !== arm) fist.enabled = arm;
            if (arm) {
                const [cx, cy] = cell(pick), S = eye.map((v, i) => v + SHOULDER[i]), C = [cx, cy, PAPER_Z];
                const D = C.map((v, i) => v - S[i]), L = Math.hypot(...D), dir = D.map(v => v / L);
                const GUARD = L - .5, COCK = L - .66, at = s => S.map((v, i) => v + dir[i] * s);
                let K, low = 0, twist = 0;
                if (mode === "travel") { const u = ease(clamp((modeT - .2) / .55, 0, 1)); K = at(GUARD); low = .5 * (1 - u); twist = -35; }
                else if (mode === "wind") {
                    const u = ease(clamp(modeT / .3, 0, 1));
                    K = at(lerp(GUARD, COCK, u)); K[1] += .03 * u; twist = -35 - 10 * u;
                    if (modeT > .3) { K[0] += .003 * Math.sin(modeT * 47); K[1] += .003 * Math.sin(modeT * 39); }   // tense, waiting
                } else if (mode === "punch") {
                    const u = clamp(modeT / .07, 0, 1), back = clamp((modeT - .1) / .1, 0, 1);
                    K = at(lerp(lerp(COCK, L + THROUGH, u * u), L + THROUGH - .03, back)); twist = lerp(-45, 0, u);
                } else {
                    const u = ease(clamp(modeT / .35, 0, 1));
                    K = at(lerp(L + THROUGH - .03, GUARD, u)); low = .7 * ease(clamp((modeT - .3) / .4, 0, 1));
                }
                K[1] -= low;
                const rw = root.getWorldTransform();
                rw.transformPoint(va.set(K[0], K[1], K[2]), va); rw.transformPoint(vb.set(S[0], S[1], S[2]), vb);
                fist.setPosition(va);
                vb.sub(va).mulScalar(-1).add(va);                       // -z (the knuckles) along shoulder → fist
                fist.lookAt(vb); fist.rotateLocal(0, 0, twist);
            }

            // ---- the torn paper: the petals fly in, bounce back and settle open, hanging into the cup; the scraps
            // flutter out toward the player and drift down
            if (tearOn) {
                const target = -72;
                tearVel += ((target - tearAng) * 260 - tearVel * 16) * dt;
                tearAng = clamp(tearAng + tearVel * dt, -88, 0);
                petals.forEach((p, j) => { q.setFromAxisAngle(axes[j], tearAng * (1 - .08 * (j % 3))); p.setLocalRotation(q); });
                fly.forEach((f, j) => {
                    if (f.t > 2.2) return;
                    f.t += dt;
                    const drag = Math.exp(-2.6 * dt);
                    f.v[0] *= drag; f.v[2] *= drag; f.v[1] = f.v[1] * drag - 3.4 * dt;
                    f.v[0] += .4 * Math.sin(f.t * 9 + j) * dt;           // flutter
                    f.p = f.p.map((v, i) => v + f.v[i] * dt);
                    const n = scraps[j], g = f.t > 2.2 ? 0 : 1;
                    n.setLocalScale(g, g, g); n.setLocalPosition(f.p[0], f.p[1], f.p[2]);
                    n.setLocalEulerAngles(f.t * f.s[0], f.t * f.s[1], f.t * f.s[2]);
                });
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

            // ---- bulbs: a slow chase idle, quick while aiming, racing as the player winds up, a strobe for a win
            if (show && show.n > 0) { const s = Math.floor(phase * (show.n >= 24 ? 16 : 10)) % 2; ctx.bulbs(s ? 2.8 : .2, s ? .2 : 2.8); }
            else if (mode === "travel" || mode === "wind") { const s = Math.floor(phase * 9) % 2; ctx.bulbs(s ? 1.9 : .3, s ? .3 : 1.9); }
            else if (mode === "punch" || mode === "retract") ctx.bulbs(3, 3);
            else if (show) ctx.bulbs(.3, .3);
            else if (mode === "aim") { const s = Math.floor(phase * 3) % 2; ctx.bulbs(s ? 1.4 : .5, s ? .5 : 1.4); }
            else { const s = Math.floor(phase * 1.2) % 2; ctx.bulbs(s ? 1.2 : .4, s ? .4 : 1.2); }
        }
    };
}
