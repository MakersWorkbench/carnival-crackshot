// Scorekeeping shared by the browser and the leaderboard server: what each game
// records, how a finished round is folded into a player's record, and what the
// server will accept. Pure functions only (no DOM, no storage, no network).
//
// A record is one player's history in one game:
//   { rounds, tickets, points, top: [{s: score, t: time}...], m: { metricId: { v, n } }, lb?: { on, one } }
// lb is kept by the server only (it needs everyone's scores): see noteBoardMove.
// sum: { stat: all-time total } for every countable stat the game reports (sumStats). Records from before
// 2026-12-12 get theirs from the server's round history (postgresStore), so it is only added to once it exists.
// `m` holds one running value per metric (best, sum, or sum with a count for averages).

import { awardFor, stuffiesOf, BOOTHS, LEVELS, LEVEL_TICKETS } from "./prizes.mjs";

import {limits as bingoLimits,validateBingo} from "./bingo.mjs";
export const GAME_IDS = ["mallard", "paper", "darts", "derby", "milk", "basket", "peg", "bottle", "fish", "critter", "ski", "hoops", "beaver", "football", "targetdarts", "griddarts","backroad","bombsaway","frogbog","dinedash","axemarks","soccerpunch","duckpin","broadside","luckyducks","onpoint","bingo","dunk"];
export const TOP_SIZE = 10;
// Every booth is on show in both builds; the OpenGame jam build has a leaderboard for each (release-preview.opengame.json).
export const shownGames = () => Object.keys(GAMES);

// Critter Crack Shot: burrows 50, rocks and the log 100, tree peeks, birds and leaping fish 150, the little squirrels 200.
// `small` (the squirrels) is optional so rounds saved before that tier still check out.
// A shot in the red centre of the bullseye adds a flat bonus on top of the critter's value.
export const CRITTER_BULL_BONUS = 50;
export const critterScore = (easy, standard, quick, bulls, small = 0) => 50 * easy + 100 * standard + 150 * quick + 200 * small + CRITTER_BULL_BONUS * bulls;

const int = n => Math.round(n).toLocaleString("en-US");
export const formats = {
    int,
    pct: n => Math.round(n) + "%",
    sec: n => n.toFixed(1) + "s",
    dec: n => (Math.round(n * 10) / 10).toString()
};

// agg: max / min keep the best round; sum totals every round; avg is the mean over
// the rounds that reported the stat. A stat of null (not applicable that round)
// is skipped, so "fewest BBs for a clear" ignores rounds that were not clears.
const m = (id, label, agg, stat, fmt = "int") => ({ id, label, agg, stat, fmt });

const dartRounds=[1,2,3,4,5];
export const GAMES = {
    backroad:{name:"Backroad Plinking",scoreMax:100000,ticketsMax:10,minSeconds:0,limits:{hits:2000,thrown:2000},metrics:[m("hits","Most hits","max","hits")],round:[["Hits","hits","int"],["Attempts","thrown","int"]]},
    frogbog:{name:"Frog Bog",scoreMax:36,ticketsMax:10,minSeconds:85,limits:{hits:36,thrown:150,bulls:36,tipped:150},metrics:[m("hits","Most frogs on pads","max","hits"),m("bulls","Most dead centres","max","bulls")],round:[["Frogs on pads","hits","int"],["Dead centres","bulls","int"],["Pads tipped","tipped","int"]]},
    duckpin:{name:"What The Duck?",scoreMax:3000,ticketsMax:10,minSeconds:0,limits:{bowling:300,thrown:30},metrics:[m("bowling","Best game","max","bowling")],round:[["Bowling score","bowling","int"],["Balls","thrown","int"]]},
    dunk:{name:"Dunk Unk",scoreMax:300,ticketsMax:10,minSeconds:0,limits:{hits:3,thrown:3},metrics:[m("hits","Most dunks","max","hits")],round:[["Dunks","hits","int"],["Baseballs","thrown","int"]]},
    bingo:{name:"Bingo Battle",scoreMax:1000,ticketsMax:10,minSeconds:0,limits:bingoLimits,metrics:[],round:[["Rolls","turns","int"],["Players","players","int"],["Outcome","prize","text"]]},
    broadside:{name:"Broadside",scoreMax:2700,ticketsMax:10,minSeconds:0,limits:{hits:20,ships:6,thrown:20},metrics:[m("ships","Most sunk","max","ships")],round:[["Ships sunk","ships","int"],["Hull hits","hits","int"],["Prizes","prize","text"]]},
    luckyducks:{name:"Lucky Ducks",scoreMax:8965,ticketsMax:10,minSeconds:0,limits:{ducks:60,best:300},metrics:[m("best","Best duck","max","best")],round:[["Ducks caught","ducks","int"],["Best duck","best","int"],["Prize","prize","text"]]},
    onpoint:{name:"On Point",scoreMax:115,ticketsMax:10,minSeconds:0,limits:{still:25,swing:25,cross:25,retreat:25,pop:15},metrics:[m("pop","Best finale","max","pop")],round:["still","swing","cross","retreat","pop"].map((key,i)=>[["Stationary","Swing","Crossing","Retreat","Pop-up"][i],key,"int"]).concat([["Prize","prize","text"]])},
    axemarks:{name:"Axe Marks The Spot",scoreMax:500,ticketsMax:10,minSeconds:40,limits:{hits:80,thrown:80,bulls:80},metrics:[m("hits","Most sticks","max","hits")],round:[["On target","hits","int"]]},
    soccerpunch:{name:"Soccer Punch",scoreMax:10800,ticketsMax:10,minSeconds:85,limits:{hits:60,thrown:60,base:180},metrics:[m("hits","Most goals","max","hits")],round:[["Goals","hits","int"]]},
    dinedash:{name:"Dine & Dash",scoreMax:600,ticketsMax:10,minSeconds:0,limits:{hits:10,thrown:10,cups:3},metrics:[m("hits","Most dishes","max","hits")],round:[["Dishes broken","hits","int"]]},
    bombsaway:{name:"Bombs Away",scoreMax:6300,ticketsMax:10,minSeconds:55,limits:{hits:100,thrown:100},metrics:[m("hits","Most hits","max","hits")],round:[["Hits","hits","int"],["Attempts","thrown","int"]]},
    griddarts:{name:"Pick 'N' Pierce",scoreMax:2500,ticketsMax:10,minSeconds:0,limits:{hits:25,thrown:25},metrics:[m("hits","Most scoring darts","max","hits")],round:[["Scoring darts","hits","int"],["Darts thrown","thrown","int"]]},
    targetdarts:{name:"Dapper Darts",scoreMax:900,ticketsMax:10,minSeconds:0,
        limits:{hits:15,thrown:15,bulls:15,...Object.fromEntries(dartRounds.flatMap(n=>[["round"+n,180],["dart"+n,60]]))},
        metrics:[m("hits","Most scoring darts","max","hits"),m("bulls","Most bullseyes","max","bulls"),...dartRounds.map(n=>m("round"+n,"Round "+n+" high score","max","round"+n))],
        round:[["Bullseyes","bulls","int"],["Scoring darts","hits","int"],...dartRounds.flatMap(n=>[["Round "+n,"round"+n,"int"],["Best dart, round "+n,"dart"+n,"int"]])]},
    football:{name:"Too Tired",scoreMax:110,ticketsMax:10,minSeconds:55,limits:{hits:110,thrown:110,lane:2},
        metrics:[m("hits","Most complete passes","max","hits")],round:[["Completions","hits","int"],["Pass attempts","thrown","int"],["Prize","prize","text"]]},
    beaver:{name:"Beat-A-Beaver",scoreMax:4000,ticketsMax:10,minSeconds:55,limits:{hits:400,thrown:400},metrics:[m("hits","Most beavers","max","hits")],round:[["Beavers","hits","int"],["Swings","thrown","int"],["Prize","prize","text"]]},
    ski:{name:"Ski Slopes",scoreMax:900,ticketsMax:10,minSeconds:3,limits:{hits:9,thrown:9},
        metrics:[m("hits","Most scoring balls","max","hits")],round:[["Scoring balls","hits","int"],["Balls played","thrown","int"],["Prize","prize","text"]]},
    // Hoopin': as many baskets as you can in one minute (2026-12-07; was three shots). Three balls cycle down the
    // return ramp, so about 20 shots a minute is the practical ceiling; 60 leaves room for a very quick hand.
    hoops:{name:"Hoopin'",scoreMax:6000,ticketsMax:10,minSeconds:55,limits:{hits:60,thrown:60},
        metrics:[m("hits","Most baskets","max","hits")],round:[["Baskets","hits","int"],["Shots","thrown","int"],["Prize","prize","text"]]},
    critter:{name:"Critter Crack Shot",scoreMax:15000,ticketsMax:10,minSeconds:55,
        limits:{hits:75,shots:10000,easy:75,standard:75,quick:75,small:75,bulls:75,accuracy:100},
        metrics:[m("hits","Most critters","max","hits"),m("bulls","Most bullseyes","max","bulls"),m("accuracy","Best accuracy","max","accuracy","pct")],
        round:[["Burrows · 50","easy","int"],["Rocks and logs · 100","standard","int"],["Trees, birds and fish · 150","quick","int"],["Little squirrels · 200","small","int"],["Bullseyes · +"+CRITTER_BULL_BONUS,"bulls","int"],["BBs fired","shots","int"],["Accuracy","accuracy","pct"]]},
    fish:{name:"Something's Fishy", scoreMax:10000,ticketsMax:10,minSeconds:55,limits:{hits:100,thrown:100},metrics:[m("hits","Most bowls","max","hits")],round:[["Bowls","hits","int"],["Throws","thrown","int"],["Prize","prize","text"]]},
    ...Object.fromEntries([["peg","Put A Ring On It"],["bottle","Bottle Wrangler"]].map(([id,name])=>[id,{name,scoreMax:15000,ticketsMax:10,minSeconds:55,limits:{hits:150,thrown:150,gold:7},metrics:[m("hits","Most ringers","max","hits")],round:[["Ringers","hits","int","hits"],["Throws","thrown","int"],["Prize","prize","text"]]}])),
    mallard: {
        name: "Mallard Lake", scoreMax: 4000, ticketsMax: 10, minSeconds: 6,
        limits: { ducks: 24, large: 24, medium: 24, small: 24, tiny: 24, accuracy: 100, streak: 24 },
        metrics: [
            m("ducks", "Most ducks in a round", "max", "ducks"),
            m("large", "Most Large ducks (10 pts) in a round", "max", "large"),
            m("medium", "Most Medium ducks (20 pts) in a round", "max", "medium"),
            m("small", "Most Small ducks (30 pts) in a round", "max", "small"),
            m("tiny", "Most Tiny ducks (40 pts) in a round", "max", "tiny"),
            m("streak", "Longest hit streak", "max", "streak"),
            m("accBest", "Best accuracy", "max", "accuracy", "pct"),
            m("accAvg", "Average accuracy", "avg", "accuracy", "pct"),
            m("ducksAll", "Ducks knocked down, all time", "sum", "ducks")
        ],
        // The end card's "this round" lines, in order: [label, stat, format, metric id to flag as a record]
        round: [["Ducks knocked down", "ducks", "int", "ducks"], ["Large ducks · 10", "large", "int", "large"],
            ["Medium ducks · 20", "medium", "int", "medium"], ["Small ducks · 30", "small", "int", "small"],
            ["Tiny ducks · 40", "tiny", "int", "tiny"], ["Longest streak", "streak", "int", "streak"],
            ["Accuracy", "accuracy", "pct", "accBest"]]
    },
    paper: {
        name: "Paper Punch", scoreMax: 1010, ticketsMax: 10, minSeconds: 6,
        limits: { percent: 100, cleared: 1, bbsClear: 200, secondsClear: 600, bbsLeft: 200 },
        metrics: [
            m("percent", "Highest percent of red punched", "max", "percent", "pct"),
            m("percentAvg", "Average percent punched", "avg", "percent", "pct"),
            m("cleared", "Sheets cleared (99%+)", "sum", "cleared"),
            m("bbs", "Fewest BBs for a clear (any shape)", "min", "bbsClear"),
            m("fast", "Fastest clear (any shape)", "min", "secondsClear", "sec")
        ],
        round: [["Red punched", "percent", "pct", "percent"], ["BBs used", "bbsUsed", "int"],
            ["Time", "seconds", "sec"], ["Fell away", "lost", "pct"]]
    },
    darts: {
        name: "Sky Pop", scoreMax: 60000, ticketsMax: 70, minSeconds: 55,
        limits: { popped: 400, streak: 400, black: 400, found: 60 },
        metrics: [
            m("popped", "Most balloons popped in a round", "max", "popped"),
            m("poppedAvg", "Average balloons per round", "avg", "popped", "dec"),
            m("streak", "Longest popping streak", "max", "streak"),
            m("poppedAll", "Balloons popped, all time", "sum", "popped"),
            m("found", "Hidden tickets found, all time", "sum", "found")
        ],
        round: [["Balloons popped", "popped", "int", "popped"], ["Longest streak", "streak", "int", "streak"],
            ["Black balloons", "black", "int"], ["Hidden tickets found", "found", "int"]]
    },
    derby: {
        name: "Splash & Dash", scoreMax: 1500, ticketsMax: 10, minSeconds: 8,
        limits: { won: 1, winPct: 100, accuracy: 100, progress: 100, winSeconds: 600 },
        metrics: [
            m("wins", "Races won", "sum", "won"),
            m("winRate", "Win rate", "avg", "winPct", "pct"),
            m("accAvg", "Average accuracy", "avg", "accuracy", "pct"),
            m("accBest", "Best accuracy", "max", "accuracy", "pct"),
            m("fast", "Fastest win", "min", "winSeconds", "sec")
        ],
        round: [["Lobster reached", "progress", "pct", "progress"], ["Accuracy", "accuracy", "pct", "accBest"],
            ["Race won", "wonText", "text"], ["Race time", "winSeconds", "sec", "fast"]]
    },
    basket: {
        name: "Basket Case", scoreMax: 60000, ticketsMax: 10, minSeconds: 55,
        limits: { kept: 600, thrown: 1200, streak: 600, accuracy: 100, rimOuts: 1200 },
        metrics: [
            m("kept", "Most softballs kept in a round", "max", "kept"),
            m("keptAvg", "Softballs kept per round", "avg", "kept", "dec"),
            m("streak", "Longest run of keepers", "max", "streak"),
            m("accBest", "Best accuracy", "max", "accuracy", "pct"),
            m("keptAll", "Softballs kept, all time", "sum", "kept"),
            m("rimOuts", "Rim-outs, all time", "sum", "rimOuts")
        ],
        round: [["Softballs kept", "kept", "int", "kept"], ["Softballs tossed", "thrown", "int"],
            ["Accuracy", "accuracy", "pct", "accBest"], ["Longest run of keepers", "streak", "int", "streak"],
            ["Rim-outs", "rimOuts", "int"], ["Prize", "prize", "text"]]
    },
    milk: {
        name: "Spilled Milk", scoreMax: 20000, ticketsMax: 10, minSeconds: 55,
        limits: { cleared: 150, stacks: 50, perfect: 50, thrown: 80 },
        metrics: [
            m("cleared", "Most bottles in a round", "max", "cleared"),
            m("clearedAvg", "Bottles per round", "avg", "cleared", "dec"),
            m("stacks", "Most stacks cleared in a round", "max", "stacks"),
            m("perfect", "One-pitch sweeps, all time", "sum", "perfect"),
            m("clearedAll", "Bottles knocked off, all time", "sum", "cleared")
        ],
        round: [["Bottles off the stand", "cleared", "int", "cleared"], ["Stacks cleared", "stacks", "int", "stacks"],
            ["One-pitch sweeps", "perfect", "int"], ["Baseballs thrown", "thrown", "int"]]
    }
};

// ---- Tickets ------------------------------------------------------------------
// Every booth pays at three levels, Easy 2 / Medium 4 / Hard 10 tickets, each with its own stuffie: prizes.mjs.
// The browser and the server both call ticketsFor, so the server never has to trust a claimed ticket count.
// The tier tables below are the same levels in the shape the ring and basket booths read, best first.
const tiers = (game, key) => [2, 1, 0].map(i => ({ [key]: BOOTHS[game].at[i], tickets: LEVEL_TICKETS[LEVELS[i]], prize: BOOTHS[game].stuffies[i][1] }));
export const BASKET_PRIZES = tiers("basket", "kept");
export const PEG_PRIZES = tiers("peg", "score");
export const BOTTLE_PRIZES = tiers("bottle", "hits");
export const ringPrize = (game, score, hits) => game === "peg" ? PEG_PRIZES.find(p => score >= p.score) || null : BOTTLE_PRIZES.find(p => hits >= p.hits) || null;
export const basketPrize = kept => BASKET_PRIZES.find(p => kept >= p.kept) || null;

// Tickets follow the level reached (prizes.mjs awardFor): Easy 2, Medium 4, Hard 10, for every booth.
// Sky Pop adds the tickets found hidden in its balloons on top. Before 2026-12-12 each booth had its own rule.
export function ticketsFor(game, score, stats = {}) {
    const award = awardFor(game, { score, stats });
    return (award?.tickets || 0) + (game === "darts" ? stats.found || 0 : 0);
}

// A round's numbers have to agree with each other, not just sit inside their limits.
function consistent(game, score, st) {
    const has = (...keys) => keys.every(k => number(st[k]));
    const counts = (...keys) => keys.every(k => Number.isInteger(st[k]));
    switch (game) {
        case "luckyducks": return Number.isInteger(st.ducks)&&Number.isInteger(st.best)&&(st.ducks===0?score===0&&st.best===0:st.best>=1&&score>=st.best+(st.ducks-1)*st.ducks/2&&score<=st.best+(st.ducks-1)*150);
        case "onpoint": return st.pop>=3&&[st.still,st.swing,st.cross,st.retreat,st.pop].every(Number.isInteger)&&score===st.still+st.swing+st.cross+st.retreat+st.pop;
        case "ski": return st.thrown===9 && Number.isInteger(st.hits) && score%10===0 && score>=10*st.hits && score<=100*st.hits;
        case "beaver": return Number.isInteger(st.hits) && Number.isInteger(st.thrown) && st.hits<=st.thrown && score===10*st.hits;
        case "targetdarts":
            return st.thrown===15 && Number.isInteger(st.hits) && Number.isInteger(st.bulls) && st.bulls<=st.hits
                && score>=50*st.bulls+st.hits-st.bulls && score<=50*st.bulls+60*(st.hits-st.bulls)
                && dartRounds.every(n=>Number.isInteger(st["round"+n]) && Number.isInteger(st["dart"+n])
                    && st["dart"+n]<=st["round"+n] && st["round"+n]<=3*st["dart"+n])
                && score===dartRounds.reduce((sum,n)=>sum+st["round"+n],0);
        case "frogbog": return counts("hits","thrown","bulls") && score===st.hits && st.hits<=st.thrown && st.bulls<=st.hits;
        case "duckpin": return Number.isInteger(st.bowling)&&score===10*st.bowling&&Number.isInteger(st.thrown)&&st.thrown>=12&&st.bowling<=300-10*(st.thrown-12);
        case "dunk": return st.thrown===3 && Number.isInteger(st.hits) && score===100*st.hits;
        case "bingo": return validateBingo(score,st);
        case "broadside": return st.thrown===20 && counts("hits","ships") && st.hits<=20 && st.hits>=3*st.ships && score>=15*st.hits && score<=98*st.hits;
        case "axemarks": {
            const bonus=st.bulls>=3?Math.round(st.bulls*1.25):0;
            return counts("hits","thrown","bulls") && st.bulls<=st.hits && st.hits<=st.thrown && score>=st.hits+4*st.bulls+bonus && score<=4*st.hits+st.bulls+bonus;
        }
        // 90 s of kicks: base is the painted goal points (1-3 a goal), multiplied by the goals scored.
        case "soccerpunch": return counts("hits","thrown","base") && st.hits<=st.thrown && st.base>=st.hits && st.base<=3*st.hits && score===st.base*st.hits;
        case "dinedash": return counts("thrown") && st.thrown<=10 && Number.isInteger(st.hits) && Number.isInteger(st.cups) && st.cups<=3 && st.hits+st.cups<=10 && score>=5*st.hits+50*st.cups && score<=60*st.hits+50*st.cups;
        case "bombsaway": return counts("hits","thrown") && st.hits<=st.thrown && score>=5*st.hits && score<=63*st.hits;
        case "backroad": return Number.isInteger(st.hits)&&Number.isInteger(st.thrown)&&st.hits<=st.thrown&&score%5===0&&score>=5*st.hits&&score<=50*st.hits;
        case "griddarts": return Number.isInteger(st.thrown) && st.hits<=st.thrown && Number.isInteger(st.hits) && score%5===0 && score>=5*st.hits && score<=100*st.hits;
        case "football": return Number.isInteger(st.lane) && Number.isInteger(st.thrown) && st.hits===score && st.hits<=st.thrown;
        case "hoops": return Number.isInteger(st.hits) && Number.isInteger(st.thrown) && st.hits<=st.thrown && score===100*st.hits;
        case "fish": return has("hits","thrown") && st.hits<=st.thrown && score===100*st.hits;
        case "critter": return has("hits","shots","easy","standard","quick","bulls","accuracy") && (st.small===undefined || has("small"))
            && st.hits===st.easy+st.standard+st.quick+(st.small||0) && st.hits<=st.shots && st.bulls<=st.hits
            && score===critterScore(st.easy,st.standard,st.quick,st.bulls,st.small||0)
            && st.accuracy===(st.shots?Math.round(100*st.hits/st.shots):0);
        case "peg": return has("hits","thrown") && st.hits<=st.thrown && score>=st.hits && score<=50*st.hits;
        case "bottle": return has("hits","thrown") && st.hits<=176 && st.hits<=st.thrown && (st.gold||0)<=Math.min(7,st.hits) && score===100*st.hits+400*(st.gold||0);
        case "basket": return has("kept", "thrown") && st.kept <= st.thrown && score === 100 * st.kept
            && (!number(st.streak) || st.streak <= st.kept) && (!number(st.rimOuts) || st.rimOuts <= st.thrown - st.kept)
            && (!number(st.accuracy) || st.accuracy === (st.thrown ? Math.round(100 * st.kept / st.thrown) : 0));
        case "mallard":
            return has("ducks", "large", "medium", "small", "tiny", "accuracy") && st.large + st.medium + st.small + st.tiny === st.ducks
                && score >= st.ducks * 10 && score <= st.ducks * 160 && (st.ducks === 0 ? score === 0 : st.accuracy > 0);
        case "paper":
            return has("percent", "cleared") && score <= st.percent * 10 + 10 && (st.percent >= 99) === (st.cleared === 1);
        case "darts":
            return has("popped", "streak", "black", "found") && st.streak <= st.popped && score <= st.popped * 850;
        case "derby":
            return has("won", "progress") && score === st.progress * 10 + (st.won ? 500 : 0) && (st.won === 1) === (st.progress === 100);
        case "milk":
            return has("cleared", "stacks", "perfect", "thrown") && score === 100 * st.cleared + 150 * st.stacks + 250 * st.perfect
                && st.cleared >= 3 * st.stacks && st.perfect <= st.stacks && st.cleared <= 3 * st.thrown;
        default: return false;
    }
}

export function fieldPrize(game,score){
    return awardFor(game,{score,stats:{}})?.name;
}

export function emptyRecord() {
    return { rounds: 0, tickets: 0, points: 0, top: [], m: {}, sum: {} };
}

const number = value => typeof value === "number" && Number.isFinite(value);

/**
 * Folds one finished round into a record. Returns { record, flags } and never
 * mutates its input. flags: { newHigh, rank (0-based place in the top list, or -1),
 * records: [metric ids this round set a new best for] }.
 */
export function applyRound(previous, game, round, now = Date.now()) {
    const def = GAMES[game];
    const record = structuredClone(previous || emptyRecord());
    const flags = { newHigh: false, rank: -1, records: [] };
    record.rounds++;
    record.tickets += round.tickets || 0;
    record.points += round.score;
    if(game==="onpoint"||game==="luckyducks") record.lastStages={...round.stats};
    if (record.sum) addSums(record.sum, game, round.stats);
    // The stuffie this round won (one per round, the highest level reached), counted by id in `st`.
    // Plush saved by name before 2026-12-12 move into `st` the first time the record changes.
    if (!record.st) {
        record.st = stuffiesOf({ [game]: record });
        delete record.plush;
    }
    const award = awardFor(game, round, record.st);
    if (award) record.st[award.stuffie] = (record.st[award.stuffie] || 0) + 1;
    flags.award = award ? { ...award, count: record.st[award.stuffie] } : null;
    const stamp = Math.floor(now / 1000);
    const bestBefore = record.top.length ? record.top[0].s : -1;
    record.top.push({ s: round.score, t: stamp });
    record.top.sort((a, b) => b.s - a.s || a.t - b.t);
    flags.rank = record.top.findIndex(e => e.s === round.score && e.t === stamp);
    record.top.length = Math.min(record.top.length, TOP_SIZE);
    if (flags.rank >= TOP_SIZE) flags.rank = -1;
    flags.newHigh = round.score > bestBefore && round.score > 0;
    for (const metric of def.metrics) {
        const value = round.stats?.[metric.stat];
        if (!number(value)) continue;
        const slot = record.m[metric.id] ||= { v: 0, n: 0 };
        const first = slot.n === 0;
        slot.n++;
        if (metric.agg === "sum" || metric.agg === "avg") slot.v += value;
        else if (first || (metric.agg === "max" ? value > slot.v : value < slot.v)) {
            // A first value is only a "record" once there is something to beat.
            if (!first || record.rounds > 1) flags.records.push(metric.id);
            slot.v = value;
        }
    }
    return { record, flags };
}

/** The finished number for one metric, or null when the player has none yet. */
export function metricValue(metric, record) {
    const slot = record?.m?.[metric.id];
    if (!slot || !slot.n) return null;
    return metric.agg === "avg" ? slot.v / slot.n : slot.v;
}

/** Personal-best rows for a game: [{label, text}]. */
export function personalRows(game, record) {
    return GAMES[game].metrics.map(metric => {
        const v = metricValue(metric, record);
        return { id: metric.id, label: metric.label, text: v === null ? "—" : formats[metric.fmt](v) };
    });
}

/** Sanitises a submitted round against the game's limits. Returns null if it cannot be real. */
export function validateRound(game, body) {
    const def = typeof game === "string" && Object.hasOwn(GAMES, game) ? GAMES[game] : null;
    if (!def || !body || typeof body !== "object") return null;
    const { score } = body;
    if (!Number.isInteger(score) || score < 0 || score > def.scoreMax) return null;
    const stats = {};
    for (const [key, value] of Object.entries(body.stats || {})) {
        if (value === null || !Object.hasOwn(def.limits, key)) continue;
        if (!number(value) || value < 0 || value > def.limits[key]) return null;
        stats[key] = value;
    }
    if (!consistent(game, score, stats)) return null;
    // Tickets are always worked out here; a claimed count is ignored.
    const t = ticketsFor(game, score, stats);
    return { score, tickets: t, stats };
}

// ---- Handles ----------------------------------------------------------------

// 3 to 20 characters: letters and digits, with _ - . ' allowed inside, and single spaces between words
// ("Maker's Workbench"). Must start with a letter or digit and cannot end in a space.
export const HANDLE_MAX = 20;
export const HANDLE_PATTERN = /^(?=.{3,20}$)[A-Za-z0-9][A-Za-z0-9_.'-]*(?: [A-Za-z0-9_.'-]+)*$/;
/** Tidies typed input: curly quotes to straight, surrounding space trimmed, runs of space collapsed. */
export const cleanHandle = text => String(text ?? "").replace(/[‘’ʼ]/g, "'").trim().replace(/\s+/g, " ");
// A short list, to keep the public board family friendly. Matched against the handle with
// digits and separators removed. Anything else is a human moderation call.
const blocked = ["fuck", "shit", "cunt", "bitch", "nigg", "fag", "rape", "nazi", "pussy", "whore", "slut", "porn"];
export function checkHandle(handle) {
    if (typeof handle !== "string" || !HANDLE_PATTERN.test(handle)) {
        return "Use 3 to 20 letters, numbers, spaces, - _ . or '";
    }
    const plain = handle.toLowerCase().replace(/[^a-z]/g, "")
        .replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e").replace(/\$/g, "s");
    const squashed = handle.toLowerCase().replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e").replace(/[^a-z]/g, "");
    if (blocked.some(word => plain.includes(word) || squashed.includes(word))) return "Please pick a friendlier handle";
    return null;
}

// ---- Leaderboards --------------------------------------------------------------

// ---- All-time totals ---------------------------------------------------------
// Stats that add up to something over many rounds (beavers, ringers, BBs fired). Bests, percentages, streaks and
// times do not, and Lucky Ducks' stats are duck values, so those are left out.
const SUM_SKIP = /^(accuracy|percent|winPct|progress|streak|lane|round\d|dart\d|bbsClear|secondsClear|bbsLeft|winSeconds|bowling)$/;
const SUM_NAMES = { thrown: "Throws", hits: "Hits", won: "Races won", cleared: "Sheets cleared", gold: "Gold rings", shots: "BBs fired", bulls: "Bullseyes", tipped: "Pads tipped" };
const sumCache = {};
/** [label, stat] for each stat of a game that is kept as an all-time total, in the order the round card shows them. */
export function sumStats(game) {
    if (sumCache[game]) return sumCache[game];
    const def = GAMES[game], out = [];
    if (!def || game === "luckyducks") return sumCache[game] = out;
    for (const [label, stat, format] of def.round) if (format === "int" && Object.hasOwn(def.limits, stat) && !SUM_SKIP.test(stat)) out.push([label.split(" · ")[0], stat]);
    for (const stat of Object.keys(def.limits)) if (!(game==="bingo" && /^(seed|log|wheel)/.test(stat)) && !SUM_SKIP.test(stat) && !out.some(e => e[1] === stat)) out.push([SUM_NAMES[stat] || stat, stat]);
    return sumCache[game] = out;
}
/** Adds one round's stats to a sum object (record.sum). */
export function addSums(sum, game, stats) {
    for (const [, stat] of sumStats(game)) if (number(stats?.[stat])) sum[stat] = (sum[stat] || 0) + stats[stat];
    return sum;
}

/** How many players a game's shared top list shows (the /api/board size). */
export const BOARD_SIZE = 10;

/** Where a best score ({ s, t }) sits among other players' bests, ranked as rankGame ranks them: 0 is #1, -1 no score. */
export function boardPlace(best, others) {
    if (!best) return -1;
    return others.filter(o => o && (o.s > best.s || (o.s === best.s && o.t < best.t))).length;
}

/**
 * Counts a player's leaderboard moves for one game in record.lb = { on, one }. `on` goes up each time they get onto the
 * top list from off it, `one` each time they take #1 from any other place, so being bumped and coming back counts again.
 * `before` and `after` are their places (boardPlace) with their old and new best. A record from before this was kept
 * starts from where it stands now. Returns { madeBoard, tookTop, on, one }.
 */
export function noteBoardMove(record, before, after) {
    const onBoard = p => p >= 0 && p < BOARD_SIZE;
    record.lb ||= { on: onBoard(before) ? 1 : 0, one: before === 0 ? 1 : 0 };
    const madeBoard = onBoard(after) && !onBoard(before), tookTop = after === 0 && before !== 0;
    if (madeBoard) record.lb.on++;
    if (tookTop) record.lb.one++;
    return { madeBoard, tookTop, ...record.lb };
}

/**
 * Ranks players for one game from { handle, record } rows. Returns
 * { top: [{handle, score, t}], metrics: { id: [{handle, value}] } }, best first, `limit` each.
 */
export function rankGame(game, rows, limit = 10) {
    const def = GAMES[game];
    const top = rows.filter(r => r.record.top?.length)
        .map(r => ({ handle: r.handle, score: r.record.top[0].s, t: r.record.top[0].t }))
        .sort((a, b) => b.score - a.score || a.t - b.t).slice(0, limit);
    const metrics = {};
    for (const metric of def.metrics) {
        const list = rows.map(r => ({ handle: r.handle, value: metricValue(metric, r.record) })).filter(e => e.value !== null);
        list.sort((a, b) => (metric.agg === "min" ? a.value - b.value : b.value - a.value) || a.handle.localeCompare(b.handle));
        metrics[metric.id] = list.slice(0, limit);
    }
    const tickets = rows.map(r => ({ handle: r.handle, value: r.record.tickets })).filter(e => e.value > 0)
        .sort((a, b) => b.value - a.value).slice(0, limit);
    return { top, metrics, tickets };
}

/** Lifetime totals across games from { game: record } for one player. */
export function totals(records) {
    const sum = { rounds: 0, tickets: 0, points: 0 };
    for (const record of Object.values(records || {})) {
        sum.rounds += record.rounds;
        sum.tickets += record.tickets;
        sum.points += record.points;
    }
    return sum;
}
