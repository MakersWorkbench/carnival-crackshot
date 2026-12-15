import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { fileStore } from "../leaderboard-store.mjs";
import { createApi } from "../leaderboard-api.mjs";
import { ARCADE, returnRate, plinkoPath, PLINKO_SLOTS } from "../arcade.mjs";
import { COUNTER_BY_ID } from "../prizes.mjs";
import { spend, playArcade, walletOf, sumLedger, entryText, PUSHER, pusherBuy, pusherCashout, pusherMove, foldLog } from "../wallet.mjs";
import { RULES as PUSHER_RULES } from "../coin-pusher-sim.mjs";
import { lamp, chaseStar } from "../big-top.mjs";

async function serve() {
    const api = createApi(fileStore(), { minScale: 0 });
    const server = createServer(async (req, res) => { if (!(await api(req, res, new URL(req.url, "http://x").pathname))) res.writeHead(404).end(); });
    await new Promise(r => server.listen(0, r));
    const base = "http://127.0.0.1:" + server.address().port;
    const call = async (path, body) => {
        const res = await fetch(base + path, body ? { method: "POST", body: JSON.stringify(body) } : {});
        return [res.status, await res.json()];
    };
    const play = async (handle, token, game, score, stats = {}) => {
        const [, started] = await call("/api/rounds/start", { handle, token, game });
        return call("/api/rounds", { handle, token, game, ticket: started.ticket, score, stats });
    };
    return { call, play, close: () => { server.closeAllConnections?.(); server.close(); } };
}
const tokenA = "a1".repeat(12), tokenB = "b2".repeat(12);

test("the wallet is rounds the server checked, less what was spent", async () => {
    const { call, play, close } = await serve();
    await call("/api/claim", { handle: "Annie", token: tokenA });
    let [status, acct] = await call("/api/account", { handle: "Annie", token: tokenA });
    assert.equal(status, 200);
    assert.equal(acct.wallet.balance, 0);
    for (let i = 0; i < 6; i++) await play("Annie", tokenA, "milk", 1950, { cleared: 10, stacks: 3, perfect: 2, thrown: 14 });
    [, acct] = await call("/api/account", { handle: "Annie", token: tokenA });
    assert.equal(acct.wallet.balance, 60, "six Hard rounds at 10 tickets");
    assert.deepEqual(Object.values(acct.records.milk.st), [6], "six of the Hard stuffie");
    assert.match(entryText(acct.log[0]), /^\+10 Spilled Milk, Hard$/);

    [status, acct] = await call("/api/spend", { handle: "Annie", token: tokenA, itemId: "candy_apple" });
    assert.equal(status, 200);
    assert.equal(acct.wallet.balance, 10);
    assert.equal(acct.wallet.items.candy_apple, 1);
    assert.equal(acct.log[0].source, "candy_apple");
    assert.equal(entryText(acct.log[0]), "\u221250 " + COUNTER_BY_ID.candy_apple.name);

    // Not enough left, and another player's token cannot spend Annie's tickets.
    [status, acct] = await call("/api/spend", { handle: "Annie", token: tokenA, itemId: "wax_lips" });
    assert.equal(status, 409);
    assert.match(acct.error, /40 more tickets/);
    assert.equal((await call("/api/spend", { handle: "Annie", token: tokenB, itemId: "candy_apple" }))[0], 403);
    assert.equal((await call("/api/spend", { handle: "Annie", token: tokenA, itemId: "__proto__" }))[0], 409);
    assert.equal((await call("/api/spend", { handle: "Annie", token: tokenA, itemId: 5 }))[0], 400);
    close();
});

test("ten clicks at once spend once", async () => {
    const { call, play, close } = await serve();
    await call("/api/claim", { handle: "Bert", token: tokenB });
    for (let i = 0; i < 6; i++) await play("Bert", tokenB, "milk", 1950, { cleared: 10, stacks: 3, perfect: 2, thrown: 14 });
    const all = await Promise.all(Array.from({ length: 10 }, () => call("/api/spend", { handle: "Bert", token: tokenB, itemId: "candy_apple" })));
    assert.equal(all.filter(([s]) => s === 200).length, 1, "only one 50-ticket buy fits in 60 tickets");
    const [, acct] = await call("/api/account", { handle: "Bert", token: tokenB });
    assert.equal(acct.wallet.balance, 10);
    close();
});

test("ticket games are decided by the server and never go below zero", async () => {
    const { call, play, close } = await serve();
    await call("/api/claim", { handle: "Cora", token: tokenA });
    await play("Cora", tokenA, "milk", 1950, { cleared: 10, stacks: 3, perfect: 2, thrown: 14 });
    let balance = 10, plays = 0;
    for (;;) {
        const [status, out] = await call("/api/arcade", { handle: "Cora", token: tokenA, game: "plinko", input: { tickets: 9999 } });
        if (status === 409) { assert.match(out.error, /more tickets/); break; }
        assert.equal(status, 200);
        assert.equal(out.wallet.balance, balance - 5 + out.result.outcome.tickets, "the browser's claim of 9999 is ignored");
        balance = out.wallet.balance; plays++;
        if (plays > 200) break;
    }
    assert.ok(balance >= 0 && balance < 5 || plays > 200);
    assert.equal((await call("/api/arcade", { handle: "Cora", token: tokenA, game: "slots" }))[0], 400);
    close();
});

test("a paid Big Top play can settle only once over HTTP",async()=>{
    const {call,play,close}=await serve();
    const user={handle:"Carla",token:tokenA};
    try{
        await call("/api/claim",user);
        await play(user.handle,tokenA,"milk",1950,{cleared:10,stacks:3,perfect:2,thrown:14});
        const send=input=>call("/api/arcade",{...user,game:"chase",input});
        const [status,started]=await send({start:true});
        assert.equal(status,200);
        assert.equal(started.wallet.balance,6);
        // the star moves every round, so stop on whichever moment lights it for this serial
        const serial=started.result.outcome.serial;
        let stop=0;while(lamp(stop,serial)!==chaseStar(serial))stop++;
        const finish=()=>send({serial,times:[stop],tickets:999});
        const results=await Promise.all([finish(),finish()]);
        assert.deepEqual(results.map(r=>r[0]).sort(),[200,409]);
        assert.equal(results.find(r=>r[0]===200)[1].wallet.balance,26);
    }finally{close()}
});

test("a Locker key finds its handles", async () => {
    const { call, close } = await serve();
    await call("/api/claim", { handle: "Dot", token: tokenA });
    await call("/api/claim", { handle: "Dottie", token: tokenA });
    assert.deepEqual(await call("/api/locker", { key: tokenA }), [200, { handles: ["Dot", "Dottie"] }]);
    assert.equal((await call("/api/locker", { key: "z".repeat(24) }))[0], 404);
    assert.equal((await call("/api/locker", { key: "short" }))[0], 400);
    close();
});

// A seeded random source, so a million plays give the same answer every run.
function seeded(seed) {
    return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

test("every ticket game pays back 85-92%, exactly and over a million plays", () => {
    for (const game of Object.keys(ARCADE)) {
        const rate = returnRate(game);
        assert.ok(rate >= 0.85 && rate <= 0.92, game + " returns " + rate);
        const random = seeded(7);
        let staked = 0, won = 0;
        for (let i = 0; i < 1_000_000; i++) {
            const out = playArcade({ balance: 1e9 }, game, {}, random);
            staked -= out.entries[0].amount;
            won += out.outcome.tickets;
        }
        assert.ok(Math.abs(won / staked - rate) < 0.01, game + " played back " + won / staked);
    }
});

test("Plinko paths land where the server said", () => {
    const random = seeded(3);
    for (let slot = 0; slot < PLINKO_SLOTS.length; slot++) {
        const path = plinkoPath(slot, random);
        assert.equal(path.length, 10);
        assert.equal(path.reduce((a, b) => a + b, 0), slot);
    }
    const out = ARCADE.plinko.play(random);
    assert.equal(out.tickets, PLINKO_SLOTS[out.slot]);
});

test("spend and walletOf without a server", () => {
    const wallet = walletOf({}, sumLedger([{ kind: "win", amount: 3000 }, { kind: "spend", amount: -500 }]), {});
    assert.equal(wallet.balance, 2500);
    assert.equal(wallet.spent, 500);
    assert.ok(spend({ balance: 2500, items: {} }, "bb_gun").entries);
    assert.match(spend({ balance: 2500, items: { bb_gun: 1 } }, "bb_gun").error, /already/);
});

test("the CC Token Pusher spends real tickets and pays its dispenser into the wallet", async () => {
    const { call, play, close } = await serve();
    await call("/api/claim", { handle: "Dot", token: tokenA });
    let [status, out] = await call("/api/pusher", { handle: "Dot", token: tokenA, action: "buy" });
    assert.equal(status, 409, "no tickets, no tokens");
    await play("Dot", tokenA, "milk", 1950, { cleared: 10, stacks: 3, perfect: 2, thrown: 14 });
    for (let i = 0; i < 3; i++) [status, out] = await call("/api/pusher", { handle: "Dot", token: tokenA, action: "buy" });
    assert.equal(status, 200);
    assert.equal(out.result.outcome.tokens, 4);
    assert.equal(out.wallet.balance, 7);
    assert.deepEqual(out.wallet.pusher, { staked: 3, won: 0 });
    [status, out] = await call("/api/pusher", { handle: "Dot", token: tokenA, action: "cashout", tickets: 9 });
    assert.equal(out.wallet.balance, 16);
    assert.equal(out.result.outcome.tickets, 9);
    assert.equal(entryText(out.log[0]), "+9 CC Token Pusher win");
    assert.equal(entryText(out.log[1]), "\u22123 CC Token Pusher", "three one-ticket buys show as one line");
    // A cheat can take no more than the slack out of the pusher, ever.
    [status, out] = await call("/api/pusher", { handle: "Dot", token: tokenA, action: "cashout", tickets: 250 });
    assert.equal(out.result.outcome.tickets, 3 + PUSHER.slack - 9);
    [status, out] = await call("/api/pusher", { handle: "Dot", token: tokenA, action: "cashout", tickets: 5 });
    assert.equal(out.result.outcome.tickets, 0);
    assert.equal(out.result.outcome.refused, 5);
    assert.equal(out.wallet.balance, 7 + 3 + PUSHER.slack);
    for (const bad of [0, -4, 1.5, "9", PUSHER.maxCashout + 1]) assert.equal((await call("/api/pusher", { handle: "Dot", token: tokenA, action: "cashout", tickets: bad }))[0], 409);
    assert.equal((await call("/api/pusher", { handle: "Dot", token: tokenA, action: "jackpot" }))[0], 400);
    assert.equal((await call("/api/pusher", { handle: "Dot", token: tokenB, action: "buy" }))[0], 403);
    close();
});

test("pusher rules agree with the wallet, and folded logs and trimmed ledgers keep their totals", () => {
    assert.equal(PUSHER.perTicket, PUSHER_RULES.perTicket);
    assert.deepEqual(pusherBuy({ balance: 0 }).error !== undefined, true);
    assert.equal(pusherBuy({ balance: 1 }, 5).entries[0].amount, -1);
    assert.equal(pusherMove({ balance: 3 }, "sell").error, "unknown action");
    assert.equal(pusherCashout({}, 20).outcome.tickets, 20, "a first visit may win up to the slack");
    const entries = [
        { at: 1, kind: "stake", source: "pusher", amount: -1 }, { at: 2, kind: "stake", source: "pusher", amount: -1 },
        { at: 3, kind: "win", source: "pusher", amount: 8 }, { at: 4, kind: "spend", source: "candy_apple", amount: -50 },
        { at: 5, kind: "stake", source: "pusher", amount: -1 }, { at: 6, kind: "stake", source: "plinko", amount: -5 }];
    assert.deepEqual(foldLog(entries).map(e => e.amount), [-5, -1, -50, 8, -2]);
    const all = sumLedger(entries), split = sumLedger(entries.slice(3), sumLedger(entries.slice(0, 3)));
    assert.deepEqual(split, all);
    assert.deepEqual(all.pusher, { staked: 3, won: 8 });
    assert.deepEqual(walletOf({}, all).pusher, { staked: 3, won: 8 });
});
