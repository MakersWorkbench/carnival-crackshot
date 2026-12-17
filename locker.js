// The Prize Locker: the player's stuffies, counter prizes, tickets and profile, on the shared card.
// Open it with Tab, the BAG button on touch, or Y on a pad, anywhere on the midway outside a round.
// No DOM here: each tab returns rows for booth.js paintRows, the same shape as scorecard.js plus
//   faint: true      a thing not won yet, drawn pale
//   button: { text, onClick, disabled, title }      a button at the end of the row
//   form: { placeholder, button, onSubmit(text) -> Promise<string> }      a text box and a button
//   img, locked: a picture at the start of the row (locked draws it as a black silhouette)
//   pick: true      the strip naming the picked tile; it stays at the top while the grid scrolls
// and one more row type, the picture grid:
//   { type: "shelves", groups: [{ title, items: [{ img, count, earned, title, selected, onClick }] }] }
// Stuffies and prizes not won yet are black silhouettes; the count under each picture is how many you have.
// Buying asks twice: the first click turns the button into "Trade 600?", the second buys.
// Design: Vault/Project/Prizes, tickets and prestige design.md, sections 4 and 9.
import { BOOTHS, CLAW_BY_ID, CLAW_MACHINES, COUNTER, COUNTER_BY_ID, LEVEL_NAMES, STUFFIES, STUFFIE_BY_ID, cannotBuy, levelText } from "./prizes.mjs";
import { artUrl } from "./prize-art.mjs";
import { entryText } from "./wallet.mjs";
import { profileOf, TIER_NAMES } from "./prestige.mjs";
import { boardCounts, lockerRecordRows } from "./scorecard.js";

const head = text => ({ type: "head", text });
const row = (label, value, extra = {}) => ({ type: "row", label, value: value === "" ? "" : String(value), ...extra });
const n = v => (v || 0).toLocaleString("en-US");
const when = at => {
    if (!at) return "";
    const s = (Date.now() - at) / 1000;
    return s < 90 ? "just now" : s < 3600 ? Math.round(s / 60) + " min ago" : s < 86400 ? Math.round(s / 3600) + " h ago" : new Date(at).toLocaleDateString();
};

// Both Settings and Profile use the same key. Reveal it only for the current visit to the card.
export function lockerKeyRows(scores, { repaint, onSwitch = () => {} }) {
    let shown = false, notice = "";
    return () => {
        const key = scores.lockerKey;
        if (!key) return [row("Locker keys work on carnivalcrackshot.xyz", "", { dim: true })];
        return [
            row("Use your Locker key to bring your account, tickets, and prizes to another browser. Keep it private.", ""),
            shown ? row("", "", { key, keyLabel: "Your Locker key" })
                : row("", "", { button: { text: "Show my Locker key", onClick: () => { shown = true; repaint(); } } }),
            row("Have a key from another device?", "", {
                form: {
                    label: "Locker key from another device", placeholder: "XXXXX-XXXXX-…", button: "Use key",
                    async onSubmit(text) {
                        const result = await scores.useLockerKey(text);
                        if (!result.ok) return result.error;
                        shown = false;
                        notice = "Welcome back, " + result.handle + "!";
                        onSwitch();
                        repaint();
                        return "";
                    }
                }
            }),
            ...(notice ? [row(notice, "", { status: true })] : [])
        ];
    };
}

/**
 * The Locker's tabs for showPanel. `scores` is the scoreboard (scoreboard.js or og-scoreboard.js),
 * `repaint()` redraws the open tab, `sfx(name)` plays a card sound.
 */
export function lockerTabs(scores, { repaint, sfx = () => { } }) {
    let note = null, confirm = null, loading = null, pickStuffie = null, pickPrize = null;
    const keyRows = lockerKeyRows(scores, { repaint, onSwitch: () => { note = null; } });
    const fullName = s => s.color ? s.name + ", " + s.color : s.name;
    // The wallet as last sent by the server; fetched once each time the Locker opens.
    const refresh = () => loading ||= scores.refreshAccount().then(r => { if (!r.ok) note = r.error; return r; }).finally(() => { loading = null; });
    refresh().then(() => repaint());
    const wallet = () => scores.account?.wallet || null;
    const notice = rows => {
        if (note) rows.unshift(row(note, "", { dim: true }));
        else if (!wallet()) rows.unshift(row("Fetching your locker…", "", { dim: true }));
        return rows;
    };

    function stuffieRows() {
        const owned = profileOf(scores.records(), wallet()).stuffies;
        const kinds = Object.keys(owned).length, won = Object.values(owned).reduce((a, b) => a + b, 0);
        const rows = [row(kinds + " of " + STUFFIES.length + " collected", n(won) + " won")];
        const s = STUFFIE_BY_ID[pickStuffie];
        if (s) {
            const k = owned[s.id] || 0;
            rows.push(row(fullName(s), k ? "Won " + k + "×" : "Not won yet", {
                pick: true, img: artUrl(s.id), locked: !k,
                note: BOOTHS[s.game].title + " · " + LEVEL_NAMES[s.level] + " · " + levelText(s.game, s.level)
            }));
        } else rows.push(row("Pick a stuffie to see its name and where to win it.", "", { pick: true }));
        const groups = Object.entries(BOOTHS).map(([game, booth]) => ({
            title: booth.title,
            items: STUFFIES.filter(t => t.game === game).map(t => {
                const k = owned[t.id] || 0;
                return {
                    img: artUrl(t.id), earned: k > 0, count: k ? k + "×" : "–", title: fullName(t), selected: t.id === pickStuffie,
                    onClick: () => { pickStuffie = t.id; repaint(); }
                };
            })
        }));
        rows.push({ type: "shelves", groups });
        return notice(rows);
    }

    async function buy(prize) {
        if (confirm !== prize.id) { confirm = prize.id; repaint(); return; }
        confirm = null;
        const r = await scores.buy(prize.id);
        note = r.ok ? null : r.error;
        if (r.ok) { sfx("ticketPrint"); note = null; }
        repaint();
    }
    function prizeRows() {
        const w = wallet(), items = w?.items || {}, balance = w?.balance ?? 0;
        const rows = [row("Tickets to trade", n(balance))];
        const prize = COUNTER_BY_ID[pickPrize];
        if (prize) {
            const have = items[prize.id] || 0, why = w ? cannotBuy(prize.id, items, balance) : "Fetching your locker";
            const extra = { pick: true, img: artUrl(prize.id), locked: !have, note: prize.blurb };
            if (have && !prize.repeat) extra.tag = prize.usable ? "YOURS · USABLE" : "YOURS";
            else extra.button = {
                text: confirm === prize.id ? "Trade " + n(prize.price) + "?" : "Trade",
                disabled: !!why, title: why || "Trade " + n(prize.price) + " tickets for the " + prize.name,
                onClick: () => buy(prize)
            };
            if (prize.repeat && have) extra.tag = have + "×";
            rows.push(row(prize.name, n(prize.price) + " tickets", extra));
        } else if (CLAW_BY_ID[pickPrize]) {
            // claw machine plush are won at the machine, never traded for
            const p = CLAW_BY_ID[pickPrize], have = items[p.id] || 0;
            rows.push(row(p.name, have ? "Won " + have + "×" : "Not won yet", {
                pick: true, img: artUrl(p.id), locked: !have, note: "Win it at the " + p.theme + " claw machine · it can't be traded for"
            }));
        } else rows.push(row("Pick a prize to see it and trade your tickets for it.", "", { pick: true }));
        const tile = p => {
            const have = items[p.id] || 0;
            return {
                img: artUrl(p.id), earned: have > 0, count: have ? have + "×" : n(p.price), title: p.name + " · " + n(p.price) + " tickets",
                selected: p.id === pickPrize, onClick: () => { if (pickPrize !== p.id) confirm = null; pickPrize = p.id; repaint(); }
            };
        };
        rows.push({ type: "shelves", groups: [
            { title: "Prizes", items: COUNTER.filter(p => !p.rare).map(tile) },
            { title: "Rare prizes · 1,000 tickets and up", items: COUNTER.filter(p => p.rare).map(tile) },
            ...CLAW_MACHINES.map(m => ({ title: "Claw Machine · " + m.theme, items: m.prizes.map(p => {
                const have = items[p.id] || 0;
                return {
                    img: artUrl(p.id), earned: have > 0, count: have ? have + "×" : "Win it", title: p.name + " · won at the " + m.theme + " claw machine",
                    selected: p.id === pickPrize, onClick: () => { confirm = null; pickPrize = p.id; repaint(); }
                };
            }) }))
        ] });
        return notice(rows);
    }

    function ticketRows() {
        const w = wallet();
        const rows = [row("On hand", n(w?.balance)), row("Earned at the booths", n(w?.earned)), row("Traded for prizes", n(w?.spent))];
        if (w?.staked) rows.push(row("Played in ticket games", n(w.staked)), row("Won in ticket games", n(w.won)));
        rows.push(head("Latest"));
        const log = scores.account?.log || [];
        if (!log.length) rows.push(row("Nothing yet. Win a level at any booth for tickets.", "", { dim: true }));
        for (const e of log.slice(0, 20)) rows.push(row(entryText(e), "", { note: when(e.at) }));
        return notice(rows);
    }

    async function profileRows() {
        const board = await scores.fetchBoard(false).catch(() => null);
        const p = profileOf(scores.records(), wallet(), board, scores.handle);
        const rows = [row(scores.handle || "No handle yet", p.rank, { tag: p.points + " / " + p.maxPoints + " pts" })];
        if (p.nextRank) rows.push(row("Next rank: " + p.nextRank, p.toNext + (p.toNext === 1 ? " point to go" : " points to go"), { note: Math.round(p.progress * 100) + "% of the way" }));
        rows.push(head("Milestones"));
        for (const m of p.milestones) rows.push(row(m.label, n(m.value), {
            note: m.next === null ? "all tiers" : "next at " + n(m.next),
            ...(m.tier ? { tag: TIER_NAMES[m.tier].toUpperCase() } : { faint: true })
        }));
        rows.push(head("Totals"));
        rows.push(row("Rounds played", n(p.rounds)), row("Stuffies won", n(p.stuffieTotal)), row("Tickets earned", n(p.earned)));
        const lbs = Object.entries(scores.records()).map(([game, record]) => boardCounts(game, record, board));
        rows.push(row("Times on a leaderboard", n(lbs.reduce((a, b) => a + b.on, 0)), { note: "every game, each time you got onto its top 10" }),
            row("Times at #1", n(lbs.reduce((a, b) => a + b.one, 0)), { note: "taking the top spot again after being bumped counts again" }));
        rows.push(head("Locker key"), ...keyRows());
        return notice(rows);
    }

    return [
        { id: "stuffies", label: "Stuffies", rows: async () => stuffieRows() },
        { id: "prizes", label: "Prizes", rows: async () => prizeRows() },
        { id: "records", label: "Records", rows: async () => lockerRecordRows(scores.records(), await scores.fetchBoard(false).catch(() => null), scores.handle) },
        { id: "tickets", label: "Tickets", rows: async () => ticketRows() },
        { id: "profile", label: "Profile", rows: profileRows }
    ];
}
