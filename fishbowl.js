// Something's Fishy (Goldfish Gulch): toss ping-pong balls into a tiered field of 169 glass bowls.
// The flight, rim rattles, bounces and catches live in fish-toss.mjs (pure maths, tested in Node);
// this file mounts the Blender booth, draws the balls, the splash and the flip clock, and plays the sounds.
// First version by Astra (kept at Assets/Booth/Fishbowl/fishbowl_astra_v1.js).
import { Asset, BLEND_ADDITIVEALPHA, BLEND_NONE, BLEND_NORMAL, Color, Entity, PIXELFORMAT_RGBA8, Quat, StandardMaterial, Texture, Vec3 } from "playcanvas";
import modelUrl from "./models/fishbowl.glb?url";
import { ticketsFor } from "./stats.mjs";
import { batchStatic } from "./static-batch.js";
import { LAYOUT, aimPoint, createToss } from "./fish-toss.mjs";

const ROUND = 60;
const RELOAD = .75;        // a fresh ball in the hand
const MIN_WINDUP = .16;    // a tap is not a throw
const MAX_IN_FLIGHT = 3;   // spamming the button cannot fill the air with balls
const KEEP = 60;           // balls left lying about before the oldest are swept away

export function mountFishbowl(app, world, group, fetchModel, audio) {
    const sfx = (name, o) => audio?.sfx?.(name, o);
    const x = -17.65, z = 21.5;
    const title = "Something's Fishy";
    const root = group(world, title);
    root.setLocalPosition(x, 0, z);
    root.setLocalEulerAngles(0, 180, 0);
    const asset = new Asset(title, "container");
    let award = null;
    const loaded = fetchModel(modelUrl).then(url => new Promise((resolve, reject) => {
        asset.file = {url, filename:"fishbowl.glb"};
        asset.once("error", reject);
        asset.once("load", () => {
            const model = asset.resource.instantiateRenderEntity();
            root.addChild(model);
            // The win plush waits out of sight in the model and pops up on the counter for a 10-ticket round.
            award = model.findByName("Prize award plush");
            if (award) { award.enabled = false; award.rest = award.getLocalPosition().clone(); }
            // 169 blended bowls: no depth writes, so their sort order never makes neighbours flicker in and out.
            for (const r of model.findComponents("render")) for (const mi of r.meshInstances) {
                const m = mi.material;
                if (/glass/i.test(m.name) && m.blendType !== BLEND_NONE) { m.depthWrite = false; m.update(); }
            }
            // The booth never moves; the win plush pops up, so it stays single. Glass bowls stay single (blended).
            batchStatic(app, "Fishy static", [model], e => e === award);
            makeTimer();
            resolve();
        });
        app.assets.add(asset);
        app.assets.load(asset);
    }));

    // Flip clock on the back wall, under the Goldfish Gulch nameboard (the model supplies the housing).
    let timerTex = null, timerCanvas = null, timerShown = -1;
    function drawTimer(n) {
        if (n === timerShown || !timerTex) return;
        timerShown = n;
        const c = timerCanvas.getContext("2d"), t = String(Math.max(0, n)).padStart(2, "0");
        c.fillStyle = "#0c0a09"; c.fillRect(0, 0, 512, 160);
        for (let i = 0; i < 2; i++) {
            const bx = 96 + i * 168, by = 14, w = 148, h = 132;
            const g = c.createLinearGradient(0, by, 0, by + h);
            g.addColorStop(0, "#3a3630"); g.addColorStop(.5, "#25221e"); g.addColorStop(.5, "#161412"); g.addColorStop(1, "#1d1a17");
            c.fillStyle = g; c.beginPath(); c.roundRect(bx, by, w, h, 12); c.fill();
            c.fillStyle = n <= 10 && n > 0 ? "#ff6a4a" : "#f6ecd0";
            c.font = "bold 118px 'Arial Black',Impact,sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
            c.fillText(t[i], bx + w / 2, by + h / 2 + 6);
            c.fillStyle = "#000"; c.fillRect(bx, by + h / 2 - 2, w, 4);
            c.fillStyle = "#6b625a"; c.beginPath(); c.arc(bx + 8, by + h / 2, 5, 0, 7); c.arc(bx + w - 8, by + h / 2, 5, 0, 7); c.fill();
        }
        c.fillStyle = "#d9a85c"; c.font = "bold 22px sans-serif"; c.textAlign = "center";
        c.fillText("SEC", 44, 80); c.fillText("LEFT", 468, 80);
        timerTex.upload();
    }
    let timerMat = null;
    function makeTimer() {
        timerCanvas = document.createElement("canvas"); timerCanvas.width = 512; timerCanvas.height = 160;
        timerTex = new Texture(app.graphicsDevice, {name:"Fishy flip clock", width:512, height:160, format:PIXELFORMAT_RGBA8, mipmaps:false});
        timerTex.setSource(timerCanvas);
        timerMat = new StandardMaterial();
        timerMat.diffuse = new Color(0, 0, 0); timerMat.emissive = new Color(1, 1, 1); timerMat.emissiveMap = timerTex;
        timerMat.emissiveIntensity = 1.1; timerMat.useLighting = false; timerMat.update();
        const [cx, cy, cz, w, h] = LAYOUT.clock;
        const face = new Entity("Flip clock face");
        face.addComponent("render", {type:"plane", material:timerMat});
        face.setLocalPosition(cx, cy, cz + .012); face.setLocalEulerAngles(90, 0, 0); face.setLocalScale(w, 1, h);
        root.addChild(face);
        timerShown = -1; drawTimer(ROUND);
    }

    // Ping-pong balls: the classic white and orange, with a few carnival colours mixed in.
    const colors = ["#f7f4ea", "#ff8a2b", "#f7f4ea", "#ff8a2b", "#fff05a", "#70e6ff", "#ff69c8"];
    const ballMats = colors.map(hex => {
        const m = new StandardMaterial();
        m.diffuse = new Color().fromString(hex);
        m.emissive = m.diffuse.clone().mulScalar(.3);      // a little self-glow so the balls read against the deck
        m.gloss = .55; m.metalness = 0; m.useMetalness = true;
        m.update();
        return m;
    });
    // Splash: a crown of droplets, a jet that rises from the middle, a little spray and foam rings on the water.
    const dropMat = new StandardMaterial();
    dropMat.diffuse = new Color(.9, .97, 1); dropMat.emissive = new Color(.72, .86, .95);
    dropMat.gloss = .9; dropMat.opacity = .95; dropMat.blendType = BLEND_NORMAL; dropMat.depthWrite = false; dropMat.update();
    const ringCanvas = document.createElement("canvas");
    ringCanvas.width = ringCanvas.height = 128;
    {
        const g = ringCanvas.getContext("2d"), grad = g.createRadialGradient(64, 64, 30, 64, 64, 63);
        grad.addColorStop(0, "rgba(255,255,255,0)"); grad.addColorStop(.55, "rgba(255,255,255,.95)");
        grad.addColorStop(.75, "rgba(220,240,255,.6)"); grad.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    }
    const ringTex = new Texture(app.graphicsDevice, {name:"Splash ring", width:128, height:128, format:PIXELFORMAT_RGBA8, mipmaps:true});
    ringTex.setSource(ringCanvas);
    const ringMat = new StandardMaterial();
    ringMat.useLighting = false; ringMat.diffuse = new Color(0, 0, 0);
    ringMat.emissive = new Color(.95, 1, 1); ringMat.emissiveMap = ringTex;
    ringMat.opacityMap = ringTex; ringMat.opacityMapChannel = "a";
    ringMat.blendType = BLEND_ADDITIVEALPHA; ringMat.depthWrite = false; ringMat.cull = 0; ringMat.update();
    const ripples = [];               // foam rings spreading on the water
    const dips = new Map();           // caught ball → when it hit the water (it dips, then bobs back up)
    const UP = new Vec3(0, 1, 0), dir = new Vec3(), axis = new Vec3(), spin = new Quat();

    const toss = createToss({onEvent});
    const views = new Map();          // toss ball → entity
    const drops = [];                 // splash droplets in flight
    let state, remaining, thrown, charging, power, reload, lastSecond, buzzed, clock, awardT, overtime;

    function onEvent(type, info = {}) {
        const vel = info.vel ?? .6, at = {vel};
        if (type === "rim") sfx("pingRim", at);
        else if (type === "glass") sfx("pingGlass", {vel, inside:info.inside});
        else if (type === "wood") sfx("pingWood", at);
        else if (type === "floor") sfx("pingFloor", at);
        else if (type === "wall") sfx("pingWood", {vel:vel * .7, pitch:.8});
        else if (type === "ball") sfx("pingClick", at);
        else if (type === "plop") {
            sfx("bowlPlop", {scored:info.scored});
            if (info.scored) sfx("scorePop", {vel:.5, delay:.08});
            splash(info.x, info.y, info.z, info.scored);
            if (info.ball) dips.set(info.ball, clock);
        }
    }
    function drop(px, py, pz, vx, vy, vz, size, life, delay = 0, stretch = 1) {
        const e = new Entity("Splash drop");
        e.addComponent("render", {type:"sphere", material:dropMat, castShadows:false});
        e.enabled = delay <= 0;
        e.setLocalScale(size, size, size);
        e.setLocalPosition(px, py, pz);
        root.addChild(e);
        drops.push({e, x:px, y:py, z:pz, vx, vy, vz, size, life, t:-delay, floor:py - .065, stretch});
    }
    function ripple(px, py, pz, delay, from, to, life, alpha) {
        const m = ringMat.clone(); m.opacity = 0; m.update();
        const e = new Entity("Splash ring");
        e.addComponent("render", {type:"plane", material:m, castShadows:false});
        e.setLocalPosition(px, py + .0015, pz);
        e.setLocalScale(from, 1, from);
        root.addChild(e);
        ripples.push({e, m, t:-delay, from, to, life, alpha});
    }
    function splash(px, py, pz, scored) {
        const big = scored ? 1 : .8, TAU = Math.PI * 2;
        // Crown: droplets thrown up and out from a ring round the ball.
        const n = Math.round(22 * big);
        for (let k = 0; k < n; k++) {
            const a = (k / n) * TAU + Math.random() * .3, out = .28 + Math.random() * .34, r0 = .018;
            drop(px + Math.cos(a) * r0, py + .004, pz + Math.sin(a) * r0,
                Math.cos(a) * out, (1.15 + Math.random() * .75) * big, Math.sin(a) * out,
                .016 + Math.random() * .012, .6 + Math.random() * .25, Math.random() * .03, 1.4);
        }
        // Jet: the water closes behind the ball and throws a column straight up.
        drop(px, py + .01, pz, 0, 1.6 * big, 0, .03, .6, .09, 2.2);
        drop(px, py + .02, pz, (Math.random() - .5) * .06, 1.95 * big, (Math.random() - .5) * .06, .02, .6, .1, 1.6);
        // Spray: fine, quick drops.
        for (let k = 0; k < 12; k++) {
            const a = Math.random() * TAU, out = .4 + Math.random() * .45;
            drop(px, py + .006, pz, Math.cos(a) * out, 1.7 + Math.random() * .9, Math.sin(a) * out, .008 + Math.random() * .006, .5, 0, 1.2);
        }
        // Foam rings spreading to the glass.
        ripple(px, py, pz, 0, .03, .09, .7, 1.6);
        ripple(px, py, pz, .14, .025, .085, .65, 1.2);
        ripple(px, py, pz, .3, .02, .075, .55, .8);
    }
    function ballY(b) {
        if (b.state !== "caught") return b.y;
        let y = b.y + Math.sin(clock * 2.6 + b.id) * .0025;
        const t0 = dips.get(b);
        if (t0 !== undefined) {
            const t = clock - t0;
            if (t > 2) dips.delete(b);
            else y -= .016 * Math.exp(-t * 4.5) * Math.cos(t * 10);
        }
        return y;
    }
    function clearSplash() {
        for (const d of drops) d.e.destroy();
        drops.length = 0;
        for (const r of ripples) { r.e.destroy(); r.m.destroy(); }
        ripples.length = 0;
        dips.clear();
    }
    function sweep(all) {
        // Oldest resting balls go first; balls in the water stay so the field shows what you caught.
        for (let i = toss.balls.length - 1; i >= 0; i--) {
            const b = toss.balls[i];
            if (!all && b.state !== "gone") continue;
            views.get(b)?.destroy(); views.delete(b); toss.balls.splice(i, 1);
        }
        let extra = toss.balls.length - KEEP;
        for (let i = 0; i < toss.balls.length && extra > 0; i++) {
            const b = toss.balls[i];
            if (b.state !== "rested") continue;
            views.get(b)?.destroy(); views.delete(b); toss.balls.splice(i, 1); i--; extra--;
        }
    }
    function leave() {
        sweep(true);
        toss.clear();
        clearSplash();
        if (award) { award.enabled = false; award.setLocalPosition(award.rest); }
        state = "idle"; remaining = ROUND; thrown = 0; charging = false; power = 0; reload = 0;
        lastSecond = -1; buzzed = false; clock = 0; awardT = -1; overtime = 0;
    }
    leave();

    function release(origin, aim) {
        if (!charging || state !== "playing" || !remaining) return;
        charging = false;
        const p = power; power = 0;
        if (p < MIN_WINDUP) return;                        // a tap is not a throw
        if (toss.flying() >= MAX_IN_FLIGHT) return;
        // World → booth (turned 180° about y): local = (x - wx, wy, z - wz); directions flip x and z.
        const eye = {x:x - origin.x, y:origin.y, z:z - origin.z};
        const dir = {x:-(aim.x - origin.x), y:aim.y - origin.y, z:-(aim.z - origin.z)};
        const target = aimPoint(eye, dir);
        const hand = {x:eye.x + .1, y:eye.y - .19, z:eye.z - .32};
        const b = toss.throwBall(hand, target, p);
        const e = new Entity("Ping pong ball");
        e.addComponent("render", {type:"sphere", material:ballMats[thrown % ballMats.length]});
        const d = LAYOUT.ballRadius * 2;
        e.setLocalScale(d, d, d);
        e.setLocalPosition(b.x, b.y, b.z);
        root.addChild(e);
        views.set(b, e);
        thrown++; reload = RELOAD;
        sfx("lobToss", {vel:.3 + p * .6});
    }

    function finish() {
        state = "results";
        const tickets = ticketsFor("fish", toss.score);
        if (tickets >= 10) {
            sfx("winBig", {delay:.5}); sfx("ticketPrint", {delay:1.3}); sfx("plush", {delay:2});
            if (award) { award.enabled = true; awardT = 0; }
        } else if (tickets) { sfx("winSmall", {delay:.5}); sfx("ticketPrint", {delay:1.2}); }
        else sfx("lose", {delay:.5});
    }

    return { id:"fish", x, title, loaded, leave, release,
        start() { leave(); state = "playing"; sfx("roundStart"); },
        charge() {
            if (state === "playing" && remaining > 0 && reload <= 0 && !charging && toss.flying() < MAX_IN_FLIGHT) {
                charging = true; power = 0; sfx("windup");
            }
        },
        cancelCharge() { charging = false; power = 0; },
        splashAt(x, y, z, scored = true) { splash(x, y, z, scored); },   // silent preview of the splash (debug checks)
        tick(dt) {
            drawTimer(state === "playing" ? Math.ceil(remaining) : state === "results" ? 0 : ROUND);
            clock += dt;
            // Splash droplets and the bob of balls floating in the bowls run whatever the round is doing.
            for (let i = drops.length - 1; i >= 0; i--) {
                const d = drops[i];
                d.t += dt;
                if (d.t < 0) continue;
                if (!d.e.enabled) d.e.enabled = true;
                d.vy -= 9.81 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
                if (d.t > d.life || d.y < d.floor) { d.e.destroy(); drops.splice(i, 1); continue; }
                // Stretch each drop along its flight and shrink it as it ends.
                const speed = Math.hypot(d.vx, d.vy, d.vz), u = d.t / d.life;
                const s = d.size * (u < .7 ? 1 : 1 - (u - .7) / .3 * .8);
                const len = s * (1 + Math.min(speed, 2) * .9 * d.stretch);
                d.e.setLocalPosition(d.x, d.y, d.z);
                if (speed > 1e-4) {
                    dir.set(d.vx / speed, d.vy / speed, d.vz / speed);
                    axis.cross(UP, dir);
                    const al = axis.length();
                    if (al > 1e-5) spin.setFromAxisAngle(axis.mulScalar(1 / al), Math.acos(Math.max(-1, Math.min(1, dir.y))) * 180 / Math.PI);
                    else spin.set(0, 0, 0, 1);
                    d.e.setLocalRotation(spin);
                }
                d.e.setLocalScale(s, len, s);
            }
            for (let i = ripples.length - 1; i >= 0; i--) {
                const r = ripples[i];
                r.t += dt;
                if (r.t < 0) continue;
                const u = r.t / r.life;
                if (u >= 1) { r.e.destroy(); r.m.destroy(); ripples.splice(i, 1); continue; }
                const ease = 1 - Math.pow(1 - u, 2.2), w = r.from + (r.to - r.from) * ease;
                r.e.setLocalScale(w, 1, w);
                r.m.opacity = Math.min(1, r.alpha * Math.min(1, u * 8) * (1 - u) * (1 - u)); r.m.update();
            }
            if (award && awardT >= 0 && awardT < 1) {
                awardT = Math.min(1, awardT + dt * 1.6);
                const u = awardT, hop = Math.sin(u * Math.PI) * .18 + (1 - Math.pow(1 - u, 3)) * .05;
                award.setLocalPosition(award.rest.x, award.rest.y + hop, award.rest.z);
            }
            if (state !== "playing") { for (const [b, e] of views) if (b.state === "caught") e.setLocalPosition(b.x, ballY(b), b.z); return; }
            remaining = Math.max(0, remaining - dt);
            reload = Math.max(0, reload - dt);
            const second = Math.ceil(remaining);
            if (second !== lastSecond) {
                if (lastSecond >= 0) sfx("flip", {big:second % 10 === 0 || second === 0});
                lastSecond = second;
            }
            if (remaining <= 0 && !buzzed) { buzzed = true; sfx("buzzer"); }
            if (remaining <= 0) overtime += dt;
            if (charging) power = Math.min(1, power + dt);
            if (!remaining) charging = false;
            toss.step(dt);
            for (const [b, e] of views) {
                e.setLocalPosition(b.x, ballY(b), b.z);
            }
            sweep(false);
            // Balls released before the bell count: the round ends once the air is clear (or 6 s after the bell, whatever happens).
            if (!remaining && (toss.flying() === 0 || overtime > 6)) finish();
        },
        get state() { return state; }, get charging() { return charging; }, get power() { return power; },
        get powerLabel() {
            if (!charging) return reload > 0 ? "Next ball…" : toss.flying() >= MAX_IN_FLIGHT ? "Wait for a ball to land" : "Hold LMB for power";
            return power < .42 ? "Short…" : power <= .58 ? "Just right · let go!" : "Long!";
        },
        get hud() {
            const n = toss.occupied.size;
            return n * 100 + " points   |   " + n + (n === 1 ? " bowl" : " bowls") + "   |   " + Math.ceil(remaining) + "s" + (reload > 0 ? "   |   next ball…" : "");
        },
        get result() { const n = toss.occupied.size; return n + (n === 1 ? " bowl · " : " bowls · ") + n * 100 + " points"; },
        get stats() {
            const hits = toss.occupied.size, score = 100 * hits;
            return {score, stats:{hits, thrown}, extra:{prize:ticketsFor("fish", score) === 10 ? "Goldfish plush" : "—"}};
        },
        destroy() {
            leave(); root.destroy();
            ballMats.forEach(m => m.destroy()); dropMat.destroy(); ringMat.destroy(); ringTex.destroy(); timerMat?.destroy(); timerTex?.destroy();
            app.assets.remove(asset); asset.unload();
        }
    };
}
