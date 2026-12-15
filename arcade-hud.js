// The overlay for the physical Ticket Arcade machines (arcade-host.js). Unlike big-top-controls.js there is no
// canvas playfield: the machine itself is the screen, so the overlay is only a frame around the view. It has a
// ticket count, the machine's name and price, a Leave button, one line of help, optional choice buttons
// (a colour, a horse) and the big action button. Pointer events on the open middle go to the machine.
export function arcadeHud({onGo, onLeave, onChoice, onPointer, onCard = () => {}}) {
    const host = document.createElement("div"), shadow = host.attachShadow({mode: "open"});
    shadow.innerHTML = `<style>
 :host{position:fixed;inset:0;display:block;z-index:99999;color:#ffedbd;font:700 16px system-ui;touch-action:none;user-select:none}
 :host([hidden]),[hidden]{display:none!important}
 #field{position:absolute;inset:0;cursor:crosshair;background:radial-gradient(ellipse at center,transparent 58%,#12081488 100%)}
 header,footer{position:absolute;left:2%;right:2%;display:flex;gap:8px;align-items:center;pointer-events:none}
 header{top:8px;justify-content:space-between}
 footer{bottom:10px;justify-content:center;flex-wrap:wrap}
 button{pointer-events:auto;cursor:pointer;border:none}
 .tag{background:#1d142cf2;border:1px solid #f1bd6c;border-radius:8px;padding:7px 13px;text-align:center}
 #balance{min-width:9ch;font-variant-numeric:tabular-nums;transition:color .2s,transform .2s}
 #balance.up{color:#9dffb0;transform:scale(1.12)}
 #title{font:400 clamp(17px,2.6vh,26px)/1 Sancreek,Georgia,serif;color:#ffd760;letter-spacing:.5px;padding:8px 18px}
 #say{font-size:clamp(12px,2vh,18px);max-width:62%;white-space:pre-line}
 #go{background:linear-gradient(#ffe07a,#f5a623);color:#221328;border-radius:14px;font:900 clamp(15px,2.2vw,22px) system-ui;padding:12px 22px;box-shadow:0 3px 0 #9a5b10,0 0 18px #ffc94d66}
 #go:active{transform:translateY(2px);box-shadow:0 1px 0 #9a5b10}
 #go:disabled{opacity:.55;box-shadow:none}
 #go.hot{animation:pulse .9s ease-in-out infinite}
 @keyframes pulse{50%{box-shadow:0 3px 0 #9a5b10,0 0 34px #ffe07acc}}
 #leave{background:#42254e;color:#fff;border-radius:12px;padding:9px 14px;font:800 15px system-ui}
 nav{display:flex;gap:5px;pointer-events:auto}
 nav button{font:800 14px system-ui;padding:8px 11px;border-radius:10px;border:2px solid transparent;color:#fff;text-shadow:0 1px 3px #000}
 nav button[aria-pressed=true]{border-color:#fff;box-shadow:0 0 10px gold}
 #win{position:absolute;left:50%;top:22%;transform:translate(-50%,-50%) scale(.4);opacity:0;pointer-events:none;width:max-content;max-width:90vw;text-align:center;
   font:400 clamp(34px,8vh,84px)/1 Sancreek,Georgia,serif;color:#ffe27a;text-shadow:0 0 18px #ff8a00,0 4px 0 #6b1d0e;transition:transform .35s cubic-bezier(.2,1.6,.4,1),opacity .25s}
 #win.show{transform:translate(-50%,-50%) scale(1);opacity:1}
 #win.prize{color:#fff;text-shadow:0 2px 2px #170b25,0 0 8px #170b25,0 0 18px #170b25}
 #win.lose{color:#c9bfd6;text-shadow:0 3px 0 #2a1a35}
 #power{position:absolute;left:50%;bottom:calc(clamp(14px,4vh,36px) + 64px);transform:translateX(-50%);width:min(380px,64vw);text-align:center;font:600 13px system-ui,sans-serif;text-shadow:0 1px 2px #100b0a;pointer-events:none}
 #power .track{position:relative;height:16px;margin-top:4px;border-radius:9px;box-shadow:0 0 0 2px #231817,0 0 0 3px #d9a64e,0 4px 12px #0009;overflow:hidden;
   background:linear-gradient(90deg,#f6d22a 0%,#d9d52c 30%,#57c443 52%,#2aa83e 78%,#f08a24 82%,#d8312a 100%)}
 #power .rest{position:absolute;top:0;bottom:0;right:0;background:#1d1210d9}
 #power .gold{position:absolute;top:0;bottom:0;right:0;background:repeating-linear-gradient(135deg,#ffe27a 0 4px,#f5a623 4px 8px);box-shadow:inset 0 0 0 2px #fff6c8,0 0 10px #ffd760}
 #power .tick{position:absolute;top:0;bottom:0;width:3px;margin-left:-1.5px;background:#fff;box-shadow:0 0 5px #ffe27a}
 #power.hit .track{animation:flash .12s 3}
 @keyframes flash{50%{box-shadow:0 0 0 2px #231817,0 0 0 3px #fff,0 0 22px #ffe27a}}
 #card{position:absolute;left:50%;top:46%;transform:translate(-50%,-50%) translateY(14vh) scale(.42) rotate(-6deg);opacity:0;pointer-events:none;
   transition:transform .32s cubic-bezier(.15,.9,.35,1.12),opacity .08s linear}
 #card.show{transform:translate(-50%,-50%) scale(1) rotate(-1.5deg);opacity:1;pointer-events:auto;cursor:pointer}
 #card canvas{display:block;height:min(66vh,100vw);width:auto;border-radius:5px;box-shadow:0 22px 60px #000d,0 0 0 2px #f1bd6c66}
 #card.gold canvas{animation:gold 1.1s ease-in-out infinite}
 @keyframes gold{50%{box-shadow:0 22px 60px #000d,0 0 0 3px #ffe27a,0 0 46px #ffc94d}}
 @media(max-width:630px){#say{max-width:100%;width:100%}#title{display:none}}
 </style><div id="field"></div><header><span class="tag" id="balance"></span><span class="tag" id="title"></span><button id="leave">Leave ×</button></header>
 <div id="win"></div><div id="card"></div><div id="power" hidden><span id="power-label"></span><div class="track"><div class="gold"></div><div class="rest"></div><div class="tick"></div></div></div><footer><span class="tag" id="say"></span><nav hidden></nav><button id="go"></button></footer>`;
    document.body.append(host);
    host.hidden = true;
    const el = q => shadow.querySelector(q);
    const card = el("#card"), field = el("#field"), go = el("#go"), nav = el("nav"), say = el("#say"), balance = el("#balance"), win = el("#win");
    const power = el("#power"), powerRest = el("#power .rest"), powerGold = el("#power .gold"), powerLabel = el("#power-label"), powerTick = el("#power .tick");
    go.onclick = () => onGo();
    card.onclick = () => onCard();
    el("#leave").onclick = () => onLeave();
    let shown = {}, winTimer = 0;
    for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel"]) field.addEventListener(type, e => {
        if (type === "pointerdown") field.setPointerCapture(e.pointerId);
        onPointer(type, e);
    });
    function set(next) {
        if (next.balance !== shown.balance) {
            if (shown.balance != null && next.balance > shown.balance) { balance.classList.add("up"); setTimeout(() => balance.classList.remove("up"), 500); }
            balance.textContent = next.balance + " tickets";
        }
        if (next.title !== shown.title) el("#title").textContent = next.title;
        if (next.say !== shown.say) say.textContent = next.say;
        if (next.go !== shown.go) go.textContent = next.go;
        if (next.disabled !== shown.disabled) go.disabled = next.disabled;
        if (next.hot !== shown.hot) go.classList.toggle("hot", next.hot);
        const key = JSON.stringify(next.choices || null);
        if (key !== shown.key) {
            nav.hidden = !next.choices;
            nav.replaceChildren(...(next.choices || []).map((c, i) => {
                const b = document.createElement("button");
                b.textContent = c.label; b.style.background = c.color || "#42254e";
                b.setAttribute("aria-pressed", String(!!c.pressed)); b.disabled = !!c.disabled;
                b.onclick = () => onChoice(i);
                return b;
            }));
        }
        // The shared power bar (the booths' meter): {value 0..1, label, gold: width of the top band, hit: flash}
        const pw = next.power;
        power.hidden = !pw;
        if (pw) {
            powerRest.style.width = (100 - pw.value * 100).toFixed(1) + "%";
            powerGold.hidden = powerTick.hidden = !pw.gold;
            if (pw.gold) { powerGold.style.width = (pw.gold * 100).toFixed(1) + "%"; powerTick.style.left = (100 - pw.gold * 100).toFixed(1) + "%"; }
            if (pw.label !== shown.power?.label) powerLabel.textContent = pw.label || "";
            power.classList.toggle("hit", !!pw.hit);
        }
        // A card the player holds up (the fortune teller's): {canvas, key, gold}, shown big in the middle of the view
        const cardKey = next.card ? next.card.key : null;
        if (cardKey !== shown.cardKey) {
            card.classList.remove("show");
            if (next.card) {
                card.replaceChildren(next.card.canvas); card.classList.toggle("gold", !!next.card.gold);
                void card.offsetWidth; card.classList.add("show");   // start the move this frame: the card is already in flight
            }
        }
        shown = {...next, key, cardKey};
    }
    return {
        set,
        show() { document.exitPointerLock?.(); host.hidden = false; shown = {}; },
        hide() { host.hidden = true; win.className = ""; card.classList.remove("show"); },
        get hidden() { return host.hidden; },
        canvasPoint(e, canvas) { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; },
        // A big word over the machine: "+18!" or "So close…". Clears itself.
        banner(text, lose, prize = null) {
            clearTimeout(winTimer);
            win.textContent = text; win.className = lose ? "lose" : prize ? "prize" : "";
            requestAnimationFrame(() => win.classList.add("show"));
            winTimer = setTimeout(() => win.classList.remove("show"), lose ? 1500 : prize ? 4000 : 2300);
        },
        destroy() { clearTimeout(winTimer); host.remove(); }
    };
}
