// Splash & Dash target and rival motion. Pure functions so the race can be tuned in tests.

// A target wanders around its lane centre: it holds a heading for a short, random time,
// then turns (often reversing). It only quickens while its shooter keeps the stream in the
// hole ("heat"): faster and turning more often. It settles straight back to its normal pace after a miss.
export function createWander(random = Math.random) {
    let x = 0, y = 0, vx = 0, vy = 0, hold = 0, heat = 0;
    // Wider side to side and higher reach; the low limit stays where it was.
    const range = { x: .30, up: .14, down: .09 };
    function turn() {
        const speed = .16 + random() * .17;
        const reverse = random() < .4 && (vx || vy);
        const angle = reverse ? Math.atan2(-vy, -vx) + (random() - .5) * .8 : random() * Math.PI * 2;
        vx = Math.cos(angle) * speed;
        vy = Math.sin(angle) * speed * .55;
        hold = (.5 + random() * .9) / (1 + heat) / 1.25;
    }
    return {
        get x() { return x; }, get y() { return y; }, get heat() { return heat; },
        step(dt, time, onTarget = false) {
            heat = onTarget ? Math.min(.6, heat + .06 * dt) : Math.max(0, heat - .9 * dt);
            const pace = Math.min(1, time) * (1 + heat);
            hold -= dt;
            if (hold <= 0) turn();
            x += vx * pace * dt; y += vy * pace * dt;
            if (Math.abs(x) > range.x) { x = Math.sign(x) * range.x; vx = -vx; }
            if (y > range.up) { y = range.up; vy = -vy; }
            if (y < -range.down) { y = -range.down; vy = -vy; }
            return this;
        },
    };
}

// A rival chases the target with a reaction rate and a hand wobble set by its skill (0..1).
export function createRival(skill, random = Math.random) {
    const follow = 5 + skill * 7.5;          // how quickly the aim catches up, per second
    const wobble = .062 - skill * .024;      // hand shake, metres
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
export const raceSpeed = 1 / 22;     // track fraction per second while on target
