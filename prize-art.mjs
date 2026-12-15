// Pictures of every stuffie and counter prize, drawn as small SVGs for the Prize Locker grid.
// Original plush-style drawings: soft shading, a darker outline, stitched seams and button eyes.
// artUrl(id) returns a data: URL for an <img>; each picture has its own gradient ids, so they never clash.
// Colour variants (prizes.mjs COLORS) redraw the same picture with that colour's palette.

import { STUFFIE_BY_ID } from "./prizes.mjs";

// ---- Drawing kit ------------------------------------------------------------------------------
let defs = [], gid = 0;
const full = h => h.length === 4 ? "#" + [...h.slice(1)].map(c => c + c).join("") : h;
const hex = h => (h = full(h), [1, 3, 5]).map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (h, t, to) => "#" + hex(h).map(v => Math.round(v + (to - v) * t).toString(16).padStart(2, "0")).join("");
const L = (h, t) => mix(h, t, 255), D = (h, t) => mix(h, t, 0);
function grad(col) {
    const id = "g" + gid++;
    defs.push(`<radialGradient id="${id}" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="${L(col, .42)}"/><stop offset=".5" stop-color="${col}"/><stop offset="1" stop-color="${D(col, .28)}"/></radialGradient>`);
    return `url(#${id})`;
}
const line = col => `stroke="${D(col, .55)}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"`;
const rot = (a, x, y) => a ? ` transform="rotate(${a} ${x} ${y})"` : "";
/** Shaded ellipse, circle, path and rounded rectangle, each with an outline. */
const E = (cx, cy, rx, ry, col, a = 0) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${grad(col)}" ${line(col)}${rot(a, cx, cy)}/>`;
const C = (cx, cy, r, col) => E(cx, cy, r, r, col);
const P = (d, col) => `<path d="${d}" fill="${grad(col)}" ${line(col)}/>`;
const R = (x, y, w, h, rx, col, a = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${grad(col)}" ${line(col)}${rot(a, x + w / 2, y + h / 2)}/>`;
/** Flat fills and plain strokes, for details. */
const F = (d, col, more = "") => `<path d="${d}" fill="${col}" ${more}/>`;
const S = (d, col, w = 1.6, more = "") => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const seam = d => S(d, "#fff", 1.1, `stroke-opacity=".6" stroke-dasharray="2 2"`);
const eye = (x, y, r = 3.2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#1b1210"/><circle cx="${x - r * .35}" cy="${y - r * .38}" r="${r * .36}" fill="#fff"/>`;
const eyes = (x1, x2, y, r) => eye(x1, y, r) + eye(x2, y, r);
const smile = (x, y, w = 4, col = "#3a1a12") => S(`M${x - w} ${y}Q${x} ${y + w * .9} ${x + w} ${y}`, col, 1.6);
const cheeks = (x1, x2, y, r = 3) => `<ellipse cx="${x1}" cy="${y}" rx="${r}" ry="${r * .62}" fill="#ff7a8a" opacity=".45"/><ellipse cx="${x2}" cy="${y}" rx="${r}" ry="${r * .62}" fill="#ff7a8a" opacity=".45"/>`;
const face = (x, y, gap = 7, r = 3, mouth = 4) => eyes(x - gap, x + gap, y, r) + smile(x, y + 5, mouth) + cheeks(x - gap - 3, x + gap + 3, y + 4.5);
const T = (x, y, size, col, text, more = "") => `<text x="${x}" y="${y}" font-family="Arial Black,Impact,sans-serif" font-weight="900" font-size="${size}" fill="${col}" text-anchor="middle" ${more}>${text}</text>`;
const star = (cx, cy, ro, ri, n = 5, a0 = -90) => {
    let d = "";
    for (let i = 0; i < n * 2; i++) {
        const r = i % 2 ? ri : ro, a = (a0 + i * 180 / n) * Math.PI / 180;
        d += (i ? "L" : "M") + (cx + r * Math.cos(a)).toFixed(1) + " " + (cy + r * Math.sin(a)).toFixed(1);
    }
    return d + "Z";
};

// ---- Shared bodies ----------------------------------------------------------------------------
/** A sitting plush animal. o: body, belly, head, muzzle, nose, ears ("round"|"point"|"long"|"horn"|"none"), extra, front, tail. */
function critter(o) {
    const b = o.body, head = o.head || b, belly = o.belly || L(b, .45), muz = o.muzzle || L(head, .5);
    let s = o.tail || "";
    s += E(35, 88, 10, 6.5, b) + E(65, 88, 10, 6.5, b);
    s += E(50, 70, 24, 21, b) + E(50, 73, 14, 13, belly);
    s += E(28, 66, 7, 12, b, 22) + E(72, 66, 7, 12, b, -22);
    if (o.ears === "round") s += C(31, 22, 8, head) + C(31, 22, 4, L(head, .4)) + C(69, 22, 8, head) + C(69, 22, 4, L(head, .4));
    if (o.ears === "point") s += P("M26 30L28 8L42 20Z", head) + F("M30 25L31 14L38 21Z", o.earIn || "#2a1a14", 'opacity=".6"') + P("M74 30L72 8L58 20Z", head) + F("M70 25L69 14L62 21Z", o.earIn || "#2a1a14", 'opacity=".6"');
    if (o.ears === "long") s += E(30, 26, 6, 11, head, -35) + E(70, 26, 6, 11, head, 35);
    if (o.ears === "horn") s += P("M30 24Q18 20 16 8Q26 14 34 19Z", o.horn || "#efe3c2") + P("M70 24Q82 20 84 8Q74 14 66 19Z", o.horn || "#efe3c2") + E(27, 31, 8, 4.5, head, 20) + E(73, 31, 8, 4.5, head, -20);
    s += C(50, 38, 21, head);
    s += o.under || "";
    s += E(50, 46, 10, 7.5, muz) + E(50, 42.5, 3.8, 2.7, o.nose || "#2a1712");
    s += eyes(42, 58, 35, 3.2) + smile(50, 48.5, 3) + cheeks(36, 64, 44);
    s += seam("M50 59V86");
    return s + (o.front || "");
}
/** A plump plush bird facing left. */
function bird(o) {
    const b = o.body, head = o.head || b;
    let s = (o.tail || P("M74 62Q92 54 90 70Q84 78 72 74Z", b));
    s += E(50, 68, 28, 21, b) + E(54, 66, 14, 9, D(b, .08), -20);
    s += seam("M36 78Q52 84 70 76");
    s += o.neck || "";
    s += C(38, 38, 17, head);
    s += P("M22 40Q8 42 10 47Q18 50 26 46Z", o.beak || "#f08a24");
    s += eye(36, 34, 3.2) + `<ellipse cx="33" cy="43" rx="3" ry="1.9" fill="#ff7a8a" opacity=".45"/>`;
    return s + (o.front || "");
}
/** A plush fish facing left. */
function fish(o) {
    const b = o.body;
    let s = P(o.tailPath || "M68 50L92 32Q86 50 92 68Z", o.fin || D(b, .1));
    s += P("M40 34Q52 18 64 32Z", o.fin || D(b, .1));
    s += E(46, 52, 28, o.tall || 19, b);
    s += o.marks || "";
    s += P("M46 58Q54 66 46 72Q42 64 46 58Z", o.fin || D(b, .1));
    s += eye(30, 47, 3.6) + smile(22, 56, 3);
    return s;
}
/** A round thing with a face (balls, ornaments). */
const roundFace = (col, marks = "", fy = 48) => C(50, 52, 32, col) + marks + face(50, fy, 9, 3.2, 4);

// ---- Stuffies (by base id; v is the colour key) -----------------------------------------------
const PAL = {
    skypop_balloon: { red: "#e0332e", blue: "#2f6fd6", yellow: "#f2c12e" },
    skypop_balloondog: { pink: "#f28bb8", blue: "#45a6e8", green: "#56c46a" },
    bottle_soda: { cola: "#6b3a1e", lime: "#59b947", grape: "#7a4bb0" },
    fish_guppy: { orange: "#f39231", blue: "#3b8fe0", violet: "#a35ad8" },
    hoops_sneaker: { red: "#d8342e", blue: "#2c63c9" },
    bombs_beanbag: { red: "#c9372c", blue: "#2f5fb8", green: "#3f8f45" },
    diner_shake: { strawberry: "#f49ab8", chocolate: "#8a5636", vanilla: "#f4e6c0" },
    duckpin_ball: { black: "#2a2a33", red: "#c22a2a", blue: "#2a52b8" },
    ducks_rubberduck: { yellow: "#f7cf2d", pink: "#f58fb6", blue: "#5aa8ec" }
};
const pal = (base, v) => PAL[base]?.[v] || Object.values(PAL[base] || { x: "#999999" })[0];

const STUFF = {
    // Mallard Lake
    mallard_duckling: () => bird({ body: "#f7d23c" }),
    mallard_tinduck: () => R(46, 74, 8, 16, 2, "#7d7d86") + R(26, 86, 48, 6, 3, "#6d6d76")
        + P("M20 60Q20 46 34 46Q34 30 48 30Q62 30 62 44L76 44Q70 48 64 50Q86 50 84 66Q80 78 52 78Q24 78 20 60Z", "#a9adb6")
        + F("M30 64Q40 60 52 66Q44 72 34 70Z", "#b5552c", 'opacity=".6"') + C(68, 64, 3, "#b5552c") + C(58, 70, 2, "#b5552c")
        + eye(50, 38, 3) + C(28, 58, 1.4, "#55565e") + C(74, 60, 1.4, "#55565e") + C(40, 74, 1.4, "#55565e"),
    mallard_drake: () => bird({ body: "#9a9aa0", head: "#2f8a4a", beak: "#f0c330",
        neck: E(42, 52, 12, 4, "#ffffff"), front: E(30, 64, 12, 11, "#8a4a2c") + seam("M24 64Q30 70 38 66") }),
    // Paper Punch
    paper_target: () => E(32, 86, 7, 5, "#d63a2f") + E(68, 86, 7, 5, "#d63a2f") + C(50, 50, 34, "#f6efe0") + C(50, 50, 26, "#d63a2f") + C(50, 50, 18, "#f6efe0") + C(50, 50, 10, "#d63a2f")
        + E(16, 56, 6, 9, "#f6efe0", 20) + E(84, 56, 6, 9, "#f6efe0", -20) + eyes(43, 57, 47, 2.8) + smile(50, 54, 3, "#fff"),
    paper_star: () => P(star(50, 54, 40, 18), "#e0352e") + seam(star(50, 54, 32, 14)) + face(50, 52, 7, 3.2, 4),
    paper_sharpshooter: () => critter({ body: "#9b6338", front: P(star(50, 72, 7, 3.2), "#f2c94c"),
        under: "" }) + P("M24 24Q50 8 76 24L72 28Q50 20 28 28Z", "#7a4a26") + P("M34 22Q36 4 50 4Q64 4 66 22Q50 16 34 22Z", "#8f5a30") + S("M35 18Q50 13 65 18", "#d63a2f", 2.5),
    // Sky Pop
    skypop_balloon: v => S("M50 78Q44 86 52 92Q58 98 50 100", "#7a6a5a", 1.4) + P("M46 78L54 78L50 72Z", pal("skypop_balloon", v))
        + E(50, 42, 28, 32, pal("skypop_balloon", v)) + E(38, 28, 6, 10, "#ffffff", -25).replace(/fill="[^"]+"/, 'fill="#fff" opacity=".45"') + face(50, 44, 8, 3.4, 5),
    skypop_balloondog: v => {
        const c = pal("skypop_balloondog", v);
        return E(30, 80, 5, 12, c) + E(46, 80, 5, 12, c) + E(64, 80, 5, 12, c) + E(78, 80, 5, 12, c)
            + E(56, 64, 26, 9, c) + E(86, 52, 5, 11, c, 25) + E(30, 48, 6, 14, c, -10) + E(18, 30, 6, 11, c, -40) + E(36, 24, 6, 11, c, 30)
            + E(14, 44, 10, 7, c, 10) + C(28, 34, 10, c) + eye(26, 32, 2.8) + E(6, 44, 2.5, 2.5, D(c, .4));
    },
    skypop_hotair: () => {
        const s = P("M50 6C20 6 14 34 24 52Q32 64 40 70H60Q68 64 76 52C86 34 80 6 50 6Z", "#e0352e");
        return S("M40 70L42 80M60 70L58 80", "#6b4a2a", 1.4) + s + F("M50 6C38 6 34 34 38 52Q42 64 44 70H56Q58 64 62 52C66 34 62 6 50 6Z", "#f2c94c")
            + F("M50 6C46 6 44 34 46 52Q48 64 48 70H52Q52 64 54 52C56 34 54 6 50 6Z", "#e0352e")
            + R(38, 80, 24, 14, 3, "#a8763e") + S("M38 86H62", "#7a5428", 1.2) + face(50, 36, 9, 3.2, 5);
    },
    // Splash & Dash
    derby_shrimp: () => P("M70 30Q90 50 74 72Q60 86 40 80Q24 74 30 62Q44 70 56 62Q68 52 58 38Z", "#f49a8a")
        + seam("M64 44Q72 54 64 64M54 68Q48 74 40 72") + P("M30 62L12 74L16 56Z", "#ef8676") + S("M64 32Q60 14 40 10M68 34Q72 14 90 8", "#d9655a", 1.4) + eye(66, 40, 3) + smile(70, 50, 2.5),
    derby_crab: () => S("M30 70L16 84M36 74L26 90M70 70L84 84M64 74L74 90", "#b32a22", 3.5)
        + E(50, 62, 30, 20, "#e0412e") + P("M18 46Q4 30 16 18Q24 24 20 32Q28 30 28 40Z", "#e0412e") + P("M82 46Q96 30 84 18Q76 24 80 32Q72 30 72 40Z", "#e0412e")
        + S("M42 44V34M58 44V34", "#b32a22", 2) + eyes(42, 58, 32, 3.6) + smile(50, 66, 5) + cheeks(36, 64, 64),
    derby_lobster: () => P("M50 92L40 98L50 84L60 98Z", "#c9281f") + E(50, 74, 12, 16, "#d8301f") + seam("M40 70H60M40 78H60")
        + E(50, 46, 16, 20, "#e0352e") + P("M36 40Q10 30 12 10Q24 4 26 18Q30 8 38 12Q34 26 40 34Z", "#e0352e") + P("M64 40Q90 30 88 10Q76 4 74 18Q70 8 62 12Q66 26 60 34Z", "#e0352e")
        + S("M44 28Q36 10 22 4M56 28Q64 10 78 4", "#b32a22", 1.4) + face(50, 44, 6, 3, 3),
    // Spilled Milk
    milk_bottle: () => P("M38 8H62V20Q72 30 72 44V88Q72 94 66 94H34Q28 94 28 88V44Q28 30 38 20Z", "#f8f6f0") + R(36, 4, 28, 8, 3, "#d63a2f")
        + F("M34 52Q40 46 46 54Q40 60 34 52ZM56 70Q64 64 66 74Q60 80 56 70Z", "#2b2b2b") + R(30, 60, 40, 4, 1, "#7fb3e0") + face(50, 48, 8, 3, 4),
    milk_calf: v => v === "jersey"
        ? critter({ body: "#c08a52", belly: "#f1dfc2", muzzle: "#f1d3c2", nose: "#6a3a2a", ears: "horn", horn: "#c08a52" })
        : critter({ body: "#f7f4ee", muzzle: "#f5c6c8", nose: "#c97a84", ears: "horn", horn: "#f7f4ee",
            tail: "", under: F("M30 28Q36 20 42 26Q38 34 30 28Z", "#2b2b2b"), front: F("M58 64Q66 58 70 66Q66 74 58 64ZM34 76Q40 72 42 80Q36 84 34 76Z", "#2b2b2b") }),
    milk_cow: () => critter({ body: "#f7f4ee", muzzle: "#f5c6c8", nose: "#c97a84", ears: "horn",
        under: F("M58 22Q68 18 68 28Q62 32 58 22Z", "#2b2b2b"), front: F("M32 64Q40 58 42 68Q36 74 32 64Z", "#2b2b2b") + C(50, 60, 4, "#e8b83a")
            + P("M64 56L72 52L70 64L76 74L66 70L62 78Z", "#2f6fd6") + C(66, 60, 5, "#2f6fd6") }),
    // Basket Case
    basket_chick: () => bird({ body: "#ffd94a", beak: "#f08a24", tail: P("M74 60Q86 52 84 64Q80 70 72 70Z", "#ffd94a"),
        front: P("M36 22Q38 12 42 20Q44 12 46 22Z", "#ffd94a") }),
    basket_sheep: () => {
        let s = R(30, 76, 8, 16, 3, "#2f2a2a") + R(62, 76, 8, 16, 3, "#2f2a2a");
        for (const [x, y] of [[30, 56], [42, 46], [58, 46], [70, 56], [66, 70], [50, 74], [34, 70], [50, 58]]) s += C(x, y, 13, "#f6f2e8");
        return s + E(24, 44, 4, 8, "#2f2a2a", -50) + E(52, 44, 4, 8, "#2f2a2a", 50) + E(38, 50, 12, 14, "#3a3434") + C(38, 36, 8, "#f6f2e8") + eyes(33, 43, 48, 2.6) + smile(38, 56, 3, "#f6f2e8");
    },
    basket_corncob: () => P("M34 66Q14 60 18 34Q30 52 40 56Z", "#7fb04a") + P("M66 66Q86 60 82 34Q70 52 60 56Z", "#7fb04a")
        + E(50, 46, 18, 38, "#f2c23c") + [30, 44, 58, 72].map(y => S(`M34 ${y}Q50 ${y + 4} 66 ${y}`, "#c98f1c", 1.2)).join("") + S("M42 14V80M58 14V80", "#c98f1c", 1)
        + P("M30 66Q34 92 50 92Q66 92 70 66Q60 78 50 76Q40 78 30 66Z", "#8cc152") + face(50, 44, 7, 3, 3),
    // Ring Toss (peg)
    peg_horseshoe: () => P("M24 88V46Q24 14 50 14Q76 14 76 46V88H62V46Q62 28 50 28Q38 28 38 46V88Z", "#b9bec8")
        + [[31, 76], [31, 60], [69, 76], [69, 60], [40, 22], [60, 22]].map(([x, y]) => C(x, y, 2, "#6a6e78")).join("") + face(50, 54, 6, 2.6, 3).replace(/cy="5[89]\.5"/g, 'cy="58"'),
    peg_ring: () => E(50, 64, 30, 24, "#e9b93a") + E(50, 64, 18, 13, "#fff7e6") + P("M36 40L42 26H58L64 40L50 56Z", "#9fe3f2") + S("M42 26L46 40L50 56L54 40L58 26M36 40H64", "#5fb9d0", 1)
        + face(50, 82, 8, 2.6, 3),
    peg_diamond: () => P("M20 38L34 16H66L80 38L50 90Z", "#8fdcf0") + S("M20 38H80M34 16L42 38L50 90L58 38L66 16M42 38L50 16L58 38", "#4fb2cc", 1.2)
        + face(50, 50, 8, 3.2, 4),
    // Bottle stand
    bottle_cap: () => P(star(50, 50, 40, 34, 21), "#d8342e") + C(50, 50, 28, "#e8463a") + T(50, 40, 10, "#fff", "FIZZ") + face(50, 54, 8, 3, 4),
    bottle_soda: v => {
        const c = pal("bottle_soda", v);
        return P("M42 6H58V22Q68 32 68 46V86Q68 94 60 94H40Q32 94 32 86V46Q32 32 42 22Z", c) + R(40, 2, 20, 7, 2, "#c9ccd4")
            + R(31, 52, 38, 22, 3, "#f7f1e4") + T(50, 68, 11, "#d8342e", "FIZZ") + S("M40 30Q44 26 44 18", "#fff", 2, 'opacity=".4"') + face(50, 40, 7, 2.8, 3);
    },
    bottle_jumbo: () => S("M58 4L52 30", "#d8342e", 4) + P("M24 24H76L68 94H32Z", "#f7f1e4") + F("M32 30L38 94H44L40 30ZM48 30L50 94H56L56 30ZM64 30L62 94H66L70 30Z", "#d8342e", 'opacity=".85"')
        + R(20, 20, 60, 10, 4, "#e9e9ef") + R(30, 52, 40, 22, 6, "#2f6fd6") + T(50, 68, 12, "#fff", "JUMBO") + face(50, 40, 8, 3, 4),
    // Fish tank
    fish_guppy: v => fish({ body: pal("fish_guppy", v), fin: L(pal("fish_guppy", v), .25), tall: 16,
        tailPath: "M64 50Q84 22 96 30Q90 50 96 72Q84 80 64 50Z", marks: C(56, 46, 3, "#fff").replace(/fill="[^"]+"/, 'fill="#fff" opacity=".5"') }),
    fish_bowl: () => E(50, 90, 22, 5, "#8a6b4a") + C(50, 54, 36, "#bfe8f6") + F("M16 58Q50 50 84 58Q82 84 50 90Q18 84 16 58Z", "#5bb8e6", 'opacity=".7"')
        + E(50, 22, 22, 6, "#e6f6fb") + P("M44 70Q50 62 58 68L66 62V78L58 72Q50 78 44 70Z", "#f39231") + eye(48, 68, 1.6)
        + C(36, 42, 3, "#fff").replace(/fill="[^"]+"/, 'fill="#fff" opacity=".7"') + C(30, 30, 2, "#fff").replace(/fill="[^"]+"/, 'fill="#fff" opacity=".7"') + face(50, 40, 10, 3, 4),
    fish_goldfish: () => fish({ body: "#f5902a", fin: "#f7b24a", tall: 24, tailPath: "M68 50Q86 26 96 40Q86 52 96 64Q86 76 68 50Z", marks: seam("M54 36Q62 52 54 70") }),
    // Critter Crack Shot
    critter_chipmunk: () => critter({ body: "#b07040", belly: "#f1d8b4", ears: "round",
        tail: P("M70 80Q96 74 92 44Q90 30 80 34Q86 52 70 66Z", "#9a5e34"), under: S("M50 18V30", "#4a2a18", 3) + S("M28 58Q30 70 34 80M72 58Q70 70 66 80", "#4a2a18", 2.5) }),
    critter_raccoon: () => critter({ body: "#8d8f99", belly: "#d8d8de", ears: "point", earIn: "#2a2a30",
        tail: P("M70 82Q98 80 94 52Q90 44 84 48Q86 66 70 70Z", "#8d8f99") + S("M80 76L88 70M86 64L93 60M88 54L94 54", "#3a3a42", 3),
        under: F("M30 36Q40 28 50 36Q60 28 70 36Q66 44 58 40Q50 46 42 40Q34 44 30 36Z", "#2f3036") }),
    critter_bear: () => critter({ body: "#7a4f2e", ears: "round", front: P("M60 18Q70 8 78 16Q70 26 60 18Z", "#58a043") + S("M60 18L74 14", "#3c7a2c", 1.2) }),
    // Ski Slopes
    ski_mountain: () => P("M6 90L40 20L56 46L66 34L94 90Z", "#8c9cb4") + F("M32 36L40 20L48 36Q44 40 40 36Q36 42 32 36ZM60 42L66 34L72 46Q68 44 66 48Q62 44 60 42Z", "#fff")
        + face(46, 62, 8, 3.2, 4),
    ski_snowman: () => C(50, 74, 22, "#f6f8fc") + C(50, 40, 16, "#f6f8fc") + R(36, 52, 28, 7, 3, "#d8342e") + R(54, 54, 7, 18, 3, "#d8342e", -15)
        + R(38, 16, 24, 12, 2, "#2b2b33") + R(32, 26, 36, 5, 2, "#2b2b33") + P("M50 42L66 46L50 46Z", "#f08a24") + eyes(44, 56, 36, 2.6) + C(50, 70, 2.2, "#2b2b33") + C(50, 80, 2.2, "#2b2b33"),
    ski_yeti: () => critter({ body: "#f3f5fa", belly: "#ffffff", head: "#f3f5fa", muzzle: "#8fb4e0", nose: "#2f4f80", ears: "none",
        under: P("M30 26Q34 6 42 22Z", "#f3f5fa") + P("M70 26Q66 6 58 22Z", "#f3f5fa"), front: S("M44 52L46 55L48 52M52 52L54 55L56 52", "#fff", 1.2) }),
    // Hoopin'
    hoops_sneaker: v => {
        const c = pal("hoops_sneaker", v);
        return P("M20 18H50Q54 40 60 48Q86 52 90 70V78H12V60Q14 40 20 18Z", c) + R(10, 74, 82, 12, 5, "#f7f4ee") + C(32, 52, 9, "#fff")
            + P(star(32, 52, 7, 3), c) + S("M48 26L40 30M50 34L42 38M52 42L44 46", "#fff", 2) + S("M12 80H92", "#cfcac0", 1.2) + face(66, 58, 5, 2.4, 3);
    },
    hoops_basketball: () => roundFace("#e8792c", S("M18 52H82M50 20V84M26 28Q42 52 26 76M74 28Q58 52 74 76", "#5a2a10", 1.6), 46),
    hoops_gecko: () => P("M70 74Q96 80 92 60Q88 70 72 66Z", "#6cc04a") + E(52, 64, 22, 14, "#6cc04a") + E(32, 82, 8, 4, "#6cc04a") + E(70, 82, 8, 4, "#6cc04a")
        + E(30, 40, 18, 15, "#6cc04a") + C(36, 60, 2.4, "#f2c94c") + C(54, 56, 3, "#f2c94c") + C(64, 66, 2.4, "#f2c94c") + eyes(22, 38, 34, 3.6) + smile(30, 46, 5),
    hoops_opossum: () => critter({ body: "#b9b6b8", head: "#f1eef0", belly: "#e2dee0", muzzle: "#f7f2f4", nose: "#f08aa2", ears: "round",
        tail: S("M70 84Q94 86 90 66Q86 56 80 62", "#e8a0b2", 5) }),
    // Beat-A-Beaver
    beaver_mallet: () => R(46, 40, 9, 56, 4, "#c99a5a", 0) + R(14, 14, 72, 32, 10, "#b07a40") + F("M20 18V42M80 18V42", "none", 'stroke="#7a4f24" stroke-width="1.5"')
        + C(50, 30, 3, "#7a4f24").replace(/fill="[^"]+"/, 'fill="none"') + face(50, 26, 9, 3, 4),
    beaver_log: () => R(10, 30, 70, 40, 20, "#8a5a30") + S("M24 40H54M30 56H66M20 48H40", "#5e3a1c", 1.4) + E(78, 50, 14, 20, "#e8c48a") + E(78, 50, 9, 13, "#d4a868").replace(/stroke="[^"]+"/, 'stroke="#b08048"')
        + E(78, 50, 4, 6, "#c4935a") + P("M30 30Q30 16 40 18Q38 26 36 30Z", "#6aa848") + face(42, 46, 8, 3, 4),
    beaver_beaver: () => critter({ body: "#8a5530", belly: "#c9915c", muzzle: "#c9915c", ears: "round",
        tail: E(78, 88, 16, 7, "#5a4a42", -15) + S("M68 86L88 84M70 90L86 92", "#3a302c", 1), front: R(46, 50, 8, 7, 1.5, "#fffaf0") + S("M50 50V57", "#c8c0b0", 1) }),
    // Too Tired
    football_tire: () => C(50, 50, 38, "#2e2e34") + C(50, 50, 20, "#9aa0aa") + C(50, 50, 8, "#6a707a") + [0, 60, 120, 180, 240, 300].map(a => R(46, 9, 8, 10, 2, "#45454d", a).replace(`rotate(${a} 50 14)`, `rotate(${a} 50 50)`)).join("")
        + eyes(42, 58, 48, 3) + smile(50, 54, 3, "#fff"),
    football_football: () => P("M8 50Q50 6 92 50Q50 94 8 50Z", "#8a4a26") + S("M20 36L26 44M80 36L74 44M20 64L26 56M80 64L74 56", "#fff", 2.5) + S("M38 32H62", "#fff", 2) + S("M42 28V36M48 28V36M54 28V36M60 28V36", "#fff", 1.6)
        + face(50, 50, 9, 3.2, 4),
    // Dapper Darts
    pub_shamrock: () => R(48, 60, 6, 34, 3, "#3c8a3a", -10) + C(34, 42, 17, "#4caf50") + C(66, 42, 17, "#4caf50") + C(50, 64, 17, "#4caf50") + C(50, 26, 17, "#4caf50")
        + seam("M50 26V60M34 42H66") + face(50, 46, 7, 3, 4),
    pub_pint: () => P("M24 14H76L70 92H30Z", "#f0b23a") + R(70, 34, 14, 34, 7, "#e6eef2") + R(74, 40, 6, 22, 3, "#f0b23a") + P("M20 18Q22 4 36 8Q44 0 54 6Q66 0 74 8Q84 6 80 20Q70 24 50 22Q30 24 20 18Z", "#fffaf0")
        + face(48, 50, 8, 3, 4),
    pub_bear: () => critter({ body: "#7a5130", ears: "round", front: P("M42 56L50 60L42 64ZM58 56L50 60L58 64Z", "#d8342e") + C(50, 60, 2.4, "#d8342e") })
        + E(50, 21, 22, 4, "#2b2b33") + P("M34 21Q34 4 50 4Q66 4 66 21Z", "#2b2b33") + S("M35 17H65", "#7a2a20", 2.5),
    // Pick 'N' Pierce
    grid_dart: () => P("M14 86L40 60L44 64Z", "#c9ccd4") + R(36, 44, 30, 12, 6, "#d8342e", -45) + R(54, 36, 8, 14, 2, "#2b2b33", -45)
        + P("M60 40L84 10L90 24L70 44Z", "#f2c94c") + P("M60 40L90 16L76 10Z", "#2f6fd6") + face(51, 50, 4, 2, 2),
    grid_seven: () => P("M16 12H84V28L52 92H30L62 30H16Z", "#e0352e") + seam("M22 18H78V26L48 86H38") + face(50, 22, 8, 2.6, 3).replace(/cy="26\.5"[^>]*>/g, m => m),
    grid_porcupine: () => {
        let q = "";
        for (let a = -170; a <= -10; a += 14) { const r = a * Math.PI / 180; q += S(`M${50 + 22 * Math.cos(r)} ${62 + 18 * Math.sin(r)}L${50 + 38 * Math.cos(r)} ${62 + 34 * Math.sin(r)}`, "#3a2a20", 3); }
        return q + E(50, 64, 30, 24, "#6a4a32") + E(34, 70, 14, 12, "#d8b08a") + E(24, 70, 6, 5, "#d8b08a") + C(18, 70, 2.6, "#2a1712") + eye(30, 64, 3) + smile(26, 76, 3)
            + E(40, 88, 6, 4, "#6a4a32") + E(64, 88, 6, 4, "#6a4a32");
    },
    // Backroad Plinking
    backroad_can: () => R(26, 16, 48, 74, 6, "#b9bec8") + E(50, 16, 24, 5, "#d8dce4") + R(26, 32, 48, 36, 2, "#d8342e") + T(50, 47, 9, "#fff", "BEANS") + C(64, 58, 3, "#2b2b33")
        + S("M61 55L58 52M67 55L70 52M64 62V65", "#f2c94c", 1) + face(46, 54, 7, 2.6, 3).replace(/cy="5[89]\.?5?"/g, s => s),
    backroad_sign: () => R(46, 54, 8, 42, 2, "#9a9ea8") + R(18, 18, 64, 64, 8, "#f2c12e", 45) + T(50, 46, 10, "#1e1e22", "DETOUR") + S("M36 60H62L56 54M62 60L56 66", "#1e1e22", 3)
        + eyes(42, 58, 33, 2.6),
    backroad_armadillo: () => P("M14 70Q12 56 22 52Q20 62 26 70Z", "#b89a7a") + E(84, 74, 10, 6, "#b89a7a", 20) + P("M20 76Q22 34 54 32Q84 34 86 76Z", "#a88a6c")
        + S("M34 74Q34 42 40 36M48 76V34M62 76Q62 40 58 34M74 76Q76 50 70 40", "#6e5440", 1.8) + R(26, 78, 8, 12, 3, "#b89a7a") + R(66, 78, 8, 12, 3, "#b89a7a")
        + E(16, 64, 10, 8, "#c4a888") + E(18, 52, 3, 6, "#c4a888", -20) + eye(14, 62, 2.6),
    // Bombs Away
    bombs_beanbag: v => {
        const c = pal("bombs_beanbag", v);
        return P("M16 26Q14 16 26 16H74Q86 16 84 26Q88 50 84 74Q86 86 74 86H26Q14 86 16 74Q12 50 16 26Z", c) + seam("M22 22H78V80H22Z") + face(50, 48, 9, 3.4, 5);
    },
    bombs_pilotpup: () => critter({ body: "#d6a46a", belly: "#f3dcc0", ears: "long", head: "#d6a46a" })
        + P("M28 30Q28 12 50 12Q72 12 72 30Q50 24 28 30Z", "#7a4a26") + E(41, 24, 7, 5, "#7fc6e8") + E(59, 24, 7, 5, "#7fc6e8") + S("M48 24H52", "#5a3a1e", 2) + P("M56 62L74 56L70 66Z", "#f6f2e8"),
    bombs_bomber: () => E(52, 50, 40, 11, "#6b7d48") + P("M40 48L18 20H30L58 48Z", "#5e7040") + P("M40 54L18 82H30L58 54Z", "#5e7040") + P("M84 46L96 34V52Z", "#5e7040")
        + E(18, 50, 6, 11, "#5a5a62") + S("M12 36V64", "#c9ccd4", 2) + E(28, 46, 6, 4, "#9fd6ee") + P("M54 54C50 50 46 52 48 56L54 62L60 56C62 52 58 50 54 54Z", "#e0352e") + eye(32, 52, 2.4),
    // Frog Bog
    frogbog_frog: () => E(26, 86, 12, 5, "#4f9a3a") + E(74, 86, 12, 5, "#4f9a3a") + E(50, 66, 30, 22, "#5fb446") + E(50, 72, 18, 13, "#c8e6a0") + C(34, 36, 11, "#5fb446") + C(66, 36, 11, "#5fb446")
        + E(50, 52, 26, 14, "#5fb446") + eyes(34, 66, 35, 5) + smile(50, 56, 10) + cheeks(30, 70, 56),
    frogbog_snake: () => E(50, 80, 34, 12, "#7ac04a") + E(52, 64, 26, 10, "#8fd056") + E(48, 50, 18, 8, "#7ac04a") + S("M24 80Q50 86 76 80M32 64Q52 70 72 64", "#f2c94c", 2, 'stroke-dasharray="4 5"')
        + C(50, 32, 14, "#8fd056") + S("M50 44V52L46 56M50 52L54 56", "#e0352e", 1.5) + eyes(44, 56, 30, 3) + smile(50, 36, 4),
    frogbog_fly: () => E(30, 34, 18, 12, "#dff2fb", -30) + E(70, 34, 18, 12, "#dff2fb", 30) + E(50, 64, 20, 24, "#3a3f4a") + S("M34 62H66M34 72H66", "#5a6070", 1.6)
        + C(50, 40, 16, "#3a3f4a") + C(41, 38, 8, "#d8342e") + C(59, 38, 8, "#d8342e") + C(39, 35, 2.4, "#fff") + C(57, 35, 2.4, "#fff") + smile(50, 48, 3, "#fff"),
    // Dine & Dash
    diner_plate: () => C(50, 52, 36, "#f7f4ee") + C(50, 52, 26, "#fffdf8") + S("M50 18A34 34 0 0 1 84 52", "#3f8fd0", 2, 'opacity=".6"') + face(50, 50, 8, 3.2, 4)
        + R(6, 20, 6, 60, 3, "#c9ccd4") + R(88, 30, 6, 54, 3, "#c9ccd4"),
    diner_shake: v => {
        const c = pal("diner_shake", v);
        return S("M58 2L54 22", "#e0352e", 4) + P("M28 34H72L64 84H36Z", c) + R(38, 84, 24, 6, 2, "#c9ccd4") + R(44, 88, 12, 6, 2, "#c9ccd4")
            + P("M26 34Q24 18 40 20Q46 10 56 16Q72 12 74 30Q74 38 50 36Q26 38 26 34Z", "#fffaf2") + C(50, 12, 6, "#d8233a") + S("M50 6Q52 0 58 0", "#3c7a2c", 1.4)
            + face(50, 54, 7, 2.8, 3);
    },
    diner_burger: () => P("M14 46Q14 14 50 14Q86 14 86 46Z", "#e0a050") + [[30, 26], [44, 20], [60, 24], [70, 32], [38, 34]].map(([x, y]) => E(x, y, 2.4, 1.2, "#fff5d6")).join("")
        + P("M10 50Q20 44 30 52Q40 44 50 52Q60 44 70 52Q80 44 90 50L88 58H12Z", "#6cc04a") + P("M12 56L88 56L80 68L72 60L62 70Z", "#f2c12e")
        + R(12, 58, 76, 12, 6, "#7a3e22") + P("M14 74H86Q86 90 50 90Q14 90 14 74Z", "#e0a050") + eyes(40, 60, 34, 3) + smile(50, 40, 4),
    // Axe Marks The Spot
    axe_axe: () => R(44, 18, 10, 78, 4, "#c99a5a", 15) + P("M24 12Q46 20 56 22L60 40Q46 42 22 52Q14 32 24 12Z", "#b9bec8") + S("M24 14Q16 32 22 50", "#e8ecf2", 2.4)
        + face(40, 30, 5, 2.4, 3),
    axe_stump: () => P("M18 40V80Q16 92 28 90L34 84L42 92L54 86L66 92L72 84Q84 90 82 80V40Z", "#8a5a30") + E(50, 40, 32, 12, "#e8c48a")
        + E(50, 40, 22, 8, "#d8b070").replace(/stroke="[^"]+"/, 'stroke="#b08048"') + E(50, 40, 10, 4, "#c4935a") + face(50, 60, 9, 3.2, 4),
    axe_ox: () => critter({ body: "#3f7fd0", muzzle: "#9cc4f0", nose: "#21477a", ears: "horn" }),
    // Soccer Punch
    soccer_ball: () => roundFace("#f7f7f7", F(star(50, 52, 12, 10, 5).replace(/L/g, "L"), "#2b2b33") + F("M20 36L28 30L32 40L24 46ZM80 36L72 30L68 40L76 46ZM30 76L38 80L40 72L32 68ZM70 76L62 80L60 72L68 68Z", "#2b2b33"), 44)
        .replace(face(50, 44, 9, 3.2, 4), "") + eyes(41, 59, 28, 3) + smile(50, 70, 5),
    soccer_glove: () => R(30, 70, 40, 24, 6, "#2b2b33") + P("M28 74V40Q28 32 34 32Q40 32 40 40V30Q40 20 46 20Q52 20 52 30V24Q52 16 58 16Q64 16 64 26V34Q64 28 70 28Q76 28 76 36V74Z", "#f2c12e")
        + R(30, 66, 46, 8, 3, "#2f6fd6") + P("M28 58Q16 52 14 42Q20 38 28 46Z", "#f2c12e") + face(52, 48, 7, 2.8, 3),
    soccer_trophy: () => R(30, 84, 40, 10, 2, "#5a3a22") + R(42, 66, 16, 20, 3, "#e8b83a") + P("M22 12H78Q80 52 50 66Q20 52 22 12Z", "#f2c94c")
        + S("M24 20Q6 20 10 36Q14 46 28 44M76 20Q94 20 90 36Q86 46 72 44", "#e8b83a", 4) + face(50, 32, 8, 3, 4),
    // What The Duck?
    duckpin_pin: () => P("M50 6Q64 6 62 26Q58 34 60 40Q76 56 70 80Q66 94 50 94Q34 94 30 80Q24 56 40 40Q42 34 38 26Q36 6 50 6Z", "#f7f4ee")
        + F("M40 32H60V38H40Z", "#d8342e") + face(50, 62, 7, 3, 4),
    duckpin_ball: v => roundFace(pal("duckpin_ball", v), C(38, 30, 3.5, "#0f0f14") + C(50, 26, 3.5, "#0f0f14") + C(44, 38, 3.5, "#0f0f14") + seam("M24 70Q50 86 76 70"), 56),
    duckpin_duck: () => bird({ body: "#f7f4ee", beak: "#f08a24", front: R(10, 54, 14, 30, 6, "#f7f4ee") + F("M10 64H24V68H10Z", "#d8342e") }) + P("M24 26Q30 14 46 20L44 26Z", "#d8342e"),
    dunk_ball:()=>C(50,50,39,"#fff1d9")+S("M24 22Q44 50 24 78M76 22Q56 50 76 78","#cb2335",4,'stroke-dasharray="3 2"')+face(50,46,9,4,4),
    dunk_towel:v=>R(19,9,62,82,8,({aqua:"#23bccc",gold:"#ffc342"})[v]||"#ff6576")+S("M21 19H79M21 81H79","#fff2d4",5)+face(50,46,12,5,6),
    dunk_clown:()=>C(21,47,20,"#e63741")+C(79,47,20,"#e63741")+C(50,51,33,"#fff2dc")+P("M32 24L49 2L67 24Z","#ffc640")+face(50,43,12,5,7)+C(50,52,9,"#e63741"),
    bingo_dobber:v=>R(35,7,30,21,6,"#fff0c2")+R(24,26,52,64,18,({green:"#28cba2",blue:"#388ae9"})[v]||"#ec4474")+face(50,56,9,4,4),
    bingo_card:()=>R(14,8,72,84,8,"#fff3c2")+R(14,8,72,19,6,"#bf2365")+Array.from({length:10},(_,i)=>C(26+i%5*12,39+Math.floor(i/5)*12,4,"#196c7a")).join("")+face(50,70,9,4,4),
    bingo_crown:()=>P("M8 24L30 43L50 9L70 43L92 24L83 83H17Z","#ffbc35")+R(14,75,72,13,6,"#be225a")+face(50,54,9,4,4),
    // Broadside
    broadside_cutlass: () => R(24, 72, 30, 8, 3, "#e8b83a", -45) + P("M30 64Q24 58 28 54Q38 64 34 70Z", "#e8b83a") + R(16, 78, 12, 12, 5, "#7a3e22", -45)
        + P("M36 60Q60 46 76 14Q92 6 86 20Q76 50 44 70Z", "#d4d8e0") + S("M42 62Q64 48 80 18", "#f7f9fc", 1.5) + face(62, 42, 4, 2, 2),
    broadside_ship: () => P("M8 58H92L80 84H20Z", "#7a4a26") + S("M14 66H86", "#5a3418", 1.4) + C(30, 72, 3, "#2b2b33") + C(50, 72, 3, "#2b2b33") + C(70, 72, 3, "#2b2b33")
        + R(48, 10, 4, 48, 1, "#5a3418") + P("M24 18Q50 14 76 18Q78 36 76 50Q50 46 24 50Q22 34 24 18Z", "#f7f1e4") + F("M44 28H56L50 34Z", "#2b2b33") + C(50, 28, 5, "#2b2b33") + F("M52 4H66L60 9L66 14H52Z", "#2b2b33")
        + eyes(42, 58, 40, 2.4) + smile(50, 43, 3),
    broadside_kraken: () => [[16, 70, -20], [30, 80, -8], [44, 86, 0], [58, 86, 0], [72, 80, 8], [86, 70, 20]].map(([x, y]) => P(`M${x - 5} ${y - 22}Q${x - 6} ${y} ${x + 2} ${y + 6}Q${x + 6} ${y} ${x + 5} ${y - 22}Z`, "#8a4fc0")).join("")
        + P("M18 52Q16 6 50 6Q84 6 82 52Q50 66 18 52Z", "#9b5fd0") + C(34, 22, 3, "#c8a0ea") + C(66, 26, 2.4, "#c8a0ea") + face(50, 38, 9, 3.6, 5),
    // Lucky Ducks
    ducks_rubberduck: v => bird({ body: pal("ducks_rubberduck", v), beak: "#f06d24", tail: P("M74 60Q88 44 90 58Q86 70 72 72Z", pal("ducks_rubberduck", v)) }),
    ducks_pondfish: () => fish({ body: "#5aa86a", fin: "#7cc48a", marks: C(48, 50, 2.4, "#2f6a3a") + C(56, 58, 2.4, "#2f6a3a") + C(60, 46, 2, "#2f6a3a") }),
    ducks_haybale: () => R(12, 30, 76, 56, 8, "#e6c45a") + S("M12 44H88M12 70H88", "#b07a3a", 3) + S("M20 34L26 40M40 50L46 56M66 34L72 40M70 76L76 82M24 76L30 82", "#c9a03a", 1.2)
        + S("M20 30L16 20M50 30L52 18M76 30L80 22", "#e6c45a", 2) + face(50, 56, 9, 3.2, 4),
    // On Point
    onpoint_arrows: () => R(46, 6, 8, 88, 3, "#c99a5a", 40) + R(46, 6, 8, 88, 3, "#c99a5a", -40) + P("M14 10L26 12L18 22Z", "#9aa0aa") + P("M86 10L74 12L82 22Z", "#9aa0aa")
        + P("M70 76L88 88L78 92L66 82Z", "#e0352e") + P("M30 76L12 88L22 92L34 82Z", "#e0352e") + C(50, 50, 13, "#f2c94c") + eyes(45, 55, 48, 2.2) + smile(50, 53, 2.5),
    onpoint_beaver: () => critter({ body: "#8a5530", belly: "#c9915c", muzzle: "#c9915c", ears: "round",
        tail: E(80, 86, 14, 6, "#5a4a42", -15), front: R(46, 50, 8, 7, 1.5, "#fffaf0") + P("M36 62H64L62 88H38Z", "#e8a838") + R(34, 56, 32, 8, 3, "#f2c94c") + T(50, 80, 8, "#7a4a12", "HONEY") }),
    onpoint_fox: () => critter({ body: "#e0702a", belly: "#fbeee0", muzzle: "#fbeee0", ears: "point", earIn: "#3a2014",
        tail: P("M70 84Q100 82 92 50Q86 64 72 70Z", "#e0702a") + P("M88 58Q94 52 92 50Q90 60 84 62Z", "#fbeee0") })
};
// Variant mascots and helmets share a drawing.
const helmet = c => P("M14 62Q10 22 48 16Q84 14 86 52Q86 70 74 72H40Q36 84 20 82Q14 74 14 62Z", c) + S("M48 16Q56 44 50 72", "#fff", 3)
    + S("M70 50H96M80 50V72M90 50V72M74 64H96", "#c9ccd4", 3) + C(36, 54, 7, L(c, .3)) + eyes(30, 44, 40, 3) + smile(38, 48, 3, "#fff");
STUFF.football_helmet_cardinal = () => helmet("#b3262c");
STUFF.football_helmet_gold = () => helmet("#e0a72a");
STUFF.football_helmet_sapphire = () => helmet("#2853b8");

// ---- Counter prizes ---------------------------------------------------------------------------
const PRIZE = {
    candy_apple: () => R(46, 4, 6, 30, 2, "#d9b98a") + C(50, 58, 30, "#c8202a") + P("M20 58Q24 80 50 88Q76 80 80 58Q70 70 60 64Q50 74 40 64Q30 70 20 58Z", "#9a1018")
        + F("M60 64Q66 70 64 76L58 72Z", "#8ab83a") + C(38, 46, 5, "#fff").replace(/fill="[^"]+"/, 'fill="#fff" opacity=".35"') + C(68, 52, 3, "#6a4a1a") + C(64, 58, 2, "#6a4a1a"),
    wax_lips: () => P("M10 50Q24 26 40 34Q50 28 60 34Q76 26 90 50Q76 52 50 50Q24 52 10 50Z", "#e0242e") + P("M10 50Q30 50 50 52Q70 50 90 50Q76 78 50 78Q24 78 10 50Z", "#d01c26")
        + S("M16 50Q50 56 84 50", "#7a0e14", 2) + E(34, 42, 6, 2.5, "#ff8a8a"),
    candy_necklace: () => {
        let s = "";
        const cols = ["#f8a8c8", "#a8e0f8", "#f8f0a0", "#b8f0b0", "#e0c0f8"];
        for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; s += E(50 + 36 * Math.cos(a), 50 + 34 * Math.sin(a), 6, 5, cols[i % 5]); }
        return S("M50 16A36 34 0 1 1 49.9 16", "#e8e0d0", 1.4) + s;
    },
    finger_trap: () => R(8, 38, 84, 24, 12, "#f2c12e") + S("M16 38L28 62M28 38L40 62M40 38L52 62M52 38L64 62M64 38L76 62M76 38L88 62", "#d8342e", 2.4) + S("M16 62L28 38M28 62L40 38M40 62L52 38M52 62L64 38M64 62L76 38M76 62L88 38", "#2f6fd6", 2.4),
    kazoo: () => P("M8 44H72L92 38V62L72 56H8Q4 50 8 44Z", "#d8342e") + R(36, 32, 18, 14, 4, "#e8b83a") + C(45, 32, 6, "#e8b83a") + S("M14 50H60", "#fff", 1.4, 'opacity=".4"'),
    slap_bracelet: () => E(50, 54, 38, 22, "#ff3fa8") + E(50, 54, 28, 14, "#f7f1e4").replace(/stroke="[^"]+"/, 'stroke="#c22a80"') + S("M16 50L24 58M28 70L34 76M76 70L70 76M84 50L76 58M50 32V38", "#2bd4e0", 3) + F(star(50, 76, 5, 2), "#f2f230"),
    rubber_chicken: () => P("M30 84Q26 60 42 46Q34 34 40 22Q48 14 56 20Q62 28 56 34Q78 40 76 64Q74 84 54 88Q40 90 30 84Z", "#f5e042")
        + P("M42 14Q44 4 48 12Q50 4 54 14Z", "#e0352e") + P("M36 26L22 30L36 34Z", "#f08a24") + P("M38 34Q34 42 40 44Z", "#e0352e") + eye(46, 24, 3) + S("M34 84L28 96M48 88L46 98", "#f08a24", 3),
    whoopee_cushion: () => C(46, 52, 34, "#e0425a") + R(72, 44, 22, 14, 5, "#e0425a") + S("M22 40Q46 28 70 40", "#ff9ab0", 2) + T(46, 60, 10, "#fff", "PFFT!"),
    mood_ring: () => E(50, 66, 30, 24, "#c9ccd4") + E(50, 66, 20, 15, "#fffaf0").replace(/stroke="[^"]+"/, 'stroke="#8a8e98"') + E(50, 34, 18, 16, "#3fc46a") + E(44, 28, 6, 4, "#b8f7c8"),
    glow_yoyo: () => S("M50 4V34M50 4Q60 2 62 10", "#f2f2f2", 1.4) + C(50, 58, 32, "#46ff8a") + C(50, 58, 20, "#2bd46a") + C(50, 58, 6, "#eafff0") + S("M26 40A32 32 0 0 1 50 26", "#fff", 3, 'opacity=".6"'),
    sticky_hand: () => S("M12 92Q24 70 40 64", "#3fd4c0", 3) + P("M40 64Q34 46 44 40L42 18Q44 12 48 18L52 36L54 12Q58 6 60 14L60 36L66 16Q70 10 72 18L68 40L80 28Q86 26 84 34L70 54Q66 70 52 70Q44 70 40 64Z", "#3fd4c0") + E(56, 50, 6, 8, "#a8fff0"),
    paddle_ball: () => R(42, 70, 12, 28, 4, "#c99a5a") + E(48, 46, 30, 32, "#d8a060") + C(48, 46, 3, "#7a4a1a") + S("M48 46Q70 30 80 12", "#f2f2f2", 1) + C(82, 10, 8, "#e0352e"),
    snow_globe: () => P("M20 76H80L86 94H14Z", "#7a3e22") + T(50, 89, 7, "#f2c94c", "MIDWAY") + C(50, 44, 34, "#cfeefa")
        + C(50, 46, 14, "#d8342e").replace(/fill="[^"]+"/, 'fill="none"') + S("M50 32V60M36 46H64M40 36L60 56M60 36L40 56", "#d8342e", 1.4) + F("M18 62Q50 54 82 62Q78 74 50 78Q22 74 18 62Z", "#fff")
        + [[30, 30], [66, 26], [72, 46], [28, 48], [52, 20], [40, 64]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#fff"/>`).join("") + S("M30 22A26 26 0 0 1 46 14", "#fff", 3, 'opacity=".7"'),
    pet_rock: () => R(56, 8, 36, 28, 3, "#f7f1e4", 8) + S("M62 16H84M62 22H80M62 28H76", "#b8893e", 1.4) + P("M12 76Q10 50 34 46Q52 34 72 48Q92 58 86 80Q60 90 12 76Z", "#9a948c")
        + C(34, 60, 2, "#7a746c") + C(60, 70, 2.4, "#7a746c") + eyes(42, 58, 62, 3.4) + smile(50, 70, 3),
    fortune_ball: () => C(50, 52, 38, "#4a2a7a") + C(50, 52, 18, "#24123e") + P("M40 46H60L50 62Z", "#5fd0f0") + C(36, 32, 8, "#fff").replace(/fill="[^"]+"/, 'fill="#fff" opacity=".25"'),
    lava_lamp: () => P("M30 90L38 70H62L70 90Z", "#c9ccd4") + P("M38 70L32 34Q34 22 44 18H56Q66 22 68 34L62 70Z", "#ff6a3a") + P("M44 18L46 8H54L56 18Z", "#c9ccd4")
        + E(48, 56, 9, 8, "#ffd23a") + E(54, 36, 6, 7, "#ffd23a") + E(44, 28, 3, 4, "#ffd23a"),
    bobblehead: () => R(32, 82, 36, 12, 3, "#2f6fd6") + R(38, 54, 24, 30, 8, "#d8342e") + S("M50 54V46", "#888", 2) + C(50, 30, 22, "#f2c8a0") + P("M28 26Q30 6 50 6Q70 6 72 26Q60 18 50 18Q40 18 28 26Z", "#d8342e")
        + E(50, 14, 26, 5, "#d8342e") + face(50, 30, 8, 3, 4) + T(50, 92, 7, "#fff", "TICKETS"),
    transistor_radio: () => R(16, 22, 68, 62, 8, "#2f9fb0") + R(22, 30, 30, 40, 4, "#e8e0cc") + [34, 42, 50, 58, 66].map(y => S(`M26 ${y}H48`, "#9a8e74", 1.4)).join("")
        + C(68, 40, 9, "#f2c94c") + R(58, 58, 20, 8, 2, "#f7f1e4") + S("M74 22L82 4", "#c9ccd4", 2),
    kaleidoscope: () => R(10, 36, 72, 28, 10, "#7a4fc0", -12) + R(74, 26, 14, 34, 6, "#c9ccd4", -12) + [[24, 44, "#f2c12e"], [38, 42, "#e0352e"], [52, 38, "#2bd4e0"], [64, 34, "#5fc44a"]].map(([x, y, c]) => F(star(x, y + 6, 4, 2), c)).join(""),
    joy_buzzer: () => C(50, 54, 30, "#c9ccd4") + C(50, 54, 20, "#e8b83a") + C(50, 54, 6, "#d8342e") + R(44, 16, 12, 12, 3, "#9aa0aa")
        + S("M14 22L22 30M86 22L78 30M10 54H18M90 54H82", "#f2c94c", 3),
    mixtape: () => R(8, 24, 84, 54, 6, "#2b2b33") + R(16, 30, 68, 22, 3, "#f7f1e4") + T(50, 44, 8, "#d8342e", "MIDWAY JAMS") + C(34, 62, 7, "#f7f1e4") + C(66, 62, 7, "#f7f1e4")
        + C(34, 62, 3, "#2b2b33") + C(66, 62, 3, "#2b2b33") + P("M30 78L34 68H66L70 78Z", "#45454d"),
    coonskin_cap: () => P("M74 58Q96 60 94 84Q92 92 86 88Q86 72 70 66Z", "#8a5a30") + S("M82 66L88 64M86 74L92 74M86 82L92 84", "#3a2414", 3) + P("M12 64Q10 24 50 22Q90 24 88 64Z", "#9a6a3a")
        + R(10, 58, 80, 12, 5, "#7a4a26") + S("M24 40L28 50M40 32L42 44M58 32L56 44M74 40L70 50", "#6a4024", 1.4),
    foam_finger: () => P("M26 96V62Q20 50 28 44L38 42V12Q38 4 46 4Q54 4 54 12V42L74 44Q84 48 80 62L74 96Z", "#f2c12e") + S("M38 50H74M38 60H76", "#c99a1c", 1.4) + T(54, 86, 18, "#2f6fd6", "#1"),
    stretch_doll: () => R(40, 68, 9, 28, 4, "#3f7fd0") + R(51, 68, 9, 28, 4, "#3f7fd0") + R(36, 40, 28, 32, 8, "#f2b080") + R(4, 42, 36, 9, 4.5, "#f2b080", -8) + R(60, 42, 36, 9, 4.5, "#f2b080", 8)
        + C(50, 24, 14, "#f2b080") + P("M36 20Q38 6 50 8Q62 6 64 20Q56 14 50 14Q44 14 36 20Z", "#f2d03a") + eyes(45, 55, 24, 2.4) + smile(50, 29, 3) + S("M42 52Q50 56 58 52", "#c47a4a", 1.4),
    lunchbox: () => S("M36 22Q36 8 50 8Q64 8 64 22", "#5a5a62", 4) + R(10, 20, 80, 70, 8, "#d8342e") + R(18, 30, 64, 50, 4, "#f2c94c") + T(50, 52, 8, "#7a2a20", "CARNIVAL") + T(50, 66, 8, "#7a2a20", "CRACKSHOT")
        + R(70, 64, 12, 26, 5, "#2f6fd6"),
    puzzle_cube: () => {
        const top = [["#fff", "#e0352e", "#2f6fd6"], ["#f2c12e", "#fff", "#5fc44a"], ["#f08a24", "#2f6fd6", "#fff"]];
        let s = P("M50 10L88 28V72L50 92L12 72V28Z", "#1e1e24");
        const face3 = (o, a, b, cols) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = o[0] + a[0] * i + b[0] * j, y = o[1] + a[1] * i + b[1] * j; s += F(`M${x} ${y}l${a[0]} ${a[1]}l${b[0]} ${b[1]}l${-a[0]} ${-a[1]}Z`, cols[i][j], 'stroke="#1e1e24" stroke-width="1.6"'); } };
        face3([50, 12], [12, 6], [-12, 6], top);
        face3([14, 30], [12, 6], [0, 13.5], [["#e0352e", "#f2c12e", "#5fc44a"], ["#2f6fd6", "#e0352e", "#fff"], ["#f08a24", "#5fc44a", "#e0352e"]]);
        face3([50, 48], [12, -6], [0, 13.5], [["#5fc44a", "#2f6fd6", "#f2c12e"], ["#fff", "#f08a24", "#2f6fd6"], ["#e0352e", "#fff", "#f08a24"]]);
        return s;
    },
    walkie_talkies: () => R(14, 30, 30, 60, 6, "#f2c12e") + R(54, 22, 30, 60, 6, "#2f6fd6") + R(20, 10, 5, 22, 2, "#2b2b33") + R(74, 4, 5, 20, 2, "#2b2b33")
        + R(20, 40, 18, 22, 3, "#2b2b33") + R(60, 32, 18, 22, 3, "#2b2b33") + C(29, 74, 5, "#d8342e") + C(69, 66, 5, "#d8342e"),
    game_cartridge: () => P("M14 10H86V80L78 90H22L14 80Z", "#8a8e98") + R(22, 18, 56, 44, 4, "#d8342e") + T(50, 34, 9, "#f2c94c", "CARNIVAL") + T(50, 46, 9, "#f2c94c", "CRACKSHOT")
        + P(star(50, 54, 5, 2), "#f2c94c") + S("M28 72V84M36 72V84M44 72V84M52 72V84M60 72V84M68 72V84", "#5a5e68", 2),
    boombox: () => R(40, 8, 20, 6, 2, "#c9ccd4") + S("M28 18Q28 8 40 10M72 18Q72 8 60 10", "#5a5a62", 3) + R(6, 18, 88, 62, 8, "#45454d") + C(26, 52, 16, "#2b2b33") + C(26, 52, 8, "#6a6a74")
        + C(74, 52, 16, "#2b2b33") + C(74, 52, 8, "#6a6a74") + R(42, 30, 16, 26, 2, "#c9ccd4") + R(42, 60, 16, 8, 2, "#f2c94c") + S("M44 26H56", "#d8342e", 2),
    jumbo_panda: () => critter({ body: "#2b2b33", head: "#f7f7f7", belly: "#f7f7f7", muzzle: "#ffffff", ears: "round",
        under: E(41, 36, 6, 7, "#2b2b33", 20) + E(59, 36, 6, 7, "#2b2b33", -20) }).replace(/fill="url\(#g\d+\)"([^>]*cx="31" cy="22" r="4")/, "$1"),
    skateboard: () => R(4, 40, 92, 18, 9, "#e0352e", -14) + F("M20 52L84 36", "none", 'stroke="#f2c94c" stroke-width="5" stroke-linecap="round"') + T(50, 50, 8, "#fff", "CRACKSHOT", 'transform="rotate(-14 50 48)"')
        + R(16, 62, 18, 5, 2, "#9aa0aa", -14) + R(66, 50, 18, 5, 2, "#9aa0aa", -14) + C(20, 72, 7, "#f2f0e6") + C(36, 68, 7, "#f2f0e6") + C(70, 60, 7, "#f2f0e6") + C(86, 56, 7, "#f2f0e6"),
    tabletop_pinball: () => P("M14 30L86 30L92 86H8Z", "#2f6fd6") + P("M20 34H80L84 80H16Z", "#1e2a5a") + R(18, 6, 64, 26, 4, "#d8342e") + T(50, 24, 10, "#f2c94c", "TILT!")
        + C(36, 48, 6, "#f2c94c") + C(64, 48, 6, "#f2c94c") + C(50, 60, 6, "#e0352e") + S("M30 74L44 78M70 74L56 78", "#fff", 3) + C(58, 66, 2.6, "#e8ecf2"),
    leather_jacket: () => P("M30 12L50 20L70 12L92 30L84 52L76 46V92H24V46L16 52L8 30Z", "#2b2b33") + P("M40 14L50 34L60 14L50 20Z", "#45454d") + S("M50 34V92", "#c9ccd4", 1.6)
        + R(30, 48, 40, 16, 3, "#d8342e") + T(50, 59, 5.5, "#f2c94c", "PLAYERS ONLY"),
    extra_bbs: () => P("M22 20H78L74 92H26Z", "#e8e0cc") + R(18, 12, 64, 12, 3, "#d8342e") + R(26, 36, 48, 30, 3, "#2f6fd6") + T(50, 49, 9, "#fff", "2,000") + T(50, 61, 9, "#fff", "BBs")
        + [[36, 76], [44, 80], [52, 76], [60, 80], [64, 74]].map(([x, y]) => C(x, y, 3, "#d4a84a")).join(""),
    arcade_cabinet: () => P("M22 6H78V94H22Z", "#7a2a9a") + R(26, 10, 48, 12, 2, "#f2c94c") + T(50, 19, 7, "#7a2a9a", "FREE PLAY") + R(28, 26, 44, 30, 3, "#1e1e24")
        + F(star(50, 41, 7, 3), "#46ff8a") + P("M22 58H78L84 70H16Z", "#5a1a7a") + C(36, 64, 3, "#e0352e") + C(56, 64, 2.6, "#f2c94c") + C(64, 64, 2.6, "#2bd4e0"),
    jumbo_bear: () => critter({ body: "#c9874a", ears: "round", front: P("M38 58L50 62L38 68ZM62 58L50 62L62 68Z", "#2f6fd6") + C(50, 63, 3, "#2f6fd6") }) + P(star(76, 16, 10, 4), "#f2c94c"),
    top_hat: () => E(50, 82, 44, 10, "#2b2b33") + P("M24 82V20Q50 10 76 20V82Q50 90 24 82Z", "#2b2b33") + R(24, 62, 52, 12, 2, "#d8342e") + E(50, 20, 26, 6, "#3a3a44") + S("M32 30V58", "#5a5a66", 2, 'opacity=".6"'),
    bb_gun: () => R(8, 40, 74, 9, 3, "#3a3a44") + R(68, 36, 26, 5, 2, "#5a5a66") + P("M10 46L44 46L40 58Q34 64 30 76L12 82Q4 64 10 46Z", "#a0662e") + P("M44 46H62L60 56H48Z", "#7a4a20")
        + S("M50 56Q48 66 56 66", "#3a3a44", 2.4) + R(20, 34, 20, 5, 2, "#5a5a66") + S("M14 70L30 64", "#7a4a20", 1.2)
};

// ---- Claw machine plush (prizes.mjs CLAW_MACHINES, ids "claw_<kind>") -------------------------
const CLAW = {
    // Barnyard
    claw_cow: STUFF.milk_cow,
    claw_pig: () => critter({ body: "#f5a3b8", muzzle: "#f27e9c", nose: "#d65a7c", ears: "point", earIn: "#d65a7c",
        tail: S("M74 78Q86 76 82 68Q78 62 86 60", "#e07a96", 2.4) }) + `<circle cx="47.5" cy="46" r="1.2" fill="#7a2a40"/><circle cx="52.5" cy="46" r="1.2" fill="#7a2a40"/>`,
    claw_chick: STUFF.basket_chick,
    claw_sheep: STUFF.basket_sheep,
    claw_frog: STUFF.frogbog_frog,
    // Ocean
    claw_octopus: () => [18, 32, 46, 60, 74].map((x, i) => P(`M${x - 6} 60Q${x - 8} 84 ${x - 2 + (i % 2 ? 6 : -6)} 92Q${x + 6} 86 ${x + 6} 60Z`, "#a15cd1")).join("")
        + E(46, 44, 30, 28, "#b66be0") + C(30, 70, 2, "#e8c8f6") + C(58, 72, 2, "#e8c8f6") + face(46, 46, 8, 3.4, 4),
    claw_whale: () => P("M74 52Q86 36 96 30Q92 46 98 58Q86 58 74 60Z", "#3d74c9") + P("M8 56Q8 28 44 28Q78 28 80 56Q78 80 44 80Q8 80 8 56Z", "#4a86dc")
        + F("M12 62Q40 76 76 62Q72 78 44 79Q16 78 12 62Z", "#cfe2fb") + seam("M16 66Q44 78 74 66") + S("M36 26Q34 14 28 10M36 26Q40 14 46 10", "#7ab8f2", 2)
        + eye(26, 50, 3.4) + smile(20, 60, 3) + cheeks(30, 30, 58),
    claw_crab: STUFF.derby_crab,
    claw_turtle: () => E(22, 78, 9, 6, "#7cc35e") + E(78, 78, 9, 6, "#7cc35e") + E(20, 54, 12, 11, "#86cf66") + E(86, 64, 6, 4, "#7cc35e")
        + E(54, 62, 32, 24, "#3f8a3a") + P(star(54, 60, 14, 9, 6, 0), "#5aa64a") + seam("M24 64Q54 78 84 64")
        + eyes(16, 25, 51, 2.6) + smile(20, 58, 2.6),
    claw_clownfish: () => fish({ body: "#f5872a", fin: "#e06a1a", marks: F("M34 34Q30 52 34 70Q40 72 42 70Q38 52 42 34Q38 32 34 34Z", "#fff")
        + F("M54 34Q50 52 54 70Q60 72 62 70Q58 52 62 34Q58 32 54 34Z", "#fff") }),
    // Sweet Shop
    claw_cupcake: () => P("M24 56L32 92H68L76 56Z", "#f2c46a") + S("M38 58L40 90M50 58V90M62 58L60 90", "#c98a36", 1.4)
        + P("M18 58Q14 42 30 38Q32 22 50 22Q68 22 70 38Q86 42 82 58Q50 66 18 58Z", "#f59ac0") + C(50, 18, 6, "#e0352e")
        + F("M34 40h4v2h-4zM56 34h4v2h-4zM62 48h4v2h-4zM42 50h4v2h-4z", "#5ac0e8") + face(50, 74, 7, 3, 4),
    claw_donut: () => `<g>${C(50, 52, 34, "#d99a52")}${P("M20 46Q24 22 50 20Q76 22 80 46Q82 60 72 58Q66 70 54 64Q44 72 36 62Q22 66 20 46Z", "#f07ab0")}</g>`
        + `<circle cx="50" cy="44" r="9" fill="#2b1810" opacity=".22"/>` + C(50, 44, 8, "#f6dfb8") + F("M30 36h5v2h-5zM62 30h5v2h-5zM68 46h5v2h-5zM38 54h5v2h-5zM56 56h5v2h-5z", "#fff6a0")
        + eyes(40, 60, 70, 3) + smile(50, 76, 3) + cheeks(34, 66, 74),
    claw_strawberry: () => P("M50 92Q18 74 18 46Q18 28 50 30Q82 28 82 46Q82 74 50 92Z", "#e83a3e")
        + P("M30 30Q36 14 50 24Q64 14 70 30Q60 26 50 34Q40 26 30 30Z", "#4cae4a") + S("M50 24V12", "#3a8a3a", 2.4)
        + [[30, 46], [70, 46], [40, 76], [60, 76], [26, 60], [74, 60], [50, 84]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.4" ry="2.2" fill="#ffe27a"/>`).join("") + face(50, 52, 8, 3.2, 4),
    claw_icecream: () => P("M30 52L50 96L70 52Z", "#e3a85a") + S("M36 60L58 80M64 60L42 80M40 52L60 70M60 52L44 66", "#b97a32", 1.2)
        + P("M24 54Q18 40 30 34Q30 14 50 14Q70 14 70 34Q82 40 76 54Q50 62 24 54Z", "#a8e0c8") + C(56, 10, 5, "#e0352e") + face(50, 38, 8, 3.2, 4),
    claw_cookie: () => C(50, 52, 36, "#d9a35e") + [[34, 34], [62, 30], [74, 54], [30, 64], [56, 76], [44, 46]].map(([x, y]) => E(x, y, 4, 3.4, "#5a3420")).join("") + face(50, 54, 9, 3.4, 5),
    // Night Sky
    claw_star: () => P(star(50, 54, 42, 19), "#f6d23a") + seam(star(50, 54, 33, 15)) + face(50, 54, 7, 3.2, 4),
    claw_moon: () => P("M62 10Q30 14 26 50Q30 86 62 92Q40 76 40 50Q40 24 62 10Z", "#f2e08a") + C(70, 26, 3, "#fff6c8") + C(80, 52, 2, "#fff6c8")
        + `<circle cx="36" cy="44" r="2.8" fill="#1b1210"/>` + smile(36, 56, 3) + `<ellipse cx="32" cy="52" rx="2.6" ry="1.6" fill="#ff7a8a" opacity=".45"/>` + S("M66 70l4 4m0-4l-4 4", "#fff6c8", 1.4),
    claw_alien: () => E(36, 88, 9, 6, "#7bd65a") + E(64, 88, 9, 6, "#7bd65a") + E(50, 72, 18, 16, "#86e064") + S("M38 16Q34 6 28 6M62 16Q66 6 72 6", "#5aa83e", 2)
        + C(28, 6, 4, "#ff6ab0") + C(72, 6, 4, "#ff6ab0") + E(50, 38, 28, 24, "#8ee86c") + E(39, 38, 7, 9, "#1b1210", -20) + E(61, 38, 7, 9, "#1b1210", 20)
        + C(37, 34, 2, "#fff") + C(59, 34, 2, "#fff") + smile(50, 52, 4),
    claw_rocket: () => P("M34 66L18 86L36 80Z", "#e0352e") + P("M66 66L82 86L64 80Z", "#e0352e") + P("M44 84Q50 100 56 84Z", "#f6a43a")
        + P("M50 6Q72 26 68 64L64 84H36L32 64Q28 26 50 6Z", "#e8ecf2") + P("M50 6Q60 14 64 24H36Q40 14 50 6Z", "#e0352e")
        + C(50, 44, 10, "#5ab4f0") + eyes(46, 54, 43, 2.2) + smile(50, 48, 2),
    claw_ghost: () => P("M20 88V46Q20 14 50 14Q80 14 80 46V88Q72 80 65 88Q58 80 50 88Q42 80 35 88Q28 80 20 88Z", "#f4f2fa")
        + E(12, 54, 8, 5, "#f4f2fa", -30) + E(88, 54, 8, 5, "#f4f2fa", 30) + face(50, 44, 9, 3.6, 5)
};

// ---- Lookup -----------------------------------------------------------------------------------
const cache = new Map();
function draw(fn, v) {
    defs = []; gid = 0;
    const body = fn(v);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>${defs.join("")}</defs>${body}</svg>`;
}
/** The SVG for a stuffie (any id, colours included), a counter prize or a claw machine plush, or null. */
export function artSvg(id) {
    const s = STUFFIE_BY_ID[id];
    if (s && STUFF[s.base]) return draw(STUFF[s.base], s.colorKey);
    if (STUFF[id]) return draw(STUFF[id]);
    if (PRIZE[id]) return draw(PRIZE[id]);
    if (CLAW[id]) return draw(CLAW[id]);
    return null;
}
/** A data: URL for an <img>, cached. */
export function artUrl(id) {
    if (!cache.has(id)) { const svg = artSvg(id); cache.set(id, svg ? "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg) : ""); }
    return cache.get(id);
}
export const hasArt = id => !!artSvg(id);
