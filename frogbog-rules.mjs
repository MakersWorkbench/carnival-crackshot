// Frog Bog's rules for frogs on a lily pad, kept apart from the booth so tests and the balance sim can run them.
// Offsets are pad-local metres from the pad centre ({x, z}); r is the pad radius.
//   - Points by ring: dead centre 50, inner ring 25, rim 10.
//   - A frog that comes down on top of another knocks it into the bog (its points go with it); one that lands
//     close beside another shoves it outward, which can push it down a ring or off the rim.
//   - Balance is weight against leverage. Each frog pulls the pad toward itself by its distance out (as a share
//     of the radius); the newest frog pulls harder for the thump of landing. Opposite frogs cancel. When the pull
//     beats what the pad can stand for that many frogs, it tips and every frog on it slides off. One frog
//     never tips a pad, two balanced ones are safe, and each frog after that leaves less room. A pad also has
//     a most-frogs count by its size: one more than that and it goes under whatever the balance.

export const KNOCK = .1;            // a frog landing within this of another knocks it off the pad
export const SHOVE = .2;            // within this it shoves it outward
export const SHOVE_GAIN = .7;       // metres of shove per metre closer than SHOVE
export const IMPACT = 1.3;          // the newest frog's pull, against 1 for a frog already sitting
export const LIMITS = [Infinity, Infinity, .85, .65, .45, .3];   // greatest pull a pad stands, by frog count
export const LEAN = .07;            // radians of standing lean per unit of pull, so the player sees it coming

export const SPEEDUP = .15, MAX_SPEED = 2.5;   // each frog that lands on a pad speeds its pool's wheel up by this share, to this cap
// Prize lines picked by the balance sim to go with these rules (stats.mjs ticketsFor): frog 100, snake 200, fly 300.
export const RINGS = {centre:.3, inner:.65};   // ring edges as a share of the pad radius
export const ringPoints = q => q < RINGS.centre ? 50 : q < RINGS.inner ? 25 : 10;
export const pointsAt = (off, r) => ringPoints(Math.hypot(off.x, off.z) / r);

// Most frogs a pad of radius r floats: 4 on the big pads, 3 on the small ones.
export const capacity = r => Math.max(2, Math.round(r * 12));
export const limitFor = n => LIMITS[Math.min(n, LIMITS.length - 1)];

// The pull of frogs on a pad: sum of each frog's offset as a share of the radius, the newest (last) weighted IMPACT.
export function pull(offs, r, impact = true) {
    let x = 0, z = 0;
    offs.forEach((o, i) => { const w = impact && i === offs.length - 1 ? IMPACT : 1; x += w * o.x / r; z += w * o.z / r; });
    return {x, z, len:Math.hypot(x, z)};
}

// Does the pad go over once the last frog in offs has landed? rand() in [0, 1) gives the margin some give, so a
// load near the limit might hold and might not.
export function tips(offs, r, rand = Math.random) {
    const n = offs.length;
    if (n > capacity(r)) return true;
    if (n < 2) return false;
    return pull(offs, r).len > limitFor(n) * (.85 + .3 * rand());
}

// What a frog landing at `at` does to the frogs already sat on the pad (offs): for each one hit, either
// {i, knock:true} or {i, to} (its new offset after the shove; off the pad when beyond r).
export function bumps(offs, at, r) {
    const out = [];
    offs.forEach((o, i) => {
        const dx = o.x - at.x, dz = o.z - at.z, d = Math.hypot(dx, dz);
        if (d < KNOCK) out.push({i, knock:true});
        else if (d < SHOVE) {
            const push = (SHOVE - d) * SHOVE_GAIN;
            out.push({i, to:{x:o.x + dx / d * push, z:o.z + dz / d * push}});
        }
    });
    return out;
}
