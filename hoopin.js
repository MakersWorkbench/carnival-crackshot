// Hoopin': a carnival hoop shot. Aim, hold, meter:
//   - The cursor is the aim. Its height on the backboard sets the arc, and its side-to-side
//     position sets the direction.
//   - Hold LMB and the shot meter fills, then runs back down. Let go in the green to send the
//     ball at the right speed for that aim. Early is short and late is long. A late, hard shot
//     can still bank in off the springy board.
//   - One minute on the clock: make as many baskets as you can. The three balls run back down the
//     netted return ramp to the counter, and each is shootable again the moment it is back in the rack.
//     8 baskets wins 10 tickets, 5 wins 4 (sports-round.mjs, stats.mjs). Was three shots, one in wins.
// The physics is sports-round.mjs, stepped at 240 Hz. The court (boards, rims, nets, the return
// ramp) is hoop_court.py, built from the same hoop-layout.json. Positions here are local to the
// booth root: x across the booth, z from the booth front into it.
import { Asset, Color, Quat, Vec3 } from "playcanvas";
import shellUrl from "./models/hoopin.glb?url";
import courtUrl from "./models/hoopin-court.glb?url";
import ballUrl from "./models/basketball.glb?url";
import { SPORTS, SPORTS_Z, HOOPS as H, STEP, launch, stepBall, greenWindow, hoopAngle, sportsPrize, HOOP_ROUND } from "./sports-round.mjs";
import { ticketsFor } from "./stats.mjs";
import { mountFlipClock } from "./balloon-clock.js";
import { batchStatic } from "./static-batch.js";

const R = H.ball.r, RIM = H.rim, BALLS = H.ball.count;
const FILL = 1.05;                  // seconds for the meter to run from empty to full
const RELOAD = .45;                 // seconds from a release until the next ball can come up
const OVERTIME = 6;                 // after the buzzer, balls already in the air get this long to be called
const AIM_SOFT = .5;                // the side-to-side aim moves at half the cursor's rate, so it can be judged
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const RACK_Y = H.trough.y + R, RACK_Z = H.trough.z;
const rack = (lane, slot) => [lane + .26 - slot * .26, RACK_Y, RACK_Z];   // each ball has its own slot

export function mountHoopin(app, world, group, solid, paint, fetchModel, audio) {   // paint: booth.js finish(); finish() here ends the round
    const {title, x} = SPORTS.hoops;
    const root = group(world, title); root.setLocalPosition(x, 0, SPORTS_Z);
    const assets = [];
    const container = (url, filename) => fetchModel(url).then(blob => new Promise((resolve, reject) => {
        const asset = new Asset(title + " " + filename, "container", {url, filename});
        asset.file = {url: blob, filename}; asset.once("error", reject);
        asset.once("load", () => resolve(asset.resource));
        assets.push(asset); app.assets.add(asset); app.assets.load(asset);
    }));
    // The rims and nets are their own nodes so a make can kick the net and a hard knock can
    // jolt the rim. Their origins sit at the bracket and the ring centre.
    const rims = [], nets = [], balls = [];
    let protoBall = null;
    const loaded = Promise.all([container(shellUrl, "hoopin.glb"), container(courtUrl, "hoopin-court.glb"), container(ballUrl, "basketball.glb")])
        .then(([shell, court, kit]) => {
            const s = shell.instantiateRenderEntity(); root.addChild(s);
            const c = court.instantiateRenderEntity(); root.addChild(c);
            H.hoops.forEach((_, i) => { rims[i] = c.findByName("Hoop rim " + i); nets[i] = c.findByName("Hoop net " + i); });
            // Everything but the rims and nets (which kick and jolt) is merged into a few draws.
            batchStatic(app, "Hoopin static", [s, c], e => rims.includes(e) || nets.includes(e));
            protoBall = kit.instantiateRenderEntity();
            const proto = protoBall.findByName("Basketball") ?? protoBall;
            for (let i = 0; i < BALLS; i++) {
                const e = proto.clone(); e.name = "Basketball " + (i + 1); e.enabled = false;
                root.addChild(e); balls.push(e);
            }
            leave();
        });
    // A warm lamp over each hoop: the orange ball and the acrylic board catch it.
    H.hoops.forEach((h, i) => {
        const lamp = group(root, "Hoop lamp " + i);
        lamp.setLocalPosition(h, RIM.y + 1.15, RIM.z - .9);
        lamp.addComponent("light", {type: "omni", color: new Color(1, .9, .78), range: 4.2, intensity: 1.5, castShadows: false});
    });

    // The round clock: a split-flap M:SS in the middle of the arena scoreboard on the back wall
    // (build.py leaves that space clear). The shell is turned 180° on export, so the board faces -z here.
    const clockGold = paint("Scoreboard clock gold", "#d4a640", .6);
    const clockMount = group(root, "Scoreboard clock mount");
    clockMount.setLocalPosition(0, 4.34, 5.0); clockMount.setLocalEulerAngles(0, 180, 0);
    const clock = mountFlipClock(app, clockMount, group, solid, paint, clockGold, {at: [0, 0, 0], scale: .62, housing: "#18191d", name: "Hoopin' round clock"});
    let lastSecond = -1;

    const spin = new Quat(), turn = new Quat(), axis = new Vec3();
    const cam = {eye: new Vec3(), look: new Vec3(), fov: 50};
    let lane = H.hoops[0], hoop = 0, state = "idle", phase = "ready", score = 0, hits = 0, thrown = 0, feedback = "";
    let aimX = lane, arc = .5, meter = 0, held = 0, charging = false, lastPower = 0, green = null, greenAt = -1, greenFor = "";
    let shots = [], carry = 0, bob = 0, netKick = [0, 0], rimKick = [0, 0], hold = 0;
    let remaining = HOOP_ROUND, reload = 0, overtime = 0, buzzed = false, cur = null;   // cur: the ball in your hands

    function roll(e, dx, dy, dz, nx = 0, ny = 1, nz = 0) {
        const d = Math.hypot(dx, dy, dz);
        if (d < 1e-6) return;
        axis.set(ny * dz - nz * dy, nz * dx - nx * dz, nx * dy - ny * dx).normalize();
        turn.setFromAxisAngle(axis, d / R * 180 / Math.PI);
        spin.copy(turn).mul(e.getLocalRotation()); e.setLocalRotation(spin);
    }
    function backspin(e, s, dt) {
        // A shooter's backspin, about the axis across the flight: about 2 turns a second.
        axis.set(s.uz, 0, -s.ux).normalize();
        turn.setFromAxisAngle(axis, -720 * dt);
        spin.copy(turn).mul(e.getLocalRotation()); e.setLocalRotation(spin);
    }
    const out = b => shots.some(s => s.e === b && !s.racked);
    // The first ball back in the rack, or null while all three are out on the court.
    const freeBall = () => { const i = balls.findIndex(b => !out(b)); return i < 0 ? null : i; };
    function layRack() {
        // Balls back from the court wait in the counter rack; the next one is in your hands.
        balls.forEach((b, i) => {
            if (out(b) || i === cur && state === "playing") return;
            b.enabled = true; b.setLocalPosition(...rack(lane, i));
        });
    }
    function leave() {
        state = "idle"; phase = "ready"; charging = false; meter = 0; shots = []; carry = 0; feedback = "";
        remaining = HOOP_ROUND; reload = 0; overtime = 0; buzzed = false; cur = null;
        clock.show(HOOP_ROUND); lastSecond = -1;
        balls.forEach(b => { b.enabled = false; });
    }
    function holdPoint(k) {
        // From the gather at the chest up to the set point over the brow as the meter fills.
        const a = H.hold, b = H.release, e = k * k * (3 - 2 * k);
        return [lane + lerp(a.x, b.x, e), lerp(a.y, b.y, e), lerp(a.z, b.z, e)];
    }
    function refreshGreen(force) {
        // The green band moves with the aim; the meter shows where the clean shot is from here.
        const key = aimX.toFixed(3) + ":" + arc.toFixed(3), now = performance.now();
        if (key === greenFor || (!force && now - greenAt < 70)) return;
        green = greenWindow(lane, aimX, arc); greenFor = key; greenAt = now;
    }
    function shoot() {
        charging = false;
        refreshGreen(true);
        const power = meter, e = balls[cur];
        const s = launch(lane, aimX, arc, power);
        s.e = e; s.carry = 0; shots.push(s);
        thrown++; lastPower = power; bob = 1; phase = "flight"; reload = RELOAD; cur = null;
        s.timing = !green ? "" : power < green[0] ? "Early" : power > green[1] ? "Late" : "Green";
        feedback = s.timing === "Green" ? "Green release!" : s.timing;
        audio.sfx("throw", {vel: .5 + .5 * power, pitch: 1.05});
        e.setLocalPosition(s.x, s.y, s.z);
    }
    function hitSound(h) {
        if (!h) return;
        const vel = h.vel;
        if (h.type === "rim") audio.sfx("pingRim", {vel: .3 + vel * .7, pitch: .5});
        else if (h.type === "board") audio.sfx("ballWood", {vel: .35 + vel * .65, pitch: .62});
        else if (h.type === "ramp") audio.sfx("ballBounce", {vel: vel * .7, pitch: .8});
        else audio.sfx("ballWood", {vel: vel * .6, pitch: .7});
    }
    function decided(s) {
        if (s.made) {
            hits++; score += 100;
            audio.sfx("scorePop", {pitch: s.call === "Swish!" ? 1.15 : 1});
            if (s.call === "Swish!") audio.sfx("bonusPing");
            netKick[hoop] = 1;
        }
        feedback = s.call + (s.timing && s.timing !== "Green" ? " · " + s.timing.toLowerCase() : "");
    }
    function runShot(s, dt) {
        s.carry += Math.min(dt, .1);
        let strongest = null, wasDecided = s.decided, wasPhase = s.phase;
        while (s.carry >= STEP && s.phase !== "done") {
            s.carry -= STEP;
            const p = [s.x, s.y, s.z], phaseBefore = s.phase;
            stepBall(s);
            if (s.hit && (!strongest || s.hit.speed > strongest.speed)) strongest = s.hit;
            if (s.phase === "return" && phaseBefore === "return") roll(s.e, s.x - p[0], s.y - p[1], s.z - p[2], 0, Math.cos(.176), -Math.sin(.176));
        }
        if (s.phase === "flight") backspin(s.e, s, dt);
        s.e.setLocalPosition(s.x, s.y, s.z);
        hitSound(strongest);
        if (strongest?.type === "rim" && strongest.speed > 1) rimKick[hoop] = Math.min(1, strongest.speed / 5);
        if (!wasDecided && s.decided) decided(s);
        if (wasPhase === "flight" && s.phase === "return") audio.sfx("roll", {vel: .22, dur: 1.6, pitch: .75});
    }
    function camAim() {
        const sway = phase === "flight" ? 0 : (aimX - lane) * .08;
        cam.eye.set(x + lane + sway * .5, H.eye + .03 * Math.sin(bob * Math.PI) * bob, SPORTS_Z + H.stand);
        cam.look.set(x + lane + sway, RIM.y - .62, SPORTS_Z + RIM.z);
    }
    const result = () => { const prize = sportsPrize("hoops", score); return hits + (hits === 1 ? " basket" : " baskets") + (prize ? " · " + prize : " · no prize this round"); };
    function finish() {
        state = "results"; phase = "done"; charging = false;
        const tickets = ticketsFor("hoops", score);
        if (tickets >= 10) { audio.sfx("winBig", {delay: .5}); audio.sfx("ticketPrint", {delay: 1.3}); audio.sfx("plush", {delay: 2}); }
        else if (tickets) { audio.sfx("winSmall", {delay: .5}); audio.sfx("ticketPrint", {delay: 1.2}); }
        else audio.sfx("lose", {delay: .5});
    }
    return {
        id: "hoops", title, x, loaded, stroke: true, noZoom: true, reach: 3.55, counterZ: SPORTS_Z + H.stand,
        // Step up to the hoop nearest the player.
        pick(px) {
            hoop = H.hoops.reduce((best, h, i) => Math.abs(x + h - px) < Math.abs(x + H.hoops[best] - px) ? i : best, 0);
            lane = H.hoops[hoop]; aimX = lane; leave(); green = null; greenFor = "";
            balls.forEach((b, i) => { b.enabled = true; b.setLocalPosition(...rack(lane, i)); });
        },
        get standX() { return x + lane; },
        leave,
        start() {
            leave(); state = "playing"; score = hits = thrown = 0; feedback = ""; phase = "ready"; aimX = lane; lastPower = 0; cur = 0;
            layRack(); audio.sfx("roundStart");
        },
        // The cursor, as a ray from the eye, meets the plane of the rim: its height there sets the
        // arc and its side the direction.
        point(eye, through) {
            if (state !== "playing") return;
            const dz = through.z - eye.z;
            if (dz < 1e-4) return;
            const t = (SPORTS_Z + RIM.z - eye.z) / dz, hx = eye.x + (through.x - eye.x) * t - x, hy = eye.y + (through.y - eye.y) * t;
            aimX = lane + clamp(hx - lane, -1.2, 1.2) * AIM_SOFT;
            arc = clamp((hy - (RIM.y - .75)) / 1.5, 0, 1);
        },
        charge(y, time) {
            if (state !== "playing" || phase !== "ready" || cur === null || remaining <= 0) return;
            charging = true; held = 0; meter = 0; feedback = ""; refreshGreen(true);
        },
        moveStroke() {},
        cancelCharge() { charging = false; held = 0; meter = 0; },
        release() { if (charging) shoot(); },
        tick(dt) {
            bob = Math.max(0, bob - dt * 2.2);
            clock.tick(dt);
            camAim();
            // The net springs after a make and the rim shudders after a hard knock.
            H.hoops.forEach((_, i) => {
                netKick[i] = Math.max(0, netKick[i] - dt * .9);
                const k = netKick[i] > 0 ? Math.exp(-4 * (1 - netKick[i]) / .9) * Math.cos(14 * (1 - netKick[i]) / .9) : 0;
                nets[i]?.setLocalScale(1 - .15 * k, 1 + .3 * k, 1 - .15 * k);
                rimKick[i] = Math.max(0, rimKick[i] - dt * 3);
                rims[i]?.setLocalEulerAngles(-4 * rimKick[i] * Math.cos(30 * rimKick[i]), 0, 0);
            });
            if (state === "idle") return;
            if (state === "playing") {
                remaining = Math.max(0, remaining - dt);
                reload = Math.max(0, reload - dt);
                const second = Math.ceil(remaining);
                clock.show(second);
                if (second !== lastSecond) { if (lastSecond >= 0) audio.sfx("flip", {big: second % 10 === 0 || second === 0}); lastSecond = second; }
                if (remaining <= 0) {
                    if (!buzzed) { buzzed = true; charging = false; meter = 0; audio.sfx("buzzer"); }
                    overtime += dt;
                    // The ball in your hands goes back in the rack at the buzzer.
                    if (cur !== null) { cur = null; phase = "done"; layRack(); }
                }
            }
            if (state === "playing" && phase === "ready") {
                refreshGreen(false);
                const e = balls[cur];
                if (e) {
                    if (charging) {
                        // The meter runs up, then back down if you hang on too long.
                        held += dt;
                        const t = (held / FILL) % 2; meter = t <= 1 ? t : 2 - t;
                    }
                    hold = lerp(hold, charging ? Math.min(1, held / .35) : 0, 1 - Math.exp(-dt * 14));
                    e.enabled = true; e.setLocalPosition(...holdPoint(hold));
                }
            }
            for (const s of shots) if (s.phase !== "done") runShot(s, dt);
            // A ball back at the counter drops into the rack.
            for (const s of shots) if (s.phase === "done" && !s.racked) {
                s.racked = true; s.e.setLocalPosition(...rack(lane, balls.indexOf(s.e)));
            }
            // Called shots that are back in the rack leave the list.
            shots = shots.filter(s => !s.racked);
            if (state === "playing" && phase === "flight" && remaining > 0 && reload <= 0) {
                // The next ball comes up as soon as one is back in the rack; no waiting for the last shot to be called.
                const next = freeBall();
                if (next !== null) { cur = next; phase = "ready"; hold = 0; layRack(); }
            }
            // Balls released before the buzzer count: the round ends once they are all called (or after the overtime).
            if (state === "playing" && remaining <= 0 && (shots.every(s => s.decided) || overtime > OVERTIME)) finish();
        },
        get eye() { return cam.eye; }, get look() { return cam.look; }, get fov() { return 50; },
        get state() { return state; }, get charging() { return charging; },
        get power() { return charging ? meter : lastPower; },
        // The meter's green band, [low, high] of the bar, or null when nothing goes in from this aim.
        get green() { return state === "playing" ? green : null; },
        get powerLabel() {
            if (state === "playing" && remaining <= 0) return "Time!";
            if (phase !== "ready") return reload > 0 ? "Shot away…" : "Waiting for a ball to come back…";
            if (!green) return "No clean look from here · aim higher on the board";
            return charging ? "Let go in the green" : "Aim at the rim · hold LMB · let go in the green";
        },
        get hud() {
            const deg = Math.round(hoopAngle(arc) * 180 / Math.PI);
            return [hits + (hits === 1 ? " basket" : " baskets"), Math.ceil(remaining) + "s", "Arc " + deg + "°", feedback].filter(Boolean).join("   |   ");
        },
        get result() { return result(); },
        get stats() { return {score, stats: {hits, thrown}, extra: {prize: result()}}; },
        destroy() { leave(); clock.destroy(); clockGold.destroy(); root.destroy(); protoBall?.destroy(); for (const a of assets) { app.assets.remove(a); a.unload(); } }
    };
}
