import test from "node:test";
import assert from "node:assert/strict";
import {
    SPEC, RULES, seeded, createBoard, prime, step, liveTokens, createMachine, insertTicket, dropToken,
    runMachine, returnRate, saveMachine, loadMachine, loadBoard, gateAt, spinWheel
} from "../coin-pusher-sim.mjs";

test("a primed board holds a full pile and is settled before anyone plays", () => {
    const b = createBoard();
    prime(b, { seed: 3 });
    const before = liveTokens(b).length;
    assert.ok(before > 200, `primed with ${before} tokens`);
    let lost = 0;
    for (let i = 0; i < 4 / SPEC.dt; i++) { step(b); lost += b.events.filter(e => e.kind !== "land").length; b.events.length = 0; }
    assert.ok(lost <= 3, `${lost} tokens fell off a board nobody touched`);
    for (const k of liveTokens(b)) {
        assert.ok(Math.abs(k.x) <= SPEC.W / 2, "inside the side walls");
        assert.ok(k.y >= -1e-9 && k.y < .08, "resting on the board");
    }
});

test("four tokens out the front pay a ticket, a gold coin pays eight, the side slots pay nothing", () => {
    const m = createMachine({ seed: 3, random: seeded(2) });
    const edge = (SPEC.W / 2 - SPEC.r) * 1000;
    // Five over the lip, one gold over the lip, two hard against the side walls over the slots.
    loadBoard(m.board, { tokens: [
        [-150, -5, 0, 0], [-90, -5, 0, 0], [-30, -5, 0, 0], [30, -5, 0, 0], [90, -5, 0, 0], [150, -5, 0, 1],
        [edge, 30, 0, 0], [-edge, 30, 0, 0]
    ] });
    const out = runMachine(m, .1);
    assert.equal(out.tray, 6);
    assert.equal(out.slot, 2);
    assert.equal(out.gold, 1);
    assert.equal(m.ticketsOut, 1 + RULES.goldPays, "one for four plain tokens, eight for the gold");
    assert.equal(RULES.goldPays, 8);
    assert.equal(m.pips, 1, "the fifth plain token waits toward the next ticket");
    assert.ok(SPEC.slot > SPEC.r, "a slot is wider than a token's radius, or nothing could fall in");
});

test("Walls Up covers the side slots", () => {
    const m = createMachine({ seed: 3, random: seeded(2) });
    const edge = (SPEC.W / 2 - SPEC.r) * 1000;
    loadBoard(m.board, { tokens: [[edge, 30, 0, 0], [-edge, 30, 0, 0]] });
    m.board.wallsUp = 3;
    assert.equal(runMachine(m, .1).slot, 0);
});

test("a ticket buys four tokens, and a drop with none in hand does nothing", () => {
    const m = createMachine({ seed: 3, random: seeded(4) });
    assert.equal(dropToken(m, 0), null);
    insertTicket(m);
    assert.equal(m.tokens, 4);
    for (let i = 0; i < 4; i++) assert.ok(dropToken(m, .1));
    assert.equal(dropToken(m, .1), null);
    assert.equal(m.played, 4);
});

test("a token through the gate goes into the bonus pocket and spins the wheel", () => {
    const rules = { ...RULES, scatter: 0 };
    const m = createMachine({ seed: 3, rules, random: seeded(9) });
    const tokensBefore = m.board.tokens.length;
    insertTicket(m);
    const res = dropToken(m, gateAt(rules, m.board.time));
    assert.equal(res.gate, true);
    assert.ok(res.spin && rules.wheel.includes(res.spin.value));
    assert.equal(m.board.tokens.length, tokensBefore, "the gated token never reached the board");
    const miss = dropToken(m, gateAt(rules, m.board.time) + .1);
    assert.equal(miss.gate, false);
    assert.equal(m.board.tokens.length, tokensBefore + 1);
});

test("the house keeps its edge: aimless play gets back roughly 75-97% of tickets, before jackpots", () => {
    const rnd = seeded(5), m = createMachine({ seed: 3, random: rnd });
    for (let t = 0; t < 150; t++) {
        insertTicket(m);
        while (m.tokens > 0) { dropToken(m, (rnd() - .5) * SPEC.W * .9); runMachine(m, 1); }
    }
    for (let i = 0; i < 15; i++) runMachine(m, 1);
    const jack = m.log.filter(e => e.why === "jackpot").reduce((a, e) => a + e.n, 0);
    const back = (m.ticketsOut - jack) / m.ticketsIn;
    assert.ok(back > .75 && back < .97, `returned ${back.toFixed(3)} of tickets in`);
    assert.ok(returnRate(m) > 0);
});

test("the machine saves and restores between visits", () => {
    const m = createMachine({ seed: 3, random: seeded(6) });
    insertTicket(m); dropToken(m, 0); runMachine(m, 2);
    const saved = JSON.parse(JSON.stringify(saveMachine(m)));
    const n = createMachine({ seed: 11, random: seeded(7) });
    assert.equal(loadMachine(n, saved), true);
    assert.equal(n.tokens, m.tokens);
    assert.equal(n.ticketsIn, 1);
    assert.equal(liveTokens(n.board).length, liveTokens(m.board).length);
    assert.equal(loadMachine(n, { v: 2 }), false);
    assert.equal(loadMachine(n, { v: 1, board: { tokens: "x" } }), false);
});

test("a star token pushed off the front spins the wheel; down a side slot it is lost", () => {
    const m = createMachine({ seed: 3, random: seeded(12) });
    const edge = (SPEC.W / 2 - SPEC.r) * 1000;
    loadBoard(m.board, { tokens: [[0, -5, 0, 2], [edge, 30, 0, 2]] });
    const out = runMachine(m, .1);
    assert.equal(out.stars, 1);
    assert.equal(out.spins.length, 1);
    assert.equal(out.spins[0].why, "star");
    assert.equal(out.slot, 1);
    assert.equal(m.spins, 1);
});

test("star tokens and gold coins join the bonus drops on schedule, and the wheel's GOLD drops a coin", () => {
    const m = createMachine({ seed: 3, random: seeded(13) });
    m.tokens = RULES.goldEvery;
    for (let i = 0; i < RULES.goldEvery; i++) dropToken(m, .2);
    assert.ok(m.queue.filter(q => q.gold).length >= 1, "a gold coin queued");
    assert.ok(m.queue.filter(q => q.star).length >= Math.floor(RULES.goldEvery / RULES.starEvery), "star tokens queued");
    const g = createMachine({ seed: 3, rules: { ...RULES, wheelWeights: RULES.wheel.map(v => v === "GOLD" ? 1 : 0) }, random: seeded(1) });
    assert.equal(spinWheel(g).value, "GOLD");
    assert.deepEqual(g.queue, [{ gold: true }]);
});

test("star tokens and the bonus queue survive a save", () => {
    const m = createMachine({ seed: 3, random: seeded(6) });
    loadBoard(m.board, { tokens: [[0, 100, 0, 2], [40, 100, 0, 1]] });
    m.queue.push({ star: true }, { gold: true }, {});
    const n = createMachine({ seed: 3, random: seeded(6) });
    assert.equal(loadMachine(n, JSON.parse(JSON.stringify(saveMachine(m)))), true);
    assert.deepEqual(n.board.tokens.map(k => [k.gold, k.star]), [[false, true], [true, false]]);
    assert.deepEqual(n.queue, [{ star: true }, { gold: true }, {}]);
});
