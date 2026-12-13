import test from "node:test";
import assert from "node:assert/strict";
import { createToss, bowlAt, bowlKey, baseY, BOWLS, LAYOUT as L, aimPoint, fishPlatformHeight, innerRadius, outerRadius } from "../fish-toss.mjs";
import { ticketsFor, validateRound } from "../stats.mjs";

// Seeded so every run plays the same throws.
const seeded = (s = 7) => () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
const HAND = { x: .1, y: 2.25, z: 4.48 };       // standing on the landing, ball in hand
const run = (toss, seconds = 6) => { for (let k = 0; k < seconds * 120 && toss.flying(); k++) toss.step(1 / 120); };
const rimOf = (i, j) => { const b = bowlAt(bowlKey(i, j)); return { x: b.x, y: b.y + L.rimHeight, z: b.z }; };

test("the field is 13 by 13 bowls on one level platform", () => {
    assert.equal(BOWLS, 169);
    assert.equal(baseY(-6), baseY(6), "every row sits at the same height");
    assert.deepEqual([bowlAt(bowlKey(-6, -6)).i, bowlAt(bowlKey(-6, -6)).j], [-6, -6]);
    assert.ok(innerRadius(L.rimHeight) < outerRadius(L.rimHeight), "the glass has thickness");
    assert.ok(L.rimRadius - L.rimTube > L.ballRadius, "a ball fits through the mouth");
});

test("a perfect lob at mid power lands in the bowl it was aimed at, all over the field", () => {
    for (const [i, j] of [[0, 0], [-6, -6], [6, -6], [-6, 6], [6, 6], [3, -2], [0, -6], [0, 6]]) {
        const toss = createToss({ rng: seeded() });
        const b = toss.throwBall(HAND, rimOf(i, j), .5, { wobble: false });
        run(toss);
        assert.equal(b.state, "caught", `bowl ${i},${j}`);
        assert.equal(b.bowl, bowlKey(i, j), `bowl ${i},${j}`);
        assert.equal(toss.score, 100);
    }
});

test("power off the middle of the meter misses the aimed bowl", () => {
    for (const power of [.15, .95]) {
        const toss = createToss({ rng: seeded() });
        const b = toss.throwBall(HAND, rimOf(0, 0), power, { wobble: false });
        run(toss);
        assert.notEqual(b.bowl, bowlKey(0, 0), "power " + power);
    }
});

test("a bowl that already holds a ball scores nothing more", () => {
    const events = [];
    const toss = createToss({ rng: seeded(), onEvent: (type, info) => { if (type === "plop") events.push(info.scored); } });
    toss.throwBall(HAND, rimOf(2, 1), .5, { wobble: false }); run(toss);
    toss.throwBall(HAND, rimOf(2, 1), .5, { wobble: false }); run(toss);
    assert.equal(toss.score, 100);
    assert.equal(events[0], true);
    assert.ok(!events.slice(1).includes(true), "second ball does not score");
});

test("every ball comes to rest, floats or leaves the booth: none flies forever", () => {
    const rng = seeded(11), toss = createToss({ rng });
    for (let k = 0; k < 40; k++) {
        const b = bowlAt(Math.floor(rng() * BOWLS));
        toss.throwBall(HAND, { x: b.x, y: b.y + L.rimHeight, z: b.z }, rng() < .5 ? .3 + rng() * .4 : rng());
        run(toss, 15);
    }
    assert.equal(toss.flying(), 0);
    for (const b of toss.balls) assert.ok(["caught", "rested", "gone"].includes(b.state));
    for (const b of toss.balls.filter(b => b.state !== "gone")) {
        assert.ok(Math.abs(b.x) < L.walls.x && b.z > L.walls.back && b.y > 0, "stays inside the booth");
    }
});

test("1,000 points is very hard: a steady hand sinks well under half its throws", () => {
    const rng = seeded(3), g = () => { let s = 0; for (let k = 0; k < 4; k++) s += rng(); return (s - 2) * 1.732; };
    let caught = 0, thrown = 0;
    for (let round = 0; round < 3; round++) {
        const toss = createToss({ rng });
        for (let k = 0; k < 45; k++) {
            const b = bowlAt(Math.floor(rng() * BOWLS));
            toss.throwBall(HAND, { x: b.x + .012 * g(), y: b.y + L.rimHeight, z: b.z + .012 * g() }, .5 + .05 * g());
            run(toss); thrown++;
        }
        caught += toss.balls.filter(b => b.state === "caught").length;
    }
    const rate = caught / thrown;
    assert.ok(rate > .08 && rate < .35, "catch rate " + rate.toFixed(3));
});

test("the sight line finds the rim it points at", () => {
    const rim = rimOf(1, 2), d = { x: rim.x - HAND.x, y: rim.y - HAND.y, z: rim.z - HAND.z };
    const p = aimPoint(HAND, d);
    assert.ok(Math.hypot(p.x - rim.x, p.z - rim.z) < .05);
});

test("the stairs lift the player like Bottle Wrangler's", () => {
    const p = L.platform, top = p.steps * p.rise;
    assert.equal(fishPlatformHeight(-17.65, 21.5 - p.front - .3), top, "on the landing");
    assert.equal(fishPlatformHeight(-17.65, 10), 0, "out in the aisle");
    assert.equal(fishPlatformHeight(-30, 21.5 - p.front - .3), 0, "not beside the booth");
    const mid = fishPlatformHeight(-17.65, 21.5 - p.front - p.landingDepth - .6);
    assert.ok(mid > 0 && mid < top, "partway up the stairs");
});

test("Something's Fishy pays 2 tickets at 600, 4 at 800 and 10 at 1,000", () => {
    assert.equal(ticketsFor("fish", 500), 0);
    assert.equal(ticketsFor("fish", 700), 2);
    assert.equal(ticketsFor("fish", 800), 4);
    assert.equal(ticketsFor("fish", 900), 4);
    assert.equal(ticketsFor("fish", 1000), 10);
    assert.ok(validateRound("fish", { score: 300, stats: { hits: 3, thrown: 20 } }));
    assert.equal(validateRound("fish", { score: 300, stats: { hits: 3, thrown: 2 } }), null, "cannot sink more balls than thrown");
    assert.equal(validateRound("fish", { score: 350, stats: { hits: 3, thrown: 20 } }), null, "every bowl is worth 100");
});
