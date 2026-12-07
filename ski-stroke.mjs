// Positions are in canvas heights (x too, so directions are true angles on screen).
// Power is the fastest forward burst of the stroke, measured over a short window, so a
// hard push that runs the cursor into the top of the screen still counts in full.
// Only the end of the stroke counts: a burst older than RECENT_MS at release is gone.
// Ski Slopes and Hoopin' share it. Ski Slopes rolls along the direction of that burst;
// Hoopin' also reads how far the mouse was pulled down after the press (the arc).
// Speed to power is logarithmic: each doubling of push speed adds the same step of power, so a
// gentle push, a firm one and a flick each land in their own part of the meter instead of a slow
// push reading low and every flick pinning it. A different mouse DPI or pointer speed scales every
// push by the same factor, which on this curve is just a shift; `gain` (the Push speed setting)
// takes that out. 2026-12-07: was linear with full power at 1.6 screen heights/s, which most flicks beat.
const WINDOW_MS = 80;
const RECENT_MS = 250;
export const SLOW_SPEED = .25; // screen heights per second: anything slower is the faintest roll
export const FAST_SPEED = 5;   // full power
const SPAN = Math.log(FAST_SPEED / SLOW_SPEED);
export const speedPower = (speed, gain = 1) =>
    Math.max(.001, Math.min(1, Math.log(Math.max(1e-9, speed * gain) / SLOW_SPEED) / SPAN));
const FULL_DIP = .14;   // screen heights of pull-down for the highest arc

export class SkiStroke {
    samples = [];
    gain = 1;   // the player's Push speed setting: their push speed is multiplied by it
    startY = 0;
    lowY = 0;

    begin(y, time, x = 0) {
        this.samples = [{x, y, time}];
        this.startY = this.lowY = y;
    }

    move(y, time, x = this.samples.at(-1)?.x ?? 0) {
        const samples = this.samples, last = samples.at(-1);
        if (!last || time < last.time) return;
        if (time === last.time) {last.y = y; last.x = x;}
        else samples.push({x, y, time});
        if (y > this.lowY) this.lowY = y;
        const keep = time - RECENT_MS - WINDOW_MS;
        while (samples.length > 2 && samples[1].time <= keep) samples.shift();
    }

    // 0..1: how far below the press point the mouse went before the flick.
    get dip() {
        return Math.max(0, Math.min(1, (this.lowY - this.startY) / FULL_DIP));
    }

    at(time) {
        const samples = this.samples;
        if (time <= samples[0].time) return samples[0];
        const i = samples.findIndex(p => p.time >= time);
        if (i < 0) return samples.at(-1);
        const a = samples[i - 1], b = samples[i], k = (time - a.time) / (b.time - a.time);
        return {x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, time};
    }

    // The fastest forward burst ending in the last RECENT_MS: its power (0..1) and its
    // sideways slope (screen x travelled per unit forward, + = right).
    release(time) {
        const samples = this.samples;
        let power = 0, slope = 0;
        if (samples.length < 2) return {power, slope};
        const ends = samples.filter(p => p.time >= time - RECENT_MS && p.time <= time).map(p => p.time);
        for (const end of ends) {
            const start = Math.max(samples[0].time, end - WINDOW_MS);
            if (end <= start) continue;
            const a = this.at(start), b = this.at(end), forward = a.y - b.y;
            if (forward < .003) continue; // ignore a hand tremor or a sideways click
            const p = speedPower(forward * 1000 / Math.max(12, end - start), this.gain);
            if (p > power) {power = p; slope = (b.x - a.x) / forward;}
        }
        return {power, slope};
    }

    power(time) {
        return this.release(time).power;
    }
}
