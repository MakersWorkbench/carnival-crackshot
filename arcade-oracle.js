// Madame Opaline, the Fortune Teller (wallet id "oracle"): a 2.9 m cabinet with an animated figure behind glass, her head
// at the player's eye level.
// Model: Assets/Ticket Arcade/build_oracle.py. The player stakes 2 tickets and she wakes: the lights flicker, she
// lifts her head, her eyes open and her hands circle the crystal ball. Touching the crystal (or the button) asks
// for the reading; while the wallet answers the ball swirls, then a fortune card feeds out of the chrome dispenser onto
// its tray and the screen shows it. 40 cards, each with its own win of 0–40 tickets (big-top.mjs fortunes, fortuneWins).
import modelUrl from "./models/arcade-oracle.glb?url";
import { fortunes, fortuneWins } from "./big-top.mjs";
import { lettering, star } from "./big-top-print.js";

const STAKE = 2, CARD_OUT = .2, JACKPOT = Math.max(...fortuneWins);   // the model is scaled 1.33: .15 m of travel at build scale
const PAYING = fortuneWins.filter(n => n > 0).length, N = fortunes.length;
const TIER = [{name: "ORDINARY", ink: "#6a5a8a", col: "#c9c0f0"}, {name: "LUCKY", ink: "#4a5a74", col: "#dfe8f4"}, {name: "JACKPOT", ink: "#7a4a00", col: "#ffd760"}];
const tierOf = n => n >= JACKPOT ? 2 : n > 0 ? 1 : 0;
const SANS = "system-ui, sans-serif", SERIF = "Sancreek, Georgia, serif", HAND = "Georgia, 'Times New Roman', serif";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = u => u * u * (3 - 2 * u);
const hsl = (h, s, l) => {                                   // hue in turns → [r, g, b] 0..1
    const f = n => { const k = (n + h * 12) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
    return [f(0), f(8), f(4)];
};
function wrap(g, text, maxW) {
    const out = []; let line = "";
    for (const w of text.split(" ")) { const t = line ? line + " " + w : w; if (g.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }
    if (line) out.push(line);
    return out;
}

// ---- painted art
function parchment(g, w, h, tone = "#f3e2b8") {
    const grd = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .1, w / 2, h / 2, Math.max(w, h) * .7);
    grd.addColorStop(0, tone); grd.addColorStop(1, "#c9a868");
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = "#8a5a2014";
    for (let i = 0; i < 40; i++) { g.beginPath(); g.arc((i * 97) % w, (i * 61) % h, 6 + i % 5 * 4, 0, 7); g.fill(); }
}
// the face on the front of her head: u, v planar over the head's front, eyes at .40, mouth at .67
function face(g, w, h, site, open = 1, glow = 0, smile = .5) {
    const S = w / 256;
    g.fillStyle = "#b98062"; g.fillRect(0, 0, w, h);
    const sh = g.createRadialGradient(w * .5, h * .45, w * .1, w * .5, h * .5, w * .55);
    sh.addColorStop(0, "#c88c6c"); sh.addColorStop(1, "#b98062"); g.fillStyle = sh; g.fillRect(0, 0, w, h);
    g.fillStyle = "#e0606044";                                  // rouge
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(w * (.5 + s * .2), h * .56, 20 * S, 12 * S, 0, 0, 7); g.fill(); }
    star(g, w * .5, h * .2, 9 * S, "#ffd760");                 // a gold star on her brow
    for (const s of [-1, 1]) {
        const ex = w * (.5 + s * .155), ey = h * .41, rx = 21 * S, ry = 11 * S;
        // brow
        g.strokeStyle = "#2a1410"; g.lineWidth = 4.5 * S; g.lineCap = "round";
        g.beginPath(); g.moveTo(ex - s * 22 * S, ey - 13 * S); g.quadraticCurveTo(ex, ey - 30 * S, ex + s * 24 * S, ey - 18 * S); g.stroke();
        // eye: white, violet iris, pupil, the lid closing over it
        g.save(); g.beginPath(); g.ellipse(ex, ey, rx, ry, 0, 0, 7); g.clip();
        g.fillStyle = glow ? "#fff6d8" : "#f6efe8"; g.fillRect(ex - rx, ey - ry, rx * 2, ry * 2);
        const ir = g.createRadialGradient(ex, ey, 1, ex, ey, 9 * S);
        ir.addColorStop(0, glow ? "#ffffff" : "#b070ff"); ir.addColorStop(1, glow ? "#40e0ff" : "#5a1a9a");
        g.fillStyle = ir; g.beginPath(); g.arc(ex, ey + S, 9 * S, 0, 7); g.fill();
        g.fillStyle = glow ? "#e8ffff" : "#10061c"; g.beginPath(); g.arc(ex, ey + S, 3.6 * S, 0, 7); g.fill();
        g.fillStyle = "#ffffffcc"; g.beginPath(); g.arc(ex + 3 * S, ey - 2 * S, 2 * S, 0, 7); g.fill();
        const lid = (1 - open) * ry * 2.2;                      // the lid comes down from the top
        g.fillStyle = "#9a5a8a"; g.fillRect(ex - rx, ey - ry - 1, rx * 2, lid + 1);
        g.restore();
        // liner and lashes on the lid's edge
        const ly = ey - ry + (1 - open) * ry * 2.1;
        g.strokeStyle = "#140810"; g.lineWidth = 3.5 * S;
        g.beginPath(); g.ellipse(ex, ey, rx, ry, 0, Math.PI * 1.02, Math.PI * 1.98); if (open < .15) { g.moveTo(ex - rx, ly); g.lineTo(ex + rx, ly); } g.stroke();
        for (let k = 0; k < 4; k++) {
            const x = ex + s * (4 + k * 6) * S;
            g.beginPath(); g.moveTo(x, Math.min(ly, ey - ry * .6) + 2 * S); g.lineTo(x + s * 4 * S, Math.min(ly, ey - ry * .6) - 6 * S); g.stroke();
        }
        if (glow) { g.fillStyle = "#40e0ff30"; g.beginPath(); g.arc(ex, ey, 26 * S, 0, 7); g.fill(); }
    }
    // nose and beauty mark
    g.strokeStyle = "#8a5040"; g.lineWidth = 3 * S;
    g.beginPath(); g.moveTo(w * .5 - 4 * S, h * .5); g.quadraticCurveTo(w * .5 - 8 * S, h * .56, w * .5, h * .575); g.stroke();
    g.fillStyle = "#2a1410"; g.beginPath(); g.arc(w * .63, h * .62, 2.6 * S, 0, 7); g.fill();
    // lips: smile 0 = pursed "o", 1 = broad smile
    const my = h * .675;
    g.fillStyle = "#b0102e";
    if (smile < .2) { g.beginPath(); g.ellipse(w * .5, my, 8 * S, 10 * S, 0, 0, 7); g.fill(); g.fillStyle = "#3a0410"; g.beginPath(); g.ellipse(w * .5, my, 4 * S, 6 * S, 0, 0, 7); g.fill(); return; }
    const mw = (16 + 10 * smile) * S, up = 6 * smile * S;
    g.beginPath(); g.moveTo(w * .5 - mw, my - up);
    g.quadraticCurveTo(w * .5 - mw * .5, my - 9 * S, w * .5, my - 5 * S); g.quadraticCurveTo(w * .5 + mw * .5, my - 9 * S, w * .5 + mw, my - up);
    g.quadraticCurveTo(w * .5, my + (10 + 6 * smile) * S, w * .5 - mw, my - up); g.fill();
    g.strokeStyle = "#5a0414"; g.lineWidth = 2 * S;
    g.beginPath(); g.moveTo(w * .5 - mw, my - up); g.quadraticCurveTo(w * .5, my + 3 * smile * S, w * .5 + mw, my - up); g.stroke();
}
function title(g, w, h) {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, "#3a0a4a"); grd.addColorStop(1, "#14062a");
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) star(g, 18 + (i * 137) % (w - 36), 12 + (i * 53) % (h - 24), 3 + i % 3 * 2, "#fff6c8aa");
    g.strokeStyle = "#f1bd6c"; g.lineWidth = 5; g.strokeRect(7, 7, w - 14, h - 14);
    lettering(g, "MADAME OPALINE", w / 2, h * .42, h * .5, w * .9, "#ffd760");
    g.font = "800 " + Math.round(h * .17) + "px " + SANS; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffeec2";
    g.fillText("☾  FORTUNES TOLD · YOUR FATE IN THE CRYSTAL  ☽", w / 2, h * .82, w * .9);
}
function sign(g, w, h) {
    g.fillStyle = "#1a0a2a"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#f1bd6c"; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18);
    for (let i = 0; i < 10; i++) star(g, 24 + (i * 71) % (w - 48), 24 + (i * 157) % (h - 48), 3 + i % 2 * 2, "#fff6c855");
    lettering(g, "FORTUNES", w / 2, h * .09, w * .13, w * .86, "#ffd760");
    g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = "#ffeec2";
    g.font = "900 " + Math.round(w * .14) + "px " + SANS; g.fillText(STAKE + " TICKETS", w / 2, h * .26);
    g.font = "700 " + Math.round(w * .058) + "px " + SANS; g.fillText(N + " FORTUNES · WIN 0–" + JACKPOT + " TICKETS", w / 2, h * .33, w * .86);
    const lucky = [...new Set(fortuneWins.filter(n => n > 0 && n < JACKPOT))].sort((a, b) => b - a);
    [["JACKPOT CARD", fortuneWins.filter(n => n >= JACKPOT).length + " in " + N, "WIN " + JACKPOT, 2], ["LUCKY CARDS", (PAYING - fortuneWins.filter(n => n >= JACKPOT).length) + " in " + N, lucky.join(" · "), 1],
     ["JUST A FORTUNE", (N - PAYING) + " in " + N, 0, 0]].forEach(([t, odds, n, k], i) => {
        const y = h * (.47 + i * .13);
        g.fillStyle = TIER[k].col; g.fillRect(w * .08, y - w * .075, w * .07, w * .09);
        g.textAlign = "left"; g.fillStyle = "#ffeec2"; g.font = "800 " + Math.round(w * .064) + "px " + SANS; g.fillText(t, w * .2, y - w * .02, w * .46);
        g.fillStyle = "#b8b0d8"; g.font = "600 " + Math.round(w * .046) + "px " + SANS; g.fillText(odds, w * .2, y + w * .04);
        g.textAlign = "right"; g.fillStyle = n ? "#ffd760" : "#b8b0d8"; g.font = "900 " + Math.round(w * .075) + "px " + SANS; g.fillText(n || "—", w * .92, y, w * .3);
    });
    g.textAlign = "center"; g.fillStyle = "#c9c0f0"; g.font = "italic 600 " + Math.round(w * .052) + "px " + HAND;
    g.fillText("Touch the crystal to begin", w / 2, h * .9);
}
function tarot(g, w, h) {
    const cw = w / 3;
    for (let k = 0; k < 3; k++) {
        const x0 = k * cw;
        g.fillStyle = "#f3e2b8"; g.fillRect(x0, 0, cw, h);
        g.fillStyle = "#2a1450"; g.fillRect(x0 + 6, 6, cw - 12, h - 12);
        g.strokeStyle = "#f1bd6c"; g.lineWidth = 3; g.strokeRect(x0 + 11, 11, cw - 22, h - 22);
        const cx = x0 + cw / 2, cy = h * .45;
        if (k === 0) { star(g, cx, cy, cw * .28, "#ffd760"); for (let i = 0; i < 5; i++) star(g, x0 + 22 + (i * 37) % (cw - 44), 26 + (i * 29) % 40, 4, "#fff6c8"); }
        else if (k === 1) {
            g.fillStyle = "#e8eeff"; g.beginPath(); g.arc(cx, cy, cw * .26, 0, 7); g.fill();
            g.fillStyle = "#2a1450"; g.beginPath(); g.arc(cx + cw * .1, cy - cw * .06, cw * .23, 0, 7); g.fill();
        } else {
            g.strokeStyle = "#ffd760"; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, cw * .26, 0, 7); g.stroke();
            for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * cw * .26, cy + Math.sin(a) * cw * .26); g.stroke(); }
            g.fillStyle = "#ff2a6a"; g.beginPath(); g.arc(cx, cy, 7, 0, 7); g.fill();
        }
        g.fillStyle = "#ffeec2"; g.font = "800 " + Math.round(cw * .13) + "px " + SANS; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText(["THE STAR", "THE MOON", "THE WHEEL"][k], cx, h * .86, cw * .8);
    }
}
// the scroll window on the counter: a greeting, the mists, or the reading itself
function scroll(g, w, h, site, kind = "idle", card = 0, tier = 0) {
    const n = fortuneWins[card] ?? 0;
    parchment(g, w, h);
    g.strokeStyle = "#7a4a1a"; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16);
    g.textAlign = "center"; g.textBaseline = "middle";
    if (kind === "idle") {
        g.fillStyle = "#4a1a5a"; g.font = "italic 700 " + Math.round(h * .2) + "px " + HAND;
        g.fillText("Madame Opaline sees all…", w / 2, h * .38, w * .9);
        g.fillStyle = "#7a2a1a"; g.font = "800 " + Math.round(h * .14) + "px " + SANS;
        g.fillText("★ " + STAKE + " TICKETS · WIN 0–" + JACKPOT + " ★", w / 2, h * .7, w * .9);
        return;
    }
    if (kind === "wake") {
        g.fillStyle = "#4a1a5a"; g.font = "italic 700 " + Math.round(h * .2) + "px " + HAND;
        g.fillText("Ah… a seeker.", w / 2, h * .36, w * .9);
        g.font = "italic 600 " + Math.round(h * .15) + "px " + HAND; g.fillText("Touch the crystal, my dear.", w / 2, h * .68, w * .9);
        return;
    }
    if (kind === "mist") {
        g.fillStyle = "#4a1a5a"; g.font = "italic 700 " + Math.round(h * .22) + "px " + HAND;
        g.fillText("The mists are parting…", w / 2, h / 2, w * .9);
        return;
    }
    const T = TIER[tier];
    g.fillStyle = "#3a1440"; g.font = "italic 700 " + Math.round(h * .17) + "px " + HAND;
    const lines = wrap(g, "“" + fortunes[card] + "”", w * .86);
    lines.forEach((l, i) => g.fillText(l, w / 2, h * (.36 + (i - (lines.length - 1) / 2) * .2), w * .9));
    g.fillStyle = T.ink; g.font = "900 " + Math.round(h * .15) + "px " + SANS;
    g.fillText(tier === 2 ? "★ JACKPOT · WIN " + n + " TICKETS ★" : tier ? "★ WIN " + n + (n === 1 ? " TICKET" : " TICKETS") + " ★" : "WIN 0 TICKETS · ask again", w / 2, h * .8, w * .9);
}
// the fortune card: printed when it slides out
function cardArt(g, w, h, site, card = -1, tier = 0) {
    const n = fortuneWins[card] ?? 0;
    const T = TIER[tier];
    parchment(g, w, h, tier === 2 ? "#ffe9a0" : tier === 1 ? "#eef2f8" : "#f3e2b8");
    g.strokeStyle = T.ink; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
    g.lineWidth = 2; g.strokeRect(18, 18, w - 36, h - 36);
    if (card < 0) return;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "#3a1440"; g.font = "800 " + Math.round(w * .085) + "px " + SANS; g.fillText("☾ YOUR FORTUNE ☽", w / 2, h * .12, w * .82);
    g.font = "italic 700 " + Math.round(w * .095) + "px " + HAND;
    const lines = wrap(g, fortunes[card], w * .78);
    lines.forEach((l, i) => g.fillText(l, w / 2, h * (.4 + (i - (lines.length - 1) / 2) * .11), w * .82));
    if (tier) { for (const s of [-1, 1]) star(g, w / 2 + s * w * .3, h * .78, w * .06, T.col === "#ffd760" ? "#e0a020" : "#9aa8c0"); }
    g.fillStyle = T.ink; g.font = "900 " + Math.round(w * .1) + "px " + SANS;
    g.fillText(tier ? T.name : "MADAME OPALINE", w / 2, h * .76, w * .5);
    g.font = "900 " + Math.round(w * .085) + "px " + SANS; g.fillText("WIN " + n + (n === 1 ? " TICKET" : " TICKETS"), w / 2, h * .88, w * .8);
    g.font = "700 " + Math.round(w * .05) + "px " + SANS; g.fillStyle = "#3a144099"; g.fillText("No. " + (card + 1) + " of " + N, w / 2, h * .95, w * .5);
}

export const fortuneTeller = {
    id: "oracle", model: "arcade-oracle", url: modelUrl,
    boxes: [[-.7, .7, -.52, .78]],
    zone: [-1.0, 1.0, .78, 2.0],
    glow: [[0, 2.1, .2, .9, 1.1, [1, .86, .72]]],          // a warm lamp under the valance lights her face through the glass
    shared: {"Art title": [1024, 176, title, 1.1], "Art sign": [330, 456, sign, .8], "Art tarot": [384, 196, tarot, .35]},
    own: {"Art face": [256, 256, face, .12], "Art scroll": [512, 218, scroll, .55], "Art card": [224, 256, cardArt, .45]},
    make: rigOracle
};

function rigOracle(ctx) {
    const node = n => ctx.node(n);
    const head = node("Head"), armL = node("Arm L"), armR = node("Arm R"), ball = node("Ball"), card = node("Card");
    const eye = node("Eye"), jewel = node("Jewel"), flames = [node("Flame L"), node("Flame R")];
    const cardHome = card.getLocalPosition().clone();
    const glowMat = n => { const m = ctx.ownMaterial(n); return m ? {m, base: m.emissive.clone(), at: 1} : null; };
    const ballMat = ctx.ownMaterial("Ball"), eyeMat = glowMat("Eye"), jewelMat = glowMat("Jewel"), flameMat = glowMat("Flame L");
    const faceArt = ctx.art("Art face");
    // mode: idle (dozing sway) → wake (she rises to the seeker) → gaze (waits for the touch) → read (the ball swirls)
    // → print (the card slides out) → shown (the reading stands) ; leave returns to idle and the card retracts
    let mode = "idle", modeT = 0, out = null, show = null, lid = .35, blink = 0, nextBlink = 2, smile = .5, spin = 0;
    let cardU = 0, look = 0, yaw = 0, pitch = 0;

    const set = m => { mode = m; modeT = 0; };
    const glow = (g, x) => { if (g && Math.abs(g.at - x) > .02) { g.at = x; g.m.emissive.copy(g.base).mulScalar(x); g.m.update(); } };
    const paint = (key, name, ...args) => { const k = JSON.stringify(args); if (key.v !== k) { key.v = k; ctx.repaint(name, ...args); } };
    const faceKey = {v: ""}, scrollKey = {v: ""}, cardKey = {v: ""};
    const tier = () => out ? tierOf(out.tickets) : 0;
    function ballColor(h, s, l, k) {
        if (!ballMat) return;
        const [r, g, b] = hsl(h, s, l);
        ballMat.emissive.set(r * k, g * k, b * k); ballMat.update();
    }
    function read() {
        if (mode !== "gaze") return null;
        set("read"); ctx.sound("crystalShimmer"); ctx.sound("railHum", {vel: .35, dur: 2.6}); ctx.sound("starFlourish", {vel: .3, delay: .4});
        paint(scrollKey, "Art scroll", "mist");
        return {};
    }

    paint(scrollKey, "Art scroll", "idle"); paint(cardKey, "Art card", -1, 0);
    return {
        movers: [head, jewel, armL, armR, ball, card, eye, ...flames],
        light: [0, 2.7, 1.7],
        action: "Touch the crystal",
        camera(aspect) {
            const vf = 42, t = Math.tan(vf * Math.PI / 360);
            const f = look, d = Math.max(2.25, .82 / (t * aspect));
            return {eye: [0, 1.85 - .18 * f, d - .5 * f], target: [0, 1.6 - .3 * f, -.06 + .36 * f], fov: vf};
        },
        start() {
            out = null; show = null; set("wake");
            ctx.sound("roundStart", {vel: .5}); ctx.sound("crystalShimmer", {vel: .6, delay: .3}); ctx.sound("railHum", {vel: .25, dur: 1.2});
            paint(scrollKey, "Art scroll", "wake");
        },
        ready: () => mode === "gaze",
        say(p) {
            if (p.phase === "aim") return mode === "wake" ? "Madame Opaline stirs…" : "Touch the crystal to hear your fortune";
            if (p.phase === "sending" || p.phase === "show") return mode === "print" ? "Your card is printing…" : "The mists are parting…";
            if (p.phase === "result" && out) return out.tickets >= JACKPOT ? "The JACKPOT card! " + out.tickets + " tickets!" : out.tickets ? "A lucky card: " + out.tickets + (out.tickets === 1 ? " ticket!" : " tickets!") : "Just a fortune this time. Ask again?";
            return "";
        },
        act: read,
        key(code, p) { if (p.phase === "aim" && (code === "KeyF" || code === "Space")) { const i = read(); if (i) ctx.commit(i); } },
        pointer(type, ray) { if (type === "pointerdown" && ray.phase === "aim") { const i = read(); if (i) ctx.commit(i); } },
        result(o) { out = o; },
        done: () => mode === "shown" && modeT > .5,
        celebrate(n) {
            show = {t: 0, n};
            if (n >= JACKPOT) { ctx.sound("goldBell", {delay: .1}); ctx.sound("starFlourish", {delay: .5}); }
            else if (n > 0) ctx.sound("bonusPing", {delay: .1});
        },
        leave() { out = null; show = null; set("idle"); paint(scrollKey, "Art scroll", "idle"); },
        update(dt, time, active) {
            modeT += dt;
            const T = tier(), phase = time + ctx.site.x * .37;
            if (mode === "wake" && modeT > 1.3) set("gaze");
            if (mode === "gaze" && modeT > 45 && ctx.playing?.phase === "aim") { const i = read(); if (i) ctx.commit(i); }   // nobody leaves a stake hanging
            if (mode === "read" && out && modeT > 2.4) { set("print"); ctx.sound("cardSlide"); ctx.sound("ticketFeed", {vel: .4, delay: .2}); paint(cardKey, "Art card", out.card, T); }
            if (mode === "print" && modeT > 1.3) {
                set("shown"); paint(scrollKey, "Art scroll", "card", out.card, T);
                ctx.sound(T === 2 ? "goldBell" : T ? "comboPing" : "paperDing", {vel: T ? .5 : .35});
            }

            // ---- the card: out while a reading stands, back in when she wakes or the player leaves
            const cardWant = mode === "print" || mode === "shown" ? 1 : 0;
            const prev = cardU;
            cardU = cardWant ? Math.min(1, cardU + dt / 1.1) : Math.max(0, cardU - dt / .6);
            if (cardWant && Math.floor(prev * 8) !== Math.floor(cardU * 8)) ctx.sound("tick", {vel: .15, pitch: 1.4});
            card.setLocalPosition(cardHome.x, cardHome.y, cardHome.z + CARD_OUT * ease(cardU));
            if (!cardWant && cardU === 0 && cardKey.v !== JSON.stringify([-1, 0])) paint(cardKey, "Art card", -1, 0);
            const wantLook = mode === "print" || mode === "shown" ? 1 : 0;
            look += (wantLook - look) * Math.min(1, dt * 2.2);

            // ---- her head: a dozing sway when idle, up to the seeker when woken, nodding over the ball when reading
            let wy, wp;
            if (mode === "idle") { wy = 14 * Math.sin(time * .35 + ctx.site.x); wp = 9 + 3 * Math.sin(time * .5); }
            else if (mode === "read") { wy = 8 * Math.sin(modeT * 2.2); wp = 12 + 3 * Math.sin(modeT * 4.4); }
            else if (mode === "shown") { wy = T ? 6 * Math.sin(modeT * 5) * Math.max(0, 1 - modeT / 2) : 10 * Math.sin(modeT * 7) * Math.max(0, 1 - modeT / 1.4); wp = -4; }
            else { wy = 4 * Math.sin(time * .9); wp = -3 + 2 * Math.sin(time * 1.3); }
            const k = Math.min(1, dt * (mode === "wake" ? 3 : 4));
            yaw += (wy - yaw) * k; pitch += (wp - pitch) * k;
            head.setLocalEulerAngles(pitch, yaw, 0);

            // ---- her hands circle the ball (always lifting away from it, never into it)
            const rate = mode === "read" ? 5.5 : mode === "idle" ? .9 : 2.2, amp = mode === "read" ? 9 : mode === "idle" ? 3 : 5;
            spin += dt * rate;
            for (const [arm, s, off] of [[armL, -1, 0], [armR, 1, Math.PI]]) {
                const a = spin + off;
                arm.setLocalEulerAngles(-amp * (1 + Math.sin(a)) / 2, s * amp * (1 + Math.cos(a)) / 2, 0);
            }

            // ---- the eyes: half-closed dozing, wide open when woken, a blink now and then, glowing when reading
            const lidWant = mode === "idle" ? .3 + .15 * Math.sin(time * .4) : mode === "read" ? 1 : .95;
            lid += (lidWant - lid) * Math.min(1, dt * 4);
            nextBlink -= dt;
            if (nextBlink < 0 && mode !== "read") { blink = .16; nextBlink = 2.5 + ((time * 7.3) % 3); }
            blink = Math.max(0, blink - dt);
            const open = blink > 0 ? .05 : lid;
            const glowEyes = mode === "read" || (mode === "shown" && T === 2) ? 1 : 0;
            const smileWant = mode === "read" ? 0 : mode === "shown" ? (T ? 1 : .35) : mode === "idle" ? .5 : .75;
            smile += (smileWant - smile) * Math.min(1, dt * 5);
            paint(faceKey, "Art face", Math.round(open * 6) / 6, glowEyes, Math.round(smile * 4) / 4);
            if (faceArt) faceArt.lit = glowEyes ? .3 : .12;

            // ---- the crystal ball: a slow violet breath, a swirl of colour while reading, the tier's colour after
            if (mode === "read" || mode === "print") ballColor(time * .9 % 1, .9, .6, 1.6 + .8 * Math.sin(time * 9));
            else if (mode === "shown") {
                const c = T === 2 ? [.13, 1, .55] : T === 1 ? [.58, .25, .85] : [.75, .5, .7];
                ballColor(c[0], c[1], c[2], (T === 2 ? 2.2 : 1.2) + (T ? .6 * Math.sin(time * 8) : 0));
            } else ballColor(.75 + .05 * Math.sin(time * .5), .7, .65, (mode === "idle" ? .6 : 1.1) + .3 * Math.sin(time * 1.6));

            // ---- candles flicker; the crest eye watches; her jewel glints
            flames.forEach((f, i) => {
                const n = .5 * Math.sin(time * 13 + i * 2) + .3 * Math.sin(time * 23.7 + i) + .2 * Math.sin(time * 41 + i * 5);
                f.setLocalScale(1 - .08 * n, 1 + .18 * n, 1 - .08 * n);
                f.setLocalEulerAngles(0, 0, 6 * Math.sin(time * 3.1 + i * 1.7));
            });
            glow(flameMat, 1 + .25 * Math.sin(time * 17) + .15 * Math.sin(time * 29));
            const goldShow = show && show.n >= JACKPOT;
            glow(eyeMat, goldShow ? (Math.floor(time * 10) % 2 ? 5 : .6) : mode === "read" ? 2.5 + Math.sin(time * 12) : .8 + .4 * Math.sin(time * 1.1));
            glow(jewelMat, mode === "read" || goldShow ? 2.5 + Math.sin(time * 10) : 1 + .3 * Math.sin(time * 2.3));

            // ---- the payout show
            if (show) { show.t += dt; if (show.t > 3.2) show = null; }

            // ---- bulbs: a slow chase idle, a flicker when she wakes, racing while she reads, a strobe for a win
            if (show && show.n > 0) { const s = Math.floor(phase * (show.n >= JACKPOT ? 16 : 10)) % 2; ctx.bulbs(s ? 2.8 : .2, s ? .2 : 2.8); }
            else if (mode === "wake") { const on = Math.sin(modeT * 37) + Math.sin(modeT * 23) > (modeT < .8 ? .4 : -2); ctx.bulbs(on ? 1.4 : .1, on ? 1.4 : .1); }
            else if (mode === "read" || mode === "print") { const s = Math.floor(phase * 9) % 2; ctx.bulbs(s ? 1.8 : .3, s ? .3 : 1.8); }
            else if (show) ctx.bulbs(.3, .3);
            else { const s = Math.floor(phase * 1.2) % 2; ctx.bulbs(s ? 1.2 : .4, s ? .4 : 1.2); }
        }
    };
}
