// Prestige: milestones in bronze / silver / gold, and a rank from the points they add up to.
// Pure, shared by the browser and the tests. Every number comes from records the server checked
// (rounds, stuffies) and the wallet the server keeps, so a rank can't be typed in.
// Design: Vault/Project/Prizes, tickets and prestige design.md, section 9.
// Still to come with their features: bulbs popped (BB gun), distance skated, coins pushed.
import { BOOTHS, COUNTER, LEVELS, STUFFIES, STUFFIE_BY_ID, stuffiesOf } from "./prizes.mjs";
import { totals } from "./stats.mjs";

export const TIERS = ["bronze", "silver", "gold"];
export const TIER_NAMES = { bronze: "Bronze", silver: "Silver", gold: "Gold" };
const BOOTH_COUNT = Object.keys(BOOTHS).length;

/** [id, label, [bronze, silver, gold]]: the value a player must reach for each tier. */
export const MILESTONES = [
    ["rounds", "Rounds played", [10, 100, 500]],
    ["hard", "Hard levels reached", [5, 50, 250]],
    ["master", "Booth master (all three levels at a booth)", [5, 12, BOOTH_COUNT]],
    ["stuffies", "Different stuffies collected", [25, 50, STUFFIES.length]],
    ["prizes", "Counter prizes", [5, 20, COUNTER.length]],
    ["top10", "Leaderboards with you in the top 10", [1, 5, 10]],
    ["tickets", "Tickets earned", [500, 5000, 25000]]
];

/** Rank titles by milestone points (bronze 1, silver 2, gold 3), lowest first. */
export const RANKS = [
    ["Greenhorn", 0], ["Rube", 2], ["Regular", 5], ["Sharpshooter", 9], ["Midway Legend", 14], ["Carny Royalty", 19]
];

/**
 * A player's profile. `records` are their per-game records, `wallet` the server's
 * { earned, balance, spent, items }, `board` the shared leaderboard (or null), `me` their handle.
 */
export function profileOf(records, wallet, board = null, me = "") {
    const stuffies = stuffiesOf(records);
    const t = totals(records || {});
    let hard = 0, total = 0;
    const levelsAt = {};
    for (const [id, n] of Object.entries(stuffies)) {
        const s = STUFFIE_BY_ID[id];
        total += n;
        if (s.level === "hard") hard += n;
        (levelsAt[s.game] ||= new Set()).add(s.level);
    }
    const master = Object.values(levelsAt).filter(set => LEVELS.every(l => set.has(l))).length;
    const items = wallet?.items || {};
    const prizes = COUNTER.filter(p => items[p.id] > 0).length;
    const mine = (me || "").toLowerCase();
    const top10 = mine && board?.games ? Object.values(board.games)
        .filter(g => g?.top?.slice(0, 10).some(e => e.me || String(e.handle).toLowerCase() === mine)).length : 0;
    const values = {
        rounds: t.rounds, hard, master, stuffies: Object.keys(stuffies).length, prizes, top10,
        tickets: wallet?.earned ?? t.tickets
    };
    let points = 0;
    const milestones = MILESTONES.map(([id, label, at]) => {
        const value = values[id] || 0, reached = at.filter(v => value >= v).length;
        points += reached;
        return { id, label, value, tier: reached ? TIERS[reached - 1] : null, next: reached < 3 ? at[reached] : null };
    });
    let r = 0;
    while (r + 1 < RANKS.length && points >= RANKS[r + 1][1]) r++;
    const next = RANKS[r + 1] || null;
    return {
        values, milestones, points, maxPoints: MILESTONES.length * 3,
        rank: RANKS[r][0], nextRank: next?.[0] ?? null, toNext: next ? next[1] - points : 0,
        progress: next ? (points - RANKS[r][1]) / (next[1] - RANKS[r][1]) : 1,
        stuffies, stuffieTotal: total, rounds: t.rounds,
        balance: wallet?.balance ?? t.tickets, earned: wallet?.earned ?? t.tickets, spent: wallet?.spent ?? 0
    };
}
