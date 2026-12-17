// Host for the physical Ticket Arcade machines (Blender models in Assets/Ticket Arcade, rigs in arcade-*.js).
// It loads each machine's GLB once and places a copy at every site, then gives each copy its rig. It also runs
// what every machine shares: walking up and the prompt, the camera move, the overlay, the two wallet calls,
// chasing bulbs, glass and the payout show.
//
// The wallet stays the authority (wallet.mjs playArcade). "Play" stakes the tickets ({start:true}). The
// machine then collects the player's input (a slot, a colour, a horse). The second call settles the round and
// returns the outcome, which the rig only animates. The win is shown when the rig says its animation has landed.
//
// A rig module exports {id, model, boxes, zone, shared:{art name: [w, h, paint]}, own:{...}, make(ctx)}:
//   boxes: footprints [x0, x1, z0, z1] in machine space (+z is the front, where the player stands)
//   zone:  [x0, x1, z0, z1] where the player must stand to get the prompt
//   glow:  optional always-on lamps built into the machine, [x, y, z, intensity, range, colour?] in machine space
//          (keep the range short: each one is a clustered light for as long as the tent is loaded)
//   shared art is painted once for every copy; own art gets one canvas per copy (displays, flashing bins)
//   make(ctx) returns the rig: {camera(aspect), update(dt, time, active), start(), act(), choose(i), pointer(type, ray),
//   key(code), result(outcome), done(), say(), action, choices(), leave()}
import { Asset, BLEND_NORMAL, Color, CULLFACE_NONE, Entity, Mat4, StandardMaterial, Texture, Vec3 } from "playcanvas";
import { MACHINES } from "./big-top.mjs";
import { arcadeHud } from "./arcade-hud.js";
import { batchStatic } from "./static-batch.js";
import { liveCanvas } from "./memory-trim.js";

const ease = u => u < .5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;

export function mountArcade(app, parent, {fetchModel, audio, scores, rigs, placements}) {
    const device = app.graphicsDevice, owned = [], root = new Entity("Ticket Arcade machines");
    parent.addChild(root);
    const sound = (name, o = {}) => audio.sfx(name, o);
    const keep = m => (owned.push(m), m);

    // Glass in the models is a placeholder: one shared clear, two-sided pane, like the pusher's.
    // Low, soft specular: a mirror-bright pane threw a blinding lamp hotspot over Big Top Drop's board.
    const glass = keep(new StandardMaterial());
    glass.name = "Arcade glass"; glass.diffuse.set(.06, .07, .09); glass.specular.set(.1, .1, .1); glass.gloss = .6;
    glass.opacity = .09; glass.blendType = BLEND_NORMAL; glass.depthWrite = false; glass.cull = CULLFACE_NONE; glass.update();

    // The models' lacquers, enamels and metals were authored glossy, so the tent's lamps hit the
    // machine faces in hard white spots. Each shared material is made satin once, before any rig
    // clones it: rougher everywhere, half the dielectric reflection. Lit parts and the clear domes,
    // crystal and jewels keep their shine.
    const satin = new WeakSet(), shiny = /dome|crystal|jewel|lamp|bulb|led strip|beacon|flame|chaser/i;
    function matte(m) {
        if (!m || satin.has(m)) return;
        satin.add(m);
        const lit = m.emissiveMap || m.emissive.r + m.emissive.g + m.emissive.b > .05;
        if (lit || shiny.test(m.name)) return;
        // glTF's metallic-roughness texture sets a metalness map on painted parts too; the factor says which are metal
        const metal = m.useMetalness && m.metalness > .5;
        m.gloss = m.glossMap ? m.gloss * (metal ? .6 : .45) : Math.min(m.gloss, metal ? .45 : .3);
        if (!metal) m.specularityFactor = .5;
        m.update();
    }

    function canvasArt(name, w, h, lit = .75) {
        const c = document.createElement("canvas"); c.width = w; c.height = h;
        const t = keep(new Texture(device, {name, mipmaps: true, anisotropy: 4}));
        t.setSource(liveCanvas(c));
        const m = keep(new StandardMaterial());
        m.name = name; m.diffuseMap = t; m.emissiveMap = t; m.emissive.set(1, 1, 1); m.emissiveIntensity = lit; m.gloss = .5; m.update();
        return {g: c.getContext("2d"), w, h, material: m, upload: () => t.upload(), set lit(v) { if (m.emissiveIntensity !== v) { m.emissiveIntensity = v; m.update(); } }};
    }
    // Painted again once the sign font arrives, so the first frames never keep a fallback face.
    const paints = [];
    function painted(art, paint, ...args) { const run = () => { paint(art.g, art.w, art.h, ...args); art.upload(); }; run(); paints.push(run); return art; }
    document.fonts?.ready.then(() => paints.forEach(p => p()));

    // k counts the copies of each machine (0, 1, 2…), so a rig can make each copy its own (the claw machines' themes)
    const copies = {};
    const sites = placements.filter(p => rigs[p.id]).map(p => {
        const node = new Entity(p.id + " site");
        node.setLocalPosition(p.x, 0, p.z); node.setLocalEulerAngles(0, p.yaw, 0);
        root.addChild(node);
        for (const [x, y, z, intensity, range, colour = [1, .92, .8]] of rigs[p.id].glow || []) {
            const g = new Entity("Built-in lamp");
            g.addComponent("light", {type: "omni", color: new Color(...colour), intensity, range, castShadows: false});
            g.setLocalPosition(x, y, z); node.addChild(g);
        }
        return {...p, k: (copies[p.id] = (copies[p.id] ?? -1) + 1), def: rigs[p.id], node, rig: null};
    });
    // Footprints in world space: the yaw is a multiple of 90 degrees, so each box stays a box.
    function worldBox([x0, x1, z0, z1], {x, z, yaw}) {
        const c = Math.round(Math.cos(yaw * Math.PI / 180)), s = Math.round(Math.sin(yaw * Math.PI / 180));
        const pts = [[x0, z0], [x1, z1]].map(([u, v]) => [x + u * c + v * s, z - u * s + v * c]);
        return [Math.min(pts[0][0], pts[1][0]), Math.max(pts[0][0], pts[1][0]), Math.min(pts[0][1], pts[1][1]), Math.max(pts[0][1], pts[1][1])];
    }
    const blockBoxes = sites.flatMap(s => s.def.boxes.map(b => worldBox(b, s)));

    // One container asset per model, instantiated at each of its sites.
    const byModel = new Map();
    for (const s of sites) { if (!byModel.has(s.def.model)) byModel.set(s.def.model, []); byModel.get(s.def.model).push(s); }
    const sharedArt = new Map();
    const loaded = Promise.all([...byModel].map(([model, list]) => {
        const filename = model + ".glb", url = list[0].def.url;
        const asset = new Asset("Arcade " + model, "container", {url, filename});
        return fetchModel(url).then(blob => new Promise((resolve, reject) => {
            asset.file = {url: blob, filename};
            asset.once("error", reject);
            asset.once("load", () => {
                const def = list[0].def;
                for (const [name, [w, h, paint, lit]] of Object.entries(def.shared || {}))
                    if (!sharedArt.has(model + "|" + name)) sharedArt.set(model + "|" + name, painted(canvasArt(model + " " + name, w, h, lit), paint));
                const movers = new Set();
                for (const s of list) {
                    const model = asset.resource.instantiateRenderEntity();
                    s.node.addChild(model);
                    s.model = model;
                    const own = {};
                    for (const [name, [w, h, paint, lit]] of Object.entries(def.own || {})) own[name] = painted(canvasArt(name + " " + s.x, w, h, lit), paint, s);
                    // Each copy has its own bulb materials, so the machine being played can flash on its own.
                    const bulbs = {};
                    for (const r of model.findComponents("render")) for (const mi of r.meshInstances) {
                        const name = mi.material?.name || "";
                        if (name.startsWith("Glass")) { mi.material = glass; r.castShadows = false; }
                        else if (name.startsWith("Art ")) { const art = own[name] || sharedArt.get(def.model + "|" + name); if (art) { mi.material = art.material; r.castShadows = false; } }
                        else if (name.startsWith("Bulbs")) {
                            if (!bulbs[name]) { bulbs[name] = keep(mi.material.clone()); bulbs[name].name = name + " " + s.x; bulbs[name].base = bulbs[name].emissiveIntensity || 1; }
                            mi.material = bulbs[name]; r.castShadows = false;
                        }
                        else matte(mi.material);
                    }
                    s.bulbs = bulbs; s.art = own;
                    s.rig = def.make(context(s));
                    for (const e of s.rig.movers || []) movers.add(e);
                }
                // Movers (and everything under them) stay separate; the rest is merged per material.
                batchStatic(app, "Arcade " + model, list.map(s => s.model), e => movers.has(e));
                resolve();
            });
            app.assets.add(asset); app.assets.load(asset);
        }));
    })).catch(err => console.warn("Ticket Arcade machine failed to load", err));

    // What a rig may use.
    function context(s) {
        return {
            site: s, sound,
            node: name => s.model.findByName(name),
            art: name => s.art[name],
            repaint(name, ...args) { const art = s.art[name], def = s.def.own[name]; def[2](art.g, art.w, art.h, s, ...args); art.upload(); },
            // a and b are brightness multiples of the bulbs' modelled glow (1 = as built, 0 = off).
            bulbs(a, b = a) {
                for (const [m, v] of [[s.bulbs["Bulbs A"], a], [s.bulbs["Bulbs B"], b]]) {
                    if (!m) continue;
                    const level = m.base * v;
                    if (Math.abs(m.emissiveIntensity - level) > .01) { m.emissiveIntensity = level; m.update(); }
                }
            },
            commit: input => commit(s, input),
            camera: () => camEntity,
            // gives this copy its own clone of a mover's material (a button that lights on its own); freed with the host
            ownMaterial(name) {
                const mi = s.model.findByName(name)?.render?.meshInstances?.[0];
                if (!mi) return null;
                const m = keep(mi.material.clone());
                for (const x of s.model.findByName(name).render.meshInstances) if (x.material === mi.material) x.material = m;
                return m;
            },
            get playing() { return play?.site === s ? play : null; }
        };
    }

    // ---- the round ----
    let play = null, nearSite = null, time = 0;
    const lamp = new Entity("Arcade machine light");
    lamp.addComponent("light", {type: "omni", color: new Color(1, .9, .75), intensity: 1.35, range: 5.5, castShadows: false});
    lamp.enabled = false; root.addChild(lamp);
    const balance = () => scores()?.account?.wallet?.balance ?? 0;
    const hud = arcadeHud({
        onGo: () => go(),
        onLeave: () => leave(),
        onCard: () => { play?.site.rig.cardClick?.(); },
        onChoice: i => { if (play?.phase === "aim" || play?.phase === "idle") { play.site.rig.choose?.(i); sound("cardClick"); } },
        onPointer: (type, e) => {
            if (!play) return;
            const cam = camEntity?.camera; if (!cam) return;
            const [x, y] = hud.canvasPoint(e, device.canvas);
            const a = cam.screenToWorld(x, y, cam.nearClip, new Vec3()), b = cam.screenToWorld(x, y, cam.farClip, new Vec3());
            const inv = new Mat4().copy(play.site.node.getWorldTransform()).invert();
            const o = inv.transformPoint(a), d = inv.transformPoint(b).sub(o).normalize();
            play.site.rig.pointer?.(type, {o, d, buttons: e.buttons, button: e.button, phase: play.phase});
        }
    });
    let camEntity = null;

    async function send(input) {
        let reply;
        try { reply = await scores()?.playArcade(play.site.id, input); } catch { /* shown below */ }
        return reply?.ok ? reply : {ok: false, error: reply?.error || "Ticket desk unavailable"};
    }
    async function go() {
        const p = play;
        if (!p || p.busy) return;
        if (p.phase === "aim") { const input = p.site.rig.act?.(); if (input) commit(p.site, input); return; }
        if (p.phase !== "idle" && p.phase !== "result") return;
        const stake = MACHINES[p.site.id].stake;
        if (balance() < stake) { p.say = "You need " + (stake - balance()) + " more tickets"; sound("buzzer"); return; }
        p.busy = true; p.say = "";
        sound("ticketFeed");
        const reply = await send({start: true});
        if (play !== p) return;
        p.busy = false;
        if (!reply.ok) { p.say = reply.error; sound("buzzer"); return; }
        Object.assign(p, {phase: "aim", serial: reply.result.outcome.serial, pot: reply.result.outcome.pot, shown: reply.wallet?.balance ?? balance(), out: null, warn: false});
        p.site.rig.start?.(p);
    }
    async function commit(s, input) {
        const p = play;
        if (!p || p.site !== s || p.phase !== "aim" || p.busy) return;
        p.busy = true; p.phase = "sending";
        const reply = await send({serial: p.serial, ...input});
        if (play !== p) return;
        p.busy = false;
        if (!reply.ok) { p.phase = "idle"; p.say = reply.error; sound("buzzer"); s.rig.leave?.(); return; }
        p.out = reply.result.outcome; p.phase = "show"; p.after = reply.wallet?.balance;
        s.rig.result(p.out);
    }
    function landed(p) {
        const n = p.out.tickets, stake = MACHINES[p.site.id].stake * (p.out.seats ?? 1) + (p.out.extraStake ?? 0);
        p.phase = "result"; p.shown = p.after ?? balance(); p.flash = 2.6;
        if (p.out.prize !== undefined) {
            // a claw machine pays in plush, not tickets
            if (p.out.prize) { sound("winBig"); if (!p.site.rig.quiet) hud.banner("Congratulations! You Won A " + p.out.prizeName + "!", false, p.out.prize); }
            else { sound("lose"); if (!p.site.rig.quiet) hud.banner(p.out.slip ? "It slipped…" : "So close…", true); }
        } else if (n > 0) {
            sound(n >= 14 ? "winBig" : "winSmall");
            sound("ticketPrint", {vel: .45, delay: .35});
            if (!p.site.rig.quiet) hud.banner("+" + n + (n >= stake * 3 ? "!!" : "!"));
        } else {
            sound("lose");
            if (!p.site.rig.quiet) hud.banner("So close…", true);
        }
        p.site.rig.celebrate?.(n, p.out);
    }
    function leave() {
        const p = play;
        if (!p || p.busy) return;
        if (p.phase === "aim" && !p.warn) { p.warn = true; p.say = "Leave again to forfeit your stake"; sound("buzzer", {vel: .3}); return; }
        p.site.rig.leave?.();
        play = null; hud.hide(); lamp.enabled = false;
    }

    function view(camera) {
        camEntity = camera;
        if (!play) return;
        const s = play.site, {clientWidth: w, clientHeight: h} = device.canvas;
        const pose = s.rig.camera(w / Math.max(1, h));
        const m = s.node.getWorldTransform();
        const eye = m.transformPoint(new Vec3(...pose.eye)), at = m.transformPoint(new Vec3(...pose.target));
        // The first .7 s glides from where the player stood.
        if (play.glide < 1) {
            const u = ease(play.glide);
            eye.lerp(play.from.eye, eye, u); at.lerp(play.from.at, at, u);
            camera.camera.fov = play.from.fov + (pose.fov - play.from.fov) * u;
        } else camera.camera.fov = pose.fov;
        camera.setPosition(eye); camera.lookAt(at);
    }
    function near(player) {
        if (play) return false;
        nearSite = null;
        let best = Infinity;
        for (const s of sites) {
            if (!s.rig) continue;
            const a = -s.yaw * Math.PI / 180, dx = player.x - s.x, dz = player.z - s.z;
            const u = dx * Math.cos(a) + dz * Math.sin(a), v = -dx * Math.sin(a) + dz * Math.cos(a);
            const [x0, x1, z0, z1] = s.def.zone;
            if (u >= x0 && u <= x1 && v >= z0 && v <= z1 && Math.abs(u) + v < best) { best = Math.abs(u) + v; nearSite = s; }
        }
        return !!nearSite;
    }
    function enter() {
        if (!nearSite || play) return;
        const s = nearSite, cam = camEntity;
        const from = cam ? {eye: cam.getPosition().clone(), at: cam.getPosition().clone().add(cam.forward.clone().mulScalar(3)), fov: cam.camera.fov} : null;
        play = {site: s, phase: "idle", say: "", busy: false, glide: from ? 0 : 1, from, shown: balance(), flash: 0};
        s.rig.enter?.(play);
        const m = s.node.getWorldTransform(), light = s.rig.light || [0, 2.2, 1.6];
        lamp.setPosition(m.transformPoint(new Vec3(...light))); lamp.enabled = true;
        hud.show();
        sound("cardClick");
    }
    function key(e) {
        if (!play) return false;
        e.preventDefault();
        const k = e.code;
        if (e.repeat && !k.startsWith("Arrow")) return true;
        if (k === "Escape" || k === "KeyQ") leave();
        else if (k === "Space" || k === "Enter") go();
        else play.site.rig.key?.(k, play);
        return true;
    }
    function tick(dt) {
        time += dt;
        for (const s of sites) if (s.rig) s.rig.update(dt, time, play?.site === s);
        if (!play) return;
        const p = play, s = p.site, m = MACHINES[s.id];
        if (p.glide < 1) p.glide = Math.min(1, p.glide + dt / .7);
        if (p.phase === "show" && s.rig.done()) landed(p);
        if (p.flash > 0) p.flash = Math.max(0, p.flash - dt);
        if (p.phase !== "aim" && p.phase !== "sending" && p.phase !== "show") p.shown = p.after != null && p.phase === "result" ? p.after : balance();
        const label = p.busy ? "Please wait…" : p.phase === "aim" ? s.rig.action : p.phase === "show" || p.phase === "sending" ? s.rig.action : p.phase === "result" ? "Play again · " + m.price : "Play · " + m.price + " tickets";
        hud.set({
            balance: p.shown, title: m.title + " · " + m.price + " tickets",
            say: p.say || s.rig.say?.(p) || m.hint, go: label,
            disabled: p.busy || p.phase === "sending" || p.phase === "show" || (p.phase === "aim" && s.rig.ready && !s.rig.ready()),
            hot: p.phase === "idle" || p.phase === "result" || (p.phase === "aim" && !!s.rig.ready?.()),
            choices: s.rig.choices?.(p) || null,
            power: s.rig.power?.(p) || null,
            card: s.rig.card?.(p) || null
        });
    }
    return {
        loaded, blockBoxes, sites, near, enter, key, tick, view,
        get active() { return !!play; },
        get title() { const m = MACHINES[nearSite?.id]; return m ? m.title + " • " + m.price + " tickets" : ""; },
        destroy() { hud.destroy(); root.destroy(); owned.forEach(o => o.destroy?.()); }
    };
}
