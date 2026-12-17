// Prizes: the stuffies every booth awards, the counter prizes bought with tickets, and the rule that
// decides which stuffie a finished round wins. Shared by the browser and the leaderboard server, so the
// server decides what was won from the round it has checked. Pure data and functions only.
//
// Design: Vault/Project/Prizes, tickets and prestige design.md (2026-12-12).
// Every booth pays at three levels: Easy 2 tickets, Medium 4, Hard 10, and each level has its own stuffie.
// Ids are lower case and never change once shipped; display names may.

export const LEVELS = ["easy", "medium", "hard"];
export const LEVEL_TICKETS = { easy: 2, medium: 4, hard: 10 };
export const LEVEL_NAMES = { easy: "Easy", medium: "Medium", hard: "Hard" };

// One row per booth: the number a level is judged on, the three thresholds (reach it to win), how the
// threshold reads on a rules card, and the three stuffies [id, name]. A hard level with `variants` picks
// one of several stuffies (Too Tired by lane colour, Hoopin' by the mascot you have fewer of).
// COLORS lists stuffies made in several colours: the first colour keeps the plain id (so stuffies won
// before colours existed stay that colour), the others add "_" + the colour key. A win gives the colour
// you have fewest of, so a collection can be finished. The pictures are in prize-art.mjs.
const n = v => Math.round(v).toLocaleString("en-US");
const pts = v => n(v) + " points";
export const BOOTHS = {
    mallard: { title: "Mallard Lake", measure: r => r.score, at: [500, 800, 1200], label: pts,
        stuffies: [["mallard_duckling", "Dabble the Duckling"], ["mallard_tinduck", "Rusty the Tin Duck"], ["mallard_drake", "Sir Greenhead the Mallard"]] },
    paper: { title: "Paper Punch", measure: r => r.stats.percent ?? 0, at: [75, 88, 99], label: v => v + "% of the red punched",
        stuffies: [["paper_target", "Bullseye Betty the Paper Target"], ["paper_star", "Punchy the Red Star"], ["paper_sharpshooter", "Sharpshooter Sam the Bear"]] },
    darts: { title: "Sky Pop", measure: r => r.score, at: [2400, 2800, 3000], label: pts,
        stuffies: [["skypop_balloon", "Bloop the Balloon"], ["skypop_balloondog", "Twisty the Balloon Dog"], ["skypop_hotair", "Captain Lofty the Hot-Air Balloon"]] },
    derby: { title: "Splash & Dash", measure: r => r.stats.won ? 101 : r.stats.progress ?? 0, at: [60, 90, 101],
        label: v => v > 100 ? "win the race" : v + "% of the track",
        stuffies: [["derby_shrimp", "Squirt the Shrimp"], ["derby_crab", "Pinchy the Crab"], ["derby_lobster", "Big Red the Lobster"]] },
    milk: { title: "Spilled Milk", measure: r => r.score, at: [500, 800, 1500], label: pts,
        stuffies: [["milk_bottle", "Moo-Moo the Milk Bottle"], ["milk_calf", "Clover the Calf"], ["milk_cow", "Bessie the Prize Cow"]] },
    basket: { title: "Basket Case", measure: r => Math.floor(r.score / 100), at: [3, 6, 10], label: v => v + " softballs kept",
        stuffies: [["basket_chick", "Pip the Barnyard Chick"], ["basket_sheep", "Woolly the Sheep"], ["basket_corncob", "Big Kernel the Corn Cob"]] },
    peg: { title: "Put A Ring On It", measure: r => r.score, at: [75, 150, 250], label: pts,
        stuffies: [["peg_horseshoe", "Lucky the Horseshoe"], ["peg_ring", "Rocky the Diamond Ring"], ["peg_diamond", "Big Sparkle the Giant Diamond"]] },
    bottle: { title: "Bottle Wrangler", measure: r => r.stats.hits ?? 0, at: [3, 5, 8], label: v => v + " bottles ringed",
        stuffies: [["bottle_cap", "Cappy the Bottle Cap"], ["bottle_soda", "Fizz the Soda Bottle"], ["bottle_jumbo", "Jumbo Pop the Jumbo Soda"]] },
    fish: { title: "Something's Fishy", measure: r => r.score, at: [600, 800, 1000], label: pts,
        stuffies: [["fish_guppy", "Gup the Guppy"], ["fish_bowl", "Bubbles the Fishbowl"], ["fish_goldfish", "Goldie the Goldfish"]] },
    critter: { title: "Critter Crack Shot", measure: r => r.score, at: [500, 800, 1500], label: pts,
        stuffies: [["critter_chipmunk", "Acorn the Chipmunk"], ["critter_raccoon", "Bandit the Raccoon"], ["critter_bear", "Bramble the Woodland Bear"]] },
    ski: { title: "Ski Slopes", measure: r => r.score, at: [200, 270, 360], label: pts,
        stuffies: [["ski_mountain", "Peaky the Snowy Mountain"], ["ski_snowman", "Flurry the Snowman"], ["ski_yeti", "Yodel the Abominable Snowman"]] },
    hoops: { title: "Hoopin'", measure: r => Math.floor(r.score / 100), at: [3, 5, 8], label: v => v + " baskets",
        stuffies: [["hoops_sneaker", "High-Top the Sneaker"], ["hoops_basketball", "Swish the Basketball"], ["hoops_gecko", "Gus the Gecko"]],
        variants: [["hoops_gecko", "Gus the Gecko"], ["hoops_opossum", "Ozzie the Opossum"]] },
    beaver: { title: "Beat-A-Beaver", measure: r => Math.floor(r.score / 10), at: [30, 45, 61], label: v => v + " beavers bonked",
        stuffies: [["beaver_mallet", "Bonk the Mallet"], ["beaver_log", "Loggy the Log"], ["beaver_beaver", "Buck the Beaver"]] },
    football: { title: "Too Tired", measure: r => r.score, at: [17, 20, 30], label: v => v + " completions",
        stuffies: [["football_tire", "Treads the Tire"], ["football_football", "Pigskin Pete the Football"], ["football_helmet_cardinal", "Helmet Head, Cardinal"]],
        variants: [["football_helmet_cardinal", "Helmet Head, Cardinal"], ["football_helmet_gold", "Helmet Head, Gold"], ["football_helmet_sapphire", "Helmet Head, Sapphire"]] },
    targetdarts: { title: "Dapper Darts", measure: r => r.score, at: [100, 175, 250], label: pts,
        stuffies: [["pub_shamrock", "Shammy the Shamrock"], ["pub_pint", "Frothy the Pint"], ["pub_bear", "Dapper Bear in a Bowler"]] },
    griddarts: { title: "Pick 'N' Pierce", measure: r => r.score, at: [250, 500, 800], label: pts,
        stuffies: [["grid_dart", "Pointy the Dart"], ["grid_seven", "Lucky Seven"], ["grid_porcupine", "Prickles the Porcupine"]] },
    // Live best scores on 2026-12-12 were 1,805, 1,585, 1,405 and 795.
    backroad: { title: "Backroad Plinking", measure: r => r.score, at: [500, 1000, 1500], label: pts,
        stuffies: [["backroad_can", "Tin Can Tommy"], ["backroad_sign", "Detour the Road Sign"], ["backroad_armadillo", "Dusty the Armadillo"]] },
    bombsaway: { title: "Bombs Away", measure: r => r.score, at: [25, 50, 100], label: pts,
        stuffies: [["bombs_beanbag", "Sandy the Beanbag"], ["bombs_pilotpup", "Ace the Pilot Pup"], ["bombs_bomber", "Lucky Lady the Bomber"]] },
    frogbog: { title: "Frog Bog", measure: r => r.score, at: [3, 6, 10], label: v=>v+" frogs on pads",
        stuffies: [["frogbog_frog", "Hopper the Frog"], ["frogbog_snake", "Slinky the Snake"], ["frogbog_fly", "Buzz the Giant Fly"]] },
    dinedash: { title: "Dine & Dash", measure: r => r.score, at: [100, 200, 300], label: v => v + (v === 1 ? " point" : " points"),
        stuffies: [["diner_plate", "Chipper the Plate"], ["diner_shake", "Shakes the Milkshake"], ["diner_burger", "Deluxe the Cheeseburger"]] },
    axemarks: { title: "Axe Marks The Spot", measure: r => r.score, at: [6, 12, 17], label: pts,
        stuffies: [["axe_axe", "Chopper the Axe"], ["axe_stump", "Stumpy the Stump"], ["axe_ox", "Big Blue the Ox"]] },
    soccerpunch: { title: "Soccer Punch", measure: r => r.score, at: [25, 100, 300], label: v => v + (v === 1 ? " point" : " points"),
        stuffies: [["soccer_ball", "Kicks the Soccer Ball"], ["soccer_glove", "Butterfingers the Keeper Glove"], ["soccer_trophy", "Cuppy the Trophy"]] },
    duckpin: { title: "What The Duck?", measure: r => r.stats.bowling ?? Math.floor(r.score / 10), at: [60, 100, 150], label: v => "bowl " + v,
        stuffies: [["duckpin_pin", "Wobbles the Duckpin"], ["duckpin_ball", "Rolly the Bowling Ball"], ["duckpin_duck", "Strike the Bowling Duck"]] },
    broadside: { title: "Broadside", measure: r => r.stats.ships ?? 0, at: [2, 4, 6], label: v => v + " ships sunk",
        stuffies: [["broadside_cutlass", "Slash the Cutlass"], ["broadside_ship", "Salty the Pirate Ship"], ["broadside_kraken", "Inky the Kraken"]] },
    luckyducks: { title: "Lucky Ducks", measure: r => r.score, at: [600, 1200, 1800], label: pts,
        stuffies: [["ducks_rubberduck", "Quackers the Rubber Duck"], ["ducks_pondfish", "Finn the Pond Fish"], ["ducks_haybale", "Bales the Hay Bale"]] },
    dunk: {title:"Dunk Unk",measure:r=>r.score,at:[100,200,300],label:v=>v===100?"1 dunk":v/100+" dunks",
        stuffies:[["dunk_ball","Stitches the Baseball"],["dunk_towel","Terry the Towel"],["dunk_clown","Bubbles the Clown"]]},
    bingo: {title:"Bingo Battle",measure:r=>r.score,at:[200,400,1000],label:v=>v===200?"Four in line when house wins or draw":v===400?"Tie the house":"Beat the house",
        stuffies:[["bingo_dobber","Dottie the Dobber"],["bingo_card","Lucky the Bingo Card"],["bingo_crown","Champion’s Crown"]]},
    onpoint: { title: "On Point", measure: r => r.score, at: [20, 45, 75], label: pts,
        stuffies: [["onpoint_arrows", "Quiver the Crossed Arrows"], ["onpoint_beaver", "Honeypot the Beaver"], ["onpoint_fox", "Russet the Woodland Fox"]] }
};

export const COLORS = {
    skypop_balloon: [["red", "Red"], ["blue", "Blue"], ["yellow", "Yellow"]],
    skypop_balloondog: [["pink", "Pink"], ["blue", "Blue"], ["green", "Green"]],
    milk_calf: [["holstein", "Holstein"], ["jersey", "Jersey"]],
    bottle_soda: [["cola", "Cola"], ["lime", "Lime"], ["grape", "Grape"]],
    fish_guppy: [["orange", "Orange"], ["blue", "Blue"], ["violet", "Violet"]],
    hoops_sneaker: [["red", "Red"], ["blue", "Blue"]],
    bombs_beanbag: [["red", "Red"], ["blue", "Blue"], ["green", "Green"]],
    diner_shake: [["strawberry", "Strawberry"], ["chocolate", "Chocolate"], ["vanilla", "Vanilla"]],
    duckpin_ball: [["black", "Black"], ["red", "Red"], ["blue", "Blue"]],
    dunk_towel: [["coral","Coral"],["aqua","Aqua"],["gold","Gold"]],
    bingo_dobber: [["pink","Pink"],["blue","Blue"],["green","Green"]],
    ducks_rubberduck: [["yellow", "Yellow"], ["pink", "Pink"], ["blue", "Blue"]]
};
const colorsOf = base => (COLORS[base] || [[null, null]]).map(([key, label], k) => ({ id: k ? base + "_" + key : base, key, label }));

/** Every stuffie: { id, base, name, color, colorKey, game, level, index } in booth order, variants and colours included. */
export const STUFFIES = [];
for (const [game, booth] of Object.entries(BOOTHS)) {
    booth.stuffies.forEach(([id, name], i) => {
        const level = LEVELS[i];
        const kinds = level === "hard" && booth.variants ? booth.variants : [[id, name]];
        for (const [base, baseName] of kinds) for (const c of colorsOf(base))
            STUFFIES.push({ id: c.id, base, name: baseName, color: c.label, colorKey: c.key, game, level, index: STUFFIES.length });
    });
}
export const STUFFIE_BY_ID = Object.fromEntries(STUFFIES.map(s => [s.id, s]));

/** What a booth's level asks for, worded for a rules card: "Hard · 360 points". */
export function levelText(game, level) {
    const booth = BOOTHS[game], i = LEVELS.indexOf(level);
    return booth && i >= 0 ? booth.label(booth.at[i]) : "";
}

/**
 * The level a finished round reached, and the stuffie and tickets it wins: one stuffie per round, the highest
 * level reached. `round` is { score, stats }. `owned` (optional) is { stuffieId: count }; Hoopin' gives the
 * mascot you have fewer of. Returns null when no level was reached.
 */
export function awardFor(game, round, owned = {}) {
    const booth = Object.hasOwn(BOOTHS, game) ? BOOTHS[game] : null;
    if (!booth) return null;
    const value = booth.measure({ score: round.score ?? 0, stats: round.stats || {} });
    let i = -1;
    for (let k = 0; k < 3; k++) if (value >= booth.at[k]) i = k;
    if (i < 0) return null;
    const level = LEVELS[i];
    let [id, name] = booth.stuffies[i];
    if (level === "hard" && booth.variants) {
        if (game === "football") [id, name] = booth.variants[Math.max(0, Math.min(2, round.stats?.lane | 0))];
        else [id, name] = booth.variants.reduce((best, v) => (owned[v[0]] || 0) < (owned[best[0]] || 0) ? v : best);
    }
    let color = null;
    if (COLORS[id]) {
        const pick = colorsOf(id).reduce((best, c) => (owned[c.id] || 0) < (owned[best.id] || 0) ? c : best);
        id = pick.id; color = pick.label;
    }
    return { level, stuffie: id, name, color, tickets: LEVEL_TICKETS[level] };
}

// ---- Counter prizes ------------------------------------------------------------------------
// Bought once each with tickets, except Extra BBs. Only the skateboard and the BB gun can be used.
export const BB_GUN_BBS = 500, EXTRA_BBS = 2000;
// Prizes from 1,000 tickets up are the rare prizes, shown in their own case.
export const RARE_PRICE = 1000;
export const COUNTER = [
    ["candy_apple", "Slightly spoiled candy apple", 50, "Still mostly apple."],
    ["wax_lips", "Wax lips", 50, "Wear them, then chew them. Not in that order."],
    ["candy_necklace", "Candy necklace", 75, "Jewelry you can snack on."],
    ["finger_trap", "Chinese finger trap", 75, "Pull harder. That's the trick, right?"],
    ["kazoo", "Kazoo", 100, "Hum, don't blow."],
    ["slap_bracelet", "Slap bracelet", 100, "Snaps on with a satisfying thwack."],
    ["rubber_chicken", "Rubber chicken", 125, "The oldest joke on the midway."],
    ["whoopee_cushion", "Whoopee cushion", 125, "Best placed on the ticket-taker's stool."],
    ["mood_ring", "Mood ring", 150, "Currently: sharpshooter green."],
    ["glow_yoyo", "Glow-in-the-dark yo-yo", 150, "Walk the dog after sundown."],
    ["sticky_hand", "Sticky hand", 175, "Grabs lint, hair and the ceiling fan."],
    ["paddle_ball", "Paddle ball", 200, "Thwack, thwack, thwack, miss."],
    ["snow_globe", "Midway snow globe", 200, "Shake it and the Ferris wheel gets a blizzard."],
    ["pet_rock", "Pet rock, with certificate", 250, "House-trained. Low maintenance."],
    ["fortune_ball", "\"Ask Again Later\" fortune ball", 250, "Outlook hazy. Try again."],
    ["lava_lamp", "Lava lamp", 300, "Groovy blobs, slow and steady."],
    ["bobblehead", "Ticket-taker bobblehead", 300, "Nods yes to everything."],
    ["transistor_radio", "Pocket transistor radio", 350, "Picks up the ballgame and the midway organ."],
    ["kaleidoscope", "Kaleidoscope", 400, "The midway lights, a hundred times over."],
    ["joy_buzzer", "Joy buzzer", 400, "Shake hands with caution."],
    ["mixtape", "\"Midway Jams Vol. 1\" mixtape", 450, "Side B is all calliope."],
    ["coonskin_cap", "Coonskin cap", 500, "King of the wild midway."],
    ["foam_finger", "Giant foam finger", 500, "Number one, at everything."],
    ["stretch_doll", "Stretch Tough Arms doll", 600, "Pull his arms. He comes back."],
    ["lunchbox", "Carnival Crackshot lunchbox", 650, "Tin, with a thermos that leaks."],
    ["puzzle_cube", "Puzzle cube", 700, "Six colours, a million twists."],
    ["walkie_talkies", "Walkie-talkie pair", 800, "Breaker breaker, meet at the funnel cakes."],
    ["game_cartridge", "Carnival Crackshot Game Cartridge", 900, "Blow on it before you play."],
    ["boombox", "Boombox", 1000, "Two tape decks and a lot of bass."],
    ["jumbo_panda", "Jumbo prize panda", 1100, "Takes up the whole back seat."],
    ["skateboard", "Skateboard", 1200, "Ride the midway. Press 3 to ride, 1 to walk."],
    ["tabletop_pinball", "Tabletop pinball machine", 1300, "Tilt at your own risk."],
    ["leather_jacket", "Players Only embroidered leather jacket", 1500, "Only for regulars."],
    ["extra_bbs", "Extra BBs", 1500, "2,000 BBs for your BB gun. Buy again whenever you run low."],
    ["arcade_cabinet", "Countertop arcade cabinet", 1800, "Free play, forever."],
    ["jumbo_bear", "Jumbo grand prize bear", 2000, "The one everybody points at."],
    ["top_hat", "Ringmaster's top hat", 2200, "Step right up."],
    ["bb_gun", "BB gun", 2500, "Comes with 500 BBs. Press 2 to carry it on the midway."]
].map(([id, name, price, blurb], index) => ({ id, name, price, blurb, index, usable: id === "skateboard" || id === "bb_gun", repeat: id === "extra_bbs", rare: price >= RARE_PRICE }));
export const COUNTER_BY_ID = Object.fromEntries(COUNTER.map(p => [p.id, p]));

/** Why `itemId` cannot be bought now, or null. `items` is { id: count }, `balance` the tickets on hand. */
export function cannotBuy(itemId, items, balance) {
    const prize = Object.hasOwn(COUNTER_BY_ID, itemId) ? COUNTER_BY_ID[itemId] : null;
    if (!prize) return "unknown prize";
    if (!prize.repeat && (items[itemId] || 0) > 0) return "You already have the " + prize.name;
    if (itemId === "extra_bbs" && !(items.bb_gun > 0)) return "Extra BBs need the BB gun first";
    if (balance < prize.price) return "You need " + (prize.price - balance).toLocaleString("en-US") + " more tickets";
    return null;
}

// ---- Claw machine plush -------------------------------------------------------------------------
// Each of the four claw machines in the Big Top holds its own theme of five plush. A grab wins the plush
// itself (the wallet adds it to the player's items as `claw_<kind>`), never tickets.
export const CLAW_MACHINES = [
    { theme: "Barnyard", prizes: [["cow", "Cow"], ["pig", "Piglet"], ["chick", "Chick"], ["sheep", "Sheep"], ["frog", "Frog"]] },
    { theme: "Ocean", prizes: [["octopus", "Octopus"], ["whale", "Whale"], ["crab", "Crab"], ["turtle", "Sea turtle"], ["clownfish", "Striped fish"]] },
    { theme: "Sweet Shop", prizes: [["cupcake", "Cupcake"], ["donut", "Donut"], ["strawberry", "Strawberry"], ["icecream", "Ice cream cone"], ["cookie", "Cookie"]] },
    { theme: "Night Sky", prizes: [["star", "Star"], ["moon", "Moon"], ["alien", "Alien"], ["rocket", "Rocket"], ["ghost", "Ghost"]] }
].map((m, machine) => ({ ...m, machine, prizes: m.prizes.map(([kind, name], k) => ({ id: "claw_" + kind, kind, name: name + " plush", machine, theme: m.theme, k })) }));
/** Every claw plush in machine order: { id, kind, name, machine, theme, k }. */
export const CLAW_PRIZES = CLAW_MACHINES.flatMap(m => m.prizes);
export const CLAW_BY_ID = Object.fromEntries(CLAW_PRIZES.map(p => [p.id, p]));

/** BBs a player has been given: 500 with the gun plus 2,000 a pack. */
export const bbsGranted = items => (items.bb_gun > 0 ? BB_GUN_BBS : 0) + (items.extra_bbs || 0) * EXTRA_BBS;
/** BBs still in the gun: what the wallet gave less what was fired (midway-toys.js keeps that count on the device). */
export const bbsLeft = (items, fired = 0) => Math.max(0, bbsGranted(items || {}) - Math.max(0, fired || 0));

// ---- A player's collection, from their per-game records -----------------------------------------
// Stuffies won are kept in each game's record as `st: { stuffieId: count }` (applyRound in stats.mjs).
// Rounds played before 2026-12-12 saved a few plush by display name (`plush`); those count too.
const LEGACY = {
    "Tire plush": "football_tire", "Football plush": "football_football", "Cardinal helmet plush": "football_helmet_cardinal",
    "Gold helmet plush": "football_helmet_gold", "Sapphire helmet plush": "football_helmet_sapphire",
    "Crossed Arrows": "onpoint_arrows", "Honey Pot Beaver": "onpoint_beaver", "Woodland Fox": "onpoint_fox",
    "Rubber Duck": "ducks_rubberduck", "Pond Fish": "ducks_pondfish", "Hay Bale": "ducks_haybale"
};
/** { stuffieId: count } across every game's record. */
export function stuffiesOf(records) {
    const counts = {};
    const add = (id, k) => { if (STUFFIE_BY_ID[id] && k > 0) counts[id] = (counts[id] || 0) + k; };
    for (const record of Object.values(records || {})) {
        for (const [id, k] of Object.entries(record?.st || {})) add(id, k);
        if (!record?.st) for (const [name, k] of Object.entries(record?.plush || {})) add(LEGACY[name], k);
    }
    return counts;
}

/** The prize lines on a booth's rules card: [["Easy", "500 points: 2 tickets + Dabble the Duckling"], ...]. */
export function prizeRules(game) {
    const booth = BOOTHS[game];
    if (!booth) return [];
    return LEVELS.map((level, i) => {
        let name = booth.stuffies[i][1];
        if (level === "hard" && game === "football") name = "a Helmet Head in your lane's colours";
        else if (level === "hard" && booth.variants) name = booth.variants.map(v => v[1]).join(" or ");
        else if (COLORS[booth.stuffies[i][0]]) name += " (" + COLORS[booth.stuffies[i][0]].length + " colours to collect)";
        return [LEVEL_NAMES[level], booth.label(booth.at[i]) + ": " + LEVEL_TICKETS[level] + " tickets + " + name];
    });
}
