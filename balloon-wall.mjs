// Sky Pop rules, kept free of the engine so tests can run them.
//
// The wall is crammed with balloons in three sizes. Each fresh wall
// hides black penalty balloons and ticket balloons. Three confetti balloons
// worth extra points are hidden once per round, on the first wall.

export const values = [100, 150, 250];        // large, medium, small
export const widths = [.5, .37, .19];
export const penalty = 200;                   // popping a black balloon
export const confettiPoints = 500;
export const blackPerWall = 8, ticketBalloonsPerWall = 5, confettiPerRound = 3;
export const dullChance = .15;                // share of darts that cannot pop
// About a third of the small balloons are blown tight (65% stay easy): a dart has to land near the middle.
export const toughShare = .35, toughCore = .5, toughGlance = .7;

// The board the balloons are pinned to, in metres from its middle.
const board = { halfWidth: 3.45, bottom: 1.12, top: 4.18 };
export const fits = (x, y, w) => Math.abs(x) + w / 2 <= board.halfWidth && y - w * .62 >= board.bottom && y + w * .58 <= board.top;
// How far apart two balloons are, where 1 means their outlines just touch.
export const gap = (a, b) => Math.hypot((a.x - b.x) / ((a.width + b.width) / 2), (a.y - b.y) / ((a.width + b.width) * .58));

// Balloon centres, crammed so they touch: each one settles as low as it can on
// the board (with a little sideways jitter), mixing sizes from a fixed seed so
// every wall looks the same.
export function layout(seed = 20261203) {
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const out = [];
    // Placed balloons by grid cell, so each try is checked only against its neighbours. Two balloons can
    // be closer than gap 1.02 only within 0.51 m across and 0.6 m up, so a 0.6 m cell needs one ring.
    const CELL = .6, cells = new Map(), key = (i, j) => i * 4096 + j;
    const near = b => {
        const ci = Math.floor(b.x / CELL), cj = Math.floor(b.y / CELL);
        for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++)
            for (const o of cells.get(key(i, j)) || []) if (gap(o, b) < 1.02) return true;
        return false;
    };
    let misses = 0;
    while (misses < 40) {
        const roll = random(), size = roll < .42 ? 0 : roll < .76 ? 1 : 2, width = widths[size];
        let best = null;
        for (let i = 0; i < 900; i++) {
            const x = (random() * 2 - 1) * (board.halfWidth - width / 2), y = board.bottom + width * .62 + random() * (board.top - board.bottom - width * 1.2);
            const b = { x, y, size, width };
            if (!fits(x, y, width) || near(b)) continue;
            if (!best || y + random() * .12 < best.y) best = b;
        }
        if (best) {
            out.push(best); misses = 0;
            const k = key(Math.floor(best.x / CELL), Math.floor(best.y / CELL));
            cells.has(k) ? cells.get(k).push(best) : cells.set(k, [best]);
        } else misses++;
    }
    return out;
}

// Picks which balloons are black, which hide 1–3 tickets and which hold confetti.
// The three sets never overlap.
export function dealWall(count, random = Math.random, confetti = 0, sizes = []) {
    const free = [...Array(count).keys()];
    const take = () => free.splice(Math.floor(random() * free.length), 1)[0];
    const black = new Set(), tickets = new Map(), bonus = new Set();
    for (let i = 0; i < blackPerWall; i++) black.add(take());
    for (let i = 0; i < confetti; i++) bonus.add(take());
    for (let i = 0; i < ticketBalloonsPerWall; i++) {
        const roll = random();
        tickets.set(take(), roll < .6 ? 1 : roll < .9 ? 2 : 3);
    }
    const tough = new Set(sizes.flatMap((size, i) => size === 2 && !black.has(i) && random() < toughShare ? [i] : []));
    return { black, tickets, bonus, tough };
}

// Points for one pop. Black balloons cost points (never below zero) and break
// the streak; every third pop in a row earns 100 more.
export function scorePop(score, streak, size, { black = false, bonus = false } = {}) {
    if (black) return { score: Math.max(0, score - penalty), streak: 0, points: -Math.min(score, penalty), streakBonus: 0 };
    streak++;
    const streakBonus = streak % 3 === 0 ? 100 : 0;
    const points = values[size] + streakBonus + (bonus ? confettiPoints : 0);
    return { score: score + points, streak, points, streakBonus };
}

export const prizeTickets = score => score >= 3000 ? 10 : score >= 2800 ? 4 : 0;

// Throw strength. Holding LMB fills the bar in chargeSeconds and it stays full
// (red) after that. Yellow below .5 is weak, green to .8, red above.
export const chargeSeconds = 1.1, sweetSpot = .78, greenFrom = .5, redFrom = .8;
export function powerZone(power) { return power < greenFrom ? "yellow" : power <= redFrom ? "green" : "red"; }
// How a throw at this power flies: release error scale, extra drop at the board
// (m), flight time (s), whether it falls short of the board, and the chance a
// dull dart still pops.
export function throwProfile(power) {
    const p = Math.max(0, Math.min(1, power));
    const weak = Math.max(0, sweetSpot - p), hard = Math.max(0, p - redFrom);
    return {
        zone: powerZone(p),
        errorScale: 1 + weak * 1.2 + hard * 14,
        drop: .18 + weak * 1.7 - hard * .3,
        seconds: p < sweetSpot ? .65 * Math.pow(sweetSpot / Math.max(p, .25), .7) : .65 - (p - sweetSpot) * .5,
        short: p < .25,
        dullPops: hard / (1 - redFrom) * .9
    };
}

// A tight balloon shrugs off a dart that lands outside its middle, most of the time.
// offset: 0 at the centre, 1 at the outline.
export const glancesOff = (offset, roll) => offset > toughCore && roll < toughGlance;
