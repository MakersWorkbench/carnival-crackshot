import test from "node:test";
import assert from "node:assert/strict";
import { GalleryRound } from "../gallery-round.mjs";

test("knockdown, combo reset and target recovery", () => {
    const r = new GalleryRound();
    assert.equal(r.fire(0), false);
    r.start();
    r.fire(0);
    r.fire(3);
    assert.equal(r.score, 90);
    r.fire(3);
    assert.equal(r.hits, 2);
    assert.equal(r.streak, 0);
    r.tick(r.down.get(3).remaining);
    r.fire(3);
    assert.equal(r.score, 130);
});

test("partial reload conserves the fixed supply and blocks firing", () => {
    const r = new GalleryRound();
    r.start();
    r.fire();
    assert.equal(r.reload(), true);
    assert.equal(r.reload(), false);
    assert.equal(r.fire(), false);
    r.tick(1.2);
    assert.deepEqual([r.loaded, r.reserve], [6, 17]);
    while (r.phase === "playing") {
        if (!r.fire()) { assert.ok(r.reload()); r.tick(2); }
    }
    assert.equal(r.shots, 24);
    assert.equal(r.reason, "ammo");
});

test("timeout during reload freezes results and replay clears the round", () => {
    const r = new GalleryRound();
    r.start();
    r.fire(2);
    r.reload();
    r.tick(45);
    assert.equal(r.reason, "time");
    assert.equal(r.fire(1), false);
    assert.equal(r.reload(), false);
    r.start();
    assert.deepEqual([r.score, r.shots, r.down.size, r.loaded, r.remaining], [0, 0, 0, 6, 45]);
});

test("two tin ducks on one rail fall and recover independently", () => {
    const round = new GalleryRound();
    round.start();
    round.fire(2, 2);
    round.fire(2, 6);
    assert.equal(round.hits, 2);
    assert.equal(round.score, 90);
    round.fire(2, 2);
    assert.equal(round.hits, 2);
    round.tick(round.down.get(6).remaining);
    round.fire(2, 6);
    assert.equal(round.hits, 3);
});


test("random recovery is sampled per hit and leaving clears an active reload", () => {
    const values = [0, .99];
    const round = new GalleryRound(undefined, () => values.shift());
    round.start();
    round.fire(3, 3);
    round.fire(3, 7);
    assert.equal(round.down.get(3).duration, 5.5);
    assert.ok(round.down.get(7).duration > 8.9);
    round.tick(5.6);
    assert.equal(round.down.has(3), false);
    assert.equal(round.down.has(7), true);
    round.reload();
    round.leave();
    assert.equal(round.phase, "ready");
    assert.equal(round.down.size, 0);
    assert.equal(round.reloadLeft, 0);
    assert.equal(round.fire(3), false);
    round.start();
    assert.deepEqual([round.loaded, round.score, round.remaining], [6, 0, 45]);
});
