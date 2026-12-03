// The browser side of scorekeeping: who the player is, their records (kept in localStorage so
// the game works offline), and the sync with the leaderboard server when one is reachable.
import { applyRound, checkHandle, cleanHandle, emptyRecord, ticketsFor, totals } from "./stats.mjs";

const playerKey = "carnival-crackshot.player.v1";
const recordsKey = handle => "carnival-crackshot.stats.v1." + handle.toLowerCase();
const outboxKey = "carnival-crackshot.outbox.v1";
const legacyBest = { mallard: "carnival-crackshot.best.rail.v1", milk: "carnival-crackshot.best.milk.v1" };

const read = (key, fallback) => { try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage may be disabled */ } };

function randomToken() {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    return Array.from(bytes, b => b.toString(36).padStart(2, "0")).join("").slice(0, 40);
}

async function api(path, body, timeout = 6000) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeout);
    try {
        const response = await fetch(new URL(path, document.baseURI), {
            method: body ? "POST" : "GET", signal: controller.signal,
            headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined
        });
        const type = response.headers.get("content-type") || "";
        const data = type.includes("json") ? await response.json() : null;
        return { status: response.status, data };
    } catch { return { status: 0, data: null }; } finally { clearTimeout(timer); }
}

export function createScoreboard() {
    const saved = read(playerKey, null);
    let player = saved && checkHandle(saved.handle) === null && saved.token ? saved : null;
    let records = player ? read(recordsKey(player.handle), {}) : {};
    let board = null, boardAt = 0, online = null;
    const passes = new Map();

    function seedLegacy() {
        // Bests saved before handles existed become the first entry on the new table.
        for (const [game, key] of Object.entries(legacyBest)) {
            if (records[game]) continue;
            try {
                const old = Number(localStorage.getItem(key));
                if (Number.isSafeInteger(old) && old > 0) records[game] = { ...emptyRecord(), top: [{ s: old, t: 0 }] };
            } catch { /* ignore */ }
        }
    }
    seedLegacy();
    const save = () => { if (player) write(recordsKey(player.handle), records); };

    async function flush() {
        const outbox = read(outboxKey, []).filter(item => player && item.handle === player.handle);
        const rest = read(outboxKey, []).filter(item => !player || item.handle !== player.handle);
        if (!outbox.length) return;
        const kept = [];
        for (const item of outbox) {
            const { status } = await api("api/rounds", { handle: item.handle, token: player.token, game: item.game, ticket: item.ticket, score: item.score, stats: item.stats });
            // A refusal (4xx) will never succeed, so drop it; only network trouble or 5xx is worth retrying.
            if (status === 0 || status >= 500 || status === 429) kept.push(item);
            else online = true;
        }
        write(outboxKey, [...rest, ...kept].slice(-60));
    }

    return {
        get handle() { return player?.handle ?? ""; },
        get online() { return online; },
        get totals() { return totals(records); },
        records() { return records; },
        record(game) { return records[game] || emptyRecord(); },

        /** Claims `handle` on the server. { ok, error, offline }. Offline play is allowed. */
        async signIn(handle) {
            handle = cleanHandle(handle);
            const problem = checkHandle(handle);
            if (problem) return { ok: false, error: problem };
            const token = player && player.handle.toLowerCase() === handle.toLowerCase() ? player.token : (saved?.token || randomToken());
            const { status, data } = await api("api/claim", { handle, token });
            if (status === 409) return { ok: false, error: data?.error || "That handle is taken" };
            if (status === 400 || status === 422) return { ok: false, error: data?.error || "That handle was not accepted" };
            online = status === 200;
            player = { handle, token };
            write(playerKey, player);
            records = read(recordsKey(handle), {});
            seedLegacy();
            save();
            if (online) flush();
            return { ok: true, offline: !online };
        },

        /** Folds a finished round into the local record at once and sends it to the server in the background. */
        /** Asks the server for a signed pass when a round begins. Without one (offline, or a build with no server) the round still counts on this device but is not sent. */
        async startRound(game) {
            passes.delete(game);
            if (!player) return;
            const { status, data } = await api("api/rounds/start", { handle: player.handle, token: player.token, game }, 4000);
            if (status === 200 && data?.ticket) passes.set(game, data.ticket);
        },

        submit(game, round) {
            if (!player) return null;
            round = { ...round, score: Math.max(0, round.score) };
            round.tickets = ticketsFor(game, round.score, round.stats);
            const result = applyRound(records[game], game, round);
            records[game] = result.record;
            save();
            const ticket = passes.get(game);
            passes.delete(game);
            if (ticket) {
                const outbox = read(outboxKey, []);
                outbox.push({ handle: player.handle, game, ticket, score: round.score, stats: round.stats });
                write(outboxKey, outbox.slice(-60));
            }
            const synced = flush().then(() => { board = null; });
            return { ...result, synced, score: round.score, tickets: round.tickets };
        },

        /** The server's tables, or null when it cannot be reached. Cached for a few seconds. */
        async fetchBoard(force = false) {
            if (!force && board && Date.now() - boardAt < 10_000) return board;
            const { status, data } = await api("api/board");
            if (status !== 200 || !data) { online = false; return board; }
            online = true;
            board = data; boardAt = Date.now();
            return board;
        }
    };
}
