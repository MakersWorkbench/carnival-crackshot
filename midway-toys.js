// The two Prize Counter prizes you can use out on the midway (2026-12-13): the skateboard and the BB gun.
// 1 walks, 2 carries the BB gun, 3 rides the skateboard; each only once it is yours (wallet items, prizes.mjs).
// On touch the chips at the left do the same, and on a controller the d-pad does: left the gun, right the board,
// down to walk.
//
// Skateboard: you push off up to a good bit more than walking pace (Shift or L3 for more), and coast to a stop
// when you let go. The board is the counter's own model under your feet, turned to where you roll.
// BB gun: the counter's own model held at the hip, a dot in the middle of the view, LMB (or RT, or FIRE on touch)
// to shoot. Every BB counts down from what the wallet gave you (500 with the gun, 2,000 more per Extra BBs), and
// the count is kept on this device. A BB pops the festoon lamp it hits (a carnie screws in a new one half a
// minute later) and kicks up dust where it lands on the ground. Nothing on the midway scores: it is for fun.
//
// Models: loose copies from prize-counter.js (toyModel), taken from counter-prizes.glb (Blender,
// Assets/Booth/Prize Counter/prizes.py). Everything else here (the dot, the chips, dead lamps, sparks and
// dust) is runtime geometry and DOM.
import { Color, Entity, StandardMaterial, Vec3 } from "playcanvas";
import { bbsLeft, COUNTER_BY_ID } from "./prizes.mjs";

const BOARD_TOP = 7.6, BOARD_HURRY = 10.2, PUSH = 2.1, COAST = .9, LAMP_BACK = 30, REACH = 70;
const firedKey = handle => "crackshot.bbsFired." + String(handle || "guest").toLowerCase();

export function mountToys(app, { camera, prizeCounter, scores, audio, bulbs = [], ground = () => 0 }) {
    const items = () => scores()?.account?.wallet?.items || null;
    const owns = id => (items()?.[id] || 0) > 0;
    let mode = "walk", handle = null, fired = 0, accountAsked = 0;
    const readFired = h => { try { return Math.max(0, Number(localStorage.getItem(firedKey(h))) || 0); } catch { return 0; } };
    const saveFired = () => { try { localStorage.setItem(firedKey(handle), String(fired)); } catch { /* private mode */ } };
    const left = () => { const it = items(); return it ? bbsLeft(it, fired) : 0; };

    // ---- The DOM: the chips, the BB count, the dot and a toast ------------------------------------------------
    const host = document.createElement("div");
    document.body.append(host);
    const ui = host.attachShadow({ mode: "open" });
    ui.innerHTML = `<style>
        :host{all:initial}
        [hidden]{display:none!important}
        .chips{position:fixed;left:14px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:6px;z-index:30;
            font:700 13px/1 system-ui,Segoe UI,sans-serif;color:#fff3d0;user-select:none;-webkit-user-select:none}
        button{all:unset;cursor:pointer;display:flex;align-items:center;gap:8px;padding:7px 11px 7px 8px;border-radius:8px;
            background:rgba(14,20,51,.78);border:2px solid rgba(232,182,74,.55);box-shadow:0 3px 12px rgba(0,0,0,.35);touch-action:manipulation}
        button b{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:5px;background:#e8b64a;color:#14203d;font-size:12px}
        button.on{border-color:#ffd760;background:rgba(122,16,16,.88)}
        .count{font:600 12px/1 system-ui,Segoe UI,sans-serif;color:#ffd760;padding:2px 4px 0;font-variant-numeric:tabular-nums}
        .dot{position:fixed;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:#fff3d0;
            box-shadow:0 0 0 2px rgba(20,10,10,.65);z-index:30;pointer-events:none}
        .toast{position:fixed;left:50%;top:22%;transform:translateX(-50%);font:600 17px/1.3 system-ui,Segoe UI,sans-serif;color:#fff3d0;
            background:rgba(14,20,51,.86);border:2px solid #e8b64a;border-radius:9px;padding:8px 14px;z-index:30;pointer-events:none;
            opacity:0;transition:opacity .25s;white-space:nowrap}
        .toast.show{opacity:1}
    </style>
    <div class="chips" id="chips" hidden>
        <button id="walk"><b>1</b>Walk</button>
        <button id="gun"><b>2</b>BB gun</button>
        <button id="board"><b>3</b>Skateboard</button>
        <div class="count" id="count"></div>
    </div>
    <div class="dot" id="dot" hidden></div>
    <div class="toast" id="toast"></div>`;
    const $ = id => ui.getElementById(id);
    const el = { chips: $("chips"), walk: $("walk"), gun: $("gun"), board: $("board"), count: $("count"), dot: $("dot"), toast: $("toast") };
    const press = (button, m) => button.addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); audio.unlock?.(); select(m); });
    press(el.walk, "walk"); press(el.gun, "gun"); press(el.board, "board");
    let toastTimer = 0;
    function toast(text, seconds = 2.4) { el.toast.textContent = text; el.toast.classList.add("show"); toastTimer = seconds; }
    const shown = {};
    const show = (node, on) => { if (shown[node.id] !== on) { shown[node.id] = on; node.hidden = !on; } };
    const text = (node, v) => { if (node.textContent !== v) node.textContent = v; };

    // ---- Choosing ----------------------------------------------------------------------------------------------
    function select(next) {
        if (next === mode) next = "walk";   // pressing the one you hold again puts it away
        if (next === "gun" && !owns("bb_gun")) { toast("The BB gun is " + COUNTER_BY_ID.bb_gun.price.toLocaleString() + " tickets at the Prize Counter"); return false; }
        if (next === "board" && !owns("skateboard")) { toast("The skateboard is " + COUNTER_BY_ID.skateboard.price.toLocaleString() + " tickets at the Prize Counter"); return false; }
        if (mode === "board" && next !== "board") { vx = vz = 0; }
        mode = next;
        if (mode === "gun" && left() === 0) toast("Out of BBs · Extra BBs are at the Prize Counter");
        return true;
    }
    /** Keys 1, 2 and 3 while walking the midway. Returns true when it used the key. */
    function key(e, free) {
        if (!free || e.repeat) return false;
        const m = { Digit1: "walk", Digit2: "gun", Digit3: "board", Numpad1: "walk", Numpad2: "gun", Numpad3: "board" }[e.code];
        if (!m) return false;
        if (!owns("bb_gun") && !owns("skateboard")) return false;   // nothing to choose yet: leave the keys be
        select(m);
        return true;
    }

    // ---- Models ------------------------------------------------------------------------------------------------
    // Hidden by mesh-instance visibility, never by switching the render off (memory-trim.js).
    const seen = (entity, on) => { for (const r of entity.findComponents("render")) for (const mi of r.meshInstances) mi.visible = on; };
    let board = null, boardTilt = null, gun = null, gunKick = null;
    function models() {
        if (!board) {
            const m = prizeCounter.toyModel("skateboard");
            if (m) {
                // The prize stands on its tail, wheels toward +z. Laid flat: wheels down, nose along +z.
                board = new Entity("Ridden skateboard"); boardTilt = new Entity("Skateboard lean");
                const flat = new Entity("Skateboard flat"); flat.setLocalEulerAngles(90, 0, 0);
                flat.addChild(m.entity); boardTilt.addChild(flat); board.addChild(boardTilt);
                board.boardLift = m.d / 2; app.root.addChild(board); seen(board, false);
            }
        }
        if (!gun) {
            const m = prizeCounter.toyModel("bb_gun");
            if (m) {
                // The prize lies along +x, muzzle at +x. Turned so the muzzle points down the view (-z).
                gun = new Entity("Carried BB gun"); gunKick = new Entity("BB gun kick");
                const turn = new Entity("BB gun turn"); turn.setLocalEulerAngles(0, 90, 0);
                turn.addChild(m.entity); gunKick.addChild(turn); gun.addChild(gunKick);
                gun.setLocalScale(.6, .6, .6);
                camera.addChild(gun); seen(gun, false);
            }
        }
    }

    // ---- Riding ------------------------------------------------------------------------------------------------
    let vx = 0, vz = 0, heading = 0, lean = 0, roll = 0;
    /** One frame on the board: wx, wz is the world-space push (length up to about 1), hurry is Shift or L3. Returns the step. */
    function glide(dt, wx, wz, hurry) {
        const len = Math.hypot(wx, wz), top = hurry ? BOARD_HURRY : BOARD_TOP;
        const tx = len ? wx / Math.max(1, len) * top : 0, tz = len ? wz / Math.max(1, len) * top : 0;
        const k = 1 - Math.exp(-(len ? PUSH : COAST) * dt);
        vx += (tx - vx) * k; vz += (tz - vz) * k;
        if (Math.hypot(vx, vz) < .05 && !len) vx = vz = 0;
        return [vx * dt, vz * dt];
    }
    /** After walls and fences had their say: the speed you really kept. */
    function settle(mx, mz, dt) {
        if (dt <= 0) return;
        const ax = mx / dt, az = mz / dt;
        if (Math.abs(ax) < Math.abs(vx)) vx = ax;
        if (Math.abs(az) < Math.abs(vz)) vz = az;
    }

    // ---- Shooting ----------------------------------------------------------------------------------------------
    let kick = 0, glassMat = null, sparkMat = null, dustMat = null;
    const dead = new Map(), shards = [], spare = [];
    function makeMats() {
        if (glassMat) return;
        glassMat = new StandardMaterial(); glassMat.diffuse = new Color(.07, .065, .06); glassMat.metalness = 0; glassMat.gloss = .85; glassMat.useMetalness = true; glassMat.update();
        sparkMat = new StandardMaterial(); sparkMat.diffuse = new Color(1, .9, .6); sparkMat.emissive = new Color(1, .82, .45); sparkMat.emissiveIntensity = 3; sparkMat.update();
        dustMat = new StandardMaterial(); dustMat.diffuse = new Color(.55, .45, .32); dustMat.update();
    }
    function shard() {
        let s = shards.find(x => x.t <= 0);
        if (!s) {
            if (shards.length >= 24) s = shards.reduce((a, b) => a.t < b.t ? a : b);
            else {
                const e = new Entity("BB shard"); e.addComponent("render", { type: "box", castShadows: false, receiveShadows: false });
                app.root.addChild(e); s = { e, v: new Vec3(), t: 0 }; shards.push(s);
            }
        }
        return s;
    }
    function burst(at, mat, count, speed, size) {
        for (let i = 0; i < count; i++) {
            const s = shard();
            s.e.render.meshInstances[0].material = mat;
            s.e.setPosition(at); s.e.setLocalScale(size, size, size); s.e.enabled = true;
            s.e.setEulerAngles(Math.random() * 360, Math.random() * 360, 0);
            s.v.set((Math.random() - .5) * speed, Math.random() * speed * .8, (Math.random() - .5) * speed);
            s.t = .45 + Math.random() * .35;
        }
    }
    function lampCover() {
        let c = spare.pop();
        if (!c) {
            const e = new Entity("Blown festoon lamp"); e.addComponent("render", { type: "sphere", castShadows: false });
            e.render.meshInstances[0].material = glassMat; app.root.addChild(e); c = e;
        }
        c.enabled = true; return c;
    }
    const eye = new Vec3(), dir = new Vec3(), hit = new Vec3();
    /** One BB down the middle of the view. Returns true when the gun was out and free to fire. */
    function fire() {
        if (mode !== "gun" || !gun) return false;
        if (left() === 0) { toast("Out of BBs · Extra BBs are at the Prize Counter"); audio.fire?.(false); return true; }
        fired++; saveFired(); kick = 1; makeMats();
        audio.fire?.(false);
        eye.copy(camera.getPosition()); dir.copy(camera.forward).normalize();
        // The nearest lamp the BB passes within a lamp's width of.
        let best = -1, bestT = REACH;
        for (let i = 0; i < bulbs.length; i++) {
            if (dead.has(i)) continue;
            const b = bulbs[i], ox = b.x - eye.x, oy = b.y - eye.y, oz = b.z - eye.z;
            const t = ox * dir.x + oy * dir.y + oz * dir.z;
            if (t <= 0 || t >= bestT) continue;
            const mx = ox - dir.x * t, my = oy - dir.y * t, mz = oz - dir.z * t;
            if (mx * mx + my * my + mz * mz < .095 * .095) { best = i; bestT = t; }
        }
        // The ground (on the flat) when that is nearer than any lamp.
        const tg = dir.y < -.02 ? (ground(eye.x, eye.z) - eye.y) / dir.y : Infinity;
        if (best >= 0 && bestT < tg) {
            const b = bulbs[best], cover = lampCover();
            cover.setPosition(b.x, b.y, b.z); cover.setLocalScale(.148, .184, .148);
            dead.set(best, { cover, t: LAMP_BACK });
            hit.set(b.x, b.y, b.z); burst(hit, sparkMat, 7, 3.2, .022);
            audio.dartImpact?.(true, 2);
        } else if (tg < REACH) {
            hit.copy(dir).mulScalar(tg).add(eye); hit.y += .02; burst(hit, dustMat, 5, 1.4, .03);
        }
        return true;
    }

    // ---- Each frame --------------------------------------------------------------------------------------------
    /** s: { free, player, yaw, bob, touch, pad }. free is walking the midway with nothing else open. */
    function tick(dt, s) {
        const sb = scores();
        if (sb?.handle !== handle) { handle = sb?.handle || null; fired = readFired(handle); }
        if (handle && !sb?.account && performance.now() - accountAsked > 15000) { accountAsked = performance.now(); sb?.refreshAccount?.().catch?.(() => {}); }
        const it = items(), hasGun = (it?.bb_gun || 0) > 0, hasBoard = (it?.skateboard || 0) > 0;
        if ((mode === "gun" && !hasGun) || (mode === "board" && !hasBoard)) { mode = "walk"; vx = vz = 0; }
        if (mode !== "walk") models();

        // Chips: only what you own, only while walking the midway.
        show(el.chips, !!s.free && (hasGun || hasBoard));
        if (shown.chips) {
            show(el.gun, hasGun); show(el.board, hasBoard);
            el.walk.classList.toggle("on", mode === "walk"); el.gun.classList.toggle("on", mode === "gun"); el.board.classList.toggle("on", mode === "board");
            const bbs = left();
            show(el.count, hasGun);
            text(el.count, bbs.toLocaleString() + (bbs === 1 ? " BB" : " BBs") + (mode === "gun" ? (s.touch ? " · tap FIRE" : s.pad ? " · RT fires" : " · LMB fires") : ""));
            const keyHints = !s.touch && !s.pad;
            for (const b of [el.walk, el.gun, el.board]) b.firstChild.hidden = !keyHints;
        }
        show(el.dot, !!s.free && mode === "gun");
        if (toastTimer > 0 && (toastTimer -= dt) <= 0) el.toast.classList.remove("show");

        // The board under your feet.
        if (board) {
            const on = !!s.free && mode === "board";
            seen(board, on);
            if (on) {
                const speed = Math.hypot(vx, vz);
                if (speed > .4) {
                    const want = Math.atan2(vx, vz);
                    let d = want - heading; d = Math.atan2(Math.sin(d), Math.cos(d));
                    const turn = d * Math.min(1, dt * 6);
                    heading += turn;
                    lean += ((-turn / Math.max(dt, 1e-3)) * Math.min(1, speed / 6) * 4 - lean) * Math.min(1, dt * 5);
                } else lean *= Math.max(0, 1 - dt * 5);
                roll += dt * speed;
                const p = s.player;
                board.setPosition(p.x + Math.sin(heading) * .08, ground(p.x, p.z) + board.boardLift + .004, p.z + Math.cos(heading) * .08);
                board.setEulerAngles(0, heading * 180 / Math.PI, 0);
                boardTilt.setLocalEulerAngles(Math.sin(roll * 3.1) * .25 * Math.min(1, speed / 3), 0, Math.max(-9, Math.min(9, lean)));
            }
        }
        // The gun at the hip, swaying with your stride and kicking on each shot.
        if (gun) {
            const on = !!s.free && mode === "gun";
            seen(gun, on);
            kick = Math.max(0, kick - dt * 7);
            if (on) {
                const sway = .006, bob = s.bob || 0;
                gun.setLocalPosition(.2 + Math.sin(bob) * sway, -.21 + Math.cos(bob * 1.3) * sway, -.66 + kick * .04);
                gunKick.setLocalEulerAngles(kick * 6, -1.5, 0);
            }
        }
        // Sparks and dust fall; blown lamps come back.
        for (const sh of shards) {
            if (sh.t <= 0) continue;
            sh.t -= dt;
            if (sh.t <= 0) { sh.e.enabled = false; continue; }
            sh.v.y -= 9.8 * dt;
            const p = sh.e.getPosition();
            sh.e.setPosition(p.x + sh.v.x * dt, Math.max(ground(p.x, p.z), p.y + sh.v.y * dt), p.z + sh.v.z * dt);
        }
        for (const [i, d] of dead) if ((d.t -= dt) <= 0) { d.cover.enabled = false; spare.push(d.cover); dead.delete(i); }
    }

    function destroy() {
        host.remove();
        for (const e of [board, gun, ...shards.map(s => s.e), ...spare, ...[...dead.values()].map(d => d.cover)]) e?.destroy();
        for (const m of [glassMat, sparkMat, dustMat]) m?.destroy();
    }

    return {
        key, select, fire, tick, glide, settle, destroy,
        get mode() { return mode; },
        get riding() { return mode === "board"; },
        get carrying() { return mode === "gun"; },
        /** The eye sits a board's height higher while riding. */
        get rise() { return mode === "board" ? .11 : 0; },
        get owned() { const it = items(); return { bb_gun: (it?.bb_gun || 0) > 0, skateboard: (it?.skateboard || 0) > 0 }; },
        get bbs() { return left(); },
        get popped() { return dead.size; }
    };
}
