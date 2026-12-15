// Claw Crane: a glass-box claw machine heaped with plush (wallet id "crane"). Model: Assets/Ticket Arcade/build_crane.py.
// The player steers the gantry with the joystick (arrows / WASD, or by dragging over the glass) and presses DROP
// before the 15 second timer runs out. The claw hangs on its cable and swings when the gantry starts and stops, so a
// good player lets it settle before dropping. On DROP the rig runs the same fixed-step pendulum ahead to find where the
// swinging claw will land, and sends that point (the rule's field, x 0..799 and y 0..519) with the machine's theme.
// The wallet decides which plush is under the claw and whether the grip slips (big-top.mjs, crane). A plush that
// reaches the chute is won outright and goes into the player's Prize Locker; the crane never pays tickets.
// Each copy of the machine has its own five plush (prizes.mjs CLAW_MACHINES, picked by the site's copy number), cloned
// from the model's "Plush <kind>" templates onto the twelve heap slots (big-top.mjs clawSlots).
// The numbers below mirror the build script, in the machine's own space (floor at y 0, player at +z).
import { Quat, Vec3 } from "playcanvas";
import modelUrl from "./models/arcade-crane.glb?url";
import { clawSlots, CLAW_FIELD, CLAW_REACH } from "./big-top.mjs";
import { CLAW_MACHINES } from "./prizes.mjs";
import { artSvg } from "./prize-art.mjs";
import { lettering, star } from "./big-top-print.js";

const FLOOR = 1.35, FX0 = -.62, FS = CLAW_FIELD[0], FZ0 = -.38, FZS = CLAW_FIELD[1];
const CHUTE = [.46, .70, .16, .40];
const GT = 2.77, CY = GT - .08, CB = CY - .075, HUB = CY - .5, CAN = .085, TIP = .184;
const PA = [-90, 30, 150];
const HOME = [.58, .28];                          // over the chute
const XMIN = FX0, XMAX = FX0 + 799 * FS, ZMIN = FZ0, ZMAX = HOME[1];
const WALL_X = .69, WALL_Z = [-.41, .36];         // how far the claw's middle can swing before its prongs touch the glass
const GRIP = .215;                                // a held plush's base below the claw's elbows
const SPEED = .36, ACCEL = 2.6, DROP_V = .66, LIFT_V = .46, CARRY_V = .32, G = 4.2;
// the swing: a pendulum from the cable's top, stepped at a fixed rate so the landing worked out on DROP is where it lands
const STEP = 1 / 120, GRAV = 9.8, DAMP = .55, SWING_MAX = .32, ARM = .08, DEG = 180 / Math.PI;
const OPEN = -34, SHUT_TOY = 11, SHUT_WEAK = 6, SHUT_EMPTY = 27;
const AIM_TIME = 15, STAKE = 4;
const TILT = 12 * Math.PI / 180, PRESS = new Vec3(0, -Math.cos(TILT), -Math.sin(TILT));
const BUDDY = ["#3d9bff", "#ff5fae", "#ffc61a"];
// each machine's sign colours: sky top, sky bottom, sunburst
const LOOK = [["#1d4a1a", "#6e2412", "#fff2c855"], ["#0a2456", "#0b6a86", "#bff4ff44"], ["#5a1444", "#c2457a", "#fff0f855"], ["#0b0a2e", "#3a1670", "#c8b8ff44"]];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const heap = (x, z) => FLOOR + .045 + .25 * Math.exp(-((x + .1) ** 2 / .16 + (z + .14) ** 2 / .11)) + .03 * Math.sin(x * 23 + 1.3) * Math.sin(z * 19 + .4);
const inChute = (x, z) => x > CHUTE[0] && x < CHUTE[1] && z > CHUTE[2] && z < CHUTE[3];
const field = (X, Z) => ({x: clamp(Math.round((X - FX0) / FS), 0, 799), y: clamp(Math.round((Z - FZ0) / FZS), 0, 519)});
// the same distance the wallet's rule measures between the claw and a plush
const gap = (f, o) => Math.hypot((f.x - o.x) * FS, (f.y - o.y) * FZS);
const nearest = f => clawSlots.reduce((t, o, i) => gap(f, o) < CLAW_REACH && (t < 0 || gap(f, o) < gap(f, clawSlots[t])) ? i : t, -1);
const machineOf = s => CLAW_MACHINES[(s?.k ?? 0) % CLAW_MACHINES.length];
const SANS = "system-ui, sans-serif", SIGN = "Sancreek, Georgia, serif";

// Held arrow keys: the host only passes key presses on, so the crane listens for releases itself.
const held = new Set();
if (typeof window !== "undefined") {
    window.addEventListener("keydown", e => held.add(e.code), true);
    window.addEventListener("keyup", e => held.delete(e.code), true);
    window.addEventListener("blur", () => held.clear());
}

// One swing step for state s ({tx, wx, tz, wz, y}: the tilt toward +x and +z, their rates, and the claw's elbow height).
// ax, az: the cable top's acceleration; dL: how fast the cable is paying out (the swing slows as it lengthens).
function sway(s, ax, az, dL, cx, cz) {
    const L = CB - s.y + ARM, reach = CB - s.y + .09;
    s.wx += (-GRAV / L * Math.sin(s.tx) - ax / L * Math.cos(s.tx) - 2 * dL / L * s.wx - DAMP * s.wx) * STEP;
    s.wz += (-GRAV / L * Math.sin(s.tz) - az / L * Math.cos(s.tz) - 2 * dL / L * s.wz - DAMP * s.wz) * STEP;
    s.tx += s.wx * STEP; s.tz += s.wz * STEP;
    // the claw knocks back off the glass and never swings past its limit
    const stop = (t, w, lo, hi) => {
        const max = Math.min(SWING_MAX, Math.asin(clamp(hi / reach, -1, 1))), min = Math.max(-SWING_MAX, Math.asin(clamp(lo / reach, -1, 1)));
        return t > max ? [max, w > 0 ? -w * .35 : w] : t < min ? [min, w < 0 ? -w * .35 : w] : [t, w];
    };
    [s.tx, s.wx] = stop(s.tx, s.wx, -WALL_X - cx, WALL_X - cx);
    [s.tz, s.wz] = stop(s.tz, s.wz, WALL_Z[0] - cz, WALL_Z[1] - cz);
}
const tilt = (s, q) => q.setFromEulerAngles(-s.tz * DEG, 0, s.tx * DEG);

// ---- the plush pictures (prize-art.mjs), drawn onto the machine's signs once they load
const pics = new Map(), waits = new Map();
function pic(id, then) {
    if (pics.has(id)) return pics.get(id);
    if (then) { if (!waits.has(id)) waits.set(id, []); waits.get(id).push(then); }
    if (typeof Image === "undefined" || waits.get(id)?.started) return null;
    waits.get(id) && (waits.get(id).started = true);
    const svg = artSvg(id);
    if (!svg) return null;
    const img = new Image();
    img.onload = () => {
        try {
            // a browser that taints a canvas with an SVG picture would break the sign's upload: test on a scrap canvas first
            const c = document.createElement("canvas"); c.width = c.height = 2;
            const g = c.getContext("2d"); g.drawImage(img, 0, 0, 2, 2); g.getImageData(0, 0, 1, 1);
            pics.set(id, img);
            for (const f of waits.get(id) || []) f();
        } catch { /* the signs go without this picture */ }
    };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.replace("<svg ", '<svg width="256" height="256" '));
    return null;
}
function drawPic(g, id, x, y, size) {
    const img = pics.get(id);
    if (img) g.drawImage(img, x - size / 2, y - size / 2, size, size);
    else star(g, x, y, size * .2, "#ffffff33");
}

// ---- painted art
function sky(g, w, h, a = "#2b1458", b = "#6a1840") {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, a); grd.addColorStop(1, b);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
}
function buddy(g, x, y, r, col, kind = 0) {
    g.fillStyle = col;
    if (kind === 2) { star(g, x, y, r * 1.25, col); }
    else {
        for (const s of [-1, 1]) {
            g.beginPath();
            if (kind === 0) g.arc(x + s * r * .72, y - r * .72, r * .36, 0, 7);
            else g.ellipse(x + s * r * .38, y - r * 1.05, r * .2, r * .55, s * .2, 0, 7);
            g.fill();
        }
        g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    g.fillStyle = "#1a0d10";
    for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * r * .34, y - r * .08, r * .11, 0, 7); g.fill(); }
    g.strokeStyle = "#1a0d10"; g.lineWidth = Math.max(1.5, r * .07);
    g.beginPath(); g.arc(x, y + r * .18, r * .24, .2, Math.PI - .2); g.stroke();
}
function marquee(g, w, h) {
    sky(g, w, h);
    g.save(); g.translate(w / 2, h * 1.3);
    for (let i = 0; i < 30; i++) { g.rotate(Math.PI / 15); g.fillStyle = i % 2 ? "#ffffff0e" : "#ff5fae14"; g.fillRect(-34, 0, 68, -w); }
    g.restore();
    for (let i = 0; i < 24; i++) star(g, 22 + (i * 97) % (w - 44), 16 + (i * 47) % (h - 32), 4 + i % 3 * 2, "#fff6c8" + (i % 2 ? "99" : "ee"));
    buddy(g, w * .085, h * .56, h * .2, BUDDY[0], 0);
    buddy(g, w * .915, h * .56, h * .2, BUDDY[1], 1);
    lettering(g, "CLAW CRANE", w / 2, h * .46, h * .44, w * .7, "#ffd760");
    g.font = "800 " + Math.round(h * .12) + "px " + SANS; g.textAlign = "center"; g.fillStyle = "#ffeec2";
    g.fillText("★ GRAB A PLUSH · TAKE IT HOME ★", w / 2, h * .88);
}
// The price board: this machine's theme and its five plush.
function sign(g, w, h, s) {
    const m = machineOf(s);
    g.fillStyle = "#1b1030"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#f1bd6c"; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18);
    lettering(g, "CLAW CRANE", w / 2, h * .11, w * .13, w * .84, "#ffd760");
    g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = "#ffeec2";
    g.font = "900 " + Math.round(w * .085) + "px " + SANS; g.fillText(m.theme.toUpperCase() + " PLUSH", w / 2, h * .23, w * .84);
    g.font = "700 " + Math.round(w * .052) + "px " + SANS; g.fillStyle = "#c9b6e6";
    g.fillText("WIN THE ONE YOU GRAB", w / 2, h * .29);
    m.prizes.forEach((p, i) => {
        const y = h * (.37 + i * .093);
        drawPic(g, p.id, w * .2, y - w * .02, w * .13);
        g.font = "800 " + Math.round(w * .062) + "px " + SANS; g.fillStyle = "#ffeec2"; g.textAlign = "left";
        g.fillText(p.name.replace(/ plush$/, ""), w * .32, y, w * .6);
    });
    g.textAlign = "center"; g.fillStyle = "#ffd760"; g.font = "900 " + Math.round(w * .07) + "px " + SANS;
    g.fillText(STAKE + " TICKETS A PLAY", w / 2, h * .86);
    g.fillStyle = "#c9b6e6"; g.font = "600 " + Math.round(w * .048) + "px " + SANS;
    g.fillText("15 seconds · a miss or a slip wins nothing", w / 2, h * .92, w * .86);
}
// The back wall inside the glass, above the heap: the theme and its plush.
function backdrop(g, w, h, s) {
    const m = machineOf(s), [a, b, ray] = LOOK[m.machine];
    sky(g, w, h, a, b);
    g.save(); g.translate(w / 2, h * .08);
    for (let i = 0; i < 24; i++) {
        g.fillStyle = i % 2 ? ray : "#ffffff14";
        g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, h * 1.4, Math.PI * (.02 + i / 24 * .96), Math.PI * (.02 + (i + 1) / 24 * .96)); g.fill();
    }
    g.restore();
    for (let i = 0; i < 30; i++) star(g, 20 + (i * 131) % (w - 40), 20 + (i * 71) % (h * .55), 4 + i % 4 * 2, "#fff6c8" + (i % 2 ? "88" : "dd"));
    g.fillStyle = "#ffd76022"; g.beginPath(); g.arc(w / 2, h * .24, h * .2, 0, 7); g.fill();
    lettering(g, "WIN ME!", w / 2, h * .2, h * .13, w * .7, "#ffd760");
    g.font = "800 " + Math.round(h * .045) + "px " + SANS; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = "#ffeec2";
    g.fillText("★ " + m.theme.toUpperCase() + " ★", w / 2, h * .32, w * .9);
    m.prizes.forEach((p, k) => drawPic(g, p.id, w * (.12 + k * .19), h * (.42 + (k % 2) * .07), w * .21));
}
function side(g, w, h) {
    sky(g, w, h, "#2b1458", "#7a1a5a");
    for (let i = 0; i < 16; i++) star(g, 16 + (i * 89) % (w - 32), 14 + (i * 53) % (h - 28), 4 + i % 3 * 2, "#fff6c8aa");
    g.fillStyle = "#ffffff12"; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(w * .3, h * 1.1, h * (.3 + i * .12), Math.PI, 0); g.fill(); }
    buddy(g, w * .3, h * .56, h * .26, BUDDY[1], 0);
    buddy(g, w * .72, h * .66, h * .17, BUDDY[0], 1);
    buddy(g, w * .8, h * .28, h * .12, BUDDY[2], 2);
    lettering(g, "GRAB A PLUSH!", w / 2, h * .12, h * .13, w * .9, "#ffd760");
    g.font = "800 " + Math.round(h * .07) + "px " + SANS; g.textAlign = "center"; g.fillStyle = "#ffeec2";
    g.fillText("CLAW CRANE · " + STAKE + " TICKETS", w / 2, h * .94);
}
function deck(g, w, h) {
    // drawn in the old 1 m deck's pixel scale, stretched over the 1.44 m deck so the rings still fit the stick and the button
    g.save(); g.scale(w / 1475, h / 195); w = 1475; h = 195;
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, "#3a1470"); grd.addColorStop(1, "#22093f");
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = "#ffffff0b"; for (let x = 0; x < w; x += 18) g.fillRect(x, 0, 9, h);
    g.strokeStyle = "#f1bd6c"; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12);
    const sy = h * .555, sx = w * .25, bx = w * .72;
    // the joystick's ring of arrows
    g.strokeStyle = "#ffd76088"; g.lineWidth = 3; g.beginPath(); g.arc(sx, sy, 78, 0, 7); g.stroke();
    g.fillStyle = "#ffd760";
    for (let k = 0; k < 4; k++) {
        g.save(); g.translate(sx, sy); g.rotate(k * Math.PI / 2);
        g.beginPath(); g.moveTo(0, -92); g.lineTo(-11, -76); g.lineTo(11, -76); g.closePath(); g.fill();
        g.restore();
    }
    g.textBaseline = "middle"; g.textAlign = "left"; g.fillStyle = "#ffeec2";
    g.font = "900 34px " + SIGN; g.fillText("MOVE", sx + 104, sy - 14);
    g.font = "700 18px " + SANS; g.fillStyle = "#c9b6e6"; g.fillText("LET IT SETTLE", sx + 104, sy + 18);
    g.strokeStyle = "#ff5f7a88"; g.lineWidth = 3; g.beginPath(); g.arc(bx, sy, 80, 0, 7); g.stroke();
    g.textAlign = "right"; g.fillStyle = "#ffeec2"; g.font = "900 34px " + SIGN; g.fillText("DROP", bx - 100, sy - 14);
    g.font = "700 18px " + SANS; g.fillStyle = "#c9b6e6"; g.fillText("ONE TRY", bx - 100, sy + 18);
    g.textAlign = "center"; g.fillStyle = "#ffd760"; g.font = "800 22px " + SANS;
    g.fillText("★ " + STAKE + " TICKETS ★", w * .925, sy);
    star(g, w * .075, sy, 18, "#ffd760");
    g.restore();
}
function push(g, w, h) {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, "#ffe27a"); grd.addColorStop(1, "#ffb21a");
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#7a2a00"; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = "#7a2a00"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "900 " + Math.round(h * .46) + "px " + SIGN; g.fillText("PUSH", w / 2, h * .42);
    g.font = "800 " + Math.round(h * .16) + "px " + SANS; g.fillText("▼ PRIZE ▼", w / 2, h * .8);
}
// The timer: big lit digits, a label above and a line of news below.
function timer(g, w, h, site, secs = null, line = "INSERT " + STAKE + " TICKETS", tone = "idle") {
    const bg = {idle: ["#0f2340", "#071226"], aim: ["#10301a", "#051208"], hurry: ["#401010", "#160505"], drop: ["#2a1450", "#0f0624"],
        win: ["#ffcf4a", "#b85d06"], lose: ["#3a1530", "#160a18"]}[tone];
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, bg[0]); grd.addColorStop(1, bg[1]);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = "#ffffff0c"; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
    g.textAlign = "center"; g.textBaseline = "middle";
    const ink = tone === "win" ? "#3a0f00" : tone === "hurry" ? "#ff6a5a" : "#ffe27a";
    g.font = "800 " + Math.round(h * .12) + "px " + SANS; g.fillStyle = tone === "win" ? "#4a1a00" : "#c9e6ff";
    g.fillText(tone === "win" ? "YOU WON" : secs != null ? "TIME" : "CLAW CRANE", w / 2, h * .13);
    g.font = "900 " + Math.round(h * .5) + "px " + (secs != null ? SANS : SIGN); g.fillStyle = ink;
    g.fillText(secs != null ? String(secs).padStart(2, "0") : tone === "win" ? "★" : "▶", w / 2, h * .5);
    g.font = "800 " + Math.round(h * .12) + "px " + SANS; g.fillStyle = tone === "win" ? "#4a1a00" : "#ffeec2";
    g.fillText(line, w / 2, h * .86, w * .92);
}

export const clawCrane = {
    id: "crane", model: "arcade-crane", url: modelUrl,
    boxes: [[-.85, .85, -.56, .7]],
    zone: [-1.0, 1.0, .6, 1.9],
    // the case lights: two lamps under the ceiling panel light the plush through the glass
    glow: [[-.4, 2.55, .05, 1.5, 1.9, [1, .95, .9]], [.4, 2.55, .05, 1.5, 1.9, [1, .9, .95]]],
    shared: {"Art marquee": [1024, 233, marquee, 1.15], "Art side": [512, 384, side, .7], "Art deck": [1024, 135, deck, .65], "Art push": [256, 132, push, .9]},
    // the price board and the back wall show each machine's own theme
    own: {"Art timer": [256, 160, timer, 1.1], "Art sign": [300, 326, sign, .8], "Art backdrop": [512, 631, backdrop, .55]},
    make: rigCrane
};

function rigCrane(ctx) {
    const node = n => ctx.node(n);
    const gantry = node("Gantry"), carriage = node("Carriage"), cable = node("Cable"), coil = node("Coil"), claw = node("Claw");
    const prongs = [0, 1, 2].map(k => node("Prong " + k)), stick = node("Stick"), button = node("Drop Button"), door = node("Prize Door");
    const frame = gantry.parent;
    const home = e => ({p: e.getLocalPosition().clone(), q: e.getLocalRotation().clone()});
    const gH = home(gantry), cH = home(carriage), cabH = home(cable), coilH = home(coil), stickH = home(stick), btnH = home(button), doorH = home(door);
    const prongH = prongs.map(home);
    const axes = PA.map(a => new Vec3(Math.sin(a * Math.PI / 180), 0, -Math.cos(a * Math.PI / 180)));
    const dome = ctx.ownMaterial("Drop Button"), domeBase = dome ? dome.emissive.clone() : null;

    // this machine's five plush, cloned from the hidden templates onto the twelve slots of the heap
    const machine = machineOf(ctx.site);
    const templates = CLAW_MACHINES.flatMap(m => m.prizes).map(p => node("Plush " + p.kind)).filter(Boolean);
    for (const t of templates) t.enabled = false;
    const prizes = clawSlots.map((o, i) => {
        const plush = machine.prizes[o.k], X = FX0 + o.x * FS, Z = FZ0 + o.y * FZS;
        const p = new Vec3(X, heap(X, Z) - .012, Z), rot = new Quat().setFromEulerAngles(0, (i * 37) % 50 - 25, 0);
        const tpl = node("Plush " + plush.kind), e = tpl ? tpl.clone() : null;
        if (e) { e.name = "Plush " + plush.kind + " " + i; frame.addChild(e); e.setLocalPosition(p); e.setLocalRotation(rot); e.enabled = true; }
        return {e, i, plush, home: p, rot, state: "home", p: p.clone(), v: 0, t: 0, spin: 0};
    }).filter(p => p.e);
    for (const p of machine.prizes) pic(p.id, () => { for (const n of ["Art sign", "Art backdrop"]) try { ctx.repaint(n); } catch { /* keeps the last good paint */ } });

    // the gantry: where it is (cx, cz) and how fast it goes; the claw's height, its grip and its swing on the cable
    let cx = HOME[0], cz = HOME[1], vx = 0, vz = 0, clawY = HUB, grip = 0, gripTo = 0, gripRate = 120, acc = 0;
    const sw = {tx: 0, wx: 0, tz: 0, wz: 0, y: HUB};
    let mode = "rest", modeT = 0, secs = AIM_TIME, lastSec = -1, goal = null, hum = 0;
    let bottom = HUB, aimToy = -1, landX = 0, landZ = 0, out = null, holding = null, slipAt = 1, liftFrom = HUB, show = null, press = 1, kick = 0, kickV = 0;
    let lastTimer = "";
    const R = new Quat(), tmpQ = new Quat(), tmpV = new Vec3(), tmpW = new Vec3();
    const paint = (secsShown, line, tone) => {
        const key = secsShown + line + tone;
        if (key !== lastTimer) { lastTimer = key; ctx.repaint("Art timer", secsShown, line, tone); }
    };
    const set = m => { mode = m; modeT = 0; };

    // A point on the swinging claw, dy below the cable's top, in the gantry's parent space.
    function hang(dy, out, q = R) {
        out.set(0, dy, 0); q.transformVector(out, out);
        return out.add3(cx, CB, cz);
    }
    function place(prize) {
        const w = frame.getWorldTransform().transformPoint(prize.p, tmpW);
        prize.e.setPosition(w);
        tmpQ.copy(frame.getRotation()).mul(prize.state === "held" ? R : Quat.IDENTITY).mul(prize.rot);
        if (prize.spin) tmpQ.mul(new Quat().setFromEulerAngles(0, prize.spin, 0));
        prize.e.setRotation(tmpQ);
    }
    function park(prize) {
        prize.state = "home"; prize.spin = 0; prize.p.copy(prize.home);
        prize.e.setLocalPosition(prize.home); prize.e.setLocalRotation(prize.rot); prize.e.setLocalScale(1, 1, 1); prize.e.enabled = true;
    }
    // Where the claw's elbows stop on the way down: around the plush it is over, on a head it lands on, or in the heap.
    function floorUnder(X, Z, target) {
        const p = prizes.find(q => q.i === target);
        if (p) return p.home.y + GRIP;
        let y = (inChute(X, Z) ? FLOOR + .264 : heap(X, Z) + .012) + TIP;
        for (const q of prizes) if (q.state === "home" && Math.hypot(q.home.x - X, q.home.z - Z) < .1) y = Math.max(y, q.home.y + .28);
        return Math.min(y, HUB - .05);
    }
    // Runs the swing ahead through the whole drop: where the claw's tip comes down, and how low the claw goes there.
    function landing() {
        let low = floorUnder(cx, cz, -1), at = new Vec3(), q = new Quat();
        for (let pass = 0; ; pass++) {
            const s = {...sw};
            for (let n = 0; s.y > low && n < 2400; n++) { s.y = Math.max(low, s.y - DROP_V * STEP); sway(s, 0, 0, DROP_V, cx, cz); }
            hang(s.y - CB - TIP, at, tilt(s, q));
            const next = floorUnder(at.x, at.z, nearest(field(at.x, at.z)));
            if (Math.abs(next - low) < .002 || pass === 3) return {low, at};
            low = next;
        }
    }
    function drop() {
        if (mode !== "aim") return null;
        // the gantry stops dead, so the claw swings on with the speed it had
        const L = CB - clawY + ARM;
        sw.wx += vx / L; sw.wz += vz / L; vx = vz = 0; goal = null;
        const {low, at} = landing();
        bottom = low; landX = at.x; landZ = at.z;
        const input = {...field(at.x, at.z), machine: machine.machine};
        aimToy = nearest(input); out = null;
        set("drop"); gripTo = OPEN; gripRate = 140; press = 0;
        ctx.sound("buttonPress"); ctx.sound("clawWinch", {up: false, dur: (HUB - bottom) / DROP_V, delay: .1});
        paint(null, "GOOD LUCK!", "drop");
        return input;
    }
    const idle = () => paint(null, "INSERT " + STAKE + " · PRESS PLAY", "idle");

    return {
        movers: [gantry, stick, button, door, ...templates, ...prizes.map(p => p.e)],
        light: [0, 2.6, 1.5],
        action: "DROP!",
        camera(aspect) {
            // from the control deck up to the claw hanging under the gantry
            const vf = 46, t = Math.tan(vf * Math.PI / 360);
            const d = Math.max(.95 / t, .92 / (t * aspect));
            return {eye: [0, 2.05, .05 + d], target: [0, 1.82, -.04], fov: vf};
        },
        enter: idle,
        start() {
            for (const p of prizes) if (p.state !== "home") park(p);
            holding = null; out = null; show = null; secs = AIM_TIME; lastSec = -1; set("aim");
            ctx.sound("roundStart"); ctx.sound("clawWinch", {up: true, dur: .25, vel: .4});
        },
        ready: () => mode === "aim",
        say(p) {
            if (p.phase === "aim") return "Steer (arrows or drag), let the claw settle, then DROP · " + Math.ceil(secs) + "s";
            if (p.phase === "sending" || p.phase === "show") return mode === "carry" || mode === "release" ? "Into the chute…" : "Here it comes…";
            if (p.phase === "result" && out) return out.prize ? "You won the " + out.prizeName + "! It's in your Prize Locker." : out.slip ? "It slipped! So close." : "Missed it. Try again?";
            return "";
        },
        act: drop,
        key(code) { held.add(code); },
        pointer(type, {o, d, buttons}) {
            if (mode !== "aim" || ctx.playing?.phase !== "aim" || ctx.playing.busy) return;
            if (type === "pointerdown") {
                // a press on the drop dome drops; anywhere else steers toward the point under the pointer
                tmpV.set(.32, .957, .555).sub(o);
                const along = tmpV.dot(d), miss = tmpV.sub(new Vec3().copy(d).mulScalar(along)).length();
                if (along > 0 && miss < .06) { const input = drop(); if (input) ctx.commit(input); return; }
            }
            if ((type === "pointerdown" || (type === "pointermove" && buttons)) && Math.abs(d.y) > 1e-3) {
                const k = (1.55 - o.y) / d.y;
                if (k > 0) goal = [clamp(o.x + d.x * k, XMIN, XMAX), clamp(o.z + d.z * k, ZMIN, ZMAX)];
            }
            if (type === "pointerup" || type === "pointercancel") goal = null;
        },
        result(o) {
            out = o;
            if (o.target !== undefined) aimToy = o.target;
            slipAt = .3 + Math.random() * .5;
        },
        done: () => mode === "rest" && !!out,
        celebrate(n, o) {
            show = {t: 0, won: !!o?.prize};
            if (o?.prize) for (const p of prizes) if (p.state === "gone") { p.state = "spawn"; p.t = -1.6; }
        },
        leave() {
            goal = null;
            // the round ended before the claw got a reply (walked off, or the ticket desk failed): bring it home
            if (mode === "aim" || (!out && (mode === "drop" || mode === "close"))) { set("return"); gripTo = 0; out = null; }
            if (!ctx.playing || ctx.playing.phase !== "show") idle();
        },
        update(dt, time, active) {
            dt = Math.min(dt, 1 / 20);
            modeT += dt;
            let wantX = 0, wantZ = 0;
            // ---- what the gantry is trying to do
            if (mode === "aim") {
                if (active) {
                    const l = held.has("ArrowLeft") || held.has("KeyA"), r = held.has("ArrowRight") || held.has("KeyD");
                    const u = held.has("ArrowUp") || held.has("KeyW"), dn = held.has("ArrowDown") || held.has("KeyS");
                    wantX = (r ? 1 : 0) - (l ? 1 : 0); wantZ = (dn ? 1 : 0) - (u ? 1 : 0);
                    if (!wantX && !wantZ && goal) {
                        const gx = goal[0] - cx, gz = goal[1] - cz, len = Math.hypot(gx, gz);
                        if (len > .006) { wantX = gx / len * Math.min(1, len / .05); wantZ = gz / len * Math.min(1, len / .05); }
                    }
                }
                secs = Math.max(0, secs - dt);
                const s = Math.ceil(secs);
                if (s !== lastSec) {
                    lastSec = s;
                    if (s <= 5 && s > 0) ctx.sound("tick", {vel: .5, pitch: 1 + (5 - s) * .06});
                    paint(s, s <= 5 ? "HURRY! DROP!" : "MOVE · THEN DROP", s <= 5 ? "hurry" : "aim");
                }
                if (secs <= 0 && ctx.playing?.phase === "aim" && !ctx.playing.busy) { ctx.sound("buzzer", {vel: .4}); const input = drop(); if (input) ctx.commit(input); }
            } else if (mode === "carry" || mode === "return") {
                const gx = HOME[0] - cx, gz = HOME[1] - cz, len = Math.hypot(gx, gz);
                if (len > .004) { const f = Math.min(1, len / .06) * CARRY_V / SPEED; wantX = gx / len * f; wantZ = gz / len * f; }
                else if (Math.hypot(vx, vz) < .02) {
                    cx = HOME[0]; cz = HOME[1]; vx = vz = 0;
                    if (mode === "carry") { set("release"); gripTo = OPEN; gripRate = 160; ctx.sound("clawGrab", {vel: .4, pitch: 1.2}); }
                    else { set("park"); gripTo = -18; gripRate = 120; }
                }
            }
            // ---- fixed steps: the gantry moves with some heft, the cable pays out or winds in, and the claw swings
            acc += dt;
            while (acc >= STEP) {
                acc -= STEP;
                if (mode === "drop") {
                    // straight down from where DROP left it, step for step as landing() ran it
                    if (sw.y > bottom) { sw.y = Math.max(bottom, sw.y - DROP_V * STEP); sway(sw, 0, 0, DROP_V, cx, cz); }
                    continue;
                }
                if (mode === "close") continue;              // resting on the heap: the claw does not swing
                const ax = clamp(wantX * SPEED - vx, -ACCEL * STEP, ACCEL * STEP), az = clamp(wantZ * SPEED - vz, -ACCEL * STEP, ACCEL * STEP);
                vx += ax; vz += az;
                cx = clamp(cx + vx * STEP, XMIN, HOME[0]); cz = clamp(cz + vz * STEP, ZMIN, ZMAX);
                if (cx === XMIN || cx === HOME[0]) vx = 0;
                if (cz === ZMIN || cz === ZMAX) vz = 0;
                const y = Math.min(HUB, sw.y + LIFT_V * STEP), dL = (sw.y - y) / STEP;
                sw.y = y;
                sway(sw, ax / STEP, az / STEP, dL, cx, cz);
            }
            clawY = sw.y;
            tilt(sw, R);
            const speed = Math.hypot(vx, vz);
            hum -= dt;
            if (speed > .03 && hum <= 0) { hum = .14; ctx.sound("railHum", {vel: active ? .35 + speed : .15, dur: .16}); }

            // ---- the claw's own sequence: down, grab, up, over to the chute, let go, home
            if (mode === "drop") {
                if (clawY <= bottom && modeT > .2) {
                    if (out) { set("close"); gripTo = aimToy >= 0 ? (out.slip ? SHUT_WEAK : SHUT_TOY) : SHUT_EMPTY; gripRate = 70; ctx.sound("clawGrab"); }
                }
            } else if (mode === "close") {
                const p = prizes.find(q => q.i === aimToy);
                if (p && !holding) {
                    // the prongs drag the plush in toward the claw's middle
                    const u = Math.min(1, modeT / .45);
                    p.p.set(p.home.x + (landX - p.home.x) * u * .8, p.home.y, p.home.z + (landZ - p.home.z) * u * .8);
                    place(p);
                }
                if (modeT > .75) {
                    if (p) {
                        holding = p; p.state = "held";
                        hang(clawY - CB - GRIP, tmpV); p.off = new Vec3(p.p.x - tmpV.x, 0, p.p.z - tmpV.z);
                        ctx.sound("plush", {vel: .5});
                    }
                    set("lift"); liftFrom = clawY; ctx.sound("clawWinch", {up: true, dur: (HUB - clawY) / LIFT_V});
                }
            } else if (mode === "lift") {
                const u = (clawY - liftFrom) / Math.max(.01, HUB - liftFrom);
                if (holding && out?.slip) {
                    grip = Math.max(-4, grip - dt * 8 * u);                // the grip goes weak as it rises
                    if (u >= slipAt) {
                        holding.state = "fall"; holding.v = 0; holding.spin = 0; holding = null;
                        gripTo = -6; gripRate = 60; sw.wx += .5;
                    }
                }
                if (clawY >= HUB && modeT > .3) { set(holding ? "carry" : "return"); if (!holding) gripTo = out?.slip ? -4 : 0; }
            } else if (mode === "release") {
                if (holding && modeT > .18) { holding.state = "chute"; holding.v = 0; holding = null; }
                if (modeT > 1.1) { set("park"); gripTo = 0; gripRate = 90; }
            } else if (mode === "park") {
                if (modeT > .35 && gripTo !== 0) { gripTo = 0; ctx.sound("clawGrab", {vel: .25, pitch: 1.3}); }
                if (modeT > .8) { set("rest"); grip = 0; }
            }
            grip += clamp(gripTo - grip, -gripRate * dt, gripRate * dt);

            // ---- pose the gantry, cable, coil, claw and prongs
            gantry.setLocalPosition(gH.p.x, gH.p.y, gH.p.z + cz);
            carriage.setLocalPosition(cH.p.x + cx, cH.p.y, cH.p.z);
            cable.setLocalRotation(R); cable.setLocalScale(1, Math.max(.01, CB - (clawY + CAN + .006)), 1);
            coil.setLocalRotation(R); coil.setLocalScale(1, Math.max(.01, CB - (clawY + .072)), 1);
            tmpV.set(0, clawY - CB, 0); R.transformVector(tmpV, tmpV);
            claw.setLocalPosition(cabH.p.x + tmpV.x, cabH.p.y + tmpV.y, cabH.p.z + tmpV.z); claw.setLocalRotation(R);
            for (let k = 0; k < 3; k++) {
                tmpQ.setFromAxisAngle(axes[k], grip);
                prongs[k].setLocalRotation(new Quat().copy(prongH[k].q).mul(tmpQ));
            }

            // ---- the plush: a held one rides the claw, a dropped one falls back to the heap or down the chute
            for (const p of prizes) {
                if (p.state === "held") {
                    hang(clawY - CB - GRIP, p.p);
                    const k = mode === "lift" ? 1 - Math.min(1, modeT / .6) : 0;     // the plush settles into the claw's middle
                    if (k > 0) p.p.add3(p.off.x * k, 0, p.off.z * k);
                    place(p);
                } else if (p.state === "fall") {
                    p.v += G * dt; p.p.y -= p.v * dt;
                    p.p.x += (p.home.x - p.p.x) * Math.min(1, dt * 4); p.p.z += (p.home.z - p.p.z) * Math.min(1, dt * 4);
                    if (p.p.y <= p.home.y) {
                        if (p.v > .6) { p.p.y = p.home.y; p.v = -p.v * .28; ctx.sound("plush", {vel: .8}); ctx.sound("squeakPop", {vel: .3, delay: .05}); }
                        else { park(p); continue; }
                    }
                    place(p);
                } else if (p.state === "chute") {
                    p.v += G * 1.4 * dt; p.p.y -= p.v * dt; p.spin += dt * 140;
                    if (p.p.y < FLOOR - .15 && !p.thud) { p.thud = true; ctx.sound("chuteDrop"); }
                    if (p.p.y < .6) {
                        p.state = "gone"; p.e.enabled = false; p.thud = false; p.spin = 0;
                        kickV -= 260; ctx.sound("plush", {vel: .7});
                    } else place(p);
                } else if (p.state === "spawn") {
                    p.t += dt;
                    if (p.t >= 0) {
                        if (!p.e.enabled) { p.e.enabled = true; p.e.setLocalPosition(p.home); p.e.setLocalRotation(p.rot); ctx.sound("squeakPop", {vel: .5}); }
                        const u = Math.min(1, p.t / .45), s = u < 1 ? Math.sin(u * Math.PI * .5) * (1 + .25 * Math.sin(u * Math.PI)) : 1;
                        p.e.setLocalScale(s, s, s);
                        if (u >= 1) park(p);
                    }
                }
            }

            // ---- the PUSH flap kicks out when a prize lands behind it, then swings shut
            kickV += (-kick * 220 - kickV * 9) * dt; kick = clamp(kick + kickV * dt, -48, 4);
            door.setLocalRotation(new Quat().copy(doorH.q).mul(tmpQ.setFromEulerAngles(kick, 0, 0)));

            // ---- the joystick leans the way the gantry is pushed; the drop dome dips and glows
            stick.setLocalRotation(new Quat().copy(stickH.q).mul(tmpQ.setFromEulerAngles(wantZ * 16, 0, -wantX * 16)));
            press = Math.min(1, press + dt / .25);
            const depth = .008 * Math.sin(Math.PI * press);
            button.setLocalPosition(btnH.p.x + PRESS.x * depth, btnH.p.y + PRESS.y * depth, btnH.p.z + PRESS.z * depth);
            if (dome) {
                const glow = mode === "aim" ? 2 + Math.sin(time * (secs <= 5 ? 18 : 7)) * 1.1 : mode === "rest" ? 1 + Math.sin(time * 1.6 + ctx.site.x) * .25 : 1.6;
                if (Math.abs((dome.glowAt ?? 1) - glow) > .03) { dome.glowAt = glow; dome.emissive.copy(domeBase).mulScalar(glow); dome.update(); }
            }

            // ---- the win or the miss on the timer, then back to the attract screen
            if (show) {
                show.t += dt;
                if (show.won) paint(null, (out?.prizeName || "a plush").toUpperCase() + "!", "win");
                else paint(null, out?.slip ? "SO CLOSE! IT SLIPPED" : "MISSED · TRY AGAIN", "lose");
                if (show.t > 3.4) { show = null; paint(null, "PLAY AGAIN · " + STAKE + " TICKETS", "idle"); }
            }

            // ---- bulbs: a lazy chase at rest, a quick one while aiming, a march while the claw works, a strobe for a win
            const phase = time + ctx.site.x * .37;
            if (show && show.won) { const s = Math.floor(phase * 14) % 2; ctx.bulbs(s ? 3 : .2, s ? .2 : 3); }
            else if (show) ctx.bulbs(.35 + .15 * Math.sin(phase * 3), .35);
            else if (mode === "aim") { const s = Math.floor(phase * (secs <= 5 ? 8 : 3.5)) % 2; ctx.bulbs(s ? 1.6 : .4, s ? .4 : 1.6); }
            else if (mode !== "rest") { const s = Math.floor(phase * 6) % 2; ctx.bulbs(s ? 1.9 : .5, s ? .5 : 1.9); }
            else { const s = Math.floor(phase * 1.3) % 2; ctx.bulbs(s ? 1.2 : .4, s ? .4 : 1.2); }
        }
    };
}
