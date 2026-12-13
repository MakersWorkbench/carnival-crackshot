import test from "node:test";
import assert from "node:assert/strict";
import { applyRound, validateRound, ticketsFor, checkHandle, cleanHandle, metricValue, GAMES, rankGame, emptyRecord, critterScore, CRITTER_BULL_BONUS } from "../stats.mjs";

test("rounds fold into bests, sums, averages and a sorted top list", () => {
    let rec = null, out;
    out = applyRound(rec, "mallard", { score: 300, tickets: 3, stats: { ducks: 5, accuracy: 50, large: 5, streak: 2 } }, 1000);
    rec = out.record;
    assert.equal(out.flags.newHigh, true);
    assert.deepEqual(out.flags.records, [], "nothing to beat on the very first round");
    out = applyRound(rec, "mallard", { score: 200, tickets: 2, stats: { ducks: 9, accuracy: 30, large: 1, streak: 1 } }, 2000);
    rec = out.record;
    assert.equal(out.flags.newHigh, false);
    assert.equal(out.flags.rank, 1);
    assert.ok(out.flags.records.includes("ducks"));
    const get = id => metricValue(GAMES.mallard.metrics.find(x => x.id === id), rec);
    assert.equal(get("ducks"), 9);
    assert.equal(get("ducksAll"), 14);
    assert.equal(get("accAvg"), 40);
    assert.equal(get("large"), 5);
    assert.equal(rec.tickets, 5);
    assert.equal(rec.points, 500);
    assert.deepEqual(rec.top.map(e => e.s), [300, 200]);
});

test("min metrics ignore rounds where the stat does not apply", () => {
    let rec = applyRound(null, "paper", { score: 400, tickets: 0, stats: { percent: 60, bbsClear: null } }).record;
    assert.equal(metricValue(GAMES.paper.metrics.find(x => x.id === "bbs"), rec), null);
    const out = applyRound(rec, "paper", { score: 1000, tickets: 15, stats: { percent: 100, bbsClear: 14, secondsClear: 20.5, cleared: 1 } });
    assert.equal(metricValue(GAMES.paper.metrics.find(x => x.id === "bbs"), out.record), 14);
    assert.ok(out.flags.records.includes("bbs"), "a first clear is a record");
    assert.equal(rec.rounds, 1, "input is not mutated");
});

test("the top list keeps ten", () => {
    let rec = emptyRecord();
    for (let i = 1; i <= 14; i++) rec = applyRound(rec, "darts", { score: i * 100, tickets: 0, stats: {} }, i * 1000).record;
    assert.equal(rec.top.length, 10);
    assert.equal(rec.top[0].s, 1400);
});

test("rounds that could not be real are refused", () => {
    const ok = { ducks: 6, large: 2, medium: 1, small: 1, tiny: 2, accuracy: 60, junk: 99 };
    assert.ok(validateRound("mallard", { score: 500, stats: ok }));
    assert.equal(validateRound("mallard", { score: 500, stats: ok }).stats.junk, undefined);
    assert.equal(validateRound("mallard", { score: 99999, tickets: 0, stats: {} }), null);
    assert.equal(validateRound("mallard", { score: 5, tickets: 0, stats: { ducks: 80 } }), null);
    assert.equal(validateRound("mallard", { score: 5.5, tickets: 0, stats: {} }), null);
    assert.equal(validateRound("nope", { score: 5, tickets: 0 }), null);
    assert.equal(validateRound("derby", { score: 5, stats: {} }), null, "stats must agree with the score");
    assert.equal(validateRound("derby", { score: 1500, stats: { won: 1, progress: 100 } }).tickets, 10);
    assert.equal(validateRound("mallard", { score: 5, stats: { ducks: 6, large: 6, medium: 0, small: 0, tiny: 0, accuracy: 50 } }), null, "6 ducks cannot score 5");
});

test("handles", () => {
    assert.equal(checkHandle("Duck_Hunter7"), null);
    assert.ok(checkHandle("ab"));
    assert.equal(checkHandle("Maker's Workbench"), null);
    assert.equal(checkHandle("Twenty chars exactly"), null);
    assert.ok(checkHandle("Twenty-one chars long"));
    assert.ok(checkHandle(" leading"));
    assert.ok(checkHandle("trailing "));
    assert.ok(checkHandle("two  spaces"));
    assert.ok(checkHandle("<script>"));
    assert.equal(cleanHandle("  Maker’s   Workbench "), "Maker's Workbench");
    assert.ok(checkHandle("f_u_c_k"));
    assert.ok(checkHandle("sh1t123"));
});

test("ranking orders best first and min metrics lowest first", () => {
    const a = applyRound(null, "paper", { score: 900, tickets: 10, stats: { percent: 99, bbsClear: 20, secondsClear: 30 } }).record;
    const b = applyRound(null, "paper", { score: 950, tickets: 10, stats: { percent: 99, bbsClear: 12, secondsClear: 40 } }).record;
    const r = rankGame("paper", [{ handle: "A", record: a }, { handle: "B", record: b }]);
    assert.deepEqual(r.top.map(e => e.handle), ["B", "A"]);
    assert.deepEqual(r.metrics.bbs.map(e => e.handle), ["B", "A"]);
    assert.deepEqual(r.metrics.fast.map(e => e.handle), ["A", "B"]);
});

test("every game pays at Easy, Medium and Hard levels", () => {
    assert.deepEqual([1300, 900, 600, 100].map(n => ticketsFor("mallard", n)), [10, 4, 2, 0]);
    assert.deepEqual([100, 90, 80, 50].map(percent => ticketsFor("paper", 0, { percent, bbsLeft: 0 })), [10, 4, 2, 0]);
    assert.equal(ticketsFor("paper", 0, { percent: 99, bbsLeft: 10 }), 10, "the old BB bonus is gone");
    assert.deepEqual([3000, 2800, 2400, 2000].map(n => ticketsFor("darts", n, { found: 0 })), [10, 4, 2, 0]);
    assert.equal(ticketsFor("darts", 3000, { found: 2 }), 12);
    assert.deepEqual([{ won: 1, progress: 100 }, { won: 0, progress: 90 }, { won: 0, progress: 60 }, { won: 0, progress: 40 }].map(st => ticketsFor("derby", 0, st)), [10, 4, 2, 0]);
    assert.deepEqual([1600, 900, 600, 300].map(score => ticketsFor("milk", score, {})), [10, 4, 2, 0]);
});

test("critter rounds add the bullseye bonus and reject a padded score", () => {
    const st = { hits: 6, shots: 20, easy: 2, standard: 2, quick: 2, bulls: 3, accuracy: 30 };
    const score = 2 * 50 + 2 * 100 + 2 * 150 + 3 * CRITTER_BULL_BONUS;
    assert.equal(critterScore(2, 2, 2, 3), score);
    assert.ok(validateRound("critter", { score, stats: st }));
    assert.equal(validateRound("critter", { score: score + 50, stats: st }), null, "score must match the tallies");
    assert.equal(validateRound("critter", { score: 600 + 7 * CRITTER_BULL_BONUS, stats: { ...st, bulls: 7 } }), null, "more bullseyes than hits");
    assert.equal(validateRound("critter", { score: 600, stats: { ...st, bulls: undefined } }), null, "bullseye count is required");
    assert.equal(ticketsFor("critter", 1500), 10);
});

test("critter little squirrels pay 200 and older rounds without them still validate", () => {
    const st = { hits: 4, shots: 9, easy: 1, standard: 1, quick: 0, small: 2, bulls: 1, accuracy: 44 };
    const score = 50 + 100 + 2 * 200 + CRITTER_BULL_BONUS;
    assert.equal(critterScore(1, 1, 0, 1, 2), score);
    assert.ok(validateRound("critter", { score, stats: st }));
    assert.equal(validateRound("critter", { score: score - 100, stats: st }), null, "squirrels count 200, not 150");
    assert.equal(validateRound("critter", { score, stats: { ...st, small: 3 } }), null, "hits must include the squirrels");
});
