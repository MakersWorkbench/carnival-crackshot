// The giant mural painted on the inside of the Ticket Arcade's back canvas wall: a sunset midway panorama (wheel,
// big top, swing ride, coaster, balloons, fireworks and a title scroll), then years of the road on top of it: sun
// fade, yellowed varnish, water streaks from the roof, brown stains, flaking paint down to bare canvas, creases,
// canvas seams and grime kicked up along the bottom. Seeded, so every visit shows the same tired old mural.
import { star } from "./big-top-print.js";

function seeded(seed) {
    return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}

export function paintMural(g, w, h) {
    const r = seeded(7349);
    // ---- the picture as it was painted ----
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#2a3f74"); sky.addColorStop(.45, "#c76a58"); sky.addColorStop(.75, "#f0b765"); sky.addColorStop(1, "#e9cf8f");
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    // sunburst behind the big top
    g.save(); g.translate(w / 2, h * .78);
    for (let k = 0; k < 28; k++) {
        g.rotate(Math.PI * 2 / 28);
        g.fillStyle = k % 2 ? "#ffe2a033" : "#ffffff14";
        g.beginPath(); g.moveTo(0, 0); g.lineTo(-90, -h * 1.3); g.lineTo(90, -h * 1.3); g.fill();
    }
    g.restore();
    for (let i = 0; i < 70; i++) star(g, r() * w, r() * h * .32, 2 + r() * 5, "#fff4d0" + (r() < .5 ? "aa" : "66"));
    // fireworks
    for (const [fx, fy, c] of [[w * .12, h * .18, "#ffd76a"], [w * .36, h * .1, "#7ee0ff"], [w * .66, h * .12, "#ff7ab8"], [w * .9, h * .2, "#b6ff7a"]]) {
        g.strokeStyle = c; g.lineWidth = 3;
        for (let k = 0; k < 18; k++) {
            const a = k * Math.PI / 9, l = 34 + r() * 22;
            g.beginPath(); g.moveTo(fx + Math.cos(a) * 10, fy + Math.sin(a) * 10); g.lineTo(fx + Math.cos(a) * l, fy + Math.sin(a) * l); g.stroke();
        }
    }
    // the ground: grass and a midway path
    g.fillStyle = "#4f7a3a"; g.fillRect(0, h * .8, w, h * .2);
    g.fillStyle = "#c9a46a"; g.beginPath(); g.moveTo(w * .42, h); g.lineTo(w * .47, h * .8); g.lineTo(w * .53, h * .8); g.lineTo(w * .58, h); g.fill();
    // Ferris wheel, left
    {
        const cx = w * .16, cy = h * .47, R = h * .3;
        g.strokeStyle = "#f4ead2"; g.lineWidth = 6;
        g.beginPath(); g.moveTo(cx - R * .55, h * .82); g.lineTo(cx, cy); g.lineTo(cx + R * .55, h * .82); g.stroke();
        g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
        g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R * .8, 0, 7); g.stroke();
        for (let k = 0; k < 16; k++) {
            const a = k * Math.PI / 8, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
            g.beginPath(); g.moveTo(cx, cy); g.lineTo(x, y); g.stroke();
            g.fillStyle = ["#e23a4e", "#3aa0e2", "#f2c230", "#47c06a"][k % 4];
            g.beginPath(); g.arc(x, y + 14, 11, 0, Math.PI); g.fill(); g.fillRect(x - 11, y + 4, 22, 10);
            g.fillStyle = "#fff3b0"; g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill();
        }
        g.fillStyle = "#f2c230"; g.beginPath(); g.arc(cx, cy, 12, 0, 7); g.fill();
    }
    // the big top, centre
    {
        const cx = w * .5, base = h * .8, top = h * .26, half = w * .17;
        for (let k = 0; k < 12; k++) {
            const x0 = cx - half + k * half / 6, x1 = x0 + half / 6;
            g.fillStyle = k % 2 ? "#f6ecd0" : "#d6303f";
            g.beginPath(); g.moveTo(cx, top); g.lineTo(x0, base - h * .17); g.lineTo(x1, base - h * .17); g.fill();
            g.fillRect(x0, base - h * .17, half / 6 + 1, h * .17);
        }
        g.fillStyle = "#2b1a3a"; g.beginPath(); g.moveTo(cx - 34, base); g.lineTo(cx - 34, base - 66); g.quadraticCurveTo(cx, base - 100, cx + 34, base - 66); g.lineTo(cx + 34, base); g.fill();
        g.fillStyle = "#f2c230"; for (let k = 0; k <= 12; k++) { g.beginPath(); g.arc(cx - half + k * half / 6, base - h * .17, 6, 0, Math.PI); g.fill(); }
        g.strokeStyle = "#5a2a1a"; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, top); g.lineTo(cx, top - 40); g.stroke();
        g.fillStyle = "#f2c230"; g.beginPath(); g.moveTo(cx, top - 40); g.lineTo(cx + 34, top - 30); g.lineTo(cx, top - 20); g.fill();
    }
    // swing ride and a coaster, right
    {
        const cx = w * .74, top = h * .3;
        g.fillStyle = "#e9dcbc"; g.fillRect(cx - 6, top, 12, h * .52);
        g.fillStyle = "#3aa0e2"; g.beginPath(); g.moveTo(cx - 90, top + 30); g.lineTo(cx, top - 26); g.lineTo(cx + 90, top + 30); g.fill();
        g.strokeStyle = "#f4ead2"; g.lineWidth = 2;
        for (let k = 0; k < 7; k++) {
            const x = cx - 78 + k * 26, sx = x + (k - 3) * 9;
            g.beginPath(); g.moveTo(x, top + 26); g.lineTo(sx, top + 110); g.stroke();
            g.fillStyle = "#f2c230"; g.fillRect(sx - 7, top + 108, 14, 6);
        }
        g.strokeStyle = "#f4ead2"; g.lineWidth = 5; g.beginPath();
        g.moveTo(w * .8, h * .8);
        for (let k = 0; k <= 40; k++) { const u = k / 40, x = w * .8 + u * w * .2; g.lineTo(x, h * (.55 - .25 * Math.sin(u * Math.PI * 2.4) * (1 - u * .4))); }
        g.stroke();
        g.lineWidth = 2;
        for (let k = 0; k <= 20; k++) { const u = k / 20, x = w * .8 + u * w * .2; g.beginPath(); g.moveTo(x, h * .8); g.lineTo(x, h * (.55 - .25 * Math.sin(u * Math.PI * 2.4) * (1 - u * .4))); g.stroke(); }
        g.fillStyle = "#e23a4e"; g.fillRect(w * .855, h * .37, 40, 16);
    }
    // balloons drifting up
    for (let i = 0; i < 14; i++) {
        const x = w * (.28 + r() * .14) + (i % 2 ? w * .3 : 0), y = h * (.2 + r() * .35), c = ["#e23a4e", "#3aa0e2", "#f2c230", "#47c06a", "#b56be0"][i % 5];
        g.strokeStyle = "#f4ead288"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y + 16); g.quadraticCurveTo(x + 6, y + 40, x - 2, y + 64); g.stroke();
        g.fillStyle = c; g.beginPath(); g.ellipse(x, y, 12, 16, 0, 0, 7); g.fill();
        g.fillStyle = "#ffffff55"; g.beginPath(); g.ellipse(x - 4, y - 6, 3, 5, 0, 0, 7); g.fill();
    }
    // bunting along the top
    for (let s = 0; s < 4; s++) {
        const x0 = s * w / 4, x1 = x0 + w / 4, sag = 40;
        g.strokeStyle = "#3a2a1a"; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, 8); g.quadraticCurveTo((x0 + x1) / 2, 8 + sag * 2, x1, 8); g.stroke();
        for (let k = 0; k < 14; k++) {
            const u = (k + .5) / 14, x = x0 + u * (x1 - x0), y = 8 + sag * 2 * 2 * u * (1 - u);
            g.fillStyle = ["#e23a4e", "#f6ecd0", "#3aa0e2", "#f2c230"][k % 4];
            g.beginPath(); g.moveTo(x - 12, y); g.lineTo(x + 12, y); g.lineTo(x, y + 30); g.fill();
        }
    }
    // the title scroll
    {
        const cx = w / 2, cy = h * .12, sw = w * .3, sh = 62;
        g.fillStyle = "#8a1f2c";
        for (const a of [-1, 1]) { g.beginPath(); g.moveTo(cx + a * sw / 2, cy - sh / 2 + 10); g.lineTo(cx + a * (sw / 2 + 60), cy - sh / 2 + 10); g.lineTo(cx + a * (sw / 2 + 40), cy + 6); g.lineTo(cx + a * (sw / 2 + 60), cy + sh / 2 + 10); g.lineTo(cx + a * sw / 2, cy + sh / 2 + 10); g.fill(); }
        g.fillStyle = "#c93042"; g.fillRect(cx - sw / 2, cy - sh / 2, sw, sh);
        g.strokeStyle = "#f2c230"; g.lineWidth = 4; g.strokeRect(cx - sw / 2 + 6, cy - sh / 2 + 6, sw - 12, sh - 12);
        g.fillStyle = "#fbe7b0"; g.font = "900 40px Georgia"; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText("★ WONDERS OF THE MIDWAY ★", cx, cy + 2, sw - 40);
    }

    // ---- the years on the road ----
    g.save();
    // sun fade and yellowed varnish
    g.globalCompositeOperation = "multiply";
    const varnish = g.createLinearGradient(0, 0, w, h);
    varnish.addColorStop(0, "#e6d2a4"); varnish.addColorStop(.5, "#efdcb0"); varnish.addColorStop(1, "#dcc394");
    g.fillStyle = varnish; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "screen";
    g.fillStyle = "#3a332a"; g.fillRect(0, 0, w, h * .5);
    g.globalCompositeOperation = "source-over";
    // brown stains
    for (let i = 0; i < 46; i++) {
        const x = r() * w, y = r() * h, s = 20 + r() * 90;
        const st = g.createRadialGradient(x, y, s * .2, x, y, s);
        st.addColorStop(0, "#5a3d1a00"); st.addColorStop(.8, "#5a3d1a" + (r() < .5 ? "40" : "28")); st.addColorStop(1, "#5a3d1a00");
        g.fillStyle = st; g.beginPath(); g.ellipse(x, y, s, s * (.6 + r() * .5), r() * 3, 0, 7); g.fill();
    }
    // water streaks running down from the roof line
    for (let i = 0; i < 60; i++) {
        const x = r() * w, l = h * (.15 + r() * .7), sw = 2 + r() * 9;
        const st = g.createLinearGradient(0, 0, 0, l);
        st.addColorStop(0, "#3d2b1655"); st.addColorStop(1, "#3d2b1600");
        g.fillStyle = st; g.fillRect(x, 0, sw, l);
    }
    // paint flaking off to bare canvas
    for (let i = 0; i < 90; i++) {
        const x = r() * w, y = r() * h, s = 3 + r() * (r() < .15 ? 26 : 10);
        g.fillStyle = "#cdbf9e"; g.beginPath();
        for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, d = s * (.55 + r() * .6); g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * .8); }
        g.closePath(); g.fill();
        g.strokeStyle = "#4a3a2266"; g.lineWidth = 1; g.stroke();
    }
    // creases and hairline cracks
    g.strokeStyle = "#2a1e1244"; g.lineWidth = 1.2;
    for (let i = 0; i < 40; i++) {
        let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 8; k++) { x += (r() - .5) * 40; y += (r() - .3) * 26; g.lineTo(x, y); }
        g.stroke();
    }
    // canvas seams with their stitching
    for (let x = w / 6; x < w - 1; x += w / 6) {
        g.fillStyle = "#2a1e1238"; g.fillRect(x - 2, 0, 4, h);
        g.fillStyle = "#e8dcbf55"; for (let y = 4; y < h; y += 14) g.fillRect(x + 4, y, 2, 7);
    }
    // grime kicked up along the bottom, and a darker rim
    const grime = g.createLinearGradient(0, h * .7, 0, h);
    grime.addColorStop(0, "#2a1d1000"); grime.addColorStop(1, "#2a1d1066");
    g.fillStyle = grime; g.fillRect(0, h * .7, w, h * .3);
    const rim = g.createRadialGradient(w / 2, h / 2, h * .4, w / 2, h / 2, w * .62);
    rim.addColorStop(0, "#00000000"); rim.addColorStop(1, "#1a120a55");
    g.fillStyle = rim; g.fillRect(0, 0, w, h);
    // speckle
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() < .5 ? "#00000022" : "#fff3d018"; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
    g.restore();
}
