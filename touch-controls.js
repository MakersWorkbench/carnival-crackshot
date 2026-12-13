// Touch controls for phones and tablets (landscape): a move stick on the left, a look/aim
// stick on the right, ACTION (the left mouse button) and ZOOM (the right mouse button).
// Turns itself on for touch screens and off again when a mouse is used, so desktop play is
// unchanged. ?touch=1 forces it on (handy for testing on a desktop) and ?touch=0 forces it off.
//
// The module only gathers input; booth.js decides what it means at the moment:
//   move  {x,y}  left stick, -1..1 (y down is backward). At a counter it aims too.
//   look  {x,y}  right stick, -1..1. Turns the view while walking, moves the aim at a counter.
//   takeDrag()   pixels dragged on the open screen or while holding ACTION since the last call.
// Every touch handled here stops at this layer, so the page's mouse listeners never see it.

const STYLE = `
html.touch-mode,html.touch-mode body{overscroll-behavior:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
html.touch-mode canvas{touch-action:none}
#touch-root{position:fixed;inset:0;z-index:2;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;
  --l:env(safe-area-inset-left,0px);--r:env(safe-area-inset-right,0px);--b:env(safe-area-inset-bottom,0px);--t:env(safe-area-inset-top,0px);
  --stick:clamp(96px,30vmin,132px);--fire:clamp(74px,22vmin,96px);--small:clamp(48px,14vmin,60px);
  font:700 13px system-ui,-apple-system,sans-serif;color:#fff3d6}
#touch-root[hidden]{display:none}
#touch-root .zone{position:absolute;left:0;bottom:0;width:42%;height:72%}
#touch-root .base{position:absolute;width:var(--stick);height:var(--stick);margin:calc(var(--stick)/-2) 0 0 calc(var(--stick)/-2);border-radius:50%;
  background:radial-gradient(circle,#2318170d 0,#23181759 70%);box-shadow:inset 0 0 0 2px #f9ca85aa,0 0 0 1px #21150a66;pointer-events:none;transition:opacity .2s}
#touch-root .knob{position:absolute;left:50%;top:50%;width:44%;height:44%;margin:-22% 0 0 -22%;border-radius:50%;
  background:radial-gradient(circle at 40% 35%,#fff3d6,#d9a64e 55%,#8e5a24);box-shadow:0 3px 8px #000a,inset 0 0 0 2px #7a4a1a}
#touch-root .base.idle{opacity:.55}
#touch-root .arrows{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
#touch-root .arrows path{fill:#f9ca85;opacity:.6;stroke:#21150a;stroke-width:1.5;stroke-linejoin:round;transition:opacity .12s,fill .12s}
#touch-root .arrows path.lit{fill:#fff3d6;opacity:1}
#touch-root .move{left:calc(var(--l) + 28px + var(--stick)/2);top:calc(100% - var(--b) - 22px - var(--stick)/2)}
#touch-root .look{right:calc(var(--r) + 40px + var(--fire));bottom:calc(var(--b) + 22px);margin:0;pointer-events:auto}
#touch-root button{position:absolute;display:grid;place-items:center;padding:0;border-radius:50%;border:2px solid #f9ca85;color:#fff0d0;
  background:radial-gradient(circle at 40% 30%,#a5493a,#78372b 60%,#4a1d16);box-shadow:0 3px 10px #000a;font:inherit;letter-spacing:.05em;
  touch-action:none;-webkit-user-select:none;user-select:none;cursor:pointer}
#touch-root button[hidden]{display:none}
#touch-root button.on{background:radial-gradient(circle at 40% 30%,#ffe08a,#e0a43a 60%,#9a6418);color:#3b1310;border-color:#fff3d6}
#touch-root button:active,#touch-root button.down{filter:brightness(1.25);transform:scale(.95)}
#touch-root .action{right:calc(var(--r) + 22px);bottom:calc(var(--b) + 22px);width:var(--fire);height:var(--fire);font-size:15px}
#touch-root .zoom{right:calc(var(--r) + 22px + (var(--fire) - var(--small))/2);bottom:calc(var(--b) + 36px + var(--fire));width:var(--small);height:var(--small);font-size:11px}
#touch-root .reload{right:calc(var(--r) + 36px + var(--fire));bottom:calc(var(--b) + 30px + var(--stick));width:var(--small);height:var(--small);font-size:10px}
#touch-root .modes[hidden]{display:none}
#touch-root .modes{position:absolute;left:calc(var(--l) + 16px);bottom:calc(var(--b) + 34px + var(--stick));display:flex;gap:6px}
#touch-root .modes button{position:static;width:auto;height:36px;padding:0 12px;border-radius:18px;font-size:11px}
#touch-root .tools{position:absolute;left:calc(var(--l) + 16px);top:calc(var(--t) + 58px);display:flex;flex-direction:column;gap:8px}
#touch-root .tools button{position:static;width:40px;height:40px;font-size:17px;background:#231817e0;border-width:1px;border-color:#a7814e}
#touch-root .tools button.off{opacity:.55;text-decoration:line-through}
#touch-root .tools button.bag{font:800 11px system-ui,sans-serif;letter-spacing:.04em}
.touch-tip{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 10px);transform:translateX(-50%);z-index:4;max-width:min(520px,80vw);
  padding:9px 16px;border-radius:8px;background:#231817f2;border:1px solid #d9a64e;color:#ffebc9;font:600 14px/1.35 system-ui,-apple-system,sans-serif;
  text-align:center;box-shadow:0 6px 20px #000a}
.touch-tip[hidden],.rotate-hint[hidden]{display:none}
.rotate-hint{position:fixed;inset:0;z-index:20;display:none;place-items:center;align-content:center;gap:18px;text-align:center;padding:24px;
  background:#1a0c0af2;color:#ffebc9;font:700 20px/1.35 Georgia,serif}
.rotate-hint .phone{width:54px;height:92px;border:4px solid #d9a64e;border-radius:12px;margin:0 auto;animation:turn 2.2s ease-in-out infinite}
@keyframes turn{0%,25%{transform:rotate(0)}55%,100%{transform:rotate(-90deg)}}
@media (orientation:portrait) and (max-width:599px){html.touch-mode .rotate-hint{display:grid}}
@media (prefers-reduced-motion:reduce){.rotate-hint .phone{animation:none;transform:rotate(-90deg)}}
`;

// Four arrows around the rim of each stick; the one being pushed toward lights up.
const ARROWS = `<svg class="arrows" viewBox="0 0 100 100" aria-hidden="true">
<path data-dir="up" d="M50 3 L60 15 L40 15 Z"/><path data-dir="down" d="M50 97 L60 85 L40 85 Z"/>
<path data-dir="left" d="M3 50 L15 40 L15 60 Z"/><path data-dir="right" d="M97 50 L85 40 L85 60 Z"/></svg>`;
const DEAD = .14;
// Stick deflection with a small dead zone, rescaled so the edge of the dead zone reads as 0.
function deflect(dx, dy, radius) {
    let x = dx / radius, y = dy / radius;
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    const n = Math.min(1, m);
    if (n < DEAD) return { x: 0, y: 0, knobX: x, knobY: y };
    const k = (n - DEAD) / (1 - DEAD) / n;
    return { x: x * k, y: y * k, knobX: x, knobY: y };
}

export const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
// Phones and tablets get lighter graphics (see booth.js). ?lite=1 or ?lite=0 overrides the guess.
export const lowPower = (() => {
    const lite = new URLSearchParams(location.search).get("lite");
    if (lite === "1" || lite === "0") return lite === "1";
    return matchMedia("(pointer:coarse)").matches && !matchMedia("(pointer:fine)").matches;
})();
const isPhoneIOS =/iPhone|iPod/.test(navigator.userAgent);
const standalone = () => navigator.standalone === true || matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches;

// Swap mouse and keyboard wording for the touch buttons. `verb` is what ACTION says right now.
export function touchText(text, verb = "ACTION") {
    return String(text)
        .replace(/\bHold RMB to (zoom|use the iron sights|aim down the sights)/g, "Tap ZOOM to $1")
        .replace(/\bHold LMB and drag the mouse back\b/g, `Hold ${verb} and slide your thumb down`)
        .replace(/\bhold the left mouse button\b/g, `hold ${verb}`)
        .replace(/\bthe left mouse button\b/g, verb)
        .replace(/\bdrag (the mouse )?back\b/g, "slide down")
        .replace(/\bAim with the mouse\b/g, "Aim with either stick")
        .replace(/\bLMB\b/g, verb)
        .replace(/\bRMB to zoom\b/g, "ZOOM to zoom in")
        .replace(/\bRMB\b/g, "ZOOM")
        .replace(/\bE to\b/g, "PLAY to")
        .replace(/\bEsc to step away\b/g, "Step away (top right) to leave")
        .replace(/\bEsc steps away( from the counter)?/g, "Step away (top right) leaves the counter")
        .replace(/\bEsc closes\b/g, "OK closes");
}
const KEY_NAMES = { "Mouse": "Look", "W A S D": "Walk", "E": "PLAY", "M": "♪", "RMB": "ZOOM", "R": "RELOAD", "1 · 2 · 3": "SEMI · BURST · AUTO" };
// A how-to-play card's [key, text] rows, reworded for touch.
export function touchRules(kind, rules, verb) {
    if (kind === "welcome") return [
        ["Left stick", "Push the way you want to go. Walking forward, the view turns to follow. Push to the rim to hurry"],
        ["Right stick", "Look around. You can also drag anywhere on the screen"],
        ["PLAY", "Appears when you reach a booth: tap it to step up"],
        ["BAG", "Your Prize Locker: stuffies, prizes, tickets and profile"],
        ["♪", "Music on or off"]];
    // ZOOM is a toggle on touch, so its "Hold to ..." rows read "Tap to ... (tap again to stop)".
    const rows = rules.map(([key, text]) => [key === "LMB" ? verb : KEY_NAMES[key] ?? key,
        key === "RMB" ? touchText(text, verb).replace(/^Hold to (.*)$/, "Tap to $1 (tap again to stop)") : touchText(text, verb)]);
    return [["Aim", "Either stick, or drag the screen. You can also slide your thumb while holding " + verb], ...rows];
}

export function mountTouchControls(handlers) {
    const params = new URLSearchParams(location.search);
    const forced = params.get("touch");
    const fine = matchMedia("(pointer:fine)"), coarse = matchMedia("(pointer:coarse)");
    let active = forced === "1" ? true : forced === "0" ? false : coarse.matches || (navigator.maxTouchPoints > 0 && !fine.matches);

    const style = document.createElement("style");
    style.textContent = STYLE;
    document.head.append(style);
    const root = document.createElement("div");
    root.id = "touch-root";
    root.hidden = true;
    root.innerHTML = `
<div class="zone" data-role="move"></div>
<div class="base move idle">${ARROWS}<div class="knob"></div></div>
<div class="base look idle" data-role="look">${ARROWS}<div class="knob"></div></div>
<button class="action" data-role="action" hidden>FIRE</button>
<button class="zoom" data-role="zoom" hidden aria-pressed="false">ZOOM</button>
<button class="reload" data-role="reload" hidden>RELOAD</button>
<div class="modes" hidden><button data-role="mode" data-mode="0">SEMI</button><button data-role="mode" data-mode="1">BURST</button><button data-role="mode" data-mode="2">AUTO</button></div>
<div class="tools"><button data-role="bag" class="bag" title="Prize Locker" aria-label="Prize Locker">BAG</button><button data-role="music" title="Music on or off" aria-label="Music">♪</button><button data-role="fullscreen" title="Full screen" aria-label="Full screen" hidden>⛶</button></div>`;
    document.body.append(root);
    const tip = document.createElement("div");
    tip.className = "touch-tip";
    tip.hidden = true;
    document.body.append(tip);
    const rotate = document.createElement("div");
    rotate.className = "rotate-hint";
    rotate.innerHTML = `<div class="phone"></div><div>Turn your phone sideways to play</div>`;
    document.body.append(rotate);
    if (active) document.documentElement.classList.add("touch-mode");

    const q = s => root.querySelector(s);
    const moveBase = q(".base.move"), moveKnob = moveBase.querySelector(".knob");
    const lookBase = q(".base.look"), lookKnob = lookBase.querySelector(".knob");
    const actionButton = q(".action"), zoomButton = q(".zoom"), reloadButton = q(".reload"), modes = q(".modes");
    const musicButton = q('[data-role="music"]'), fullButton = q('[data-role="fullscreen"]');
    const fullscreenOk = !isPhoneIOS && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);

    const api = {
        get active() { return active; },
        move: { x: 0, y: 0 },
        look: { x: 0, y: 0 },
        zoom: false,
        takeDrag() { const d = [drag.x, drag.y]; drag.x = drag.y = 0; return d; },
        setZoom(on) { api.zoom = on; zoomButton.classList.toggle("on", on); zoomButton.setAttribute("aria-pressed", String(on)); },
        update, destroy
    };
    const drag = { x: 0, y: 0 };
    const touches = new Map();   // pointerId -> {role, x, y, ox, oy}

    function setActive(on) {
        if (on === active) return;
        active = on;
        document.documentElement.classList.toggle("touch-mode", on);
        if (!on) releaseAll();
        handlers.change?.(on);
    }
    function releaseAll() {
        for (const [id, t] of touches) end(id, t);
        touches.clear();
        drag.x = drag.y = 0;
        api.setZoom(false);
    }
    // Any touch switches the controls on; real mouse movement switches them off again.
    let mouseTravel = 0;
    const onWindowDown = e => {
        if (forced) return;
        if (e.pointerType === "touch" || e.pointerType === "pen") { mouseTravel = 0; setActive(true); }
        else if (e.pointerType === "mouse") setActive(false);
    };
    const onWindowMove = e => {
        if (forced || !active || e.pointerType !== "mouse") return;
        mouseTravel += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0);
        if (mouseTravel > 40) setActive(false);
    };
    window.addEventListener("pointerdown", onWindowDown, true);
    window.addEventListener("pointermove", onWindowMove, true);
    // iOS Safari ignores user-scalable=no for pinches: stop its gesture events instead.
    const stopGesture = e => { if (active) e.preventDefault(); };
    document.addEventListener("gesturestart", stopGesture);
    document.addEventListener("dblclick", stopGesture);

    const radius = () => moveBase.offsetWidth / 2 || 60;
    function homeMove() {
        moveBase.style.left = moveBase.style.top = "";
        moveKnob.style.transform = "";
        moveBase.classList.add("idle");
    }
    function begin(e) {
        if (!active) return;
        e.preventDefault();
        e.stopPropagation();
        handlers.gesture?.();
        const el = e.target.closest?.("[data-role]");
        const role = el?.dataset.role ?? "drag";
        // A second finger on a stick that is already held drags the screen instead.
        const busy = [...touches.values()].some(t => t.role === role);
        const t = { role: busy && (role === "move" || role === "look") ? "drag" : role, x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY };
        try { root.setPointerCapture(e.pointerId); } catch { }
        touches.set(e.pointerId, t);
        if (t.role === "move") {
            // The move stick floats: it centres under the thumb wherever the left side is touched.
            const r = radius(), b = root.getBoundingClientRect();
            t.ox = Math.max(r + 8, Math.min(b.width * .42 - r, e.clientX));
            t.oy = Math.max(b.height * .28 + r, Math.min(b.height - r - 8, e.clientY));
            moveBase.style.left = t.ox + "px"; moveBase.style.top = t.oy + "px";
            moveBase.classList.remove("idle");
            stick(t);
        } else if (t.role === "look") {
            const box = lookBase.getBoundingClientRect();
            t.ox = box.left + box.width / 2; t.oy = box.top + box.height / 2;
            lookBase.classList.remove("idle");
            stick(t);
        } else if (t.role === "action") {
            actionButton.classList.add("down");
            handlers.action?.(true);
        } else if (t.role === "zoom") {
            api.setZoom(!api.zoom);
            handlers.zoom?.(api.zoom);
        } else if (t.role === "reload") handlers.reload?.();
        else if (t.role === "mode") handlers.mode?.(Number(el.dataset.mode));
        else if (t.role === "music") handlers.music?.();
        else if (t.role === "bag") handlers.bag?.();
        else if (t.role === "fullscreen") goFullscreen();
    }
    function stick(t) {
        const d = deflect(t.x - t.ox, t.y - t.oy, radius());
        const target = t.role === "move" ? api.move : api.look, knob = t.role === "move" ? moveKnob : lookKnob;
        target.x = d.x; target.y = d.y;
        knob.style.transform = `translate(${(d.knobX * 100 / .88).toFixed(1)}%,${(d.knobY * 100 / .88).toFixed(1)}%)`;
        light(t.role === "move" ? moveBase : lookBase, d.x, d.y);
    }
    function light(base, x, y) {
        for (const p of base.querySelectorAll(".arrows path")) {
            const dir = p.dataset.dir;
            const v = dir === "up" ? -y : dir === "down" ? y : dir === "left" ? -x : x;
            p.classList.toggle("lit", v > .3);
        }
    }
    function moved(e) {
        const t = touches.get(e.pointerId);
        if (!t) return;
        e.preventDefault();
        e.stopPropagation();
        const dx = e.clientX - t.x, dy = e.clientY - t.y;
        t.x = e.clientX; t.y = e.clientY;
        if (t.role === "move" || t.role === "look") stick(t);
        else if (t.role === "drag" || t.role === "action") { drag.x += dx; drag.y += dy; }
    }
    function end(id, t) {
        if (t.role === "move") { api.move.x = api.move.y = 0; homeMove(); light(moveBase, 0, 0); }
        else if (t.role === "look") { api.look.x = api.look.y = 0; lookKnob.style.transform = ""; lookBase.classList.add("idle"); light(lookBase, 0, 0); }
        else if (t.role === "action") { actionButton.classList.remove("down"); handlers.action?.(false); }
    }
    function finish(e) {
        const t = touches.get(e.pointerId);
        if (!t) return;
        e.preventDefault();
        e.stopPropagation();
        touches.delete(e.pointerId);
        end(e.pointerId, t);
        if (e.type === "pointerup") handlers.gesture?.();   // iOS unlocks audio on the touch's end
    }
    root.addEventListener("pointerdown", begin);
    root.addEventListener("pointermove", moved);
    root.addEventListener("pointerup", finish);
    root.addEventListener("pointercancel", finish);
    root.addEventListener("lostpointercapture", finish);
    root.addEventListener("contextmenu", e => e.preventDefault());

    function goFullscreen() {
        const el = document.documentElement;
        const request = el.requestFullscreen || el.webkitRequestFullscreen;
        if (!request || document.fullscreenElement || document.webkitFullscreenElement) return;
        Promise.resolve(request.call(el, { navigationUI: "hide" })).then(() => screen.orientation?.lock?.("landscape")).catch(() => { });
    }

    // One-time tip once the midway opens: iPhone Safari has no full screen for pages, but a
    // home-screen copy runs without the browser bars.
    let tipShown = false, tipTimer = 0;
    const tipKey = "carnival-crackshot.touchTip";
    function maybeTip() {
        if (tipShown) return;
        tipShown = true;
        let seen = false;
        try { seen = localStorage.getItem(tipKey) === "1"; } catch { }
        if (seen || standalone()) return;
        tip.textContent = isPhoneIOS ? "For full screen, tap Share, then Add to Home Screen, and play from the new icon." :
            fullscreenOk ? "Tap ⛶ (top left) to play full screen." : "";
        if (!tip.textContent) return;
        tip.hidden = false;
        try { localStorage.setItem(tipKey, "1"); } catch { }
        const hide = () => { tip.hidden = true; clearTimeout(tipTimer); };
        tip.addEventListener("pointerdown", hide, { once: true });
        tipTimer = setTimeout(hide, 9000);
    }

    // view: {show, verb (ACTION label or null), zoom, reload, mode (null or 0-2), music}
    let last = "";
    function update(view) {
        const show = active && view.show;
        if (root.hidden === show) {
            root.hidden = !show;
            if (!show) releaseAll();
            else maybeTip();
        }
        if (!show) return;
        const key = [view.verb, view.zoom, view.reload, view.mode, view.music].join("|");
        if (key === last) return;
        last = key;
        actionButton.hidden = !view.verb;
        if (view.verb && actionButton.textContent !== view.verb) actionButton.textContent = view.verb;
        if (!view.verb && touches.size) for (const [id, t] of touches) if (t.role === "action") { touches.delete(id); end(id, t); }
        zoomButton.hidden = !view.zoom;
        if (!view.zoom && api.zoom) api.setZoom(false);
        reloadButton.hidden = !view.reload;
        modes.hidden = view.mode == null;
        modes.querySelectorAll("button").forEach((b, i) => b.classList.toggle("on", i === view.mode));
        musicButton.classList.toggle("off", !view.music);
        fullButton.hidden = !fullscreenOk || standalone();
    }
    function destroy() {
        window.removeEventListener("pointerdown", onWindowDown, true);
        window.removeEventListener("pointermove", onWindowMove, true);
        document.removeEventListener("gesturestart", stopGesture);
        document.removeEventListener("dblclick", stopGesture);
        clearTimeout(tipTimer);
        root.remove(); tip.remove(); rotate.remove(); style.remove();
        document.documentElement.classList.remove("touch-mode");
    }
    return api;
}
