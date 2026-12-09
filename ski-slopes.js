// Ski Slopes: five 13 ft Skee-Ball alleys. Play works like the PC and phone Skee-Ball games:
//   - The next ball waits on the deck at the foot of the lane, and it slides left and right
//     under the cursor.
//   - Hold LMB to grab it, push it up the lane and let go (or push it over the foul line).
//     The speed of the push sets the roll, and its angle steers it.
//   - The camera rides up the lane behind the ball and settles on the target board, then
//     comes back for the next ball. The balls not yet rolled wait in the trough at the front.
// The physics is skee-ball.mjs, stepped at 600 Hz, in real Skee-Ball metres. The cabinets and
// balls are shown at SCALE times that, a carnival-size machine, under one scaled entity, and the
// physics clock runs slower by the square root of the scale so rolls and hops look right at that
// size. Positions here are in those real metres, local to the cabinets' entity (x across the booth,
// z from the booth front into it); the camera and the cursor convert to booth metres.
import { Asset, Color, Quat, Vec3 } from "playcanvas";
import { SkiStroke } from "./ski-stroke.mjs";
import { batchStatic } from "./static-batch.js";
import skiUrl from "./models/ski-slopes.glb?url";
import alleysUrl from "./models/skee-alleys.glb?url";
import ballsUrl from "./models/skee-balls.glb?url";
import { SPORTS, SPORTS_Z, sportsPrize } from "./sports-round.mjs";
import { SKEE, STEP, launchSkee, stepSkee } from "./skee-ball.mjs";

const L = SKEE, R = L.ball.r, LN = L.lane, B = L.board, BALLS = L.ball.count;
const SCALE = L.scale ?? 1, SLOW = Math.sqrt(SCALE);
const TH = B.tilt * Math.PI / 180;
const DECK_Y = LN.y0 + R;            // ball centre height on the deck and the foot of the lane
const REST_Z = LN.start - .16;       // where the next ball waits
const HAND_GAIN = .5;                // held ball travel per unit of cursor travel up the lane
const TROUGH_Z = .13, TROUGH_Y = LN.y0 - .05 + R;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = k => k * k * (3 - 2 * k);
const lerp = (a, b, k) => a + (b - a) * k;

// The camera: leaning over the ball, then riding up behind it to the board, where it settles on the 30 cup
// (the middle of the scoring rings) rather than chasing the ball.
const CUP30 = L.rings.find(r => r.points === 30), TILT = B.tilt * Math.PI / 180;
const CAM = {
    // Close over the deck, so the lane fills the view the way the other booths' targets do.
    idle: {eye: [0, 1.22, -.40], look: [0, .80, 1.75], fov: 48},
    // The board view rides low up the lane and looks in under the cage front, as the PC games do.
    board: {eye: [0, 1.30, 2.2], look: [CUP30.u, B.y0 + CUP30.v * Math.sin(TILT), B.s0 + CUP30.v * Math.cos(TILT)], fov: 38}
};

export function mountSkiSlopes(app, world, group, solid, finish, fetchModel, audio) {
    const {title, x} = SPORTS.ski;
    const root = group(world, title); root.setLocalPosition(x, 0, SPORTS_Z);
    const machines = group(root, "Skee-Ball cabinets"); machines.setLocalScale(SCALE, SCALE, SCALE);
    // The booth shell, the five Skee-Ball cabinets (skee_alleys.py, from skee-layout.json) and the balls.
    const assets = [];
    const container = (url, filename) => fetchModel(url).then(blob => new Promise((resolve, reject) => {
        const asset = new Asset(title + " " + filename, "container", {url, filename});
        asset.file = {url: blob, filename}; asset.once("error", reject);
        asset.once("load", () => resolve(asset.resource));
        assets.push(asset); app.assets.add(asset); app.assets.load(asset);
    }));
    // Real skee balls: a brown burl composite set on the outer alleys and a tan gloss resin set in the middle.
    const sets = {burl: [], tan: []};
    let balls = [], protoBalls = null;
    const loaded = Promise.all([container(skiUrl, "ski-slopes.glb"), container(alleysUrl, "skee-alleys.glb"), container(ballsUrl, "skee-balls.glb")])
        .then(([shell, alleys, kit]) => {
            const shellModel = shell.instantiateRenderEntity(), alleyModel = alleys.instantiateRenderEntity();
            root.addChild(shellModel); machines.addChild(alleyModel);
            protoBalls = kit.instantiateRenderEntity();
            for (const kind of ["burl", "tan"]) {
                const proto = protoBalls.findByName("Skee ball " + kind);
                for (let i = 0; i < BALLS; i++) {
                    const e = proto.clone(); e.name = "Skee ball " + kind + " " + (i + 1); e.enabled = false;
                    machines.addChild(e); sets[kind].push(e);
                }
            }
            balls = sets[setFor(lane)];
            // Shell and alleys never move (the balls are separate clones): merge them into a few draws.
            batchStatic(app, "Ski Slopes static", [shellModel, alleyModel]);
        });
    const setFor = alley => Math.round(Math.abs(alley)) % 2 === 0 ? "tan" : "burl";
    // Lamps in the cabinet hoods over each lane and target: the varnished lane picks up their
    // highlights, so it reads as a polished, glossy alley rather than a matte plank.
    for (const a of L.alleys) for (const [name, y, z, range, intensity] of [["lane", 1.62, 1.9, 2.4, 1.5], ["board", 2.05, 3.0, 1.9, 1.7]]) {
        const lamp = group(machines, "Skee " + name + " lamp " + a);
        lamp.setLocalPosition(a, y, z);
        lamp.addComponent("light", {type: "omni", color: new Color(1, .9, .76), range: range * SCALE, intensity, castShadows: false});
    }
    const stroke = new SkiStroke();
    const spin = new Quat(), turn = new Quat(), axis = new Vec3();
    const cam = {eye: new Vec3(), look: new Vec3(), fov: CAM.idle.fov, set: false};
    let lane = 0, state, phase, shot, carry, rolled, hits, score, feedback, timer, grabbed;
    let hand = {u: 0, z: REST_Z, y: DECK_Y}, aimU = 0, grab0 = null, sinking = null;
    const ball = () => balls[rolled] ?? null;   // the ball in hand or in play

    function layTrough() {
        // The balls not yet rolled sit side by side in the front trough.
        balls.forEach((b, i) => {
            if (i <= rolled) return;
            const slot = i - rolled - 1;
            b.enabled = true;
            b.setLocalPosition(lane + .28 - slot * .08, TROUGH_Y, TROUGH_Z);
        });
    }
    function leave() {
        state = "idle"; phase = "ready"; shot = null; carry = 0; grabbed = false; sinking = null;
        [...sets.burl, ...sets.tan].forEach(b => { b.enabled = false; });
    }
    leave();
    function roll(e, dx, dy, dz, nx = 0, ny = 1, nz = 0) {
        // Roll a ball over the surface with normal n by the displacement d: turn about n × d.
        const d = Math.hypot(dx, dy, dz);
        if (d < 1e-6) return;
        axis.set(ny * dz - nz * dy, nz * dx - nx * dz, nx * dy - ny * dx).normalize();
        turn.setFromAxisAngle(axis, d / R * 180 / Math.PI);
        spin.copy(turn).mul(e.getLocalRotation());
        e.setLocalRotation(spin);
    }
    function place(e, px, py, pz, normal) {
        const p = e.getLocalPosition();
        if (e.enabled) roll(e, px - p.x, py - p.y, pz - p.z, ...(normal ?? [0, 1, 0]));
        e.setLocalPosition(px, py, pz);
    }
    function nextBall() {
        phase = "ready"; shot = null; grabbed = false; sinking = null;
        hand = {u: aimU, z: REST_Z - .12, y: DECK_Y};
        const b = ball();
        if (b) { b.enabled = true; place(b, lane + hand.u, hand.y, hand.z); }
        layTrough();
    }
    function launch(time) {
        const {power, slope} = stroke.release(time);
        grabbed = false;
        if (!power) { feedback = "Push the ball up the lane"; return; }
        shot = launchSkee(lane, hand.u, power, slope);
        phase = "rolling"; carry = 0; feedback = "";
        audio.sfx("roll", {vel: .3 + .7 * power, dur: clamp(2.46 * SLOW / shot.vz, .45, 1.6), pitch: 1.1});
    }
    function scored() {
        if (shot.points) {
            rolled++; hits++; score += shot.points;
            feedback = shot.points === 10 ? "10 · gutter" : "+" + shot.points;
            audio.sfx("scorePop", {pitch: shot.points >= 100 ? 1.25 : shot.points >= 40 ? 1.1 : 1});
            if (shot.points >= 100) audio.sfx("bonusPing");
            // Drop through the cup, or run along the gutter, then out of sight.
            sinking = {x: shot.x, y: shot.y, z: shot.z, t: 0, gutter: shot.points === 10, e: balls[rolled - 1]};
        } else {
            feedback = "Rolled back · roll it again";
            audio.sfx("roll", {vel: .25, dur: .5, pitch: .9});
        }
        phase = "settle"; timer = shot.points ? .9 : .35;
    }
    function hitSound(h) {
        if (!h) return;
        const vel = h.vel;
        if (h.type === "ring" || h.type === "rim") audio.sfx("pingRim", {vel: vel * .8, pitch: .55});
        else if (h.type === "rail") audio.sfx("ballWood", {vel: vel * .6, pitch: 1.4});
        else if (h.type === "hop") audio.sfx("ballWood", {vel: .4 + vel * .6, pitch: 1.2});
        else audio.sfx("ballWood", {vel, pitch: h.type === "cage" ? .8 : 1});
    }
    function camTarget() {
        // How far the ball has got: the camera follows it up the lane to the board.
        let k = 0;
        if (phase === "rolling" && shot) k = smooth(clamp((shot.z - LN.start) / (B.s0 - LN.start - .2), 0, 1));
        if (phase === "settle") k = shot?.points ? 1 : 0;
        if (phase === "rolling" && shot?.phase === "back") k = 0;
        const a = CAM.idle, b = CAM.board, at = (p, q) => p.map((v, i) => lerp(v, q[i], k));
        const eye = at(a.eye, b.eye), look = at(a.look, b.look);
        // Lean a little toward where the ball is across the lane, easing back to centre as the camera
        // reaches the board, so the board view stays centred on the 30 cup.
        const side = (phase === "rolling" && shot ? (shot.x - lane) * .4 : hand.u * .25) * (1 - k);
        const booth = p => [x + (lane + p[0] + side) * SCALE, p[1] * SCALE, SPORTS_Z + p[2] * SCALE];
        return {eye: booth(eye), look: booth(look), fov: lerp(a.fov, b.fov, k)};
    }
    function steer(dt) {
        const t = camTarget(), rate = 1 - Math.exp(-dt * (phase === "rolling" ? 5 : 3.2));
        if (!cam.set) {
            cam.eye.set(x + lane * SCALE, 1.72, SPORTS_Z + L.stand * SCALE); cam.look.set(...t.look); cam.fov = t.fov; cam.set = true;
        }
        cam.eye.lerp(cam.eye, new Vec3(...t.eye), rate);
        cam.look.lerp(cam.look, new Vec3(...t.look), rate);
        cam.fov = lerp(cam.fov, t.fov, rate);
    }
    const result = () => sportsPrize("ski", score) || "No prize this round";
    return {
        id: "ski", title, x, loaded, stroke: true, noZoom: true, reach: 3.55, counterZ: SPORTS_Z + L.stand * SCALE,
        // Step up to the alley nearest the player.
        pick(px) {
            lane = L.alleys.reduce((a, b) => Math.abs(x + a * SCALE - px) < Math.abs(x + b * SCALE - px) ? a : b);
            leave(); balls = sets[setFor(lane)]; cam.set = false;
        },
        get standX() { return x + lane * SCALE; },
        leave,
        start() {
            leave(); state = "playing"; score = hits = rolled = 0; feedback = ""; aimU = 0;
            nextBall(); audio.sfx("roundStart");
        },
        // The cursor, as a ray from the eye: where it meets the deck is where the ball goes.
        point(eye, through) {
            if (state !== "playing" || phase !== "ready") return;
            const dy = through.y - eye.y;
            if (dy > -1e-4) return;
            const t = (DECK_Y * SCALE - eye.y) / dy;
            const hx = (eye.x + (through.x - eye.x) * t - x) / SCALE - lane, hz = (eye.z + (through.z - eye.z) * t - SPORTS_Z) / SCALE;
            const lim = LN.half - R;
            if (!grabbed) { aimU = clamp(hx, -lim, lim); return; }
            grab0 ??= {hx, hz, u: hand.u, z: hand.z};
            aimU = clamp(grab0.u + hx - grab0.hx, -lim, lim);
            // The held ball moves at HAND_GAIN of the cursor's travel up the lane, so the push to the
            // foul line is about a quarter of the screen: long enough to read its speed well.
            const z = grab0.z + (hz - grab0.hz) * HAND_GAIN;
            hand.z = clamp(z, REST_Z - .06, LN.start);
            // Over the foul line: the ball is away.
            if (z >= LN.start + .015) launch(performance.now());
        },
        charge(y, time, cx) {
            if (state !== "playing" || phase !== "ready") return;
            grabbed = true; grab0 = null; stroke.begin(y, time, cx); feedback = "";
        },
        moveStroke(y, time, cx) { if (grabbed) stroke.move(y, time, cx); },
        cancelCharge() { grabbed = false; },
        release(origin, aim, ads, time = performance.now()) {
            if (!grabbed) return;
            launch(time);
        },
        tick(dt) {
            steer(dt);
            if (state === "idle") return;
            const b = ball();
            if (phase === "ready" && b) {
                // The ball slides under the cursor; once let go it rolls back to its rest spot.
                const k = 1 - Math.exp(-dt * (grabbed ? 30 : 12));
                hand.u = lerp(hand.u, aimU, k);
                if (!grabbed) hand.z = lerp(hand.z, REST_Z, 1 - Math.exp(-dt * 8));
                place(b, lane + hand.u, hand.y, hand.z);
            }
            if (sinking) {
                const s = sinking; s.t += dt / SLOW;
                if (s.gutter) place(s.e, s.x + Math.sign(s.x - lane || 1) * s.t * .6, s.y - s.t * .08, s.z, [0, Math.cos(TH), -Math.sin(TH)]);
                else s.e.setLocalPosition(s.x, s.y - s.t * .5 * Math.cos(TH), s.z + s.t * .5 * Math.sin(TH));
                if (s.t > .4) { s.e.enabled = false; sinking = null; }
            }
            if (phase === "rolling" && shot) {
                carry += Math.min(dt, .1) / SLOW;
                let strongest = null;
                while (carry >= STEP && phase === "rolling") {
                    carry -= STEP;
                    const done = stepSkee(shot);
                    if (shot.hit && (!strongest || shot.hit.speed > strongest.speed)) strongest = shot.hit;
                    if (done) scored();
                }
                hitSound(strongest);
                const free = shot.phase === "free" || shot.phase === "done";
                place(b, shot.x, shot.y, shot.z, free ? [0, Math.cos(TH), -Math.sin(TH)] : undefined);
                if (phase === "settle" && !shot.points) { hand = {u: shot.x - lane, z: LN.start, y: DECK_Y}; }
            }
            if (phase === "settle") {
                timer -= dt;
                if (timer <= 0) {
                    if (!shot.points) { phase = "ready"; shot = null; aimU = hand.u; }
                    else if (rolled >= BALLS) { state = "results"; phase = "done"; audio.sfx(sportsPrize("ski", score) ? "winSmall" : "lose"); }
                    else nextBall();
                }
            }
        },
        get eye() { return cam.eye; }, get look() { return cam.look; }, get fov() { return cam.fov; },
        get state() { return state; }, get charging() { return grabbed; },
        set pushGain(g) { stroke.gain = g; },
        get power() { return grabbed ? stroke.power(performance.now()) : shot ? shot.power : 0; },
        get powerLabel() {
            if (phase !== "ready") return "Rolling…";
            return grabbed ? "Push it up the lane · let go to roll" : "Line up · hold LMB · push the ball up the lane";
        },
        get hud() { return [score + " pts", (BALLS - rolled) + " balls left", feedback].filter(Boolean).join("   |   "); },
        get result() { return result(); },
        get stats() { return {score, stats: {hits, thrown: rolled}, extra: {prize: result()}}; },
        destroy() { leave(); root.destroy(); protoBalls?.destroy(); for (const a of assets) { app.assets.remove(a); a.unload(); } }
    };
}
