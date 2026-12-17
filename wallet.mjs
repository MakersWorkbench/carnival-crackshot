// The ticket wallet and the prize collection. Pure functions shared by the leaderboard server and the
// browser (which uses them on its own only in builds with no server of ours, such as the OpenGame build).
//
// Tickets earned are never stored twice: they are the tickets in the player's per-game records, which the
// server builds from rounds it has checked itself. Everything else is a ledger entry:
//   { at, kind: "spend" | "stake" | "win", source, amount }   amount is negative for spend and stake.
// Balance = tickets earned in rounds + the sum of every ledger entry.
// Counter prizes owned are counts by id: { candy_apple: 1, extra_bbs: 3 }.
import {menu,sellSnack} from "./snack-shop.mjs";
import { totals, GAMES } from "./stats.mjs";
import { COUNTER_BY_ID, cannotBuy } from "./prizes.mjs";
import { ARCADE } from "./arcade.mjs";

export const LOG_SIZE = 30;

// The CC Token Pusher (coin-pusher.js) is the one ticket game whose result the browser works out: its
// physics are the game. What keeps it honest enough: tokens are bought only here, one ticket for four, and
// the pusher can never have paid a player more than they have put into it plus PUSHER.slack tickets. The
// machine pays back 75-97% over a long run, so an honest player meets that cap only after rare luck, and a
// cheater can take no more than `slack` tickets out of it, ever.
export const PUSHER = Object.freeze({ source: "pusher", perTicket: 4, slack: 100, maxCashout: 250 });

/** { earned, balance, spent, staked, won, pusher, items } from the records, the ledger totals and the items owned. */
import { MACHINES, resolveGame } from "./big-top.mjs";
export function walletOf(records, ledger, items = {}) {
    const earned = totals(records || {}).tickets;
    const pusher = { staked: ledger.pusher?.staked || 0, won: ledger.pusher?.won || 0 };
    return { serial:ledger.serial??0, pending:ledger.pending??null, pot: ledger.pot ?? 20, earned, balance: earned + (ledger.sum || 0), spent: ledger.spent || 0, staked: ledger.staked || 0, won: ledger.won || 0, pusher, items };
}

/** Running totals for a list of ledger entries, added to `base` (the totals of entries no longer kept) if given. */
export function sumLedger(entries, base = null) {
    const out = { serial:base?.serial??0,pending:base?.pending??null,pot: base?.pot ?? 20, sum: base?.sum || 0, spent: base?.spent || 0, staked: base?.staked || 0, won: base?.won || 0,
        pusher: { staked: base?.pusher?.staked || 0, won: base?.pusher?.won || 0 } };
    for (const e of entries) {
        out.sum += e.amount;
        if(Object.hasOwn(MACHINES,e.source)){out.serial++;out.pending=e.kind==="stake"?e.source:null;}
        if(e.source==="chase" && e.kind==="win" && e.amount<=8) out.pot=Math.min(60,out.pot+1);
        if(e.source==="chase" && e.kind==="win" && e.amount>8) out.pot=20;
        if (e.kind === "spend") out.spent -= e.amount;
        else if (e.kind === "stake") out.staked -= e.amount;
        else if (e.kind === "win") out.won += e.amount;
        if (e.source === PUSHER.source && e.kind === "stake") out.pusher.staked -= e.amount;
        else if (e.source === PUSHER.source && e.kind === "win") out.pusher.won += e.amount;
    }
    return out;
}

/** One ticket into the pusher: four tokens. state: { balance }. Returns { error } or { entries, outcome: { tokens } }. */
export function pusherBuy(state, now = Date.now()) {
    if (!(state.balance >= 1)) return { error: "You need a ticket to buy tokens" };
    return { entries: [{ at: now, kind: "stake", source: PUSHER.source, amount: -1 }], outcome: { tokens: PUSHER.perTicket } };
}

/**
 * Tickets the pusher's dispenser printed, paid into the wallet. state: { pusher: { staked, won } }.
 * Pays what the cap allows; outcome.tickets is what was paid, outcome.refused what the cap held back.
 */
export function pusherCashout(state, tickets, now = Date.now()) {
    if (!Number.isSafeInteger(tickets) || tickets < 1 || tickets > PUSHER.maxCashout) return { error: "bad ticket count" };
    const p = state.pusher || { staked: 0, won: 0 };
    const paid = Math.max(0, Math.min(tickets, p.staked + PUSHER.slack - p.won));
    return { entries: paid ? [{ at: now, kind: "win", source: PUSHER.source, amount: paid }] : [], outcome: { tickets: paid, refused: tickets - paid } };
}

/** The pusher's routes in one: action "buy" or "cashout". */
export function pusherMove(state, action, tickets, now = Date.now()) {
    if (action === "buy") return pusherBuy(state, now);
    if (action === "cashout") return pusherCashout(state, tickets, now);
    return { error: "unknown action" };
}

/**
 * Ledger entries for the Tickets tab, newest first, with runs of the same ticket-game stake or win folded into
 * one line ("−12 CC Token Pusher"), so a pusher session does not push everything else off the list.
 */
export function foldLog(entries, gap = 30 * 60_000) {
    const out = [];
    for (const e of [...entries].sort((a, b) => b.at - a.at)) {
        if(e.amount===0)continue;
        const prev = out[out.length - 1];
        if (prev && (e.kind === "stake" || e.kind === "win") && prev.kind === e.kind && prev.source === e.source && prev.first - e.at < gap) {
            prev.amount += e.amount; prev.first = e.at;
        } else out.push({ ...e, first: e.at });
    }
    return out.map(({ first, ...e }) => e);
}

/** Buying a counter prize. state: { balance, items }. Returns { error } or { entries, item }. */
export function spend(state, itemId, now = Date.now()) {
    const food=sellSnack(state,itemId,now);
    if(food)return food;
    const problem = cannotBuy(itemId, state.items || {}, state.balance);
    if (problem) return { error: problem };
    const prize = COUNTER_BY_ID[itemId];
    return { entries: [{ at: now, kind: "spend", source: itemId, amount: -prize.price }], item: itemId };
}

/**
 * One play of a ticket game. The outcome is decided here, never by the browser: `random` is the
 * server's random source (a function returning 0..1), `input` the player's choice (where to drop).
 * Returns { error } or { entries, outcome } where outcome is what the browser plays out.
 */
export function playArcade(state, game, input, random = Math.random, now = Date.now()) {
    const top=Object.hasOwn(MACHINES,game);
    const machine = top ? MACHINES[game] : Object.hasOwn(ARCADE, game) ? ARCADE[game] : null;
    if (!machine) return { error: "unknown game" };
    if(top && input?.start!==true){
        if(!state.serial || input?.serial!==state.serial || state.pending!==game)return {error:"Round closed"};
        const outcome=resolveGame(game,input,random,state.pot);
        if(!outcome)return {error:"Invalid play"};
        const extra=outcome.extraStake??((outcome.seats??1)-1)*machine.stake;
        if(extra>state.balance)return {error:outcome.extraStake?"You need "+(extra-state.balance)+" more tickets for that drum":"Not enough tickets for extra stations"};
        const entries=extra?[{at:now,kind:"stake",source:game,amount:-extra}]:[];
        entries.push({at:now,kind:"win",source:game,amount:outcome.tickets});
        // a claw machine wins the plush itself: every store adds `item` to the player's prizes
        return outcome.prize?{entries,outcome,item:outcome.prize}:{entries,outcome};
    }
    if (state.balance < machine.stake) return { error: "You need " + (machine.stake - state.balance) + " more tickets to play" };
    if(top)return {entries:[{at:now,kind:"stake",source:game,amount:-machine.stake}],outcome:{serial:(state.serial??0)+1,pot:state.pot??20}};
    const outcome = machine.play(random, input || {});
    if(!outcome)return {error:"Invalid play"};
    const entries = [{ at: now, kind: "stake", source: game, amount: -machine.stake }];
    if (outcome.tickets > 0) entries.push({ at: now, kind: "win", source: game, amount: outcome.tickets });
    return { entries, outcome };
}

/** A ledger entry or a round as one line of the Tickets tab: "+10 Ski Slopes, Hard", "−50 Candy apple". */
export function entryText(e) {
    const sign = e.amount >= 0 ? "+" : "−", n = Math.abs(e.amount).toLocaleString("en-US");
    if (e.kind === "spend") return sign + n + " " + (COUNTER_BY_ID[e.source]?.name || menu.find(s=>s.id===e.source)?.name || e.source);
    if (e.kind === "stake" || e.kind === "win") return sign + n + " " + (e.source === PUSHER.source ? "CC Token Pusher" : MACHINES[e.source]?.title || ARCADE[e.source]?.title || e.source) + (e.kind === "stake" ? "" : " win");
    if (e.kind === "round") return sign + n + " " + (GAMES[e.source]?.name || e.source) + (e.level ? ", " + e.level[0].toUpperCase() + e.level.slice(1) : "");
    return sign + n;
}
