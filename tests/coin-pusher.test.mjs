import test from "node:test";
import assert from "node:assert/strict";
import {
    SPEC, RULES, seeded, createBoard, prime, step, drop, liveTokens, createMachine, insertTicket, dropToken,
    runMachine, returnRate, saveMachine, loadMachine, loadBoard, gateAt, spinWheel, stackTops, refillStacks, blockersUp
} from "../coin-pusher-sim.mjs";

test("random blockers run for ten seconds and wheel blockers cover fifteen drops", () => {
    const m = createMachine({random: () => .5});
    m.board.tokens.length = 0; m.wallWindow = m.board.time; m.wallNext = m.board.time;
    runMachine(m, .1);
    assert.ok(blockersUp(m.board));
    for (let i = 0; i < 41; i++) runMachine(m, .25);
    assert.equal(blockersUp(m.board), false);
    m.board.wallsUp = RULES.wallsDrops;
    for (let i = 0; i < 15; i++) { m.tokens++; dropToken(m, .2); assert.ok(blockersUp(m.board)); }
    assert.equal(m.board.wallsUp, 0);
    for (let i = 0; i < 5; i++) runMachine(m, .25);
    assert.equal(blockersUp(m.board), false);
});

test("slightly misaligned stacked tokens remain supported", () => {
    const b = createBoard(), base = drop(b, 0), top = drop(b, .006);
    Object.assign(base, {d: .1, y: 0, vx: 0, vd: 0, vy: 0});
    Object.assign(top, {d: .1, y: SPEC.t, vx: 0, vd: 0, vy: 0});
    for (let i = 0; i < 30; i++) step(b);
    assert.ok(Math.abs(top.x - base.x - .006) < .001);
    assert.equal(top.y, SPEC.t);
});

test("fed coins start directly below the chute", () => {
    const m = createMachine({primed: {v: 3, tokens: []}, random: seeded(2)});
    m.board.tokens.length = 0;
    insertTicket(m);
    const x = .12, result = dropToken(m, x);
    assert.equal(result.x, x);
    if (!result.gate) {
        const coin = m.board.tokens.at(-1);
        assert.equal(coin.x, x);
        assert.equal(coin.d, SPEC.wall - SPEC.r - .01);
        assert.equal(coin.vd, 0);
    }
});

test("edge coins roll over or stand until disturbed", () => {
    const b = createBoard(), rolling = drop(b, -.1, {d: .1, height: .01, edge: "roll"}), standing = drop(b, .1, {d: .1, height: .01, edge: "stand"});
    for (let i = 0; i < 120; i++) step(b);
    assert.equal(rolling.tilt, 0);
    assert.equal(standing.edge?.phase, "stand");
    standing.vx = .1;
    for (let i = 0; i < 120; i++) step(b);
    assert.equal(standing.tilt, 0);
});

test("a standing coin on the moving pusher's pile falls over", () => {
    const b = createBoard(), base = drop(b, 0, {d: .32}), standing = drop(b, 0, {d: .32, edge: "stand"});
    Object.assign(base, {y: SPEC.H, vx: 0, vd: 0, vy: 0});
    Object.assign(standing, {y: SPEC.H + SPEC.t, vx: 0, vd: 0, vy: 0});
    standing.edge.phase = "stand";
    for (let i = 0; i < 90; i++) step(b);
    assert.equal(standing.tilt, 0);
});

test("an already supported edge coin leaves its airborne state and falls", () => {
    const b = createBoard(), k = drop(b, 0, {d: .32, edge: "stand"});
    Object.assign(k, {y: SPEC.H, vx: 0, vd: 0, vy: 0});
    for (let i = 0; i < 180; i++) step(b);
    assert.equal(k.tilt, 0);
});

test("some advancing coins ride over coins ahead", () => {
    const random = seeded(71); let climbed = 0;
    for (let i = 0; i < 400; i++) {
        const b = createBoard(), front = drop(b, 0, {random}), back = drop(b, 0, {random});
        Object.assign(front, {d: .1, y: 0, vx: 0, vd: 0, vy: 0});
        Object.assign(back, {d: .123, y: 0, vx: 0, vd: -.1, vy: 0});
        step(b); if (back.y >= SPEC.t) climbed++;
    }
    assert.ok(climbed > 100 && climbed < 180, `climbed ${climbed} of 400`);
});

test("a pushed stack moves together without swaying apart", () => {
    const b = createBoard(), coins = Array.from({length: 10}, () => drop(b, 0));
    coins.forEach((coin, i) => Object.assign(coin, {d: .1, y: i * SPEC.t, vx: i ? 0 : .1, vd: 0, vy: 0}));
    for (let i = 0; i < 30; i++) step(b);
    assert.ok(coins[0].x > .001);
    assert.ok(Math.abs(coins.at(-1).x - coins[0].x) < .001);
    assert.equal(coins.at(-1).y, 9 * SPEC.t);
});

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

test("four tokens out the front pay a ticket, a gold coin pays twenty, the side slots pay nothing", () => {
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
    assert.equal(m.ticketsOut, 1 + RULES.goldPays, "one for four plain tokens, twenty for the gold");
    assert.equal(RULES.goldPays, 20);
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

test("seeded 150-ticket session separates ordinary returns from high-value prizes", () => {
    const rnd = seeded(5), m = createMachine({ seed: 3, random: rnd });
    for (let t = 0; t < 150; t++) {
        insertTicket(m);
        while (m.tokens > 0) { dropToken(m, (rnd() - .5) * SPEC.W * .9); runMachine(m, 1); }
    }
    for (let i = 0; i < 15; i++) runMachine(m, 1);
    // The richer starting pile can put the machine above break-even before wallet limits.
    const total = why => m.log.filter(e => e.why === why).reduce((a,e) => a + e.n, 0);
    assert.ok(total("tokens") > 0);
    assert.ok(total("gold") > 0 && total("gold") % RULES.goldPays === 0);
    assert.ok(total("colored") > 0);
    assert.equal(total("half") % RULES.halfPays, 0);
    assert.equal(returnRate(m), (total("tokens") + total("gold") + total("colored") + total("half") + total("jackpot")) / 150);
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

test("colored coins save, pay across the lip and leave silver progress alone", () => {
    const m = createMachine();
    assert.ok(m.board.tokens.filter(k => k.gold).length >= 4);
    loadBoard(m.board, { tokens: [[-90,-5,0,3],[0,-5,0,5],[90,-5,0,10],[216,30,0,10]] });
    m.queue.push({prize: 5});
    const n = createMachine();
    assert.ok(loadMachine(n, saveMachine(m)));
    assert.deepEqual(n.queue, m.queue);
    const out = runMachine(n, .1);
    assert.equal(out.colored, 18);
    assert.equal(n.ticketsOut, 18);
    assert.equal(n.pips, 0);
    assert.equal(out.slot, 1);
});

test("old piles receive the extra prizes once and keep the same coordinates", () => {
    const m = createMachine({primed:{tokens:[]}});
    const tokens = [[-140,130,0,0],[130,250,0,0],[-80,55,0,0],[160,100,0,0],[-160,290,0,0]];
    assert.ok(loadMachine(m, {v:1, board:{tokens}}));
    const upgraded = saveMachine(m);
    assert.deepEqual(upgraded.board.tokens, tokens.map(([x,d,y],i)=>[x,d,y,[1,1,3,5,10][i]]));
    assert.ok(loadMachine(m, upgraded));
    assert.deepEqual(saveMachine(m), upgraded);
});

test("colored bonus drops cycle through all three values", () => {
    const m = createMachine({primed:{tokens:[]},random:seeded(5)});
    for (const value of [3,5,10]) {
        m.played += RULES.prizeEvery - 1;
        m.tokens = 1;
        dropToken(m,.2);
        assert.deepEqual(m.queue[0],{prize:value});
        runMachine(m,.25);
        assert.ok(m.board.tokens.some(k=>k.prize===value));
        runMachine(m,1);
    }
});

test("each settled layout has at least three tall prize stacks and no free spill", async () => {
    const {default: boards} = await import("../coin-pusher-primed.json", {with:{type:"json"}});
    for (const primed of boards) {
        const m = createMachine({primed});
        assert.equal(m.board.tokens.length,primed.tokens.length+32);
        for (let i=0;i<16;i++) assert.equal(runMachine(m,.25).tray,0);
        assert.ok(m.board.tokens.filter(k=>k.prize && k.d<.18 && k.y>=8*SPEC.t).length>=3);
        const n = createMachine({primed});
        loadMachine(n,saveMachine(m));
        assert.equal(n.board.tokens.length,m.board.tokens.length);
    }
});

test("50¢ wheel prize persists through the queue and the board, paying once at the front", () => {
    const make = () => createMachine({primed:{tokens:[]}, random:()=>.7});
    const m = make();
    assert.equal(spinWheel(m).value,"50¢");
    assert.equal(m.ticketsOut,0);
    const queued = make();
    loadMachine(queued,saveMachine(m));
    assert.deepEqual(queued.queue,[{half:true}]);
    for (let i=0;i<10;i++) assert.equal(runMachine(queued,.25).bonusDrops,0);
    assert.equal(runMachine(queued,.25).bonusDrops,1);
    assert.equal(queued.ticketsOut,0);
    const n = make();
    loadMachine(n,saveMachine(queued));
    assert.equal(n.board.tokens[0].half,true);
    n.board.tokens[0].d=-.01;
    const out=runMachine(n,.1);
    assert.equal(out.halves,1);
    assert.equal(out.tickets,10);
    assert.equal(runMachine(n,.2).tickets,0);
    assert.equal(n.ticketsOut,10);
    assert.equal(n.pips,0);
});

test("50¢ discs contact across two grid cells and respect the walls and pusher", () => {
    const b=createBoard();
    loadBoard(b,{tokens:[[-15,100,0,50],[20,100,0,0],[215,150,0,50],[-90,260,0,50]]});
    step(b);
    const [half,plain,wall,face]=b.tokens;
    assert.ok(plain.x-half.x >= 3*SPEC.r-1e-8);
    assert.ok(wall.x<=SPEC.W/2-2*SPEC.r);
    assert.ok(face.d<=SPEC.face-2*SPEC.r);
    loadBoard(b,{tokens:[[-20,90,0,50],[20,90,0,50]]});
    step(b);
    assert.ok(b.tokens[1].x-b.tokens[0].x >= 4*SPEC.r-1e-8);
});

test("a star arriving mid-step waits for the wheel before releasing a half-dollar", () => {
    const m=createMachine({primed:{tokens:[[-100,-5,0,2]]},random:()=>.7});
    const start=runMachine(m,.1);
    assert.equal(start.spins[0].value,"50¢");
    assert.equal(start.bonusDrops,0);
    for (let i=0;i<9;i++) assert.equal(runMachine(m,.25).bonusDrops,0);
    assert.equal(runMachine(m,.1).bonusDrops,0);
    assert.equal(runMachine(m,.25).bonusDrops,1);
    assert.equal(m.ticketsOut,0);
});

test("a board down to two prize stacks is restocked to five that stand, and one with three is left alone", async () => {
    const {default: boards} = await import("../coin-pusher-primed.json", {with:{type:"json"}});
    for (const primed of boards) {
        const m = createMachine({primed});
        assert.ok(stackTops(m.board).length >= 3);
        assert.equal(refillStacks(m.board, {random: seeded(2)}), 0);
        // Knock all but two over.
        for (const top of stackTops(m.board).slice(2))
            m.board.tokens = m.board.tokens.filter(k => !(Math.hypot(k.x-top.x, k.d-top.d) < SPEC.r && k.y >= 4*SPEC.t));
        assert.equal(stackTops(m.board).length, 2);
        assert.equal(refillStacks(m.board, {random: seeded(2)}), 3);
        let tray = 0;
        for (let i = 0; i < 16; i++) tray += runMachine(m, .25).tray;
        assert.equal(tray, 0);
        assert.equal(stackTops(m.board).length, 5);
        assert.ok(stackTops(m.board).every(k => k.prize));
    }
});
