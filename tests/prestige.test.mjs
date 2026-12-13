import test from "node:test";
import assert from "node:assert/strict";
import { profileOf, RANKS, MILESTONES } from "../prestige.mjs";
import { BOOTHS, STUFFIES } from "../prizes.mjs";

const rec = (rounds, st) => ({ rounds, tickets: 0, points: 0, top: [], m: {}, st });

test("a new player is a Greenhorn with nothing reached", () => {
    const p = profileOf({}, null);
    assert.equal(p.rank, "Greenhorn");
    assert.equal(p.points, 0);
    assert.equal(p.nextRank, "Rube");
    assert.ok(p.milestones.every(m => m.tier === null));
});

test("milestones and rank come from checked rounds, stuffies and the wallet", () => {
    // Every level at five booths, hard twice each: Booth master bronze, 10 hard, 15 different stuffies.
    const records = {};
    for (const game of Object.keys(BOOTHS).slice(0, 5)) {
        const [e, m, h] = BOOTHS[game].stuffies.map(s => s[0]);
        records[game] = rec(25, { [e]: 1, [m]: 1, [h]: 2 });
    }
    const wallet = { earned: 600, balance: 100, spent: 500, items: { candy_apple: 1, wax_lips: 1, kazoo: 1, mood_ring: 1, pet_rock: 1 } };
    const board = { games: { mallard: { top: [{ handle: "Dot", score: 9 }] }, milk: { top: [{ handle: "Other", score: 9 }] } } };
    const p = profileOf(records, wallet, board, "dot");
    const tier = id => p.milestones.find(m => m.id === id).tier;
    assert.equal(p.values.rounds, 125);
    assert.equal(p.values.hard, 10);
    assert.equal(p.values.master, 5);
    assert.equal(p.values.stuffies, 15);
    assert.equal(p.values.prizes, 5);
    assert.equal(p.values.top10, 1);
    assert.equal(tier("rounds"), "silver");
    assert.equal(tier("hard"), "bronze");
    assert.equal(tier("master"), "bronze");
    assert.equal(tier("stuffies"), null);
    assert.equal(tier("prizes"), "bronze");
    assert.equal(tier("top10"), "bronze");
    assert.equal(tier("tickets"), "bronze");
    assert.equal(p.points, 7);
    assert.equal(p.rank, "Regular");
});

test("ranks climb in order and the top needs most gold", () => {
    for (let i = 1; i < RANKS.length; i++) assert.ok(RANKS[i][1] > RANKS[i - 1][1]);
    assert.ok(RANKS.at(-1)[1] <= MILESTONES.length * 3);
    assert.equal(MILESTONES.find(m => m[0] === "stuffies")[2][2], STUFFIES.length);
});
