import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { ARCADE,EAST,MIDWAY_TWO_SPEAKERS,TRACK_IDS, SPEAKER, SPEAKER_LEVEL, END_SPEAKER, END_SPEAKER_LEVEL, speakerGain, shuffleBag } from "../midway-music.mjs";

test("every track has an exported file", () => {
    assert.equal(TRACK_IDS.length, 21);
    assert.equal(new Set(TRACK_IDS).size, TRACK_IDS.length);
    for (const id of TRACK_IDS) assert.ok(existsSync(new URL(`../public/music/${id}.ogg`, import.meta.url)), id);
});

test("the speaker is loudest at its pole and fades steadily with distance", () => {
    let last = speakerGain(SPEAKER.x, SPEAKER.z);
    assert.equal(last, SPEAKER_LEVEL);
    // North, away from the other speakers.
    for (let d = 2; d <= 60; d += 2) {
        const level = speakerGain(SPEAKER.x, SPEAKER.z - d);
        assert.ok(level <= last + 1e-12, `gets louder at ${d} m`);
        last = level;
    }
    assert.equal(speakerGain(SPEAKER.x + 60, SPEAKER.z), 0, "silent far from the pole");
    assert.ok(speakerGain(SPEAKER.x, SPEAKER.z + 4) > speakerGain(SPEAKER.x, SPEAKER.z + 20), "not the same level everywhere");
});

test("east poles cover both ends and arcade music peaks at eighty percent",()=>{
    for(const p of [EAST,MIDWAY_TWO_SPEAKERS[2]])assert.equal(speakerGain(p.x,p.z),SPEAKER_LEVEL);
    assert.equal(speakerGain(ARCADE.x,ARCADE.z),.8*SPEAKER_LEVEL);
    for(let x=31;x<71;x+=.1)assert.ok(Math.abs(speakerGain(x,50)-speakerGain(x+.1,50))<.01);
});

test("the end speaker by Critter Crack Shot is quieter than the main one but clearly there", () => {
    const atEnd = speakerGain(END_SPEAKER.x, END_SPEAKER.z);
    assert.ok(atEnd < SPEAKER_LEVEL - .1, "quieter than the main speaker");
    assert.ok(atEnd >= END_SPEAKER_LEVEL, "at least its own level beside the pole");
    assert.ok(speakerGain(-36, 5.05) > .2, "Critter Crack Shot counter hears it");
    assert.ok(speakerGain(-36, 5.05) > speakerGain(-20, 4), "louder at Critter Crack Shot than partway back");
});

test("walking the avenue end to end the level never jumps", () => {
    let last = speakerGain(-50, 10.75);
    for (let x = -50; x <= 40; x += .25) {
        const level = speakerGain(x, 10.75);
        assert.ok(Math.abs(level - last) < .02, `jump at x ${x}`);
        last = level;
    }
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
