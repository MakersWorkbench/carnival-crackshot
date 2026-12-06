import test from "node:test";
import assert from "node:assert/strict";
import { upTime, CRITTER_UP, CRITTER_UP_JITTER } from "../critter-timing.mjs";

test("critter up-times vary but never outlast the old fixed range", () => {
    for (const value of [50, 100, 150]) {
        const max = CRITTER_UP[value] + CRITTER_UP_JITTER;
        const times = Array.from({ length: 4000 }, () => upTime(value));
        assert.ok(Math.max(...times) <= max, "never longer than before");
        assert.ok(Math.min(...times) >= .45 * CRITTER_UP[value] - 1e-9, "never a blink");
        const quick = times.filter(t => t < CRITTER_UP[value]).length / times.length;
        assert.ok(quick > .25 && quick < .55, "a good share duck away early: " + quick);
    }
    // Worst case of the random source: every draw at its top still stays inside the old range.
    assert.equal(upTime(50, () => .999999) <= CRITTER_UP[50] + CRITTER_UP_JITTER, true);
});
