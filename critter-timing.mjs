// How long a Critter Crack Shot target stays fully up, not counting its .27 s rise.
// Burrows (50) linger longest, rocks and the log (100) less, tree peeks and birds (150) and the little squirrels (200) least.
export const CRITTER_UP = { 50: 2.9, 100: 2.0, 150: 1.35, 200: 1.35 };
export const CRITTER_UP_JITTER = .35;
// About two in five appearances are quick ones that duck away at 45-85% of the usual time.
export const CRITTER_QUICK_CHANCE = .4;

/** A random up-time. Never longer than the old fixed range (base + jitter); sometimes much shorter. */
export function upTime(value, random = Math.random) {
    let t = CRITTER_UP[value] + CRITTER_UP_JITTER * random();
    if (random() < CRITTER_QUICK_CHANCE) t *= .45 + .4 * random();
    return t;
}
