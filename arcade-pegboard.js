// Big Top Drop: the giant stand-up peg board (wallet id "pegdrop"). Model: Assets/Ticket Arcade/build_pegboard.py.
// The player slides the carriage along the top rail and lets go. The wallet picks the path (big-top.mjs, pegdrop):
// path[10] / 2 is the bin. The puck gets there by real bounces worked out in arcade-pegsim.js, replayed here.
// The numbers below mirror the build script, in the board's own space (floor at y 0, face at z 0, player at +z).
import { Vec3 } from "playcanvas";
import modelUrl from "./models/arcade-pegboard.glb?url";
import { bins } from "./big-top.mjs";
import { lettering, star } from "./big-top-print.js";
import { pic, drawPic } from "./arcade-pics.js";
import { simulateDrop, REC_DT } from "./arcade-pegsim.js";

const H = .085, ROW0 = 2.42, DV = .165, PUCK_R = .05, PUCK_Z = .035, CARRIAGE_Y = 2.62, BIN_BOT = .48;
const LIFT = PUCK_R + .0095;                     // the puck resting on a peg shaft
const PEG_ROWS = 10;                              // pin rows 0-9; row 10 is the bins
const TX = 1.13, TUBE_BOT = .52, TUBE_TOP = 2.49, ELBOW = .13;
const xs = p => (p - 10) * H;
const G = 9;                                     // matches arcade-pegsim.js
const PRESS = new Vec3(0, -Math.cos(25 * Math.PI / 180), -Math.sin(25 * Math.PI / 180));
const STAKE = 5;
const best = Math.max(...bins);

// ---- painted art
function marquee(g, w, h) {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#2b1458"); sky.addColorStop(1, "#5a1a5e");
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h * 1.25);
    for (let i = 0; i < 28; i++) { g.rotate(Math.PI / 14); g.fillStyle = i % 2 ? "#ffffff10" : "#ffd76012"; g.fillRect(-30, 0, 60, -w); }
    g.restore();
    for (let i = 0; i < 26; i++) star(g, 20 + (i * 97) % (w - 40), 18 + (i * 53) % (h - 36), 4 + i % 3 * 2, "#fff6c8" + (i % 2 ? "aa" : "ff"));
    lettering(g, "BIG TOP DROP", w / 2, h * .46, h * .42, w * .9, "#ffd760");
    g.font = "800 " + Math.round(h * .12) + "px system-ui"; g.textAlign = "center"; g.fillStyle = "#ffeec2";
    g.fillText("★ SLIDE · DROP · WIN UP TO " + best + " TICKETS ★", w / 2, h * .85);
}
function sign(g, w, h) {
    g.fillStyle = "#1b1030"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#f1bd6c"; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18);
    lettering(g, "BIG TOP", w / 2, h * .1, w * .17, w * .84, "#ffd760");
    lettering(g, "DROP", w / 2, h * .2, w * .2, w * .84, "#ffd760");
    g.textAlign = "center"; g.fillStyle = "#ffeec2";
    g.font = "900 " + Math.round(w * .14) + "px system-ui"; g.fillText(STAKE + " TICKETS", w / 2, h * .34);
    g.font = "700 " + Math.round(w * .07) + "px system-ui"; g.fillText("PER DROP", w / 2, h * .4);
    g.font = "800 " + Math.round(w * .075) + "px system-ui";
    const rows = [...new Set(bins)].filter(v => v > 0).sort((a, b) => b - a);
    rows.forEach((v, i) => {
        const y = h * (.52 + i * .09), n = bins.filter(b => b === v).length;
        g.fillStyle = v === best ? "#ffd760" : "#ffeec2";
        g.textAlign = "left"; g.fillText(n === 1 ? "Centre bin" : n + " bins", w * .12, y);
        g.textAlign = "right"; g.fillText(v + " tix", w * .88, y);
    });
    g.textAlign = "center"; g.fillStyle = "#c9b6e6"; g.font = "600 " + Math.round(w * .06) + "px system-ui";
    g.fillText("Every drop is a fair chance", w / 2, h * .92);
}
// The playfield board behind the pegs: blue stripes, one per peg column, edged with gold pinstripes, a sunburst
// glow from the top and a scatter of faint stars. Canvas x runs across the board (u 0..1), y down from the top.
function board(g, w, h) {
    const cw = w / 11;
    for (let i = 0; i < 11; i++) {
        const grd = g.createLinearGradient(i * cw, 0, (i + 1) * cw, 0);
        const c = i % 2 ? ["#1a3a8e", "#2452b8", "#1a3a8e"] : ["#10245e", "#163276", "#10245e"];
        grd.addColorStop(0, c[0]); grd.addColorStop(.5, c[1]); grd.addColorStop(1, c[2]);
        g.fillStyle = grd; g.fillRect(i * cw, 0, cw + 1, h);
    }
    g.fillStyle = "#e5b456"; for (let i = 1; i < 11; i++) g.fillRect(i * cw - 1.5, 0, 3, h);
    g.fillStyle = "#ffffff22"; for (let i = 0; i < 11; i++) g.fillRect(i * cw + cw * .18, 0, 2, h);
    g.save(); g.translate(w / 2, -h * .05);
    for (let k = 0; k < 18; k++) { g.rotate(Math.PI / 18); g.fillStyle = k % 2 ? "#ffd7600e" : "#ffffff08"; g.beginPath(); g.moveTo(0, 0); g.lineTo(-w * .12, h * 1.2); g.lineTo(w * .12, h * 1.2); g.fill(); }
    g.restore();
    const glow = g.createRadialGradient(w / 2, 0, 0, w / 2, 0, h * .7); glow.addColorStop(0, "#5a7aff40"); glow.addColorStop(1, "#5a7aff00");
    g.fillStyle = glow; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) star(g, 10 + (i * 137) % (w - 20), 12 + (i * 89) % (h - 24), 3 + i % 3, "#fff6c8" + (i % 2 ? "30" : "50"));
    const shade = g.createLinearGradient(0, 0, w, 0);
    shade.addColorStop(0, "#00000055"); shade.addColorStop(.12, "#00000000"); shade.addColorStop(.88, "#00000000"); shade.addColorStop(1, "#00000055");
    g.fillStyle = shade; g.fillRect(0, 0, w, h);
}
// Each face of the puck: white, with the TMWB emblem in the middle.
function puckArt(g, w, h) {
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#d8d4c8"; g.lineWidth = w * .02; g.beginPath(); g.arc(w / 2, h / 2, w * .46, 0, 7); g.stroke();
    drawPic(g, "tmwb", w / 2, h / 2, w * .78);
}
// The bin plaques: 11 cells; `hot` is the bin being celebrated, `on` its blink state.
function binArt(g, w, h, site, hot = -1, on = false, lose = false) {
    const cw = w / 11;
    for (let i = 0; i < 11; i++) {
        const v = bins[i], x = i * cw, lit = i === hot && on;
        const grd = g.createLinearGradient(0, 0, 0, h);
        if (lit && lose) { grd.addColorStop(0, "#5a2a3a"); grd.addColorStop(1, "#2a1020"); }
        else if (lit) { grd.addColorStop(0, "#fff7b0"); grd.addColorStop(1, "#ffb627"); }
        else if (v === best) { grd.addColorStop(0, "#ffcf4a"); grd.addColorStop(1, "#c2700f"); }
        else if (v === 0) { grd.addColorStop(0, "#2e2148"); grd.addColorStop(1, "#1a1230"); }
        else { grd.addColorStop(0, i % 2 ? "#e2384f" : "#2a7fd0"); grd.addColorStop(1, i % 2 ? "#8e1528" : "#163f86"); }
        g.fillStyle = grd; g.fillRect(x, 0, cw, h);
        if (v === best && !lit) for (let k = 0; k < 4; k++) star(g, x + cw * (.2 + .2 * k), h * .12, 6, "#fff3b8");
        g.textAlign = "center"; g.textBaseline = "middle";
        g.font = "900 " + Math.round(h * (v === best ? .5 : .44)) + "px Sancreek, Georgia, serif";
        g.lineWidth = 6; g.strokeStyle = lit ? "#7a2a00" : "#1a0d10"; g.strokeText(String(v), x + cw / 2, h * .54);
        g.fillStyle = lit ? "#5a1500" : v === 0 ? "#8a7aa8" : v === best ? "#fffbe0" : "#fff0d0";
        g.fillText(String(v), x + cw / 2, h * .54);
        g.font = "800 " + Math.round(h * .12) + "px system-ui"; g.fillStyle = lit ? "#5a1500" : "#ffeec2aa";
        g.fillText(v === 1 ? "TICKET" : "TICKETS", x + cw / 2, h * .86);
    }
}
// The pedestal's little screen: big line, small line, optional glow.
function pedestal(g, w, h, site, big = "INSERT " + STAKE, small = "TICKETS · PRESS PLAY", tone = "idle") {
    const bg = {idle: ["#0f2340", "#071226"], aim: ["#1c3a1c", "#081808"], win: ["#ffcf4a", "#b85d06"], lose: ["#3a1530", "#160a18"], drop: ["#2a1450", "#0f0624"]}[tone];
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, bg[0]); grd.addColorStop(1, bg[1]);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = "#ffffff0c"; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
    g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "900 " + Math.round(h * .34) + "px Sancreek, Georgia, serif";
    g.fillStyle = tone === "win" ? "#3a0f00" : "#ffe27a"; g.fillText(big, w / 2, h * .42, w * .92);
    g.font = "800 " + Math.round(h * .12) + "px system-ui";
    g.fillStyle = tone === "win" ? "#4a1a00" : "#ffeec2"; g.fillText(small, w / 2, h * .8, w * .92);
}

export const pegboard = {
    id: "pegdrop", model: "arcade-pegboard", url: modelUrl,
    boxes: [[-1.5, 1.5, -.55, .5], [1.02, 1.44, .73, 1.17]],
    zone: [-1.6, 1.6, .45, 2.3],
    shared: {"Art marquee": [1024, 320, marquee, 1.15], "Art sign": [270, 350, sign, .8], "Art board": [512, 640, board, .45]},
    own: {"Art bins": [1100, 200, binArt, .9], "Art pedestal": [384, 240, pedestal, 1.1], "Art puck": [256, 256, puckArt, .4]},
    make: rigPegboard
};

function rigPegboard(ctx) {
    const carriage = ctx.node("Carriage"), puck = ctx.node("Puck"), crest = ctx.node("Crest star"), button = ctx.node("Play button");
    const home = {carriage: carriage.getLocalPosition().clone(), button: button.getLocalPosition().clone()};
    let k = 5, cx = xs(20), aimFrom = 10;        // chosen slot, carriage x, last slot crossed (for rail clicks)
    let puckState = "seated", puckT = 0, puckX = cx, puckY = CARRIAGE_Y, puckSpin = 0, puckSpinV = 0, puckScale = 1;
    let run = null, evAt = 0, spin0 = 0, path = null, landedBin = -1, won = 0, settle = 0, landed = false;
    let starSpin = 0, starSpeed = .6, pressT = 1, flash = 0, show = null, chase = 1, ret = 0;
    let say = "", lastPed = "";
    const ped = (big, small, tone) => { const key = big + small + tone; if (key !== lastPed) { lastPed = key; ctx.repaint("Art pedestal", big, small, tone); } };
    const binsPaint = (hot, on, lose) => ctx.repaint("Art bins", hot, on, lose);
    pic("tmwb", () => { try { ctx.repaint("Art puck"); } catch { /* keeps the plain white face */ } });

    function placePuck() {
        puck.setLocalPosition(puckX, puckY, PUCK_Z);
        puck.setLocalEulerAngles(0, 0, puckSpin * 180 / Math.PI);
        puck.setLocalScale(puckScale, puckScale, puckScale);
    }
    function press() { pressT = 0; ctx.sound("buttonPress"); }
    // The wallet alone decides the bin; arcade-pegsim.js finds a run of real bounces that ends in it, and this replays it.
    function plan(p) {
        run = simulateDrop(p[0] / 2, p[10] / 2); evAt = 0;
        if (run) return;
        // never seen in 660 test drops: a plain fall into the bin so the round still ends
        const x = xs(p[10]), pts = [];
        for (let t = 0, y = ROW0 + LIFT; y > BIN_BOT + PUCK_R; t += REC_DT) { y = ROW0 + LIFT - G * t * t / 2; pts.push(x, Math.max(BIN_BOT + PUCK_R, y), 0); }
        run = {pts, ev: [], T: (pts.length / 3 - 1) * REC_DT, x, w: 0};
    }
    function release() {
        puckState = "fall"; puckT = 0; puckX = xs(2 * k); puckY = CARRIAGE_Y; landed = false; puckSpinV = 0; run = null;
        ctx.sound("puckRelease"); press();
        starSpeed = 2.4; chase = 3;
        ped("GOOD LUCK!", "DROPPING FROM SLOT " + (k + 1), "drop");
    }
    function clack(row, v) {
        ctx.sound("pegClack", {vel: .2 + v * .7, row, pitch: .96 + Math.random() * .08});
        flash = .09;
    }

    return {
        movers: [carriage, puck, crest, button],
        light: [0, 2.3, 2.2],
        action: "Drop!",
        camera(aspect) {
            const vf = 46, t = Math.tan(vf * Math.PI / 360);
            const d = Math.max(1.6 / t, 1.62 / (t * aspect));
            const follow = puckState === "hop" || puckState === "fall" ? (puckY - 1.95) * .12 : 0;
            return {eye: [0, 1.95 + follow, d], target: [0, 1.92 + follow, 0], fov: vf};
        },
        enter() { say = ""; ped("INSERT " + STAKE, "TICKETS · PRESS PLAY", "idle"); },
        start() {
            press(); show = null; won = 0; landedBin = -1; binsPaint(-1);
            ctx.sound("roundStart", {delay: .3});
            ped("SLIDE & DROP", "◀ ▶ AIM · SPACE / RELEASE TO DROP", "aim");
            chase = 2;
        },
        ready: () => puckState === "seated",
        say(p) {
            if (p.phase === "aim") return puckState === "seated" ? "Slot " + (k + 1) + " of 11 — drag or use ◀ ▶, then let go or press Space" : "The puck is coming back up the tube…";
            if (p.phase === "show" || p.phase === "sending") return "Down it goes…";
            if (p.phase === "result") return won > 0 ? "Bin pays " + won + " tickets!" : "Zero bin. One more drop?";
            return say;
        },
        act() {
            if (puckState !== "seated") return null;
            release();
            return {choice: k};
        },
        key(code, p) {
            if (p.phase !== "aim" || puckState !== "seated") return;
            if (code === "ArrowLeft" || code === "KeyA") k = Math.max(0, k - 1);
            if (code === "ArrowRight" || code === "KeyD") k = Math.min(10, k + 1);
        },
        pointer(type, ray) {
            if (ray.phase !== "aim" || puckState !== "seated") return;
            if (Math.abs(ray.d.z) > 1e-4) {
                const t = (PUCK_Z - ray.o.z) / ray.d.z, x = ray.o.x + ray.d.x * t;
                k = Math.max(0, Math.min(10, Math.round(x / (2 * H) + 5)));
            }
            if (type === "pointerup") { const input = this.act(); if (input) ctx.commit(input); }
        },
        result(out) { path = out.path; landedBin = path[10] / 2; won = out.tickets; plan(path); },
        // latched, so a long frame that carries the puck straight on into the trap still ends the round
        done: () => landed && (puckState !== "binned" || settle > .35),
        celebrate(n) {
            show = {t: 0, n, count: 0};
            starSpeed = n >= best ? 9 : n > 0 ? 5 : .3;
            chase = n > 0 ? 6 : 0;
            if (n >= best) ctx.sound("relayChase", {n: 14, delay: .2});
        },
        leave() {
            if (!run && (puckState === "fall" || puckState === "wait")) puckState = "seated";
            else if (puckState === "fall" || puckState === "hop" || puckState === "wait") { puckState = "binned"; settle = 1; }
            ped("INSERT " + STAKE, "TICKETS · PRESS PLAY", "idle"); chase = 1; starSpeed = .6;
        },
        update(dt, time, active) {
            // carriage: glides to the chosen slot while aiming, home otherwise
            const seated = puckState === "seated";
            const want = ctx.playing?.phase === "aim" && seated ? xs(2 * k) : puckState === "seated" || puckState === "return" || puckState === "tube" ? xs(20) : cx;
            const step = Math.sign(want - cx) * Math.min(Math.abs(want - cx), dt * (seated ? 1.6 : 3));
            if (step) {
                cx += step;
                const slot = Math.round(cx / (2 * H) + 5);
                if (slot !== aimFrom) { aimFrom = slot; ctx.sound("railHum", {vel: .4, dur: .1}); ctx.sound("tick", {vel: .2}); }
            }
            carriage.setLocalPosition(cx, home.carriage.y, home.carriage.z);

            // the puck
            puckT += dt;
            if (puckState === "seated") { puckX = cx; puckY = CARRIAGE_Y; puckScale = 1; }
            else if (puckState === "fall") {
                const y = CARRIAGE_Y - G * puckT * puckT / 2;
                if (y <= ROW0 + LIFT) {
                    puckY = ROW0 + LIFT;
                    if (run) { puckState = "hop"; puckT = 0; spin0 = puckSpin; }
                    else { puckState = "wait"; puckT = 0; ctx.sound("pegClack", {vel: .5, row: 0}); }
                } else puckY = y;
            } else if (puckState === "wait") {
                // the wallet has not answered yet: the puck teeters on the top peg
                puckY = ROW0 + LIFT + Math.abs(Math.sin(puckT * 9)) * .012 * Math.exp(-puckT * 2);
                if (run) { puckState = "hop"; puckT = 0; spin0 = puckSpin; }
            } else if (puckState === "hop") {
                // replay the simulated run: every strike clacks, and the puck spins the way it was thrown
                while (evAt < run.ev.length && run.ev[evAt] <= puckT) { clack(run.ev[evAt + 1], run.ev[evAt + 2]); evAt += 3; }
                if (puckT >= run.T) {
                    puckX = run.x; puckY = BIN_BOT + PUCK_R; puckSpinV = run.w; puckSpin = spin0 + run.pts.at(-1);
                    puckState = "binned"; settle = 0; landed = true; ctx.sound("puckLand", {vel: .8}); flash = .2;
                } else {
                    const p = run.pts, n = p.length / 3, f = Math.min(puckT / REC_DT, n - 1), j = Math.min(Math.floor(f), n - 2), u = f - j;
                    puckX = p[3 * j] + (p[3 * j + 3] - p[3 * j]) * u;
                    puckY = p[3 * j + 1] + (p[3 * j + 4] - p[3 * j + 1]) * u;
                    puckSpin = spin0 + p[3 * j + 2] + (p[3 * j + 5] - p[3 * j + 2]) * u;
                }
            } else if (puckState === "binned") {
                settle += dt; puckSpin += puckSpinV * dt; puckSpinV *= Math.exp(-dt * 6);
                puckY = BIN_BOT + PUCK_R + Math.abs(Math.sin(settle * 14)) * .03 * Math.exp(-settle * 7);
                // the puck drops through the trap and rides back up the tube while the bin is still blinking. This
                // runs on its own clock: pressing Play again clears the payout show, so waiting on it left the puck
                // in the bin for good and the next round could never drop.
                if (settle > .9) { puckState = "trap"; puckT = 0; }
            } else if (puckState === "trap") {
                puckScale = Math.max(0, 1 - puckT / .2); puckY -= dt * .3;
                if (puckT > .3) { puckState = "tube"; puckT = 0; puckScale = 1; ctx.sound("tubeWhoosh", {dur: .7}); ret = 0; }
            } else if (puckState === "tube") {
                // up the glass tube, round the elbow and across into the carriage at home
                ret = Math.min(1, ret + dt / .7);
                const up = TUBE_TOP - TUBE_BOT, arc = Math.PI / 2 * ELBOW, across = TX - ELBOW - xs(20), total = up + arc + across;
                let s = (1 - (1 - ret) ** 2) * total;
                if (s < up) { puckX = TX; puckY = TUBE_BOT + s; }
                else if ((s -= up) < arc) { const a = s / ELBOW; puckX = TX - ELBOW + Math.cos(a) * ELBOW; puckY = TUBE_TOP + Math.sin(a) * ELBOW; }
                else { puckX = TX - ELBOW - (s - arc); puckY = CARRIAGE_Y; }
                puckSpin += dt * 8;
                if (ret >= 1 && Math.abs(cx - xs(20)) < .005) { puckState = "seated"; puckSpin = 0; ctx.sound("puckRelease", {vel: .3, pitch: 1.3}); }
            }
            placePuck();

            // payout show: blink the bin, count the tickets up on the pedestal
            if (show) {
                show.t += dt;
                const blink = Math.floor(show.t * 7) % 2 === 0;
                if (show.blink !== blink) { show.blink = blink; binsPaint(landedBin, blink || show.t > 2.6, show.n === 0); }
                if (show.n > 0) {
                    const c = Math.min(show.n, Math.floor(show.t / .07));
                    if (c !== show.count) { show.count = c; ctx.sound("scorePop", {vel: .25, pitch: 1 + c / show.n * .5}); }
                    ped("WIN " + show.count + "!", show.n >= best ? "★ JACKPOT BIN ★" : "TICKETS PRINTING", "win");
                } else ped("SO CLOSE!", "PRESS PLAY TO DROP AGAIN", "lose");
                if (show.t > 3.2) { show = null; starSpeed = .6; chase = 1; binsPaint(-1); }
            } else if (ctx.playing?.phase === "result" && puckState === "seated") ped("PLAY AGAIN", STAKE + " TICKETS · PRESS PLAY", "idle");

            // the crest star, the play button, the bulbs
            starSpeed += ((show ? starSpeed : puckState === "hop" ? 2.4 : .6) - starSpeed) * Math.min(1, dt * 1.5);
            starSpin += dt * starSpeed;
            crest.setLocalEulerAngles(0, starSpin * 57.3, 0);
            pressT = Math.min(1, pressT + dt / .22);
            const depth = .012 * Math.sin(Math.PI * pressT);
            button.setLocalPosition(home.button.x + PRESS.x * depth, home.button.y + PRESS.y * depth, home.button.z + PRESS.z * depth);
            flash = Math.max(0, flash - dt);
            const phase = time + ctx.site.x * .37;
            if (show && show.n > 0) { const s = Math.floor(phase * 12) % 2; ctx.bulbs(s ? 2.6 : .25, s ? .25 : 2.6); }
            else if (show) ctx.bulbs(.3, .3);
            else if (flash > 0) ctx.bulbs(2.4, 2.4);
            else { const s = Math.floor(phase * (active ? chase * 1.6 : 1.4)) % 2; ctx.bulbs(s ? 1.2 : .35, s ? .35 : 1.2); }
        }
    };
}
