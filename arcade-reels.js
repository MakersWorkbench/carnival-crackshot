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
import { pic, drawPic } from "./arcade-pics.js";

const N = 20, STEP = 360 / N, RX = [-.26, 0, .26], RY = 1.71, RZ = -.2;
const PAYS = [14, 20, 30, 60], NAMES = ["GOLDIES", "PRIZE COWS", "LOBSTERS", "TMWB"];
// what is printed round every reel, by symbol: 0 Goldie, 1 Bessie the Prize Cow, 2 Big Red the Lobster, 3 the TMWB emblem
const STRIP = [[0, 1, 2, 0, 3, 1, 0, 2, 1, 0, 1, 2, 0, 1, 3, 0, 2, 1, 0, 2], [1, 0, 2, 1, 0, 3, 2, 0, 1, 2, 0, 1, 3, 2, 0, 1, 0, 2, 1, 0], [2, 0, 1, 3, 0, 2, 1, 0, 2, 1, 3, 0, 1, 2, 0, 1, 2, 0, 3, 1]];
const LEVER = [.66, 1.62, -.2], KNOB = [.72, 2.28, -.2];
const mod = (a, n) => ((a % n) + n) % n;
const STAKE = MACHINES.reels?.stake ?? 4;

// ---- the symbols: three of the booth games' stuffies, and the TMWB emblem for the jackpot (arcade-pics.js loads
// the pictures; until they arrive a faint star stands in, and the reels and signs repaint once they do)
const PICS = ["fish_goldfish", "milk_cow", "derby_lobster", "tmwb"];
function symbolAt(g, k, x, y, s, sx = 1) {
    g.save(); g.translate(x, y); g.scale(sx, 1);
    if (k === 3) {
        // the jackpot sits on a gold medallion so it reads as the top prize from across the tent
        const grd = g.createRadialGradient(-s * .12, -s * .14, s * .04, 0, 0, s * .52);
        grd.addColorStop(0, "#fff6c8"); grd.addColorStop(.7, "#f5c63a"); grd.addColorStop(1, "#9a6206");
        g.fillStyle = grd; g.beginPath(); g.arc(0, 0, s * .5, 0, 7); g.fill();
        g.strokeStyle = "#6a3a00"; g.lineWidth = s * .04; g.stroke();
        g.fillStyle = "#ffffff"; g.beginPath(); g.arc(0, 0, s * .4, 0, 7); g.fill();
        drawPic(g, PICS[3], 0, 0, s * .72);
    } else drawPic(g, PICS[k], 0, 0, s * 1.08);
    g.restore();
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
function award(g, w, h, site) {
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
function sign(g, w, h, site) {
    g.fillStyle = "#2a0c10"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#f1bd6c"; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18);
    lettering(g, "LUCKY REELS", w / 2, h * .2, h * .16, w * .84, "#ffd760");
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffeec2";
    g.font = "900 " + Math.round(h * .13) + "px system-ui"; g.fillText(STAKE + " TICKETS A PULL", w / 2, h * .42);
    g.font = "700 " + Math.round(h * .075) + "px system-ui"; g.fillText("Three alike on the centre line pay big", w / 2, h * .58, w * .9);
    g.fillText("Any pair pays " + 3, w / 2, h * .69, w * .9);
    for (let k = 0; k < 4; k++) symbolAt(g, k, w * (.2 + k * .2), h * .84, h * .14);
}
// The belly glass under the reels: reverse-painted glass the way old mechanical bandits wore it. Painted once,
// it never changes; the reels, the win lamp and the payout strip tell the player how a pull went.
function bellyGlass(g, w, h) {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, "#7a0f1c"); grd.addColorStop(1, "#3a0610");
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    // sunburst rays fanning up from the emblem
    g.save(); g.translate(w / 2, h * .62);
    for (let k = 0; k < 24; k++) { g.rotate(Math.PI / 12); g.fillStyle = k % 2 ? "#ffd76022" : "#ffffff0c"; g.beginPath(); g.moveTo(0, 0); g.lineTo(-26, -w); g.lineTo(26, -w); g.fill(); }
    g.restore();
    // gold leaf border with corner stars
    g.strokeStyle = "#e9b84e"; g.lineWidth = 7; g.strokeRect(8, 8, w - 16, h - 16);
    g.strokeStyle = "#fff0c288"; g.lineWidth = 2; g.strokeRect(18, 18, w - 36, h - 36);
    for (const [x, y] of [[30, 30], [w - 30, 30], [30, h - 30], [w - 30, h - 30]]) star(g, x, y, 11, "#ffd760");
    // the emblem medallion between two painted banners
    g.fillStyle = "#f6e6bf"; g.beginPath(); g.arc(w / 2, h * .5, h * .3, 0, 7); g.fill();
    g.strokeStyle = "#c48a2c"; g.lineWidth = 6; g.stroke();
    drawPic(g, PICS[3], w / 2, h * .5, h * .46);
    lettering(g, "JACKPOT", w * .21, h * .42, h * .2, w * .3, "#ffe27a");
    lettering(g, "TMWB", w * .79, h * .42, h * .2, w * .3, "#ffe27a");
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffeec2";
    g.font = "800 " + Math.round(h * .11) + "px Georgia, serif";
    g.fillText("PAYS " + PAYS[3], w * .21, h * .66, w * .3);
    g.fillText(STAKE + " A PULL", w * .79, h * .66, w * .3);
    // the glass itself: a soft sheen across the top
    const sheen = g.createLinearGradient(0, 0, w, h); sheen.addColorStop(0, "#ffffff1c"); sheen.addColorStop(.4, "#ffffff00");
    g.fillStyle = sheen; g.fillRect(0, 0, w, h);
}

export const luckyReels = {
    id: "reels", model: "arcade-reels", url: modelUrl,
    boxes: [[-.76, .82, -.72, .46]],
    zone: [-.95, .95, .46, 1.9],
    glow: [[0, 2.02, .1, 1.3, .9, [1, .94, .82]], [0, 1.75, .75, 1.0, 1.6, [1, .9, .78]]],
    shared: {"Art marquee": [768, 212, marquee, 1.15]},
    own: {
        "Art award": [1024, 170, award, .9], "Art sign": [512, 320, sign, .8],
        "Art reel 0": [192, 2048, (g, w, h, site, ...a) => reel(g, w, h, site, 0, ...a), .6],
        "Art reel 1": [192, 2048, (g, w, h, site, ...a) => reel(g, w, h, site, 1, ...a), .6],
        "Art reel 2": [192, 2048, (g, w, h, site, ...a) => reel(g, w, h, site, 2, ...a), .6],
        "Art jackpot": [512, 236, bellyGlass, 1.1]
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
    let spun = false, won = 0, out = null, show = null, drag = null, pull = 0, pulling = 0, tick = 0;
    // the symbol pictures load once for every copy; each copy repaints its reels and signs as each one arrives
    const fresh = n => { try { ctx.repaint(n); } catch { /* keeps the last good paint */ } };
    for (const id of PICS) pic(id, () => { for (let i = 0; i < 3; i++) if (!show) fresh("Art reel " + i); fresh("Art award"); fresh("Art sign"); fresh("Art jackpot"); });

    function spin() {
        if (spun) return null;
        spun = true; out = null; show = null; pulling = 1;
        R.forEach((r, i) => { r.plan = null; r.settle = 0; r.stop = -1; r.kick = .08 * i; });
        ctx.sound("spoolMotor", {delay:.12,pitch:1.3});
        ctx.sound("leverPull", {vel: .9}); ctx.sound("roundStart", {delay: .25, vel: .6});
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
        start() { spun = false; won = 0; out = null; show = null; },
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
        leave() { spun = false; drag = null; for (const r of R) if (!r.plan) r.omega = 0; },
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
                }
                if (show.t > 3.2) show = null;
            }
            if (ctx.playing?.phase === "result" && !show) {
                spun = false;
                for (const r of R) if (r.plan && r.plan.t >= r.plan.T) r.plan = null;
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
