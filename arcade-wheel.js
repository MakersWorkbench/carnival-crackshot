// Big Wheel: an 8 ft wheel of fortune (wallet id "wheel"). Model: Assets/Ticket Arcade/build_wheel.py.
// The player stakes, picks a colour on the pedestal and drags the wheel down (or presses Spin). The wallet picks the
// slot (big-top.mjs, wheel); the wheel is already spinning when the answer arrives, and this rig plans a steady
// slowdown that stops that slot under the flapper. Slot i is centred i * 15° clockwise from the top at rest, so a
// wheel turned to angle θ (counter-clockwise, as PlayCanvas rotates about +z) shows slot i at the top when θ = i * 15°.
import { Vec3 } from "playcanvas";
import modelUrl from "./models/arcade-wheel.glb?url";
import { wheel, colors } from "./big-top.mjs";
import { lettering, star } from "./big-top-print.js";

const R = 1.25, CY = 1.8, WZ = .16, N = 24, STEP = 360 / N, STAKE = 5;
const PAYS = [9, 15, 26, 52], NAMES = ["Red", "Blue", "Jade", "Gold"];
const COUNT = [0, 1, 2, 3].map(k => wheel.filter(v => v === k).length);
const PRESS = new Vec3(0, -Math.cos(25 * Math.PI / 180), -Math.sin(25 * Math.PI / 180));
const mod = (a, n) => ((a % n) + n) % n;

// ---- painted art
function face(g, w, h, site, hot = -1, on = false) {
    const c = w / 2, r = w / 2;
    g.clearRect(0, 0, w, h);
    g.fillStyle = "#1b1030"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < N; i++) {
        const k = wheel[i], a0 = (-90 + (i - .5) * STEP) * Math.PI / 180, a1 = a0 + STEP * Math.PI / 180;
        const lit = i === hot && on;
        const grd = g.createRadialGradient(c, c, r * .25, c, c, r);
        grd.addColorStop(0, lit ? "#ffffff" : shade(colors[k], .25)); grd.addColorStop(1, lit ? "#fff3a0" : colors[k]);
        g.beginPath(); g.moveTo(c, c); g.arc(c, c, r, a0, a1); g.closePath(); g.fillStyle = grd; g.fill();
        g.save(); g.translate(c, c); g.rotate((i * STEP) * Math.PI / 180);
        g.textAlign = "center"; g.textBaseline = "middle";
        g.font = "900 " + Math.round(r * .12) + "px Sancreek, Georgia, serif";
        g.lineWidth = 7; g.strokeStyle = "#1a0d10"; g.strokeText(String(PAYS[k]), 0, -r * .78);
        g.fillStyle = lit ? "#7a2a00" : "#fff8e0"; g.fillText(String(PAYS[k]), 0, -r * .78);
        g.font = "800 " + Math.round(r * .04) + "px system-ui"; g.fillStyle = lit ? "#7a2a00" : "#fff8e0cc";
        g.fillText("TICKETS", 0, -r * .66);
        if (k === 3) star(g, 0, -r * .55, r * .035, "#fff3b8");
        else { g.fillStyle = "#ffffff55"; g.beginPath(); g.arc(0, -r * .56, r * .012, 0, 7); g.fill(); }
        g.restore();
    }
}
function shade(hex, t) {
    const n = parseInt(hex.slice(1), 16), f = v => Math.round(v + (255 - v) * t).toString(16).padStart(2, "0");
    return "#" + f(n >> 16) + f(n >> 8 & 255) + f(n & 255);
}
function marquee(g, w, h) {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#2b1458"); sky.addColorStop(1, "#6a1840");
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) star(g, 24 + (i * 89) % (w - 48), 16 + (i * 41) % (h - 32), 4 + i % 3 * 2, "#fff6c8aa");
    lettering(g, "BIG WHEEL", w / 2, h * .5, h * .56, w * .9, "#ffd760");
    g.font = "800 " + Math.round(h * .13) + "px system-ui"; g.textAlign = "center"; g.fillStyle = "#ffeec2";
    g.fillText("★ PICK A COLOUR · WIN UP TO 52 ★", w / 2, h * .9);
}
function sign(g, w, h) {
    g.fillStyle = "#1b1030"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#f1bd6c"; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18);
    lettering(g, "BIG WHEEL", w / 2, h * .12, w * .17, w * .84, "#ffd760");
    g.textAlign = "center"; g.fillStyle = "#ffeec2";
    g.font = "900 " + Math.round(w * .14) + "px system-ui"; g.fillText(STAKE + " TICKETS", w / 2, h * .27);
    g.font = "700 " + Math.round(w * .07) + "px system-ui"; g.fillText("PER SPIN", w / 2, h * .34);
    [3, 2, 1, 0].forEach((k, i) => {
        const y = h * (.47 + i * .1);
        g.fillStyle = colors[k]; g.beginPath(); g.arc(w * .16, y - w * .025, w * .04, 0, 7); g.fill();
        g.font = "800 " + Math.round(w * .075) + "px system-ui"; g.fillStyle = "#ffeec2";
        g.textAlign = "left"; g.fillText(NAMES[k] + " " + COUNT[k] + "/24", w * .24, y);
        g.textAlign = "right"; g.fillStyle = k === 3 ? "#ffd760" : "#ffeec2"; g.fillText(PAYS[k] + " tix", w * .88, y);
    });
    g.textAlign = "center"; g.fillStyle = "#c9b6e6"; g.font = "600 " + Math.round(w * .06) + "px system-ui";
    g.fillText("Land on your colour to win", w / 2, h * .92);
}
function pedestal(g, w, h, site, big = "INSERT " + STAKE, small = "TICKETS · PRESS PLAY", tone = "idle", k = -1) {
    const bg = {idle: ["#0f2340", "#071226"], aim: ["#1c3a1c", "#081808"], win: ["#ffcf4a", "#b85d06"], lose: ["#3a1530", "#160a18"], spin: ["#2a1450", "#0f0624"]}[tone];
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, bg[0]); grd.addColorStop(1, bg[1]);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    if (k >= 0 && tone !== "win") { g.fillStyle = colors[k]; g.fillRect(0, h - 14, w, 14); }
    g.fillStyle = "#ffffff0c"; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
    g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "900 " + Math.round(h * .32) + "px Sancreek, Georgia, serif";
    g.fillStyle = tone === "win" ? "#3a0f00" : "#ffe27a"; g.fillText(big, w / 2, h * .4, w * .92);
    g.font = "800 " + Math.round(h * .12) + "px system-ui";
    g.fillStyle = tone === "win" ? "#4a1a00" : "#ffeec2"; g.fillText(small, w / 2, h * .76, w * .92);
}

export const bigWheel = {
    id: "wheel", model: "arcade-wheel", url: modelUrl,
    boxes: [[-1.5, 1.5, -.62, .52], [.98, 1.42, .7, 1.14]],
    zone: [-1.6, 1.6, .45, 2.4],
    shared: {"Art marquee": [1024, 240, marquee, 1.15], "Art sign": [270, 350, sign, .8]},
    own: {"Art wheel": [1024, 1024, face, .55], "Art pedestal": [384, 240, pedestal, 1.1]},
    make: rigWheel
};

function rigWheel(ctx) {
    const wheelNode = ctx.node("Wheel"), flapper = ctx.node("Flapper");
    const buttons = [0, 1, 2, 3].map(i => ctx.node("Bet " + i));
    const btnHome = buttons.map(b => b.getLocalPosition().clone());
    const btnMat = buttons.map((b, i) => ctx.ownMaterial("Bet " + i));
    const btnBase = btnMat.map(m => m ? m.emissive.clone() : null);
    let theta = Math.random() * 360, omega = 0;         // degrees, degrees per second (negative = clockwise)
    let plan = null, settle = 0, rock = 0, k = -1, slot = -1, won = 0, show = null;
    let flap = 0, flapV = 0, lastPeg = Math.floor(theta / STEP + .5);
    let drag = null, spun = false, press = [1, 1, 1, 1], lastPed = "";
    const ped = (big, small, tone) => { const key = big + small + tone + k; if (key !== lastPed) { lastPed = key; ctx.repaint("Art pedestal", big, small, tone, k); } };
    const facePaint = (hot, on) => ctx.repaint("Art wheel", hot, on);

    function choose(i) {
        if (spun) return;
        k = i; press[i] = 0; ctx.sound("buttonPress");
        ped(NAMES[i].toUpperCase() + " · " + PAYS[i], "DRAG THE WHEEL DOWN OR PRESS SPIN", "aim");
    }
    // Starts the wheel turning; the wallet's answer then plans where it stops.
    function spin(speed) {
        if (k < 0 || spun) return null;
        spun = true; omega = speed; plan = null; settle = 0;
        ctx.sound("spoolMotor", {delay:.12,pitch:0.65});
        ctx.sound("leverPull", {vel: .6}); ctx.sound("roundStart", {delay: .15});
        ped("GOOD LUCK!", NAMES[k].toUpperCase() + " PAYS " + PAYS[k], "spin");
        return {choice: k};
    }
    // A steady slowdown from the current speed that ends with slot s under the flapper, somewhere inside it.
    function land(s) {
        const dir = Math.sign(omega) || -1, v = Math.abs(omega);
        const edge = Math.random() < .3 ? (Math.random() < .5 ? -1 : 1) * 6.2 : (Math.random() * 2 - 1) * 4.5;
        const target = s * STEP + edge;
        let D = v * 5.5 / 2;                                   // about five and a half seconds of coasting
        D += mod(dir * (target - theta) - D, 360);
        plan = {t: 0, T: 2 * D / v, from: theta, D, dir};
    }

    return {
        movers: [wheelNode, flapper, ...buttons],
        light: [0, 2.2, 2.4],
        action: "Spin!",
        camera(aspect) {
            const vf = 44, t = Math.tan(vf * Math.PI / 360);
            const d = Math.max(1.72 / t, 1.62 / (t * aspect));
            return {eye: [.15, 1.92, d], target: [.15, 1.9, 0], fov: vf};
        },
        enter() { ped("INSERT " + STAKE, "TICKETS · PRESS PLAY", "idle"); },
        start() {
            spun = false; won = 0; slot = -1; show = null; facePaint(-1);
            if (k >= 0) choose(k); else ped("PICK A COLOUR", "RED · BLUE · JADE · GOLD", "aim");
        },
        ready: () => k >= 0 && !spun,
        say(p) {
            if (p.phase === "aim") return k < 0 ? "Pick a colour: red pays 9, blue 15, jade 26, gold 52" : "On " + NAMES[k] + " — drag the wheel down hard, or press Spin";
            if (p.phase === "show" || p.phase === "sending") return "Round and round…";
            if (p.phase === "result") return won > 0 ? NAMES[k] + " pays " + won + " tickets!" : "Landed on " + NAMES[wheel[slot]] + ". Spin again?";
            return "";
        },
        choices(p) {
            if (p.phase !== "aim") return null;
            return NAMES.map((n, i) => ({label: n + " · " + PAYS[i], color: colors[i], pressed: i === k, disabled: spun}));
        },
        choose(i) { if (!spun) choose(i); },
        act: () => spin(-(380 + Math.random() * 120)),
        key(code, p) {
            if (p.phase !== "aim") return;
            const i = ["Digit1", "Digit2", "Digit3", "Digit4"].indexOf(code);
            if (i >= 0) choose(i);
            if (code === "ArrowLeft" || code === "ArrowRight") choose(mod((k < 0 ? 0 : k) + (code === "ArrowLeft" ? -1 : 1), 4));
        },
        pointer(type, ray) {
            if (ray.phase !== "aim" || spun) return;
            // a bet button under the pointer
            if (type === "pointerdown") {
                for (let i = 0; i < 4; i++) {
                    const p = btnHome[i], o = ray.o, d = ray.d;
                    const t = (p.x - o.x) * d.x + (p.y - o.y) * d.y + (p.z - o.z) * d.z;
                    if (Math.hypot(o.x + d.x * t - p.x, o.y + d.y * t - p.y, o.z + d.z * t - p.z) < .05) { choose(i); return; }
                }
            }
            // grabbing the wheel: the angle of the pointer about the axle, followed while held
            if (Math.abs(ray.d.z) < 1e-4) return;
            const t = (WZ - ray.o.z) / ray.d.z, x = ray.o.x + ray.d.x * t, y = ray.o.y + ray.d.y * t - CY;
            const r = Math.hypot(x, y), a = Math.atan2(y, x) * 180 / Math.PI, now = performance.now() / 1000;
            if (type === "pointerdown" && r > .35 && r < R + .05) {
                if (k < 0) { ctx.sound("buzzer", {vel: .3}); return; }
                drag = {a, at: now, v: 0};
            } else if (type === "pointermove" && drag && (ray.buttons & 1)) {
                let da = mod(a - drag.a + 180, 360) - 180;
                theta += da; const dt = Math.max(.008, now - drag.at);
                drag.v = drag.v * .5 + (da / dt) * .5; drag.a = a; drag.at = now;
            } else if (type === "pointerup" && drag) {
                const v = drag.v; drag = null;
                if (Math.abs(v) > 120) { const input = spin(Math.sign(v) * Math.min(620, Math.max(300, Math.abs(v) * 1.1))); if (input) ctx.commit(input); }
            }
        },
        result(out) { slot = out.slot; won = out.tickets; land(slot); },
        done: () => !!plan && plan.t >= plan.T && settle > .7,
        celebrate(n) { show = {t: 0, n, count: 0}; },
        leave() { spun = false; drag = null; if (!plan) omega = 0; ped("INSERT " + STAKE, "TICKETS · PRESS PLAY", "idle"); },
        update(dt, time, active) {
            // the wheel: free spin while the wallet answers, then the planned slowdown, then a little rock back
            const before = theta;
            if (plan && plan.t < plan.T) {
                plan.t = Math.min(plan.T, plan.t + dt);
                const u = plan.t / plan.T;
                theta = plan.from + plan.dir * plan.D * (1 - (1 - u) * (1 - u));
                omega = plan.dir * 2 * plan.D / plan.T * (1 - u);
                if (plan.t >= plan.T) { omega = 0; rock = -plan.dir * 1.6; ctx.sound("wheelStop", {vel: .8}); }
            } else if (plan) {
                settle += dt; rock *= Math.exp(-dt * 5);
                theta = plan.from + plan.dir * plan.D + rock * Math.sin(settle * 14);
            } else if (omega) {
                omega *= Math.exp(-dt * .05); theta += omega * dt;
                if (!spun && Math.abs(omega) < 5) omega = 0;
            }
            theta = mod(theta, 3600);
            wheelNode.setLocalEulerAngles(0, 0, theta);

            // the flapper: every peg that passes under it kicks it the way the wheel turns, then it springs back
            const peg = Math.floor(theta / STEP + .5);
            if (peg !== lastPeg) {
                const v = Math.abs(theta - before) / Math.max(dt, 1e-3), dir = Math.sign(theta - before) || 1;
                flapV += dir * Math.min(900, 160 + v * 1.4);
                if (active || v < 200) ctx.sound("flapperTick", {vel: Math.min(1, .25 + v / 600), pitch: .95 + Math.random() * .1});
                lastPeg = peg;
            }
            flapV += (-flap * 420 - flapV * 16) * dt; flap += flapV * dt;
            flap = Math.max(-38, Math.min(38, flap));
            flapper.setLocalEulerAngles(0, 0, flap);

            // buttons: a press dips the button, the chosen colour stays lit
            for (let i = 0; i < 4; i++) {
                press[i] = Math.min(1, press[i] + dt / .22);
                const depth = .01 * Math.sin(Math.PI * press[i]) + (i === k && ctx.playing ? .004 : 0), h = btnHome[i];
                buttons[i].setLocalPosition(h.x + PRESS.x * depth, h.y + PRESS.y * depth, h.z + PRESS.z * depth);
                const m = btnMat[i];
                if (m) {
                    const glow = i === k && ctx.playing ? 2.2 + Math.sin(time * 8) * .6 : 1;
                    if (Math.abs((m.glowAt ?? 1) - glow) > .02) { m.glowAt = glow; m.emissive.copy(btnBase[i]).mulScalar(glow); m.update(); }
                }
            }

            // the payout show: the winning slot blinks, the pedestal counts up
            if (show) {
                show.t += dt;
                const blink = Math.floor(show.t * 7) % 2 === 0;
                if (show.n > 0 && show.blink !== blink) { show.blink = blink; facePaint(slot, blink || show.t > 2.6); }
                if (show.n > 0) {
                    const c = Math.min(show.n, Math.floor(show.t / .06));
                    if (c !== show.count) { show.count = c; ctx.sound("scorePop", {vel: .25, pitch: 1 + c / show.n * .5}); }
                    ped("WIN " + show.count + "!", show.n >= 52 ? "★ GOLD STAR JACKPOT ★" : NAMES[k].toUpperCase() + " PAYS!", "win");
                } else ped("SO CLOSE!", NAMES[wheel[slot]].toUpperCase() + " THIS TIME · PLAY AGAIN", "lose");
                if (show.t > 3.2) { show = null; facePaint(-1); }
            }
            if (ctx.playing?.phase === "result" && !show) { spun = false; plan = plan && plan.t >= plan.T ? null : plan; ped("PLAY AGAIN", STAKE + " TICKETS · PICK A COLOUR", "idle"); }

            // bulbs: a slow chase at rest, a racing chase while it spins, a strobe for a win
            const phase = time + ctx.site.x * .37, speed = Math.abs(omega);
            if (show && show.n > 0) { const s = Math.floor(phase * 14) % 2; ctx.bulbs(s ? 2.8 : .2, s ? .2 : 2.8); }
            else if (show) ctx.bulbs(.3, .3);
            else { const s = Math.floor(phase * (1.4 + speed / 40)) % 2; ctx.bulbs(s ? 1.25 : .35, s ? .35 : 1.25); }
        }
    };
}
