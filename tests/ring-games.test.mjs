import test from "node:test";
import assert from "node:assert/strict";
import { validateRound, ticketsFor, ringPrize } from "../stats.mjs";

test("Put A Ring On It pays tickets and plush by points", () => {
    assert.equal(ticketsFor("peg", 74, { hits: 9 }), 0);
    assert.equal(ticketsFor("peg", 75, { hits: 9 }), 2);
    assert.equal(ringPrize("peg", 150, 12).prize, "Rocky the Diamond Ring");
    assert.equal(ticketsFor("peg", 149, { hits: 12 }), 2);
    assert.equal(ticketsFor("peg", 150, { hits: 12 }), 4);
    assert.equal(ticketsFor("peg", 250, { hits: 15 }), 10);
    assert.equal(ringPrize("peg", 400, 20).prize, "Big Sparkle the Giant Diamond");
});

test("Bottle Wrangler pays by bottles ringed", () => {
    assert.equal(ticketsFor("bottle", 200, { hits: 2 }), 0);
    assert.equal(ticketsFor("bottle", 300, { hits: 3 }), 2);
    assert.equal(ticketsFor("bottle", 500, { hits: 5 }), 4);
    assert.equal(ringPrize("bottle", 800, 8).prize, "Jumbo Pop the Jumbo Soda");
    assert.equal(ticketsFor("bottle", 800, { hits: 8 }), 10);
});

test("bottle rounds must agree with the gilded 500-point rule", () => {
    assert.ok(validateRound("bottle", { score: 800, stats: { hits: 4, thrown: 9, gold: 1 } }), "3 plain + 1 gilded = 800");
    assert.equal(validateRound("bottle", { score: 700, stats: { hits: 4, thrown: 9, gold: 1 } }), null, "a gilded bottle is worth 500");
    assert.equal(validateRound("bottle", { score: 1000, stats: { hits: 2, thrown: 9, gold: 8 } }), null, "only seven bonus bottles exist");
    assert.equal(validateRound("bottle", { score: 300, stats: { hits: 3, thrown: 2 } }), null, "cannot ring more bottles than rings thrown");
    assert.ok(validateRound("peg", { score: 120, stats: { hits: 8, thrown: 20 } }));
    assert.equal(validateRound("peg", { score: 500, stats: { hits: 8, thrown: 20 } }), null, "a peg is worth at most 50");
});
