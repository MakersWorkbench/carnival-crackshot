// Release-preview scoreboard: same interface as scoreboard.js, but the shared leaderboards live on
// OpenGame (og.leaderboard) instead of our own server. One board per game, declared in opengame.json.
// Personal records stay in localStorage exactly as before. Nothing here may block play: every
// OpenGame call resolves to { ok, ... } and a failure just means the board shows as offline.
import { og } from "@opengamehq/sdk";
import { GAMES, GAME_IDS, applyRound, checkHandle, cleanHandle, emptyRecord, ticketsFor, totals } from "./stats.mjs";

const playerKey = "carnival-crackshot.player.v1";
const recordsKey = handle => "carnival-crackshot.stats.v1." + handle.toLowerCase();
const read = (key, fallback) => { try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage may be disabled */ } };

// One board per booth, up to OpenGame's limit of 25. Must match "leaderboards" in opengame.json.
// On Point is the 26th booth, so its scores stay on the player's own scorecard.
export const OG_BOARDS = GAME_IDS.filter(id => id !== "onpoint");

const started = og.init();   // never rejects; outside OpenGame it resolves at once with the local stand-in

export function createScoreboard() {
    const saved = read(playerKey, null);
    let player = saved && checkHandle(saved.handle) === null ? saved : null;
    let records = player ? read(recordsKey(player.handle), {}) : {};
    let board = null, boardAt = 0, online = null;
    const save = () => { if (player) write(recordsKey(player.handle), records); };
    const suggested = () => { const h = og.player?.handle; return typeof h === "string" && checkHandle(h) === null ? h : ""; };

    async function send(game, score) {
        await started;
        if (!OG_BOARDS.includes(game)) return;
        try {
            const saved = await og.leaderboard(game).submit(Math.round(score));
            if (saved.ok) online = true; else if (saved.error === "unavailable" || saved.error === "network") online = false;
        } catch { online = false; }
    }

    return {
        get handle() { return player?.handle ?? ""; },
        get suggestedHandle() { return suggested(); },
        get online() { return online; },
        get totals() { return totals(records); },
        records() { return records; },
        record(game) { return records[game] || emptyRecord(); },

        /** Handles are local names for the player's own records; OpenGame decides the name shown on the boards. */
        async signIn(handle) {
            handle = cleanHandle(handle);
            const problem = checkHandle(handle);
            if (problem) return { ok: false, error: problem };
            player = { handle };
            write(playerKey, player);
            records = read(recordsKey(handle), {});
            save();
            return { ok: true, offline: false };
        },

        async startRound() { /* no server pass needed */ },

        submit(game, round) {
            if (!player) return null;
            round = { ...round, score: Math.max(0, round.score) };
            round.tickets = ticketsFor(game, round.score, round.stats);
            const result = applyRound(records[game], game, round);
            records[game] = result.record;
            save();
            const synced = send(game, round.score).then(() => { board = null; });
            return { ...result, synced, score: round.score, tickets: round.tickets };
        },

        /** Same shape the server table had: { games: { id: { top, metrics, tickets } }, overall }. Null when OpenGame cannot be reached. */
        async fetchBoard(force = false) {
            if (board && Date.now() - boardAt < (force ? 5_000 : 30_000)) return board;
            await started;
            const games = {};
            let any = false;
            await Promise.all(OG_BOARDS.map(async id => {
                try {
                    const r = await og.leaderboard(id).top({ limit: 10 });
                    if (!r.ok) return;
                    any = true;
                    games[id] = {
                        top: (r.value.entries || []).map(e => ({ handle: e.name || "Player", score: e.score, t: e.createdAt ? Date.parse(e.createdAt) / 1000 : 0, me: !!e.isMe })),
                        metrics: {}, tickets: []
                    };
                } catch { /* leave this game out */ }
            }));
            if (!any) { online = false; return board; }
            online = true;
            board = { games, overall: [], noOverall: true };
            boardAt = Date.now();
            return board;
        },

        /** Tell OpenGame the first playable frame is up. */
        ready() { started.then(() => og.ready()); }
    };
}
void GAMES;
