// Release-preview scoreboard: same interface as scoreboard.js, but the shared leaderboards live on
// OpenGame (og.leaderboard) instead of our own server. One board per game, declared in opengame.json.
// Personal records stay in localStorage exactly as before. Nothing here may block play: every
// OpenGame call resolves to { ok, ... } and a failure just means the board shows as offline.
import { og } from "@opengamehq/sdk";
import { GAMES, GAME_IDS, applyRound, checkHandle, cleanHandle, emptyRecord, ticketsFor, totals } from "./stats.mjs";
import { awardFor } from "./prizes.mjs";
import { walletOf, sumLedger, foldLog, spend, playArcade, pusherMove, LOG_SIZE } from "./wallet.mjs";

const playerKey = "carnival-crackshot.player.v1";
const recordsKey = handle => "carnival-crackshot.stats.v1." + handle.toLowerCase();
// This build has no server of ours, so the ticket wallet is kept on this device: { entries, items, rounds, base },
// where base is the running totals of entries too old to keep (so trimming the list never changes the balance).
const walletKey = handle => "carnival-crackshot.og-wallet.v1." + handle.toLowerCase();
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
    let ledger = player ? read(walletKey(player.handle), { entries: [], items: {}, rounds: [] }) : null;
    const view = () => {
        const wallet = walletOf(records, sumLedger(ledger.entries, ledger.base), { ...ledger.items });
        const log = [...foldLog(ledger.entries), ...ledger.rounds].sort((a, b) => b.at - a.at).slice(0, LOG_SIZE);
        return { wallet, log, at: Date.now() };
    };
    const change = make => {
        if (!player) return { ok: false, error: "Pick a handle first" };
        const out = make({ records, ...view().wallet });
        if (out.error) return { ok: false, error: out.error };
        ledger.entries.push(...out.entries);
        if (out.item) ledger.items[out.item] = (ledger.items[out.item] || 0) + 1;
        if (ledger.entries.length > 500) ledger.base = sumLedger(ledger.entries.splice(0, ledger.entries.length - 500), ledger.base);
        write(walletKey(player.handle), ledger);
        return { ok: true, ...view(), result: out };
    };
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
        get account() { return player ? view() : null; },
        get lockerKey() { return ""; },
        async refreshAccount() { return player ? { ok: true, ...view() } : { ok: false, error: "Pick a handle first" }; },
        async buy(itemId) { return change(state => spend(state, itemId)); },
        async playArcade(game, input = {}) { return change(state => playArcade(state, game, input)); },
        async pusher(action, tickets = 0) { return change(state => pusherMove(state, action, tickets)); },
        async useLockerKey() { return { ok: false, error: "Locker keys work on carnivalcrackshot.xyz" }; },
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
            ledger = read(walletKey(handle), { entries: [], items: {}, rounds: [] });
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
            ledger.rounds = [{ at: Date.now(), kind: "round", source: game, amount: round.tickets, level: awardFor(game, round)?.level || "" }, ...ledger.rounds].slice(0, LOG_SIZE);
            write(walletKey(player.handle), ledger);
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
