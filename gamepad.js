// Game controller support (Xbox, PlayStation, Switch Pro and other pads) through the browser's
// Gamepad API. Browsers only reveal a pad once a button on it is pressed while the page has
// focus, so nothing shows until then. Using the pad switches on-screen wording to its buttons;
// moving the mouse or pressing a key switches back.
//
// Like touch-controls.js this module only gathers input; booth.js decides what it means:
//   move {x,y}  left stick, -1..1 (y down is backward). At a counter it aims too.
//   look {x,y}  right stick, -1..1. Turns the view while walking, moves the aim at a counter.
//   poll()      read the pad once per frame; fires the handlers on button edges.
// Handlers: action(down) A or RT (the left mouse button), confirm() A or Menu (OK on a card),
// zoom(down) LT, reload() X, mode() Y, back() B, tab(dir) LB / RB, music() View,
// hurry() left stick click, change(active).

const DEAD = .18;
// Radial dead zone, rescaled so the edge of the dead zone reads as 0.
function stick(x, y) {
    const m = Math.hypot(x, y);
    if (m < DEAD) return [0, 0];
    const n = Math.min(1, m), k = (n - DEAD) / (1 - DEAD) / m;
    return [x * k, y * k];
}

// Standard-mapping button indices.
const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7, VIEW = 8, MENU = 9, L3 = 10;

// Button names as printed on each family of pad, by position in the standard mapping.
const NAMES = {
    xbox: { a: "A", b: "B", x: "X", y: "Y", lb: "LB", rb: "RB", lt: "LT", rt: "RT", view: "View", menu: "Menu", l3: "L3" },
    playstation: { a: "✕", b: "○", x: "□", y: "△", lb: "L1", rb: "R1", lt: "L2", rt: "R2", view: "Share", menu: "Options", l3: "L3" },
    // Nintendo prints B on the bottom button and A on the right one.
    nintendo: { a: "B", b: "A", x: "Y", y: "X", lb: "L", rb: "R", lt: "ZL", rt: "ZR", view: "−", menu: "+", l3: "L-stick click" }
};
function family(id) {
    if (/045e|xbox|xinput/i.test(id)) return "xbox";
    if (/054c|playstation|dualshock|dualsense|wireless controller/i.test(id)) return "playstation";
    if (/057e|nintendo|pro controller|joy-con/i.test(id)) return "nintendo";
    return "xbox";
}

// Swap mouse and keyboard wording for the pad's buttons.
export function padText(text, n = NAMES.xbox) {
    return String(text)
        .replace(/\bHold RMB to (zoom|use the iron sights|aim down the sights)/g, `Hold ${n.lt} to $1`)
        .replace(/\bHold LMB and drag the mouse back\b/g, `Hold ${n.rt} and pull the right stick down`)
        .replace(/\bhold the left mouse button\b/g, `hold ${n.rt}`)
        .replace(/\bthe left mouse button\b/g, n.rt)
        .replace(/\bdrag (the mouse )?back\b/g, "pull the stick down")
        .replace(/\bAim with the mouse\b/g, "Aim with the right stick")
        .replace(/\bMove the mouse to\b/g, "Use the right stick to")
        .replace(/\bwith the mouse\b/g, "with the right stick")
        .replace(/\bLMB\b/g, n.rt)
        .replace(/\bRMB\b/g, n.lt)
        .replace(/\bR · Reload/g, `${n.x} · Reload`)
        .replace(/\bM · Music/g, `${n.view} · Music`)
        .replace(/\b1 Semi · 2 Burst · 3 Automatic\b/g, `${n.y} · Fire mode`)
        .replace(/\bE to\b/g, `${n.a} to`)
        .replace(/\bEsc to step away\b/g, `${n.b} to step away`)
        .replace(/\bEsc steps away\b/g, `${n.b} steps away`)
        .replace(/\bEsc closes\b/g, `${n.b} closes`);
}
// A how-to-play card's [key, text] rows, reworded for the pad.
export function padRules(kind, rules, n = NAMES.xbox) {
    if (kind === "welcome") return [
        ["Left stick", `Walk. Click it in (${n.l3}) to hurry`],
        ["Right stick", "Look around"],
        [n.a, "Play the booth you are nearest"],
        [n.y, "Your Prize Locker"],
        [n.view, "Music on or off"]];
    const keys = { "Mouse": "Right stick", "W A S D": "Left stick", "E": n.a, "M": n.view, "LMB": n.rt, "RMB": n.lt, "R": n.x, "1 · 2 · 3": n.y };
    const rows = rules.map(([key, text]) => [keys[key] ?? key, key === "1 · 2 · 3" ? "Switch between semi, three-shot burst and automatic" : padText(text, n)]);
    return [["Aim", `Right stick (the left one works too). ${n.a} does what ${n.rt} does`], ...rows];
}

export function mountGamepad(handlers) {
    let active = false, index = -1, names = NAMES.xbox;
    const prev = [];
    let ltDown = false, rtDown = false;
    const api = {
        get active() { return active; },
        get connected() { return index >= 0; },
        get names() { return names; },
        move: { x: 0, y: 0 },
        look: { x: 0, y: 0 },
        poll, rumble, destroy
    };
    function setActive(on) {
        if (on === active) return;
        active = on;
        if (!on) release();
        handlers.change?.(on);
    }
    // Let go of anything held, so a dropped pad or a switch to the mouse never leaves a trigger stuck.
    function release() {
        api.move.x = api.move.y = api.look.x = api.look.y = 0;
        if (rtDown || prev[A]) handlers.action?.(false);
        if (ltDown) handlers.zoom?.(false);
        rtDown = ltDown = false;
        prev.length = 0;
    }
    function pads() {
        try { return [...(navigator.getGamepads?.() ?? [])].filter(p => p && p.connected !== false); } catch { return []; }
    }
    // Real mouse movement or a key press hands the wording back to mouse and keyboard.
    let mouseTravel = 0;
    const onMouse = e => {
        if (!active || e.pointerType !== "mouse") return;
        mouseTravel += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0);
        if (mouseTravel > 40) setActive(false);
    };
    const onKey = () => setActive(false);
    const onTouch = e => { if (e.pointerType === "touch" || e.pointerType === "pen") setActive(false); };
    const onGone = e => { if (e.gamepad.index === index) { release(); index = -1; setActive(false); } };
    window.addEventListener("pointermove", onMouse, true);
    window.addEventListener("pointerdown", onTouch, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("gamepaddisconnected", onGone);

    const pressed = (b, at = .5) => !!b && (b.pressed || b.value > at);
    function poll() {
        const list = pads();
        if (!list.length) { if (index >= 0) { release(); index = -1; setActive(false); } return; }
        // Follow whichever pad was used last.
        let pad = list.find(p => p.index === index) ?? list[0];
        for (const p of list) if (p.index !== index && p.buttons.some(b => pressed(b))) { pad = p; release(); break; }
        if (pad.index !== index) { index = pad.index; names = NAMES[family(pad.id)]; }
        const ax = pad.axes, bt = pad.buttons;
        const [mx, my] = stick(ax[0] ?? 0, ax[1] ?? 0), [lx, ly] = stick(ax[2] ?? 0, ax[3] ?? 0);
        // Triggers are analog: press past 35%, let go below 25%.
        const lt = bt[LT] ? bt[LT].value > (ltDown ? .25 : .35) || bt[LT].pressed : false;
        const rt = bt[RT] ? bt[RT].value > (rtDown ? .25 : .35) || bt[RT].pressed : false;
        const down = bt.map(b => pressed(b));
        const used = mx || my || lx || ly || lt || rt || down.some(Boolean);
        if (used && !active) { mouseTravel = 0; setActive(true); }
        if (!active) { prev.length = 0; return; }
        api.move.x = mx; api.move.y = my; api.look.x = lx; api.look.y = ly;
        const edge = i => down[i] && !prev[i];
        // A and RT are both the left mouse button; it stays held until both are let go.
        const wasHeld = rtDown || !!prev[A], nowHeld = rt || down[A];
        if (nowHeld && !wasHeld) handlers.action?.(true, { trigger: rt && !down[A] });   // trigger: RT alone, which fires a carried BB gun
        else if (!nowHeld && wasHeld) handlers.action?.(false);
        rtDown = rt;
        if (lt !== ltDown) { ltDown = lt; handlers.zoom?.(lt); }
        if (edge(B)) handlers.back?.();
        if (edge(X)) handlers.reload?.();
        if (edge(Y)) handlers.mode?.();
        if (edge(A) || edge(MENU)) handlers.confirm?.();
        if (edge(VIEW)) handlers.music?.();
        if (edge(LB)) handlers.tab?.(-1);
        if (edge(RB)) handlers.tab?.(1);
        if (edge(L3)) handlers.hurry?.();
        // The d-pad picks what you hold out on the midway (midway-toys.js): left the BB gun, right the skateboard, down to walk.
        if (edge(12)) handlers.dpad?.("up");
        if (edge(13)) handlers.dpad?.("down");
        if (edge(14)) handlers.dpad?.("left");
        if (edge(15)) handlers.dpad?.("right");
        for (let i = 0; i < down.length; i++) prev[i] = down[i];
    }
    function rumble(strong, weak, ms) {
        if (!active || index < 0) return;
        const pad = pads().find(p => p.index === index);
        try { pad?.vibrationActuator?.playEffect?.("dual-rumble", { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => { }); } catch { }
    }
    function destroy() {
        window.removeEventListener("pointermove", onMouse, true);
        window.removeEventListener("pointerdown", onTouch, true);
        window.removeEventListener("keydown", onKey, true);
        window.removeEventListener("gamepaddisconnected", onGone);
    }
    return api;
}
