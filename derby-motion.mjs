// Splash & Dash target and rival motion. Pure functions so the race can be tuned in tests.

// A target wanders around its lane centre: it holds a heading for a short, random time and
// at least half to three-quarters of a plate width of travel, then turns (often reversing). It only quickens while its shooter keeps the stream in the
// hole ("heat"): faster and turning more often. It settles straight back to its normal pace after a miss.
export function createWander(random = Math.random) {
    let x = 0, y = 0, vx = 0, vy = 0, hold = 0, heat = 0, travelled = 0, minTravel = 0;
    // About a full plate width (0.70 m) left and right, 0.56 m up; the low limit stays where it was.
    const range = { x: .70, up: .56, down: .09 };
    function turn() {
        const speed = .26 + random() * .27;
        const reverse = random() < .4 && (vx || vy);
        const angle = reverse ? Math.atan2(-vy, -vx) + (random() - .5) * .8 : random() * Math.PI * 2;
        vx = Math.cos(angle) * speed;
        vy = Math.sin(angle) * speed * .8;
        hold = (.5 + random() * .9) / (1 + heat) / 1.25;
        travelled = 0;
        minTravel = .35 + random() * .175;   // 0.5 to 0.75 of the 0.70 m plate
    }
    return {
        get x() { return x; }, get y() { return y; }, get heat() { return heat; },
        step(dt, time, onTarget = false) {
            heat = onTarget ? Math.min(.6, heat + .06 * dt) : Math.max(0, heat - .9 * dt);
            const pace = Math.min(1, time) * (1 + heat);
            hold -= dt;
            if (hold <= 0 && travelled >= minTravel) turn();
            x += vx * pace * dt; y += vy * pace * dt;
            travelled += Math.hypot(vx, vy) * pace * dt;
            if (Math.abs(x) > range.x) { x = Math.sign(x) * range.x; vx = -vx; }
            if (y > range.up) { y = range.up; vy = -vy; }
            if (y < -range.down) { y = -range.down; vy = -vy; }
            return this;
        },
        // Shoved sideways by a neighbouring target: move and head away from it.
        nudge(dx) {
            x += dx;
            if (dx * vx < 0) vx = -vx;
        },
    };
}

// Keep neighbouring lanes' plates apart. targets are side by side, `spacing` metres between
// lane centres; plates closer than `gap` (centre to centre) are pushed apart and bounce away.
export function separate(targets, spacing, gap = plateGap) {
    for (let i = 0; i + 1 < targets.length; i++) {
        const a = targets[i], b = targets[i + 1];
        const dx = spacing + b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d >= gap) continue;
        const need = Math.sqrt(Math.max(0, gap * gap - dy * dy)) - dx + 1e-6;
        a.nudge(-need / 2); b.nudge(need / 2);
    }
}

// A rival chases the target with a reaction rate and a hand wobble set by its skill (0..1).
export function createRival(skill, random = Math.random) {
    const follow = 8 + skill * 12;            // how quickly the aim catches up, per second
    const wobble = .068 - skill * .024;      // hand shake, metres: enough to drift off the hole
    const phase = random() * 6.28;
    let x = 0, y = 0, lapse = 0;
    return {
        aim(dt, elapsed, tx, ty) {
            const k = -Math.expm1(-follow * dt);
            x += (tx - x) * k; y += (ty - y) * k;
            // Now and then a rival glances away for a moment.
            if (lapse > 0) lapse -= dt;
            else if (random() < dt * (.34 - skill * .14)) lapse = .3 + random() * .5;
            const off = lapse > 0 ? .11 : 0;
            return [x + wobble * Math.sin(elapsed * 1.7 + phase) + .4 * wobble * Math.sin(elapsed * 4.3 + phase) + off,
                    y + .7 * wobble * Math.cos(elapsed * 2.3 + phase)];
        },
    };
}

export const hitRadius = .056;
export const plateGap = .78;          // plate diameter 0.70 m plus a little air
export const raceSpeed = 1 / 22;     // track fraction per second while on target
