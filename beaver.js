// Beat-A-Beaver: whack-a-mole at the Timber Creek Logging Camp.
//   - Nine stumps in a 3x3 grid on a painted pond deck. Beavers pop up at truly random stumps for
//     random lengths of time; the round gets busier as the minute runs down (one beaver at a time
//     at first, up to three at once near the end).
//   - The cursor is the aim. The rubber mallet hangs cocked just above it; click (or tap) and it swings
//     straight down. Bonk a beaver on the noggin before it ducks back in.
//   - Score is beavers bonked in 60 seconds, 10 points each: 45 win a plush log and 4 tickets,
//     more than 60 win a plush beaver and 10 tickets (stats.mjs).
// The booth is Assets/Booth/Beat-A-Beaver/build.py. Its rig: "Lift 00".."Lift 08" (empties at each
// hole centre, deck height; the beaver under each is up at rest and hidden 0.62 lower) and
// "Player mallet" (empty at the grip; handle along -Z, striking face 0.17 below the grip and 0.9
// along the handle). Everything here works in booth-local coordinates: x across the booth, y up,
// z toward the player, front edge of the table at z 0.
import { Asset, Color, Entity, Quat, StandardMaterial, Vec3 } from "playcanvas";
import url from "./models/beaver.glb?url";
import { ticketsFor } from "./stats.mjs";
import { batchStatic } from "./static-batch.js";

const ROUND = 60000;
const DECK_Y = 1.0, STUMP_TOP = 1.075, HIDE = .62;
const RISE = 120, SINK = 150;
const BONK_SQUASH = 40, BONK_HOLD = 110, BONK_SINK = 130;   // flattened fast, held flat under the mallet, then driven down
const SQUASH = .55, SPREAD = .38;        // how flat (and how wide) a bonked beaver goes
const HAT_TOP = {toque:.42, hardhat:.45, none:.36};
const HATS = ["toque", "none", "hardhat", "none", "toque", "hardhat", "none", "none", "toque"];   // as build.py
const HIT_R = .42;                       // how far from a stump's centre the aim can pass, anywhere down the beaver's body, and still bonk it (holes are .75-.8 apart: the nearest wins)
const GRIP_OUT = .9, GRIP_UP = .17;      // striking face, as seen from the grip with the mallet level
const RAISED = 25, DOWN = 55, HOLD = 45, HIT_HOLD = 110, RECOVER = 150, READY = 190;   // degrees and milliseconds
const SHAKE_HIT = .045, SHAKE_MISS = .014, SHAKE_MS = 220;   // camera jolt, metres
const HOVER_UP = .42;                    // the cocked face hangs this far over the aim, clear of every hat
const HAND = {x:.55, z:.95};             // the player's swinging hand: the handle points back toward it
const IDLE_POSE = [[4, 1], [0, .55], [8, .8]];   // beavers left peeking while nobody is playing
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = k => k * k * (3 - 2 * k);

export function mountBeaver(app, world, group, fetchModel, audio) {
    const title = "Beat-A-Beaver", x = -40.7, z = 17.7;
    const root = group(world, title);
    root.setPosition(x, 0, z);
    root.setEulerAngles(0, 180, 0);
    const asset = new Asset(title, "container", {url, filename:"beaver.glb"});
    const holes = [];
    let mallet = null, malletRest = null, malletRestRot = null;
    let state = "idle", hits = 0, swings = 0, begun = 0, end = 0, nextSpawn = 0, lastSecond = -1, rested = true;
    // The aim ray, in booth-local coordinates, from the last point() call.
    const rayO = new Vec3(), rayD = new Vec3(0, -1, 0);
    let haveRay = false;
    // Mallet: the hover target (face centre), its smoothed copy, and the current swing.
    const aimAt = new Vec3(0, 1.38, -1.45), hover = aimAt.clone();
    let swing = null;
    const qYaw = new Quat(), qPitch = new Quat(), qOut = new Quat();
    // Camera: the counter view the booth hands the game, and the untouched copies the jolt works from.
    const eye = new Vec3(x, 2.55, z - 1.15), look = new Vec3(x, 1.65, z + 2.2);
    const eyeBase = eye.clone(), lookBase = look.clone();
    let shakeT0 = -Infinity, shakeAmp = 0;
    function shake(now, amp) { shakeT0 = now; shakeAmp = amp; }
    function stepShake(now) {
        const k = (now - shakeT0) / SHAKE_MS;
        if (k >= 1 || k < 0) { eye.copy(eyeBase); look.copy(lookBase); return; }
        const a = shakeAmp * (1 - k) * (1 - k);
        // A hard downward jolt on impact, rattling out sideways as it fades.
        const jx = (Math.random() * 2 - 1) * a, jy = (Math.random() * 2 - 1) * a - a * 1.4 * (1 - k);
        eye.set(eyeBase.x + jx * .6, eyeBase.y + jy * .6, eyeBase.z);
        look.set(lookBase.x + jx * 1.6, lookBase.y + jy * 1.6, lookBase.z);
    }
    // Debris: wood chips knocked off the stump and cartoon stars off the beaver's head.
    const chipMat = new StandardMaterial();
    chipMat.diffuse = new Color(.62, .42, .22); chipMat.gloss = .2; chipMat.update();
    const starMat = new StandardMaterial();
    starMat.useLighting = false; starMat.diffuse.set(0, 0, 0);
    starMat.emissive = new Color(1, .86, .3); starMat.emissiveIntensity = 2.2; starMat.update();
    const debris = [];
    for (let i = 0; i < 20; i++) {
        const star = i >= 14, e = new Entity((star ? "Bonk star " : "Bonk chip ") + i);
        e.addComponent("render", {type:"box", material:star ? starMat : chipMat, castShadows:false});
        e.enabled = false;
        root.addChild(e);
        debris.push({e, star, size:star ? new Vec3(.05, .05, .05) : new Vec3(.06, .018, .035),
            pos:new Vec3(), vel:new Vec3(), rot:new Vec3(), spin:new Vec3(), life:0, max:1});
    }
    function burst(at, hit) {
        for (const d of debris) {
            if (d.star && !hit) continue;
            const a = Math.random() * Math.PI * 2, out = (d.star ? .9 : 1.2) + Math.random() * 1.2;
            d.pos.copy(at);
            d.vel.set(Math.cos(a) * out, (d.star ? 1.2 : 1.5) + Math.random() * 1.5, Math.sin(a) * out);
            if (!hit) d.vel.mulScalar(.55);
            d.rot.set(Math.random() * 360, Math.random() * 360, Math.random() * 360);
            d.spin.set(Math.random() * 1400 - 700, Math.random() * 1400 - 700, Math.random() * 1400 - 700);
            d.life = d.max = .45 + Math.random() * .25;
            d.e.enabled = true;
        }
    }
    function stepDebris(dt) {
        for (const d of debris) {
            if (!d.e.enabled) continue;
            d.life -= dt;
            if (d.life <= 0) { d.e.enabled = false; continue; }
            d.vel.y -= 9.8 * dt;
            d.pos.add(new Vec3().copy(d.vel).mulScalar(dt));
            if (d.pos.y < DECK_Y + .01 && d.vel.y < 0) { d.pos.y = DECK_Y + .01; d.vel.set(d.vel.x * .4, -d.vel.y * .3, d.vel.z * .4); }
            d.rot.add(new Vec3().copy(d.spin).mulScalar(dt));
            const k = Math.min(1, d.life / (d.max * .35));
            d.e.setLocalPosition(d.pos);
            d.e.setLocalEulerAngles(d.rot.x, d.rot.y, d.rot.z);
            d.e.setLocalScale(d.size.x * k, d.size.y * k, d.size.z * k);
        }
    }

    const loaded = fetchModel(url).then(blob => new Promise((resolve, reject) => {
        asset.file = {url:blob, filename:"beaver.glb"};
        asset.once("error", reject);
        asset.once("load", () => {
            const model = asset.resource.instantiateRenderEntity();
            root.addChild(model);
            for (let i = 0; ; i++) {
                const lift = model.findByName("Lift " + String(i).padStart(2, "0"));
                if (!lift) break;
                const rest = lift.getLocalPosition().clone();
                holes.push({i, lift, rest, hat:HATS[i] ?? "none", phase:"down", h:0, t0:0, until:0, from:0, left:-Infinity});
            }
            mallet = model.findByName("Player mallet");
            malletRest = mallet.getLocalPosition().clone();
            malletRestRot = mallet.getLocalRotation().clone();
            // The cabinet never moves; the pop-up lifts and the mallet do, so they stay single.
            batchStatic(app, "Beaver static", [model], e => e === mallet || holes.some(h => h.lift === e));
            idlePose();
            resolve();
        });
        app.assets.add(asset);
        app.assets.load(asset);
    }));

    // ---------------------------------------------------------------- beavers
    function place(hole) {
        const {lift, rest, h} = hole;
        lift.enabled = h > .001;
        const bonked = hole.phase === "bonked" ? hole.squash : 0;
        lift.setLocalPosition(rest.x, rest.y - HIDE * (1 - h), rest.z);
        lift.setLocalScale(1 + SPREAD * bonked, 1 - SQUASH * bonked, 1 + SPREAD * bonked);
    }
    function setDown(hole) { hole.phase = "down"; hole.h = 0; hole.squash = 0; place(hole); }
    function idlePose() {
        for (const hole of holes) setDown(hole);
        for (const [i, h] of IDLE_POSE) if (holes[i]) { holes[i].phase = "idle"; holes[i].h = h; place(holes[i]); }
        restMallet();
    }
    function headTop(hole) {
        const squash = hole.phase === "bonked" ? hole.squash : 0;
        return hole.rest.y + HAT_TOP[hole.hat] * (1 - SQUASH * squash) - HIDE * (1 - hole.h);
    }
    function popUp(hole, now, progress) {
        // Short looks are common and long ones rarer, and every look shortens as the minute runs down.
        const dwell = (450 + Math.pow(Math.random(), 1.6) * 1150) * (1 - .4 * progress);
        Object.assign(hole, {phase:"rising", t0:now, until:now + RISE + dwell, squash:0});
        audio?.sfx("beaverPop", {vel:.5 + Math.random() * .3, pitch:.9 + Math.random() * .25});
    }
    function duck(hole, now) {
        Object.assign(hole, {phase:"sinking", t0:now, from:hole.h});
        audio?.sfx("beaverDuck", {vel:.4, pitch:.9 + Math.random() * .2});
    }
    function stepHole(hole, now) {
        switch (hole.phase) {
        case "rising":
            hole.h = smooth(Math.min(1, (now - hole.t0) / RISE));
            if (now >= hole.until) duck(hole, now);
            break;
        case "sinking": {
            const k = Math.min(1, (now - hole.t0) / SINK);
            hole.h = hole.from * (1 - k * k);
            if (k >= 1) { setDown(hole); hole.left = now; }
            break;
        }
        case "bonked": {
            // Pancaked by the mallet in a blink, held flat under it, then driven down into the stump.
            const t = now - hole.t0, flat = BONK_SQUASH + BONK_HOLD, k = clamp((t - flat) / BONK_SINK, 0, 1);
            hole.squash = t < BONK_SQUASH ? 1 - (1 - t / BONK_SQUASH) ** 3 : 1 - .6 * k;
            hole.h = hole.from * (1 - k * k);
            if (t >= flat + BONK_SINK) { setDown(hole); hole.left = now; }
            break;
        }
        default: return;
        }
        place(hole);
    }
    function spawn(now) {
        const progress = clamp((now - begun) / ROUND, 0, 1);
        const busy = holes.filter(h => h.phase === "rising").length;
        const most = progress < .25 ? 1 : progress < .6 ? 2 : 3;
        if (busy < most) {
            // Any stump that is empty and was not left in the last quarter second, picked at random.
            const free = holes.filter(h => h.phase === "down" && now - h.left > 250);
            if (free.length) popUp(free[Math.floor(Math.random() * free.length)], now, progress);
        }
        nextSpawn = now + (250 + Math.random() * 850) * (1 - .35 * progress);
    }

    // ---------------------------------------------------------------- aim and the mallet
    function toLocalRay(origin, through) {
        // The booth root sits at (x, 0, z) turned 180 degrees: local x = x - world x, local z = z - world z.
        rayO.set(x - origin.x, origin.y, z - origin.z);
        rayD.set(origin.x - through.x, through.y - origin.y, origin.z - through.z);
        haveRay = rayD.y < -1e-4;
    }
    function onPlane(y, out = new Vec3()) {
        if (!haveRay) return null;
        const t = (y - rayO.y) / rayD.y;
        return t > 0 ? out.set(rayO.x + rayD.x * t, y, rayO.z + rayD.z * t) : null;
    }
    // The beaver under the aim, if any is up far enough to bonk. The camera looks down at a slant, so the
    // ray is tested all the way down the beaver's visible body (stump top to hat), not just at its head:
    // clicking its face, its belly or its hat all count. A beaver already ducking can still be caught.
    function target() {
        let best = null, bestD = HIT_R;
        const p = new Vec3();
        for (const hole of holes) {
            if (!(hole.phase === "rising" && hole.h >= .3) && !(hole.phase === "sinking" && hole.h >= .45)) continue;
            const top = headTop(hole) + .03;
            for (let y = STUMP_TOP; y <= top + 1e-6; y += .04) {
                if (!onPlane(y, p)) continue;
                const d = Math.hypot(p.x - hole.rest.x, p.z - hole.rest.z);
                if (d < bestD) { best = hole; bestD = d; }
            }
        }
        return best;
    }
    function clampAim(p) {
        p.x = clamp(p.x, -1.28, 1.28); p.z = clamp(p.z, -2.5, -.4);
        return p;
    }
    // Pose the mallet: striking face centred over face (lift higher), head cocked up by angle degrees,
    // handle back toward the hand. The face stays over the aim whatever the angle, so the blow comes
    // straight down onto what the cursor is on.
    const toGrip = new Vec3(0, GRIP_UP, GRIP_OUT), gripAt = new Vec3();
    function pose(face, angle, lift = 0) {
        const yaw = Math.atan2(HAND.x - face.x, HAND.z - face.z);
        qYaw.setFromAxisAngle(Vec3.UP, yaw * 180 / Math.PI);
        qPitch.setFromAxisAngle(Vec3.RIGHT, angle);
        qOut.mul2(qYaw, qPitch);
        qOut.transformVector(toGrip, gripAt);
        mallet.setLocalPosition(face.x + gripAt.x, face.y + lift + gripAt.y, face.z + gripAt.z);
        mallet.setLocalRotation(qOut);
    }
    function restMallet() {
        if (!mallet) return;
        swing = null;
        mallet.setLocalPosition(malletRest);
        mallet.setLocalRotation(malletRestRot);
    }
    function strike(now) {
        swings++;
        const hole = target();
        let face;
        if (hole) {
            // Freeze the beaver where the mallet will land on it.
            hole.phase = "struck"; hole.from = hole.h; hole.t0 = now;
            face = new Vec3(hole.rest.x, headTop(hole), hole.rest.z);
        } else {
            face = clampAim(onPlane(DECK_Y) ?? hover.clone());
            // A miss on a stump lands on its rim, not the deck below it.
            const near = holes.some(h => Math.hypot(face.x - h.rest.x, face.z - h.rest.z) < .32);
            face.y = near ? STUMP_TOP : DECK_Y;
        }
        swing = {t0:now, from:hover.clone(), face, hole, landed:false};
        audio?.sfx("malletSwing", {vel:.6});
    }
    function land(now) {
        const {hole} = swing;
        swing.landed = true;
        if (hole && hole.phase === "struck") {
            hits++;
            Object.assign(hole, {phase:"bonked", t0:now, squash:0});
            audio?.sfx("malletBonk", {vel:.9 + Math.random() * .2, pitch:.9 + Math.random() * .16});
            shake(now, SHAKE_HIT);
            burst(swing.face, true);
            if (hits === 45 || hits === 61) audio?.sfx("scorePop", {pitch:hits === 61 ? 1.25 : 1, delay:.12});
        } else {
            audio?.sfx("malletMiss", {vel:.7});
            shake(now, SHAKE_MISS);
            burst(swing.face, false);
        }
    }
    function stepMallet(now, dt) {
        if (!mallet) return;
        if (state !== "playing") {
            // A swing already on its way down at the buzzer still lands and counts; then the mallet is laid down.
            if (swing && now - swing.t0 < DOWN) return;
            if (swing && !swing.landed) land(now);
            if (state === "results" && !rested) { rested = true; restMallet(); }
            return;
        }
        const aimed = haveRay && onPlane(1.38);
        if (aimed) aimAt.copy(clampAim(aimed));
        const follow = 1 - Math.exp(-dt * 22);
        hover.lerp(hover, aimAt, follow);
        if (!swing) { pose(hover, RAISED, HOVER_UP); return; }
        const t = now - swing.t0;
        if (t < DOWN) {
            // Accelerate into the blow: quadratic ease-in on the angle, the grip drops onto the target.
            const k = t / DOWN, e = k * k;
            const at = new Vec3().lerp(swing.from, swing.face, smooth(Math.min(1, k * 1.6)));
            pose(at, RAISED * (1 - e), HOVER_UP * (1 - e));
        } else {
            if (!swing.landed) land(now);
            const {hole} = swing, hit = hole && hole.phase === "bonked", hold = swing.hole ? HIT_HOLD : HOLD;
            // On a hit the mallet stays planted on the beaver, driving down as it flattens.
            if (hit && t < DOWN + hold) swing.face.y = headTop(hole);
            const k = clamp((t - DOWN - hold) / RECOVER, 0, 1), e = smooth(k);
            const at = new Vec3().lerp(swing.face, hover, e);
            // Follow-through: the head rolls a few degrees past level on impact before it comes back up.
            const punch = swing.hole ? -7 * Math.max(0, 1 - (t - DOWN) / hold) : 0;
            pose(at, RAISED * e + punch * (1 - e), HOVER_UP * e);
            if (k >= 1) swing = null;
        }
    }

    // ---------------------------------------------------------------- round
    const prize = () => hits > 60 ? "Plush beaver" : hits >= 45 ? "Plush log" : "";
    function result() {
        const tickets = ticketsFor("beaver", hits * 10), p = prize();
        return hits + (hits === 1 ? " beaver bonked" : " beavers bonked") + " · " + tickets + " tickets" + (p ? " · " + p : "");
    }
    function finish(now) {
        state = "results";
        // A blow already falling on a beaver at the buzzer counts before the prize is worked out.
        if (swing && !swing.landed && swing.hole) land(now);
        for (const hole of holes) if (hole.phase === "rising") duck(hole, now);
        const tickets = ticketsFor("beaver", hits * 10);
        audio?.sfx("buzzer");
        if (tickets >= 10) { audio?.sfx("winBig", {delay:.6}); audio?.sfx("ticketPrint", {delay:1.4}); audio?.sfx("plush", {delay:2.1}); }
        else if (tickets) { audio?.sfx("winSmall", {delay:.6}); audio?.sfx("ticketPrint", {delay:1.3}); audio?.sfx("plush", {delay:2}); }
        else audio?.sfx("lose", {delay:.6});
    }

    return {
        id:"beaver", title, x, standX:x, loaded, reach:3.55, counterZ:z - 1.1, noZoom:true, fov:64,
        // Stood at the counter, a little above the table, looking down over all nine stumps to the lake painting.
        eye, look,
        start() {
            const now = performance.now();
            state = "playing"; hits = swings = 0; rested = false; lastSecond = -1;
            for (const hole of holes) { setDown(hole); hole.left = -Infinity; }
            begun = now; end = now + ROUND; nextSpawn = now + 700;
            swing = null; hover.copy(aimAt);
            audio?.sfx("roundStart");
        },
        tick(dt = 1 / 60) {
            if (!holes.length) return;
            const now = performance.now();
            if (state === "playing") {
                if (now >= end) finish(now);
                else {
                    if (now >= nextSpawn) spawn(now);
                    const second = Math.ceil((end - now) / 1000);
                    if (second !== lastSecond) { if (second <= 5 && lastSecond > 0) audio?.sfx("tick"); lastSecond = second; }
                }
            }
            for (const hole of holes) stepHole(hole, now);
            stepMallet(now, Math.min(dt, .1));
            stepDebris(Math.min(dt, .05));
            stepShake(now);
        },
        point(origin, through) { if (state === "playing") toLocalRay(origin, through); },
        // The mallet swings the moment the button goes down: a whack should never wait for a release.
        charge() {
            if (state !== "playing" || !haveRay) return;
            const now = performance.now();
            if (swing && now - swing.t0 < READY) return;
            strike(now);
        },
        cancelCharge() {},
        release() {},
        leave() { state = "idle"; haveRay = false; shakeT0 = -Infinity; eye.copy(eyeBase); look.copy(lookBase); if (holes.length) idlePose(); },
        get state() { return state; },
        get hud() {
            const left = state === "playing" ? Math.ceil(Math.max(0, end - performance.now()) / 1000) : 0;
            return hits + (hits === 1 ? " beaver" : " beavers") + "   |   " + left + "s   |   Aim and click to bonk";
        },
        get result() { return result(); },
        get stats() { return {score:hits * 10, stats:{hits, thrown:swings}, extra:{prize:prize() || "None"}}; },
        destroy() { root.destroy(); app.assets.remove(asset); asset.unload(); }
    };
}
