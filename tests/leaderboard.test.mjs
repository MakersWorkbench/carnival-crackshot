import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { fileStore } from "../leaderboard-store.mjs";
import { createApi } from "../leaderboard-api.mjs";

async function serve(minScale = 0) {
    const api = createApi(fileStore(), { minScale });
    const server = createServer(async (req, res) => { if (!(await api(req, res, new URL(req.url, "http://x").pathname))) res.writeHead(404).end(); });
    await new Promise(r => server.listen(0, r));
    const base = "http://127.0.0.1:" + server.address().port;
    const call = async (path, body) => {
        const res = await fetch(base + path, body ? { method: "POST", body: JSON.stringify(body) } : {});
        return [res.status, await res.json()];
    };
    // Starts a round on the server, then submits it with the pass that came back.
    const play = async (handle, token, game, score, stats) => {
        const [, started] = await call("/api/rounds/start", { handle, token, game });
        return call("/api/rounds", { handle, token, game, ticket: started.ticket, score, stats });
    };
    return { call, play, base, close: () => { server.closeAllConnections?.(); server.close(); } };
}
const tokenA = "a".repeat(24), tokenB = "b".repeat(24);

test("claim, submit and board", async () => {
    const { call, play, close } = await serve();
    assert.deepEqual(await call("/api/claim", { handle: "Annie", token: tokenA }), [200, { status: "created" }]);
    assert.deepEqual(await call("/api/claim", { handle: "annie", token: tokenA }), [200, { status: "ok" }]);
    assert.equal((await call("/api/claim", { handle: "ANNIE", token: tokenB }))[0], 409);
    const [status, out] = await play("Annie", tokenA, "milk", 1950, { cleared: 10, stacks: 3, perfect: 2, thrown: 14 });
    assert.equal(status, 200);
    assert.equal(out.flags.newHigh, true);
    assert.equal((await call("/api/rounds", { handle: "Annie", token: tokenB, game: "milk", score: 10, tickets: 0, stats: {} }))[0], 403);
    assert.equal((await play("Annie", tokenA, "milk", 90000, {}))[0], 422);
    const [, board] = await call("/api/board");
    assert.equal(board.games.milk.top[0].handle, "Annie");
    assert.equal(board.games.milk.top[0].score, 1950);
    assert.equal(board.overall[0].tickets, 10, "a 1,950-point round pays the win level, worked out by the server");
    assert.equal(board.games.mallard.top.length, 0);
    close();
});

test("bad input is refused without crashing", async () => {
    const { call, close } = await serve();
    assert.equal((await call("/api/claim", { handle: "x", token: tokenA }))[0], 400);
    assert.equal((await call("/api/claim", { handle: "Fine_Name", token: "short" }))[0], 400);
    assert.equal((await call("/api/rounds", { handle: "Nobody", token: tokenA, game: "milk", score: 1, tickets: 0, stats: {} }))[0], 403);
    close();
});

test("hostile input is refused and cannot reach storage", async () => {
    const { call, play, close, base } = await serve();
    const evil = ["'; DROP TABLE players; --", "Robert'); DROP TABLE players;--", "admin' OR '1'='1", "<script>alert(1)</script>", "<img src=x onerror=alert(1)>",
        "a\nb", "abc\n", "abc\u0000", "\u202egpj", "emoji \u{1F600}", "__proto__", "x".repeat(21), "ab", " lead", "trail ", "two  spaces", "back" + String.fromCharCode(92) + "slash", "semi;colon", "quote\"d", "a%00b", "../../etc"];
    for (const handle of evil) {
        const [status] = await call("/api/claim", { handle, token: tokenA });
        assert.equal(status, 400, JSON.stringify(handle) + " must be rejected");
    }
    for (const handle of [null, 7, {}, [], ["Annie"], undefined]) assert.equal((await call("/api/claim", { handle, token: tokenA }))[0], 400);
    for (const raw of ["null", "5", "\"x\"", "[]", "[1,2]", "{bad json"]) {
        const res = await fetch(base + "/api/claim", { method: "POST", body: raw });
        assert.equal(res.status, 400, raw);
        await res.json();
    }
    assert.equal((await call("/api/claim", { handle: "Maker's Workbench", token: tokenA }))[0], 200);
    assert.equal((await call("/api/claim", { handle: "constructor", token: tokenA }))[0], 200);
    assert.equal((await call("/api/claim", { handle: "toString", token: tokenB }))[0], 200);
    // Inherited object names are not games, and stat keys cannot be smuggled in.
    for (const game of ["constructor", "__proto__", "toString", "hasOwnProperty", 5, null, {}, []]) {
        const [status] = await call("/api/rounds", { handle: "Maker's Workbench", token: tokenA, game, score: 99999999, tickets: 99, stats: {} });
        assert.equal(status, 400, "game " + JSON.stringify(game));
    }
    const [status] = await play("Maker's Workbench", tokenA, "milk", 100, { cleared: 1, stacks: 0, perfect: 0, thrown: 1, constructor: 5, __proto__: 5, "'; drop": 1 });
    assert.ok(status === 200 || status === 422);
    const [, board] = await call("/api/board");
    assert.ok(!JSON.stringify(board).includes("DROP"));
    close();
});

test("cheating attempts are refused", async () => {
    const { call, play, close } = await serve(0);
    await call("/api/claim", { handle: "Cheater", token: tokenA });
    const sweep = { cleared: 10, stacks: 3, perfect: 2, thrown: 14 };
    // No pass, a forged pass, and a pass for a different handle or game.
    assert.equal((await call("/api/rounds", { handle: "Cheater", token: tokenA, game: "milk", score: 1950, stats: sweep }))[0], 403);
    assert.equal((await call("/api/rounds", { handle: "Cheater", token: tokenA, game: "milk", score: 1950, ticket: "abc.123.def", stats: sweep }))[0], 403);
    await call("/api/claim", { handle: "Other", token: tokenB });
    const [, mine] = await call("/api/rounds/start", { handle: "Cheater", token: tokenA, game: "milk" });
    assert.equal((await call("/api/rounds", { handle: "Other", token: tokenB, game: "milk", ticket: mine.ticket, score: 1950, stats: sweep }))[0], 403);
    assert.equal((await call("/api/rounds", { handle: "Cheater", token: tokenA, game: "darts", ticket: mine.ticket, score: 1950, stats: {} }))[0], 403);
    // A pass works once.
    assert.equal((await call("/api/rounds", { handle: "Cheater", token: tokenA, game: "milk", ticket: mine.ticket, score: 1950, stats: sweep }))[0], 200);
    assert.equal((await call("/api/rounds", { handle: "Cheater", token: tokenA, game: "milk", ticket: mine.ticket, score: 1950, stats: sweep }))[0], 403);
    // Numbers that disagree: a sweep whose score is too high, ducks that do not add up, a claimed win with a low percent.
    assert.equal((await play("Cheater", tokenA, "milk", 2000, sweep))[0], 422);
    assert.equal((await play("Cheater", tokenA, "mallard", 500, { ducks: 9, large: 1, medium: 1, small: 1, tiny: 1, accuracy: 40, streak: 3 }))[0], 422);
    assert.equal((await play("Cheater", tokenA, "paper", 900, { percent: 50, cleared: 1 }))[0], 422);
    // Claimed tickets are ignored.
    const [, honest] = await call("/api/rounds/start", { handle: "Cheater", token: tokenA, game: "milk" });
    const [, ok] = await call("/api/rounds", { handle: "Cheater", token: tokenA, game: "milk", ticket: honest.ticket, score: 100, tickets: 10, stats: { cleared: 1, stacks: 0, perfect: 0, thrown: 1 } });
    assert.equal(ok.record.tickets, 10 + 0, "10 from the big round above, none for one bottle");
    close();
});

test("a round cannot be submitted faster than the game can be played", async () => {
    const { play, call, close } = await serve(1);
    await call("/api/claim", { handle: "Speedy", token: tokenA });
    assert.equal((await play("Speedy", tokenA, "darts", 3000, { popped: 20, streak: 5, black: 0, found: 0 }))[0], 422);
    close();
});

test("times on the board and times at #1 are counted, and taking #1 back counts again", async () => {
    const { call, play, close } = await serve();
    await call("/api/claim", { handle: "Annie", token: tokenA });
    await call("/api/claim", { handle: "Bobby", token: tokenB });
    const duck = score => ({ bowling: score / 10, thrown: 14 });
    const board = out => out[1].board;
    let a = await play("Annie", tokenA, "duckpin", 600, duck(600));
    assert.deepEqual(board(a), { madeBoard: true, tookTop: true, on: 1, one: 1 }, "first score on an empty board: on it and #1");
    a = await play("Annie", tokenA, "duckpin", 900, duck(900));
    assert.deepEqual(board(a), { madeBoard: false, tookTop: false, on: 1, one: 1 }, "beating your own #1 is not a new #1");
    let b = await play("Bobby", tokenB, "duckpin", 1200, duck(1200));
    assert.equal(b[0], 200, JSON.stringify(b[1]));
    assert.deepEqual(board(b), { madeBoard: true, tookTop: true, on: 1, one: 1 }, "Bobby bumps Annie off #1");
    a = await play("Annie", tokenA, "duckpin", 300, duck(300));
    assert.deepEqual(board(a), { madeBoard: false, tookTop: false, on: 1, one: 1 }, "a weaker round changes nothing");
    a = await play("Annie", tokenA, "duckpin", 1500, duck(1500));
    assert.deepEqual(board(a), { madeBoard: false, tookTop: true, on: 1, one: 2 }, "reclaiming #1 counts again");
    assert.deepEqual(a[1].record.lb, { on: 1, one: 2 }, "kept on the server's record");
    const [, account] = await call("/api/account", { handle: "Annie", token: tokenA });
    assert.deepEqual(account.records.duckpin.lb, { on: 1, one: 2 });
    close();
});
