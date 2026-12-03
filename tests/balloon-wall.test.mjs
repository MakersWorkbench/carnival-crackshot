import test from "node:test";
import assert from "node:assert/strict";
import { layout, dealWall, glancesOff, scorePop, prizeTickets, blackPerWall, ticketBalloonsPerWall } from "../balloon-wall.mjs";

test("a crammed wall of balloons fits the 7 x 3.12 m board, touching but not overlapping", () => {
    const wall = layout();
    assert.ok(wall.length >= 110, `only ${wall.length} balloons`);
    assert.deepEqual(layout(), wall, "the same seed gives the same wall");
    for (const size of [0, 1, 2]) assert.ok(wall.some(b => b.size === size));
    for (const b of wall) {
        assert.ok(Math.abs(b.x) + b.width / 2 <= 3.5, "inside the board sideways");
        assert.ok(b.y - b.width * .58 >= 1.09 && b.y + b.width * .58 <= 4.21, "inside the board vertically");
    }
    for (const [i, a] of wall.entries()) for (const b of wall.slice(i + 1)) {
        // Ellipse half-sizes as drawn: width/2 across, width*.58 tall.
        const dx = (a.x - b.x) / ((a.width + b.width) / 2), dy = (a.y - b.y) / ((a.width + b.width) * .58);
        assert.ok(Math.hypot(dx, dy) > 1, `balloons ${i} and ${wall.indexOf(b)} overlap`);
    }
    // Crammed: almost every balloon has a neighbour within a few centimetres.
    const near = wall.filter(a => wall.some(b => b !== a && Math.hypot((a.x - b.x) / ((a.width + b.width) / 2), (a.y - b.y) / ((a.width + b.width) * .58)) < 1.15));
    assert.ok(near.length >= wall.length * .95);
});

test("tough balloons are small, never black, and shrug off darts away from the middle", () => {
    const wall = layout(), sizes = wall.map(b => b.size);
    let seed = 11;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let n = 0; n < 20; n++) {
        const { black, tough } = dealWall(wall.length, random, 3, sizes);
        assert.ok(tough.size > 0);
        for (const i of tough) { assert.equal(sizes[i], 2); assert.ok(!black.has(i)); }
    }
    assert.equal(dealWall(wall.length, random, 3).tough.size, 0);
    assert.ok(!glancesOff(.3, 0), "a dart in the middle always pops it");
    assert.ok(glancesOff(.8, .2));
    assert.ok(!glancesOff(.8, .9), "an edge hit still pops sometimes");
});

test("a dealt wall has separate black, ticket and confetti balloons", () => {
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let n = 0; n < 50; n++) {
        const { black, tickets, bonus } = dealWall(126, random, 3);
        assert.equal(black.size, blackPerWall);
        assert.equal(tickets.size, ticketBalloonsPerWall);
        assert.equal(bonus.size, 3);
        const all = [...black, ...tickets.keys(), ...bonus];
        assert.equal(new Set(all).size, all.length);
        for (const count of tickets.values()) assert.ok(count >= 1 && count <= 3);
    }
    assert.equal(dealWall(126, random, 0).bonus.size, 0);
});

test("streaks, confetti bonus and black balloon penalty", () => {
    let s = scorePop(0, 0, 0);                          // large
    s = scorePop(s.score, s.streak, 1);                 // medium
    s = scorePop(s.score, s.streak, 2);                 // small, third in a row
    assert.equal(s.score, 100 + 150 + 250 + 100);
    s = scorePop(s.score, s.streak, 0, { bonus: true });
    assert.equal(s.points, 600);
    s = scorePop(s.score, s.streak, 2, { black: true });
    assert.equal(s.points, -200);
    assert.equal(s.streak, 0);
    assert.equal(scorePop(150, 2, 0, { black: true }).score, 0);
});

test("prize tiers", () => {
    assert.equal(prizeTickets(2799), 0);
    assert.equal(prizeTickets(2800), 4);
    assert.equal(prizeTickets(2999), 4);
    assert.equal(prizeTickets(3000), 10);
});

test("throw strength: green top is best, yellow is slow and low, red is wild", async () => {
    const { throwProfile, powerZone } = await import("../balloon-wall.mjs");
    const best = throwProfile(.78), weak = throwProfile(.35), wild = throwProfile(1);
    assert.equal(powerZone(.78), "green");
    assert.equal(powerZone(.35), "yellow");
    assert.equal(powerZone(.95), "red");
    assert.equal(best.errorScale, 1);
    assert.equal(best.dullPops, 0);
    assert.ok(weak.seconds > best.seconds && weak.drop > best.drop + .5);
    assert.ok(wild.errorScale > 3 && wild.dullPops > .8 && wild.seconds < best.seconds);
    assert.ok(throwProfile(.1).short && !throwProfile(.3).short);
});
