// Patty's Pub: the Dapper Darts booth (id targetdarts) dressed as an old-world public house in green and white.
// Everything here is parented to the booth root (booth-local metres: +z toward the walk, counter top y .88,
// rear wall inner face z -7.205, side wall inner faces x ±4.785). Small parts are merged per material,
// so the hundreds of prizes, bottles and bulbs cost a few dozen draw calls.
import {
    Entity, Mesh, MeshInstance, Mat4, Quat, Vec3, Color, StandardMaterial, Texture,
    BoxGeometry, SphereGeometry, CylinderGeometry, BLEND_NORMAL, CULLFACE_NONE,
    ADDRESS_REPEAT, ADDRESS_CLAMP_TO_EDGE, Asset
} from "playcanvas";
// The Blender half of the dressing (Assets/Booth/Target Darts/build.py): the walnut bartop with its
// marquetry dartboard inlays, glass pints, dart holders, wall cabinets, tables, stools, barrels and the plush prizes.
import pubModelUrl from "./models/darts-pub.glb?url";

const W = 4.735, BACK = -7.205, FRONT = 3.95, COUNTER_BACK = 2.94, TOP = .88;
const ceil = z => 4.87 + (FRONT - z) * .08;

function mulberry(a) {
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// Unit primitives (box 1 m, sphere and cylinder 1 m across) matching the render component's built-ins.
const SHAPES = {};
function shape(type) {
    if (SHAPES[type]) return SHAPES[type];
    let g;
    if (type === "box") g = new BoxGeometry();
    else if (type === "sphere") g = new SphereGeometry({ latitudeBands: 8, longitudeBands: 12 });
    else if (type === "ball") g = new SphereGeometry({ latitudeBands: 5, longitudeBands: 8 });
    else if (type === "cylinder") g = new CylinderGeometry({ heightSegments: 1, capSegments: 14 });
    else if (type === "tri") {
        // A two-sided pennant: top edge on y=0, point at y=-1.
        g = { positions: [-.5,0,0, .5,0,0, 0,-1,0, -.5,0,0, .5,0,0, 0,-1,0], normals: [0,0,1, 0,0,1, 0,0,1, 0,0,-1, 0,0,-1, 0,0,-1],
            uvs: [0,1, 1,1, .5,0, 0,1, 1,1, .5,0], indices: [0,2,1, 3,4,5] };
    }
    return SHAPES[type] = { p: g.positions, n: g.normals, uv: g.uvs, i: g.indices };
}
// Which way the engine's own UVs run, so canvas art on our quads reads the same way it does on a box face.
const UVS = (() => {
    const g = shape("box");
    let top = 1, left = 0;
    for (let k = 0; k < g.p.length / 3; k++) if (g.n[k*3+2] > .9) {
        if (g.p[k*3+1] > 0) top = g.uv[k*2+1];
        if (g.p[k*3] < 0) left = g.uv[k*2];
    }
    return { top, bottom: 1 - top, left, right: 1 - left };
})();

class Kit {
    constructor() { this.parts = new Map(); this.frame = null; }
    list(mat) { let l = this.parts.get(mat); if (!l) this.parts.set(mat, l = []); return l; }
    add(mat, type, pos, size, euler = [0,0,0]) {
        const m = new Mat4().setTRS(new Vec3(...pos), new Quat().setFromEulerAngles(...euler), new Vec3(...size));
        this.list(mat).push({ type, m: this.frame ? new Mat4().mul2(this.frame, m) : m });
    }
    // A primitive stretched along a world direction: local x follows a→b.
    span(mat, type, a, b, thick) {
        const d = new Vec3(b[0]-a[0], b[1]-a[1], b[2]-a[2]), len = d.length(); d.mulScalar(1/len);
        const up = Math.abs(d.y) > .9 ? new Vec3(1,0,0) : new Vec3(0,1,0);
        const z = new Vec3().cross(d, up).normalize(), y = new Vec3().cross(z, d).normalize();
        const m = new Mat4(), e = m.data;
        e.set([d.x*len,d.y*len,d.z*len,0, y.x*thick,y.y*thick,y.z*thick,0, z.x*thick,z.y*thick,z.z*thick,0, (a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,1]);
        this.list(mat).push({ type, m: this.frame ? new Mat4().mul2(this.frame, m) : m });
    }
    // Two-sided quad through four corners (bottom-left, bottom-right, top-right, top-left); uv per corner.
    quad(mat, pts, uv = [[UVS.left,UVS.bottom],[UVS.right,UVS.bottom],[UVS.right,UVS.top],[UVS.left,UVS.top]]) {
        this.list(mat).push({ type: "quad", m: this.frame ? this.frame.clone() : null, pts, uv });
    }
    place(pos, yaw = 0, scale = 1, fn) {
        const prev = this.frame;
        const f = new Mat4().setTRS(new Vec3(...pos), new Quat().setFromEulerAngles(0, yaw, 0), new Vec3(scale, scale, scale));
        this.frame = prev ? new Mat4().mul2(prev, f) : f;
        try { fn(); } finally { this.frame = prev; }
    }
    build(device, parent, name, meshes, castShadows = false) {
        const v = new Vec3(), nv = new Vec3(), nm = new Mat4();
        for (const [mat, list] of this.parts) {
            let P = [], N = [], U = [], I = [];
            const flush = () => {
                if (!I.length) return;
                const mesh = new Mesh(device);
                mesh.setPositions(P); mesh.setNormals(N); mesh.setUvs(0, U); mesh.setIndices(I); mesh.update();
                meshes.push(mesh);
                const e = new Entity(name + " · " + mat.name);
                e.addComponent("render", { meshInstances: [new MeshInstance(mesh, mat)], castShadows, receiveShadows: true });
                parent.addChild(e);
                P = []; N = []; U = []; I = [];
            };
            for (const part of list) {
                if (part.type === "quad") {
                    if (P.length / 3 > 60000) flush();
                    const base = P.length / 3, w = part.pts.map(p => { v.set(...p); if (part.m) part.m.transformPoint(v, v); return [v.x, v.y, v.z]; });
                    const a = new Vec3(...w[0]), n = new Vec3().cross(new Vec3(...w[1]).sub(a), new Vec3(...w[3]).sub(a)).normalize();
                    for (const side of [1, -1]) for (let k = 0; k < 4; k++) { P.push(...w[k]); N.push(n.x*side, n.y*side, n.z*side); U.push(...part.uv[k]); }
                    I.push(base, base+1, base+2, base, base+2, base+3, base+4, base+6, base+5, base+4, base+7, base+6);
                    continue;
                }
                const g = shape(part.type);
                if (P.length / 3 + g.p.length / 3 > 60000) flush();
                const base = P.length / 3;
                nm.copy(part.m).invert().transpose();
                for (let k = 0; k < g.p.length; k += 3) {
                    v.set(g.p[k], g.p[k+1], g.p[k+2]); part.m.transformPoint(v, v); P.push(v.x, v.y, v.z);
                    nv.set(g.n[k], g.n[k+1], g.n[k+2]); nm.transformVector(nv, nv); nv.normalize(); N.push(nv.x, nv.y, nv.z);
                }
                U.push(...g.uv);
                for (const i of g.i) I.push(base + i);
            }
            flush();
        }
        this.parts.clear();
    }
}

// Lamp seats for channel letters (the marquee.py method): erode the glyph mask on a grid of step
// lampR*.48, keep cells at least a lamp radius deep, take the deepest first and space them out.
function lampSpots(alpha, cw, ch, s, lampR, spacing) {
    const g = lampR * .48, gp = g / s, gw = Math.floor(cw / gp), gh = Math.floor(ch / gp), d = new Float32Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++)
        d[j*gw+i] = alpha[(Math.floor((j+.5)*gp) * cw + Math.floor((i+.5)*gp)) * 4 + 3] > 127 ? 1e6 : 0;
    const R = Math.SQRT2;
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
        const k = j*gw+i; if (!d[k]) continue;
        d[k] = Math.min(d[k], i ? d[k-1]+1 : 1, j ? d[k-gw]+1 : 1, i && j ? d[k-gw-1]+R : R, i < gw-1 && j ? d[k-gw+1]+R : R);
    }
    for (let j = gh-1; j >= 0; j--) for (let i = gw-1; i >= 0; i--) {
        const k = j*gw+i; if (!d[k]) continue;
        d[k] = Math.min(d[k], i < gw-1 ? d[k+1]+1 : 1, j < gh-1 ? d[k+gw]+1 : 1, i < gw-1 && j < gh-1 ? d[k+gw+1]+R : R, i && j < gh-1 ? d[k+gw-1]+R : R);
    }
    const cand = [];
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const depth = (d[j*gw+i] - .5) * g; if (depth >= lampR * 1.03) cand.push([depth, (i+.5)*gp, (j+.5)*gp]); }
    cand.sort((a, b) => b[0] - a[0]);
    const keep = [], sp = spacing / s;
    for (const [, x, y] of cand) if (keep.every(k => (k[0]-x)**2 + (k[1]-y)**2 >= sp*sp)) keep.push([x, y]);
    return keep;
}

export function dressPub(app, root, { flight, fetchModel }) {
    const device = app.graphicsDevice, mats = [], texs = [], meshes = [], kit = new Kit(), glow = new Kit();
    const pub = new Entity("Patty's Pub dressing"); root.addChild(pub);
    const rng = mulberry(1891);
    function mat(name, hex, o = {}) {
        const m = new StandardMaterial(); m.name = "Pub " + name; m.diffuse.fromString(hex); m.gloss = o.gloss ?? .35;
        if (o.metal != null) { m.useMetalness = true; m.metalness = o.metal; }
        if (o.glow) { m.emissive.fromString(o.glow); m.emissiveIntensity = o.ei ?? 1; }
        if (o.map) { m.diffuseMap = o.map; if (o.tiling) m.diffuseMapTiling.set(...o.tiling); }
        if (o.emap) { m.emissiveMap = o.emap; m.emissive.set(o.emapLevel, o.emapLevel, o.emapLevel); }
        if (o.alpha) { m.opacityMap = o.alpha; m.opacityMapChannel = "a"; m.alphaTest = .5; }
        if (o.opacity != null) { m.opacity = o.opacity; m.blendType = BLEND_NORMAL; m.depthWrite = false; }
        m.cull = CULLFACE_NONE;
        m.update(); mats.push(m); return m;
    }
    function canvas(name, w, h, draw, repeat = false) {
        const c = document.createElement("canvas"); c.width = w; c.height = h;
        const ctx = c.getContext("2d"); ctx.save(); draw(ctx, w, h); ctx.restore();
        const address = repeat ? ADDRESS_REPEAT : ADDRESS_CLAMP_TO_EDGE;
        const tex = new Texture(device, { name, srgb: true, anisotropy: 8, addressU: address, addressV: address });
        tex.setSource(c); texs.push(tex);
        return { tex, c, ctx };
    }
    const lights = [];
    function light(name, pos, range, intensity, color = [1, .82, .6]) {
        const e = new Entity(name); pub.addChild(e); e.setLocalPosition(...pos);
        e.addComponent("light", { type: "omni", color: new Color(...color), range, intensity, castShadows: false });
        lights.push(e);
    }

    // ---- Palette ----
    const C = {
        green: mat("bottle green paint", "#1d5236", { gloss: .55 }), deep: mat("deep green", "#143a27", { gloss: .5 }),
        cream: mat("cream enamel", "#efe6cf", { gloss: .4 }), plaster: mat("cream plaster", "#e9dfc4", { gloss: .12 }),
        oak: mat("dark oak", "#3e2414", { gloss: .45 }), mahogany: mat("polished mahogany", "#4b1f12", { gloss: .78 }),
        brass: mat("brass", "#c89a45", { gloss: .72, metal: .75 }), iron: mat("black iron", "#1a1714", { gloss: .4 }),
        pewter: mat("pewter", "#8c8f8c", { gloss: .7, metal: .7 }), white: mat("plush white", "#f3efe4", { gloss: .15 }),
        plushGreen: mat("plush green", "#2f8b4a", { gloss: .12 }), gold: mat("plush gold", "#d8aa3c", { gloss: .2 }),
        brown: mat("plush brown", "#7a4a28", { gloss: .12 }), black: mat("button black", "#121212", { gloss: .8 }),
        amber: mat("plush amber", "#d4851c", { gloss: .15 }), red: mat("plush red", "#b52b2b", { gloss: .15 }),
        pink: mat("plush pink", "#e6a3a6", { gloss: .1 }),
        bottleGreen: mat("bottle glass green", "#1c4d26", { gloss: .92 }), bottleAmber: mat("bottle glass amber", "#6e3509", { gloss: .92 }),
        bottleClear: mat("bottle glass clear", "#b9c9c0", { gloss: .95 }), label: mat("bottle label", "#efe2bd", { gloss: .2 }),
        beer: mat("ale", "#c27311", { gloss: .9, glow: "#6b3300", ei: .55 }), foam: mat("foam head", "#f7efd9", { gloss: .25 }),
        glass: mat("pint glass", "#ffffff", { gloss: .95, opacity: .2 }),
        lantern: mat("lantern glass", "#ffe6b3", { glow: "#ffc779", ei: 2.1 }),
        mirror: mat("mirror", "#5f6d6c", { gloss: .82, metal: .6 }),
        collar: mat("lamp collar", "#4a3a22", { gloss: .6, metal: .6 })
    };
    const bulbOff = "#fff6de", bulbGlow = "#ffd88e";
    const chase = [0, 1, 2].map(i => mat("chase bulbs " + i, bulbOff, { glow: bulbGlow, ei: 2 }));

    // ---- Floor: hardwood pub boards ----
    const planks = canvas("Pub floorboards", 1024, 1024, (ctx, w, h) => {
        const n = 8, pw = w / n;
        for (let i = 0; i < n; i++) {
            let y = -rng() * h;
            while (y < h) {
                const len = h * (.45 + rng() * .5), hue = 22 + rng() * 10, light = 40 + rng() * 14;
                ctx.fillStyle = `hsl(${hue},${46 + rng() * 12}%,${light}%)`; ctx.fillRect(i * pw, y, pw, len);
                for (let g = 0; g < 26; g++) {
                    ctx.strokeStyle = `hsla(${hue - 6},50%,${light - 8 + rng() * 6}%,${.25 + rng() * .3})`; ctx.lineWidth = 1 + rng() * 2;
                    const gx = i * pw + rng() * pw; ctx.beginPath(); ctx.moveTo(gx, y);
                    ctx.bezierCurveTo(gx + (rng() - .5) * 14, y + len * .33, gx + (rng() - .5) * 14, y + len * .66, gx + (rng() - .5) * 8, y + len); ctx.stroke();
                }
                ctx.fillStyle = "rgba(10,5,2,.85)"; ctx.fillRect(i * pw, y, pw, 3);
                y += len;
            }
            ctx.fillStyle = "rgba(10,5,2,.9)"; ctx.fillRect(i * pw, 0, 3, h);
        }
        // Wear down the middle of the boards where the customers' side of the booth would scuff.
        const sheen = ctx.createLinearGradient(0, 0, w, 0);
        sheen.addColorStop(0, "rgba(255,220,170,0)"); sheen.addColorStop(.5, "rgba(255,220,170,.06)"); sheen.addColorStop(1, "rgba(255,220,170,0)");
        ctx.fillStyle = sheen; ctx.fillRect(0, 0, w, h);
    }, true);
    const floorMat = mat("hardwood floor", "#ffffff", { map: planks.tex, gloss: .55 });
    const tile = 1.2, fy = .052;
    kit.quad(floorMat, [[-W, fy, COUNTER_BACK], [W, fy, COUNTER_BACK], [W, fy, BACK], [-W, fy, BACK]],
        [[-W/tile, COUNTER_BACK/tile], [W/tile, COUNTER_BACK/tile], [W/tile, BACK/tile], [-W/tile, BACK/tile]]);

    // ---- Walls: green tongue-and-groove wainscot, cream plaster, oak rails ----
    const boards = canvas("Pub wainscot", 512, 256, (ctx, w, h) => {
        ctx.fillStyle = "#1c4c33"; ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 8; i++) {
            const x = i * w / 8, g = ctx.createLinearGradient(x, 0, x + w / 8, 0);
            g.addColorStop(0, "rgba(255,255,255,.09)"); g.addColorStop(.5, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(0,0,0,.18)");
            ctx.fillStyle = g; ctx.fillRect(x, 0, w / 8, h);
            ctx.fillStyle = "#0b2016"; ctx.fillRect(x, 0, 4, h);
        }
    }, true);
    const wainscot = mat("green wainscot", "#ffffff", { map: boards.tex, gloss: .6 });
    const wy0 = .06, wy1 = 1.2;
    for (const side of [-1, 1]) {
        const x = side * W;
        kit.quad(wainscot, [[x, wy0, BACK], [x, wy0, COUNTER_BACK], [x, wy1, COUNTER_BACK], [x, wy1, BACK]],
            [[BACK/.5, 0], [COUNTER_BACK/.5, 0], [COUNTER_BACK/.5, 1], [BACK/.5, 1]]);
        kit.quad(C.plaster, [[x, wy1, BACK], [x, wy1, FRONT], [x, ceil(FRONT), FRONT], [x, ceil(BACK), BACK]]);
        const zc = (BACK + COUNTER_BACK) / 2, len = COUNTER_BACK - BACK, xi = side * (W - .025);
        kit.add(C.oak, "box", [xi, wy1 + .02, zc], [.05, .07, len]);                       // dado rail
        kit.add(C.iron, "box", [xi, .13, zc], [.05, .15, len]);                            // skirting
        kit.add(C.oak, "box", [side * (W - .02), 2.38, (BACK + FRONT) / 2], [.04, .05, FRONT - BACK]); // picture rail
        // Wall plate under the canopy slope.
        kit.add(C.oak, "box", [side * (W - .06), ceil((BACK + FRONT) / 2) - .08, (BACK + FRONT) / 2], [.12, .16, FRONT - BACK], [Math.atan(.08) * 180 / Math.PI, 0, 0]);
    }
    kit.quad(wainscot, [[-W, wy0, BACK], [W, wy0, BACK], [W, wy1, BACK], [-W, wy1, BACK]], [[-W/.5, 0], [W/.5, 0], [W/.5, 1], [-W/.5, 1]]);
    kit.quad(C.plaster, [[-W, wy1, BACK], [W, wy1, BACK], [W, ceil(BACK), BACK], [-W, ceil(BACK), BACK]]);

    // ---- Ceiling: green-and-white striped awning cloth under oak beams ----
    const stripes = canvas("Pub awning stripes", 256, 64, (ctx, w, h) => {
        ctx.fillStyle = "#f0ead6"; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#1e6a40"; ctx.fillRect(0, 0, w / 2, h);
        const g = ctx.createLinearGradient(0, 0, w / 2, 0);
        g.addColorStop(0, "rgba(0,0,0,.18)"); g.addColorStop(.5, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.18)");
        ctx.fillStyle = g; ctx.fillRect(0, 0, w / 2, h); ctx.translate(w / 2, 0); ctx.fillRect(0, 0, w / 2, h);
    }, true);
    const awning = mat("striped awning", "#ffffff", { map: stripes.tex, gloss: .2 });
    const sw = .8;
    kit.quad(awning, [[-W, ceil(FRONT), FRONT], [W, ceil(FRONT), FRONT], [W, ceil(BACK), BACK], [-W, ceil(BACK), BACK]],
        [[-W/sw, 0], [W/sw, 0], [W/sw, 1], [-W/sw, 1]]);
    for (const z of [3.3, 1.1, -1.1, -3.3, -5.5]) kit.add(C.oak, "box", [0, ceil(z) - .1, z], [2 * W, .17, .14]);

    // ---- Bunting ----
    const flags = [C.plushGreen, C.white, C.gold];
    function bunting(a, b, sag, count, wpx, hpx, yaw = 0) {
        const pts = [];
        for (let k = 0; k <= count * 2; k++) {
            const t = k / (count * 2);
            pts.push([a[0] + (b[0]-a[0]) * t, a[1] + (b[1]-a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2]-a[2]) * t]);
        }
        for (let k = 0; k < pts.length - 1; k++) kit.span(C.cream, "box", pts[k], pts[k + 1], .012);
        for (let i = 0; i < count; i++) {
            const p = pts[i * 2 + 1];
            kit.place(p, yaw, 1, () => kit.add(flags[i % 3], "tri", [0, 0, 0], [wpx, hpx, 1]));
        }
    }
    bunting([-4.65, 5.0, 3.86], [4.65, 5.0, 3.86], .42, 30, .22, .27);
    for (const z of [.1, -2.3, -4.7]) bunting([-W, ceil(z) - .1, z], [W, ceil(z) - .1, z], .38, 26, .19, .23);

    // ---- Prizes ----
    // Each prize faces +z with its base at y 0, sized about 0.25–0.5 m.
    const P = C;
    const KINDS = {
        bear(c) {
            const parts = [[c,"sphere",[0,.12,0],[.22,.24,.18]],[c,"sphere",[0,.3,0],[.17,.16,.15]],[c,"sphere",[-.065,.37,0],[.06,.06,.04]],
                [c,"sphere",[.065,.37,0],[.06,.06,.04]],[P.cream,"sphere",[0,.285,.068],[.075,.055,.05]],[P.cream,"sphere",[0,.11,.07],[.12,.13,.05]],
                [P.black,"ball",[-.036,.322,.068],[.022,.022,.012]],[P.black,"ball",[.036,.322,.068],[.022,.022,.012]],[P.black,"ball",[0,.297,.094],[.026,.018,.014]],
                [c,"sphere",[-.115,.15,.03],[.07,.13,.07]],[c,"sphere",[.115,.15,.03],[.07,.13,.07]],[c,"sphere",[-.06,.025,.05],[.08,.06,.1]],[c,"sphere",[.06,.025,.05],[.08,.06,.1]]];
            parts.push([c === P.plushGreen ? P.white : P.plushGreen, "box", [0,.222,.07], [.09,.035,.02]]);
            return [parts, .4];
        },
        shamrock() {
            const g = P.plushGreen;
            return [[[g,"sphere",[-.075,.27,0],[.16,.15,.07]],[g,"sphere",[.075,.27,0],[.16,.15,.07]],[g,"sphere",[0,.375,0],[.16,.15,.07]],
                [P.deep,"cylinder",[.015,.1,0],[.03,.2,.03],[0,0,-10]],[P.white,"ball",[-.03,.3,.035],[.035,.035,.015]],[P.white,"ball",[.03,.3,.035],[.035,.035,.015]],
                [P.black,"ball",[-.03,.3,.043],[.016,.016,.008]],[P.black,"ball",[.03,.3,.043],[.016,.016,.008]],[P.red,"box",[0,.255,.036],[.04,.012,.01]]], .46];
        },
        hat() {
            return [[[P.plushGreen,"cylinder",[0,.125,0],[.19,.18,.19]],[P.plushGreen,"cylinder",[0,.035,0],[.33,.022,.33]],
                [P.white,"cylinder",[0,.07,0],[.196,.045,.196]],[P.gold,"box",[0,.07,.099],[.055,.038,.01]]], .22];
        },
        pint() {
            return [[[P.amber,"cylinder",[0,.11,0],[.16,.2,.16]],[P.foam,"cylinder",[0,.22,0],[.172,.05,.172]],[P.foam,"sphere",[.04,.25,.02],[.07,.05,.07]],
                [P.foam,"sphere",[-.035,.245,-.02],[.06,.045,.06]],[P.amber,"box",[.1,.11,0],[.035,.12,.04]],
                [P.black,"ball",[-.03,.14,.078],[.022,.026,.01]],[P.black,"ball",[.03,.14,.078],[.022,.026,.01]],[P.pink,"box",[0,.105,.079],[.04,.012,.006]]], .27];
        },
        bunny(c) {
            return [[[c,"sphere",[0,.12,0],[.2,.22,.17]],[c,"sphere",[0,.29,0],[.15,.14,.13]],[c,"sphere",[-.036,.43,0],[.045,.17,.03]],[c,"sphere",[.036,.43,0],[.045,.17,.03]],
                [P.pink,"sphere",[-.036,.43,.012],[.025,.12,.012]],[P.pink,"sphere",[.036,.43,.012],[.025,.12,.012]],[P.black,"ball",[-.032,.305,.06],[.02,.02,.01]],
                [P.black,"ball",[.032,.305,.06],[.02,.02,.01]],[P.pink,"ball",[0,.282,.066],[.02,.015,.01]],[P.gold,"box",[0,.21,.06],[.08,.03,.02]]], .52];
        },
        board() {
            return [[[P.black,"cylinder",[0,.14,0],[.28,.05,.28],[90,0,0]],[P.cream,"cylinder",[0,.14,.002],[.21,.05,.21],[90,0,0]],
                [P.plushGreen,"cylinder",[0,.14,.004],[.13,.05,.13],[90,0,0]],[P.red,"cylinder",[0,.14,.006],[.05,.05,.05],[90,0,0]]], .28];
        }
    };
    const LINEUP = [["bear",P.plushGreen],["shamrock"],["pint"],["bear",P.white],["hat"],["bunny",P.white],["board"],["bear",P.gold],["shamrock"],
        ["bunny",P.cream],["pint"],["bear",P.brown]];
    let prizeCount = 0;
    function prize(i, pos, yaw, scale, hookY = null) {
        const [kind, c] = LINEUP[i % LINEUP.length], [parts, h] = KINDS[kind](c);
        const base = hookY == null ? pos[1] : hookY - .06 - h * scale;
        kit.place([pos[0], base, pos[2]], yaw + (rng() - .5) * 14, scale, () => { for (const p of parts) kit.add(...p); });
        if (hookY != null) kit.add(C.cream, "box", [pos[0], hookY - .035, pos[2]], [.008, .07, .008]);
        prizeCount++;
    }
    // Side walls inside: three oak battens of hanging prizes above the picture rail.
    for (const side of [-1, 1]) {
        for (const hook of [3.36, 3.94, 4.5]) {
            kit.add(C.oak, "box", [side * (W - .03), hook + .02, (BACK + 2.75) / 2], [.05, .05, 2.75 - BACK - .2]);
            let i = Math.round(hook * 3) + (side > 0 ? 5 : 0);
            for (let z = 2.55; z > BACK + .25; z -= .42) prize(i++, [side * (W - .14), 0, z], side < 0 ? 90 : -90, 1, hook);
        }
    }
    // Front batten just inside the opening.
    kit.add(C.oak, "box", [0, 4.76, 3.42], [9.3, .05, .05]);
    { let i = 2; for (let x = -4.4; x <= 4.41; x += .4) prize(i++, [x, 0, 3.42], 0, 1.08, 4.74); }

    // ---- Pictures, posters, mirror and clock on the side walls ----
    function framed(name, pos, yaw, w, h, draw, gilt = false) {
        const art = canvas(name, 512, Math.round(512 * h / w), draw);
        const m = mat(name, "#ffffff", { map: art.tex, gloss: .5 });
        kit.place(pos, yaw, 1, () => {
            kit.add(gilt ? C.brass : C.oak, "box", [0, 0, -.012], [w + .09, h + .09, .03]);
            kit.quad(m, [[-w/2, -h/2, .006], [w/2, -h/2, .006], [w/2, h/2, .006], [-w/2, h/2, .006]]);
        });
    }
    function poster(title, tag, bg, fg, motif) {
        return (ctx, w, h) => {
            ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
            ctx.strokeStyle = fg; ctx.lineWidth = 10; ctx.strokeRect(18, 18, w - 36, h - 36);
            ctx.fillStyle = fg; ctx.textAlign = "center"; ctx.font = "bold 30px Georgia"; ctx.fillText("THE MIDWAY PRESENTS", w / 2, 78);
            motif(ctx, w, h);
            ctx.fillStyle = fg; ctx.font = "bold 74px Georgia"; ctx.fillText(title, w / 2, h - 150);
            ctx.font = "italic 34px Georgia"; ctx.fillText(tag, w / 2, h - 96);
        };
    }
    const circle = (ctx, x, y, r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
    const L = 90, R = -90, py = 1.82;
    framed("Poster Frog Bog", [-W + .03, py, 1.7], L, .52, .7, poster("FROG BOG", "Lily Pad Swamp", "#2f5b2c", "#f4e7b8", (ctx, w) => {
        circle(ctx, w/2, 330, 120, "#6fb64a"); circle(ctx, w/2 - 55, 240, 38, "#6fb64a"); circle(ctx, w/2 + 55, 240, 38, "#6fb64a");
        circle(ctx, w/2 - 55, 240, 18, "#111"); circle(ctx, w/2 + 55, 240, 18, "#111");
    }));
    framed("Painting glen", [-W + .03, py, -.9], L, .78, .56, (ctx, w, h) => {
        const sky = ctx.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#c9b98c"); sky.addColorStop(1, "#e7d5a4"); ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#566b3c"; ctx.beginPath(); ctx.moveTo(0, h * .62); ctx.quadraticCurveTo(w * .3, h * .38, w * .55, h * .58); ctx.quadraticCurveTo(w * .8, h * .44, w, h * .6); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
        ctx.fillStyle = "#3d4d2a"; ctx.fillRect(0, h * .78, w, h * .22);
        ctx.fillStyle = "#5c5448"; ctx.fillRect(w * .62, h * .3, 46, 90); ctx.fillRect(w * .7, h * .36, 70, 70);
        for (let i = 0; i < 4; i++) ctx.fillRect(w * .7 + i * 18, h * .32, 10, 14);
    }, true);
    framed("Poster Basket Case", [-W + .03, py, -3.5], L, .52, .7, poster("BASKET CASE", "Make it stay in the bushel", "#7a2a1d", "#f6e5c0", (ctx, w) => {
        ctx.fillStyle = "#c58b3e"; ctx.beginPath(); ctx.moveTo(w/2 - 120, 230); ctx.lineTo(w/2 + 120, 230); ctx.lineTo(w/2 + 90, 420); ctx.lineTo(w/2 - 90, 420); ctx.fill();
        ctx.strokeStyle = "#7a4f1f"; ctx.lineWidth = 6; for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(w/2 - 120 + i * 6, 230 + i * 38); ctx.lineTo(w/2 + 120 - i * 6, 230 + i * 38); ctx.stroke(); }
        circle(ctx, w/2 + 40, 190, 34, "#f2efe0");
    }));
    framed("Poster Paper Punch", [-W + .03, py, 2.55], L, .52, .7, poster("PAPER PUNCH", "Shoot out the red star", "#efe6cf", "#2a2a2a", (ctx, w) => {
        ctx.fillStyle = "#c8312a"; ctx.beginPath();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 46 : 112; ctx.lineTo(w/2 + r * Math.cos(a), 315 + r * Math.sin(a)); }
        ctx.fill(); circle(ctx, w/2 + 20, 300, 14, "#efe6cf"); circle(ctx, w/2 - 30, 330, 10, "#efe6cf");
    }));
    framed("Poster Mallard Lake", [-W + .03, py, .4], L, .52, .7, poster("MALLARD LAKE", "Knock down the ducks", "#2c5d6e", "#f5e6b4", (ctx, w) => {
        for (const [x, y] of [[150, 300], [w/2, 260], [w - 150, 300]]) {
            circle(ctx, x, y, 48, "#f0c23a"); circle(ctx, x + 34, y - 46, 26, "#f0c23a");
            ctx.fillStyle = "#e57a2a"; ctx.fillRect(x + 54, y - 50, 22, 10); circle(ctx, x + 40, y - 52, 5, "#111");
        }
        ctx.fillStyle = "#5c93a3"; ctx.fillRect(40, 345, w - 80, 26);
    }));
    framed("Mirror Patty's", [-W + .03, py, -6.0], L, .62, .7, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#8d9a9c"); g.addColorStop(.5, "#c9d2d2"); g.addColorStop(1, "#7b8789"); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#d9b25a"; ctx.textAlign = "center"; ctx.font = "italic bold 92px Georgia"; ctx.fillText("Patty's", w/2, h * .42);
        ctx.font = "bold 34px Georgia"; ctx.fillText("FINE ALES · STOUT", w/2, h * .58); ctx.fillText("& GOOD COMPANY", w/2, h * .68);
    }, true);
    framed("Poster Too Tired", [W - .03, py, 1.7], R, .52, .7, poster("TOO TIRED", "BadYear Stadium", "#1d3557", "#f1e2b0", (ctx, w) => {
        circle(ctx, w/2, 320, 130, "#111"); circle(ctx, w/2, 320, 70, "#555"); circle(ctx, w/2, 320, 40, "#1d3557");
    }));
    framed("Poster Spilled Milk", [W - .03, py, 2.55], R, .52, .7, poster("SPILLED MILK", "Knock 'em all off the shelf", "#7d1f22", "#f7ecd2", (ctx, w) => {
        for (const [x, y] of [[w/2 - 60, 330], [w/2 + 60, 330], [w/2, 230]]) {
            ctx.fillStyle = "#f4f1e8"; ctx.fillRect(x - 40, y - 60, 80, 110); ctx.fillStyle = "#4a78b8"; ctx.fillRect(x - 40, y - 20, 80, 30);
            ctx.fillStyle = "#d8d3c4"; ctx.fillRect(x - 22, y - 78, 44, 20);
        }
    }));
    framed("Poster Critter Crack Shot", [W - .03, py, .4], R, .52, .7, poster("CRITTER", "Crack Shot", "#3b4a24", "#f2e3b0", (ctx, w) => {
        circle(ctx, w/2, 310, 96, "#8a5a33"); circle(ctx, w/2 - 66, 228, 32, "#8a5a33"); circle(ctx, w/2 + 66, 228, 32, "#8a5a33");
        circle(ctx, w/2, 330, 44, "#d9b88e"); circle(ctx, w/2 - 34, 284, 13, "#111"); circle(ctx, w/2 + 34, 284, 13, "#111"); circle(ctx, w/2, 318, 12, "#2a1a12");
    }));
    framed("Poster Sky Pop", [W - .03, py, -3.5], R, .52, .7, poster("SKY POP", "Pop every balloon", "#26415e", "#fbe7a1", ctx => {
        for (const [x, y, c] of [[170, 260, "#e04848"], [270, 220, "#f2c14e"], [360, 290, "#5bb36a"], [250, 360, "#4a8fe0"]]) circle(ctx, x, y, 58, c);
    }));
    framed("Painting ship", [W - .03, py, -6.0], R, .78, .56, (ctx, w, h) => {
        ctx.fillStyle = "#cdbf98"; ctx.fillRect(0, 0, w, h); ctx.fillStyle = "#3e5a66"; ctx.fillRect(0, h * .66, w, h * .34);
        ctx.fillStyle = "#4a2e1a"; ctx.beginPath(); ctx.moveTo(w * .25, h * .66); ctx.lineTo(w * .75, h * .66); ctx.lineTo(w * .68, h * .76); ctx.lineTo(w * .32, h * .76); ctx.fill();
        ctx.fillStyle = "#f1e9d0"; for (const [x, s] of [[.38, .9], [.5, 1], [.62, .8]]) { ctx.beginPath(); ctx.moveTo(w * x, h * .64); ctx.lineTo(w * x, h * (.64 - .42 * s)); ctx.lineTo(w * (x + .09), h * .62); ctx.fill(); }
    }, true);
    // Clock with a cream face.
    {
        const face = canvas("Pub clock face", 256, 256, (ctx, w) => {
            circle(ctx, w/2, w/2, 124, "#f3ead2"); ctx.strokeStyle = "#1a1714"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(w/2, w/2, 112, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = "#1a1714"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "bold 22px Georgia";
            ["XII","I","II","III","IIII","V","VI","VII","VIII","IX","X","XI"].forEach((t, i) => { const a = i * Math.PI / 6; ctx.fillText(t, w/2 + Math.sin(a) * 94, w/2 - Math.cos(a) * 94); });
            ctx.lineCap = "round"; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(w/2, w/2); ctx.lineTo(w/2 + 40, w/2 - 30); ctx.stroke();
            ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(w/2, w/2); ctx.lineTo(w/2 - 10, w/2 - 80); ctx.stroke();
            ctx.font = "italic 16px Georgia"; ctx.fillText("Patty's", w/2, w/2 + 46);
        });
        const m = mat("clock face", "#ffffff", { map: face.tex, alpha: face.tex, gloss: .6 });
        kit.place([W - .03, py, -.9], R, 1, () => {
            kit.add(C.mahogany, "cylinder", [0, 0, -.025], [.6, .05, .6], [90, 0, 0]);
            kit.add(C.brass, "cylinder", [0, 0, -.018], [.52, .05, .52], [90, 0, 0]);
            kit.quad(m, [[-.25, -.25, .009], [.25, -.25, .009], [.25, .25, .009], [-.25, .25, .009]]);
        });
    }

    // ---- Bar-back on the rear wall ----
    const bz = BACK + .25;
    kit.add(C.green, "box", [0, .47, bz], [2 * W - .1, .94, .5]);
    kit.add(C.mahogany, "box", [0, .965, bz + .02], [2 * W - .06, .05, .56]);
    for (let x = -4.2; x <= 4.21; x += 1.05) kit.add(C.cream, "box", [x, .46, bz + .252], [.8, .55, .012]);
    kit.add(C.brass, "box", [0, .9, bz + .255], [2 * W - .1, .025, .012]);
    // Central mirror with gilt frame and etched lettering.
    kit.add(C.brass, "box", [0, 2.02, BACK + .02], [2.78, 1.78, .03]);
    kit.add(C.mirror, "box", [0, 2.02, BACK + .04], [2.6, 1.6, .012]);
    {
        const etch = canvas("Back-bar mirror lettering", 1024, 640, (ctx, w, h) => {
            ctx.fillStyle = "#e3bf68"; ctx.textAlign = "center";
            ctx.font = "italic bold 150px Georgia"; ctx.fillText("Patty's", w/2, 250);
            ctx.font = "bold 58px Georgia"; ctx.fillText("ALES · STOUTS · SPIRITS", w/2, 360);
            ctx.lineWidth = 6; ctx.strokeStyle = "#e3bf68"; ctx.strokeRect(30, 30, w - 60, h - 60);
            ctx.font = "italic 44px Georgia"; ctx.fillText("Darts league every night", w/2, 470);
        });
        const m = mat("mirror lettering", "#ffffff", { map: etch.tex, alpha: etch.tex, gloss: .8, emap: etch.tex, emapLevel: .25 });
        kit.quad(m, [[-1.3, 1.22, BACK + .05], [1.3, 1.22, BACK + .05], [1.3, 2.82, BACK + .05], [-1.3, 2.82, BACK + .05]]);
    }
    // Shelves of bottles and pewter either side of the mirror.
    const bottleKinds = [C.bottleGreen, C.bottleAmber, C.bottleClear, C.bottleGreen, C.pewter, C.bottleAmber];
    for (const side of [-1, 1]) for (const [k, y] of [1.42, 2.02, 2.62].entries()) {
        const xc = side * 3.07;
        kit.add(C.oak, "box", [xc, y, BACK + .16], [3.05, .04, .3]);
        for (const bx of [-1.3, 1.3]) kit.add(C.brass, "box", [xc + bx, y - .07, BACK + .08], [.03, .1, .14]);
        for (let i = 0; i < 12; i++) {
            const x = xc - 1.32 + i * .24, m = bottleKinds[(i + k * 2 + (side > 0 ? 3 : 0)) % bottleKinds.length], b = y + .02;
            if (m === C.pewter) {
                kit.add(m, "cylinder", [x, b + .075, BACK + .17], [.11, .15, .11]);
                kit.add(m, "box", [x + .07, b + .08, BACK + .17], [.025, .09, .03]);
            } else {
                const tall = .2 + (i % 3) * .03;
                kit.add(m, "cylinder", [x, b + tall / 2, BACK + .17], [.075, tall, .075]);
                kit.add(m, "cylinder", [x, b + tall + .05, BACK + .17], [.028, .1, .028]);
                kit.add(C.label, "box", [x, b + tall * .45, BACK + .207], [.055, .07, .004]);
                kit.add(C.iron, "cylinder", [x, b + tall + .105, BACK + .17], [.032, .02, .032]);
            }
        }
    }
    // Beer engine handles on the back bar.
    for (const x of [-.6, 0, .6]) {
        kit.add(C.brass, "cylinder", [x, 1.02, bz + .12], [.07, .06, .07]);
        kit.add(C.iron, "cylinder", [x, 1.18, bz + .14], [.034, .26, .034], [-10, 0, 0]);
        kit.add(C.cream, "cylinder", [x, 1.37, bz + .17], [.046, .14, .046], [-10, 0, 0]);
        kit.add(C.brass, "cylinder", [x, 1.29, bz + .155], [.05, .025, .05], [-10, 0, 0]);
    }

    // ---- Counter: cream panels, brass foot rail and the props ----
    for (const [x, w] of [[0, 1.4], [-2.3, 1.4], [2.3, 1.4], [-4.28, .74], [4.28, .74]]) {
        kit.add(C.cream, "box", [x, .36, 3.876], [w, .44, .012]);
        for (const [dx, dy, sx, sy] of [[0, .22, w, .02], [0, -.22, w, .02], [-w / 2, 0, .02, .46], [w / 2, 0, .02, .46]])
            kit.add(C.brass, "box", [x + dx, .36 + dy, 3.883], [sx, sy, .01]);
    }
    kit.add(C.brass, "cylinder", [0, .2, 4.16], [.05, 9.3, .05], [0, 0, 90]);
    for (let x = -4.5; x <= 4.51; x += 1.5) kit.add(C.brass, "box", [x, .2, 4.02], [.035, .035, .28]);
    const stations = [-3.45, -1.15, 1.15, 3.45];
    const card = canvas("Darts scorecard", 256, 340, (ctx, w, h) => {
        ctx.fillStyle = "#f7f2e2"; ctx.fillRect(0, 0, w, h); ctx.fillStyle = "#1d5236"; ctx.fillRect(0, 0, w, 54);
        ctx.fillStyle = "#f7f2e2"; ctx.textAlign = "center"; ctx.font = "bold 22px Georgia"; ctx.fillText("PATTY'S PUB", w/2, 24); ctx.font = "15px Georgia"; ctx.fillText("DARTS LEAGUE", w/2, 45);
        ctx.strokeStyle = "#7a8f80"; ctx.lineWidth = 2;
        for (let i = 0; i <= 8; i++) { ctx.beginPath(); ctx.moveTo(14, 70 + i * 32); ctx.lineTo(w - 14, 70 + i * 32); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(w/2, 70); ctx.lineTo(w/2, 326); ctx.stroke();
        ctx.fillStyle = "#2b2b44"; ctx.font = "italic 21px Georgia";
        const r = mulberry(42); for (let i = 0; i < 6; i++) { ctx.fillText(String(Math.floor(r() * 140 + 20)), w * .25, 95 + i * 32); ctx.fillText(String(Math.floor(r() * 140 + 20)), w * .75, 95 + i * 32); }
    });
    const cardMat = mat("scorecard", "#ffffff", { map: card.tex, gloss: .2 });
    stations.forEach((at, i) => {
        // Scorecard and pencil.
        kit.place([at - .45, TOP + .0048, 3.42], 8 - i * 5, 1, () => {
            kit.quad(cardMat, [[-.085, 0, .115], [.085, 0, .115], [.085, 0, -.115], [-.085, 0, -.115]]);
            kit.add(C.gold, "cylinder", [.11, .005, .02], [.009, .16, .009], [90, 0, 20]);
            kit.add(C.iron, "cylinder", [.11 + .027, .005, .02 - .075], [.004, .012, .004], [90, 0, 20]);
        });
    });

    // ---- The Blender model ----
    const pubAsset = new Asset("Patty's Pub Blender dressing", "container", { url: pubModelUrl, filename: "darts-pub.glb" });
    let pubModel = null;
    const loaded = fetchModel ? fetchModel(pubModelUrl).then(url => new Promise((resolve, reject) => {
        pubAsset.file = { url, filename: "darts-pub.glb" };
        pubAsset.once("error", reject);
        pubAsset.once("load", () => {
            pubModel = pubAsset.resource.instantiateRenderEntity();
            pub.addChild(pubModel);
            // The pint glasses export opaque; make them clear glass that the beer shows through.
            for (const m of pubAsset.resource.materials ?? []) {
                const mt = m.resource ?? m;
                if (!/^Pint glass/.test(mt.name)) continue;
                mt.blendType = BLEND_NORMAL; mt.opacity = .12; mt.depthWrite = false; mt.cull = CULLFACE_NONE;
                mt.useMetalness = true; mt.metalness = 0; mt.gloss = .95; mt.update();
            }
            resolve();
        });
        app.assets.add(pubAsset); app.assets.load(pubAsset);
    })) : Promise.resolve();

    // ---- Hanging lanterns ----
    function lantern(x, y, z) {
        kit.add(C.iron, "cylinder", [x, (y + .34 + ceil(z) - .18) / 2, z], [.014, ceil(z) - .18 - y - .34, .014]);
        kit.add(C.iron, "cylinder", [x, y + .3, z], [.27, .06, .27]);
        kit.add(C.iron, "sphere", [x, y + .36, z], [.08, .08, .08]);
        kit.add(C.lantern, "cylinder", [x, y + .08, z], [.21, .38, .21]);
        kit.add(C.iron, "cylinder", [x, y - .13, z], [.25, .05, .25]);
        for (const [dx, dz] of [[.1, .1], [-.1, .1], [.1, -.1], [-.1, -.1]]) kit.add(C.brass, "box", [x + dx, y + .08, z + dz], [.018, .38, .018]);
    }
    for (const x of [-2.3, 0, 2.3]) { lantern(x, 3.75, 1.0); light("Pub lantern light", [x, 3.75, 1.0], 5.6, 1.25); }
    for (const x of [-2.3, 0, 2.3]) { lantern(x, 4.3, -3.6); light("Pub lantern light", [x, 4.3, -3.6], 5.6, 1.15); }

    // ---- Bulb-letter marquees ----
    // Channel letters: enamel faces with gilt returns stacked behind them, and a lamp seated at each of
    // the deepest points inside the strokes, one material per letter so the sign can spell itself out.
    function channelWord(text, { cx, cy, z, width, height, depth, lampR, spacing, family = "Georgia", tracking = 14 }) {
        const F = 240, probe = document.createElement("canvas").getContext("2d");
        probe.font = `900 ${F}px ${family}`; probe.letterSpacing = tracking + "px";
        const mt = probe.measureText(text), asc = mt.actualBoundingBoxAscent, desc = mt.actualBoundingBoxDescent;
        const left = mt.actualBoundingBoxLeft, tw = left + mt.actualBoundingBoxRight, pad = 16;
        const cw = Math.ceil(tw) + pad * 2, ch = Math.ceil(asc + desc) + pad * 2, s = Math.min(width / tw, height / (asc + desc));
        const setup = ctx => { ctx.font = probe.font; ctx.letterSpacing = probe.letterSpacing; ctx.textBaseline = "alphabetic"; };
        const ox = pad + left, oy = pad + asc;
        const face = canvas("Channel letters " + text, cw, ch, ctx => {
            setup(ctx); ctx.fillStyle = "#fbf3dc"; ctx.fillText(text, ox, oy);
            ctx.globalCompositeOperation = "source-atop"; ctx.lineWidth = 14; ctx.strokeStyle = "#c9993d"; ctx.strokeText(text, ox, oy);
        });
        const alpha = face.ctx.getImageData(0, 0, cw, ch).data;
        const faceMat = mat("letter face " + text, "#ffffff", { map: face.tex, alpha: face.tex, emap: face.tex, emapLevel: .42, gloss: .55 });
        const giltMat = mat("letter returns " + text, "#b98d34", { alpha: face.tex, gloss: .6, metal: .7 });
        const hw = cw * s / 2, hh = ch * s / 2, quadAt = (m, zz) => kit.quad(m, [[cx - hw, cy - hh, zz], [cx + hw, cy - hh, zz], [cx + hw, cy + hh, zz], [cx - hw, cy + hh, zz]]);
        for (let zz = z; zz < z + depth - .001; zz += .011) quadAt(giltMat, zz);
        quadAt(faceMat, z + depth);
        // Letter boundaries in canvas pixels.
        const edges = [];
        for (let i = 0; i < text.length; i++) if (text[i] !== " ") edges.push([ox + probe.measureText(text.slice(0, i)).width, i]);
        const letterMats = [...text].map((ch, i) => ch === " " ? null : mat("letter lamps " + text + " " + i, bulbOff, { glow: bulbGlow, ei: 2.6 }));
        let count = 0;
        for (const [px, py] of lampSpots(alpha, cw, ch, s, lampR, spacing)) {
            let li = edges[0][1]; for (const [ex, i] of edges) if (ex <= px + 2) li = i;
            const x = cx + (px - cw / 2) * s, y = cy + (ch / 2 - py) * s;
            glow.add(letterMats[li], "ball", [x, y, z + depth + lampR * .55], [lampR * 2, lampR * 2, lampR * 1.6]);
            kit.add(C.collar, "cylinder", [x, y, z + depth + .004], [lampR * 2.7, .008, lampR * 2.7], [90, 0, 0]);
            count++;
        }
        return { mats: letterMats.filter(Boolean), count };
    }
    function chaseBorder(x0, x1, y0, y1, z, step, r) {
        const pts = [], run = (ax, ay, bx, by) => { const n = Math.round(Math.hypot(bx - ax, by - ay) / step); for (let i = 0; i < n; i++) pts.push([ax + (bx - ax) * i / n, ay + (by - ay) * i / n]); };
        run(x0, y0, x1, y0); run(x1, y0, x1, y1); run(x1, y1, x0, y1); run(x0, y1, x0, y0);
        pts.forEach(([x, y], i) => {
            glow.add(chase[i % 3], "ball", [x, y, z + r * .6], [r * 2, r * 2, r * 1.6]);
            kit.add(C.collar, "cylinder", [x, y, z + .004], [r * 2.8, .008, r * 2.8], [90, 0, 0]);
        });
        return pts.length;
    }
    function giltFrame(cx, cy, z, w, h, t = .09) {
        kit.add(C.brass, "box", [cx, cy + h / 2, z], [w + t, t, .07]); kit.add(C.brass, "box", [cx, cy - h / 2, z], [w + t, t, .07]);
        kit.add(C.brass, "box", [cx - w / 2, cy, z], [t, h + t, .07]); kit.add(C.brass, "box", [cx + w / 2, cy, z], [t, h, .07]);
    }

    // Giant front marquee above the opening.
    const mw = 10.3, mh = 2.32, mcy = 6.21, mz = 4.27;
    kit.add(C.deep, "box", [0, mcy, mz], [mw, mh, .12]);
    giltFrame(0, mcy, mz + .04, mw, mh);
    const board = canvas("Dapper Darts marquee board", 2048, 462, (ctx, w, h) => {
        ctx.fillStyle = "#143a27"; ctx.fillRect(0, 0, w, h);
        const g = ctx.createRadialGradient(w/2, h * .45, 40, w/2, h * .45, w * .55); g.addColorStop(0, "rgba(60,130,90,.35)"); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#d4a84f"; ctx.lineWidth = 5; ctx.strokeRect(60, 58, w - 120, h - 116); ctx.lineWidth = 2; ctx.strokeRect(74, 72, w - 148, h - 144);
        ctx.fillStyle = "#f6dc94"; ctx.textAlign = "center"; ctx.font = "bold italic 54px Georgia";
        ctx.fillText("~  Patty's Public House  ·  Est. 1891  ~", w/2, h - 96);
        for (const sx of [130, w - 130]) { for (const [dx, dy] of [[-14, 0], [14, 0], [0, -22]]) circle(ctx, sx + dx, h/2 + dy, 16, "#3b9a5c"); ctx.fillStyle = "#3b9a5c"; ctx.fillRect(sx - 3, h/2 + 8, 6, 26); }
    });
    const boardMat = mat("marquee board face", "#ffffff", { map: board.tex, emap: board.tex, emapLevel: .45, gloss: .5 });
    kit.quad(boardMat, [[-mw/2, mcy - mh/2, mz + .061], [mw/2, mcy - mh/2, mz + .061], [mw/2, mcy + mh/2, mz + .061], [-mw/2, mcy + mh/2, mz + .061]]);
    const front = channelWord("DAPPER DARTS", { cx: 0, cy: mcy + .22, z: mz + .062, width: 8.7, height: 1.18, depth: .15, lampR: .037, spacing: .14 });
    chaseBorder(-mw/2 + .17, mw/2 - .17, mcy - mh/2 + .17, mcy + mh/2 - .17, mz + .062, .21, .036);
    // Crest with finials.
    kit.add(C.deep, "box", [0, mcy + mh/2 + .2, mz], [2.6, .4, .1]);
    giltFrame(0, mcy + mh/2 + .22, mz + .03, 2.6, .36, .05);
    for (const x of [-mw/2, mw/2, -1.3, 1.3]) kit.add(C.brass, "sphere", [x, mcy + mh/2 + (Math.abs(x) > 2 ? .1 : .48), mz], [.16, .16, .16]);
    chaseBorder(-1.15, 1.15, mcy + mh/2 + .1, mcy + mh/2 + .32, mz + .052, .19, .028);

    // Patty's Pub sign high on the back wall.
    const sw2 = 5.6, sh2 = 1.5, scy = 3.98, sz = BACK + .06;
    kit.add(C.deep, "box", [0, scy, sz], [sw2, sh2, .1]);
    giltFrame(0, scy, sz + .03, sw2, sh2, .07);
    const back = channelWord("PATTY’S PUB", { cx: 0, cy: scy + .02, z: sz + .051, width: 4.75, height: .86, depth: .12, lampR: .03, spacing: .115 });
    chaseBorder(-sw2/2 + .13, sw2/2 - .13, scy - sh2/2 + .13, scy + sh2/2 - .13, sz + .051, .18, .028);

    // ---- Outdoor prize stand on the left wall, facing the Frog Bog gap ----
    {
        const sx = -4.9, z0 = -2.55, z1 = 3.4, zc = (z0 + z1) / 2, len = z1 - z0;
        kit.add(C.cream, "box", [sx - .025, 2.2, zc], [.05, 2.8, len]);
        for (const [y, h] of [[.8, .06], [3.6, .06]]) kit.add(C.green, "box", [sx - .05, y, zc], [.03, h, len]);
        for (const z of [z0, z1]) kit.add(C.green, "box", [sx - .05, 2.2, z], [.03, 2.86, .06]);
        kit.add(C.green, "box", [sx - .3, .475, zc], [.5, .95, len]);
        kit.add(C.green, "box", [sx - .65, .25, zc], [.3, .5, len]);
        kit.add(C.cream, "box", [sx - .551, .7, zc], [.004, .06, len]); kit.add(C.cream, "box", [sx - .801, .3, zc], [.004, .06, len]);
        for (const z of [z0 - .03, z1 + .03]) kit.add(C.cream, "box", [-5.82, 1.92, z], [.06, 3.84, .06]);
        kit.quad(awning, [[-4.92, 3.98, z0 - .1], [-4.92, 3.98, z1 + .1], [-5.9, 3.74, z1 + .1], [-5.9, 3.74, z0 - .1]],
            [[z0 / sw, 0], [z1 / sw, 0], [z1 / sw, 1], [z0 / sw, 1]]);
        kit.add(C.green, "box", [-5.9, 3.66, zc], [.03, .18, len + .2]);
        bunting([-5.92, 3.6, z0], [-5.92, 3.6, z1], .18, 18, .16, .2, -90);
        for (const [hook, i0] of [[2.35, 0], [2.98, 4], [3.55, 7]]) {
            kit.add(C.oak, "box", [sx - .07, hook + .02, zc], [.04, .04, len - .1]);
            let i = i0; for (let z = z1 - .25; z > z0 + .2; z -= .42) prize(i++, [sx - .17, 0, z], -90, 1, hook);
        }
        let i = 3;
        for (let z = z1 - .25; z > z0 + .2; z -= .4) prize(i++, [sx - .3, .95, z], -90, 1.2);
        for (let z = z1 - .45; z > z0 + .2; z -= .4) prize(i++, [sx - .65, .5, z], -90, 1.25);
        const sign = canvas("Prize stand sign", 512, 180, (ctx, w, h) => {
            ctx.fillStyle = "#143a27"; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = "#d4a84f"; ctx.lineWidth = 8; ctx.strokeRect(10, 10, w - 20, h - 20);
            ctx.fillStyle = "#f1e6c6"; ctx.textAlign = "center"; ctx.font = "bold 92px Georgia"; ctx.fillText("PRIZES", w/2, 118);
            ctx.font = "italic 28px Georgia"; ctx.fillText("Win a pint-sized pal", w/2, 158);
        });
        const signMat = mat("prize sign", "#ffffff", { map: sign.tex, emap: sign.tex, emapLevel: .3 });
        kit.add(C.deep, "box", [-5.4, 4.2, z1 + .05], [1.0, .38, .05]);
        kit.quad(signMat, [[-5.88, 4.03, z1 + .08], [-4.92, 4.03, z1 + .08], [-4.92, 4.37, z1 + .08], [-5.88, 4.37, z1 + .08]]);
        light("Prize stand light", [-6.25, 3.1, .5], 4.6, 1.3);
    }

    // ---- Lights ----
    light("Marquee wash left", [-3, 6.3, 6.9], 5.2, 1.1);
    light("Marquee wash right", [3, 6.3, 6.9], 5.2, 1.1);
    light("Counter light left", [-2.3, 2.5, 3.2], 3.2, .95);
    light("Counter light right", [2.3, 2.5, 3.2], 3.2, .95);
    light("Back bar wash left", [-3.1, 2.0, -5.6], 4.2, 1.1);
    light("Back bar wash right", [3.1, 2.0, -5.6], 4.2, 1.1);
    light("Floor wash", [0, 2.2, -1.6], 7.5, 1.15);
    light("Floor wash front", [0, 2.2, 1.8], 5.5, .8);
    light("Patty's sign glow", [0, 4.0, -6.2], 3.2, .8, [1, .86, .62]);

    kit.build(device, pub, "Pub", meshes);
    glow.build(device, pub, "Pub bulbs", meshes);

    // ---- Animation: border chase, the front sign spells itself out, the back sign shimmers ----
    const steady = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let time = 0;
    const set = (m, v) => { if (Math.abs(m.emissiveIntensity - v) > .01) { m.emissiveIntensity = v; m.update(); } };
    const update = dt => {
        time += dt;
        if (steady?.matches) { for (const m of [...chase, ...front.mats, ...back.mats]) set(m, 2.4); return; }
        chase.forEach((m, i) => { const w = .5 + .5 * Math.cos(2 * Math.PI * (i / 3 - time / .9)); set(m, .45 + 3.4 * w * w); });
        const cycle = 10, t = time % cycle, n = front.mats.length;
        front.mats.forEach((m, i) => {
            let on;
            if (t < 6.8) on = Math.max(0, Math.min(1, (t - i * .2) / .12));
            else if (t < 8.6) on = Math.floor((t - 6.8) / .3) % 2 ? .1 : 1;
            else on = t < 9.2 ? 0 : Math.min(1, (t - 9.2) / .2) * (i === n - 1 ? 1 : 1);
            set(m, .3 + 2.6 * on);
        });
        back.mats.forEach((m, i) => set(m, 2.1 + .55 * Math.sin(time * 2.2 - i * .75)));
    };
    app.on("update", update);
    return {
        prizes: prizeCount + 43,          // plus the Blender model's 40 mobile plushies and 3 giant ones
        loaded,
        destroy() {
            app.off("update", update);
            pubModel?.destroy(); app.assets.remove(pubAsset); pubAsset.unload();
            meshes.forEach(m => m.destroy()); mats.forEach(m => m.destroy()); texs.forEach(t => t.destroy());
        }
    };
}
