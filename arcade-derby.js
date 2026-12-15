// Horse Derby: a cabinet with five stacked race lanes behind glass (wallet id "horses"). Model:
// Assets/Ticket Arcade/build_derby.py. The player stakes, presses the dome of one horse and pulls the start.
// The bugle plays while the wallet picks the winner at random (big-top.mjs, horses: 40/25/20/10/5% paying
// 11/18/22/45/90). When the gates drop every horse runs a planned race: the winner crosses the line first, the
// others behind it, with lead changes and the odd photo finish on the way. The horses then slide back to the gate.
// The numbers below mirror the build script, in the machine's own space (floor at y 0, player at +z).
import { Vec3 } from "playcanvas";
import modelUrl from "./models/arcade-derby.glb?url";
import { lettering, star } from "./big-top-print.js";

const LV = 5, STAKE = 5, HS = .92;
const X0 = -.47, GX = -.34, FIN = .43;
const XC = FIN - .088 * HS;                     // the horse's pivot when its nose is on the finish line
const XE = .462;                                // where the run-out stops, nose short of the side wall
const PAYS = [11, 18, 22, 45, 90], ODDS = [40, 25, 20, 10, 5];
const NAMES = ["Ruby Rocket", "Bluebell Bolt", "Lucky Clover", "Gold Dust", "Purple Comet"];
const SILK = ["#e0182e", "#2a5bd8", "#1fa65a", "#f2b418", "#8a3fd0"];
const DOME_X = [0, 1, 2, 3, 4].map(k => -.44 + .22 * k);
const TILT = 12 * Math.PI / 180, PRESS = new Vec3(0, -Math.cos(TILT), -Math.sin(TILT));
const SANS = "system-ui, sans-serif", SIGN = "Sancreek, Georgia, serif";
const mod = (a, n) => ((a % n) + n) % n;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const ORD = ["1ST", "2ND", "3RD", "4TH", "5TH"];

// ---- painted art
function sky(g, w, h, a = "#0c3a22", b = "#052014") {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, a); grd.addColorStop(1, b);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
}
function marquee(g, w, h) {
    sky(g, w, h, "#11502e", "#06200f");
    g.fillStyle = "#ffffff10"; for (let x = -h; x < w; x += 46) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.lineTo(x + h + 20, 0); g.lineTo(x + 20, h); g.fill(); }
    for (let i = 0; i < 16; i++) star(g, 26 + (i * 97) % (w - 52), 18 + (i * 43) % (h - 36), 4 + i % 3 * 2, "#fff6c8aa");
    lettering(g, "DERBY DASH", w / 2, h * .46, h * .52, w * .9, "#ffd760");
    g.font = "800 " + Math.round(h * .13) + "px " + SANS; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffeec2";
    g.fillText("★ PICK YOUR HORSE · WIN UP TO 90 ★", w / 2, h * .86);
}
function sign(g, w, h) {
    g.fillStyle = "#0b2a1a"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#f1bd6c"; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18);
    lettering(g, "DERBY DASH", w / 2, h * .1, w * .15, w * .84, "#ffd760");
    g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = "#ffeec2";
    g.font = "900 " + Math.round(w * .13) + "px " + SANS; g.fillText(STAKE + " TICKETS", w / 2, h * .25);
    g.font = "700 " + Math.round(w * .06) + "px " + SANS; g.fillText("PER RACE", w / 2, h * .31);
    for (let k = 0; k < LV; k++) {
        const y = h * (.42 + k * .095);
        g.fillStyle = SILK[k]; g.fillRect(w * .1, y - w * .06, w * .09, w * .075);
        g.fillStyle = "#fff"; g.font = "900 " + Math.round(w * .055) + "px " + SANS; g.textAlign = "center"; g.fillText(String(k + 1), w * .145, y - w * .005);
        g.font = "800 " + Math.round(w * .058) + "px " + SANS; g.fillStyle = "#ffeec2"; g.textAlign = "left";
        g.fillText(ODDS[k] + "%", w * .24, y);
        g.textAlign = "right"; g.fillStyle = k === 4 ? "#ffd760" : "#ffeec2"; g.fillText("PAYS " + PAYS[k], w * .9, y);
    }
    g.textAlign = "center"; g.fillStyle = "#b9e0c6"; g.font = "600 " + Math.round(w * .052) + "px " + SANS;
    g.fillText("Every race is a fresh draw", w / 2, h * .93);
}
// Five saddle cloths side by side, one per horse (the horse's number plane takes its fifth).
function numbers(g, w, h) {
    const cw = w / LV;
    for (let k = 0; k < LV; k++) {
        g.fillStyle = SILK[k]; g.fillRect(k * cw, 0, cw, h);
        g.fillStyle = "#ffffff"; g.fillRect(k * cw + cw * .08, h * .12, cw * .84, h * .76);
        g.font = "900 " + Math.round(h * .72) + "px " + SANS; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillStyle = k === 3 ? "#7a5200" : SILK[k]; g.fillText(String(k + 1), k * cw + cw / 2, h * .53);
    }
}
// The grandstand painted on the risers: five bands bottom-up (the top lane's band is twice as tall).
function crowd(g, w, h) {
    sky(g, w, h, "#1b3d6e", "#0d1c38");
    const band = h / 6;
    for (let b = 0; b < 6; b++) {
        const y0 = h - (b + 1) * band;
        g.fillStyle = b % 2 ? "#163059" : "#1a3866"; g.fillRect(0, y0, w, band);
        // rows of fans: heads and shoulders in carnival colours
        for (let r = 0; r < 3; r++) {
            const yy = y0 + band * (.3 + r * .24);
            for (let x = (r * 7) % 14; x < w; x += 14) {
                const c = ["#e0182e", "#f2b418", "#ffffff", "#2a5bd8", "#1fa65a", "#ff7ab8", "#8a3fd0"][(x * 7 + r * 3 + b) % 7];
                g.fillStyle = c; g.beginPath(); g.ellipse(x, yy + band * .09, 6, 5, 0, Math.PI, 0); g.fill();
                g.fillStyle = ["#f3c9a0", "#c98a5a", "#8a5a3a", "#f0d0b0"][(x + r + b) % 4];
                g.beginPath(); g.arc(x, yy, 3.6, 0, 7); g.fill();
            }
        }
        // the band's bunting along the top edge
        for (let x = 0; x < w; x += 32) {
            g.fillStyle = ["#e0182e", "#ffffff", "#f2b418", "#2a5bd8"][(x / 32 + b) % 4];
            g.beginPath(); g.moveTo(x, y0 + 2); g.lineTo(x + 32, y0 + 2); g.lineTo(x + 16, y0 + band * .2); g.fill();
        }
        g.fillStyle = "#f1bd6c"; g.fillRect(0, y0, w, 2);
    }
    // the top lane's taller band gets a sky and pennant flags over the stand
    g.fillStyle = "#ffffff18"; for (let i = 0; i < 9; i++) star(g, 50 + i * 115, band * .35, 5, "#fff6c8");
}
function deck(g, w, h) {
    sky(g, w, h, "#174b2c", "#0a2414");
    g.strokeStyle = "#f1bd6c"; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8);
    for (let k = 0; k < LV; k++) {
        const x = (DOME_X[k] + .58) / 1.16 * w;
        g.fillStyle = SILK[k]; g.fillRect(x - w * .07, h * .76, w * .14, h * .2);
        g.font = "900 " + Math.round(h * .15) + "px " + SANS; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillStyle = "#ffffff"; g.fillText("#" + (k + 1) + " · PAYS " + PAYS[k], x, h * .86, w * .13);
        g.font = "700 " + Math.round(h * .09) + "px " + SANS; g.fillStyle = "#ffeec2"; g.fillText(NAMES[k].toUpperCase(), x, h * .1, w * .18);
    }
}
function side(g, w, h) {
    sky(g, w, h, "#11502e", "#06200f");
    for (let i = 0; i < 14; i++) star(g, 30 + (i * 83) % (w - 60), 30 + (i * 211) % (h - 60), 5 + i % 3 * 2, "#fff6c899");
    g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2);
    lettering(g, "DERBY DASH", 0, -w * .08, w * .3, h * .86, "#ffd760");
    g.restore();
    horse(g, w * .5, h * .78, w * .36, "#a85a28", "#e0182e");
    horse(g, w * .5, h * .22, w * .36, "#2a2220", "#2a5bd8");
}
function horse(g, x, y, s, coat, silk) {
    g.fillStyle = coat;
    g.beginPath(); g.ellipse(x, y, s * .42, s * .17, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(x + s * .28, y - s * .08); g.lineTo(x + s * .5, y - s * .38); g.lineTo(x + s * .62, y - s * .3); g.lineTo(x + s * .4, y); g.fill();
    for (const [dx, a] of [[-.3, .4], [-.18, -.3], [.2, .5], [.3, -.2]]) {
        g.save(); g.translate(x + dx * s, y + s * .08); g.rotate(a); g.fillRect(-s * .03, 0, s * .06, s * .3); g.restore();
    }
    g.fillStyle = silk; g.beginPath(); g.ellipse(x + s * .05, y - s * .24, s * .1, s * .1, 0, 0, 7); g.fill();
    g.beginPath(); g.arc(x + s * .12, y - s * .38, s * .06, 0, 7); g.fill();
}
// The tote board over the window: what the machine says, and the running order during a race.
function tote(g, w, h, site, mode = "idle", a = "", b = "", order = null) {
    const bg = {idle: ["#071a10", "#020a05"], post: ["#1c1a06", "#0a0802"], race: ["#06121e", "#02060c"], win: ["#ffcf4a", "#b85d06"], lose: ["#2a1020", "#10060c"]}[mode];
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, bg[0]); grd.addColorStop(1, bg[1]);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = "#ffffff0b"; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
    g.textAlign = "center"; g.textBaseline = "middle";
    if (order) {
        const cw = w / LV;
        order.forEach((k, i) => {
            const x = cw * i + cw / 2;
            g.fillStyle = "#ffe27a"; g.font = "800 " + Math.round(h * .2) + "px " + SANS; g.fillText(ORD[i], x, h * .2);
            g.fillStyle = SILK[k]; g.fillRect(x - cw * .3, h * .36, cw * .6, h * .5);
            g.fillStyle = k === 3 ? "#3a2400" : "#ffffff"; g.font = "900 " + Math.round(h * .42) + "px " + SANS; g.fillText(String(k + 1), x, h * .62);
        });
        return;
    }
    const ink = mode === "win" ? "#3a0f00" : "#ffe27a";
    g.font = "900 " + Math.round(h * .46) + "px " + SIGN; g.fillStyle = ink; g.fillText(a, w / 2, h * .38, w * .94);
    g.font = "800 " + Math.round(h * .2) + "px " + SANS; g.fillStyle = mode === "win" ? "#4a1a00" : "#ffeec2"; g.fillText(b, w / 2, h * .8, w * .94);
}

export const horseDerby = {
    id: "horses", model: "arcade-derby", url: modelUrl,
    boxes: [[-.63, .63, -.22, .62]],
    zone: [-.8, .8, .62, 1.9],
    // the race window's own strip light, and the two show lamps over the face
    glow: [[0, 1.86, .14, 2.6, 1.4], [0, 2.2, .8, 1.8, 2.2]],
    shared: {"Art marquee": [1024, 266, marquee, 1.15], "Art sign": [330, 400, sign, .8], "Art numbers": [640, 110, numbers, .8],
        "Art crowd": [1024, 768, crowd, .9], "Art deck": [1024, 168, deck, .7], "Art side": [384, 730, side, .7]},
    own: {"Art tote": [1024, 176, tote, 1.2]},
    make: rigDerby
};

function rigDerby(ctx) {
    const node = n => ctx.node(n);
    const horses = [0, 1, 2, 3, 4].map(k => {
        const e = node("Horse " + k), fore = node("Horse " + k + " Fore"), hind = node("Horse " + k + " Hind");
        return {e, fore, hind, home: e.getLocalPosition().clone(), x: X0, p: 0, v: 0, stride: Math.random() * 6, done: false, lastStep: 0};
    });
    const gates = [0, 1, 2, 3, 4].map(k => node("Gate " + k)), gate = [0, 0, 0, 0, 0], gateV = [0, 0, 0, 0, 0];
    const lamps = [0, 1, 2, 3, 4].map(k => node("Lamp " + k)), bell = node("Bell");
    const domes = [0, 1, 2, 3, 4].map(k => node("Bet " + k));
    const domeHome = domes.map(d => d.getLocalPosition().clone());
    const glowMat = n => { const m = ctx.ownMaterial(n); return m ? {m, base: m.emissive.clone(), at: 1} : null; };
    const domeMat = domes.map((d, k) => glowMat("Bet " + k)), lampMat = lamps.map((l, k) => glowMat("Lamp " + k));
    const press = [1, 1, 1, 1, 1];
    let k = -1, mode = "post", modeT = 0, out = null, plan = null, raceT = 0, winner = -1, won = 0, show = null;
    let bellA = 0, bellV = 0, lastTote = "", lastOrder = "", finishers = [], photo = false, called = false;

    const set = m => { mode = m; modeT = 0; };
    const toteSay = (...args) => {
        const key = JSON.stringify(args);
        if (key !== lastTote) { lastTote = key; ctx.repaint("Art tote", ...args); }
    };
    const glow = (g, v) => {
        if (g && Math.abs(g.at - v) > .02) { g.at = v; g.m.emissive.copy(g.base).mulScalar(v); g.m.update(); }
    };
    const ring = (v = 1) => { bellV += 260 * v; };

    function choose(i) {
        if (mode !== "post") return;
        k = i; press[i] = 0; ctx.sound("buttonPress"); ctx.sound("horseClick", {lane: i, vel: .5});
        toteSay("post", "#" + (i + 1) + " " + NAMES[i].toUpperCase(), ODDS[i] + "% · PAYS " + PAYS[i] + " · PRESS START");
    }
    // The call to post: the bugle plays while the wallet draws the winner; the gates drop after both.
    function callToPost() {
        if (mode !== "post" || k < 0) return null;
        set("call"); out = null; plan = null; won = 0; called = false;
        ctx.sound("bugle"); ctx.sound("raceBell", {go: false, delay: .02});
        ring(.4);
        toteSay("post", "AT THE POST", "#" + (k + 1) + " " + NAMES[k].toUpperCase() + " · PAYS " + PAYS[k]);
        return {choice: k};
    }
    // A planned race: each horse's share of the track over time. The winner's time is the shortest; the others
    // finish behind it by a spread of gaps, sometimes a nose. A swell (b) puts a horse in front early and lets it
    // fade, or holds it back to come from behind; a small wobble keeps the order shuffling.
    function planRace(w) {
        const Tw = rnd(6.2, 7.2);
        const losers = [0, 1, 2, 3, 4].filter(i => i !== w).sort(() => Math.random() - .5);
        const close = Math.random() < .3;
        let gap = close ? rnd(.03, .07) : rnd(.12, .35);
        const T = [];
        T[w] = Tw;
        losers.forEach((i, n) => { T[i] = Tw + gap; gap += rnd(.12, .45) * (n === 0 && close ? .6 : 1); });
        photo = close;
        // a front-runner: the winner wire to wire, a loser who fades, or nobody; the winner sometimes comes from behind
        const e = Math.random(), early = e < .35 ? w : e < .8 ? losers[Math.floor(Math.random() * 2)] : -1;
        plan = horses.map((h, i) => ({
            T: T[i],
            b: i === early ? rnd(.08, .12) : i === w ? (Math.random() < .35 ? rnd(-.07, -.03) : rnd(0, .05)) : rnd(-.05, .07),
            a: rnd(.012, .026), f: rnd(1, 2.2), ph: rnd(0, 6.28)
        }));
    }
    // Share of the track at race time t for horse i (0 at the gate, 1 nose on the line).
    function progress(i, t) {
        const q = plan[i], u = clamp(t / q.T, 0, 1);
        const base = u < .14 ? u * u / .28 : u - .07;
        const s = Math.sin(Math.PI * u);
        return base / .93 + q.b * s * s + q.a * s * Math.sin(6.283 * q.f * u + q.ph);
    }
    function resetHorses() {
        for (const h of horses) { h.x = X0; h.p = 0; h.v = 0; h.done = false; h.e.setLocalPosition(h.home); h.e.setLocalEulerAngles(0, 0, 0); h.fore.setLocalEulerAngles(0, 0, 0); h.hind.setLocalEulerAngles(0, 0, 0); }
        for (let i = 0; i < LV; i++) { gate[i] = 0; gateV[i] = 0; gates[i].setLocalEulerAngles(0, 0, 0); }
        finishers = []; lastOrder = "";
    }

    return {
        movers: [...horses.flatMap(h => [h.e, h.fore, h.hind]), ...gates, ...lamps, ...domes, bell],
        light: [0, 2.35, 1.25],
        action: "Start!",
        camera(aspect) {
            const vf = 46, t = Math.tan(vf * Math.PI / 360);
            const d = Math.max(.6 / t, .68 / (t * aspect));
            return {eye: [0, 1.5, .36 + d], target: [0, 1.42, 0], fov: vf};
        },
        enter() { toteSay("idle", "INSERT " + STAKE, "TICKETS · PRESS PLAY"); },
        start() {
            if (mode === "rewind" || mode === "finish") resetHorses();
            set("post"); out = null; plan = null; show = null; won = 0;
            ctx.sound("roundStart");
            if (k >= 0) choose(k); else toteSay("post", "PICK A HORSE", "PRESS A DOME · #1 TO #5");
        },
        ready: () => mode === "post" && k >= 0,
        say(p) {
            if (p.phase === "aim") return k < 0 ? "Pick a horse: #1 pays 11 … #5 pays 90" : "#" + (k + 1) + " " + NAMES[k] + " pays " + PAYS[k] + " — press Start";
            if (p.phase === "sending" || p.phase === "show") return mode === "call" ? "Call to post…" : "And they're off!";
            if (p.phase === "result" && out) return won > 0 ? NAMES[winner] + " wins! " + won + " tickets!" : "#" + (winner + 1) + " " + NAMES[winner] + " wins. Race again?";
            return "";
        },
        choices(p) {
            if (p.phase !== "aim") return null;
            return NAMES.map((n, i) => ({label: "#" + (i + 1) + " · " + PAYS[i], color: SILK[i], pressed: i === k, disabled: mode !== "post"}));
        },
        choose(i) { choose(i); },
        act: callToPost,
        key(code, p) {
            if (p.phase !== "aim") return;
            const i = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"].indexOf(code);
            if (i >= 0) choose(i);
            if (code === "ArrowLeft" || code === "ArrowRight") choose(mod((k < 0 ? 0 : k) + (code === "ArrowLeft" ? -1 : 1), LV));
        },
        pointer(type, ray) {
            if (ray.phase !== "aim" || mode !== "post" || type !== "pointerdown") return;
            const o = ray.o, d = ray.d;
            const near = (p, r) => {
                const t = (p.x - o.x) * d.x + (p.y - o.y) * d.y + (p.z - o.z) * d.z;
                return Math.hypot(o.x + d.x * t - p.x, o.y + d.y * t - p.y, o.z + d.z * t - p.z) < r;
            };
            for (let i = 0; i < LV; i++) if (near(domeHome[i], .05)) { choose(i); return; }
            // or the horse itself, behind its gate
            for (let i = 0; i < LV; i++) { const h = horses[i].home; if (near({x: h.x, y: h.y + .07, z: h.z}, .055)) { choose(i); return; } }
        },
        result(o) { out = o; winner = o.winner; won = o.tickets; planRace(winner); },
        done: () => mode === "finish" && modeT > .9,
        celebrate(n) {
            show = {t: 0, n, count: 0};
            if (n > 0) { ring(1); ctx.sound("goldBell", {delay: .1}); }
        },
        leave() {
            if (mode !== "post") { resetHorses(); set("post"); }
            show = null; plan = null; out = null;
            toteSay("idle", "INSERT " + STAKE, "TICKETS · PRESS PLAY");
        },
        update(dt, time, active) {
            modeT += dt;
            // ---- the race clock
            if (mode === "call" && modeT > 1.7 && plan) {
                set("race"); raceT = 0;
                ctx.sound("raceBell", {go: true}); ctx.sound("railHum", {vel: .6, dur: .3}); ring(1);
                for (let i = 0; i < LV; i++) gateV[i] = 900 + i * 40;
            }
            if (mode === "race" || mode === "finish") {
                raceT += dt;
                horses.forEach((h, i) => {
                    let x;
                    if (!h.done) {
                        const p = Math.max(h.p, progress(i, raceT));
                        h.p = p; x = X0 + p * (XC - X0);
                        if (raceT >= plan[i].T) {
                            h.done = true; h.p = 1; x = XC; h.v = (XC - X0) / plan[i].T * 1.12;
                            finishers.push(i);
                            if (finishers.length === 1) {
                                ctx.sound("finishBell"); ring(.8); set("finish");
                                toteSay(photo ? "post" : "race", photo ? "PHOTO FINISH!" : "#" + (i + 1) + " WINS!", NAMES[i].toUpperCase() + " BY A " + (photo ? "NOSE" : "LENGTH"));
                                if (photo) ctx.sound("buzzer", {vel: .25, delay: .35});
                            }
                        }
                    } else {
                        h.v = Math.max(0, h.v - dt * .32);
                        x = Math.min(XE, h.x + h.v * dt);
                        if (x >= XE) h.v = 0;
                    }
                    const speed = Math.abs(x - h.x) / Math.max(dt, 1e-3);
                    h.x = x;
                    // the gallop: a stride rate from the ground speed, the legs swinging out of phase, a bob and a rock
                    h.stride += dt * (speed > .01 ? 14 + speed * 40 : 0);
                    const s = Math.sin(h.stride), amp = clamp(speed * 260, 0, 34);
                    h.fore.setLocalEulerAngles(0, 0, s * amp);
                    h.hind.setLocalEulerAngles(0, 0, -Math.sin(h.stride + .9) * amp * .85);
                    h.e.setLocalPosition(h.home.x + h.x - X0, h.home.y + Math.abs(Math.cos(h.stride)) * .006 * clamp(speed * 6, 0, 1), h.home.z);
                    h.e.setLocalEulerAngles(0, 0, Math.sin(h.stride * 2) * 2.2 * clamp(speed * 6, 0, 1));
                    const step = Math.floor(h.stride / Math.PI);
                    if (step !== h.lastStep) { h.lastStep = step; if (speed > .02 && (active || i === k)) ctx.sound("horseClick", {lane: i, vel: i === k ? .55 : .3, pitch: .96 + Math.random() * .08}); }
                });
                // the running order on the tote board, a few times a second
                if (mode === "race" && Math.floor(raceT * 6) !== Math.floor((raceT - dt) * 6)) {
                    const order = [0, 1, 2, 3, 4].sort((a, b) => horses[b].x - horses[a].x);
                    const key = order.join("");
                    if (key !== lastOrder) {
                        if (lastOrder && order[0] !== +lastOrder[0]) ctx.sound("comboPing", {vel: .35, pitch: order[0] === k ? 1.25 : .9});
                        lastOrder = key; toteSay("race", "", "", order);
                    }
                }
            }
            // ---- after the show: the horses slide back on their tracks and the gates swing shut
            if (mode === "finish" && ctx.playing?.phase === "result" && !show && modeT > 2) {
                set("rewind"); ctx.sound("railHum", {vel: .8, dur: 1.2});
                for (const h of horses) { h.from = h.x; h.v = 0; }
            }
            if (mode === "rewind") {
                const u = clamp(modeT / 1.3, 0, 1), e = u * u * (3 - 2 * u);
                horses.forEach(h => {
                    h.x = h.from + (X0 - h.from) * e;
                    h.e.setLocalPosition(h.home.x + h.x - X0, h.home.y, h.home.z); h.e.setLocalEulerAngles(0, 0, 0);
                    h.fore.setLocalEulerAngles(0, 0, 0); h.hind.setLocalEulerAngles(0, 0, 0);
                });
                if (u >= 1) {
                    resetHorses(); set("post"); ctx.sound("tick", {vel: .4});
                    for (let i = 0; i < LV; i++) gateV[i] = -40;
                    toteSay("idle", "PLAY AGAIN", STAKE + " TICKETS · PICK A HORSE");
                }
            }

            // ---- gates: dropped open with a bounce at the start, swung shut by the rewind
            const open = mode === "race" || mode === "finish" || (mode === "rewind" && modeT < 1.25);
            for (let i = 0; i < LV; i++) {
                const target = open ? 92 : 0;
                gateV[i] += ((target - gate[i]) * 160 - gateV[i] * 14) * dt;
                gate[i] = clamp(gate[i] + gateV[i] * dt, -2, 98);
                gates[i].setLocalEulerAngles(0, 0, gate[i]);
            }
            // ---- the bell over the marquee rocks when it rings
            bellV += (-bellA * 90 - bellV * 2.2) * dt; bellA = clamp(bellA + bellV * dt, -28, 28);
            bell.setLocalEulerAngles(0, 0, bellA);

            // ---- domes: a press dips one, the chosen horse's dome pulses
            for (let i = 0; i < LV; i++) {
                press[i] = Math.min(1, press[i] + dt / .22);
                const depth = .008 * Math.sin(Math.PI * press[i]) + (i === k && ctx.playing ? .003 : 0), h = domeHome[i];
                domes[i].setLocalPosition(h.x + PRESS.x * depth, h.y + PRESS.y * depth, h.z + PRESS.z * depth);
                glow(domeMat[i], i === k && ctx.playing ? 2.3 + Math.sin(time * 8) * .6 : mode === "post" ? 1 + .25 * Math.sin(time * 3 + i) : .6);
                // finish lamps: the winner's lamp flashes from the line on, the rest stay dim
                const lit = (mode === "finish" || show) && finishers[0] === i;
                glow(lampMat[i], lit ? (Math.floor(time * 8) % 2 ? 4 : 1.2) : mode === "race" ? .8 : .5);
            }

            // ---- the payout show: the tote counts the win up
            if (show) {
                show.t += dt;
                if (show.n > 0) {
                    const c = Math.min(show.n, Math.floor(show.t / .05));
                    if (c !== show.count) { show.count = c; ctx.sound("scorePop", {vel: .25, pitch: 1 + c / show.n * .5}); }
                    toteSay("win", "WIN " + show.count + "!", show.n >= 45 ? "★ LONGSHOT! #" + (winner + 1) + " " + NAMES[winner].toUpperCase() + " ★" : "#" + (winner + 1) + " " + NAMES[winner].toUpperCase() + " PAYS!");
                } else toteSay("lose", "#" + (winner + 1) + " WINS", (k >= 0 ? "#" + (k + 1) + " CAME " + ORD[finishers.indexOf(k)] + " · " : "") + "RACE AGAIN?");
                if (show.t > 3.2) show = null;
            }

            // ---- bulbs: a slow chase at the post, a racing chase in the race, a strobe for a win
            const phase = time + ctx.site.x * .37;
            if (show && show.n > 0) { const s = Math.floor(phase * 14) % 2; ctx.bulbs(s ? 2.8 : .2, s ? .2 : 2.8); }
            else if (show) ctx.bulbs(.3, .3);
            else if (mode === "race" || mode === "call") { const s = Math.floor(phase * (mode === "race" ? 9 : 4)) % 2; ctx.bulbs(s ? 1.6 : .3, s ? .3 : 1.6); }
            else { const s = Math.floor(phase * 1.4) % 2; ctx.bulbs(s ? 1.25 : .35, s ? .35 : 1.25); }
        }
    };
}
