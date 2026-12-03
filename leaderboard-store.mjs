// Where player handles and their records live. Two interchangeable stores:
//  - postgresStore: Railway Postgres (DATABASE_URL). Used in production.
//  - fileStore: one JSON file (or memory only), for local development and tests.
// Both expose claim / submit / board, and both fold rounds with applyRound from
// stats.mjs, so a player's server record is built exactly like their local one.
import { readFileSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { GAME_IDS, applyRound, rankGame, totals } from "./stats.mjs";

const keyOf = handle => handle.toLowerCase();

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
            data.players[key] = { display: handle, hash, records: {} };
            persist();
            return "created";
        },
        async submit(handle, hash, game, round) {
            const key = keyOf(handle), player = Object.hasOwn(data.players, key) ? data.players[key] : null;
            if (!player || player.hash !== hash) return null;
            const result = applyRound(player.records[game], game, round);
            player.records[game] = result.record;
            persist();
            return result;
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
        create index if not exists rounds_game_score on rounds (game, score desc);`);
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
                const result = applyRound(existing.rows[0]?.record, game, round);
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
