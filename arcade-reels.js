// Lucky Reels: a jumbo vintage one-armed bandit with three real reels turning behind a chrome window and a big lever
// on its right side (wallet id "reels"). Model: Assets/Ticket Arcade/build_reels.py.
// The player stakes and pulls the lever (drag the red knob down, or press Pull). All three reels whirl at once; the
// wallet rolls the three symbols (big-top.mjs, reels) and this rig plans each reel to coast into its symbol on the
// centre payline, left to right, holding the last reel a beat longer when the first two match.
// Reel stop i is centred i * 18° up and over from the front at rest; turning a reel θ about +x (front moving down)
// brings stop i to the payline at θ = i * 18°.
import modelUrl from "./models/arcade-reels.glb?url";
import { MACHINES } from "./big-top.mjs";
import { lettering, star } from "./big-top-print.js";

const N = 20, STEP = 360 / N, RX = [-.26, 0, .26], RY = 1.71, RZ = -.2;
const PAYS = [14, 20, 30, 60], NAMES = ["CHERRIES", "BELLS", "BARS", "SEVENS"];
// what is printed round every reel, by symbol: 0 cherry, 1 bell, 2 BAR, 3 seven
const STRIP = [[0, 1, 2, 0, 3, 1, 0, 2, 1, 0, 1, 2, 0, 1, 3, 0, 2, 1, 0, 2], [1, 0, 2, 1, 0, 3, 2, 0, 1, 2, 0, 1, 3, 2, 0, 1, 0, 2, 1, 0], [2, 0, 1, 3, 0, 2, 1, 0, 2, 1, 3, 0, 1, 2, 0, 1, 2, 0, 3, 1]];
const LEVER = [.66, 1.62, -.2], KNOB = [.72, 2.28, -.2];
const mod = (a, n) => ((a % n) + n) % n;
const STAKE = MACHINES.reels?.stake ?? 4;

// ---- painted symbols, drawn in a square of side s centred at (x, y)
function cherry(g, x, y, s) {
    g.strokeStyle = "#2f7a1c"; g.lineWidth = s * .06; g.lineCap = "round";
    g.beginPath(); g.moveTo(x - s * .2, y + s * .1); g.quadraticCurveTo(x - s * .12, y - s * .25, x + s * .08, y - s * .36); g.stroke();
    g.beginPath(); g.moveTo(x + s * .2, y + s * .14); g.quadraticCurveTo(x + s * .18, y - s * .18, x + s * .08, y - s * .36); g.stroke();
    g.fillStyle = "#3fa02a"; g.beginPath(); g.ellipse(x + s * .2, y - s * .36, s * .14, s * .06, -.4, 0, 7); g.fill();
    for (const [cx, cy] of [[x - s * .2, y + s * .18], [x + s * .2, y + s * .22]]) {
        const grd = g.createRadialGradient(cx - s * .06, cy - s * .06, s * .02, cx, cy, s * .2);
        grd.addColorStop(0, "#ff8a8a"); grd.addColorStop(.35, "#e3122a"); grd.addColorStop(1, "#7a0414");
        g.fillStyle = grd; g.beginPath(); g.arc(cx, cy, s * .19, 0, 7); g.fill();
        g.fillStyle = "#ffffffcc"; g.beginPath(); g.ellipse(cx - s * .07, cy - s * .08, s * .045, s * .03, -.6, 0, 7); g.fill();
    }
}
function bell(g, x, y, s) {
    const grd = g.createLinearGradient(x - s * .35, 0, x + s * .35, 0);
    grd.addColorStop(0, "#9a5a00"); grd.addColorStop(.3, "#ffe070"); grd.addColorStop(.55, "#f5b81c"); grd.addColorStop(1, "#8a4a00");
    g.fillStyle = grd; g.strokeStyle = "#4a2600"; g.lineWidth = s * .035;
    g.beginPath(); g.moveTo(x - s * .36, y + s * .26);
    g.quadraticCurveTo(x - s * .26, y + s * .16, x - s * .24, y - s * .08);
    g.quadraticCurveTo(x - s * .22, y - s * .4, x, y - s * .4);
    g.quadraticCurveTo(x + s * .22, y - s * .4, x + s * .24, y - s * .08);
    g.quadraticCurveTo(x + s * .26, y + s * .16, x + s * .36, y + s * .26);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "#c98a10"; g.fillRect(x - s * .38, y + s * .24, s * .76, s * .07); g.strokeRect(x - s * .38, y + s * .24, s * .76, s * .07);
    g.fillStyle = "#6a3a00"; g.beginPath(); g.arc(x, y + s * .36, s * .07, 0, 7); g.fill();
    g.fillStyle = "#4a2600"; g.beginPath(); g.arc(x, y - s * .44, s * .05, 0, 7); g.fill();
}
function bar(g, x, y, s) {
    const w = s * .9, h = s * .42;
    g.fillStyle = "#c99a2e"; g.beginPath(); g.roundRect(x - w / 2 - s * .03, y - h / 2 - s * .03, w + s * .06, h + s * .06, s * .08); g.fill();
    g.fillStyle = "#14100e"; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, s * .06); g.fill();
    g.fillStyle = "#fff6dc"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "900 " + Math.round(h * .78) + "px Georgia, serif"; g.fillText("BAR", x, y + h * .04, w * .86);
}
function seven(g, x, y, s) {
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    g.font = "900 " + Math.round(s * 1.05) + "px Sancreek, Georgia, serif";
    g.lineWidth = s * .14; g.strokeStyle = "#f1c34a"; g.strokeText("7", x, y + s * .06);
    g.lineWidth = s * .06; g.strokeStyle = "#3a0408"; g.strokeText("7", x, y + s * .06);
    const grd = g.createLinearGradient(0, y - s * .4, 0, y + s * .5); grd.addColorStop(0, "#ff4a4a"); grd.addColorStop(1, "#9a0010");
    g.fillStyle = grd; g.fillText("7", x, y + s * .06);
}
const SYMBOL = [cherry, bell, bar, seven];
function symbolAt(g, k, x, y, s, sx = 1) {
    g.save(); g.translate(x, y); g.scale(sx, 1); SYMBOL[k](g, 0, 0, s); g.restore();
}

// The rim strip: u runs across the reel, v runs round it from 9° below the front, so stop i is the band
// v = i/20 .. (i+1)/20, canvas rows h*(1-(i+1)/20) .. h*(1-i/20) (canvas top = v 1), upright at the front.
// The band is wider on the canvas than on the rim, so symbols are squeezed across to stay round.
function reel(g, w, h, site, r, hot = -1, on = false) {
    const band = h / N, strip = STRIP[r];
    for (let i = 0; i < N; i++) {
        const y0 = h - (i + 1) * band, lit = i === hot && on;
        const grd = g.createLinearGradient(0, y0, 0, y0 + band);
        const c = lit ? ["#fff7a8", "#ffd23a"] : ["#fbf4e2", "#e2d4b4"];
        grd.addColorStop(0, c[1]); grd.addColorStop(.25, c[0]); grd.addColorStop(.75, c[0]); grd.addColorStop(1, c[1]);
        g.fillStyle = grd; g.fillRect(0, y0, w, band);
        g.fillStyle = "#00000014"; g.fillRect(0, y0, w, 1.5);
        symbolAt(g, strip[i], w / 2, y0 + band / 2, band * .8, .87);
    }
    g.fillStyle = "#b8860b"; g.fillRect(0, 0, w * .03, h); g.fillRect(w * .97, 0, w * .03, h);
}
function marquee(g, w, h) {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#3a0a14"); sky.addColorStop(1, "#8a1424");
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#f3c75a"; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12);
    star(g, w * .08, h * .5, h * .2, "#ffd760"); star(g, w * .92, h * .5, h * .2, "#ffd760");
    lettering(g, "LUCKY REELS", w / 2, h * .5, h * .56, w * .74, "#ffe27a");
}
function award(g, w, h) {
    g.fillStyle = "#1b0e0a"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#e5b456"; g.lineWidth = 4; g.strokeRect(5, 5, w - 10, h - 10);
    const cell = (w - 20) / 5;
    for (let k = 3; k >= 0; k--) {
        const x0 = 10 + (3 - k) * cell, cx = x0 + cell / 2;
        for (let j = 0; j < 3; j++) symbolAt(g, k, cx + (j - 1) * cell * .26, h * .4, h * .36);
        g.fillStyle = k === 3 ? "#ffd760" : "#fff0c8"; g.textAlign = "center"; g.textBaseline = "middle";
        g.font = "900 " + Math.round(h * .24) + "px system-ui"; g.fillText(PAYS[k] + "", cx, h * .8);
        if (k < 3) { g.fillStyle = "#e5b45666"; g.fillRect(x0 + cell - 1, h * .14, 2, h * .72); }
    }
    const x0 = 10 + 4 * cell, cx = x0 + cell / 2;
    g.fillStyle = "#e5b45666"; g.fillRect(x0 - 1, h * .14, 2, h * .72);
    g.fillStyle = "#fff0c8"; g.font = "800 " + Math.round(h * .17) + "px system-ui"; g.fillText("ANY PAIR", cx, h * .4);
    g.font = "900 " + Math.round(h * .24) + "px system-ui"; g.fillText("3", cx, h * .8);
}
function sign(g, w, h) {
    g.fillStyle = "#2a0c10"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#f1bd6c"; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18);
    lettering(g, "LUCKY REELS", w / 2, h * .2, h * .16, w * .84, "#ffd760");
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffeec2";
    g.font = "900 " + Math.round(h * .13) + "px system-ui"; g.fillText(STAKE + " TICKETS A PULL", w / 2, h * .42);
    g.font = "700 " + Math.round(h * .075) + "px system-ui"; g.fillText("Three alike on the centre line pay big", w / 2, h * .58, w * .9);
    g.fillText("Any pair pays " + 3, w / 2, h * .69, w * .9);
    for (let k = 0; k < 4; k++) symbolAt(g, k, w * (.2 + k * .2), h * .84, h * .14);
}
function jackpot(g, w, h, site, big = "INSERT " + STAKE, small = "TICKETS · PULL THE LEVER", tone = "idle") {
    const bg = {idle: ["#2a0c10", "#120406"], spin: ["#3a1050", "#12041c"], win: ["#ffd24a", "#b85d06"], lose: ["#30101c", "#12060a"]}[tone];
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, bg[0]); grd.addColorStop(1, bg[1]);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = "#ffffff0a"; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
    g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "900 " + Math.round(h * .38) + "px Sancreek, Georgia, serif";
    g.fillStyle = tone === "win" ? "#3a0f00" : "#ffe27a"; g.fillText(big, w / 2, h * .42, w * .92);
    g.font = "800 " + Math.round(h * .13) + "px system-ui";
    g.fillStyle = tone === "win" ? "#4a1a00" : "#ffeec2"; g.fillText(small, w / 2, h * .8, w * .94);
}

export const luckyReels = {
    id: "reels", model: "arcade-reels", url: modelUrl,
    boxes: [[-.76, .82, -.72, .46]],
    zone: [-.95, .95, .46, 1.9],
    glow: [[0, 2.02, .1, 1.3, .9, [1, .94, .82]], [0, 1.75, .75, 1.0, 1.6, [1, .9, .78]]],
    shared: {"Art marquee": [768, 212, marquee, 1.15], "Art award": [1024, 170, award, .9], "Art sign": [512, 320, sign, .8]},
    own: {
        "Art reel 0": [192, 2048, (g, w, h, site, ...a) => reel(g, w, h, site, 0, ...a), .6],
        "Art reel 1": [192, 2048, (g, w, h, site, ...a) => reel(g, w, h, site, 1, ...a), .6],
        "Art reel 2": [192, 2048, (g, w, h, site, ...a) => reel(g, w, h, site, 2, ...a), .6],
        "Art jackpot": [512, 236, jackpot, 1.1]
    },
    make: rigReels
};

function rigReels(ctx) {
    const reels = [0, 1, 2].map(i => ctx.node("Reel " + i)), lever = ctx.node("Lever"), lamp = ctx.node("Win Lamp");
    const lampMat = ctx.ownMaterial("Win Lamp"), lampBase = lampMat ? lampMat.emissive.clone() : null;
    const R = [0, 1, 2].map(() => {
        const theta = Math.floor(Math.random() * N) * STEP;
        return {theta, omega: 0, plan: null, settle: 0, rock: 0, stop: -1, peg: Math.round(theta / STEP)};
    });
    let spun = false, won = 0, out = null, show = null, drag = null, pull = 0, pulling = 0, lastJack = "", tick = 0;
    const jack = (big, small, tone) => { const key = big + small + tone; if (key !== lastJack) { lastJack = key; ctx.repaint("Art jackpot", big, small, tone); } };

    function spin() {
        if (spun) return null;
        spun = true; out = null; show = null; pulling = 1;
        R.forEach((r, i) => { r.plan = null; r.settle = 0; r.stop = -1; r.kick = .08 * i; });
        ctx.sound("leverPull", {vel: .9}); ctx.sound("roundStart", {delay: .25, vel: .6});
        jack("SPINNING", "CENTRE LINE PAYS · 3 ALIKE UP TO " + PAYS[3], "spin");
        return {pull: 1};
    }
    // Coast at speed v, then ease to a stop over d seconds so stop j sits on the payline, no sooner than tMin.
    function land(r, j, tMin) {
        const v = Math.max(300, r.omega), d = .32, target = j * STEP;
        const D0 = v * (tMin - d / 2), D = D0 + mod(target - (r.theta + D0), 360);
        r.plan = {t: 0, T: D / v + d / 2, from: r.theta, D, v, d};
        return r.plan.T;
    }
    function hitKnob(ray) {
        const px = KNOB[0] - ray.o.x, py = KNOB[1] - ray.o.y, pz = KNOB[2] - ray.o.z, t = px * ray.d.x + py * ray.d.y + pz * ray.d.z;
        return Math.hypot(px - ray.d.x * t, py - ray.d.y * t, pz - ray.d.z * t) < .12;
    }
    const lineUp = () => out ? out.reels : null;

    return {
        movers: [...reels, lever, lamp],
        light: [0, 2.3, 1.7],
        action: "Pull!",
        camera(aspect) {
            const vf = 40, t = Math.tan(vf * Math.PI / 360);
            const d = Math.max(.72 / t, 1.0 / (t * aspect));
            return {eye: [.12, 1.82, .3 + d], target: [.08, 1.66, 0], fov: vf};
        },
        enter() { jack("INSERT " + STAKE, "TICKETS · PULL THE LEVER", "idle"); },
        start() { spun = false; won = 0; out = null; show = null; jack("PULL!", "DRAG THE RED KNOB DOWN", "idle"); },
        ready: () => !spun,
        say(p) {
            if (p.phase === "aim") return "Pull the lever — drag the red knob down";
            if (p.phase === "show" || p.phase === "sending") return "Round and round…";
            if (p.phase === "result") return won > 0 ? "The centre line pays " + won + " tickets!" : "No match. Pull again?";
            return "";
        },
        act: () => spin(),
        key(code, p) { if (p.phase === "aim" && (code === "Space" || code === "Enter" || code === "ArrowDown")) { const input = spin(); if (input) ctx.commit(input); } },
        pointer(type, ray) {
            if (ray.phase !== "aim" || spun) return;
            if (type === "pointerdown") { if (hitKnob(ray)) drag = {y: ray.o.y + ray.d.y, v: 0, at: performance.now() / 1000}; }
            else if (type === "pointermove" && drag && (ray.buttons & 1)) {
                const now = performance.now() / 1000, y = ray.o.y + ray.d.y, dy = y - drag.y, dt = Math.max(.008, now - drag.at);
                drag.v = drag.v * .5 + dy / dt * .5; drag.y = y; drag.at = now;
                pull = Math.max(0, Math.min(1, pull - dy * 3.2));
                if (pull >= .98) { drag = null; const input = spin(); if (input) ctx.commit(input); }
            } else if (type === "pointerup" && drag) {
                const d = drag; drag = null;
                if (pull > .55 || d.v < -.4) { const input = spin(); if (input) ctx.commit(input); }
            }
        },
        result(o) {
            out = o; won = o.tickets;
            const s = o.reels, tease = s[0] === s[1];
            let t = .55 + Math.random() * .25;
            R.forEach((r, i) => {
                const spots = STRIP[i].map((k, j) => k === s[i] ? j : -1).filter(j => j >= 0);
                r.stop = spots[Math.floor(Math.random() * spots.length)];
                t = land(r, r.stop, i === 0 ? t : t + .38 + Math.random() * .12 + (i === 2 && tease ? .6 : 0));
            });
        },
        done: () => R.every(r => r.plan && r.plan.t >= r.plan.T && r.settle > .45),
        celebrate(n) {
            const s = lineUp(), hot = s ? s.map((k, i) => s.filter(x => x === k).length > 1) : [false, false, false];
            show = {t: 0, n, count: 0, hot};
            if (n > 0) for (let i = 0; i < Math.min(8, Math.ceil(n / 4)); i++) ctx.sound("coinSpin", {delay: .15 + i * .09, vel: .35, pitch: .9 + Math.random() * .3});
        },
        leave() { spun = false; drag = null; for (const r of R) if (!r.plan) r.omega = 0; jack("INSERT " + STAKE, "TICKETS · PULL THE LEVER", "idle"); },
        update(dt, time, active) {
            let passed = 0;
            for (let i = 0; i < 3; i++) {
                const r = R[i];
                if (r.plan && r.plan.t < r.plan.T) {
                    const p = r.plan; p.t = Math.min(p.T, p.t + dt);
                    const c = p.T - p.d;
                    if (p.t <= c) { r.theta = p.from + p.v * p.t; r.omega = p.v; }
                    else { const s = p.t - c; r.theta = p.from + p.v * c + p.v * s - p.v * s * s / (2 * p.d); r.omega = p.v * (1 - s / p.d); }
                    if (p.t >= p.T) { r.theta = p.from + p.D; r.omega = 0; r.rock = 3.2; ctx.sound("reelStop", {vel: .85, pitch: .95 + i * .06}); }
                } else if (r.plan) {
                    r.settle += dt; r.rock *= Math.exp(-dt * 9);
                    r.theta = r.plan.from + r.plan.D - r.rock * Math.sin(r.settle * 30);
                } else if (spun) {
                    // spin up hard off the lever, each reel a hair after the last
                    if (r.kick > 0) r.kick -= dt; else r.omega = Math.min(760, r.omega + dt * 2600);
                    r.theta += r.omega * dt;
                } else r.omega = 0;
                r.theta = mod(r.theta, 3600);
                reels[i].setLocalEulerAngles(r.theta, 0, 0);
                const peg = Math.round(r.theta / STEP);
                if (peg !== r.peg) { r.peg = peg; passed++; }
            }
            // the reels' click as stops pass the window, throttled
            tick -= dt;
            if (passed && active && tick <= 0) { tick = .06; ctx.sound("flapperTick", {vel: .14, pitch: 1.5 + Math.random() * .2}); }

            // the lever: snaps down on a pull, springs back up
            if (pulling) { pull = Math.min(1, pull + dt / .16); if (pull >= 1) pulling = 0; }
            else if (!drag) pull = Math.max(0, pull - dt / .5);
            const e = pull * (2 - pull), back = !pulling && !drag && pull > 0 ? Math.sin(pull * 9) * 2 * pull : 0;
            lever.setLocalEulerAngles(65 * e + back, 0, 0);

            if (show) {
                show.t += dt;
                const lit = show.t < 2.8 && Math.floor(show.t * 7) % 2 === 0;
                if (show.n > 0 && show.lit !== lit) {
                    show.lit = lit;
                    for (let i = 0; i < 3; i++) if (show.hot[i]) ctx.repaint("Art reel " + i, R[i].stop, lit);
                }
                if (show.n > 0) {
                    const c = Math.min(show.n, Math.floor(show.t / .08));
                    if (c !== show.count) { show.count = c; ctx.sound("scorePop", {vel: .22, pitch: 1 + c / show.n * .5}); }
                    const s = lineUp(), triple = s && s[0] === s[1] && s[1] === s[2];
                    jack("WIN " + show.count, triple ? "★ THREE " + NAMES[s[0]] + " ★" : "A PAIR PAYS!", "win");
                } else jack("NO MATCH", "SO CLOSE · PULL AGAIN", "lose");
                if (show.t > 3.2) show = null;
            }
            if (ctx.playing?.phase === "result" && !show) {
                spun = false;
                for (const r of R) if (r.plan && r.plan.t >= r.plan.T) r.plan = null;
                jack("PULL AGAIN", STAKE + " TICKETS A PULL", "idle");
            }

            // the crown lamp and the bulbs
            if (lampMat) {
                const glow = show && show.n >= 14 ? (Math.floor(time * 12) % 2 ? 4 : .4) : show && show.n > 0 ? 2.4 : spun ? 1.2 + Math.sin(time * 14) * .6 : .6 + Math.sin(time * 1.5 + ctx.site.x) * .15;
                if (Math.abs((lampMat.glowAt ?? 1) - glow) > .03) { lampMat.glowAt = glow; lampMat.emissive.copy(lampBase).mulScalar(glow); lampMat.update(); }
            }
            const phase = time + ctx.site.x * .37;
            if (show && show.n > 0) { const s = Math.floor(phase * (show.n >= 14 ? 18 : 10)) % 2; ctx.bulbs(s ? 2.8 : .2, s ? .2 : 2.8); }
            else if (show) ctx.bulbs(.3, .3);
            else { const s = Math.floor(phase * (spun ? 8 : 1.4)) % 2; ctx.bulbs(s ? 1.25 : .35, s ? .35 : 1.25); }
        }
    };
}
