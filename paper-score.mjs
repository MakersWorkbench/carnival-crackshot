// At par time and a full magazine spent, a complete silhouette earns 1,000.
// Each factor changes smoothly, and zero coverage always scores zero.
export function paperScore(clearedFraction, seconds, used, allowance) {
    const parSeconds = allowance * .8;
    const ammoFactor = 2 * allowance / (allowance + used);
    const timeFactor = 2 * parSeconds / (parSeconds + seconds);
    return Math.round(1000 * clearedFraction ** 2 * ammoFactor * timeFactor);
}
