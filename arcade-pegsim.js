// Big Top Drop's puck physics (arcade-pegboard.js replays it). The wallet picks the bin (big-top.mjs, pegdrop);
// this works out a run of real bounces that ends there. A spinning disc falls under gravity, rebounds hard off the
// brass pegs, turns glancing strikes into spin through friction, and takes a small random kick at every strike, so it
// can hit one shoulder of a peg, drop a row, and kick back up and over to the other side, but it never floats.
// The run is built a stretch at a time: between each pair of peg rows random continuations are simulated and one is
// kept that can still reach the wallet's bin. Until the puck has climbed back over a peg it dropped past, 64 are tried
// and one that does it is always kept; after that 24, with climbs four times and upward rebounds three times as
// likely. A drop that never climbs back is rebuilt while there is time. Every frame is still the simulated motion.
// Board numbers mirror Assets/Ticket Arcade/build_pegboard.py (board space: floor y 0, face z 0).
const H = .085, ROW0 = 2.42, DV = .165, PUCK_R = .05, CARRIAGE_Y = 2.62, BIN_BOT = .48, BIN_TOP = .82, W = .935;
const PEG_R = .0095, LIFT = PUCK_R + PEG_R, PEG_ROWS = 10, G = 9;
const DIV_R = .008 + .002, DIV_CAP = .014;                  // the brass bin dividers and their ball tops
const E_PEG = .9, E_JIT = .05, E_WALL = .55, E_DIV = .45, MU = .3, KICK = .6, SPIN_KICK = 18;
const SIM_DT = 1 / 960, VMAX = 4.2, CEIL = CARRIAGE_Y - .04 - PUCK_R;
export const REC_DT = 1 / 120;
const xs = p => (p - 10) * H;

// One contact: push out, bounce with restitution e, friction between the puck's rim and the surface (a solid disc
// takes a third of the slip as spin), then the random kick along the surface and in the spin.
function contact(s, nx, ny, pen, e, kick, rng, tr, row) {
    s.x += nx * pen; s.y += ny * pen;
    const vn = s.vx * nx + s.vy * ny;
    if (vn >= 0) return;
    const tx = -ny, ty = nx, jn = -(1 + e) * vn, lim = MU * jn;
    const jt = Math.max(-lim, Math.min(lim, -(s.vx * tx + s.vy * ty - s.w * PUCK_R) / 3));
    s.vx += jn * nx + jt * tx; s.vy += jn * ny + jt * ty; s.w -= 2 * jt / PUCK_R;
    if (kick) {
        const k = (rng() - .5) * kick * -vn;
        s.vx += k * tx; s.vy += k * ty; s.w += (rng() - .5) * SPIN_KICK * Math.min(1, -vn);
    }
    if (tr && -vn > .15 && s.t - tr.last > .035) { tr.ev.push(s.t, row, Math.min(1, -vn / 3)); tr.last = s.t; }
}

// One sim step. Returns true once the puck reaches the rubber floor of a bin.
function step(s, rng, tr) {
    s.vy -= G * SIM_DT;
    const sp = Math.hypot(s.vx, s.vy);
    if (sp > VMAX) { s.vx *= VMAX / sp; s.vy *= VMAX / sp; }
    s.x += s.vx * SIM_DT; s.y += s.vy * SIM_DT; s.a += s.w * SIM_DT; s.t += SIM_DT;
    // pegs: only the nearest peg of the nearest row can touch (LIFT is under half a row and under a half-step)
    const r = Math.round((ROW0 - s.y) / DV);
    if (r >= 0 && r < PEG_ROWS) {
        const par = r % 2, q = Math.max(par, Math.min(20 - par, Math.round((s.x / H + 10 - par) / 2) * 2 + par));
        const dx = s.x - xs(q), dy = s.y - (ROW0 - r * DV), d = Math.hypot(dx, dy);
        if (d < LIFT && d > 1e-6) contact(s, dx / d, dy / d, LIFT - d, E_PEG + (rng() - .5) * 2 * E_JIT, KICK, rng, tr, r);
        // climb-back watch: the peg this row last had the puck down beside it, and which side; clearing its top on
        // the far side counts as climbing back over it
        if (dy < 0 && dy > -PUCK_R && Math.abs(dx) < LIFT + .01) { s.sd[2 * r] = xs(q); s.sd[2 * r + 1] = Math.sign(dx); }
        else if (s.sd[2 * r + 1] && dy > LIFT - .004 && Math.sign(s.x - s.sd[2 * r]) === -s.sd[2 * r + 1] && Math.abs(s.x - s.sd[2 * r]) < H) { s.sd[2 * r + 1] = 0; s.over++; }
    }
    const rowNow = Math.max(0, Math.min(PEG_ROWS - 1, r));
    if (s.x < -(W - PUCK_R)) contact(s, 1, 0, -(W - PUCK_R) - s.x, E_WALL, 0, rng, tr, rowNow);
    else if (s.x > W - PUCK_R) contact(s, -1, 0, s.x - (W - PUCK_R), E_WALL, 0, rng, tr, rowNow);
    if (s.y > CEIL) contact(s, 0, -1, s.y - CEIL, E_WALL, 0, rng, tr, 0);
    if (s.y < BIN_TOP + DIV_CAP + PUCK_R) {
        const q = Math.max(1, Math.min(19, Math.round((s.x / H + 9) / 2) * 2 + 1));
        const cy = Math.max(BIN_BOT, Math.min(BIN_TOP, s.y)), rr = PUCK_R + (s.y > BIN_TOP ? DIV_CAP : DIV_R);
        const dx = s.x - xs(q), dy = s.y - cy, d = Math.hypot(dx, dy);
        if (d < rr && d > 1e-6) contact(s, dx / d, dy / d, rr - d, E_DIV, KICK / 2, rng, tr, PEG_ROWS - 1);
    }
    if (tr && s.t >= s.next) { tr.pts.push(s.x, s.y, s.a); s.next += REC_DT; }
    return s.y - PUCK_R <= BIN_BOT;
}

// Runs a copy of state s0 until the puck first drops below height `line` (or lands). null if it stalls (wedged
// between a wall and an edge peg, or balanced) or runs on too long.
function segment(s0, rng, line, tr) {
    const s = {...s0, sd: s0.sd.slice()}, t0 = s.t;
    let still = 0, up = 0;
    while (s.t - t0 < 5) {
        const vy0 = s.vy;
        if (step(s, rng, tr)) return {s, land: true, up};
        if (s.vy - vy0 > .5 && s.vy > up) up = s.vy;     // a strike that threw the puck upward
        still = Math.hypot(s.vx, s.vy) < .08 ? still + SIM_DT : 0;
        if (still > .35) return null;
        if (s.y < line) return {s, land: false, up};
    }
    return null;
}

// The whole drop from slot k into bin b. pts: [x, y, angle] every REC_DT from the first strike on the top peg.
// ev: [time, row, strength] per strike, for the clack. T: time the puck meets the bin floor. x, w: where and how fast
// it is spinning when it lands. ups: how many strikes threw it back upward; overs: climbs back over a peg.
export function simulateDrop(k, b, rng = Math.random) {
    const bx = xs(2 * b);
    let fallback = null, plain = null;
    const t0 = Date.now();
    for (let attempt = 0; attempt < 40; attempt++) {
        let s = {x: xs(2 * k) + (rng() - .5) * .006, y: ROW0 + LIFT + .001, vx: 0, vy: -Math.sqrt(2 * G * (CARRIAGE_Y - ROW0 - LIFT)), w: 0, a: 0, t: 0, next: 0, sd: new Float64Array(2 * PEG_ROWS), over: 0};
        const pts = [], ev = [];
        let ok = true, ups = 0;
        for (let i = 0; i < PEG_ROWS && ok; i++) {
            const line = ROW0 - i * DV - DV / 2, allow = 9 - i;
            const picks = [];
            let near = null, nearBy = Infinity;
            const tries = s.over ? 24 : 64;
            for (let n = 0; n < tries; n++) {
                const tr = {pts: [], ev: [], last: -1}, r = segment(s, rng, line, tr);
                if (!r || r.land) continue;
                const off = Math.abs(r.s.x - bx) / H;
                const over = i === PEG_ROWS - 1 ? (off < .95 ? 0 : off) : Math.max(0, off - allow - .6);
                if (!over) picks.push({r, tr, wgt: r.s.over > s.over ? (s.over ? 4 : 1e6) : r.up > .7 ? 3 : 1});
                else if (over < nearBy) { nearBy = over; near = {r, tr}; }
            }
            let pick = null;
            if (picks.length) {
                let sum = picks.reduce((a, q) => a + q.wgt, 0) * rng();
                pick = picks.find(q => (sum -= q.wgt) < 0) ?? picks[0];
            } else if (i < PEG_ROWS - 1) pick = near;      // drift back toward the bin over the rows still to come
            if (!pick) { ok = false; break; }
            pts.push(...pick.tr.pts); ev.push(...pick.tr.ev); s = pick.r.s;
            if (pick.r.up > .7) ups++;
        }
        if (!ok) continue;
        // into the bin: on down to the rubber floor (the bin walls keep it there)
        const tr = {pts: [], ev: [], last: -1}, r = segment(s, rng, -1, tr);
        if (!r || !r.land) continue;
        const run = {pts: pts.concat(tr.pts), ev: ev.concat(tr.ev), T: r.s.t, x: r.s.x, w: r.s.w, ups, overs: r.s.over, attempt};
        if (Math.round(r.s.x / (2 * H) + 5) === b) {
            if (run.overs || Date.now() - t0 > 60) return run;
            plain ??= run; continue;                     // right bin but no climb-back: try once more while time allows
        }
        fallback ??= run;
        if (plain && Date.now() - t0 > 60) return plain;
    }
    if (plain) return plain;
    // never seen in testing; keep the round alive by sliding the last run's ending over into the right bin
    if (fallback) {
        const n = fallback.pts.length / 3, dx = bx - fallback.x;
        for (let j = 0; j < n; j++) fallback.pts[3 * j] += dx * (j / (n - 1)) ** 3;
        fallback.x = bx;
    }
    return fallback;
}
