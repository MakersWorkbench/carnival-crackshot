// Ticket games: spend tickets for a chance at more. Each machine is { title, stake, odds, play(random, input) }
// and play returns { tickets, ... } with whatever the browser needs to play the result out. The server
// calls play with its own random source (wallet.mjs playArcade), so the browser never says what it won;
// it only animates the answer. Every machine returns 85-92% of what goes in on average, which
// tests/arcade.test.mjs proves both exactly (from the odds) and by playing a million rounds.

/** Picks from [[weight, value], ...] with one random number. */
function pick(table, r) {
    const total = table.reduce((s, [w]) => s + w, 0);
    let x = r * total;
    for (const [w, v] of table) if ((x -= w) < 0) return v;
    return table[table.length - 1][1];
}

// Coin Pusher: one ticket buys four coins. Whatever the coins knock over the ledge comes back as tickets,
// four coins to a ticket. Mostly the shelf just shuffles forward; now and then a wall of coins goes over.
export const PUSHER_COINS = 4;
const PUSHER_ODDS = [[48, 0], [40, 1], [8, 2], [3.2, 5], [0.8, 20]];   // weight, tickets back

// Plinko: five tickets a chip, dropped from the top centre through ten rows of pegs into eleven slots.
export const PLINKO_ROWS = 10;
export const PLINKO_SLOTS = [0, 1, 2, 5, 10, 100, 10, 5, 2, 1, 0];
// How often each slot is hit. The middle 100 is rare; a real peg board would land there one time in four.
const PLINKO_ODDS = [[4, 0], [10, 1], [15, 2], [14.5, 3], [6, 4], [1, 5], [6, 6], [14.5, 7], [15, 8], [10, 9], [4, 10]];

export const ARCADE = {
    pusher: {
        title: "Coin Pusher", stake: 1,
        odds: PUSHER_ODDS.map(([w, t]) => [w, t]),
        play(random) {
            const tickets = pick(PUSHER_ODDS, random());
            // Coins over the ledge: four for each ticket, so the tray count matches what is paid.
            return { tickets, coins: tickets * PUSHER_COINS, drops: PUSHER_COINS };
        }
    },
    plinko: {
        title: "Plinko", stake: 5,
        odds: PLINKO_ODDS.map(([w, slot]) => [w, PLINKO_SLOTS[slot]]),
        play(random) {
            const slot = pick(PLINKO_ODDS, random());
            return { tickets: PLINKO_SLOTS[slot], slot, path: plinkoPath(slot, random) };
        }
    }
};

/** A believable bounce down the pegs that ends in `slot`: one move per row, 1 = right, 0 = left. */
export function plinkoPath(slot, random = Math.random) {
    const moves = Array.from({ length: PLINKO_ROWS }, (_, i) => i < slot ? 1 : 0);
    for (let i = moves.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [moves[i], moves[j]] = [moves[j], moves[i]];
    }
    return moves;
}

/** The exact share of stakes a machine pays back, from its odds table (0.88 = 88%). */
export function returnRate(game) {
    const m = ARCADE[game], total = m.odds.reduce((s, [w]) => s + w, 0);
    return m.odds.reduce((s, [w, t]) => s + w * t, 0) / total / m.stake;
}
