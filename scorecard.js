// Turns records and leaderboard tables into rows for the end-of-round card and the
// Hall of Fame board. No DOM here: every builder returns
//   [{ type: "head", text } | { type: "row", label, value, tag?, me? }]
import { GAMES, formats, personalRows, shownGames, totals } from "./stats.mjs";

const head = text => ({ type: "head", text });
const row = (label, value, extra = {}) => ({ type: "row", label, value: String(value), ...extra });
const pts = n => n.toLocaleString("en-US");
const ago = t => {
    if (!t) return "";
    const days = Math.floor((Date.now() / 1000 - t) / 86400);
    return days < 1 ? "today" : days === 1 ? "yesterday" : days < 30 ? days + " days ago" : new Date(t * 1000).toLocaleDateString();
};

/** This round: score, tickets, the game's own lines, with new records tagged. */
export function roundRows(game, round, flags) {
    const def = GAMES[game], values = { ...round.stats, ...round.extra }, rows = [];
    rows.push(row("Score", pts(round.score) + " pts", flags.newHigh ? { tag: "NEW HIGH SCORE" } : flags.rank >= 0 && flags.rank < 3 ? { tag: "TOP " + (flags.rank + 1) } : {}));
    if (def.ticketsMax > 0) rows.push(row("Tickets won", round.tickets));
    for (const [label, stat, fmt, metric] of def.round) {
        const v = values[stat];
        if (v === null || v === undefined) continue;
        rows.push(row(label, fmt === "text" ? v : formats[fmt](v), metric && flags.records.includes(metric) ? { tag: "NEW BEST" } : {}));
    }
    return rows;
}

/** Leaderboard tab. `board` is the server table or null when offline. */
export function leaderboardRows(game, board, me, record) {
    const def = GAMES[game], rows = [], list = board?.games?.[game];
    if (list) {
        rows.push(head("Top scores · all players"));
        if (!list.top.length) rows.push(row("No scores yet", "Be the first!"));
        list.top.slice(0, 10).forEach((e, i) => rows.push(row("#" + (i + 1) + "  " + e.handle, pts(e.score), { me: e.me || e.handle.toLowerCase() === me.toLowerCase(), note: ago(e.t) })));
        const leaders = def.metrics.filter(m => list.metrics[m.id]?.length);
        if (leaders.length) rows.push(head("Category leaders"));
        for (const m of leaders) {
            const best = list.metrics[m.id][0];
            rows.push(row(m.label, best.handle + " · " + formats[m.fmt](best.value), { me: best.handle.toLowerCase() === me.toLowerCase() }));
        }
        if (list.tickets?.length) rows.push(row("Most tickets won here", list.tickets[0].handle + " · " + pts(list.tickets[0].value)));
    } else {
        rows.push(head("Your best rounds · offline"));
        if (!record.top.length) rows.push(row("No rounds yet", "Take a turn!"));
        record.top.slice(0, 10).forEach((e, i) => rows.push(row("#" + (i + 1) + "  " + (me || "You"), pts(e.s), { me: true, note: ago(e.t) })));
        rows.push(row("The shared leaderboard could not be reached", "", { dim: true }));
    }
    return rows;
}

/** Records tab: the player's own bests, totals and ticket haul for one game. */
export function recordRows(game, record) {
    const rows = [head("Your records · " + GAMES[game].name)];
    for (const r of personalRows(game, record)) rows.push(row(r.label, r.text));
    rows.push(head("Career here"));
    rows.push(row("Rounds played", record.rounds));
    rows.push(row("Points scored", pts(record.points)));
    if (GAMES[game].ticketsMax > 0) rows.push(row("Tickets won", pts(record.tickets)));
    if (game === "football" && Object.keys(record.plush || {}).length) {
        rows.push(head("Your stadium plushies"));
        for (const [name, count] of Object.entries(record.plush)) rows.push(row(name, pts(count)));
    }
    return rows;
}

/** Hall of Fame: the overall board, then the top three of every game. */
export function hallRows(board, me, records) {
    const rows = [];
    if (board) {
        if (!board.noOverall) rows.push(head("Overall · lifetime points"));
        if (!board.noOverall && !board.overall.length) rows.push(row("No one has played yet", "Be the first!"));
        board.overall.slice(0, 10).forEach((p, i) => rows.push(row("#" + (i + 1) + "  " + p.handle, pts(p.points) + " pts · " + pts(p.tickets) + " 🎟", { me: p.handle.toLowerCase() === me.toLowerCase() })));
        for (const game of shownGames()) {
            rows.push(head(GAMES[game].name));
            const top = (board.games[game]?.top || []).slice(0, 3);
            if (!top.length) rows.push(row("—", "no scores yet", { dim: true }));
            top.forEach((e, i) => rows.push(row("#" + (i + 1) + "  " + e.handle, pts(e.score), { me: e.me || e.handle.toLowerCase() === me.toLowerCase() })));
        }
    } else {
        const sum = totals(records);
        rows.push(head("Your totals · offline"));
        rows.push(row("Points", pts(sum.points)), row("Tickets", pts(sum.tickets)), row("Rounds played", sum.rounds));
        rows.push(row("The shared leaderboard could not be reached", "", { dim: true }));
    }
    return rows;
}

/** Compact data for the 3D board texture: each game's top three. */
export function boardPanels(board) {
    return shownGames().map(id => ({
        id, name: GAMES[id].name,
        top: (board?.games?.[id]?.top || []).slice(0, 3).map(e => ({ handle: e.handle, text: pts(e.score) }))
    }));
}
