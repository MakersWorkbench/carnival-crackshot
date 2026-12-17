// Cyclone: a ring of 32 lamps with one light racing round it (wallet id "chase"). Model:
// Assets/Ticket Arcade/build_chase.py, which builds ONE playing side; big-top.js places two copies back to back
// (yaw 0 and 180) so the cabinet has a full play face, button and round on each side.
// The player stakes, then presses STOP. The rig sends the milliseconds since the round began; the wallet
// (big-top.mjs, lamp/chaseStar) works out the lamp from that time and the round's serial, so the star moves every
// round and the pace wobbles slightly. The rig shows exactly what the wallet will count: lamp(elapsed, serial).
// Lamp i sits i * 11.25° clockwise from the top at radius RL round (0, CY), as the model and "Art ring" draw it.
import { Vec3 } from "playcanvas";
import modelUrl from "./models/arcade-chase.glb?url";
import { lamp, chaseStar, fromStar } from "./big-top.mjs";
import { lettering, star } from "./big-top-print.js";

const N = 32, RL = .66, ART = .8, CY = 2.0, FZ = .42, STAKE = 4, LIMIT = 59000;
const STOP = new Vec3(0, 1.024, .6);
const at = i => { const a = i * 2 * Math.PI / N; return [Math.sin(a) * RL, Math.cos(a) * RL]; };
const tier = (i, s) => { const d = Math.min((i - s + N) % N, (s - i + N) % N); return d; };

// ---- painted art
// The ring: lamp cups under the glass lenses, the star and its neighbours marked, the jackpot window in the middle.
function ring(g, w, h, site, starAt = 0, pot = 20, hot = -1, on = false) {
    const c = w / 2, px = w / 2 / ART;
    g.clearRect(0, 0, w, h);
    const bg = g.createRadialGradient(c, c, 0, c, c, c);
    bg.addColorStop(0, "#3a0d4a"); bg.addColorStop(.55, "#1a0830"); bg.addColorStop(1, "#08040f");
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    // swirl arms between the jackpot window and the lamps
    g.save(); g.translate(c, c);
    for (let k = 0; k < 12; k++) {
        g.rotate(Math.PI / 6);
        g.beginPath(); g.moveTo(.45 * px, 0);
        g.bezierCurveTo(.52 * px, .1 * px, .56 * px, .1 * px, .6 * px, .19 * px);
        g.lineWidth = 9; g.strokeStyle = k % 2 ? "#ffffff14" : "#ffd76022"; g.stroke();
    }
    g.restore();
    for (let i = 0; i < N; i++) {
        const [x, y] = at(i), cx = c + x * px, cy = c - y * px, d = tier(i, starAt);
        const lit = i === hot && on;
        const col = d === 0 ? ["#fff6c0", "#ffb400"] : d === 1 ? ["#ffb0a0", "#d0182a"] : d === 2 ? ["#ffe0a8", "#e07010"] : ["#fff0dc", "#6a4a3a"];
        const r = .048 * px;
        const lg = g.createRadialGradient(cx - r * .3, cy - r * .3, r * .1, cx, cy, r);
        lg.addColorStop(0, lit ? "#ffffff" : col[0]); lg.addColorStop(1, lit ? "#fff27a" : col[1]);
        g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fillStyle = lg; g.fill();
        if (d === 0) star(g, cx, cy, r * .78, "#fff9d8");
        // the value outside the lamp
        if (d <= 2) {
            const a = i * 2 * Math.PI / N, lx = c + Math.sin(a) * .745 * px, ly = c - Math.cos(a) * .745 * px;
            g.save(); g.translate(lx, ly); g.rotate(a);
            g.textAlign = "center"; g.textBaseline = "middle";
            g.font = "900 " + Math.round(.05 * px) + "px Sancreek, Georgia, serif";
            g.lineWidth = 5; g.strokeStyle = "#1a0610";
            const label = d === 0 ? "★" : d === 1 ? "8" : "3";
            g.strokeText(label, 0, 0); g.fillStyle = d === 0 ? "#ffd760" : d === 1 ? "#ff6a6a" : "#ffb860"; g.fillText(label, 0, 0);
            g.restore();
        }
    }
    // the jackpot window
    const jr = .38 * px;
    const jg = g.createRadialGradient(c, c - jr * .3, jr * .1, c, c, jr);
    jg.addColorStop(0, on && tier(hot, starAt) === 0 ? "#fff3a0" : "#5a1a7a"); jg.addColorStop(1, "#1a0626");
    g.beginPath(); g.arc(c, c, jr, 0, 7); g.fillStyle = jg; g.fill();
    for (let i = 0; i < 16; i++) star(g, c + Math.cos(i * .39) * jr * (.55 + (i * 37 % 40) / 100), c + Math.sin(i * .39) * jr * (.55 + (i * 37 % 40) / 100), 4 + i % 3 * 2, "#fff6c855");
    lettering(g, "JACKPOT", c, c - jr * .42, jr * .3, jr * 1.6, "#ffd760");
    g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "900 " + Math.round(jr * .72) + "px Sancreek, Georgia, serif";
    g.lineWidth = 10; g.strokeStyle = "#2a0618"; g.strokeText(String(pot), c, c + jr * .14);
    g.fillStyle = "#fff3c0"; g.fillText(String(pot), c, c + jr * .14);
    g.font = "800 " + Math.round(jr * .13) + "px system-ui"; g.fillStyle = "#ffeec2";
    g.fillText("TICKETS ON THE STAR", c, c + jr * .62);
}
function marquee(g, w, h) {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#08244a"); sky.addColorStop(1, "#3a0d4a");
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) star(g, 24 + (i * 89) % (w - 48), 16 + (i * 41) % (h - 32), 4 + i % 3 * 2, "#fff6c8aa");
    lettering(g, "CYCLONE", w / 2, h * .46, h * .58, w * .9, "#ffd760");
    g.font = "800 " + Math.round(h * .12) + "px system-ui"; g.textAlign = "center"; g.fillStyle = "#ffeec2";
    g.fillText("★ STOP THE LIGHT ON THE STAR ★", w / 2, h * .88);
}
function panel(g, w, h) {
    g.fillStyle = "#12061e"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#f1bd6c"; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24);
    lettering(g, "HOW TO WIN", w / 2, h * .14, h * .14, w * .5, "#ffd760");
    const rows = [["★", "#ffb400", "THE STAR", "JACKPOT 20–60"], ["8", "#d0182a", "ONE LAMP OFF", "8 TICKETS"], ["3", "#e07010", "TWO LAMPS OFF", "3 TICKETS"]];
    rows.forEach(([m, col, a, b], i) => {
        const y = h * (.36 + i * .17);
        g.fillStyle = col; g.beginPath(); g.arc(w * .14, y, h * .06, 0, 7); g.fill();
        g.fillStyle = "#fff6d8"; g.font = "900 " + Math.round(h * .08) + "px Sancreek, Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText(m, w * .14, y + 2);
        g.font = "800 " + Math.round(h * .075) + "px system-ui"; g.textAlign = "left"; g.fillStyle = "#ffeec2"; g.fillText(a, w * .22, y);
        g.textAlign = "right"; g.fillStyle = i === 0 ? "#ffd760" : "#ffeec2"; g.fillText(b, w * .88, y);
    });
    g.textAlign = "center"; g.fillStyle = "#c9b6e6"; g.font = "600 " + Math.round(h * .058) + "px system-ui";
    g.fillText(STAKE + " TICKETS A GO · THE STAR MOVES EVERY ROUND · JACKPOT GROWS EVERY MISS", w / 2, h * .9, w * .9);
}

export const cyclone = {
    id: "chase", model: "arcade-chase", url: modelUrl,
    boxes: [[-1.25, 1.25, 0, .84]],
    zone: [-1.3, 1.3, .8, 2.4],
    shared: {"Art marquee": [1024, 300, marquee, 1.2], "Art panel": [1024, 478, panel, .9]},
    own: {"Art ring": [1024, 1024, ring, .7]},
    make: rigChase
};

function rigChase(ctx) {
    const chaser = ctx.node("Chaser"), stop = ctx.node("Stop");
    const home = chaser.getLocalPosition().clone(), stopHome = stop.getLocalPosition().clone();
    const stopMat = ctx.ownMaterial("Stop"), stopBase = stopMat?.emissive.clone();
    const chaseMat = ctx.ownMaterial("Chaser"), chaseBase = chaseMat ? chaseMat.emissiveIntensity : 1;
    let serial = 0, pot = 20, starAt = 0, t = 0, running = false, stopped = -1, won = 0, show = null, press = 1;
    let shown = -1, lastFace = "", idle = Math.random() * 4000, coast = null, held = false;
    const face = (hot = -1, on = false) => { const key = starAt + "/" + pot + "/" + hot + "/" + on; if (key !== lastFace) { lastFace = key; ctx.repaint("Art ring", starAt, pot, hot, on); } };
    const put = i => { const [x, y] = at(i); chaser.setLocalPosition(home.x + x, home.y + y - RL, home.z); };
    const glow = v => { if (chaseMat && Math.abs((chaseMat.glowAt ?? 1) - v) > .02) { chaseMat.glowAt = v; chaseMat.emissiveIntensity = chaseBase * v; chaseMat.update(); } };

    function halt() {
        if (!running) return null;
        running = false; held = true; press = 0;
        ctx.sound("buttonPress"); ctx.sound("reelStop", {vel: .6, delay: .03});
        return {times: [Math.min(LIMIT, Math.max(0, Math.round(t)))]};
    }

    return {
        movers: [chaser, stop],
        light: [0, 2.3, 2.2],
        action: "Stop!",
        camera(aspect) {
            const vf = 44, tn = Math.tan(vf * Math.PI / 360);
            const d = Math.max(1.6 / tn, 1.25 / (tn * aspect));
            return {eye: [0, 1.75, FZ + d], target: [0, 1.72, 0], fov: vf};
        },
        enter() { face(); },
        start(p) {
            serial = p.serial | 0; pot = p.pot ?? pot; starAt = chaseStar(serial);
            t = 0; running = true; held = false; stopped = -1; won = 0; show = null; coast = null; shown = -1;
            face(); ctx.sound("roundStart");
        },
        ready: () => running,
        say(p) {
            if (p.phase === "aim") return "Stop the light on the star for the " + pot + " ticket jackpot — Space or click the button";
            if (p.phase === "show" || p.phase === "sending") return "Whoa…";
            if (p.phase === "result") return won > 0 ? (tier(stopped, starAt) === 0 ? "JACKPOT! " : "") + won + " tickets!" : "Missed by " + tier(stopped, starAt) + ". The star moves — go again?";
            return "";
        },
        act: () => halt(),
        pointer(type, ray) {
            if (type !== "pointerdown" || ray.phase !== "aim" || !running) return;
            const o = ray.o, d = ray.d, k = (STOP.x - o.x) * d.x + (STOP.y - o.y) * d.y + (STOP.z - o.z) * d.z;
            if (Math.hypot(o.x + d.x * k - STOP.x, o.y + d.y * k - STOP.y, o.z + d.z * k - STOP.z) < .13) { const input = halt(); if (input) ctx.commit(input); }
        },
        result(out) {
            stopped = out.slot; won = out.tickets;
            if (tier(stopped, starAt) === 0) ctx.sound("jackpotRun");
            // the light was where the wallet says when the button went down; it settles there with a little overshoot
            coast = {t: 0};
            put(out.slot);
        },
        done: () => !running && !!coast && coast.t > .55,
        celebrate(n) { show = {t: 0, n, count: 0}; },
        leave() { running = false; held = false; show = null; coast = null; face(); },
        update(dt, time, active) {
            const p = ctx.playing;
            if (running) {
                t += dt * 1000;
                if (t >= LIMIT && p) { const input = halt(); if (input) ctx.commit(input); }
                const i = lamp(t, serial);
                if (i !== shown) { shown = i; put(i); ctx.sound("tick", {vel: tier(i, starAt) === 0 ? .55 : .22, pitch: tier(i, starAt) === 0 ? 1.4 : 1}); }
                glow(1.4);
            } else if (coast) {
                coast.t += dt; put(stopped);
                glow(coast.t < .55 ? 1.4 : 1.2 + .6 * Math.sin(time * 10));
            } else if (!held) {
                // attract: the plain chase at an easy pace, dimmer
                idle += dt * 1000 * .7;
                const i = lamp(idle, 0);
                if (i !== shown) { shown = i; put(i); }
                glow(.8);
            }

            // the stop button: dips on a press, throbs while the light is running
            press = Math.min(1, press + dt / .2);
            const depth = .014 * Math.sin(Math.PI * press);
            stop.setLocalPosition(stopHome.x, stopHome.y - depth, stopHome.z);
            if (stopMat) {
                const g = running ? 2.4 + Math.sin(time * 9) * .9 : p ? 1 : .7;
                if (Math.abs((stopMat.glowAt ?? 1) - g) > .02) { stopMat.glowAt = g; stopMat.emissive.copy(stopBase).mulScalar(g); stopMat.update(); }
            }

            // the payout show: the landed lamp blinks on the ring, the count runs up
            if (show) {
                show.t += dt;
                const blink = Math.floor(show.t * 8) % 2 === 0;
                face(stopped, show.n > 0 ? blink || show.t > 2.6 : show.t < 1.2 && blink);
                if (show.n > 0) {
                    const c = Math.min(show.n, Math.floor(show.t / .05));
                    if (c !== show.count) { show.count = c; ctx.sound("scorePop", {vel: .25, pitch: 1 + c / show.n * .5}); }
                }
                if (show.t > 3.2) { show = null; coast = null; held = false; face(); }
            }

            // bulbs: a slow chase at rest, a fast one while the light runs, a strobe for a win
            const ph = time + ctx.site.x * .37 + (ctx.site.yaw ?? 0) * .01;
            if (show && show.n > 0) { const s = Math.floor(ph * (show.n >= 20 ? 16 : 10)) % 2; ctx.bulbs(s ? 2.8 : .2, s ? .2 : 2.8); }
            else if (show) ctx.bulbs(.3, .3);
            else { const s = Math.floor(ph * (running ? 6 : 1.4)) % 2; ctx.bulbs(s ? 1.25 : .35, s ? .35 : 1.25); }
        }
    };
}
