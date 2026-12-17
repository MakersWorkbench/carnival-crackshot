// Midway Two finishing pass: vertical slat walls, walnut marquetry counter tops, posters for the other midway games,
// battens of hanging prizes and bunting, parented to a booth root (booth-local metres, +z toward the walk).
// The slat maps come from Assets/Booth/Midway Two/midway2_textures.py (TextureCraft wood, MaterialCraft
// normal and roughness); everything else is merged per material through the pub Kit, so a booth costs a
// few dozen draw calls. Nothing here has collision or touches the game.
import { Entity, Color, StandardMaterial, Texture, CULLFACE_NONE, ADDRESS_REPEAT, ADDRESS_CLAMP_TO_EDGE } from "playcanvas";
import { Kit, mulberry } from "./darts-pub.js";
import { midwayProps } from "./midway-props.js";

const URLS = {
    paintedcolor: new URL("./textures/midway2/painted-slat_color.webp", import.meta.url).href,
    paintedrough: new URL("./textures/midway2/painted-slat_rough.webp", import.meta.url).href,
    paintednormal: new URL("./textures/midway2/painted-slat_normal.webp", import.meta.url).href,
    timbercolor: new URL("./textures/midway2/timber-slat_color.webp", import.meta.url).href,
    timberrough: new URL("./textures/midway2/timber-slat_rough.webp", import.meta.url).href,
    timbernormal: new URL("./textures/midway2/timber-slat_normal.webp", import.meta.url).href
};
// French-polished walnut counter tops with each game's marquetry (Assets/Booth/Midway Two/midway2_counters.py).
const COUNTER_URLS = {
    bombsaway: {
        color: new URL("./textures/midway2/counter-bombsaway_color.webp", import.meta.url).href,
        rough: new URL("./textures/midway2/counter-bombsaway_rough.webp", import.meta.url).href,
        normal: new URL("./textures/midway2/counter-bombsaway_normal.webp", import.meta.url).href,
    },
    backroad: {
        color: new URL("./textures/midway2/counter-backroad_color.webp", import.meta.url).href,
        rough: new URL("./textures/midway2/counter-backroad_rough.webp", import.meta.url).href,
        normal: new URL("./textures/midway2/counter-backroad_normal.webp", import.meta.url).href,
    },
    griddarts: {
        color: new URL("./textures/midway2/counter-griddarts_color.webp", import.meta.url).href,
        rough: new URL("./textures/midway2/counter-griddarts_rough.webp", import.meta.url).href,
        normal: new URL("./textures/midway2/counter-griddarts_normal.webp", import.meta.url).href,
    },
    dinedash: {
        color: new URL("./textures/midway2/counter-dinedash_color.webp", import.meta.url).href,
        rough: new URL("./textures/midway2/counter-dinedash_rough.webp", import.meta.url).href,
        normal: new URL("./textures/midway2/counter-dinedash_normal.webp", import.meta.url).href,
    },
    broadside: {
        color: new URL("./textures/midway2/counter-broadside_color.webp", import.meta.url).href,
        rough: new URL("./textures/midway2/counter-broadside_rough.webp", import.meta.url).href,
        normal: new URL("./textures/midway2/counter-broadside_normal.webp", import.meta.url).href,
    },
    axemarks: {
        color: new URL("./textures/midway2/counter-axemarks_color.webp", import.meta.url).href,
        rough: new URL("./textures/midway2/counter-axemarks_rough.webp", import.meta.url).href,
        normal: new URL("./textures/midway2/counter-axemarks_normal.webp", import.meta.url).href,
    },
};
const shared = new WeakMap();
function slatMaps(app) {
    let pack = shared.get(app);
    if (!pack) {
        const tex = {};
        for (const [key, url] of Object.entries(URLS)) {
            const t = new Texture(app.graphicsDevice, { name: "Midway slat " + key, srgb: key.endsWith("color"), anisotropy: 8,
                addressU: ADDRESS_REPEAT, addressV: ADDRESS_REPEAT });
            const img = new Image(); img.crossOrigin = "anonymous";
            img.onload = () => { if (!t.destroyed) t.setSource(img); };
            img.src = url; tex[key] = t;
        }
        pack = { tex, count: 0 }; shared.set(app, pack);
    }
    pack.count++;
    return pack;
}

// Posters for the rest of the fair, drawn in the darts-pub style (border, banner, motif, title, tag).
const circle = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
const POSTERS = {
    bombs: ["BOMBS AWAY", "Drop it on the field", "#2f3a26", "#ecd49a", (c, w) => {
        c.fillStyle = "#6b7444"; c.beginPath(); c.ellipse(w/2, 300, 70, 120, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#3d4428"; c.fillRect(w/2 - 70, 180, 140, 18); c.beginPath(); c.moveTo(w/2 - 60, 410); c.lineTo(w/2 + 60, 410); c.lineTo(w/2, 360); c.fill();
        c.fillStyle = "#ecd49a"; c.font = "bold 40px Stencil, Impact, sans-serif"; c.textAlign = "center"; c.fillText("★", w/2, 312);
    }],
    backroad: ["BACKROAD", "Plinking on Route 08", "#222226", "#ff9b17", (c, w) => {
        c.fillStyle = "#ffcc1f"; c.beginPath(); c.moveTo(w/2, 170); c.lineTo(w/2 + 120, 290); c.lineTo(w/2, 410); c.lineTo(w/2 - 120, 290); c.fill();
        c.strokeStyle = "#222226"; c.lineWidth = 8; c.stroke(); c.fillStyle = "#222226"; c.font = "bold 72px Arial Black, sans-serif"; c.textAlign = "center"; c.fillText("!", w/2, 318);
    }],
    pierce: ["PICK 'N' PIERCE", "Call your number", "#142d29", "#ef963b", (c, w) => {
        for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) {
            c.fillStyle = ["#e9dcc0", "#2f7d4d", "#c8412f", "#e3b04b"][(i + j) % 4]; c.fillRect(w/2 - 150 + i * 60, 190 + j * 56, 54, 50);
        }
    }],
    dine: ["DINE & DASH", "Oscar's Diner", "#971022", "#ffbc8b", (c, w) => {
        circle(c, w/2, 300, 112, "#f6efe2"); circle(c, w/2, 300, 84, "#e7dccb"); c.fillStyle = "#c8962c"; c.fillRect(w/2 - 52, 270, 104, 26);
        c.fillStyle = "#6b2d12"; c.fillRect(w/2 - 56, 296, 112, 18); c.fillStyle = "#c8962c"; c.fillRect(w/2 - 52, 314, 104, 16);
    }],
    broadside: ["BROADSIDE", "Sink the fleet", "#16263f", "#efd28b", (c, w) => {
        c.fillStyle = "#5a3a1f"; c.beginPath(); c.moveTo(w/2 - 130, 340); c.lineTo(w/2 + 130, 340); c.lineTo(w/2 + 96, 392); c.lineTo(w/2 - 96, 392); c.fill();
        c.fillStyle = "#f1e9d0"; for (const [x, s] of [[-60, .9], [0, 1.1], [60, .8]]) { c.beginPath(); c.moveTo(w/2 + x, 336); c.lineTo(w/2 + x, 336 - 140 * s); c.lineTo(w/2 + x + 50, 330); c.fill(); }
        c.fillStyle = "#2d5a86"; c.fillRect(40, 392, w - 80, 22);
    }],
    duck: ["WHAT THE DUCK?", "Tell Feather Lanes", "#123c3a", "#f2dfa4", (c, w) => {
        circle(c, w/2 - 10, 320, 80, "#f4c430"); circle(c, w/2 + 50, 236, 48, "#f4c430"); c.fillStyle = "#ec7a1c"; c.fillRect(w/2 + 88, 230, 44, 18); circle(c, w/2 + 60, 224, 8, "#111");
    }],
    soccer: ["SOCCER PUNCH", "Midway Athletic", "#1b2c55", "#f2f0e8", (c, w) => {
        circle(c, w/2, 300, 108, "#f7f5ee"); c.fillStyle = "#151515";
        for (const [x, y, r] of [[0, 0, 32], [-70, -44, 22], [70, -44, 22], [-62, 58, 22], [62, 58, 22]]) { c.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * .4; c.lineTo(w/2 + x + r * Math.cos(a), 300 + y + r * Math.sin(a)); } c.fill(); }
    }],
    axe: ["AXE MARKS", "Sequoia Logging Camp", "#3a1712", "#f0d9a6", (c, w) => {
        circle(c, w/2, 300, 112, "#d8a65e"); circle(c, w/2, 300, 80, "#f3ead2"); circle(c, w/2, 300, 50, "#b5322a"); circle(c, w/2, 300, 22, "#f3ead2");
        c.save(); c.translate(w/2 + 30, 270); c.rotate(-.6); c.fillStyle = "#6b4423"; c.fillRect(-8, -10, 16, 150); c.fillStyle = "#b8bcc0"; c.fillRect(-40, -30, 60, 40); c.restore();
    }],
    frog: ["FROG BOG", "Lily Pad Swamp", "#2f5b2c", "#f4e7b8", (c, w) => {
        circle(c, w/2, 330, 120, "#6fb64a"); circle(c, w/2 - 55, 240, 38, "#6fb64a"); circle(c, w/2 + 55, 240, 38, "#6fb64a");
        circle(c, w/2 - 55, 240, 18, "#111"); circle(c, w/2 + 55, 240, 18, "#111");
    }],
    skypop: ["SKY POP", "Pop every balloon", "#26415e", "#fbe7a1", c => {
        for (const [x, y, col] of [[170, 260, "#e04848"], [270, 220, "#f2c14e"], [360, 290, "#5bb36a"], [250, 360, "#4a8fe0"]]) circle(c, x, y, 58, col);
    }],
    milk: ["SPILLED MILK", "Knock 'em off the shelf", "#7d1f22", "#f7ecd2", (c, w) => {
        for (const [x, y] of [[w/2 - 60, 330], [w/2 + 60, 330], [w/2, 230]]) {
            c.fillStyle = "#f4f1e8"; c.fillRect(x - 40, y - 60, 80, 110); c.fillStyle = "#4a78b8"; c.fillRect(x - 40, y - 20, 80, 30);
        }
    }],
    tired: ["TOO TIRED", "BadYear Stadium", "#1d3557", "#f1e2b0", (c, w) => {
        circle(c, w/2, 320, 130, "#111"); circle(c, w/2, 320, 70, "#555"); circle(c, w/2, 320, 40, "#1d3557");
    }],
    prizes: ["PRIZE COUNTER", "Trade your tickets", "#7d1420", "#ffd760", (c, w) => {
        c.save(); c.translate(w/2, 300); c.rotate(-.18);
        c.fillStyle = "#f3e3c3"; c.fillRect(-150, -62, 300, 124); c.fillStyle = "#c8202a"; c.fillRect(-140, -52, 280, 104);
        for (const s of [-1, 1]) circle(c, s * 150, 0, 22, "#7d1420");
        c.fillStyle = "#ffd760"; c.font = "bold 58px Georgia"; c.textAlign = "center"; c.fillText("ADMIT", 0, 20); c.restore();
    }],
    rare: ["RARE PRIZES", "In the glass case", "#14203d", "#ffd760", (c, w) => {
        c.fillStyle = "#ffd760"; c.beginPath();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 52 : 128; c.lineTo(w/2 + r * Math.cos(a), 300 + r * Math.sin(a)); }
        c.fill(); circle(c, w/2, 300, 34, "#c8202a");
    }]
};

/** Paints one of the midway posters (border, banner, motif, title, tag) onto a 2D canvas context. */
export function drawPoster(id, c, cw, ch) {
    const [title, tag, bg, fg, motif] = POSTERS[id];
    c.fillStyle = bg; c.fillRect(0, 0, cw, ch);
    c.strokeStyle = fg; c.lineWidth = 10; c.strokeRect(18, 18, cw - 36, ch - 36);
    c.fillStyle = fg; c.textAlign = "center"; c.font = "bold 30px Georgia"; c.fillText("THE MIDWAY PRESENTS", cw / 2, 78);
    motif(c, cw, ch);
    c.fillStyle = fg; c.font = `bold ${title.length > 11 ? 56 : 74}px Georgia`; c.fillText(title, cw / 2, ch - 150, cw - 60);
    c.font = "italic 34px Georgia"; c.fillText(tag, cw / 2, ch - 96, cw - 60);
}

export function dressBooth(app, root, spec, fetchModel) {
    const device = app.graphicsDevice, mats = [], texs = [], meshes = [], kit = new Kit();
    const holder = new Entity(spec.name + " finishing"); root.addChild(holder);
    const rng = mulberry(spec.seed ?? 7), fill = spec.fill ?? 0;
    const maps = slatMaps(app);
    function mat(name, hex, o = {}) {
        const m = new StandardMaterial(); m.name = spec.name + " " + name; m.diffuse.fromString(hex); m.gloss = o.gloss ?? .35;
        if (o.metal != null) { m.useMetalness = true; m.metalness = o.metal; }
        if (o.map) m.diffuseMap = o.map;
        if (o.lit != null && o.map) { const g = Math.max(o.lit, fill); m.emissive.set(g, g, g); m.emissiveMap = o.map; }
        else if (o.glow) { m.emissive.fromString(o.glow); m.emissiveIntensity = o.ei ?? 1; }
        else if (fill) { m.emissive.fromString(hex); m.emissiveIntensity = fill; if (o.map) m.emissiveMap = o.map; }
        m.cull = CULLFACE_NONE; m.update(); mats.push(m); return m;
    }
    function canvas(name, w, h, draw) {
        const c = document.createElement("canvas"); c.width = w; c.height = h;
        const ctx = c.getContext("2d"); ctx.save(); draw(ctx, w, h); ctx.restore();
        const tex = new Texture(device, { name, srgb: true, anisotropy: 8, addressU: ADDRESS_CLAMP_TO_EDGE, addressV: ADDRESS_CLAMP_TO_EDGE });
        tex.setSource(c); texs.push(tex); return tex;
    }
    function slatMat(set, tint) {
        const T = maps.tex, m = new StandardMaterial(); m.name = spec.name + " " + set + " slats";
        m.diffuse.fromString(tint); m.diffuseMap = T[set + "color"];
        m.normalMap = T[set + "normal"]; m.bumpiness = .9;
        m.glossMap = T[set + "rough"]; m.glossMapChannel = "g"; m.glossInvert = true; m.gloss = 1;
        if (fill) { m.emissive.fromString(tint); m.emissiveMap = T[set + "color"]; m.emissiveIntensity = fill; }
        m.update(); mats.push(m); return m;
    }

    // ---- Vertical slat walls with a cap rail and skirting (both stand 2.5 mm off the slats: their back faces render) ----
    for (const s of spec.slats ?? []) {
        const m = slatMat(s.set, s.tint), rail = mat("slat rail", s.rail ?? "#3b2a1c", { gloss: .5, metal: s.railMetal }), skirt = mat("skirting", s.skirt ?? "#1c1713", { gloss: .4 });
        for (const w of s.walls) {
            const y0 = w.y0 ?? .06, y1 = w.y1;
            if (w.x != null) {
                const x = w.x, d = Math.sign(x);   // the wall's face toward the booth centre
                kit.quad(m, [[x, y0, w.z1], [x, y0, w.z0], [x, y1, w.z0], [x, y1, w.z1]], [[w.z1, y0], [w.z0, y0], [w.z0, y1], [w.z1, y1]]);
                const zc = (w.z0 + w.z1) / 2, len = Math.abs(w.z1 - w.z0);
                if (!s.noRail) kit.add(rail, "box", [x - d * .0275, y1 + .03, zc], [.05, .07, len]);
                if (!s.noSkirt) kit.add(skirt, "box", [x - d * .0175, y0 + .07, zc], [.03, .14, len]);
            } else {
                const z = w.z, xc = (w.x0 + w.x1) / 2, len = Math.abs(w.x1 - w.x0);
                kit.quad(m, [[w.x0, y0, z], [w.x1, y0, z], [w.x1, y1, z], [w.x0, y1, z]], [[w.x0, y0], [w.x1, y0], [w.x1, y1], [w.x0, y1]]);
                if (!s.noRail) kit.add(rail, "box", [xc, y1 + .03, z + .0275], [len, .07, .05]);
                if (!s.noSkirt && w.skirt !== false) kit.add(skirt, "box", [xc, y0 + .07, z + .0175], [len, .14, .03]);
            }
        }
    }

    // ---- Walnut counter top: one quad laid just above the booth's own top, a walnut lip under its edges ----
    if (spec.counter) {
        const c = spec.counter, urls = COUNTER_URLS[c.set], tex = {};
        for (const k of ["color", "rough", "normal"]) {
            const t = new Texture(device, { name: spec.name + " counter " + k, srgb: k === "color", anisotropy: 16,
                addressU: ADDRESS_CLAMP_TO_EDGE, addressV: ADDRESS_CLAMP_TO_EDGE });
            const img = new Image(); img.crossOrigin = "anonymous";
            img.onload = () => { if (!t.destroyed) t.setSource(img); };
            img.src = urls[k]; tex[k] = t; texs.push(t);
        }
        const m = new StandardMaterial(); m.name = spec.name + " walnut counter";
        m.diffuseMap = tex.color; m.normalMap = tex.normal; m.bumpiness = 1;
        m.glossMap = tex.rough; m.glossMapChannel = "g"; m.glossInvert = true; m.gloss = 1;
        m.useMetalness = true; m.metalness = 0;
        m.clearCoat = .55; m.clearCoatGloss = .86;   // French polish over the oiled wood
        if (fill) { m.emissive.set(1, 1, 1); m.emissiveMap = tex.color; m.emissiveIntensity = fill; }
        m.update(); mats.push(m);
        kit.quad(m, [[c.x0, c.y, c.z1], [c.x1, c.y, c.z1], [c.x1, c.y, c.z0], [c.x0, c.y, c.z0]]);
        // The lip's top sits 3 mm under the walnut quad and the lip stands 3 mm proud of the quad and the
        // booth's own bar on every side, so no face of it lies in the plane of the quad, bar top or bar edge.
        const lip = mat("walnut lip", "#3a1f10", { gloss: .62 }), t = .012, h = .022, o = .003, yl = c.y - .003 - h / 2;
        const xc = (c.x0 + c.x1) / 2, zc = (c.z0 + c.z1) / 2, w = Math.abs(c.x1 - c.x0) + 2 * o, d = Math.abs(c.z1 - c.z0) + 2 * o;
        const sx = Math.sign(c.x1 - c.x0) || 1, sz = Math.sign(c.z1 - c.z0) || 1;
        kit.add(lip, "box", [xc, yl, c.z1 + sz * (o - t / 2)], [w, h, t]);
        kit.add(lip, "box", [xc, yl, c.z0 - sz * (o - t / 2)], [w, h, t]);
        kit.add(lip, "box", [c.x0 - sx * (o - t / 2), yl, zc], [t, h, d - 2 * t]);
        kit.add(lip, "box", [c.x1 + sx * (o - t / 2), yl, zc], [t, h, d - 2 * t]);
    }

    // ---- Modelled props (midway2-props.glb): game items on the counter, dressing sets on the floor ----
    const props = fetchModel ? midwayProps(app, fetchModel) : null;
    const placed = [...(spec.counter ? [{ node: "Props " + spec.counter.set,
        pos: [(spec.counter.x0 + spec.counter.x1) / 2, spec.counter.y + .001, (spec.counter.z0 + spec.counter.z1) / 2] }] : []), ...(spec.props ?? [])];
    if (props) for (const p of placed) props.node(p.node).then(n => {
        if (!n) return;
        if (!holder.parent) { n.destroy(); return; }
        holder.addChild(n); n.setLocalPosition(...p.pos); n.setLocalEulerAngles(0, p.yaw ?? 0, 0);
        if (p.scale) n.setLocalScale(p.scale, p.scale, p.scale);
    }).catch(err => console.warn("Midway 2 props:", err));

    // ---- Posters for the other games, framed ----
    const frame = mat("poster frame", spec.frame ?? "#3b2414", { gloss: .5 });
    for (const p of spec.posters ?? []) {
        const [title] = POSTERS[p.id], w = p.w ?? .52, h = p.h ?? .7;
        const tex = canvas("Poster " + title, 512, Math.round(512 * h / w), (c, cw, ch) => drawPoster(p.id, c, cw, ch));
        const m = mat("poster " + title, "#ffffff", { map: tex, gloss: .45, lit: .6 });
        // A picture frame of four bars with the print set 12 mm into it: no board directly behind the print,
        // so the nearest parallel surface is the wall 2 cm back. A print 3 mm proud of a solid board z-fought
        // from mid-distance (the depth buffer cannot split 3 mm at 15-25 m with a 2.5 cm near plane).
        kit.place(p.pos, p.yaw, 1, () => {
            for (const s of [-1, 1]) {
                kit.add(frame, "box", [0, s * (h/2 + .02), .012], [w + .08, .04, .024]);
                kit.add(frame, "box", [s * (w/2 + .02), 0, .012], [.04, h, .024]);
            }
            const x = w/2 + .005, y = h/2 + .005;
            kit.quad(m, [[-x, -y, .012], [x, -y, .012], [x, y, .012], [-x, y, .012]]);
        });
    }

    // ---- Prizes: faced +z, base at y 0 ----
    const P = {};
    const pal = (k, hex, gloss = .14) => P[k] ?? (P[k] = mat("plush " + k, hex, { gloss }));
    const cream = pal("cream", "#f1e8d2"), black = pal("black", "#121212", .8), pink = pal("pink", "#e6a3a6");
    const KINDS = {
        bear(c, accent) {
            c = pal(c, c); const a = pal(accent ?? "#f1e8d2", accent ?? "#f1e8d2");
            return [[[c,"sphere",[0,.12,0],[.22,.24,.18]],[c,"sphere",[0,.3,0],[.17,.16,.15]],[c,"sphere",[-.065,.37,0],[.06,.06,.04]],
                [c,"sphere",[.065,.37,0],[.06,.06,.04]],[cream,"sphere",[0,.285,.068],[.075,.055,.05]],[cream,"sphere",[0,.11,.07],[.12,.13,.05]],
                [black,"ball",[-.036,.322,.068],[.022,.022,.012]],[black,"ball",[.036,.322,.068],[.022,.022,.012]],[black,"ball",[0,.297,.094],[.026,.018,.014]],
                [c,"sphere",[-.115,.15,.03],[.07,.13,.07]],[c,"sphere",[.115,.15,.03],[.07,.13,.07]],[c,"sphere",[-.06,.025,.05],[.08,.06,.1]],
                [c,"sphere",[.06,.025,.05],[.08,.06,.1]],[a,"box",[0,.222,.07],[.1,.035,.02]]], .4];
        },
        duck() {
            const y = pal("duck", "#f4c430"), o = pal("beak", "#ec7a1c");
            return [[[y,"sphere",[0,.1,0],[.26,.2,.3]],[y,"sphere",[0,.25,.06],[.15,.15,.15]],[o,"sphere",[0,.235,.15],[.08,.03,.07]],
                [black,"ball",[-.045,.27,.12],[.022,.022,.012]],[black,"ball",[.045,.27,.12],[.022,.022,.012]],[y,"sphere",[0,.15,-.13],[.08,.1,.06]]], .33];
        },
        pin() {
            const w = pal("pin", "#f5f2ea"), r = pal("pin stripe", "#b5322a");
            return [[[w,"sphere",[0,.1,0],[.17,.2,.17]],[w,"cylinder",[0,.22,0],[.08,.12,.08]],[w,"sphere",[0,.31,0],[.1,.11,.1]],
                [r,"cylinder",[0,.245,0],[.085,.025,.085]],[r,"cylinder",[0,.21,0],[.09,.025,.09]],
                [black,"ball",[-.025,.32,.045],[.016,.016,.01]],[black,"ball",[.025,.32,.045],[.016,.016,.01]]], .37];
        },
        ball() {
            const w = pal("ball", "#f6f4ee");
            const parts = [[w,"sphere",[0,.13,0],[.26,.26,.26]]];
            for (const [x, y, z] of [[0,.13,.128],[-.1,.2,.07],[.1,.2,.07],[-.09,.05,.08],[.09,.05,.08],[0,.255,0]]) parts.push([black,"ball",[x,y,z],[.06,.06,.03]]);
            return [parts, .26];
        },
        trophy() {
            const g = pal("trophy gold", "#d8aa3c", .75);
            return [[[g,"cylinder",[0,.02,0],[.14,.04,.14]],[g,"cylinder",[0,.09,0],[.03,.12,.03]],[g,"sphere",[0,.2,0],[.18,.16,.18]],
                [g,"cylinder",[0,.26,0],[.18,.04,.18]],[g,"box",[-.11,.21,0],[.03,.08,.02]],[g,"box",[.11,.21,0],[.03,.08,.02]]], .28];
        },
        kraken(c) {
            c = pal(c, c); const parts = [[c,"sphere",[0,.27,0],[.22,.25,.2]],
                [cream,"ball",[-.045,.29,.09],[.05,.05,.02]],[cream,"ball",[.045,.29,.09],[.05,.05,.02]],
                [black,"ball",[-.045,.29,.1],[.024,.024,.01]],[black,"ball",[.045,.29,.1],[.024,.024,.01]]];
            for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; parts.push([c,"sphere",[Math.cos(a) * .08,.08,Math.sin(a) * .06 + .02],[.05,.18,.05],[Math.sin(a) * 18,0,-Math.cos(a) * 18]]); }
            return [parts, .4];
        },
        fish(c) {
            c = pal(c, c); const f = pal("fin", "#f2d27a");
            return [[[c,"sphere",[0,.12,0],[.3,.18,.12]],[f,"box",[-.17,.12,0],[.08,.12,.02],[0,0,45]],[f,"box",[0,.21,0],[.1,.04,.02]],
                [cream,"ball",[.09,.14,.055],[.04,.04,.02]],[black,"ball",[.095,.14,.062],[.02,.02,.01]]], .24];
        },
        parrot() {
            const r = pal("parrot", "#c8302a"), g = pal("parrot wing", "#2f8b4a"), y = pal("parrot beak", "#f2c14e");
            return [[[r,"sphere",[0,.14,0],[.16,.24,.15]],[r,"sphere",[0,.31,.01],[.13,.13,.13]],[y,"sphere",[0,.3,.08],[.04,.05,.06]],
                [g,"sphere",[-.08,.15,0],[.05,.18,.1]],[g,"sphere",[.08,.15,0],[.05,.18,.1]],[pal("parrot tail","#2a5fa8"),"box",[0,.02,-.04],[.06,.12,.02]],
                [black,"ball",[-.04,.33,.055],[.02,.02,.01]],[black,"ball",[.04,.33,.055],[.02,.02,.01]]], .38];
        },
        bomb(c) {
            c = pal(c, c); const fin = pal("bomb fin", "#3d4428");
            return [[[c,"sphere",[0,.17,0],[.18,.3,.18]],[fin,"box",[0,.33,0],[.16,.06,.02]],[fin,"box",[0,.33,0],[.02,.06,.16]],
                [cream,"ball",[-.04,.19,.085],[.04,.04,.02]],[cream,"ball",[.04,.19,.085],[.04,.04,.02]],
                [black,"ball",[-.04,.19,.095],[.02,.02,.01]],[black,"ball",[.04,.19,.095],[.02,.02,.01]]], .36];
        },
        ox() {
            const b = pal("blue ox", "#4f7fc4"), h = pal("horn", "#efe2c2");
            return [[[b,"sphere",[0,.13,0],[.26,.24,.2]],[b,"sphere",[0,.3,.02],[.18,.16,.16]],[h,"sphere",[-.11,.36,0],[.09,.03,.03],[0,0,-25]],
                [h,"sphere",[.11,.36,0],[.09,.03,.03],[0,0,25]],[pal("muzzle","#a9c4ea"),"sphere",[0,.27,.08],[.1,.07,.05]],
                [black,"ball",[-.04,.33,.075],[.02,.02,.01]],[black,"ball",[.04,.33,.075],[.02,.02,.01]]], .4];
        },
        log() {
            const l = pal("log plush", "#8a5a33"), e = pal("log ends", "#d8b07a");
            return [[[l,"cylinder",[0,.09,0],[.18,.3,.18],[0,0,90]],[e,"cylinder",[-.151,.09,0],[.15,.005,.15],[0,0,90]],[e,"cylinder",[.151,.09,0],[.15,.005,.15],[0,0,90]],
                [black,"ball",[-.04,.12,.088],[.022,.022,.01]],[black,"ball",[.04,.12,.088],[.022,.022,.01]],[pal("leaf","#2f8b4a"),"sphere",[.04,.2,0],[.08,.04,.05]]], .2];
        },
        axe() {
            // A modern hatchet: hickory handle with a swell knob, black-coated head with a short poll and a flared
            // bright bit, eyes on the cheek proud of the head. Named "hatchet ..." so plush-fur.js gives it fuzz.
            const hdl = pal("hatchet handle", "#c08a52"), head = pal("hatchet head", "#2c2d30", .3), edge = pal("hatchet edge", "#dfe3e6", .5);
            return [[[hdl,"box",[0,.17,0],[.055,.32,.048],[0,0,-6]],[hdl,"sphere",[-.004,.025,0],[.075,.06,.06]],
                [head,"box",[.045,.325,0],[.12,.09,.058]],[head,"box",[-.035,.325,0],[.05,.07,.052]],
                [edge,"sphere",[.115,.325,0],[.05,.15,.05]],
                [black,"ball",[.03,.335,.033],[.016,.016,.01]],[black,"ball",[.07,.335,.033],[.016,.016,.01]]], .4];
        },
        burger() {
            const bun = pal("bun", "#d8923f"), patty = pal("patty", "#5a3420"), cheese = pal("cheese", "#f2c12e"), leaf = pal("lettuce", "#5fae3a");
            return [[[bun,"cylinder",[0,.04,0],[.26,.08,.26]],[patty,"cylinder",[0,.1,0],[.28,.05,.28]],[cheese,"box",[0,.13,0],[.22,.014,.22],[0,45,0]],
                [leaf,"cylinder",[0,.145,0],[.29,.02,.29]],[bun,"sphere",[0,.16,0],[.27,.15,.27]],[cream,"ball",[-.05,.225,.05],[.018,.01,.012]],
                [cream,"ball",[.06,.22,-.03],[.018,.01,.012]],[cream,"ball",[.01,.233,-.06],[.018,.01,.012]],
                [black,"ball",[-.04,.19,.122],[.022,.022,.012]],[black,"ball",[.04,.19,.122],[.022,.022,.012]],[pink,"ball",[0,.165,.13],[.04,.014,.01]]], .24];
        },
        shake() {
            const glass = pal("shake", "#f4a7b9"), red = pal("cherry", "#c8102e", .5), straw = pal("straw", "#e8e2d4", .4);
            return [[[glass,"cylinder",[0,.11,0],[.15,.22,.15]],[cream,"cylinder",[0,.2,0],[.158,.02,.158]],[cream,"sphere",[0,.245,0],[.16,.1,.16]],
                [red,"ball",[0,.305,0],[.045,.045,.045]],[straw,"cylinder",[.035,.33,0],[.018,.18,.018],[0,0,-15]],
                [black,"ball",[-.032,.13,.075],[.02,.02,.012]],[black,"ball",[.032,.13,.075],[.02,.02,.012]],[pink,"ball",[0,.1,.078],[.03,.012,.01]]], .38];
        },
        dart(c) {
            const f = pal(c ?? "#2f7d4d", c ?? "#2f7d4d"), steel = pal("dart barrel", "#c9c9c9", .6);
            return [[[steel,"cylinder",[0,.045,0],[.014,.09,.014]],[steel,"cylinder",[0,.13,0],[.045,.1,.045]],[f,"cylinder",[0,.23,0],[.018,.1,.018]],
                [f,"box",[0,.31,0],[.12,.1,.008]],[f,"box",[0,.31,0],[.12,.1,.008],[0,90,0]],
                [black,"ball",[-.012,.14,.022],[.01,.01,.006]],[black,"ball",[.012,.14,.022],[.01,.01,.006]]], .36];
        },
        // Dunk Unk: Stitches the Baseball, Terry the Towel and Bubbles the Clown (prize-art.mjs dunk_*).
        stitches() {
            const b = pal("stitches", "#fff1d9"), seam = pal("seam red", "#cb2335", .3), parts = [[b,"sphere",[0,.16,0],[.3,.3,.29]],
                [b,"sphere",[-.07,.02,.06],[.09,.05,.11]],[b,"sphere",[.07,.02,.06],[.09,.05,.11]],
                [black,"ball",[-.042,.19,.137],[.024,.024,.012]],[black,"ball",[.042,.19,.137],[.024,.024,.012]],[pink,"ball",[0,.15,.145],[.05,.014,.01]]];
            // two seams that bow in toward the face at the equator, stitched in short dashes
            for (const s of [-1, 1]) for (let k = -4; k <= 4; k++) {
                const el = k * .17, az = s * (1.05 - .45 * Math.cos(el * 1.6)), r = .152;
                parts.push([seam,"box",[r * Math.cos(el) * Math.sin(az), .16 + r * Math.sin(el), r * Math.cos(el) * Math.cos(az)],[.034,.009,.012],[0,az * 57.3,0]]);
            }
            return [parts, .31];
        },
        towel(c) {
            const t = pal(c ?? "#ff6576", c ?? "#ff6576"), band = pal("towel band", "#fff2d4");
            return [[[t,"box",[0,.19,0],[.26,.34,.1]],[t,"cylinder",[0,.36,0],[.075,.27,.075],[0,0,90]],
                [band,"box",[0,.055,0],[.27,.036,.11]],[band,"box",[0,.3,0],[.27,.036,.11]],
                [t,"sphere",[-.15,.19,.01],[.06,.14,.06],[0,0,-14]],[t,"sphere",[.15,.19,.01],[.06,.14,.06],[0,0,14]],
                [black,"ball",[-.045,.215,.052],[.026,.026,.012]],[black,"ball",[.045,.215,.052],[.026,.026,.012]],[pink,"ball",[0,.17,.053],[.06,.016,.01]]], .4];
        },
        clown() {
            const red = pal("clown red", "#e63741"), face = pal("clown face", "#fff2dc"), hat = pal("clown hat", "#ffc640");
            const parts = [[red,"sphere",[0,.1,0],[.24,.21,.19]],[face,"cylinder",[0,.2,0],[.22,.03,.2]],[face,"sphere",[0,.3,0],[.21,.21,.19]],
                [red,"sphere",[-.11,.31,-.01],[.1,.11,.1]],[red,"sphere",[.11,.31,-.01],[.1,.11,.1]],
                [red,"ball",[0,.29,.095],[.05,.05,.05]],[black,"ball",[-.042,.33,.088],[.022,.022,.012]],[black,"ball",[.042,.33,.088],[.022,.022,.012]],
                [pal("clown lips", "#c8102e"),"box",[0,.255,.088],[.06,.014,.01]],[red,"ball",[0,.53,0],[.045,.045,.045]]];
            for (let k = 0; k < 4; k++) parts.push([hat,"cylinder",[0,.405 + k * .032,0],[.15 - k * .035,.036,.15 - k * .035]]);
            return [parts, .55];
        },
        star(c) {
            c = pal(c, c); const parts = [];
            for (let i = 0; i < 5; i++) parts.push([c,"sphere",[Math.sin(i * 1.2566) * .07,.15 + Math.cos(i * 1.2566) * .07,0],[.06,.16,.05],[0,0,-i * 72]]);
            parts.push([black,"ball",[-.025,.16,.03],[.016,.016,.01]],[black,"ball",[.025,.16,.03],[.016,.016,.01]]);
            return [parts, .3];
        }
    };
    const string = mat("prize string", "#efe6cf");
    let prizeCount = 0;
    function prize(item, pos, yaw, scale, hookY, len = .07) {
        const [parts, h] = KINDS[item[0]](...item.slice(1));
        const base = hookY - len + .01 - h * scale;
        kit.place([pos[0], base, pos[2]], yaw + (rng() - .5) * 16, scale, () => { for (const p of parts) kit.add(...p); });
        kit.add(string, "box", [pos[0], hookY - len / 2, pos[2]], [.008, len, .008]);
        prizeCount++;
    }
    for (const b of spec.battens ?? []) {
        const wood = mat("batten", b.wood ?? "#3e2414", { gloss: .45 }), d = Math.sign(b.x);
        for (const hook of b.ys) {
            kit.add(wood, "box", [b.x, hook + .02, (b.z0 + b.z1) / 2], [.05, .05, Math.abs(b.z1 - b.z0)]);
            let i = Math.round(hook * 7) + (d > 0 ? 3 : 0);
            for (let z = Math.max(b.z0, b.z1) - .2; z > Math.min(b.z0, b.z1) + .15; z -= b.step ?? .42)
                prize(b.lineup[i++ % b.lineup.length], [b.x - d * .1, 0, z], d < 0 ? 90 : -90, b.scale ?? 1, hook);
        }
    }

    // Prize shelves up front: boards on both side walls just behind the counter, packed two rows deep with sitting
    // plush (the back row on a riser), turned partly toward the walk so the faces read from the counter.
    for (const s of spec.shelves ?? []) {
        const wood = mat("prize shelf", s.wood ?? "#3e2414", { gloss: .45 }), lip = mat("prize shelf lip", s.lip ?? "#b4974a", { gloss: .6, metal: .5 });
        const depth = s.depth ?? .36, len = s.z1 - s.z0, zc = (s.z0 + s.z1) / 2, step = s.step ?? .26, sc = s.scale ?? .78;
        for (const d of [-1, 1]) {
            const xw = d * s.x - d * .008;   // a hair off the wall face so the board's back never shares its plane
            let i = d > 0 ? 3 : 0;
            for (const y of s.ys) {
                kit.add(wood, "box", [xw - d * depth / 2, y - .016, zc], [depth, .032, len]);
                kit.add(lip, "box", [xw - d * (depth + .009), y - .006, zc], [.018, .052, len + .02]);
                kit.add(wood, "box", [xw - d * .085, y + .035, zc], [.17, .07, len]);   // riser for the back row
                for (let z = s.z0 + .1; z < s.z1; z += .62) kit.add(wood, "box", [xw - d * depth * .32, y - .1, z], [depth * .62, .13, .03]);
                for (const [dx, dy, z0] of [[.085, .07, s.z0 + .13 + step / 2], [.265, 0, s.z0 + .13]])
                    for (let z = z0; z <= s.z1 - .12; z += step) {
                        const item = s.lineup[i++ % s.lineup.length], [parts] = KINDS[item[0]](...item.slice(1));
                        const k = sc * (.92 + rng() * .16);
                        kit.place([xw - d * dx, y + dy, z], (d < 0 ? 52 : -52) + (rng() - .5) * 22, k, () => { for (const p of parts) kit.add(...p); });
                        prizeCount++;
                    }
            }
        }
    }

    // Ceiling drops: a pole across the booth with prizes dangling on strings of different lengths.
    const LENS = [.2, .55, .34, .72, .26, .48, .62, .4];
    for (const dr of spec.drops ?? []) {
        const pole = mat("drop pole", dr.wood ?? "#3e2414", { gloss: .45 });
        kit.add(pole, "cylinder", [(dr.x0 + dr.x1) / 2, dr.y + .02, dr.z], [.045, Math.abs(dr.x1 - dr.x0), .045], [0, 0, 90]);
        const k0 = dr.offset ?? 0;
        for (let k = 0; k < dr.n; k++)
            prize(dr.lineup[(k + k0) % dr.lineup.length], [dr.x0 + (dr.x1 - dr.x0) * (k + .5) / dr.n, 0, dr.z], 0, dr.scale ?? 1, dr.y, LENS[(k + k0 * 3) % LENS.length]);
    }

    // Plush sitting loose (on a bench, a boat seat), base at the given point.
    for (const st of spec.sitters ?? []) {
        const [parts] = KINDS[st.item[0]](...st.item.slice(1));
        kit.place(st.pos, st.yaw ?? 0, st.scale ?? 1, () => { for (const p of parts) kit.add(...p); });
        prizeCount++;
    }

    // ---- Bunting ----
    for (const b of spec.bunting ?? []) {
        const flags = b.colors.map(hex => mat("pennant", hex, { gloss: .2 })), cord = mat("cord", "#efe6cf");
        const pts = [], n = b.count * 2;
        for (let k = 0; k <= n; k++) {
            const t = k / n;
            pts.push([b.a[0] + (b.b[0] - b.a[0]) * t, b.a[1] + (b.b[1] - b.a[1]) * t - b.sag * 4 * t * (1 - t), b.a[2] + (b.b[2] - b.a[2]) * t]);
        }
        for (let k = 0; k < n; k++) kit.span(cord, "box", pts[k], pts[k + 1], .012);
        const yaw = Math.atan2(-(b.b[2] - b.a[2]), b.b[0] - b.a[0]) * 180 / Math.PI;
        for (let i = 0; i < b.count; i++) kit.place(pts[i * 2 + 1], yaw, 1, () => kit.add(flags[i % flags.length], "tri", [0, 0, 0], [b.w ?? .2, b.h ?? .25, 1]));
    }

    // ---- Extra lamps ----
    for (const l of spec.lights ?? []) {
        const e = new Entity(spec.name + " finishing lamp"); holder.addChild(e); e.setLocalPosition(...l.pos);
        e.addComponent("light", { type: "omni", color: new Color(...(l.color ?? [1, .84, .64])), range: l.range, intensity: l.intensity, castShadows: false });
    }

    kit.build(device, holder, spec.name + " finishing", meshes, false);
    return {
        prizes: prizeCount,
        destroy() {
            if (holder.parent) holder.destroy();
            props?.release();
            meshes.forEach(m => m.destroy()); mats.forEach(m => m.destroy()); texs.forEach(t => t.destroy());
            if (--maps.count === 0) { Object.values(maps.tex).forEach(t => t.destroy()); shared.delete(app); }
        }
    };
}

// ---- Per-booth specs (booth-local metres) ----
// Front row: side walls x ±4.72, rear about -7.1, lacquer counter top y 1.11 (z 3.65–4.37).
// Fourth row: side walls x ±4.74, rear -7.21; the rows are turned 180° but these are booth-local.
// Walnut tops sit 8 mm over each booth's own top and match its footprint (the textures are cut to these sizes).
const front = set => ({ set, x0: -4.63, x1: 4.63, z0: 3.65, z1: 4.37, y: 1.113 });
// Two ceiling poles across a booth's front half, each with n prizes (booth-local; the walk side is +z).
const drops = (x, y, zs, n, lineup, wood, scale = 1) => zs.map((z, i) => ({ x0: -x, x1: x, y, z, n, lineup, wood, scale, offset: i * 2 }));
// Front prize shelves on both side walls (x = the wall face), three boards by default.
const shelf = (x, z0, z1, lineup, wood, ys = [1.42, 1.84, 2.26]) => [{ x, z0, z1, ys, lineup, wood }];
const DUNK = [["stitches"], ["towel", "#ff6576"], ["clown"], ["towel", "#23bccc"], ["stitches"], ["towel", "#ffc342"], ["clown"]];
const sides = (x, z0, z1, y1, y0) => [{ x: -x, z0, z1, y0, y1 }, { x, z0, z1, y0, y1 }];
export const BOOTHS = {
    bombsaway: {
        name: "Bombs Away", seed: 41,
        // posters for other midway games on the bare side walls (face x ±4.72), beside the visiting-game lithograph (left z .9–2.0, right z -1.4 to -.3), under the batten plush
        posters: [-1, 1].flatMap(d => (d < 0 ? [["backroad", -.25], ["soccer", -1.3]] : [["axe", -1.95], ["duck", -3.0]]).map(([id, z]) => ({ id, pos: [d * 4.712, 2.1, z], yaw: -90 * d, w: .62, h: .84 }))),
        shelves: shelf(4.71, 1.9, 3.45, [["bear", "#7a5a32", "#c8302a"], ["bomb", "#6b7444"], ["star", "#ecd49a"], ["bear", "#5f6a3a", "#ecd49a"], ["bomb", "#8a8f62"], ["bear", "#c98b3c", "#3d4428"]], "#3d4428"),
        drops: drops(4.6, 4.45, [2.5, 1.0, -.5], 13, [["bomb", "#6b7444"], ["bear", "#7a5a32", "#c8302a"], ["star", "#ecd49a"], ["bomb", "#8a8f62"], ["bear", "#5f6a3a", "#ecd49a"]], "#3d4428"),
        slats: [{ set: "painted", tint: "#7c8552", rail: "#b4974a", railMetal: .5, walls: sides(4.71, -7.0, 3.5, 1.28) }],
        counter: front("bombsaway"),
        battens: [-1, 1].map(d => ({ x: d * 4.6, z0: -6.6, z1: 2.6, ys: [3.45, 4.1], wood: "#3d4428",
            lineup: [["bomb", "#6b7444"], ["bear", "#7a5a32", "#c8302a"], ["bomb", "#8a8f62"], ["bear", "#5f6a3a", "#ecd49a"], ["star", "#ecd49a"]] }))
    },
    backroad: {
        name: "Backroad Plinking", seed: 42,
        // posters for other midway games on the bare side walls (face x ±4.72), beside the visiting-game lithograph (left z .9–2.0, right z -1.4 to -.3), raised above the road signs (tops y 2.54) and under the batten plush strings (y 3.33); the right pair stays in front of the target wheel at z -2.9
        posters: [-1, 1].flatMap(d => (d < 0 ? [["bombs", -.25], ["frog", -1.3]] : [["milk", -1.8], ["pierce", -2.5]]).map(([id, z]) => ({ id, pos: [d * 4.712, 2.93, z], yaw: -90 * d, w: .5, h: .68 }))),
        shelves: shelf(4.715, .45, 2.0, [["bear", "#c98b3c", "#ff9b17"], ["star", "#ffcc1f"], ["bear", "#b5322a", "#ffcc1f"], ["bear", "#7a5a32", "#222226"], ["star", "#ff9b17"]], "#222226"),
        drops: drops(4.6, 4.45, [2.5, 1.0, -.5], 13, [["star", "#ffcc1f"], ["bear", "#c98b3c", "#ff9b17"], ["bear", "#b5322a", "#ffcc1f"], ["star", "#ff9b17"], ["bear", "#7a5a32", "#222226"]], "#222226"),
        slats: [{ set: "timber", tint: "#a68d6c", rail: "#4a3a2a", walls: sides(4.715, -7.0, 3.5, 1.02) }],
        counter: front("backroad"),
        battens: [-1, 1].map(d => ({ x: d * 4.6, z0: -6.6, z1: 2.6, ys: [3.4, 4.0], wood: "#222226",
            lineup: [["bear", "#c98b3c", "#ff9b17"], ["star", "#ffcc1f"], ["bear", "#7a5a32", "#222226"], ["bear", "#b5322a", "#ffcc1f"], ["star", "#ff9b17"]] }))
    },
    griddarts: {
        name: "Pick 'N' Pierce", seed: 43,
        // posters for other midway games on the bare side walls (face x ±4.72), beside the visiting-game lithograph (left z .9–2.0, right z -1.4 to -.3), under the batten plush
        posters: [-1, 1].flatMap(d => (d < 0 ? [["dine", -.25], ["skypop", -1.3]] : [["tired", -1.95], ["broadside", -3.0]]).map(([id, z]) => ({ id, pos: [d * 4.712, 2.1, z], yaw: -90 * d, w: .62, h: .84 }))),
        shelves: shelf(4.71, 1.9, 3.45, [["bear", "#2f7d4d", "#ef963b"], ["dart", "#c8412f"], ["bear", "#e9dcc0", "#2f7d4d"], ["star", "#e3b04b"], ["bear", "#c8412f", "#e9dcc0"], ["bear", "#7a4a28"]], "#142d29"),
        drops: drops(4.6, 4.45, [2.5, 1.0, -.5], 13, [["dart", "#2f7d4d"], ["bear", "#2f7d4d", "#ef963b"], ["dart", "#c8412f"], ["star", "#e3b04b"], ["bear", "#c8412f", "#e9dcc0"], ["dart", "#e3b04b"]], "#142d29"),
        slats: [{ set: "timber", tint: "#8f6a4c", rail: "#142d29", walls: sides(4.71, -7.0, 3.5, 1.2) }],
        counter: front("griddarts"),
        battens: [-1, 1].map(d => ({ x: d * 4.6, z0: -6.6, z1: 2.6, ys: [3.45, 4.1], wood: "#142d29",
            lineup: [["bear", "#2f7d4d", "#ef963b"], ["bear", "#7a4a28"], ["star", "#e3b04b"], ["bear", "#e9dcc0", "#2f7d4d"], ["bear", "#c8412f", "#e9dcc0"]] }))
    },
    dinedash: {
        name: "Dine & Dash", seed: 44,
        // posters for other midway games on the diner's side panels (lacquer face x ±4.645, in front of the ±4.72 wall), beside the visiting-game lithograph, under the batten plush
        posters: [-1, 1].flatMap(d => (d < 0 ? [["pierce", -.25], ["frog", -1.3]] : [["backroad", -1.95], ["duck", -3.0]]).map(([id, z]) => ({ id, pos: [d * 4.635, 2.1, z], yaw: -90 * d, w: .62, h: .84 }))),
        shelves: shelf(4.71, 1.9, 3.3, [["burger"], ["bear", "#b3262f", "#f2efe0"], ["shake"], ["bear", "#c9d0d4", "#b3262f"], ["star", "#e3b04b"]], "#2a2a2e"),
        drops: drops(4.6, 4.45, [2.3, .8, -.7], 13, [["burger"], ["shake"], ["bear", "#b3262f", "#f2efe0"], ["burger"], ["star", "#e3b04b"], ["shake"], ["bear", "#c9d0d4", "#b3262f"]], "#2a2a2e"),
        slats: [{ set: "painted", tint: "#b3262f", rail: "#c9d0d4", railMetal: .85, walls: sides(4.71, -7.0, 3.5, .95) }],
        battens: [-1, 1].map(d => ({ x: d * 4.6, z0: -6.6, z1: 2.6, ys: [3.4, 4.05], wood: "#2a2a2e",
            lineup: [["burger"], ["bear", "#b3262f", "#f2efe0"], ["shake"], ["star", "#e3b04b"], ["bear", "#c9d0d4", "#b3262f"]] })),
        counter: { set: "dinedash", x0: -3.717, x1: 3.717, z0: 3.28, z1: 4.239, y: .8815 }   // on the diner's own bar top, which sits lower than the other front-row counters
    },
    broadside: {
        name: "Broadside", seed: 51, fill: .27,
        shelves: shelf(4.5, 1.3, 2.75, [["parrot"], ["fish", "#2d8fb5"], ["bear", "#5a3a1f", "#c8302a"], ["kraken", "#7b3f8f"], ["star", "#e9874a"], ["fish", "#e3b04b"]], "#3a2414"),
        drops: drops(4.55, 4.85, [2.4, .6, -1.2], 14, [["fish", "#2d8fb5"], ["parrot"], ["kraken", "#7b3f8f"], ["star", "#e9874a"], ["fish", "#e3b04b"], ["bear", "#5a3a1f", "#c8302a"]], "#3a2414", 1.3)
            // The back pole hangs in front of the JACOB'S ARMADA sign, so it carries only the short fish and starfish: bears, parrots and krakens hang low enough to hide a letter.
            .map((d, i) => i === 2 ? { ...d, lineup: d.lineup.filter(p => p[0] === "fish" || p[0] === "star") } : d),
        counter: { set: "broadside", x0: -4.88, x1: 4.83, z0: 2.88, z1: 3.81, y: 1.078 },
        props: [{ node: "Props broadside front", pos: [0, 0, 0] }],   // life rings, anchors and rope swag on the counter's front panels
        battens: [-1, 1].map(d => ({ x: d * 4.55, z0: -6.4, z1: 3.0, ys: [3.62, 4.25], wood: "#3a2414",
            lineup: [["parrot"], ["kraken", "#7b3f8f"], ["fish", "#2d8fb5"], ["bear", "#5a3a1f", "#c8302a"], ["star", "#e9874a"], ["kraken", "#c8502a"], ["fish", "#e3b04b"]] })),
        bunting: [-2.2, 1.2].map(z => ({ a: [-4.6, 5.0, z], b: [4.6, 5.0, z], sag: .4, count: 26, colors: ["#c8302a", "#f2efe0", "#2d4a8a", "#e3b04b"] }))
    },
    duckpin: {
        name: "What The Duck?", seed: 52, fill: .27,
        shelves: shelf(4.6, 1.5, 3.0, [["duck"], ["bear", "#1f6b66", "#f2dfa4"], ["pin"], ["bear", "#b5322a", "#f5f2ea"], ["duck"]], "#3a2414"),
        drops: drops(4.6, 4.85, [2.4, .6, -1.2], 14, [["duck"], ["pin"], ["bear", "#1f6b66", "#f2dfa4"], ["duck"], ["pin"], ["bear", "#b5322a", "#f5f2ea"]], "#3a2414", 1.3),
        battens: [-1, 1].map(d => ({ x: d * 4.6, z0: -10.4, z1: 3.0, ys: [3.5, 4.15], wood: "#3a2414",
            lineup: [["duck"], ["pin"], ["bear", "#1f6b66", "#f2dfa4"], ["duck"], ["bear", "#b5322a", "#f5f2ea"], ["pin"]] })),
        props: [{ node: "Props duckpin walls", pos: [0, 0, 0] }]       // flying mallards, pennants, pin shields, trophies and decoys on the velour
    },
    soccerpunch: {
        name: "Soccer Punch", seed: 53, fill: .27, frame: "#f2f0e8",
        shelves: shelf(4.725, 1.98, 3.45, [["ball"], ["bear", "#2a3f72", "#f2f0e8"], ["star", "#e3b04b"], ["bear", "#6fa8dc", "#2a3f72"], ["ball"]], "#14203d"),
        drops: drops(4.6, 4.85, [2.6, .9, -.8], 14, [["ball"], ["trophy"], ["bear", "#2a3f72", "#f2f0e8"], ["ball"], ["star", "#e3b04b"], ["bear", "#6fa8dc", "#2a3f72"]], "#14203d", 1.3),
        slats: [{ set: "painted", tint: "#2a3f72", rail: "#f2f0e8", skirt: "#14203d",
            walls: [...sides(4.725, -7.1, 3.6, 2.3), { z: -7.195, x0: -4.72, x1: 4.72, y1: 3.6, skirt: false }] }],
        posters: [
            // A lower row on each side wall, 3.5 cm in front of the club.glb terrace trim (inner face x 4.655); the
            // flat MAFC crests (fourth-row.js) and the visiting-game lithograph (midway-details.js) take the row above.
            ...[["axe", .2], ["broadside", -2.4], ["pierce", -5.0]].map(([id, z]) => ({ id, pos: [-4.62, 1.3, z], yaw: 90, w: .62, h: .84 })),
            ...[["duck", .6], ["bombs", -2.4], ["backroad", -5.0]].map(([id, z]) => ({ id, pos: [4.62, 1.3, z], yaw: -90, w: .62, h: .84 }))
        ],
        battens: [-1, 1].map(d => ({ x: d * 4.6, z0: -6.6, z1: 3.0, ys: [3.5, 4.15], wood: "#14203d",
            lineup: [["ball"], ["bear", "#2a3f72", "#f2f0e8"], ["trophy"], ["bear", "#6fa8dc", "#2a3f72"], ["ball"], ["star", "#e3b04b"]] })),
        bunting: [-1.5, 1.8].map(z => ({ a: [-4.6, 5.0, z], b: [4.6, 5.0, z], sag: .38, count: 26, colors: ["#2a3f72", "#f2f0e8", "#6fa8dc"] }))
    },
    // Prize Counter (prize-counter.js; booth-local: open front at z 0, back wall z -4.5, side walls x ±6.1,
    // pegboards on the side walls z -4.3..-1.25, roof deck y 4.6, header bulbs y 4.09 at the front, the glass case
// x ±5.4 z -1.15..0 to y 1.14, A-frame price boards on the walk at x ±4.9..6.0 z .4..1.1).
    prizes: {
        name: "Prize Counter", seed: 61, fill: .2,
        drops: [{ x0: -5.6, x1: 5.6, y: 4.5, z: -.55, n: 15, wood: "#14203d", offset: 0,
            lineup: [["bear", "#c8202a", "#f3e3c3"], ["star", "#e3b04b"], ["bear", "#2a3f72", "#f2f0e8"], ["duck"], ["bear", "#6e4a2a", "#f3e3c3"], ["ball"], ["fish", "#ec8a2c"], ["bear", "#e6a3a6", "#f3e3c3"], ["parrot"]] },
            { x0: -5.6, x1: 5.6, y: 4.52, z: -1.6, n: 13, wood: "#14203d", offset: 3, scale: 1.15,
            lineup: [["bear", "#f2f0e8", "#c8202a"], ["star", "#c8202a"], ["bear", "#3d7a46", "#f3e3c3"], ["trophy"], ["bear", "#6fa8dc", "#2a3f72"], ["star", "#e3b04b"]] }],
        battens: [-1, 1].map(d => ({ x: d * 5.86, z0: -4.2, z1: -.35, ys: [4.0], wood: "#14203d", step: .5,
            lineup: [["bear", "#c8202a", "#f3e3c3"], ["star", "#e3b04b"], ["bear", "#2a3f72", "#f2f0e8"], ["ball"], ["bear", "#e6a3a6", "#f3e3c3"], ["duck"]] })),
        bunting: [-1.1, -2.2].map(z => ({ a: [-6.0, 4.52, z], b: [6.0, 4.52, z], sag: .3, count: 30, colors: ["#c8202a", "#ffd760", "#2a3f72", "#f3e3c3"] })),
        posters: [{ id: "prizes", pos: [-6.03, 1.72, -.68], yaw: 90, w: .6, h: .82 }, { id: "rare", pos: [6.03, 1.72, -.68], yaw: -90, w: .6, h: .82 }],
        lights: [{ pos: [-3.2, 4.05, -2.1], range: 6.5, intensity: 1.7 }, { pos: [3.2, 4.05, -2.1], range: 6.5, intensity: 1.7 },
            { pos: [0, 3.3, -1.2], range: 5.5, intensity: 1.2, color: [1, .9, .74] },
            { pos: [-2.9, .98, -.5], range: 3.6, intensity: 2.1, color: [1, .88, .66] },   // the glass case
            { pos: [2.9, .98, -.5], range: 3.6, intensity: 2.1, color: [1, .88, .66] }]
    },
    // Dunk Unk (dunk.js; booth-local, root at world x 31.5): canvas side walls inner face x ±5.63 with red
    // pilasters (inner face ±5.515, bulbs reaching ±5.417 at y .42, 2.45, 4.51) at z 1, -1.5, -4, -6.5, -9;
    // counter z 2.92–3.76, pelmet z 3.5 from y 4.34 up, tanks z -7.3..-4.9, the john boat on the pond rug at x -3.3 z .6.
    dunk: {
        name: "Dunk Unk", seed: 55, fill: .2, frame: "#e8c25a",
        // between the pilasters, frame backs 1.5 cm off the canvas, under the batten plush (lowest 2.79)
        posters: [["frog", -1, -.25], ["duck", -1, -2.75], ["broadside", 1, -.25], ["skypop", 1, -2.75]]
            .map(([id, d, z]) => ({ id, pos: [d * 5.615, 2.02, z], yaw: -90 * d, w: .78, h: 1.06 })),
        shelves: shelf(5.63, 1.15, 2.75, DUNK, "#1d2c55"),
        battens: [-1, 1].map(d => ({ x: d * 5.4, z0: -4.1, z1: .85, ys: [3.25, 3.88], wood: "#1d2c55", lineup: DUNK })),
        drops: drops(4.9, 4.76, [2.3, .6, -1.0, -2.6], 13, DUNK, "#1d2c55", 1.15),
        bunting: [{ a: [-5.5, 4.4, 3.2], b: [5.5, 4.4, 3.2], sag: .22, count: 28, colors: ["#e63741", "#fff2dc", "#1d2c55", "#ffc640"] }],
        // on the john boat's thwarts (top y .442), between the shipped oars, faced toward the walk
        sitters: [{ item: ["clown"], pos: [-4.1, .442, .891], yaw: 14, scale: .88 }, { item: ["towel", "#23bccc"], pos: [-3.206, .442, .566], yaw: -8, scale: .95 },
            { item: ["stitches"], pos: [-2.473, .442, .299], yaw: 20, scale: 1.05 }],
        lights: [{ pos: [-4.5, 3.4, 1.9], range: 4.2, intensity: 1.2 }, { pos: [4.5, 3.4, 1.9], range: 4.2, intensity: 1.2 }]
    },
    axemarks: {
        name: "Axe Marks The Spot", seed: 54, fill: .27,
        shelves: shelf(4.4, 1.4, 2.85, [["ox"], ["bear", "#7a4a28", "#b5322a"], ["log"], ["bear", "#2f5b2c", "#f0d9a6"], ["axe"]], "#3a1712"),
        drops: drops(4.3, 4.85, [2.4, .7, -1.0, -2.7, -4.4], 13, [["axe"], ["log"], ["bear", "#7a4a28", "#b5322a"], ["ox"], ["axe"], ["bear", "#2f5b2c", "#f0d9a6"]], "#3a1712", 1.3),
        slats: [{ set: "timber", tint: "#d2ad85", rail: "#3a1712", walls: [{ z: -7.195, x0: -4.72, x1: 4.72, y1: 3.15, skirt: false }] }],
        counter: { set: "axemarks", x0: -4.93, x1: 4.93, z0: 2.94, z1: 3.96, y: .853 },
        props: [{ node: "Props axemarks floor", pos: [0, 0, 0] }],
        // Upper row on both cabin walls, over the lantern hooks and under the battens; frame backs 4.8 cm proud of the logs (inner reach x 4.648).
        posters: [-1, 1].flatMap(d => (d < 0 ? [["duck", -3.2], ["dine", -5.3]] : [["soccer", -3.2], ["pierce", -5.3]])
            .map(([id, z]) => ({ id, pos: [d * 4.6, 2.72, z], yaw: -90 * d, w: .62, h: .84 }))),    // logging camp: lane logs, stumps, log piles, saws, firewood cords
        battens: [-1, 1].map(d => ({ x: d * 4.3, z0: -6.4, z1: 3.0, ys: [3.62, 4.25], wood: "#3a1712",
            lineup: [["ox"], ["log"], ["axe"], ["bear", "#7a4a28", "#b5322a"], ["log"], ["axe"], ["bear", "#2f5b2c", "#f0d9a6"]] })),
        bunting: [-2.0, 1.4].map(z => ({ a: [-4.4, 5.0, z], b: [4.4, 5.0, z], sag: .38, count: 24, colors: ["#b5322a", "#2f5b2c", "#f0d9a6"] }))
    }
};
