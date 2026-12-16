// Four Star Spin: four upright prize drums seen edge-on, the prizes printed round each rim like a game-show big
// wheel, each with a pull handle, under a bonus-star topper (wallet id "drums").
// Model: Assets/Ticket Arcade/build_drums.py. The player stakes, picks a drum and pulls its handle (or drags the rim
// down). The wallet picks the slot (big-top.mjs, drums); the drum is already turning when the answer comes, and this
// rig plans a steady slowdown that stops that slot on the front payline, between the flapper and the arrow.
// Slot i is centred i * 30° up and over from the front at rest; turning the drum θ about +x (front moving down)
// brings slot i to the payline at θ = i * 30°.
import { Vec3 } from "playcanvas";
import modelUrl from "./models/arcade-drums.glb?url";
import { drumStops, drumCost } from "./big-top.mjs";
import { lettering, star } from "./big-top-print.js";

const DX = [-.93, -.31, .31, .93], DY = 1.72, DR = .914, DZ = -.6, DW = .4, N = 12, STEP = 360 / N, STAKE = drumCost[0];
const HY = .86, HZ = .36, KNOB = .245, LEAN = -12;
const LANE = ["#ee4661", "#229dce", "#13ae83", "#ffbd28"];
const mod = (a, n) => ((a % n) + n) % n;
const TOP = drumStops.map(r => Math.max(...r));             // each drum's top prize

// ---- painted art
// colours by share of the drum's top prize, so every drum's best slot is gold
function slotColour(v, top) {
    const f = v / top;
    return f >= 1 ? ["#ffcf3a", "#b86a00"] : f >= .4 ? ["#ff5a6e", "#9c1024"] : f >= .2 ? ["#46c3ff", "#11558f"] : v > 0 ? ["#47dca6", "#0b6e4c"] : ["#fff4dc", "#c9b48e"];
}
// The rim strip: u runs across the drum, v runs round it from 15° below the front, so slot i is the band
// v = i/12 .. (i+1)/12, which is canvas rows h*(1-(i+1)/12) .. h*(1-i/12) (canvas top = v 1), upright at the front.
const drum = lane => (g, w, h, site, hot = -1, on = false) => {
    const band = h / N, top = TOP[lane];
    for (let i = 0; i < N; i++) {
        const v = drumStops[lane][i], y0 = h - (i + 1) * band;
        const [hi, lo] = i === hot && on ? ["#ffffff", "#fff09a"] : slotColour(v, top);
        const grd = g.createLinearGradient(0, y0, 0, y0 + band);
        grd.addColorStop(0, lo); grd.addColorStop(.18, hi); grd.addColorStop(.82, hi); grd.addColorStop(1, lo);
        g.fillStyle = grd; g.fillRect(0, y0, w, band);
        g.fillStyle = "#00000022"; g.fillRect(0, y0, w * .06, band); g.fillRect(w * .94, y0, w * .06, band);
        const dark = v === 0 || v >= top || (i === hot && on);
        if (v >= top) { star(g, w * .16, y0 + band * .5, band * .22, "#fff6c0"); star(g, w * .84, y0 + band * .5, band * .22, "#fff6c0"); }
        g.textAlign = "center"; g.textBaseline = "middle";
        g.font = "900 " + Math.round(band * .58) + "px Sancreek, Georgia, serif";
        g.lineWidth = band * .04; g.strokeStyle = dark ? "#ffffffaa" : "#1a0d10"; g.strokeText(String(v), w / 2, y0 + band * .44, w * .84);
        g.fillStyle = dark ? "#5a2a00" : "#fff8e0"; g.fillText(String(v), w / 2, y0 + band * .44, w * .84);
        g.font = "800 " + Math.round(band * .15) + "px system-ui";
        g.fillStyle = dark ? "#5a2a00" : "#fff8e0"; g.fillText(v === 1 ? "TICKET" : "TICKETS", w / 2, y0 + band * .82, w * .9);
    }
};
function marquee(g, w, h) {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#2b1458"); sky.addColorStop(1, "#6a1840");
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) star(g, w * (.16 + i * .227), h * .5, h * .2, LANE[i]);
    lettering(g, "FOUR STAR SPIN", w / 2, h * .52, h * .78, w * .62, "#ffd760");
}
function sign(g, w, h) {
    g.fillStyle = "#1b1030"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#f1bd6c"; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18);
    lettering(g, "FOUR STAR", w / 2, h * .1, w * .15, w * .84, "#ffd760");
    lettering(g, "SPIN", w / 2, h * .19, w * .15, w * .84, "#ffd760");
    g.textAlign = "center"; g.fillStyle = "#ffeec2";
    g.font = "900 " + Math.round(w * .11) + "px system-ui"; g.fillText("PICK YOUR DRUM", w / 2, h * .31);
    g.font = "700 " + Math.round(w * .06) + "px system-ui"; g.fillText("BIGGER DRUM · BIGGER PRIZES", w / 2, h * .37);
    drumCost.forEach((c, i) => {
        const y = h * (.5 + i * .1);
        g.fillStyle = LANE[i]; g.beginPath(); g.arc(w * .16, y - w * .025, w * .035, 0, 7); g.fill();
        g.font = "800 " + Math.round(w * .068) + "px system-ui"; g.fillStyle = "#ffeec2";
        g.textAlign = "left"; g.fillText("Drum " + (i + 1) + " · " + c + " tix", w * .23, y);
        g.textAlign = "right"; g.fillStyle = "#ffd760"; g.fillText("top " + TOP[i], w * .9, y);
    });
    g.textAlign = "center"; g.fillStyle = "#c9b6e6"; g.font = "600 " + Math.round(w * .055) + "px system-ui";
    g.fillText("The front payline pays", w / 2, h * .95);
}
function pedestal(g, w, h, site, big = "INSERT " + STAKE, small = "TICKETS · PRESS PLAY", tone = "idle", k = -1) {
    const bg = {idle: ["#0f2340", "#071226"], aim: ["#1c3a1c", "#081808"], win: ["#ffcf4a", "#b85d06"], lose: ["#3a1530", "#160a18"], spin: ["#2a1450", "#0f0624"]}[tone];
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, bg[0]); grd.addColorStop(1, bg[1]);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    if (k >= 0 && tone !== "win") { g.fillStyle = LANE[k]; g.fillRect(0, h - 12, w, 12); }
    g.fillStyle = "#ffffff0c"; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
    g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "900 " + Math.round(h * .36) + "px Sancreek, Georgia, serif";
    g.fillStyle = tone === "win" ? "#3a0f00" : "#ffe27a"; g.fillText(big, w / 2, h * .4, w * .92);
    g.font = "800 " + Math.round(h * .13) + "px system-ui";
    g.fillStyle = tone === "win" ? "#4a1a00" : "#ffeec2"; g.fillText(small, w / 2, h * .78, w * .94);
}

export const fourStar = {
    id: "drums", model: "arcade-drums", url: modelUrl,
    boxes: [[-1.5, 1.5, -1.68, .52]],
    zone: [-1.4, 1.4, .52, 2.3],
    shared: {"Art marquee": [1024, 112, marquee, 1.15], "Art sign": [256, 340, sign, .8]},
    own: {
        "Art drum 0": [256, 4096, drum(0), .55], "Art drum 1": [256, 4096, drum(1), .55],
        "Art drum 2": [256, 4096, drum(2), .55], "Art drum 3": [256, 4096, drum(3), .55],
        "Art pedestal": [512, 220, pedestal, 1.1]
    },
    make: rigDrums
};

function rigDrums(ctx) {
    const drums = [0, 1, 2, 3].map(i => ctx.node("Drum " + i)), flappers = [0, 1, 2, 3].map(i => ctx.node("Flapper " + i));
    const handles = [0, 1, 2, 3].map(i => ctx.node("Handle " + i)), topper = ctx.node("Topper");
    const lampMat = [0, 1, 2, 3].map(i => ctx.ownMaterial("Lamp " + i));
    const lampBase = lampMat.map(m => m ? m.emissive.clone() : null);
    const W = [0, 1, 2, 3].map(() => {
        const theta = Math.floor(Math.random() * N) * STEP + (Math.random() * 16 - 8);
        return {theta, omega: 0, plan: null, settle: 0, rock: 0, flap: 0, flapV: 0, peg: Math.floor(theta / STEP + .5), pull: 0, pulling: 0};
    });
    let k = -1, spun = false, slot = -1, won = 0, show = null, drag = null, lastPed = "", topSpin = 0, topAngle = 0;
    let funds = Infinity;                       // tickets left after the base stake, so dearer drums can be greyed out
    const afford = i => drumCost[i] - STAKE <= funds;
    const ped = (big, small, tone) => { const key = big + small + tone + k; if (key !== lastPed) { lastPed = key; ctx.repaint("Art pedestal", big, small, tone, k); } };

    function choose(i) {
        if (spun) return;
        if (!afford(i)) { ctx.sound("buzzer", {vel: .3}); ped("DRUM " + (i + 1) + " · " + drumCost[i], "NOT ENOUGH TICKETS FOR THIS DRUM", "lose"); return; }
        k = i; ctx.sound("buttonPress", {pitch: .9 + i * .08});
        ped("DRUM " + (i + 1) + " · " + drumCost[i] + " TIX", "TOP PRIZE " + TOP[i] + " · PULL OR DRAG DOWN", "aim");
    }
    function spin(speed) {
        if (k < 0 || spun || !afford(k)) return null;
        const w = W[k];
        spun = true; w.omega = speed; w.plan = null; w.settle = 0; w.pulling = 1;
        ctx.sound("leverPull", {vel: .8}); ctx.sound("roundStart", {delay: .2, vel: .7});
        ped("SPINNING!", "DRUM " + (k + 1) + " · TOP PRIZE " + TOP[k], "spin");
        return {choice: k};
    }
    // A steady slowdown from the current speed that ends with slot s under the flapper.
    function land(w, s) {
        const dir = Math.sign(w.omega) || 1, v = Math.abs(w.omega);
        // near the 25 the wheel likes to tease: stop right on the edge of the next slot over
        const edge = Math.random() < .35 ? (Math.random() < .5 ? -1 : 1) * 12.5 : (Math.random() * 2 - 1) * 9;
        const target = s * STEP + edge;
        let D = v * 4.2 / 2;
        D += mod(dir * (target - w.theta) - D, 360);
        w.plan = {t: 0, T: 2 * D / v, from: w.theta, D, dir};
    }
    // the rim face, taken as the flat plane just behind its front
    function hitDrum(ray) {
        if (Math.abs(ray.d.z) < 1e-4) return null;
        const t = (DZ + DR * .92 - ray.o.z) / ray.d.z, x = ray.o.x + ray.d.x * t, y = ray.o.y + ray.d.y * t;
        for (let i = 0; i < 4; i++) if (Math.abs(x - DX[i]) < DW / 2 + .03 && Math.abs(y - DY) < DR * .85) return {i, x, y};
        return null;
    }
    function hitKnob(ray) {
        const ky = HY + KNOB * Math.cos(LEAN * Math.PI / 180), kz = HZ + KNOB * Math.sin(LEAN * Math.PI / 180);
        for (let i = 0; i < 4; i++) {
            const px = DX[i] - ray.o.x, py = ky - ray.o.y, pz = kz - ray.o.z, t = px * ray.d.x + py * ray.d.y + pz * ray.d.z;
            if (Math.hypot(px - ray.d.x * t, py - ray.d.y * t, pz - ray.d.z * t) < .07) return i;
        }
        return -1;
    }

    return {
        movers: [...drums, ...flappers, ...handles, topper, ...[0, 1, 2, 3].map(i => ctx.node("Lamp " + i))],
        light: [0, 2.3, 2.6],
        action: "Pull!",
        camera(aspect) {
            const vf = 42, t = Math.tan(vf * Math.PI / 360);
            const d = Math.max(1.0 / t, 1.45 / (t * aspect));
            return {eye: [0, 1.78, .4 + d], target: [0, 1.66, 0], fov: vf};
        },
        enter() { ped("INSERT " + STAKE, "TICKETS · PRESS PLAY", "idle"); },
        start(p) {
            spun = false; won = 0; slot = -1; show = null; funds = p?.shown ?? Infinity;
            if (k >= 0 && !afford(k)) k = -1;
            if (k >= 0) choose(k); else ped("PICK A DRUM", "3 · 5 · 10 · 20 TICKETS · KEYS 1–4", "aim");
        },
        ready: () => k >= 0 && !spun && afford(k),
        say(p) {
            if (p.phase === "aim") { funds = p.shown ?? funds; return k < 0 ? "Pick a drum: 3, 5, 10 or 20 tickets" : "Drum " + (k + 1) + " (" + drumCost[k] + " tickets, top " + TOP[k] + ") — pull its handle or drag the rim down"; }
            if (p.phase === "show" || p.phase === "sending") return "Clack-clack-clack…";
            if (p.phase === "result") return won > 0 ? "The payline says " + won + " tickets!" : "Zero this time. Pull again?";
            return "";
        },
        choices(p) {
            if (p.phase !== "aim") return null;
            funds = p.shown ?? funds;
            return [0, 1, 2, 3].map(i => ({label: "Drum " + (i + 1) + " · " + drumCost[i], color: LANE[i], pressed: i === k, disabled: spun || !afford(i)}));
        },
        choose(i) { if (!spun) choose(i); },
        act: () => spin(520 + Math.random() * 160),
        key(code, p) {
            if (p.phase !== "aim") return;
            const i = ["Digit1", "Digit2", "Digit3", "Digit4"].indexOf(code);
            if (i >= 0) choose(i);
            if (code === "ArrowLeft" || code === "ArrowRight") choose(mod((k < 0 ? 0 : k) + (code === "ArrowLeft" ? -1 : 1), 4));
        },
        pointer(type, ray) {
            if (ray.phase !== "aim" || spun) return;
            const now = performance.now() / 1000;
            if (type === "pointerdown") {
                const knob = hitKnob(ray);
                if (knob >= 0) { if (knob !== k) choose(knob); drag = {handle: true, y: ray.o.y + ray.d.y, at: now, v: 0}; return; }
                const h = hitDrum(ray);
                if (h) { if (h.i !== k) choose(h.i); drag = {handle: false, y: h.y, at: now, v: 0}; }
            } else if (type === "pointermove" && drag && (ray.buttons & 1)) {
                const h = drag.handle ? null : hitDrum(ray);
                const y = drag.handle ? ray.o.y + ray.d.y : h?.y ?? drag.y;
                const dt = Math.max(.008, now - drag.at), dy = y - drag.y;
                drag.v = drag.v * .5 + (dy / dt) * .5; drag.y = y; drag.at = now;
                if (drag.handle) W[k].pull = Math.max(0, Math.min(1, W[k].pull - dy * 3));
                else W[k].theta -= dy / DR * 180 / Math.PI;          // the rim follows the finger
            } else if (type === "pointerup" && drag) {
                const d = drag; drag = null;
                if (d.handle ? W[k].pull > .55 || d.v < -.4 : d.v < -.6) {
                    const input = spin(480 + Math.min(220, Math.abs(d.v) * 90));
                    if (input) ctx.commit(input);
                }
            }
        },
        result(out) { slot = out.slot; won = out.tickets; land(W[out.lane ?? k], slot); },
        done: () => k >= 0 && !!W[k].plan && W[k].plan.t >= W[k].plan.T && W[k].settle > .6,
        celebrate(n) { show = {t: 0, n, count: 0}; const top = TOP[k] ?? 25; if (n >= top * .4) { topSpin = n >= top ? 900 : 540; ctx.sound(n >= top ? "winBig" : "winSmall", {delay: .1}); } },
        leave() { spun = false; drag = null; for (const w of W) if (!w.plan) w.omega = 0; ped("INSERT " + STAKE, "TICKETS · PRESS PLAY", "idle"); },
        update(dt, time, active) {
            for (let i = 0; i < 4; i++) {
                const w = W[i], before = w.theta;
                if (w.plan && w.plan.t < w.plan.T) {
                    w.plan.t = Math.min(w.plan.T, w.plan.t + dt);
                    const u = w.plan.t / w.plan.T;
                    w.theta = w.plan.from + w.plan.dir * w.plan.D * (1 - (1 - u) * (1 - u));
                    w.omega = w.plan.dir * 2 * w.plan.D / w.plan.T * (1 - u);
                    if (w.plan.t >= w.plan.T) { w.omega = 0; w.rock = -w.plan.dir * 2.2; ctx.sound("wheelStop", {vel: .6, pitch: 1.25}); }
                } else if (w.plan) {
                    w.settle += dt; w.rock *= Math.exp(-dt * 6);
                    w.theta = w.plan.from + w.plan.dir * w.plan.D + w.rock * Math.sin(w.settle * 16);
                } else if (w.omega) {
                    w.omega *= Math.exp(-dt * .05); w.theta += w.omega * dt;
                    if (!(spun && i === k) && Math.abs(w.omega) < 5) w.omega = 0;
                }
                w.theta = mod(w.theta, 3600);
                drums[i].setLocalEulerAngles(w.theta, 0, 0);
                // the flapper clacks on every peg
                const peg = Math.floor(w.theta / STEP + .5);
                if (peg !== w.peg) {
                    const v = Math.abs(w.theta - before) / Math.max(dt, 1e-3), dir = Math.sign(w.theta - before) || 1;
                    w.flapV -= dir * Math.min(1100, 220 + v * 1.6);     // the pegs drag the tongue the way the rim runs
                    if (active || v < 200) ctx.sound("flapperTick", {vel: Math.min(1, .3 + v / 700), pitch: 1.2 + Math.random() * .1});
                    w.peg = peg;
                }
                w.flapV += (-w.flap * 520 - w.flapV * 18) * dt; w.flap += w.flapV * dt;
                w.flap = Math.max(-40, Math.min(40, w.flap));
                flappers[i].setLocalEulerAngles(w.flap, 0, 0);
                // the handle: a quick pull, then it springs back up
                if (w.pulling) { w.pull = Math.min(1, w.pull + dt / .14); if (w.pull >= 1) w.pulling = 0; }
                else if (!(drag?.handle && i === k)) w.pull = Math.max(0, w.pull - dt / .45);
                const e = w.pull < 1 ? w.pull : 1;
                handles[i].setLocalEulerAngles(58 * (e * (2 - e)), 0, 0);
                // lane lamps: the chosen one pulses, the rest glow low
                const m = lampMat[i];
                if (m) {
                    const glow = i === k && ctx.playing ? 1.6 + Math.sin(time * 9) * .7 : show && show.n > 0 ? (Math.floor(time * 10 + i) % 2 ? 1.8 : .2) : .45;
                    if (Math.abs((m.glowAt ?? 1) - glow) > .02) { m.glowAt = glow; m.emissive.copy(lampBase[i]).mulScalar(glow); m.update(); }
                }
            }
            // the topper's star idles round slowly and whirls on a bonus
            topSpin *= Math.exp(-dt * .8);
            topAngle = mod(topAngle - (6 + topSpin) * dt, 360);
            topper.setLocalEulerAngles(0, 0, topAngle);

            if (show) {
                show.t += dt;
                const blink = Math.floor(show.t * 7) % 2 === 0;
                if (show.n > 0 && show.blink !== blink) { show.blink = blink; ctx.repaint("Art drum " + k, slot, blink || show.t > 2.6); }
                if (show.n > 0) {
                    const c = Math.min(show.n, Math.floor(show.t / .07));
                    if (c !== show.count) { show.count = c; ctx.sound("scorePop", {vel: .25, pitch: 1 + c / show.n * .5}); }
                    ped("WIN " + show.count + "!", show.n >= TOP[k] ? "★ FOUR STAR BONUS ★" : show.n >= TOP[k] * .4 ? "★ BIG STAR ★" : "THE ARROW PAYS!", "win");
                } else ped("ZERO!", "SO CLOSE · PULL AGAIN", "lose");
                if (show.t > 3.2) { show = null; ctx.repaint("Art drum " + k, -1); }
            }
            if (ctx.playing?.phase === "result" && !show) {
                spun = false;
                for (const w of W) if (w.plan && w.plan.t >= w.plan.T) w.plan = null;
                ped("PLAY AGAIN", "3 · 5 · 10 · 20 TICKETS · PICK A DRUM", "idle");
            }

            const phase = time + ctx.site.x * .37, speed = k >= 0 ? Math.abs(W[k].omega) : 0;
            if (show && show.n > 0) { const s = Math.floor(phase * (show.n >= TOP[k] * .4 ? 16 : 10)) % 2; ctx.bulbs(s ? 2.8 : .2, s ? .2 : 2.8); }
            else if (show) ctx.bulbs(.3, .3);
            else { const s = Math.floor(phase * (1.4 + speed / 50)) % 2; ctx.bulbs(s ? 1.25 : .35, s ? .35 : 1.25); }
        }
    };
}
