// High Striker: a 6 m strength tester in the middle of the midway (wallet id "striker"). Model:
// Assets/Ticket Arcade/build_striker.py. The player stakes, picks the mallet up in both hands (first person) and
// gets three swings. The shared power bar and the gauge needle fill and empty with the power the wallet reads from
// the swing's time (big-top.mjs power(): a triangle wave, empty to full in STRIKE_MS / 2), and the mallet rises and
// sinks with it. A swing in the gold (95+, the top 5%) rings the bell. Each swing slams the mallet onto the strike
// pad, the lever kicks, and the camera follows the puck up the rods past the tier lamps. The best of the three pays:
// 50+ 1, 80+ 5, 95+ rings the bell for 15. The numbers below mirror the build script, in the machine's own space.
import { Vec3 } from "playcanvas";
import modelUrl from "./models/arcade-striker.glb?url";
import { power, STRIKE_MS } from "./big-top.mjs";
import { lettering, star } from "./big-top-print.js";

const STAKE = 5, SWINGS = 3;
const PY0 = .475, PYTOP = 4.238;                         // the puck's rest height and its centre when it hits the bell
const ART0 = .74, ART1 = 4.22;
const TIERS = [0, 25, 50, 65, 80, 90, 95];
const NAMES = ["PIPSQUEAK", "WEAKLING", "GOOD ARM", "MUSCLES", "IRON ARM", "MIGHTY", "CHAMPION"];
const COL = ["#3a7bff", "#21b8d8", "#1fc66a", "#a6d21a", "#f2b418", "#ff7a1a", "#ff2a3a"];
const pays = p => p >= 95 ? 15 : p >= 80 ? 5 : p >= 50 ? 1 : 0;
const tierOf = p => { let k = 0; for (let i = 0; i < TIERS.length; i++) if (p >= TIERS[i]) k = i; return k; };
const py = p => PY0 + Math.min(p / 95, 1) * (PYTOP - PY0);
const lampY = k => k < 6 ? py(TIERS[k]) : py(94);
const G = 7.2;                                          // the puck's gravity: a little floaty, so a big hit hangs
// mallet poses: grip position and pitch about x (handle along +y at 0). Held, it hangs over the pad at no power
// (READY0) and rises to eye level at full power (READY1); HIT puts the head's face on the pad.
const RACK = {p: [.7, .295, .74], a: 0}, HIT = {p: [0, .7, 1.51], a: -94};
const READY0 = {p: [0, 1.08, 1.5], a: -118}, READY1 = {p: [0, 1.22, 1.55], a: -58};
// where each forearm leaves its hand, in the mallet's frame (build_striker.py prints these), and each shoulder
// from the camera's eye
const WRIST_L = [-.0065, .0297, .0741], WRIST_R = [.0065, .1247, .0741], SHOULDER = [.19, -.27, -.07];
const DIAL = 2.4;                                       // degrees of needle per point of power
const SANS = "system-ui, sans-serif";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = u => u * u * (3 - 2 * u);

// ---- painted art
function scale(g, w, h) {
    const Y = y => (ART1 - y) / (ART1 - ART0) * h;
    g.fillStyle = "#14102a"; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 7; k++) {
        const y0 = Y(lampY(k)), y1 = k < 6 ? Y(lampY(k + 1)) : 0;
        const grd = g.createLinearGradient(0, y0, 0, y1); grd.addColorStop(0, COL[k] + "cc"); grd.addColorStop(1, COL[k] + "66");
        g.fillStyle = grd; g.fillRect(0, y1, w, y0 - y1);
        g.fillStyle = "#ffffff"; g.fillRect(0, y0 - 3, w, 6);                       // the tier line at its lamps
        if (k === 6) { for (let x = 20; x < w; x += 54) star(g, x, y0 / 2, 7, "#fff6c8"); continue; }
        const mid = (y0 + y1) / 2, side = w * .36;
        // the name up the left side, the payout up the right
        g.save(); g.translate(side / 2, mid); g.rotate(-Math.PI / 2);
        g.font = "900 " + Math.round(Math.min(side * .62, 64)) + "px " + SANS; g.textAlign = "center"; g.textBaseline = "middle";
        g.lineWidth = 6; g.strokeStyle = "#1a0d26"; g.strokeText(NAMES[k], 0, 0, (y0 - y1) * .9); g.fillStyle = "#ffffff"; g.fillText(NAMES[k], 0, 0, (y0 - y1) * .9);
        g.restore();
        const p = pays(TIERS[k]);
        g.save(); g.translate(w - side / 2, mid); g.rotate(-Math.PI / 2);
        g.font = "900 " + Math.round(Math.min(side * .5, 54)) + "px " + SANS; g.textAlign = "center"; g.textBaseline = "middle";
        g.lineWidth = 6; g.strokeStyle = "#1a0d26"; const t = p ? "PAYS " + p : "NO PRIZE";
        g.strokeText(t, 0, 0, (y0 - y1) * .9); g.fillStyle = p ? "#ffe27a" : "#e8e0ff"; g.fillText(t, 0, 0, (y0 - y1) * .9);
        g.restore();
    }
    // the tick marks beside the channel, every 5 points, numbered every 10
    g.textBaseline = "middle"; g.font = "800 22px " + SANS;
    for (let p = 0; p <= 95; p += 5) {
        const y = Y(py(p)), long = p % 10 === 0;
        g.fillStyle = "#ffffff";
        g.fillRect(w * .5 - 46 - (long ? 22 : 10), y - 2, long ? 22 : 10, 4);
        g.fillRect(w * .5 + 46, y - 2, long ? 22 : 10, 4);
        if (long && p) { g.textAlign = "right"; g.fillText(p, w * .5 - 72, y); }
    }
}
function title(g, w, h) {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, "#c8102e"); grd.addColorStop(1, "#6a0614");
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = "#ffffff12"; for (let x = -h; x < w; x += 50) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.lineTo(x + h + 22, 0); g.lineTo(x + 22, h); g.fill(); }
    for (let i = 0; i < 14; i++) star(g, 24 + (i * 101) % (w - 48), 16 + (i * 47) % (h - 32), 4 + i % 3 * 2, "#fff6c8aa");
    lettering(g, "HIGH STRIKER", w / 2, h * .44, h * .5, w * .92, "#ffd760");
    g.font = "800 " + Math.round(h * .14) + "px " + SANS; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffeec2";
    g.fillText("★ RING THE BELL · WIN 15 TICKETS ★", w / 2, h * .85, w * .9);
}
function housing(g, w, h) {
    g.fillStyle = "#1d3f9a"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++) star(g, 20 + (i * 89) % (w - 40), 20 + (i * 53) % (h - 40), 5 + i % 3 * 2, "#fff6c855");
    lettering(g, "TEST YOUR", w / 2, h * .28, h * .2, w * .86, "#ffeec2");
    lettering(g, "STRENGTH", w / 2, h * .56, h * .25, w * .9, "#ffd760");
    g.font = "800 " + Math.round(h * .085) + "px " + SANS; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffffff";
    g.fillText("HIT IN THE GOLD!", w / 2, h * .84, w * .9);
}
function sign(g, w, h) {
    g.fillStyle = "#14102a"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#f1bd6c"; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18);
    lettering(g, "HIGH STRIKER", w / 2, h * .09, w * .13, w * .86, "#ffd760");
    g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = "#ffeec2";
    g.font = "900 " + Math.round(w * .14) + "px " + SANS; g.fillText(STAKE + " TICKETS", w / 2, h * .25);
    g.font = "700 " + Math.round(w * .06) + "px " + SANS; g.fillText("3 SWINGS · BEST ONE PAYS", w / 2, h * .32, w * .86);
    [["95+  RING THE BELL", 15, 6], ["80+  IRON ARM", 5, 4], ["50+  GOOD ARM", 1, 2], ["0–49", 0, 0]].forEach(([t, n, k], i) => {
        const y = h * (.45 + i * .1);
        g.fillStyle = COL[k]; g.fillRect(w * .08, y - w * .065, w * .06, w * .07);
        g.textAlign = "left"; g.fillStyle = "#ffeec2"; g.font = "800 " + Math.round(w * .06) + "px " + SANS; g.fillText(t, w * .18, y, w * .5);
        g.textAlign = "right"; g.fillStyle = n ? "#ffd760" : "#b8b0d8"; g.font = "900 " + Math.round(w * .07) + "px " + SANS; g.fillText(n ? "WIN " + n : "—", w * .92, y);
    });
    g.textAlign = "center"; g.fillStyle = "#c9c0f0"; g.font = "600 " + Math.round(w * .052) + "px " + SANS;
    g.fillText("Stop the power bar in the gold", w / 2, h * .9);
}
// The swing-timing dial: power zones round a 240° arc, the three swing scores below, and a message.
function gauge(g, w, h, site, tally = [], msg = "", win = false) {
    const cx = w / 2, cy = h * .522, R = w * .43;
    const grd = g.createRadialGradient(cx, cy, 10, cx, cy, w * .7); grd.addColorStop(0, win ? "#fff2b0" : "#24204a"); grd.addColorStop(1, win ? "#e08a10" : "#0c0a1c");
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    const ang = p => (-90 + (p - 50) * DIAL) * Math.PI / 180;
    for (let k = 0; k < 7; k++) {
        const a0 = ang(TIERS[k]), a1 = ang(k < 6 ? TIERS[k + 1] : 100);
        g.beginPath(); g.arc(cx, cy, R, a0, a1); g.arc(cx, cy, R * .72, a1, a0, true); g.closePath(); g.fillStyle = COL[k]; g.fill();
    }
    g.lineWidth = 3; g.strokeStyle = "#ffffff";
    for (let p = 0; p <= 100; p += 10) {
        const a = ang(p); g.beginPath(); g.moveTo(cx + Math.cos(a) * R * .7, cy + Math.sin(a) * R * .7); g.lineTo(cx + Math.cos(a) * R * .6, cy + Math.sin(a) * R * .6); g.stroke();
    }
    g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "900 26px " + SANS; g.fillStyle = "#ffffff";
    for (const p of [0, 50, 80, 100]) { const a = ang(p); g.fillText(p === 100 ? "BELL" : p, cx + Math.cos(a) * R * .48, cy + Math.sin(a) * R * .48); }
    // the tally: three score windows in the free wedge under the dial
    for (let i = 0; i < SWINGS; i++) {
        const x = cx + (i - 1) * w * .2, y = h * .84, v = tally[i];
        g.fillStyle = v == null ? "#ffffff18" : COL[tierOf(v)]; g.fillRect(x - w * .085, y - h * .06, w * .17, h * .12);
        g.fillStyle = "#ffffff"; g.font = "900 " + Math.round(h * .08) + "px " + SANS; g.fillText(v == null ? "–" : String(v), x, y + 2);
    }
    if (msg) {
        g.font = "900 " + Math.round(h * .07) + "px " + SANS; g.fillStyle = win ? "#3a0f00" : "#ffe27a";
        g.fillText(msg, cx, h * .955, w * .92);
    }
}

export const highStriker = {
    id: "striker", model: "arcade-striker", url: modelUrl,
    boxes: [[-.95, .95, -.75, 1.05]],
    zone: [-1.1, 1.1, 1.05, 2.4],
    shared: {"Art scale": [256, 1856, scale, .55], "Art title": [1024, 314, title, 1.15], "Art housing": [512, 466, housing, .6],
        "Art sign": [330, 462, sign, .8]},
    own: {"Art gauge": [512, 548, gauge, .9]},
    make: rigStriker
};

function rigStriker(ctx) {
    const node = n => ctx.node(n);
    const lever = node("Lever"), puck = node("Puck"), bell = node("Bell"), needle = node("Needle"), mallet = node("Mallet");
    const tiers = [0, 1, 2, 3, 4, 5, 6].map(k => node("Tier " + k)), beacon = node("Beacon");
    const hands = [node("Hand L"), node("Hand R")], arms = [node("Arm L"), node("Arm R")], body = [...hands, ...arms];
    for (const n of body) n.enabled = false;
    const root = mallet.parent, va = new Vec3(), vb = new Vec3();
    const puckHome = puck.getLocalPosition().clone(), needleHome = needle.getLocalPosition().clone();
    const glowMat = n => { const m = ctx.ownMaterial(n); return m ? {m, base: m.emissive.clone(), at: 1} : null; };
    const tierMat = tiers.map((t, k) => glowMat("Tier " + k)), beaconMat = glowMat("Beacon");
    const tierLit = [0, 0, 0, 0, 0, 0, 0];
    const home = mallet.getLocalPosition(); RACK.p = [home.x, home.y, home.z];
    let mode = "idle", modeT = 0, clock = 0, times = [], scores = [], out = null, show = null;
    let swing = null, u = 0, v = 0, flying = false, reached = -1, rang = 0, bounces = 0;
    let leverA = 0, leverV = 0, bellA = 0, bellV = 0, look = 0, needleP = 0, lastGauge = "";
    let grab = 0, fp = 0, heldP = 0, live = null, eye = [0, 1.66, 2.3];

    const set = m => { mode = m; modeT = 0; };
    const glow = (g, x) => { if (g && Math.abs(g.at - x) > .02) { g.at = x; g.m.emissive.copy(g.base).mulScalar(x); g.m.update(); } };
    const gaugeSay = (...args) => { const key = JSON.stringify(args); if (key !== lastGauge) { lastGauge = key; ctx.repaint("Art gauge", ...args); } };
    const pose = (a, b, t) => ({p: a.p.map((x, i) => x + (b.p[i] - x) * t), a: a.a + (b.a - a.a) * t});
    const putMallet = m => { mallet.setLocalPosition(m.p[0], m.p[1], m.p[2]); mallet.setLocalEulerAngles(m.a, 0, 0); };
    const best = () => scores.length ? Math.max(...scores) : 0;
    const busy = () => !!swing || flying;
    const held = x => pose(READY0, READY1, clamp(x, 0, 1));

    function hit() {
        // the swing lands: the lever kicks, the puck launches toward its height (a bell hit aims just past the bell)
        const p = scores[scores.length - 1], h = py(p) - PY0 + (p >= 95 ? .08 : 0);
        v = Math.sqrt(2 * G * Math.max(h, .004)); u = Math.max(u, 0); flying = true; reached = -1; bounces = 0;
        tierLit.fill(0);
        leverV = 900; ctx.sound("malletThump", {vel: .4 + p / 160}); ctx.sound("strikerRise", {vel: p / 100});
        if (p >= 80) ctx.sound("railHum", {vel: .5, dur: .4});
    }
    function doSwing() {
        if (mode !== "aim" || busy() || times.length >= SWINGS) return null;
        const t = Math.round(clamp(clock * 1000, 0, 60000)), p = power(t);
        times.push(t); scores.push(p);
        swing = {t: 0, p, from: grab < 1 ? pose(RACK, held(heldP / 100), ease(grab)) : held(heldP / 100)};
        ctx.sound("malletSwing", {vel: .5 + p / 200});
        gaugeSay(scores, "SWING " + times.length + ": " + p, false);
        return times.length === SWINGS ? {times: times.slice()} : null;
    }
    function reset() {
        times = []; scores = []; out = null; show = null; swing = null; flying = false; u = 0; v = 0; reached = -1;
        tierLit.fill(0); putMallet(RACK);
    }

    return {
        movers: [lever, puck, bell, needle, mallet, ...tiers, beacon, ...body],
        light: [0, 2.6, 1.6],
        action: "Swing!",
        camera(aspect) {
            // outside a round: the whole tower; in a round: first person over the pad, looking up after the puck
            const vf = 50, t = Math.tan(vf * Math.PI / 360);
            const f = look, d = Math.max(3.1, 1.08 / (t * aspect)), u = ease(fp);
            const farEye = [0, 1.45 + .4 * f, d + 1.4 * f], farAt = [-.12 * (1 - f), 1.2 + 3.1 * f, -.3];
            const nearEye = [0, 1.66 + .14 * f, 2.3 + .7 * f], nearAt = [0, .95 + 3.2 * f, .62 - .9 * f];
            eye = farEye.map((x, i) => x + (nearEye[i] - x) * u);
            return {eye, target: farAt.map((x, i) => x + (nearAt[i] - x) * u), fov: vf};
        },
        power() {
            // the shared power bar: the live reading while aiming, the swing's own while it plays out
            if (mode !== "aim" || (!swing && (live == null || grab < 1))) return null;
            const v = swing ? swing.p : live;
            return {value: v / 100, gold: .05, label: swing ? (v >= 95 ? "★ " + v + " — RING THE BELL! ★" : "POWER " + v) : "POWER " + v, hit: !!swing && swing.t < .6};
        },
        enter() { gaugeSay([], "INSERT " + STAKE + " TICKETS", false); },
        start() {
            reset(); set("aim"); clock = 0;
            ctx.sound("roundStart");
            gaugeSay([], "SWING AT THE PEAK!", false);
        },
        ready: () => mode === "aim" && !busy() && times.length < SWINGS,
        say(p) {
            if (p.phase === "aim") return busy() ? "Swing " + times.length + ": " + scores[scores.length - 1] + "!" : "Swing " + (times.length + 1) + " of 3 — stop the bar in the gold";
            if (p.phase === "sending" || p.phase === "show") return "Swing 3: " + (scores[2] ?? "") + "!";
            if (p.phase === "result" && out) return out.tickets > 0 ? "Best " + best() + " — " + out.tickets + " tickets!" : "Best " + best() + ". Need 50 to win. Again?";
            return "";
        },
        act: doSwing,
        key(code, p) { if (p.phase === "aim" && (code === "KeyF" || code === "ArrowUp")) { const i = doSwing(); if (i) ctx.commit(i); } },
        result(o) { out = o; },
        done: () => !!out && mode === "aim" && times.length === SWINGS && !busy() && modeT > .5,
        celebrate(n) {
            show = {t: 0, n, count: 0};
            if (n >= 15) { ctx.sound("goldBell", {delay: .15}); bellV += 300; }
        },
        leave() { reset(); set("idle"); grab = 0; fp = 0; for (const n of body) n.enabled = false; gaugeSay([], "INSERT " + STAKE + " TICKETS", false); },
        update(dt, time, active) {
            modeT += dt;
            if (mode === "aim") {
                clock += dt;
                // nobody walks away mid-round with a stake hanging: swing for them before the 60 s limit
                if (clock > 57 && !busy() && times.length < SWINGS && ctx.playing?.phase === "aim") { const i = doSwing(); if (i) ctx.commit(i); }
            }
            // ---- the needle: live power while aiming, parked on the swing's reading while it plays out
            live = mode === "aim" && times.length < SWINGS ? power(Math.round(clock * 1000)) : null;
            const target = swing ? swing.p : live ?? (mode === "aim" ? best() : ctx.playing ? 0 : 50 + 46 * Math.sin(time * 1.3));   // idle: a lazy sweep
            needleP += (target - needleP) * Math.min(1, dt * (live != null && !swing ? 30 : 8));
            needle.setLocalPosition(needleHome); needle.setLocalEulerAngles(0, 0, (50 - needleP) * DIAL);
            const beat = STRIKE_MS / 1000;                      // a tick each time the bar tops out
            if (live != null && !busy() && grab >= 1 && Math.floor(clock / beat - .5) !== Math.floor((clock - dt) / beat - .5)) ctx.sound("tick", {vel: .14, pitch: 1.6});

            // ---- the mallet in the player's hands: up from the rack, riding the power, slammed onto the pad
            const holding = mode === "aim" && (times.length < SWINGS || !!swing);
            grab = clamp(grab + (holding ? dt : -dt) / .45, 0, 1);
            fp += ((mode === "aim" ? 1 : 0) - fp) * Math.min(1, dt * 3);
            if (live != null) heldP += (live - heldP) * Math.min(1, dt * 30);
            let P = held(heldP / 100);
            if (swing) {
                swing.t += dt;
                const s = swing.t, a = swing.from, cock = {p: [a.p[0], a.p[1] + .05, a.p[2] + .04], a: a.a + 18};
                if (s < .07) P = pose(a, cock, ease(s / .07));
                else if (s < .16) P = pose(cock, HIT, ((s - .07) / .09) ** 2);
                else if (s < .5) P = HIT;
                else if (s < .85) P = pose(HIT, P, ease((s - .5) / .35));
                else swing.home = true;
                if (s >= .16 && !swing.hit) { swing.hit = true; hit(); }
                if (swing.home && !flying) swing = null;
            }
            putMallet(swing || grab >= 1 ? P : pose(RACK, P, ease(grab)));
            // the hands ride the mallet; each arm runs from its wrist back to the shoulder under the camera
            const showHands = grab > .02 && mode === "aim";
            for (const n of body) if (n.enabled !== showHands) n.enabled = showHands;
            if (showHands) {
                const mw = mallet.getWorldTransform(), rw = root.getWorldTransform();
                [WRIST_L, WRIST_R].forEach((w, i) => {
                    mw.transformPoint(va.set(w[0], w[1], w[2]), va);
                    rw.transformPoint(vb.set(eye[0] + (i ? 1 : -1) * SHOULDER[0], eye[1] + SHOULDER[1], eye[2] + SHOULDER[2]), vb);
                    arms[i].setPosition(va);
                    vb.sub(va).normalize(); arms[i].lookAt(va.sub(vb));                 // +z (the arm) toward the shoulder
                });
            }
            // ---- the puck: ballistic up the rods; the bell stops a champion, the kicker catches it at the foot
            if (flying) {
                v -= G * dt; u += v * dt;
                const y = PY0 + u;
                for (let k = 0; k < 7; k++) if (!tierLit[k] && y >= lampY(k) - .02) {
                    tierLit[k] = 1; reached = k; ctx.sound("scorePop", {vel: .3, pitch: .8 + k * .12});
                }
                if (y >= PYTOP && v > 0) {
                    u = PYTOP - PY0; v = -v * .3; rang = 1;
                    ctx.sound("strikerBell"); ctx.sound("goldBell", {vel: .5, delay: .05}); bellV += 420;
                    gaugeSay(scores, "★ DING! CHAMPION! ★", true);
                }
                if (u <= 0 && v < 0) {
                    u = 0;
                    if (-v > 1.2 && bounces < 2) { v = -v * .22; bounces++; ctx.sound("tick", {vel: .5}); leverV += 120; }
                    else {
                        v = 0; flying = false; modeT = 0; ctx.sound("malletThump", {vel: .15});
                        const p = scores[scores.length - 1];
                        if (p < 95) gaugeSay(scores, NAMES[tierOf(p)] + (pays(p) ? " · PAYS " + pays(p) : ""), false);
                    }
                }
            }
            puck.setLocalPosition(puckHome.x, puckHome.y + u, puckHome.z);
            const want = flying ? clamp(u / (PYTOP - PY0), 0, 1) : 0;
            look += (want - look) * Math.min(1, dt * (want > look ? 5 : 1.6));

            // ---- the lever kicks and settles; the bell rocks when it rings
            leverV += (-leverA * 160 - leverV * 10) * dt; leverA = clamp(leverA + leverV * dt, -2, 7);
            lever.setLocalEulerAngles(leverA, 0, 0);
            bellV += (-bellA * 90 - bellV * 2.2) * dt; bellA = clamp(bellA + bellV * dt, -26, 26);
            bell.setLocalEulerAngles(0, 0, bellA);
            rang = Math.max(0, rang - dt * .35);

            // ---- tier lamps: the ones the puck passed stay lit, the top one reached flashes
            for (let k = 0; k < 7; k++) {
                let x = ctx.playing || show ? .35 : .5 + .4 * Math.sin(time * 2 - k * .7);       // idle: a slow ripple up the tower
                if (tierLit[k]) x = k === reached && !flying ? (Math.floor(time * 7) % 2 ? 4 : 1.6) : 2.6;
                glow(tierMat[k], x);
            }
            glow(beaconMat, rang > 0 || (show && show.n >= 15) ? (Math.floor(time * 10) % 2 ? 6 : .6) : 1 + .3 * Math.sin(time * 3));

            // ---- the payout show on the gauge
            if (show) {
                show.t += dt;
                if (show.n > 0) {
                    const c = Math.min(show.n, Math.floor(show.t / .07));
                    if (c !== show.count) { show.count = c; ctx.sound("scorePop", {vel: .25, pitch: 1 + c / show.n * .5}); }
                    gaugeSay(scores, "WIN " + show.count + "!", true);
                } else gaugeSay(scores, "BEST " + best() + " · NEED 50", false);
                if (show.t > 3.2) show = null;
            }

            // ---- bulbs: a slow chase idle, quicker while swinging, racing with the puck, a strobe for a win
            const phase = time + ctx.site.x * .37;
            if (show && show.n > 0 || rang > .5) { const s = Math.floor(phase * 14) % 2; ctx.bulbs(s ? 2.8 : .2, s ? .2 : 2.8); }
            else if (show) ctx.bulbs(.3, .3);
            else if (flying || mode === "aim") { const s = Math.floor(phase * (flying ? 10 : 3)) % 2; ctx.bulbs(s ? 1.6 : .3, s ? .3 : 1.6); }
            else { const s = Math.floor(phase * 1.4) % 2; ctx.bulbs(s ? 1.25 : .35, s ? .35 : 1.25); }
        }
    };
}
