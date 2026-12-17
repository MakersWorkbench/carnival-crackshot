// CC Token Pusher physics. Pure (no engine), so node can run thousands of drops to tune the house edge
// (tests/coin-pusher.test.mjs) and the browser (coin-pusher.js) can play the same board.
//
// The tokens are flat discs that stay level while they rest: a full rigid-body engine jitters thin coins
// apart, and a pusher lives on dense, stable piles. Each token rests on the highest thing under its centre:
// the floor, the pusher's top, or other tokens. Tokens at the same height push each other apart; a token
// sitting on a token higher up rides along with it, and one perched past the edge of what holds it slides off.
//
// Board, seen from the player (all metres, the playfield's own frame):
//   x  across, 0 in the middle, side walls at +-W/2
//   d  depth back from the front edge (d < 0 is over the tray), the pusher face at d = face(t)
//   y  up from the lower floor; the pusher's top is H above it
//
//   tray | lower floor                     | pusher top (moves)        | back wall
//   d<0  | 0 ............................. face ...................... wall
//
// Side slots (the house's gutters, hidden by skirts on the cabinet) run down both side walls over the front
// part of the lower floor: a token whose centre drifts over one drops out of play. "Walls up" covers them.

export const SPEC = Object.freeze({
    W: .46,          // between the side walls
    r: .0135,        // token radius (27 mm)
    t: .0028,        // token thickness
    H: .03,          // pusher top above the lower floor
    L: .36,          // pusher top length, face to back
    face: .27,       // face depth fully back
    stroke: .08,     // how far the face comes forward
    period: 3.4,     // seconds for one push and return
    wall: .38,       // back wall over the upper tier
    slot: .016,      // side slot: floor missing within this of each side wall (wider than a token's radius)...
    slotTo: .1,         // ...from the front edge back this far. This length sets the house edge (tests/coin-pusher.test.mjs)
    dt: 1 / 120
});

/** Small seeded random source for repeatable boards. */
export function seeded(seed = 1) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const LIVE = 0, FALLING = 1, GONE = 2;

export const PRIZES = Object.freeze([3, 5, 10]);
const prizeOf = value => PRIZES.includes(value) ? value : 0;

function token(x, d, y, gold = false, spin = 0, star = false, prize = 0, half = false) {
    return { x, d, y, vx: 0, vd: 0, vy: 0, px: x, pd: d, gold, star, half, prize: prizeOf(prize), state: LIVE, spin, tilt: 0, tiltAxis: 0, fall: null, rest: false };
}

/** A fresh empty board. */
export function createBoard(spec = SPEC) {
    return { spec, time: 0, tokens: [], wallsUp: 0, wallsUntil: 0, events: [], grid: null };
}

export const blockersUp = board => board.wallsUp > 0 || board.time < board.wallsUntil;

/** Where the pusher face is at time t, and how fast it moves (negative = forward, toward the player). */
export function pusherAt(spec, time) {
    const w = 2 * Math.PI / spec.period, s = .5 - .5 * Math.cos(w * time);
    return { face: spec.face - spec.stroke * s, v: -spec.stroke * .5 * w * Math.sin(w * time) };
}

/** True where the lower floor is solid. */
export function floorAt(board, x, d) {
    const s = board.spec;
    if (d < 0) return false;
    if (!blockersUp(board) && d < s.slotTo && Math.abs(x) > s.W / 2 - s.slot) return false;
    return true;
}

/** Drops a token from the chute at x (clamped inside the walls), just in front of the back wall. */
export function drop(board, x, { gold = false, star = false, prize = 0, half = false, d = null, height = .16, random = Math.random, edge = null } = {}) {
    const s = board.spec, radius = half ? 2*s.r : s.r, lim = s.W / 2 - radius;
    const tok = token(Math.max(-lim, Math.min(lim, x)), d ?? s.wall - s.r - .01, s.H + height, gold, random() * 6.28, star, prize, half);
    if (edge) { tok.edge = {kind: edge, phase: "air", elapsed: 0}; tok.tilt = Math.PI / 2; tok.tiltAxis = tok.spin; }
    board.tokens.push(tok);
    return tok;
}

/**
 * Fills the board the way an attendant primes a machine: the lower floor packed out to the lip, a loose
 * second layer, a few stacked towers, and a layer on the pusher's top. Then it runs until it settles,
 * so whatever was going to fall has fallen before anyone plays.
 */
export function prime(board, { seed = 7, settle = 24, towers = 3, golds = 2 } = {}) {
    const s = board.spec, rnd = seeded(seed), r = s.r, lim = s.W / 2 - r;
    board.tokens.length = 0;
    const gap = 2 * r * 1.04, rowGap = gap * .87;
    const place = (y, d0, d1, keep) => {
        for (let row = 0, d = d0; d < d1; row++, d += rowGap) {
            for (let x = -lim + (row % 2 ? gap / 2 : 0); x <= lim; x += gap) {
                if (rnd() < keep) board.tokens.push(token(x + (rnd() - .5) * .004, d + (rnd() - .5) * .004, y, false, rnd() * 6.28));
            }
        }
    };
    const faceBack = s.face - s.stroke;   // prime with the face forward so nothing is placed under it
    place(0, r + .004, faceBack - r, .93);
    place(s.t, r + .03, faceBack - r - .01, .45);
    place(s.H, faceBack + r, s.wall - r, .8);
    for (let i = 0; i < towers; i++) {
        const x = (i - (towers - 1) / 2) * s.W / (towers + .6), d = .06 + rnd() * .1, n = 7 + Math.floor(rnd() * 6);
        for (let k = 0; k < n; k++) board.tokens.push(token(x, d, (k + 2) * s.t, false, rnd() * 6.28));
    }
    for (let i = 0; i < golds; i++) board.tokens.push(token((rnd() - .5) * s.W * .6, .05 + rnd() * .1, s.t * 3, true, 0));
    board.time = 0;
    const steps = Math.round(settle / s.dt);
    for (let i = 0; i < steps; i++) step(board);
    board.events.length = 0;
    return board;
}

// Neighbour grid over the board, rebuilt each step (cell = one token across).
function buildGrid(board) {
    const s = board.spec, cell = 2 * s.r, nx = Math.ceil(s.W / cell) + 3, nd = Math.ceil((s.wall + .1) / cell) + 3;
    let g = board.grid;
    if (!g || g.nx !== nx) g = board.grid = { cell, nx, nd, heads: new Int32Array(nx * nd), next: new Int32Array(0) };
    if (g.next.length < board.tokens.length) g.next = new Int32Array(board.tokens.length * 2);
    g.heads.fill(-1);
    g.reach = 1;
    board.tokens.forEach((k, i) => {
        if (k.state !== LIVE) return;
        if (k.half) g.reach = 2; // Double-size discs can contact across two cells.
        const c = cellOf(g, s, k.x, k.d);
        g.next[i] = g.heads[c];
        g.heads[c] = i;
    });
    return g;
}
function cellOf(g, s, x, d) {
    const ix = Math.max(0, Math.min(g.nx - 1, Math.floor((x + s.W / 2) / g.cell) + 1));
    const id = Math.max(0, Math.min(g.nd - 1, Math.floor((d + .05) / g.cell) + 1));
    return ix + id * g.nx;
}
function eachNear(g, s, k, fn) {
    const c = cellOf(g, s, k.x, k.d), ix = c % g.nx, id = (c - ix) / g.nx;
    for (let b = Math.max(0, id - g.reach); b <= Math.min(g.nd - 1, id + g.reach); b++)
        for (let a = Math.max(0, ix - g.reach); a <= Math.min(g.nx - 1, ix + g.reach); a++)
            for (let j = g.heads[a + b * g.nx]; j !== -1; j = g.next[j]) fn(j);
}

/**
 * One fixed step (spec.dt). Tokens that leave play are reported in board.events as
 * { kind: "tray" | "slot", gold, x } the step they start to fall; "land" events mark hard landings (for sound).
 */
export function step(board) {
    const s = board.spec, dt = s.dt, r = s.r, t = s.t, toks = board.tokens;
    board.time += dt;
    const { face, v: pushV } = pusherAt(s, board.time);
    const grid = buildGrid(board);
    const contact = (a,b) => r * (2 + Number(a.half) + Number(b.half));

    // 1. What holds each token up, and how fast that thing moves.
    for (let i = 0; i < toks.length; i++) {
        const k = toks[i];
        if (k.state === FALLING) { fallStep(k, dt); if (k.y < -.35) k.state = GONE; continue; }
        if (k.state !== LIVE) continue;
        let sy = -Infinity, svx = 0, svd = 0;
        const onTop = k.d >= face - .002 && k.d <= face + s.L && k.y >= s.H - t * .6;
        if (onTop) { sy = s.H; svd = pushV; }
        else if (floorAt(board, k.x, k.d)) sy = 0;
        // Tokens underneath (lower by at least half a token, and overlapping).
        let best = -Infinity, n = 0, cx = 0, cd = 0, vx = 0, vd = 0;
        eachNear(grid, s, k, j => {
            if (j === i) return;
            const o = toks[j];
            if (o.y > k.y - t * .5 || o.y < k.y - t * 2.2) return;
            const dx = k.x - o.x, dd = k.d - o.d, q = dx * dx + dd * dd;
            const span = contact(k,o);
            if (q >= span * span * .94) return;
            const top = o.y + t;
            if (top > best + t * .3) { best = top; n = 0; cx = cd = vx = vd = 0; }
            if (top >= best - t * .3) { n++; cx += o.x; cd += o.d; vx += o.vx; vd += o.vd; }
        });
        let slide = 0, ux = 0, ud = 0;
        if (n && best >= sy - t * .2) {
            sy = Math.max(sy, best);
            cx /= n; cd /= n; svx = vx / n; svd = vd / n;
            // Perched off the middle of what holds it: it tips and slides off. One token under it has to be
            // nearly centred; across two or more, their middle does. Piles spread out this way.
            ux = k.x - cx; ud = k.d - cd;
            const off = Math.hypot(ux, ud), limit = r * (n === 1 ? .48 : .7);
            if (off > limit) { slide = .6 + 2 * (off - limit) / r; ux /= off; ud /= off; }
        }
        if (sy === -Infinity) {
            // Nothing under the centre: over the lip into the tray, or down a side slot.
            k.state = FALLING;
            k.fall = { vy: Math.min(0, k.vy), axis: Math.atan2(k.vd || -.01, k.vx), tumble: 0 };
            k.vd = Math.min(k.vd, -.02);
            board.events.push({ kind: k.d < 0 ? "tray" : "slot", gold: k.gold, star: k.star, half: k.half, prize: k.prize, x: k.x });
            continue;
        }
        k.px = k.x; k.pd = k.d;
        const grounded = k.y <= sy + 1e-4;
        if (!grounded) {
            k.vy -= 9.81 * dt;
            k.y += k.vy * dt;
            if (k.y <= sy) {
                // A freshly falling coin glances off a tall prize stack instead of adding to it.
                if (k.fed && n && sy >= STACK_UP * t) {
                    const direction = cx > 0 ? -1 : 1;
                    k.x = Math.max(-s.W / 2 + r, Math.min(s.W / 2 - r, cx + direction * 2.1 * r));
                    k.y = sy + .0002; k.vy = 0;
                    continue;
                }
                k.fed = false;
                if (k.vy < -.6) board.events.push({ kind: "land", gold: k.gold, x: k.x, v: -k.vy });
                k.y = sy; k.vy = 0;
            }
            k.vx *= .995; k.vd *= .995;
        } else {
            k.y = sy; k.vy = 0;
            const damp = Math.exp(-22 * dt);
            k.vx = svx + (k.vx - svx) * damp;
            k.vd = svd + (k.vd - svd) * damp;
            if (slide) { k.vx += ux * slide * dt; k.vd += ud * slide * dt; }
        }
        // A coin may already be supported at the start of the step, for example after
        // another coin lifts it. Treat that as a landing too, so it cannot remain "in air" forever.
        if (k.edge?.phase === "air" && k.y <= sy + 1e-4) {
            k.edge.phase = k.edge.kind === "roll" ? "roll" : "stand";
            if (k.edge.kind === "roll") { k.vx += Math.cos(k.tiltAxis) * .035; k.vd += Math.sin(k.tiltAxis) * .035; }
        }
        k.x += k.vx * dt;
        k.d += k.vd * dt;
    }

    // 2. Keep tokens apart and out of the walls and the pusher.
    for (let it = 0; it < 3; it++) {
        for (let i = 0; i < toks.length; i++) {
            const k = toks[i];
            if (k.state !== LIVE) continue;
            eachNear(grid, s, k, j => {
                if (j <= i) return;
                const o = toks[j];
                if (o.state !== LIVE || Math.abs(o.y - k.y) >= t * .5) return;
                const dx = k.x - o.x, dd = k.d - o.d, q = dx * dx + dd * dd;
                const span = contact(k,o);
                if (q >= span * span || q < 1e-12) return;
                // About 13% of advancing coins can ride over a coin directly in front of them.
                // The stable per-pair roll avoids rerolling the same contact every physics step.
                const front = k.d < o.d ? k : o, back = front === k ? o : k;
                if (back.vd < -.015 && Math.abs(dx) < r && front.y < (STACK_UP - 1) * t && !back.edge && !front.edge) {
                    const chance = (Math.sin(back.spin * 19.19 + front.spin * 43.73) * 43758.5453 + 43758.5453) % 1;
                    if (chance < .13) { back.y = front.y + t; back.vy = 0; return; }
                }
                const dist = Math.sqrt(q), push = (span - dist) * .5 / dist;
                k.x += dx * push; k.d += dd * push;
                o.x -= dx * push; o.d -= dd * push;
            });
        }
        for (const k of toks) {
            if (k.state !== LIVE) continue;
            const radius = k.half ? 2*r : r, lim = s.W / 2 - radius;
            if (k.x > lim) k.x = lim; else if (k.x < -lim) k.x = -lim;
            if (k.d > s.wall - radius) k.d = s.wall - radius;
            // Below the pusher's top and behind its face: the face shoves it forward.
            if (k.y < s.H - t * .6 && k.d > face - radius && k.d < face + s.L) k.d = face - radius;
        }
    }
    // A centered stack travels with its support, rather than passing motion up one coin per step.
    // A sufficiently large sideways impact can still break the stack apart.
    const stacked = toks.filter(k => k.state === LIVE && k.y >= 2 * t).sort((a, b) => a.y - b.y);
    for (const k of stacked) {
        let support = null, closest = Infinity;
        eachNear(grid, s, k, j => {
            const o = toks[j];
            if (o === k || o.state !== LIVE || Math.abs(k.y - o.y - t) > t * .3) return;
            const distance = Math.hypot(k.px - o.px, k.pd - o.pd);
            if (distance < r * .48 && distance < closest) { closest = distance; support = o; }
        });
        if (!support) continue;
        const x = support.x + k.px - support.px, d = support.d + k.pd - support.pd;
        if (Math.hypot(k.x - x, k.d - d) < r * .65) {
            k.x += (x - k.x) * .9; k.d += (d - k.d) * .9;
        }
    }
    for (const k of toks) if (k.state === LIVE && k.edge) {
        const edge = k.edge;
        if (edge.phase === "air") {
            edge.elapsed += dt;
            if (edge.elapsed < 1.2) continue;
            edge.phase = "fall"; edge.elapsed = 0;
        }
        const ridingPusher = k.d >= face - .002 && k.d <= face + s.L && k.y >= s.H - t * .6;
        if (edge.phase === "stand" && (Math.hypot(k.x - k.px, k.d - k.pd) > .00002 || (ridingPusher && Math.abs(pushV) > .001))) {
            edge.phase = "fall"; edge.elapsed = 0;
        }
        if (edge.phase === "roll") { edge.elapsed += dt; if (edge.elapsed >= .35) { edge.phase = "fall"; edge.elapsed = 0; } }
        if (edge.phase === "fall") {
            edge.elapsed += dt; k.tilt = Math.max(0, Math.PI / 2 * (1 - edge.elapsed / .35));
            if (!k.tilt) k.edge = null;
        }
    }
    // Speed is what the step actually moved (capped, so a squeeze can't fire a token across the board).
    for (const k of toks) {
        if (k.state !== LIVE) continue;
        k.vx = Math.max(-.5, Math.min(.5, (k.x - k.px) / dt));
        k.vd = Math.max(-.5, Math.min(.5, (k.d - k.pd) / dt));
    }
    if (board.tokens.length > 40 && board.tokens.some(k => k.state === GONE)) board.tokens = toks.filter(k => k.state !== GONE);
}

function fallStep(k, dt) {
    const f = k.fall;
    f.vy -= 9.81 * dt;
    k.y += f.vy * dt;
    k.x += k.vx * dt;
    k.d += k.vd * dt;
    f.tumble = Math.min(Math.PI * .5, f.tumble + dt * 9);
    k.tilt = f.tumble; k.tiltAxis = f.axis;
}

/** Live tokens (in play), for saving and counting. */
export function liveTokens(board) { return board.tokens.filter(k => k.state === LIVE); }

/** A compact save of the board: [x, d, y, kind] per token in play, in millimetres (kind 0 plain, 1 gold, 2 star, 50 half-dollar, otherwise prize value). */
export function saveBoard(board) {
    return { time: Math.round(board.time * 1000) / 1000, wallsUp: board.wallsUp, wallsUntil: board.wallsUntil,
        tokens: liveTokens(board).map(k => [Math.round(k.x * 1e4) / 10, Math.round(k.d * 1e4) / 10, Math.round(k.y * 1e4) / 10, k.gold ? 1 : k.star ? 2 : k.half ? 50 : k.prize]) };
}
/** Restores a saveBoard() result. Returns false if it does not look like one. */
export function loadBoard(board, saved) {
    if (!saved || !Array.isArray(saved.tokens) || saved.tokens.length > 600) return false;
    board.tokens = saved.tokens.filter(a => Array.isArray(a) && a.length >= 4 && a.slice(0, 3).every(Number.isFinite))
        .map(([x, d, y, g]) => token(x / 1000, d / 1000, y / 1000, g === 1, Math.random() * 6.28, g === 2, g, g === 50));
    board.time = Number.isFinite(saved.time) ? saved.time : 0;
    board.wallsUp = Number.isInteger(saved.wallsUp) ? saved.wallsUp : 0;
    board.wallsUntil = Number.isFinite(saved.wallsUntil) ? saved.wallsUntil : 0;
    return true;
}

// ---------------------------------------------------------------------------------------------------------
// The machine around the board: tokens in hand, the moving bonus gate, the wheel, Walls Up, the jackpot and
// the payout counter. Pure as well, so the tuning test plays exactly what the cabinet plays.

export const RULES = Object.freeze({
    perTicket: 4,                                  // tokens for one ticket in, and tokens out for one ticket back
    gate: { width: .02, range: .17, period: 1.7 },  // window at the back the token has to fall through, and its sweep
    // A token through the gate drops into the bonus pocket (it does not reach the board) and spins the wheel.
    // The wheel shows nine even segments but does not land evenly: the big ones come up rarely. That weighting,
    // and the side slots, are the house's edge (see the research note).
    // GOLD drops a gold coin onto the board.
    wheel: [1, 2, 2, "50¢", 3, 5, 10, "WALLS", "GOLD"],    // numbers are bonus tokens dropped onto the board
    wheelWeights: [30, 22, 9, 3, 9, 5, 1, 7, 3],
    wallsDrops: 15,                                // Walls Up covers the side slots for this many of the player's drops
    jackpot: { seed: 25, growEvery: 100, chance: 1 / 400 }, // tickets; one more every 100 tokens played; rolled each spin
    halfPays: 10,
    goldPays: 20,                                   // tickets for a gold coin over the edge
    prizeEvery: 160,
    goldEvery: 240,                                // a gold coin joins the bonus drops this often (tokens played)
    starEvery: 45,                                 // a star token joins them this often: pushed off the front, it spins the wheel
    wheelTime: 2.4,
    bonusGap: .22                                  // seconds between bonus drops
});

/** Where the bonus gate's centre is (x) at time t: a constant-speed sweep, so no edge dwells. */
export function gateAt(rules, time) {
    const g = rules.gate, p = ((time / g.period) % 1 + 1) % 1, tri = p < .5 ? p * 4 - 1 : 3 - p * 4;
    return tri * g.range;
}

// Upgrade existing tokens in place without disturbing the settled pile or the RNG.
function dressPile(board) {
    const plain = board.tokens.filter(k => !k.gold && !k.star && !k.prize);
    const targets = [[-.14,.13,0],[.13,.25,0],[-.08,.055,3],[.16,.10,5],
        [-.16,.29,10],[.055,.19,3],[-.04,.23,5],[.055,.32,10]];
    for (const [x,d,value] of targets) {
        const score = k => Math.hypot(k.x-x,k.d-d) - Math.min(.02,k.y);
        plain.sort((a,b) => score(a)-score(b));
        if (!plain.length || score(plain[0]) > .08) continue;
        const k = plain.shift();
        if (!value) k.gold = true;
        else k.prize = value;
    }
}

// Add three towers on clear supports. Move prize stamps onto the top coins so
// the extra height doesn't multiply the high-value rewards on a fresh board.
function stackPrizes(board) {
    const {t,r} = board.spec;
    const pile = board.tokens;
    if (pile.length < 100 || pile.length > 560) return;
    const near = (a,b) => Math.hypot(a.x-b.x,a.d-b.d);
    const lower = pile.filter(k => k.d > .035 && k.d < .16 && Math.abs(k.x) < .18);
    const tops = lower.filter(k => k.y >= 4*t && !lower.some(b=>b.y>k.y && near(k,b)<r));
    for (const [x,d,height] of [[-.155,.082,10],[-.055,.139,13],[.085,.074,9]]) {
        const score = k => Math.hypot(k.x-x,k.d-d);
        const base = lower.filter(k => !k.gold && !k.prize && !k.star && k.y < 4*t &&
            tops.every(b=>near(k,b)>4*r) &&
            !pile.some(b=>b.y>k.y && near(k,b)<2*r)).sort((a,b)=>score(a)-score(b))[0];
        if (!base) continue;
        for (let i=1;i<=height;i++) pile.push(token(base.x,base.d,base.y+i*t,false,i*1.31));
        tops.push(pile.at(-1));
    }
    const loose = pile.filter(k=>k.prize && !tops.includes(k));
    for (const k of tops) {
        if (k.gold || k.star || k.prize) continue;
        const donor = loose.shift();
        k.prize = donor?.prize || 3;
        if (donor) donor.prize = 0;
        k.spin = 0;
    }
}

// A prize stack's top coin stands at least this many coins up (tests/coin-pusher.test.mjs counts them the same way).
export const STACK_UP = 8;
// Where the attendant builds new stacks: the lower floor in front of the pusher, clear of the side slots.
const STACK_SPOTS = [[-.155,.082],[-.055,.139],[.085,.074],[.165,.135],[-.19,.15],[.02,.06],[.12,.155],[-.11,.045]];

/** The top coin of each prize stack still standing in front of the pusher. */
export function stackTops(board) {
    const {t, r} = board.spec;
    const high = liveTokens(board).filter(k => k.d > 0 && k.d < .18 && k.y >= (STACK_UP - .5) * t).sort((a, b) => b.y - a.y);
    const tops = [];
    for (const k of high) if (!tops.some(p => Math.hypot(p.x - k.x, p.d - k.d) < 3 * r)) tops.push(k);
    return tops;
}

/**
 * The attendant's restock: when fewer than `min` prize stacks stand, builds new ones until there are `max`.
 * Each new stack is plain coins with a prize coin on top. Like stackPrizes, the top takes its stamp from a loose
 * prize coin on the board when there is one (so a restock moves value, not adds it), else it is a 3.
 * Returns how many stacks it built.
 */
export function refillStacks(board, { min = 3, max = 5, random = Math.random } = {}) {
    const {t, r} = board.spec, pile = board.tokens, live = liveTokens(board), tops = stackTops(board);
    if (tops.length >= min) return 0;
    const near = (a, b) => Math.hypot(a.x - b.x, a.d - b.d);
    const covered = k => live.some(b => b !== k && b.y > k.y + t * .5 && near(k, b) < 2 * r);
    const loose = live.filter(k => k.prize && !tops.includes(k));
    let built = 0;
    for (const [x, d] of STACK_SPOTS) {
        if (tops.length >= max) break;
        const spot = { x, d };
        if (tops.some(p => near(p, spot) < 5 * r)) continue;
        // Stand it on a plain coin with nothing on it, else on bare floor.
        const base = live.filter(k => !k.gold && !k.prize && !k.star && !k.half && k.y < 4 * t && near(k, spot) < .03 && !covered(k))
            .sort((a, b) => near(a, spot) - near(b, spot))[0];
        if (!base && live.some(k => near(k, spot) < 2.2 * r)) continue;
        const bx = base ? base.x : x, bd = base ? base.d : d, by = base ? base.y + t : 0;
        const height = STACK_UP + 1 + Math.floor(random() * 4);
        for (let i = 0; i < height; i++) pile.push(token(bx, bd, by + i * t, false, i * 1.31));
        const top = pile.at(-1), donor = loose.shift();
        top.prize = donor?.prize || 3;
        if (donor) donor.prize = 0;
        tops.push(top); built++;
    }
    return built;
}

// Where the attendant sets gold coins on a fresh board: spread over the pile, clear of the side slots.
const GOLD_SPOTS = [[-.14,.13],[.13,.25],[.01,.18],[-.11,.26],[.15,.15],[-.03,.30]];

/**
 * The attendant's gold restock, run with refillStacks when the player has left the board and looked away (and on
 * a fresh board, where settling can push the dropped gold coins off the edge): plain uncovered coins on the pile
 * are turned gold, nearest each spot first, until `min` gold coins are in play. Moves no coin and uses no
 * randomness. Returns how many it set.
 */
export function refillGold(board, { min = 4 } = {}) {
    const {t, r} = board.spec, live = liveTokens(board);
    const gold = live.filter(k => k.gold);
    const near = (a, b) => Math.hypot(a.x - b.x, a.d - b.d);
    const covered = k => live.some(b => b !== k && b.y > k.y + t * .5 && near(k, b) < 2 * r);
    let set = 0;
    for (const [x, d] of GOLD_SPOTS) {
        if (gold.length >= min) break;
        const spot = { x, d };
        if (gold.some(g => near(g, spot) < 5 * r)) continue;
        const k = live.filter(k => !k.gold && !k.prize && !k.star && !k.half && near(k, spot) < .06 && !covered(k))
            .sort((a, b) => near(a, spot) - near(b, spot))[0];
        if (!k) continue;
        k.gold = true;
        gold.push(k); set++;
    }
    return set;
}

/** A machine with a primed board: settled here from seed, or taken from `primed` (a saveBoard() of one). */
export function createMachine({ spec = SPEC, rules = RULES, seed = 7, random = Math.random, primed = null } = {}) {
    const board = createBoard(spec);
    if (!primed || !loadBoard(board, primed)) prime(board, { seed });
    dressPile(board);
    refillGold(board);
    stackPrizes(board);
    return { board, rules, random, wallWindow: board.time, wallNext: board.time + random() * 60, acc: 0, tokens: 0, pips: 0, tickets: 0,
        ticketsIn: 0, ticketsOut: 0, played: 0, spins: 0, jackpots: 0,
        jackpot: rules.jackpot.seed, jackpotPart: 0, goldPart: 0, starPart: 0,
        queue: [], queueWait: 0, wheel: null, log: [] };
}

/** A ticket in: four tokens to drop. */
export function insertTicket(m) {
    m.ticketsIn++;
    m.tokens += m.rules.perTicket;
}

/**
 * The player drops a token aimed at x. Returns null with no tokens in hand, else { x, gate, spin }: x is where it
 * actually came off the chute, spin the wheel's result when it went through the gate ({ seg, value, jackpot }).
 */
export function dropToken(m, x) {
    if (m.tokens <= 0) return null;
    const r = m.rules, b = m.board;
    m.tokens--; m.played++;
    if (b.wallsUp > 0 && --b.wallsUp === 0) b.wallsUntil = Math.max(b.wallsUntil, b.time + 1);
    if (++m.jackpotPart >= r.jackpot.growEvery) { m.jackpotPart = 0; m.jackpot++; }
    if (++m.goldPart >= r.goldEvery) { m.goldPart = 0; m.queue.push({ gold: true }); }
    if (m.played % r.prizeEvery === 0) m.queue.push({ prize: PRIZES[(m.played / r.prizeEvery - 1) % PRIZES.length] });
    if (++m.starPart >= r.starEvery) { m.starPart = 0; m.queue.push({ star: true }); }
    const lim = b.spec.W / 2 - b.spec.r;
    const at = Math.max(-lim, Math.min(lim, x));
    const gate = Math.abs(at - gateAt(r, b.time)) < r.gate.width / 2;
    let spin = null;
    if (!gate) {
        const landing = m.random();
        drop(b, at, { random: m.random, edge: landing < .18 ? "roll" : landing < .3 ? "stand" : null }).fed = true;
    }
    else spin = spinWheel(m, "gate");
    return { x: at, gate, spin };
}

/**
 * Spins the bonus wheel (a token through the gate, or a star token pushed off the front) and applies the
 * result: bonus tokens or a gold coin queued for the chute, or Walls Up. Returns { seg, value, jackpot, why }.
 */
export function spinWheel(m, why = "gate") {
    const r = m.rules, b = m.board;
    m.spins++;
    // A star can trigger a spin mid-step, before the renderer sees its event.
    m.queueWait = Math.max(m.queueWait, r.wheelTime + .2);
    let roll = m.random() * r.wheelWeights.reduce((a, w) => a + w, 0), seg = 0;
    while (roll >= r.wheelWeights[seg]) roll -= r.wheelWeights[seg++];
    const value = r.wheel[seg];
    const spin = { seg, value, why, jackpot: m.random() < r.jackpot.chance };
    if (value === "WALLS") b.wallsUp = r.wallsDrops;
    else if (value === "50¢") m.queue.push({ half: true });
    else if (value === "GOLD") m.queue.push({ gold: true });
    else for (let i = 0; i < value; i++) m.queue.push({});
    if (spin.jackpot) {
        spin.tickets = m.jackpot;
        m.jackpots++;
        payTickets(m, m.jackpot, "jackpot");
        m.jackpot = r.jackpot.seed;
    }
    m.wheel = spin;
    return spin;
}

function payTickets(m, n, why) {
    m.tickets += n; m.ticketsOut += n;
    m.log.push({ kind: "ticket", n, why });
}

/** Takes the tickets won so far (the cabinet's dispenser) and returns how many. */
export function collectTickets(m) { const n = m.tickets; m.tickets = 0; return n; }

/**
 * Runs the machine for dt seconds of wall time (fixed steps inside). Returns what happened this call:
 * { tray, slot, gold, stars, spins, tickets, lands, bonusDrops } so the cabinet can light and click; spins lists
 * the wheel results star tokens won.
 */
export function runMachine(m, dt) {
    const b = m.board, s = b.spec, out = { tray: 0, slot: 0, gold: 0, halves: 0, colored: 0, stars: 0, spins: [], tickets: 0, lands: 0, bonusDrops: 0 };
    m.acc = Math.min(m.acc + dt, .25);
    while (m.acc >= s.dt) {
        m.acc -= s.dt;
        if (b.time >= m.wallNext) {
            b.wallsUntil = Math.max(b.wallsUntil, b.time + 10);
            m.wallWindow += 60;
            m.wallNext = m.wallWindow + m.random() * 60;
        }
        if (m.queue.length) {
            m.queueWait -= s.dt;
            if (m.queueWait <= 0) {
                const q = m.queue.shift();
                drop(b, (m.random() - .5) * (s.W - 2 * s.r), { gold: !!q.gold, star: !!q.star, half: !!q.half, prize: q.prize, random: m.random });
                m.queueWait = m.rules.bonusGap;
                out.bonusDrops++;
            }
        }
        step(b);
        for (const e of b.events) {
            if (e.kind === "land") { out.lands++; continue; }
            if (e.kind === "slot") { out.slot++; continue; }
            out.tray++;
            if (e.gold) { out.gold++; payTickets(m, m.rules.goldPays, "gold"); out.tickets += m.rules.goldPays; }
            else if (e.half) { out.halves++; payTickets(m, m.rules.halfPays, "half"); out.tickets += m.rules.halfPays; }
            else if (e.prize) { out.colored += e.prize; payTickets(m, e.prize, "colored"); out.tickets += e.prize; }
            else if (e.star) { out.stars++; out.spins.push(spinWheel(m, "star")); }
            else if (++m.pips >= m.rules.perTicket) { m.pips = 0; payTickets(m, 1, "tokens"); out.tickets++; }
        }
        b.events.length = 0;
    }
    return out;
}

/** Tickets back per ticket in, so far. */
export function returnRate(m) { return m.ticketsIn ? m.ticketsOut / m.ticketsIn : 0; }

/** Everything worth keeping between visits. */
export function saveMachine(m) {
    return { v: 3, board: saveBoard(m.board), wallWindow: m.wallWindow, wallNext: m.wallNext, tokens: m.tokens, pips: m.pips, jackpot: m.jackpot, jackpotPart: m.jackpotPart,
        goldPart: m.goldPart, starPart: m.starPart, queueWait: m.queueWait, queue: m.queue.map(q => q.gold ? 1 : q.star ? 2 : q.half ? 50 : prizeOf(q.prize)), ticketsIn: m.ticketsIn, ticketsOut: m.ticketsOut, played: m.played };
}
/** Restores saveMachine() onto a machine; false (machine untouched) if it does not fit. */
export function loadMachine(m, saved) {
    if (!saved || ![1, 2, 3].includes(saved.v) || !loadBoard(m.board, saved.board)) return false;
    m.wallWindow = Number.isFinite(saved.wallWindow) ? saved.wallWindow : m.board.time;
    m.wallNext = Number.isFinite(saved.wallNext) ? saved.wallNext : m.wallWindow + m.random() * 60;
    if (saved.v === 1) dressPile(m.board);
    if (saved.v < 3) stackPrizes(m.board);
    const int = (v, lo, hi, d) => Number.isInteger(v) && v >= lo && v <= hi ? v : d;
    m.tokens = int(saved.tokens, 0, 1e5, 0);
    m.pips = int(saved.pips, 0, m.rules.perTicket - 1, 0);
    m.jackpot = int(saved.jackpot, m.rules.jackpot.seed, 1e5, m.rules.jackpot.seed);
    m.jackpotPart = int(saved.jackpotPart, 0, m.rules.jackpot.growEvery, 0);
    m.goldPart = int(saved.goldPart, 0, m.rules.goldEvery, 0);
    m.starPart = int(saved.starPart, 0, m.rules.starEvery, 0);
    m.queueWait = Number.isFinite(saved.queueWait) ? Math.max(0, Math.min(saved.queueWait, m.rules.wheelTime + .2)) : 0;
    m.queue = Array.isArray(saved.queue) ? saved.queue.slice(0, 200).map(k => k === 1 ? { gold: true } : k === 2 ? { star: true } : k === 50 ? { half: true } : prizeOf(k) ? { prize: k } : {})
        : Array.from({ length: int(saved.queue, 0, 200, 0) }, () => ({}));
    m.ticketsIn = int(saved.ticketsIn, 0, 1e7, 0);
    m.ticketsOut = int(saved.ticketsOut, 0, 1e7, 0);
    m.played = int(saved.played, 0, 1e8, 0);
    return true;
}
