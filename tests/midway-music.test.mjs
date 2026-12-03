import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { TRACK_IDS, SPEAKER, SPEAKER_LEVEL, speakerGain, shuffleBag } from "../midway-music.mjs";

test("every track has an exported file", () => {
    assert.equal(TRACK_IDS.length, 6);
    for (const id of TRACK_IDS) assert.ok(existsSync(new URL(`../public/music/${id}.ogg`, import.meta.url)), id);
});

test("the speaker is loudest at its pole and fades steadily with distance", () => {
    let last = speakerGain(SPEAKER.x, SPEAKER.z);
    assert.equal(last, SPEAKER_LEVEL);
    for (let d = 2; d <= 60; d += 2) {
        const level = speakerGain(SPEAKER.x - d, SPEAKER.z);
        assert.ok(level <= last + 1e-12, `gets louder at ${d} m`);
        last = level;
    }
    assert.equal(speakerGain(SPEAKER.x - 60, SPEAKER.z), 0, "silent far from the pole");
    assert.ok(speakerGain(SPEAKER.x, SPEAKER.z + 4) > speakerGain(SPEAKER.x, SPEAKER.z + 20), "not the same level everywhere");
});

test("a trace of the music still reaches every booth counter", () => {
    for (const x of [-24, -12, 0, 11.9, 24]) assert.ok(speakerGain(x, 4) > 0, `silent at ${x}`);
});

test("shuffle plays every track once per round and never repeats across rounds", () => {
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    let last = null;
    for (let round = 0; round < 50; round++) {
        const bag = shuffleBag(TRACK_IDS, last, random);
        assert.deepEqual([...bag].sort(), [...TRACK_IDS].sort());
        assert.notEqual(bag[0], last);
        last = bag.at(-1);
    }
    const orders = new Set(Array.from({ length: 30 }, () => shuffleBag(TRACK_IDS, null, random).join()));
    assert.ok(orders.size > 5, "order actually varies");
});
