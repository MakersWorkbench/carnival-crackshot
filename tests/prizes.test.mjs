import test from "node:test";
import assert from "node:assert/strict";
import { BOOTHS, STUFFIES, COLORS, COUNTER, COUNTER_BY_ID, awardFor, cannotBuy, bbsGranted, bbsLeft, stuffiesOf, levelText } from "../prizes.mjs";
import { GAME_IDS, applyRound, validateRound } from "../stats.mjs";

test("every booth has three levels, rising thresholds and three named stuffies", () => {
    assert.deepEqual(Object.keys(BOOTHS).sort(), [...GAME_IDS].sort());
    for (const [game, booth] of Object.entries(BOOTHS)) {
        assert.equal(booth.stuffies.length, 3, game);
        assert.ok(booth.at[0] < booth.at[1] && booth.at[1] < booth.at[2], game + " thresholds rise");
        for (const [id, name] of booth.stuffies) assert.ok(/^[a-z0-9_]+$/.test(id) && name.length > 2, id);
        assert.ok(levelText(game, "hard"), game + " has rules-card wording");
    }
    const ids = STUFFIES.map(s => s.id);
    assert.equal(new Set(ids).size, ids.length, "stuffie ids are unique");
    const extraColours = Object.values(COLORS).reduce((sum, list) => sum + list.length - 1, 0);
    assert.equal(ids.length, GAME_IDS.length * 3 + 1 + 2 + extraColours, "Three per booth plus the hoops and helmet variants and the extra colours");
});

test("one stuffie per round, the highest level reached, paying 2, 4 or 10", () => {
    assert.equal(awardFor("mallard", { score: 499 }), null);
    assert.deepEqual(awardFor("mallard", { score: 500 }), { level: "easy", stuffie: "mallard_duckling", name: "Dabble the Duckling", color: null, tickets: 2 });
    assert.equal(awardFor("mallard", { score: 800 }).stuffie, "mallard_tinduck");
    assert.equal(awardFor("mallard", { score: 5000 }).tickets, 10);
    assert.equal(awardFor("derby", { score: 1000, stats: { progress: 100, won: 0 } }).level, "medium", "the finish line alone is not a win");
    assert.equal(awardFor("derby", { score: 1500, stats: { progress: 100, won: 1 } }).stuffie, "derby_lobster");
    assert.equal(awardFor("beaver", { score: 600 }).level, "medium", "Hard is more than 600");
    assert.equal(awardFor("beaver", { score: 610 }).level, "hard");
    assert.equal(awardFor("nonsense", { score: 1e9 }), null);
    assert.equal(awardFor("__proto__", { score: 1e9 }), null);
});

test("coloured stuffies give the colour you have fewest of, keeping the plain id for the first", () => {
    const owned = {}, got = [];
    for (let i = 0; i < 4; i++) { const a = awardFor("darts", { score: 2400 }, owned); owned[a.stuffie] = (owned[a.stuffie] || 0) + 1; got.push(a.stuffie + ":" + a.color); }
    assert.deepEqual(got, ["skypop_balloon:Red", "skypop_balloon_blue:Blue", "skypop_balloon_yellow:Yellow", "skypop_balloon:Red"]);
    for (const base of Object.keys(COLORS)) assert.ok(STUFFIES.some(s => s.id === base), base + " is a real stuffie");
});

test("Hoopin' gives the mascot you have fewer of; Too Tired gives the helmet of your lane", () => {
    const hoops = owned => awardFor("hoops", { score: 800 }, owned).stuffie;
    assert.equal(hoops({}), "hoops_gecko");
    assert.equal(hoops({ hoops_gecko: 1 }), "hoops_opossum");
    assert.equal(hoops({ hoops_gecko: 2, hoops_opossum: 2 }), "hoops_gecko");
    assert.deepEqual([0, 1, 2].map(lane => awardFor("football", { score: 30, stats: { lane } }).stuffie),
        ["football_helmet_cardinal", "football_helmet_gold", "football_helmet_sapphire"]);
    let record;
    for (let i = 0; i < 4; i++) record = applyRound(record, "hoops", validateRound("hoops", { score: 800, stats: { hits: 8, thrown: 12 } })).record;
    assert.deepEqual(record.st, { hoops_gecko: 2, hoops_opossum: 2 });
});

test("applyRound counts stuffies and moves plush saved by name into the new counts", () => {
    const round = validateRound("mallard", { score: 900, stats: { hits: 9, shots: 12, accuracy: 75 } }) || { score: 900, stats: {}, tickets: 4 };
    const { record, flags } = applyRound(null, "mallard", round);
    assert.deepEqual(record.st, { mallard_tinduck: 1 });
    assert.equal(flags.award.count, 1);
    const old = { rounds: 2, tickets: 20, points: 40, top: [], m: {}, plush: { "Tire plush": 1, "Gold helmet plush": 1 } };
    const next = applyRound(old, "football", { score: 5, stats: { hits: 5, thrown: 9, lane: 0 }, tickets: 0 }).record;
    assert.deepEqual(next.st, { football_tire: 1, football_helmet_gold: 1 });
    assert.equal(next.plush, undefined);
    assert.deepEqual(stuffiesOf({ football: next, mallard: record, onpoint: { plush: { "Woodland Fox": 2 } } }),
        { football_tire: 1, football_helmet_gold: 1, mallard_tinduck: 1, onpoint_fox: 2 });
});

test("at least 35 counter prizes from 50 tickets up to the 2,500-ticket BB gun", () => {
    assert.ok(COUNTER.length >= 35);
    assert.equal(new Set(COUNTER.map(p => p.id)).size, COUNTER.length);
    assert.equal(Math.min(...COUNTER.map(p => p.price)), 50);
    assert.equal(Math.max(...COUNTER.map(p => p.price)), 2500);
    assert.equal(COUNTER_BY_ID.bb_gun.price, 2500);
    assert.equal(COUNTER_BY_ID.extra_bbs.price, 1500);
    assert.equal(COUNTER_BY_ID.game_cartridge.name, "Carnival Crackshot Game Cartridge");
    assert.deepEqual(COUNTER.filter(p => p.usable).map(p => p.id).sort(), ["bb_gun", "skateboard"]);
    for (let i = 1; i < COUNTER.length; i++) assert.ok(COUNTER[i].price >= COUNTER[i - 1].price, "listed cheapest first");
});

test("buying: once each, Extra BBs need the gun and can repeat, and you need the tickets", () => {
    assert.equal(cannotBuy("candy_apple", {}, 50), null);
    assert.match(cannotBuy("candy_apple", {}, 49), /1 more ticket/);
    assert.match(cannotBuy("candy_apple", { candy_apple: 1 }, 500), /already have/);
    assert.match(cannotBuy("extra_bbs", {}, 5000), /BB gun first/);
    assert.equal(cannotBuy("extra_bbs", { bb_gun: 1, extra_bbs: 3 }, 1500), null);
    assert.ok(cannotBuy("toString", {}, 1e9));
    assert.equal(bbsGranted({}), 0);
    assert.equal(bbsGranted({ bb_gun: 1, extra_bbs: 2 }), 4500);
});

test("BBs left: the wallet's BBs less those fired, never below none", () => {
    assert.equal(bbsLeft({ bb_gun: 1 }, 0), 500);
    assert.equal(bbsLeft({ bb_gun: 1 }, 120), 380);
    assert.equal(bbsLeft({ bb_gun: 1, extra_bbs: 1 }, 600), 1900);
    assert.equal(bbsLeft({ bb_gun: 1 }, 900), 0);
    assert.equal(bbsLeft({}, 0), 0);
    assert.equal(bbsLeft(null, -5), 0);
});
