import { mountBooth } from "./booth.js";
import { Script } from "playcanvas";
import { GalleryRound } from "./gallery-round.mjs";

const bestKey = "carnival-crackshot.best.rail.v1";

export class CarnivalCrackshot extends Script {
    static scriptName = "carnivalCrackshot";

    initialize() {
        this.round = new GalleryRound();
        this.best = 0;
        try {
            const saved = Number(localStorage.getItem(bestKey));
            if (Number.isSafeInteger(saved) && saved > 0) this.best = saved;
        } catch { /* Storage may be disabled. Keep a session best. */ }
        this.handles = [
            this.app.on("crackshot:start", () => this.round.start()),
            this.app.on("crackshot:reload", () => this.round.reload()),
            this.app.on("crackshot:fire", (target, key) => {
                this.round.fire(target, key);
                this.recordResult();
            })
        ];
        const unmount = mountBooth(this.app, this);
        this.on("destroy", () => {
            this.handles.forEach(handle => handle.off());
            unmount();
        });
    }

    recordResult() {
        if (this.round.phase !== "results" || this.round.score <= this.best) return;
        this.best = this.round.score;
        try {
            localStorage.setItem(bestKey, String(this.best));
        } catch { /* An unavailable store must never interrupt a round. */ }
    }

    update(dt) {
        this.round.tick(dt);
        this.recordResult();
    }
}


