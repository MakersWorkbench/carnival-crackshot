import layout from "./rail-layout.json" with { type: "json" };

const rail = Object.freeze({ id: "rail", duration: 45, ammunition: 24, capacity: 6, reloadTime: 1.2 });

export class GalleryRound {
    constructor(rules = rail, random = Math.random) {
        this.rules = rules;
        this.random = random;
        this.leave();
    }

    leave() {
        this.phase = "ready";
        this.remaining = this.rules.duration;
        this.reloadLeft = 0;
        this.down = new Map();
        this.tiers = [0, 0, 0, 0];
        this.bestStreak = 0;
    }

    start() {
        const { duration, capacity, ammunition } = this.rules;
        this.phase = "playing";
        this.remaining = duration;
        this.loaded = Math.min(capacity, ammunition);
        this.reserve = ammunition - this.loaded;
        this.reloadLeft = 0;
        this.score = this.hits = this.shots = this.streak = this.bestStreak = 0;
        this.tiers = [0, 0, 0, 0];
        this.reason = null;
        this.down = new Map();
    }

    tick(dt) {
        if (this.phase !== "playing" || !Number.isFinite(dt) || dt <= 0) return;
        this.remaining = Math.max(0, this.remaining - dt);
        if (!this.remaining) return this.finish("time");
        if (this.reloadLeft > 0) {
            this.reloadLeft = Math.max(0, this.reloadLeft - dt);
            if (!this.reloadLeft) {
                const count = Math.min(this.reserve, this.rules.capacity - this.loaded);
                this.loaded += count;
                this.reserve -= count;
            }
        }
        for (const [id, recovery] of this.down) {
            recovery.remaining -= dt;
            if (recovery.remaining <= 0) this.down.delete(id);
        }
    }

    reload() {
        if (this.phase !== "playing" || this.reloadLeft || !this.reserve || this.loaded === this.rules.capacity) return false;
        this.reloadLeft = this.rules.reloadTime;
        return true;
    }

    // Four numbered rails from bottom to top. Null means the shot missed.
    fire(target = null, key = target) {
        if (this.phase !== "playing" || this.reloadLeft || !this.loaded) return false;
        this.loaded--;
        this.shots++;
        if (Number.isInteger(target) && target >= 0 && target < 4 && !this.down.has(key)) {
            this.hits++;
            this.streak++;
            this.bestStreak = Math.max(this.bestStreak, this.streak);
            this.tiers[target]++;
            this.score += 10 * (target + 1) * Math.min(this.streak, 4);
            const row = layout.rows[target];
            const duration = row.recoveryMin + this.random() * (row.recoveryMax - row.recoveryMin);
            this.down.set(key, { duration, remaining: duration });
        } else {
            this.streak = 0;
        }
        if (!this.loaded && !this.reserve) this.finish("ammo");
        return true;
    }

    finish(reason) {
        this.phase = "results";
        this.reason = reason;
        this.reloadLeft = 0;
    }
}


