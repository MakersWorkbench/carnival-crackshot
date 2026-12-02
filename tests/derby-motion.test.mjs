import test from "node:test";
import assert from "node:assert/strict";
import { createWander, createRival, hitRadius, raceSpeed, separate, plateGap } from "../derby-motion.mjs";

function seeded(seed) {
    return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}

test("targets stay inside their lane and change direction", () => {
    const w = createWander(seeded(7));
    let turns = 0, lastSign = 0;
    for (let t = 0; t < 30; t += 1 / 60) {
        const before = w.x;
        w.step(1 / 60, t);
        assert.ok(Math.abs(w.x) <= .70 + 1e-9 && w.y <= .56 + 1e-9 && w.y >= -.09 - 1e-9);
        const sign = Math.sign(w.x - before);
        if (sign && lastSign && sign !== lastSign) turns++;
        if (sign) lastSign = sign;
    }
    assert.ok(turns >= 12, "expected frequent direction changes, saw " + turns);
});

test("the race is not a walkover: sharp rivals usually beat slow ones", () => {
    function race(random) {
        const skills = [.35, .95];
        const targets = skills.map(() => createWander(random));
        const rivals = skills.map(s => createRival(s, random));
        const distance = [0, 0];
        for (let t = 0; t < 120; t += 1 / 60) {
            for (let i = 0; i < 2; i++) {
                targets[i].step(1 / 60, t);
                const [x, y] = rivals[i].aim(1 / 60, t, targets[i].x, targets[i].y);
                if (Math.hypot(x - targets[i].x, y - targets[i].y) <= hitRadius) distance[i] += raceSpeed / 60;
                if (distance[i] >= 1) return { winner: i, time: t };
            }
        }
        return { winner: -1, time: 120 };
    }
    const random = seeded(42);
    let sharp = 0, total = 0;
    for (let n = 0; n < 60; n++) { const r = race(random); if (r.winner === 1) sharp++; total += r.time; }
    assert.ok(sharp >= 45, "sharp rival won " + sharp + " of 60");
    // Even the best rival is off target part of the time: the fastest possible race is 22 s.
    assert.ok(total / 60 > 24, "average race " + (total / 60).toFixed(1) + " s");
});

test("neighbouring targets roam a plate width but never touch", () => {
    const random = seeded(11);
    const lanes = Array.from({ length: 6 }, () => createWander(random));
    let reach = 0, closest = Infinity;
    for (let t = 0; t < 60; t += 1 / 60) {
        lanes.forEach(w => w.step(1 / 60, t, random() < .5));
        separate(lanes, 1.46);
        lanes.forEach(w => { reach = Math.max(reach, Math.abs(w.x)); });
        for (let i = 0; i < 5; i++) closest = Math.min(closest, Math.hypot(1.46 + lanes[i + 1].x - lanes[i].x, lanes[i + 1].y - lanes[i].y));
    }
    assert.ok(reach > .6, "targets should swing wide, reached " + reach.toFixed(2));
    assert.ok(closest >= plateGap - 1e-6, "plates came within " + closest.toFixed(3));
});

test("targets travel at least half a plate width between random turns", () => {
    const w = createWander(seeded(3));
    let run = 0, lastVx = null, lastVy = null, shortest = Infinity, px = 0, py = 0, wasEdge = true;
    for (let t = 0; t < 40; t += 1 / 120) {
        w.step(1 / 120, t, true);
        const vx = w.x - px, vy = w.y - py; px = w.x; py = w.y;
        const edge = Math.abs(w.x) >= .7 - 1e-9 || w.y >= .56 - 1e-9 || w.y <= -.09 + 1e-9;
        if (lastVx !== null && !edge && !wasEdge && Math.hypot(vx, vy) > 0 && Math.abs(vx * lastVy - vy * lastVx) > 1e-7 && run > 0) {
            shortest = Math.min(shortest, run); run = 0;
        }
        // A bounce off the range limit is not a random turn, but its travel still counts.
        run += Math.hypot(vx, vy); lastVx = vx; lastVy = vy; wasEdge = edge;
    }
    assert.ok(shortest >= .34, "a random turn came after only " + shortest.toFixed(3) + " m");
});
