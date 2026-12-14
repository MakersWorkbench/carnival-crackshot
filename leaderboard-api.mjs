// HTTP routes for the leaderboard. Mounted by server.mjs under /api/.
//   POST /api/claim    { handle, token }                      -> { status: "created"|"ok" } or 409 taken
//   POST /api/rounds/start { handle, token, game }            -> { ticket }   (when a round begins)
//   POST /api/rounds   { handle, token, game, ticket, score, stats } -> { flags, record }  (when it ends)
//   GET  /api/board                                            -> every game's top lists, plus the overall board
//   POST /api/account  { handle, token }                      -> { records, wallet, log }   (the Prize Locker)
//   POST /api/spend    { handle, token, itemId }              -> { records, wallet, log, result } or 409 with a reason
//   POST /api/arcade   { handle, token, game, input }         -> { ..., result: { outcome } } (outcome decided here)
//   POST /api/pusher   { handle, token, action: "buy" | "cashout", tickets } -> { ..., result: { outcome } }
//                      buy: one ticket for four CC Token Pusher tokens; cashout: tickets its dispenser printed (capped)
//   POST /api/locker   { key }                                -> { handles }  (a Locker key typed on a new device)
// Ticket balances are never sent by the browser: the server adds up the rounds it checked itself, minus
// what was spent and staked, plus what ticket games paid, and refuses anything the balance cannot cover.
// A "token" is a random secret the browser keeps; the server stores only its hash. It stops one
// player from posting scores under another player's handle. It is not a login and cannot stop a
// determined cheater. What it does stop: a round must be started on the server first (a signed,
// single-use ticket), cannot be submitted sooner than the game can really be played, must have
// numbers that agree with each other, and has its tickets worked out here from its stats.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { GAMES, checkHandle, validateRound } from "./stats.mjs";
import { spend, playArcade, pusherMove } from "./wallet.mjs";
import { MACHINES } from "./big-top.mjs";
import { ARCADE } from "./arcade.mjs";

const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;
const hash = token => createHash("sha256").update(token).digest("hex");
// Round tickets are signed with SCORE_SECRET. Set it on Railway so tickets survive a restart; without
// it a random secret is made at boot and rounds in flight during a restart are simply refused.
const secret = process.env.SCORE_SECRET || randomBytes(32).toString("hex");
const sign = (handle, game, nonce, started) => createHmac("sha256", secret).update([handle.toLowerCase(), game, nonce, started].join("|")).digest("hex").slice(0, 32);
const MAX_ROUND_AGE = 24 * 3600_000;

function limiter(max, windowMs) {
    const hits = new Map();
    setInterval(() => { const cutoff = Date.now() - windowMs; for (const [k, v] of hits) if (v.at < cutoff) hits.delete(k); }, windowMs).unref();
    return key => {
        const now = Date.now(), entry = hits.get(key);
        if (!entry || now - entry.at > windowMs) { hits.set(key, { at: now, n: 1 }); return true; }
        return ++entry.n <= max;
    };
}

function readJson(req, limit = 4096) {
    return new Promise((resolve, reject) => {
        let size = 0; const parts = [];
        req.on("data", chunk => { size += chunk.length; if (size > limit) { reject(new Error("too large")); req.destroy(); } else parts.push(chunk); });
        req.on("end", () => { try { resolve(JSON.parse(Buffer.concat(parts).toString("utf8"))); } catch { reject(new Error("bad json")); } });
        req.on("error", reject);
    });
}

// options.minScale multiplies every game's minimum round time (tests set it to 0).
export function createApi(store, { minScale = 1 } = {}) {
    const claimOk = limiter(20, 10 * 60_000), roundOk = limiter(60, 60_000), boardOk = limiter(120, 60_000), startOk = limiter(120, 60_000),
        accountOk = limiter(60, 60_000), spendOk = limiter(30, 60_000), arcadeOk = limiter(240, 60_000), lockerOk = limiter(10, 10 * 60_000);
    // One round in flight per handle and game: starting another replaces it, and a ticket works once.
    const open = new Map();
    let cached = null, cachedAt = 0;
    const send = (res, status, body) => {
        res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
        res.end(JSON.stringify(body));
    };
    return async function handle(req, res, path) {
        if (!path.startsWith("/api/")) return false;
        const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
        try {
            if (req.method === "GET" && path === "/api/board") {
                if (!boardOk(ip)) return send(res, 429, { error: "slow down" }), true;
                if (!cached || Date.now() - cachedAt > 8000) { cached = await store.board(10); cachedAt = Date.now(); }
                return send(res, 200, cached), true;
            }
            if (req.method !== "POST" || !["/api/claim", "/api/rounds", "/api/rounds/start", "/api/account", "/api/spend", "/api/arcade", "/api/pusher", "/api/locker"].includes(path)) return send(res, 404, { error: "not found" }), true;
            const body = await readJson(req);
            if (!body || typeof body !== "object" || Array.isArray(body)) return send(res, 400, { error: "bad request" }), true;
            if (path === "/api/locker") {
                if (!lockerOk(ip)) return send(res, 429, { error: "slow down" }), true;
                if (typeof body.key !== "string" || !TOKEN.test(body.key)) return send(res, 400, { error: "That is not a Locker key" }), true;
                const handles = await store.byToken(hash(body.key));
                return handles.length ? send(res, 200, { handles }) : send(res, 404, { error: "No locker has that key" }), true;
            }
            const problem = checkHandle(body.handle);
            if (problem) return send(res, 400, { error: problem }), true;
            if (typeof body.token !== "string" || !TOKEN.test(body.token)) return send(res, 400, { error: "bad token" }), true;
            if (path === "/api/claim") {
                if (!claimOk(ip)) return send(res, 429, { error: "slow down" }), true;
                const status = await store.claim(body.handle, hash(body.token));
                return status === "taken" ? send(res, 409, { error: "That handle belongs to another player" }) : send(res, 200, { status }), true;
            }
            if (path === "/api/account" || path === "/api/spend" || path === "/api/arcade" || path === "/api/pusher") {
                const allowed = path === "/api/account" ? accountOk : path === "/api/spend" ? spendOk : arcadeOk;
                if (!allowed(ip)) return send(res, 429, { error: "slow down" }), true;
                let change = null;
                if (path === "/api/spend") {
                    if (typeof body.itemId !== "string") return send(res, 400, { error: "bad item" }), true;
                    change = state => spend(state, body.itemId);
                } else if (path === "/api/arcade") {
                    if (typeof body.game !== "string" || (!Object.hasOwn(ARCADE, body.game) && !Object.hasOwn(MACHINES, body.game))) return send(res, 400, { error: "unknown game" }), true;
                    const input = body.input && typeof body.input === "object" && !Array.isArray(body.input) ? body.input : {};
                    change = state => playArcade(state, body.game, input);
                } else if (path === "/api/pusher") {
                    if (body.action !== "buy" && body.action !== "cashout") return send(res, 400, { error: "unknown action" }), true;
                    change = state => pusherMove(state, body.action, body.tickets);
                }
                const out = await store.account(body.handle, hash(body.token), change);
                if (!out) return send(res, 403, { error: "handle not claimed by this browser" }), true;
                if (out.error) return send(res, 409, { error: out.error }), true;
                return send(res, 200, out), true;
            }
            if (typeof body.game !== "string" || !Object.hasOwn(GAMES, body.game)) return send(res, 400, { error: "unknown game" }), true;
            const key = body.handle.toLowerCase() + "|" + body.game;
            if (path === "/api/rounds/start") {
                if (!startOk(ip)) return send(res, 429, { error: "slow down" }), true;
                if (await store.claim(body.handle, hash(body.token)) === "taken") return send(res, 403, { error: "handle not claimed by this browser" }), true;
                const nonce = randomBytes(9).toString("base64url"), started = Date.now();
                open.set(key, nonce);
                if (open.size > 5000) open.delete(open.keys().next().value);
                return send(res, 200, { ticket: [nonce, started, sign(body.handle, body.game, nonce, started)].join(".") }), true;
            }
            if (!roundOk(ip)) return send(res, 429, { error: "slow down" }), true;
            const [nonce, startedText, mac] = String(body.ticket || "").split(".");
            const started = Number(startedText), expected = sign(body.handle, body.game, nonce || "", started);
            const genuine = mac && mac.length === expected.length && timingSafeEqual(Buffer.from(mac), Buffer.from(expected));
            if (!genuine || open.get(key) !== nonce) return send(res, 403, { error: "this round was not started here" }), true;
            open.delete(key);
            const age = Date.now() - started;
            if (age > MAX_ROUND_AGE || age < GAMES[body.game].minSeconds * 1000 * minScale) return send(res, 422, { error: "that round could not be real" }), true;
            const round = validateRound(body.game, body);
            if (!round) return send(res, 422, { error: "that round could not be real" }), true;
            const result = await store.submit(body.handle, hash(body.token), body.game, round);
            if (!result) return send(res, 403, { error: "handle not claimed by this browser" }), true;
            cached = null;
            return send(res, 200, result), true;
        } catch (error) {
            const bad = error.message === "bad json" || error.message === "too large";
            if (!bad) console.error("leaderboard error", error);
            return send(res, bad ? 400 : 500, { error: bad ? error.message : "server error" }), true;
        }
    };
}
