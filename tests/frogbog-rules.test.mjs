import test from "node:test";
import assert from "node:assert/strict";
import { KNOCK, SHOVE, bumps, capacity, pointsAt, pull, tips } from "../frogbog-rules.mjs";
import { ticketsFor } from "../stats.mjs";

const R = .31;   // a middling pad
const at = (x, z) => ({x, z});
const worst = () => .999, best = () => 0;   // the most and least forgiving margin

test("rings score 50 / 25 / 10 by share of the radius", () => {
    assert.equal(pointsAt(at(0, 0), R), 50);
    assert.equal(pointsAt(at(.3 * R, 0), R), 25);
    assert.equal(pointsAt(at(0, .7 * R), R), 10);
});

test("big pads float four frogs, small ones three", () => {
    assert.equal(capacity(.345), 4);
    assert.equal(capacity(.23), 3);
});

test("one frog never tips a pad, even on the rim", () => {
    assert.equal(tips([at(.95 * R, 0)], R, best), false);
});

test("two frogs balanced across a pad hold; two on one side tip it", () => {
    assert.equal(tips([at(.6 * R, 0), at(-.6 * R, 0)], R, best), false);
    assert.equal(tips([at(.6 * R, 0), at(.7 * R, .1 * R)], R, worst), true);
});

test("a stack in the middle holds until the pad's frog limit, then sinks", () => {
    const centre = [at(.02, 0), at(-.02, .01), at(0, -.02)];
    assert.equal(tips(centre, .345, best), false);
    assert.equal(tips([...centre, at(.01, .01), at(-.01, 0)], .345, worst), true);   // five on a four-frog pad
});

test("each extra frog leaves less room for an off-centre landing", () => {
    const lean = at(.45 * R, 0);
    assert.equal(tips([at(0, 0), lean], R, worst), false);
    assert.equal(tips([at(0, 0), at(0, 0), at(.1 * R, 0), lean], R, worst), true);
});

test("pull weights the newest frog for its landing thump", () => {
    const offs = [at(.1, 0), at(.1, 0)];
    assert.ok(pull(offs, R).len > pull(offs, R, false).len);
});

test("a frog landing on top of another knocks it off", () => {
    assert.deepEqual(bumps([at(.05, 0)], at(.05 + KNOCK * .5, 0), R), [{i:0, knock:true}]);
});

test("a frog landing close beside another shoves it outward, away from the newcomer", () => {
    const [b] = bumps([at(.05, 0)], at(.05 - (KNOCK + SHOVE) / 2, 0), R);
    assert.equal(b.i, 0);
    assert.ok(!b.knock && b.to.x > .05);
});

test("frogs well apart are left alone", () => {
    assert.deepEqual(bumps([at(.2, 0)], at(-.2, 0), R), []);
});

test("prize lines: 100 for the frog, 200 for the snake, 300 for the fly", () => {
    assert.equal(ticketsFor("frogbog", 95), 0);
    assert.equal(ticketsFor("frogbog", 100), 2);
    assert.equal(ticketsFor("frogbog", 195), 2);
    assert.equal(ticketsFor("frogbog", 200), 4);
    assert.equal(ticketsFor("frogbog", 300), 10);
});
