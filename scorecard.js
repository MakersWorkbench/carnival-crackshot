// Turns records and leaderboard tables into rows for the end-of-round card and the
// Hall of Fame board. No DOM here: every builder returns
//   [{ type: "head", text } | { type: "row", label, value, tag?, me? }]
import { BOARD_SIZE, GAMES, boardPlace, formats, personalRows, shownGames, sumStats, totals } from "./stats.mjs";
import { BOOTHS, LEVELS, LEVEL_NAMES, STUFFIE_BY_ID, levelText } from "./prizes.mjs";

const head = text => ({ type: "head", text });
const row = (label, value, extra = {}) => ({ type: "row", label, value: String(value), ...extra });
const pts = n => n.toLocaleString("en-US");
const winsText = wins => LEVELS.map(level => LEVEL_NAMES[level] + " " + pts(wins[level])).join(" · ");
const timesText = k => k === 1 ? "first time" : pts(k) + " times now";

/** A record's leaderboard counts. Records the server has not counted yet start from the place they hold now. */
export function boardCounts(game, record, board) {
    if (record?.lb) return record.lb;
    const best = record?.top?.[0], others = (board?.games?.[game]?.top || []).filter(e => !(best && e.score === best.s && e.t === best.t)).map(e => ({ s: e.score, t: e.t }));
    const place = board ? boardPlace(best, others) : -1;
    return { on: place >= 0 && place < BOARD_SIZE ? 1 : 0, one: place === 0 ? 1 : 0 };
}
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
    const award = flags.award;
    if (award) rows.push(row(LEVEL_NAMES[award.level] + " prize", award.color ? award.name + ", " + award.color : award.name, { tag: award.count === 1 ? "NEW STUFFIE" : "\u00d7" + award.count }));
    else if (BOOTHS[game]) rows.push(row("Prize", "None yet \u00b7 Easy at " + levelText(game, "easy"), { dim: true }));
    for (const [label, stat, fmt, metric] of def.round) {
        const v = values[stat];
        if (v === null || v === undefined) continue;
        rows.push(row(label, fmt === "text" ? v : formats[fmt](v), metric && flags.records.includes(metric) ? { tag: "NEW BEST" } : {}));
    }
    return rows;
}

/** Leaderboard tab. `board` is the server table or null when offline. */
export function leaderboardRows(game, board, me, record, move = null) {
    const def = GAMES[game], rows = [], list = board?.games?.[game];
    if (move?.tookTop) rows.push(row("You took #1 on this board!", timesText(move.one), { tag: "#1" }));
    else if (move?.madeBoard) rows.push(row("You made the top " + BOARD_SIZE + "!", timesText(move.on), { tag: "ON THE BOARD" }));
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
    if (BOOTHS[game]) {
        rows.push(head("Stuffies from this booth"));
        const owned = record.st || {};
        for (const level of LEVELS) {
            const ids = Object.values(STUFFIE_BY_ID).filter(s => s.game === game && s.level === level).map(s => s.id);
            for (const id of ids) rows.push(row(STUFFIE_BY_ID[id].name, owned[id] ? "\u00d7" + pts(owned[id]) : "not yet", { note: levelText(game, level), dim: !owned[id] }));
        }
    }
    return rows;
}

/**
 * The Locker's Records tab: your bests at every booth in one list. Each booth shows its high score (with when,
 * and your place if you are on its shared top list), the booth's own personal bests, the best prize level reached,
 * and rounds and tickets there. Booths not played yet are one faint line. `board` may be null (offline).
 */
export function lockerRecordRows(records, board, me = "") {
    const games = shownGames(), played = games.filter(g => records[g]?.rounds > 0), sum = totals(records);
    const wins = Object.fromEntries(LEVELS.map(level => [level, 0])), lbs = { on: 0, one: 0 };
    for (const game of played) {
        for (const [id, n] of Object.entries(records[game].st || {})) if (STUFFIE_BY_ID[id]) wins[STUFFIE_BY_ID[id].level] += n;
        const lb = boardCounts(game, records[game], board);
        lbs.on += lb.on; lbs.one += lb.one;
    }
    const rows = [head("Every booth"),
        row("Booths played", played.length + " of " + games.length),
        row("Rounds played", pts(sum.rounds)),
        row("Points scored", pts(sum.points), { note: "every round's score added up" }),
        row("Tickets won", pts(sum.tickets)),
        row("Prize wins", pts(LEVELS.reduce((a, level) => a + wins[level], 0)), { note: winsText(wins) }),
        row("Times on a leaderboard", pts(lbs.on), { note: "getting back on after being bumped off counts again" }),
        row("Times at #1", pts(lbs.one), { note: "taking #1 back counts again", ...(lbs.one ? { tag: "👑 ×" + pts(lbs.one) } : {}) })];
    for (const game of games) {
        const record = records[game], def = GAMES[game];
        rows.push(head(def.name));
        if (!record?.rounds) { rows.push(row("Not played yet", "—", { faint: true })); continue; }
        const best = record.top[0], top = board?.games?.[game]?.top || [];
        const place = top.findIndex(e => e.me || (me && e.handle.toLowerCase() === me.toLowerCase()));
        rows.push(row("High score", best ? pts(best.s) + " pts" : "—", { note: best ? ago(best.t) : "", ...(place >= 0 ? { tag: "#" + (place + 1) + " ON THE BOARD" } : {}) }));
        const lb = boardCounts(game, record, board);
        rows.push(row("Times on the leaderboard", pts(lb.on), { note: "times at #1: " + pts(lb.one), faint: !lb.on, ...(lb.one ? { tag: "👑 ×" + pts(lb.one) } : {}) }));
        for (const r of personalRows(game, record)) if (r.text !== "—") rows.push(row(r.label, r.text));
        if (BOOTHS[game]) {
            const st = record.st || {}, reached = [...LEVELS].reverse().find(level => Object.values(STUFFIE_BY_ID).some(s => s.game === game && s.level === level && st[s.id] > 0));
            rows.push(row("Best prize level", reached ? LEVEL_NAMES[reached] : "none yet", { note: reached ? levelText(game, reached) : "", faint: !reached }));
        }
        rows.push(row("Rounds played", pts(record.rounds), def.ticketsMax > 0 ? { note: pts(record.tickets) + " tickets won here" } : {}));
        rows.push(row("Points scored", pts(record.points), { note: "all rounds added up" }));
        if (BOOTHS[game]) {
            const wins = Object.fromEntries(LEVELS.map(level => [level, 0]));
            for (const [id, n] of Object.entries(record.st || {})) if (STUFFIE_BY_ID[id]?.game === game) wins[STUFFIE_BY_ID[id].level] += n;
            rows.push(row("Prize wins", pts(LEVELS.reduce((a, level) => a + wins[level], 0)), { note: winsText(wins) }));
        }
        if (record.sum) for (const [label, stat] of sumStats(game)) rows.push(row(label + ", all time", pts(record.sum[stat] || 0)));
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
