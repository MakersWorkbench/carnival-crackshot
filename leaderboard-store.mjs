// Where player handles and their records live. Two interchangeable stores:
//  - postgresStore: Railway Postgres (DATABASE_URL). Used in production.
//  - fileStore: one JSON file (or memory only), for local development and tests.
// Both expose claim / submit / board / account / byToken, and both fold rounds with applyRound from
// stats.mjs, so a player's server record is built exactly like their local one.
// account() reads a player's records, ticket wallet and prizes, and can change the wallet in the same
// step (buying a prize, a ticket-game play): the change sees the balance as it is at that moment and
// nothing else can touch that player until it is saved, so a double click cannot spend twice.
import { readFileSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { GAME_IDS, addSums, applyRound, boardPlace, noteBoardMove, rankGame, totals } from "./stats.mjs";
import { awardFor } from "./prizes.mjs";
import { MACHINES } from "./big-top.mjs";
import { walletOf, sumLedger, foldLog, LOG_SIZE } from "./wallet.mjs";

const keyOf = handle => handle.toLowerCase();
const roundLine = (at, game, round) => ({ at, kind: "round", source: game, amount: round.tickets || 0, level: awardFor(game, round)?.level || "" });
const newest = log => log.sort((a, b) => b.at - a.at).slice(0, LOG_SIZE);
// Enough recent ledger entries that, folded (a pusher session is many one-ticket stakes), they still fill the log.
const LOG_READ = LOG_SIZE * 10;

// Runs `change` (or nothing) against a player's current state. change(state) gets
// { records, balance, items, ... } and returns { error } or { entries, item?, ...result }.
function applyChange(state, change) {
    if (!change) return { ok: true };
    const out = change(state);
    if (!out || out.error) return { error: out?.error || "refused" };
    return { ok: true, out };
}

function buildBoard(players, limit = 10) {
    // players: [{ display, records: { game: record } }]
    const games = {};
    for (const game of GAME_IDS) {
        const rows = players.filter(p => p.records[game]).map(p => ({ handle: p.display, record: p.records[game] }));
        games[game] = { players: rows.length, ...rankGame(game, rows, limit) };
    }
    const overall = players.map(p => ({ handle: p.display, ...totals(p.records) }))
        .filter(p => p.rounds > 0)
        .sort((a, b) => b.points - a.points || a.handle.localeCompare(b.handle)).slice(0, limit);
    return { games, overall, players: players.length };
}

export function fileStore(file = null) {
    let data = { players: {} };
    if (file) {
        try { data = JSON.parse(readFileSync(file, "utf8")); } catch { /* first run */ }
    }
    // This store's round log has no stats, so records from before all-time totals (record.sum) start counting now.
    for (const player of Object.values(data.players)) for (const record of Object.values(player.records || {})) record.sum ||= {};
    let timer = null;
    function persist() {
        if (!file || timer) return;
        timer = setTimeout(() => {
            timer = null;
            try {
                mkdirSync(dirname(file), { recursive: true });
                writeFileSync(file + ".tmp", JSON.stringify(data));
                renameSync(file + ".tmp", file);
            } catch (error) { console.error("Could not save the leaderboard file", error.message); }
        }, 250);
        timer.unref?.();
    }
    return {
        kind: file ? "file" : "memory",
        async claim(handle, hash) {
            const key = keyOf(handle), found = Object.hasOwn(data.players, key) ? data.players[key] : null;
            if (found) return found.hash === hash ? "ok" : "taken";
            data.players[key] = { display: handle, hash, records: {}, entries: [], items: {}, rounds: [] };
            persist();
            return "created";
        },
        async submit(handle, hash, game, round) {
            const key = keyOf(handle), player = Object.hasOwn(data.players, key) ? data.players[key] : null;
            if (!player || player.hash !== hash) return null;
            const others = Object.values(data.players).filter(p => p !== player).map(p => p.records[game]?.top?.[0]);
            const before = boardPlace(player.records[game]?.top?.[0], others);
            const result = applyRound(player.records[game], game, round);
            result.board = noteBoardMove(result.record, before, boardPlace(result.record.top[0], others));
            player.records[game] = result.record;
            (player.rounds ||= []).push(roundLine(Date.now(), game, round));
            if (player.rounds.length > LOG_SIZE) player.rounds.splice(0, player.rounds.length - LOG_SIZE);
            persist();
            return result;
        },
        async account(handle, hash, change) {
            const key = keyOf(handle), player = Object.hasOwn(data.players, key) ? data.players[key] : null;
            if (!player || player.hash !== hash) return null;
            player.entries ||= []; player.items ||= {};
            const state = () => ({ records: player.records, ...walletOf(player.records, sumLedger(player.entries), { ...player.items }) });
            const done = applyChange(state(), change);
            if (done.error) return { error: done.error };
            if (done.out) {
                player.entries.push(...done.out.entries);
                if (done.out.item) player.items[done.out.item] = (player.items[done.out.item] || 0) + 1;
                persist();
            }
            const { records, ...wallet } = state();
            return { records, wallet, log: newest([...foldLog(player.entries.slice(-LOG_READ)), ...(player.rounds || [])]), result: done.out || null };
        },
        async byToken(hash) {
            return Object.values(data.players).filter(p => p.hash === hash).map(p => p.display);
        },
        async board(limit) { return buildBoard(Object.values(data.players), limit); },
        async close() { clearTimeout(timer); }
    };
}

export async function postgresStore(url) {
    const { default: pg } = await import("pg");
    const local = /localhost|127\.0\.0\.1/.test(url);
    const pool = new pg.Pool({ connectionString: url, max: 6, ssl: local ? false : { rejectUnauthorized: false } });
    await pool.query(`
        create table if not exists players (
            key text primary key, display text not null, token_hash text not null, created_at timestamptz not null default now());
        create table if not exists records (
            key text not null references players(key), game text not null, record jsonb not null,
            updated_at timestamptz not null default now(), primary key (key, game));
        create table if not exists rounds (
            id bigserial primary key, key text not null references players(key), game text not null,
            score integer not null, tickets integer not null, stats jsonb not null, created_at timestamptz not null default now());
        create index if not exists rounds_game_score on rounds (game, score desc);
        create index if not exists rounds_key on rounds (key, id desc);
        create index if not exists players_token on players (token_hash);
        create table if not exists wallet_entries (
            id bigserial primary key, key text not null references players(key), kind text not null, source text not null,
            amount integer not null, created_at timestamptz not null default now());
        create index if not exists wallet_entries_key on wallet_entries (key, id desc);
        create table if not exists player_items (
            key text not null references players(key), item text not null, count integer not null,
            first_at timestamptz not null default now(), primary key (key, item));`);
    // All-time stat totals (record.sum) began 2026-12-12: records from before get theirs from the round history, once.
    const unsummed = await pool.query(
        "select r.key, r.game, r.stats from rounds r join records c on c.key=r.key and c.game=r.game where not (c.record ? 'sum')");
    const sums = new Map();
    for (const r of unsummed.rows) {
        const id = r.key + "\n" + r.game;
        if (!sums.has(id)) sums.set(id, {});
        addSums(sums.get(id), r.game, r.stats);
    }
    for (const [id, sum] of sums) {
        const [key, game] = id.split("\n");
        await pool.query("update records set record = record || jsonb_build_object('sum', $3::jsonb) where key=$1 and game=$2 and not (record ? 'sum')", [key, game, sum]);
    }
    await pool.query("update records set record = record || '{\"sum\":{}}'::jsonb where not (record ? 'sum')");
    return {
        kind: "postgres",
        async claim(handle, hash) {
            const key = keyOf(handle);
            const inserted = await pool.query(
                "insert into players (key, display, token_hash) values ($1,$2,$3) on conflict (key) do nothing returning key", [key, handle, hash]);
            if (inserted.rowCount) return "created";
            const found = await pool.query("select token_hash from players where key=$1", [key]);
            return found.rows[0]?.token_hash === hash ? "ok" : "taken";
        },
        async submit(handle, hash, game, round) {
            const key = keyOf(handle), client = await pool.connect();
            try {
                await client.query("begin");
                const player = await client.query("select token_hash from players where key=$1 for update", [key]);
                if (player.rows[0]?.token_hash !== hash) { await client.query("rollback"); return null; }
                const existing = await client.query("select record from records where key=$1 and game=$2 for update", [key, game]);
                const others = (await client.query("select record->'top'->0 as best from records where game=$1 and key<>$2", [game, key])).rows.map(r => r.best);
                const before = boardPlace(existing.rows[0]?.record?.top?.[0], others);
                const result = applyRound(existing.rows[0]?.record, game, round);
                result.board = noteBoardMove(result.record, before, boardPlace(result.record.top[0], others));
                await client.query(
                    `insert into records (key, game, record) values ($1,$2,$3)
                     on conflict (key, game) do update set record=excluded.record, updated_at=now()`, [key, game, result.record]);
                await client.query("insert into rounds (key, game, score, tickets, stats) values ($1,$2,$3,$4,$5)",
                    [key, game, round.score, round.tickets, round.stats]);
                await client.query("commit");
                return result;
            } catch (error) {
                await client.query("rollback").catch(() => {});
                throw error;
            } finally { client.release(); }
        },
        async account(handle, hash, change) {
            const key = keyOf(handle), client = await pool.connect();
            try {
                await client.query("begin");
                const player = await client.query("select token_hash from players where key=$1 for update", [key]);
                if (player.rows[0]?.token_hash !== hash) { await client.query("rollback"); return null; }
                const load = async () => {
                    const recs = await client.query("select game, record from records where key=$1", [key]);
                    const sums = await client.query(`select coalesce(sum(amount),0)::int as sum,
                        count(*) filter (where source=any($2::text[]))::int as serial,
                        (select case when kind='stake' then source end from wallet_entries where key=$1 and source=any($2::text[]) order by id desc limit 1) as pending,
                        least(60,20+count(*) filter (where source='chase' and kind='win' and amount<=8 and id >
                          (select coalesce(max(id),0) from wallet_entries where key=$1 and source='chase' and kind='win' and amount>8)))::int as pot,
                        coalesce(-sum(amount) filter (where kind='spend'),0)::int as spent,
                        coalesce(-sum(amount) filter (where kind='stake'),0)::int as staked,
                        coalesce(sum(amount) filter (where kind='win'),0)::int as won,
                        coalesce(-sum(amount) filter (where kind='stake' and source='pusher'),0)::int as pusher_staked,
                        coalesce(sum(amount) filter (where kind='win' and source='pusher'),0)::int as pusher_won
                        from wallet_entries where key=$1`, [key,Object.keys(MACHINES)]);
                    const owned = await client.query("select item, count from player_items where key=$1", [key]);
                    const records = Object.fromEntries(recs.rows.map(r => [r.game, r.record]));
                    const { pusher_staked, pusher_won, ...sum } = sums.rows[0];
                    return { records, ...walletOf(records, { ...sum, pusher: { staked: pusher_staked, won: pusher_won } }, Object.fromEntries(owned.rows.map(r => [r.item, r.count]))) };
                };
                const done = applyChange(await load(), change);
                if (done.error) { await client.query("rollback"); return { error: done.error }; }
                if (done.out) {
                    for (const e of done.out.entries)
                        await client.query("insert into wallet_entries (key, kind, source, amount) values ($1,$2,$3,$4)", [key, e.kind, e.source, e.amount]);
                    if (done.out.item) await client.query(
                        `insert into player_items (key, item, count) values ($1,$2,1)
                         on conflict (key, item) do update set count = player_items.count + 1`, [key, done.out.item]);
                }
                const { records, ...wallet } = await load();
                const entries = await client.query(
                    "select kind, source, amount, (extract(epoch from created_at)*1000)::bigint as at from wallet_entries where key=$1 order by id desc limit $2", [key, LOG_READ]);
                const rounds = await client.query(
                    "select game, score, tickets, stats, (extract(epoch from created_at)*1000)::bigint as at from rounds where key=$1 order by id desc limit $2", [key, LOG_SIZE]);
                await client.query("commit");
                const log = newest([...foldLog(entries.rows.map(e => ({ ...e, at: Number(e.at) }))),
                    ...rounds.rows.map(r => roundLine(Number(r.at), r.game, { score: r.score, stats: r.stats, tickets: r.tickets }))]);
                return { records, wallet, log, result: done.out || null };
            } catch (error) {
                await client.query("rollback").catch(() => {});
                throw error;
            } finally { client.release(); }
        },
        async byToken(hash) {
            const { rows } = await pool.query("select display from players where token_hash=$1 order by created_at limit 20", [hash]);
            return rows.map(r => r.display);
        },
        async board(limit) {
            const { rows } = await pool.query("select p.display, r.game, r.record from records r join players p on p.key = r.key");
            const byPlayer = new Map();
            for (const row of rows) {
                const entry = byPlayer.get(row.display) || { display: row.display, records: {} };
                entry.records[row.game] = row.record;
                byPlayer.set(row.display, entry);
            }
            return buildBoard([...byPlayer.values()], limit);
        },
        async close() { await pool.end(); }
    };
}

export async function openStore(env = process.env) {
    if (env.DATABASE_URL) return postgresStore(env.DATABASE_URL);
    return fileStore(env.LEADERBOARD_FILE || null);
}
