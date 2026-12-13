import test from "node:test";
import assert from "node:assert/strict";
import { lockerRecordRows } from "../scorecard.js";
import { applyRound, shownGames, ticketsFor } from "../stats.mjs";

const play = (records, game, score, stats) => {
    records[game] = applyRound(records[game], game, { score, stats, tickets: ticketsFor(game, score, stats) }).record;
};

test("the Locker's Records tab lists every booth, with bests for the ones played", () => {
    const records = {};
    play(records, "duckpin", 600, { bowling: 60, thrown: 14 });
    play(records, "duckpin", 1500, { bowling: 150, thrown: 14 });
    const board = { games: { duckpin: { top: [{ handle: "Someone", score: 2000 }, { handle: "Me", score: 1500 }] } } };
    const rows = lockerRecordRows(records, board, "me");
    assert.equal(rows.filter(r => r.type === "head").length, shownGames().length + 1, "Every booth, then each booth");
    assert.equal(rows.find(r => r.label === "Booths played").value, "1 of " + shownGames().length);
    assert.equal(rows.find(r => r.label === "Points scored").value, "2,100");
    const at = rows.findIndex(r => r.type === "head" && r.text === "What The Duck?");
    const duck = rows.slice(at + 1, rows.findIndex((r, i) => i > at && r.type === "head"));
    assert.deepEqual(duck.find(r => r.label === "High score").value, "1,500 pts");
    assert.equal(duck.find(r => r.label === "High score").tag, "#2 ON THE BOARD");
    assert.equal(duck.find(r => r.label === "Best prize level").value, "Hard");
    assert.equal(duck.find(r => r.label === "Rounds played").value, "2");
    assert.equal(duck.find(r => r.label === "Balls, all time").value, "28", "throws add up over rounds");
    assert.ok(!duck.some(r => r.label === "Bowling score, all time"), "a per-round best is not added up");
    assert.match(duck.find(r => r.label === "Prize wins").note, /Hard 1/);
    assert.ok(rows.some(r => r.label === "Not played yet" && r.faint));
});

test("the Records tab works offline, with no board", () => {
    assert.equal(lockerRecordRows({}, null).find(r => r.label === "Booths played").value, "0 of " + shownGames().length);
});

test("making the top 10 from off it counts each time; records from before start where they stand", async () => {
    const { noteBoardMove, boardPlace, BOARD_SIZE } = await import("../stats.mjs");
    const others = Array.from({ length: BOARD_SIZE }, (_, i) => ({ s: 100 + i, t: 1 }));
    assert.equal(boardPlace({ s: 50, t: 2 }, others), BOARD_SIZE, "below ten others: off the board");
    assert.equal(boardPlace({ s: 105, t: 0 }, others), 4, "an equal score set earlier ranks ahead");
    const record = {};
    assert.deepEqual(noteBoardMove(record, BOARD_SIZE, 3), { madeBoard: true, tookTop: false, on: 1, one: 0 });
    assert.deepEqual(noteBoardMove(record, BOARD_SIZE, 9), { madeBoard: true, tookTop: false, on: 2, one: 0 }, "bumped off, then back on");
    assert.deepEqual(noteBoardMove({}, 0, 0), { madeBoard: false, tookTop: false, on: 1, one: 1 }, "an old record already at #1");
});

test("all-time totals add up only the stats that make sense to add", async () => {
    const { sumStats } = await import("../stats.mjs");
    const records = {};
    play(records, "beaver", 400, { hits: 20, thrown: 30 });
    play(records, "beaver", 500, { hits: 25, thrown: 31 });
    assert.deepEqual(records.beaver.sum, { hits: 45, thrown: 61 });
    assert.deepEqual(sumStats("critter").map(e => e[1]), ["easy", "standard", "quick", "small", "bulls", "shots", "hits"], "accuracy is left out");
    assert.deepEqual(sumStats("luckyducks"), []);
    const old = applyRound({ rounds: 3, tickets: 0, points: 90, top: [], m: {} }, "beaver", { score: 100, stats: { hits: 5, thrown: 9 }, tickets: 0 }).record;
    assert.equal(old.sum, undefined, "a record from before totals waits for the server's history instead of starting short");
});
