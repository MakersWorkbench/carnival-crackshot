// Frog Bog: the hammer-launched frog toss at Lily Pad Swamp, first booth on the left down Stadium Walk.
//   - Three lanes, each a cypress-stump launcher in front of a stone wading pool with five scoring lily pads.
//     The player takes the lane they walked up to.
//   - The cursor aims: wherever it points on the water, the launcher turns to face (up to 40 degrees either
//     way) and a lime target ring marks the spot.
//   - Hold the mouse button and the mallet rises while the power bar races up and down (one full sweep in
//     about a second). Let go and the mallet comes down on the red strike pad, the see-saw lever flings the
//     rubber frog from its cup, and it flies for the target ring. Let go inside the green window and it lands
//     on the ring; too soft and it falls short, too hard and it sails long.
//   - Each pool's pads ride a slow wheel round the pool (the lanes turn alternate ways), so the player leads the
//     pad they want: the frog comes down where the ring was, on whatever pad has arrived there by then.
//   - Ten frogs. A frog on a pad stays there (and rides round with it): dead centre 50, the inner ring 25, the rim 10, the water 0.
//   - The pad rules are frogbog-rules.mjs. A frog that comes down on another knocks it into the bog (its
//     points go with it); one that lands close beside another shoves it outward. Frogs pull a pad toward
//     themselves by how far out they sit, so it leans toward its heavy side; balanced frogs hold, lopsided ones
//     tip it, and each extra frog leaves less room. Big pads float 4 frogs, small ones 3. A tipped pad slides
//     every frog on it into the bog and their points go with them.
//   - Every frog that lands on a pad speeds its pool's wheel up a little (eased in, never a jump), so the
//     later frogs are harder to place.
//   - 100 points win a frog plush and 4 tickets, 200 a snake plush and 10, 300 the giant fly and 10 (stats.mjs).
// The booth is Assets/Booth/Frog Bog/build.py, whose rig this file follows: "Launcher yaw 0..2" (turn about
// Y), "Launcher lever 0..2" (its child; + about X drops the strike pad), "Pad i-j" (each scoring pad), "Frog
// proto" (the launch frog, cloned here) and "Player mallet" (Beat-A-Beaver's mallet, empty at the grip).
// Booth-local coordinates throughout: the root is not rotated, x across, y up, z toward the player.
import { Asset, BLEND_ADDITIVE, BLEND_NORMAL, Color, Entity, Quat, StandardMaterial, Texture, Vec3 } from "playcanvas";
import url from "./models/frogbog.glb?url";
import { STADIUM, FROG_X } from "./football-pass.mjs";
import { ticketsFor } from "./stats.mjs";
import { LEAN, MAX_SPEED, SPEEDUP, bumps, capacity, pointsAt, pull, tips } from "./frogbog-rules.mjs";
import { batchStatic } from "./static-batch.js";

// Layout, as build.py.
const LANES = [-3.1, 0, 3.1];
const YAW_Y = .74, LAUNCH_Z = 3.0;
const POOL_Z = -2.25, POOL_R = 1.3, WATER_Y = .55;   // pool centres 5.25 m from the launchers (playtest, 2026-12-11)
const PADS = [[0, .82, .345], [-.66, .2, .31], [.68, .05, .29], [-.2, -.62, .275], [.55, -.8, .23]];   // dx, dz, radius
const DECOR_PADS = 3;                    // unscored "Decor pad i-k" leaves on the same wheel
const SPIN = [.26, -.22, .3];            // radians a second each lane's pads turn round their pool (one lap in ~25 s)
const PAD_TOP = .015;                    // frog feet above the pad empty
const CUP = new Vec3(0, .04, -.5);       // frog seat in the lever's cup, lever-local
const STRIKE = new Vec3(0, .073, .42);   // top of the red strike pad, lever-local
const LEVER_REST = -10.4, LEVER_STRUCK = 18.5;   // degrees: cup on its bumper / pad on its spring
// Game.
const FROGS = 10;
const MAX_YAW = 40 * Math.PI / 180;
const PERIOD = 1.0;                      // seconds for the power bar to fill and drain once
const GREEN_W = .15;                     // width of the green window
const MISS_GAIN = 3.4;                   // metres of overshoot (or shortfall) per unit of power outside the green
// Mallet (Beat-A-Beaver's numbers).
const GRIP_OUT = .9, GRIP_UP = .17;
const RAISED = 22, WIND = 38, DOWN = 70, HIT_HOLD = 90, RECOVER = 220;   // degrees and milliseconds
const HOVER_UP = .22;
const SHAKE_MS = 200, SHAKE_HIT = .018;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = k => k * k * (3 - 2 * k);
const DEG = 180 / Math.PI;

function ringTexture(app) {
    // The aim marker and the splash ripples: a soft ring with a dot in the middle, white on clear.
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d");
    g.strokeStyle = "#fff"; g.lineWidth = 9; g.shadowColor = "#fff"; g.shadowBlur = 8;
    g.beginPath(); g.arc(64, 64, 50, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.arc(64, 64, 26, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(64, 64, 6, 0, Math.PI * 2); g.fill();
    const tex = new Texture(app.graphicsDevice, {name:"Frog Bog ring", srgb:true});
    tex.setSource(c);
    return tex;
}
function rippleTexture(app) {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d");
    g.strokeStyle = "#fff"; g.shadowColor = "#fff"; g.shadowBlur = 6;
    g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3; g.globalAlpha = .6; g.beginPath(); g.arc(64, 64, 40, 0, Math.PI * 2); g.stroke();
    const tex = new Texture(app.graphicsDevice, {name:"Frog Bog ripple", srgb:true});
    tex.setSource(c);
    return tex;
}

export function mountFrogBog(app, world, group, fetchModel, audio) {
    const title = "Frog Bog", x = FROG_X, z = STADIUM.z;
    const root = group(world, title);
    root.setPosition(x, 0, z);
    const asset = new Asset(title, "container", {url, filename:"frogbog.glb"});
    const owned = [];   // materials and textures made here, freed on destroy
    const launchers = [], pools = [], frogs = [], decor = [];
    let proto = null, mallet = null;
    let lane = 1, state = "idle", score = 0, thrown = 0, bulls = 0, tipped = 0, feedback = "";
    let phase = "ready";                  // ready | charging | swing | flight | settle | done
    let power = 0, chargeAge = 0, green = [.6, .75], swing = null, readyAt = 0, cupFrog = null;
    const eye = new Vec3(), look = new Vec3(), eyeBase = new Vec3(), lookBase = new Vec3();
    let shakeT0 = -Infinity;
    // Aim: the cursor ray in booth-local coordinates, the point on the water it lands on, the launcher yaw.
    const rayO = new Vec3(), rayD = new Vec3(0, -1, 0);
    let haveRay = false;
    const aimAt = new Vec3(0, WATER_Y, POOL_Z), aimSmooth = aimAt.clone();
    const tmp = new Vec3(), tmp2 = new Vec3(), tmp3 = new Vec3(), q1 = new Quat(), q2 = new Quat(), q3 = new Quat();

    // ---------------------------------------------------------------- effects: aim ring, ripples, droplets
    const ringTex = ringTexture(app), rippleTex = rippleTexture(app);
    owned.push(ringTex, rippleTex);
    function glowMat(tex, color, opacity) {
        const m = new StandardMaterial();
        m.useLighting = false; m.diffuse.set(0, 0, 0);
        m.emissive = color; m.emissiveMap = tex; m.opacityMap = tex; m.opacity = opacity;
        m.blendType = BLEND_ADDITIVE; m.depthWrite = false; m.cull = 0;
        m.update(); owned.push(m); return m;
    }
    const aimRing = new Entity("Frog Bog aim ring");
    aimRing.addComponent("render", {type:"plane", material:glowMat(ringTex, new Color(.55, 1, .35), .85), castShadows:false, receiveShadows:false});
    aimRing.enabled = false;
    root.addChild(aimRing);
    const ripples = Array.from({length:8}, (_, i) => {
        const m = glowMat(rippleTex, new Color(.75, .9, .85), 0);
        const e = new Entity("Frog Bog ripple " + i);
        e.addComponent("render", {type:"plane", material:m, castShadows:false, receiveShadows:false});
        e.enabled = false; root.addChild(e);
        return {e, m, t:0, max:1, size:1};
    });
    function ripple(px, py, pz, size = 1, delay = 0) {
        const r = ripples.find(r => !r.e.enabled) ?? ripples[0];
        r.t = -delay; r.max = .8 + .2 * size; r.size = size;
        r.e.setLocalPosition(px, py + .004, pz);
        r.e.setLocalScale(.01, 1, .01);
        r.m.opacity = 0; r.m.update();
        r.e.enabled = true;
    }
    const dropMat = new StandardMaterial();
    dropMat.diffuse = new Color(.72, .84, .8); dropMat.gloss = .9; dropMat.metalness = 0; dropMat.useMetalness = true;
    dropMat.emissive = new Color(.12, .16, .15); dropMat.opacity = .75; dropMat.blendType = BLEND_NORMAL; dropMat.depthWrite = false;
    dropMat.update(); owned.push(dropMat);
    const drops = Array.from({length:18}, (_, i) => {
        const e = new Entity("Bog droplet " + i);
        e.addComponent("render", {type:"sphere", material:dropMat, castShadows:false, receiveShadows:false});
        e.enabled = false; root.addChild(e);
        return {e, pos:new Vec3(), vel:new Vec3(), life:0, s:.02};
    });
    function splash(px, pz, big) {
        let n = big ? 14 : 6;
        for (const d of drops) {
            if (d.e.enabled || n-- <= 0) continue;
            const a = Math.random() * Math.PI * 2, out = (big ? .5 : .3) + Math.random() * .5;
            d.pos.set(px, WATER_Y + .01, pz);
            d.vel.set(Math.cos(a) * out, (big ? 1.4 : .8) + Math.random() * 1.1, Math.sin(a) * out);
            d.life = .5 + Math.random() * .3; d.s = (big ? .018 : .012) + Math.random() * .014;
            d.e.enabled = true;
        }
        ripple(px, WATER_Y, pz, big ? 1 : .6);
        if (big) ripple(px, WATER_Y, pz, .7, .18);
    }
    function stepEffects(dt) {
        for (const r of ripples) {
            if (!r.e.enabled) continue;
            r.t += dt;
            if (r.t < 0) continue;
            const k = r.t / r.max;
            if (k >= 1) { r.e.enabled = false; continue; }
            const s = (.12 + .55 * Math.sqrt(k)) * r.size;
            r.e.setLocalScale(s, 1, s);
            r.m.opacity = .55 * (1 - k) * Math.min(1, k * 8); r.m.update();
        }
        for (const d of drops) {
            if (!d.e.enabled) continue;
            d.life -= dt;
            d.vel.y -= 9.8 * dt;
            d.pos.add(tmp.copy(d.vel).mulScalar(dt));
            if (d.life <= 0 || (d.pos.y < WATER_Y && d.vel.y < 0)) { d.e.enabled = false; continue; }
            d.e.setLocalPosition(d.pos);
            d.e.setLocalScale(d.s, d.s * 1.3, d.s);
        }
    }

    // ---------------------------------------------------------------- camera
    function pick(px) {
        const local = px - x;
        lane = LANES.reduce((best, v, i) => Math.abs(local - v) < Math.abs(local - LANES[best]) ? i : best, 1);
        // Stood at the counter over the launcher, looking down the lane across the pool to the mural.
        // Framed to hold the strike pad at the foot of the view and the far rim of the pool well inside it.
        eyeBase.set(x + LANES[lane], 2.4, z + 4.95);
        lookBase.set(x + LANES[lane], .6, z + .1);
        eye.copy(eyeBase); look.copy(lookBase);
        aimAt.set(LANES[lane], WATER_Y, POOL_Z); aimSmooth.copy(aimAt);
        if (mallet && state !== "playing") restMallet();
    }
    function stepShake(now) {
        const k = (now - shakeT0) / SHAKE_MS;
        if (k >= 1 || k < 0) { eye.copy(eyeBase); look.copy(lookBase); return; }
        const a = SHAKE_HIT * (1 - k) * (1 - k);
        const jx = (Math.random() * 2 - 1) * a, jy = (Math.random() * 2 - 1) * a - a * 1.2 * (1 - k);
        eye.set(eyeBase.x + jx * .6, eyeBase.y + jy * .6, eyeBase.z);
        look.set(lookBase.x + jx * 1.4, lookBase.y + jy * 1.4, lookBase.z);
    }

    // ---------------------------------------------------------------- the model
    const loaded = fetchModel(url).then(blob => new Promise((resolve, reject) => {
        asset.file = {url:blob, filename:"frogbog.glb"};
        asset.once("error", reject);
        asset.once("load", () => {
            const model = asset.resource.instantiateRenderEntity();
            root.addChild(model);
            const moving = new Set();
            for (let i = 0; i < LANES.length; i++) {
                const yaw = model.findByName("Launcher yaw " + i), lever = model.findByName("Launcher lever " + i);
                if (!yaw || !lever) break;
                launchers.push({yaw, lever, aim:0, angle:LEVER_REST, kick:null});
                moving.add(yaw);
                lever.setLocalEulerAngles(LEVER_REST, 0, 0);
                const pads = [];
                for (let j = 0; j < PADS.length; j++) {
                    const e = model.findByName(`Pad ${i}-${j}`);
                    if (!e) continue;
                    moving.add(e);
                    pads.push(wheelPart({e, i, j, r:PADS[j][2], frogs:[], tilt:0, lean:0, com:null, axis:new Vec3(1, 0, 0),
                        mode:"ok", t0:0, dip:0, wobble:0, seed:Math.random() * 10}, i));
                }
                pools.push(pads);
                for (let k = 0; k < DECOR_PADS; k++) {
                    const e = model.findByName(`Decor pad ${i}-${k}`);
                    if (!e) continue;
                    moving.add(e);
                    decor.push(wheelPart({e, seed:Math.random() * 10}, i));
                }
            }
            proto = model.findByName("Frog proto");
            mallet = model.findByName("Player mallet");
            if (proto) moving.add(proto);
            if (mallet) moving.add(mallet);
            batchStatic(app, "Frog Bog static", [model], e => moving.has(e));
            // Each launcher turns as one piece (its lever swings on its own) and each pad tilts as one,
            // so their parts merge under them.
            for (const {yaw, lever} of launchers) batchStatic(app, "Launcher static", [...yaw.children], e => e === lever);
            for (const {e} of [...pools.flat(), ...decor]) batchStatic(app, "Pad static", [...e.children]);
            if (proto) for (let k = 0; k < 16; k++) {
                const e = proto.clone();
                e.name = "Rubber frog " + k;
                root.addChild(e);
                e.enabled = false;
                frogs.push({e, mode:"off", pad:null, off:new Vec3(), yaw:0, points:0, t0:0, from:new Vec3(), to:new Vec3(),
                    dur:1, arc:.5, flip:0, heading:0, pos:new Vec3(), lane:0, squash:0, vel:new Vec3()});
            }
            idlePose();
            resolve();
        });
        app.assets.add(asset);
        app.assets.load(asset);
    }));

    // ---------------------------------------------------------------- launchers
    function setLever(l, angle) { l.angle = angle; l.lever.setLocalEulerAngles(angle, 0, 0); }
    function setYaw(l, a) { l.aim = a; l.yaw.setLocalEulerAngles(0, a * DEG, 0); }
    // A lever-local point in booth-local coordinates (the root is unrotated and unscaled).
    function leverPoint(l, p, out) {
        l.lever.getWorldTransform().transformPoint(p, out);
        return out.set(out.x - x, out.y, out.z - z);
    }
    function stepLaunchers(now) {
        for (const l of launchers) {
            if (!l.kick) continue;
            // Snapped down by the blow, held on the spring a beat, then back onto the bumper with a little bounce.
            const t = now - l.kick;
            let a;
            if (t < 45) a = lerp(LEVER_REST, LEVER_STRUCK, smooth(t / 45));
            else if (t < 105) a = LEVER_STRUCK;
            else if (t < 455) { const k = (t - 105) / 350; a = lerp(LEVER_STRUCK, LEVER_REST, smooth(k)) - Math.sin(k * Math.PI) * 3; }
            else if (t < 600) a = LEVER_REST + Math.sin((t - 455) / 145 * Math.PI) * 1.6;
            else { a = LEVER_REST; l.kick = null; }
            setLever(l, a);
        }
    }

    // ---------------------------------------------------------------- frogs
    const frogRot = new Quat();
    function showFrog(f, pos, yaw, pitch = 0, roll = 0, squash = 0) {
        f.e.setLocalPosition(pos);
        f.e.setLocalEulerAngles(0, 0, 0);
        q1.setFromAxisAngle(Vec3.UP, yaw * DEG);
        q2.setFromAxisAngle(Vec3.RIGHT, pitch * DEG);
        q3.setFromAxisAngle(Vec3.FORWARD, roll * DEG);
        frogRot.mul2(q1, q2).mul(q3);
        f.e.setLocalRotation(frogRot);
        f.e.setLocalScale(1 + .25 * squash, 1 - .35 * squash, 1 + .25 * squash);
    }
    function freeFrog() { return frogs.find(f => f.mode === "off"); }
    function loadCup(laneIndex, pop = true) {
        const f = freeFrog();
        if (!f || !launchers[laneIndex]) return null;
        Object.assign(f, {mode:"cup", lane:laneIndex, t0:pop ? performance.now() : -1e9, pad:null, points:0});
        f.e.enabled = true;
        return f;
    }
    function padSurface(pad, offset, out) {
        // Where a point on a pad (pad-local offset) sits right now, after its turn round the pool, bob, dip and tilt.
        pad.q.transformVector(tmp2.set(offset.x, PAD_TOP, offset.z), out);
        return out.add(pad.pos);
    }
    function onPad(f, pad) {
        // The frog's own pose, carried by the pad's turn and tilt.
        f.e.setLocalRotation(q2.copy(pad.q).mul(f.e.getLocalRotation()));
    }
    function stepFrogs(now, dt) {
        for (const f of frogs) {
            if (f.mode === "off") continue;
            if (f.mode === "cup") {
                const l = launchers[f.lane];
                leverPoint(l, CUP, f.pos);
                // A fresh frog hops into the cup from nowhere: drops in from a little above with a squash.
                const k = clamp((now - f.t0) / 260, 0, 1);
                f.pos.y += (1 - smooth(k)) * .25;
                // Sat in the cup facing the pool, tipping with the lever.
                showFrog(f, f.pos, l.aim + Math.PI, -(l.angle - LEVER_REST) / DEG, 0, k < 1 ? 0 : clamp(1 - (now - f.t0 - 260) / 140, 0, 1) * .6);
                if (k < 1) { const s = .4 + .6 * smooth(k); f.e.setLocalScale(s, s, s); }
            } else if (f.mode === "flight") {
                const k = clamp((now - f.t0) / (f.dur * 1000), 0, 1);
                f.pos.lerp(f.from, f.to, k);
                f.pos.y += 4 * f.arc * k * (1 - k);
                // Legs out, tumbling a full forward flip on the way, landing feet first.
                showFrog(f, f.pos, f.heading, -Math.PI * 2 * smooth(k), Math.sin(k * Math.PI) * .3);
                if (k >= 1) land(f, now);
            } else if (f.mode === "pad") {
                const k = clamp((now - f.t0) / 220, 0, 1);
                // A shoved frog skids to its new spot.
                const s = f.shoveT0 ? clamp((now - f.shoveT0) / 200, 0, 1) : 1;
                padSurface(f.pad, s < 1 ? tmp3.lerp(f.shoveFrom, f.off, smooth(s)) : f.off, f.pos);
                showFrog(f, f.pos, f.yaw, 0, 0, (1 - k) * (1 - k));
                onPad(f, f.pad);
            } else if (f.mode === "slide") {
                // Sliding down the tipped pad: away from the centre, faster and faster, until it drops off the rim.
                const pad = f.pad, dir = pad.down;   // every frog slides downhill, toward the side that dropped
                f.slide += dt * 2.6 * Math.max(.2, Math.sin(pad.tilt));
                f.off.x += dir.x * f.slide * dt; f.off.z += dir.z * f.slide * dt;
                padSurface(pad, f.off, f.pos);
                showFrog(f, f.pos, f.yaw, 0, 0);
                onPad(f, pad);
                if (Math.hypot(f.off.x, f.off.z) > pad.r + .03) {
                    f.mode = "fall"; f.t0 = now;
                    pad.spin.transformVector(tmp.set(dir.x * f.slide, 0, dir.z * f.slide), f.vel);
                }
            } else if (f.mode === "fall" || f.mode === "sink") {
                if (f.mode === "fall") {
                    f.vel.y -= 9.8 * dt;
                    f.pos.add(tmp.copy(f.vel).mulScalar(dt));
                    if (f.pos.y <= WATER_Y - .02) {
                        f.mode = "sink"; f.t0 = now; f.pos.y = WATER_Y - .02;
                        splash(f.pos.x, f.pos.z, false);
                        audio?.sfx("frogSplash", {vel:.45, pitch:1.1 + Math.random() * .2});
                    }
                    showFrog(f, f.pos, f.yaw, .4, .3);
                } else {
                    const k = clamp((now - f.t0) / 900, 0, 1);
                    f.pos.y = WATER_Y - .02 - .2 * k;
                    showFrog(f, f.pos, f.yaw + k * 1.2, .5 * k, .4);
                    if (k >= 1) { f.mode = "off"; f.e.enabled = false; }
                }
            }
        }
    }

    // ---------------------------------------------------------------- pads
    // Every pad of a pool rides one wheel about the pool centre, so the layout turns as a whole and never collides.
    // Offsets on a pad (frogs, its centre of mass, its tilt axis) are pad-local; pad.spin carries them round.
    // Each lane's wheel turns at SPIN times its own speed-up; the angle is summed frame by frame so a change of
    // speed never makes the pads jump.
    const wheelSpeed = [1, 1, 1], wheelTarget = [1, 1, 1], wheelAngle = [0, 0, 0];
    function stepWheels(dt) {
        const k = 1 - Math.exp(-Math.min(dt, .1) * 1.2);   // about a second to wind up to the new speed
        for (let i = 0; i < wheelAngle.length; i++) {
            wheelSpeed[i] = lerp(wheelSpeed[i], wheelTarget[i], k);
            wheelAngle[i] += (SPIN[i] ?? .25) * wheelSpeed[i] * Math.min(dt, .1);
        }
    }
    function wheelPart(part, i) {
        const base = part.e.getLocalPosition().clone();
        return Object.assign(part, {base, lane:i, ang0:Math.atan2(base.z - POOL_Z, base.x - LANES[i]),
            rad:Math.hypot(base.x - LANES[i], base.z - POOL_Z), pos:base.clone(), spin:new Quat(), q:new Quat()});
    }
    function turnWheel(part, y) {
        const phi = wheelAngle[part.lane], a = part.ang0 + phi;
        part.pos.set(LANES[part.lane] + part.rad * Math.cos(a), y, POOL_Z + part.rad * Math.sin(a));
        part.spin.setFromAxisAngle(Vec3.UP, -phi * DEG);   // +angle in x-z is a negative turn about +Y
    }
    function stepPads(now, dt) {
        stepWheels(dt);
        for (const d of decor) {
            turnWheel(d, d.base.y + .003 * Math.sin(now / 1000 * 1.7 + d.seed));
            d.e.setLocalPosition(d.pos); d.e.setLocalRotation(d.spin);
        }
        for (const pads of pools) for (const pad of pads) {
            const t = now / 1000 + pad.seed;
            const load = pad.frogs.length;
            pad.dip = lerp(pad.dip, load ? .004 + .003 * load : 0, 1 - Math.exp(-dt * 10));
            pad.wobble = Math.max(0, pad.wobble - dt * 1.6);
            let tilt = 0;
            // The standing lean toward the heavy side, eased in, so the player sees a tip coming and can counterweight it.
            const com = pad.mode === "ok" && pad.frogs.length ? pad.com : null;
            pad.lean = lerp(pad.lean, com ? Math.min(.2, LEAN * com.len) : 0, 1 - Math.exp(-dt * 6));
            if (pad.mode === "ok") {
                // Rocking on the swell; a landing sets it see-sawing for a moment.
                tilt = pad.lean + .012 * Math.sin(t * 1.3) + pad.wobble * .09 * Math.sin((now - pad.t0) / 55);
                pad.axis.set(Math.cos(pad.seed), 0, Math.sin(pad.seed));
                if (com && com.len > .02) pad.axis.set(com.z, 0, -com.x).normalize();
                if (pad.tipAt && now >= pad.tipAt) tipPad(pad, now);
            } else if (pad.mode === "tipping") {
                const k = clamp((now - pad.t0) / 420, 0, 1);
                tilt = Math.max(pad.lean, .62 * k * k);
                if (k >= 1 && pad.frogs.every(f => f.mode !== "slide")) { pad.mode = "righting"; pad.t0 = now; pad.from = tilt; pad.frogs = []; }
            } else if (pad.mode === "righting") {
                const k = clamp((now - pad.t0) / 800, 0, 1);
                tilt = pad.from * (1 - smooth(k)) * Math.cos(k * Math.PI * 2.5);
                if (k >= 1) { pad.mode = "ok"; pad.wobble = 0; settleDone(now); }
            }
            pad.tilt = tilt;
            turnWheel(pad, pad.base.y - pad.dip + .003 * Math.sin(t * 1.7));
            q1.setFromAxisAngle(pad.axis, tilt * DEG);
            pad.q.mul2(pad.spin, q1);
            pad.e.setLocalPosition(pad.pos);
            pad.e.setLocalRotation(pad.q);
        }
    }
    function tipPad(pad, now) {
        pad.tipAt = 0; pad.mode = "tipping"; pad.t0 = now;
        const lost = pad.frogs.reduce((sum, f) => sum + f.points, 0);
        score -= lost; tipped++;
        bulls -= pad.frogs.filter(f => f.points === 50).length;
        feedback = `Tipped! ${pad.frogs.length} frogs in the drink · −${lost}`;
        pad.down = new Vec3(pad.com.x, 0, pad.com.z);
        if (pad.down.lengthSq() < 1e-6) pad.down.set(Math.random() - .5, 0, Math.random() - .5);
        pad.down.normalize();
        pad.axis.set(pad.down.z, 0, -pad.down.x);   // a positive turn about this drops the `down` side
        for (const f of pad.frogs) { f.mode = "slide"; f.slide = .15 + Math.random() * .1; }
        audio?.sfx("padTip", {vel:.8});
    }

    // ---------------------------------------------------------------- the mallet
    const qYaw = new Quat(), qPitch = new Quat(), qOut = new Quat();
    const toGrip = new Vec3(0, GRIP_UP, GRIP_OUT), gripAt = new Vec3();
    const hover = new Vec3(), padAt = new Vec3();
    function hand() { return {x:LANES[lane] + .55, z:4.9}; }
    // Striking face centred over `face` (lifted by lift), head cocked up by angle degrees, handle back to the hand.
    function pose(face, angle, lift = 0) {
        const h = hand();
        const yaw = Math.atan2(h.x - face.x, h.z - face.z);
        qYaw.setFromAxisAngle(Vec3.UP, yaw * DEG);
        qPitch.setFromAxisAngle(Vec3.RIGHT, angle);
        qOut.mul2(qYaw, qPitch);
        qOut.transformVector(toGrip, gripAt);
        mallet.setLocalPosition(face.x + gripAt.x, face.y + lift + gripAt.y, face.z + gripAt.z);
        mallet.setLocalRotation(qOut);
    }
    function restMallet() {
        // Stood on its head at the right end of the counter beside the lane, handle leaning back.
        if (!mallet) return;
        swing = null;
        qYaw.setFromAxisAngle(Vec3.UP, -24);
        qPitch.setFromAxisAngle(Vec3.RIGHT, -78);
        qOut.mul2(qYaw, qPitch);
        qOut.transformVector(tmp.set(0, 0, .9), gripAt);
        mallet.setLocalPosition(LANES[lane] + 1.05 + gripAt.x, 1.06 + .15 + gripAt.y, 3.98 + gripAt.z);
        mallet.setLocalRotation(qOut);
    }
    function stepMallet(now) {
        if (!mallet || !launchers.length) return;
        if (state !== "playing" && !swing) return;
        const l = launchers[lane];
        leverPoint(l, STRIKE, padAt);
        if (!swing) {
            hover.copy(padAt);
            const angle = phase === "charging" ? RAISED + WIND * power : RAISED;
            pose(hover, angle, HOVER_UP + (phase === "charging" ? .1 * power : 0));
            return;
        }
        const t = now - swing.t0;
        if (t < DOWN) {
            const k = t / DOWN, e = k * k;
            pose(padAt, swing.angle * (1 - e), swing.lift * (1 - e));
        } else {
            if (!swing.landed) strike(now);
            const k = clamp((t - DOWN - HIT_HOLD) / RECOVER, 0, 1), e = smooth(k);
            const punch = -6 * Math.max(0, 1 - (t - DOWN) / HIT_HOLD);
            pose(padAt, RAISED * e + punch * (1 - e), HOVER_UP * e);
            if (k >= 1) { swing = null; if (state !== "playing") restMallet(); }
        }
    }

    // ---------------------------------------------------------------- aim, power, launch, landing
    function toLocalRay(origin, through) {
        rayO.set(origin.x - x, origin.y, origin.z - z);
        rayD.set(through.x - origin.x, through.y - origin.y, through.z - origin.z);
        haveRay = rayD.y < -1e-4;
    }
    function aimTarget() {
        // Where the cursor meets the water, held inside the launcher's swing and range.
        if (haveRay) {
            const t = (WATER_Y - rayO.y) / rayD.y;
            if (t > 0) aimAt.set(rayO.x + rayD.x * t, WATER_Y, rayO.z + rayD.z * t);
        }
        // Held on the water of this lane's pool, just inside the stones.
        const lx = LANES[lane];
        inPool(aimAt, POOL_R - .12);
        const dx = aimAt.x - lx, dz = aimAt.z - LAUNCH_Z;
        return clamp(Math.atan2(-dx, -dz), -MAX_YAW, MAX_YAW);
    }
    function inPool(p, r) {
        const cx = LANES[lane], dx = p.x - cx, dz = p.z - POOL_Z, d = Math.hypot(dx, dz);
        if (d > r) p.set(cx + dx * r / d, p.y, POOL_Z + dz * r / d);
        return p;
    }
    function newGreen() {
        const c = .56 + Math.random() * .26;
        green = [c - GREEN_W / 2, c + GREEN_W / 2];
    }
    function releaseSwing(now) {
        phase = "swing";
        swing = {t0:now, angle:RAISED + WIND * power, lift:HOVER_UP + .1 * power, landed:false, power};
        audio?.sfx("malletSwing", {vel:.5 + .4 * power});
    }
    function strike(now) {
        swing.landed = true;
        const l = launchers[lane];
        l.kick = now;
        shakeT0 = now;
        audio?.sfx("frogLaunch", {vel:.6 + .4 * swing.power, pitch:.95 + Math.random() * .1});
        // The frog leaves the cup as the lever tops out, 40 ms after the blow.
        const f = cupFrog;
        cupFrog = null;
        thrown++;
        if (!f) return;
        const p = swing.power, mid = (green[0] + green[1]) / 2, half = (green[1] - green[0]) / 2;
        const off = Math.abs(p - mid), outside = Math.max(0, off - half);
        // Inside the green the frog lands within a few centimetres of the ring; outside it goes short or long.
        // A bad release is short or long, but never further than about a metre, so it still splashes down in the bog.
        const along = Math.sign(p - mid) * Math.min(1.05, outside > 0 ? half * .35 + outside * MISS_GAIN : off * .35);
        const side = (Math.random() * 2 - 1) * (.025 + outside * .5);
        const yaw = l.aim, dir = tmp.set(-Math.sin(yaw), 0, -Math.cos(yaw));
        const to = new Vec3(aimAt.x + dir.x * along + dir.z * side, WATER_Y, aimAt.z + dir.z * along - dir.x * side);
        // However wild the release, the frog comes down in the bog: short and long misses splash just inside the stones.
        inPool(to, POOL_R - .06);
        to.y = WATER_Y + .006 + PAD_TOP;   // pad height: the pads move, so which one (if any) is under it is settled on landing
        const dist = Math.hypot(to.x - f.pos.x, to.z - f.pos.z);
        Object.assign(f, {mode:"flight", t0:now + 40, dur:.42 + .11 * dist, arc:.45 + .2 * dist, heading:yaw + Math.PI, lane});
        f.from.copy(f.pos); f.to.copy(to);
        phase = "flight";
    }
    function land(f, now) {
        // Whichever pad has come round under the frog as it comes down.
        let pad = null, best = Infinity;
        for (const pd of pools[f.lane] ?? []) {
            const d = Math.hypot(f.to.x - pd.pos.x, f.to.z - pd.pos.z);
            if (pd.mode === "ok" && !pd.tipAt && d < pd.r + .015 && d < best) { pad = pd; best = d; }
        }
        if (pad) {
            // Into the pad's own frame, so the frog rides round with it.
            const off = q3.copy(pad.spin).invert().transformVector(new Vec3(f.to.x - pad.pos.x, 0, f.to.z - pad.pos.z), new Vec3());
            off.y = 0;
            const q = Math.hypot(off.x, off.z) / pad.r;
            const points = pointsAt(off, pad.r);
            if (q > .95) off.mulScalar(.95 / q);   // feet on the leaf, not hanging off it
            // What it does to the frogs already sat there: knocks them off, or shoves them outward.
            let knocked = 0, lostPts = 0, shoved = 0;
            for (const b of bumps(pad.frogs.map(g => g.off), off, pad.r)) {
                const g = pad.frogs[b.i];
                if (b.knock || Math.hypot(b.to.x, b.to.z) > pad.r) {
                    knocked++; lostPts += g.points;
                    knockOff(g, pad, off, now);
                } else {
                    shoved++;
                    g.shoveFrom = (g.shoveFrom ?? new Vec3()).copy(g.off); g.shoveT0 = now;
                    g.off.set(b.to.x, 0, b.to.z);
                    const was = g.points, np = pointsAt(g.off, pad.r);
                    const d = Math.hypot(g.off.x, g.off.z);
                    if (d > pad.r * .95) g.off.mulScalar(pad.r * .95 / d);
                    if (np !== was) { score += np - was; lostPts += was - np; bulls += (np === 50) - (was === 50); g.points = np; }
                }
            }
            pad.frogs = pad.frogs.filter(g => g.mode === "pad");
            Object.assign(f, {mode:"pad", pad, points, t0:now, shoveT0:0, yaw:(Math.random() * 2 - 1) * 1.1});
            f.off.copy(off);
            pad.frogs.push(f);
            pad.wobble = .5 + .3 * pad.frogs.length; pad.t0 = now;
            score += points; if (points === 50) bulls++;
            feedback = points === 50 ? "Dead centre! +50" : points === 25 ? "Nice landing +25" : "On the rim +10";
            if (knocked) feedback += ` · knocked ${knocked > 1 ? knocked + " frogs" : "one"} off −${lostPts}`;
            else if (shoved && lostPts) feedback += ` · shoved one out −${lostPts}`;
            // Every frog on a pad winds its pool's wheel up a little.
            wheelTarget[f.lane] = Math.min(MAX_SPEED, wheelTarget[f.lane] + SPEEDUP);
            audio?.sfx("frogPad", {vel:.7, pitch:.95 + Math.random() * .15});
            if (points === 50) audio?.sfx("frogCroak", {delay:.12, pitch:.95 + Math.random() * .1});
            ripple(pad.pos.x, WATER_Y, pad.pos.z, pad.r * 3.2);
            // Balance: the frogs' pull against what the pad stands for that many (frogbog-rules.mjs).
            const offs = pad.frogs.map(g => g.off), n = offs.length;
            if (tips(offs, pad.r)) {
                pad.com = pull(offs, pad.r);    // the newest frog's thump decides which way it goes
                pad.tipAt = now + 320;          // a wobble first, so the player sees it coming
                pad.wobble = 1.2;
                feedback = n > 1 && n > capacity(pad.r) ? "Too many frogs! Uh oh…" : "Uh oh…";
                return;                         // settleDone runs once the pad rights itself
            }
            pad.com = pull(offs, pad.r, false);
            if (n >= 2) feedback += " · it held!";
        } else {
            f.mode = "fall"; f.t0 = now; f.yaw = f.heading; f.pos.copy(f.to); f.vel.set(0, -1, 0);
            f.pos.y = WATER_Y;
            const inPool = Math.hypot(f.to.x - LANES[f.lane], f.to.z - POOL_Z) <= POOL_R;
            feedback = inPool ? "Splash! No score" : "Missed the pool!";
            if (inPool) { f.pos.y = WATER_Y + .01; splash(f.to.x, f.to.z, true); audio?.sfx("frogSplash", {vel:.85}); f.mode = "sink"; }
            else { audio?.sfx("frogPad", {vel:.4, pitch:.7}); f.mode = "sink"; }
        }
        settleDone(now);
    }
    function knockOff(g, pad, from, now) {
        // Bowled off the pad by a frog landing on it: it pops up and away from the newcomer and splashes into the bog.
        score -= g.points; if (g.points === 50) bulls--;
        g.points = 0; g.mode = "fall"; g.t0 = now; g.shoveT0 = 0;
        tmp.set(g.off.x - from.x, 0, g.off.z - from.z);
        if (tmp.lengthSq() < 1e-6) tmp.set(Math.random() - .5, 0, Math.random() - .5);
        tmp.normalize().mulScalar(1.1);
        pad.spin.transformVector(tmp, g.vel);
        g.vel.y = 1.3;
        audio?.sfx("frogCroak", {pitch:1.25 + Math.random() * .15});
    }
    function settleDone(now) {
        if (state !== "playing" || phase === "done") return;
        if (pools.some(pads => pads.some(p => p.mode !== "ok" || p.tipAt))) return;
        if (frogs.some(f => f.mode === "flight")) return;
        if (thrown >= FROGS) { phase = "done"; readyAt = now + 900; return; }
        phase = "settle"; readyAt = now + 450;
    }
    function stepRound(now) {
        if (state !== "playing") return;
        if (phase === "settle" && now >= readyAt) { cupFrog = loadCup(lane); newGreen(); phase = "ready"; }
        if (phase === "done" && now >= readyAt) finish();
    }
    function finish() {
        state = "results";
        phase = "done";
        aimRing.enabled = false;
        const tickets = ticketsFor("frogbog", score);
        audio?.sfx("buzzer");
        if (tickets >= 10) { audio?.sfx("winBig", {delay:.6}); audio?.sfx("ticketPrint", {delay:1.4}); audio?.sfx("plush", {delay:2.1}); }
        else if (tickets) { audio?.sfx("winSmall", {delay:.6}); audio?.sfx("ticketPrint", {delay:1.3}); audio?.sfx("plush", {delay:2}); }
        else audio?.sfx("lose", {delay:.6});
        if (!swing) restMallet();
    }

    // ---------------------------------------------------------------- idle dressing
    function clearFrogs() {
        for (const f of frogs) { f.mode = "off"; f.e.enabled = false; f.pad = null; }
        for (const pads of pools) for (const p of pads) { p.frogs = []; p.mode = "ok"; p.tipAt = 0; p.tilt = 0; p.wobble = 0; p.dip = 0; p.com = null; }
        wheelTarget.fill(1);   // the wheels wind back down to their idle turn
    }
    function idlePose() {
        clearFrogs();
        launchers.forEach((l, i) => { l.kick = null; setLever(l, LEVER_REST); setYaw(l, 0); loadCup(i, false); });
        // A few frogs already sitting pretty for passers-by.
        for (const [i, j, dx, dz] of [[0, 1, .03, -.02], [1, 0, -.05, .04], [1, 3, .02, .01], [2, 2, .06, -.05]]) {
            const pad = pools[i]?.[j], f = freeFrog();
            if (!pad || !f) continue;
            Object.assign(f, {mode:"pad", pad, points:0, t0:-1e9, yaw:(i + j) % 2 ? .6 : -.5});
            f.off.set(dx, 0, dz); f.e.enabled = true; pad.frogs.push(f);
        }
        aimRing.enabled = false;
        restMallet();
    }

    // ---------------------------------------------------------------- results text
    const prize = () => score >= 300 ? "Giant fly plush" : score >= 200 ? "Snake plush" : score >= 100 ? "Frog plush" : "";
    function result() {
        const tickets = ticketsFor("frogbog", score), p = prize();
        return score + " points · " + tickets + " tickets" + (p ? " · " + p : "");
    }

    pick(x);
    return {
        id:"frogbog", title, x, eye, look, pick, loaded, reach:4.94, counterZ:STADIUM.counterZ, noZoom:true, fov:52,
        showGreen:true,
        get standX() { return eye.x; },
        get state() { return state; },
        get power() { return phase === "charging" ? power : 0; },
        get charging() { return phase === "charging"; },
        get green() { return state === "playing" ? green : null; },
        get powerLabel() {
            if (state !== "playing") return "";
            if (phase === "charging") return power >= green[0] && power <= green[1] ? "NOW!" : "Release in the green";
            return phase === "ready" ? "Aim at a pad · hold LMB to raise the mallet" : "…";
        },
        start() {
            const now = performance.now();
            clearFrogs();
            launchers.forEach((l, i) => { l.kick = null; setLever(l, LEVER_REST); if (i !== lane) loadCup(i, false); });
            state = "playing"; score = thrown = bulls = tipped = 0; feedback = "Aim at a lily pad";
            phase = "ready"; power = 0; swing = null; haveRay = false;
            cupFrog = loadCup(lane);
            newGreen();
            aimAt.set(LANES[lane], WATER_Y, POOL_Z); aimSmooth.copy(aimAt);
            readyAt = now;
            audio?.sfx("roundStart");
        },
        tick(dt = 1 / 60) {
            if (!launchers.length) return;
            const now = performance.now();
            dt = Math.min(dt, .1);
            if (state === "playing") {
                const l = launchers[lane];
                const yaw = aimTarget();
                // The launcher swings round smoothly to the aim, and stops following once the mallet is coming down.
                if (phase === "ready" || phase === "charging") {
                    aimSmooth.lerp(aimSmooth, aimAt, 1 - Math.exp(-dt * 18));
                    setYaw(l, lerp(l.aim, yaw, 1 - Math.exp(-dt * 14)));
                }
                aimRing.enabled = phase === "ready" || phase === "charging";
                if (aimRing.enabled) {
                    const pulse = 1 + .06 * Math.sin(now / 90) * (phase === "charging" ? 1 : .3);
                    aimRing.setLocalPosition(aimSmooth.x, WATER_Y + .03, aimSmooth.z);
                    aimRing.setLocalScale(.3 * pulse, 1, .3 * pulse);
                }
                if (phase === "charging") {
                    chargeAge += dt;
                    const k = (chargeAge / PERIOD) % 1;
                    power = 1 - Math.abs(1 - 2 * k);
                }
                stepRound(now);
            }
            stepLaunchers(now);
            stepPads(now, dt);
            stepFrogs(now, dt);
            stepMallet(now);
            stepEffects(dt);
            stepShake(now);
        },
        point(origin, through) { if (state === "playing") toLocalRay(origin, through); },
        charge() {
            if (state !== "playing" || phase !== "ready" || !cupFrog) return;
            phase = "charging"; chargeAge = 0; power = 0;
        },
        cancelCharge() { if (phase === "charging") { phase = "ready"; power = 0; } },
        release() {
            if (state !== "playing" || phase !== "charging") return;
            releaseSwing(performance.now());
            power = 0;
        },
        leave() {
            state = "idle"; phase = "ready"; haveRay = false; shakeT0 = -Infinity; swing = null; cupFrog = null;
            eye.copy(eyeBase); look.copy(lookBase);
            if (launchers.length) idlePose();
        },
        get hud() {
            const left = FROGS - thrown;
            return score + " points   |   " + left + (left === 1 ? " frog" : " frogs") + " left   |   " + feedback;
        },
        get result() { return result(); },
        get stats() {
            const hits = pools.reduce((n, pads) => n + pads.reduce((m, p) => m + p.frogs.filter(f => f.mode === "pad" && f.points).length, 0), 0);
            return {score, stats:{hits, thrown, bulls, tipped}, extra:{prize:prize() || "None"}};
        },
        destroy() { root.destroy(); app.assets.remove(asset); asset.unload(); owned.forEach(o => o.destroy()); }
    };
}
